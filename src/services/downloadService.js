// src/services/downloadService.js
// Handles yt-dlp, ffmpeg, and download logic for Electron main process

const path = require("node:path");
const os = require("node:os");
const { spawn } = require("child_process");
const { StringDecoder } = require("node:string_decoder");
const fs = require("fs");
const { getCurrentDownloadDir } = require("./utils");
const { splitCommand, JS_RUNTIME_ARGS } = require("./command");
const { logFailure } = require("./errorLog");
const {
  isPlaylistOnlyUrl,
  PLAYLIST_MESSAGE,
  INVALID_URL_MESSAGE,
  normalizeMediaUrl,
  isSafeFormat,
  unsupportedSiteMessage,
} = require("./url");
const { friendlyError } = require("./errors");
const { killProcessTree } = require("./process");
const jobs = require("./jobs");
const settings = require("./settings");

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

const canSend = (win) => win && !win.isDestroyed();

// Lines in yt-dlp's output that name the file being written.
const FILE_LINES = [
  { re: /\[Merger\] Merging formats into "(.+)"/, final: true },
  { re: /\[ExtractAudio\] Destination: (.+)/, final: true },
  { re: /\[download\] Destination: (.+)/, final: false },
  { re: /\[download\] (.+) has already been downloaded/, final: false },
];

// Where yt-dlp writes. An MP3 is made by downloading the audio (often a .webm)
// and converting it, then deleting the original. If a video with the same name
// and extension is already saved in the folder, yt-dlp sees "already
// downloaded", converts THAT one and deletes it (a real way to lose a saved
// video). So MP3 jobs run in a private temporary folder, where no such file can
// exist, and only the finished .mp3 is moved into the download folder.
function outputArguments(format, template) {
  if (format === "mp3") {
    try {
      const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "video-downloader-"));
      return {
        workDir,
        finalDir: path.dirname(template),
        outputArgs: ["-o", path.join(workDir, path.basename(template))],
      };
    } catch {
      // no temporary folder available: fall back to the plain way
    }
  }
  return { workDir: null, finalDir: null, outputArgs: ["-o", template] };
}

// Moves a finished file out of the working folder; returns its new path.
function moveOutOfWorkDir(file, finalDir) {
  const target = path.join(finalDir, path.basename(file));
  fs.mkdirSync(finalDir, { recursive: true });
  try {
    fs.renameSync(file, target);
  } catch {
    // a different drive: copy, then remove the original
    fs.copyFileSync(file, target);
    fs.rmSync(file, { force: true });
  }
  return target;
}

// yt-dlp options for the chosen format. "mp3" is our own word, not a yt-dlp
// selector: take the best audio and convert it.
function formatArgs(format) {
  if (format === "mp3") {
    return ["-f", "bestaudio/best", "-x", "--audio-format", "mp3", "--audio-quality", "0"];
  }
  return ["-f", format];
}

// Subtitles in the language chosen in Settings (English by default), saved as
// .srt beside the video: manual ones when they exist, otherwise YouTube's
// automatic captions. A failed subtitle fetch is only a warning for yt-dlp, so
// it never fails the video itself.
function subtitleArgs(language = settings.get("subtitleLanguage")) {
  return [
    "--write-subs",
    "--write-auto-subs",
    "--sub-langs",
    settings.subtitleLangPattern(language),
    ...(ffmpegLocation ? ["--convert-subs", "srt"] : []),
  ];
}

