# Code signing policy

> **Status: application pending.** Releases are **not signed yet**. This page describes how signing will work once the project is accepted by the [SignPath Foundation](https://signpath.org). Until then Windows may show a "Windows protected your PC" (SmartScreen) warning; see the [README](README.md#windows-says-unknown-publisher-or-blocks-the-installer).

Once active, the Windows installer of Video Downloader will be signed like this:

> Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org)

## What is signed

- `Video-Downloader-Setup-<version>.exe`, the Windows installer attached to each [GitHub release](https://github.com/grlnsngh/YT/releases).
- Only builds made by the [release workflow](.github/workflows/release.yml) on GitHub-hosted runners, from the source code in this repository, can be signed. Nothing is signed from a developer's PC.
- Every release is signed only after a person approves the signing request.

## Team roles

| Role | Who | Responsibility |
| ---- | --- | -------------- |
| Author | [grlnsngh](https://github.com/grlnsngh) | Changes the source code and build scripts |
| Reviewer | [grlnsngh](https://github.com/grlnsngh) | Reviews every change from outside contributors before it is merged |
| Approver | [grlnsngh](https://github.com/grlnsngh) | Approves each signing request after checking the release |

This is a one-person project today. If more maintainers join, they will be listed here.

## Privacy policy

Video Downloader collects nothing: there is no account, no analytics and no telemetry. The program does not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it. The only network activity is:

| When | Where it connects | What it is for | What is sent |
| ---- | ----------------- | -------------- | ------------ |
| You paste a link and click **Get info** or **Download** | The website the link points to (for example YouTube), through yt-dlp | Reading and downloading the video you asked for | The link and the usual request details (your IP address, as for any web request) |
| First launch (and again if the tools are missing) | `github.com` (yt-dlp) and `gyan.dev` (ffmpeg) | Downloading the two tools the app relies on, checked against their SHA-256 checksums | The usual request details only |
| Each time the app starts | `github.com` (yt-dlp update), `api.github.com` (is there a newer app release?) | Keeping yt-dlp current and showing the "new version" notice | The usual request details and the client name `VideoDownloader` |

Downloaded videos, your history and your settings stay on your PC.

## System changes

The installer installs the app for the current user only (no administrator rights), creates Start menu and desktop shortcuts, and registers an uninstaller in Windows **Settings → Apps**. Uninstalling removes the program and shortcuts. The tools the app downloaded (`%APPDATA%\Video Downloader\tools`) and your history are kept, and can be deleted by hand.

## Reporting a problem

Open an [issue](https://github.com/grlnsngh/YT/issues) if you believe a signed build does something it should not.
