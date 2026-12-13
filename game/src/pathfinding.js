// Breadth-first search on the maze grid: warden hunt paths and distances.

export function findPath(grid, from, to, blocked) {
  const rows = grid.length;
  const cols = grid[0].length;
  const key = (x, y) => y * cols + x;
  const cameFrom = new Map([[key(from.x, from.y), null]]);
  const queue = [{ x: from.x, y: from.y }];
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell.x === to.x && cell.y === to.y) {
      const path = [];
      let cursor = cell;
      while (cursor) {
        path.unshift(cursor);
        cursor = cameFrom.get(key(cursor.x, cursor.y));
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cell.x + dx;
      const ny = cell.y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny][nx] === 1 || cameFrom.has(key(nx, ny))) continue;
      if (blocked && blocked.has(key(nx, ny)) && !(nx === to.x && ny === to.y)) continue;
      cameFrom.set(key(nx, ny), cell);
      queue.push({ x: nx, y: ny });
    }
  }
  return [];
}

export function pathDistance(grid, from, to, blocked) {
  const path = findPath(grid, from, to, blocked);
  return path.length ? path.length - 1 : Infinity;
}
