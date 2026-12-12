// Fog of war and the filling map: the lantern reveals a sight radius around the player;
// every cell ever lit stays on the explored map (dim in the maze, bright on the minimap),
// so "MAP 63%" is a real, countable record of how much of the labyrinth you have charted.

export function makeExploredMap(cols, rows) {
  return { cols, rows, seen: new Uint8Array(cols * rows), seenCount: 0, floorCount: 0 };
}

export function countFloorCells(map, grid) {
  let n = 0;
  for (const row of grid) for (const cell of row) if (cell === 0) n++;
  map.floorCount = n;
  return n;
}

export function revealAroundLantern(map, grid, centre, sightRadius) {
  const r = Math.ceil(sightRadius);
  for (let y = centre.y - r; y <= centre.y + r; y++) {
    for (let x = centre.x - r; x <= centre.x + r; x++) {
      if (x < 0 || y < 0 || x >= map.cols || y >= map.rows) continue;
      const dx = x - centre.x, dy = y - centre.y;
      if (dx * dx + dy * dy > sightRadius * sightRadius + 0.6) continue;
      const index = y * map.cols + x;
      if (!map.seen[index]) {
        map.seen[index] = 1;
        if (grid[y][x] === 0) map.seenCount++;
      }
    }
  }
}

export function isExplored(map, x, y) {
  if (x < 0 || y < 0 || x >= map.cols || y >= map.rows) return false;
  return map.seen[y * map.cols + x] === 1;
}

export function exploredPercent(map) {
  return map.floorCount === 0 ? 0 : Math.round((100 * map.seenCount) / map.floorCount);
}

export function lanternSightRadius(oilPercent) {
  // A full lantern sees far; a starving one shrinks to a candle-glow. Shards refill oil.
  return 2.6 + 3.4 * Math.max(0, Math.min(1, oilPercent / 100));
}
