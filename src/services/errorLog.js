// src/services/errorLog.js
// The app shows one plain sentence when yt-dlp fails, which hides what yt-dlp
// actually said. This keeps the real output in a log file beside settings.json
// so the true cause can be read afterwards.

const path = require("node:path");
const fs = require("fs");
const { getSettingsDir } = require("./settingsFile");

const MAX_ENTRY = 6000; // characters of yt-dlp output kept per failure
const MAX_FILE = 200 * 1024; // when the file grows past this, the oldest half goes

function logFile() {
  return path.join(getSettingsDir(), "logs", "errors.log");
}

// Appends one failure. Never throws: a log that can't be written must not break
// the app. `output` is everything yt-dlp printed (its tail is what matters).
function logFailure(kind, url, shown, output) {
  try {
    const file = logFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tail = String(output || "").trim().slice(-MAX_ENTRY);
    const entry =
      `[${new Date().toISOString()}] ${kind} failed\n` +
      `url: ${url}\nshown: ${shown}\n${tail}\n\n`;
    fs.appendFileSync(file, entry);
    if (fs.statSync(file).size > MAX_FILE) {
      const text = fs.readFileSync(file, "utf8");
      const rest = text.slice(text.length >> 1);
      const start = rest.search(/^\[\d{4}-\d\d-\d\dT/m); // keep whole entries
      fs.writeFileSync(file, start >= 0 ? rest.slice(start) : "");
    }
  } catch {
    // ignore
  }
}

module.exports = { logFailure, logFile };
