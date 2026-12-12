// render.js — canvas drawing of the sunny flower garden: pale paths,
// green hedge walls dotted with flowers, golden trail, pollen stars,
// checkpoint flowers, the labelled hive exit, and the big striped bee.
import { cellKey } from './maze.js';

export const MAZE_BOX = { x: 14, y: 156, w: 902, h: 620 };
export const MAP_BOX = { x: 950, y: 210, w: 300, h: 300 };

export function mazeGeometry(state) {
  const cell = Math.min(MAZE_BOX.w / state.cols, MAZE_BOX.h / state.rows);
  const w = cell * state.cols;
  const h = cell * state.rows;
  return { cell, ox: MAZE_BOX.x + (MAZE_BOX.w - w) / 2, oy: MAZE_BOX.y + (MAZE_BOX.h - h) / 2, w, h };
}

const FLOWER_COLORS = ['#ef5350', '#ab47bc', '#42a5f5', '#ffee58', '#ff7043', '#ec407a', '#ffffff'];

// Stable per-cell decoration hash so flowers don't shimmer between frames.
function cellHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 1274126177) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return (h % 1000) / 1000;
}

export function drawGarden(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, '#cdeffd');
  sky.addColorStop(0.55, '#eefbd9');
  sky.addColorStop(1, '#fff3c4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 800);
  drawSunAndClouds(ctx, state.elapsed);
  const g = mazeGeometry(state);
  drawGardenPaths(ctx, state, g);
  drawGoldenTrail(ctx, state, g);
  drawHedgeWalls(ctx, state, g);
  drawPollenStars(ctx, state, g);
  drawCheckpointFlowers(ctx, state, g);
  drawHiveExit(ctx, state, g);
  drawBee(ctx, state, g);
}

function drawSunAndClouds(ctx, elapsed) {
  ctx.beginPath();
  ctx.arc(1218, 52, 30, 0, Math.PI * 2);
  ctx.fillStyle = '#ffeb3b';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#f9a825';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 3; i++) {
    const cx = ((i * 430 + elapsed * 9) % 1400) - 60;
    const cy = 30 + i * 8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 4, 38, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Checkerboard of pale sandy paths and light grass, speckled with petals.
function drawGardenPaths(ctx, state, g) {
  ctx.fillStyle = '#2e6b1e';
  ctx.fillRect(g.ox - 8, g.oy - 8, g.w + 16, g.h + 16);
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#fdf6d8' : '#eef7cf';
      ctx.fillRect(g.ox + x * g.cell, g.oy + y * g.cell, g.cell, g.cell);
      if (cellHash(x, y, 7) > 0.72) {
        ctx.beginPath();
        ctx.arc(g.ox + (x + 0.25 + cellHash(x, y, 8) * 0.5) * g.cell,
          g.oy + (y + 0.25 + cellHash(x, y, 9) * 0.5) * g.cell, Math.max(2, g.cell * 0.07), 0, Math.PI * 2);
        ctx.fillStyle = FLOWER_COLORS[Math.floor(cellHash(x, y, 10) * FLOWER_COLORS.length)];
        ctx.fill();
      }
    }
  }
}

