import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createCustomBattlefield,
  validateCustomBattlefield,
  addRoadPoint,
  undoRoadPoint,
  togglePlatformAt,
  loadCustomDataFromStorage,
  saveCustomDataToStorage
} from '../logic/custom_assets.js';

test('Custom battlefield validation enforces image, road points, and dirt circles', () => {
  const empty = createCustomBattlefield({ name: 'My Map', imageDataUrl: '', path: [], platforms: [] });
  assert.equal(validateCustomBattlefield(empty).ok, false);

  const noRoad = createCustomBattlefield({
    name: 'My Map',
    imageDataUrl: 'data:image/webp;base64,AAA',
    path: [{ x: 10, y: 300 }],
    platforms: [{ x: 200, y: 200, r: 23 }]
  });
  assert.equal(validateCustomBattlefield(noRoad).ok, false);

  const noPlatforms = createCustomBattlefield({
    name: 'My Map',
    imageDataUrl: 'data:image/webp;base64,AAA',
    path: [{ x: 10, y: 300 }, { x: 700, y: 300 }],
    platforms: []
  });
  assert.equal(validateCustomBattlefield(noPlatforms).ok, false);

  const valid = createCustomBattlefield({
    name: 'My Map',
    imageDataUrl: 'data:image/webp;base64,AAA',
    path: [{ x: 10, y: 300 }, { x: 700, y: 300 }],
    platforms: [{ x: 200, y: 200, r: 23 }]
  });
  assert.equal(validateCustomBattlefield(valid).ok, true);
});

test('Road point and dirt-circle builders add, undo, and toggle cleanly', () => {
  let path = [];
  path = addRoadPoint(path, 20, 300);
  path = addRoadPoint(path, 400, 350);
  assert.equal(path.length, 2);
  path = undoRoadPoint(path);
  assert.equal(path.length, 1);

  let platforms = [];
  const added = togglePlatformAt(platforms, 150, 250);
  assert.equal(added.action, 'added');
  assert.equal(added.platforms.length, 1);

  // Tapping near the same spot removes the dirt circle
  const removed = togglePlatformAt(added.platforms, 155, 254);
  assert.equal(removed.action, 'removed');
  assert.equal(removed.platforms.length, 0);
});

test('Custom data storage round-trips with mock storage', () => {
  const mem = {};
  const mockStorage = {
    getItem: (k) => mem[k] ?? null,
    setItem: (k, v) => {
      mem[k] = v;
    }
  };
  const bf = createCustomBattlefield({
    name: 'Saved Map',
    imageDataUrl: 'data:image/webp;base64,XYZ',
    path: [{ x: 0, y: 100 }, { x: 720, y: 100 }],
    platforms: [{ x: 300, y: 200, r: 23 }]
  });
  assert.equal(saveCustomDataToStorage({ battlefields: [bf], portraits: { rimuru: 'data:image/webp;base64,P1' } }, mockStorage), true);
  const loaded = loadCustomDataFromStorage(mockStorage);
  assert.equal(loaded.battlefields.length, 1);
  assert.equal(loaded.battlefields[0].name, 'SAVED MAP');
  assert.equal(loaded.portraits.rimuru, 'data:image/webp;base64,P1');
});
