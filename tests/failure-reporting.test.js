'use strict';
// When yt-dlp fails, the message shown must be about the real cause, the real
// output must be kept in a log, and yt-dlp must be given a JavaScript runtime.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ytdl-fail-'));
process.env.YTDL_SETTINGS_DIR = path.join(tmp, 'settings');
process.env.YTDL_DOWNLOAD_DIR = path.join(tmp, 'saved');
fs.mkdirSync(process.env.YTDL_DOWNLOAD_DIR, { recursive: true });
const { friendlyError } = require('../src/services/errors');
const { logFailure, logFile } = require('../src/services/errorLog');
const { downloadVideo } = require('../src/services/downloadService');

test('an HTTP 403 is reported as a refusal, not as a network problem', () => {
  const msg = friendlyError('ERROR: unable to download video data: HTTP Error 403: Forbidden');
  assert.match(msg, /refused the download/);
  assert.doesNotMatch(msg, /internet connection/);
});

test('only the final error decides the message, not warnings or retries before it', () => {
  const log = [
    '[download] Got error: The read operation timed out. Retrying (1/10)...',
    'WARNING: unable to download video data: timeout',
    'ERROR: [youtube] x: Requested format is not available',
  ].join('\n');
  assert.match(friendlyError(log), /quality isn't available/);
});

test("words in the video's title cannot decide the message", () => {
  const log = [
    '[download] Destination: How to sign in to your account - timeout fix.webm',
    'ERROR: [youtube] x: Some brand new problem',
  ].join('\n');
  assert.equal(friendlyError(log), 'Some brand new problem');
});

test('without an ERROR line the last lines of output are still understood', () => {
  assert.match(friendlyError('PermissionError: [Errno 13] Permission denied'), /can't write to that folder/);
});

test('a failure is written to the log with yt-dlp\'s real output, and the log stays bounded', () => {
  logFailure('Download', 'https://youtu.be/x', 'Shown text', 'line one\nERROR: the real reason');
  const text = fs.readFileSync(logFile(), 'utf8');
  assert.match(text, /Download failed/);
  assert.match(text, /shown: Shown text/);
  assert.match(text, /ERROR: the real reason/);

  for (let i = 0; i < 80; i++) logFailure('Download', 'u' + i, 's', 'x'.repeat(5000) + '\nERROR: ' + i);
  const size = fs.statSync(logFile()).size;
  assert.ok(size < 260 * 1024, 'log stays near its size limit, was ' + size);
  const after = fs.readFileSync(logFile(), 'utf8');
  assert.match(after, /^\[\d{4}-/, 'starts at a whole entry');
  assert.match(after, /ERROR: 79/, 'newest entry is kept');
});

// A stand-in for yt-dlp: records its arguments, then fails the way YouTube does.
const FAKE = `
const fs = require('fs');
fs.writeFileSync(process.env.ARGS_FILE, JSON.stringify(process.argv.slice(2)));
console.error('[download] Destination: Some title.webm');
console.error('ERROR: unable to download video data: HTTP Error 403: Forbidden');
process.exit(1);
`;

test('a failed download shows the real cause, logs the output and enables the Node runtime', async () => {
  const fakePath = path.join(tmp, 'fake-ytdlp.js');
  const argsFile = path.join(tmp, 'args.json');
  process.env.ARGS_FILE = argsFile;
  fs.writeFileSync(fakePath, FAKE);
  fs.rmSync(logFile(), { force: true });

  const result = await downloadVideo(`node ${fakePath}`, 'https://www.youtube.com/watch?v=abcdefghijk', 'bestaudio/best', null, {});

  assert.equal(result.success, false);
  assert.match(result.error, /refused the download/);
  const args = JSON.parse(fs.readFileSync(argsFile, 'utf8'));
  assert.equal(args[args.indexOf('--js-runtimes') + 1], 'node');
  const text = fs.readFileSync(logFile(), 'utf8');
  assert.match(text, /HTTP Error 403: Forbidden/);
  assert.match(text, /watch\?v=abcdefghijk/);
});

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