// The golden trail: every cell the bee has flown through glows amber.
function drawGoldenTrail(ctx, state, g) {
  for (const key of state.trail) {
    const [x, y] = key.split(',').map(Number);
    ctx.fillStyle = 'rgba(255, 193, 7, 0.55)';
    ctx.beginPath();
    ctx.roundRect(g.ox + x * g.cell + 3, g.oy + y * g.cell + 3, g.cell - 6, g.cell - 6, 8);
    ctx.fill();
  }
  const next = state.bee.queue[state.bee.queue.length - 1];
  if (next && state.bee.queue.length > 1) {
    ctx.strokeStyle = '#e65100';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(g.ox + (state.bee.drawX + 0.5) * g.cell, g.oy + (state.bee.drawY + 0.5) * g.cell);
    for (const step of state.bee.queue) {
      ctx.lineTo(g.ox + (step.x + 0.5) * g.cell, g.oy + (step.y + 0.5) * g.cell);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStar(ctx, cx, cy, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.48;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = '#6d4c00';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#fff8e1';
  ctx.fill();
}

// Pollen: big pulsing golden stars, impossible to miss at thumbnail size.
function drawPollenStars(ctx, state, g) {
  for (const p of state.pollen) {
    if (p.taken) continue;
    const cx = g.ox + (p.x + 0.5) * g.cell;
    const cy = g.oy + (p.y + 0.5) * g.cell;
    const pulse = 1 + Math.sin(state.elapsed * 4 + p.x + p.y) * 0.1;
    ctx.beginPath();
    ctx.arc(cx, cy, g.cell * 0.45 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 193, 7, 0.55)';
    ctx.fill();
    drawStar(ctx, cx, cy, g.cell * 0.4 * pulse, '#ffab00');
  }
}

// Keep an icon centre far enough inside the maze frame that the whole
// icon (plus its glow) stays visible, even in a corner cell.
function insetCentre(g, cx, cy, margin) {
  return {
    x: Math.min(Math.max(cx, g.ox + margin), g.ox + g.w - margin),
    y: Math.min(Math.max(cy, g.oy + margin), g.oy + g.h - margin),
  };
}

// Checkpoint flowers: oversized pink blooms with a readable label chip.
function drawCheckpointFlowers(ctx, state, g) {
  for (const cp of state.checkpoints) {
    // Petals reach ~0.54 cell from the centre; inset edge blooms so no
    // petal is clipped by the maze frame.
    const c = insetCentre(g, g.ox + (cp.x + 0.5) * g.cell,
      g.oy + (cp.y + 0.5) * g.cell, g.cell * 0.56);
    const cx = c.x;
    const cy = c.y;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + state.elapsed * 0.4;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * g.cell * 0.3, cy + Math.sin(a) * g.cell * 0.3,
        g.cell * 0.24, g.cell * 0.15, a, 0, Math.PI * 2);
      ctx.fillStyle = cp.lit ? '#e91e63' : '#f8bbd0';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#880e4f';
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, g.cell * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffeb3b';
    ctx.fill();
    ctx.strokeStyle = '#880e4f';
    ctx.stroke();
    // Label above the bloom, or below it when the bloom hugs the top
    // edge, so the chip is never clipped by the frame on any side. When
    // the bee stands on the bloom, lift the chip clear of its body.
    const beeHere = Math.abs(state.bee.drawX - cp.x) < 0.6
      && Math.abs(state.bee.drawY - cp.y) < 0.6;
    const labelY = cy - g.cell * 0.72 < g.oy + 18
      ? cy + g.cell * 0.78
      : cy - g.cell * 0.72 - (beeHere ? 30 : 0);
    labelChip(ctx, cp.lit ? '⚑ CHECKPOINT ✓' : '⚑ CHECKPOINT', cx, labelY, '#880e4f', g);
  }
}

// The hive exit: striped dome with door, lock state, and a bold label.
function drawHiveExit(ctx, state, g) {
  const open = state.pollenCount >= state.pollenTarget;
  const r = g.cell * 0.58;
  // The hive sits in the far corner cell; inset the dome (glow included)
  // so it is drawn whole inside the maze frame instead of being sliced
  // by the right/top hedge border.
  const c = insetCentre(g, g.ox + (state.hive.x + 0.5) * g.cell,
    g.oy + (state.hive.y + 0.5) * g.cell, r + 9);
  const cx = c.x;
  const cy = c.y;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 6 + Math.sin(state.elapsed * 3) * 2, 0, Math.PI * 2);
  ctx.fillStyle = open ? 'rgba(105, 240, 174, 0.55)' : 'rgba(255, 138, 101, 0.4)';
  ctx.fill();
  const bands = ['#ffb300', '#ff8f00', '#ffb300', '#ff8f00', '#ffb300'];
  bands.forEach((color, i) => {
    const t = i / bands.length;
    const wHalf = r * Math.sqrt(Math.max(0.05, 1 - Math.pow(t * 1.6 - 0.8, 2)));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(cx - wHalf, cy - r + t * r * 1.7, wHalf * 2, r * 0.42, 8);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#6d4c00';
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.42, r * 0.34, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = open ? '#1b5e20' : '#4e342e';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#6d4c00';
  ctx.stroke();
  // Label below the dome when the hive hugs the top edge (the usual
  // corner spot), above it otherwise — never overlapping the dome and
  // never clipped by the frame.
  const labelY = cy - r - 18 < g.oy + 18 ? cy + r + 24 : cy - r - 18;
  labelChip(ctx, open ? '🏠 HIVE EXIT — OPEN!' : '🔒 HIVE EXIT ' + state.pollenCount + '/' + state.pollenTarget,
    cx, labelY, open ? '#1b5e20' : '#bf360c', g);
}

// White label chip clamped fully inside the actual maze frame (all four
// sides), so CHECKPOINT / HIVE EXIT / YOU text is never cut off at an edge.
function labelChip(ctx, text, cx, cy, color, g) {
  const box = g || MAZE_BOX;
  const left = g ? g.ox : MAZE_BOX.x;
  const top = g ? g.oy : MAZE_BOX.y;
  cy = Math.min(Math.max(cy, top + 16), top + box.h - 16);
  ctx.font = '800 17px Arial, "Trebuchet MS", sans-serif';
  const w = ctx.measureText(text).width + 18;
  const x = Math.min(Math.max(cx - w / 2, left + 2), left + box.w - w - 2);
  ctx.beginPath();
  ctx.roundRect(x, cy - 14, w, 28, 9);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x + w / 2, cy + 1);
}

// Hedge walls: thick green rounded strokes with flower dots along them.
function drawHedgeWalls(ctx, state, g) {
  ctx.lineCap = 'round';
  const segments = [];
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      const cell = state.cells[y * state.cols + x];
      const px = g.ox + x * g.cell;
      const py = g.oy + y * g.cell;
      if (cell.walls.n) segments.push([px, py, px + g.cell, py, x, y, 1]);
      if (cell.walls.w) segments.push([px, py, px, py + g.cell, x, y, 2]);
      if (y === state.rows - 1 && cell.walls.s) segments.push([px, py + g.cell, px + g.cell, py + g.cell, x, y, 3]);
      if (x === state.cols - 1 && cell.walls.e) segments.push([px + g.cell, py, px + g.cell, py + g.cell, x, y, 4]);
    }
  }
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? '#2e7d32' : '#43a047';
    ctx.lineWidth = pass === 0 ? Math.max(9, g.cell * 0.3) : Math.max(5, g.cell * 0.17);
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
    ctx.stroke();
  }
  for (const [x1, y1, x2, y2, cx, cy, salt] of segments) {
    if (cellHash(cx, cy, salt * 13) > 0.45) {
      const t = 0.2 + cellHash(cx, cy, salt * 17) * 0.6;
      ctx.beginPath();
      ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, Math.max(2.6, g.cell * 0.1), 0, Math.PI * 2);
      ctx.fillStyle = FLOWER_COLORS[Math.floor(cellHash(cx, cy, salt * 19) * FLOWER_COLORS.length)];
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#1b5e20';
      ctx.stroke();
    }
  }
}

