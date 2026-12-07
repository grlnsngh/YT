// The quality choices offered for a whole playlist or queue of links, and the
// default for single videos. "Up to N" means the best stream at or below that
// height, since not every video has every resolution.
// Written as CommonJS so both the UI and the automated tests can load it.
const QUALITY_OPTIONS = [
  { value: 'best', label: 'Best available' },
  { value: '2160', label: 'Up to 4K (2160p)' },
  { value: '1440', label: 'Up to 1440p' },
  { value: '1080', label: 'Up to 1080p' },
  { value: '720', label: 'Up to 720p' },
  { value: '480', label: 'Up to 480p' },
  { value: '360', label: 'Up to 360p' },
  { value: 'mp3', label: 'MP3 (audio only)' },
];

// The playlist/queue quality that matches a single-video quality card
// (its label is "720p", "MP3", ...). Anything unusual means "best available".
function presetForLabel(label) {
  if (/^mp3$/i.test(label || '')) return 'mp3';
  const m = /^(\d{3,4})p/.exec(label || '');
  if (!m) return 'best';
  const height = Number(m[1]);
  const choices = QUALITY_OPTIONS.filter((o) => /^\d+$/.test(o.value)).map((o) => Number(o.value));
  const exact = choices.find((c) => c === height);
  if (exact) return String(exact);
  // e.g. 240p has no preset of its own: the closest one that is not lower
  const above = choices.filter((c) => c >= height).sort((a, b) => a - b)[0];
  return above ? String(above) : 'best';
}

// Which of a video's quality cards (best first, as the app lists them) a
// default quality picks: "Up to 1080p" is the best card at or below 1080p, or
// the lowest one if every card is taller; "MP3" is the audio card.
function pickFormatForPreset(formats, preset) {
  if (!formats || formats.length === 0) return null;
  const videos = formats.filter((f) => f.kind !== 'audio');
  if (preset === 'mp3') {
    const audio = formats.find((f) => f.kind === 'audio');
    return (audio || formats[0]).id;
  }
  if (videos.length === 0) return formats[0].id;
  const limit = Number(preset);
  if (!limit) return videos[0].id; // "best"
  const heightOf = (f) => {
    const m = /^(\d{3,4})p/.exec(f.label || '');
    return m ? Number(m[1]) : Infinity;
  };
  const fits = videos.find((f) => heightOf(f) <= limit);
  return (fits || videos[videos.length - 1]).id;
}

module.exports = { QUALITY_OPTIONS, presetForLabel, pickFormatForPreset };
