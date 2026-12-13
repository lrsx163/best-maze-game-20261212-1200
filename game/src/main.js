// Lantern Labyrinth — bootstrap and game loop. Carry a lantern through
// five themed mazes: gather every Sun Key to open the gate, slip through
// moon portals, ring decoy bells to draw the wardens off, and chart the
// map before the clock dies. Patrollers, hunters and a gatekeeper each
// hunt in their own way; a wrong turn costs time, oil or a life.

import { generateLevel, LEVEL_PLAN, floorCells } from './mazeGeneration.js';
import { findPath, pathDistance } from './pathfinding.js';
import { makeExploredMap, revealAroundLantern, lanternSightRadius, exploredPercent } from './fogOfWar.js';
import { spawnWardens, updateWarden, stunWardensNear, ALERT } from './wardenEnemies.js';
import { makeSeededRandom } from './seededRandom.js';
import { makeAudioSynth } from './audioSynth.js';
import {
  VIEW, drawBackdrop, drawTopBar, drawMazeBoard, drawSidePanel,
  drawTouchPad, drawTitleScreen, drawEndScreen, drawPausedOverlay,
} from './renderMaze.js';

export function difficultySettings() {
  return [
    { name: 'EASY', senseRadius: 6, wardenSpeedBonus: -0.35, oilDrain: 0.55, timeBonus: 45 },
    { name: 'NORMAL', senseRadius: 8, wardenSpeedBonus: 0, oilDrain: 0.8, timeBonus: 0 },
    { name: 'HARD', senseRadius: 10, wardenSpeedBonus: 0.35, oilDrain: 1.05, timeBonus: -25 },
  ];
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const audio = makeAudioSynth();
const params = new URLSearchParams(location.search);
const DIFFICULTY = difficultySettings();
const heldKeys = new Set();

const state = {
  screen: 'title',
  difficulty: 1,
  seed: Number(params.get('seed')) || 20261212,
  levelIndex: 0,
  level: null,
  explored: null,
  player: { px: 1, py: 1, invuln: 0 },
  wardens: [],
  keysHeld: 0,
  bellsHeld: 0,
  decoy: null,
  decoyTimer: 0,
  portalCooldown: 0,
  score: 0,
  lives: 3,
  timeLeft: 0,
  elapsed: 0,
  totalElapsed: 0,
  steps: 0,
  totalSteps: 0,
  shardsGot: 0,
  totalShards: 0,
  oil: 100,
  stamina: 100,
  combo: 1,
  comboTimer: 0,
  alarmTimer: 0,
  flareCooldown: 0,
  message: '',
  messageTimer: 0,
  touchMode: false,
  touchDirection: null,
  bestTime: Number(localStorage.getItem('lantern-labyrinth-best') || 0) || null,
  random: makeSeededRandom(987654321),
};

function announce(message) {
  state.message = message;
  state.messageTimer = 3.2;
  statusLine.textContent = message;
}

function playerCell() {
  return { x: Math.round(state.player.px), y: Math.round(state.player.py) };
}

// The gatekeeper's post: the open floor cell nearest the exit gate.
function gatekeeperPost(level) {
  const near = floorCells(level.grid)
    .filter((c) => !(c.x === level.exit.x && c.y === level.exit.y))
    .sort((a, b) => pathDistance(level.grid, a, level.exit, null)
      - pathDistance(level.grid, b, level.exit, null));
  return near[0] || level.exit;
}

function startLevel(levelIndex, keepScore) {
  state.levelIndex = levelIndex;
  state.level = generateLevel(levelIndex, state.seed);
  state.explored = makeExploredMap(state.level.cols, state.level.rows);
  state.player.px = state.level.start.x;
  state.player.py = state.level.start.y;
  state.player.invuln = 1;
  const diff = DIFFICULTY[state.difficulty];
  state.wardens = spawnWardens(
    state.level.wardenSpawns,
    diff.wardenSpeedBonus + levelIndex * 0.08,
    gatekeeperPost(state.level),
  );
  state.keysHeld = 0;
  state.bellsHeld = 0;
  state.decoy = null;
  state.decoyTimer = 0;
  state.portalCooldown = 0;
  state.timeLeft = state.level.plan.seconds + diff.timeBonus;
  state.elapsed = 0;
  state.steps = 0;
  state.shardsGot = 0;
  state.oil = 100;
  state.stamina = 100;
  state.combo = 1;
  state.alarmTimer = 0;
  if (!keepScore) {
    state.score = 0;
    state.lives = 3;
    state.totalElapsed = 0;
    state.totalSteps = 0;
    state.totalShards = 0;
  }
  revealAroundLantern(state.explored, state.level.grid, playerCell(), lanternSightRadius(state.oil));
}

function beginRun() {
  startLevel(0, false);
  state.screen = 'playing';
  audio.unlock();
  announce(`Level 1: find ${state.level.keys.length} Sun Keys`);
}

function isWallAt(cellX, cellY) {
  if (cellX < 0 || cellY < 0 || cellX >= state.level.cols || cellY >= state.level.rows) return true;
  const exit = state.level.exit;
  if (cellX === exit.x && cellY === exit.y && state.keysHeld < state.level.keys.length) return true;
  return state.level.grid[cellY][cellX] === 1;
}

function collides(px, py) {
  const radius = 0.32;
  const corners = [
    [px - radius, py - radius], [px + radius, py - radius],
    [px - radius, py + radius], [px + radius, py + radius],
  ];
  return corners.some(([cx, cy]) => isWallAt(Math.floor(cx + 0.5), Math.floor(cy + 0.5)));
}

function readMoveDirection() {
  let dx = 0;
  let dy = 0;
  if (heldKeys.has('arrowleft') || heldKeys.has('a')) dx -= 1;
  if (heldKeys.has('arrowright') || heldKeys.has('d')) dx += 1;
  if (heldKeys.has('arrowup') || heldKeys.has('w')) dy -= 1;
  if (heldKeys.has('arrowdown') || heldKeys.has('s')) dy += 1;
  if (state.touchDirection) { dx = state.touchDirection.x; dy = state.touchDirection.y; }
  const length = Math.hypot(dx, dy);
  return length ? { x: dx / length, y: dy / length } : { x: 0, y: 0 };
}

function updatePlayer(dt) {
  const direction = readMoveDirection();
  const dashing = (heldKeys.has('shift') || heldKeys.has('touch-dash')) && state.stamina > 1;
  if (dashing && (direction.x || direction.y)) state.stamina = Math.max(0, state.stamina - 42 * dt);
  else state.stamina = Math.min(100, state.stamina + 26 * dt);
  const speed = dashing ? 6.4 : 4.3;
  const before = playerCell();
  const nextX = state.player.px + direction.x * speed * dt;
  const nextY = state.player.py + direction.y * speed * dt;
  if (!collides(nextX, state.player.py)) state.player.px = nextX;
  if (!collides(state.player.px, nextY)) state.player.py = nextY;
  const after = playerCell();
  if (after.x !== before.x || after.y !== before.y) {
    state.steps++;
    state.totalSteps++;
    if (state.steps % 2 === 0) audio.step();
  }
  revealAroundLantern(state.explored, state.level.grid, after, lanternSightRadius(state.oil));
}

// Moon portals: standing in a ring slips you out of its twin ring. A short
// cooldown stops you bouncing straight back; wardens cannot follow.
function checkMoonPortals() {
  if (state.portalCooldown > 0) return;
  const cell = playerCell();
  for (const portal of state.level.portals) {
    const twin = (cell.x === portal.a.x && cell.y === portal.a.y) ? portal.b
      : (cell.x === portal.b.x && cell.y === portal.b.y) ? portal.a : null;
    if (!twin) continue;
    state.player.px = twin.x;
    state.player.py = twin.y;
    state.portalCooldown = 1.6;
    state.score += 25;
    audio.portal();
    revealAroundLantern(state.explored, state.level.grid, twin, lanternSightRadius(state.oil));
    announce('Through the moon portal — the wardens lose your scent');
    for (const warden of state.wardens) {
      if (warden.alert === ALERT.HUNT) { warden.alert = ALERT.PATROL; warden.path = []; }
    }
    return;
  }
}

// Decoy bell: drop it where you stand and every warden converges on the
// ringing for six seconds while you slip the other way.
function ringDecoyBell() {
  if (state.bellsHeld <= 0 || state.decoy) {
    if (state.bellsHeld <= 0) announce('No decoy bells — find one in the maze');
    return;
  }
  state.bellsHeld--;
  state.decoy = playerCell();
  state.decoyTimer = 6;
  audio.bell();
  announce('The decoy bell rings — wardens converge on it');
}

function collectPickups() {
  const cell = playerCell();
  for (const shard of state.level.shards) {
    if (!shard.taken && shard.x === cell.x && shard.y === cell.y) {
      shard.taken = true;
      state.shardsGot++;
      state.totalShards++;
      state.combo = Math.min(8, state.combo + (state.comboTimer > 0 ? 1 : 0));
      state.comboTimer = 6;
      state.score += 50 * state.combo;
      state.oil = Math.min(100, state.oil + 14);
      state.timeLeft += 3;
      audio.shard();
    }
  }
  for (const bell of state.level.bells) {
    if (!bell.taken && bell.x === cell.x && bell.y === cell.y) {
      bell.taken = true;
      state.bellsHeld++;
      state.score += 150;
      audio.bell();
      announce('Decoy bell pocketed — press E to ring it');
    }
  }
  for (const key of state.level.keys) {
    if (!key.taken && key.x === cell.x && key.y === cell.y) {
      key.taken = true;
      state.keysHeld++;
      state.score += 500;
      state.alarmTimer = 6;
      audio.key();
      audio.alarm();
      if (state.keysHeld >= state.level.keys.length) {
        audio.open();
        announce('The gate is open — run for it');
      } else {
        announce(`Sun Key ${state.keysHeld} of ${state.level.keys.length} — the wardens heard that`);
      }
    }
  }
  const exit = state.level.exit;
  if (cell.x === exit.x && cell.y === exit.y) {
    if (state.keysHeld >= state.level.keys.length) completeLevel();
    else if (state.messageTimer <= 0) {
      audio.locked();
      announce(`Locked — ${state.level.keys.length - state.keysHeld} more Sun Keys`);
    }
  }
}

function loseLife(reason) {
  state.lives--;
  audio.hurt();
  if (state.lives <= 0) {
    state.screen = 'gameover';
    audio.lose();
    return;
  }
  announce(`${reason} ${state.lives} ${state.lives === 1 ? 'life' : 'lives'} left`);
  state.player.px = state.level.start.x;
  state.player.py = state.level.start.y;
  state.player.invuln = 2.5;
  state.alarmTimer = 0;
  state.decoy = null;
  for (const warden of state.wardens) {
    warden.alert = ALERT.PATROL;
    warden.path = [];
    warden.waypoint = null;
  }
}

function checkWardenCatch() {
  if (state.player.invuln > 0) return;
  for (const warden of state.wardens) {
    if (Math.hypot(warden.px - state.player.px, warden.py - state.player.py) < 0.55) {
      loseLife('A warden caught you.');
      return;
    }
  }
}

function completeLevel() {
  const mapPercent = exploredPercent(state.explored, state.level.grid);
  state.score += 1000 + Math.round(state.timeLeft) * 10 + mapPercent * 5;
  if (state.levelIndex >= LEVEL_PLAN.length - 1) {
    state.screen = 'victory';
    if (!state.bestTime || state.totalElapsed < state.bestTime) {
      state.bestTime = Math.round(state.totalElapsed);
      localStorage.setItem('lantern-labyrinth-best', String(state.bestTime));
    }
    audio.win();
    return;
  }
  audio.open();
  startLevel(state.levelIndex + 1, true);
  announce(`Level ${state.levelIndex + 1}: ${state.level.plan.name}`);
}

function lanternFlare() {
  if (state.flareCooldown > 0 || state.oil < 18) return;
  state.flareCooldown = 2.5;
  state.oil -= 18;
  const stunned = stunWardensNear(state.wardens, state.player, 4.5, 3.5);
  audio.flare();
  announce(stunned ? `Flare stunned ${stunned} warden${stunned > 1 ? 's' : ''}` : 'Lantern flare');
}

function updateGame(dt) {
  state.elapsed += dt;
  state.totalElapsed += dt;
  state.timeLeft -= dt;
  state.oil = Math.max(0, state.oil - DIFFICULTY[state.difficulty].oilDrain * dt);
  state.alarmTimer = Math.max(0, state.alarmTimer - dt);
  state.flareCooldown = Math.max(0, state.flareCooldown - dt);
  state.portalCooldown = Math.max(0, state.portalCooldown - dt);
  state.player.invuln = Math.max(0, state.player.invuln - dt);
  state.messageTimer = Math.max(0, state.messageTimer - dt);
  if (state.decoy) {
    state.decoyTimer -= dt;
    if (state.decoyTimer <= 0) state.decoy = null;
  }
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 1;
  }
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    loseLife('Time up.');
    if (state.screen === 'playing') state.timeLeft = 45;
    return;
  }
  updatePlayer(dt);
  checkMoonPortals();
  collectPickups();
  if (state.screen !== 'playing') return;
  const world = {
    grid: state.level.grid,
    playerCell: playerCell(),
    senseRadius: DIFFICULTY[state.difficulty].senseRadius,
    alarmTimer: state.alarmTimer,
    patrolCells: state.level.patrolCells,
    decoy: state.decoy,
  };
  for (const warden of state.wardens) updateWarden(warden, world, dt, state.random);
  checkWardenCatch();
}

