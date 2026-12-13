# Video Downloader

A free, open-source desktop app for downloading YouTube videos and audio, built with Electron, React and [yt-dlp](https://github.com/yt-dlp/yt-dlp).

### ⬇️ [Download the Windows installer](https://github.com/grlnsngh/YT/releases/latest)

Run the installer, open the app, paste a link. No Node.js, Python or command line needed. The app sets itself up on first launch.

<p align="center">
  <img src="docs/screenshots/home.png" alt="The first screen: paste a link, with Up to 4K, Whole playlists, MP3 audio and Private highlighted" width="720">
</p>

<p align="center">
  <img src="docs/screenshots/quality.png" alt="A video loaded, with selectable quality cards from 360p to 2160p and the download size" width="355">
  <img src="docs/screenshots/playlist.png" alt="A playlist loaded, with a checklist of videos and one Download button" width="355">
</p>

<p align="center"><sub>Follows your Windows light or dark setting.</sub></p>

## 🚀 Features

- Download videos in the quality you choose, up to 4K, picked from clear quality cards that show each size before you download
- Save just the sound as **MP3** (plays everywhere), and optionally save English **subtitles** (`.srt`) next to the video
- A clean interface that follows your Windows light or dark setting, with a one-click **Paste** button
- Real-time progress with speed and time remaining, also on the taskbar button
- A Windows notification when a download finishes while you're in another window, and the PC won't go to sleep mid-download
- **Download whole playlists**: pick the videos and a quality, and they're saved in order into a folder named after the playlist
- **Queue several links**: paste a few links at once (or use **Add to queue**) and they download one after another at the quality you choose, so you can walk away
- Cancel any download, and jump straight to the finished file with **Show in folder**
- **Smart mode** (the bolt next to the link box): paste a link and it downloads right away at your default quality, with no questions
- A **Settings** page (the gear in the title bar): default quality, subtitle language, light or dark theme, notifications, and the update check
- Remembers your download folder, your settings and your history between launches
- Plain-English error messages ("This video is private", "Your disk is full"), not raw logs
- Installs per user (no admin rights) and sets up its own tools on first launch
- Keeps yt-dlp up to date automatically, because YouTube changes often, and tells you when a new version of the app is out
- Hardened: the window can't be pointed at other websites, links are validated, and the app uses a current Electron

## 💾 Installing (Windows)

1. Open the [latest release](https://github.com/grlnsngh/YT/releases/latest) and download `Video-Downloader-Setup-<version>.exe`.
2. Run it. Windows may show a SmartScreen warning because the installer isn't code-signed: choose **More info → Run anyway**.
3. Open **Video Downloader**. On the first launch it downloads the two tools it relies on, with a progress bar:

| Tool       | Size    | Purpose                                     |
| ---------- | ------- | ------------------------------------------- |
| **yt-dlp** | ~23 MB  | Fetches videos from YouTube                 |
| **ffmpeg** | ~114 MB | Joins video and audio for HD / 4K downloads |

- This needs an internet connection and only happens once.
- Both downloads are checked against the publisher's SHA-256 checksum before they are used.
- They are stored per user in `%APPDATA%\Video Downloader\tools`.
- If ffmpeg can't be downloaded you can continue without it, but 1440p and 4K videos then arrive as separate video and audio files.

**Uninstalling:** remove the app from Windows **Settings → Apps**. The downloaded tools stay in `%APPDATA%\Video Downloader`; delete that folder too if you want them gone (~140 MB).

## 🎯 How to Use

1. **Open the app** (the first time, wait for setup to finish)
2. **Paste a video link** (press Enter or click **Get info**)
3. See the title, thumbnail and the available qualities with their sizes
4. **Pick a quality** card, or choose _MP3_ for audio only. For videos you can tick **Also save English subtitles**
5. **Click "Download"**. Click **Cancel** to stop it. When it finishes, **Show in folder** reveals the file
6. Files are saved to `Downloads\YT-Downloads` unless you choose another folder with **Change**; the app remembers your choice

### Settings

Click the gear in the title bar (or press **Ctrl+,**; **Esc** goes back). Changes are saved as you make them.

<p align="center">
  <img src="docs/screenshots/settings.png" alt="The Settings page: download folder, default quality, subtitle language, theme, notifications and updates" width="450">
</p>

- **Default quality**: the quality card picked for you when a video loads, and the starting quality for playlists and the queue. "Up to 1080p" picks the best card at or below 1080p.
- **Smart mode**: paste a link and it downloads straight away at the default quality. See below.
- **Subtitle language**: which language the optional `.srt` file is in (16 to choose from). **Save subtitles with videos** ticks the box by default; you can still change it per video.
- **Theme**: System, Light or Dark.
- **Notifications and updates**: turn off the "download finished" notification, or the check for a newer version (when off, the app doesn't contact GitHub at all).

### Smart mode ("paste, done")

Click the **bolt** next to the link box (or switch **Smart mode** on in Settings). From then on:

- **Paste one video link** (Ctrl+V anywhere, or the **Paste** button): it loads and downloads at your **default quality**, with no picker. The progress card shows which quality it chose, and **Cancel** works as usual.
- **Paste several links**: the queue opens and starts by itself.
- A **playlist link** still opens the checklist, since you need to choose the videos.
- Clicking an item in **Recent downloads** only loads it (so you can pick another quality); it doesn't download again.
- Click the bolt again to go back to choosing a quality each time. The setting is remembered.

### Downloading a playlist

1. Paste a playlist link (`youtube.com/playlist?list=…`) and click **Get info**. If you paste a video that belongs to a playlist, click **View playlist** on the notice that appears.
2. Every available video is ticked. Untick the ones you don't want, or use **Select all** / **None**.
3. Pick a **Quality**. "Up to 1080p" means the best stream at or below 1080p, since not every video offers every resolution. **MP3 (audio only)** is also available.
4. Click **Download N videos**. They download one at a time, with overall progress and a status next to each video. **Cancel** stops the current download and skips the rest.

Files go into a folder named after the playlist, numbered by their position in the playlist (`01 - …`, `03 - …`), so they sort in order even if you only picked some. A video that is private, deleted or fails is skipped and listed in the summary at the end; running the same download again skips files you already have, so it's safe to retry. **Open folder** appears when it's done.

Limits: YouTube **Mixes** (the endless auto-generated "radio" playlists) can't be downloaded as playlists, and very large playlists show their first 500 videos.

### Downloading several links (the queue)

1. Paste several links at once, one per line (copy them from a list, a chat or a document), or load a video and click **Add to queue**. The link box also takes more links while the queue is open.
2. Pick one **Quality** for the whole queue (including **MP3**), and tick **Also save English subtitles** if you want them.
3. Click **Download N links**. They download one at a time, and each shows **Done** or **Failed** with the reason. **Cancel** stops the current one and skips the rest.

Files go straight into your download folder. A link that fails (private, deleted, unsupported) doesn't stop the others. Fix or remove it and click **Download** again: links that are already saved aren't downloaded twice.

### Which sites work

YouTube is the main target and works best (videos, playlists, audio). Many other open sites that [yt-dlp supports](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md) also work for single videos. **Services that protect their videos with DRM (Netflix, Prime Video, Disney+, Hulu, Max and similar) can't be downloaded**, and this app doesn't try to get around that: pasting such a link shows a clear message.

## 🧑‍💻 Running from source

You need [Node.js](https://nodejs.org/) 18 or newer.

```bash
npm install
npm run dev
```

On Windows you can double-click **`start.bat`** instead. It runs `npm install` first if needed, starts the React dev server, waits until it is ready, then opens the Electron window. Closing the window stops everything.

- You do **not** need to install yt-dlp or ffmpeg yourself. When running from source the app looks for them in this order: its own downloaded copy, then `yt-dlp.exe` / `ffmpeg.exe` next to `main.js`, then your `PATH`. If none are found it downloads them, exactly like the installed version.
- DevTools are off by default. To open them (PowerShell): `$env:OPEN_DEVTOOLS=1; npm run dev`
- Prefer two terminals? Run `npm run react-bg` in one and `npm start` in the other.
- `npm test` runs the automated tests (links, error messages, DRM-site messages, folder names, size estimates, security checks, saved settings, update check).

## ⚡ Building the installer

```bash
npm run build
```

This compiles the UI and produces `dist/Video-Downloader-Setup-<version>.exe` (Windows, x64). The installer does **not** contain yt-dlp or ffmpeg, so it stays small (~77 MB).

`npm run pack` makes an unpacked app in `dist/win-unpacked/` for quick testing without building an installer.

**Publishing a release:** bump `version` in `package.json`, commit, then push a tag such as `v1.3.0`. The GitHub Action in `.github/workflows/release.yml` runs the tests, builds the installer and publishes the release with its SHA-256 checksum. (You can also build locally with `npm run build` and attach the `.exe` from `dist/` to a release by hand; the Action skips publishing when the release already exists.)

## 📁 Project Structure

```
├── main.js                     # Electron main process
├── preload.js                  # Secure bridge between main and UI
├── start.bat                   # One-click launcher for development
├── package.json               # Scripts and installer (electron-builder) config
├── public/                     # HTML template
└── src/
    ├── App.js, App.css        # Main React component and styling
    ├── components/            # URL input, video card, format picker, progress,
    │                          #   history, PlaylistPanel, first-launch SetupScreen
    ├── hooks/                 # Download, playlist and history state
    ├── utils/                 # Formatting and status-message helpers
    └── services/              # Runs in the Electron main process
        ├── toolManager.js     # Downloads + verifies yt-dlp and ffmpeg
        ├── setupController.js # First-launch setup, progress, yt-dlp auto-update
        ├── downloadService.js # Runs yt-dlp for info and downloads
        ├── playlistService.js # Lists playlists, downloads the chosen videos in turn
        ├── queueService.js    # Downloads a list of pasted links one after another
        ├── formatHelpers.js   # File-size estimates per quality
        ├── ipcHandlers.js     # Messages between the UI and main process
        ├── security.js        # Only the app's own page may navigate or call in
        ├── errors.js          # Turns yt-dlp output into plain-English messages
        ├── settings.js        # Saved preferences (checked before they are kept)
        ├── updateCheck.js     # Tells you when a newer release is available
        ├── jobs.js            # Keep-awake, taskbar progress, notifications
        ├── url.js, command.js, process.js   # Link checks, safe paths, stopping downloads
        └── utils.js           # Download folder, remembered between launches
├── tests/                      # Automated tests (npm test)
└── assets/icon.png            # App icon
```

## 🔒 Security

- The window can only ever show the app's own page; navigation and popups are blocked and no browser permissions are granted.
- Every call from the page into the app is checked to come from that page, and a Content-Security-Policy stops anything else running.
- Links are checked before they reach yt-dlp (only `http(s)://`, never something that looks like an option), and download formats are restricted to a safe set.
- The packaged `.exe` has Electron's "fuses" set so it can't be repurposed as a general Node.js runtime and only loads its own bundled code.
- Downloaded tools are verified against the publisher's SHA-256 checksum, folder names are made safe for Windows, and nothing is sent anywhere: there is no tracking.
- Found a problem? Please open an issue on GitHub.

## 🛠️ How it works

```
Electron main process
│
├── setupController / toolManager   finds yt-dlp + ffmpeg, downloads them if missing
├── downloadService                 runs yt-dlp as a child process
├── ipcHandlers                     talks to the UI
│
└── React UI (renderer)
    ├── Setup screen (first launch)
    ├── URL input and video details
    ├── Format selection
    ├── Progress display
    └── Download history
```

Qualities are named the way YouTube names them (16:9-equivalent size). A widescreen 3840×1620 video is listed as **2160p (4K)**, and the real dimensions are shown next to the label for non-16:9 videos.

## ⚠️ Legal Notice

This tool is for educational purposes only. Please respect YouTube's Terms of Service and copyright laws. Only download content you have permission to download.

## 🐛 Troubleshooting

### Windows says "unknown publisher" or blocks the installer

The installer isn't code-signed yet, and it's new, so Windows SmartScreen doesn't recognise it. That's not a verdict that it's harmful. Choose **More info → Run anyway**. To be sure you have the genuine file, compare its SHA-256 with the one in the release notes (`Get-FileHash .\Video-Downloader-Setup-<version>.exe -Algorithm SHA256`). If your antivirus quarantines it, you can build it yourself from source (see above).

Free code signing for this open-source project is being set up: see the [code signing policy](CODE_SIGNING_POLICY.md).

### Setup fails on first launch

- The app needs internet access to download yt-dlp and ffmpeg. Check your connection (or proxy/firewall) and choose **Try again**.
- If only ffmpeg can't be downloaded, choose **Continue without ffmpeg**. Everything still works, but 1440p and 4K videos download as separate video and audio files.
- If security software quarantines `yt-dlp.exe`, allow it, or delete `%APPDATA%\Video Downloader\tools` and reopen the app to download a fresh copy.

### "The following content is not available on this app" (or every video fails)

yt-dlp is out of date. The installed app updates it every time it starts, so closing and reopening it usually fixes this. If it persists, delete `%APPDATA%\Video Downloader\tools` and reopen the app.

When running from source with your own copy of yt-dlp, update it yourself: `.\yt-dlp.exe -U` or `python -m pip install -U yt-dlp`.

### Playlist problems

- **"That's a YouTube Mix"**: Mixes are endless auto-generated playlists and can't be downloaded as a playlist. Open one video from it, or use a normal playlist.
- **"This playlist couldn't be opened"**: the playlist is private or deleted, or the link is wrong.
- **Some videos show "Unavailable" or "Failed"**: they are private, deleted or region-locked. The rest still download.
- **I cancelled halfway**: finished videos are kept, and the interrupted one resumes if you start the same download again.

### Download fails

- Check that the YouTube URL is valid
- Some videos are restricted, private or age-gated
- Try a different format
- **"The website refused the download (error 403)"**: YouTube turned the request away. Wait a few minutes, then restart the app so it updates yt-dlp. YouTube also works best when [Node.js](https://nodejs.org) or [Deno](https://deno.com) is installed, because yt-dlp uses one to unlock some streams.
- The message shown is a short summary. What yt-dlp actually said is saved in `%APPDATA%\Video Downloader\logs\errors.log`.

### Large files take a long time

4K downloads can be several hundred MB. Check your connection and close other bandwidth-heavy apps.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## 📄 License

MIT License - feel free to use and modify as needed.

## 🙏 Acknowledgments

- [yt-dlp](https://github.com/yt-dlp/yt-dlp) - the downloader doing the heavy lifting
- [FFmpeg](https://ffmpeg.org/) - merges video and audio (Windows builds by [gyan.dev](https://www.gyan.dev/ffmpeg/builds/))
- [Electron](https://www.electronjs.org/) - cross-platform desktop apps
- [React](https://reactjs.org/) - user interface library
