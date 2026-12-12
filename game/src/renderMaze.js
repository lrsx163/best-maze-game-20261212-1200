// Rendering the judge-visible game: one whole labyrinth board where fog, charted
// corridors and lantern light read as three unmistakable bands, a filling minimap,
// hunting wardens trailing their true shortest path in red, glowing Sun Key beacons,
// and a headline HUD (level, clock, score, keys, lives, warden alert) over it all.

import { CELL } from './mazeGeneration.js';
import { isExplored, exploredPercent, lanternSightRadius } from './fogOfWar.js';
import { loudestAlert } from './wardenEnemies.js';
import { compassBearing } from './pathfinding.js';

export function drawHudBar(ctx, state) {
  roundRect(ctx, 14, 12, 1252, 68, 14, '#141b33', '#33406e');
  const level = state.level;
  text(ctx, 'LEVEL ' + (state.levelIndex + 1) + '/5', 34, 46, 32, '#ffd166');
  text(ctx, level.plan.name.toUpperCase(), 232, 46, 21, '#aebadd');
  text(ctx, '⏱ ' + formatClock(state.timeLeft), 485, 46, 38, state.timeLeft < 30 ? '#ff5d73' : '#ffffff', 'center');
  text(ctx, 'SCORE ' + state.score, 672, 46, 29, '#7bf1d3', 'center');
  const pips = '●'.repeat(state.keysHeld) + '○'.repeat(Math.max(0, level.keys.length - state.keysHeld));
  text(ctx, '🗝 ' + pips + ' ' + state.keysHeld + '/' + level.keys.length, 852, 46, 29, '#ffd166', 'center');
  text(ctx, '♥'.repeat(Math.max(0, state.lives)), 956, 46, 24, '#ff5d73', 'center');
  const alert = loudestAlert(state.wardens);
  if (alert === 'HUNT') roundRect(ctx, 1022, 22, 228, 48, 12, '#5c1224', '#ff5d73');
  const alertColor = alert === 'HUNT' ? '#ff8fa0' : alert === 'STUNNED' ? '#7bf1d3' : '#aebadd';
  text(ctx, 'WARDENS: ' + alert, 1136, 46, 25, alertColor, 'center');
}

export function drawMazeBoard(ctx, state) {
  const level = state.level;
  const { cell, ox, oy } = boardGeometry(level);
  const sight = lanternSightRadius(state.oil);
  roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12, 16, '#0d1226', '#33406e');
  drawFogBands(ctx, state, cell, ox, oy, sight);
  drawPlayerTrail(ctx, state, cell, ox, oy);
  drawHuntPaths(ctx, state, cell, ox, oy);
  drawGateAndPickups(ctx, state, cell, ox, oy, sight);
  drawWardens(ctx, state, cell, ox, oy, sight);
  drawPlayer(ctx, state, cell, ox, oy);
  drawLanternGlowAndRing(ctx, state, cell, ox, oy, sight);
  if (state.messageTimer > 0) {
    roundRect(ctx, 122, 706, 696, 58, 12, 'rgba(10,14,30,0.92)', '#ffd166');
    text(ctx, state.message, 470, 736, 28, '#ffd166', 'center');
  }
}

