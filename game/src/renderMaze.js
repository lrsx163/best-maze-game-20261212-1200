// Rendering: the whole labyrinth on one board, a filling minimap, and a headline HUD.
// Explored cells stay dimly visible, the lantern burns a bright sight radius, and every
// actor carries a ring and marker so player, wardens, keys and the gate read at a glance.

import { CELL} from './mazeGeneration.js';
import { isExplored, exploredPercent, lanternSightRadius} from './fogOfWar.js';
import { loudestAlert} from './wardenEnemies.js';
import { compassBearing} from './pathfinding.js';

export const VIEW = { width: 1280, height: 800};
const BOARD = { x: 22, y: 92, w: 884, h: 686};
const PANEL = { x: 922, y: 92, w: 336, h: 686};

export function boardGeometry(level) {
const cell = Math.floor(Math.min(BOARD.w / level.cols, BOARD.h / level.rows));
return {
cell,
ox: BOARD.x + Math.floor((BOARD.w - cell * level.cols) / 2),
oy: BOARD.y + Math.floor((BOARD.h - cell * level.rows) / 2),
};
}

function text(ctx, value, x, y, size, color, align = 'left', weight = 800) {
ctx.fillStyle = color;
ctx.font = `${weight} ${size}px system-ui, sans-serif`;
ctx.textAlign = align;
ctx.textBaseline = 'middle';
ctx.fillText(value, x, y);
}

function roundRect(ctx, x, y, w, h, r, fill, stroke) {
ctx.beginPath();
ctx.roundRect(x, y, w, h, r);
if (fill) { ctx.fillStyle = fill; ctx.fill();}
if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();}
}

export function formatClock(seconds) {
const s = Math.max(0, Math.ceil(seconds));
return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export function drawHudBar(ctx, state) {
roundRect(ctx, 14, 12, 1252, 68, 14, '#141b33', '#33406e');
const level = state.level;
text(ctx, 'LEVEL ' + (state.levelIndex + 1) + '/5', 34, 46, 30, '#ffd166');
text(ctx, level.plan.name.toUpperCase(), 218, 46, 21, '#aebadd');
text(ctx, '⏱ ' + formatClock(state.timeLeft), 520, 46, 34, state.timeLeft < 30 ? '#ff5d73' : '#ffffff', 'center');
text(ctx, 'SCORE ' + state.score, 688, 46, 28, '#7bf1d3', 'center');
const keyIcons = '🗝'.repeat(state.keysHeld) + '·'.repeat(Math.max(0, level.keys.length - state.keysHeld));
text(ctx, keyIcons + ' ' + state.keysHeld + '/' + level.keys.length, 862, 46, 28, '#ffd166', 'center');
text(ctx, '♥'.repeat(Math.max(0, state.lives)), 962, 46, 26, '#ff5d73', 'center');
const alert = loudestAlert(state.wardens);
const alertColor = alert === 'HUNT'? '#ff5d73': alert === 'STUNNED'? '#7bf1d3': '#aebadd';
text(ctx, 'WARDENS: ' + alert, 1246, 46, 24, alertColor, 'right');
}

export function drawMazeBoard(ctx, state) {
const level = state.level;
const { cell, ox, oy} = boardGeometry(level);
const sight = lanternSightRadius(state.oil);
const pc = state.playerCell;
roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12, 16, '#0d1226', '#33406e');
for (let y = 0; y < level.rows; y++) {
for (let x = 0; x < level.cols; x++) {
const px = ox + x * cell, py = oy + y * cell;
const explored = isExplored(state.explored, x, y);
const lit = Math.hypot(x - state.player.px, y - state.player.py) <= sight;
if (!explored &&!lit) { ctx.fillStyle = '#05070f'; ctx.fillRect(px, py, cell, cell); continue;}
if (level.grid[y][x] === CELL.WALL) {
ctx.fillStyle = lit ? '#3a4a86' : '#141c38';
ctx.fillRect(px, py, cell, cell);
ctx.fillStyle = lit ? '#5d6fb0' : '#202a52';
ctx.fillRect(px, py, cell, Math.max(2, cell * 0.22));
} else {
ctx.fillStyle = lit ? '#d8bd8a' : '#8a7a56';
ctx.fillRect(px, py, cell, cell);
ctx.fillStyle = lit? 'rgba(255,209,102,0.10)': 'rgba(255,255,255,0.02)';
ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
}
}
}
drawGateAndPickups(ctx, state, cell, ox, oy, sight);
drawWardens(ctx, state, cell, ox, oy, sight);
drawPlayer(ctx, state, cell, ox, oy);
const gx = ox + (state.player.px + 0.5) * cell, gy = oy + (state.player.py + 0.5) * cell;
const glow = ctx.createRadialGradient(gx, gy, cell * 0.4, gx, gy, cell * sight);
glow.addColorStop(0, 'rgba(255,190,80,0.20)');
glow.addColorStop(1, 'rgba(255,190,80,0)');
ctx.fillStyle = glow;
ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
if (state.messageTimer > 0) {
roundRect(ctx, 150, 712, 640, 52, 12, 'rgba(10,14,30,0.88)', '#ffd166');
text(ctx, state.message, 470, 739, 25, '#ffd166', 'center');
}
void pc;
}

