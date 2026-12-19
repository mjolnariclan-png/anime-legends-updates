import assert from 'node:assert/strict';
import test from 'node:test';
import { BATTLEFIELDS, BATTLEFIELD_BOUNDS } from '../data/battlefields.js';
import { HEROES } from '../data/heroes.js';
import {
  findAvailablePlatform,
  findPlatformAt,
  isPlatformOccupied,
  samplePathPoint,
  distancePointToSegment,
  getPathTotalLength
} from '../logic/placement.js';
import {
  createInitialState,
  canBuyPath,
  spawnEnemyForWave,
  computeTowerDamage,
  applyDamageToEnemy
} from '../logic/combat.js';

test('Every battlefield has left-edge entrance, winding road, right fortress destination, and multiple dirt platforms', () => {
  assert.ok(BATTLEFIELDS.length >= 3, 'Should have at least 3 distinct battlefields');
  const names = new Set(BATTLEFIELDS.map((b) => b.id));
  assert.equal(names.size, BATTLEFIELDS.length, 'Battlefield IDs must be unique');

  for (const bf of BATTLEFIELDS) {
    assert.ok(bf.path.length >= 10, `${bf.name} should have a continuous winding path`);
    const entrance = bf.path[0];
    const destination = bf.path[bf.path.length - 1];
    assert.ok(entrance.x <= 40, `${bf.name} entrance should be at left edge (got x=${entrance.x})`);
    assert.ok(destination.x >= 550, `${bf.name} destination should be at fortress on the right (got x=${destination.x})`);
    assert.ok(getPathTotalLength(bf.path) > 1200, `${bf.name} road should wind meaningfully across the map`);
    assert.ok(bf.platforms.length >= 12, `${bf.name} should have at least 12 designated dirt platforms`);

    // Ensure platforms do not overlap each other
    for (let i = 0; i < bf.platforms.length; i++) {
      for (let j = i + 1; j < bf.platforms.length; j++) {
        const a = bf.platforms[i];
        const b = bf.platforms[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        assert.ok(d >= 36, `${bf.name} platforms ${a.id} and ${b.id} overlap (d=${d})`);
      }
    }
  }
});

test('Guardian placement is strictly restricted to unoccupied circular dirt platforms', () => {
  const bf = BATTLEFIELDS[0];
  const bounds = BATTLEFIELD_BOUNDS;
  const towers = [];

  // 1. Placing on the first dirt circle succeeds
  const p0 = bf.platforms[0];
  const tapValid = { x: bounds.x + p0.x + 5, y: bounds.y + p0.y - 4 };
  const found = findAvailablePlatform(bf.platforms, towers, tapValid.x, tapValid.y, bounds);
  assert.ok(found, 'Should allow placement on an empty dirt circle');
  assert.equal(found.id, p0.id);

  // Occupy it
  towers.push({
    x: bounds.x + found.x,
    y: bounds.y + found.y,
    platformId: found.id,
    hero: 0,
    level: 1,
    path: [0, 0, 0]
  });

  // 2. Placing on the same occupied dirt circle is rejected
  assert.equal(isPlatformOccupied(p0, towers, bounds), true);
  assert.equal(
    findAvailablePlatform(bf.platforms, towers, tapValid.x, tapValid.y, bounds),
    null,
    'Should reject placement on an occupied dirt circle'
  );
  assert.ok(
    findPlatformAt(bf.platforms, tapValid.x, tapValid.y, bounds),
    'findPlatformAt still identifies the platform for user feedback'
  );

  // 3. Placing on the road is rejected
  const roadPt = samplePathPoint(bf.path, 0.35, bounds);
  assert.equal(
    findAvailablePlatform(bf.platforms, towers, roadPt.x, roadPt.y, bounds),
    null,
    'Should reject placement on the enemy road'
  );

  // 4. Placing on empty terrain / grass / buildings is rejected
  assert.equal(
    findAvailablePlatform(bf.platforms, towers, bounds.x + 60, bounds.y + 60, bounds),
    null,
    'Should reject placement on grass/trees/buildings'
  );

  // 5. Placing outside battlefield bounds (HUD area) is rejected
  assert.equal(
    findAvailablePlatform(bf.platforms, towers, 360, 100, bounds),
    null,
    'Should reject placement outside battlefield bounds'
  );
});

test('Path sampling interpolates smoothly from left entrance to right fortress', () => {
  for (const bf of BATTLEFIELDS) {
    const start = samplePathPoint(bf.path, 0, BATTLEFIELD_BOUNDS);
    const end = samplePathPoint(bf.path, 1, BATTLEFIELD_BOUNDS);
    assert.equal(start.x, BATTLEFIELD_BOUNDS.x + bf.path[0].x);
    assert.equal(start.y, BATTLEFIELD_BOUNDS.y + bf.path[0].y);
    assert.equal(end.x, BATTLEFIELD_BOUNDS.x + bf.path[bf.path.length - 1].x);
    assert.equal(end.y, BATTLEFIELD_BOUNDS.y + bf.path[bf.path.length - 1].y);

    // Every sampled midpoint stays inside battlefield bounds
    for (let t = 0; t <= 1; t += 0.1) {
      const pt = samplePathPoint(bf.path, t, BATTLEFIELD_BOUNDS);
      assert.ok(pt.x >= BATTLEFIELD_BOUNDS.x && pt.x <= BATTLEFIELD_BOUNDS.x + BATTLEFIELD_BOUNDS.w);
      assert.ok(pt.y >= BATTLEFIELD_BOUNDS.y && pt.y <= BATTLEFIELD_BOUNDS.y + BATTLEFIELD_BOUNDS.h);
    }
  }
});

test('Combat & upgrade rules work as expected', () => {
  const s = createInitialState('EASY', 1, { startingGold: 300 });
  assert.equal(s.gold, 300);
  assert.equal(s.trackIndex, 1);

  const tower = { path: [0, 0, 0], level: 1, abilityActive: 0 };
  assert.equal(canBuyPath(tower, 0), true);
  tower.path = [3, 2, 0];
  assert.equal(canBuyPath(tower, 2), false, 'Total path upgrades capped at 5');

  const boss = spawnEnemyForWave(5, 1, 1);
  assert.equal(boss.boss, true);
  assert.equal(boss.type, 'boss');

  const hero = HEROES[0];
  const dmg = computeTowerDamage(tower, hero, 1, 1);
  assert.ok(dmg > hero.damage, 'Upgrades and evolution increase tower damage');

  const armored = { type: 'armored', armor: 10, hp: 50 };
  const killed = applyDamageToEnemy(armored, 15);
  assert.equal(killed, false);
  assert.equal(armored.hp, 45, 'Armor reduces incoming damage');
});
