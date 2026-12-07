import React, { useEffect, useRef, useState } from "react";
import { getUserFriendlyStatus } from "./utils/statusMessages";
import "./App.css";

// Custom hooks
import { useDownloader } from "./hooks/useDownloader";
import { useDownloadHistory } from "./hooks/useDownloadHistory";
import { usePlaylist } from "./hooks/usePlaylist";
import { parsePlaylistLink, playlistUrlFromId } from "./utils/playlistLink";

// Services
import { electronService } from "./services/electronService";

// Components
import URLInput from "./components/URLInput";
import VideoInfoCard from "./components/VideoInfoCard";
import FormatSelection from "./components/FormatSelection";
import DownloadPathSelector from "./components/DownloadPathSelector";
import ProgressSection from "./components/ProgressSection";
import StatusMessage from "./components/StatusMessage";
import DownloadHistory from "./components/DownloadHistory";
import SetupScreen from "./components/SetupScreen";
import PlaylistPanel from "./components/PlaylistPanel";

function App() {
  const {
    // State
    url,
    format,
    isDownloading,
    isGettingInfo,
    progress,
    maxProgress,
    downloadSpeed,
    eta,
    status,
    availableFormats,
    downloadPath,
    videoInfo,
    downloaded,
    total,
    // Actions
    setUrl,
    setFormat,
    setIsDownloading,
    setIsGettingInfo,
    setStatus,
    setAvailableFormats,
    setDownloadPath,
    setVideoInfo,
    // Helpers
    handleProgressUpdate,
    resetDownloadState,
    clearURL,
    clearVideoInfo,
    lastSpeedUpdateRef,
  } = useDownloader();

  const { downloadHistory, addToHistory, clearHistory, copyToClipboard } =
    useDownloadHistory();

  // Track post-processing state robustly
  const [isPostProcessing, setIsPostProcessing] = useState(false);

  // "Download a whole playlist" mode
  const playlist = usePlaylist({
    onFinished: (summary, info) => {
      if (summary.downloaded > 0 && info) {
        addToHistory({
          url: info.url,
          title: `${info.title} (playlist, ${summary.downloaded} ${
            summary.downloaded === 1 ? "video" : "videos"
          })`,
        });
      }
      setStatus(""); // the playlist panel shows its own summary
    },
  });
  // When a single video's link also carries a playlist, we offer to open it.
  const [offeredPlaylistUrl, setOfferedPlaylistUrl] = useState(null);
  // Anything that should lock the URL box and folder picker.
  const busy = isDownloading || playlist.isDownloading || playlist.isLoading;

  // First-launch setup (downloading yt-dlp / ffmpeg). `null` = not known yet.
  const [setup, setSetup] = useState(null);

  useEffect(() => {
    if (!electronService.isAvailable()) return;
    // Events sent before we started listening are lost, so ask for the
    // current state as well as subscribing to changes.
    electronService.getSetupState().then(setSetup).catch(() => {});
    electronService.onSetupProgress(setSetup);
    return () => electronService.offSetupProgress();
  }, []);

  // Outside Electron there is no setup step, so the app is simply "ready".
  const setupStatus = electronService.isAvailable()
    ? setup
      ? setup.status
      : "checking"
    : "ready";

  useEffect(() => {
    // Check if electronAPI is available
    if (!electronService.isAvailable()) {
      setStatus(
        "Error: Electron API not detected. Make sure you are running this in Electron, not a web browser."
      );
      return;
    }

    // Set up event listeners with current functions

    const progressHandler = (progressData) => {
      // If status contains 'processing', 'merging', or 'ffmpeg', set post-processing state
      const rawStatus = progressData.status
        ? progressData.status.toLowerCase()
        : "";
      // Post-processing state logic
      if (
        rawStatus.includes("processing") ||
        rawStatus.includes("merging") ||
        rawStatus.includes("ffmpeg")
      ) {
        setIsPostProcessing(true);
      } else {
        setIsPostProcessing(false);
      }
      // Always update speed/eta/progress with the original status
      handleProgressUpdate(progressData);
      // Only update the user-facing status message for display
      const userFriendlyStatus = getUserFriendlyStatus(rawStatus);
      if (userFriendlyStatus) {
        setStatus(userFriendlyStatus);
      }
    };

    const completeHandler = (result) => {
      setIsDownloading(false);
      setIsPostProcessing(false);
      if (result.success) {
        setStatus("Download complete.");
        clearURL(); // Auto-clear URL after successful download
        // Attach video title if available
        let historyEntry = { ...result };
        if (!historyEntry.title && videoInfo && videoInfo.title) {
          historyEntry.title = videoInfo.title;
        }
        addToHistory(historyEntry);
        resetDownloadState();
      } else {
        resetDownloadState();
        setStatus(`Error: ${result.error}`);
      }
    };

    const formatsHandler = (formats) => {
      console.log("Formats received:", formats);
      setAvailableFormats(formats);
      // Automatically select the first (best quality) format
      if (formats.length > 0) {
        setFormat(formats[0].id);
      }
    };

    electronService.onDownloadProgress(progressHandler);
    electronService.onDownloadComplete(completeHandler);
    electronService.onFormatsReceived(formatsHandler);

    // Only set a default message if status is empty (first load)
    setStatus((prev) =>
      prev && prev.trim()
        ? prev
        : "Paste a YouTube link to get started."
    );

    // Cleanup: remove listeners on unmount or dependency change
    return () => {
      electronService.offDownloadProgress();
      electronService.offDownloadComplete();
      electronService.offFormatsReceived();
    };
  }, [
    handleProgressUpdate,
    resetDownloadState,
    clearURL,
    addToHistory,
    setStatus,
    setAvailableFormats,
    setFormat,
  ]);

  const handleDownload = async () => {
    if (!url.trim()) {
      setStatus("Please enter a valid YouTube URL");
      return;
    }

    // If no format is selected or availableFormats is empty, use 'bestvideo+bestaudio/best' for highest quality
    let chosenFormat = format;
    if (!chosenFormat || !availableFormats.length) {
      chosenFormat = "bestvideo+bestaudio/best";
      setFormat("bestvideo+bestaudio/best");
    }

    setIsDownloading(true);
    resetDownloadState();
    setStatus("Starting download...");

    try {
      await electronService.downloadVideo(url, chosenFormat);
      // Progress updates will come via onDownloadProgress events
      // Completion will come via onDownloadComplete events
    } catch (error) {
      console.log("Download error occurred:", error.message);
      setStatus(`Error starting download: ${error.message}`);
      setIsDownloading(false);
    }
  };

  const handleGetInfo = async () => {
    if (!url.trim()) {
      setStatus("Please enter a valid YouTube URL");
      return;
    }

    const link = parsePlaylistLink(url);
    setOfferedPlaylistUrl(null);
    playlist.close();

    // A playlist-only link (youtube.com/playlist?list=...) opens playlist mode.
    if (link && !link.hasVideo) {
      clearVideoInfo();
      setStatus("Loading playlist...");
      const loaded = await playlist.load(url);
      setStatus(loaded.success ? "" : `Error getting playlist: ${loaded.error}`);
      return;
    }

    setIsGettingInfo(true);
    setStatus("Getting video information...");
    clearVideoInfo(); // Clear previous video info

    try {
      const result = await electronService.getVideoInfo(url);
      if (result.success) {
        setVideoInfo(result); // Store all video info
        setStatus("Video details loaded.");
        // The link was a video inside a playlist: offer the whole playlist too.
        if (link && !link.isMix) setOfferedPlaylistUrl(playlistUrlFromId(link.listId));
        // Formats will be set via the onFormatsReceived event listener
      } else {
        setStatus(`Error getting video info: ${result.error}`);
        setAvailableFormats([]); // Clear formats on error
        setVideoInfo(null);
      }
    } catch (error) {
      setStatus(`Error: ${error.message}`);
      setAvailableFormats([]); // Clear formats on error
      setVideoInfo(null);
    } finally {
      setIsGettingInfo(false);
    }
  };

  const handleChooseFolder = async () => {
    try {
      const result = await electronService.chooseDownloadFolder();
      if (result.success) {
        setDownloadPath(result.path);
        setStatus(`Download folder changed to: ${result.path}`);
      }
    } catch (error) {
      setStatus(`Error choosing folder: ${error.message}`);
    }
  };

  const handleOpenOfferedPlaylist = async () => {
    setStatus("Loading playlist...");
    const loaded = await playlist.load(offeredPlaylistUrl);
    if (loaded.success) {
      clearVideoInfo();
      setOfferedPlaylistUrl(null);
      setStatus("");
    } else {
      setStatus(`Error getting playlist: ${loaded.error}`);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !busy && !isGettingInfo && url.trim()) {
      handleGetInfo();
    }
  };

  const handleClearHistory = () => {
    clearHistory();
    setStatus("Download history cleared");
  };

  const handleCopyUrl = async (urlToCopy) => {
    const result = await copyToClipboard(urlToCopy);
    setStatus(result.message);
  };

  // Only show progress bar if downloading and not post-processing
  const showProgressBar = isDownloading && !isPostProcessing;

  // Progress value: if post-processing, keep at 100%, otherwise use progress directly
  const progressValue = isPostProcessing ? 100 : progress;

  // Download button label
  let downloadButtonLabel = "Download";
  if (isDownloading) {
    downloadButtonLabel = isPostProcessing ? "Processing…" : "Downloading…";
  }

  return (
    <div className="App">
      <header className="App-header">
        <div className="brand">
          <svg
            className="brand-mark"
            viewBox="0 0 28 28"
            aria-hidden="true"
            focusable="false"
          >
            <rect width="28" height="28" rx="7" fill="#d92f25" />
            <path
              d="M14 7.5v9m0 0-4-4m4 4 4-4M8.5 20h11"
              fill="none"
              stroke="#fff"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <h1>Video Downloader</h1>
        </div>
        <span className="brand-sub">Powered by yt-dlp</span>
      </header>

      <main className="App-main">
        {setupStatus === "checking" ? null : setupStatus !== "ready" ? (
          <SetupScreen
            setup={setup}
            onRetry={() => electronService.retrySetup()}
            onSkipFfmpeg={() => electronService.skipFfmpegSetup()}
          />
        ) : (
        <>
        <div className="download-section">
          {setup && setup.ffmpegMissing && (
            <div className="status-message">
              ffmpeg isn't installed, so 1440p and 4K videos will download as
              separate video and audio files.
            </div>
          )}
          <URLInput
            url={url}
            onUrlChange={setUrl}
            onKeyPress={handleKeyPress}
            onGetInfo={handleGetInfo}
            isDownloading={busy}
            isGettingInfo={isGettingInfo || playlist.isLoading}
          />

          {playlist.info && (
            <PlaylistPanel
              playlist={playlist}
              onOpenFolder={() => electronService.openPlaylistFolder()}
            >
              <DownloadPathSelector
                downloadPath={downloadPath}
                onChooseFolder={handleChooseFolder}
                isDownloading={busy}
              />
            </PlaylistPanel>
          )}

          {!playlist.info && (
          <>
          <VideoInfoCard videoInfo={videoInfo} />

          {videoInfo && offeredPlaylistUrl && (
            <div className="playlist-offer">
              <span>This video is part of a playlist.</span>
              <button className="info-button" onClick={handleOpenOfferedPlaylist}>
                View playlist
              </button>
            </div>
          )}

          <FormatSelection
            availableFormats={availableFormats}
            selectedFormat={format}
            onFormatChange={setFormat}
            isDownloading={isDownloading}
          />

          <DownloadPathSelector
            downloadPath={downloadPath}
            onChooseFolder={handleChooseFolder}
            isDownloading={isDownloading}
          />

          <button
            onClick={handleDownload}
            disabled={isDownloading || !url.trim()}
            className={`download-button ${isDownloading ? "downloading" : ""}`}
          >
            {downloadButtonLabel}
          </button>

          {/* Show a clear processing indicator when in post-processing phase */}
          {isPostProcessing && (
            <div className="processing-indicator">
              <div className="processing-spinner"></div>
              Merging audio and video. This can take a moment.
            </div>
          )}

          {/* Show progress bar only during download, keep at 100% if processing */}
          {showProgressBar && (
            <ProgressSection
              isDownloading={isDownloading}
              status={status}
              progress={progressValue}
              downloadSpeed={downloadSpeed}
              eta={eta}
              downloaded={downloaded}
              total={total}
            />
          )}

          </>
          )}

          <StatusMessage
            // The playlist panel shows its own progress and summary, so only
            // surface errors here while it is open.
            status={playlist.info && !/error/i.test(status) ? "" : status}
            isDownloading={isDownloading || playlist.isDownloading}
          />
        </div>

        <DownloadHistory
          downloadHistory={downloadHistory}
          onClearHistory={handleClearHistory}
          onCopyUrl={handleCopyUrl}
        />
        </>
        )}
      </main>

      <footer className="App-footer">
        <p>Only download content you have the rights to save.</p>
      </footer>
    </div>
  );
}

export default App;
