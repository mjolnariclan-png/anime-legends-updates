export function createInitialState(difficulty = 'EASY', trackIndex = 0, overrides = {}) {
  return {
    gold: overrides.startingGold ?? 260,
    lives: overrides.startingLives ?? 20,
    wave: 0,
    kills: 0,
    score: 0,
    points: 0,
    exp: 0,
    bossScale: 1,
    trackIndex,
    enemies: [],
    towers: [],
    shots: [],
    spawnLeft: 0,
    spawnTimer: 0,
    waveActive: false,
    between: 0,
    gameOver: false,
    won: false,
    levelComplete: false,
    continuedNoExp: false,
    elapsed: 0,
    difficulty
  };
}

export function canBuyPath(tower, pathIndex) {
  const total = tower.path.reduce((a, b) => a + b, 0);
  const other = tower.path.reduce((a, b, i) => a + (i === pathIndex ? 0 : b), 0);
  return tower.path[pathIndex] < 3 && total < 5 && (other === 0 || tower.path[pathIndex] < 2);
}

export function spawnEnemyForWave(wave, spawnLeft, bossScale = 1) {
  const boss = wave % 5 === 0 && spawnLeft === 1;
  const roll = (wave * 3 + spawnLeft) % 10;
  const type = boss
    ? 'boss'
    : roll <= 1
      ? 'armored'
      : roll === 3 || roll === 7
        ? 'swift'
        : roll === 5 || roll === 9
          ? 'swarm'
          : 'normal';
  const scale = Math.pow(1.085, Math.max(0, wave - 1));
  const base = (35 + wave * 14) * scale;
  const layers = 1 + Math.floor((wave - 1) / 5);
  const hp =
    base *
    layers *
    bossScale *
    (boss ? 9 + wave * 0.22 : type === 'armored' ? 2.15 : type === 'swarm' ? 0.62 : 1);
  const speed = boss
    ? 38 + wave * 0.8
    : type === 'swift'
      ? 112 + wave * 1.7
      : type === 'armored'
        ? 38 + wave * 0.45
        : type === 'swarm'
          ? 78 + wave * 0.9
          : 48 + Math.min(48, wave * 2.1);
  const reward = boss
    ? 70 + wave * 5
    : type === 'armored'
      ? 13 + wave * 0.75
      : type === 'swift'
        ? 11 + wave * 0.65
        : type === 'swarm'
          ? 6 + wave * 0.4
          : 8 + wave * 0.5;
  return {
    progress: 0,
    speed,
    hp,
    maxHp: hp,
    layers,
    boss,
    type,
    armor: type === 'armored' ? 9 + wave * 1.1 : 0,
    reward,
    stun: 0
  };
}

export function computeTowerRange(hero, tower, evoLevel) {
  const spec = hero.specialization;
  return (
    hero.range * (1 + evoLevel * 0.055) +
    (spec === 'LONG RANGE' || spec === 'SNIPER' ? 35 : 0) +
    (tower.path?.[1] || 0) * 14
  );
}

export function selectTarget(enemies, tower, hero, evoLevel) {
  const range = computeTowerRange(hero, tower, evoLevel);
  const priority = tower.targetPriority || 'FIRST';
  const candidates = enemies.filter((e) => Math.hypot(e.x - tower.x, e.y - tower.y) < range);
  if (!candidates.length) return null;
  if (priority === 'STRONGEST') {
    return candidates.sort((a, b) => b.maxHp - a.maxHp)[0];
  }
  if (priority === 'CLOSEST') {
    return candidates.sort(
      (a, b) => Math.hypot(a.x - tower.x, a.y - tower.y) - Math.hypot(b.x - tower.x, b.y - tower.y)
    )[0];
  }
  return candidates.sort((a, b) => b.progress - a.progress)[0];
}

export function computeTowerDamage(tower, hero, evoLevel, auraMultiplier = 1) {
  const spec = hero.specialization;
  const mult =
    spec === 'SINGLE ATTACK'
      ? 1.3
      : spec === 'SNIPER'
        ? 1.55
        : spec === 'LONG RANGE'
          ? 1.2
          : spec === 'CLUB'
            ? 1.32
            : spec === 'FIST'
              ? 1.08
              : spec === 'SHIELD'
                ? 0.68
                : spec === 'CONSTRUCTION'
                  ? 0.55
                  : 1;
  const evoPower = 1 + evoLevel * 0.2;
  return (
    hero.damage *
    evoPower *
    (1 + (tower.level - 1) * 0.65) *
    auraMultiplier *
    mult *
    (1 + (tower.path?.[0] || 0) * 0.22 + (tower.path?.[2] || 0) * 0.12) *
    (tower.abilityActive > 0 ? 1.8 : 1)
  );
}

export function applyDamageToEnemy(enemy, damage) {
  const dealt = enemy.type === 'armored' ? Math.max(1, damage - enemy.armor) : damage;
  enemy.hp -= dealt;
  return enemy.hp <= 0;
}
