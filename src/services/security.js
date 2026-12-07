// src/services/security.js
// Keeps the app's powerful IPC surface reachable only from the app's own page.
//
// The preload script exposes download/folder functions to whatever page is
// loaded in the window, so the window must never show anything else, and every
// IPC call must prove it comes from our own UI.

const path = require("node:path");
const { pathToFileURL } = require("node:url");

const DEV_ORIGIN = "http://localhost:3000";

let settings = { isPackaged: false, appDir: __dirname };

// Call once at startup: { isPackaged, appDir } (appDir = folder holding main.js)
function configure(next) {
  settings = { ...settings, ...next };
}

// True only for our own UI: the dev server while developing, or the bundled
// build/ folder once packaged.
function isTrustedUrl(url) {
  if (!url || typeof url !== "string") return false;
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (!settings.isPackaged) return u.origin === DEV_ORIGIN;

  if (u.protocol !== "file:") return false;
  const buildDir = pathToFileURL(path.join(settings.appDir, "build")).href;
  return u.href === `${buildDir}/index.html` || u.href.startsWith(`${buildDir}/index.html#`) || u.href.startsWith(`${buildDir}/index.html?`);
}

// ipcMain.handle, but refuses callers that are not our own page.
function handle(channel, listener) {
  const { ipcMain } = require("electron");
  ipcMain.handle(channel, (event, ...args) => {
    const sender = event.senderFrame && event.senderFrame.url;
    if (!isTrustedUrl(sender)) {
      throw new Error("Blocked: request did not come from the app's own window.");
    }
    return listener(event, ...args);
  });
}

// Stop a window from ever navigating away, opening popups, or being granted
// browser permissions (camera, location, notifications from a page, ...).
function lockDownWindow(win) {
  const wc = win.webContents;
  const blockForeign = (event, url) => {
    if (!isTrustedUrl(url)) event.preventDefault();
  };
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-navigate", blockForeign);
  wc.on("will-redirect", blockForeign);
  wc.on("will-attach-webview", (event) => event.preventDefault());
  // Browser permissions are denied, except the one thing the page really uses:
  // putting a link on the clipboard (the history's "Copy link"), and only for
  // our own page.
  // Judge by the window's own page URL: for file:// pages the requesting URL
  // can arrive as a bare origin ("file:///"), which would never match.
  const allowed = (permission, contents, details) =>
    PERMISSIONS_ALLOWED.has(permission) &&
    isTrustedUrl((contents && contents.getURL()) || (details && details.requestingUrl));
  wc.session.setPermissionRequestHandler((contents, permission, callback, details) =>
    callback(allowed(permission, contents, details))
  );
  wc.session.setPermissionCheckHandler((contents, permission, _origin, details) =>
    allowed(permission, contents, details)
  );
}

const PERMISSIONS_ALLOWED = new Set(["clipboard-sanitized-write"]);

module.exports = { configure, isTrustedUrl, handle, lockDownWindow, DEV_ORIGIN };
