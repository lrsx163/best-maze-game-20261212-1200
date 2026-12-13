// Bright, judge-readable rendering. The whole maze is always visible: dark
// walls, warm charted floor, cool fog tint on unexplored floor, and a golden
// lantern glow. Every actor carries a big icon plus a text label, and the
// title, objective and clock stay in headline type on every screen.

import { exploredPercent, lanternSightRadius } from './fogOfWar.js';
import { loudestAlert, nearestHuntDistance } from './wardenEnemies.js';

export const VIEW = { width: 1280, height: 800 };
const BOARD = { x: 24, y: 118, w: 868, h: 650 };
const PANEL = { x: 912, y: 118, w: 344, h: 650 };

export function boardGeometry(level) {
  const cell = Math.min(BOARD.w / level.cols, BOARD.h / level.rows);
  return {
    cell,
    ox: BOARD.x + (BOARD.w - cell * level.cols) / 2,
    oy: BOARD.y + (BOARD.h - cell * level.rows) / 2,
  };
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function text(ctx, value, x, y, size, color, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px system-ui, "Segoe UI", sans-serif`;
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

function labelPill(ctx, value, cx, cy, bg, fg) {
  ctx.font = '800 17px system-ui, "Segoe UI", sans-serif';
  const w = ctx.measureText(value).width + 18;
  roundRect(ctx, cx - w / 2, cy - 13, w, 26, 13, bg, 'rgba(255,255,255,0.85)');
  text(ctx, value, cx, cy + 1, 17, fg, 'center');
}

export function drawBackdrop(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#232c5e');
  gradient.addColorStop(1, '#141a3d');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawTopBar(ctx, state) {
  roundRect(ctx, 16, 12, 1248, 92, 16, '#101736', '#46539c');
  text(ctx, '🏮 LANTERN LABYRINTH', 36, 42, 40, '#ffd166');
  text(ctx, 'Get the Sun Keys · dodge the wardens · escape!', 38, 80, 21, '#cdd7ff');
  const level = state.level;
  text(ctx, `LEVEL ${state.levelIndex + 1}/5`, 700, 42, 30, '#ffffff', 'center');
  text(ctx, level.plan.name, 700, 78, 19, '#9fb0e8', 'center');
  text(ctx, `⏱ ${formatClock(state.timeLeft)}`, 880, 42, 38, state.timeLeft < 30 ? '#ff7b8f' : '#ffffff', 'center');
  text(ctx, `SCORE ${state.score}`, 880, 78, 21, '#7bf1d3', 'center');
  text(ctx, `🔑 ${state.keysHeld}/${level.keys.length}`, 1035, 42, 36, '#ffd166', 'center');
  text(ctx, '♥'.repeat(Math.max(0, state.lives)) || '—', 1035, 78, 24, '#ff7b8f', 'center');
  const alert = loudestAlert(state.wardens);
  const alertBg = alert === 'HUNT' ? '#c81e3a' : alert === 'STUNNED' ? '#0e7a63' : '#2c376e';
  roundRect(ctx, 1112, 26, 138, 64, 12, alertBg, '#ffffff');
  text(ctx, 'WARDENS', 1181, 46, 17, '#ffffff', 'center');
  text(ctx, alert, 1181, 72, 24, '#ffffff', 'center');
}

export function drawMazeBoard(ctx, state) {
  const { cell, ox, oy } = boardGeometry(state.level);
  roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12, 16, '#0d1226', '#46539c');
  drawMazeCells(ctx, state, cell, ox, oy);
  drawExitGate(ctx, state, cell, ox, oy);
  drawPickups(ctx, state, cell, ox, oy);
  drawWardens(ctx, state, cell, ox, oy);
  drawPlayer(ctx, state, cell, ox, oy);
  drawLanternGlow(ctx, state, cell, ox, oy);
  drawBoardBanner(ctx, state);
}

function drawMazeCells(ctx, state, cell, ox, oy) {
  const level = state.level;
  const sight = lanternSightRadius(state.oil);
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      const px = ox + x * cell;
      const py = oy + y * cell;
      if (level.grid[y][x] === 1) {
        ctx.fillStyle = '#2b3566';
        ctx.fillRect(px, py, cell + 1, cell + 1);
        ctx.fillStyle = '#46539c';
        ctx.fillRect(px, py, cell + 1, Math.max(3, cell * 0.16));
      } else if (state.explored[y][x]) {
        const lit = Math.hypot(x - state.player.px, y - state.player.py) <= sight;
        ctx.fillStyle = lit ? '#ffe9a8' : '#f2cf7e';
        ctx.fillRect(px, py, cell + 1, cell + 1);
      } else {
        ctx.fillStyle = '#93a3cc';
        ctx.fillRect(px, py, cell + 1, cell + 1);
        if ((x * 31 + y * 17) % 5 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.beginPath();
          ctx.arc(px + cell / 2, py + cell / 2, cell * 0.14, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

function drawLanternGlow(ctx, state, cell, ox, oy) {
  const sight = lanternSightRadius(state.oil);
  const cx = ox + (state.player.px + 0.5) * cell;
  const cy = oy + (state.player.py + 0.5) * cell;
  const glow = ctx.createRadialGradient(cx, cy, cell * 0.4, cx, cy, sight * cell);
  glow.addColorStop(0, 'rgba(255,214,90,0.34)');
  glow.addColorStop(1, 'rgba(255,214,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  ctx.strokeStyle = 'rgba(255,209,102,0.75)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, sight * cell, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawExitGate(ctx, state, cell, ox, oy) {
  const exit = state.level.exit;
  const cx = ox + (exit.x + 0.5) * cell;
  const cy = oy + (exit.y + 0.5) * cell;
  const open = state.keysHeld >= state.level.keys.length;
  const pulse = 1 + Math.sin(state.elapsed * 4) * 0.06;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);
  roundRect(ctx, -cell * 0.46, -cell * 0.46, cell * 0.92, cell * 0.92, 8,
    open ? '#12b76a' : '#7a4a12', '#ffffff');
  text(ctx, open ? '🔔' : '🔒', 0, 2, cell * 0.62, '#ffffff', 'center');
  ctx.restore();
  labelPill(ctx, open ? 'EXIT OPEN!' : `EXIT ${state.keysHeld}/${state.level.keys.length}`,
    cx, cy - cell * 0.85, open ? '#12b76a' : '#7a4a12', '#ffffff');
}

function drawPickups(ctx, state, cell, ox, oy) {
  for (const shard of state.level.shards) {
    if (shard.taken) continue;
    const cx = ox + (shard.x + 0.5) * cell;
    const cy = oy + (shard.y + 0.5) * cell;
    ctx.fillStyle = '#12c2d4';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - cell * 0.3);
    ctx.lineTo(cx + cell * 0.22, cy);
    ctx.lineTo(cx, cy + cell * 0.3);
    ctx.lineTo(cx - cell * 0.22, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  for (const key of state.level.keys) {
    if (key.taken) continue;
    const cx = ox + (key.x + 0.5) * cell;
    const cy = oy + (key.y + 0.5) * cell;
    const ring = cell * (0.52 + Math.sin(state.elapsed * 4 + key.x) * 0.05);
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, ring, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, '🔑', cx, cy + 2, cell * 0.58, '#ffffff', 'center');
    labelPill(ctx, 'SUN KEY', cx, cy - cell * 0.82, '#ffb703', '#3a2703');
  }
}

function drawWardens(ctx, state, cell, ox, oy) {
  for (const warden of state.wardens) {
    const cx = ox + (warden.px + 0.5) * cell;
    const cy = oy + (warden.py + 0.5) * cell;
    if (warden.alert === 'HUNT') {
      ctx.strokeStyle = 'rgba(255,45,85,0.9)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.58, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(cx - cell * 0.34, cy - cell * 0.28);
    ctx.lineTo(cx - cell * 0.46, cy - cell * 0.62);
    ctx.lineTo(cx - cell * 0.1, cy - cell * 0.44);
    ctx.moveTo(cx + cell * 0.34, cy - cell * 0.28);
    ctx.lineTo(cx + cell * 0.46, cy - cell * 0.62);
    ctx.lineTo(cx + cell * 0.1, cy - cell * 0.44);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - cell * 0.16, cy - cell * 0.08, cell * 0.1, 0, Math.PI * 2);
    ctx.arc(cx + cell * 0.16, cy - cell * 0.08, cell * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1033';
    ctx.beginPath();
    ctx.arc(cx - cell * 0.16, cy - cell * 0.08, cell * 0.05, 0, Math.PI * 2);
    ctx.arc(cx + cell * 0.16, cy - cell * 0.08, cell * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy + cell * 0.22, cell * 0.16, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    const badge = warden.alert === 'HUNT' ? '!' : warden.alert === 'STUNNED' ? 'Zz' : '';
    if (badge) {
      ctx.fillStyle = warden.alert === 'HUNT' ? '#ff2d55' : '#0e7a63';
      ctx.beginPath();
      ctx.arc(cx + cell * 0.42, cy - cell * 0.42, cell * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      text(ctx, badge, cx + cell * 0.42, cy - cell * 0.4, cell * 0.34, '#ffffff', 'center');
    }
    labelPill(ctx, 'WARDEN', cx, cy - cell * 0.88, '#c81e3a', '#ffffff');
  }
}

function drawPlayer(ctx, state, cell, ox, oy) {
  const cx = ox + (state.player.px + 0.5) * cell;
  const cy = oy + (state.player.py + 0.5) * cell;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.57, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffb703';
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.05, cell * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1033';
  ctx.beginPath();
  ctx.arc(cx - cell * 0.11, cy - cell * 0.1, cell * 0.045, 0, Math.PI * 2);
  ctx.arc(cx + cell * 0.11, cy - cell * 0.1, cell * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a1033';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy + cell * 0.02, cell * 0.13, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  text(ctx, '🏮', cx + cell * 0.42, cy + cell * 0.34, cell * 0.5, '#ffffff', 'center');
  labelPill(ctx, '▼ YOU', cx, cy - cell * 0.9, '#ffb703', '#3a2703');
}

function drawBoardBanner(ctx, state) {
  const alert = loudestAlert(state.wardens);
  const open = state.keysHeld >= state.level.keys.length;
  let banner = null;
  if (state.messageTimer > 0) banner = state.message;
  else if (open) banner = '🔔 EXIT OPEN — RUN TO THE GATE!';
  else if (alert === 'HUNT') banner = '⚠ WARDEN HUNTING YOU — RUN!';
  if (!banner) return;
  ctx.font = '800 30px system-ui, "Segoe UI", sans-serif';
  const w = Math.min(BOARD.w - 40, ctx.measureText(banner).width + 56);
  const x = BOARD.x + (BOARD.w - w) / 2;
  roundRect(ctx, x, BOARD.y + BOARD.h - 66, w, 54, 14, 'rgba(16,23,54,0.94)', '#ffd166');
  text(ctx, banner, BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h - 38, 30, '#ffd166', 'center');
}

function bar(ctx, x, y, w, h, fraction, color) {
  roundRect(ctx, x, y, w, h, h / 2, '#232c5e', null);
  if (fraction > 0) roundRect(ctx, x, y, Math.max(h, w * Math.min(1, fraction)), h, h / 2, color, null);
}

export function drawSidePanel(ctx, state) {
  const level = state.level;
  const x = PANEL.x;
  roundRect(ctx, x, PANEL.y, PANEL.w, PANEL.h, 16, '#101736', '#46539c');
  const remaining = level.keys.length - state.keysHeld;
  const objective = remaining > 0 ? `🔑 FIND ${remaining} KEY${remaining > 1 ? 'S' : ''}` : '🔔 GO TO EXIT!';
  roundRect(ctx, x + 18, PANEL.y + 18, PANEL.w - 36, 62, 12, remaining > 0 ? '#ffb703' : '#12b76a', null);
  text(ctx, objective, x + PANEL.w / 2, PANEL.y + 50, 34, remaining > 0 ? '#3a2703' : '#ffffff', 'center');

  const percent = exploredPercent(state.explored, level.grid);
  text(ctx, `🗺 MAP FILLED ${percent}%`, x + 22, PANEL.y + 112, 30, '#7bf1d3');
  bar(ctx, x + 22, PANEL.y + 134, PANEL.w - 44, 16, percent / 100, '#2ee6a8');
  drawMinimap(ctx, state, x + 22, PANEL.y + 162, PANEL.w - 44, 196);

  const danger = nearestHuntDistance(state.wardens);
  const hunting = Number.isFinite(danger);
  roundRect(ctx, x + 18, PANEL.y + 376, PANEL.w - 36, 58, 12, hunting ? '#c81e3a' : '#232c5e', null);
  text(ctx, hunting ? `⚠ WARDEN ${danger} STEPS!` : 'Wardens patrol…',
    x + PANEL.w / 2, PANEL.y + 406, 28, '#ffffff', 'center');

  text(ctx, `🏮 LANTERN OIL ${Math.round(state.oil)}%`, x + 22, PANEL.y + 464, 24, '#ffd166');
  bar(ctx, x + 22, PANEL.y + 484, PANEL.w - 44, 14, state.oil / 100, '#ffb703');
  text(ctx, `◆ SHARDS ${state.shardsGot}   COMBO ×${state.combo}`, x + 22, PANEL.y + 524, 24, '#7be7f1');
  text(ctx, `STEPS ${state.steps} · TIME ${formatClock(state.elapsed)}`, x + 22, PANEL.y + 556, 21, '#cdd7ff');

  const legend = [
    ['#ffb703', 'YOU'],
    ['#e63946', 'WARDEN'],
    ['#93a3cc', 'fog'],
    ['#f2cf7e', 'charted'],
  ];
  legend.forEach(([color, label], i) => {
    const lx = x + 22 + (i % 2) * 168;
    const yy = PANEL.y + 588 + Math.floor(i / 2) * 30;
    ctx.fillStyle = color;
    ctx.fillRect(lx, yy - 9, 18, 18);
    text(ctx, label, lx + 26, yy, 16, '#cdd7ff');
  });
}

function drawMinimap(ctx, state, x, y, w, h) {
  const level = state.level;
  const cell = Math.min(w / level.cols, h / level.rows);
  const ox = x + (w - cell * level.cols) / 2;
  const oy = y + (h - cell * level.rows) / 2;
  roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 10, '#0d1226', '#46539c');
  for (let gy = 0; gy < level.rows; gy++) {
    for (let gx = 0; gx < level.cols; gx++) {
      if (level.grid[gy][gx] === 1) ctx.fillStyle = '#2b3566';
      else ctx.fillStyle = state.explored[gy][gx] ? '#f2cf7e' : '#93a3cc';
      ctx.fillRect(ox + gx * cell, oy + gy * cell, cell + 0.5, cell + 0.5);
    }
  }
  const dot = (cellPos, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cellPos.x + 0.5) * cell, oy + (cellPos.y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  level.keys.filter((k) => !k.taken).forEach((k) => dot(k, '#ffb703', 6));
  dot(level.exit, '#12b76a', 7);
  state.wardens.forEach((warden) => dot({ x: warden.px, y: warden.py }, '#e63946', 6));
  dot({ x: state.player.px, y: state.player.py }, '#ffffff', 7);
}

export function drawTouchPad(ctx, state) {
  if (!state.touchMode) return;
  const buttons = [['▲', 112, 640], ['◀', 52, 700], ['▼', 112, 700], ['▶', 172, 700]];
  for (const [glyph, cx, cy] of buttons) {
    ctx.fillStyle = 'rgba(16,23,54,0.75)';
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, glyph, cx, cy, 26, '#ffd166', 'center');
  }
}

export function drawTitleScreen(ctx, state) {
  drawMazeBoard(ctx, state);
  drawSidePanel(ctx, state);
  ctx.fillStyle = 'rgba(10,14,36,0.55)';
  ctx.fillRect(0, 104, VIEW.width, VIEW.height - 104);
  roundRect(ctx, 190, 150, 900, 540, 24, 'rgba(16,23,54,0.96)', '#ffd166');
  text(ctx, '🏮 LANTERN LABYRINTH', 640, 222, 64, '#ffd166', 'center');
  text(ctx, '5 mazes · Sun Keys · hunting wardens · one way out', 640, 272, 26, '#cdd7ff', 'center');
  const rows = [
    '🔑  Gather every SUN KEY to unlock the EXIT',
    '👹  Wardens HUNT you — break away or flare them',
    '🗺  Your lantern FILLS THE MAP as you explore',
  ];
  rows.forEach((row, i) => text(ctx, row, 640, 340 + i * 58, 32, '#ffffff', 'center'));
  const names = ['EASY', 'NORMAL', 'HARD'];
  names.forEach((name, i) => {
    const bx = 430 + i * 150;
    const active = state.difficulty === i;
    roundRect(ctx, bx, 522, 130, 48, 12, active ? '#ffb703' : '#232c5e', '#ffffff');
    text(ctx, name, bx + 65, 547, 22, active ? '#3a2703' : '#cdd7ff', 'center');
  });
  roundRect(ctx, 470, 592, 340, 62, 14, '#12b76a', '#ffffff');
  text(ctx, '▶ PRESS ENTER TO PLAY', 640, 624, 28, '#ffffff', 'center');
  text(ctx, 'WASD / arrows move · SHIFT dash · SPACE flare · P pause · M mute · touch pad works',
    640, 716, 20, '#9fb0e8', 'center');
}

export function drawEndScreen(ctx, state) {
  drawMazeBoard(ctx, state);
  drawSidePanel(ctx, state);
  ctx.fillStyle = 'rgba(10,14,36,0.55)';
  ctx.fillRect(0, 104, VIEW.width, VIEW.height - 104);
  const won = state.screen === 'victory';
  roundRect(ctx, 215, 165, 850, 500, 24, 'rgba(16,23,54,0.96)', won ? '#12b76a' : '#e63946');
  text(ctx, won ? '🏆 YOU ESCAPED!' : '👹 THE WARDENS GOT YOU', 640, 242, 58,
    won ? '#2ee6a8' : '#ff7b8f', 'center');
  text(ctx, won ? 'Every labyrinth charted. Every warden outrun.' : 'The lantern goes dark… this time.',
    640, 292, 25, '#cdd7ff', 'center');
  const stats = [
    ['SCORE', String(state.score)],
    ['TIME', formatClock(state.totalElapsed)],
    ['STEPS', String(state.totalSteps)],
    ['SHARDS', String(state.totalShards)],
  ];
  stats.forEach(([label, value], i) => {
    const bx = 275 + i * 190;
    roundRect(ctx, bx, 340, 170, 110, 14, '#232c5e', '#46539c');
    text(ctx, label, bx + 85, 372, 20, '#9fb0e8', 'center');
    text(ctx, value, bx + 85, 416, 40, '#ffffff', 'center');
  });
  if (state.bestTime) {
    text(ctx, `BEST ESCAPE ${formatClock(state.bestTime)}`, 640, 492, 26, '#ffd166', 'center');
  }
  roundRect(ctx, 475, 532, 330, 62, 14, '#12b76a', '#ffffff');
  text(ctx, '▶ ENTER — PLAY AGAIN', 640, 564, 27, '#ffffff', 'center');
}

export function drawPausedOverlay(ctx) {
  ctx.fillStyle = 'rgba(10,14,36,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, '⏸ PAUSED', 640, 380, 64, '#ffd166', 'center');
  text(ctx, 'Press P to keep exploring', 640, 440, 26, '#ffffff', 'center');
}
