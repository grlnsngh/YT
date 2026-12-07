const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const security = require('../src/services/security');

test('in development only the dev server counts as our page', () => {
  security.configure({ isPackaged: false, appDir: 'D:/app' });
  assert.equal(security.isTrustedUrl('http://localhost:3000/'), true);
  assert.equal(security.isTrustedUrl('http://localhost:3000/#/x'), true);
  for (const bad of ['http://localhost:3001/', 'http://127.0.0.1:3000/', 'https://evil.example/', 'file:///C:/x.html',
    'http://localhost:3000.evil.example/', '', null, undefined, 'not a url']) {
    assert.equal(security.isTrustedUrl(bad), false, String(bad));
  }
});

test('when packaged only the bundled index.html counts as our page', () => {
  const appDir = path.join(os.tmpdir(), 'Video Downloader', 'resources', 'app.asar');
  security.configure({ isPackaged: true, appDir });
  const index = pathToFileURL(path.join(appDir, 'build', 'index.html')).href;
  assert.equal(security.isTrustedUrl(index), true);
  assert.equal(security.isTrustedUrl(index + '#/home'), true);
  for (const bad of ['http://localhost:3000/', 'https://evil.example/', 'file:///C:/Windows/win.ini',
    pathToFileURL(path.join(appDir, 'build', 'other.html')).href,
    pathToFileURL(path.join(appDir, '..', 'evil', 'build', 'index.html')).href,
    'data:text/html,<h1>x</h1>']) {
    assert.equal(security.isTrustedUrl(bad), false, bad);
  }
});

test('the chosen download folder is remembered between launches', () => {
  const settingsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ytdl-settings-'));
  const chosen = fs.mkdtempSync(path.join(os.tmpdir(), 'ytdl-chosen-'));
  process.env.YTDL_SETTINGS_DIR = settingsDir;
  delete process.env.YTDL_DOWNLOAD_DIR;
  const load = () => { delete require.cache[require.resolve('../src/services/utils')]; return require('../src/services/utils'); };
  try {
    const first = load();
    assert.equal(first.describeDownloadDir().isDefault, true);
    first.setCustomDownloadPath(chosen);

    const second = load(); // a fresh start of the app
    assert.equal(second.getCurrentDownloadDir(), chosen);
    assert.equal(second.describeDownloadDir().isDefault, false);

    // the chosen folder vanishes (unplugged drive): fall back to the default, don't crash
    fs.rmSync(chosen, { recursive: true, force: true });
    fs.writeFileSync(path.join(settingsDir, 'settings.json'), JSON.stringify({ downloadDir: 'Z:\\definitely\\not\\here\\' + Date.now() }));
    const third = load();
    assert.equal(path.resolve(third.getCurrentDownloadDir()), path.resolve(third.getDownloadsDir()));
  } finally {
    delete process.env.YTDL_SETTINGS_DIR;
    fs.rmSync(settingsDir, { recursive: true, force: true });
    fs.rmSync(chosen, { recursive: true, force: true });
  }
});

test('a corrupt settings file is ignored rather than crashing', () => {
  const settingsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ytdl-settings-'));
  fs.writeFileSync(path.join(settingsDir, 'settings.json'), '{ this is not json');
  process.env.YTDL_SETTINGS_DIR = settingsDir;
  try {
    delete require.cache[require.resolve('../src/services/utils')];
    const utils = require('../src/services/utils');
    assert.ok(utils.getCurrentDownloadDir());
  } finally {
    delete process.env.YTDL_SETTINGS_DIR;
    fs.rmSync(settingsDir, { recursive: true, force: true });
  }
});
