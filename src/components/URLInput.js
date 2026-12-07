import React from 'react';
import Icon from './Icons';

// The link bar: one rounded field with a leading icon, Paste / Clear, and Get info.
const URLInput = ({
  url,
  onUrlChange,
  onKeyPress,
  onGetInfo,
  onPaste,
  isDownloading,
  isGettingInfo,
  compact,
}) => {
  const hasText = url.trim().length > 0;
  return (
    <div className={`link-bar${compact ? ' compact' : ''}`}>
      <Icon name="link" size={20} className="link-bar-icon" />
      <input
        type="text"
        value={url}
        onChange={(e) => onUrlChange(e.target.value)}
        onKeyPress={onKeyPress}
        placeholder="Paste a video or playlist link"
        className="url-input"
        disabled={isDownloading}
        spellCheck={false}
        autoFocus
        aria-label="Video or playlist link"
      />
      {hasText ? (
        <button
          type="button"
          className="icon-button"
          onClick={() => onUrlChange('')}
          disabled={isDownloading}
          aria-label="Clear link"
          title="Clear"
        >
          <Icon name="x" size={16} />
        </button>
      ) : (
        <button
          type="button"
          className="paste-button"
          onClick={onPaste}
          disabled={isDownloading}
          title="Paste the link from your clipboard"
        >
          <Icon name="paste" size={16} />
          <span className="paste-label">Paste</span>
        </button>
      )}
      <button
        type="button"
        onClick={onGetInfo}
        disabled={isDownloading || isGettingInfo || !hasText}
        className="info-button"
      >
        {isGettingInfo ? (
          <>
            <span className="spinner" aria-hidden="true" />
            Fetching…
          </>
        ) : (
          'Get info'
        )}
      </button>
    </div>
  );
};

export default URLInput;