// Download video using yt-dlp.
// `opts` (all optional) lets other features reuse this, e.g. playlist downloads:
//   outputTemplate  - full yt-dlp -o template (default: <download dir>/%(title)s.%(ext)s)
//   progressChannel - IPC channel for progress events (default "download-progress")
//   onProcess(proc) - receives the child process so the caller can cancel it
//   isCancelled()   - when true at exit, resolves { success:false, cancelled:true }
//   onProgress(pct) - called with the download percentage (0-100)
//   onProcessing()  - called when yt-dlp starts merging / converting
//   subtitles       - also save English subtitles (.srt) next to the video
// `format` may be the word "mp3": the audio is converted to an MP3 file.
// Resolves { success, filePath?, error?, details?, cancelled?, url }.
async function downloadVideo(ytdlpCommand, url, format, mainWindow, opts = {}) {
  const progressChannel = opts.progressChannel || "download-progress";
  return new Promise((resolve) => {
    if (!ytdlpCommand) {
      resolve({ success: false, error: "yt-dlp command not set", url });
      return;
    }
    const safeUrl = normalizeMediaUrl(url);
    if (!safeUrl) {
      resolve({ success: false, error: INVALID_URL_MESSAGE, url });
      return;
    }
    if (!isSafeFormat(format)) {
      resolve({ success: false, error: "That format isn't valid. Pick one from the list.", url });
      return;
    }
    if (isPlaylistOnlyUrl(safeUrl)) {
      resolve({ success: false, error: PLAYLIST_MESSAGE, url });
      return;
    }
    const blocked = unsupportedSiteMessage(safeUrl);
    if (blocked) {
      resolve({ success: false, error: blocked, url });
      return;
    }
    const downloadDir = getCurrentDownloadDir();
    const { file: mainCmd, args: baseArgs } = splitCommand(ytdlpCommand);
    const { outputArgs, workDir, finalDir } = outputArguments(
      format,
      opts.outputTemplate || path.join(downloadDir, "%(title)s.%(ext)s")
    );
    const removeWorkDir = () => {
      if (workDir) fs.rm(workDir, { recursive: true, force: true }, () => {});
    };
    const cmdArgs = [
      ...baseArgs,
      "--encoding",
      "utf-8",
      ...JS_RUNTIME_ARGS,
      // A link like watch?v=X&list=RD... is a video that belongs to a playlist
      // or YouTube "Mix". Without this, yt-dlp would download the whole list.
      "--no-playlist",
      ...(ffmpegLocation ? ["--ffmpeg-location", ffmpegLocation] : []),
      // Fetch a few pieces of a stream at once: helps sites that deliver video
      // in many small fragments (YouTube's own files are already fast).
      "-N",
      "4",
      safeUrl,
      ...formatArgs(format),
      ...(opts.subtitles && format !== "mp3" ? subtitleArgs() : []),
      ...outputArgs,
    ];
    let errorOutput = "";
    let lineBuffer = "";
    let filePath = null;
    let processing = false;
    const decoder = new StringDecoder("utf8");
    const ytdlp = spawn(mainCmd, cmdArgs, { windowsHide: true });
    if (opts.onProcess) opts.onProcess(ytdlp);

    // Work out which file yt-dlp ended up writing, from its own log lines.
    function scanLines(text) {
      lineBuffer += text;
      const lines = lineBuffer.split(/\r?\n|\r/);
      lineBuffer = lines.pop();
      for (const line of lines) {
        for (const { re, final } of FILE_LINES) {
          const m = line.match(re);
          if (m) {
            filePath = final || !filePath ? m[1].trim() : filePath;
            if (/\[(Merger|ExtractAudio)\]/.test(line) && !processing) {
              processing = true;
              if (opts.onProcessing) opts.onProcessing();
            }
            break;
          }
        }
      }
    }

    function parseBytes(str) {
      if (!str) return null;
      const units = { B: 1, KB: 1024, MB: 1024 * 1024, GB: 1024 * 1024 * 1024 };
      const m = str.match(/([0-9.]+)\s*([KMG]?i?B)/i);
      if (!m) return null;
      const unit = m[2].toUpperCase().replace("IB", "B");
      return parseFloat(m[1]) * (units[unit] || 1);
    }

    function handleProgressData(data) {
      const text = decoder.write(data);
      errorOutput += text;
      scanLines(text);
      const progressRegex = /\[download\]\s+(\d{1,3}\.\d)% of ([0-9.]+[KMG]?i?B)(?: at\s+([^ ]+\/s))?(?: ETA ([^\n\r]+))?/;
      const match = text.match(progressRegex);
      if (match && canSend(mainWindow)) {
        const percent = parseFloat(match[1]);
        const total = parseBytes(match[2]);
        const downloaded = total && percent ? (percent / 100) * total : null;
        if (opts.onProgress) opts.onProgress(percent);
        mainWindow.webContents.send(progressChannel, {
          progress: percent,
          downloaded,
          total,
          status: text.replace(/^\[download\]/, "").trim(),
          speed: match[3] || null,
          eta: match[4] || null,
        });
      } else if (canSend(mainWindow)) {
        // Try to extract percent from any [download] line
        const percentMatch = text.match(/\[download\]\s+(\d{1,3}\.\d)%/);
        const progress = percentMatch ? parseFloat(percentMatch[1]) : undefined;
        if (progress !== undefined && opts.onProgress) opts.onProgress(progress);
        const status = text.replace(/^\[download\]/, "").trim();
        mainWindow.webContents.send(progressChannel, progress !== undefined ? { progress, status } : { status });
      }
    }
    ytdlp.stderr.on("data", handleProgressData);
    ytdlp.stdout.on("data", handleProgressData);
    ytdlp.on("close", (code) => {
      scanLines("\n");
      let finished = null;
      let moveError = null;
      if (code === 0 && !(opts.isCancelled && opts.isCancelled())) {
        finished = filePath && fs.existsSync(filePath) ? filePath : null;
        if (finished && workDir) {
          try {
            finished = moveOutOfWorkDir(finished, finalDir);
          } catch (err) {
            finished = null;
            moveError = err.message;
          }
        }
      }
      removeWorkDir();
      if (opts.isCancelled && opts.isCancelled()) {
        resolve({ success: false, cancelled: true, url });
      } else if (moveError) {
        resolve({ success: false, error: "Couldn't save the file: " + moveError, url });
      } else if (code === 0) {
        resolve({ success: true, filePath: finished, url });
      } else {
        const error = friendlyError(errorOutput);
        logFailure("Download", url, error, errorOutput);
        resolve({ success: false, error, details: errorOutput, url });
      }
    });
    ytdlp.on("error", (err) => {
      removeWorkDir();
      resolve({
        success: false,
        error: "Failed to start yt-dlp: " + err.message,
        url,
      });
    });
  });
}

