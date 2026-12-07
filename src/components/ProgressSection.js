import React from "react";
import { formatSpeed, formatETA, formatBytes } from "../utils/formatters";

const ProgressSection = ({
  isDownloading,
  status,
  progress,
  downloadSpeed,
  eta,
  downloaded,
  total,
}) => {
  if (!isDownloading) return null;

  const isProcessing = status.toLowerCase().includes("processing");

  if (isProcessing) {
    return (
      <div className="processing-indicator">
        <div className="processing-spinner"></div>
        {status}
      </div>
    );
  }

  const hasDownloaded = downloaded !== null && !isNaN(downloaded);
  const hasTotal = total !== null && !isNaN(total) && total > 0;

  return (
    <div className="progress-section">
      <div className="download-status">{status}</div>
      <div
        className="progress-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
      >
        <div className="progress-fill" style={{ width: `${progress}%` }}></div>
      </div>
      <div className="progress-meta">
        <span>
          <span className="progress-percent">{progress.toFixed(1)}%</span>
          {(hasDownloaded || hasTotal) && (
            <>
              {" · "}
              {hasDownloaded ? formatBytes(downloaded) : "0 B"}
              {" / "}
              {hasTotal ? formatBytes(total) : "unknown size"}
            </>
          )}
        </span>
        <span>
          {downloadSpeed > 0 ? formatSpeed(downloadSpeed) : "Calculating…"}
          {" · "}
          {eta ? `${formatETA(eta)} left` : "Calculating…"}
        </span>
      </div>
    </div>
  );
};

export default ProgressSection;
