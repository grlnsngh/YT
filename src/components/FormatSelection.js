import React from 'react';
import Icon from './Icons';

// Choose a quality from selectable cards, instead of a dropdown: the choice
// that matters most deserves to be visible.
const FormatSelection = ({
  availableFormats,
  selectedFormat,
  onFormatChange,
  isDownloading,
}) => {
  if (availableFormats.length === 0) return null;

  return (
    <section className="quality-section" aria-labelledby="quality-heading">
      <div className="section-heading">
        <h3 id="quality-heading">Quality</h3>
        <span>Sizes are estimates</span>
      </div>
      <div className="quality-grid" role="radiogroup" aria-labelledby="quality-heading">
        {availableFormats.map((fmt) => {
          const isAudio = fmt.kind === 'audio';
          const label = fmt.label || fmt.name;
          const meta = [fmt.dimensions, fmt.size].filter(Boolean).join(' · ');
          return (
            <label key={fmt.id} className={`quality-option${isDownloading ? ' disabled' : ''}`}>
              <input
                type="radio"
                name="quality"
                value={fmt.id}
                checked={selectedFormat === fmt.id}
                onChange={() => onFormatChange(fmt.id)}
                disabled={isDownloading}
              />
              <span className="quality-card">
                <span className="quality-top">
                  {isAudio && <Icon name="music" size={16} />}
                  <span className="quality-label">{label}</span>
                  {fmt.badge && <span className="quality-badge">{fmt.badge}</span>}
                </span>
                <span className="quality-meta">{meta || ' '}</span>
                <span className="quality-check" aria-hidden="true">
                  <Icon name="check" size={12} strokeWidth={3} />
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </section>
  );
};

export default FormatSelection;
