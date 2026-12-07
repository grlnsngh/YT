import React from 'react';
import Icon from './Icons';

// The first thing you see before a link is loaded: what the app does, in one glance.
export const HeroHeading = () => (
  <div className="hero-heading">
    <h2>Download videos and playlists</h2>
    <p>Paste a link, choose a quality, and save it to your PC.</p>
  </div>
);

const FEATURES = [
  { icon: 'film', title: 'Up to 4K', text: 'Pick the exact quality' },
  { icon: 'list', title: 'Whole playlists', text: 'Choose which videos to save' },
  { icon: 'music', title: 'Audio only', text: 'Keep just the sound' },
  { icon: 'shield', title: 'Private', text: 'No account, no tracking' },
];

export const FeatureRow = () => (
  <ul className="feature-row">
    {FEATURES.map((f) => (
      <li key={f.title} className="feature">
        <span className="feature-icon">
          <Icon name={f.icon} size={18} />
        </span>
        <span className="feature-text">
          <strong>{f.title}</strong>
          <span>{f.text}</span>
        </span>
      </li>
    ))}
  </ul>
);
