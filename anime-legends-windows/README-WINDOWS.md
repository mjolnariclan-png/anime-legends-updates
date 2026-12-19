# Anime Legends — Windows Edition

This is a separate Electron desktop project made from the supplied `src.zip`. The original Astrocade project is not modified.

## Build the game installer

Requirements: Windows 10/11 64-bit and Node.js LTS. Open PowerShell in this folder and run:

```powershell
npm install
npm run dist:win
```

The installer is created in `release/`.

## Automatic updates

The packaged game checks the configured public GitHub Releases repository before opening the game. When a newer version is available, it asks whether to update now or later. Choosing later starts the current version. Choosing update downloads and installs the new version, then restarts the game.

Use the separate **Anime Legends Update Publisher** app in `publisher/` to configure the GitHub repository, build each update, publish it, and remove the previous publisher-managed release. See `publisher/README.md`.

The publisher app is source code here; build its portable EXE once on Windows using `publisher/BUILD-PUBLISHER-WINDOWS.ps1`.

## Saves and separation

Player saves and leaderboard data are stored in the Windows user's application data folder, outside the installation directory. The installer is configured not to delete app data on uninstall. Updates replace installed game files, not player saves.

All Windows-specific changes remain in this separate project. No Astrocade files or drafts are changed.
