// Breadth-first pathfinding: wardens hunt along true shortest paths through the labyrinth,
// and the compass aid points along the player's own shortest route to the Bell Gate.

import { CELL } from './mazeGeneration.js';

export function findPath(grid, from, to, blocked) {
  const rows = grid.length, cols = grid[0].length;
  if (from.x === to.x && from.y === to.y) return [{ ...from }];
  const prev = new Map();
  const seen = new Set([from.x + ',' + from.y]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const c = queue[head];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = c.x + dx, ny = c.y + dy, id = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen.has(id)) continue;
      if (grid[ny][nx] === CELL.WALL) continue;
      if (blocked && blocked.has(id) && !(nx === to.x && ny === to.y)) continue;
      seen.add(id);
      prev.set(id, c);
      if (nx === to.x && ny === to.y) {
        const path = [{ x: nx, y: ny }];
        let cursor = c;
        while (cursor) { path.push({ ...cursor }); cursor = prev.get(cursor.x + ',' + cursor.y); }
        return path.reverse();
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function pathDistance(grid, from, to, blocked) {
  const path = findPath(grid, from, to, blocked);
  return path ? path.length - 1 : Infinity;
}

export function compassBearing(grid, from, to, blocked) {
  const path = findPath(grid, from, to, blocked);
  if (!path || path.length < 2) return { arrow: '★', steps: 0 };
  const next = path[1];
  const dx = next.x - from.x, dy = next.y - from.y;
  const arrow = dx > 0 ? '▶' : dx < 0 ? '◀' : dy > 0 ? '▼' : '▲';
  return { arrow, steps: path.length - 1 };
}
