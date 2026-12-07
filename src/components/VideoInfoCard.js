import React, { useState } from 'react';
import Icon from './Icons';
import { formatDate, formatNumber } from '../utils/formatters';

const VideoInfoCard = ({ videoInfo }) => {
  const [expanded, setExpanded] = useState(false);
  if (!videoInfo) return null;

  const stats = [
    videoInfo.viewCount && { icon: 'eye', text: `${formatNumber(videoInfo.viewCount)} views` },
    videoInfo.uploadDate && { icon: 'calendar', text: formatDate(videoInfo.uploadDate) },
    videoInfo.likeCount && { icon: 'heart', text: `${formatNumber(videoInfo.likeCount)} likes` },
  ].filter(Boolean);

  const description = videoInfo.description || '';
  const isLong = description.length > 160;

  return (
    <div className="card video-info-card">
      <div className="video-thumbnail">
        <img
          src={videoInfo.thumbnail}
          alt=""
          onError={(e) => {
            e.target.style.visibility = 'hidden';
          }}
        />
        {videoInfo.duration_string && (
          <span className="duration-badge">{videoInfo.duration_string}</span>
        )}
      </div>
      <div className="video-details">
        <h3 className="video-title" title={videoInfo.title}>
          {videoInfo.title}
        </h3>
        {videoInfo.uploader && (
          <div className="video-channel">
            <Icon name="user" size={15} />
            <span>{videoInfo.uploader}</span>
          </div>
        )}
        {stats.length > 0 && (
          <ul className="video-stats">
            {stats.map((s) => (
              <li key={s.text}>
                <Icon name={s.icon} size={14} />
                {s.text}
              </li>
            ))}
          </ul>
        )}
        {description && (
          <div className="video-description-wrap">
            <p className={`video-description${expanded ? ' expanded' : ''}`}>{description}</p>
            {isLong && (
              <button
                type="button"
                className="link-button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
              >
                {expanded ? 'Show less' : 'Show more'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default VideoInfoCard;
