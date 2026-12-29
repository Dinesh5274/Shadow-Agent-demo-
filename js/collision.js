export function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function rayIntersectsRect(ox, oy, dx, dy, maxDist, rect) {
  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dx) < 1e-8) {
    if (ox < rect.x || ox > rect.x + rect.w) return maxDist;
  } else {
    const invD = 1 / dx;
    let t1 = (rect.x - ox) * invD;
    let t2 = (rect.x + rect.w - ox) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return maxDist;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < rect.y || oy > rect.y + rect.h) return maxDist;
  } else {
    const invD = 1 / dy;
    let t1 = (rect.y - oy) * invD;
    let t2 = (rect.y + rect.h - oy) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return maxDist;
  }

  return tmin >= 0 && tmin <= maxDist ? tmin : maxDist;
}

export function castRay(ox, oy, angle, maxDist, obstacles) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let closest = maxDist;
  for (const obs of obstacles) {
    const d = rayIntersectsRect(ox, oy, dx, dy, closest, obs);
    if (d < closest) closest = d;
  }
  return { x: ox + dx * closest, y: oy + dy * closest, dist: closest };
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function findDetectingGuard(player, guards, obstacles) {
  const px = player.x + player.w / 2;
  const py = player.y + player.h / 2;

  for (let i = 0; i < guards.length; i++) {
    const g = guards[i];
    const dx = px - g.x;
    const dy = py - g.y;
    const dist = Math.hypot(dx, dy);
    if (dist > g.range) continue;

    const angleToPlayer = Math.atan2(dy, dx);
    const diff = Math.abs(normalizeAngle(angleToPlayer - g.angle));
    if (diff <= g.fov / 2) {
      const hit = castRay(g.x, g.y, angleToPlayer, g.range, obstacles);
      if (hit.dist >= dist - 4) {
        return i;
      }
    }
  }
  return -1;
}
