// State and actions for the queue: several links downloaded one after another.
import { useState, useEffect, useRef } from 'react';
import { electronService } from '../services/electronService';
import { MAX_LINKS } from '../utils/links';

const IDLE_CURRENT = { position: 0, total: 0, url: '', progress: 0, speed: null, eta: null };

// Each item: { url, title?, thumbnail?, status: 'waiting' | 'downloading' | 'done' | 'failed', error?, filePath? }
//
// onFinished(summary) is called once when a run ends (finished, partly failed
// or cancelled).
export const useQueue = ({ onFinished, defaultQuality = 'best' } = {}) => {
  const [items, setItems] = useState([]);
  // Follows the default from Settings until the user picks something else here.
  const [chosenQuality, setQuality] = useState(null);
  const quality = chosenQuality || defaultQuality;
  const [isDownloading, setIsDownloading] = useState(false);
  const [current, setCurrent] = useState(IDLE_CURRENT);
  const [result, setResult] = useState(null);

  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  const itemsRef = useRef([]);
  itemsRef.current = items;

  const patch = (url, change) =>
    setItems((list) => list.map((it) => (it.url === url ? { ...it, ...change } : it)));

  useEffect(() => {
    electronService.onQueueEvents({
      onProgress: (e) => {
        if (e.phase === 'item-start') {
          setCurrent({ ...IDLE_CURRENT, position: e.position, total: e.total, url: e.url });
          patch(e.url, { status: 'downloading', error: undefined });
        } else if (e.phase === 'item-done') {
          patch(
            e.url,
            e.ok
              ? { status: 'done', title: e.title || undefined, filePath: e.filePath || undefined }
              : { status: 'failed', error: e.error }
          );
        }
      },
      onItemProgress: (p) => {
        setCurrent((c) => ({
          ...c,
          // yt-dlp downloads video then audio, so its percentage restarts;
          // keep the bar from jumping backwards within one link.
          progress: typeof p.progress === 'number' ? Math.max(c.progress, p.progress) : c.progress,
          speed: p.speed || c.speed,
          eta: p.eta || c.eta,
        }));
      },
      onComplete: (summary) => {
        setIsDownloading(false);
        setResult(summary);
        // A cancelled run leaves the link it was working on as "waiting" again.
        setItems((list) => list.map((it) => (it.status === 'downloading' ? { ...it, status: 'waiting' } : it)));
        if (onFinishedRef.current) onFinishedRef.current(summary);
      },
    });
    return () => electronService.offQueueEvents();
  }, []);

  // Adds links (strings) or { url, title, thumbnail } objects, skipping any that
  // are already listed. Returns how many were new.
  const add = (entries) => {
    const known = new Set(itemsRef.current.map((it) => it.url));
    const fresh = [];
    for (const entry of entries) {
      const item = typeof entry === 'string' ? { url: entry } : entry;
      if (!item.url || known.has(item.url)) continue;
      known.add(item.url);
      fresh.push({ ...item, status: 'waiting' });
    }
    const room = Math.max(0, MAX_LINKS - itemsRef.current.length);
    const added = fresh.slice(0, room);
    if (added.length) {
      setItems((list) => [...list, ...added]);
      setResult(null);
    }
    return added.length;
  };

  const remove = (url) => setItems((list) => list.filter((it) => it.url !== url));

  // Links already saved are not downloaded again; failed ones are retried.
  const pending = items.filter((it) => it.status !== 'done');

  const start = async ({ subtitles } = {}) => {
    const chosen = itemsRef.current.filter((it) => it.status !== 'done');
    if (chosen.length === 0) return;
    setItems((list) => list.map((it) => (it.status === 'done' ? it : { ...it, status: 'waiting', error: undefined })));
    setCurrent({ ...IDLE_CURRENT, total: chosen.length });
    setResult(null);
    setIsDownloading(true);
    try {
      await electronService.downloadQueue({
        links: chosen.map((it) => it.url),
        quality,
        subtitles: subtitles === true,
      });
    } catch (error) {
      setIsDownloading(false);
      setResult({ success: false, cancelled: false, downloaded: 0, failed: [], results: [], total: chosen.length, error: error.message });
    }
  };

  const cancel = () => electronService.cancelQueue();

  const close = () => {
    setItems([]);
    setResult(null);
    setCurrent(IDLE_CURRENT);
    setQuality(null);
  };

  return {
    items, pending, quality, isDownloading, current, result,
    isOpen: items.length > 0,
    setQuality, add, remove, start, cancel, close,
  };
};
