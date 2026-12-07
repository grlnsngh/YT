import React from 'react';

// Placeholder shown while a link's details are being fetched, so the screen
// never just sits there.
const Skeleton = ({ playlist = false }) => (
  <div className="skeleton-wrap" aria-hidden="true">
    {playlist ? (
      <div className="card skeleton-card">
        <div className="skeleton skeleton-line wide" />
        <div className="skeleton skeleton-line short" />
        {[0, 1, 2, 3].map((i) => (
          <div className="skeleton-row" key={i}>
            <div className="skeleton skeleton-thumb small" />
            <div className="skeleton-lines">
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line short" />
            </div>
          </div>
        ))}
      </div>
    ) : (
      <>
        <div className="card skeleton-card video-skeleton">
          <div className="skeleton skeleton-thumb" />
          <div className="skeleton-lines">
            <div className="skeleton skeleton-line wide" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line short" />
          </div>
        </div>
        <div className="skeleton-grid">
          {[0, 1, 2, 3].map((i) => (
            <div className="skeleton skeleton-tile" key={i} />
          ))}
        </div>
      </>
    )}
  </div>
);

export default Skeleton;
