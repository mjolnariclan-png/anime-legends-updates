const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("publisher", {
  chooseProject: () => ipcRenderer.invoke("publisher:choose-project"),
  publish: (settings) => ipcRenderer.invoke("publisher:publish", settings),
  onLog: (callback) => ipcRenderer.on("publisher:log", (_event, message) => callback(message)),
  onProgress: (callback) => ipcRenderer.on("publisher:progress", (_event, value) => callback(value))
});
