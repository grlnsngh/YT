import React from "react";
import Icon from "./Icons";
import { formatSpeed, formatETA, formatBytes } from "../utils/formatters";

const Stat = ({ label, value }) => (
  <div className="stat">
    <span className="stat-label">{label}</span>
    <span className="stat-value">{value}</span>
  </div>
);

// The progress card shown while a single video downloads.
const ProgressSection = ({
  isProcessing,
  progress,
  downloadSpeed,
  eta,
  downloaded,
  total,
  quality,
  onCancel,
}) => {
  const pct = isProcessing ? 100 : Math.max(0, Math.min(100, progress || 0));
  const hasDownloaded = downloaded !== null && downloaded !== undefined && !isNaN(downloaded);
  const hasTotal = total !== null && total !== undefined && !isNaN(total) && total > 0;

  return (
    <div className="card progress-card">
      <div className="progress-head">
        <div className="progress-title">
          {isProcessing ? (
            <span className="spinner" aria-hidden="true" />
          ) : (
            <Icon name="download" size={18} />
          )}
          <span>{isProcessing ? "Merging video and audio…" : "Downloading"}</span>
          {quality && <span className="quality-chip">{quality}</span>}
        </div>
        {!isProcessing && <div className="progress-percent-big">{pct.toFixed(0)}%</div>}
      </div>

      <div
        className={`progress-bar${isProcessing ? " working" : ""}`}
        role="progressbar"
        aria-label="Download progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div className="progress-fill" style={{ width: `${pct}%` }}></div>
      </div>

      <div className="progress-stats">
        <Stat label="Speed" value={downloadSpeed > 0 ? formatSpeed(downloadSpeed) : "—"} />
        <Stat label="Time left" value={eta ? formatETA(eta) : "—"} />
        <Stat
          label="Downloaded"
          value={
            hasDownloaded
              ? `${formatBytes(downloaded)}${hasTotal ? ` of ${formatBytes(total)}` : ""}`
              : "—"
          }
        />
        <button type="button" className="info-button cancel-btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
};

export default ProgressSection;
