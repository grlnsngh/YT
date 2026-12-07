// Service for handling Electron API interactions
class ElectronService {
  constructor() {
    this.api = window.electronAPI;
  }

  offDownloadProgress() {
    if (!this.isAvailable()) return;
    this.api.removeAllListeners('download-progress');
  }

  offDownloadComplete() {
    if (!this.isAvailable()) return;
    this.api.removeAllListeners('download-complete');
  }

  offFormatsReceived() {
    if (!this.isAvailable()) return;
    this.api.removeAllListeners('formats-received');
  }

  // --- Single video extras ---
  async cancelDownload() {
    if (!this.isAvailable()) return false;
    return await this.api.cancelDownload();
  }

  async openLastDownload() {
    if (!this.isAvailable()) return false;
    return await this.api.openLastDownload();
  }

  async showLastDownload() {
    if (!this.isAvailable()) return false;
    return await this.api.showLastDownload();
  }

  async getAppInfo() {
    if (!this.isAvailable()) return null;
    return await this.api.getAppInfo();
  }

  async checkForUpdate() {
    if (!this.isAvailable()) return { available: false };
    return await this.api.checkForUpdate();
  }

  async openUpdatePage() {
    if (!this.isAvailable()) return false;
    return await this.api.openUpdatePage();
  }

  async readClipboard() {
    if (!this.isAvailable()) return '';
    return await this.api.readClipboard();
  }

  async getDownloadDir() {
    if (!this.isAvailable()) return null;
    return await this.api.getDownloadDir();
  }

  // --- Playlists ---
  async getPlaylistInfo(url) {
    if (!this.isAvailable()) throw new Error('Electron API not available');
    return await this.api.getPlaylistInfo(url);
  }

  async downloadPlaylist(payload) {
    if (!this.isAvailable()) throw new Error('Electron API not available');
    return await this.api.downloadPlaylist(payload);
  }

  async cancelPlaylist() {
    if (!this.isAvailable()) return false;
    return await this.api.cancelPlaylist();
  }

  async openPlaylistFolder() {
    if (!this.isAvailable()) return false;
    return await this.api.openPlaylistFolder();
  }

  onPlaylistEvents({ onProgress, onItemProgress, onComplete }) {
    if (!this.isAvailable()) return;
    this.api.onPlaylistProgress(onProgress);
    this.api.onPlaylistItemProgress(onItemProgress);
    this.api.onPlaylistComplete(onComplete);
  }

  offPlaylistEvents() {
    if (!this.isAvailable()) return;
    this.api.removeAllListeners('playlist-progress');
    this.api.removeAllListeners('playlist-item-progress');
    this.api.removeAllListeners('playlist-complete');
  }

  // --- Settings ---
  async getSettings() {
    if (!this.isAvailable()) return null;
    return await this.api.getSettings();
  }

  async setSetting(key, value) {
    if (!this.isAvailable()) return { success: false, error: 'Electron API not available' };
    return await this.api.setSetting(key, value);
  }

  // --- Queue ---
  async downloadQueue(payload) {
    if (!this.isAvailable()) throw new Error('Electron API not available');
    return await this.api.downloadQueue(payload);
  }

  async cancelQueue() {
    if (!this.isAvailable()) return false;
    return await this.api.cancelQueue();
  }

  async openQueueFolder() {
    if (!this.isAvailable()) return false;
    return await this.api.openQueueFolder();
  }

  onQueueEvents({ onProgress, onItemProgress, onComplete }) {
    if (!this.isAvailable()) return;
    this.api.onQueueProgress(onProgress);
    this.api.onQueueItemProgress(onItemProgress);
    this.api.onQueueComplete(onComplete);
  }

  offQueueEvents() {
    if (!this.isAvailable()) return;
    this.api.removeAllListeners('queue-progress');
    this.api.removeAllListeners('queue-item-progress');
    this.api.removeAllListeners('queue-complete');
  }

  offSetupProgress() {
    if (!this.isAvailable()) return;
    this.api.removeAllListeners('setup-progress');
  }

  isAvailable() {
    return !!this.api;
  }

  async getSetupState() {
    if (!this.isAvailable()) return null;
    return await this.api.getSetupState();
  }

  async retrySetup() {
    if (!this.isAvailable()) return;
    return await this.api.retrySetup();
  }

  async skipFfmpegSetup() {
    if (!this.isAvailable()) return;
    return await this.api.skipFfmpegSetup();
  }

  onSetupProgress(callback) {
    if (!this.isAvailable()) return;
    this.api.onSetupProgress(callback);
  }

  async downloadVideo(url, format, options) {
    if (!this.isAvailable()) {
      throw new Error('Electron API not available');
    }
    return await this.api.downloadVideo(url, format, options);
  }

  async getVideoInfo(url) {
    if (!this.isAvailable()) {
      throw new Error('Electron API not available');
    }
    return await this.api.getVideoInfo(url);
  }

  async chooseDownloadFolder() {
    if (!this.isAvailable()) {
      throw new Error('Electron API not available');
    }
    return await this.api.chooseDownloadFolder();
  }

  onDownloadProgress(callback) {
    if (!this.isAvailable()) return;
    this.api.onDownloadProgress(callback);
  }

  onDownloadComplete(callback) {
    if (!this.isAvailable()) return;
    this.api.onDownloadComplete(callback);
  }

  onFormatsReceived(callback) {
    if (!this.isAvailable()) return;
    this.api.onFormatsReceived(callback);
  }
}

export const electronService = new ElectronService();
