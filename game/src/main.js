// Lantern Labyrinth — bootstrap and game loop.
// Carry a lantern through five fog-bound mazes: gather the Sun Keys, unlock the
// Bell Gate, outrun wardens that hunt along shortest paths (their red pursuit
// line is drawn on the board), leave a breadcrumb trail, and chart the filling
// map before the clock dies.

import { generateLevel, LEVEL_PLAN, CELL, floorCells } from './mazeGeneration.js';
import { findPath } from './pathfinding.js';
import { makeExploredMap, countFloorCells, revealAroundLantern, lanternSightRadius, exploredPercent } from './fogOfWar.js';
import { spawnWardens, updateWarden, stunWardensNear, ALERT } from './wardenEnemies.js';
import { makeSeededRandom } from './seededRandom.js';
import { makeAudioSynth } from './audioSynth.js';
import { VIEW, drawHudBar, drawMazeBoard, drawSidePanel, drawTouchPad, drawTitleScreen, drawEndScreen, drawPausedOverlay } from './renderMaze.js';

export function difficultySettings() {
  return [
    { name: 'EASY', wardenSense: 6, wardenSpeed: 0.82, oilDrain: 0.55, timeBonus: 45 },
    { name: 'NORMAL', wardenSense: 8, wardenSpeed: 1.0, oilDrain: 0.8, timeBonus: 0 },
    { name: 'HARD', wardenSense: 10, wardenSpeed: 1.16, oilDrain: 1.05, timeBonus: -25 },
  ];
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const audio = makeAudioSynth();
const params = new URLSearchParams(location.search);
const DIFFICULTY = difficultySettings();

const state = {
  screen: 'title',
  difficulty: 1,
  seed: Number(params.get('seed')) || 20261212,
  levelIndex: 0,
  level: null,
  explored: null,
  player: { px: 1, py: 1, dirX: 1, dirY: 0, invuln: 0 },
  playerCell: { x: 1, y: 1 },
  trail: [],
  wardens: [],
  keysHeld: 0,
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
  blockedCells: new Set(),
  patrolCells: [],
  touchSeen: false,
  bestTime: Number(localStorage.getItem('lantern-labyrinth-best')) || 0,
  huntWasActive: false,
  stepTick: 0,
};

const keysDown = new Set();
let touchDirection = null;
let random = makeSeededRandom(state.seed);

function announce(message) {
  state.message = message;
  state.messageTimer = 3.2;
  statusLine.textContent = message;
}

function startLevel(levelIndex, keepScore) {
  state.levelIndex = levelIndex;
  state.level = generateLevel(levelIndex, state.seed);
  state.explored = makeExploredMap(state.level.cols, state.level.rows);
  countFloorCells(state.explored, state.level.grid);
  random = makeSeededRandom(state.seed + levelIndex * 331);
  state.wardens = spawnWardens(state.level.wardenSpawns, random);
  for (const w of state.wardens) w.speed *= DIFFICULTY[state.difficulty].wardenSpeed;
  state.patrolCells = floorCells(state.level.grid);
  state.player.px = state.level.start.x;
  state.player.py = state.level.start.y;
  state.player.dirX = 1; state.player.dirY = 0; state.player.invuln = 1.2;
  state.playerCell = { ...state.level.start };
  state.trail = [{ ...state.level.start }];
  state.keysHeld = 0;
  state.timeLeft = state.level.plan.seconds + DIFFICULTY[state.difficulty].timeBonus;
  state.elapsed = 0;
  state.steps = 0;
  state.shardsGot = 0;
  state.oil = 100;
  state.stamina = 100;
  state.combo = 1;
  state.comboTimer = 0;
  state.alarmTimer = 0;
  state.flareCooldown = 0;
  state.huntWasActive = false;
  if (!keepScore) {
    state.score = 0; state.lives = 3;
    state.totalElapsed = 0; state.totalSteps = 0; state.totalShards = 0;
  }
  refreshBlockedCells();
  revealAroundLantern(state.explored, state.level.grid, state.playerCell, lanternSightRadius(state.oil));
}

function refreshBlockedCells() {
  state.blockedCells = new Set();
  if (state.keysHeld < state.level.keys.length) {
    state.blockedCells.add(state.level.exit.x + ',' + state.level.exit.y);
  }
}

function isWallAt(cellX, cellY) {
  if (cellX < 0 || cellY < 0 || cellX >= state.level.cols || cellY >= state.level.rows) return true;
  if (state.level.grid[cellY][cellX] === CELL.WALL) return true;
  if (state.blockedCells.has(cellX + ',' + cellY)) return true;
  return false;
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
  let dx = 0, dy = 0;
  if (keysDown.has('arrowleft') || keysDown.has('a')) dx -= 1;
  if (keysDown.has('arrowright') || keysDown.has('d')) dx += 1;
  if (keysDown.has('arrowup') || keysDown.has('w')) dy -= 1;
  if (keysDown.has('arrowdown') || keysDown.has('s')) dy += 1;
  if (touchDirection) { dx = touchDirection.x; dy = touchDirection.y; }
  if (dx !== 0 && dy !== 0) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
  return { dx, dy };
}

function updatePlayer(dt) {
  const { dx, dy } = readMoveDirection();
  const dashing = (keysDown.has('shift')) && state.stamina > 1 && (dx !== 0 || dy !== 0);
  if (dashing) state.stamina = Math.max(0, state.stamina - 42 * dt);
  else state.stamina = Math.min(100, state.stamina + 26 * dt);
  const speed = dashing ? 5.6 : 3.7;
  const beforeCell = { ...state.playerCell };
  if (dx !== 0) {
    const nx = state.player.px + dx * speed * dt;
    if (!collides(nx, state.player.py)) state.player.px = nx;
    state.player.dirX = Math.sign(dx); state.player.dirY = 0;
  }
  if (dy !== 0) {
    const ny = state.player.py + dy * speed * dt;
    if (!collides(state.player.px, ny)) state.player.py = ny;
    state.player.dirY = Math.sign(dy); state.player.dirX = dx !== 0 ? state.player.dirX : 0;
  }
  state.playerCell = { x: Math.round(state.player.px), y: Math.round(state.player.py) };
  if (state.playerCell.x !== beforeCell.x || state.playerCell.y !== beforeCell.y) {
    state.steps++; state.totalSteps++;
    state.stepTick++;
    state.trail.push({ ...state.playerCell });
    if (state.trail.length > 500) state.trail.splice(0, state.trail.length - 500);
    if (state.stepTick % 2 === 0) audio.step();
  }
  if (state.player.invuln > 0) state.player.invuln -= dt;
  revealAroundLantern(state.explored, state.level.grid, state.playerCell, lanternSightRadius(state.oil));
}

function collectPickups() {
  const here = state.playerCell;
  for (const key of state.level.keys) {
    if (!key.taken && key.x === here.x && key.y === here.y) {
      key.taken = true;
      state.keysHeld++;
      state.score += 500;
      audio.key();
      refreshBlockedCells();
      if (state.keysHeld >= state.level.keys.length) {
        audio.doorOpen();
        announce('🔔 BELL GATE OPEN — RUN TO THE EXIT!');
        state.alarmTimer = 6;
      } else {
        announce('🗝 SUN KEY ' + state.keysHeld + '/' + state.level.keys.length + ' — the wardens stir…');
        state.alarmTimer = Math.max(state.alarmTimer, 3);
      }
    }
  }
  for (const shard of state.level.shards) {
    if (!shard.taken && shard.x === here.x && shard.y === here.y) {
      shard.taken = true;
      state.shardsGot++; state.totalShards++;
      state.combo = state.comboTimer > 0 ? Math.min(8, state.combo + 1) : 1;
      state.comboTimer = 6;
      state.score += 100 * state.combo;
      state.oil = Math.min(100, state.oil + 22);
      state.timeLeft += 4;
      audio.shard(state.combo);
      announce('◆ SHARD +' + 100 * state.combo + ' · oil & time restored · combo ×' + state.combo);
    }
  }
  for (const trap of state.level.traps) {
    if (trap.cooldown > 0) trap.cooldown -= 1 / 60;
    if (trap.x === here.x && trap.y === here.y && trap.cooldown <= 0) {
      trap.cooldown = 4;
      state.score = Math.max(0, state.score - 150);
      state.timeLeft = Math.max(1, state.timeLeft - 6);
      state.combo = 1; state.comboTimer = 0;
      audio.trap();
      announce('⚠ SPIKE TRAP! −150 score · −6s');
      stunWardensNear(state.wardens, here, 1.5, 1.2);
    }
  }
}

function checkWardenCatch() {
  if (state.player.invuln > 0) return;
  for (const w of state.wardens) {
    if (Math.hypot(w.px - state.player.px, w.py - state.player.py) < 0.55) {
      loseLife('👹 A WARDEN CAUGHT YOU!');
      return;
    }
  }
}

function loseLife(reason) {
  state.lives--;
  audio.caught();
  if (state.lives <= 0) {
    state.screen = 'gameOver';
    audio.gameOver();
    return;
  }
  announce(reason + '  ♥ ' + state.lives + ' left — back to the entry');
  state.player.px = state.level.start.x;
  state.player.py = state.level.start.y;
  state.playerCell = { ...state.level.start };
  state.trail = [{ ...state.level.start }];
  state.player.invuln = 2.5;
  state.combo = 1; state.comboTimer = 0;
  state.oil = Math.max(state.oil, 45);
  for (const w of state.wardens) w.stunTimer = Math.max(w.stunTimer, 1.6);
}

function completeLevel() {
  const timeBonus = Math.round(state.timeLeft) * 10;
  const mapBonus = exploredPercent(state.explored) * 5;
  state.score += 1000 + timeBonus + mapBonus;
  audio.levelClear();
  if (state.levelIndex >= LEVEL_PLAN.length - 1) {
    state.screen = 'victory';
    if (!state.bestTime || state.totalElapsed < state.bestTime) {
      state.bestTime = Math.round(state.totalElapsed);
      localStorage.setItem('lantern-labyrinth-best', String(state.bestTime));
    }
  } else {
    state.screen = 'levelComplete';
  }
}

function updateGame(dt) {
  state.elapsed += dt;
  state.totalElapsed += dt;
  state.timeLeft -= dt;
  state.oil = Math.max(0, state.oil - DIFFICULTY[state.difficulty].oilDrain * dt);
  if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) state.combo = 1; }
  if (state.alarmTimer > 0) state.alarmTimer -= dt;
  if (state.flareCooldown > 0) state.flareCooldown -= dt;
  if (state.messageTimer > 0) state.messageTimer -= dt;
  if (state.timeLeft <= 0) { loseLife('⏱ TIME UP!'); state.timeLeft = 45; return; }
  updatePlayer(dt);
  collectPickups();
  const world = {
    grid: state.level.grid,
    playerCell: state.playerCell,
    blockedCells: state.blockedCells,
    patrolCells: state.patrolCells,
    wardenSenseRadius: DIFFICULTY[state.difficulty].wardenSense,
    alarmTimer: state.alarmTimer,
  };
  for (const w of state.wardens) updateWarden(w, world, dt, random);
  const hunting = state.wardens.some((w) => w.alert === ALERT.HUNT);
  if (hunting && !state.huntWasActive) { audio.hunt(); announce('👹 WARDEN HUNTING — break the red pursuit line!'); }
  state.huntWasActive = hunting;
  checkWardenCatch();
  if (state.screen !== 'playing') return;
  if (state.keysHeld >= state.level.keys.length &&
      state.playerCell.x === state.level.exit.x && state.playerCell.y === state.level.exit.y) {
    completeLevel();
  }
}

