# Roadmap: what to build next

Ideas for Video Downloader, inspired by what a polished desktop downloader (4K Video Downloader+) puts in front of the user, checked against what this app already does and what yt-dlp can actually deliver.

Effort: **S** = under a day, **M** = a day or two, **L** = several days.
Every item below is something yt-dlp supports (flag named where it matters), so none of it needs a new engine.

## What we already have

Paste button and paste-anywhere, quality cards with sizes, MP3 (the one audio option), English subtitles, playlists with a checklist, a queue of several links, history (click to reopen), Play / Show in folder, taskbar progress and notifications, keep-awake, an update notice, plain-English errors, first-launch tool setup.

## What the screenshot shows that we don't have

| In 4K Video Downloader+ | In our app today |
|---|---|
| A top bar with **Download type · Quality · Format · Save to**, always visible | Quality is picked per video after loading; no format choice; folder is in the action bar |
| **Smart mode** toggle (the lightbulb): apply your saved choices and skip the questions | Always shows the picker |
| **Format** dropdown (Auto / MP4 / MKV, and audio formats) | MP4/WebM chosen by yt-dlp; audio is MP3 only |
| A **settings** page (gear) | No settings at all (only the remembered folder, subtitles tick and dismissed update) |
| An **in-app search** for videos on each service | Link only |
| Service icons to jump to a site | Not applicable (see "Won't do") |

## Tier 1: biggest gain for the effort

### 1. Settings page and defaults (M) ✅ done in 1.3.0
A gear icon opening a simple page. Sets the defaults used everywhere else:
- Default quality (Best / 1080p / 720p / MP3 …), default container, default folder.
- Subtitles on/off and **language** (today English only: `--sub-langs`).
- Turn the update check off; turn notifications off.
- Theme override (Light / Dark / System).

*Why first:* nearly every later item needs somewhere to live. Store in the same place as the folder setting (`utils.js`).

### 2. Smart mode (M) ✅ built (1.4.0)
A toggle next to the link bar. When on, pasting a link **skips the picker**: it loads the info, picks your default quality and starts downloading (or adds to the queue). The picker remains available with one click.
- Depends on item 1 (default quality) and the queue (already built).
- This is the single feature that makes it feel like "paste, done".

### 3. Output format choice (S–M)
- Video container: **Auto / MP4 / MKV / WebM** (`--merge-output-format`).
- Audio: add **M4A / OPUS / FLAC / WAV** next to MP3 (`-x --audio-format …`). Keep MP3 as the default and the first choice. (We removed "original audio" because it duplicated MP3; this is different: explicit formats, opt-in under Settings → Advanced, so the main screen stays simple.)

### 4. Search inside the app (M)
A search mode in the link bar: type words instead of a link, get a list of results (thumbnail, title, channel, length) with **Add to queue** and **Open** on each.
- yt-dlp: `ytsearch10:<words>` with `--flat-playlist -J` (same shape as the playlist listing we already parse).
- This replaces the "built-in browser" of the competitor with something safer (see "Won't do").

### 5. Channels and other playlist-like pages (M)
Paste a **channel** (`/@name/videos`) or a "Shorts" / "Releases" tab and get the same checklist as a playlist.
- Reuse the playlist panel; widen the link recogniser in `playlistLink.js` and `playlistService.js`.
- Lift the 500-video cap behind a "Load more" button.

## Tier 2: strong value, a bit more work

### 6. Smarter queue (M–L)
The queue exists; make it a proper download manager:
- Download **2–3 at a time** (setting, default 1).
- **Reorder** (drag) and a quality **per link**.
- **Pause / resume**: stop yt-dlp and keep the `.part` file; yt-dlp resumes by default.
- **Survive restarts**: save the queue to disk, offer to continue on next launch.
- **Retry** button on one failed link instead of retrying all.
- Import a **.txt file of links** or drop links onto the window.

