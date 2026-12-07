const { app, BrowserWindow, nativeTheme } = require("electron/main");
const path = require("node:path");
const fs = require("fs");

const security = require("./src/services/security.js");
const { registerIpcHandlers } = require("./src/services/ipcHandlers.js");
const downloadService = require("./src/services/downloadService.js");
const playlistService = require("./src/services/playlistService.js");
const queueService = require("./src/services/queueService.js");
const { createSetupController } = require("./src/services/setupController.js");
const settings = require("./src/services/settings.js");

// Lets Windows attribute notifications to the app (and group its taskbar icon).
app.setAppUserModelId("com.grlnsngh.videodownloader");

// Only one copy at a time: two would fight over the tools folder and settings.
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

let mainWindow = null;

let ytdlpCommand = null;

// Window chrome colours; these match the page's own light and dark themes.
const CHROME = {
  dark: { bg: "#0b0c0e", fg: "#ecedef" },
  light: { bg: "#f4f5f7", fg: "#14171c" },
};
const chrome = () => (nativeTheme.shouldUseDarkColors ? CHROME.dark : CHROME.light);
const TITLE_BAR_HEIGHT = 44;

function createWindow() {
  const iconPath = path.join(__dirname, "assets", "icon.png");
  mainWindow = new BrowserWindow({
    width: 940,
    height: 820,
    minWidth: 520,
    minHeight: 560,
    backgroundColor: chrome().bg,
    autoHideMenuBar: true,
    // No separate title bar: the app draws its own, and Windows adds the
    // minimise / maximise / close buttons over it.
    titleBarStyle: "hidden",
    titleBarOverlay: {
      color: chrome().bg,
      symbolColor: chrome().fg,
      height: TITLE_BAR_HEIGHT,
    },
    // The installed app's .exe carries its own icon; this covers running from source.
    ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
    },
  });

  // The window may only ever show our own page, and nothing else may call in.
  security.lockDownWindow(mainWindow);

  // Follow the system light/dark setting for the window controls too.
  const syncChrome = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.setBackgroundColor(chrome().bg);
    mainWindow.setTitleBarOverlay({ color: chrome().bg, symbolColor: chrome().fg, height: TITLE_BAR_HEIGHT });
  };
  nativeTheme.on("updated", syncChrome);

  // In development, load from localhost. In production, load the built files.
  const isDev = process.env.NODE_ENV === "development" || !app.isPackaged;
  if (isDev) {
    // Load from React dev server
    mainWindow.loadURL(security.DEV_ORIGIN);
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
    getVideoInfo: (url) => downloadService.getVideoInfo(ytdlpCommand, url),
    downloadVideo: (url, format, options) => downloadService.startSingleDownload(ytdlpCommand, url, format, mainWindow, options),
    cancelDownload: () => downloadService.cancelSingleDownload(),
    getLastDownload: () => downloadService.getLastDownloadedFile(),
    getPlaylistInfo: (url) => playlistService.getPlaylistInfo(ytdlpCommand, url),
    downloadPlaylist: (payload) => playlistService.downloadPlaylist(ytdlpCommand, payload, mainWindow),
    cancelPlaylist: () => playlistService.cancelPlaylist(),
    getPlaylistFolder: () => playlistService.getLastFolder(),
    downloadQueue: (payload) => queueService.downloadQueue(ytdlpCommand, payload, mainWindow),
    cancelQueue: () => queueService.cancelQueue(),
    getQueueFolder: () => queueService.getLastFolder(),
  };
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
app.whenReady().then(async () => {
  if (!gotSingleInstanceLock) return; // another copy is already running
  security.configure({ isPackaged: app.isPackaged, appDir: __dirname });
  // The saved Light / Dark / System choice, before the window is drawn.
  nativeTheme.themeSource = settings.get("theme");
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

// A second launch just brings the existing window forward.
app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

// Quit when all windows are closed, except on macOS.
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