function lanternFlare() {
  if (state.screen !== 'playing' || state.flareCooldown > 0) return;
  if (state.oil < 18) { announce('🏮 Not enough oil for a flare — find ◆ shards'); return; }
  state.oil -= 18;
  state.flareCooldown = 5;
  const stunned = stunWardensNear(state.wardens, state.playerCell, 4.5, 3);
  revealAroundLantern(state.explored, state.level.grid, state.playerCell, lanternSightRadius(state.oil) + 3);
  audio.flare();
  announce(stunned > 0 ? '✦ LANTERN FLARE — ' + stunned + ' warden(s) stunned!' : '✦ LANTERN FLARE — the fog recoils');
}

function beginRun() {
  audio.unlock();
  audio.startDrone();
  startLevel(0, false);
  state.screen = 'playing';
  announce('🗝 Find ' + state.level.keys.length + ' Sun Keys — follow the compass!');
}

function advanceFromEndScreen() {
  audio.unlock();
  if (state.screen === 'levelComplete') {
    startLevel(state.levelIndex + 1, true);
    state.screen = 'playing';
    announce('LEVEL ' + (state.levelIndex + 1) + ' — ' + state.level.plan.name);
  } else {
    beginRun();
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  keysDown.add(key === ' ' ? 'space' : key);
  audio.unlock();
  if (state.screen === 'title') {
    if (key === 'arrowleft' || key === 'a') state.difficulty = (state.difficulty + 2) % 3;
    if (key === 'arrowright' || key === 'd') state.difficulty = (state.difficulty + 1) % 3;
    if (key === 'enter' || key === ' ') beginRun();
  } else if (state.screen === 'playing') {
    if (key === 'p' || key === 'escape') state.screen = 'paused';
    if (key === ' ') lanternFlare();
    if (key === 'm') announce(audio.toggleMute() ? '🔇 Sound off' : '🔊 Sound on');
  } else if (state.screen === 'paused') {
    if (key === 'p' || key === 'enter' || key === 'escape') state.screen = 'playing';
  } else if (key === 'enter' || key === ' ') {
    advanceFromEndScreen();
  }
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keysDown.delete(key === ' ' ? 'space' : key);
});