// The bee: big yellow body, black stripes, flapping translucent wings.
function drawBee(ctx, state, g) {
  const bee = state.bee;
  // ~1.4x the original body so the player reads instantly, even at
  // thumbnail size; the centre is inset at the maze edges so the bigger
  // bee is never sliced by the frame.
  const r = g.cell * 0.78;
  const c = insetCentre(g, g.ox + (bee.drawX + 0.5) * g.cell,
    g.oy + (bee.drawY + 0.5) * g.cell + Math.sin(state.elapsed * 6) * 2, r * 0.92);
  const cx = c.x;
  const cy = c.y;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.95, r * 0.8, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(46, 107, 30, 0.3)';
  ctx.fill();
  const flap = Math.sin(bee.wingPhase) * 0.55;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + side * r * 0.18, cy - r * 0.78);
    ctx.rotate(side * (0.55 + flap));
    ctx.beginPath();
    // Wings kept a touch tighter than the body scale so the bigger bee
    // does not blanket the surrounding hedge walls.
    ctx.ellipse(side * r * 0.62, 0, r * 0.74, r * 0.33, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(144, 202, 249, 0.92)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1565c0';
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(bee.facing, 1);
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffeb3b';
  ctx.fill();
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = '#212121';
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = '#212121';
  ctx.fillRect(-r * 0.45, -r, r * 0.34, r * 2);
  ctx.fillRect(r * 0.18, -r, r * 0.34, r * 2);
  ctx.restore();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(bee.facing, 1);
  ctx.beginPath();
  ctx.arc(r * 0.72, -r * 0.18, r * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = '#212121';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(r * 0.78, -r * 0.26, r * 0.06, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(r * 0.62, r * 0.18, r * 0.24, 0.15 * Math.PI, 0.75 * Math.PI);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#212121';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(-r * 1.22, r * 0.12);
  ctx.lineTo(-r, r * 0.3);
  ctx.closePath();
  ctx.fillStyle = '#212121';
  ctx.fill();
  ctx.restore();
  // YOU chip above the bee, below it at the top edge, and stacked one
  // chip higher when the bee stands on a checkpoint so the two labels
  // never cover each other.
  const onCheckpoint = state.checkpoints.some(
    (cp) => Math.abs(cp.x - bee.drawX) < 0.6 && Math.abs(cp.y - bee.drawY) < 0.6);
  let labelY = cy - r - 20 - (onCheckpoint ? 60 : 0);
  if (labelY < g.oy + 18) labelY = cy + r + 24;
  labelChip(ctx, '🐝 YOU', cx, labelY, '#e65100', g);
}

export function cellAtPixel(state, px, py) {
  const g = mazeGeometry(state);
  const x = Math.floor((px - g.ox) / g.cell);
  const y = Math.floor((py - g.oy) / g.cell);
  if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) return null;
  return { x, y, key: cellKey(x, y) };
}
