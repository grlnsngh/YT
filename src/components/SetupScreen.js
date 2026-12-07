import React from 'react';
import Icon from './Icons';
import { formatBytes } from '../utils/formatters';

const TOOLS = {
  'yt-dlp': 'The engine that fetches videos',
  ffmpeg: 'Joins video and audio for HD and 4K',
};

// Shown on first launch while yt-dlp and ffmpeg are downloaded, and if that fails.
const SetupScreen = ({ setup, onRetry, onSkipFfmpeg }) => {
  if (setup.status === 'error') {
    return (
      <div className="card setup-card">
        <span className="setup-mark error" aria-hidden="true">
          <Icon name="alert" size={26} />
        </span>
        <h2 className="setup-title">Setup couldn't finish</h2>
        <div className="status-message error" role="alert">
          <Icon name="alert" size={18} className="status-icon" />
          <div className="status-body">
            <span>{setup.error}</span>
          </div>
        </div>
        <div className="setup-actions">
          <button className="download-button" onClick={onRetry}>
            <Icon name="refresh" size={16} />
            Try again
          </button>
          {setup.canSkip && (
            <button className="info-button" onClick={onSkipFfmpeg}>
              Continue without ffmpeg
            </button>
          )}
        </div>
        {setup.canSkip && (
          <p className="setup-text">
            Without ffmpeg, 1440p and 4K videos download as separate video and
            audio files instead of one merged file.
          </p>
        )}
      </div>
    );
  }

  const { percent, received, total } = setup;
  const known = percent !== null && percent !== undefined;
  const current = /ffmpeg/i.test(setup.label || '') ? 'ffmpeg' : 'yt-dlp';
  const rows = setup.steps > 1 ? ['yt-dlp', 'ffmpeg'] : [current];
  const stateOf = (tool) => {
    if (tool === current) return 'active';
    return tool === 'yt-dlp' ? 'done' : 'pending'; // yt-dlp always comes first
  };

  return (
    <div className="card setup-card">
      <span className="setup-mark" aria-hidden="true">
        <Icon name="download" size={26} strokeWidth={2} />
      </span>
      <h2 className="setup-title">Setting up Video Downloader</h2>
      <p className="setup-text">
        One-time download of the tools it relies on. This only happens the first
        time you open the app.
      </p>

      <ul className="setup-steps">
        {rows.map((tool) => (
          <li key={tool} className={`setup-step ${stateOf(tool)}`}>
            <span className="setup-step-icon" aria-hidden="true">
              {stateOf(tool) === 'done' ? (
                <Icon name="check" size={14} strokeWidth={3} />
              ) : stateOf(tool) === 'active' ? (
                <span className="spinner small" />
              ) : null}
            </span>
            <span className="setup-step-text">
              <strong>{tool}</strong>
              <span>{TOOLS[tool]}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="setup-progress">
        <div className="download-status">
          {setup.label}
          {setup.steps > 1 ? ` · step ${setup.step} of ${setup.steps}` : ''}
        </div>
        <div
          className={`progress-bar${known ? '' : ' working'}`}
          role="progressbar"
          aria-label="Setup progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={known ? Math.round(percent) : undefined}
        >
          <div className="progress-fill" style={known ? { width: `${percent}%` } : { width: '100%' }}></div>
        </div>
        <div className="progress-meta">
          <span>
            <span className="progress-percent">{known ? `${Math.round(percent)}%` : 'Working…'}</span>
            {known && total > 0 && ` · ${formatBytes(received)} of ${formatBytes(total)}`}
          </span>
        </div>
      </div>
    </div>
  );
};

export default SetupScreen;
