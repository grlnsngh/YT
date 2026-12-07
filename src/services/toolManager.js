// src/services/toolManager.js
// Downloads and locates the external tools the app needs (yt-dlp, ffmpeg).
//
// Tools live in a per-user, writable folder (Electron's userData/tools) rather
// than next to the app, because an installed app's own folder is read-only and
// yt-dlp needs to be able to replace itself when it self-updates.
//
// Every download is verified against the publisher's SHA-256 checksum before it
// is moved into place.

const path = require("node:path");
const fs = require("fs");
const crypto = require("crypto");
const { spawn } = require("child_process");
const { once } = require("node:events");

const YTDLP_URL =
  "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe";
const YTDLP_SUMS_URL =
  "https://github.com/yt-dlp/yt-dlp/releases/latest/download/SHA2-256SUMS";
const FFMPEG_URL =
  "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip";
const FFMPEG_SHA_URL = `${FFMPEG_URL}.sha256`;

const USER_AGENT = "VideoDownloader";

// ---------------------------------------------------------------------------
// Locations
// ---------------------------------------------------------------------------

function getToolsDir() {
  // Override is used by tests so they never touch the real user folder.
  if (process.env.YTDL_TOOLS_DIR) return process.env.YTDL_TOOLS_DIR;
  const { app } = require("electron");
  return path.join(app.getPath("userData"), "tools");
}

const getYtDlpPath = () => path.join(getToolsDir(), "yt-dlp.exe");
const getFfmpegDir = () => path.join(getToolsDir(), "ffmpeg");
const getFfmpegPath = () => path.join(getFfmpegDir(), "ffmpeg.exe");

function fileExists(p) {
  try {
    return fs.statSync(p).size > 0;
  } catch {
    return false;
  }
}

const isYtDlpInstalled = () => fileExists(getYtDlpPath());
const isFfmpegInstalled = () => fileExists(getFfmpegPath());

// ---------------------------------------------------------------------------
// Download + verify
// ---------------------------------------------------------------------------

async function getText(url) {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) {
    throw new Error(`Could not reach ${new URL(url).hostname} (HTTP ${res.status})`);
  }
  return res.text();
}

// Find "<sha256>  <filename>" in a SHA2-256SUMS style file.
function findHash(text, filename) {
  for (const line of text.split(/\r?\n/)) {
    const m = line.trim().match(/^([a-f0-9]{64})\s+\*?(.+)$/i);
    if (m && m[2].trim() === filename) return m[1].toLowerCase();
  }
  return null;
}

// Stream a URL into `tmp`. Each chunk is copied before it is written so the
// bytes on disk can never alias a buffer the network layer later reuses.
async function fetchToFile(url, tmp, onProgress) {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok || !res.body) {
    throw new Error(`Could not reach ${new URL(url).hostname} (HTTP ${res.status})`);
  }
  const total = Number(res.headers.get("content-length")) || 0;
  const out = fs.createWriteStream(tmp);
  let writeError = null;
  out.on("error", (e) => (writeError = e));

  let received = 0;
  let lastReport = 0;
  try {
    for await (const chunk of res.body) {
      if (writeError) throw writeError;
      const buf = Buffer.from(chunk); // private copy
      received += buf.length;
      if (!out.write(buf)) await once(out, "drain");
      const now = Date.now();
      if (onProgress && now - lastReport > 100) {
        lastReport = now;
        onProgress(received, total);
      }
    }
    await new Promise((resolve, reject) =>
      out.end((err) => (err || writeError ? reject(err || writeError) : resolve()))
    );
  } catch (err) {
    out.destroy();
    fs.rmSync(tmp, { force: true });
    throw err;
  }
  if (onProgress) onProgress(received, total || received);
}

function hashFile(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    fs.createReadStream(file)
      .on("data", (d) => hash.update(d))
      .on("error", reject)
      .on("end", () => resolve(hash.digest("hex")));
  });
}

// Download `url` to `dest`. The file is only kept if the SHA-256 of what is
// actually on disk matches the publisher's checksum; a mismatch (corruption
// while downloading or writing) is retried a couple of times automatically.
async function downloadVerified(url, expectedSha256, dest, onProgress) {
  const tmp = `${dest}.part`;
  const attempts = 3;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    await fetchToFile(url, tmp, onProgress);
    if ((await hashFile(tmp)) === expectedSha256) {
      fs.renameSync(tmp, dest);
      return;
    }
    fs.rmSync(tmp, { force: true });
  }
  throw new Error(
    "The download kept failing its integrity check, so it was discarded. Please try again."
  );
}