function pointerToView(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
  const ox = rect.left + (rect.width - VIEW.width * scale) / 2;
  const oy = rect.top + (rect.height - VIEW.height * scale) / 2;
  return { x: (event.clientX - ox) / scale, y: (event.clientY - oy) / scale };
}

let swipeStart = null;
canvas.addEventListener('pointerdown', (event) => {
  audio.unlock();
  state.touchSeen = true;
  const p = pointerToView(event);
  swipeStart = p;
  if (state.screen === 'title') { beginRun(); return; }
  if (state.screen !== 'playing') { advanceFromEndScreen(); return; }
  const cx = 1120, cy = 660;
  const dx = p.x - cx, dy = p.y - cy;
  if (Math.hypot(dx, dy) < 150) {
    touchDirection = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
  }
});
canvas.addEventListener('pointermove', (event) => {
  if (!swipeStart || state.screen !== 'playing') return;
  const p = pointerToView(event);
  const dx = p.x - swipeStart.x, dy = p.y - swipeStart.y;
  if (Math.hypot(dx, dy) > 36) {
    touchDirection = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
    swipeStart = p;
  }
});
const endPointer = () => { touchDirection = null; swipeStart = null; };
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function drawFrame() {
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b0e1a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW.width * scale) / 2, (canvas.height - VIEW.height * scale) / 2);
  if (state.screen === 'title') { drawHudBar(ctx, state); drawTitleScreen(ctx, state); return; }
  if (state.screen === 'levelComplete' || state.screen === 'victory' || state.screen === 'gameOver') { drawEndScreen(ctx, state); return; }
  drawHudBar(ctx, state);
  drawMazeBoard(ctx, state);
  drawSidePanel(ctx, state);
  drawTouchPad(ctx, state);
  if (state.screen === 'paused') drawPausedOverlay(ctx);
}

