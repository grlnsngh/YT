// src/services/process.js
// Process helpers shared by the single-video and playlist downloaders.

const { execSync } = require("child_process");

// yt-dlp.exe is a launcher that starts a second process, so stopping a
// download means stopping the whole tree.
function killProcessTree(proc) {
  if (!proc || !proc.pid) return;
  try {
    execSync(`taskkill /PID ${proc.pid} /T /F`, { stdio: "ignore" });
  } catch {
    try {
      proc.kill();
    } catch {
      // already gone
    }
  }
}

module.exports = { killProcessTree };
