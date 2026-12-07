// src/services/settingsFile.js
// The one settings.json in the app's per-user data folder. Several modules keep
// their own keys in it (the download folder in utils.js, everything else in
// settings.js), so every write reads the file again and changes only its own
// keys. Nothing is cached here.

const path = require('node:path');
const fs = require('fs');

// The app's per-user data folder. YTDL_SETTINGS_DIR lets tests keep clear of the real one.
function getSettingsDir() {
  if (process.env.YTDL_SETTINGS_DIR) return process.env.YTDL_SETTINGS_DIR;
  const { app } = require('electron');
  return app.getPath('userData');
}

const settingsFile = () => path.join(getSettingsDir(), 'settings.json');

// Everything saved so far; {} when there is no file or it can't be read.
function readAll() {
  try {
    const saved = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

// Merge `patch` into the file. Returns false (and never throws) if it can't be
// written: failing to remember a preference must never break a download.
function update(patch) {
  try {
    fs.mkdirSync(getSettingsDir(), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify({ ...readAll(), ...patch }, null, 2));
    return true;
  } catch {
    return false;
  }
}

module.exports = { getSettingsDir, readAll, update };
