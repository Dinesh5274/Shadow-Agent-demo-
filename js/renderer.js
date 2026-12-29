import { castRay } from "./collision.js";

export function renderGame(ctx, width, height, levelData, player, state, detectingGuardIndex) {
  ctx.clearRect(0, 0, width, height);

  // Subtle grid
  ctx.strokeStyle = "#16202e";
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  if (!levelData) return;

  const obstacles = levelData.walls.concat(levelData.movingBlockers);

  // Vision Cones
  levelData.guards.forEach((g, idx) => {
    const rays = 36;
    const startAngle = g.angle - g.fov / 2;
    const step = g.fov / rays;

    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    for (let i = 0; i <= rays; i++) {
      const a = startAngle + step * i;
      const pt = castRay(g.x, g.y, a, g.range, obstacles);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();

    const isDetecting = state === "LOSE" && idx === detectingGuardIndex;
    ctx.fillStyle = isDetecting
      ? "rgba(239, 68, 68, 0.45)"
      : "rgba(250, 204, 21, 0.22)";
    ctx.fill();
  });

  // Walls
  ctx.fillStyle = "#243042";
  for (const w of levelData.walls) {
    ctx.fillRect(w.x, w.y, w.w, w.h);
  }

  // Moving Blockers
  for (const b of levelData.movingBlockers) {
    ctx.fillStyle = "#475569";
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
  }

  // Terminals
  for (const t of levelData.terminals) {
    ctx.fillStyle = t.active ? "#10b981" : "#f59e0b";
    ctx.fillRect(t.x, t.y, t.w, t.h);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.strokeRect(t.x, t.y, t.w, t.h);
  }

  // Guards
  for (const g of levelData.guards) {
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
    ctx.fillStyle = "#ef4444";
    ctx.fill();
    ctx.strokeStyle = "#fecaca";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Player
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(player.x, player.y, player.w, player.h);
  ctx.strokeStyle = "#e0f2fe";
  ctx.lineWidth = 2;
  ctx.strokeRect(player.x, player.y, player.w, player.h);
}
