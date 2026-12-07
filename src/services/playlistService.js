// src/services/playlistService.js
// Lists a YouTube playlist and downloads chosen videos from it, one at a time.
//
// Each video is its own yt-dlp run (via downloadService.downloadVideo) rather
// than one run for the whole list. That gives per-video progress, lets the user
// pick a subset, keeps going when one video is private or deleted, and makes
// cancelling clean.

const path = require("node:path");
const fs = require("fs");
const { spawn, execSync } = require("child_process");
const { splitCommand } = require("./command");
const { getCurrentDownloadDir } = require("./utils");
const downloadService = require("./downloadService");

// Cap how much of a very large playlist we list, to keep the UI responsive.
const MAX_PLAYLIST_ITEMS = 500;
const LIST_TIMEOUT_MS = 120000;
const VIDEO_ID = /^[\w-]{11}$/;

const MIX_MESSAGE =
  "That's a YouTube Mix, an endless auto-generated playlist, so it can't be downloaded as a playlist. " +
  "Open a single video from it, or paste the link of a normal playlist.";

// Quality presets offered for a whole playlist. "Up to N" means the best stream
// whose height is at most N, because not every video in a playlist has every
// resolution.
const QUALITY_PRESETS = ["best", "2160", "1440", "1080", "720", "480", "360", "audio"];

function qualityToFormat(quality) {
  if (quality === "audio") return "bestaudio";
  if (QUALITY_PRESETS.includes(quality) && quality !== "best") {
    return `bestvideo[height<=${quality}]+bestaudio/best[height<=${quality}]`;
  }
  return "bestvideo+bestaudio/best";
}

// Pull the playlist id out of any YouTube link that carries one.
function getListId(url) {
  try {
    return new URL(url).searchParams.get("list");
  } catch {
    return null;
  }
}

// A folder name that is valid on Windows.
function sanitizeFolderName(name) {
  const cleaned = String(name || "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .replace(/[. ]+$/g, "")
    .trim()
    .slice(0, 100);
  return cleaned || "Playlist";
}

// Last "ERROR: ..." line of yt-dlp's output, without the noisy prefix.
function shortError(text) {
  const lines = String(text || "").split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/ERROR:\s*(?:\[[^\]]+\]\s*[\w-]+:\s*)?(.+)/);
    if (m) return m[1].trim().slice(0, 200);
  }
  return "Download failed";
}

// ---------------------------------------------------------------------------
// Listing
// ---------------------------------------------------------------------------

// Turn yt-dlp's raw complaint about a playlist into something a person can act on.
function friendlyListError(message) {
  if (/HTTP Error (400|404)|does not exist|not available|unavailable|private|sign in|login|cookies/i.test(message)) {
    return "This playlist couldn't be opened. It may be private, deleted, or the link may be wrong.";
  }
  if (/getaddrinfo|network|timed out|Connection|Unable to download/i.test(message)) {
    return "Couldn't reach YouTube. Check your internet connection and try again.";
  }
  return message && message !== "Download failed" ? message : "Could not load the playlist.";
}

async function getPlaylistInfo(ytdlpCommand, url) {
  if (!ytdlpCommand) throw new Error("yt-dlp command not set");
  const listId = getListId(url);
  if (!listId) throw new Error("That link doesn't contain a playlist.");
  if (/^RD/.test(listId)) throw new Error(MIX_MESSAGE);

  const playlistUrl = `https://www.youtube.com/playlist?list=${encodeURIComponent(listId)}`;
  const { file, args } = splitCommand(ytdlpCommand);
  const cmdArgs = [
    ...args,
    "--encoding", "utf-8",
    "--no-warnings",
    "--flat-playlist",
    "--playlist-end", String(MAX_PLAYLIST_ITEMS),
    "-J",
    playlistUrl,
  ];

  const output = await new Promise((resolve, reject) => {
    const proc = spawn(file, cmdArgs, { windowsHide: true });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error("Loading the playlist took too long. Please try again."));
    }, LIST_TIMEOUT_MS);
    proc.stdout.on("data", (d) => (out += d));
    proc.stderr.on("data", (d) => (err += d));
    proc.on("error", (e) => {
      clearTimeout(timer);
      reject(new Error("Failed to start yt-dlp: " + e.message));
    });
    proc.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(out);
      else reject(new Error(friendlyListError(shortError(err))));
    });
  });

  let data;
  try {
    data = JSON.parse(output);
  } catch {
    throw new Error("Could not read the playlist details.");
  }

  const entries = (data.entries || [])
    .filter((e) => e && e.id && VIDEO_ID.test(e.id))
    .map((e, i) => ({
      id: e.id,
      index: i + 1, // position in the playlist (kept even if the user picks a subset)
      title: e.title || "Untitled",
      duration: e.duration || null,
      channel: e.channel || e.uploader || null,
      available: !/^\[(Private|Deleted) video\]$/i.test(e.title || ""),
    }));

  if (entries.length === 0) throw new Error("This playlist has no videos you can download.");

  const reported = data.playlist_count || entries.length;
  return {
    id: listId,
    url: playlistUrl,
    title: data.title || "Playlist",
    channel: data.channel || data.uploader || null,
    count: entries.length,
    totalReported: reported,
    truncated: reported > entries.length,
    entries,
  };
}

