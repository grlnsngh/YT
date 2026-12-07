/**
 * Helpers for video/audio format size calculation and processing.
 * @module formatHelpers
 */

const { spawn } = require('child_process');
const { splitCommand } = require('./command');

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
    const args = [...baseArgs, '--no-playlist', '-f', formatString, '--no-download', '--print', '%(filesize)d', '--print', '%(filesize_approx)d', url];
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
  let label = `${tier}p`;
  if (tier >= 2160) label += ' (4K Ultra HD)';
  else if (tier >= 1440) label += ' (2K Quad HD)';
  else if (tier >= 1080) label += ' (Full HD)';
  else if (tier >= 720) label += ' (HD)';
  else if (tier >= 480) label += ' (SD)';
  if (width && Math.abs(height - tier) > 2) label += ` · ${width}×${height}`;
  return label;
}

module.exports = {
  getSizeForFormat,
  getSizeForFormatSingle,
  groupVideoQualities,
  qualityName,
};
