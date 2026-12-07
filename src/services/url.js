// src/services/url.js
// Small helpers for deciding what kind of YouTube link we were given.

const PLAYLIST_MESSAGE =
  "That link is a playlist, and this app downloads one video at a time. " +
  "Open a single video and paste its link instead.";

// True for links that point at a playlist and no particular video, e.g.
// youtube.com/playlist?list=... (a watch link that merely *carries* a list=
// parameter is fine: with --no-playlist yt-dlp only handles that one video).
function isPlaylistOnlyUrl(url) {
  try {
    const u = new URL(url);
    if (!/(^|\.)youtube\.com$/i.test(u.hostname)) return false;
    if (!u.searchParams.has("list")) return false;
    if (u.pathname === "/playlist") return true;
    return u.pathname === "/watch" && !u.searchParams.has("v");
  } catch {
    return false;
  }
}

const INVALID_URL_MESSAGE =
  "That doesn't look like a web link. Paste a full link that starts with https://";

// Returns a clean http(s) URL, or null if the input isn't one. Anything that
// could be mistaken for a command-line option (starts with "-") is rejected,
// since the link is handed to yt-dlp as an argument.
function normalizeMediaUrl(input) {
  if (typeof input !== "string") return null;
  let text = input.trim();
  if (!text || text.length > 2048 || /\s/.test(text) || text.startsWith("-")) return null;
  // Allow "youtube.com/watch?v=..." typed without the scheme.
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text) && /^[\w-]+(\.[\w-]+)+(\/|$)/.test(text)) {
    text = `https://${text}`;
  }
  try {
    const u = new URL(text);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

// A yt-dlp format selector we generate or accept: letters, digits and the
// selector punctuation only, so it can never be mistaken for anything else.
function isSafeFormat(format) {
  return typeof format === "string" && format.length > 0 && format.length <= 200 &&
    /^[\w\[\]<>=!+\/,.*()&|^$ -]+$/.test(format) && !format.startsWith("-");
}

// Streaming services that protect their videos with DRM (encryption tied to a
// licensed player). They can't be downloaded, and this app doesn't try.
const DRM_SITES = [
  [/(^|\.)netflix\.com$/i, "Netflix"],
  [/(^|\.)primevideo\.com$/i, "Prime Video"],
  [/(^|\.)disneyplus\.com$/i, "Disney+"],
  [/(^|\.)hotstar\.com$/i, "Disney+ Hotstar"],
  [/(^|\.)hulu\.com$/i, "Hulu"],
  [/(^|\.)(max|hbomax)\.com$/i, "Max"],
  [/(^|\.)peacocktv\.com$/i, "Peacock"],
  [/(^|\.)paramountplus\.com$/i, "Paramount+"],
  [/^tv\.apple\.com$/i, "Apple TV+"],
  [/(^|\.)chaupal\.com$/i, "Chaupal"],
];

// The name of the DRM-protected service this link belongs to, or null.
function drmSiteName(url) {
  try {
    const u = new URL(url);
    const hit = DRM_SITES.find(([re]) => re.test(u.hostname));
    if (hit) return hit[1];
    // Amazon's video store lives on the shopping domains.
    if (/(^|\.)amazon\.[a-z.]+$/i.test(u.hostname) && /^\/(gp\/video|video|-\/[a-z]+\/gp\/video)\b/i.test(u.pathname)) {
      return "Prime Video";
    }
  } catch {
    // not a URL: nothing to say
  }
  return null;
}

function drmMessage(name) {
  return `${name} protects its videos with DRM, which this app can't download (and doesn't try to get around). ` +
    "Links from YouTube and many other open sites work.";
}

// A ready-to-show message when the link is on a DRM service, else null.
function unsupportedSiteMessage(url) {
  const name = drmSiteName(url);
  return name ? drmMessage(name) : null;
}

module.exports = {
  isPlaylistOnlyUrl,
  PLAYLIST_MESSAGE,
  INVALID_URL_MESSAGE,
  normalizeMediaUrl,
  isSafeFormat,
  drmSiteName,
  unsupportedSiteMessage,
};