function visible(state, x, y, sight) {
return isExplored(state.explored, x, y) || Math.hypot(x - state.player.px, y - state.player.py) <= sight;
}

function drawGateAndPickups(ctx, state, cell, ox, oy, sight) {
const level = state.level;
for (const trap of level.traps) {
if (!visible(state, trap.x, trap.y, sight)) continue;
const px = ox + trap.x * cell, py = oy + trap.y * cell;
ctx.fillStyle = trap.cooldown > 0? '#5a4a3a': '#c9cedd';
for (let i = 0; i < 3; i++) {
ctx.beginPath();
ctx.moveTo(px + cell * (0.18 + i * 0.3), py + cell * 0.85);
ctx.lineTo(px + cell * (0.32 + i * 0.3), py + cell * 0.2);
ctx.lineTo(px + cell * (0.46 + i * 0.3), py + cell * 0.85);
ctx.fill();
}
}
for (const shard of level.shards) {
if (shard.taken ||!visible(state, shard.x, shard.y, sight)) continue;
const cx = ox + (shard.x + 0.5) * cell, cy = oy + (shard.y + 0.5) * cell, r = cell * 0.3;
ctx.fillStyle = '#59e3ff';
ctx.beginPath();
ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.7, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.7, cy);
ctx.closePath(); ctx.fill();
ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 1.5; ctx.stroke();
}
for (const key of level.keys) {
if (key.taken ||!visible(state, key.x, key.y, sight)) continue;
const cx = ox + (key.x + 0.5) * cell, cy = oy + (key.y + 0.5) * cell;
ctx.fillStyle = 'rgba(255,209,102,0.25)';
ctx.beginPath(); ctx.arc(cx, cy, cell * 0.48, 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(4, cell * 0.14);
    ctx.beginPath(); ctx.arc(cx - cell * 0.16, cy - cell * 0.1, cell * 0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - cell * 0.02, cy + cell * 0.02); ctx.lineTo(cx + cell * 0.34, cy + cell * 0.34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + cell * 0.2, cy + cell * 0.2); ctx.lineTo(cx + cell * 0.34, cy + cell * 0.08); ctx.stroke();
}
const exit = level.exit;
const ex = ox + exit.x * cell, ey = oy + exit.y * cell;
const open = state.keysHeld >= level.keys.length;
ctx.fillStyle = open? '#1f7a4d': '#5c2e35';
ctx.fillRect(ex - 2, ey - 2, cell + 4, cell + 4);
ctx.strokeStyle = open? '#7bf1a8': '#ff8fa0'; ctx.lineWidth = 3;
ctx.strokeRect(ex - 2, ey - 2, cell + 4, cell + 4);
text(ctx, open? '🔔': '🔒', ex + cell / 2, ey + cell / 2 + 1, Math.max(20, cell * 0.9), '#ffffff', 'center');
text(ctx, open? 'EXIT OPEN!': 'BELL GATE', ex + cell / 2, ey - 14, 17, open? '#7bf1a8': '#ffb3bd', 'center');
}

