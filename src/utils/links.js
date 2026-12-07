// Finds web links in pasted text. Written as CommonJS so both the app's UI and
// the automated tests can load it.
const MAX_LINKS = 100;
const MAX_LENGTH = 2048;

// Every distinct http(s) link in `text`, in the order they appear. Links are
// separated by spaces or line breaks; anything that isn't a link is ignored.
function extractLinks(text) {
  const seen = new Set();
  const links = [];
  for (const raw of String(text || "").split(/\s+/)) {
    const token = raw.replace(/^[<("']+|[>)"',;]+$/g, "");
    if (!/^https?:\/\/\S+$/i.test(token) || token.length > MAX_LENGTH) continue;
    if (seen.has(token)) continue;
    seen.add(token);
    links.push(token);
    if (links.length >= MAX_LINKS) break;
  }
  return links;
}

// True when the text is nothing but links (so pasting it means "these links",
// not "a sentence that happens to mention one").
function isOnlyLinks(text) {
  const tokens = String(text || "").split(/\s+/).filter(Boolean);
  return tokens.length > 0 && tokens.every((t) => extractLinks(t).length === 1);
}

// A short, readable name for a link that has no title yet:
// "youtube.com/watch?v=abc123", cut down to fit on one line.
function shortLink(link) {
  try {
    const u = new URL(link);
    const text = u.hostname.replace(/^www\./i, "") + (u.pathname === "/" ? "" : u.pathname) + u.search;
    return text.length > 60 ? text.slice(0, 57) + "…" : text;
  } catch {
    return String(link).slice(0, 60);
  }
}

module.exports = { extractLinks, isOnlyLinks, shortLink, MAX_LINKS };
