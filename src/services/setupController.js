// src/services/setupController.js
// Makes sure yt-dlp and ffmpeg are available, downloading them on first launch,
// and reports progress to the renderer.
//
// State shape (sent on the "setup-progress" channel):
//   status:  "checking" | "downloading" | "error" | "ready"
//   step / steps:  which download this is (1 of 2) while downloading
//   label / detail: what is being downloaded and why
//   percent: 0-100, or null when the amount of work is unknown
//   received / total: bytes
//   error: message when status === "error"
//   canSkip: true when the failed step is ffmpeg (the app can run without it)
//   ffmpegMissing: true once the user chose to continue without ffmpeg

const { app } = require("electron");
const { handle } = require("./security");
const toolManager = require("./toolManager");
const downloadService = require("./downloadService");

const STEP_INFO = {
  ytdlp: {
    label: "Downloading yt-dlp",
    detail: "yt-dlp is the engine that fetches videos from YouTube.",
  },
  ffmpeg: {
    label: "Downloading ffmpeg",
    detail: "ffmpeg joins video and audio for HD and 4K downloads.",
  },
  ffmpegExtract: {
    label: "Unpacking ffmpeg",
    detail: "ffmpeg joins video and audio for HD and 4K downloads.",
  },
};

function friendlyError(err) {
  const msg = (err && err.message) || String(err);
  const cause = err && err.cause && (err.cause.code || err.cause.message);
  if (/fetch failed/i.test(msg) || /ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ECONNRESET/.test(String(cause))) {
    return "Couldn't reach the download server. Check your internet connection and try again.";
  }
  return msg;
}

function createSetupController({ appDir, getWindow, onYtDlpReady }) {
  let state = {
    status: "checking",
    step: 0,
    steps: 0,
    label: "",
    detail: "",
    percent: null,
    received: 0,
    total: 0,
    error: null,
    canSkip: false,
    ffmpegMissing: false,
  };
  let running = null;
  let skipFfmpeg = false;

  function setState(patch) {
    state = { ...state, ...patch };
    const win = getWindow();
    if (win && !win.isDestroyed()) win.webContents.send("setup-progress", state);
  }

  function progressSetter(base) {
    return (received, total) =>
      setState({
        ...base,
        received,
        total,
        percent: total > 0 ? Math.min(100, (received / total) * 100) : null,
      });
  }

  // The packaged app only trusts the copy it manages itself. Running from
  // source also accepts a yt-dlp beside the project or on PATH.
  async function findYtDlp() {
    const candidates = [];
    if (toolManager.isYtDlpInstalled()) candidates.push(toolManager.getYtDlpPath());
    if (!app.isPackaged) candidates.push(...downloadService.devYtDlpCandidates(appDir));
    const result = await downloadService.checkYtDlp(candidates);
    return result.found ? result.command : null;
  }

  async function findFfmpeg() {
    const result = await downloadService.checkFFmpeg(
      toolManager.getFfmpegDir(),
      app.isPackaged ? null : appDir
    );
    return result.found ? result : null;
  }

  async function runSetup() {
    setState({ status: "checking", error: null, canSkip: false });

    let ytdlp = await findYtDlp();
    let ffmpeg = await findFfmpeg();
    const needYtDlp = !ytdlp;
    const needFfmpeg = !ffmpeg && !skipFfmpeg;
    const steps = [needYtDlp, needFfmpeg].filter(Boolean).length;
    let step = 0;
    let failedStep = null;

    try {
      if (needYtDlp) {
        failedStep = "ytdlp";
        step++;
        const base = { status: "downloading", step, steps, ...STEP_INFO.ytdlp };
        setState({ ...base, received: 0, total: 0, percent: null });
        await toolManager.installYtDlp(progressSetter(base));
        // A freshly written .exe can be briefly locked while security software
        // scans it, so give it a few tries before giving up.
        for (let i = 0; i < 4 && !ytdlp; i++) {
          if (i > 0) await new Promise((r) => setTimeout(r, 1500));
          ytdlp = await findYtDlp();
        }
        if (!ytdlp) {
          throw new Error(
            "yt-dlp was downloaded but could not be started. Security software may have blocked it."
          );
        }
      }
      onYtDlpReady(ytdlp, ffmpeg ? ffmpeg.location : null);

      if (needFfmpeg) {
        failedStep = "ffmpeg";
        step++;
        const base = { status: "downloading", step, steps, ...STEP_INFO.ffmpeg };
        setState({ ...base, received: 0, total: 0, percent: null });
        await toolManager.installFfmpeg(progressSetter(base), (phase) => {
          if (phase === "extract") {
            setState({
              status: "downloading",
              step,
              steps,
              ...STEP_INFO.ffmpegExtract,
              percent: null,
              received: 0,
              total: 0,
            });
          }
        });
        ffmpeg = await findFfmpeg();
        if (!ffmpeg) throw new Error("ffmpeg was installed but could not be started.");
        onYtDlpReady(ytdlp, ffmpeg.location);
      }
    } catch (err) {
      setState({
        status: "error",
        error: friendlyError(err),
        canSkip: failedStep === "ffmpeg",
      });
      return;
    }

    setState({
      status: "ready",
      ffmpegMissing: !ffmpeg,
      percent: 100,
    });

    // Keep our own yt-dlp current (YouTube changes break old versions).
    if (ytdlp === toolManager.getYtDlpPath()) {
      toolManager.updateYtDlp().then((r) => {
        if (r.output) console.log("[yt-dlp update]", r.output.split(/\r?\n/).pop());
      });
    }
  }

  function start() {
    if (!running) {
      running = runSetup().finally(() => {
        running = null;
      });
    }
    return running;
  }

  function register() {
    handle("get-setup-state", () => state);
    handle("retry-setup", () => {
      start();
      return true;
    });
    handle("skip-ffmpeg-setup", () => {
      skipFfmpeg = true;
      start();
      return true;
    });
  }

  return { register, start, getState: () => state };
}

module.exports = { createSetupController };