// ---------------------------------------------------------------------------
// One video at a time from the main form: adds cancel, "keep the PC awake",
// taskbar progress and a finish notification around downloadVideo.
// ---------------------------------------------------------------------------

let singleJob = null; // { cancelled, proc }
let lastDownloadedFile = null;

async function startSingleDownload(ytdlpCommand, url, format, mainWindow, options = {}) {
  if (singleJob) return { success: false, error: "A download is already running.", url };
  const job = { cancelled: false, proc: null };
  singleJob = job;
  jobs.beginJob();
  let best = 0; // video and audio download as two passes; never let the bar go backwards
  try {
    const result = await downloadVideo(ytdlpCommand, url, format, mainWindow, {
      subtitles: options.subtitles === true,
      onProcess: (proc) => (job.proc = proc),
      isCancelled: () => job.cancelled,
      onProgress: (pct) => {
        best = Math.max(best, pct);
        jobs.setTaskbarProgress(mainWindow, best / 100);
      },
      onProcessing: () => jobs.setTaskbarProgress(mainWindow, 2), // "working" animation
    });
    if (result.success && result.filePath) lastDownloadedFile = result.filePath;
    if (result.success) {
      jobs.notify(mainWindow, "Download complete", result.filePath ? path.parse(result.filePath).name : "Your video is ready.");
    } else if (!result.cancelled) {
      jobs.notify(mainWindow, "Download failed", result.error || "Something went wrong.");
    }
    return result;
  } finally {
    singleJob = null;
    jobs.endJob(mainWindow);
  }
}

function cancelSingleDownload() {
  if (!singleJob) return false;
  singleJob.cancelled = true;
  killProcessTree(singleJob.proc);
  return true;
}

// Only ever the file this module saw yt-dlp write, never a path from the UI.
function getLastDownloadedFile() {
  return lastDownloadedFile;
}

// Get video information
async function getVideoInfo(ytdlpCommand, url) {
  return new Promise((resolve, reject) => {
    if (!ytdlpCommand) {
      reject(new Error("yt-dlp command not set"));
      return;
    }
    const safeUrl = normalizeMediaUrl(url);
    if (!safeUrl) {
      reject(new Error(INVALID_URL_MESSAGE));
      return;
    }
    if (isPlaylistOnlyUrl(safeUrl)) {
      reject(new Error(PLAYLIST_MESSAGE));
      return;
    }
    const blocked = unsupportedSiteMessage(safeUrl);
    if (blocked) {
      reject(new Error(blocked));
      return;
    }
    const { file: mainCmd, args: baseArgs } = splitCommand(ytdlpCommand);
    const cmdArgs = [
      ...baseArgs,
      "--encoding",
      "utf-8",
      ...JS_RUNTIME_ARGS,
      "-j",
      "--no-playlist",
      safeUrl,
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
          // Unsupported/odd sites can make yt-dlp print several JSON objects;
          // we only ever want one video.
          const first = output.split(/\r?\n/).find((l) => l.trim().startsWith("{"));
          const lines = output.split(/\r?\n/).filter((l) => l.trim().startsWith("{"));
          if (lines.length > 1) {
            reject(new Error("This link isn't supported. Paste the link of a single video."));
            return;
          }
          resolve(JSON.parse(first || output));
        } catch (err) {
          reject(new Error("Couldn't read the video's details from that link."));
        }
      } else {
        const error = friendlyError(errorOutput, "Couldn't get that video's details.");
        logFailure("Video info", url, error, errorOutput);
        reject(new Error(error));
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
  checkFFmpeg,
  setFfmpegLocation,
  downloadVideo,
  startSingleDownload,
  subtitleArgs,
  outputArguments,
  cancelSingleDownload,
  getLastDownloadedFile,
  getVideoInfo,
};
