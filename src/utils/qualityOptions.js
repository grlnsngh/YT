// The quality choices offered for a whole playlist or queue of links. "Up to N"
// means the best stream at or below that height, since not every video has
// every resolution.
export const QUALITY_OPTIONS = [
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
export function presetForLabel(label) {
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