// ---------------------------------------------------------------------------
// Downloading
// ---------------------------------------------------------------------------

let active = null; // { cancelled, proc } while a playlist download is running
let lastFolder = null;

function killTree(proc) {
  if (!proc || !proc.pid) return;
  try {
    // yt-dlp.exe is a launcher that spawns a child, so kill the whole tree.
    execSync(`taskkill /PID ${proc.pid} /T /F`, { stdio: "ignore" });
  } catch {
    try { proc.kill(); } catch {}
  }
}

// payload: { title, count, quality, entries: [{ id, index, title }] }
async function downloadPlaylist(ytdlpCommand, payload, mainWindow) {
  if (!ytdlpCommand) return { success: false, error: "yt-dlp command not set" };
  if (active) return { success: false, error: "A playlist download is already running." };

  const entries = (payload.entries || []).filter((e) => e && VIDEO_ID.test(e.id));
  if (entries.length === 0) return { success: false, error: "No videos selected." };

  const send = (channel, data) => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, data);
  };

  const state = { cancelled: false, proc: null };
  active = state;

  const folder = path.join(getCurrentDownloadDir(), sanitizeFolderName(payload.title));
  fs.mkdirSync(folder, { recursive: true });
  lastFolder = folder;

  const format = qualityToFormat(payload.quality);
  const padWidth = String(Math.max(payload.count || 0, ...entries.map((e) => e.index || 0), 1)).length;
  const total = entries.length;
  const failed = [];
  let downloaded = 0;

  try {
    for (let i = 0; i < total; i++) {
      if (state.cancelled) break;
      const entry = entries[i];
      send("playlist-progress", { phase: "item-start", position: i + 1, total, index: entry.index, title: entry.title });

      const prefix = String(entry.index || i + 1).padStart(padWidth, "0");
      const result = await downloadService.downloadVideo(
        ytdlpCommand,
        `https://www.youtube.com/watch?v=${entry.id}`,
        format,
        mainWindow,
        {
          outputTemplate: path.join(folder, `${prefix} - %(title)s.%(ext)s`),
          progressChannel: "playlist-item-progress",
          onProcess: (proc) => (state.proc = proc),
          isCancelled: () => state.cancelled,
        }
      );

      if (result.cancelled) break;
      if (result.success) {
        downloaded++;
      } else {
        failed.push({ index: entry.index, title: entry.title, error: shortError(result.error) });
      }
      send("playlist-progress", {
        phase: "item-done",
        position: i + 1,
        total,
        ok: !!result.success,
        downloaded,
        failed: failed.length,
      });
    }
  } finally {
    active = null;
  }

  const summary = {
    success: !state.cancelled && failed.length === 0,
    cancelled: state.cancelled,
    downloaded,
    failed,
    total,
    folder,
  };
  send("playlist-complete", summary);
  return summary;
}

function cancelPlaylist() {
  if (!active) return false;
  active.cancelled = true;
  killTree(active.proc);
  return true;
}

// Only ever opens the folder this module created, never a path from the UI.
function getLastFolder() {
  return lastFolder;
}

module.exports = {
  getPlaylistInfo,
  downloadPlaylist,
  cancelPlaylist,
  getLastFolder,
  // exported for tests
  qualityToFormat,
  sanitizeFolderName,
  shortError,
};
