// Wardens: stone sentinels with three alert states. PATROL walks waypoints,
// HUNT follows a breadth-first shortest path to the player, STUNNED freezes
// after a lantern flare. The hunt distance drives the danger warning.

import { findPath } from './pathfinding.js';

export const ALERT = { PATROL: 'PATROL', HUNT: 'HUNT', STUNNED: 'STUNNED' };

export function spawnWardens(spawns, speedBonus) {
  return spawns.map((cell, i) => ({
    id: i,
    cell: { ...cell },
    px: cell.x,
    py: cell.y,
    path: [],
    pathStep: 0,
    alert: ALERT.PATROL,
    huntDistance: Infinity,
    stunTimer: 0,
    repathTimer: i * 0.15,
    waypoint: null,
    speed: 2.45 + i * 0.14 + speedBonus,
  }));
}

export function updateWarden(warden, world, dt, random) {
  if (warden.stunTimer > 0) {
    warden.stunTimer -= dt;
    warden.alert = ALERT.STUNNED;
    return;
  }
  const huntPath = findPath(world.grid, warden.cell, world.playerCell, null);
  warden.huntDistance = huntPath.length ? huntPath.length - 1 : Infinity;
  const canSense = warden.huntDistance <= world.senseRadius || world.alarmTimer > 0;
  warden.repathTimer -= dt;
  if (canSense) {
    warden.alert = ALERT.HUNT;
    if (warden.repathTimer <= 0 && huntPath.length) {
      warden.path = huntPath;
      warden.pathStep = 1;
      warden.repathTimer = 0.45;
    }
  } else {
    warden.alert = ALERT.PATROL;
    const arrived = !warden.waypoint
      || (warden.cell.x === warden.waypoint.x && warden.cell.y === warden.waypoint.y);
    if (arrived) {
      warden.waypoint = world.patrolCells[Math.floor(random() * world.patrolCells.length)];
      const patrolPath = findPath(world.grid, warden.cell, warden.waypoint, null);
      if (patrolPath.length) { warden.path = patrolPath; warden.pathStep = 1; }
    }
  }
  moveWardenAlongPath(warden, dt, warden.alert === ALERT.HUNT ? warden.speed : warden.speed * 0.6);
}

function moveWardenAlongPath(warden, dt, speedCellsPerSecond) {
  const target = warden.path[warden.pathStep];
  if (!target) return;
  const dx = target.x - warden.px;
  const dy = target.y - warden.py;
  const distance = Math.hypot(dx, dy);
  const step = speedCellsPerSecond * dt;
  if (distance <= step || distance === 0) {
    warden.px = target.x;
    warden.py = target.y;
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

export function nearestHuntDistance(wardens) {
  const hunting = wardens.filter((w) => w.alert === ALERT.HUNT);
  return hunting.length ? Math.min(...hunting.map((w) => w.huntDistance)) : Infinity;
}

export function stunWardensNear(wardens, centre, radiusCells, seconds) {
  let stunned = 0;
  for (const warden of wardens) {
    if (Math.hypot(warden.px - centre.x, warden.py - centre.y) <= radiusCells) {
      warden.stunTimer = Math.max(warden.stunTimer, seconds);
      warden.alert = ALERT.STUNNED;
      stunned++;
    }
  }
  return stunned;
}
