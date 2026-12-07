import React from 'react';

const DownloadPathSelector = ({
  downloadPath,
  onChooseFolder,
  isDownloading
}) => {
  return (
    <div className="download-path-section">
      <div className="download-location-label">Save to</div>
      <div className="path-display">
        <span className="path-text" title={downloadPath}>
          {downloadPath}
        </span>
        <button
          onClick={onChooseFolder}
          disabled={isDownloading}
          className="choose-folder-button"
        >
          Change
        </button>
      </div>
    </div>
  );
};

export default DownloadPathSelector;
