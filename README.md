# YouTube Video Downloader

A free, open-source YouTube video downloader built with Electron, React, and yt-dlp.

## 🚀 Features

- Download YouTube videos in various formats and qualities
- Audio-only downloads
- Real-time download progress
- Download history tracking
- Clean, modern React UI
- Windows installer; first launch sets itself up (no manual installs)

## 💾 Installing (Windows)

Download `Video-Downloader-Setup-<version>.exe` from the project's GitHub Releases page and run it. No admin rights are needed.

The first time you open the app it downloads the two tools it relies on, with a progress bar:

| Tool       | Size    | Purpose                                         |
| ---------- | ------- | ----------------------------------------------- |
| **yt-dlp** | ~23 MB  | Fetches videos from YouTube                     |
| **ffmpeg** | ~114 MB | Joins video and audio for HD / 4K downloads     |

- Both are checked against the publisher's SHA-256 checksum before use.
- They are stored per-user in `%APPDATA%\Video Downloader\tools`, so uninstalling the app doesn't leave them in Program Files.
- yt-dlp updates itself each time the app starts, because YouTube changes often enough to break old versions.
- If ffmpeg can't be downloaded you can continue without it, but 1440p and 4K videos then arrive as separate video and audio files.

> The installer is not code-signed, so Windows SmartScreen may show an "unknown publisher" warning. Choose **More info → Run anyway**.

## 📋 Running from source

You need [Node.js](https://nodejs.org/) (18 or newer). You do **not** need to install yt-dlp or ffmpeg yourself: if the app can't find them it downloads its own copies on first launch, exactly like the installed version.

If you already have them, the app uses these when running from source (in this order): a `yt-dlp.exe` / `ffmpeg.exe` next to `main.js`, then anything on your `PATH`. The Python scripts `install_yt_dlp.py` and `install_ffmpeg.py` are still there if you'd rather place them manually.

## 🏃‍♂️ Running the Application

1. **Install dependencies**:

   ```bash
   npm install
   ```

2. **Start the app** with one command:

   ```bash
   npm run dev
   ```

   On Windows you can also double-click **`start.bat`** (it runs `npm install` first if needed).

   This starts the React dev server, waits until it is ready, then opens the Electron window. Closing the window stops everything.

> DevTools are off by default. To open them (PowerShell): `$env:OPEN_DEVTOOLS=1; npm run dev`
>
> Prefer two terminals? `npm run react-bg` in one, then `npm start` in the other.

## 🎯 How to Use

1. **Launch the application**
2. **Paste a YouTube URL** in the input field
3. **Click "Get Info"** to see available formats (optional)
4. **Select your preferred format** from the dropdown
5. **Click "Download Video"** to start downloading
6. **Videos are saved** to `~/Downloads/YT-Downloads/`

## 📁 Project Structure

```
youtube-downloader-electron/
├── main.js           # Electron main process
├── preload.js        # Preload script for secure IPC
├── package.json      # Dependencies and scripts
├── src/              # React application
│   ├── App.js        # Main React component
│   ├── App.css       # Styling
│   ├── index.js      # React entry point
│   └── index.css     # Global styles
└── public/           # Static assets
    └── index.html    # HTML template
```

## 🛠️ Architecture

```
Electron (Main Process)
│
├── Uses Node.js to run yt-dlp subprocess
├── Handles file system operations
├── Manages download progress
│
└── Loads React UI (Renderer Process)
    ├── URL input and validation
    ├── Format selection
    ├── Progress display
    └── Download history
```

## ⚡ Building for Distribution

```bash
npm run build
```

This compiles the UI and produces a Windows installer, `dist/Video-Downloader-Setup-<version>.exe`. The installer does **not** contain yt-dlp or ffmpeg (the app downloads them on first launch), so it stays small.

For a quick test without making an installer, `npm run pack` produces an unpacked app in `dist/win-unpacked/` that you can run directly.

**Publishing a release:** bump `version` in `package.json`, run `npm run build`, then attach the `.exe` from `dist/` to a new [GitHub Release](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository).

## 🔧 Configuration

Downloads are saved to: `~/Downloads/YT-Downloads/`

You can modify the download location in `main.js` by changing the `downloadsDir` variable.

## 📝 Supported Formats

- **Video**: MP4, WebM, MKV, etc.
- **Audio**: MP3, M4A, OGG, etc.
- **Quality**: 4K, 1080p, 720p, 480p, etc.

## ⚠️ Legal Notice

This tool is for educational purposes only. Please respect YouTube's Terms of Service and copyright laws. Only download content you have permission to download.

## 🐛 Troubleshooting

### Setup fails on first launch

- The app needs internet access to download yt-dlp and ffmpeg. Check your connection (or proxy/firewall) and choose **Try again**.
- If ffmpeg alone can't be downloaded, choose **Continue without ffmpeg**. Everything still works, but 1440p and 4K videos download as separate video and audio files.
- If security software quarantines `yt-dlp.exe`, allow it, or delete `%APPDATA%\Video Downloader\tools` and reopen the app.

### "The following content is not available on this app" (or every video fails)

- yt-dlp is out of date. YouTube changes often, so keep it current:
  - Project copy: `.\yt-dlp.exe -U`
  - pip copy: `python -m pip install -U yt-dlp`
- The app uses `yt-dlp.exe` in the project folder first, then falls back to the one on your `PATH`, so update both if you have both.

### Quality list shows "2160p" instead of a pixel height like "1620p"

- Qualities are named the way YouTube names them (16:9-equivalent size). A widescreen 3840×1620 video is "2160p (4K)". For non-16:9 videos the real dimensions are shown next to the label.

### Download Fails

- Check if the YouTube URL is valid
- Some videos may be restricted or require authentication
- Try different format options

### Performance Issues

- Large video files may take time to download
- Check your internet connection
- Close other bandwidth-intensive applications

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## 📄 License

MIT License - feel free to use and modify as needed.

## 🙏 Acknowledgments

- [yt-dlp](https://github.com/yt-dlp/yt-dlp) - The powerful YouTube downloader
- [Electron](https://www.electronjs.org/) - Cross-platform desktop apps
- [React](https://reactjs.org/) - User interface library
