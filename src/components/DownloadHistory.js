import React from 'react';

const DownloadHistory = ({
  downloadHistory,
  onClearHistory,
  onCopyUrl
}) => {
  if (downloadHistory.length === 0) return null;

  return (
    <div className="history-section">
      <div className="history-header">
        <h3>Recent downloads</h3>
        <button onClick={onClearHistory} className="clear-button">
          Clear
        </button>
      </div>
      <div className="history-list">
        {downloadHistory.map((item) => (
          <div key={`${item.url}-${item.timestamp}`} className="history-item">
            <div className="history-content">
              <div className="history-title" title={item.title}>
                {item.title || 'Unknown title'}
              </div>
              <div className="history-url">{item.url}</div>
              <div className="history-timestamp">{item.timestamp}</div>
            </div>
            <button
              onClick={() => onCopyUrl(item.url)}
              className="copy-url-button"
              title="Copy link to clipboard"
            >
              Copy link
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DownloadHistory;
