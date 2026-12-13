// Five lantern-lit labyrinths, each with its own mood. A recursive
// backtracker carves the maze, braiding opens loops so chases have escape
// routes, then Sun Keys, moon portals, decoy bells, shards and warden
// posts are scattered far from the start. Solvable by construction: the
// exit is the farthest floor cell and every pickup sits on open floor.

import { makeSeededRandom, pickSpreadOut } from './seededRandom.js';

export function levelPlan() {
  return [
    {
      name: 'Ember Entry', cols: 21, rows: 15, keys: 2, wardens: 1, shards: 10,
      seconds: 150, portals: 0, bells: 1,
      theme: { wall: '#33305e', wallTop: '#554e8f', lit: '#ffe3a1', charted: '#e8c078', fog: '#6d76a8', accent: '#ffb703' },
    },
    {
      name: 'Sunken Gallery', cols: 25, rows: 17, keys: 3, wardens: 2, shards: 13,
      seconds: 185, portals: 1, bells: 1,
      theme: { wall: '#1f3a52', wallTop: '#38617f', lit: '#ffe9b0', charted: '#dfc084', fog: '#5f7d99', accent: '#37d0c4' },
    },
    {
      name: 'Warden Vaults', cols: 27, rows: 19, keys: 3, wardens: 3, shards: 15,
      seconds: 215, portals: 1, bells: 2,
      theme: { wall: '#3a2758', wallTop: '#5d4390', lit: '#ffe3a1', charted: '#e2bc7d', fog: '#7a6da8', accent: '#c792ff' },
    },
    {
      name: 'The Drowned Deep', cols: 29, rows: 19, keys: 3, wardens: 3, shards: 18,
      seconds: 245, portals: 2, bells: 2,
      theme: { wall: '#173c40', wallTop: '#2b6468', lit: '#ffedb3', charted: '#dcc084', fog: '#55858a', accent: '#4fe3c1' },
    },
    {
      name: 'Bell of the Labyrinth', cols: 31, rows: 21, keys: 4, wardens: 4, shards: 22,
      seconds: 275, portals: 2, bells: 2,
      theme: { wall: '#46263f', wallTop: '#74456a', lit: '#ffe9b0', charted: '#e8c078', fog: '#8a6d92', accent: '#ff9e7a' },
    },
  ];
}

export const LEVEL_PLAN = levelPlan();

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

// A moon portal is a linked pair of floor cells far apart: step into one
// ring and you slip out of its twin. Wardens cannot follow through.
function placePortalPairs(take, floors, pairCount) {
  const portals = [];
  for (let pair = 0; pair < pairCount; pair++) {
    const ends = take(floors, 2, 14);
    if (ends.length < 2) break;
    portals.push({ a: ends[0], b: ends[1], hue: pair });
  }
  return portals;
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
  const portals = placePortalPairs(take, floors.filter((c) => dist[c.y][c.x] > 8), plan.portals);
  const bellCells = take(floors, plan.bells, 9);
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
    portals,
    bells: bellCells.map((c) => ({ ...c, taken: false })),
    shards: shardCells.map((c) => ({ ...c, taken: false })),
    wardenSpawns,
    patrolCells: floors,
    solutionLength: dist[exit.y][exit.x],
    seed,
  };
}
