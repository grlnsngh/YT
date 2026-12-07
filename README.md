# Video Downloader

A free, open-source desktop app for downloading YouTube videos and audio, built with Electron, React and [yt-dlp](https://github.com/yt-dlp/yt-dlp).

### ⬇️ [Download the Windows installer](https://github.com/grlnsngh/YT/releases/latest)

Run the installer, open the app, paste a link. No Node.js, Python or command line needed. The app sets itself up on first launch.

## 🚀 Features

- Download videos in the quality you choose, up to 4K, or audio only
- Shows the video's title, thumbnail, channel and the file size of each quality before you download
- Real-time progress with speed and time remaining
- **Download whole playlists**: pick the videos and a quality, and they're saved in order into a folder named after the playlist
- Download history with one-click copy of the link
- Choose where files are saved
- Installs per user (no admin rights) and sets up its own tools on first launch
- Keeps yt-dlp up to date automatically, because YouTube changes often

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
2. **Paste a YouTube link**
3. **Click "Get info"** to see the title, thumbnail and the available qualities with their sizes
4. **Pick a format** from the dropdown, or choose _Audio only_
5. **Click "Download"**. Use **Change** beside "Save to" to pick another folder
6. Files are saved to `Downloads\YT-Downloads` unless you choose otherwise

### Downloading a playlist

1. Paste a playlist link (`youtube.com/playlist?list=…`) and click **Get info**. If you paste a video that belongs to a playlist, click **View playlist** on the notice that appears.
2. Every available video is ticked. Untick the ones you don't want, or use **Select all** / **None**.
3. Pick a **Quality**. "Up to 1080p" means the best stream at or below 1080p, since not every video offers every resolution. **Audio only** is also available.
4. Click **Download N videos**. They download one at a time, with overall progress and a status next to each video. **Cancel** stops the current download and skips the rest.

Files go into a folder named after the playlist, numbered by their position in the playlist (`01 - …`, `03 - …`), so they sort in order even if you only picked some. A video that is private, deleted or fails is skipped and listed in the summary at the end; running the same download again skips files you already have, so it's safe to retry. **Open folder** appears when it's done.

Limits: YouTube **Mixes** (the endless auto-generated "radio" playlists) can't be downloaded as playlists, and very large playlists show their first 500 videos.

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

## ⚡ Building the installer

```bash
npm run build
```

This compiles the UI and produces `dist/Video-Downloader-Setup-<version>.exe` (Windows, x64). The installer does **not** contain yt-dlp or ffmpeg, so it stays small (~77 MB).

`npm run pack` makes an unpacked app in `dist/win-unpacked/` for quick testing without building an installer.

**Publishing a release:** bump `version` in `package.json`, run `npm run build`, then create a GitHub Release and attach the `.exe` from `dist/`.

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
        ├── formatHelpers.js   # File-size estimates per quality
        ├── ipcHandlers.js     # Messages between the UI and main process
        ├── command.js         # Safely handles tool paths containing spaces
        └── utils.js           # Download folder handling
```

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

The installer isn't code-signed. Choose **More info → Run anyway**. If your antivirus quarantines it, you can build it yourself from source (see above).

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
