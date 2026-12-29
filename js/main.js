import { CANVAS_W, CANVAS_H, LEVELS, cloneLevel } from "./levels.js";
import { rectsOverlap, findDetectingGuard } from "./collision.js";
import { renderGame } from "./renderer.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const hudLevel = document.getElementById("hud-level");
const hudTerminals = document.getElementById("hud-terminals");
const hudScore = document.getElementById("hud-score");
const hudTimer = document.getElementById("hud-timer");
const btnRestart = document.getElementById("btn-restart");

const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlaySubtitle = document.getElementById("overlay-subtitle");
const overlayStats = document.getElementById("overlay-stats");
const overlayBtn = document.getElementById("overlay-btn");

const PLAYER_SIZE = 22;
const PLAYER_SPEED = 200;

let state = "MENU"; // MENU | PLAYING | LOSE | LEVEL_COMPLETE | WIN
let currentLevelIndex = 0;
let score = 0;
let levelStartScore = 0;
let levelTime = 0;
let totalTime = 0;
let detectingGuardIndex = -1;

const keys = {};
const player = { x: 0, y: 0, w: PLAYER_SIZE, h: PLAYER_SIZE };
let levelData = null;

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec * 10) % 10);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${tenths}`;
}

function updateHUD() {
  hudLevel.textContent = `${currentLevelIndex + 1} / ${LEVELS.length}`;
  const activeCount = levelData ? levelData.terminals.filter((t) => t.active).length : 0;
  hudTerminals.textContent = `${activeCount} / 2`;
  hudScore.textContent = score;
  hudTimer.textContent = formatTime(levelTime);
}

function showOverlay(title, subtitle, btnText, statsText = "") {
  overlayTitle.textContent = title;
  overlaySubtitle.textContent = subtitle;
  overlayBtn.textContent = btnText;
  if (statsText) {
    overlayStats.textContent = statsText;
    overlayStats.classList.remove("hidden");
  } else {
    overlayStats.classList.add("hidden");
  }
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function loadLevel(index, keepScore = true) {
  currentLevelIndex = index;
  levelData = cloneLevel(index);
  player.x = levelData.spawn.x;
  player.y = levelData.spawn.y;
  levelTime = 0;
  detectingGuardIndex = -1;
  if (!keepScore) {
    score = 0;
    totalTime = 0;
  }
  levelStartScore = score;
  updateHUD();
}

function movePlayer(dt) {
  let dx = 0;
  let dy = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) dy -= 1;
  if (keys["KeyS"] || keys["ArrowDown"]) dy += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) dx -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) dx += 1;

  if (dx !== 0 && dy !== 0) {
    const inv = 1 / Math.SQRT2;
    dx *= inv;
    dy *= inv;
  }

  const obstacles = levelData.walls.concat(levelData.movingBlockers);

  player.x += dx * PLAYER_SPEED * dt;
  for (const obs of obstacles) {
    if (rectsOverlap(player, obs)) {
      if (dx > 0) player.x = obs.x - player.w;
      else if (dx < 0) player.x = obs.x + obs.w;
    }
  }

  player.y += dy * PLAYER_SPEED * dt;
  for (const obs of obstacles) {
    if (rectsOverlap(player, obs)) {
      if (dy > 0) player.y = obs.y - player.h;
      else if (dy < 0) player.y = obs.y + obs.h;
    }
  }
}

function updateMovingBlockers(dt) {
  for (const b of levelData.movingBlockers) {
    b.x += b.speed * b.dir * dt;
    if (b.x >= b.endX) {
      b.x = b.endX;
      b.dir = -1;
    } else if (b.x <= b.startX) {
      b.x = b.startX;
      b.dir = 1;
    }
    if (rectsOverlap(player, b)) {
      if (b.dir > 0) player.x = b.x + b.w;
      else player.x = b.x - player.w;
    }
  }
}

function updateGuards(dt) {
  for (const g of levelData.guards) {
    if (g.type === "rotate") {
      g.angle += g.rotSpeed * g.dir * dt;
      if (g.angle >= g.maxAngle) {
        g.angle = g.maxAngle;
        g.dir = -1;
      } else if (g.angle <= g.minAngle) {
        g.angle = g.minAngle;
        g.dir = 1;
      }
    } else if (g.type === "patrol") {
      const target = g.waypoints[g.wpIndex];
      const dx = target.x - g.x;
      const dy = target.y - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) {
        g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
      } else {
        g.angle = Math.atan2(dy, dx);
        g.x += (dx / dist) * g.speed * dt;
        g.y += (dy / dist) * g.speed * dt;
      }
    }
  }
}

function checkTerminals() {
  for (const t of levelData.terminals) {
    if (!t.active && rectsOverlap(player, t)) {
      t.active = true;
      score += 500;
      updateHUD();
    }
  }

  if (levelData.terminals.every((t) => t.active)) {
    const timeBonus = Math.max(100, Math.round(600 - levelTime * 10));
    score += timeBonus;
    totalTime += levelTime;
    updateHUD();

    if (currentLevelIndex < LEVELS.length - 1) {
      state = "LEVEL_COMPLETE";
      showOverlay(
        "LEVEL COMPLETE",
        `Both terminals activated! Time Bonus: +${timeBonus}`,
        "Next Level",
        `Score: ${score}  |  Time: ${formatTime(levelTime)}`
      );
    } else {
      state = "WIN";
      showOverlay(
        "MISSION ACCOMPLISHED",
        "You infiltrated both sectors and activated all secure terminals!",
        "Play Again",
        `Final Score: ${score}  |  Total Time: ${formatTime(totalTime)}`
      );
    }
  }
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state === "PLAYING") {
    levelTime += dt;
    updateMovingBlockers(dt);
    updateGuards(dt);
    movePlayer(dt);
    checkTerminals();

    if (state === "PLAYING") {
      const obstacles = levelData.walls.concat(levelData.movingBlockers);
      const guardIdx = findDetectingGuard(player, levelData.guards, obstacles);
      if (guardIdx !== -1) {
        detectingGuardIndex = guardIdx;
        state = "LOSE";
        score = levelStartScore;
        updateHUD();
        showOverlay(
          "DETECTED",
          "You entered an enemy vision cone!",
          "Retry Level (R)",
          `Time: ${formatTime(levelTime)}`
        );
      } else {
        updateHUD();
      }
    }
  }

  renderGame(ctx, CANVAS_W, CANVAS_H, levelData, player, state, detectingGuardIndex);
  requestAnimationFrame(loop);
}

function handleAction() {
  if (state === "MENU") {
    loadLevel(0, false);
    state = "PLAYING";
    hideOverlay();
  } else if (state === "LOSE") {
    loadLevel(currentLevelIndex, true);
    score = levelStartScore;
    state = "PLAYING";
    hideOverlay();
  } else if (state === "LEVEL_COMPLETE") {
    loadLevel(currentLevelIndex + 1, true);
    state = "PLAYING";
    hideOverlay();
  } else if (state === "WIN") {
    loadLevel(0, false);
    state = "PLAYING";
    hideOverlay();
  }
}

function restartCurrentLevel() {
  if (state === "WIN") {
    loadLevel(0, false);
  } else {
    loadLevel(currentLevelIndex, true);
    score = levelStartScore;
  }
  state = "PLAYING";
  hideOverlay();
}

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "KeyR" && state !== "MENU") {
    restartCurrentLevel();
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

overlayBtn.addEventListener("click", handleAction);
btnRestart.addEventListener("click", restartCurrentLevel);

loadLevel(0, false);
requestAnimationFrame(loop);
