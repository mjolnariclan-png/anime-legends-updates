const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const { autoUpdater } = require("electron-updater");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "src");
let server;
let saveFile;
let bestScoreFile;
let updateCheckStarted = false;
let updatePromptOpen = false;

function safePath(urlPath) {
  let decoded;
  try { decoded = decodeURIComponent(urlPath.split("?")[0]); }
  catch { return null; }
  const relative = decoded === "/" ? "/index.html" : decoded;
  const resolved = path.resolve(ROOT, "." + relative);
  return resolved === ROOT || resolved.startsWith(ROOT + path.sep) ? resolved : null;
}

function startLocalServer() {
  server = http.createServer((req, res) => {
    const file = safePath(req.url || "/");
    if (!file) {
      res.writeHead(403); res.end("Forbidden"); return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(err.code === "ENOENT" ? 404 : 500);
        res.end("Not found"); return;
      }
      const ext = path.extname(file).toLowerCase();
      const types = {
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
        ".svg": "image/svg+xml"
      };
      res.writeHead(200, {
        "Content-Type": types[ext] || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store"
      });
      res.end(data);
    });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.removeListener("error", reject);
      resolve(server.address().port);
    });
  });
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(value, null, 2), "utf8");
  fs.renameSync(temp, file);
}

ipcMain.handle("game:get-state", () => ({ state: readJson(saveFile, null) }));
ipcMain.handle("game:save-state", (_event, state) => {
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("Invalid save data.");
  }
  writeJson(saveFile, state);
  return { success: true };
});
ipcMain.handle("game:delete-state", () => {
  try { fs.unlinkSync(saveFile); } catch (error) { if (error.code !== "ENOENT") throw error; }
  return { success: true };
});
ipcMain.handle("game:submit-score", (_event, score) => {
  const current = readJson(bestScoreFile, { bestScore: 0 });
  const bestScore = Math.max(Number(current.bestScore) || 0, Number(score) || 0);
  writeJson(bestScoreFile, { bestScore });
  return { success: true, bestScore };
});

async function createWindow() {
  const port = await startLocalServer();
  const win = new BrowserWindow({
    width: 540,
    height: 960,
    minWidth: 360,
    minHeight: 640,
    backgroundColor: "#080d1b",
    autoHideMenuBar: true,
    title: "Anime Legends: Guardians of the Lost Realms",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  await win.loadURL(`http://127.0.0.1:${port}/`);
}

function loadUpdateConfig() {
  return readJson(path.join(__dirname, "update-config.json"), null);
}

async function checkForUpdatesBeforeLaunch() {
  if (!app.isPackaged || updateCheckStarted) return false;
  updateCheckStarted = true;

  const config = loadUpdateConfig();
  const owner = typeof config?.owner === "string" ? config.owner.trim() : "";
  const repo = typeof config?.repo === "string" ? config.repo.trim() : "";
  if (!owner || !repo || owner.includes("YOUR-GITHUB") || repo.includes("YOUR-REPO")) return false;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowPrerelease = false;
  autoUpdater.setFeedURL({ provider: "github", owner, repo });

  try {
    const result = await autoUpdater.checkForUpdates();
    if (!result?.updateInfo || result.updateInfo.version === app.getVersion()) return false;

    if (updatePromptOpen) return false;
    updatePromptOpen = true;
    const choice = await dialog.showMessageBox({
      type: "info",
      buttons: ["Update now", "Not now"],
      defaultId: 0,
      cancelId: 1,
      title: "Anime Legends update available",
      message: `Version ${result.updateInfo.version} is available.`,
      detail: "Would you like to download and install the update now? Your saved game progress will be kept."
    });
    updatePromptOpen = false;
    if (choice.response !== 0) return false;

    await autoUpdater.downloadUpdate();
    autoUpdater.quitAndInstall(true, true);
    return true;
  } catch (error) {
    updatePromptOpen = false;
    console.warn("Update check failed; starting the installed version.", error);
    return false;
  }
}

autoUpdater.on("error", (error) => {
  console.warn("Anime Legends updater error:", error);
});

app.whenReady().then(async () => {
  const saveDir = path.join(app.getPath("userData"), "Saves");
  saveFile = path.join(saveDir, "player-save.json");
  bestScoreFile = path.join(saveDir, "leaderboard.json");

  // Check first so the player is asked about updates before entering the game.
  const installingUpdate = await checkForUpdatesBeforeLaunch();
  if (installingUpdate) return;

  await createWindow();
  app.on("activate", async () => {
    if (BrowserWindow.getAllWindows().length === 0) await createWindow();
  });
}).catch((error) => {
  console.error("Failed to start Anime Legends:", error);
  app.quit();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("before-quit", () => {
  if (server) server.close();
});
