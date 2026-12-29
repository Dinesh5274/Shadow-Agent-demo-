# Game Design Document: Shadow Agent

## 1. High-Level Overview
- **Title:** Shadow Agent
- **Genre:** 2D Top-Down Stealth
- **Difficulty:** Medium
- **Platform / Tech Stack:** Single-screen HTML5 Canvas & Vanilla JavaScript (2D Context, Sprite Collision)
- **Core Mechanic:** Avoid enemy vision cones
- **Game Description:** Avoid enemy vision cones while infiltrating a secure facility to reach and activate two secure terminals.
- **Game Objectives:** Consistently avoid enemy vision cones while navigating obstacles, timing movements, and activating both secure terminals to complete each level.

---

## 2. Core Gameplay Loop
1. **Observe:** The player spawns in a safe zone on a single-screen map and observes enemy patrol routes, vision cone sweeps, and any moving blockers.
2. **Infiltrate:** The player moves using keyboard controls (`WASD` or `Arrow Keys`), using walls/cover and timing to stay outside enemy vision cones.
3. **Activate Terminals:** The player reaches **Terminal A** and **Terminal B** (in any order) and interacts/overlaps with them to activate them.
4. **Detection & Reset:** If the player enters an active enemy vision cone (with line-of-sight), they are detected—triggering an alert state and resetting the current level.
5. **Progression:** Activating both terminals completes the level and advances to the next stage.

---

## 3. Controls & Player Mechanics
- **Movement:** `W / A / S / D` or `Arrow Keys` for 8-directional movement at a steady, predictable speed.
- **Collision:** Axis-Aligned Bounding Box (AABB) or circle-to-rect sprite collision against walls, static cover, and moving blockers.
- **Terminal Activation:** Automatic upon sprite overlap (or brief hold/interaction) with a visual/audio confirmation (e.g., terminal LED shifts from red/amber to green).
- **No Combat:** Pure stealth—the player cannot eliminate guards, reinforcing observation and positioning.

---

## 4. Enemy & Vision Cone Mechanics
- **Vision Cones:** Rendered as semi-transparent triangular/sector polygons projecting from each guard's facing direction (e.g., 60°–75° FOV, medium range).
- **Line-of-Sight (LOS) / Occlusion:** Static walls and moving blockers occlude vision cones—if a blocker or wall sits between the guard and the player, the player is hidden.
- **Guard Behavior:**
  - **Stationary/Rotating:** Turns at fixed intervals to scan a corridor.
  - **Patrolling:** Walks along a deterministic waypoint loop, pausing briefly at endpoints.
- **Detection Feedback:** Instant or near-instant detection when the player's hitbox intersects an unoccluded vision cone, flashing the cone red and resetting the level cleanly.

---

## 5. Level Design

### Level 1: Training Facility (Single-Screen)
- **Purpose:** Teach the player to read vision cones, use cover, and reach both secure terminals without time pressure.
- **Layout:**
  - **Player Spawn:** Bottom-left safe alcove.
  - **Obstacles:** Simple static walls/pillars creating clear sightline breaks and safe waiting pockets.
  - **Enemies:** 2 guards with slow, predictable patterns (one stationary/rotating guard covering a central lane, one slow-patrolling guard near Terminal B).
  - **Terminals:**
    - **Terminal 1:** Top-left, reachable by slipping behind a static pillar when the first guard looks away.
    - **Terminal 2:** Top-right, reachable by timing a short dash behind the patrolling guard.
- **Pacing:** No timers, generous safe zones, and wide corridors so players can learn mechanics stress-free.

### Level 2: Dynamic Security (Single-Screen)
- **Purpose:** Introduce **moving blockers** and **tighter timing** while requiring the player to reach both secure terminals.
- **Layout:**
  - **Player Spawn:** Bottom-center safe zone.
  - **New Mechanic — Moving Blockers:** Sliding security doors/crates that move along fixed tracks. They act as both **physical obstacles** (sprite collision) and **dynamic cover** (blocking enemy vision cones as they pass).
  - **Enemies:** 3 guards with overlapping or alternating vision cones, faster rotation/patrol speeds, and shorter safe windows.
  - **Terminals:**
    - **Terminal 1:** Left wing, guarded by a sweeping cone that can only be crossed safely when a moving blocker shields the player.
    - **Terminal 2:** Right wing, requiring tight timing between two alternating guard cones.
- **Pacing:** Tighter timing windows; players must synchronize their movement with both guard patrols and moving blockers.

---

## 6. Technical Architecture (HTML5 Canvas / JavaScript)
- **Rendering:** Single `<canvas>` element (e.g., `800x600` or `960x540`) running a `requestAnimationFrame` loop with delta-time (`dt`) updates.
- **Two Playable Levels:**
  - Defined as structured level data objects (`levels[0]` for Level 1, `levels[1]` for Level 2) containing player spawn, walls, moving blockers (Level 2), guard waypoints/angles, and terminal positions.
  - Completing Level 1 (2/2 terminals activated) transitions cleanly to Level 2; completing Level 2 triggers the `VICTORY` state.
- **Sprite Collision:**
  - Player, guards, terminals, walls, and moving blockers use sprite/bounding-box collision (`AABB` or circle-rect).
  - Vision cone detection uses point-in-cone (angle + distance check) combined with raycast/segment intersection against walls and moving blockers for occlusion.
- **State Management:** Finite state machine (`MENU` -> `PLAYING` -> `LOSE / DETECTED` -> `LEVEL_COMPLETE` -> `WIN / VICTORY`).
- **Win & Lose States:**
  - **Win State (`WIN / VICTORY`):** Triggered when both secure terminals (`2/2`) are activated in Level 2. Pauses the timer, awards any remaining time bonus to the final score, and displays a Victory overlay with final score, total time, and a **Play Again / Restart** button.
  - **Lose State (`LOSE / DETECTED`):** Triggered immediately when the player's sprite intersects an unoccluded enemy vision cone. Pauses movement and timer, flashes the detecting vision cone red, and displays a Detected/Mission Failed overlay with a **Retry Level / Restart** button (or `R` key) to reset the current level.
- **HUD & State Tracking:**
  - **Score:** Tracks points earned for activating terminals (e.g., `+500` per terminal) and time-bonus points on level completion, persisted across Level 1 and Level 2.
  - **Timer:** Tracks elapsed time (`MM:SS.ms` or seconds) per level and total run time; pauses on `DETECTED` / `VICTORY` states.
  - **Terminals Counter:** Live indicator (`0/2`, `1/2`, `2/2`) synced with terminal activation state.
  - **Level Indicator:** Displays current level (`Level 1 / 2` or `Level 2 / 2`).
  - **Restart Button:** Accessible in the HUD (e.g., top-right UI button and/or `R` key shortcut) to immediately reset the current level (or full run) without reloading the page.
