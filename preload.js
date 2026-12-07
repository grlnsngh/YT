const { contextBridge, ipcRenderer } = require('electron')

// Events the main process sends to the UI. removeAllListeners is limited to
// these so the page can't strip listeners it doesn't own.
const EVENT_CHANNELS = new Set([
  'download-progress',
  'download-complete',
  'formats-received',
  'playlist-progress',
  'playlist-item-progress',
  'playlist-complete',
  'queue-progress',
  'queue-item-progress',
  'queue-complete',
  'setup-progress',
])

const on = (channel) => (callback) => {
  ipcRenderer.on(channel, (event, data) => callback(data))
}

// The only way the page can reach the main process.
contextBridge.exposeInMainWorld('electronAPI', {
  // Single video
  getVideoInfo: (url) => ipcRenderer.invoke('get-video-info', url),
  downloadVideo: (url, format, options) => ipcRenderer.invoke('download-video', url, format, options),
  cancelDownload: () => ipcRenderer.invoke('cancel-download'),
  showLastDownload: () => ipcRenderer.invoke('show-last-download'),
  openLastDownload: () => ipcRenderer.invoke('open-last-download'),
  onDownloadProgress: on('download-progress'),
  onDownloadComplete: on('download-complete'),
  onFormatsReceived: on('formats-received'),

  // App
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),
  checkForUpdate: () => ipcRenderer.invoke('check-for-update'),
  openUpdatePage: () => ipcRenderer.invoke('open-update-page'),
  readClipboard: () => ipcRenderer.invoke('read-clipboard'),

  // Preferences
  getSettings: () => ipcRenderer.invoke('get-settings'),
  setSetting: (key, value) => ipcRenderer.invoke('set-setting', key, value),

  // Download folder
  getDownloadDir: () => ipcRenderer.invoke('get-download-dir'),
  chooseDownloadFolder: () => ipcRenderer.invoke('choose-download-folder'),

  // Playlists
  getPlaylistInfo: (url) => ipcRenderer.invoke('get-playlist-info', url),
  downloadPlaylist: (payload) => ipcRenderer.invoke('download-playlist', payload),
  cancelPlaylist: () => ipcRenderer.invoke('cancel-playlist'),
  openPlaylistFolder: () => ipcRenderer.invoke('open-playlist-folder'),
  onPlaylistProgress: on('playlist-progress'),
  onPlaylistItemProgress: on('playlist-item-progress'),
  onPlaylistComplete: on('playlist-complete'),

  // Queue (several links, one after another)
  downloadQueue: (payload) => ipcRenderer.invoke('download-queue', payload),
  cancelQueue: () => ipcRenderer.invoke('cancel-queue'),
  openQueueFolder: () => ipcRenderer.invoke('open-queue-folder'),
  onQueueProgress: on('queue-progress'),
  onQueueItemProgress: on('queue-item-progress'),
  onQueueComplete: on('queue-complete'),

  // First-launch setup (downloading yt-dlp / ffmpeg)
  getSetupState: () => ipcRenderer.invoke('get-setup-state'),
  retrySetup: () => ipcRenderer.invoke('retry-setup'),
  skipFfmpegSetup: () => ipcRenderer.invoke('skip-ffmpeg-setup'),
  onSetupProgress: on('setup-progress'),

  // Remove listeners (cleanup)
  removeAllListeners: (channel) => {
    if (EVENT_CHANNELS.has(channel)) ipcRenderer.removeAllListeners(channel)
  },
})
