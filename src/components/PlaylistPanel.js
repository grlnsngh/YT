import React, { useEffect } from 'react';
import { formatDuration } from '../utils/formatters';

const QUALITY_OPTIONS = [
  { value: 'best', label: 'Best available' },
  { value: '2160', label: 'Up to 4K (2160p)' },
  { value: '1440', label: 'Up to 1440p' },
  { value: '1080', label: 'Up to 1080p' },
  { value: '720', label: 'Up to 720p' },
  { value: '480', label: 'Up to 480p' },
  { value: '360', label: 'Up to 360p' },
  { value: 'audio', label: 'Audio only' },
];

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Shown instead of the single-video form when the link is a playlist.
// `children` is rendered just above the Download button (the "Save to" picker).
const PlaylistPanel = ({ playlist, onOpenFolder, children }) => {
  const {
    info, selected, quality, isDownloading, current, doneCount, outcomes, queue, result,
    setQuality, toggle, selectAll, selectNone, start, cancel, close,
  } = playlist;

  // Keep the video that is currently downloading in view.
  useEffect(() => {
    if (!isDownloading) return;
    const el = document.querySelector('.playlist-item.current');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }, [isDownloading, current.position]);

  const selectable = info.entries.filter((e) => e.available).length;
  const queuedIndexes = new Set(queue.map((e) => e.index));
  const currentIndex = isDownloading && queue[current.position - 1]
    ? queue[current.position - 1].index
    : null;

  const total = current.total || queue.length || 1;
  const overall = Math.min(100, ((doneCount + current.progress / 100) / total) * 100);

  const statusFor = (entry) => {
    if (!queuedIndexes.has(entry.index)) return null;
    if (outcomes[entry.index] === 'ok') return { text: 'Done', cls: 'ok' };
    if (outcomes[entry.index] === 'failed') return { text: 'Failed', cls: 'failed' };
    if (entry.index === currentIndex) return { text: 'Downloading', cls: 'active' };
    return isDownloading ? { text: 'Waiting', cls: '' } : null;
  };

  return (
    <div className="playlist-panel">
      <div className="playlist-header">
        <div className="playlist-heading">
          <h2 className="playlist-title" title={info.title}>{info.title}</h2>
          <div className="playlist-sub">
            {info.channel ? `${info.channel} · ` : ''}
            {plural(info.count, 'video')}
            {info.truncated ? ` (showing the first ${info.count} of ${info.totalReported})` : ''}
          </div>
        </div>
        {!isDownloading && (
          <button className="clear-button" onClick={close}>Close playlist</button>
        )}
      </div>

      <div className="playlist-toolbar">
        <div className="playlist-select">
          <button className="clear-button" onClick={selectAll} disabled={isDownloading}>Select all</button>
          <button className="clear-button" onClick={selectNone} disabled={isDownloading}>None</button>
          <span className="playlist-count">{selected.size} of {selectable} selected</span>
        </div>
        <div className="playlist-quality">
          <label htmlFor="playlist-quality">Quality</label>
          <select
            id="playlist-quality"
            value={quality}
            onChange={(e) => setQuality(e.target.value)}
            disabled={isDownloading}
          >
            {QUALITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      <ul className="playlist-list">
        {info.entries.map((entry) => {
          const status = statusFor(entry);
          const classes = ['playlist-item'];
          if (!entry.available) classes.push('unavailable');
          if (entry.index === currentIndex) classes.push('current');
          return (
            <li key={entry.index} className={classes.join(' ')}>
              <label className="playlist-item-label">
                <input
                  type="checkbox"
                  checked={selected.has(entry.index)}
                  disabled={!entry.available || isDownloading}
                  onChange={() => toggle(entry.index)}
                />
                <span className="playlist-item-index">{entry.index}</span>
                <img
                  className="playlist-thumb"
                  src={`https://i.ytimg.com/vi/${entry.id}/mqdefault.jpg`}
                  alt=""
                  loading="lazy"
                  onError={(e) => { e.target.style.visibility = 'hidden'; }}
                />
                <span className="playlist-item-text">
                  <span className="playlist-item-title" title={entry.title}>{entry.title}</span>
                  <span className="playlist-item-meta">
                    {entry.available
                      ? [entry.channel, formatDuration(entry.duration)].filter(Boolean).join(' · ')
                      : 'Unavailable (private or deleted)'}
                  </span>
                </span>
                {status && <span className={`playlist-item-status ${status.cls}`}>{status.text}</span>}
              </label>
            </li>
          );
        })}
      </ul>

      {children}

      {isDownloading ? (
        <div className="progress-section">
          <div className="download-status">
            {current.position > 0
              ? `Downloading ${current.position} of ${current.total} · ${current.title}`
              : 'Starting…'}
          </div>
          <div
            className="progress-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(overall)}
          >
            <div className="progress-fill" style={{ width: `${overall}%` }}></div>
          </div>
          <div className="progress-meta">
            <span>
              <span className="progress-percent">{overall.toFixed(0)}%</span>
              {` · ${doneCount} of ${total} done`}
            </span>
            <span>
              {[current.speed, current.eta && `${current.eta} left`].filter(Boolean).join(' · ')}
            </span>
          </div>
          <div className="playlist-actions">
            <button className="info-button" onClick={cancel}>Cancel</button>
          </div>
        </div>
      ) : (
        <button
          className="download-button"
          onClick={start}
          disabled={selected.size === 0}
        >
          {selected.size === 0 ? 'Select videos to download' : `Download ${plural(selected.size, 'video')}`}
        </button>
      )}

      {result && !isDownloading && (
        <div className={`status-message${result.failed.length > 0 || result.error ? ' error' : ''}`}>
          <div>
            {result.error
              ? `Error: ${result.error}`
              : result.cancelled
                ? `Cancelled. ${result.downloaded} of ${plural(result.total, 'video')} downloaded.`
                : result.failed.length === 0
                  ? `Downloaded all ${plural(result.downloaded, 'video')}.`
                  : `Downloaded ${result.downloaded} of ${plural(result.total, 'video')}. ${result.failed.length} failed:`}
          </div>
          {result.failed.length > 0 && (
            <ul className="playlist-failures">
              {result.failed.map((f) => (
                <li key={f.index}>
                  <strong>#{f.index} {f.title}</strong>: {f.error}
                </li>
              ))}
            </ul>
          )}
          {result.downloaded > 0 && (
            <div className="playlist-actions">
              <button className="info-button" onClick={onOpenFolder}>Open folder</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PlaylistPanel;