function advanceFromEndScreen() {
  if (state.screen === 'title' || state.screen === 'victory' || state.screen === 'gameover') beginRun();
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) event.preventDefault();
  audio.unlock();
  if (key === 'enter') { advanceFromEndScreen(); return; }
  if (key === 'm') { announce(audio.toggleMute() ? 'Sound off' : 'Sound on'); return; }
  if (key === 'p' && (state.screen === 'playing' || state.screen === 'paused')) {
    state.screen = state.screen === 'paused' ? 'playing' : 'paused';
    return;
  }
  if (state.screen === 'title' && (key === 'arrowleft' || key === 'arrowright')) {
    state.difficulty = (state.difficulty + (key === 'arrowright' ? 1 : 2)) % 3;
    return;
  }
  if (key === ' ' && state.screen === 'playing') { lanternFlare(); return; }
  if (key === 'e' && state.screen === 'playing') { ringDecoyBell(); return; }
  heldKeys.add(key === 'shift' ? 'shift' : key);
});

window.addEventListener('keyup', (event) => {
  heldKeys.delete(event.key.toLowerCase());
});

function pointerToView(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  audio.unlock();
  state.touchMode = event.pointerType === 'touch';
  const point = pointerToView(event);
  if (state.screen !== 'playing') { advanceFromEndScreen(); return; }
  const pad = [
    { x: 0, y: -1, cx: 112, cy: 556 }, { x: -1, y: 0, cx: 52, cy: 616 },
    { x: 0, y: 1, cx: 112, cy: 616 }, { x: 1, y: 0, cx: 172, cy: 616 },
  ];
  const hit = pad.find((b) => Math.hypot(point.x - b.cx, point.y - b.cy) < 42);
  if (hit) state.touchDirection = { x: hit.x, y: hit.y };
  else if (point.x > VIEW.width * 0.72) lanternFlare();
});