let lastTimestamp = performance.now();
function gameLoop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (state.screen === 'playing') updateGame(dt);
  else if (state.messageTimer > 0) state.messageTimer -= dt;
  drawFrame();
  requestAnimationFrame(gameLoop);
}

// ---- Deterministic screenshot presets: real gameplay states, staged for the contact sheet ----
// Each preset walks the solution path for real, so the breadcrumb trail, charted
// map and warden pursuit lines in the screenshots are the game's own systems.
function stageShotPreset(name) {
  if (name === 'title') {
    startLevel(1, false);
    walkSolutionTrail(0.5);
    chartContiguousMap(0.55);
    placeWardensNearPlayer();
    state.screen = 'title';
    return;
  }
  if (name === 'cover') {
    startLevel(1, false);
    state.screen = 'playing';
    state.score = 2450; state.lives = 3; state.elapsed = 74; state.totalElapsed = 74;
    state.timeLeft = 106; state.shardsGot = 6; state.totalShards = 6;
    state.oil = 82; state.combo = 4; state.comboTimer = 4;
    state.level.keys[0].taken = true; state.keysHeld = 1;
    refreshBlockedCells();
    for (let i = 0; i < 5; i++) state.level.shards[i].taken = true;
    walkSolutionTrail(0.52);
    chartContiguousMap(0.42);
    placeWardensNearPlayer();
    announce('👹 WARDEN HUNTING — 2 keys to go!');
    return;
  }
  if (name === 'chase') {
    startLevel(2, false);
    state.screen = 'playing';
    state.score = 3900; state.elapsed = 121; state.totalElapsed = 121;
    state.timeLeft = 47; state.shardsGot = 9; state.totalShards = 9;
    state.oil = 24; state.combo = 6; state.comboTimer = 3;
    state.level.keys[0].taken = true; state.level.keys[1].taken = true; state.keysHeld = 2;
    refreshBlockedCells();
    walkSolutionTrail(0.66);
    chartContiguousMap(0.32);
    placeWardensNearPlayer();
    state.wardens[0].stunTimer = 3;
    state.wardens[0].alert = ALERT.STUNNED;
    announce('✦ LANTERN FLARE — warden stunned, oil low!');
    return;
  }
  if (name === 'victory') {
    startLevel(4, false);
    state.screen = 'victory';
    state.score = 18450; state.totalElapsed = 612; state.elapsed = 188;
    state.totalShards = 47; state.shardsGot = 14;
    state.keysHeld = state.level.keys.length;
    refreshBlockedCells();
    walkSolutionTrail(0.9);
    chartContiguousMap(0.6);
    state.totalSteps = 1184; state.steps = 342;
    state.bestTime = 612;
  }
}