### 7. Private, age-restricted and members-only videos (M)
Use your browser's login: `--cookies-from-browser firefox|edge|chrome`.
- Needs a Settings entry and a clear explanation (it reads cookies from your own browser, locally).
- **Caveat to test first:** recent Chrome and Edge encrypt their cookie store in a way yt-dlp can't always read on Windows; Firefox is the reliable one. Offer "pick a cookies.txt file" as the fallback (`--cookies`).

### 8. Save only part of a video (M)
Start and end time boxes on the video card, then download just that clip (`--download-sections "*10:15-20:30"`, needs ffmpeg, which we already ship).

### 9. Tidy files: thumbnails, tags, chapters (S–M)
- Embed the thumbnail and tags in MP3/M4A (`--embed-thumbnail --embed-metadata`) so the files look right in a music player.
- Keep chapters (`--embed-chapters`); optionally split by chapter.
- A filename template setting (`-o`), e.g. `%(uploader)s - %(title)s`.

### 10. Clipboard watcher (S–M)
Opt-in setting: when you copy a video link anywhere, the app notices and offers "Add to queue?" (a small banner or toast). Uses Electron's clipboard read in the main process, which we already do for the Paste button.

## Tier 3: nice to have

### 11. Subscriptions (L)
"Follow" a channel or playlist; on launch, download only what's new. yt-dlp's `--download-archive` remembers what's done. Needs item 5 and a scheduler.

### 12. Tray, start with Windows, finish actions (M)
Minimise to the tray while downloading, optional start-with-Windows (`app.setLoginItemSettings`), and "when the queue finishes: do nothing / sleep / shut down" (with a confirmation and a visible countdown, never silent).

### 13. SponsorBlock (S)
Skip or mark sponsor/intro segments (`--sponsorblock-remove` / `--sponsorblock-mark`). Off by default.

### 14. Speed limit and proxy (S)
Two fields in Settings: `--limit-rate` and `--proxy`. Useful on shared connections and at work.

### 15. Live streams (M)
Detect a live or upcoming video and offer "Record from the start" (`--live-from-start`) or "Wait for it" (`--wait-for-video`), with a clear Stop button that finalises the file.

### 16. Library view in the app (M)
A page listing what's been saved (from history) with Play, Show in folder, and Delete. Also catches "file no longer exists".

### 17. Language and keyboard (M)
Translations (start with strings extracted into one file), and shortcuts (Ctrl+V already works; Enter to download, Esc to cancel, Ctrl+, for Settings).

## Housekeeping (not features, but worth doing)

- **Release workflow:** it has failed on each of the last three tags and the fixes are pushed but unproven. The next release is the test.
- **JavaScript runtime for YouTube:** yt-dlp warns that YouTube extraction without a JS runtime (Deno) is deprecated. Today it makes no difference to quality; if that changes, shipping Deno costs about 40 MB and one more tool to verify and update.
- **App auto-update:** the update banner opens the release page. True one-click updating (`electron-updater`) works unsigned but SmartScreen will still warn; revisit if you ever sign the installer.
- **Accessibility pass:** screen reader and keyboard walk-through of every screen, including the new queue.
- **Test coverage for the UI:** the preview harness and the packaged-app checks live outside the repo; moving a trimmed version in would make regressions easier to catch.

## Won't do

- **DRM-protected services** (Netflix, Prime Video, Disney+ and similar). The app says so honestly and won't work around it.
- **An embedded web browser** like the competitor's service tabs. Our window is deliberately locked to the app's own page (no navigation, no popups); an embedded browser would undo that. In-app search (item 4) gives most of the benefit.
- **Accounts, licences and paid tiers.** The app is free, open source and has no tracking.

## Suggested order

| Release | Contents |
|---|---|
| 1.3.0 | The queue and the Settings page (released) |
| 1.4.0 | **Smart mode** (built), output formats (items 2–3) |
| 1.5.0 | In-app search, channels (items 4–5) |
| 1.6.0 | Smarter queue, cookies for private videos (items 6–7) |
| Later | Clip sections, tidy files, clipboard watcher, then the Tier 3 list |

Each release is small enough to test properly on the packaged app before publishing, as we've done so far.
