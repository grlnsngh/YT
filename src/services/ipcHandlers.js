// src/services/ipcHandlers.js
// Centralized IPC handler registration for Electron main process.
//
// Every handler goes through security.handle(), which refuses callers that are
// not the app's own window.

const { app, clipboard, dialog, nativeTheme, shell } = require('electron');
const fs = require('fs');
const { handle } = require('./security');
const { checkForUpdate } = require('./updateCheck');
const settings = require('./settings');
const { setCustomDownloadPath, describeDownloadDir, getCurrentDownloadDir } = require('./utils');
const {
  getSizeForFormat,
  getSizeForFormatSingle,
  groupVideoQualities,
  qualityName,
  qualityParts,
  estimateQualityBytes,
  pickBestAudio,
  bytesOfStream,
  formatSizeString,
} = require('./formatHelpers');

// Only these fields reach the screen; the raw yt-dlp response can be megabytes
// (captions, every thumbnail, every stream).
function summarizeVideo(info, formats) {
  return {
    success: true,
    id: info.id,
    title: info.title,
    uploader: info.uploader || info.channel,
    duration_string: info.duration_string,
    thumbnail: info.thumbnail,
    description: info.description,
    viewCount: info.view_count,
    uploadDate: info.upload_date,
    likeCount: info.like_count,
    formats,
  };
}

