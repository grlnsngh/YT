const test = require('node:test');
const assert = require('node:assert/strict');

const { normalizeMediaUrl, isSafeFormat, isPlaylistOnlyUrl } = require('../src/services/url');
const { friendlyError } = require('../src/services/errors');
const { splitCommand } = require('../src/services/command');
const { sanitizeFolderName, qualityToFormat } = require('../src/services/playlistService');

test('normalizeMediaUrl accepts real links and tidies bare domains', () => {
  assert.equal(normalizeMediaUrl('https://youtu.be/abc123'), 'https://youtu.be/abc123');
  assert.equal(normalizeMediaUrl('  https://www.youtube.com/watch?v=abc  '), 'https://www.youtube.com/watch?v=abc');
  assert.equal(normalizeMediaUrl('youtube.com/watch?v=abc'), 'https://youtube.com/watch?v=abc');
});

test('normalizeMediaUrl rejects anything that is not an http(s) link', () => {
  for (const bad of ['--version', '-j', '--exec=calc', 'file:///C:/x.mp4', 'javascript:alert(1)',
    'ftp://example.com/x', 'two words', '', '   ', null, undefined, 42, 'https://' + 'a'.repeat(3000)]) {
    assert.equal(normalizeMediaUrl(bad), null, `should reject ${String(bad).slice(0, 30)}`);
  }
});

test('isSafeFormat allows our selectors and rejects option-like input', () => {
  for (const ok of ['best', 'bestaudio', 'bestvideo+bestaudio/best', 'bestvideo[height=720]+bestaudio/best[height=720]',
    'bestvideo[height<=1080]+bestaudio/best[height<=1080]']) assert.equal(isSafeFormat(ok), true, ok);
  for (const bad of ['--exec=calc', '-f x', '', 'a;b', 'a`b`', 'x'.repeat(300), null]) assert.equal(isSafeFormat(bad), false, String(bad));
});

test('isPlaylistOnlyUrl separates playlist pages from videos that merely carry a list', () => {
  assert.equal(isPlaylistOnlyUrl('https://www.youtube.com/playlist?list=PL123'), true);
  assert.equal(isPlaylistOnlyUrl('https://www.youtube.com/watch?list=PL123'), true);
  assert.equal(isPlaylistOnlyUrl('https://www.youtube.com/watch?v=abc&list=PL123'), false);
  assert.equal(isPlaylistOnlyUrl('https://youtu.be/abc?list=PL123'), false);
  assert.equal(isPlaylistOnlyUrl('https://vimeo.com/playlist?list=1'), false);
});

test('friendlyError turns yt-dlp output into one plain sentence', () => {
  const cases = [
    ['ERROR: [youtube] AAAAAAAAAAA: Video unavailable', /unavailable/i],
    ['ERROR: [youtube] x: Private video. Sign in if you\'ve been granted access', /private/i],
    ['ERROR: [youtube] x: Sign in to confirm your age. This video may be inappropriate', /age-restricted/i],
    ["ERROR: [youtube] x: Sign in to confirm you\u2019re not a bot", /limiting requests/i],
    ['ERROR: unable to download video data: HTTP Error 429: Too Many Requests', /limiting requests/i],
    ['ERROR: [youtube] x: The uploader has not made this video available in your country', /your country/i],
    ['ERROR: [youtube] x: Join this channel to get access to members-only content', /members only/i],
    ['ERROR: This video is DRM protected', /DRM/],
    ['ERROR: Unsupported URL: https://example.com/x', /isn't supported/i],
    ['ERROR: Postprocessing: ffmpeg not found. Please install or provide the path', /ffmpeg is missing/i],
    ['OSError: [Errno 28] No space left on device', /disk is full/i],
    ['PermissionError: [Errno 13] Permission denied: \'C:\\\\x\'', /can't write/i],
    ['ERROR: [youtube] x: Unable to download webpage: <urlopen error [Errno 11001] getaddrinfo failed>', /internet connection/i],
    ['ERROR: Requested format is not available', /quality isn't available/i],
  ];
  for (const [raw, expected] of cases) assert.match(friendlyError(raw), expected, raw);
});

test('friendlyError falls back to the last ERROR line, never the whole log', () => {
  const log = '[youtube] Extracting URL\n[download] 12.0% of 1MiB\nWARNING: something\nERROR: [youtube] x: A weird new problem';
  assert.equal(friendlyError(log), 'A weird new problem');
  assert.equal(friendlyError(''), 'The download failed.');
  assert.ok(friendlyError('ERROR: ' + 'x'.repeat(500)).length <= 200);
});

test('splitCommand keeps a path with spaces whole but splits launchers', () => {
  const real = process.execPath; // an existing file, whatever its path looks like
  assert.deepEqual(splitCommand(real), { file: real, args: [] });
  assert.deepEqual(splitCommand('python -m yt_dlp'), { file: 'python', args: ['-m', 'yt_dlp'] });
});

test('sanitizeFolderName is safe on Windows', () => {
  assert.equal(sanitizeFolderName('..'), 'Playlist');
  assert.equal(sanitizeFolderName('   '), 'Playlist');
  assert.equal(sanitizeFolderName('../../Windows'), '.._.._Windows'); // separators defanged
  assert.equal(sanitizeFolderName('a<b>c:d|e?f*'), 'a_b_c_d_e_f_');
  assert.equal(sanitizeFolderName('name. . .'), 'name');
  assert.equal(sanitizeFolderName('x'.repeat(300)).length, 100);
  for (const reserved of ['CON', 'nul', 'COM1', 'lpt9', 'aux.txt']) {
    assert.ok(sanitizeFolderName(reserved).startsWith('_'), `${reserved} must not stay a device name`);
  }
  assert.equal(sanitizeFolderName('Connection'), 'Connection');
});

test('qualityToFormat only produces known selectors', () => {
  assert.equal(qualityToFormat('audio'), 'bestaudio');
  assert.equal(qualityToFormat('720'), 'bestvideo[height<=720]+bestaudio/best[height<=720]');
  assert.equal(qualityToFormat('best'), 'bestvideo+bestaudio/best');
  assert.equal(qualityToFormat('1; rm -rf'), 'bestvideo+bestaudio/best'); // unknown input falls back
});