function drawWardens(ctx, state, cell, ox, oy, sight) {
for (const w of state.wardens) {
if (!visible(state, Math.round(w.px), Math.round(w.py), sight + 0.5)) continue;
const cx = ox + (w.px + 0.5) * cell, cy = oy + (w.py + 0.5) * cell, r = cell * 0.42;
ctx.fillStyle = 'rgba(0,0,0,0.45)';
ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.85, r * 0.9, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = w.alert === 'STUNNED'? '#8a8fa8': '#d63a5c';
ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
ctx.fillStyle = '#2b0a14';
ctx.beginPath();
ctx.moveTo(cx - r * 0.9, cy - r * 0.55); ctx.lineTo(cx - r * 0.35, cy - r * 1.25); ctx.lineTo(cx - r * 0.1, cy - r * 0.6);
ctx.moveTo(cx + r * 0.9, cy - r * 0.55); ctx.lineTo(cx + r * 0.35, cy - r * 1.25); ctx.lineTo(cx + r * 0.1, cy - r * 0.6);
ctx.fill();
ctx.fillStyle = '#ffffff';
ctx.beginPath(); ctx.arc(cx - r * 0.34, cy - r * 0.12, r * 0.17, 0, Math.PI * 2); ctx.fill();
ctx.beginPath(); ctx.arc(cx + r * 0.34, cy - r * 0.12, r * 0.17, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#16040a';
ctx.beginPath(); ctx.arc(cx - r * 0.34, cy - r * 0.12, r * 0.08, 0, Math.PI * 2); ctx.fill();
ctx.beginPath(); ctx.arc(cx + r * 0.34, cy - r * 0.12, r * 0.08, 0, Math.PI * 2); ctx.fill();
if (w.alert === 'HUNT') text(ctx, '!', cx, cy - r - 13, 30, '#ff5d73', 'center');
if (w.alert === 'STUNNED') text(ctx, '✦', cx, cy - r - 13, 26, '#7bf1d3', 'center');
}
}

function drawPlayer(ctx, state, cell, ox, oy) {
const p = state.player;
const cx = ox + (p.px + 0.5) * cell, cy = oy + (p.py + 0.5) * cell, r = cell * 0.44;
if (p.invuln > 0 && Math.floor(p.invuln * 10) % 2 === 0) ctx.globalAlpha = 0.45;
ctx.fillStyle = 'rgba(0,0,0,0.5)';
ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.9, r * 0.95, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, Math.PI * 2); ctx.stroke();
ctx.fillStyle = '#ffb703';
ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#7a4a12';
ctx.beginPath(); ctx.arc(cx, cy - r * 0.18, r * 0.62, Math.PI, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#fff3d6';
ctx.beginPath(); ctx.arc(cx, cy + r * 0.12, r * 0.48, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#241505';
const look = 0.16;
ctx.beginPath(); ctx.arc(cx - r * 0.2 + p.dirX * r * look, cy + r * 0.08 + p.dirY * r * look, r * 0.09, 0, Math.PI * 2); ctx.fill();
ctx.beginPath(); ctx.arc(cx + r * 0.2 + p.dirX * r * look, cy + r * 0.08 + p.dirY * r * look, r * 0.09, 0, Math.PI * 2); ctx.fill();
const lx = cx + (p.dirX || 0.7) * r * 1.15, ly = cy + (p.dirY || 0.35) * r * 1.15;
ctx.fillStyle = '#ffe9a8';
ctx.beginPath(); ctx.arc(lx, ly, Math.max(5, r * 0.34), 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 2; ctx.stroke();
ctx.globalAlpha = 1;
text(ctx, '▼ YOU', cx, cy - r - 16, 17, '#ffd166', 'center');
}

export function drawSidePanel(ctx, state) {
const level = state.level;
roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16, '#141b33', '#33406e');
const pct = exploredPercent(state.explored);
text(ctx, '🗺 FILLING MAP', PANEL.x + 18, PANEL.y + 30, 24, '#ffffff');
text(ctx, pct + '%', PANEL.x + PANEL.w - 18, PANEL.y + 30, 26, '#7bf1d3', 'right');
drawMinimap(ctx, state, PANEL.x + 18, PANEL.y + 52, PANEL.w - 36, 252);
let y = PANEL.y + 336;
const gateOpen = state.keysHeld >= level.keys.length;
text(ctx, gateOpen? '🔔 GATE OPEN — RUN!': '🗝 FIND ' + (level.keys.length - state.keysHeld) + ' MORE KEY' + (level.keys.length - state.keysHeld === 1? '': 'S'), PANEL.x + 18, y, 26, gateOpen? '#7bf1a8': '#ffd166');
y += 42;
const target = gateOpen? level.exit: nearestKeyCell(state);
const compass = target? compassBearing(level.grid, state.playerCell, target, state.blockedCells): { arrow: '★', steps: 0};
text(ctx, 'COMPASS ' + compass.arrow + ' ' + compass.steps + ' steps', PANEL.x + 18, y, 25, '#aebadd');
y += 44;
text(ctx, '🏮 LANTERN OIL', PANEL.x + 18, y, 22, '#ffffff');
bar(ctx, PANEL.x + 18, y + 16, PANEL.w - 36, 20, state.oil / 100, state.oil < 25? '#ff5d73': '#ffb703');
y += 66;
text(ctx, '⚡ DASH STAMINA (SHIFT)', PANEL.x + 18, y, 22, '#ffffff');
bar(ctx, PANEL.x + 18, y + 16, PANEL.w - 36, 20, state.stamina / 100, '#59e3ff');
y += 66;
text(ctx, '◆ SHARDS ' + state.shardsGot + ' COMBO ×' + state.combo, PANEL.x + 18, y, 25, '#59e3ff');
if (state.comboTimer > 0) bar(ctx, PANEL.x + 18, y + 18, PANEL.w - 36, 10, state.comboTimer / 6, '#59e3ff');
y += 52;
text(ctx, 'STEPS ' + state.steps + ' TIME ' + formatClock(state.elapsed), PANEL.x + 18, y, 23, '#aebadd');
y += 40;
text(ctx, 'SPACE flare · P pause · M mute', PANEL.x + 18, y, 19, '#7f8ab3');
text(ctx, 'Arrows / WASD · touch pad', PANEL.x + 18, y + 28, 19, '#7f8ab3');
}

function nearestKeyCell(state) {
let best = null, bestDist = Infinity;
for (const key of state.level.keys) {
if (key.taken) continue;
const d = Math.abs(key.x - state.playerCell.x) + Math.abs(key.y - state.playerCell.y);
if (d < bestDist) { bestDist = d; best = key;}
}
return best;
}

function bar(ctx, x, y, w, h, fraction, color) {
roundRect(ctx, x, y, w, h, h / 2, '#232c4e', null);
const filled = Math.max(0, Math.min(1, fraction)) * w;
if (filled > 4) roundRect(ctx, x, y, filled, h, h / 2, color, null);
}

export function drawMinimap(ctx, state, x, y, w, h) {
const level = state.level;
const cell = Math.min(w / level.cols, h / level.rows);
const ox = x + (w - cell * level.cols) / 2, oy = y + (h - cell * level.rows) / 2;
roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 10, '#0d1226', '#33406e');
for (let cy = 0; cy < level.rows; cy++) {
for (let cx = 0; cx < level.cols; cx++) {
if (!isExplored(state.explored, cx, cy)) continue;
ctx.fillStyle = level.grid[cy][cx] === CELL.WALL? '#3d4a7d': '#c8b98a';
ctx.fillRect(ox + cx * cell, oy + cy * cell, Math.max(1, cell - 0.5), Math.max(1, cell - 0.5));
}
}
const dot = (cx, cy, color, r) => {
ctx.fillStyle = color;
ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = '#0b0e1a'; ctx.lineWidth = 1.5; ctx.stroke();
};
if (isExplored(state.explored, level.exit.x, level.exit.y)) dot(level.exit.x, level.exit.y, '#2ee66b', 7);
for (const key of level.keys) if (!key.taken && isExplored(state.explored, key.x, key.y)) dot(key.x, key.y, '#ffd166', 6);
for (const warden of state.wardens) if (isExplored(state.explored, Math.round(warden.px), Math.round(warden.py))) dot(warden.px, warden.py, '#ff5d73', 6);
dot(state.player.px, state.player.py, '#ffb703', 7.5);
}

export function drawTouchPad(ctx, state) {
if (!state.touchSeen) return;
const cx = 1120, cy = 660, r = 34, gap = 76;
const buttons = [['▲', 0, -1], ['▼', 0, 1], ['◀', -1, 0], ['▶', 1, 0]];
for (const [label, dx, dy] of buttons) {
const bx = cx + dx * gap, by = cy + dy * gap;
ctx.fillStyle = 'rgba(20,27,51,0.75)';
ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = '#7f8ab3'; ctx.lineWidth = 2; ctx.stroke();
text(ctx, label, bx, by, 30, '#ffffff', 'center');
}
}

export function drawTitleScreen(ctx, state) {
drawMazeBoard(ctx, state);
drawSidePanel(ctx, state);
ctx.fillStyle = 'rgba(5,8,20,0.84)';
ctx.fillRect(0, 0, VIEW.width, VIEW.height);
text(ctx, '🏮 LANTERN LABYRINTH', 640, 150, 76, '#ffd166', 'center');
text(ctx, 'Keys in the fog. Wardens on your trail. One bell gate out.', 640, 216, 32, '#ffffff', 'center');
const lines = [
'🗝 Gather every Sun Key to unlock the Bell Gate 🔔',
'🏮 Your lantern reveals the maze — the map fills as you go',
'👹 Wardens patrol, then HUNT along the shortest path',
'◆ Shards refill lantern oil and build your combo',
'⚡ SHIFT dash · SPACE lantern flare stuns wardens',
];
lines.forEach((line, i) => text(ctx, line, 640, 292 + i * 54, 31, '#dbe4ff', 'center'));
text(ctx, 'DIFFICULTY: ' + ['EASY', 'NORMAL', 'HARD'].map((d, i) => (i === state.difficulty ? '[' + d + ']' : d)).join('   ') + '  (← →)', 640, 592, 30, '#7bf1d3', 'center');
roundRect(ctx, 440, 632, 400, 72, 16, '#ffb703', null);
text(ctx, '▶ PRESS ENTER TO PLAY', 640, 669, 34, '#241505', 'center');
text(ctx, 'Arrows / WASD · touch pad · 5 levels · timed & counted', 640, 748, 24, '#aebadd', 'center');
}

export function drawEndScreen(ctx, state) {
drawHudBar(ctx, state);
drawMazeBoard(ctx, state);
drawSidePanel(ctx, state);
ctx.fillStyle = 'rgba(5,8,20,0.68)';
ctx.fillRect(0, 0, VIEW.width, VIEW.height);
const won = state.screen === 'victory';
const cleared = state.screen === 'levelComplete';
text(ctx, won? '🔔 YOU RANG THE BELL!': cleared? '✦ LEVEL CLEAR! ✦': '🌑 THE LANTERN DIES', 640, 170, 72, won || cleared? '#7bf1a8': '#ff5d73', 'center');
text(ctx, won? 'Every labyrinth charted. Every warden outrun.': cleared? state.level.plan.name + ' escaped — the next maze is deeper.': 'The wardens keep their labyrinth… this time.', 640, 238, 32, '#ffffff', 'center');
const stats = [
['SCORE', String(state.score)],
['TIME', formatClock(state.totalElapsed)],
['STEPS', String(state.totalSteps)],
['SHARDS ◆', String(state.totalShards)],
['MAP CHARTED', exploredPercent(state.explored) + '%'],
];
stats.forEach(([label, value], i) => {
const x = 250 + i * 195;
roundRect(ctx, x - 82, 310, 164, 130, 16, '#141b33', '#33406e');
text(ctx, label, x, 348, 20, '#aebadd', 'center');
text(ctx, value, x, 402, 42, '#ffd166', 'center');
});
if (state.bestTime) text(ctx, 'BEST ESCAPE ' + formatClock(state.bestTime), 640, 500, 30, '#7bf1d3', 'center');
roundRect(ctx, 440, 552, 400, 72, 16, '#ffb703', null);
text(ctx, cleared? '▶ ENTER — NEXT LEVEL': '▶ ENTER — PLAY AGAIN', 640, 589, 32, '#241505', 'center');
}

export function drawPausedOverlay(ctx) {
ctx.fillStyle = 'rgba(5,8,20,0.62)';
ctx.fillRect(0, 0, VIEW.width, VIEW.height);
text(ctx, '⏸ PAUSED', 640, 360, 84, '#ffffff', 'center');
text(ctx, 'P or ENTER to resume · the wardens wait…', 640, 440, 32, '#aebadd', 'center');
}
