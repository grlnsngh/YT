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

// YouTube needs a JavaScript runtime to unlock some streams; without one the
// download can fail with HTTP 403. yt-dlp only looks for Deno by itself, so
// also let it use Node. A runtime that isn't installed is simply skipped.
const JS_RUNTIME_ARGS = ["--js-runtimes", "node"];

module.exports = { splitCommand, JS_RUNTIME_ARGS };
