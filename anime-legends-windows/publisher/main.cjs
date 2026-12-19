const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { spawn } = require("node:child_process");

let win;
const MARKER = "<!-- anime-legends-auto-update -->";
function log(message) { win?.webContents.send("publisher:log", String(message)); }
function progress(value) { win?.webContents.send("publisher:progress", Math.max(0, Math.min(100, value))); }
function requestHeaders(token, extra = {}) {
  return { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...extra };
}
async function github(token, url, options = {}) {
  const response = await fetch(url, { ...options, headers: requestHeaders(token, options.headers || {}) });
  const body = await response.text();
  let data = null;
  try { data = body ? JSON.parse(body) : null; } catch {}
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${data?.message || body || response.statusText}`);
  return data;
}
function runCommand(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, windowsHide: true, shell: process.platform === "win32", env: process.env });
    child.stdout.on("data", chunk => log(chunk.toString().trimEnd()));
    child.stderr.on("data", chunk => log(chunk.toString().trimEnd()));
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve() : reject(new Error(`${command} exited with code ${code}`)));
  });
}
function bumpPatch(version) {
  const match = String(version).match(/^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/);
  if (!match) throw new Error(`Cannot auto-increment version "${version}". Use a standard x.y.z version.`);
  return `${match[1]}.${match[2]}.${Number(match[3]) + 1}`;
}
function parseLatestYml(content) {
  const version = content.match(/^version:\s*["']?([^\s"']+)/m)?.[1];
  const pathValue = content.match(/^path:\s*["']?(.+?)["']?\s*$/m)?.[1];
  if (!version || !pathValue) throw new Error("latest.yml is missing its version or installer path.");
  return { version, installer: pathValue.replace(/^['"]|['"]$/g, "") };
}
function getUpdateFiles(releaseDir, installer) {
  const files = ["latest.yml", installer, `${installer}.blockmap`];
  const unique = [...new Set(files)];
  for (const name of unique) {
    const full = path.join(releaseDir, name);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) throw new Error(`Required update file is missing: ${name}`);
  }
  return unique.map(name => ({ name, full: path.join(releaseDir, name) }));
}
async function uploadAsset(token, uploadUrl, file) {
  const bytes = fs.readFileSync(file.full);
  const url = uploadUrl.replace(/\{\?name,label\}$/, "") + `?name=${encodeURIComponent(file.name)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: requestHeaders(token, { "Content-Type": file.name.endsWith(".yml") ? "text/yaml" : "application/octet-stream", "Content-Length": String(bytes.length) }),
    body: bytes
  });
  const textBody = await response.text();
  if (!response.ok) throw new Error(`Upload failed for ${file.name}: ${response.status} ${textBody}`);
}
async function listAllReleases(token, apiBase) {
  const result = [];
  for (let page = 1; page <= 10; page++) {
    const items = await github(token, `${apiBase}/releases?per_page=100&page=${page}`);
    result.push(...items);
    if (items.length < 100) break;
  }
  return result;
}
async function deletePreviousMarkedReleases(token, apiBase, currentId, owner, repo) {
  const releases = await listAllReleases(token, apiBase);
  const old = releases.filter(r => r.id !== currentId && String(r.body || "").includes(MARKER));
  for (const release of old) {
    log(`Removing previous update release ${release.tag_name} and its assets...`);
    await github(token, `${apiBase}/releases/${release.id}`, { method: "DELETE" });
    if (release.tag_name) {
      try { await github(token, `${apiBase}/git/refs/tags/${encodeURIComponent(release.tag_name)}`, { method: "DELETE" }); }
      catch (error) { log(`Note: old tag ${release.tag_name} could not be removed: ${error.message}`); }
    }
  }
  return old.length;
}

ipcMain.handle("publisher:choose-project", async () => {
  const result = await dialog.showOpenDialog(win, { title: "Select the Anime Legends Windows project folder", properties: ["openDirectory"] });
  if (result.canceled || !result.filePaths[0]) return null;
  const folder = result.filePaths[0];
  const packageFile = path.join(folder, "package.json");
  if (!fs.existsSync(packageFile) || !fs.existsSync(path.join(folder, "main.cjs")) || !fs.existsSync(path.join(folder, "src"))) {
    throw new Error("That folder does not look like the Anime Legends Windows Edition project. Select the folder containing package.json, main.cjs, and src/.");
  }
  const pkg = JSON.parse(fs.readFileSync(packageFile, "utf8"));
  return { folder, currentVersion: pkg.version || "1.0.0", suggestedVersion: bumpPatch(pkg.version || "1.0.0") };
});

