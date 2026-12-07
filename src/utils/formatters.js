// Format bytes to human readable string
export const formatBytes = (bytes) => {
  if (bytes === null || bytes === undefined || isNaN(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  let kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(2)} KB`;
  let mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  let gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
};
// Utility functions for formatting
export const formatSpeed = (bytesPerSecond) => {
  if (bytesPerSecond === 0) return '';
  if (bytesPerSecond < 1024) return `${bytesPerSecond.toFixed(0)} B/s`;
  if (bytesPerSecond < 1024 * 1024) return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
  if (bytesPerSecond < 1024 * 1024 * 1024) return `${(bytesPerSecond / (1024 * 1024)).toFixed(1)} MB/s`;
  return `${(bytesPerSecond / (1024 * 1024 * 1024)).toFixed(1)} GB/s`;
};

export const formatETA = (seconds) => {
  if (!seconds || seconds <= 0) return '';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  
  if (hours > 0) {
    return `${hours}h ${minutes}m ${secs}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  } else {
    return `${secs}s`;
  }
};

// 75 -> "1:15", 3725 -> "1:02:05"
export const formatDuration = (totalSeconds) => {
  if (!totalSeconds || totalSeconds < 0) return '';
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};

// "just now", "5 min ago", "3 h ago", "Yesterday", or a date
export const formatRelativeTime = (timestampMs) => {
  if (!timestampMs) return '';
  const seconds = Math.max(0, Math.round((Date.now() - timestampMs) / 1000));
  if (seconds < 45) return 'Just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(timestampMs).toLocaleDateString();
};

export const formatDate = (dateString) => {
  if (!dateString) return '';
  return new Date(
    dateString.substring(0, 4) + '-' +
    dateString.substring(4, 6) + '-' +
    dateString.substring(6, 8)
  ).toLocaleDateString();
};

export const formatNumber = (number) => {
  if (!number) return '';
  return number.toLocaleString();
};
