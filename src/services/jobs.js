// src/services/jobs.js
// What the OS should know while a download is running:
//   - keep the PC awake (a long playlist must not be cut off by sleep)
//   - show progress on the taskbar button
//   - tell the user when it finishes, if the window isn't in front

let activeJobs = 0;
let blockerId = null;

function alive(win) {
  return win && !win.isDestroyed();
}

// Call when a download (or a whole playlist) starts / ends. Reference-counted,
// so overlapping jobs are fine.
function beginJob() {
  activeJobs++;
  if (activeJobs === 1) {
    try {
      const { powerSaveBlocker } = require("electron");
      blockerId = powerSaveBlocker.start("prevent-app-suspension");
    } catch {
      blockerId = null;
    }
  }
}

function endJob(win) {
  activeJobs = Math.max(0, activeJobs - 1);
  if (activeJobs === 0) {
    if (blockerId !== null) {
      try {
        require("electron").powerSaveBlocker.stop(blockerId);
      } catch {
        // ignore
      }
      blockerId = null;
    }
    setTaskbarProgress(win, -1);
  }
}

// fraction 0..1 shows a bar, -1 removes it, 2 shows the "working" animation.
function setTaskbarProgress(win, fraction) {
  if (!alive(win)) return;
  try {
    win.setProgressBar(fraction);
  } catch {
    // not supported on this platform
  }
}

// A Windows toast, only when the user isn't looking at the app.
function notify(win, title, body) {
  try {
    if (!require("./settings").get("notifications")) return;
    const { Notification } = require("electron");
    if (!Notification.isSupported()) return;
    if (alive(win) && win.isFocused()) return;
    const n = new Notification({ title, body });
    n.on("click", () => {
      if (alive(win)) {
        if (win.isMinimized()) win.restore();
        win.focus();
      }
    });
    n.show();
  } catch {
    // notifications are a nicety, never a failure
  }
}

function isActive() {
  return activeJobs > 0;
}

module.exports = { beginJob, endJob, setTaskbarProgress, notify, isActive };
