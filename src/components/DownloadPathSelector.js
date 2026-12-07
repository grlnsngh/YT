import React from 'react';
import Icon from './Icons';

// Where files will be saved, with a button to change it.
const DownloadPathSelector = ({
  downloadPath,
  onChooseFolder,
  isDownloading
}) => {
  return (
    <div className="save-row">
      <Icon name="folder" size={18} className="save-row-icon" />
      <div className="save-row-text">
        <span className="save-row-label">Save to</span>
        <span className="path-text" title={downloadPath}>
          <span className="path-inner">{downloadPath}</span>
        </span>
      </div>
      <button
        type="button"
        onClick={onChooseFolder}
        disabled={isDownloading}
        className="choose-folder-button"
      >
        Change
      </button>
    </div>
  );
};

export default DownloadPathSelector;