canvas.addEventListener('pointerup', () => { state.touchDirection = null; });
canvas.addEventListener('pointercancel', () => { state.touchDirection = null; });

function resizeCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  canvas.style.margin = `${Math.floor((window.innerHeight - VIEW.height * scale) / 2)}px auto`;
}

function drawFrame() {
  drawBackdrop(ctx);
  drawTopBar(ctx, state);
  if (state.screen === 'title') drawTitleScreen(ctx, state);
  else if (state.screen === 'victory' || state.screen === 'gameover') drawEndScreen(ctx, state);
  else {
    drawMazeBoard(ctx, state);
    drawSidePanel(ctx, state);
    drawTouchPad(ctx, state);
    if (state.screen === 'paused') drawPausedOverlay(ctx);
  }
}

let lastTimestamp = 0;
function gameLoop(timestamp) {
  const dt = Math.min(0.05, lastTimestamp ? (timestamp - lastTimestamp) / 1000 : 0.016);
  lastTimestamp = timestamp;
  if (state.screen === 'playing' && !params.get('shot')) updateGame(dt);
  else state.messageTimer = Math.max(0, state.messageTimer - dt);
  drawFrame();
  requestAnimationFrame(gameLoop);
}

// Screenshot presets: deterministic staged moments of the real game, so
// the cover and stills always show the same readable action.
function chartAlongSolution(fraction) {
  const path = findPath(state.level.grid, state.level.start, state.level.exit, null);
  const upto = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i < upto; i++) {
    revealAroundLantern(state.explored, state.level.grid, path[i], 4.6);
  }
  const spot = path[Math.min(upto, path.length - 1)];
  state.player.px = spot.x;
  state.player.py = spot.y;
  state.steps = upto * 2;
  state.totalSteps = state.steps;
  return path;
}