ipcMain.handle("publisher:publish", async (_event, settings) => {
  const { folder, owner, repo, token, version, notes } = settings || {};
  if (!folder || !owner || !repo || !token || !version) throw new Error("Project folder, GitHub owner, repository, token, and version are required.");
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error("Version must use x.y.z format, such as 1.0.2.");
  if (!/^[A-Za-z0-9-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) throw new Error("Check the GitHub owner and repository names.");

  const packageFile = path.join(folder, "package.json");
  const configFile = path.join(folder, "update-config.json");
  const originalPackage = fs.readFileSync(packageFile, "utf8");
  const originalConfig = fs.existsSync(configFile) ? fs.readFileSync(configFile, "utf8") : null;
  let draftId = null;
  let publicationSucceeded = false;
  const apiBase = `https://api.github.com/repos/${owner}/${repo}`;
  try {
    progress(2); log("Checking GitHub access and repository permissions...");
    const repositoryInfo = await github(token, `https://api.github.com/repos/${owner}/${repo}`);
    if (repositoryInfo.private) throw new Error("The update repository must be public so installed copies of the game can download updates without a GitHub login.");

    const pkg = JSON.parse(originalPackage);
    pkg.version = version;
    pkg.build = pkg.build || {};
    pkg.build.publish = [{ provider: "github", owner, repo, releaseType: "release" }];
    fs.writeFileSync(packageFile, JSON.stringify(pkg, null, 2) + "\n", "utf8");
    fs.writeFileSync(configFile, JSON.stringify({ provider: "github", owner, repo, channel: "latest" }, null, 2) + "\n", "utf8");

    progress(5); log("Installing project dependencies...");
    const npm = process.platform === "win32" ? "npm.cmd" : "npm";
    await runCommand(npm, ["install"], folder);
    progress(25); log("Building the Windows installer and update metadata...");
    await runCommand(npm, ["run", "dist:win"], folder);

    const releaseDir = path.join(folder, "release");
    const latestFile = path.join(releaseDir, "latest.yml");
    if (!fs.existsSync(latestFile)) throw new Error("Build completed but release/latest.yml was not created. The update cannot be published safely.");
    const latest = parseLatestYml(fs.readFileSync(latestFile, "utf8"));
    if (latest.version !== version) throw new Error(`Built update version ${latest.version} does not match requested version ${version}.`);
    const files = getUpdateFiles(releaseDir, latest.installer);

    progress(62); log("Preparing a new GitHub update release...");
    const releases = await listAllReleases(token, apiBase);
    const marked = releases.filter(r => String(r.body || "").includes(MARKER));
    const release = await github(token, `${apiBase}/releases`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tag_name: `v${version}`, name: `Anime Legends ${version}`, body: `${MARKER}\n${notes || "Anime Legends Windows Edition update."}`, draft: true, prerelease: false, make_latest: "true" })
    });
    draftId = release.id;
    for (let i = 0; i < files.length; i++) {
      log(`Uploading ${files[i].name}...`);
      await uploadAsset(token, release.upload_url, files[i]);
      progress(62 + Math.round(((i + 1) / files.length) * 25));
    }
    log("Publishing the new release...");
    const published = await github(token, `${apiBase}/releases/${draftId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draft: false, prerelease: false, make_latest: "true" })
    });
    draftId = null;
    publicationSucceeded = true;

    progress(92); log("New update is live. Removing the previous Anime Legends update and its old files...");
    let deleted = 0;
    let cleanupWarning = "";
    try { deleted = await deletePreviousMarkedReleases(token, apiBase, published.id, owner, repo); }
    catch (cleanupError) { cleanupWarning = cleanupError.message; log(`WARNING: The new update is live, but old-release cleanup was incomplete: ${cleanupWarning}`); }
    progress(100);
    return { success: true, version, url: published.html_url, deletedPreviousReleases: deleted, cleanupWarning };
  } catch (error) {
    if (draftId) {
      try { await github(token, `${apiBase}/releases/${draftId}`, { method: "DELETE" }); } catch {}
      try { await github(token, `${apiBase}/git/refs/tags/${encodeURIComponent(`v${version}`)}`, { method: "DELETE" }); } catch {}
    }
    throw error;
  } finally {
    if (!publicationSucceeded) {
      fs.writeFileSync(packageFile, originalPackage, "utf8");
      if (originalConfig === null) { try { fs.unlinkSync(configFile); } catch {} }
      else fs.writeFileSync(configFile, originalConfig, "utf8");
    }
  }
});

app.whenReady().then(() => {
  win = new BrowserWindow({ width: 820, height: 780, minWidth: 720, minHeight: 680, title: "Anime Legends Update Publisher", autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.loadFile(path.join(__dirname, "index.html"));
});
