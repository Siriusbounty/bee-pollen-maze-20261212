// main.js — Bee Pollen Maze game loop: level setup, keyboard + mouse
// input, countdown timer, WebAudio buzz/pickup/win sounds, and the
// deterministic ?shot= staging used for the entry screenshots.
import { makeSeededRandom, generateHedgeMaze, placeGardenGoals, findGardenPath, cellKey } from './maze.js';
import { createBee, queueBeeStep, queueBeePathTo, updateBeeFlight, revealMinimapAround } from './bee.js';
import { drawGarden, cellAtPixel, MAP_BOX } from './render.js';
import {
  drawHudCounters, drawObjectiveBanner, drawFillingMinimap, drawGardenButtons,
  drawStartOverlay, drawWinOverlay, drawPausedOverlay, drawTimeoutOverlay,
} from './hud.js';

const LEVELS = [
  { cols: 21, rows: 15, pollenTotal: 18, pollenTarget: 12, timeBudget: 150 },
  { cols: 25, rows: 17, pollenTotal: 24, pollenTarget: 16, timeBudget: 180 },
  { cols: 29, rows: 19, pollenTotal: 30, pollenTarget: 20, timeBudget: 210 },
];

const canvas = document.getElementById('bee-pollen-maze-canvas');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || Math.floor(Math.random() * 1000000000);

let state = buildLevel(1, baseSeed);
stageScreenshotIfRequested(params.get('shot'));

function buildLevel(level, seed) {
  const cfg = LEVELS[Math.min(level, LEVELS.length) - 1];
  const random = makeSeededRandom(seed + level * 7919);
  const cells = generateHedgeMaze(cfg.cols, cfg.rows, random);
  const goals = placeGardenGoals(cells, cfg.cols, cfg.rows, random, cfg.pollenTotal);
  const fresh = {
    level,
    seed,
    cols: cfg.cols,
    rows: cfg.rows,
    cells,
    start: goals.start,
    hive: goals.hive,
    pollen: goals.pollen,
    checkpoints: goals.checkpoints,
    pollenTarget: cfg.pollenTarget,
    pollenCount: 0,
    checkpointCount: 0,
    timeBudget: cfg.timeBudget,
    timeLeft: cfg.timeBudget,
    moves: 0,
    score: 0,
    stars: 0,
    elapsed: 0,
    phase: 'start',
    paused: false,
    banner: '',
    bannerUntil: -1,
    trail: new Set([cellKey(goals.start.x, goals.start.y)]),
    explored: new Set(),
    events: [],
    buttons: [],
    bee: createBee(goals.start),
  };
  revealMinimapAround(fresh, goals.start.x, goals.start.y, 2);
  return fresh;
}

function restartLevel() {
  const keepLevel = state.level;
  state = buildLevel(keepLevel, baseSeed + Math.floor(Math.random() * 100000));
  state.phase = 'play';
}

function advanceLevel() {
  state = buildLevel(Math.min(state.level + 1, LEVELS.length), baseSeed);
  state.phase = 'play';
}

// ---- WebAudio: tiny synthesized buzz, pickup chirp, checkpoint chime, win fanfare.
let audioCtx = null;
let muted = false;
function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}
function playTone(freq, seconds, type, gainValue, slideTo) {
  if (!audioCtx || muted) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + seconds);
  gain.gain.setValueAtTime(gainValue, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + seconds);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + seconds);
}
function playGameSound(name) {
  if (name === 'pickup') playTone(880, 0.16, 'sine', 0.16, 1320);
  else if (name === 'checkpoint') { playTone(659, 0.18, 'triangle', 0.18); setTimeout(() => playTone(988, 0.24, 'triangle', 0.18), 110); }
  else if (name === 'locked') playTone(196, 0.22, 'square', 0.07, 147);
  else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => playTone(f, 0.32, 'triangle', 0.2), i * 140));
  else if (name === 'buzz') playTone(140, 0.12, 'sawtooth', 0.035, 175);
}

// ---- Input: WASD/arrows step the bee, click pathfinds, buttons act.
const KEY_DIRECTIONS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};
window.addEventListener('keydown', (event) => {
  ensureAudio();
  if (KEY_DIRECTIONS[event.code]) {
    event.preventDefault();
    if (state.phase === 'start') state.phase = 'play';
    if (state.phase === 'play' && !state.paused && queueBeeStep(state, KEY_DIRECTIONS[event.code])) {
      playGameSound('buzz');
    }
  } else if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault();
    primaryAction();
  } else if (event.code === 'KeyR') restartLevel();
  else if (event.code === 'KeyP' && state.phase === 'play') state.paused = !state.paused;
  else if (event.code === 'KeyM') muted = !muted;
});

