// Rendering: a quiet board, not an infographic. Dark themed walls, warm
// charted floor, cool fog where the map is still blank, and one golden
// lantern glow around the keeper. Actors are drawn as figures — hooded
// patroller, horned hunter, crowned gatekeeper — with no text labels on
// the maze; the only words live in a slim top bar and the side panel.

import { exploredPercent, lanternSightRadius } from './fogOfWar.js';
import { loudestAlert } from './wardenEnemies.js';

export const VIEW = { width: 1280, height: 720 };
const BOARD = { x: 22, y: 76, w: 884, h: 612 };
const PANEL = { x: 922, y: 76, w: 336, h: 612 };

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

function text(ctx, value, x, y, size, color, align = 'left', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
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

export function drawBackdrop(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#1d2347');
  gradient.addColorStop(1, '#10142e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawTopBar(ctx, state) {
  const level = state.level;
  text(ctx, `LEVEL ${state.levelIndex + 1} / 5`, 28, 40, 30, '#ffd166');
  text(ctx, level.plan.name, 232, 42, 23, '#aebbe8', 'left', 650);
  text(ctx, formatClock(state.timeLeft), 640, 40, 38,
    state.timeLeft < 30 ? '#ff7b8f' : '#ffffff', 'center');
  text(ctx, `SCORE ${state.score}`, 800, 42, 24, '#7bf1d3', 'center');
  drawKeyGlyph(ctx, 958, 40, 15, '#ffd166');
  text(ctx, `${state.keysHeld} / ${level.keys.length}`, 984, 42, 28, '#ffd166');
  text(ctx, '♥'.repeat(Math.max(0, state.lives)) || '—', 1252, 42, 26, '#ff7b8f', 'right');
}

function drawKeyGlyph(ctx, cx, cy, r, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(3, r * 0.32);
  ctx.beginPath();
  ctx.arc(cx - r * 0.45, cy, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 1.15, cy);
  ctx.moveTo(cx + r * 0.75, cy);
  ctx.lineTo(cx + r * 0.75, cy + r * 0.55);
  ctx.moveTo(cx + r * 1.15, cy);
  ctx.lineTo(cx + r * 1.15, cy + r * 0.7);
  ctx.stroke();
}

export function drawMazeBoard(ctx, state) {
  const { cell, ox, oy } = boardGeometry(state.level);
  roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12, 16, '#0b0f24', '#39427a');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h, 12);
  ctx.clip();
  drawMazeCells(ctx, state, cell, ox, oy);
  drawPortals(ctx, state, cell, ox, oy);
  drawExitGate(ctx, state, cell, ox, oy);
  drawPickups(ctx, state, cell, ox, oy);
  drawDecoyBell(ctx, state, cell, ox, oy);
  drawWardens(ctx, state, cell, ox, oy);
  drawPlayer(ctx, state, cell, ox, oy);
  drawLanternGlow(ctx, state, cell, ox, oy);
  ctx.restore();
  drawMessageToast(ctx, state);
}

function drawMazeCells(ctx, state, cell, ox, oy) {
  const level = state.level;
  const theme = level.plan.theme;
  const sight = lanternSightRadius(state.oil);
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      const px = ox + x * cell;
      const py = oy + y * cell;
      if (level.grid[y][x] === 1) {
        ctx.fillStyle = theme.wall;
        ctx.fillRect(px, py, cell + 1, cell + 1);
        ctx.fillStyle = theme.wallTop;
        ctx.fillRect(px, py, cell + 1, Math.max(3, cell * 0.18));
      } else if (state.explored[y][x]) {
        const near = Math.hypot(x - state.player.px, y - state.player.py) <= sight;
        ctx.fillStyle = near ? theme.lit : theme.charted;
        ctx.fillRect(px, py, cell + 1, cell + 1);
      } else {
        ctx.fillStyle = theme.fog;
        ctx.fillRect(px, py, cell + 1, cell + 1);
      }
    }
  }
}