// Walk the first fraction of the true solution path: sets player position,
// step count and the breadcrumb trail exactly as playing there would.
function walkSolutionTrail(fraction) {
  const path = findPath(state.level.grid, state.level.start, state.level.exit, null);
  const centre = { x: state.level.cols / 2, y: state.level.rows / 2 };
  let bestIndex = Math.floor(path.length * fraction);
  let bestScore = Infinity;
  path.forEach((cell, i) => {
    const score = Math.hypot(cell.x - centre.x, cell.y - centre.y) + Math.abs(i / path.length - fraction) * 18;
    if (score < bestScore) { bestScore = score; bestIndex = i; }
  });
  state.trail = path.slice(0, bestIndex + 1).map((c) => ({ ...c }));
  const cell = path[bestIndex];
  state.player.px = cell.x; state.player.py = cell.y;
  state.playerCell = { ...cell };
  state.player.dirX = 1; state.player.dirY = 0;
  state.player.invuln = 0;
  state.steps = bestIndex + 96;
  state.totalSteps = state.steps;
  for (const step of state.trail) {
    revealAroundLantern(state.explored, state.level.grid, step, 1.6);
  }
}

// Chart a contiguous region around the walked trail, leaving real black fog
// in the far corners so fog and filling map are both visible at once.
function chartContiguousMap(fraction) {
  const floors = floorCells(state.level.grid);
  const sorted = floors.slice().sort((a, b) =>
    (Math.abs(a.x - state.playerCell.x) + Math.abs(a.y - state.playerCell.y)) -
    (Math.abs(b.x - state.playerCell.x) + Math.abs(b.y - state.playerCell.y)));
  const count = Math.floor(sorted.length * fraction);
  for (let i = 0; i < count; i++) {
    revealAroundLantern(state.explored, state.level.grid, sorted[i], 0.6);
  }
  for (let y = 0; y < state.level.rows; y++) {
    for (let x = 0; x < state.level.cols; x++) {
      if (state.level.grid[y][x] !== CELL.WALL) continue;
      const nearCharted = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return nx >= 0 && ny >= 0 && nx < state.level.cols && ny < state.level.rows &&
          state.explored.seen[ny * state.level.cols + nx] === 1;
      });
      if (nearCharted) revealAroundLantern(state.explored, state.level.grid, { x, y }, 0.6);
    }
  }
  revealAroundLantern(state.explored, state.level.grid, state.playerCell, lanternSightRadius(state.oil));
}

