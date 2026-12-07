// src/services/downloadService.js
// Handles yt-dlp, ffmpeg, and download logic for Electron main process

const path = require("node:path");
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const { getCurrentDownloadDir } = require("./utils");
const { splitCommand } = require("./command");
const { isPlaylistOnlyUrl, PLAYLIST_MESSAGE } = require("./url");

// Folder holding ffmpeg.exe, passed to yt-dlp so it can merge video + audio.
// Null means "let yt-dlp find ffmpeg itself" (e.g. one on PATH).
let ffmpegLocation = null;
function setFfmpegLocation(dir) {
  ffmpegLocation = dir || null;
}

// Where to look for yt-dlp when running from source (not the installed app):
// a copy beside the project, then anything on PATH.
function devYtDlpCandidates(appDir) {
  return [
    path.join(appDir, "yt-dlp.exe"),
    "yt-dlp",
    "python -m yt_dlp",
    "py -m yt_dlp",
    "python3 -m yt_dlp",
  ];
}

// Return the first command in `possibleCommands` that runs `--version` OK.
async function checkYtDlp(possibleCommands) {
  return new Promise((resolve) => {
    let commandIndex = 0;
    function tryNextCommand() {
      if (commandIndex >= possibleCommands.length) {
        resolve({ found: false, command: null });
        return;
      }
      const cmd = possibleCommands[commandIndex];
      const { file, args } = splitCommand(cmd);
      const ytdlp = spawn(file, [...args, "--version"], { windowsHide: true });
      ytdlp.on("close", (code) => {
        if (code === 0) {
          resolve({ found: true, command: cmd });
        } else {
          commandIndex++;
          tryNextCommand();
        }
      });
      ytdlp.on("error", () => {
        commandIndex++;
        tryNextCommand();
      });
    }
    tryNextCommand();
  });
}

