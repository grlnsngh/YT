// The app's preferences, kept by the main process (see services/settings.js).
import { useState, useEffect } from 'react';
import { electronService } from '../services/electronService';

export const SETTING_DEFAULTS = {
  defaultQuality: 'best',
  smartMode: false,
  saveSubtitles: false,
  subtitleLanguage: 'en',
  notifications: true,
  checkForUpdates: true,
  theme: 'system',
};

export const useSettings = () => {
  const [settings, setSettings] = useState(SETTING_DEFAULTS);
  const [languages, setLanguages] = useState([{ code: 'en', name: 'English' }]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    electronService
      .getSettings()
      .then((r) => {
        if (cancelled || !r) return;
        setSettings({ ...SETTING_DEFAULTS, ...r.settings });
        if (r.subtitleLanguages && r.subtitleLanguages.length) setLanguages(r.subtitleLanguages);
        // Before there was a Settings page the subtitles tick lived in the page's
        // own storage; carry that choice over once.
        if (localStorage.getItem('saveSubtitles') === '1' && !localStorage.getItem('saveSubtitlesMigrated')) {
          localStorage.setItem('saveSubtitlesMigrated', '1');
          if (!r.settings.saveSubtitles) {
            setSettings((s) => ({ ...s, saveSubtitles: true }));
            electronService.setSetting('saveSubtitles', true);
          }
        }
      })
      .catch(() => {})
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // Applies the change on screen at once, and puts it back if it was refused.
  const update = async (key, value) => {
    let previous;
    setSettings((s) => {
      previous = s[key];
      return { ...s, [key]: value };
    });
    try {
      const r = await electronService.setSetting(key, value);
      if (!r || !r.success) setSettings((s) => ({ ...s, [key]: previous }));
    } catch {
      setSettings((s) => ({ ...s, [key]: previous }));
    }
  };

  return { settings, languages, loaded, update };
};
