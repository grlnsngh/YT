// Custom hook for download history management. The list is remembered between
// launches (browser storage inside the app's own profile).
import { useState, useEffect } from 'react';

const STORAGE_KEY = 'downloadHistory.v1';
const MAX_ITEMS = 100;

const load = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved.slice(-MAX_ITEMS) : [];
  } catch {
    return [];
  }
};

export const useDownloadHistory = () => {
  const [downloadHistory, setDownloadHistory] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(downloadHistory.slice(-MAX_ITEMS)));
    } catch {
      // storage unavailable or full: history just won't persist
    }
  }, [downloadHistory]);

  const addToHistory = (item) => {
    const newHistoryItem = {
      url: item.url,
      title: item.title,
      filename: item.filename,
      thumbnail: item.thumbnail,
      kind: item.kind || 'video',
      at: Date.now(),
      timestamp: new Date().toLocaleString()
    };

    setDownloadHistory(prev => {
      const isDuplicate = prev.some(historyItem =>
        historyItem.url === item.url && historyItem.title === item.title
      );
      return isDuplicate ? prev : [...prev, newHistoryItem].slice(-MAX_ITEMS);
    });
  };

  const clearHistory = () => {
    setDownloadHistory([]);
  };

  const copyToClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return { success: true, message: 'Link copied to clipboard.' };
    } catch (error) {
      return { success: false, message: "Couldn't copy the link to the clipboard." };
    }
  };

  return {
    downloadHistory,
    addToHistory,
    clearHistory,
    copyToClipboard
  };
};
