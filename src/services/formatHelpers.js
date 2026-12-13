/**
 * Helpers for video/audio format size calculation and processing.
 * @module formatHelpers
 */

const { spawn } = require('child_process');
const { splitCommand, JS_RUNTIME_ARGS } = require('./command');

// "36.0 MB", "1.20 GB" or "unknown size", the way the format list shows it.
function formatSizeString(bytes) {
  if (!(bytes > 0)) return 'unknown size';
  return bytes > 1024 * 1024 * 1024
    ? (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'
    : (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

// Size of one stream in bytes, from what yt-dlp already told us. Falls back to
// bitrate x duration when no size is given. 0 means unknown.
function bytesOfStream(stream, duration) {
  if (!stream) return 0;
  const exact = stream.filesize || stream.filesize_approx;
  if (exact) return exact;
  return stream.tbr && duration ? Math.round(stream.tbr * 125 * duration) : 0;
}

// yt-dlp's default preference between codecs (higher is better).
function videoCodecRank(vcodec = '') {
  if (/^av01/.test(vcodec)) return 6;
  if (/^vp0?9\.2/.test(vcodec)) return 5;
  if (/^vp0?9/.test(vcodec)) return 4;
  if (/^(hev|hvc|h265)/.test(vcodec)) return 3;
  if (/^(avc|h264)/.test(vcodec)) return 2;
  return 1;
}
function audioCodecRank(acodec = '') {
  if (/^opus/.test(acodec)) return 5;
  if (/^vorbis/.test(acodec)) return 4;
  if (/^(mp4a|aac)/.test(acodec)) return 3;
  return 1;
}

const isDirectStream = (f) => !/m3u8|dash_frag|ism/i.test(f.protocol || '');

// The audio stream yt-dlp's "bestaudio" would choose: the original-language,
// non-DRC track with the best codec, then the highest bitrate.
function pickBestAudio(formats) {
  const audio = formats.filter(
    (f) => f.acodec && f.acodec !== 'none' && (!f.vcodec || f.vcodec === 'none') && !/drc/i.test(f.format_id || '')
  );
  const direct = audio.filter(isDirectStream);
  const pool = direct.length ? direct : audio;
  return pool.sort(
    (a, b) =>
      (b.language_preference || 0) - (a.language_preference || 0) ||
      audioCodecRank(b.acodec) - audioCodecRank(a.acodec) ||
      (b.abr || b.tbr || 0) - (a.abr || a.tbr || 0)
  )[0] || null;
}

// Estimated download size, in bytes, of "the best video at this height plus the
// best audio", which is what the Download button fetches. 0 if it can't be told
// from the data (callers can then ask yt-dlp). No extra processes needed.
function estimateQualityBytes(info, height) {
  const formats = info.formats || [];
  const videoOnly = formats.filter(
    (f) => f.vcodec && f.vcodec !== 'none' && (!f.acodec || f.acodec === 'none') && f.height === height
  );
  const direct = videoOnly.filter(isDirectStream);
  const pool = direct.length ? direct : videoOnly;
  const bestVideo = pool.sort(
    (a, b) =>
      (b.fps || 0) - (a.fps || 0) ||
      videoCodecRank(b.vcodec) - videoCodecRank(a.vcodec) ||
      (b.tbr || 0) - (a.tbr || 0)
  )[0];

  if (bestVideo) {
    const videoBytes = bytesOfStream(bestVideo, info.duration);
    const audioBytes = bytesOfStream(pickBestAudio(formats), info.duration);
    return videoBytes ? videoBytes + audioBytes : 0;
  }
  // No separate video stream at this height: use a pre-merged one.
  const merged = formats.find((f) => f.vcodec && f.vcodec !== 'none' && f.acodec && f.acodec !== 'none' && f.height === height);
  return bytesOfStream(merged, info.duration);
}

/**
 * Get the size string for a given format (video+audio or single).
 * @param {string} ytdlpCommand - The yt-dlp command to use.
 * @param {string} formatString - The format selector string.
 * @param {string} url - The video URL.
 * @returns {Promise<string>} Size string (e.g., '36.0 MB', 'unknown size').
 */
async function getSizeForFormat(ytdlpCommand, formatString, url) {
  // If this is a merged format (video+audio), get size for each part and sum
  const match = formatString.match(/^bestvideo\[height=(\d+)\]\+bestaudio/);
  if (match) {
    const height = match[1];
    // Get bestvideo[height=...] and bestaudio separately
    const videoFormat = `bestvideo[height=${height}]`;
    const audioFormat = `bestaudio`;
    const [videoSize, audioSize] = await Promise.all([
      getSizeForFormatSingle(ytdlpCommand, videoFormat, url),
      getSizeForFormatSingle(ytdlpCommand, audioFormat, url)
    ]);
    let totalBytes = 0;
    if (!isNaN(videoSize)) totalBytes += videoSize;
    if (!isNaN(audioSize)) totalBytes += audioSize;
    let sizeStr = 'unknown size';
    if (totalBytes > 0) {
      sizeStr = totalBytes > 1024*1024*1024
        ? (totalBytes/1024/1024/1024).toFixed(2)+" GB"
        : (totalBytes/1024/1024).toFixed(1)+" MB";
    }
    return sizeStr;
  }
  // Otherwise, just get size for the format as a whole
  const bytes = await getSizeForFormatSingle(ytdlpCommand, formatString, url);
  let sizeStr = 'unknown size';
  if (!isNaN(bytes) && bytes > 0) {
    sizeStr = bytes > 1024*1024*1024
      ? (bytes/1024/1024/1024).toFixed(2)+" GB"
      : (bytes/1024/1024).toFixed(1)+" MB";
  }
  return sizeStr;
}

/**
 * Get the size in bytes for a single format (uses filesize then filesize_approx).
 * @param {string} ytdlpCommand - The yt-dlp command to use.
 * @param {string} formatString - The format selector string.
 * @param {string} url - The video URL.
 * @returns {Promise<number>} Size in bytes, or NaN if unknown.
 */
async function getSizeForFormatSingle(ytdlpCommand, formatString, url) {
  return new Promise((resolve) => {
    const { file: mainCmd, args: baseArgs } = splitCommand(ytdlpCommand);
    // --no-playlist is essential: for a link like watch?v=X&list=RD... (a YouTube
    // "Mix" has ~1,000 videos) every size lookup would otherwise walk the whole list.
    const args = [...baseArgs, ...JS_RUNTIME_ARGS, '--no-playlist', '-f', formatString, '--no-download', '--print', '%(filesize)d', '--print', '%(filesize_approx)d', url];
    let output = '';
    const proc = spawn(mainCmd, args, { windowsHide: true });
    proc.stdout.on('data', (data) => {
      output += data.toString();
    });
    proc.on('close', (code) => {
      let bytes = NaN;
      if (code === 0 && output) {
        // Try to find the first valid number in output (filesize, then filesize_approx)
        const lines = output.trim().split('\n').map(l => l.trim()).filter(Boolean);
        for (const line of lines) {
          const n = parseInt(line, 10);
          if (!isNaN(n) && n > 0) {
            bytes = n;
            break;
          }
        }
      }
      resolve(bytes);
    });
    proc.on('error', () => resolve(NaN));
  });
}

/**
 * Group a video's streams into the quality levels YouTube shows (2160p, 1080p...).
 *
 * Names come from YouTube itself, not from raw pixel height: a widescreen
 * 3840x1620 video is "2160p" (4K) and a 4:3 1600x1200 video is "1080p", so using
 * the height would give odd entries like 1620p or 1200p. YouTube's label is in
 * `format_note` ("1080p", "1080p60", "2160p HDR", ...).
 *
 * @param {Array} videoFormats - yt-dlp formats that have video (width/height set).
 * @returns {Array<{tier:number,height:number,width:number}>} Best (tallest) stream
 *   per quality level, highest quality first.
 */
function groupVideoQualities(videoFormats) {
  const noteTier = (f) => {
    const m = /^(\d{3,4})p/.exec(f.format_note || '');
    return m ? Number(m[1]) : null;
  };
  // Some stream variants (HLS) carry no label, so borrow it from a labelled
  // stream with the same dimensions.
  const tierByDimensions = new Map();
  for (const f of videoFormats) {
    const t = noteTier(f);
    if (t) tierByDimensions.set(`${f.width}x${f.height}`, t);
  }
  // Last resort when YouTube gives no label for these dimensions: estimate from
  // the 16:9-equivalent size.
  const estimateTier = (f) => {
    const w = f.width || 0;
    if (w && w < f.height) return w; // portrait: short side
    return Math.max(f.height, Math.round((w * 9) / 16));
  };
  const tierOf = (f) =>
    noteTier(f) || tierByDimensions.get(`${f.width}x${f.height}`) || estimateTier(f);

  const best = new Map(); // tier -> tallest stream in that tier
  for (const f of videoFormats) {
    const tier = tierOf(f);
    const current = best.get(tier);
    if (!current || f.height > current.height) best.set(tier, f);
  }
  return [...best.keys()]
    .sort((a, b) => b - a)
    .map((tier) => ({ tier, height: best.get(tier).height, width: best.get(tier).width }));
}

/**
 * Human label for a quality level, e.g. "2160p (4K Ultra HD)" or
 * "1080p (Full HD) · 1600×1200" (dimensions shown when the video isn't 16:9).
 */
function qualityName({ tier, height, width }) {
  const { label, badge, dimensions } = qualityParts({ tier, height, width });
  return label + (badge ? ` (${badge})` : '') + (dimensions ? ` · ${dimensions}` : '');
}

/**
 * The same information as qualityName, split up for the quality picker:
 * { label: "2160p", badge: "4K Ultra HD" | null, dimensions: "3840×1620" | null }.
 * Dimensions are only given when the video isn't 16:9.
 */
function qualityParts({ tier, height, width }) {
  let badge = null;
  if (tier >= 2160) badge = '4K Ultra HD';
  else if (tier >= 1440) badge = '2K Quad HD';
  else if (tier >= 1080) badge = 'Full HD';
  else if (tier >= 720) badge = 'HD';
  else if (tier >= 480) badge = 'SD';
  const dimensions = width && Math.abs(height - tier) > 2 ? `${width}×${height}` : null;
  return { label: `${tier}p`, badge, dimensions };
}

module.exports = {
  getSizeForFormat,
  getSizeForFormatSingle,
  groupVideoQualities,
  qualityName,
  qualityParts,
  estimateQualityBytes,
  pickBestAudio,
  bytesOfStream,
  formatSizeString,
};