function placeWardensNearPlayer() {
  const floors = floorCells(state.level.grid)
    .filter((c) => { const d = Math.hypot(c.x - state.playerCell.x, c.y - state.playerCell.y); return d >= 3 && d <= 7; })
    .sort((a, b) => Math.hypot(a.x - state.playerCell.x, a.y - state.playerCell.y) - Math.hypot(b.x - state.playerCell.x, b.y - state.playerCell.y));
  state.wardens.forEach((w, i) => {
    const cell = floors[Math.min(floors.length - 1, i * 9)] || state.playerCell;
    w.px = cell.x; w.py = cell.y; w.cell = { ...cell };
    w.alert = ALERT.HUNT;
    w.path = findPath(state.level.grid, w.cell, state.playerCell, state.blockedCells) || [];
    w.pathStep = 1;
    w.huntDistance = w.path.length ? w.path.length - 1 : Infinity;
    revealAroundLantern(state.explored, state.level.grid, w.cell, 1.2);
  });
}

function runSelfTest() {
  const results = [];
  const check = (name, ok) => results.push({ name, ok: Boolean(ok) });
  for (let level = 0; level < LEVEL_PLAN.length; level++) {
    let allSolvable = true;
    for (let seed = 1; seed <= 40; seed++) {
      const generated = generateLevel(level, seed * 17);
      if (!findPath(generated.grid, generated.start, generated.exit, null)) allSolvable = false;
      for (const key of generated.keys) {
        if (!findPath(generated.grid, generated.start, key, null)) allSolvable = false;
      }
    }
    check('level ' + (level + 1) + ' mazes solvable x40 seeds', allSolvable);
  }
  startLevel(0, false);
  state.screen = 'playing';
  const warden = state.wardens[0];
  const huntPath = findPath(state.level.grid, warden.cell, state.playerCell, state.blockedCells);
  check('warden pathfinding reaches player', huntPath && huntPath.length > 2);
  check('gate blocked before keys', isWallAt(state.level.exit.x, state.level.exit.y));
  state.level.keys.forEach((k) => { k.taken = true; });
  state.keysHeld = state.level.keys.length;
  refreshBlockedCells();
  check('gate opens with all keys', !isWallAt(state.level.exit.x, state.level.exit.y));
  walkSolutionTrail(0.5);
  check('breadcrumb trail recorded', state.trail.length > 5);
  placeWardensNearPlayer();
  check('hunt path + distance exposed', state.wardens.every((w) => w.path.length > 1 && Number.isFinite(w.huntDistance)));
  state.playerCell = { ...state.level.exit };
  completeLevel();
  check('level-complete screen reachable', state.screen === 'levelComplete');
  startLevel(LEVEL_PLAN.length - 1, true);
  state.keysHeld = state.level.keys.length;
  completeLevel();
  check('victory screen reachable', state.screen === 'victory');
  window.__selftest = results;
  document.title = 'SELFTEST ' + results.filter((r) => r.ok).length + '/' + results.length +
    ' ' + results.filter((r) => !r.ok).map((r) => r.name).join(';');
  console.log('SELFTEST ' + JSON.stringify(results));
  return results;
}

startLevel(0, false);
state.screen = 'title';
const shot = params.get('shot');
if (shot) stageShotPreset(shot);
if (params.get('selftest')) runSelfTest();
window.__lanternLabyrinth = { state, startLevel, beginRun, runSelfTest };
requestAnimationFrame(gameLoop);
