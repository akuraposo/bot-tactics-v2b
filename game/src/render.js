// Tidewarden Squad — canvas renderer. Layout is fixed at 1280x720 so every
// panel (forecast, turn order, tide banner) is sized to stay readable shrunk.
import { W, H, tide, nextTide, isFlooded, activeUnit, moveRange, attackTiles, forecast, living } from './engine.js';
import { TIDES, MISSIONS } from './missions.js';

export const BOARD = { x: 24, y: 152, tile: 72 };
export const PANEL = { x: 760, w: 496 };
export const BUTTONS = [
  { id: 'wait', label: 'WAIT  (W)', x: 760, y: 646, w: 156, h: 52 },
  { id: 'heal', label: 'MEND  (H)', x: 928, y: 646, w: 156, h: 52 },
  { id: 'attack', label: 'ATTACK  ⏎', x: 1096, y: 646, w: 160, h: 52 },
];
const FONT = '"Trebuchet MS", Verdana, sans-serif';
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
const hash = (x, y, n) => { let v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };

export function drawScene(ctx, view) {
  const { st, screen, t } = view;
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#0b2a4a'); g.addColorStop(0.55, '#0e3d5c'); g.addColorStop(1, '#082238');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  drawSeaBackdrop(ctx, t);
  if (screen === 'title') { drawTitle(ctx, view); return; }
  drawTopBar(ctx, view);
  drawTurnOrder(ctx, view);
  drawBoard(ctx, view);
  drawPanel(ctx, view);
  if (view.banner) drawBanner(ctx, view.banner);
  if (st.phase !== 'battle') drawEndOverlay(ctx, view);
  for (const f of view.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1100);
    text(ctx, f.text, f.x, f.y - f.age / 22, 30, f.color, 'center');
    ctx.globalAlpha = 1;
  }
}
function drawSeaBackdrop(ctx, t) {
  ctx.strokeStyle = 'rgba(140,220,255,0.13)'; ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 32) {
      const y = 668 + i * 9 + Math.sin(x / 90 + t / 700 + i) * 4;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 60; i++) { // harbour sparkle
    ctx.fillStyle = 'rgba(255,255,255,' + (0.12 + hash(i, 3, 1) * 0.25) + ')';
    ctx.fillRect(hash(i, 1, 2) * 1280, hash(i, 2, 3) * 120, 2, 2);
  }
}
function drawTopBar(ctx, view) {
  const st = view.st, td = tide(st);
  ctx.fillStyle = 'rgba(4,24,40,0.92)'; ctx.fillRect(0, 0, 1280, 66);
  ctx.fillStyle = '#ffd166'; ctx.fillRect(0, 64, 1280, 3);
  text(ctx, '⚓ TIDEWARDEN SQUAD', 24, 33, view.cover ? 29 : 27, '#ffffff');
  // The tide banner: the mechanic, impossible to miss.
  const bx = 452, bw = 376;
  const rising = td.id === 'rising' || td.id === 'high';
  ctx.fillStyle = rising ? '#0b6fa4' : '#7a4a12';
  rr(ctx, bx, 7, bw, 52, 14); ctx.fill();
  ctx.strokeStyle = '#bfe9ff'; ctx.lineWidth = 3; rr(ctx, bx, 7, bw, 52, 14); ctx.stroke();
  text(ctx, td.arrow + '  ' + td.label + '  ' + td.arrow, bx + bw / 2, 27, 31, '#ffffff', 'center');
  text(ctx, 'next: ' + nextTide(st).label, bx + bw / 2, 50, 15, '#d9f3ff', 'center', 'normal');
  text(ctx, st.mission.title, 1256, 24, 19, '#ffd166', 'right');
  text(ctx, 'Round ' + st.round + ' · Foes left ' + living(st, 'foe').length, 1256, 48, 17, '#cfe8ff', 'right', 'normal');
}
// Turn order: one big chip per unit, name in 21px bold, active chip lit gold.
function drawTurnOrder(ctx, view) {
  const st = view.st, q = st.queue, n = q.length;
  const gap = 8, w = (1280 - 48 - gap * (n - 1)) / n;
  text(ctx, 'TURN ORDER ▸', 24, 80, 15, '#9fd8ff');
  q.forEach((u, i) => {
    const x = 24 + i * (w + gap), y = 90, h = 54;
    const active = i === st.turnPos && u.alive;
    const done = i < st.turnPos || !u.alive;
    ctx.globalAlpha = done ? 0.42 : 1;
    ctx.fillStyle = active ? '#8a5a00' : (u.team === 'hero' ? '#14476b' : '#5c2331');
    rr(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = active ? '#ffd166' : (u.team === 'hero' ? '#57b6e8' : '#ff8fa3');
    ctx.lineWidth = active ? 4 : 2; rr(ctx, x, y, w, h, 10); ctx.stroke();
    ctx.fillStyle = u.color; ctx.beginPath(); ctx.arc(x + 20, y + 22, 13, 0, 7); ctx.fill();
    text(ctx, u.glyph, x + 20, y + 23, 16, '#10222e', 'center');
    text(ctx, u.name, x + 40, y + 20, 20, '#ffffff');
    if (active) {
      ctx.fillStyle = '#10222e'; rr(ctx, x + w - 46, y + 9, 40, 22, 7); ctx.fill();
      text(ctx, 'NOW', x + w - 26, y + 20, 13, '#ffd166', 'center');
    }
    else if (done) text(ctx, '✓', x + w - 8, y + 20, 17, '#bfe9ff', 'right');
    // HP bar + numbers inside the chip
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 10, y + 38, w - 20, 10, 5); ctx.fill();
    ctx.fillStyle = u.hp / u.maxHp > 0.35 ? '#5ee08a' : '#ff6b6b';
    if (u.alive) { rr(ctx, x + 10, y + 38, (w - 20) * u.hp / u.maxHp, 10, 5); ctx.fill(); }
    ctx.globalAlpha = 1;
  });
}
function tileColors(st, x, y) {
  const c = st.rows[y][x];
  if (isFlooded(st, x, y)) return ['#1177b8', '#0d5f94'];
  switch (c) {
    case '~': return ['#8a7a52', '#77683f'];       // dry channel bed
    case ',': return ['#d9bd7f', '#c9aa63'];       // low sand
    case 'D': return ['#9c6b3f', '#85582f'];       // dock
    case 'L': return ['#cfd8dc', '#b3c0c7'];       // lighthouse steps
    case '#': return ['#6d5636', '#5a462a'];       // crates
    default: return (x + y) % 2 ? ['#3f7d6b', '#37705f'] : ['#478a76', '#3d7c68'];
  }
}
function drawBoard(ctx, view) {
  const st = view.st, { x: ox, y: oy, tile } = BOARD;
  ctx.fillStyle = 'rgba(3,18,30,0.85)'; rr(ctx, ox - 8, oy - 8, W * tile + 16, H * tile + 16, 14); ctx.fill();
  const active = activeUnit(st);
  const canAct = active && active.team === 'hero' && st.phase === 'battle' && !view.aiBusy;
  const moves = canAct && !st.moved ? moveRange(st, active) : [];
  const atk = canAct && !st.acted ? attackTiles(st, active) : [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = ox + x * tile, py = oy + y * tile;
    const [c1, c2] = tileColors(st, x, y);
    ctx.fillStyle = c1; ctx.fillRect(px + 1, py + 1, tile - 2, tile - 2);
    ctx.fillStyle = c2; ctx.fillRect(px + 1, py + tile - 14, tile - 2, 13);
    drawTileDetail(ctx, st, x, y, px, py, tile, view.t);
  }
  // Attack range first (red hatch), then move range (solid blue) on top.
  for (const t of atk) {
    const px = ox + t.x * tile, py = oy + t.y * tile;
    ctx.fillStyle = 'rgba(255,70,70,0.30)'; ctx.fillRect(px + 3, py + 3, tile - 6, tile - 6);
    ctx.strokeStyle = 'rgba(255,110,110,0.95)'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 4, py + 4, tile - 8, tile - 8);
    ctx.beginPath();
    ctx.moveTo(px + 6, py + tile - 6); ctx.lineTo(px + tile - 6, py + 6);
    ctx.moveTo(px + 6, py + tile / 2); ctx.lineTo(px + tile / 2, py + 6);
    ctx.moveTo(px + tile / 2, py + tile - 6); ctx.lineTo(px + tile - 6, py + tile / 2);
    ctx.stroke();
  }
  for (const t of moves) {
    const px = ox + t.x * tile, py = oy + t.y * tile;
    ctx.fillStyle = 'rgba(40,140,255,0.42)'; ctx.fillRect(px + 3, py + 3, tile - 6, tile - 6);
    ctx.strokeStyle = '#7cc4ff'; ctx.lineWidth = 3; ctx.strokeRect(px + 9, py + 9, tile - 18, tile - 18);
    ctx.fillStyle = '#eaf7ff';
    ctx.beginPath();
    ctx.moveTo(px + tile / 2, py + tile / 2 - 8); ctx.lineTo(px + tile / 2 + 8, py + tile / 2);
    ctx.lineTo(px + tile / 2, py + tile / 2 + 8); ctx.lineTo(px + tile / 2 - 8, py + tile / 2);
    ctx.closePath(); ctx.fill();
  }
  if (view.cursor) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.strokeRect(ox + view.cursor.x * tile + 2, oy + view.cursor.y * tile + 2, tile - 4, tile - 4);
  }
  for (const u of st.units) if (u.alive) drawUnit(ctx, u, view);
  // coordinates
  for (let x = 0; x < W; x++) text(ctx, String.fromCharCode(65 + x), ox + x * tile + tile / 2, oy + H * tile + 22, 15, '#9fd8ff', 'center');
}
function drawTileDetail(ctx, st, x, y, px, py, tile, t) {
  const c = st.rows[y][x], flooded = isFlooded(st, x, y);
  if (flooded) {
    ctx.strokeStyle = 'rgba(220,245,255,0.75)'; ctx.lineWidth = 3;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      const yy = py + 22 + i * 24;
      for (let s = 0; s <= tile - 12; s += 8) {
        const xx = px + 6 + s, yw = yy + Math.sin(s / 11 + t / 450 + x + y) * 3;
        s === 0 ? ctx.moveTo(xx, yw) : ctx.lineTo(xx, yw);
      }
      ctx.stroke();
    }
    text(ctx, '≈', px + tile - 13, py + 14, 20, '#dff6ff', 'center');
    return;
  }
  if (c === '#') {
    ctx.fillStyle = '#8a6a3e'; ctx.fillRect(px + 9, py + 12, tile - 18, tile - 22);
    ctx.strokeStyle = '#4e3a1e'; ctx.lineWidth = 3; ctx.strokeRect(px + 9, py + 12, tile - 18, tile - 22);
    ctx.beginPath(); ctx.moveTo(px + 9, py + 12); ctx.lineTo(px + tile - 9, py + tile - 10);
    ctx.moveTo(px + tile - 9, py + 12); ctx.lineTo(px + 9, py + tile - 10); ctx.stroke();
  } else if (c === 'D') {
    ctx.strokeStyle = 'rgba(60,35,10,0.55)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px + 3, py + i * tile / 4); ctx.lineTo(px + tile - 3, py + i * tile / 4); ctx.stroke(); }
  } else if (c === 'L') {
    ctx.strokeStyle = 'rgba(70,90,100,0.6)'; ctx.lineWidth = 2;
    for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(px + 3, py + i * tile / 3); ctx.lineTo(px + tile - 3, py + i * tile / 3); ctx.stroke(); }
    text(ctx, '✦', px + tile / 2, py + 16, 17, '#8a6d00', 'center');
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + hash(x, y, i) * (tile - 18), py + 8 + hash(y, x, i + 9) * (tile - 18), 4, 3);
    if (c === ',') text(ctx, '· sand ·', px + tile / 2, py + tile - 10, 11, 'rgba(90,65,20,0.8)', 'center', 'normal');
    if (c === '~') text(ctx, 'channel', px + tile / 2, py + tile - 10, 11, 'rgba(60,48,20,0.85)', 'center', 'normal');
  }
}
function drawUnit(ctx, u, view) {
  const { x: ox, y: oy, tile } = BOARD;
  const cx = ox + u.x * tile + tile / 2, cy = oy + u.y * tile + tile / 2;
  const active = activeUnit(view.st) === u;
  const targeted = view.forecastTarget === u;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 24, 8, 0, 0, 7); ctx.fill();
  // team ring
  ctx.strokeStyle = targeted ? '#ff4757' : active ? '#ffd166' : (u.team === 'hero' ? '#4dc3ff' : '#ff8fa3');
  ctx.lineWidth = active || targeted ? 5 : 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 22, 27, 11, 0, 0, 7); ctx.stroke();
  const bob = Math.sin(view.t / 380 + u.x * 2 + u.y) * 2;
  drawSilhouette(ctx, u, cx, cy + bob);
  // name + HP, big enough to read at half size
  ctx.fillStyle = 'rgba(3,18,30,0.78)'; rr(ctx, cx - 31, cy - 46, 62, 19, 6); ctx.fill();
  text(ctx, u.name, cx, cy - 36, 15, u.team === 'hero' ? '#bfe9ff' : '#ffc2cc', 'center');
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, cx - 29, cy + 27, 58, 11, 5); ctx.fill();
  ctx.fillStyle = u.hp / u.maxHp > 0.35 ? '#5ee08a' : '#ff6b6b';
  rr(ctx, cx - 29, cy + 27, 58 * Math.max(0, u.hp / u.maxHp), 11, 5); ctx.fill();
  text(ctx, u.hp + '', cx, cy + 33, 11, '#ffffff', 'center');
  if (u.wet && u.team === 'hero') text(ctx, '💧', cx + 26, cy - 22, 17, '#bfe9ff', 'center');
  if (u.pinned > 0) text(ctx, '⚓', cx - 26, cy - 22, 16, '#ffd166', 'center');
}
function drawSilhouette(ctx, u, cx, cy) {
  ctx.lineWidth = 3;
  if (u.team === 'hero') {
    ctx.fillStyle = u.color; // cloak
    ctx.beginPath(); ctx.moveTo(cx, cy - 24); ctx.lineTo(cx + 19, cy + 22); ctx.lineTo(cx - 19, cy + 22); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,30,45,0.7)'; ctx.stroke();
    ctx.fillStyle = '#ffe0bd'; ctx.beginPath(); ctx.arc(cx, cy - 27, 10, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#eaf7ff'; ctx.lineWidth = 4; ctx.beginPath(); // weapon by class
    if (u.kind === 'mara') { ctx.moveTo(cx + 14, cy + 6); ctx.lineTo(cx + 30, cy - 20); }
    else if (u.kind === 'finn') { ctx.moveTo(cx + 10, cy + 16); ctx.lineTo(cx + 28, cy - 26); }
    else if (u.kind === 'wren') { ctx.moveTo(cx + 16, cy + 20); ctx.lineTo(cx + 16, cy - 26); }
    else { ctx.moveTo(cx - 20, cy - 12); ctx.lineTo(cx - 20, cy + 18); }
    ctx.stroke();
    if (u.kind === 'bram') { ctx.fillStyle = '#c97b4a'; rr(ctx, cx + 8, cy - 14, 20, 34, 6); ctx.fill(); ctx.strokeStyle = '#5a3418'; ctx.stroke(); }
    if (u.kind === 'wren') { ctx.fillStyle = '#bfe9ff'; ctx.beginPath(); ctx.arc(cx + 16, cy - 29, 6, 0, 7); ctx.fill(); }
  } else if (u.kind === 'crab') {
    ctx.fillStyle = u.color; ctx.beginPath(); ctx.ellipse(cx, cy + 4, 24, 16, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7a1f1f'; ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#e85d4f'; ctx.beginPath(); ctx.arc(cx + s * 27, cy - 12, 11, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#c94a3e'; ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(cx + s * 18, cy + 12 + i * 3); ctx.lineTo(cx + s * 30, cy + 20 + i * 3); ctx.stroke(); }
    }
    ctx.fillStyle = '#10222e';
    ctx.beginPath(); ctx.arc(cx - 8, cy - 6, 3.5, 0, 7); ctx.arc(cx + 8, cy - 6, 3.5, 0, 7); ctx.fill();
  } else if (u.kind === 'eel') {
    ctx.strokeStyle = u.color; ctx.lineWidth = 13; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const px = cx - 24 + i * 4.8, py = cy + 8 + Math.sin(i / 1.6) * 11;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#10222e'; ctx.beginPath(); ctx.arc(cx + 24, cy - 2, 3.5, 0, 7); ctx.fill();
  } else if (u.kind === 'gull') {
    ctx.fillStyle = u.color;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + s * 30, cy - 26, cx + s * 34, cy - 4);
      ctx.quadraticCurveTo(cx + s * 16, cy + 6, cx, cy + 8); ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, 13, 17, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7a8794'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.moveTo(cx + 8, cy - 12); ctx.lineTo(cx + 24, cy - 7); ctx.lineTo(cx + 8, cy - 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#10222e'; ctx.beginPath(); ctx.arc(cx + 5, cy - 10, 3, 0, 7); ctx.fill();
  } else { // MAW, the boss
    ctx.fillStyle = '#5c1a2e'; ctx.beginPath(); ctx.ellipse(cx, cy + 2, 31, 27, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#2b0a16'; ctx.beginPath(); ctx.ellipse(cx, cy + 8, 22, 15, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) {
      const tx = cx - 19 + i * 7.6;
      ctx.beginPath(); ctx.moveTo(tx, cy - 5); ctx.lineTo(tx + 4, cy + 7); ctx.lineTo(tx + 8, cy - 5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(tx, cy + 21); ctx.lineTo(tx + 4, cy + 10); ctx.lineTo(tx + 8, cy + 21); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(cx - 14, cy - 18, 4.5, 0, 7); ctx.arc(cx + 14, cy - 18, 4.5, 0, 7); ctx.fill();
  }
}
function drawPanel(ctx, view) {
  const st = view.st, x = PANEL.x, w = PANEL.w;
  ctx.fillStyle = 'rgba(4,24,40,0.92)'; rr(ctx, x, 152, w, 484, 14); ctx.fill();
  ctx.strokeStyle = '#2a6b94'; ctx.lineWidth = 2; rr(ctx, x, 152, w, 484, 14); ctx.stroke();
  const active = activeUnit(st);
  const shown = view.forecastTarget && active ? active : (view.hoverUnit || active);
  if (shown) {
    ctx.fillStyle = shown.color; ctx.beginPath(); ctx.arc(x + 34, 186, 22, 0, 7); ctx.fill();
    text(ctx, shown.glyph, x + 34, 187, 24, '#10222e', 'center');
    text(ctx, shown.name + ' · ' + shown.role, x + 66, 178, 25, '#ffffff');
    text(ctx, 'HP ' + shown.hp + '/' + shown.maxHp + '   ATK ' + shown.atk + '   DEF ' + shown.def +
      '   MOVE ' + shown.move + '   RANGE ' + shown.range, x + 66, 206, 18, '#cfe8ff', 'left', 'normal');
    if (shown.skill) text(ctx, '★ ' + shown.skill, x + 24, 232, 16, '#ffd166', 'left', 'normal');
  }
  // Legend: move vs attack, spelled out in words and colours.
  ctx.fillStyle = 'rgba(40,140,255,0.55)'; ctx.fillRect(x + 24, 252, 30, 22);
  ctx.strokeStyle = '#7cc4ff'; ctx.strokeRect(x + 24, 252, 30, 22);
  text(ctx, '= MOVE range', x + 62, 264, 18, '#bfe0ff');
  ctx.fillStyle = 'rgba(255,70,70,0.35)'; ctx.fillRect(x + 252, 252, 30, 22);
  ctx.strokeStyle = '#ff8fa3'; ctx.strokeRect(x + 252, 252, 30, 22);
  text(ctx, '= ATTACK range', x + 290, 264, 18, '#ffc2cc');
  if (view.forecastTarget && active && active.team === 'hero') drawForecast(ctx, view, active, view.forecastTarget);
  else drawObjective(ctx, view);
  // tide cycle pips
  const py = 548;
  text(ctx, 'TIDE CYCLE:', x + 24, py, 16, '#9fd8ff');
  TIDES.forEach((td, i) => {
    const px = x + 128 + i * 92;
    ctx.fillStyle = i === st.tideIndex ? '#0b6fa4' : 'rgba(255,255,255,0.08)';
    rr(ctx, px, py - 15, 86, 30, 8); ctx.fill();
    if (i === st.tideIndex) { ctx.strokeStyle = '#bfe9ff'; ctx.lineWidth = 2; rr(ctx, px, py - 15, 86, 30, 8); ctx.stroke(); }
    text(ctx, td.label.replace('TIDE ', '').replace(' TIDE', ''), px + 43, py, 14, i === st.tideIndex ? '#ffffff' : '#8fb8cf', 'center');
  });
  // log, last three lines
  st.log.slice(-3).forEach((line, i) =>
    text(ctx, '• ' + line, x + 24, 584 + i * 21, 16, i === 2 ? '#ffffff' : '#9fc6de', 'left', 'normal'));
  for (const b of BUTTONS) {
    const enabled = b.id !== 'attack' || !!view.forecastTarget;
    ctx.globalAlpha = enabled ? 1 : 0.45;
    ctx.fillStyle = b.id === 'attack' ? '#8a2432' : '#14476b';
    rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = b.id === 'attack' ? '#ff8fa3' : '#57b6e8'; ctx.lineWidth = 2;
    rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 20, '#ffffff', 'center');
    ctx.globalAlpha = 1;
  }
}
function drawObjective(ctx, view) {
  const st = view.st, x = PANEL.x;
  ctx.fillStyle = 'rgba(255,209,102,0.12)'; rr(ctx, x + 16, 292, PANEL.w - 32, 238, 12); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; rr(ctx, x + 16, 292, PANEL.w - 32, 238, 12); ctx.stroke();
  text(ctx, '🎯 OBJECTIVE', x + 36, 324, 24, '#ffd166');
  wrapText(ctx, st.mission.objective, x + 36, 358, PANEL.w - 72, 24, '#ffffff', 23);
  text(ctx, '🌊 ' + tide(st).label + ': ' + tide(st).note, x + 36, 428, 18, '#bfe9ff', 'left', 'normal');
  const active = activeUnit(st);
  const hint = !active ? '' : active.team === 'foe' ? 'Enemy turn — watch the tide…'
    : view.healMode ? 'Click a wounded ally to mend them.'
    : st.moved ? 'Click a red foe to see the forecast.'
    : 'Click a BLUE tile to move ' + active.name + ', or a red foe to attack.';
  wrapText(ctx, hint, x + 36, 462, PANEL.w - 72, 24, '#ffffff', 21);
  text(ctx, 'Keys: arrows + Enter · W wait · H mend · Esc cancel', x + 36, 506, 15, '#9fc6de', 'left', 'normal');
}
// Forecast panel: fixed box, every number fully inside — nothing clipped.
function drawForecast(ctx, view, attacker, defender) {
  const st = view.st, x = PANEL.x, f = forecast(st, attacker, defender);
  ctx.fillStyle = 'rgba(90,18,30,0.55)'; rr(ctx, x + 16, 292, PANEL.w - 32, 238, 12); ctx.fill();
  ctx.strokeStyle = '#ff8fa3'; ctx.lineWidth = 3; rr(ctx, x + 16, 292, PANEL.w - 32, 238, 12); ctx.stroke();
  text(ctx, '⚔ FORECAST', x + 36, 320, 25, '#ffd166');
  text(ctx, attacker.name + '  →  ' + defender.name + (defender.boss ? ' ★BOSS' : ''), x + PANEL.w - 36, 320, 25, '#ffffff', 'right');
  const rows = [
    ['DAMAGE', f.dmg + (f.kills ? '  — K.O.!' : ''), '#ffffff'],
    ['HIT CHANCE', f.hit + '%', '#ffffff'],
    ['COUNTER', f.counter ? f.counter.dmg + ' dmg · ' + f.counter.hit + '%' : 'none', f.counter ? '#ffb59e' : '#9fc6de'],
    [defender.name + ' HP AFTER', defender.hp + ' → ' + f.defenderHpAfter, f.kills ? '#5ee08a' : '#ffffff'],
  ];
  rows.forEach(([label, value, color], i) => {
    const y = 356 + i * 36;
    text(ctx, label, x + 36, y, 19, '#cfe8ff', 'left', 'normal');
    text(ctx, value, x + PANEL.w - 36, y, 26, color, 'right');
  });
  const notes = [];
  if (f.riptide) notes.push('Riptide +4');
  if (f.wetBonus) notes.push('Wet hero +2');
  if (f.cover) notes.push('Cover -' + f.cover);
  if (f.dockDef) notes.push('Dock -' + f.dockDef);
  text(ctx, notes.length ? 'Modifiers: ' + notes.join(' · ') : 'No terrain modifiers',
    x + 36, 502, 16, '#ffd166', 'left', 'normal');
}
function wrapText(ctx, s, x, y, maxW, lh, color, size) {
  ctx.font = 'bold ' + size + 'px ' + FONT;
  const words = s.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(ctx, line.trim(), x, yy, size, color); line = ''; yy += lh;
    }
    line += word + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, yy, size, color);
  return yy;
}
function drawBanner(ctx, banner) {
  ctx.fillStyle = 'rgba(3,18,30,0.82)'; rr(ctx, 290, 300, 700, 104, 18); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; rr(ctx, 290, 300, 700, 104, 18); ctx.stroke();
  text(ctx, banner, 640, 352, 44, '#ffffff', 'center');
}
function drawEndOverlay(ctx, view) {
  const st = view.st, won = st.phase === 'won';
  ctx.fillStyle = 'rgba(3,14,24,0.72)'; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#0b2a4a'; rr(ctx, 340, 210, 600, 300, 20); ctx.fill();
  ctx.strokeStyle = won ? '#5ee08a' : '#ff6b6b'; ctx.lineWidth = 4; rr(ctx, 340, 210, 600, 300, 20); ctx.stroke();
  text(ctx, won ? '🏆 VICTORY!' : '🌊 THE TIDE TAKES YOU', 640, 272, 46, '#ffffff', 'center');
  const last = st.missionIndex >= MISSIONS.length - 1;
  text(ctx, won ? (last ? 'The Maw is slain. The harbour is safe!' : st.mission.title + ' cleared in ' + st.round + ' rounds.')
    : 'Your squad was washed away. Try the tide again.',
    640, 326, 21, '#cfe8ff', 'center', 'normal');
  text(ctx, 'Heroes standing: ' + living(st, 'hero').map(u => u.name).join(', ') || 'none', 640, 362, 19, '#ffd166', 'center', 'normal');
  ctx.fillStyle = won ? '#1d7a44' : '#8a2432'; rr(ctx, 490, 404, 300, 62, 14); ctx.fill();
  text(ctx, won ? (last ? 'PLAY AGAIN  ⏎' : 'NEXT MISSION  ⏎') : 'RETRY MISSION  ⏎', 640, 436, 25, '#ffffff', 'center');
}
function drawTitle(ctx, view) {
  // lighthouse + beam
  ctx.fillStyle = '#e8eef2'; ctx.beginPath();
  ctx.moveTo(150, 620); ctx.lineTo(185, 250); ctx.lineTo(235, 250); ctx.lineTo(270, 620); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d64550';
  ctx.beginPath(); ctx.moveTo(168, 430); ctx.lineTo(252, 430); ctx.lineTo(260, 520); ctx.lineTo(160, 520); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(180, 300); ctx.lineTo(240, 300); ctx.lineTo(245, 360); ctx.lineTo(175, 360); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(210, 232, 24, 0, 7); ctx.fill();
  const beam = ctx.createLinearGradient(210, 232, 900, 120);
  beam.addColorStop(0, 'rgba(255,209,102,0.35)'); beam.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(210, 232); ctx.lineTo(940, 60); ctx.lineTo(940, 300); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4f7f9'; ctx.beginPath(); ctx.arc(1130, 105, 42, 0, 7); ctx.fill();
  ctx.fillStyle = '#0b2a4a'; ctx.beginPath(); ctx.arc(1112, 92, 38, 0, 7); ctx.fill();
  text(ctx, 'TIDEWARDEN', 700, 150, 88, '#ffffff', 'center');
  text(ctx, 'S Q U A D', 700, 228, 64, '#ffd166', 'center');
  text(ctx, 'Turn-based tactics where the SEA takes a turn too.', 700, 286, 26, '#bfe9ff', 'center', 'normal');
  text(ctx, 'The tide rises and falls every round — flooded tiles close roads,', 700, 322, 21, '#cfe8ff', 'center', 'normal');
  text(ctx, 'wet heroes hit harder, and the falling tide mends your squad.', 700, 350, 21, '#cfe8ff', 'center', 'normal');
  MISSIONS.forEach((m, i) => {
    const x = 360 + i * 300, y = 404;
    ctx.fillStyle = 'rgba(4,24,40,0.9)'; rr(ctx, x, y, 280, 118, 14); ctx.fill();
    ctx.strokeStyle = i === 2 ? '#ff4d6d' : '#57b6e8'; ctx.lineWidth = 3; rr(ctx, x, y, 280, 118, 14); ctx.stroke();
    text(ctx, i === 2 ? '★ FINAL' : 'MISSION ' + (i + 1), x + 140, y + 30, 20, i === 2 ? '#ff8fa3' : '#9fd8ff', 'center');
    wrapTextCenter(ctx, m.title.split('· ')[1], x + 140, y + 64, 256, 26, '#ffffff', 23);
    text(ctx, m.foes.length + ' foes · tide turns', x + 140, y + 98, 16, '#cfe8ff', 'center', 'normal');
  });
  ctx.fillStyle = '#1d7a44'; rr(ctx, 520, 556, 360, 68, 16); ctx.fill();
  ctx.strokeStyle = '#5ee08a'; ctx.lineWidth = 3; rr(ctx, 520, 556, 360, 68, 16); ctx.stroke();
  text(ctx, '▶  SET SAIL  (Enter)', 700, 591, 30, '#ffffff', 'center');
  text(ctx, 'Mouse: click blue tiles to move, red foes to forecast · Keys: arrows, Enter, W, H', 700, 664, 18, '#9fc6de', 'center', 'normal');
}
function wrapTextCenter(ctx, s, cx, y, maxW, lh, color, size) {
  ctx.font = 'bold ' + size + 'px ' + FONT;
  if (ctx.measureText(s).width <= maxW) { text(ctx, s, cx, y, size, color, 'center'); return; }
  const words = s.split(' '); let line = '', yy = y - lh / 2;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { text(ctx, line.trim(), cx, yy, size, color, 'center'); line = ''; yy += lh; }
    line += word + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), cx, yy, size, color, 'center');
}
