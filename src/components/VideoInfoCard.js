import React from 'react';
import { formatDate, formatNumber } from '../utils/formatters';

const VideoInfoCard = ({ videoInfo }) => {
  if (!videoInfo) return null;

  const meta = [
    videoInfo.uploader,
    videoInfo.duration_string,
    videoInfo.viewCount && `${formatNumber(videoInfo.viewCount)} views`,
    videoInfo.uploadDate && formatDate(videoInfo.uploadDate),
    videoInfo.likeCount && `${formatNumber(videoInfo.likeCount)} likes`,
  ].filter(Boolean);

  return (
    <div className="video-info-card">
      <div className="video-thumbnail">
        <img
          src={videoInfo.thumbnail}
          alt=""
          onError={(e) => {
            e.target.style.visibility = 'hidden';
          }}
        />
      </div>
      <div className="video-details">
        <h3 className="video-title" title={videoInfo.title}>
          {videoInfo.title}
        </h3>
        <div className="video-meta">
          {meta.map((item) => (
            <span key={item} className="video-meta-item">
              {item}
            </span>
          ))}
        </div>
        {videoInfo.description && (
          <p className="video-description">{videoInfo.description}</p>
        )}
      </div>
    </div>
  );
};

export default VideoInfoCard;
