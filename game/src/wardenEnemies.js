// Three kinds of warden guard the labyrinth, each with its own temper:
// the hooded Patroller walks long rounds and senses you from afar, the
// horned Hunter is slow to wake but fastest once it has your scent, and
// the crowned Gatekeeper holds its post near the exit and only leaves it
// for a short, furious charge. A ringing decoy bell draws all three away.

import { findPath } from './pathfinding.js';

export const ALERT = { PATROL: 'PATROL', HUNT: 'HUNT', STUNNED: 'STUNNED', LURED: 'LURED' };

export function wardenKinds() {
  return [
    { kind: 'patroller', speed: 2.25, sense: 3, leash: Infinity },
    { kind: 'hunter', speed: 2.95, sense: -2, leash: Infinity },
    { kind: 'gatekeeper', speed: 2.6, sense: 1, leash: 9 },
    { kind: 'hunter', speed: 3.05, sense: -1, leash: Infinity },
  ];
}

export function spawnWardens(spawns, speedBonus, exitCell) {
  const kinds = wardenKinds();
  return spawns.map((cell, i) => {
    const profile = kinds[Math.min(i, kinds.length - 1)];
    // The gatekeeper posts itself by the exit instead of its spawn cell.
    const post = profile.kind === 'gatekeeper' && exitCell ? { ...exitCell } : { ...cell };
    return {
      id: i,
      kind: profile.kind,
      cell: { ...post },
      post,
      px: post.x,
      py: post.y,
      path: [],
      pathStep: 0,
      alert: ALERT.PATROL,
      huntDistance: Infinity,
      stunTimer: 0,
      repathTimer: i * 0.15,
      waypoint: null,
      speed: profile.speed + speedBonus,
      senseBonus: profile.sense,
      leash: profile.leash,
    };
  });
}

function repathTo(warden, grid, target) {
  const path = findPath(grid, warden.cell, target, null);
  if (path.length) {
    warden.path = path;
    warden.pathStep = 1;
  }
  return path;
}

export function updateWarden(warden, world, dt, random) {
  if (warden.stunTimer > 0) {
    warden.stunTimer -= dt;
    warden.alert = ALERT.STUNNED;
    return;
  }
  warden.repathTimer -= dt;
  // A ringing decoy outranks everything: wardens converge on the bell.
  if (world.decoy) {
    warden.alert = ALERT.LURED;
    warden.huntDistance = Infinity;
    if (warden.repathTimer <= 0) {
      repathTo(warden, world.grid, world.decoy);
      warden.repathTimer = 0.5;
    }
    moveWardenAlongPath(warden, dt, warden.speed * 0.92);
    return;
  }
  const huntPath = findPath(world.grid, warden.cell, world.playerCell, null);
  warden.huntDistance = huntPath.length ? huntPath.length - 1 : Infinity;
  const senseRadius = world.senseRadius + warden.senseBonus;
  const playerFromPost = Math.abs(world.playerCell.x - warden.post.x)
    + Math.abs(world.playerCell.y - warden.post.y);
  const withinLeash = playerFromPost <= warden.leash;
  const canSense = withinLeash
    && (warden.huntDistance <= senseRadius || world.alarmTimer > 0);
  if (canSense) {
    warden.alert = ALERT.HUNT;
    if (warden.repathTimer <= 0 && huntPath.length) {
      warden.path = huntPath;
      warden.pathStep = 1;
      warden.repathTimer = 0.45;
    }
    moveWardenAlongPath(warden, dt, warden.speed);
    return;
  }
  warden.alert = ALERT.PATROL;
  if (warden.kind === 'gatekeeper') {
    // Drift back to the exit post and hold it.
    const home = warden.cell.x === warden.post.x && warden.cell.y === warden.post.y;
    if (!home && warden.repathTimer <= 0) {
      repathTo(warden, world.grid, warden.post);
      warden.repathTimer = 0.6;
    }
    moveWardenAlongPath(warden, dt, warden.speed * 0.7);
    return;
  }
  const arrived = !warden.waypoint
    || (warden.cell.x === warden.waypoint.x && warden.cell.y === warden.waypoint.y);
  if (arrived) {
    warden.waypoint = world.patrolCells[Math.floor(random() * world.patrolCells.length)];
    repathTo(warden, world.grid, warden.waypoint);
  }
  moveWardenAlongPath(warden, dt, warden.speed * 0.58);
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
  if (wardens.some((w) => w.alert === ALERT.LURED)) return ALERT.LURED;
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
