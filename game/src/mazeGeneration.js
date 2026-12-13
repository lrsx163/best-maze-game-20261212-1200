// Procedural labyrinths: a recursive backtracker carves the maze, braiding
// opens extra loops so chases have escape routes, then keys, shards and
// warden spawns are placed far from the start. Solvable by construction.

import { makeSeededRandom, pickSpreadOut } from './seededRandom.js';

export const LEVEL_PLAN = [
  { name: 'Ember Entry', cols: 21, rows: 15, keys: 2, wardens: 1, shards: 10, seconds: 150 },
  { name: 'Sunken Gallery', cols: 25, rows: 17, keys: 3, wardens: 2, shards: 13, seconds: 180 },
  { name: 'Warden Vaults', cols: 27, rows: 19, keys: 3, wardens: 3, shards: 15, seconds: 210 },
  { name: 'The Drowned Deep', cols: 29, rows: 19, keys: 3, wardens: 3, shards: 18, seconds: 240 },
  { name: 'Bell of the Labyrinth', cols: 31, rows: 21, keys: 4, wardens: 4, shards: 22, seconds: 270 },
];

function carveLabyrinth(random, cols, rows) {
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(1));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = 0;
  while (stack.length) {
    const here = stack[stack.length - 1];
    const options = [[2, 0], [-2, 0], [0, 2], [0, -2]]
      .map(([dx, dy]) => ({ x: here.x + dx, y: here.y + dy, dx, dy }))
      .filter((c) => c.x > 0 && c.y > 0 && c.x < cols - 1 && c.y < rows - 1 && grid[c.y][c.x] === 1);
    if (!options.length) { stack.pop(); continue; }
    const next = options[Math.floor(random() * options.length)];
    grid[here.y + next.dy / 2][here.x + next.dx / 2] = 0;
    grid[next.y][next.x] = 0;
    stack.push(next);
  }
  return grid;
}

function braidLoops(random, grid, chance) {
  for (let y = 1; y < grid.length - 1; y++) {
    for (let x = 1; x < grid[0].length - 1; x++) {
      if (grid[y][x] !== 1) continue;
      const horizontal = grid[y][x - 1] === 0 && grid[y][x + 1] === 0;
      const vertical = grid[y - 1][x] === 0 && grid[y + 1][x] === 0;
      if ((horizontal || vertical) && random() < chance) grid[y][x] = 0;
    }
  }
  return grid;
}

export function floorCells(grid) {
  const cells = [];
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[0].length; x++) {
      if (grid[y][x] === 0) cells.push({ x, y });
    }
  }
  return cells;
}

export function distanceField(grid, start) {
  const dist = Array.from({ length: grid.length }, () => new Array(grid[0].length).fill(-1));
  const queue = [start];
  dist[start.y][start.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cell.x + dx;
      const ny = cell.y + dy;
      if (nx < 0 || ny < 0 || nx >= grid[0].length || ny >= grid.length) continue;
      if (grid[ny][nx] === 1 || dist[ny][nx] !== -1) continue;
      dist[ny][nx] = dist[cell.y][cell.x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function generateLevel(levelIndex, seed) {
  const plan = LEVEL_PLAN[Math.min(levelIndex, LEVEL_PLAN.length - 1)];
  const random = makeSeededRandom(seed * 7919 + levelIndex * 104729 + 13);
  const grid = braidLoops(random, carveLabyrinth(random, plan.cols, plan.rows), 0.14);
  const start = { x: 1, y: 1 };
  const dist = distanceField(grid, start);
  const floors = floorCells(grid).filter((c) => dist[c.y][c.x] > 4);
  const farthest = [...floors].sort((a, b) => dist[b.y][b.x] - dist[a.y][a.x]);
  const exit = farthest[0];
  const reserved = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`]);
  const take = (candidates, count, gap) => {
    const picked = pickSpreadOut(
      random,
      candidates.filter((c) => !reserved.has(`${c.x},${c.y}`)),
      count,
      gap,
    );
    picked.forEach((c) => reserved.add(`${c.x},${c.y}`));
    return picked;
  };
  const keyCells = take(farthest.slice(0, Math.max(28, farthest.length >> 2)), plan.keys, 7);
  const wardenSpawns = take(floors.filter((c) => dist[c.y][c.x] > 12), plan.wardens, 8);
  const shardCells = take(floors, plan.shards, 3);
  return {
    plan,
    grid,
    cols: plan.cols,
    rows: plan.rows,
    start,
    exit,
    keys: keyCells.map((c) => ({ ...c, taken: false })),
    shards: shardCells.map((c) => ({ ...c, taken: false })),
    wardenSpawns,
    patrolCells: floors,
    solutionLength: dist[exit.y][exit.x],
    seed,
  };
}
