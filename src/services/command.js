// src/services/command.js
// Helpers for turning a stored "yt-dlp command" into something spawn() can run.

const fs = require("fs");

// A command is either the path to an executable, which may contain spaces
// (e.g. C:\Users\Jane Doe\AppData\...\yt-dlp.exe), or a launcher such as
// "python -m yt_dlp". Only the latter should be split on spaces.
function splitCommand(cmd) {
  if (fs.existsSync(cmd)) return { file: cmd, args: [] };
  const parts = cmd.split(" ");
  return { file: parts[0], args: parts.slice(1) };
}

module.exports = { splitCommand };
