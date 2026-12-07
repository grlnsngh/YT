
const { app, BrowserWindow, dialog, shell } = require("electron/main");
const path = require("node:path");
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const config = require("./src/config.json");

const { getCurrentDownloadDir, setCustomDownloadPath } = require("./src/services/utils.js");
const { registerIpcHandlers } = require("./src/services/ipcHandlers.js");
const downloadService = require("./src/services/downloadService.js");
const playlistService = require("./src/services/playlistService.js");
const { createSetupController } = require("./src/services/setupController.js");

let mainWindow = null;

let ytdlpCommand = null;

function createWindow() {
  // Create the browser window.
  mainWindow = new BrowserWindow({
    width: 900,
    height: 800,
    minWidth: 520,
    minHeight: 560,
    backgroundColor: "#0d0e10",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      webSecurity: true,
    },
  });

  // In development, load from localhost. In production, load the built files.
  const isDev = process.env.NODE_ENV === "development" || !app.isPackaged;
  if (isDev) {
    // Load from React dev server
    mainWindow.loadURL("http://localhost:3000");
    // DevTools are opt-in: set OPEN_DEVTOOLS=1 (e.g. `$env:OPEN_DEVTOOLS=1; npm run dev`)
    if (process.env.OPEN_DEVTOOLS === "1") {
      mainWindow.webContents.openDevTools({ mode: "detach" });
    }

    // Log when page loads
    mainWindow.webContents.once("did-finish-load", () => {
      console.log("React app loaded successfully");
    });

    // Handle load failures
    mainWindow.webContents.on(
      "did-fail-load",
      (event, errorCode, errorDescription) => {
        console.error("Failed to load React app:", errorCode, errorDescription);
        // If localhost:3000 fails, show an error
        if (errorCode === -102) {
          // ERR_CONNECTION_REFUSED
          mainWindow.loadFile(path.join(__dirname, "error.html"));
        }
      }
    );
  } else {
    mainWindow.loadFile(path.join(__dirname, "build/index.html"));
  }
}


// Register IPC handlers in a separate module
const ytdlpCommandRef = { value: null };
function helpersFactory() {
  return {
    downloadVideo: (url, format) => downloadService.downloadVideo(ytdlpCommand, url, format, mainWindow),
    getVideoInfo: (url) => downloadService.getVideoInfo(ytdlpCommand, url),
    getPlaylistInfo: (url) => playlistService.getPlaylistInfo(ytdlpCommand, url),
    downloadPlaylist: (payload) => playlistService.downloadPlaylist(ytdlpCommand, payload, mainWindow),
    cancelPlaylist: () => playlistService.cancelPlaylist(),
    getPlaylistFolder: () => playlistService.getLastFolder(),
  };
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
app.whenReady().then(async () => {
  createWindow();

  // Register IPC handlers up front: the UI asks for setup progress while the
  // tools are still being located/downloaded. Handlers read ytdlpCommand lazily.
  registerIpcHandlers(mainWindow, ytdlpCommandRef, helpersFactory());

  // Find yt-dlp and ffmpeg, downloading them on first launch if missing.
  const setup = createSetupController({
    appDir: __dirname,
    getWindow: () => mainWindow,
    onYtDlpReady: (command, ffmpegDir) => {
      ytdlpCommand = command;
      ytdlpCommandRef.value = command;
      downloadService.setFfmpegLocation(ffmpegDir);
    },
  });
  setup.register();
  setup.start();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
// Quit when all windows are closed, except on macOS.
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
