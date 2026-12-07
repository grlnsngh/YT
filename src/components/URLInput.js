import React from 'react';

const URLInput = ({
  url,
  onUrlChange,
  onKeyPress,
  onGetInfo,
  isDownloading,
  isGettingInfo
}) => {
  return (
    <div className="input-group">
      <input
        type="text"
        value={url}
        onChange={(e) => onUrlChange(e.target.value)}
        onKeyPress={onKeyPress}
        placeholder="Paste a YouTube link"
        className="url-input"
        disabled={isDownloading}
        spellCheck={false}
        autoFocus
        aria-label="YouTube URL"
      />
      <button
        onClick={onGetInfo}
        disabled={isDownloading || isGettingInfo || !url.trim()}
        className="info-button"
      >
        {isGettingInfo ? 'Fetching…' : 'Get info'}
      </button>
    </div>
  );
};

export default URLInput;
