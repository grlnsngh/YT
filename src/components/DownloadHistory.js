import React from 'react';
import Icon from './Icons';
import { formatRelativeTime } from '../utils/formatters';

const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

const DownloadHistory = ({
  downloadHistory,
  onClearHistory,
  onCopyUrl,
  onOpen
}) => {
  if (downloadHistory.length === 0) return null;

  // newest first
  const items = [...downloadHistory].reverse();

  return (
    <section className="card history-section" aria-labelledby="history-heading">
      <div className="history-header">
        <h3 id="history-heading">Recent downloads</h3>
        <button onClick={onClearHistory} className="clear-button">
          Clear
        </button>
      </div>
      <ul className="history-list">
        {items.map((item) => (
          <li key={`${item.url}-${item.timestamp}`} className="history-item">
            <button
              type="button"
              className="history-open"
              onClick={() => onOpen && onOpen(item.url)}
              title="Load this link again"
              aria-label={`Load ${item.title || 'this download'} again`}
            >
            <div className="history-thumb" aria-hidden="true">
              {item.thumbnail ? (
                <img
                  src={item.thumbnail}
                  alt=""
                  loading="lazy"
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              ) : null}
              <Icon name={item.kind === 'playlist' ? 'list' : 'film'} size={18} />
            </div>
            <div className="history-content">
              <div className="history-title" title={item.title}>{item.title || 'Unknown title'}</div>
              <div className="history-meta">
                <span className="history-timestamp">
                  {item.at ? formatRelativeTime(item.at) : item.timestamp}
                </span>
                {hostOf(item.url) && <span className="history-url">{hostOf(item.url)}</span>}
              </div>
            </div>
            </button>
            <button
              type="button"
              onClick={() => onCopyUrl(item.url)}
              className="icon-button copy-url-button"
              title="Copy link"
              aria-label={`Copy link for ${item.title || 'this download'}`}
            >
              <Icon name="copy" size={16} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default DownloadHistory;
