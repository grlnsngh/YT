'use strict';
// An MP3 download must never touch a video that is already saved. yt-dlp turns
// "download the audio as Title.webm, convert, delete the original" into
// "convert and delete the saved Title.webm" when that file is already there,
// so MP3 jobs work in a private temporary folder.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ytdl-mp3-'));
process.env.YTDL_SETTINGS_DIR = path.join(tmp, 'settings');
process.env.YTDL_DOWNLOAD_DIR = path.join(tmp, 'saved');
fs.mkdirSync(process.env.YTDL_DOWNLOAD_DIR, { recursive: true });
const { outputArguments, downloadVideo } = require('../src/services/downloadService');

test('MP3 jobs get a private working folder; other formats are written in place', () => {
  const template = path.join(tmp, 'saved', '%(title)s.%(ext)s');
  const mp3 = outputArguments('mp3', template);
  assert.ok(mp3.workDir && fs.statSync(mp3.workDir).isDirectory());
  assert.notEqual(path.resolve(mp3.workDir), path.resolve(tmp, 'saved'));
  assert.equal(mp3.finalDir, path.join(tmp, 'saved'));
  assert.deepEqual(mp3.outputArgs, ['-o', path.join(mp3.workDir, '%(title)s.%(ext)s')]);
  fs.rmSync(mp3.workDir, { recursive: true, force: true });

  const video = outputArguments('bestvideo+bestaudio/best', template);
  assert.equal(video.workDir, null);
  assert.deepEqual(video.outputArgs, ['-o', template]);
});

// A stand-in for yt-dlp that writes where -o says, as the real one does.
const FAKE = `
const fs = require('fs');
const a = process.argv.slice(2);
const out = a[a.indexOf('-o') + 1].replace('%(title)s', 'Clip').replace('%(ext)s', 'mp3');
if (fs.existsSync(out)) { console.log('would overwrite'); process.exit(3); }
fs.writeFileSync(out, 'new mp3');
console.log('[ExtractAudio] Destination: ' + out);
`;

test('an MP3 download leaves a saved video alone, reports the real file and cleans up', async () => {
  const saved = process.env.YTDL_DOWNLOAD_DIR;
  const fakePath = path.join(tmp, 'fake-ytdlp.js');
  fs.writeFileSync(fakePath, FAKE);
  fs.writeFileSync(path.join(saved, 'Clip.webm'), 'my saved video');
  fs.writeFileSync(path.join(saved, 'Clip.mp3'), 'older mp3');
  const before = new Set(fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('video-downloader-')));

  const result = await downloadVideo(`node ${fakePath}`, 'https://www.youtube.com/watch?v=abcdefghijk', 'mp3', null, {});

  assert.equal(result.success, true, result.error);
  assert.equal(result.filePath, path.join(saved, 'Clip.mp3'));
  assert.equal(fs.readFileSync(path.join(saved, 'Clip.mp3'), 'utf8'), 'new mp3');
  assert.equal(fs.readFileSync(path.join(saved, 'Clip.webm'), 'utf8'), 'my saved video');
  await new Promise((r) => setTimeout(r, 300));
  const left = fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('video-downloader-') && !before.has(n));
  assert.deepEqual(left, [], 'working folder removed');
});

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
