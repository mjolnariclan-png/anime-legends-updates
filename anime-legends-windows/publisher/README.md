# Anime Legends Update Publisher

This is a small Windows desktop utility that builds the selected Anime Legends Windows Edition project and publishes its update to a GitHub Releases repository.

## Build the Publisher EXE (one time)

Requirements: Windows 10/11 x64 and Node.js LTS. Double-click `BUILD-PUBLISHER-WINDOWS.bat`. It runs the PowerShell build script, installs the publisher app dependencies, and builds the portable EXE. You can also run `BUILD-PUBLISHER-WINDOWS.ps1` from PowerShell.

The portable app appears in `release/Anime-Legends-Update-Publisher-1.0.0.exe`. Copy that EXE wherever you want.

## Create a game update

1. Create a **public** GitHub repository dedicated to the game's update releases (for example `anime-legends-updates`).
2. Create a fine-grained GitHub Personal Access Token for that repository with **Contents: Read and write**. Keep the token private.
3. Run the Publisher EXE. Browse to the root `anime-legends-windows` project folder (the one containing `package.json`, `main.cjs`, and `src`).
4. Enter your GitHub username/organization, repository name, token, version, and release notes.
5. Click **Build & Publish Update**. The tool updates the selected project config, installs dependencies, builds the Windows installer/update metadata, and uploads the installer, blockmap, and `latest.yml`.

The first published release is the baseline update. Later publishes create a new version. After the new release is fully uploaded and published, the tool deletes older releases created by this publisher, including their installer/update assets. Other GitHub releases not created by this publisher are untouched.

The installed game checks the public GitHub repository at launch. When a newer version exists, it asks whether to update. Declining starts the current version. Accepting downloads and installs the update, then restarts the game. Local saves are stored outside the install directory and are not removed by updates.

## Important

- The GitHub repository must be public so installed players can download updates without a private access token.
- Do not share your token. The Publisher app does not save it; it is only used during the current publish session.
- The Publisher requires Node.js LTS on the computer that runs it because it runs the game's Windows build.
- Keep your original source/project backup. The tool changes the selected project's version and GitHub update configuration when a publish succeeds.
- The app deletes only old publisher-managed GitHub releases, not your game source, installed game, player save files, or unrelated repository releases.
