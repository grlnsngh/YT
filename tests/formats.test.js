const test = require('node:test');
const assert = require('node:assert/strict');
const {
  groupVideoQualities,
  qualityName,
  qualityParts,
  estimateQualityBytes,
  pickBestAudio,
  formatSizeString,
} = require('../src/services/formatHelpers');

const MB = 1024 * 1024;
const video = (o) => ({ vcodec: 'avc1', acodec: 'none', protocol: 'https', ...o });
const audio = (o) => ({ vcodec: 'none', protocol: 'https', ...o });

// Shaped like a real 4:3 YouTube video (YouTube calls 1600x1200 "1080p")
const info = {
  duration: 180,
  formats: [
    video({ format_id: '137', width: 1440, height: 1080, format_note: '1080p', fps: 25, vcodec: 'avc1.640028', filesize: 31 * MB }),
    video({ format_id: '399', width: 1440, height: 1080, format_note: '1080p', fps: 25, vcodec: 'av01.0.08M.08', filesize: 12 * MB }),
    video({ format_id: '400', width: 1600, height: 1200, format_note: '1080p', fps: 25, vcodec: 'av01.0.12M.08', filesize: 30 * MB }),
    video({ format_id: '620', width: 1600, height: 1200, format_note: null, fps: 25, vcodec: 'vp09', protocol: 'm3u8_native', filesize_approx: 89 * MB }),
    video({ format_id: '398', width: 960, height: 720, format_note: '720p', fps: 25, vcodec: 'av01.0.05M.08', tbr: 300 }), // no size: use bitrate x duration
    audio({ format_id: '140', acodec: 'mp4a.40.2', abr: 129, filesize: 4 * MB }),
    audio({ format_id: '251', acodec: 'opus', abr: 123, filesize: 3 * MB }),
    audio({ format_id: '251-drc', acodec: 'opus', abr: 123, filesize: 3.1 * MB }),
    audio({ format_id: '233', acodec: 'mp4a.40.2', abr: 50, protocol: 'm3u8_native', filesize: 1 * MB }),
  ],
};

test('qualities use YouTube\'s own names, merging 1440x1080 and 1600x1200 into 1080p', () => {
  const groups = groupVideoQualities(info.formats.filter((f) => f.vcodec !== 'none'));
  assert.deepEqual(groups.map((g) => g.tier), [1080, 720]);
  assert.equal(groups[0].height, 1200); // the best stream within the tier
  assert.equal(qualityName(groups[0]), '1080p (Full HD) · 1600×1200');
  assert.equal(qualityName(groups[1]), '720p (HD)'); // 16:9-shaped (960x720 is 4:3, tier = height): no dimensions shown
});

test('the best audio is the original, non-DRC, best-codec track', () => {
  assert.equal(pickBestAudio(info.formats).format_id, '251');
});

test('sizes are estimated from data we already have, matching what yt-dlp would pick', () => {
  // 1200p: the av01 1600x1200 stream (30 MB) + opus audio (3 MB); the HLS twin is ignored
  assert.equal(estimateQualityBytes(info, 1200), 33 * MB);
  assert.equal(formatSizeString(estimateQualityBytes(info, 1200)), '33.0 MB');
  // 720p has no size, so bitrate x duration (300 kbps x 180 s) + audio
  assert.equal(estimateQualityBytes(info, 720), Math.round(300 * 125 * 180) + 3 * MB);
});

test('unknown sizes are reported as 0 / "unknown size" so the caller can ask yt-dlp', () => {
  assert.equal(estimateQualityBytes({ formats: [] }, 1080), 0);
  assert.equal(estimateQualityBytes({ formats: [video({ height: 480 })] }, 480), 0);
  assert.equal(formatSizeString(0), 'unknown size');
  assert.equal(formatSizeString(2 * 1024 * MB), '2.00 GB');
});

test('a pre-merged stream is used when there is no separate video stream', () => {
  const merged = { duration: 10, formats: [{ format_id: '18', vcodec: 'avc1', acodec: 'mp4a', height: 360, width: 640, filesize: 5 * MB }] };
  assert.equal(estimateQualityBytes(merged, 360), 5 * MB);
});

test('qualityParts splits a quality into the pieces the picker shows', () => {
  assert.deepEqual(qualityParts({ tier: 2160, height: 1620, width: 3840 }), { label: '2160p', badge: '4K Ultra HD', dimensions: '3840×1620' });
  assert.deepEqual(qualityParts({ tier: 1080, height: 1080, width: 1920 }), { label: '1080p', badge: 'Full HD', dimensions: null });
  assert.deepEqual(qualityParts({ tier: 360, height: 360, width: 640 }), { label: '360p', badge: null, dimensions: null });
  // qualityName is built from the same parts, so the one-line form can't drift
  assert.equal(qualityName({ tier: 2160, height: 1620, width: 3840 }), '2160p (4K Ultra HD) · 3840×1620');
});
