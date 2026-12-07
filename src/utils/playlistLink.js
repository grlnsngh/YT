// Works out whether a pasted YouTube link involves a playlist.
//
//   hasVideo  - the link points at a specific video (watch?v=..., youtu.be/ID)
//   isMix     - an auto-generated YouTube Mix (list id starts with "RD"), which is
//               endless and can't be downloaded as a playlist
//
// A link with hasVideo === false (e.g. youtube.com/playlist?list=...) is a
// playlist-only link.
export function parsePlaylistLink(input) {
  try {
    const u = new URL(String(input).trim());
    const host = u.hostname.replace(/^(www|m|music)\./i, '').toLowerCase();
    const isShort = host === 'youtu.be';
    if (host !== 'youtube.com' && !isShort) return null;

    const listId = u.searchParams.get('list');
    if (!listId) return null;

    const hasVideo = isShort ? u.pathname.length > 1 : u.searchParams.has('v');
    return { listId, hasVideo, isMix: /^RD/.test(listId) };
  } catch {
    return null;
  }
}

export const playlistUrlFromId = (listId) =>
  `https://www.youtube.com/playlist?list=${encodeURIComponent(listId)}`;
