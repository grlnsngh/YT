// src/services/settings.js
// The app's preferences (everything except the download folder, which utils.js
// owns). Every value is checked before it is kept, so a hand-edited file or a
// misbehaving page can never put something unexpected in here.

const settingsFile = require('./settingsFile');

// Quality choices for playlists, queues and the default for single videos.
// Keep in step with src/utils/qualityOptions.js.
const QUALITIES = ['best', '2160', '1440', '1080', '720', '480', '360', 'mp3'];

// Languages offered for subtitles: [code, name]. The code goes to yt-dlp.
const SUBTITLE_LANGUAGES = [
  ['en', 'English'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'],
  ['pt', 'Portuguese'], ['it', 'Italian'], ['nl', 'Dutch'], ['pl', 'Polish'],
  ['ru', 'Russian'], ['tr', 'Turkish'], ['ar', 'Arabic'], ['hi', 'Hindi'],
  ['id', 'Indonesian'], ['ja', 'Japanese'], ['ko', 'Korean'], ['zh-Hans', 'Chinese (Simplified)'],
];

const THEMES = ['system', 'light', 'dark'];

// name -> { default, valid(value) }
const SCHEMA = {
  defaultQuality: { default: 'best', valid: (v) => QUALITIES.includes(v) },
  smartMode: { default: false, valid: (v) => typeof v === 'boolean' },
  saveSubtitles: { default: false, valid: (v) => typeof v === 'boolean' },
  subtitleLanguage: { default: 'en', valid: (v) => SUBTITLE_LANGUAGES.some(([code]) => code === v) },
  notifications: { default: true, valid: (v) => typeof v === 'boolean' },
  checkForUpdates: { default: true, valid: (v) => typeof v === 'boolean' },
  theme: { default: 'system', valid: (v) => THEMES.includes(v) },
};

const defaults = () => Object.fromEntries(Object.entries(SCHEMA).map(([k, s]) => [k, s.default]));

let cache = null;

// Saved values that are still valid, on top of the defaults.
function load() {
  const saved = settingsFile.readAll();
  const values = defaults();
  for (const [key, spec] of Object.entries(SCHEMA)) {
    if (key in saved && spec.valid(saved[key])) values[key] = saved[key];
  }
  return values;
}

function getAll() {
  if (!cache) cache = load();
  return { ...cache };
}

function get(key) {
  return getAll()[key];
}

// Returns { success: true, settings } or { success: false, error }.
function set(key, value) {
  if (!Object.prototype.hasOwnProperty.call(SCHEMA, key)) return { success: false, error: 'Unknown setting.' };
  if (!SCHEMA[key].valid(value)) return { success: false, error: 'That value is not allowed for this setting.' };
  const next = { ...getAll(), [key]: value };
  cache = next;
  settingsFile.update({ [key]: value });
  return { success: true, settings: { ...next } };
}

// Regional variants of a language that YouTube labels separately. A broad
// pattern like "en-.*" must NOT be used: yt-dlp matches case-insensitively and
// would also fetch YouTube's auto-translated tracks (en-de, en-fr ...), which
// are slow, rate-limited and not what anyone asked for.
const REGIONAL_VARIANTS = {
  en: ['US', 'GB'],
  es: ['419', 'MX', 'ES'],
  pt: ['BR', 'PT'],
  fr: ['CA'],
};

// The text for yt-dlp's --sub-langs: the language and its known regional variants.
function subtitleLangPattern(code) {
  const lang = SUBTITLE_LANGUAGES.some(([c]) => c === code) ? code : 'en';
  return [lang, ...(REGIONAL_VARIANTS[lang] || []).map((r) => `${lang}-${r}`)].join(',');
}

// For tests: forget what was loaded.
function resetCache() {
  cache = null;
}

module.exports = {
  QUALITIES,
  SUBTITLE_LANGUAGES,
  THEMES,
  getAll,
  get,
  set,
  subtitleLangPattern,
  resetCache,
};
