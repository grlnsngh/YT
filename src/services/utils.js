// src/services/utils.js
// Utility functions for Electron main process: where downloads are saved, and
// remembering that choice between launches.

const path = require('node:path');
const fs = require('fs');
const os = require('os');

// Use config or env for download dir
const config = require('../config.json');

let customDownloadPath = null;
let settingsLoaded = false;

// The app's per-user data folder (settings live here). YTDL_SETTINGS_DIR lets
// tests keep clear of the real one.
function getSettingsDir() {
  if (process.env.YTDL_SETTINGS_DIR) return process.env.YTDL_SETTINGS_DIR;
  const { app } = require('electron');
  return app.getPath('userData');
}

const settingsFile = () => path.join(getSettingsDir(), 'settings.json');

function loadSettingsOnce() {
  if (settingsLoaded) return;
  settingsLoaded = true;
  try {
    const saved = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
    if (saved && typeof saved.downloadDir === 'string' && saved.downloadDir) {
      customDownloadPath = saved.downloadDir;
    }
  } catch {
    // no settings yet, or unreadable: start from defaults
  }
}

function saveSettings() {
  try {
    fs.mkdirSync(getSettingsDir(), { recursive: true });
    fs.writeFileSync(
      settingsFile(),
      JSON.stringify({ downloadDir: customDownloadPath || null }, null, 2)
    );
  } catch {
    // failing to remember a preference must never break a download
  }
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
