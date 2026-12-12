// maze.js — seeded garden maze generation: recursive backtracker hedges,
// a few opened loops, pollen placement, checkpoints, and the hive exit.

// Deterministic PRNG so ?seed=N screenshots and replays match exactly.
export function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function cellKey(x, y) {
  return x + ',' + y;
}

// Carve a perfect maze with the recursive backtracker, then knock down a
// handful of extra hedge walls so the garden has forgiving loops.
export function generateHedgeMaze(cols, rows, random) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const at = (x, y) => cells[y * cols + x];
  const stack = [at(0, rows - 1)];
  stack[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRECTIONS
      .map((d) => ({ d, next: inBounds(current.x + d.dx, current.y + d.dy, cols, rows) ? at(current.x + d.dx, current.y + d.dy) : null }))
      .filter((o) => o.next && !o.next.visited);
    if (options.length === 0) { stack.pop(); continue; }
    const pick = options[Math.floor(random() * options.length)];
    current.walls[pick.d.wall] = false;
    pick.next.walls[pick.d.opposite] = false;
    pick.next.visited = true;
    stack.push(pick.next);
  }
  openGardenLoops(cells, cols, rows, random, Math.floor(cols * rows * 0.07));
  return cells;
}

function inBounds(x, y, cols, rows) {
  return x >= 0 && y >= 0 && x < cols && y < rows;
}

// Remove random interior walls so a wrong turn is a detour, not a dead end.
export function openGardenLoops(cells, cols, rows, random, count) {
  const at = (x, y) => cells[y * cols + x];
  let opened = 0;
  let guard = 0;
  while (opened < count && guard++ < count * 40) {
    const x = Math.floor(random() * cols);
    const y = Math.floor(random() * rows);
    const d = DIRECTIONS[Math.floor(random() * 2)]; // north or east keeps pairs unique
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (!inBounds(nx, ny, cols, rows)) continue;
    if (!at(x, y).walls[d.wall]) continue;
    at(x, y).walls[d.wall] = false;
    at(nx, ny).walls[d.opposite] = false;
    opened++;
  }
}

// Breadth-first distances through open hedge gaps, from one cell.
export function bfsDistances(cells, cols, rows, startX, startY) {
  const dist = new Map([[cellKey(startX, startY), 0]]);
  const queue = [{ x: startX, y: startY }];
  while (queue.length > 0) {
    const cur = queue.shift();
    const cell = cells[cur.y * cols + cur.x];
    for (const d of DIRECTIONS) {
      if (cell.walls[d.wall]) continue;
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (!inBounds(nx, ny, cols, rows) || dist.has(cellKey(nx, ny))) continue;
      dist.set(cellKey(nx, ny), dist.get(cellKey(cur.x, cur.y)) + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// Shortest open path between two cells (used by click-to-fly pathfinding).
export function findGardenPath(cells, cols, rows, fromX, fromY, toX, toY) {
  const prev = new Map([[cellKey(fromX, fromY), null]]);
  const queue = [{ x: fromX, y: fromY }];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === toX && cur.y === toY) break;
    const cell = cells[cur.y * cols + cur.x];
    for (const d of DIRECTIONS) {
      if (cell.walls[d.wall]) continue;
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (!inBounds(nx, ny, cols, rows) || prev.has(cellKey(nx, ny))) continue;
      prev.set(cellKey(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!prev.has(cellKey(toX, toY))) return [];
  const path = [];
  let node = { x: toX, y: toY };
  while (node && !(node.x === fromX && node.y === fromY)) {
    path.unshift(node);
    node = prev.get(cellKey(node.x, node.y));
  }
  return path;
}

// Scatter pollen, two checkpoint flowers, and put the hive at the cell
// farthest (by walking distance) from the bee's start corner.
export function placeGardenGoals(cells, cols, rows, random, pollenTotal) {
  const start = { x: 0, y: rows - 1 };
  const dist = bfsDistances(cells, cols, rows, start.x, start.y);
  let hive = { x: cols - 1, y: 0 };
  let best = -1;
  for (const [key, d] of dist) {
    const [x, y] = key.split(',').map(Number);
    // The hive must also LOOK far from the start corner (top-right half),
    // not merely be a long walk that wraps back beside the bee.
    const manhattan = Math.abs(x - start.x) + Math.abs(y - start.y);
    if (manhattan < (cols + rows) * 0.55) continue;
    const score = d + manhattan * 2;
    if (score > best) { best = score; hive = { x, y }; }
  }
  const candidates = cells
    .filter((c) => !(c.x === start.x && c.y === start.y) && !(c.x === hive.x && c.y === hive.y))
    .filter((c) => (dist.get(cellKey(c.x, c.y)) || 0) >= 4)
    .sort(() => random() - 0.5);
  const pollen = candidates.slice(0, pollenTotal).map((c) => ({ x: c.x, y: c.y, taken: false }));
  const pollenKeys = new Set(pollen.map((p) => cellKey(p.x, p.y)));
  const rest = candidates.filter((c) => !pollenKeys.has(cellKey(c.x, c.y)));
  // Checkpoints sit a good walk apart: one mid-garden, one deep in.
  const byDist = [...rest].sort((a, b) => (dist.get(cellKey(a.x, a.y)) || 0) - (dist.get(cellKey(b.x, b.y)) || 0));
  const checkpoints = [
    byDist[Math.floor(byDist.length * 0.45)],
    byDist[Math.floor(byDist.length * 0.8)],
  ].filter(Boolean).map((c) => ({ x: c.x, y: c.y, lit: false }));
  return { start, hive, pollen, checkpoints };
}
