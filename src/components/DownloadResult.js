import React from 'react';
import Icon from './Icons';

// Shown after a single video finishes, in place of the old video card.
const DownloadResult = ({ result, onShow }) => (
  <div className="card download-result" role="status">
    <span className="result-icon" aria-hidden="true">
      <Icon name="check" size={20} strokeWidth={2.5} />
    </span>
    <div className="download-result-text">
      <div className="download-result-heading">Download complete</div>
      <div className="download-result-title" title={result.title}>{result.title}</div>
    </div>
    <button type="button" className="info-button" onClick={onShow}>
      <Icon name="folder" size={16} />
      {result.hasFile ? 'Show in folder' : 'Open folder'}
    </button>
  </div>
);

export default DownloadResult;