function placeWardensNearPlayer(distances) {
  const cell = playerCell();
  const floors = floorCells(state.level.grid)
    .map((c) => ({
      ...c,
      d: pathDistance(state.level.grid, c, cell, null),
      near: Math.hypot(c.x - cell.x, c.y - cell.y),
    }))
    .filter((c) => Number.isFinite(c.d));
  state.wardens.forEach((warden, i) => {
    if (warden.kind === 'gatekeeper') return; // holds its exit post
    const want = distances[i] ?? 9;
    const spot = floors
      .filter((c) => c.d >= want && c.d <= want + 5)
      .sort((a, b) => a.near - b.near)[0]
      || floors.filter((c) => c.d >= want).sort((a, b) => a.d - b.d)[0]
      || floors.sort((a, b) => b.d - a.d)[0];
    warden.px = spot.x;
    warden.py = spot.y;
    warden.cell = { x: spot.x, y: spot.y };
    warden.alert = ALERT.HUNT;
    warden.huntDistance = spot.d;
    warden.path = findPath(state.level.grid, spot, cell, null);
    warden.pathStep = 1;
  });
}

function stageShotPreset(name) {
  if (name === 'title') {
    startLevel(2, false);
    chartAlongSolution(0.55);
    placeWardensNearPlayer([6, 11]);
    state.screen = 'title';
    return;
  }
  if (name === 'victory') {
    startLevel(4, false);
    chartAlongSolution(0.8);
    state.keysHeld = state.level.keys.length;
    state.level.keys.forEach((k) => { k.taken = true; });
    state.score = 18450;
    state.totalElapsed = 612;
    state.totalSteps = 1184;
    state.totalShards = 47;
    state.bestTime = 612;
    state.screen = 'victory';
    return;
  }
  if (name === 'chase') {
    // Level 4, teal deep: decoy bell ringing, wardens drawn off.
    startLevel(3, false);
    chartAlongSolution(0.45);
    state.keysHeld = 2;
    state.level.keys[0].taken = true;
    state.level.keys[1].taken = true;
    state.bellsHeld = 1;
    state.score = 3950;
    state.timeLeft = 47;
    state.elapsed = 163;
    state.shardsGot = 9;
    state.combo = 4;
    placeWardensNearPlayer([4, 7]);
    const cell = playerCell();
    const bellSpot = floorCells(state.level.grid)
      .filter((c) => pathDistance(state.level.grid, c, cell, null) === 3)
      .sort((a, b) => Math.hypot(a.x - cell.x, a.y - cell.y)
        - Math.hypot(b.x - cell.x, b.y - cell.y))[0] || cell;
    state.decoy = { x: bellSpot.x, y: bellSpot.y };
    state.decoyTimer = 5;
    state.wardens.forEach((w) => { if (w.alert === ALERT.HUNT) w.alert = ALERT.LURED; });
    state.screen = 'playing';
    return;
  }
  // Cover: level 3 vaults mid-hunt, one key held, map filling, portal in
  // view and the gatekeeper holding the exit.
  startLevel(2, false);
  chartAlongSolution(0.6);
  state.keysHeld = 1;
  state.level.keys[0].taken = true;
  state.bellsHeld = 1;
  state.score = 2450;
  state.timeLeft = 106;
  state.elapsed = 74;
  state.shardsGot = 6;
  state.combo = 4;
  state.oil = 78;
  placeWardensNearPlayer([5, 10]);
  state.screen = 'playing';
}

