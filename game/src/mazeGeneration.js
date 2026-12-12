// Procedural maze generation: a recursive-backtracker labyrinth, braided with extra loops
// so chases have escape routes, then dressed with keys, shards, traps and warden spawns.
// Solvable by construction: the backtracker visits every cell, and braiding only opens walls.

import { makeSeededRandom, pickSpreadOut, shuffleWithRandom } from './seededRandom.js';

export const CELL = { WALL: 1, FLOOR: 0 };

export const LEVEL_PLAN = [
  { name: 'Ember Entry', cols: 17, rows: 13, keys: 2, wardens: 1, shards: 10, traps: 3, seconds: 150, braid: 0.10 },
  { name: 'Sunken Gallery', cols: 21, rows: 15, keys: 3, wardens: 2, shards: 13, traps: 5, seconds: 180, braid: 0.12 },
  { name: 'Warden Vaults', cols: 23, rows: 17, keys: 3, wardens: 3, shards: 15, traps: 7, seconds: 210, braid: 0.14 },
  { name: 'The Drowned Deep', cols: 27, rows: 19, keys: 3, wardens: 3, shards: 18, traps: 9, seconds: 240, braid: 0.15 },
  { name: 'Bell of the Labyrinth', cols: 29, rows: 21, keys: 4, wardens: 4, shards: 22, traps: 11, seconds: 270, braid: 0.16 },
];

export function carveLabyrinth(random, cols, rows) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(CELL.WALL));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = CELL.FLOOR;
  const steps = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length > 0) {
    const here = stack[stack.length - 1];
    const options = steps
      .map(([dx, dy]) => ({ x: here.x + dx, y: here.y + dy, dx, dy }))
      .filter((c) => c.x > 0 && c.y > 0 && c.x < cols - 1 && c.y < rows - 1 && grid[c.y][c.x] === CELL.WALL);
    if (options.length === 0) { stack.pop(); continue; }
    const next = options[Math.floor(random() * options.length)];
    grid[here.y + next.dy / 2][here.x + next.dx / 2] = CELL.FLOOR;
    grid[next.y][next.x] = CELL.FLOOR;
    stack.push(next);
  }
  return grid;
}

export function braidLoops(random, grid, braidChance) {
  const rows = grid.length, cols = grid[0].length;
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== CELL.WALL) continue;
      const horizontal = grid[y][x - 1] === CELL.FLOOR && grid[y][x + 1] === CELL.FLOOR;
      const vertical = grid[y - 1][x] === CELL.FLOOR && grid[y + 1][x] === CELL.FLOOR;
      if ((horizontal || vertical) && random() < braidChance) grid[y][x] = CELL.FLOOR;
    }
  }
  return grid;
}

export function floorCells(grid) {
  const cells = [];
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[0].length; x++)
      if (grid[y][x] === CELL.FLOOR) cells.push({ x, y });
  return cells;
}

export function distanceField(grid, start, blocked) {
  const rows = grid.length, cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
  const queue = [start];
  dist[start.y][start.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const c = queue[head];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = c.x + dx, ny = c.y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny][nx] === CELL.WALL || dist[ny][nx] !== -1) continue;
      if (blocked && blocked.has(nx + ',' + ny)) continue;
      dist[ny][nx] = dist[c.y][c.x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function generateLevel(levelIndex, seed) {
  const plan = LEVEL_PLAN[Math.min(levelIndex, LEVEL_PLAN.length - 1)];
  const random = makeSeededRandom(seed * 7919 + levelIndex * 104729 + 13);
  const grid = braidLoops(random, carveLabyrinth(random, plan.cols, plan.rows), plan.braid);
  const start = { x: 1, y: 1 };
  const dist = distanceField(grid, start, null);
  const floors = floorCells(grid).filter((c) => dist[c.y][c.x] > 4);
  const farthest = floors.slice().sort((a, b) => dist[b.y][b.x] - dist[a.y][a.x]);
  const exit = farthest[0];
  const reserved = new Set([start.x + ',' + start.y, exit.x + ',' + exit.y]);
  const take = (candidates, count, gap) => {
    const picked = pickSpreadOut(random, candidates.filter((c) => !reserved.has(c.x + ',' + c.y)), count, gap);
    picked.forEach((c) => reserved.add(c.x + ',' + c.y));
    return picked;
  };
  const keyCells = take(farthest.slice(0, Math.max(24, farthest.length >> 2)), plan.keys, 7);
  const wardenSpawns = take(floors.filter((c) => dist[c.y][c.x] > 12), plan.wardens, 8);
  const shardCells = take(floors, plan.shards, 3);
  const trapCells = take(floors.filter((c) => dist[c.y][c.x] > 6), plan.traps, 5);
  return {
    plan, grid, cols: plan.cols, rows: plan.rows, start, exit,
    keys: keyCells.map((c) => ({ ...c, taken: false })),
    shards: shardCells.map((c) => ({ ...c, taken: false })),
    traps: trapCells.map((c) => ({ ...c, cooldown: 0 })),
    wardenSpawns,
    solutionLength: dist[exit.y][exit.x],
    seed,
  };
}

export function shuffledDirections(random) {
  return shuffleWithRandom(random, [[1, 0], [-1, 0], [0, 1], [0, -1]]);
}
