// hud.js — big thumbnail-readable HUD: pollen / time / moves / checkpoint
// counters, the objective banner, the filling minimap, and overlay panels.

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function roundedPanel(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.lineWidth = 4; ctx.strokeStyle = stroke; ctx.stroke(); }
}

function bigLabel(ctx, text, x, y, size, color, align) {
  ctx.font = '800 ' + size + 'px Arial, "Trebuchet MS", sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size / 14);
  ctx.strokeStyle = '#274d16';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// Top strip: four chunky counters that stay legible at 256px wide.
export function drawHudCounters(ctx, state) {
  roundedPanel(ctx, 14, 10, 1252, 84, 16, '#fff8dc', '#2e6b1e');
  const items = [
    { icon: '✿', label: 'POLLEN', value: state.pollenCount + '/' + state.pollenTarget, color: '#b8860b' },
    { icon: '◷', label: 'TIME', value: formatClock(state.timeLeft), color: state.timeLeft < 20 ? '#d32f2f' : '#1565c0' },
    { icon: '➤', label: 'MOVES', value: String(state.moves), color: '#6a1b9a' },
    { icon: '⚑', label: 'CHECKPOINT', value: state.checkpointCount + '/' + state.checkpoints.length, color: '#c2185b' },
    { icon: '★', label: 'SCORE', value: String(state.score), color: '#e65100' },
  ];
  items.forEach((item, i) => {
    const x = 36 + i * 252;
    bigLabel(ctx, item.icon + ' ' + item.label, x, 34, 21, item.color);
    bigLabel(ctx, item.value, x, 70, 38, '#1b3a0e');
  });
}

// Objective banner under the counters: what to do next, always visible.
export function drawObjectiveBanner(ctx, state) {
  const open = state.pollenCount >= state.pollenTarget;
  const text = state.banner && state.elapsed < state.bannerUntil
    ? state.banner
    : open
      ? '★ HIVE EXIT OPEN — fly to the hive! ★'
      : 'Collect ' + state.pollenTarget + ' pollen, then reach the HIVE EXIT';
  roundedPanel(ctx, 14, 102, 902, 44, 12, open ? '#ffe082' : '#e8f9d8', '#2e6b1e');
  bigLabel(ctx, text, 465, 125, 27, '#1b3a0e', 'center');
  bigLabel(ctx, 'LEVEL ' + state.level, 1010, 125, 27, '#274d16', 'center');
}

// Minimap that fills in as the bee explores: fog cells stay pale, explored
// cells show hedges, golden trail, pollen dots, hive, and the bee.
export function drawFillingMinimap(ctx, state, box) {
  roundedPanel(ctx, box.x - 10, box.y - 46, box.w + 20, box.h + 92, 16, '#fff8dc', '#2e6b1e');
  bigLabel(ctx, 'GARDEN MAP', box.x + box.w / 2, box.y - 22, 26, '#274d16', 'center');
  const cw = box.w / state.cols;
  const ch = box.h / state.rows;
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      const key = x + ',' + y;
      const seen = state.explored.has(key);
      ctx.fillStyle = !seen ? '#d7e8c8' : state.trail.has(key) ? '#ffd54f' : '#fdf6d8';
      ctx.fillRect(box.x + x * cw, box.y + y * ch, cw, ch);
      if (seen) drawMinimapHedges(ctx, state, x, y, box.x + x * cw, box.y + y * ch, cw, ch);
    }
  }
  for (const p of state.pollen) {
    if (!p.taken && state.explored.has(p.x + ',' + p.y)) {
      dot(ctx, box.x + (p.x + 0.5) * cw, box.y + (p.y + 0.5) * ch, Math.max(3, cw * 0.22), '#f9a825');
    }
  }
  for (const cp of state.checkpoints) {
    dot(ctx, box.x + (cp.x + 0.5) * cw, box.y + (cp.y + 0.5) * ch, Math.max(4, cw * 0.3), cp.lit ? '#e91e63' : '#f48fb1');
  }
  // Hive marker is always on the map: the goal worth finding. Inset it
  // from the map edge so the dot and its HIVE label stay whole in the
  // corner instead of being sliced by the panel border.
  const hx = Math.min(box.x + (state.hive.x + 0.5) * cw, box.x + box.w - 9);
  const hy = Math.max(box.y + (state.hive.y + 0.5) * ch, box.y + 9);
  dot(ctx, hx, hy, Math.max(6, cw * 0.42), '#ff8f00');
  bigLabel(ctx, 'HIVE', Math.min(hx - 30, box.x + box.w - 30), Math.max(hy - 14, box.y + 12), 17, '#e65100', 'center');
  dot(ctx, box.x + (state.bee.drawX + 0.5) * cw, box.y + (state.bee.drawY + 0.5) * ch,
    Math.max(5, cw * 0.36), '#212121');
  dot(ctx, box.x + (state.bee.drawX + 0.5) * cw, box.y + (state.bee.drawY + 0.5) * ch,
    Math.max(3, cw * 0.2), '#ffeb3b');
  const pct = Math.round((state.explored.size / (state.cols * state.rows)) * 100);
  bigLabel(ctx, 'MAP ' + pct + '% EXPLORED', box.x + box.w / 2, box.y + box.h + 26, 22, '#274d16', 'center');
}

