// src/services/errors.js
// Turns yt-dlp's raw output into one plain sentence a person can act on.

// Order matters: the first rule that matches wins, so specific causes come
// before general ones.
const RULES = [
  [/private video|this video is private/i,
    "This video is private, so it can't be downloaded."],
  [/confirm your age|age.restricted/i,
    "This video is age-restricted. YouTube only allows it for signed-in accounts, so it can't be downloaded here."],
  [/not a bot|HTTP Error 429|too many requests/i,
    "YouTube is temporarily limiting requests from this connection. Wait a few minutes and try again."],
  [/members.only|join this channel/i,
    "This video is for channel members only."],
  [/not available in your country|blocked (it )?in your country|geo.?restrict/i,
    "This video isn't available in your country."],
  [/live event will begin|premieres in|is upcoming|this live event/i,
    "This video hasn't started yet (a scheduled live stream or premiere)."],
  [/video unavailable|this video is unavailable|has been removed|no longer available|account associated with this video has been terminated|copyright claim/i,
    "This video is unavailable. It may have been removed or made private."],
  [/\bDRM\b/,
    "This video is protected by DRM and can't be downloaded."],
  [/unsupported url|is not a valid url|no suitable extractor/i,
    "This website isn't supported. YouTube and many other sites work, but not every website. Paste the link of a single video."],
  [/ffmpeg.*(not found|not installed)|ffprobe.*(not found|not installed)|requires ffmpeg/i,
    "ffmpeg is missing, so video and audio couldn't be combined. Restart the app to set it up again."],
  [/no space left on device|errno 28|not enough space|disk is full/i,
    "Your disk is full. Free some space or choose another folder."],
  [/permission denied|errno 13|access is denied|winerror 5/i,
    "The app can't write to that folder. Choose a different save location."],
  [/requested format is not available|no video formats found/i,
    "That quality isn't available for this video. Pick another format."],
  [/logged.in|login required|requires (authentication|login)|sign in/i,
    "This video needs you to be signed in, which this app can't do."],
  [/HTTP Error (404|410)/i,
    "That page wasn't found. Check the link and try again."],
  // The site answered but refused the download, so it is not a network problem.
  // Usually an out-of-date yt-dlp, which the app refreshes each time it starts.
  [/HTTP Error 403|403: Forbidden/i,
    "The website refused the download (error 403). Try again in a few minutes. If it keeps happening, restart the app so it can update its downloader."],
  [/getaddrinfo|network is unreachable|connection (reset|refused|aborted)|timed out|timeout|name resolution|unable to download (webpage|api page|video data)/i,
    "Couldn't reach the website. Check your internet connection and try again."],
];

// The last "ERROR: ..." line of yt-dlp's output, without the noisy prefix.
function lastErrorLine(text) {
  const lines = String(text || "").split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/ERROR:\s*(?:\[[^\]]+\]\s*[\w-]+:\s*)?(.+)/);
    if (m) return m[1].trim();
  }
  return "";
}

// The part of yt-dlp's output that says why it stopped: from its last "ERROR:"
// line to the end. Everything before that is progress, retries and warnings (a
// "timed out" retry that later worked, the video's own title...), and none of it
// should decide the message. With no ERROR line, the last few lines will do.
function failureSection(text) {
  const lines = text.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    if (/ERROR:/.test(lines[i])) return lines.slice(i).join("\n");
  }
  return lines.filter((l) => l.trim()).slice(-5).join("\n");
}

function friendlyError(raw, fallback = "The download failed.") {
  const text = String(raw || "");
  const reason = failureSection(text);
  for (const [pattern, message] of RULES) {
    if (pattern.test(reason)) return message;
  }
  const line = lastErrorLine(text);
  return line ? line.slice(0, 200) : fallback;
}

module.exports = { friendlyError, lastErrorLine };
