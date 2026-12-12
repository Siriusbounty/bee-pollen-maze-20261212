// bee.js — the player bee: smooth cell-to-cell flight, the golden trail
// it leaves behind, fog-of-war exploration, and pickup rules.
import { DIRECTIONS, cellKey, findGardenPath } from './maze.js';

export function createBee(start) {
  return {
    cellX: start.x,
    cellY: start.y,
    drawX: start.x,
    drawY: start.y,
    facing: 1,
    wingPhase: 0,
    queue: [],
    moving: false,
  };
}

// Queue one step in a compass direction if the hedge has a gap there.
export function queueBeeStep(state, directionName) {
  const d = DIRECTIONS.find((dir) => dir.name === directionName);
  if (!d) return false;
  const tail = state.bee.queue[state.bee.queue.length - 1] || { x: state.bee.cellX, y: state.bee.cellY };
  const cell = state.cells[tail.y * state.cols + tail.x];
  if (cell.walls[d.wall]) return false;
  const nx = tail.x + d.dx;
  const ny = tail.y + d.dy;
  if (nx < 0 || ny < 0 || nx >= state.cols || ny >= state.rows) return false;
  if (state.bee.queue.length < 24) state.bee.queue.push({ x: nx, y: ny });
  return true;
}

// Click-to-fly: replace the queue with the shortest open path to a cell.
export function queueBeePathTo(state, targetX, targetY) {
  const path = findGardenPath(state.cells, state.cols, state.rows,
    state.bee.cellX, state.bee.cellY, targetX, targetY);
  if (path.length > 0) state.bee.queue = path;
  return path.length;
}

// Advance the bee smoothly toward its next queued cell; entering a cell
// counts a move, paints the golden trail, and reveals nearby minimap fog.
export function updateBeeFlight(state, dtSeconds) {
  const bee = state.bee;
  bee.wingPhase += dtSeconds * 38;
  const target = bee.queue[0];
  bee.moving = Boolean(target);
  if (!target) return;
  const speed = 6.2; // cells per second
  const dx = target.x - bee.drawX;
  const dy = target.y - bee.drawY;
  const dist = Math.hypot(dx, dy);
  const step = speed * dtSeconds;
  if (dx !== 0) bee.facing = dx > 0 ? 1 : -1;
  if (dist <= step || dist === 0) {
    bee.drawX = target.x;
    bee.drawY = target.y;
    bee.cellX = target.x;
    bee.cellY = target.y;
    bee.queue.shift();
    onBeeEnterCell(state, target.x, target.y);
  } else {
    bee.drawX += (dx / dist) * step;
    bee.drawY += (dy / dist) * step;
  }
}

export function onBeeEnterCell(state, x, y) {
  state.moves += 1;
  state.trail.add(cellKey(x, y));
  revealMinimapAround(state, x, y, 2);
  collectPollenAt(state, x, y);
  lightCheckpointAt(state, x, y);
  checkHiveArrival(state, x, y);
}

// Fog of war: cells near the bee (or a lit checkpoint) fill the minimap.
export function revealMinimapAround(state, cx, cy, radius) {
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x >= 0 && y >= 0 && x < state.cols && y < state.rows) {
        state.explored.add(cellKey(x, y));
      }
    }
  }
}

export function collectPollenAt(state, x, y) {
  for (const p of state.pollen) {
    if (!p.taken && p.x === x && p.y === y) {
      p.taken = true;
      state.pollenCount += 1;
      state.score += 100;
      state.banner = state.pollenCount >= state.pollenTarget
        ? 'Pollen full! The HIVE EXIT is open — fly home!'
        : 'Pollen ' + state.pollenCount + '/' + state.pollenTarget + ' collected!';
      state.bannerUntil = state.elapsed + 2.2;
      state.events.push('pickup');
    }
  }
}

export function lightCheckpointAt(state, x, y) {
  for (const cp of state.checkpoints) {
    if (!cp.lit && cp.x === x && cp.y === y) {
      cp.lit = true;
      state.checkpointCount += 1;
      state.timeLeft += 15;
      state.score += 250;
      revealMinimapAround(state, x, y, 5);
      state.banner = 'CHECKPOINT lit! +15 seconds, minimap revealed!';
      state.bannerUntil = state.elapsed + 2.6;
      state.events.push('checkpoint');
    }
  }
}

export function checkHiveArrival(state, x, y) {
  if (x !== state.hive.x || y !== state.hive.y) return;
  if (state.pollenCount >= state.pollenTarget) {
    state.phase = 'win';
    state.score += Math.ceil(state.timeLeft) * 10;
    state.stars = state.timeLeft > state.timeBudget * 0.45 ? 3
      : state.timeLeft > state.timeBudget * 0.2 ? 2 : 1;
    state.events.push('win');
  } else {
    state.banner = 'Hive is shut: bring ' + state.pollenTarget + ' pollen first (' +
      state.pollenCount + '/' + state.pollenTarget + ')';
    state.bannerUntil = state.elapsed + 2.4;
    state.events.push('locked');
  }
}