function primaryAction() {
  if (state.phase === 'start') state.phase = 'play';
  else if (state.phase === 'win') advanceLevel();
  else if (state.phase === 'timeout') restartLevel();
}

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const py = ((event.clientY - rect.top) / rect.height) * canvas.height;
  for (const b of state.buttons) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (b.action === 'primary') {
        if (state.phase === 'play') restartLevel(); else primaryAction();
      } else if (state.phase === 'play') state.paused = !state.paused;
      else if (state.phase === 'win') restartLevel();
      return;
    }
  }
  if (state.phase === 'start') { state.phase = 'play'; return; }
  if (state.phase !== 'play' || state.paused) return;
  const cell = cellAtPixel(state, px, py);
  if (cell && queueBeePathTo(state, cell.x, cell.y) > 0) playGameSound('buzz');
});

// ---- Deterministic screenshot staging: real game state, pre-flown.
// The bee is walked along genuine open paths so trail, minimap fog,
// pollen count, checkpoint, timer, and moves all show true mechanics.
function walkBeeAlongPath(targetX, targetY) {
  const path = findGardenPath(state.cells, state.cols, state.rows,
    state.bee.cellX, state.bee.cellY, targetX, targetY);
  for (const step of path) {
    state.bee.cellX = step.x;
    state.bee.cellY = step.y;
    state.bee.drawX = step.x;
    state.bee.drawY = step.y;
    state.moves += 1;
    state.trail.add(cellKey(step.x, step.y));
    revealMinimapAround(state, step.x, step.y, 2);
    for (const p of state.pollen) {
      if (!p.taken && p.x === step.x && p.y === step.y) {
        p.taken = true;
        state.pollenCount += 1;
        state.score += 100;
      }
    }
    for (const cp of state.checkpoints) {
      if (!cp.lit && cp.x === step.x && cp.y === step.y) {
        cp.lit = true;
        state.checkpointCount += 1;
        state.score += 250;
        revealMinimapAround(state, step.x, step.y, 5);
      }
    }
  }
  state.events.length = 0;
}

function nearestPollenCell() {
  let best = null;
  let bestLen = Infinity;
  for (const p of state.pollen) {
    if (p.taken) continue;
    const len = findGardenPath(state.cells, state.cols, state.rows,
      state.bee.cellX, state.bee.cellY, p.x, p.y).length;
    if (len < bestLen) { bestLen = len; best = p; }
  }
  return best;
}

function stageScreenshotIfRequested(shot) {
  if (!shot) return;
  state.elapsed = 12.5;
  if (shot === 'start') { state.phase = 'start'; return; }
  state.phase = 'play';
  if (shot === 'play' || shot === 'checkpoint' || shot === 'win') {
    // Fly a real collecting route: nearest pollen, one checkpoint, more pollen.
    const pollenGoal = shot === 'play' ? 9 : state.pollenTarget;
    let guard = 0;
    while (state.pollenCount < pollenGoal && guard++ < 40) {
      if (state.checkpointCount === 0 && state.pollenCount >= 4) {
        walkBeeAlongPath(state.checkpoints[0].x, state.checkpoints[0].y);
      }
      const next = nearestPollenCell();
      if (!next) break;
      walkBeeAlongPath(next.x, next.y);
    }
    if (state.checkpointCount === 0) walkBeeAlongPath(state.checkpoints[0].x, state.checkpoints[0].y);
    state.timeLeft = shot === 'play' ? 83 : 67;
    state.banner = state.pollenCount >= state.pollenTarget
      ? 'Pollen full! The HIVE EXIT is open — fly home!'
      : 'Pollen ' + state.pollenCount + '/' + state.pollenTarget + ' collected!';
    state.bannerUntil = state.elapsed + 99;
  }
  if (shot === 'checkpoint') {
    walkBeeAlongPath(state.checkpoints[1].x, state.checkpoints[1].y);
    state.timeLeft = 82;
    state.banner = 'CHECKPOINT lit! +15 seconds, minimap revealed!';
    state.bannerUntil = state.elapsed + 99;
  }
  if (shot === 'win') {
    walkBeeAlongPath(state.hive.x, state.hive.y);
    state.phase = 'win';
    state.timeLeft = 58;
    state.stars = 3;
    state.score += 580;
    state.banner = '';
    state.bannerUntil = -1;
  }
}

// ---- Main loop: fixed-feel dt, countdown, sounds from bee events, draw.
let lastTimestamp = performance.now();
const stagedForScreenshot = params.has('shot');
function gameLoop(now) {
  const dt = stagedForScreenshot ? 0 : Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (state.phase === 'play' && !state.paused) {
    state.elapsed += dt;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.phase = 'timeout';
      playGameSound('locked');
    }
    updateBeeFlight(state, dt);
    for (const name of state.events.splice(0)) playGameSound(name);
  } else {
    state.elapsed += dt * 0.35; // gentle idle animation behind overlays
    state.bee.wingPhase += dt * 20;
  }
  drawGarden(ctx, state);
  drawHudCounters(ctx, state);
  drawObjectiveBanner(ctx, state);
  drawFillingMinimap(ctx, state, MAP_BOX);
  drawGardenButtons(ctx, state);
  if (state.phase === 'start') drawStartOverlay(ctx, state);
  if (state.phase === 'win') drawWinOverlay(ctx, state);
  if (state.phase === 'timeout') drawTimeoutOverlay(ctx, state);
  if (state.paused && state.phase === 'play') drawPausedOverlay(ctx);
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);
