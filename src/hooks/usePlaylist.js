// State and actions for the "download a whole playlist" mode.
import { useState, useEffect, useRef } from 'react';
import { electronService } from '../services/electronService';

const IDLE_CURRENT = { position: 0, total: 0, title: '', progress: 0, speed: null, eta: null };

// onFinished(summary, info) is called once when a playlist download ends
// (completed, partly failed, or cancelled).
export const usePlaylist = ({ onFinished, defaultQuality = 'best' } = {}) => {
  const [info, setInfo] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  // Follows the default from Settings until the user picks something else here.
  const [chosenQuality, setQuality] = useState(null);
  const quality = chosenQuality || defaultQuality;
  const [isDownloading, setIsDownloading] = useState(false);
  const [current, setCurrent] = useState(IDLE_CURRENT);
  const [doneCount, setDoneCount] = useState(0);
  const [outcomes, setOutcomes] = useState({}); // playlist index -> 'ok' | 'failed'
  const [queue, setQueue] = useState([]); // videos being downloaded, in order
  const [result, setResult] = useState(null);

  // Refs so the long-lived event listeners always see the latest values.
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  const infoRef = useRef(null);
  infoRef.current = info;
  const queueRef = useRef([]);
  queueRef.current = queue;

  useEffect(() => {
    electronService.onPlaylistEvents({
      onProgress: (e) => {
        if (e.phase === 'item-start') {
          setCurrent({ ...IDLE_CURRENT, position: e.position, total: e.total, title: e.title });
        } else if (e.phase === 'item-done') {
          setDoneCount(e.position);
          const entry = queueRef.current[e.position - 1];
          if (entry) setOutcomes((o) => ({ ...o, [entry.index]: e.ok ? 'ok' : 'failed' }));
        }
      },
      onItemProgress: (p) => {
        setCurrent((c) => ({
          ...c,
          // yt-dlp downloads video then audio, so its percentage restarts;
          // keep the bar from jumping backwards within one video.
          progress: typeof p.progress === 'number' ? Math.max(c.progress, p.progress) : c.progress,
          speed: p.speed || c.speed,
          eta: p.eta || c.eta,
        }));
      },
      onComplete: (summary) => {
        setIsDownloading(false);
        setResult(summary);
        if (onFinishedRef.current) onFinishedRef.current(summary, infoRef.current);
      },
    });
    return () => electronService.offPlaylistEvents();
  }, []);

  const load = async (url) => {
    setIsLoading(true);
    setResult(null);
    try {
      const r = await electronService.getPlaylistInfo(url);
      if (!r.success) return { success: false, error: r.error };
      setInfo(r);
      setSelected(new Set(r.entries.filter((e) => e.available).map((e) => e.index)));
      setCurrent(IDLE_CURRENT);
      setDoneCount(0);
      setOutcomes({});
      setQueue([]);
      return { success: true, info: r };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  };

  const toggle = (index) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  const selectAll = () =>
    setSelected(new Set(info.entries.filter((e) => e.available).map((e) => e.index)));
  const selectNone = () => setSelected(new Set());

  const start = async () => {
    const chosen = info.entries
      .filter((e) => selected.has(e.index))
      .map(({ id, index, title }) => ({ id, index, title }));
    if (chosen.length === 0) return;

    setQueue(chosen);
    setOutcomes({});
    setDoneCount(0);
    setCurrent({ ...IDLE_CURRENT, total: chosen.length });
    setResult(null);
    setIsDownloading(true);
    try {
      await electronService.downloadPlaylist({
        title: info.title,
        count: info.count,
        quality,
        entries: chosen,
      });
    } catch (error) {
      setIsDownloading(false);
      setResult({ success: false, cancelled: false, downloaded: 0, failed: [], total: chosen.length, error: error.message });
    }
  };

  const cancel = () => electronService.cancelPlaylist();

  const close = () => {
    setInfo(null);
    setResult(null);
    setQueue([]);
    setOutcomes({});
    setDoneCount(0);
  };

  return {
    info, isLoading, selected, quality, isDownloading, current, doneCount, outcomes, queue, result,
    setQuality, load, toggle, selectAll, selectNone, start, cancel, close,
  };
};