function runSelfTest() {
  const checks = [];
  const check = (name, ok) => checks.push({ name, ok: Boolean(ok) });
  for (let levelIndex = 0; levelIndex < LEVEL_PLAN.length; levelIndex++) {
    for (const seed of [1, 42, 20261212, 777]) {
      const level = generateLevel(levelIndex, seed);
      const path = findPath(level.grid, level.start, level.exit, null);
      check(`level ${levelIndex + 1} seed ${seed} solvable`, path.length > 1);
      check(`level ${levelIndex + 1} seed ${seed} keys reachable`,
        level.keys.every((k) => findPath(level.grid, level.start, k, null).length > 1));
      check(`level ${levelIndex + 1} seed ${seed} portals and bells on floor`,
        level.portals.every((p) => level.grid[p.a.y][p.a.x] === 0 && level.grid[p.b.y][p.b.x] === 0)
        && level.bells.every((b) => findPath(level.grid, level.start, b, null).length > 1));
    }
  }
  startLevel(0, false);
  state.screen = 'playing';
  const exit = state.level.exit;
  state.player.px = exit.x;
  state.player.py = exit.y;
  collectPickups();
  check('locked exit does not complete level', state.levelIndex === 0 && state.screen === 'playing');
  state.keysHeld = state.level.keys.length;
  collectPickups();
  check('all keys open exit to next level', state.levelIndex === 1);
  // Moon portal carries the player to its twin.
  const portal = state.level.portals[0];
  state.player.px = portal.a.x;
  state.player.py = portal.a.y;
  state.portalCooldown = 0;
  checkMoonPortals();
  check('moon portal slips player to twin ring',
    state.player.px === portal.b.x && state.player.py === portal.b.y);
  // Decoy bell lures wardens toward it.
  state.bellsHeld = 1;
  ringDecoyBell();
  check('decoy bell rings where dropped', Boolean(state.decoy) && state.bellsHeld === 0);
  const lured = state.wardens[0];
  lured.cell = { ...state.level.start };
  lured.px = state.level.start.x;
  lured.py = state.level.start.y;
  updateWarden(lured, {
    grid: state.level.grid, playerCell: playerCell(), senseRadius: 8,
    alarmTimer: 0, patrolCells: state.level.patrolCells, decoy: state.decoy,
  }, 0.1, state.random);
  check('warden is lured by decoy bell', lured.alert === ALERT.LURED && lured.path.length > 1);
  state.decoy = null;
  const warden = state.wardens[0];
  warden.cell = playerCell();
  check('warden path reaches player',
    findPath(state.level.grid, warden.cell, playerCell(), null).length >= 1);
  const kinds = new Set();
  startLevel(4, false);
  state.wardens.forEach((w) => kinds.add(w.kind));
  check('final level fields patroller, hunter and gatekeeper',
    kinds.has('patroller') && kinds.has('hunter') && kinds.has('gatekeeper'));
  const keeper = state.wardens.find((w) => w.kind === 'gatekeeper');
  check('gatekeeper posts by the exit',
    pathDistance(state.level.grid, keeper.post, state.level.exit, null) <= 2);
  const before = exploredPercent(state.explored, state.level.grid);
  revealAroundLantern(state.explored, state.level.grid, state.level.exit, 6);
  check('map fills as lantern explores',
    exploredPercent(state.explored, state.level.grid) >= before);
  state.levelIndex = LEVEL_PLAN.length - 1;
  state.keysHeld = 99;
  completeLevel();
  check('final level reaches victory screen', state.screen === 'victory');
  const passed = checks.filter((c) => c.ok).length;
  window.__selftest = { passed, total: checks.length, checks };
  console.log(`SELFTEST ${passed}/${checks.length}`);
  statusLine.textContent = `Self-test ${passed}/${checks.length} passed`;
  return window.__selftest;
}

startLevel(2, false);
chartAlongSolution(0.55);
placeWardensNearPlayer([6, 11]);
state.screen = 'title';
const shot = params.get('shot');
if (shot) stageShotPreset(shot);
if (params.get('selftest')) runSelfTest();
window.__game = state;
resizeCanvas();
window.addEventListener('resize', resizeCanvas);
requestAnimationFrame(gameLoop);
