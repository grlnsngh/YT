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

module.exports = { isPlaylistOnlyUrl, PLAYLIST_MESSAGE };
