// Tidewarden Squad — browser shell: input, enemy turns, staged screenshots.
import {
  createBattle, activeUnit, moveRange, targetsInRange, doMove, doAttack, doHeal,
  endTurn, aiTakeTurn, unitAt, tide, dist, living,
} from './engine.js';
import { drawScene, BOARD, BUTTONS } from './render.js';
import { seedFromUrl } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = seedFromUrl(location.search);
const shot = params.get('shot');

const view = {
  screen: 'title', st: createBattle(0, seed), t: 0,
  forecastTarget: null, hoverUnit: null, cursor: null,
  healMode: false, aiBusy: false, banner: null, floaters: [], cover: false,
};
let bannerUntil = 0, audio = null, finishing = false;
const statusEl = document.getElementById('status');

function blip(freq, dur = 0.09, type = 'sine') {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.08, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch (e) { /* sound is decoration */ }
}
function addFloaters(events) {
  for (const e of events) {
    const x = BOARD.x + e.unit.x * BOARD.tile + BOARD.tile / 2;
    const y = BOARD.y + e.unit.y * BOARD.tile + 6;
    if (e.type === 'hit' || e.type === 'counter') view.floaters.push({ text: '-' + e.amount, x, y, age: 0, color: '#ffd166' });
    else if (e.type === 'miss') view.floaters.push({ text: 'MISS', x, y, age: 0, color: '#cfe8ff' });
    else if (e.type === 'heal') view.floaters.push({ text: '+' + e.amount + ' HP', x, y, age: 0, color: '#5ee08a' });
    else if (e.type === 'ko') view.floaters.push({ text: 'K.O.!', x, y, age: 0, color: '#ff8fa3' });
  }
}
function startMission(index) {
  view.st = createBattle(index, seed);
  view.screen = 'battle';
  view.forecastTarget = null; view.healMode = false; view.aiBusy = false;
  showBanner(view.st.mission.title);
  maybeEnemyTurn();
}
function showBanner(s) { view.banner = s; bannerUntil = performance.now() + 1500; }
function finishTurn() {
  if (finishing) return;
  finishing = true;
  view.forecastTarget = null; view.healMode = false;
  const beforeRound = view.st.round;
  endTurn(view.st);
  if (view.st.round !== beforeRound && view.st.phase === 'battle') {
    showBanner(tide(view.st).arrow + '  ' + tide(view.st).label + '  ' + tide(view.st).arrow);
    blip(220, 0.25, 'triangle');
  }
  finishing = false;
  const u = activeUnit(view.st);
  if (statusEl && u) statusEl.textContent = tide(view.st).label + '. ' + u.name + ' to act.';
  maybeEnemyTurn();
}
function maybeEnemyTurn() {
  const st = view.st, u = activeUnit(st);
  if (view.screen !== 'battle' || st.phase !== 'battle' || !u || u.team !== 'foe' || view.aiBusy) return;
  view.aiBusy = true;
  setTimeout(() => {
    const events = aiTakeTurn(st, u);
    addFloaters(events);
    blip(events.length ? 160 : 300, 0.1, 'square');
    view.aiBusy = false;
    if (st.phase === 'battle') finishTurn();
  }, shot ? 60 : 700);
}
function playerAttack(target) {
  const u = activeUnit(view.st);
  const events = doAttack(view.st, u, target);
  addFloaters(events);
  blip(520, 0.12, 'sawtooth');
  view.forecastTarget = null;
  if (view.st.phase === 'battle') setTimeout(finishTurn, shot ? 30 : 550);
}
function tileFromEvent(ev) {
  const r = canvas.getBoundingClientRect();
  const px = (ev.clientX - r.left) * 1280 / r.width;
  const py = (ev.clientY - r.top) * 720 / r.height;
  return { px, py, x: Math.floor((px - BOARD.x) / BOARD.tile), y: Math.floor((py - BOARD.y) / BOARD.tile) };
}
canvas.addEventListener('pointermove', (ev) => {
  const { x, y } = tileFromEvent(ev);
  view.cursor = (x >= 0 && y >= 0 && x < 10 && y < 7) ? { x, y } : null;
  view.hoverUnit = view.cursor ? unitAt(view.st, x, y) : null;
});
canvas.addEventListener('pointerdown', (ev) => {
  blip(660, 0.05);
  const { px, py, x, y } = tileFromEvent(ev);
  const st = view.st;
  if (view.screen === 'title') { startMission(0); return; }
  if (st.phase !== 'battle') {
    const won = st.phase === 'won';
    startMission(won ? (st.missionIndex + 1) % 3 : st.missionIndex);
    return;
  }
  const u = activeUnit(st);
  if (!u || u.team !== 'hero' || view.aiBusy) return;
  const btn = BUTTONS.find(b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
  if (btn) {
    if (btn.id === 'wait') finishTurn();
    else if (btn.id === 'heal' && u.healer) { view.healMode = !view.healMode; view.forecastTarget = null; }
    else if (btn.id === 'attack' && view.forecastTarget) playerAttack(view.forecastTarget);
    return;
  }
  if (x < 0 || y < 0 || x >= 10 || y >= 7) return;
  view.cursor = { x, y };
  const clicked = unitAt(st, x, y);
  if (view.healMode && clicked && clicked.team === 'hero' && clicked.id !== u.id && dist(u, clicked) <= 2) {
    addFloaters(doHeal(st, u, clicked)); blip(880, 0.15);
    setTimeout(finishTurn, 450);
    return;
  }
  if (clicked && clicked.team === 'foe' && !st.acted && targetsInRange(st, u).includes(clicked)) {
    if (view.forecastTarget === clicked) playerAttack(clicked);
    else { view.forecastTarget = clicked; blip(740, 0.06); }
    return;
  }
  if (!st.moved && moveRange(st, u).some(t => t.x === x && t.y === y)) {
    doMove(st, u, x, y);
    view.forecastTarget = null;
    blip(440, 0.07);
  }
});
window.addEventListener('keydown', (ev) => {
  const st = view.st;
  if (view.screen === 'title') { if (ev.key === 'Enter' || ev.key === ' ') startMission(0); return; }
  if (st.phase !== 'battle') {
    if (ev.key === 'Enter') startMission(st.phase === 'won' ? (st.missionIndex + 1) % 3 : st.missionIndex);
    return;
  }
  const u = activeUnit(st);
  if (!u || u.team !== 'hero' || view.aiBusy) return;
  view.cursor = view.cursor || { x: u.x, y: u.y };
  const c = view.cursor;
  if (ev.key === 'ArrowLeft') c.x = Math.max(0, c.x - 1);
  else if (ev.key === 'ArrowRight') c.x = Math.min(9, c.x + 1);
  else if (ev.key === 'ArrowUp') c.y = Math.max(0, c.y - 1);
  else if (ev.key === 'ArrowDown') c.y = Math.min(6, c.y + 1);
  else if (ev.key === 'Escape') { view.forecastTarget = null; view.healMode = false; }
  else if (ev.key === 'w' || ev.key === 'W') finishTurn();
  else if ((ev.key === 'h' || ev.key === 'H') && u.healer) view.healMode = !view.healMode;
  else if (ev.key === 'Enter') {
    const clicked = unitAt(st, c.x, c.y);
    if (view.forecastTarget) playerAttack(view.forecastTarget);
    else if (clicked && clicked.team === 'foe' && targetsInRange(st, u).includes(clicked)) view.forecastTarget = clicked;
    else if (view.healMode && clicked && clicked.team === 'hero' && dist(u, clicked) <= 2) {
      addFloaters(doHeal(st, u, clicked)); setTimeout(finishTurn, 450);
    } else if (!st.moved && moveRange(st, u).some(t => t.x === c.x && t.y === c.y)) doMove(st, u, c.x, c.y);
  } else return;
  ev.preventDefault();
});

// ---- staged, deterministic screenshot states (real game states, posed) ----
function pose(mission, tideIndex, round, spots, activeName, targetName, hp) {
  const st = createBattle(mission, seed);
  st.tideIndex = tideIndex; st.round = round;
  const seen = {};
  for (const u of st.units) {
    // spots may hold one [x,y] or a list of them for same-named foes (two CRABs)
    let s = spots[u.name];
    if (s && Array.isArray(s[0])) { const i = seen[u.name] || 0; seen[u.name] = i + 1; s = s[i]; }
    if (s) { u.x = s[0]; u.y = s[1]; }
    if (hp && hp[u.name] != null) u.hp = hp[u.name];
    u.wet = u.team === 'hero';
  }
  st.queue = st.units.filter(u => u.alive).slice().sort((a, b) => b.speed - a.speed || (a.id < b.id ? -1 : 1));
  st.turnPos = st.queue.findIndex(u => u.name === activeName);
  st.moved = false; st.acted = false;
  st.log = ['Tide turns: ' + tide(st).label, activeName + ' to act — forecast shown'];
  view.st = st; view.screen = 'battle'; view.aiBusy = false;
  view.forecastTarget = targetName ? st.units.find(u => u.name === targetName) : null;
  view.cursor = view.forecastTarget ? { x: view.forecastTarget.x, y: view.forecastTarget.y } : null;
}
if (shot === 'cover') {
  view.cover = true;
  pose(0, 1, 2,
    { MARA: [5, 2], FINN: [3, 4], WREN: [4, 1], BRAM: [4, 3], CRAB: [[6, 2], [8, 5]], EEL: [7, 4], GULL: [8, 1] },
    'MARA', 'CRAB', { CRAB: 19, MARA: 27 });
  // second crab stays home; rename log for the cover story
  view.st.log = ['Round 2: TIDE RISING — channels flood', 'MARA forecasts CRAB: see panel →'];
} else if (shot === 'play') {
  pose(1, 2, 4,
    { MARA: [2, 2], FINN: [2, 3], WREN: [1, 3], BRAM: [2, 4], EEL: [[7, 2], [8, 5]], CRAB: [[5, 3], [7, 3]], GULL: [9, 1] },
    'FINN', 'CRAB', { CRAB: 22, BRAM: 31 });
  view.st.log = ['HIGH TIDE drowned the low sand!', 'FINN forecasts CRAB across the flood'];
} else if (shot === 'boss') {
  pose(2, 2, 5,
    { MARA: [4, 3], FINN: [3, 5], WREN: [4, 2], BRAM: [3, 4], MAW: [5, 3], EEL: [7, 1], GULL: [9, 1], CRAB: [7, 5] },
    'MARA', 'MAW', { MAW: 38, MARA: 24, BRAM: 29 });
  view.st.log = ['HIGH TIDE — the pier is drowning!', 'MARA forecasts the MAW: finish it!'];
} else if (shot === 'title') {
  view.screen = 'title';
}
let last = performance.now();
function frame(now) {
  view.t = shot ? 1200 : now;
  const dt = now - last; last = now;
  for (const f of view.floaters) f.age += dt;
  view.floaters = view.floaters.filter(f => f.age < 1100);
  if (view.banner && now > bannerUntil) view.banner = null;
  drawScene(ctx, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__tidewarden = { view, startMission, living };
