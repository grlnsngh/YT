import React from 'react';
import { formatBytes } from '../utils/formatters';

// Shown on first launch while yt-dlp and ffmpeg are downloaded, and if that fails.
const SetupScreen = ({ setup, onRetry, onSkipFfmpeg }) => {
  if (setup.status === 'error') {
    return (
      <div className="download-section">
        <h2 className="setup-title">Setup couldn't finish</h2>
        <div className="status-message error">{setup.error}</div>
        <div className="setup-actions">
          <button className="download-button" onClick={onRetry}>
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

  return (
    <div className="download-section">
      <div>
        <h2 className="setup-title">Setting up Video Downloader</h2>
        <p className="setup-text">
          One-time download of the tools it relies on. This only happens the
          first time you open the app.
        </p>
      </div>
      <div>
        <div className="download-status">
          Step {setup.step} of {setup.steps} · {setup.label}
        </div>
        <div
          className="progress-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={known ? Math.round(percent) : undefined}
        >
          <div
            className={`progress-fill${known ? '' : ' indeterminate'}`}
            style={known ? { width: `${percent}%` } : undefined}
          ></div>
        </div>
        <div className="progress-meta">
          <span>
            <span className="progress-percent">
              {known ? `${Math.round(percent)}%` : 'Working…'}
            </span>
            {known && total > 0 && ` · ${formatBytes(received)} / ${formatBytes(total)}`}
          </span>
          <span>{setup.detail}</span>
        </div>
      </div>
    </div>
  );
};

export default SetupScreen;
