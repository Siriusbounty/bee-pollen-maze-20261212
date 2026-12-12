# 🐝 Bee Pollen Maze

![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/Siriusbounty/bee-pollen-maze-20261212/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/Siriusbounty/bee-pollen-maze-20261212/reward.svg)

Entry for the make.fun bounty [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) on [make.fun](https://make.fun).

A bright, sunny hedge-garden maze. You are the bee: fly the flower-lined
hedge maze, gather golden pollen stars, light checkpoint flowers to fill
in the garden map and gain time, then reach the labelled **HIVE EXIT**
before sunset.

## How to play

- **WASD / Arrow keys** — fly one garden cell (smooth animated flight)
- **Click a cell** — the bee pathfinds there along open hedge gaps
- **Collect 12 pollen** (level 1) to unlock the hive exit; extra pollen
  still scores
- **Checkpoint flowers** — +15 seconds each, and they reveal a wide
  patch of the filling minimap
- **Golden trail** — every cell you have flown through glows amber, and
  the minimap fills in as you explore (fog of war)
- **Timer, moves, score** are counted in the big HUD; finishing with
  time to spare earns up to 3 stars
- **R** restart · **P** pause · **M** mute · 3 levels, each a bigger
  garden with a higher pollen target
- Synthesized WebAudio buzz, pickup chirps, checkpoint chimes, and a
  win fanfare — no audio files

## Run it

Static files, no build step, no network requests. Serve `game/` with any
static server, or open `game/index.html` in desktop Chrome.

Deterministic screenshot staging is built in:
`game/index.html?shot=play&seed=7` (also `start`, `checkpoint`, `win`).

## Source layout

- `game/src/maze.js` — seeded recursive-backtracker hedge maze, opened
  loops, BFS pathfinding, pollen/checkpoint/hive placement
- `game/src/bee.js` — bee flight queue, golden trail, fog-of-war reveal,
  pickup and hive-arrival rules
- `game/src/render.js` — canvas garden: paths, flower hedges, pollen
  stars, checkpoint blooms, hive dome, striped bee
- `game/src/hud.js` — big counters, objective banner, filling minimap,
  buttons, start/win/pause overlays
- `game/src/main.js` — level setup, input, countdown, sounds, main loop
- `main.ts` — copies `game/` + `screenshots/` to the output directory
  and writes `dossier.json` via `vendor/makefun-game.ts`

## Hand-in check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/game/`, `out/screenshots/`, and `out/dossier.json`.
Screenshots in `screenshots/` are real headless-Chrome renders of the
game's own `?shot=` staging states (cover first: mid-run gameplay with
pollen, checkpoint, golden trail, filling minimap, timer, and moves).