// Check if system FFmpeg is available (synchronous)
function checkSystemFFmpeg() {
  try {
    const { execSync } = require("child_process");
    execSync("ffmpeg -version", { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

// Check if FFmpeg is available (async). `managedDir` is the folder the app
// downloads ffmpeg into; `devDir` (optional) is a project folder to also check
// when running from source. Falls back to ffmpeg on PATH.
// Resolves to { found, location } where location is the folder to hand to
// yt-dlp (null when ffmpeg is only on PATH).
async function checkFFmpeg(managedDir, devDir) {
  return new Promise((resolve) => {
    if (managedDir && fs.existsSync(path.join(managedDir, "ffmpeg.exe"))) {
      resolve({ found: true, location: managedDir });
      return;
    }
    if (devDir && fs.existsSync(path.join(devDir, "ffmpeg.exe"))) {
      resolve({ found: true, location: devDir });
      return;
    }
    const ffmpeg = spawn("ffmpeg", ["-version"], { windowsHide: true });
    ffmpeg.on("close", (code) => {
      resolve({ found: code === 0, location: null });
    });
    ffmpeg.on("error", () => resolve({ found: false, location: null }));
  });
}

// Download video using yt-dlp.
// `opts` (all optional) lets other features reuse this, e.g. playlist downloads:
//   outputTemplate  - full yt-dlp -o template (default: <download dir>/%(title)s.%(ext)s)
//   progressChannel - IPC channel for progress events (default "download-progress")
//   onProcess(proc) - receives the child process so the caller can cancel it
//   isCancelled()   - when true at exit, resolves { success:false, cancelled:true }
async function downloadVideo(ytdlpCommand, url, format, mainWindow, opts = {}) {
  const progressChannel = opts.progressChannel || "download-progress";
  return new Promise((resolve, reject) => {
    if (!ytdlpCommand) {
      resolve({ success: false, error: "yt-dlp command not set", url });
      return;
    }
    if (isPlaylistOnlyUrl(url)) {
      resolve({ success: false, error: PLAYLIST_MESSAGE, url });
      return;
    }
    const downloadDir = getCurrentDownloadDir();
    const { file: mainCmd, args: baseArgs } = splitCommand(ytdlpCommand);
    const cmdArgs = [
      ...baseArgs,
      "--encoding",
      "utf-8",
      // A link like watch?v=X&list=RD... is a video that belongs to a playlist
      // or YouTube "Mix". Without this, yt-dlp would download the whole list.
      "--no-playlist",
      ...(ffmpegLocation ? ["--ffmpeg-location", ffmpegLocation] : []),
      url,
      "-f",
      format,
      "-o",
      opts.outputTemplate || path.join(downloadDir, "%(title)s.%(ext)s"),
    ];
    let errorOutput = "";
    const ytdlp = spawn(mainCmd, cmdArgs, { windowsHide: true });
    if (opts.onProcess) opts.onProcess(ytdlp);
    function handleProgressData(data) {
      const text = data.toString();
      errorOutput += text;
      const progressRegex = /\[download\]\s+(\d{1,3}\.\d)% of ([0-9.]+[KMG]?i?B)(?: at\s+([^ ]+\/s))?(?: ETA ([^\n\r]+))?/;
      const match = text.match(progressRegex);
      function parseBytes(str) {
        if (!str) return null;
        const units = {
          B: 1,
          KB: 1024,
          MB: 1024 * 1024,
          GB: 1024 * 1024 * 1024,
        };
        const m = str.match(/([0-9.]+)\s*([KMG]?i?B)/i);
        if (!m) return null;
        let num = parseFloat(m[1]);
        let unit = m[2].toUpperCase().replace("IB", "B");
        return num * (units[unit] || 1);
      }
      if (match && mainWindow) {
        const percent = parseFloat(match[1]);
        const total = parseBytes(match[2]);
        const downloaded = total && percent ? (percent / 100) * total : null;
        const speed = match[3] || null;
        const eta = match[4] || null;
        let status = text.replace(/^\[download\]/, "").trim();
        mainWindow.webContents.send(progressChannel, {
          progress: percent,
          downloaded,
          total,
          status,
          speed,
          eta,
        });
      } else if (mainWindow) {
        // Try to extract percent from any [download] line
        const percentMatch = text.match(/\[download\]\s+(\d{1,3}\.\d)%/);
        let progress = undefined;
        if (percentMatch) {
          progress = parseFloat(percentMatch[1]);
        }
        let status = text.replace(/^\[download\]/, "").trim();
        mainWindow.webContents.send(progressChannel, progress !== undefined ? { progress, status } : { status });
      }
    }
    ytdlp.stderr.on("data", handleProgressData);
    ytdlp.stdout.on("data", handleProgressData);
    ytdlp.on("close", (code) => {
      if (opts.isCancelled && opts.isCancelled()) {
        resolve({ success: false, cancelled: true, url });
      } else if (code === 0) {
        resolve({ success: true, url });
      } else {
        resolve({ success: false, error: errorOutput || "yt-dlp failed", url });
      }
    });
    ytdlp.on("error", (err) => {
      resolve({
        success: false,
        error: "Failed to start yt-dlp: " + err.message,
        url,
      });
    });
  });
}

// Get video information
async function getVideoInfo(ytdlpCommand, url) {
  return new Promise((resolve, reject) => {
    if (!ytdlpCommand) {
      reject(new Error("yt-dlp command not set"));
      return;
    }
    if (isPlaylistOnlyUrl(url)) {
      reject(new Error(PLAYLIST_MESSAGE));
      return;
    }
    const { file: mainCmd, args: baseArgs } = splitCommand(ytdlpCommand);
    const cmdArgs = [
      ...baseArgs,
      "--encoding",
      "utf-8",
      "-j",
      "--no-playlist",
      url,
    ];
    let output = "";
    let errorOutput = "";
    const ytdlp = spawn(mainCmd, cmdArgs, { windowsHide: true });
    ytdlp.stdout.on("data", (data) => {
      output += data.toString();
    });
    ytdlp.stderr.on("data", (data) => {
      errorOutput += data.toString();
    });
    ytdlp.on("close", (code) => {
      if (code === 0) {
        try {
          const info = JSON.parse(output);
          resolve(info);
        } catch (err) {
          reject(new Error("Failed to parse yt-dlp output: " + err.message));
        }
      } else {
        reject(
          new Error("yt-dlp exited with code " + code + ": " + errorOutput)
        );
      }
    });
    ytdlp.on("error", (err) => {
      reject(new Error("Failed to start yt-dlp: " + err.message));
    });
  });
}

module.exports = {
  checkYtDlp,
  devYtDlpCandidates,
  checkSystemFFmpeg,
  checkFFmpeg,
  setFfmpegLocation,
  downloadVideo,
  getVideoInfo,
};
