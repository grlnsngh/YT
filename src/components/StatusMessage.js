import React, { useEffect, useState } from 'react';
import Icon from './Icons';

// Errors stay on screen as an alert until the next action; everything else is
// a short toast that dismisses itself.
const StatusMessage = ({ status, isDownloading }) => {
  const [toastVisible, setToastVisible] = useState(false);

  const isError = !!status && status.includes('Error');
  const showToast = !!status && !isError && !isDownloading;

  useEffect(() => {
    if (!showToast) return undefined;
    setToastVisible(true);
    const timer = setTimeout(() => setToastVisible(false), 3400);
    return () => clearTimeout(timer);
  }, [status, showToast]);

  if (!status) return null;

  // Don't show during normal downloading (the progress card handles that)
  // But DO show errors even during downloading
  if (isDownloading && !isError) return null;

  if (isError) {
    // "Error getting video info: This video is private." -> heading + sentence
    const match = status.match(/^(Error[^:]*):\s*([\s\S]*)$/);
    const heading = match ? match[1] : 'Error';
    const message = match ? match[2] : status;
    return (
      <div className="status-message error" role="alert">
        <Icon name="alert" size={18} className="status-icon" />
        <div className="status-body">
          <strong>{heading}</strong>
          {message && <span>{message}</span>}
        </div>
      </div>
    );
  }

  return toastVisible ? (
    <div className="toast" role="status">
      {status}
    </div>
  ) : null;
};

export default StatusMessage;
