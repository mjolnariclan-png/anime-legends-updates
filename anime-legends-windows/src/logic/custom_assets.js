export const CUSTOM_STORAGE_KEY = 'anime_legends_custom_assets_v1';

export function createCustomBattlefield({ id, name, subtitle, imageDataUrl, path, platforms }) {
  return {
    id: id || 'custom_' + Date.now(),
    name: (name || 'CUSTOM BATTLEFIELD').toUpperCase().slice(0, 28),
    subtitle: subtitle || 'Custom player-uploaded map',
    assetId: null,
    customImage: imageDataUrl,
    accent: '#f6c86a',
    isCustom: true,
    path: Array.isArray(path) ? path.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })) : [],
    platforms: Array.isArray(platforms)
      ? platforms.map((p, idx) => ({
          id: p.id || 'cp_' + idx + '_' + Math.round(p.x) + '_' + Math.round(p.y),
          x: Math.round(p.x),
          y: Math.round(p.y),
          r: p.r || 23
        }))
      : []
  };
}

export function validateCustomBattlefield(bf) {
  if (!bf || !bf.customImage) {
    return { ok: false, reason: 'Upload a battlefield image first.' };
  }
  if (!Array.isArray(bf.path) || bf.path.length < 2) {
    return { ok: false, reason: 'Tap at least 2 road points from left to right.' };
  }
  if (!Array.isArray(bf.platforms) || bf.platforms.length < 1) {
    return { ok: false, reason: 'Place at least 1 dirt circle for guardians.' };
  }
  return { ok: true, reason: '' };
}

export function addRoadPoint(path, localX, localY, boundsSize = 720) {
  const x = Math.max(0, Math.min(boundsSize, Math.round(localX)));
  const y = Math.max(0, Math.min(boundsSize, Math.round(localY)));
  return [...path, { x, y }];
}

export function undoRoadPoint(path) {
  return path.slice(0, -1);
}

export function togglePlatformAt(platforms, localX, localY, radius = 23, boundsSize = 720) {
  const x = Math.max(radius, Math.min(boundsSize - radius, Math.round(localX)));
  const y = Math.max(radius, Math.min(boundsSize - radius, Math.round(localY)));
  const hitIdx = platforms.findIndex((p) => Math.hypot(p.x - x, p.y - y) <= radius + 10);
  if (hitIdx >= 0) {
    return {
      platforms: platforms.filter((_, i) => i !== hitIdx),
      action: 'removed'
    };
  }
  return {
    platforms: [...platforms, { id: 'cp_' + Date.now() + '_' + platforms.length, x, y, r: radius }],
    action: 'added'
  };
}

export function tryGetLocalStorage() {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadCustomDataFromStorage(storage = tryGetLocalStorage()) {
  if (!storage) return { battlefields: [], portraits: {} };
  try {
    const raw = storage.getItem(CUSTOM_STORAGE_KEY);
    if (!raw) return { battlefields: [], portraits: {} };
    const parsed = JSON.parse(raw);
    return {
      battlefields: Array.isArray(parsed.battlefields) ? parsed.battlefields : [],
      portraits: parsed.portraits && typeof parsed.portraits === 'object' ? parsed.portraits : {}
    };
  } catch {
    return { battlefields: [], portraits: {} };
  }
}

export function saveCustomDataToStorage(data, storage = tryGetLocalStorage()) {
  if (!storage) return false;
  try {
    storage.setItem(
      CUSTOM_STORAGE_KEY,
      JSON.stringify({
        battlefields: data.battlefields || [],
        portraits: data.portraits || {}
      })
    );
    return true;
  } catch {
    return false;
  }
}
