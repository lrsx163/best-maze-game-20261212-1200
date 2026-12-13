// The filling map: cells your lantern has charted stay charted for the level.
// Fog is a cool tint over unexplored floor, never a blackout: the whole maze
// stays readable while the charted share of the map visibly grows.

export function makeExploredMap(cols, rows) {
  return Array.from({ length: rows }, () => new Array(cols).fill(false));
}

export function revealAroundLantern(map, grid, centre, sightRadius) {
  const reach = Math.ceil(sightRadius);
  for (let y = Math.max(0, centre.y - reach); y <= Math.min(grid.length - 1, centre.y + reach); y++) {
    for (let x = Math.max(0, centre.x - reach); x <= Math.min(grid[0].length - 1, centre.x + reach); x++) {
      if (Math.hypot(x - centre.x, y - centre.y) <= sightRadius) map[y][x] = true;
    }
  }
}

export function exploredPercent(map, grid) {
  let floor = 0;
  let seen = 0;
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[0].length; x++) {
      if (grid[y][x] === 0) {
        floor++;
        if (map[y][x]) seen++;
      }
    }
  }
  return floor ? Math.round((seen / floor) * 100) : 0;
}

export function lanternSightRadius(oilPercent) {
  return 3.4 + (oilPercent / 100) * 3.2;
}