function drawMinimapHedges(ctx, state, x, y, px, py, cw, ch) {
  const cell = state.cells[y * state.cols + x];
  ctx.strokeStyle = '#43a047';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (cell.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cw, py); }
  if (cell.walls.s) { ctx.moveTo(px, py + ch); ctx.lineTo(px + cw, py + ch); }
  if (cell.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + ch); }
  if (cell.walls.e) { ctx.moveTo(px + cw, py); ctx.lineTo(px + cw, py + ch); }
  ctx.stroke();
}

function dot(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#274d16';
  ctx.stroke();
}

// Clickable garden buttons (also drawn so screenshots show the controls).
export function drawGardenButtons(ctx, state) {
  const labels = state.phase === 'win'
    ? ['NEXT LEVEL ▶', 'RESTART (R)']
    : state.phase === 'start'
      ? ['START FLYING ▶', 'LEVEL ' + state.level]
      : ['RESTART (R)', state.paused ? 'RESUME (P)' : 'PAUSE (P)'];
  state.buttons = labels.map((label, i) => {
    const b = { label, x: 950, y: 560 + i * 76, w: 300, h: 62, action: i === 0 ? 'primary' : 'secondary' };
    roundedPanel(ctx, b.x, b.y, b.w, b.h, 16, i === 0 ? '#ffb300' : '#c5e1a5', '#2e6b1e');
    bigLabel(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, 27, '#1b3a0e', 'center');
    return b;
  });
}

export function drawStartOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(255, 248, 220, 0.88)';
  ctx.fillRect(14, 156, 902, 620);
  bigLabel(ctx, '🐝 BEE POLLEN MAZE', 465, 250, 64, '#e65100', 'center');
  bigLabel(ctx, 'Fly the bee through the sunny hedge garden!', 465, 318, 30, '#274d16', 'center');
  const lines = [
    '✿ Collect ' + state.pollenTarget + ' golden pollen to open the HIVE EXIT',
    '⚑ Light CHECKPOINT flowers: +15s and the map fills in',
    '➤ Golden trail marks where you have flown',
    'WASD / Arrows fly · Click a cell to pathfind · R restart · P pause',
  ];
  lines.forEach((line, i) => bigLabel(ctx, line, 465, 386 + i * 52, 27, '#1b3a0e', 'center'));
  bigLabel(ctx, 'Press ENTER or click START FLYING', 465, 640, 30, '#c2185b', 'center');
}

export function drawWinOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(255, 248, 220, 0.9)';
  ctx.fillRect(14, 156, 902, 620);
  bigLabel(ctx, '🏠 HIVE SWEET HIVE!', 465, 262, 58, '#e65100', 'center');
  bigLabel(ctx, '★'.repeat(state.stars) + '☆'.repeat(3 - state.stars), 465, 340, 64, '#f9a825', 'center');
  const rows = [
    'POLLEN  ' + state.pollenCount + '/' + state.pollenTarget,
    'TIME LEFT  ' + formatClock(state.timeLeft),
    'MOVES  ' + state.moves + '    CHECKPOINTS  ' + state.checkpointCount + '/' + state.checkpoints.length,
    'SCORE  ' + state.score,
  ];
  rows.forEach((row, i) => bigLabel(ctx, row, 465, 430 + i * 56, 34, '#1b3a0e', 'center'));
  bigLabel(ctx, 'Click NEXT LEVEL or press ENTER', 465, 690, 28, '#c2185b', 'center');
}

export function drawPausedOverlay(ctx) {
  ctx.fillStyle = 'rgba(39, 77, 22, 0.45)';
  ctx.fillRect(14, 156, 902, 620);
  bigLabel(ctx, '⏸ PAUSED', 465, 440, 64, '#ffffff', 'center');
  bigLabel(ctx, 'Press P to keep flying', 465, 510, 30, '#ffffff', 'center');
}

export function drawTimeoutOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(255, 248, 220, 0.9)';
  ctx.fillRect(14, 156, 902, 620);
  bigLabel(ctx, '🌇 SUNSET! TIME UP', 465, 330, 56, '#c62828', 'center');
  bigLabel(ctx, 'Pollen ' + state.pollenCount + '/' + state.pollenTarget +
    ' · Moves ' + state.moves + ' · Score ' + state.score, 465, 420, 34, '#1b3a0e', 'center');
  bigLabel(ctx, 'Press R or click RESTART to try again', 465, 500, 30, '#c2185b', 'center');
}
