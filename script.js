(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hudLevel = document.getElementById("hud-level");
  const hudT1 = document.getElementById("hud-t1");
  const hudT2 = document.getElementById("hud-t2");
  const hudDetect = document.getElementById("hud-detect");
  const hudScore = document.getElementById("hud-score");
  const hudTimer = document.getElementById("hud-timer");
  const hudObjective = document.getElementById("hud-objective");
  const hudExit = document.getElementById("hud-exit");
  const btnMusic = document.getElementById("btn-music");
  const btnSfx = document.getElementById("btn-sfx");
  const btnRestart = document.getElementById("btn-restart");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlaySubtitle = document.getElementById("overlay-subtitle");
  const overlayStats = document.getElementById("overlay-stats");
  const overlayBtn = document.getElementById("overlay-btn");
  const btnMenuLevels = document.getElementById("btn-menu-levels");
  const btnMenuInstructions = document.getElementById("btn-menu-instructions");
  const btnMenuSettings = document.getElementById("btn-menu-settings");
  const menuPanel = document.getElementById("menu-panel");

  const W = canvas.width;
  const H = canvas.height;
  const PLAYER_SIZE = 22;
  const PLAYER_SPEED = 200;

  let state = "MENU"; // MENU | PLAYABLE | DETECTED | COMPLETED | GAME_OVER | VICTORY
  let currentLevelIndex = 0;
  let score = 0;
  let levelStartScore = 0;
  let levelTime = 0;
  let totalTime = 0;
  let animClock = 0;
  let playerStepTimer = 0;
  let guardStepTimer = 0;
  let detectingGuardIndex = -1;
  let level2Unlocked = true;

  // --- Web Audio API Synthesizer ---
  let audioCtx = null;
  let musicEnabled = true;
  let sfxEnabled = true;
  let ambienceGain = null;
  let ambienceStarted = false;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    if (audioCtx && !ambienceStarted) {
      startAmbience();
    }
  }

  function startAmbience() {
    if (!audioCtx || ambienceStarted) return;
    ambienceStarted = true;
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    ambienceGain = audioCtx.createGain();

    osc1.type = "sine";
    osc1.frequency.value = 55;
    osc2.type = "triangle";
    osc2.frequency.value = 82.41;

    filter.type = "lowpass";
    filter.frequency.value = 180;

    ambienceGain.gain.value = musicEnabled ? 0.06 : 0;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(ambienceGain);
    ambienceGain.connect(audioCtx.destination);

    osc1.start();
    osc2.start();
  }

  function playTone(freq, duration, type = "sine", vol = 0.12, slideTo = null) {
    if (!sfxEnabled || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playPlayerFootstep() {
    playTone(140, 0.06, "triangle", 0.05, 80);
  }

  function playGuardFootstep() {
    playTone(95, 0.07, "sine", 0.04, 60);
  }

  function playTerminalActivated() {
    playTone(523.25, 0.12, "sine", 0.12);
    setTimeout(() => playTone(659.25, 0.18, "sine", 0.12), 90);
  }

  function playDetectionAlert() {
    playTone(620, 0.14, "sawtooth", 0.14, 440);
    setTimeout(() => playTone(620, 0.18, "sawtooth", 0.14, 380), 150);
  }

  const keys = {};
  const player = { x: 0, y: 0, w: PLAYER_SIZE, h: PLAYER_SIZE, moving: false, facing: 0 };
  const trail = [];
  let levelData = null;

  const LEVELS = [
    {
      name: "Level 1: Training Facility",
      timeLimit: null,
      spawn: { x: 48, y: 460 },
      spawnArea: { x: 24, y: 432, w: 72, h: 76 },
      exit: { x: 876, y: 444, w: 52, h: 52 },
      safeZones: [
        { x: 24, y: 432, w: 72, h: 76 },
        { x: 180, y: 292, w: 140, h: 48 },
        { x: 462, y: 210, w: 48, h: 120 }
      ],
      walls: [
        { x: 0, y: 0, w: W, h: 16 },
        { x: 0, y: H - 16, w: W, h: 16 },
        { x: 0, y: 0, w: 16, h: H },
        { x: W - 16, y: 0, w: 16, h: H },
        { x: 180, y: 260, w: 140, h: 28 },
        { x: 430, y: 150, w: 28, h: 220 },
        { x: 640, y: 280, w: 140, h: 28 }
      ],
      movingBlockers: [],
      terminals: [
        { x: 90, y: 70, w: 28, h: 28, active: false },
        { x: 840, y: 70, w: 28, h: 28, active: false }
      ],
      guards: [
        {
          x: 250,
          y: 160,
          r: 13,
          angle: Math.PI / 2,
          fov: Math.PI / 3,
          range: 210,
          type: "rotate",
          rotSpeed: 0.9,
          minAngle: 0.2,
          maxAngle: Math.PI - 0.2,
          dir: 1
        },
        {
          x: 720,
          y: 160,
          r: 13,
          angle: Math.PI,
          fov: Math.PI / 3,
          range: 200,
          type: "patrol",
          speed: 75,
          waypoints: [
            { x: 720, y: 160 },
            { x: 720, y: 420 }
          ],
          wpIndex: 1
        }
      ]
    },
    {
      name: "Level 2: Dynamic Security",
      timeLimit: 45,
      spawn: { x: 468, y: 480 },
      spawnArea: { x: 440, y: 456, w: 80, h: 60 },
      exit: { x: 454, y: 28, w: 52, h: 44 },
      safeZones: [
        { x: 440, y: 456, w: 80, h: 60 },
        { x: 160, y: 368, w: 120, h: 36 },
        { x: 680, y: 368, w: 120, h: 36 }
      ],
      walls: [
        { x: 0, y: 0, w: W, h: 16 },
        { x: 0, y: H - 16, w: W, h: 16 },
        { x: 0, y: 0, w: 16, h: H },
        { x: W - 16, y: 0, w: 16, h: H },
        { x: 466, y: 140, w: 28, h: 200 },
        { x: 160, y: 340, w: 120, h: 24 },
        { x: 680, y: 340, w: 120, h: 24 }
      ],
      movingBlockers: [
        {
          axis: "x",
          x: 190,
          y: 210,
          w: 70,
          h: 22,
          startX: 140,
          endX: 330,
          startY: 210,
          endY: 210,
          speed: 130,
          dir: 1
        },
        {
          axis: "x",
          x: 680,
          y: 210,
          w: 70,
          h: 22,
          startX: 560,
          endX: 760,
          startY: 210,
          endY: 210,
          speed: 145,
          dir: -1
        },
        {
          axis: "y",
          x: 420,
          y: 360,
          w: 22,
          h: 64,
          startX: 420,
          endX: 420,
          startY: 250,
          endY: 430,
          speed: 105,
          dir: 1
        }
      ],
      terminals: [
        { x: 60, y: 60, w: 28, h: 28, active: false },
        { x: 872, y: 60, w: 28, h: 28, active: false }
      ],
      guards: [
        {
          x: 240,
          y: 110,
          r: 13,
          angle: Math.PI / 2,
          fov: Math.PI / 2.6,
          range: 250,
          type: "rotate",
          rotSpeed: 1.55,
          minAngle: 0.3,
          maxAngle: Math.PI - 0.3,
          dir: 1
        },
        {
          x: 720,
          y: 110,
          r: 13,
          angle: Math.PI / 2,
          fov: Math.PI / 2.6,
          range: 250,
          type: "rotate",
          rotSpeed: 1.65,
          minAngle: 0.3,
          maxAngle: Math.PI - 0.3,
          dir: -1
        },
        {
          x: 700,
          y: 410,
          r: 13,
          angle: Math.PI,
          fov: Math.PI / 3.2,
          range: 200,
          type: "patrol",
          speed: 130,
          waypoints: [
            { x: 220, y: 410 },
            { x: 740, y: 410 }
          ],
          wpIndex: 0
        }
      ]
    }
  ];

  function cloneLevel(index) {
    const src = LEVELS[index];
    return {
      name: src.name,
      timeLimit: src.timeLimit ?? null,
      spawn: { ...src.spawn },
      spawnArea: { ...src.spawnArea },
      exit: { ...src.exit },
      safeZones: src.safeZones.map((z) => ({ ...z })),
      walls: src.walls.map((w) => ({ ...w })),
      movingBlockers: src.movingBlockers.map((b) => ({ ...b })),
      terminals: src.terminals.map((t) => ({ ...t, active: false, progress: 0 })),
      guards: src.guards.map((g) => ({
        ...g,
        waypoints: g.waypoints ? g.waypoints.map((p) => ({ ...p })) : null
      }))
    };
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const tenths = Math.floor((sec * 10) % 10);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${tenths}`;
  }

  function getDetectionLevel() {
    if (!levelData) return 0;
    if (state === "LOSE") return 100;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    let maxExposure = 0;
    for (const g of levelData.guards) {
      const dist = Math.hypot(px - g.x, py - g.y);
      if (dist < g.range * 1.35) {
        const proximity = Math.max(0, 1 - dist / (g.range * 1.35));
        maxExposure = Math.max(maxExposure, Math.round(proximity * 85));
      }
    }
    return maxExposure;
  }

  function updateHUD() {
    hudLevel.textContent = `${currentLevelIndex + 1} / ${LEVELS.length}`;

    if (levelData) {
      const t1 = levelData.terminals[0];
      const t2 = levelData.terminals[1];
      hudT1.textContent = t1.active ? "ACTIVE" : "LOCKED";
      hudT1.className = `hud-value ${t1.active ? "status-active" : "status-locked"}`;
      hudT2.textContent = t2.active ? "ACTIVE" : "LOCKED";
      hudT2.className = `hud-value ${t2.active ? "status-active" : "status-locked"}`;

      const bothActive = t1.active && t2.active;
      hudObjective.textContent = bothActive
        ? "Objective: Reach the unlocked EXIT!"
        : "Objective: Activate both secure terminals (Hold E)";
      hudExit.textContent = bothActive ? "EXIT: UNLOCKED" : "EXIT: LOCKED";
      hudExit.className = `exit-badge ${bothActive ? "unlocked" : "locked"}`;
    }

    const detectPct = getDetectionLevel();
    hudDetect.textContent = `${detectPct}%`;
    hudDetect.style.color = detectPct >= 75 ? "#ef4444" : detectPct >= 40 ? "#f59e0b" : "#38bdf8";

    hudScore.textContent = score;
    if (levelData && levelData.timeLimit !== null) {
      const remaining = Math.max(0, levelData.timeLimit - levelTime);
      hudTimer.textContent = formatTime(remaining);
      hudTimer.style.color = remaining <= 10 ? "#ef4444" : "#38bdf8";
    } else {
      hudTimer.textContent = formatTime(levelTime);
      hudTimer.style.color = "#38bdf8";
    }
  }

  function showOverlay(title, subtitle, btnText, statsText = "", isMainMenu = false) {
    overlayTitle.textContent = title;
    overlaySubtitle.textContent = subtitle;
    overlayBtn.textContent = btnText;
    if (statsText) {
      overlayStats.textContent = statsText;
      overlayStats.classList.remove("hidden");
    } else {
      overlayStats.classList.add("hidden");
    }
    btnMenuLevels.style.display = isMainMenu ? "block" : "none";
    btnMenuInstructions.style.display = isMainMenu ? "block" : "none";
    btnMenuSettings.style.display = isMainMenu ? "block" : "none";
    menuPanel.classList.add("hidden");
    overlay.classList.remove("hidden");
  }

  function hideOverlay() {
    overlay.classList.add("hidden");
  }

  function loadLevel(index, keepScore = true) {
    currentLevelIndex = index;
    levelData = cloneLevel(index);
    trail.length = 0;
    player.x = levelData.spawn.x;
    player.y = levelData.spawn.y;
    player.moving = false;
    player.facing = 0;
    levelTime = 0;
    playerStepTimer = 0;
    guardStepTimer = 0;
    detectingGuardIndex = -1;
    if (!keepScore) {
      score = 0;
      totalTime = 0;
    }
    levelStartScore = score;
    updateHUD();
  }

  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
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

    player.moving = dx !== 0 || dy !== 0;
    if (player.moving) {
      player.facing = Math.atan2(dy, dx);
      playerStepTimer -= dt;
      if (playerStepTimer <= 0) {
        playPlayerFootstep();
        trail.push({ x: player.x + player.w / 2, y: player.y + player.h / 2, life: 0.45 });
        playerStepTimer = 0.28;
      }
    } else {
      playerStepTimer = 0;
    }

    for (let i = trail.length - 1; i >= 0; i--) {
      trail[i].life -= dt;
      if (trail[i].life <= 0) trail.splice(i, 1);
    }

    const obstacles = levelData.walls.concat(levelData.movingBlockers);

    // Safe movement areas
    for (const z of levelData.safeZones) {
      ctx.fillStyle = "rgba(16, 185, 129, 0.08)";
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = "rgba(16, 185, 129, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(z.x, z.y, z.w, z.h);
    }

    // Spawn area label
    ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
    ctx.fillRect(levelData.spawnArea.x, levelData.spawnArea.y, levelData.spawnArea.w, levelData.spawnArea.h);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.fillText("SPAWN", levelData.spawnArea.x + 6, levelData.spawnArea.y + 14);

    // Guard patrol paths
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(239, 68, 68, 0.35)";
    ctx.lineWidth = 2;
    for (const g of levelData.guards) {
      if (g.type === "patrol" && g.waypoints && g.waypoints.length > 1) {
        ctx.beginPath();
        ctx.moveTo(g.waypoints[0].x, g.waypoints[0].y);
        for (let i = 1; i < g.waypoints.length; i++) {
          ctx.lineTo(g.waypoints[i].x, g.waypoints[i].y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();

    // Exit location with animated unlock beacon
    const exitUnlocked = levelData.terminals.every((t) => t.active);
    if (exitUnlocked) {
      const ex = levelData.exit.x + levelData.exit.w / 2;
      const ey = levelData.exit.y + levelData.exit.h / 2;
      const ringR = 26 + ((animClock * 24) % 16);
      const ringAlpha = Math.max(0, 0.55 - ((ringR - 26) / 16) * 0.55);
      ctx.beginPath();
      ctx.arc(ex, ey, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(16, 185, 129, ${ringAlpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = exitUnlocked ? "rgba(16, 185, 129, 0.28)" : "rgba(100, 116, 139, 0.2)";
    ctx.fillRect(levelData.exit.x, levelData.exit.y, levelData.exit.w, levelData.exit.h);
    ctx.strokeStyle = exitUnlocked ? "#10b981" : "#64748b";
    ctx.lineWidth = 2;
    ctx.strokeRect(levelData.exit.x, levelData.exit.y, levelData.exit.w, levelData.exit.h);
    ctx.fillStyle = exitUnlocked ? "#34d399" : "#94a3b8";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.fillText("EXIT", levelData.exit.x + 12, levelData.exit.y + levelData.exit.h / 2 + 4);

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
      if (b.axis === "y") {
        b.y += b.speed * b.dir * dt;
        if (b.y >= b.endY) {
          b.y = b.endY;
          b.dir = -1;
        } else if (b.y <= b.startY) {
          b.y = b.startY;
          b.dir = 1;
        }
        if (rectsOverlap(player, b)) {
          if (b.dir > 0) player.y = b.y + b.h;
          else player.y = b.y - player.h;
          // If wedged against a wall, nudge horizontally so player is never trapped
          for (const w of levelData.walls) {
            if (rectsOverlap(player, w)) {
              player.x = b.x + b.w + 2;
            }
          }
        }
      } else {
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
          // If wedged against a wall, nudge vertically so player is never trapped
          for (const w of levelData.walls) {
            if (rectsOverlap(player, w)) {
              player.y = b.y + b.h + 2;
            }
          }
        }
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
        if (g.pauseTimer && g.pauseTimer > 0) {
          g.pauseTimer -= dt;
          continue;
        }

        const target = g.waypoints[g.wpIndex];
        const dx = target.x - g.x;
        const dy = target.y - g.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 4) {
          g.x = target.x;
          g.y = target.y;
          g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
          g.pauseTimer = 0.45;
        } else {
          const desiredAngle = Math.atan2(dy, dx);
          const angleDiff = normalizeAngle(desiredAngle - g.angle);
          const turnSpeed = 5.0;
          if (Math.abs(angleDiff) > 0.05) {
            g.angle += Math.sign(angleDiff) * Math.min(Math.abs(angleDiff), turnSpeed * dt);
          } else {
            g.angle = desiredAngle;
            g.x += (dx / dist) * g.speed * dt;
            g.y += (dy / dist) * g.speed * dt;
          }
        }
      }
    }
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

  function castRay(ox, oy, angle, maxDist, obstacles) {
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

  function checkDetection() {
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const obstacles = levelData.walls.concat(levelData.movingBlockers);

    // Safe movement areas
    for (const z of levelData.safeZones) {
      ctx.fillStyle = "rgba(16, 185, 129, 0.08)";
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = "rgba(16, 185, 129, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(z.x, z.y, z.w, z.h);
    }

    // Spawn area label
    ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
    ctx.fillRect(levelData.spawnArea.x, levelData.spawnArea.y, levelData.spawnArea.w, levelData.spawnArea.h);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.fillText("SPAWN", levelData.spawnArea.x + 6, levelData.spawnArea.y + 14);

    // Guard patrol paths
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(239, 68, 68, 0.35)";
    ctx.lineWidth = 2;
    for (const g of levelData.guards) {
      if (g.type === "patrol" && g.waypoints && g.waypoints.length > 1) {
        ctx.beginPath();
        ctx.moveTo(g.waypoints[0].x, g.waypoints[0].y);
        for (let i = 1; i < g.waypoints.length; i++) {
          ctx.lineTo(g.waypoints[i].x, g.waypoints[i].y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();

    // Exit location with animated unlock beacon
    const exitUnlocked = levelData.terminals.every((t) => t.active);
    if (exitUnlocked) {
      const ex = levelData.exit.x + levelData.exit.w / 2;
      const ey = levelData.exit.y + levelData.exit.h / 2;
      const ringR = 26 + ((animClock * 24) % 16);
      const ringAlpha = Math.max(0, 0.55 - ((ringR - 26) / 16) * 0.55);
      ctx.beginPath();
      ctx.arc(ex, ey, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(16, 185, 129, ${ringAlpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = exitUnlocked ? "rgba(16, 185, 129, 0.28)" : "rgba(100, 116, 139, 0.2)";
    ctx.fillRect(levelData.exit.x, levelData.exit.y, levelData.exit.w, levelData.exit.h);
    ctx.strokeStyle = exitUnlocked ? "#10b981" : "#64748b";
    ctx.lineWidth = 2;
    ctx.strokeRect(levelData.exit.x, levelData.exit.y, levelData.exit.w, levelData.exit.h);
    ctx.fillStyle = exitUnlocked ? "#34d399" : "#94a3b8";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.fillText("EXIT", levelData.exit.x + 12, levelData.exit.y + levelData.exit.h / 2 + 4);

    for (let i = 0; i < levelData.guards.length; i++) {
      const g = levelData.guards[i];
      const dx = px - g.x;
      const dy = py - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist > g.range) continue;

      const angleToPlayer = Math.atan2(dy, dx);
      const diff = Math.abs(normalizeAngle(angleToPlayer - g.angle));
      if (diff <= g.fov / 2) {
        const hit = castRay(g.x, g.y, angleToPlayer, g.range, obstacles);
        if (hit.dist >= dist - 4) {
          detectingGuardIndex = i;
          return true;
        }
      }
    }
    return false;
  }

  function isNearTerminal(t) {
    const pad = 14;
    return rectsOverlap(player, {
      x: t.x - pad,
      y: t.y - pad,
      w: t.w + pad * 2,
      h: t.h + pad * 2
    });
  }

  function checkTerminals(dt) {
    const HACK_DURATION = 1.2; // seconds to hold E
    for (const t of levelData.terminals) {
      if (t.active) continue;

      if (isNearTerminal(t) && keys["KeyE"]) {
        t.progress = Math.min(1, t.progress + dt / HACK_DURATION);
        if (t.progress >= 1) {
          t.active = true;
          score += 500;
          playTerminalActivated();
          updateHUD();
        }
      } else {
        t.progress = Math.max(0, t.progress - dt * 1.5);
      }
    }

    const allActive = levelData.terminals.every((t) => t.active);
    if (allActive && rectsOverlap(player, levelData.exit)) {
      const timeBonus = Math.max(100, Math.round(600 - levelTime * 10));
      score += timeBonus;
      totalTime += levelTime;
      updateHUD();

      if (currentLevelIndex < LEVELS.length - 1) {
        level2Unlocked = true;
        state = "COMPLETED";
        showOverlay(
          "LEVEL COMPLETED",
          `Both terminals activated and exit reached! Time Bonus: +${timeBonus}`,
          "Next Level",
          `Score: ${score}  |  Time: ${formatTime(levelTime)}`
        );
      } else {
        state = "VICTORY";
        showOverlay(
          "VICTORY — MISSION ACCOMPLISHED",
          "You infiltrated both sectors, activated all terminals, and reached the exit!",
          "Play Again",
          `Final Score: ${score}  |  Total Time: ${formatTime(totalTime)}`
        );
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    ctx.strokeStyle = "#16202e";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    if (!levelData) return;

    const obstacles = levelData.walls.concat(levelData.movingBlockers);

    // Safe movement areas
    for (const z of levelData.safeZones) {
      ctx.fillStyle = "rgba(16, 185, 129, 0.08)";
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = "rgba(16, 185, 129, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(z.x, z.y, z.w, z.h);
    }

    // Spawn area label
    ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
    ctx.fillRect(levelData.spawnArea.x, levelData.spawnArea.y, levelData.spawnArea.w, levelData.spawnArea.h);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.fillText("SPAWN", levelData.spawnArea.x + 6, levelData.spawnArea.y + 14);

    // Guard patrol paths
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(239, 68, 68, 0.35)";
    ctx.lineWidth = 2;
    for (const g of levelData.guards) {
      if (g.type === "patrol" && g.waypoints && g.waypoints.length > 1) {
        ctx.beginPath();
        ctx.moveTo(g.waypoints[0].x, g.waypoints[0].y);
        for (let i = 1; i < g.waypoints.length; i++) {
          ctx.lineTo(g.waypoints[i].x, g.waypoints[i].y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();

    // Exit location with animated unlock beacon
    const exitUnlocked = levelData.terminals.every((t) => t.active);
    if (exitUnlocked) {
      const ex = levelData.exit.x + levelData.exit.w / 2;
      const ey = levelData.exit.y + levelData.exit.h / 2;
      const ringR = 26 + ((animClock * 24) % 16);
      const ringAlpha = Math.max(0, 0.55 - ((ringR - 26) / 16) * 0.55);
      ctx.beginPath();
      ctx.arc(ex, ey, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(16, 185, 129, ${ringAlpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = exitUnlocked ? "rgba(16, 185, 129, 0.28)" : "rgba(100, 116, 139, 0.2)";
    ctx.fillRect(levelData.exit.x, levelData.exit.y, levelData.exit.w, levelData.exit.h);
    ctx.strokeStyle = exitUnlocked ? "#10b981" : "#64748b";
    ctx.lineWidth = 2;
    ctx.strokeRect(levelData.exit.x, levelData.exit.y, levelData.exit.w, levelData.exit.h);
    ctx.fillStyle = exitUnlocked ? "#34d399" : "#94a3b8";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.fillText("EXIT", levelData.exit.x + 12, levelData.exit.y + levelData.exit.h / 2 + 4);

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

      const isDetecting = state === "DETECTED" && idx === detectingGuardIndex;
      const grad = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, g.range);
      if (isDetecting) {
        grad.addColorStop(0, "rgba(239, 68, 68, 0.65)");
        grad.addColorStop(1, "rgba(239, 68, 68, 0.12)");
      } else {
        const pulse = 0.24 + Math.sin(animClock * 4 + idx) * 0.04;
        grad.addColorStop(0, `rgba(250, 204, 21, ${pulse + 0.12})`);
        grad.addColorStop(1, "rgba(250, 204, 21, 0.04)");
      }
      ctx.fillStyle = grad;
      ctx.fill();
    });

    ctx.fillStyle = "#243042";
    for (const w of levelData.walls) {
      ctx.fillRect(w.x, w.y, w.w, w.h);
    }

    for (const b of levelData.movingBlockers) {
      ctx.fillStyle = "#475569";
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      ctx.fillStyle = "rgba(56, 189, 248, 0.65)";
      ctx.beginPath();
      ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 3 + Math.sin(animClock * 6) * 1, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const t of levelData.terminals) {
      const cx = t.x + t.w / 2;
      const cy = t.y + t.h / 2;

      // Terminal activation / beacon ring animation
      if (t.active) {
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(16, 185, 129, 0.18)";
        ctx.fill();
      } else {
        const pulseR = 18 + Math.sin(animClock * 4) * 4;
        ctx.beginPath();
        ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = t.progress > 0 ? "rgba(56, 189, 248, 0.7)" : "rgba(245, 158, 11, 0.45)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.fillStyle = t.active ? "#10b981" : "#f59e0b";
      ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.strokeRect(t.x, t.y, t.w, t.h);

      // Interaction prompt & activation progress bar
      if (!t.active && isNearTerminal(t)) {
        ctx.fillStyle = "#f8fafc";
        ctx.font = "bold 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Hold [E]", t.x + t.w / 2, t.y - 16);
        ctx.textAlign = "left";
      }

      if (!t.active && t.progress > 0) {
        const barW = 40;
        const barH = 6;
        const bx = t.x + t.w / 2 - barW / 2;
        const by = t.y - 11;
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(bx, by, barW, barH);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(bx, by, barW * t.progress, barH);
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, barW, barH);
      }
    }

    for (const g of levelData.guards) {
      const bob = g.type === "patrol" && (!g.pauseTimer || g.pauseTimer <= 0)
        ? Math.sin(animClock * 10) * 1.5
        : 0;

      ctx.beginPath();
      ctx.arc(g.x, g.y + bob, g.r, 0, Math.PI * 2);
      ctx.fillStyle = "#ef4444";
      ctx.fill();
      ctx.strokeStyle = "#fecaca";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Facing indicator
      const fx = g.x + Math.cos(g.angle) * (g.r - 3);
      const fy = g.y + bob + Math.sin(g.angle) * (g.r - 3);
      ctx.beginPath();
      ctx.arc(fx, fy, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = "#fef08a";
      ctx.fill();
    }

    // Training hints on Level 1 (no time pressure)
    if (currentLevelIndex === 0) {
      ctx.fillStyle = "rgba(148, 163, 184, 0.75)";
      ctx.font = "12px system-ui, sans-serif";
      ctx.fillText("1. Avoid yellow vision cones", 28, 395);
      ctx.fillText("2. Use walls as cover", 185, 250);
      ctx.fillText("3. Hold [E] at both terminals, then reach EXIT", 520, 495);
    }

    // Player footstep trail
    for (const pt of trail) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4 * (pt.life / 0.45), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(56, 189, 248, ${pt.life * 0.6})`;
      ctx.fill();
    }

    const pBob = player.moving ? Math.sin(animClock * 14) * 1.8 : 0;
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(player.x, player.y + pBob, player.w, player.h);
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2;
    ctx.strokeRect(player.x, player.y + pBob, player.w, player.h);

    // Agent directional visor
    const vx = player.x + player.w / 2 + Math.cos(player.facing) * 6;
    const vy = player.y + pBob + player.h / 2 + Math.sin(player.facing) * 6;
    ctx.beginPath();
    ctx.arc(vx, vy, 3, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();

    // Security lighting vignette & detection warning
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.65);
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, state === "DETECTED" || state === "GAME_OVER" ? "rgba(239, 68, 68, 0.28)" : "rgba(0, 0, 0, 0.32)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    if (state === "DETECTED") {
      ctx.fillStyle = "rgba(239, 68, 68, 0.9)";
      ctx.font = "bold 16px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("! SECURITY ALERT !", W / 2, 42);
      ctx.textAlign = "left";
    }
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    animClock += dt;

    if (state === "PLAYABLE") {
      levelTime += dt;
      const anyGuardMoving = levelData.guards.some(
        (g) => g.type === "patrol" && (!g.pauseTimer || g.pauseTimer <= 0)
      );
      if (anyGuardMoving) {
        guardStepTimer -= dt;
        if (guardStepTimer <= 0) {
          playGuardFootstep();
          guardStepTimer = 0.42;
        }
      }
      if (levelData.timeLimit !== null && levelTime >= levelData.timeLimit) {
        levelTime = levelData.timeLimit;
        state = "GAME_OVER";
        score = levelStartScore;
        updateHUD();
        showOverlay(
          "GAME OVER — TIME EXPIRED",
          "You ran out of time before reaching the exit!",
          "Retry Level (R)",
          "Time: 00:00.0"
        );
        draw();
        requestAnimationFrame(loop);
        return;
      }
      updateMovingBlockers(dt);
      updateGuards(dt);
      movePlayer(dt);
      checkTerminals(dt);

      if (state === "PLAYABLE" && checkDetection()) {
        state = "DETECTED";
        score = levelStartScore;
        playDetectionAlert();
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

    draw();
    requestAnimationFrame(loop);
  }

  function handleAction() {
    if (state === "MENU") {
      btnMenuLevels.addEventListener("click", () => {
    ensureAudio();
    menuPanel.classList.remove("hidden");
    menuPanel.innerHTML = `
      <h3>Select Mission</h3>
      <div class="menu-panel-actions">
        <button id="pick-lvl-1" class="btn-secondary">Level 1: Training</button>
        <button id="pick-lvl-2" class="btn-secondary" ${level2Unlocked ? "" : "disabled"}>
          ${level2Unlocked ? "Level 2: Security" : "Level 2: Locked"}
        </button>
      </div>
    `;
    document.getElementById("pick-lvl-1").addEventListener("click", () => {
      loadLevel(0, false);
      state = "PLAYABLE";
      hideOverlay();
    });
    if (level2Unlocked) {
      document.getElementById("pick-lvl-2").addEventListener("click", () => {
        loadLevel(1, false);
        state = "PLAYABLE";
        hideOverlay();
      });
    }
  });

  btnMenuInstructions.addEventListener("click", () => {
    ensureAudio();
    menuPanel.classList.remove("hidden");
    menuPanel.innerHTML = `
      <h3>Mission Briefing</h3>
      <ul>
        <li><strong>Movement:</strong> Use <strong>WASD</strong> or <strong>Arrow Keys</strong> to move silently.</li>
        <li><strong>Vision Cones:</strong> Stay out of yellow guard cones. Walls and moving blockers block line-of-sight.</li>
        <li><strong>Terminals:</strong> Approach <strong>T1</strong> &amp; <strong>T2</strong> and <strong>Hold [E]</strong> to hack both, then reach the unlocked <strong>EXIT</strong>.</li>
      </ul>
    `;
  });

  btnMenuSettings.addEventListener("click", () => {
    ensureAudio();
    menuPanel.classList.remove("hidden");
    menuPanel.innerHTML = `
      <h3>Audio Settings</h3>
      <div class="menu-panel-actions">
        <button id="menu-toggle-music" class="btn-secondary">Music: ${musicEnabled ? "ON" : "OFF"}</button>
        <button id="menu-toggle-sfx" class="btn-secondary">SFX: ${sfxEnabled ? "ON" : "OFF"}</button>
      </div>
    `;
    document.getElementById("menu-toggle-music").addEventListener("click", () => {
      btnMusic.click();
      document.getElementById("menu-toggle-music").textContent = `Music: ${musicEnabled ? "ON" : "OFF"}`;
    });
    document.getElementById("menu-toggle-sfx").addEventListener("click", () => {
      btnSfx.click();
      document.getElementById("menu-toggle-sfx").textContent = `SFX: ${sfxEnabled ? "ON" : "OFF"}`;
    });
  });

  loadLevel(0, false);
      state = "PLAYABLE";
      hideOverlay();
    } else if (state === "DETECTED" || state === "GAME_OVER") {
      loadLevel(currentLevelIndex, true);
      score = levelStartScore;
      state = "PLAYABLE";
      hideOverlay();
    } else if (state === "COMPLETED") {
      loadLevel(currentLevelIndex + 1, true);
      state = "PLAYABLE";
      hideOverlay();
    } else if (state === "VICTORY") {
      btnMenuLevels.addEventListener("click", () => {
    ensureAudio();
    menuPanel.classList.remove("hidden");
    menuPanel.innerHTML = `
      <h3>Select Mission</h3>
      <div class="menu-panel-actions">
        <button id="pick-lvl-1" class="btn-secondary">Level 1: Training</button>
        <button id="pick-lvl-2" class="btn-secondary" ${level2Unlocked ? "" : "disabled"}>
          ${level2Unlocked ? "Level 2: Security" : "Level 2: Locked"}
        </button>
      </div>
    `;
    document.getElementById("pick-lvl-1").addEventListener("click", () => {
      loadLevel(0, false);
      state = "PLAYABLE";
      hideOverlay();
    });
    if (level2Unlocked) {
      document.getElementById("pick-lvl-2").addEventListener("click", () => {
        loadLevel(1, false);
        state = "PLAYABLE";
        hideOverlay();
      });
    }
  });

  btnMenuInstructions.addEventListener("click", () => {
    ensureAudio();
    menuPanel.classList.remove("hidden");
    menuPanel.innerHTML = `
      <h3>Mission Briefing</h3>
      <ul>
        <li><strong>Movement:</strong> Use <strong>WASD</strong> or <strong>Arrow Keys</strong> to move silently.</li>
        <li><strong>Vision Cones:</strong> Stay out of yellow guard cones. Walls and moving blockers block line-of-sight.</li>
        <li><strong>Terminals:</strong> Approach <strong>T1</strong> &amp; <strong>T2</strong> and <strong>Hold [E]</strong> to hack both, then reach the unlocked <strong>EXIT</strong>.</li>
      </ul>
    `;
  });

  btnMenuSettings.addEventListener("click", () => {
    ensureAudio();
    menuPanel.classList.remove("hidden");
    menuPanel.innerHTML = `
      <h3>Audio Settings</h3>
      <div class="menu-panel-actions">
        <button id="menu-toggle-music" class="btn-secondary">Music: ${musicEnabled ? "ON" : "OFF"}</button>
        <button id="menu-toggle-sfx" class="btn-secondary">SFX: ${sfxEnabled ? "ON" : "OFF"}</button>
      </div>
    `;
    document.getElementById("menu-toggle-music").addEventListener("click", () => {
      btnMusic.click();
      document.getElementById("menu-toggle-music").textContent = `Music: ${musicEnabled ? "ON" : "OFF"}`;
    });
    document.getElementById("menu-toggle-sfx").addEventListener("click", () => {
      btnSfx.click();
      document.getElementById("menu-toggle-sfx").textContent = `SFX: ${sfxEnabled ? "ON" : "OFF"}`;
    });
  });

  loadLevel(0, false);
      state = "PLAYABLE";
      hideOverlay();
    }
  }

  function restartCurrentLevel() {
    if (state === "VICTORY") {
      btnMenuLevels.addEventListener("click", () => {
    ensureAudio();
    menuPanel.classList.remove("hidden");
    menuPanel.innerHTML = `
      <h3>Select Mission</h3>
      <div class="menu-panel-actions">
        <button id="pick-lvl-1" class="btn-secondary">Level 1: Training</button>
        <button id="pick-lvl-2" class="btn-secondary" ${level2Unlocked ? "" : "disabled"}>
          ${level2Unlocked ? "Level 2: Security" : "Level 2: Locked"}
        </button>
      </div>
    `;
    document.getElementById("pick-lvl-1").addEventListener("click", () => {
      loadLevel(0, false);
      state = "PLAYABLE";
      hideOverlay();
    });
    if (level2Unlocked) {
      document.getElementById("pick-lvl-2").addEventListener("click", () => {
        loadLevel(1, false);
        state = "PLAYABLE";
        hideOverlay();
      });
    }
  });

  btnMenuInstructions.addEventListener("click", () => {
    ensureAudio();
    menuPanel.classList.remove("hidden");
    menuPanel.innerHTML = `
      <h3>Mission Briefing</h3>
      <ul>
        <li><strong>Movement:</strong> Use <strong>WASD</strong> or <strong>Arrow Keys</strong> to move silently.</li>
        <li><strong>Vision Cones:</strong> Stay out of yellow guard cones. Walls and moving blockers block line-of-sight.</li>
        <li><strong>Terminals:</strong> Approach <strong>T1</strong> &amp; <strong>T2</strong> and <strong>Hold [E]</strong> to hack both, then reach the unlocked <strong>EXIT</strong>.</li>
      </ul>
    `;
  });

  btnMenuSettings.addEventListener("click", () => {
    ensureAudio();
    menuPanel.classList.remove("hidden");
    menuPanel.innerHTML = `
      <h3>Audio Settings</h3>
      <div class="menu-panel-actions">
        <button id="menu-toggle-music" class="btn-secondary">Music: ${musicEnabled ? "ON" : "OFF"}</button>
        <button id="menu-toggle-sfx" class="btn-secondary">SFX: ${sfxEnabled ? "ON" : "OFF"}</button>
      </div>
    `;
    document.getElementById("menu-toggle-music").addEventListener("click", () => {
      btnMusic.click();
      document.getElementById("menu-toggle-music").textContent = `Music: ${musicEnabled ? "ON" : "OFF"}`;
    });
    document.getElementById("menu-toggle-sfx").addEventListener("click", () => {
      btnSfx.click();
      document.getElementById("menu-toggle-sfx").textContent = `SFX: ${sfxEnabled ? "ON" : "OFF"}`;
    });
  });

  loadLevel(0, false);
    } else {
      loadLevel(currentLevelIndex, true);
      score = levelStartScore;
    }
    state = "PLAYING";
    hideOverlay();
  }

  window.addEventListener("keydown", (e) => {
    ensureAudio();
    keys[e.code] = true;
    if (e.code === "KeyR" && state !== "MENU") {
      restartCurrentLevel();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  overlayBtn.addEventListener("click", () => {
    ensureAudio();
    handleAction();
  });
  btnRestart.addEventListener("click", () => {
    ensureAudio();
    restartCurrentLevel();
  });
  btnMusic.addEventListener("click", () => {
    ensureAudio();
    musicEnabled = !musicEnabled;
    btnMusic.textContent = `Music: ${musicEnabled ? "ON" : "OFF"}`;
    btnMusic.classList.toggle("muted", !musicEnabled);
    if (ambienceGain && audioCtx) {
      ambienceGain.gain.setValueAtTime(musicEnabled ? 0.06 : 0, audioCtx.currentTime);
    }
  });
  btnSfx.addEventListener("click", () => {
    ensureAudio();
    sfxEnabled = !sfxEnabled;
    btnSfx.textContent = `SFX: ${sfxEnabled ? "ON" : "OFF"}`;
    btnSfx.classList.toggle("muted", !sfxEnabled);
  });

  btnMenuLevels.addEventListener("click", () => {
    ensureAudio();
    menuPanel.classList.remove("hidden");
    menuPanel.innerHTML = `
      <h3>Select Mission</h3>
      <div class="menu-panel-actions">
        <button id="pick-lvl-1" class="btn-secondary">Level 1: Training</button>
        <button id="pick-lvl-2" class="btn-secondary" ${level2Unlocked ? "" : "disabled"}>
          ${level2Unlocked ? "Level 2: Security" : "Level 2: Locked"}
        </button>
      </div>
    `;
    document.getElementById("pick-lvl-1").addEventListener("click", () => {
      loadLevel(0, false);
      state = "PLAYABLE";
      hideOverlay();
    });
    if (level2Unlocked) {
      document.getElementById("pick-lvl-2").addEventListener("click", () => {
        loadLevel(1, false);
        state = "PLAYABLE";
        hideOverlay();
      });
    }
  });

  btnMenuInstructions.addEventListener("click", () => {
    ensureAudio();
    menuPanel.classList.remove("hidden");
    menuPanel.innerHTML = `
      <h3>Mission Briefing</h3>
      <ul>
        <li><strong>Movement:</strong> Use <strong>WASD</strong> or <strong>Arrow Keys</strong> to move silently.</li>
        <li><strong>Vision Cones:</strong> Stay out of yellow guard cones. Walls and moving blockers block line-of-sight.</li>
        <li><strong>Terminals:</strong> Approach <strong>T1</strong> &amp; <strong>T2</strong> and <strong>Hold [E]</strong> to hack both, then reach the unlocked <strong>EXIT</strong>.</li>
      </ul>
    `;
  });

  btnMenuSettings.addEventListener("click", () => {
    ensureAudio();
    menuPanel.classList.remove("hidden");
    menuPanel.innerHTML = `
      <h3>Audio Settings</h3>
      <div class="menu-panel-actions">
        <button id="menu-toggle-music" class="btn-secondary">Music: ${musicEnabled ? "ON" : "OFF"}</button>
        <button id="menu-toggle-sfx" class="btn-secondary">SFX: ${sfxEnabled ? "ON" : "OFF"}</button>
      </div>
    `;
    document.getElementById("menu-toggle-music").addEventListener("click", () => {
      btnMusic.click();
      document.getElementById("menu-toggle-music").textContent = `Music: ${musicEnabled ? "ON" : "OFF"}`;
    });
    document.getElementById("menu-toggle-sfx").addEventListener("click", () => {
      btnSfx.click();
      document.getElementById("menu-toggle-sfx").textContent = `SFX: ${sfxEnabled ? "ON" : "OFF"}`;
    });
  });

  loadLevel(0, false);
  requestAnimationFrame(loop);
})();