// ---------------------------------------------------------------------------
// Zip extraction (Windows ships tar.exe since 10 1803; PowerShell as fallback)
// ---------------------------------------------------------------------------

function run(file, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(file, args, { windowsHide: true });
    let stderr = "";
    proc.stderr.on("data", (d) => (stderr += d));
    proc.on("error", reject);
    proc.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(stderr.trim() || `exit code ${code}`))
    );
  });
}

async function extractZip(zipPath, destDir) {
  const tar = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
  try {
    await run(tar, ["-xf", zipPath, "-C", destDir]);
    return;
  } catch {
    // fall through to PowerShell
  }
  const q = (s) => s.replace(/'/g, "''");
  await run("powershell.exe", [
    "-NoProfile",
    "-NonInteractive",
    "-Command",
    `Expand-Archive -LiteralPath '${q(zipPath)}' -DestinationPath '${q(destDir)}' -Force`,
  ]);
}

function findFile(dir, name) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFile(full, name);
      if (found) return found;
    } else if (entry.name.toLowerCase() === name) {
      return full;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Installers
// ---------------------------------------------------------------------------

async function installYtDlp(onProgress) {
  fs.mkdirSync(getToolsDir(), { recursive: true });
  const expected = findHash(await getText(YTDLP_SUMS_URL), "yt-dlp.exe");
  if (!expected) throw new Error("Could not read the yt-dlp checksum.");
  await downloadVerified(YTDLP_URL, expected, getYtDlpPath(), onProgress);
}

// onPhase("download" | "extract") lets the caller change its label.
async function installFfmpeg(onProgress, onPhase = () => {}) {
  const toolsDir = getToolsDir();
  fs.mkdirSync(toolsDir, { recursive: true });

  const shaText = (await getText(FFMPEG_SHA_URL)).trim();
  const expected = (shaText.match(/^[a-f0-9]{64}/i) || [])[0];
  if (!expected) throw new Error("Could not read the ffmpeg checksum.");

  const zipPath = path.join(toolsDir, "ffmpeg-download.zip");
  const extractDir = path.join(toolsDir, "ffmpeg-extract");
  try {
    onPhase("download");
    await downloadVerified(FFMPEG_URL, expected.toLowerCase(), zipPath, onProgress);

    onPhase("extract");
    fs.rmSync(extractDir, { recursive: true, force: true });
    fs.mkdirSync(extractDir, { recursive: true });
    await extractZip(zipPath, extractDir);

    const ffmpeg = findFile(extractDir, "ffmpeg.exe");
    if (!ffmpeg) throw new Error("ffmpeg.exe was not found in the downloaded archive.");

    fs.mkdirSync(getFfmpegDir(), { recursive: true });
    const ffprobe = findFile(extractDir, "ffprobe.exe");
    if (ffprobe) fs.copyFileSync(ffprobe, path.join(getFfmpegDir(), "ffprobe.exe"));
    // ffmpeg.exe last, via rename, so its presence means "install complete".
    const tmpTarget = `${getFfmpegPath()}.part`;
    fs.copyFileSync(ffmpeg, tmpTarget);
    fs.renameSync(tmpTarget, getFfmpegPath());
  } finally {
    fs.rmSync(zipPath, { force: true });
    fs.rmSync(extractDir, { recursive: true, force: true });
  }
}

// yt-dlp can update itself in place. YouTube changes often enough that an old
// copy stops working, so this is run in the background on each launch.
function updateYtDlp() {
  return new Promise((resolve) => {
    if (!isYtDlpInstalled()) return resolve({ ok: false });
    let output = "";
    const proc = spawn(getYtDlpPath(), ["-U"], { windowsHide: true });
    proc.stdout.on("data", (d) => (output += d));
    proc.stderr.on("data", (d) => (output += d));
    proc.on("error", () => resolve({ ok: false, output }));
    proc.on("close", (code) => resolve({ ok: code === 0, output: output.trim() }));
  });
}

module.exports = {
  getToolsDir,
  getYtDlpPath,
  getFfmpegDir,
  getFfmpegPath,
  isYtDlpInstalled,
  isFfmpegInstalled,
  installYtDlp,
  installFfmpeg,
  updateYtDlp,
};
