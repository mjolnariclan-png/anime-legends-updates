# Anime Legends: Guardians of the Realms

A portrait, mobile-first fantasy anime tower-defense game featuring multiple illustrated battlefields. Enemies enter from the left gatehouse, march along a continuous winding road through the village, and attempt to breach the fortress on the right. Guardians can only be deployed on the designated circular dirt platforms alongside the road.

## Files
- `index.html`: 720×1280 portrait canvas host and module entry.
- `game.js`: Main game loop, rendering, input handling, and `lib` integration (`window.run`).
- `data/battlefields.js`: Battlefield definitions (`Sunlit Village`, `Ember Canyon`, `Frostfall Citadel`) with road waypoints and designated dirt-circle platforms.
- `data/heroes.js`: 52 guardians across 4 branches (`MAGIC`, `MELEE`, `RANGED`, `MILITARY`) and upgrade/evolution helpers.
- `data/achievements.js`: Difficulty presets and 27 achievements.
- `logic/placement.js`: Pure dirt-circle placement validation and path interpolation.
- `logic/combat.js`: Pure wave spawning, targeting, damage, and upgrade rules.
- `tests/battlefield.test.mjs`: Node unit tests covering battlefield geometry, placement restrictions, and combat math.
- `game_config.json`: Creator-editable settings and persistent leaderboard declaration.
- `asset_map.json`: Battlefield maps and guardian portrait assets.
