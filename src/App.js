import React, { useEffect, useRef, useState } from "react";
import { getUserFriendlyStatus } from "./utils/statusMessages";
import "./App.css";

// Custom hooks
import { useDownloader } from "./hooks/useDownloader";
import { useDownloadHistory } from "./hooks/useDownloadHistory";
import { usePlaylist } from "./hooks/usePlaylist";
import { useQueue } from "./hooks/useQueue";
import { useSettings } from "./hooks/useSettings";
import { extractLinks, isOnlyLinks } from "./utils/links";
import { QUALITY_OPTIONS, presetForLabel, pickFormatForPreset } from "./utils/qualityOptions";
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
import QueuePanel from "./components/QueuePanel";
import SettingsPage from "./components/SettingsPage";
import DownloadResult from "./components/DownloadResult";
import Skeleton from "./components/Skeleton";
import Icon from "./components/Icons";
import { HeroHeading, FeatureRow } from "./components/Hero";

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

  // Preferences (Settings page): default quality, subtitles, theme, ...
  const { settings, languages, update: updateSetting } = useSettings();
  const [view, setView] = useState("main"); // "main" or "settings"

  // Track post-processing state robustly
  const [isPostProcessing, setIsPostProcessing] = useState(false);

  // "Download a whole playlist" mode
  const playlist = usePlaylist({
    defaultQuality: settings.defaultQuality,
    onFinished: (summary, info) => {
      if (summary.downloaded > 0 && info) {
        addToHistory({
          url: info.url,
          title: `${info.title} (playlist, ${summary.downloaded} ${
            summary.downloaded === 1 ? "video" : "videos"
          })`,
          kind: "playlist",
          thumbnail: info.entries[0]
            ? `https://i.ytimg.com/vi/${info.entries[0].id}/mqdefault.jpg`
            : undefined,
        });
      }
      setStatus(""); // the playlist panel shows its own summary
    },
  });

  // "Download several links, one after another" mode
  const queue = useQueue({
    defaultQuality: settings.defaultQuality,
    onFinished: (summary) => {
      for (const r of summary.results || []) {
        if (r.ok) {
          addToHistory({ url: r.url, title: r.title || r.url, filename: r.filePath || undefined });
        }
      }
      setStatus(""); // the queue panel shows its own summary
    },
  });

  // App version for the footer
  const [appVersion, setAppVersion] = useState("");
  useEffect(() => {
    electronService
      .getAppInfo()
      .then((info) => info && setAppVersion(info.version))
      .catch(() => {});
  }, []);
  // "Also save subtitles": the tick here changes the saved default too.
  const saveSubtitles = settings.saveSubtitles;
  const toggleSubtitles = (on) => updateSetting("saveSubtitles", on);
  const defaultQualityLabel = (
    QUALITY_OPTIONS.find((o) => o.value === settings.defaultQuality) || { label: "Best available" }
  ).label;
  const subtitleLanguageName = (
    languages.find((l) => l.code === settings.subtitleLanguage) || { name: "English" }
  ).name;
  // "New version available" banner; dismissing hides that version for good.
  const [update, setUpdate] = useState(null);
  useEffect(() => {
    electronService
      .checkForUpdate()
      .then((r) => {
        if (r && r.available && localStorage.getItem("dismissedUpdate") !== r.version) setUpdate(r);
      })
      .catch(() => {});
  }, []);
  // When a single video's link also carries a playlist, we offer to open it.
  const [offeredPlaylistUrl, setOfferedPlaylistUrl] = useState(null);
  // Anything that should lock the URL box and folder picker.
  const busy = isDownloading || playlist.isDownloading || playlist.isLoading || queue.isDownloading;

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

  // What the last finished download was, so we can show it and offer
  // "Show in folder" instead of leaving the old video card on screen.
  const [lastResult, setLastResult] = useState(null);

  // Events arrive from the main process. These handlers need the latest state,
  // so they live in a ref that is refreshed every render, and the subscription
  // itself is made exactly once (re-subscribing on every render was wasteful
  // and kept resetting the status line).
  const handlersRef = useRef({});
  // Smart mode: set while a link's details load, so the card chosen for the
  // default quality can be downloaded without showing the picker.
  const smartPendingRef = useRef(false);
  const smartFormatRef = useRef(null);
  // Smart mode with several links: start the queue once the links are in it.
  const autoStartQueueRef = useRef(false);
  handlersRef.current = {
    progress: (progressData) => {
      // If status contains 'processing', 'merging', or 'ffmpeg', set post-processing state
      const rawStatus = progressData.status
        ? progressData.status.toLowerCase()
        : "";
      setIsPostProcessing(
        rawStatus.includes("processing") ||
          rawStatus.includes("merging") ||
          rawStatus.includes("ffmpeg")
      );
      // Always update speed/eta/progress with the original status
      handleProgressUpdate(progressData);
      // Only update the user-facing status message for display
      const userFriendlyStatus = getUserFriendlyStatus(rawStatus);
      if (userFriendlyStatus) {
        setStatus(userFriendlyStatus);
      }
    },

    complete: (result) => {
      setIsDownloading(false);
      setIsPostProcessing(false);
      resetDownloadState();
      if (result.success) {
        const title =
          (videoInfo && videoInfo.title) ||
          (result.filePath && result.filePath.split(/[\\/]/).pop()) ||
          "Your video";
        addToHistory({
          url: result.url,
          title,
          filename: result.filePath,
          thumbnail: videoInfo && videoInfo.thumbnail,
        });
        // Start fresh: drop the finished video's card and clear the link
        setLastResult({ title, hasFile: !!result.filePath });
        clearURL();
        clearVideoInfo();
        setOfferedPlaylistUrl(null);
        setStatus("");
      } else if (result.cancelled) {
        setStatus("Download cancelled.");
      } else {
        setStatus(`Error: ${result.error}`);
      }
    },

    formats: (formats) => {
      setAvailableFormats(formats);
      // Pre-select the card that matches the default quality from Settings
      const chosen = pickFormatForPreset(formats, settings.defaultQuality);
      if (chosen) setFormat(chosen);
      // Smart mode is waiting to start: remember the card it should use
      if (smartPendingRef.current) smartFormatRef.current = chosen;
    },
  };

  useEffect(() => {
    // Check if electronAPI is available
    if (!electronService.isAvailable()) {
      setStatus(
        "Error: Electron API not detected. Make sure you are running this in Electron, not a web browser."
      );
      return;
    }

    electronService.onDownloadProgress((d) => handlersRef.current.progress(d));
    electronService.onDownloadComplete((r) => handlersRef.current.complete(r));
    electronService.onFormatsReceived((f) => handlersRef.current.formats(f));

    // Show the real download folder rather than a generic label
    electronService
      .getDownloadDir()
      .then((dir) => dir && setDownloadPath(dir.path))
      .catch(() => {});

    return () => {
      electronService.offDownloadProgress();
      electronService.offDownloadComplete();
      electronService.offFormatsReceived();
    };
    // Subscribe once; the handlers above always read the latest state via the ref.
  }, []);

  const handleCancel = () => electronService.cancelDownload();

  const handleShowDownload = () => electronService.showLastDownload();
  const handlePlayDownload = async () => {
    const ok = await electronService.openLastDownload();
    if (!ok) flashToast("Couldn't open the file. It may have been moved or deleted.");
  };

  const handleDownload = () => {
    if (!url.trim()) {
      setStatus("Paste a video link first.");
      return;
    }
    // If no format is selected or availableFormats is empty, use 'bestvideo+bestaudio/best' for highest quality
    let chosenFormat = format;
    if (!chosenFormat || !availableFormats.length) {
      chosenFormat = "bestvideo+bestaudio/best";
      setFormat("bestvideo+bestaudio/best");
    }
    return startDownload(url, chosenFormat);
  };

  // Starts downloading one video. Progress and the end of the download arrive
  // as events from the main process.
  const startDownload = async (link, chosenFormat) => {
    setLastResult(null);
    setIsDownloading(true);
    resetDownloadState();
    setStatus("");

    try {
      await electronService.downloadVideo(link, chosenFormat, { subtitles: saveSubtitles });
      // Progress updates will come via onDownloadProgress events
      // Completion will come via onDownloadComplete events
    } catch (error) {
      setStatus(`Error starting download: ${error.message}`);
      setIsDownloading(false);
    }
  };

  // Puts links (strings, or { url, title, thumbnail } objects) into the queue
  // and swaps the single-video view for the queue panel.
  // With Smart mode on (and `smart` not false) the queue starts by itself.
  const addLinksToQueue = (entries, { smart = true } = {}) => {
    if (settings.smartMode && smart) autoStartQueueRef.current = true;
    playlist.close();
    clearVideoInfo();
    setAvailableFormats([]);
    setOfferedPlaylistUrl(null);
    setLastResult(null);
    setUrl("");
    const added = queue.add(entries);
    if (added === entries.length) setStatus("");
    else
      flashToast(
        added === 0
          ? "Those links are already in the queue."
          : `Added ${added}. The rest were already in the queue.`
      );
  };

  // "Add to queue" on a loaded video: keeps its title and thumbnail, and starts
  // the queue at the quality card that was selected.
  const handleAddToQueue = () => {
    if (!videoInfo || !url.trim()) return;
    if (!queue.isOpen) queue.setQuality(presetForLabel(selectedFormat && selectedFormat.label));
    addLinksToQueue([{ url: url.trim(), title: videoInfo.title, thumbnail: videoInfo.thumbnail }], { smart: false });
  };

  // Smart mode: once the links are in the queue, start it.
  useEffect(() => {
    if (!autoStartQueueRef.current || queue.items.length === 0) return;
    autoStartQueueRef.current = false;
    if (!queue.isDownloading) queue.start({ subtitles: saveSubtitles });
  }, [queue.items]);

  // `linkOverride` lets a pasted or re-opened link load without waiting for the
  // link box to update; the click handlers pass an event there, which is ignored.
  // With Smart mode on, a single video downloads as soon as its details are
  // loaded; `{ smart: false }` loads it and shows the picker instead.
  const handleGetInfo = async (linkOverride, opts) => {
    const target = typeof linkOverride === "string" ? linkOverride : url;
    if (!target.trim()) {
      setStatus("Paste a video link first.");
      return;
    }
    const smart = settings.smartMode && !(opts && opts.smart === false);

    // Several links at once, or any link while the queue is open: queue them.
    const found = extractLinks(target);
    if (isOnlyLinks(target) && (found.length > 1 || queue.isOpen)) {
      addLinksToQueue(found, { smart });
      return;
    }

    const link = parsePlaylistLink(target);
    setOfferedPlaylistUrl(null);
    setLastResult(null);
    playlist.close();

    // A playlist-only link (youtube.com/playlist?list=...) opens playlist mode.
    if (link && !link.hasVideo) {
      clearVideoInfo();
      setStatus("");
      const loaded = await playlist.load(target);
      setStatus(loaded.success ? "" : `Error getting playlist: ${loaded.error}`);
      return;
    }

    setIsGettingInfo(true);
    setStatus("");
    clearVideoInfo(); // Clear previous video info
    smartFormatRef.current = null;
    smartPendingRef.current = smart;

    try {
      const result = await electronService.getVideoInfo(target);
      if (result.success) {
        setVideoInfo(result); // Store all video info
        setStatus("");
        // The link was a video inside a playlist: offer the whole playlist too.
        if (link && !link.isMix) setOfferedPlaylistUrl(playlistUrlFromId(link.listId));
        // Formats will be set via the onFormatsReceived event listener, which
        // arrives before this result. In Smart mode the picker is skipped.
        if (smart && smartFormatRef.current) startDownload(target, smartFormatRef.current);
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
      smartPendingRef.current = false;
      setIsGettingInfo(false);
    }
  };

  const handleChooseFolder = async () => {
    try {
      const result = await electronService.chooseDownloadFolder();
      if (result.success) {
        setDownloadPath(result.path);
        setStatus(`Saving to ${result.path}`);
      }
    } catch (error) {
      setStatus(`Error choosing folder: ${error.message}`);
    }
  };

  const handleOpenOfferedPlaylist = async () => {
    setStatus("");
    const loaded = await playlist.load(offeredPlaylistUrl);
    if (loaded.success) {
      clearVideoInfo();
      setOfferedPlaylistUrl(null);
      setStatus("");
    } else {
      setStatus(`Error getting playlist: ${loaded.error}`);
    }
  };

  // Clicking a history row loads that link again, ready to download.
  const handleOpenFromHistory = (link) => {
    if (busy || isGettingInfo) return;
    setUrl(link);
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Reopening from history only loads the link: it was already downloaded.
    handleGetInfo(link, { smart: false });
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

  // Show a short toast; clearing first makes a repeated message show again.
  const flashToast = (message) => {
    setStatus("");
    setTimeout(() => setStatus(message), 0);
  };

  const handleCopyUrl = async (urlToCopy) => {
    const result = await copyToClipboard(urlToCopy);
    flashToast(result.message);
  };

  // The Paste button: read the clipboard (done in the main process) and, if it
  // looks like a link, fill the box and fetch it straight away.
  const handlePaste = async () => {
    try {
      const text = (await electronService.readClipboard()).trim();
      if (!text) {
        flashToast("The clipboard is empty.");
        return;
      }
      if (isOnlyLinks(text) && (extractLinks(text).length > 1 || queue.isOpen)) {
        addLinksToQueue(extractLinks(text));
        return;
      }
      setUrl(text);
      // Smart mode: a single link goes straight in, no second click needed.
      if (settings.smartMode && extractLinks(text).length === 1 && isOnlyLinks(text)) handleGetInfo(text);
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    }
  };

  // Ctrl+V anywhere on the page (or in the link box) with a web link on the
  // clipboard loads it straight away. Other text boxes are left alone.
  const latest = useRef({});
  latest.current = { busy, isGettingInfo, handleGetInfo, view };
  useEffect(() => {
    const onPaste = (e) => {
      const el = e.target;
      const inOtherField =
        el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) &&
        !(el.classList && el.classList.contains("url-input"));
      if (inOtherField) return;
      const text = ((e.clipboardData && e.clipboardData.getData("text")) || "").trim();
      // One or more links and nothing else (not a sentence that mentions a link).
      if (!isOnlyLinks(text) || text.length > 20000) return;
      const { busy: isBusy, isGettingInfo: isLoading, handleGetInfo: load, view: currentView } = latest.current;
      if (isBusy || isLoading || currentView === "settings") return;
      e.preventDefault();
      if (extractLinks(text).length === 1) setUrl(text);
      load(text);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  // Esc leaves Settings; Ctrl+, opens or closes it.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setView((v) => (v === "settings" ? "main" : v));
      else if ((e.ctrlKey || e.metaKey) && e.key === ",") {
        e.preventDefault();
        setView((v) => (v === "settings" ? "main" : "settings"));
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // The size the Download button promises, from the selected quality
  const selectedFormat = availableFormats.find((f) => f.id === format);
  const selectedSize = selectedFormat && selectedFormat.size;
  const selectedQualityText = selectedFormat
    ? [selectedFormat.label, selectedFormat.badge].filter(Boolean).join(" · ")
    : "";

  // Before anything is loaded we show a welcoming first screen; afterwards the
  // link bar shrinks to make room for the content.
  const isLoadingLink = isGettingInfo || playlist.isLoading;
  const hasContent = !!(playlist.info || queue.isOpen || videoInfo || lastResult || isLoadingLink);
  const showStandaloneSave = !playlist.info && !queue.isOpen && !videoInfo && !isLoadingLink;

  const subtitlesCheckbox = (
    <label className="option-row">
      <input
        type="checkbox"
        checked={saveSubtitles}
        onChange={(e) => toggleSubtitles(e.target.checked)}
      />
      <span className="option-box" aria-hidden="true">
        <Icon name="check" size={12} strokeWidth={3} />
      </span>
      <span className="option-text">
        Also save {subtitleLanguageName} subtitles <small>(.srt file, when the video has them)</small>
      </span>
    </label>
  );

  const saveRow = (
    <DownloadPathSelector
      downloadPath={downloadPath}
      onChooseFolder={handleChooseFolder}
      isDownloading={busy}
    />
  );

  return (
    <div className="App">
      <header className="app-bar">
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
          <span className="brand-name">Video Downloader</span>
        </div>
        {setupStatus === "ready" && (
          <button
            type="button"
            className={`icon-button app-bar-button${view === "settings" ? " active" : ""}`}
            onClick={() => setView((v) => (v === "settings" ? "main" : "settings"))}
            aria-label="Settings"
            aria-pressed={view === "settings"}
            title="Settings (Ctrl+,)"
          >
            <Icon name="gear" size={18} />
          </button>
        )}
      </header>

      <main className="App-main">
        {setupStatus === "checking" ? null : setupStatus !== "ready" ? (
          <SetupScreen
            setup={setup}
            onRetry={() => electronService.retrySetup()}
            onSkipFfmpeg={() => electronService.skipFfmpegSetup()}
          />
        ) : view === "settings" ? (
          <SettingsPage
            settings={settings}
            languages={languages}
            update={updateSetting}
            downloadPath={downloadPath}
            onChooseFolder={handleChooseFolder}
            busy={busy || isGettingInfo}
            version={appVersion}
            onBack={() => setView("main")}
          />
        ) : (
          <>
            {!hasContent && <HeroHeading />}

            <URLInput
              url={url}
              onUrlChange={setUrl}
              onKeyPress={handleKeyPress}
              onGetInfo={handleGetInfo}
              onPaste={handlePaste}
              isDownloading={busy}
              isGettingInfo={isLoadingLink}
              compact={hasContent}
              queueOpen={queue.isOpen}
              smartMode={settings.smartMode}
              onToggleSmart={() => updateSetting("smartMode", !settings.smartMode)}
            />

            {settings.smartMode && !hasContent && (
              <p className="smart-hint">
                <Icon name="bolt" size={14} />
                <span>
                  Smart mode is on: pasted links download right away at{" "}
                  <strong>{defaultQualityLabel}</strong>.{" "}
                  <button type="button" className="link-button" onClick={() => setView("settings")}>
                    Change
                  </button>
                </span>
              </p>
            )}

            <StatusMessage
              // The playlist panel shows its own progress and summary, so only
              // surface errors here while it is open.
              status={(playlist.info || queue.isOpen) && !/error/i.test(status) ? "" : status}
              isDownloading={isDownloading || playlist.isDownloading || queue.isDownloading}
            />

            {!hasContent && <FeatureRow />}

            {update && (
              <div className="status-message update-banner">
                <Icon name="download" size={18} className="status-icon" />
                <div className="status-body">
                  <strong>Version {update.version} is available</strong>
                  <span>You have {appVersion || "an older version"}. The new release has the latest fixes.</span>
                </div>
                <div className="update-actions">
                  <button type="button" className="info-button" onClick={() => electronService.openUpdatePage()}>
                    Get it
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Dismiss"
                    onClick={() => {
                      localStorage.setItem("dismissedUpdate", update.version);
                      setUpdate(null);
                    }}
                  >
                    <Icon name="x" size={16} />
                  </button>
                </div>
              </div>
            )}

            {setup && setup.ffmpegMissing && (
              <div className="status-message notice">
                <Icon name="alert" size={18} className="status-icon" />
                <div className="status-body">
                  <span>
                    ffmpeg isn't installed, so 1440p and 4K videos will download as
                    separate video and audio files.
                  </span>
                </div>
              </div>
            )}

            {isLoadingLink && !playlist.info && <Skeleton playlist={playlist.isLoading} />}

            {playlist.info && (
              <PlaylistPanel
                playlist={playlist}
                onOpenFolder={() => electronService.openPlaylistFolder()}
              >
                {saveRow}
              </PlaylistPanel>
            )}

            {queue.isOpen && (
              <QueuePanel
                queue={queue}
                saveSubtitles={saveSubtitles}
                subtitlesOption={subtitlesCheckbox}
                onOpenFolder={() => electronService.openQueueFolder()}
              >
                {saveRow}
              </QueuePanel>
            )}

            {!playlist.info && !queue.isOpen && !isLoadingLink && (
              <>
                {lastResult && !videoInfo && (
                  <DownloadResult result={lastResult} onShow={handleShowDownload} onPlay={handlePlayDownload} />
                )}

                <VideoInfoCard videoInfo={videoInfo} />

                {videoInfo && offeredPlaylistUrl && (
                  <div className="playlist-offer">
                    <Icon name="list" size={18} />
                    <span>This video is part of a playlist.</span>
                    <button className="info-button" onClick={handleOpenOfferedPlaylist}>
                      View playlist
                    </button>
                  </div>
                )}

                {!isDownloading && (
                  <FormatSelection
                    availableFormats={availableFormats}
                    selectedFormat={format}
                    onFormatChange={setFormat}
                    isDownloading={isDownloading}
                  />
                )}

                {videoInfo && !isDownloading && selectedFormat && selectedFormat.kind === "video" && (
                  subtitlesCheckbox
                )}

                {videoInfo && !isDownloading && (
                  <div className="action-bar">
                    {saveRow}
                    <button
                      type="button"
                      className="info-button"
                      onClick={handleAddToQueue}
                      title="Add this video to a list that downloads one after another"
                    >
                      <Icon name="list" size={16} />
                      Add to queue
                    </button>
                    <button
                      onClick={handleDownload}
                      disabled={!url.trim()}
                      className="download-button"
                    >
                      <Icon name="download" size={18} />
                      Download
                      {selectedSize && <span className="download-size">· {selectedSize}</span>}
                    </button>
                  </div>
                )}

                {isDownloading && (
                  <ProgressSection
                    isProcessing={isPostProcessing}
                    progress={isPostProcessing ? 100 : progress}
                    downloadSpeed={downloadSpeed}
                    eta={eta}
                    downloaded={downloaded}
                    total={total}
                    quality={selectedQualityText}
                    onCancel={handleCancel}
                  />
                )}

                {showStandaloneSave && <div className="save-standalone">{saveRow}</div>}
              </>
            )}

            <DownloadHistory
              downloadHistory={downloadHistory}
              onClearHistory={handleClearHistory}
              onCopyUrl={handleCopyUrl}
              onOpen={handleOpenFromHistory}
            />
          </>
        )}
      </main>

      <footer className="App-footer">
        <span>
          Video Downloader{appVersion ? ` ${appVersion}` : ""} · Powered by yt-dlp
        </span>
        <span>Only download content you have the rights to save.</span>
      </footer>
    </div>
  );
}

export default App;
