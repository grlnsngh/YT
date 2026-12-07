import React, { useEffect } from 'react';
import Icon from './Icons';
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
  { value: 'mp3', label: 'MP3 audio' },
];

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Shown instead of the single-video form when the link is a playlist.
// `children` is rendered in the action bar (the "Save to" row).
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
  const hasFailures = result && (result.failed.length > 0 || result.error);

  const statusFor = (entry) => {
    if (!queuedIndexes.has(entry.index)) return null;
    if (outcomes[entry.index] === 'ok') return { text: 'Done', cls: 'ok' };
    if (outcomes[entry.index] === 'failed') return { text: 'Failed', cls: 'failed' };
    if (entry.index === currentIndex) return { text: 'Downloading', cls: 'active' };
    return isDownloading ? { text: 'Waiting', cls: '' } : null;
  };

  return (
    <div className="card playlist-panel">
      <div className="playlist-header">
        <span className="playlist-icon" aria-hidden="true">
          <Icon name="list" size={20} />
        </span>
        <div className="playlist-heading">
          <h2 className="playlist-title" title={info.title}>{info.title}</h2>
          <div className="playlist-sub">
            {info.channel ? `${info.channel} · ` : ''}
            {plural(info.count, 'video')}
            {info.truncated ? ` (showing the first ${info.count} of ${info.totalReported})` : ''}
          </div>
        </div>
        {!isDownloading && (
          <button className="clear-button" onClick={close}>
            <Icon name="x" size={14} />
            Close
          </button>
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
          if (selected.has(entry.index)) classes.push('selected');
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
                      ? entry.channel || ''
                      : 'Unavailable (private or deleted)'}
                  </span>
                </span>
                {status ? (
                  <span className={`playlist-item-status ${status.cls}`}>{status.text}</span>
                ) : (
                  entry.available && entry.duration ? (
                    <span className="playlist-item-duration">{formatDuration(entry.duration)}</span>
                  ) : null
                )}
              </label>
            </li>
          );
        })}
      </ul>

      {isDownloading ? (
        <div className="progress-card inline">
          <div className="progress-head">
            <div className="progress-title">
              <Icon name="download" size={18} />
              <span>
                {current.position > 0
                  ? `Downloading ${current.position} of ${current.total}`
                  : 'Starting…'}
              </span>
            </div>
            <div className="progress-percent-big">{overall.toFixed(0)}%</div>
          </div>
          <div className="download-status" title={current.title}>{current.title}</div>
          <div
            className="progress-bar"
            role="progressbar"
            aria-label="Playlist progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(overall)}
          >
            <div className="progress-fill" style={{ width: `${overall}%` }}></div>
          </div>
          <div className="progress-stats">
            <div className="stat">
              <span className="stat-label">Finished</span>
              <span className="stat-value">{doneCount} of {total}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Speed</span>
              <span className="stat-value">{current.speed || '—'}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Time left</span>
              <span className="stat-value">{current.eta || '—'}</span>
            </div>
            <button type="button" className="info-button cancel-btn" onClick={cancel}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="action-bar">
          {children}
          <button
            className="download-button"
            onClick={start}
            disabled={selected.size === 0}
          >
            <Icon name="download" size={18} />
            {selected.size === 0 ? 'Select videos to download' : `Download ${plural(selected.size, 'video')}`}
          </button>
        </div>
      )}

      {result && !isDownloading && (
        <div
          className={`status-message${hasFailures ? ' error' : ' success'}`}
          role={hasFailures ? 'alert' : 'status'}
        >
          <Icon name={hasFailures ? 'alert' : 'check'} size={18} className="status-icon" />
          <div className="status-body">
            <strong>
              {result.error
                ? 'Error'
                : result.cancelled
                  ? 'Cancelled'
                  : result.failed.length === 0
                    ? 'All done'
                    : 'Finished with errors'}
            </strong>
            <span>
              {result.error
                ? result.error
                : result.cancelled
                  ? `${result.downloaded} of ${plural(result.total, 'video')} downloaded.`
                  : result.failed.length === 0
                    ? `Downloaded all ${plural(result.downloaded, 'video')}.`
                    : `Downloaded ${result.downloaded} of ${plural(result.total, 'video')}. ${result.failed.length} failed:`}
            </span>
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
                <button className="info-button" onClick={onOpenFolder}>
                  <Icon name="folder" size={16} />
                  Open folder
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PlaylistPanel;
