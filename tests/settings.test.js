'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pickFormatForPreset, presetForLabel } = require('../src/utils/qualityOptions');

// A fresh settings folder and fresh copies of the modules, like a new app start.
function freshApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ytdl-set-'));
  process.env.YTDL_SETTINGS_DIR = dir;
  delete process.env.YTDL_DOWNLOAD_DIR;
  const load = () => {
    for (const m of ['settings', 'settingsFile', 'utils']) delete require.cache[require.resolve(`../src/services/${m}`)];
    return { settings: require('../src/services/settings'), utils: require('../src/services/utils') };
  };
  return { dir, load, done: () => { delete process.env.YTDL_SETTINGS_DIR; fs.rmSync(dir, { recursive: true, force: true }); } };
}

test('settings start at sensible defaults', () => {
  const app = freshApp();
  try {
    const { settings } = app.load();
    assert.deepEqual(settings.getAll(), {
      defaultQuality: 'best', smartMode: false, saveSubtitles: false, subtitleLanguage: 'en',
      notifications: true, checkForUpdates: true, theme: 'system',
    });
  } finally { app.done(); }
});

test('a valid change is kept across restarts', () => {
  const app = freshApp();
  try {
    let { settings } = app.load();
    assert.equal(settings.set('defaultQuality', '720').success, true);
    assert.equal(settings.set('theme', 'dark').success, true);
    assert.equal(settings.set('subtitleLanguage', 'pt').success, true);
    assert.equal(settings.set('notifications', false).success, true);
    ({ settings } = app.load()); // app restarted
    assert.equal(settings.get('defaultQuality'), '720');
    assert.equal(settings.get('theme'), 'dark');
    assert.equal(settings.get('subtitleLanguage'), 'pt');
    assert.equal(settings.get('notifications'), false);
    assert.equal(settings.get('checkForUpdates'), true); // untouched
  } finally { app.done(); }
});

test('unknown settings and bad values are refused and change nothing', () => {
  const app = freshApp();
  try {
    const { settings } = app.load();
    for (const [key, value] of [
      ['defaultQuality', '1; rm -rf'], ['defaultQuality', 720], ['theme', 'neon'], ['subtitleLanguage', 'xx'],
      ['subtitleLanguage', '--exec calc'], ['notifications', 'yes'], ['checkForUpdates', 1],
      ['downloadDir', 'C:\\Windows'], ['__proto__', {}], ['constructor', 'x'], ['', true],
    ]) {
      const r = settings.set(key, value);
      assert.equal(r.success, false, `${key}=${JSON.stringify(value)}`);
    }
    assert.deepEqual(settings.getAll(), { defaultQuality: 'best', smartMode: false, saveSubtitles: false, subtitleLanguage: 'en', notifications: true, checkForUpdates: true, theme: 'system' });
  } finally { app.done(); }
});

test('hand-edited junk in the file falls back to the defaults, valid values survive', () => {
  const app = freshApp();
  try {
    fs.writeFileSync(path.join(app.dir, 'settings.json'), JSON.stringify({ defaultQuality: 'ultra', theme: 'light', notifications: 'maybe', subtitleLanguage: 5 }));
    const { settings } = app.load();
    assert.equal(settings.get('defaultQuality'), 'best');
    assert.equal(settings.get('theme'), 'light');
    assert.equal(settings.get('notifications'), true);
    assert.equal(settings.get('subtitleLanguage'), 'en');
    fs.writeFileSync(path.join(app.dir, 'settings.json'), '[1,2,3]');
    assert.equal(app.load().settings.get('theme'), 'system');
  } finally { app.done(); }
});

test('preferences and the download folder share the file without erasing each other', () => {
  const app = freshApp();
  const chosen = fs.mkdtempSync(path.join(os.tmpdir(), 'ytdl-chosen-'));
  try {
    let { settings, utils } = app.load();
    settings.set('defaultQuality', '480');
    utils.setCustomDownloadPath(chosen);   // must keep defaultQuality
    settings.set('theme', 'light');        // must keep downloadDir
    ({ settings, utils } = app.load());
    assert.equal(settings.get('defaultQuality'), '480');
    assert.equal(settings.get('theme'), 'light');
    assert.equal(utils.getCurrentDownloadDir(), chosen);
  } finally { app.done(); fs.rmSync(chosen, { recursive: true, force: true }); }
});

test('subtitle languages: the chosen one and its regional variants, never translated tracks', () => {
  const { subtitleLangPattern } = require('../src/services/settings');
  // yt-dlp matches case-insensitively, so test the same way
  const matches = (code, track) => subtitleLangPattern(code).split(',').some((p) => new RegExp(`^(?:${p})$`, 'i').test(track));
  assert.equal(subtitleLangPattern('en'), 'en,en-US,en-GB'); // exactly what the app always used
  assert.equal(matches('en', 'en'), true);
  assert.equal(matches('en', 'en-US'), true);
  assert.equal(matches('en', 'en-GB'), true);
  for (const translated of ['en-orig', 'en-en', 'en-de', 'en-fr', 'en-ja']) assert.equal(matches('en', translated), false, translated);
  assert.equal(matches('en', 'fr'), false);
  assert.equal(matches('pt', 'pt-BR'), true);
  assert.equal(matches('ja', 'ja'), true);
  assert.equal(subtitleLangPattern('ja'), 'ja');
  assert.equal(matches('zh-Hans', 'zh-Hans'), true);
  assert.equal(subtitleLangPattern('--evil'), 'en,en-US,en-GB'); // unknown code falls back to English
});

test('yt-dlp gets the subtitle language from Settings', () => {
  const { subtitleArgs } = require('../src/services/downloadService');
  const args = subtitleArgs('de');
  assert.equal(args[args.indexOf('--sub-langs') + 1], 'de');
  assert.ok(args.includes('--write-subs'));
});

test('the default quality picks the right card for a video', () => {
  const cards = [
    { id: 'f2160', label: '2160p', kind: 'video' }, { id: 'f1080', label: '1080p', kind: 'video' },
    { id: 'f720', label: '720p', kind: 'video' }, { id: 'f360', label: '360p', kind: 'video' },
    { id: 'mp3', label: 'MP3', kind: 'audio' },
  ];
  assert.equal(pickFormatForPreset(cards, 'best'), 'f2160');
  assert.equal(pickFormatForPreset(cards, '1080'), 'f1080');
  assert.equal(pickFormatForPreset(cards, '1440'), 'f1080'); // no 1440 card: the best one below it
  assert.equal(pickFormatForPreset(cards, '480'), 'f360');
  assert.equal(pickFormatForPreset(cards, 'mp3'), 'mp3');
  assert.equal(pickFormatForPreset(cards.slice(0, 2), '240'), 'f1080'); // everything is taller: the smallest
  assert.equal(pickFormatForPreset([{ id: 'mp3', label: 'MP3', kind: 'audio' }], '720'), 'mp3'); // audio-only source
  assert.equal(pickFormatForPreset([], 'best'), null);
  assert.equal(presetForLabel('720p'), '720');
});

test('Smart mode is a yes/no setting that is kept across restarts', () => {
  const app = freshApp();
  try {
    let { settings } = app.load();
    assert.equal(settings.get('smartMode'), false);
    for (const bad of ['yes', 1, null, 'true']) {
      assert.equal(settings.set('smartMode', bad).success, false, String(bad));
    }
    assert.equal(settings.set('smartMode', true).success, true);
    ({ settings } = app.load());
    assert.equal(settings.get('smartMode'), true);
  } finally { app.done(); }
});
