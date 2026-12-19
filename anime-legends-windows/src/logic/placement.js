export function toLocalPoint(canvasX, canvasY, bounds) {
  return { x: canvasX - bounds.x, y: canvasY - bounds.y };
}

export function toCanvasPoint(localX, localY, bounds) {
  return { x: bounds.x + localX, y: bounds.y + localY };
}

export function isInsideBounds(canvasX, canvasY, bounds) {
  return (
    canvasX >= bounds.x &&
    canvasX <= bounds.x + bounds.w &&
    canvasY >= bounds.y &&
    canvasY <= bounds.y + bounds.h
  );
}

export function isPlatformOccupied(platform, towers, bounds) {
  const cx = bounds.x + platform.x;
  const cy = bounds.y + platform.y;
  return towers.some(
    (t) => t.platformId === platform.id || Math.hypot(t.x - cx, t.y - cy) < platform.r + 4
  );
}

export function findPlatformAt(platforms, canvasX, canvasY, bounds, hitMargin = 14) {
  if (!isInsideBounds(canvasX, canvasY, bounds)) return null;
  let best = null;
  let bestDist = Infinity;
  for (const p of platforms) {
    const cx = bounds.x + p.x;
    const cy = bounds.y + p.y;
    const dist = Math.hypot(canvasX - cx, canvasY - cy);
    if (dist <= p.r + hitMargin && dist < bestDist) {
      best = p;
      bestDist = dist;
    }
  }
  return best;
}

export function findAvailablePlatform(platforms, towers, canvasX, canvasY, bounds, hitMargin = 14) {
  const platform = findPlatformAt(platforms, canvasX, canvasY, bounds, hitMargin);
  if (!platform) return null;
  if (isPlatformOccupied(platform, towers, bounds)) return null;
  return platform;
}

export function getPathTotalLength(path) {
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

export function samplePathPoint(path, progress, bounds = { x: 0, y: 0 }) {
  if (!path.length) return { x: bounds.x, y: bounds.y };
  if (progress <= 0) return { x: bounds.x + path[0].x, y: bounds.y + path[0].y };
  if (progress >= 1) {
    const last = path[path.length - 1];
    return { x: bounds.x + last.x, y: bounds.y + last.y };
  }
  let total = 0;
  const segments = [];
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segments.push({ a, b, len });
    total += len;
  }
  let d = progress * total;
  for (const s of segments) {
    if (d <= s.len) {
      const t = s.len > 0 ? d / s.len : 0;
      return {
        x: bounds.x + s.a.x + (s.b.x - s.a.x) * t,
        y: bounds.y + s.a.y + (s.b.y - s.a.y) * t
      };
    }
    d -= s.len;
  }
  const last = path[path.length - 1];
  return { x: bounds.x + last.x, y: bounds.y + last.y };
}

export function distancePointToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq)) : 0;
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(px - projX, py - projY);
}
