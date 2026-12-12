// Warden enemies: stone sentinels with three named alert states. PATROL walks
// waypoints, HUNT follows a breadth-first shortest path to the player (the path
// and its length stay on the warden so the board draws the red pursuit line and
// the panel shows a danger meter), STUNNED freezes after a trap or lantern flare.

import { findPath } from './pathfinding.js';

export function spawnWardens(spawns, random) {
  return spawns.map((cell, i) => ({
    id: i,
    cell: { ...cell },
    px: cell.x, py: cell.y,
    path: [], pathStep: 0,
    alert: ALERT.PATROL,
    huntDistance: Infinity,
    stunTimer: 0,
    repathTimer: random() * 0.4,
    waypoint: null,
    speed: 2.05 + i * 0.12,
  }));
}

export function updateWarden(warden, world, dt, random) {
  if (warden.stunTimer > 0) {
    warden.stunTimer -= dt;
    warden.alert = ALERT.STUNNED;
    return;
  }
  const huntPath = findPath(world.grid, warden.cell, world.playerCell, world.blockedCells);
  warden.huntDistance = huntPath ? huntPath.length - 1 : Infinity;
  const canSense = warden.huntDistance <= world.wardenSenseRadius || world.alarmTimer > 0;
  warden.repathTimer -= dt;
  if (canSense) {
    warden.alert = ALERT.HUNT;
    if (warden.repathTimer <= 0 && huntPath) {
      warden.path = huntPath;
      warden.pathStep = 1;
      warden.repathTimer = 0.45;
    }
  } else {
    warden.alert = ALERT.PATROL;
    if (!warden.waypoint || (warden.cell.x === warden.waypoint.x && warden.cell.y === warden.waypoint.y)) {
      const floors = world.patrolCells;
      warden.waypoint = floors[Math.floor(random() * floors.length)];
      const patrolPath = findPath(world.grid, warden.cell, warden.waypoint, world.blockedCells);
      if (patrolPath) { warden.path = patrolPath; warden.pathStep = 1; }
    }
  }
  moveWardenAlongPath(warden, dt, warden.alert === ALERT.HUNT ? warden.speed : warden.speed * 0.62);
}

export function moveWardenAlongPath(warden, dt, speedCellsPerSecond) {
  const target = warden.path[warden.pathStep];
  if (!target) return;
  const dx = target.x - warden.px, dy = target.y - warden.py;
  const distance = Math.hypot(dx, dy);
  const step = speedCellsPerSecond * dt;
  if (distance <= step || distance === 0) {
    warden.px = target.x; warden.py = target.y;
    warden.cell = { ...target };
    warden.pathStep++;
  } else {
    warden.px += (dx / distance) * step;
    warden.py += (dy / distance) * step;
    warden.cell = { x: Math.round(warden.px), y: Math.round(warden.py) };
  }
}

export function loudestAlert(wardens) {
  if (wardens.some((w) => w.alert === ALERT.HUNT)) return ALERT.HUNT;
  if (wardens.some((w) => w.alert === ALERT.STUNNED)) return ALERT.STUNNED;
  return ALERT.PATROL;
}

export function stunWardensNear(wardens, centre, radiusCells, seconds) {
  let stunned = 0;
  for (const w of wardens) {
    if (Math.hypot(w.px - centre.x, w.py - centre.y) <= radiusCells) {
      w.stunTimer = Math.max(w.stunTimer, seconds);
      w.alert = ALERT.STUNNED;
      stunned++;
    }
  }
  return stunned;
}

export const ALERT = { PATROL: 'PATROL', HUNT: 'HUNT', STUNNED: 'STUNNED' };
