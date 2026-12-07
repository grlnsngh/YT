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
  queueOpen,
  smartMode,
  onToggleSmart,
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
        placeholder={
          smartMode
            ? "Paste a link to download it right away"
            : queueOpen
              ? "Paste more links to add them to the queue"
              : "Paste a video or playlist link"
        }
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
        className={`icon-button smart-toggle${smartMode ? ' active' : ''}`}
        onClick={onToggleSmart}
        disabled={isDownloading}
        aria-pressed={!!smartMode}
        aria-label="Smart mode"
        title={
          smartMode
            ? "Smart mode is on: pasted links download right away. Click to turn off."
            : "Smart mode: download pasted links right away, with no questions"
        }
      >
        <Icon name="bolt" size={17} />
      </button>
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
          smartMode ? 'Download' : queueOpen ? 'Add' : 'Get info'
        )}
      </button>
    </div>
  );
};

export default URLInput;
