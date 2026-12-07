import React, { useEffect } from 'react';
import Icon from './Icons';
import { QUALITY_OPTIONS } from '../utils/qualityOptions';
import { shortLink } from '../utils/links';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const STATUS_TEXT = { downloading: 'Downloading', done: 'Done', failed: 'Failed', waiting: 'Waiting' };
const STATUS_CLASS = { downloading: 'active', done: 'ok', failed: 'failed', waiting: '' };

// Shown when several links are queued. `children` is rendered in the action bar
// (the "Save to" row); `subtitlesOption` is the "also save subtitles" checkbox.
const QueuePanel = ({ queue, saveSubtitles, subtitlesOption, onOpenFolder, children }) => {
  const {
    items, pending, quality, isDownloading, current, result,
    setQuality, remove, start, cancel, close,
  } = queue;

  // Keep the link that is currently downloading in view.
  useEffect(() => {
    if (!isDownloading) return;
    const el = document.querySelector('.queue-panel .playlist-item.current');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }, [isDownloading, current.position]);

  const total = current.total || pending.length || 1;
  const finished = items.filter((it) => it.status === 'done' || it.status === 'failed').length;
  const doneThisRun = isDownloading ? Math.max(0, current.position - 1) : 0;
  const overall = Math.min(100, ((doneThisRun + current.progress / 100) / total) * 100);
  const currentItem = items.find((it) => it.status === 'downloading');
  const hasFailures = result && (result.failed.length > 0 || result.error);
  const doneCount = items.filter((it) => it.status === 'done').length;

  return (
    <div className="card playlist-panel queue-panel">
      <div className="playlist-header">
        <span className="playlist-icon" aria-hidden="true">
          <Icon name="list" size={20} />
        </span>
        <div className="playlist-heading">
          <h2 className="playlist-title">Download queue</h2>
          <div className="playlist-sub">
            {plural(items.length, 'link')}
            {doneCount > 0 ? ` · ${doneCount} saved` : ''}
            {!isDownloading && ' · paste more links above to add them'}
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
        <span className="playlist-count">
          {isDownloading ? `${finished} of ${items.length} finished` : `${plural(pending.length, 'link')} to download`}
        </span>
        <div className="playlist-quality">
          <label htmlFor="queue-quality">Quality</label>
          <select
            id="queue-quality"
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

      {quality !== 'mp3' && !isDownloading && subtitlesOption}

      <ul className="playlist-list">
        {items.map((item, i) => {
          const classes = ['playlist-item'];
          if (item.status === 'downloading') classes.push('current');
          const label = item.title || shortLink(item.url);
          return (
            <li key={item.url} className={classes.join(' ')}>
              <div className="playlist-item-label queue-row">
                <span className="playlist-item-index">{i + 1}</span>
                {item.thumbnail ? (
                  <img
                    className="playlist-thumb"
                    src={item.thumbnail}
                    alt=""
                    loading="lazy"
                    onError={(e) => { e.target.style.visibility = 'hidden'; }}
                  />
                ) : (
                  <span className="playlist-thumb queue-thumb-ph" aria-hidden="true">
                    <Icon name="film" size={20} />
                  </span>
                )}
                <span className="playlist-item-text">
                  <span className="playlist-item-title" title={label}>{label}</span>
                  <span className="playlist-item-meta" title={item.error || item.url}>
                    {item.status === 'failed' && item.error ? item.error : item.title ? shortLink(item.url) : ''}
                  </span>
                </span>
                {(isDownloading || item.status !== 'waiting') && (
                  <span className={`playlist-item-status ${STATUS_CLASS[item.status]}`}>
                    {STATUS_TEXT[item.status]}
                  </span>
                )}
                {!isDownloading && (
                  <button
                    type="button"
                    className="icon-button queue-remove"
                    onClick={() => remove(item.url)}
                    aria-label={`Remove ${label} from the queue`}
                    title="Remove"
                  >
                    <Icon name="x" size={14} />
                  </button>
                )}
              </div>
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
          <div className="download-status" title={currentItem ? currentItem.title || currentItem.url : ''}>
            {currentItem ? currentItem.title || shortLink(currentItem.url) : ''}
          </div>
          <div
            className="progress-bar"
            role="progressbar"
            aria-label="Queue progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(overall)}
          >
            <div className="progress-fill" style={{ width: `${overall}%` }}></div>
          </div>
          <div className="progress-stats">
            <div className="stat">
              <span className="stat-label">Finished</span>
              <span className="stat-value">{doneThisRun} of {total}</span>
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
            onClick={() => start({ subtitles: saveSubtitles && quality !== 'mp3' })}
            disabled={pending.length === 0}
          >
            <Icon name="download" size={18} />
            {pending.length === 0 ? 'Everything is saved' : `Download ${plural(pending.length, 'link')}`}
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
                  ? `${result.downloaded} of ${plural(result.total, 'link')} saved.`
                  : result.failed.length === 0
                    ? `Saved all ${plural(result.downloaded, 'link')}.`
                    : `Saved ${result.downloaded} of ${plural(result.total, 'link')}. ${plural(result.failed.length, 'link')} failed. Fix or remove ${result.failed.length === 1 ? 'it' : 'them'}, then download again to retry.`}
            </span>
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

export default QueuePanel;