function registerIpcHandlers(mainWindow, ytdlpCommandRef, helpers) {
  const {
    getVideoInfo,
    downloadVideo,
    cancelDownload,
    getLastDownload,
    getPlaylistInfo,
    downloadPlaylist,
    cancelPlaylist,
    getPlaylistFolder,
    downloadQueue,
    cancelQueue,
    getQueueFolder,
  } = helpers;

  const send = (channel, data) => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, data);
  };

  // --- Playlists ---------------------------------------------------------
  handle('get-playlist-info', async (event, url) => {
    try {
      return { success: true, ...(await getPlaylistInfo(url)) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // Runs in the background; progress and the final summary arrive as events.
  handle('download-playlist', async (event, payload) => {
    downloadPlaylist(payload).catch((error) => {
      send('playlist-complete', {
        success: false,
        cancelled: false,
        downloaded: 0,
        failed: [],
        total: 0,
        error: error.message,
      });
    });
    return { success: true, message: 'Playlist download started' };
  });

  handle('cancel-playlist', async () => cancelPlaylist());

  // Opens only the folder the app itself created, never a path from the UI.
  handle('open-playlist-folder', async () => {
    const folder = getPlaylistFolder();
    if (folder && fs.existsSync(folder)) {
      await shell.openPath(folder);
      return true;
    }
    return false;
  });

  // --- Settings ----------------------------------------------------------
  // Every value is validated in settings.js; the page can only change known keys.
  handle('get-settings', async () => ({
    settings: settings.getAll(),
    subtitleLanguages: settings.SUBTITLE_LANGUAGES.map(([code, name]) => ({ code, name })),
  }));

  handle('set-setting', async (event, key, value) => {
    const result = settings.set(String(key), value);
    // The theme takes effect straight away (also moves the window's title bar).
    if (result.success && key === 'theme') nativeTheme.themeSource = result.settings.theme;
    return result;
  });

  // --- Queue (several links, one after another) ---------------------------
  // Runs in the background; progress and the final summary arrive as events.
  handle('download-queue', async (event, payload) => {
    const links = payload && Array.isArray(payload.links) ? payload.links : [];
    downloadQueue({
      links,
      quality: payload && payload.quality,
      subtitles: !!payload && payload.subtitles === true,
    }).catch((error) => {
      send('queue-complete', {
        success: false,
        cancelled: false,
        downloaded: 0,
        failed: [],
        results: [],
        total: 0,
        error: error.message,
      });
    });
    return { success: true, message: 'Queue started' };
  });

  handle('cancel-queue', async () => cancelQueue());

  // Opens only the download folder the app itself used, never a path from the UI.
  handle('open-queue-folder', async () => {
    const folder = getQueueFolder();
    if (folder && fs.existsSync(folder)) {
      await shell.openPath(folder);
      return true;
    }
    return false;
  });

  // --- Single video ------------------------------------------------------
  handle('download-video', async (event, url, format, options) => {
    // Only the one known option is passed on, and only as a real boolean.
    downloadVideo(url, format, { subtitles: !!options && options.subtitles === true })
      .then((result) => send('download-complete', result))
      .catch((error) => send('download-complete', { success: false, error: error.message, url }));
    return { success: true, message: 'Download started' };
  });

  handle('cancel-download', async () => cancelDownload());

  // Reveals the file the app last downloaded (never a path from the UI);
  // falls back to opening the download folder.
  handle('show-last-download', async () => {
    const file = getLastDownload();
    if (file && fs.existsSync(file)) {
      shell.showItemInFolder(file);
      return true;
    }
    const dir = getCurrentDownloadDir();
    if (dir && fs.existsSync(dir)) {
      await shell.openPath(dir);
      return true;
    }
    return false;
  });

  // Opens the file the app last downloaded in the user's default player
  // (never a path from the UI).
  handle('open-last-download', async () => {
    const file = getLastDownload();
    if (!file || !fs.existsSync(file)) return false;
    return (await shell.openPath(file)) === '';
  });

  handle('get-video-info', async (event, url) => {
    try {
      const info = await getVideoInfo(url);
      if (!info || typeof info !== 'object' || !Array.isArray(info.formats)) {
        return { success: false, error: 'Invalid video info received' };
      }

      const videoFormats = info.formats.filter(
        (f) => f.vcodec && f.vcodec !== 'none' && f.height && f.height > 0
      );
      const processedFormats = [];

      // Sizes come from the data we already have; yt-dlp is only asked when a
      // site gives no size at all.
      for (const quality of groupVideoQualities(videoFormats)) {
        const formatString = `bestvideo[height=${quality.height}]+bestaudio/best[height=${quality.height}]`;
        let sizeStr = formatSizeString(estimateQualityBytes(info, quality.height));
        if (sizeStr === 'unknown size') {
          sizeStr = await getSizeForFormat(ytdlpCommandRef.value, formatString, url);
        }
        const { label, badge, dimensions } = qualityParts(quality);
        processedFormats.push({
          id: formatString,
          name: `${qualityName(quality)} - ${sizeStr}`, // one-line text (kept for plain lists)
          kind: 'video',
          label,
          badge,
          dimensions,
          size: sizeStr,
        });
      }

      // Sites that don't report resolutions still download fine as "best".
      if (processedFormats.length === 0) {
        processedFormats.push({
          id: 'bestvideo+bestaudio/best',
          name: 'Best available',
          kind: 'video',
          label: 'Best available',
          badge: null,
          dimensions: null,
          size: null,
        });
      }

      const bestAudio = pickBestAudio(info.formats);
      if (bestAudio) {
        // Audio is offered as MP3 only (it plays everywhere). Converted from the
        // original audio at top quality it comes out a little larger than the
        // source (measured: about 1.1x).
        let sourceBytes = bytesOfStream(bestAudio, info.duration);
        if (!(sourceBytes > 0)) {
          // size not in the metadata: ask yt-dlp for the audio stream's size
          const probed = await getSizeForFormatSingle(ytdlpCommandRef.value, 'bestaudio', url);
          if (probed > 0) sourceBytes = probed;
        }
        const mp3Bytes = sourceBytes > 0 ? sourceBytes * 1.1 : null;
        processedFormats.push({
          id: 'mp3',
          name: `MP3 audio - ${formatSizeString(mp3Bytes)}`,
          kind: 'audio',
          label: 'MP3',
          badge: 'Audio only',
          dimensions: null,
          size: formatSizeString(mp3Bytes),
        });
      }

      send('formats-received', processedFormats);
      return summarizeVideo(info, processedFormats);
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  handle('check-yt-dlp', async () => {
    return ytdlpCommandRef.value !== null;
  });

  // --- App ---------------------------------------------------------------
  handle('get-app-info', async () => ({ version: app.getVersion() }));

  // Asks GitHub once per launch whether a newer release exists. The page that
  // "Download" opens is remembered here, so the UI never supplies a URL.
  let updatePage = null;
  handle('check-for-update', async () => {
    // Off in Settings: don't contact GitHub at all.
    if (!settings.get('checkForUpdates')) {
      updatePage = null;
      return { available: false };
    }
    const result = await checkForUpdate(app.getVersion());
    updatePage = result.available ? result.url : null;
    return { available: result.available, version: result.version };
  });
  handle('open-update-page', async () => {
    if (!updatePage) return false;
    await shell.openExternal(updatePage);
    return true;
  });

  // The "Paste" button: read the clipboard in the main process, so the page
  // never needs a clipboard-read permission. Only plain text, only on request.
  // (clipboard.readText() is asynchronous in current Electron versions: await it.)
  handle('read-clipboard', async () => String((await clipboard.readText()) || '').slice(0, 2048));

  // --- Download folder ---------------------------------------------------
  handle('get-download-dir', async () => describeDownloadDir());

  handle('choose-download-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
      title: 'Choose Download Folder',
    });
    if (!result.canceled && result.filePaths.length > 0) {
      setCustomDownloadPath(result.filePaths[0]);
      return {
        success: true,
        path: result.filePaths[0],
      };
    }
    return {
      success: false,
      error: 'No folder selected',
    };
  });
}

module.exports = { registerIpcHandlers };
