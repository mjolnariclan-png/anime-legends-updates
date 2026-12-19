// Load the same creator configuration where available, then start the game.
try {
  const response = await fetch("./game_config.json");
  if (response.ok) window.gameConfig = await response.json();
} catch (error) {
  console.warn("Using built-in game settings:", error);
}
await import("./game.js");
if (typeof window.run === "function") window.run("play");
