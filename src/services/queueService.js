// src/services/queueService.js
// Downloads a list of links one after another ("the queue").
//
// Unlike a playlist, the links can come from anywhere, share one quality choice
// and are saved straight into the download folder. Each link is its own yt-dlp
// run (via downloadService.downloadVideo), so one bad link never stops the rest,
// and cancelling is clean.

const path = require("node:path");
const fs = require("fs");
const downloadService = require("./downloadService");
const { qualityToFormat } = require("./playlistService");
const { getCurrentDownloadDir } = require("./utils");
const { killProcessTree } = require("./process");
const jobs = require("./jobs");

const MAX_LINKS = 100;

let active = null; // { cancelled, proc } while a queue is running
let lastFolder = null;

// payload: { links: [url, ...], quality, subtitles }
async function downloadQueue(ytdlpCommand, payload, mainWindow) {
  if (!ytdlpCommand) return { success: false, error: "yt-dlp command not set" };
  if (active) return { success: false, error: "A queue is already downloading." };

  const links = ((payload && payload.links) || []).filter((l) => typeof l === "string").slice(0, MAX_LINKS);
  if (links.length === 0) return { success: false, error: "No links to download." };

  const send = (channel, data) => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, data);
  };

  const state = { cancelled: false, proc: null };
  active = state;

  const folder = getCurrentDownloadDir();
  fs.mkdirSync(folder, { recursive: true });
  lastFolder = folder;

  const format = qualityToFormat(payload.quality);
  const subtitles = payload.subtitles === true;
  const total = links.length;
  const results = []; // one per finished link: { url, ok, title?, filePath?, error? }
  let downloaded = 0;

  // Keep the PC awake and show overall progress on the taskbar for the whole job.
  jobs.beginJob();
  try {
    for (let i = 0; i < total; i++) {
      if (state.cancelled) break;
      const url = links[i];
      send("queue-progress", { phase: "item-start", position: i + 1, total, url });
      jobs.setTaskbarProgress(mainWindow, i / total);

      let best = 0; // video and audio download as two passes; keep the bar from stepping back
      const result = await downloadService.downloadVideo(ytdlpCommand, url, format, mainWindow, {
        subtitles,
        progressChannel: "queue-item-progress",
        onProcess: (proc) => (state.proc = proc),
        isCancelled: () => state.cancelled,
        onProgress: (pct) => {
          best = Math.max(best, pct);
          jobs.setTaskbarProgress(mainWindow, (i + best / 100) / total);
        },
      });

      if (result.cancelled) break;
      const ok = !!result.success;
      const entry = ok
        ? {
            url,
            ok,
            filePath: result.filePath || null,
            title: result.filePath ? path.parse(result.filePath).name : null,
          }
        : { url, ok, error: result.error || "Download failed" };
      if (ok) downloaded++;
      results.push(entry);
      send("queue-progress", {
        phase: "item-done",
        position: i + 1,
        total,
        downloaded,
        failed: results.length - downloaded,
        ...entry,
      });
    }
  } finally {
    active = null;
    jobs.endJob(mainWindow);
  }

  const failed = results.filter((r) => !r.ok).map(({ url, error }) => ({ url, error }));
  const summary = {
    success: !state.cancelled && failed.length === 0,
    cancelled: state.cancelled,
    downloaded,
    failed,
    results,
    total,
    folder,
  };
  if (!state.cancelled) {
    jobs.notify(
      mainWindow,
      failed.length === 0 ? "Queue finished" : "Queue finished with errors",
      `${downloaded} of ${total} download${total === 1 ? "" : "s"} saved` +
        (failed.length ? `, ${failed.length} failed.` : ".")
    );
  }
  send("queue-complete", summary);
  return summary;
}

function cancelQueue() {
  if (!active) return false;
  active.cancelled = true;
  killProcessTree(active.proc);
  return true;
}

// Only ever opens the download folder the app itself used, never a path from the UI.
function getLastFolder() {
  return lastFolder;
}

module.exports = { downloadQueue, cancelQueue, getLastFolder, MAX_LINKS };
