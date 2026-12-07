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

  async downloadVideo(url, format) {
    if (!this.isAvailable()) {
      throw new Error('Electron API not available');
    }
    return await this.api.downloadVideo(url, format);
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
