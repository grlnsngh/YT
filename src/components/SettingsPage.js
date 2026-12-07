import React from 'react';
import Icon from './Icons';
import { QUALITY_OPTIONS } from '../utils/qualityOptions';

const THEMES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

// A tick box in the same style as the "Also save subtitles" option.
const Toggle = ({ id, checked, onChange, children, hint }) => (
  <label className="option-row settings-toggle" htmlFor={id}>
    <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span className="option-box" aria-hidden="true">
      <Icon name="check" size={12} strokeWidth={3} />
    </span>
    <span className="option-text">
      {children}
      {hint && <small>{hint}</small>}
    </span>
  </label>
);

const Row = ({ label, htmlFor, hint, children }) => (
  <div className="settings-row">
    <div className="settings-row-text">
      <label className="settings-label" htmlFor={htmlFor}>{label}</label>
      {hint && <div className="settings-hint">{hint}</div>}
    </div>
    <div className="settings-control">{children}</div>
  </div>
);

// Preferences. Each change is saved at once; there is no Save button.
const SettingsPage = ({ settings, languages, update, downloadPath, onChooseFolder, busy, version, onBack }) => (
  <section className="settings-page" aria-labelledby="settings-title">
    <div className="settings-header">
      <button type="button" className="icon-button" onClick={onBack} aria-label="Back" title="Back (Esc)">
        <Icon name="arrow-left" size={18} />
      </button>
      <h2 id="settings-title">Settings</h2>
    </div>

    {busy && (
      <div className="status-message notice" role="status">
        <Icon name="alert" size={18} className="status-icon" />
        <div className="status-body">
          <span>A download is running. Changes apply to the next one.</span>
        </div>
      </div>
    )}

    <div className="card settings-card">
      <h3 className="settings-section">Downloads</h3>

      <Row label="Save to" hint="Where finished files go.">
        <div className="settings-folder">
          <code className="settings-path" title={downloadPath}>{downloadPath || '…'}</code>
          <button type="button" className="info-button" onClick={onChooseFolder} disabled={busy}>Change</button>
        </div>
      </Row>

      <Row
        label="Default quality"
        htmlFor="set-quality"
        hint="Picked for you when a video loads, and used for playlists and the queue."
      >
        <select
          id="set-quality"
          className="settings-select"
          value={settings.defaultQuality}
          onChange={(e) => update('defaultQuality', e.target.value)}
        >
          {QUALITY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </Row>

      <Toggle
        id="set-smart"
        checked={settings.smartMode}
        onChange={(on) => update('smartMode', on)}
        hint="Paste a link and it downloads straight away at the default quality, with no questions. Also on the bolt button next to the link."
      >
        Smart mode
      </Toggle>

      <Row
        label="Subtitle language"
        htmlFor="set-sub-lang"
        hint="Saved as an .srt file next to the video, when the video has them."
      >
        <select
          id="set-sub-lang"
          className="settings-select"
          value={settings.subtitleLanguage}
          onChange={(e) => update('subtitleLanguage', e.target.value)}
        >
          {languages.map((l) => (
            <option key={l.code} value={l.code}>{l.name}</option>
          ))}
        </select>
      </Row>

      <Toggle
        id="set-save-subs"
        checked={settings.saveSubtitles}
        onChange={(on) => update('saveSubtitles', on)}
        hint="You can still change it for each video."
      >
        Save subtitles with videos
      </Toggle>
    </div>

    <div className="card settings-card">
      <h3 className="settings-section">Appearance</h3>
      <Row label="Theme" hint="System follows your Windows light or dark setting.">
        <div className="segmented" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={settings.theme === t.value}
              className={`segment${settings.theme === t.value ? ' active' : ''}`}
              onClick={() => update('theme', t.value)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </Row>
    </div>

    <div className="card settings-card">
      <h3 className="settings-section">Notifications and updates</h3>
      <Toggle
        id="set-notify"
        checked={settings.notifications}
        onChange={(on) => update('notifications', on)}
        hint="A Windows notification when a download finishes while you're in another window."
      >
        Tell me when downloads finish
      </Toggle>
      <Toggle
        id="set-updates"
        checked={settings.checkForUpdates}
        onChange={(on) => update('checkForUpdates', on)}
        hint="Checks GitHub for a newer release when the app starts. Nothing else is sent."
      >
        Tell me when a new version is available
      </Toggle>
    </div>

    <p className="settings-about">Video Downloader{version ? ` ${version}` : ''} · Powered by yt-dlp · No tracking</p>
  </section>
);

export default SettingsPage;
