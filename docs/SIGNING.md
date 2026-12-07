# Setting up free code signing (SignPath Foundation)

The release workflow already contains the signing steps. They stay **off** until the repository variable `SIGNPATH_ENABLED` is set to `true`, so releases keep working unsigned in the meantime.

## 1. Apply (maintainer, one time)

Requirements come from <https://signpath.org/terms>. In short: OSI-approved licence (MIT, done), public repository (done), automated build on GitHub-hosted runners (done), actively maintained, already released (v1.2.0), functionality described on the download page (the README), a code signing policy page (`CODE_SIGNING_POLICY.md`), **multi-factor authentication on both GitHub and SignPath**, and a verifiable reputation for executables. Approval is at SignPath's discretion.

1. Turn on two-factor authentication for the GitHub account `grlnsngh`.
2. Apply at <https://signpath.org/apply>, pointing at the repository and `CODE_SIGNING_POLICY.md`.
3. After approval, in SignPath: add the **GitHub.com** trusted build system to the organization, link it to the project, and create a signing policy that requires manual approval.
4. Create an artifact configuration (below), and an API token for a user with submitter permission.

## 2. Artifact configuration

Paste into SignPath's artifact configuration editor. The workflow uploads the installer as a single file, so the root is the `.exe`. Check the attribute names in SignPath's editor, which validates them.

```xml
<artifact-configuration xmlns="http://signpath.io/artifact-configuration/v1">
  <pe-file product-name="Video Downloader">
    <authenticode-sign/>
  </pe-file>
</artifact-configuration>
```

## 3. Connect the repository

In **Settings → Secrets and variables → Actions**:

| Kind | Name | Value |
| ---- | ---- | ----- |
| Secret | `SIGNPATH_API_TOKEN` | The API token |
| Variable | `SIGNPATH_ORGANIZATION_ID` | Your SignPath organization id |
| Variable | `SIGNPATH_PROJECT_SLUG` | The SignPath project slug |
| Variable | `SIGNPATH_SIGNING_POLICY_SLUG` | The signing policy slug (for example `release-signing`) |
| Variable | `SIGNPATH_ENABLED` | `true` (set this last) |

## 4. After approval

- Change the status line at the top of `CODE_SIGNING_POLICY.md` to say releases are signed.
- Update the README notes about the SmartScreen warning. A newly signed app can still show the warning for a short while until Windows builds a reputation for it.

## What signing covers

The workflow signs the installer, which is the file SmartScreen checks when it is downloaded. The program files inside (`Video Downloader.exe`) are not signed separately.