function drawLanternGlow(ctx, state, cell, ox, oy) {
  const sight = lanternSightRadius(state.oil);
  const cx = ox + (state.player.px + 0.5) * cell;
  const cy = oy + (state.player.py + 0.5) * cell;
  const glow = ctx.createRadialGradient(cx, cy, cell * 0.3, cx, cy, sight * cell);
  glow.addColorStop(0, 'rgba(255,214,90,0.30)');
  glow.addColorStop(0.7, 'rgba(255,190,70,0.10)');
  glow.addColorStop(1, 'rgba(255,190,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  // Gentle vignette so the board edges fall into night.
  const shade = ctx.createRadialGradient(
    BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h / 2, BOARD.h * 0.42,
    BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h / 2, BOARD.w * 0.72,
  );
  shade.addColorStop(0, 'rgba(6,8,24,0)');
  shade.addColorStop(1, 'rgba(6,8,24,0.38)');
  ctx.fillStyle = shade;
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
}

// Moon portals: twin rings of pale light. Step in one, out the other.
function drawPortals(ctx, state, cell, ox, oy) {
  const hues = ['#7be7f1', '#c792ff'];
  for (const portal of state.level.portals) {
    for (const end of [portal.a, portal.b]) {
      const cx = ox + (end.x + 0.5) * cell;
      const cy = oy + (end.y + 0.5) * cell;
      const pulse = 1 + Math.sin(state.elapsed * 3 + portal.hue * 2) * 0.07;
      ctx.fillStyle = 'rgba(160,230,255,0.30)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, cell * 0.42 * pulse, cell * 0.32 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hues[portal.hue % hues.length];
      ctx.lineWidth = Math.max(3.5, cell * 0.13);
      ctx.beginPath();
      ctx.ellipse(cx, cy, cell * 0.46 * pulse, cell * 0.35 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cell * 0.3 * pulse, cell * 0.21 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawExitGate(ctx, state, cell, ox, oy) {
  const exit = state.level.exit;
  const cx = ox + (exit.x + 0.5) * cell;
  const cy = oy + (exit.y + 0.5) * cell;
  const open = state.keysHeld >= state.level.keys.length;
  const w = cell * 0.86;
  const h = cell * 1.05;
  // Stone arch with a door: barred while locked, spilling light when open.
  ctx.fillStyle = open ? '#ffe9a8' : '#3d2c1c';
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy - h * 0.08);
  ctx.arc(cx, cy - h * 0.08, w / 2, Math.PI, 0);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = open ? '#12b76a' : '#c9a86a';
  ctx.lineWidth = Math.max(3, cell * 0.1);
  ctx.stroke();
  if (open) {
    ctx.fillStyle = 'rgba(255,233,168,0.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.85, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#1c1410';
    ctx.lineWidth = Math.max(2, cell * 0.07);
    for (const offset of [-0.24, 0, 0.24]) {
      ctx.beginPath();
      ctx.moveTo(cx + cell * offset, cy - h * 0.42);
      ctx.lineTo(cx + cell * offset, cy + h / 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(cx, cy + cell * 0.08, cell * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPickups(ctx, state, cell, ox, oy) {
  for (const shard of state.level.shards) {
    if (shard.taken) continue;
    const cx = ox + (shard.x + 0.5) * cell;
    const cy = oy + (shard.y + 0.5) * cell;
    ctx.fillStyle = '#37d0c4';
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - cell * 0.26);
    ctx.lineTo(cx + cell * 0.18, cy);
    ctx.lineTo(cx, cy + cell * 0.26);
    ctx.lineTo(cx - cell * 0.18, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  for (const bell of state.level.bells) {
    if (bell.taken) continue;
    const cx = ox + (bell.x + 0.5) * cell;
    const cy = oy + (bell.y + 0.5) * cell;
    drawBellGlyph(ctx, cx, cy, cell * 0.34, '#e8eefc');
  }
  for (const key of state.level.keys) {
    if (key.taken) continue;
    const cx = ox + (key.x + 0.5) * cell;
    const cy = oy + (key.y + 0.5) * cell + Math.sin(state.elapsed * 3 + key.x) * cell * 0.05;
    ctx.fillStyle = 'rgba(255,183,3,0.28)';
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.52, 0, Math.PI * 2);
    ctx.fill();
    drawKeyGlyph(ctx, cx - cell * 0.1, cy, cell * 0.42, '#ffb703');
  }
}

function drawBellGlyph(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + r * 0.55);
  ctx.quadraticCurveTo(cx - r * 0.85, cy - r * 0.5, cx, cy - r * 0.85);
  ctx.quadraticCurveTo(cx + r * 0.85, cy - r * 0.5, cx + r, cy + r * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a6aa8';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffb703';
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.78, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
}

function drawDecoyBell(ctx, state, cell, ox, oy) {
  if (!state.decoy) return;
  const cx = ox + (state.decoy.x + 0.5) * cell;
  const cy = oy + (state.decoy.y + 0.5) * cell;
  for (let ring = 1; ring <= 3; ring++) {
    const phase = (state.elapsed * 1.6 + ring / 3) % 1;
    ctx.strokeStyle = `rgba(255,209,102,${0.75 * (1 - phase)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * (0.5 + phase * 2.4), 0, Math.PI * 2);
    ctx.stroke();
  }
  drawBellGlyph(ctx, cx, cy, cell * 0.42, '#ffd166');
}

function drawWardens(ctx, state, cell, ox, oy) {
  for (const warden of state.wardens) {
    const cx = ox + (warden.px + 0.5) * cell;
    const cy = oy + (warden.py + 0.5) * cell;
    const bob = Math.sin(state.elapsed * 6 + warden.id * 2) * cell * 0.03;
    ctx.fillStyle = 'rgba(8,10,28,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + cell * 0.42, cell * 0.36, cell * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    if (warden.kind === 'patroller') drawPatroller(ctx, cx, cy + bob, cell);
    else if (warden.kind === 'gatekeeper') drawGatekeeper(ctx, cx, cy + bob, cell);
    else drawHunter(ctx, cx, cy + bob, cell);
    if (warden.alert === 'HUNT') {
      text(ctx, '!', cx + cell * 0.44, cy - cell * 0.52, cell * 0.55, '#ff2d55', 'center');
    } else if (warden.alert === 'STUNNED') {
      text(ctx, 'z', cx + cell * 0.44, cy - cell * 0.5, cell * 0.42, '#7bf1d3', 'center');
    }
  }
}

// Hooded patroller: violet cloak, pale mask, a small watching lantern.
function drawPatroller(ctx, cx, cy, cell) {
  ctx.fillStyle = '#6d4fc2';
  ctx.beginPath();
  ctx.moveTo(cx, cy - cell * 0.58);
  ctx.quadraticCurveTo(cx + cell * 0.46, cy - cell * 0.1, cx + cell * 0.4, cy + cell * 0.44);
  ctx.lineTo(cx - cell * 0.4, cy + cell * 0.44);
  ctx.quadraticCurveTo(cx - cell * 0.46, cy - cell * 0.1, cx, cy - cell * 0.58);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#efe9ff';
  ctx.beginPath();
  ctx.ellipse(cx, cy - cell * 0.18, cell * 0.2, cell * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241243';
  ctx.beginPath();
  ctx.arc(cx - cell * 0.08, cy - cell * 0.22, cell * 0.045, 0, Math.PI * 2);
  ctx.arc(cx + cell * 0.08, cy - cell * 0.22, cell * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c792ff';
  ctx.beginPath();
  ctx.arc(cx + cell * 0.42, cy + cell * 0.18, cell * 0.13, 0, Math.PI * 2);
  ctx.fill();
}

// Horned hunter: red, lean, all teeth and temper.
function drawHunter(ctx, cx, cy, cell) {
  ctx.fillStyle = '#d92b3a';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * cell * 0.24, cy - cell * 0.3);
    ctx.lineTo(cx + side * cell * 0.52, cy - cell * 0.68);
    ctx.lineTo(cx + side * cell * 0.06, cy - cell * 0.46);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - cell * 0.15, cy - cell * 0.1, cell * 0.1, 0, Math.PI * 2);
  ctx.arc(cx + cell * 0.15, cy - cell * 0.1, cell * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1033';
  ctx.beginPath();
  ctx.arc(cx - cell * 0.15, cy - cell * 0.1, cell * 0.05, 0, Math.PI * 2);
  ctx.arc(cx + cell * 0.15, cy - cell * 0.1, cell * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (const offset of [-0.16, -0.05, 0.06]) {
    ctx.beginPath();
    ctx.moveTo(cx + cell * offset, cy + cell * 0.16);
    ctx.lineTo(cx + cell * (offset + 0.055), cy + cell * 0.16);
    ctx.lineTo(cx + cell * (offset + 0.027), cy + cell * 0.3);
    ctx.closePath();
    ctx.fill();
  }
}

// Crowned gatekeeper: broad, dark teal, gold crown, holds the exit post.
function drawGatekeeper(ctx, cx, cy, cell) {
  ctx.fillStyle = '#14555a';
  roundRect(ctx, cx - cell * 0.44, cy - cell * 0.34, cell * 0.88, cell * 0.8, cell * 0.18,
    '#14555a', 'rgba(255,255,255,0.9)');
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.34, cy - cell * 0.34);
  ctx.lineTo(cx - cell * 0.34, cy - cell * 0.62);
  ctx.lineTo(cx - cell * 0.16, cy - cell * 0.44);
  ctx.lineTo(cx, cy - cell * 0.68);
  ctx.lineTo(cx + cell * 0.16, cy - cell * 0.44);
  ctx.lineTo(cx + cell * 0.34, cy - cell * 0.62);
  ctx.lineTo(cx + cell * 0.34, cy - cell * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(cx - cell * 0.16, cy - cell * 0.08, cell * 0.07, 0, Math.PI * 2);
  ctx.arc(cx + cell * 0.16, cy - cell * 0.08, cell * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = Math.max(2.5, cell * 0.07);
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.2, cy + cell * 0.22);
  ctx.lineTo(cx + cell * 0.2, cy + cell * 0.22);
  ctx.stroke();
}

function drawPlayer(ctx, state, cell, ox, oy) {
  const cx = ox + (state.player.px + 0.5) * cell;
  const cy = oy + (state.player.py + 0.5) * cell;
  const bob = Math.sin(state.elapsed * 7) * cell * 0.025;
  ctx.fillStyle = 'rgba(8,10,28,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + cell * 0.44, cell * 0.34, cell * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  if (state.player.invuln > 0 && Math.floor(state.elapsed * 8) % 2 === 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.56, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Amber cloak and hood, lantern swinging at the side.
  ctx.fillStyle = '#e07b24';
  ctx.beginPath();
  ctx.moveTo(cx, cy - cell * 0.56 + bob);
  ctx.quadraticCurveTo(cx + cell * 0.44, cy - cell * 0.05, cx + cell * 0.38, cy + cell * 0.44);
  ctx.lineTo(cx - cell * 0.38, cy + cell * 0.44);
  ctx.quadraticCurveTo(cx - cell * 0.44, cy - cell * 0.05, cx, cy - cell * 0.56 + bob);
  ctx.fill();
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#fff0d0';
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.2 + bob, cell * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33200c';
  ctx.beginPath();
  ctx.arc(cx - cell * 0.07, cy - cell * 0.23 + bob, cell * 0.04, 0, Math.PI * 2);
  ctx.arc(cx + cell * 0.07, cy - cell * 0.23 + bob, cell * 0.04, 0, Math.PI * 2);
  ctx.fill();
  const swing = Math.sin(state.elapsed * 5) * cell * 0.06;
  const lx = cx + cell * 0.46 + swing;
  const ly = cy + cell * 0.22;
  ctx.fillStyle = 'rgba(255,214,90,0.4)';
  ctx.beginPath();
  ctx.arc(lx, ly, cell * 0.3, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, lx - cell * 0.11, ly - cell * 0.16, cell * 0.22, cell * 0.32, 4, '#ffb703', '#7a4a12');
}

function drawMessageToast(ctx, state) {
  if (state.messageTimer <= 0 || !state.message) return;
  ctx.font = '700 22px system-ui, "Segoe UI", sans-serif';
  const w = Math.min(BOARD.w - 80, ctx.measureText(state.message).width + 44);
  const x = BOARD.x + (BOARD.w - w) / 2;
  roundRect(ctx, x, BOARD.y + BOARD.h - 52, w, 40, 12, 'rgba(13,17,40,0.88)', 'rgba(255,209,102,0.7)');
  text(ctx, state.message, BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h - 31, 22, '#ffe9b0', 'center', 700);
}

function bar(ctx, x, y, w, h, fraction, color) {
  roundRect(ctx, x, y, w, h, h / 2, '#232a55', null);
  if (fraction > 0) roundRect(ctx, x, y, Math.max(h, w * Math.min(1, fraction)), h, h / 2, color, null);
}

export function drawSidePanel(ctx, state) {
  const level = state.level;
  const x = PANEL.x;
  roundRect(ctx, x, PANEL.y, PANEL.w, PANEL.h, 16, 'rgba(13,17,40,0.72)', '#39427a');
  const percent = exploredPercent(state.explored, level.grid);
  text(ctx, 'Map', x + 24, PANEL.y + 36, 24, '#cdd7ff');
  text(ctx, `${percent}%`, x + PANEL.w - 24, PANEL.y + 36, 28, '#7bf1d3', 'right');
  bar(ctx, x + 24, PANEL.y + 56, PANEL.w - 48, 10, percent / 100, '#2ee6a8');
  drawMinimap(ctx, state, x + 24, PANEL.y + 80, PANEL.w - 48, 204);

  const remaining = level.keys.length - state.keysHeld;
  const alert = loudestAlert(state.wardens);
  const objective = remaining > 0
    ? `Find ${remaining} more Sun Key${remaining > 1 ? 's' : ''}`
    : 'The gate is open — run!';
  text(ctx, objective, x + 24, PANEL.y + 318, 23, remaining > 0 ? '#ffd166' : '#7bf1d3');
  const mood = alert === 'HUNT' ? 'A warden has your scent'
    : alert === 'LURED' ? 'The bell is drawing them off'
      : alert === 'STUNNED' ? 'Wardens reeling from the flare'
        : 'Wardens on their rounds';
  text(ctx, mood, x + 24, PANEL.y + 350, 20, alert === 'HUNT' ? '#ff8fa3' : '#aebbe8', 'left', 650);

  text(ctx, 'Lantern oil', x + 24, PANEL.y + 396, 20, '#cdd7ff', 'left', 650);
  bar(ctx, x + 24, PANEL.y + 414, PANEL.w - 48, 10, state.oil / 100, '#ffb703');
  text(ctx, 'Dash', x + 24, PANEL.y + 448, 20, '#cdd7ff', 'left', 650);
  bar(ctx, x + 24, PANEL.y + 466, PANEL.w - 48, 10, state.stamina / 100, '#37d0c4');

  drawBellGlyph(ctx, x + 38, PANEL.y + 508, 15, state.bellsHeld > 0 ? '#ffd166' : '#5a6aa8');
  text(ctx, `Decoy bells ${state.bellsHeld}  (E)`, x + 66, PANEL.y + 510, 21, '#e8eefc', 'left', 650);
  text(ctx, `◆ ${state.shardsGot} shards · combo ×${state.combo}`,
    x + 24, PANEL.y + 546, 21, '#7be7f1', 'left', 650);
  text(ctx, `${state.steps} steps · ${formatClock(state.elapsed)}`,
    x + 24, PANEL.y + 578, 20, '#aebbe8', 'left', 650);
  text(ctx, 'Shift dash · Space flare · P pause',
    x + 24, PANEL.y + 598, 17, '#7d8ac4', 'left', 600);
}

function drawMinimap(ctx, state, x, y, w, h) {
  const level = state.level;
  const theme = level.plan.theme;
  const cell = Math.min(w / level.cols, h / level.rows);
  const ox = x + (w - cell * level.cols) / 2;
  const oy = y + (h - cell * level.rows) / 2;
  roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 10, '#0b0f24', '#39427a');
  for (let gy = 0; gy < level.rows; gy++) {
    for (let gx = 0; gx < level.cols; gx++) {
      if (level.grid[gy][gx] === 1) ctx.fillStyle = theme.wall;
      else ctx.fillStyle = state.explored[gy][gx] ? theme.charted : theme.fog;
      ctx.fillRect(ox + gx * cell, oy + gy * cell, cell + 0.5, cell + 0.5);
    }
  }
  const dot = (pos, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (pos.x + 0.5) * cell, oy + (pos.y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };
  for (const portal of level.portals) { dot(portal.a, '#7be7f1', 4); dot(portal.b, '#7be7f1', 4); }
  level.keys.filter((k) => !k.taken).forEach((k) => dot(k, '#ffb703', 5));
  dot(level.exit, '#12b76a', 6);
  state.wardens.forEach((warden) => dot({ x: warden.px, y: warden.py }, '#e63946', 5));
  dot({ x: state.player.px, y: state.player.py }, '#ffffff', 6);
}

export function drawTouchPad(ctx, state) {
  if (!state.touchMode) return;
  const buttons = [['▲', 112, 556], ['◀', 52, 616], ['▼', 112, 616], ['▶', 172, 616]];
  for (const [glyph, cx, cy] of buttons) {
    ctx.fillStyle = 'rgba(13,17,40,0.7)';
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, glyph, cx, cy, 24, '#ffd166', 'center');
  }
}

export function drawTitleScreen(ctx, state) {
  drawMazeBoard(ctx, state);
  drawSidePanel(ctx, state);
  ctx.fillStyle = 'rgba(8,10,28,0.58)';
  ctx.fillRect(0, 68, VIEW.width, VIEW.height - 68);
  text(ctx, 'Lantern Labyrinth', 464, 238, 64, '#ffd166', 'center');
  text(ctx, 'Five mazes. Sun Keys, moon portals, and wardens who hunt.',
    464, 300, 24, '#e8eefc', 'center', 600);
  const rows = [
    'Gather every Sun Key to open the gate',
    'Ring a decoy bell to draw the wardens away',
    'Your lantern charts the map as you go',
  ];
  rows.forEach((row, i) => text(ctx, row, 464, 378 + i * 44, 25, '#cdd7ff', 'center', 600));
  const names = ['EASY', 'NORMAL', 'HARD'];
  names.forEach((name, i) => {
    const bx = 269 + i * 140;
    const active = state.difficulty === i;
    roundRect(ctx, bx, 530, 120, 44, 12, active ? '#ffb703' : 'rgba(35,42,85,0.9)', 'rgba(255,255,255,0.7)');
    text(ctx, name, bx + 60, 553, 20, active ? '#3a2703' : '#cdd7ff', 'center');
  });
  roundRect(ctx, 319, 606, 290, 56, 14, '#12b76a', 'rgba(255,255,255,0.85)');
  text(ctx, 'Press Enter to play', 464, 635, 25, '#ffffff', 'center');
  text(ctx, 'WASD / arrows · Shift dash · Space flare · E decoy bell · touch pad',
    464, 676, 19, '#9fb0e8', 'center', 600);
}

export function drawEndScreen(ctx, state) {
  drawMazeBoard(ctx, state);
  drawSidePanel(ctx, state);
  ctx.fillStyle = 'rgba(8,10,28,0.58)';
  ctx.fillRect(0, 68, VIEW.width, VIEW.height - 68);
  const won = state.screen === 'victory';
  text(ctx, won ? 'You escaped the labyrinth' : 'The lantern goes dark',
    464, 232, 50, won ? '#7bf1d3' : '#ff8fa3', 'center');
  text(ctx, won ? 'Every maze charted, every warden outrun.' : 'The wardens keep their halls… this time.',
    464, 286, 24, '#cdd7ff', 'center', 600);
  const stats = [
    ['Score', String(state.score)],
    ['Time', formatClock(state.totalElapsed)],
    ['Steps', String(state.totalSteps)],
    ['Shards', String(state.totalShards)],
  ];
  stats.forEach(([label, value], i) => {
    const bx = 124 + i * 180;
    text(ctx, label, bx + 80, 380, 19, '#9fb0e8', 'center', 650);
    text(ctx, value, bx + 80, 424, 42, '#ffffff', 'center');
  });
  if (state.bestTime) {
    text(ctx, `Best escape ${formatClock(state.bestTime)}`, 464, 500, 24, '#ffd166', 'center', 650);
  }
  roundRect(ctx, 324, 556, 280, 56, 14, '#12b76a', 'rgba(255,255,255,0.85)');
  text(ctx, 'Enter — play again', 464, 585, 24, '#ffffff', 'center');
}

export function drawPausedOverlay(ctx) {
  ctx.fillStyle = 'rgba(8,10,28,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'Paused', 640, 380, 56, '#ffd166', 'center');
  text(ctx, 'Press P to keep exploring', 640, 438, 24, '#ffffff', 'center', 600);
}
