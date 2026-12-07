// src/services/updateCheck.js
// Tells the user when a newer release of the app exists on GitHub.
//
// Only the public "latest release" endpoint is asked, nothing about the user
// or their machine is sent, and any failure (offline, rate limit) is silent.

const REPO = 'grlnsngh/YT';
const LATEST_URL = `https://api.github.com/repos/${REPO}/releases/latest`;

// "v1.2.0" / "1.2.0" -> [1, 2, 0]; anything else -> null
function parseVersion(text) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(text || '').trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

// 1 when a is newer than b, -1 when older, 0 when equal or not comparable.
function compareVersions(a, b) {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

// The page opened is always built here from a validated version number, never
// taken from the response, so a bad response cannot send the user elsewhere.
function releasePageFor(version) {
  return `https://github.com/${REPO}/releases/tag/v${version}`;
}

async function checkForUpdate(currentVersion, fetchImpl = fetch) {
  const none = { available: false };
  try {
    const res = await fetchImpl(LATEST_URL, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'VideoDownloader' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return none;
    const data = await res.json();
    const latest = parseVersion(data && data.tag_name);
    if (!latest || data.draft || data.prerelease) return none;
    const version = latest.join('.');
    if (compareVersions(version, currentVersion) <= 0) return none;
    return { available: true, version, url: releasePageFor(version) };
  } catch {
    return none;
  }
}

module.exports = { parseVersion, compareVersions, releasePageFor, checkForUpdate };
