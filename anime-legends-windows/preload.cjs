const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopBridge", {
  getGameState: () => ipcRenderer.invoke("game:get-state"),
  saveGameState: (state) => ipcRenderer.invoke("game:save-state", state),
  deleteGameState: () => ipcRenderer.invoke("game:delete-state"),
  submitScore: (score) => ipcRenderer.invoke("game:submit-score", score)
});
