(() => {
  const assets = {
    hero_rimuru: "assets/images/hero_rimuru.png",
    hero_goku: "assets/images/hero_goku.png",
    hero_bulma: "assets/images/hero_bulma.png",
    bf_village: "assets/images/bf_village.png",
    bf_canyon: "assets/images/bf_canyon.png",
    bf_frost: "assets/images/bf_frost.png"
  };

  const desktop = window.desktopBridge;
  if (!desktop) {
    console.error("Windows Edition bridge is unavailable.");
    return;
  }

  window.__DESKTOP_EDITION__ = true;
  window.lib = {
    getAsset(id) {
      const path = assets[id];
      return path ? { url: new URL(path, window.location.href).href, type: "image" } : null;
    },
    async saveUserGameState(state) {
      return desktop.saveGameState(state);
    },
    async getUserGameState() {
      return desktop.getGameState();
    },
    async deleteUserGameState() {
      return desktop.deleteGameState();
    },
    async addPlayerScoreToLeaderboard(score) {
      return desktop.submitScore(Number(score) || 0);
    },
    showGameParameters() {
      // Astrocade creator settings are intentionally not shown in the standalone edition.
    },
    haptics: { play() {} },
    log(message) {
      console.log("[Anime Legends]", message);
    }
  };
})();