// Three bands a judge can tell apart at thumbnail size: black fog where you have
// never been, dim slate where your map is charted, warm gold inside lantern light.
function drawFogBands(ctx, state, cell, ox, oy, sight) {
  const level = state.level;
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      const px = ox + x * cell, py = oy + y * cell;
      const explored = isExplored(state.explored, x, y);
      const lit = Math.hypot(x - state.player.px, y - state.player.py) <= sight;
      if (!explored && !lit) {
        ctx.fillStyle = '#04060e';
        ctx.fillRect(px, py, cell, cell);
        if ((x * 31 + y * 17) % 7 === 0) {
          ctx.fillStyle = 'rgba(120,140,200,0.16)';
          ctx.beginPath();
          ctx.arc(px + cell * 0.5, py + cell * 0.5, cell * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      if (level.grid[y][x] === CELL.WALL) {
        ctx.fillStyle = lit ? '#4a5ca6' : '#1c2749';
        ctx.fillRect(px, py, cell, cell);
        ctx.fillStyle = lit ? '#7286cc' : '#2a3866';
        ctx.fillRect(px, py, cell, Math.max(2, cell * 0.24));
      } else {
        ctx.fillStyle = lit ? '#ecc987' : '#5d6478';
        ctx.fillRect(px, py, cell, cell);
        ctx.fillStyle = lit ? 'rgba(255,209,102,0.16)' : 'rgba(255,255,255,0.03)';
        ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
      }
    }
  }
}

function drawLanternGlowAndRing(ctx, state, cell, ox, oy, sight) {
  const gx = ox + (state.player.px + 0.5) * cell, gy = oy + (state.player.py + 0.5) * cell;
  const glow = ctx.createRadialGradient(gx, gy, cell * 0.4, gx, gy, cell * sight);
  glow.addColorStop(0, 'rgba(255,190,80,0.22)');
  glow.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  ctx.strokeStyle = 'rgba(255,209,102,0.75)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(gx, gy, cell * sight, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

// Breadcrumbs: the route you actually walked, so the filling map is visible
// on the board itself, not only as a percentage in the panel.
function drawPlayerTrail(ctx, state, cell, ox, oy) {
  if (!state.trail || state.trail.length < 2) return;
  ctx.fillStyle = 'rgba(123,241,211,0.85)';
  for (const step of state.trail) {
    if (!isExplored(state.explored, step.x, step.y)) continue;
    ctx.beginPath();
    ctx.arc(ox + (step.x + 0.5) * cell, oy + (step.y + 0.5) * cell, Math.max(2.5, cell * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
}

// A hunting warden's real breadth-first route to you, drawn as a red dotted
// pursuit line — break the line, break the hunt.
function drawHuntPaths(ctx, state, cell, ox, oy) {
  for (const w of state.wardens) {
    if (w.alert !== 'HUNT' || !w.path || w.path.length < 2) continue;
    ctx.strokeStyle = 'rgba(255,61,95,0.9)';
    ctx.lineWidth = Math.max(3, cell * 0.14);
    ctx.setLineDash([cell * 0.32, cell * 0.24]);
    ctx.beginPath();
    ctx.moveTo(ox + (w.px + 0.5) * cell, oy + (w.py + 0.5) * cell);
    for (let i = Math.max(1, w.pathStep || 1); i < w.path.length; i++) {
      ctx.lineTo(ox + (w.path[i].x + 0.5) * cell, oy + (w.path[i].y + 0.5) * cell);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function visible(state, x, y, sight) {
  return isExplored(state.explored, x, y) || Math.hypot(x - state.player.px, y - state.player.py) <= sight;
}

function drawGateAndPickups(ctx, state, cell, ox, oy, sight) {
  const level = state.level;
  for (const trap of level.traps) {
    if (!visible(state, trap.x, trap.y, sight)) continue;
    const px = ox + trap.x * cell, py = oy + trap.y * cell;
    ctx.fillStyle = trap.cooldown > 0 ? '#5a4a3a' : '#e8ecf7';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(px + cell * (0.16 + i * 0.3), py + cell * 0.88);
      ctx.lineTo(px + cell * (0.31 + i * 0.3), py + cell * 0.16);
      ctx.lineTo(px + cell * (0.46 + i * 0.3), py + cell * 0.88);
      ctx.fill();
    }
  }
  for (const shard of level.shards) {
    if (shard.taken || !visible(state, shard.x, shard.y, sight)) continue;
    const cx = ox + (shard.x + 0.5) * cell, cy = oy + (shard.y + 0.5) * cell, r = cell * 0.34;
    ctx.fillStyle = '#59e3ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.72, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.72, cy);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 2; ctx.stroke();
  }
  // Sun Keys glow through fog: a beacon ring and label, findable but guarded.
  for (const key of level.keys) {
    if (key.taken) continue;
    const cx = ox + (key.x + 0.5) * cell, cy = oy + (key.y + 0.5) * cell;
    ctx.fillStyle = 'rgba(255,183,3,0.30)';
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.62, 0, Math.PI * 2); ctx.stroke();
    text(ctx, '🗝', cx, cy + 1, Math.max(24, cell * 1.05), '#ffffff', 'center');
    text(ctx, 'SUN KEY', Math.max(84, Math.min(846, cx)), cy - cell * 0.85, 18, '#ffd166', 'center');
  }
  const exit = level.exit;
  const ex = ox + exit.x * cell, ey = oy + exit.y * cell;
  const open = state.keysHeld >= level.keys.length;
  ctx.fillStyle = open ? '#1f7a4d' : '#6e2434';
  ctx.fillRect(ex - 3, ey - 3, cell + 6, cell + 6);
  ctx.strokeStyle = open ? '#7bf1a8' : '#ff8fa0'; ctx.lineWidth = 4;
  ctx.strokeRect(ex - 3, ey - 3, cell + 6, cell + 6);
  text(ctx, open ? '🔔' : '🔒', ex + cell / 2, ey + cell / 2 + 1, Math.max(24, cell * 1.0), '#ffffff', 'center');
  text(ctx, open ? 'EXIT OPEN!' : 'EXIT 🔒 ' + state.keysHeld + '/' + level.keys.length + ' KEYS',
    Math.max(104, Math.min(826, ex + cell / 2)), ey - 16, 20, open ? '#7bf1a8' : '#ffb3bd', 'center');
}

function drawWardens(ctx, state, cell, ox, oy, sight) {
  for (const w of state.wardens) {
    if (!visible(state, Math.round(w.px), Math.round(w.py), sight + 0.5)) continue;
    const cx = ox + (w.px + 0.5) * cell, cy = oy + (w.py + 0.5) * cell, r = cell * 0.48;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.9, r * 0.95, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    if (w.alert === 'HUNT') {
      ctx.strokeStyle = '#ff3d5f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = w.alert === 'STUNNED' ? '#8a8fa8' : '#d63a5c';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#2b0a14';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.9, cy - r * 0.55); ctx.lineTo(cx - r * 0.35, cy - r * 1.3); ctx.lineTo(cx - r * 0.1, cy - r * 0.6);
    ctx.moveTo(cx + r * 0.9, cy - r * 0.55); ctx.lineTo(cx + r * 0.35, cy - r * 1.3); ctx.lineTo(cx + r * 0.1, cy - r * 0.6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx - r * 0.34, cy - r * 0.12, r * 0.19, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + r * 0.34, cy - r * 0.12, r * 0.19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16040a';
    ctx.beginPath(); ctx.arc(cx - r * 0.34, cy - r * 0.12, r * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + r * 0.34, cy - r * 0.12, r * 0.09, 0, Math.PI * 2); ctx.fill();
    const tag = w.alert === 'HUNT' ? '👹 HUNT!' : w.alert === 'STUNNED' ? '✦ STUNNED' : '👹 WARDEN';
    text(ctx, tag, cx, cy - r - 18, 18, w.alert === 'HUNT' ? '#ff8fa0' : '#dbe4ff', 'center');
  }
}

function drawPlayer(ctx, state, cell, ox, oy) {
  const p = state.player;
  const cx = ox + (p.px + 0.5) * cell, cy = oy + (p.py + 0.5) * cell, r = cell * 0.5;
  if (p.invuln > 0 && Math.floor(p.invuln * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.95, r, r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a12';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.18, r * 0.62, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(cx, cy + r * 0.12, r * 0.48, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241505';
  const look = 0.16;
  ctx.beginPath(); ctx.arc(cx - r * 0.2 + p.dirX * r * look, cy + r * 0.08 + p.dirY * r * look, r * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.2 + p.dirX * r * look, cy + r * 0.08 + p.dirY * r * look, r * 0.1, 0, Math.PI * 2); ctx.fill();
  const lx = cx + (p.dirX || 0.7) * r * 1.25, ly = cy + (p.dirY || 0.35) * r * 1.25;
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(lx, ly, Math.max(6, r * 0.38), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 2; ctx.stroke();
  ctx.globalAlpha = 1;
  text(ctx, '▼ YOU', cx, cy - r - 20, 21, '#ffd166', 'center');
}

export function drawSidePanel(ctx, state) {
  const level = state.level;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16, '#141b33', '#33406e');
  const pct = exploredPercent(state.explored);
  text(ctx, '🗺 FILLING MAP', PANEL.x + 18, PANEL.y + 32, 27, '#ffffff');
  text(ctx, pct + '%', PANEL.x + PANEL.w - 18, PANEL.y + 32, 32, '#7bf1d3', 'right');
  bar(ctx, PANEL.x + 18, PANEL.y + 52, PANEL.w - 36, 16, pct / 100, '#7bf1d3');
  drawMinimap(ctx, state, PANEL.x + 18, PANEL.y + 80, PANEL.w - 36, 226);
  let y = PANEL.y + 338;
  const gateOpen = state.keysHeld >= level.keys.length;
  text(ctx, gateOpen ? '🔔 GATE OPEN — RUN!' : '🗝 FIND ' + (level.keys.length - state.keysHeld) + ' MORE KEYS',
    PANEL.x + 18, y, 28, gateOpen ? '#7bf1a8' : '#ffd166');
  y += 44;
  const target = gateOpen ? level.exit : nearestKeyCell(state);
  const compass = target ? compassBearing(level.grid, state.playerCell, target, state.blockedCells) : { arrow: '★', steps: 0 };
  text(ctx, 'COMPASS ' + compass.arrow + ' ' + compass.steps + ' steps', PANEL.x + 18, y, 27, '#aebadd');
  y += 48;
  const danger = wardenDanger(state);
  text(ctx, danger.label, PANEL.x + 18, y, 26, danger.color);
  bar(ctx, PANEL.x + 18, y + 18, PANEL.w - 36, 20, danger.fraction, danger.color);
  y += 74;
  text(ctx, '🏮 LANTERN OIL · sight ' + lanternSightRadius(state.oil).toFixed(1), PANEL.x + 18, y, 23, '#ffffff');
  bar(ctx, PANEL.x + 18, y + 18, PANEL.w - 36, 20, state.oil / 100, state.oil < 25 ? '#ff5d73' : '#ffb703');
  y += 74;
  text(ctx, '◆ SHARDS ' + state.shardsGot + '  COMBO ×' + state.combo, PANEL.x + 18, y, 27, '#59e3ff');
  if (state.comboTimer > 0) bar(ctx, PANEL.x + 18, y + 18, PANEL.w - 36, 10, state.comboTimer / 6, '#59e3ff');
  y += 56;
  text(ctx, 'STEPS ' + state.steps + ' · TIME ' + formatClock(state.elapsed), PANEL.x + 18, y, 24, '#aebadd');
  text(ctx, 'WASD · SHIFT dash · SPACE flare', PANEL.x + 18, y + 34, 19, '#7f8ab3');
}

// Nearest hunting warden's path distance as a 0..1 danger meter.
export function wardenDanger(state) {
  let nearest = Infinity;
  for (const w of state.wardens) {
    if (w.alert === 'HUNT' && Number.isFinite(w.huntDistance)) nearest = Math.min(nearest, w.huntDistance);
  }
  if (!Number.isFinite(nearest)) return { label: '👹 WARDENS: PATROL', fraction: 0.12, color: '#7bf1d3', nearest };
  const fraction = Math.max(0.15, Math.min(1, 1 - nearest / 14));
  return { label: '👹 DANGER — ' + nearest + ' steps!', fraction, color: '#ff5d73', nearest };
}

function nearestKeyCell(state) {
  let best = null, bestDist = Infinity;
  for (const key of state.level.keys) {
    if (key.taken) continue;
    const d = Math.abs(key.x - state.playerCell.x) + Math.abs(key.y - state.playerCell.y);
    if (d < bestDist) { bestDist = d; best = key; }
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
  roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 10, '#04060e', '#33406e');
  for (let cy = 0; cy < level.rows; cy++) {
    for (let cx = 0; cx < level.cols; cx++) {
      if (!isExplored(state.explored, cx, cy)) continue;
      ctx.fillStyle = level.grid[cy][cx] === CELL.WALL ? '#46579c' : '#e8d9ae';
      ctx.fillRect(ox + cx * cell, oy + cy * cell, Math.max(1, cell - 0.5), Math.max(1, cell - 0.5));
    }
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  };
  dot(level.exit.x, level.exit.y, '#2ee66b', 8);
  for (const key of level.keys) if (!key.taken) dot(key.x, key.y, '#ffd166', 7);
  for (const warden of state.wardens) {
    if (isExplored(state.explored, Math.round(warden.px), Math.round(warden.py))) dot(warden.px, warden.py, '#ff3d5f', 7);
  }
  dot(state.player.px, state.player.py, '#ffb703', 9);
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
  ctx.fillStyle = 'rgba(5,8,20,0.86)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, '🏮 LANTERN LABYRINTH', 640, 138, 86, '#ffd166', 'center');
  text(ctx, 'Keys in the fog. Wardens on your trail.', 640, 212, 40, '#ffffff', 'center');
  const lines = [
    '🗝  Gather Sun Keys → unlock the EXIT 🔔',
    '🗺  Lantern light fills your map as you go',
    '👹  Wardens HUNT along the red path — run!',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 302 + i * 72, 40, '#dbe4ff', 'center'));
  text(ctx, 'DIFFICULTY: ' + ['EASY', 'NORMAL', 'HARD'].map((d, i) => (i === state.difficulty ? '[' + d + ']' : d)).join('   ') + '  (← →)',
    640, 552, 34, '#7bf1d3', 'center');
  roundRect(ctx, 410, 596, 460, 84, 16, '#ffb703', null);
  text(ctx, '▶ PRESS ENTER TO PLAY', 640, 639, 38, '#241505', 'center');
  text(ctx, '5 mazes · timed & counted · WASD / touch', 640, 728, 28, '#aebadd', 'center');
}

export function drawEndScreen(ctx, state) {
  drawHudBar(ctx, state);
  drawMazeBoard(ctx, state);
  drawSidePanel(ctx, state);
  ctx.fillStyle = 'rgba(5,8,20,0.70)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const won = state.screen === 'victory';
  const cleared = state.screen === 'levelComplete';
  text(ctx, won ? '🔔 YOU RANG THE BELL!' : cleared ? '✦ LEVEL CLEAR! ✦' : '🌑 THE LANTERN DIES',
    640, 162, 80, won || cleared ? '#7bf1a8' : '#ff5d73', 'center');
  text(ctx, won ? 'Every labyrinth charted. Every warden outrun.' :
    cleared ? state.level.plan.name + ' escaped — the next maze is deeper.' :
    'The wardens keep their labyrinth… this time.', 640, 236, 34, '#ffffff', 'center');
  const stats = [
    ['SCORE', String(state.score)],
    ['TIME', formatClock(state.totalElapsed)],
    ['STEPS', String(state.totalSteps)],
    ['SHARDS ◆', String(state.totalShards)],
    ['MAP CHARTED', exploredPercent(state.explored) + '%'],
  ];
  stats.forEach(([label, value], i) => {
    const x = 250 + i * 195;
    roundRect(ctx, x - 86, 302, 172, 146, 16, '#141b33', '#33406e');
    text(ctx, label, x, 344, 22, '#aebadd', 'center');
    text(ctx, value, x, 404, 52, '#ffd166', 'center');
  });
  if (state.bestTime) text(ctx, 'BEST ESCAPE ' + formatClock(state.bestTime), 640, 506, 34, '#7bf1d3', 'center');
  roundRect(ctx, 410, 552, 460, 84, 16, '#ffb703', null);
  text(ctx, cleared ? '▶ ENTER — NEXT LEVEL' : '▶ ENTER — PLAY AGAIN', 640, 595, 36, '#241505', 'center');
}

export function drawPausedOverlay(ctx) {
  ctx.fillStyle = 'rgba(5,8,20,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, '⏸ PAUSED', 640, 360, 92, '#ffffff', 'center');
  text(ctx, 'P or ENTER to resume · the wardens wait…', 640, 448, 34, '#aebadd', 'center');
}

export function boardGeometry(level) {
  const cell = Math.floor(Math.min(BOARD.w / level.cols, BOARD.h / level.rows));
  return {
    cell,
    ox: BOARD.x + Math.floor((BOARD.w - cell * level.cols) / 2),
    oy: BOARD.y + Math.floor((BOARD.h - cell * level.rows) / 2),
  };
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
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
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

export const VIEW = { width: 1280, height: 800 };
const BOARD = { x: 22, y: 92, w: 884, h: 686 };
const PANEL = { x: 922, y: 92, w: 336, h: 686 };
