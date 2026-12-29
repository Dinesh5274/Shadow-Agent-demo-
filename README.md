# Shadow Agent

A single-screen 2D top-down stealth game built with **HTML5 Canvas**, **CSS3**, and **JavaScript**.

## Objective
Avoid enemy vision cones, navigate around guards and moving blockers, **Hold `[E]`** to activate both secure terminals (`T1` & `T2`), and reach the unlocked **EXIT**.

## Levels
- **Level 1 — Training Facility:** Untimed training arena with static cover, 2 predictable guards, safe movement pockets, and on-screen guidance. Completing Level 1 unlocks Level 2.
- **Level 2 — Dynamic Security:** Adds horizontal & vertical moving blockers (acting as both physical obstacles and dynamic cover), 3 faster guards, and a **45-second countdown timer**.

## Features
- **Enemy AI & Vision Cones:** Rotating and waypoint-patrolling guards with smooth turning, waypoint pauses, and raycast-occluded vision cones.
- **Interactive Terminals:** `Hold [E]` prompts with `1.2s` activation progress bars; both `T1` and `T2` must be activated to unlock the `EXIT`.
- **HUD & Audio:** Live Score, Timer, Level, Detection Meter (`DETECT`), `T1`/`T2` statuses, Objective/Exit bar, `Restart (R)`, and independent **Music** / **SFX** Web Audio toggles.
- **Game States:** `MENU`, `PLAYABLE`, `DETECTED`, `COMPLETED`, `GAME_OVER`, and `VICTORY`.

## Controls
- **Move:** `W A S D` or `Arrow Keys`
- **Hack Terminal:** `Hold E`
- **Restart Level:** `R` key or **Restart** button

## Project Files
- `index.html` — Single-screen canvas, HUD, objective bar, and menu overlays
- `style.css` — Dark stealth UI styling
- `script.js` — Game loop, levels, AI, raycast vision cones, collision, and Web Audio synthesizer
- `README.md` — Project documentation

## How to Run
Open `index.html` directly in any modern web browser.
