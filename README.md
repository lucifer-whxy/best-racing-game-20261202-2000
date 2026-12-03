# Sunset Ridge Grand Prix

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/lucifer-whxy/best-racing-game-20261202-2000/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/lucifer-whxy/best-racing-game-20261202-2000/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A top-down 2D racing game: three laps of the Sunset Ridge circuit against
three rivals — Mara, Juno and Kito — over a hairpin, an S-curve climb and a
long start/finish straight. Static files only; open `game/index.html` in a
desktop browser and it plays with no network request.

## How to play

- **W / ↑** accelerate, **S / ↓** brake and reverse, **A D / ← →** steer,
  **P / Esc** pause. The on-screen buttons (Start, Pause, Resume, Race
  Again) are clickable too.
- Brake early for the hairpin: hard cornering at speed scrubs speed off,
  and the grass runoff slows you down. The checkered line ends lap 3.
- The HUD shows your lap (1/3), race position (P1–P4), speed in km/h,
  race time, last and best lap times, and a live minimap.

## What is in the repo

- `game/` — the game: `index.html` plus ES modules under `src/` (one clear
  job each: `track.js` builds the circuit, `car.js` the physics, `opponents.js`
  the rival AI, `race.js` laps and results, `render.js` all drawing,
  `input.js`, `audio.js`, `shots.js` for staged screenshots).
- `screenshots/` — four real renders of the game in a browser.
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `/output/dossier.json` (run: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`).
- `LICENSE` — MIT.
