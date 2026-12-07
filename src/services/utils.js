// src/services/utils.js
// Utility functions for Electron main process: where downloads are saved, and
// remembering that choice between launches.

const path = require('node:path');
const fs = require('fs');
const os = require('os');
const settingsFile = require('./settingsFile');

// Use config or env for download dir
const config = require('../config.json');

let customDownloadPath = null;
let settingsLoaded = false;

// The folder the user chose is kept in settings.json next to the preferences
// (settings.js owns those; each module only touches its own keys).
function loadSettingsOnce() {
  if (settingsLoaded) return;
  settingsLoaded = true;
  const saved = settingsFile.readAll();
  if (typeof saved.downloadDir === 'string' && saved.downloadDir) {
    customDownloadPath = saved.downloadDir;
  }
}

function saveSettings() {
  settingsFile.update({ downloadDir: customDownloadPath || null });
}

function getDownloadsDir() {
  // The default location: config, otherwise ~/Downloads/YT-Downloads
  return config.downloadsDir || path.join(os.homedir(), 'Downloads', 'YT-Downloads');
}

// Where files go right now: an env override (tests), the folder the user chose
// (remembered across launches), or the default. If the chosen folder has
// disappeared (e.g. an unplugged drive) we quietly fall back to the default.
function getCurrentDownloadDir() {
  loadSettingsOnce();
  const candidates = [
    process.env.YTDL_DOWNLOAD_DIR,
    customDownloadPath,
    getDownloadsDir(),
  ].filter(Boolean);
  for (const dir of candidates) {
    try {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      return dir;
    } catch {
      // try the next one
    }
  }
  return getDownloadsDir();
}

function setCustomDownloadPath(dir) {
  loadSettingsOnce();
  customDownloadPath = dir || null;
  saveSettings();
}

function getCustomDownloadPath() {
  loadSettingsOnce();
  return customDownloadPath;
}

// For the UI: the real folder, and whether it's the default one.
function describeDownloadDir() {
  const current = getCurrentDownloadDir();
  return { path: current, isDefault: path.resolve(current) === path.resolve(getDownloadsDir()) };
}

module.exports = {
  getDownloadsDir,
  getCurrentDownloadDir,
  setCustomDownloadPath,
  getCustomDownloadPath,
  describeDownloadDir,
};
