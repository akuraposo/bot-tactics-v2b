// Tidewarden Squad — pure tactics engine (no DOM): grid, tide, turns, forecast, AI.
// The browser UI and the headless playtest both drive this same code.
import { TERRAIN, TIDES, HEROES, FOES, MISSIONS } from './missions.js';
import { makeRng } from './rng.js';

export const W = 10, H = 7;
export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

export function createBattle(missionIndex, seed) {
  const m = MISSIONS[missionIndex];
  const units = [];
  HEROES.forEach((h, i) => units.push(spawn(h, 'hero', m.heroes[i][0], m.heroes[i][1], 'h' + i)));
  m.foes.forEach(([kind, x, y], i) => units.push(spawn(FOES[kind], 'foe', x, y, 'f' + i)));
  const st = {
    missionIndex, mission: m, rows: m.rows, units, seed,
    rng: makeRng(seed * 7919 + missionIndex * 104729 + 13),
    round: 1, tideIndex: 1, // start RISING so the sea is visibly on the move
    queue: [], turnPos: 0, log: [], phase: 'battle', winner: null,
    moved: false, acted: false,
  };
  beginRound(st, true);
  applyTideEffects(st); // wet flags + bonuses correct from the first turn
  log(st, m.title + ' — ' + tide(st).label + '!');
  return st;
}
function spawn(t, team, x, y, id) {
  return { ...t, id, team, x, y, maxHp: t.hp, alive: true, pinned: 0 };
}
export const tide = (st) => TIDES[st.tideIndex];
export const nextTide = (st) => TIDES[(st.tideIndex + 1) % TIDES.length];
export const terrainAt = (st, x, y) => TERRAIN[st.rows[y][x]];
export const isFlooded = (st, x, y) => terrainAt(st, x, y).elev <= tide(st).water;
export const unitAt = (st, x, y) => st.units.find(u => u.alive && u.x === x && u.y === y) || null;
export const activeUnit = (st) => st.queue[st.turnPos] || null;
export const living = (st, team) => st.units.filter(u => u.alive && u.team === team);
function log(st, msg) { st.log.push(msg); if (st.log.length > 40) st.log.shift(); }

// Turn order: fastest first; ties keep roster order (heroes before foes at equal speed
// only when listed first). The queue is rebuilt each round — that is the big bar on screen.
export function turnOrder(st) {
  return st.units.filter(u => u.alive).slice().sort((a, b) => b.speed - a.speed || (a.id < b.id ? -1 : 1));
}
function beginRound(st, first = false) {
  st.queue = turnOrder(st);
  st.turnPos = 0; st.moved = false; st.acted = false;
  if (!first) applyTideEffects(st);
}
function applyTideEffects(st) {
  const t = tide(st);
  for (const u of living(st, 'hero')) {
    const wet = isFlooded(st, u.x, u.y) || neighbours(u).some(([x, y]) => inBounds(x, y) && isFlooded(st, x, y));
    u.wet = wet;
    if (wet && t.id === 'falling' && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + 3);
      log(st, 'Tide mends ' + u.name + ' +3 HP');
    }
  }
  for (const u of living(st, 'foe')) u.wet = false;
}
export const neighbours = (u) => [[u.x + 1, u.y], [u.x - 1, u.y], [u.x, u.y + 1], [u.x, u.y - 1]];

// Dijkstra move range. Flooded tiles are impassable (Wren wades at cost 2);
// crates block; enemy tiles block; ally tiles may be passed but not stopped on.
export function moveRange(st, unit) {
  const best = new Map([[key(unit.x, unit.y), 0]]);
  const open = [[unit.x, unit.y, 0]];
  const budget = unit.pinned > 0 ? Math.max(1, unit.move - 2) : unit.move;
  while (open.length) {
    const [x, y, c] = open.shift();
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (!inBounds(nx, ny)) continue;
      const terr = terrainAt(st, nx, ny);
      if (terr.cost >= 99) continue;
      let step = terr.cost;
      if (isFlooded(st, nx, ny)) {
        if (!unit.wade) continue;
        step = 2;
      }
      const occ = unitAt(st, nx, ny);
      if (occ && occ.team !== unit.team) continue;
      const nc = c + step;
      if (nc > budget) continue;
      if (best.has(key(nx, ny)) && best.get(key(nx, ny)) <= nc) continue;
      best.set(key(nx, ny), nc);
      open.push([nx, ny, nc]);
    }
  }
  const tiles = [];
  for (const [k, c] of best) {
    const [x, y] = k.split(',').map(Number);
    if (x === unit.x && y === unit.y) continue;
    if (unitAt(st, x, y)) continue;
    tiles.push({ x, y, cost: c });
  }
  return tiles;
}
// Tiles this unit could attack from where it stands (Manhattan ring 1..range).
export function attackTiles(st, unit) {
  const tiles = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= 1 && d <= unit.range) tiles.push({ x, y });
  }
  return tiles;
}
export const targetsInRange = (st, unit) =>
  living(st, unit.team === 'hero' ? 'foe' : 'hero').filter(t => dist(unit, t) <= unit.range);

// Combat forecast — everything the panel shows, computed before anyone commits.
export function forecast(st, attacker, defender) {
  const wetBonus = attacker.team === 'hero' && attacker.wet && tide(st).id === 'rising' ? 2 : 0;
  const riptide = attacker.kind === 'mara' && (isFlooded(st, defender.x, defender.y) ||
    neighbours(defender).some(([x, y]) => inBounds(x, y) && isFlooded(st, x, y))) ? 4 : 0;
  const dockDef = terrainAt(st, defender.x, defender.y).def || 0;
  const cover = neighbours(defender).some(([x, y]) => inBounds(x, y) && st.rows[y][x] === '#') ? 2 : 0;
  const bulwark = defender.team === 'hero' && living(st, 'hero').some(u => u.kind === 'bram' && u.id !== defender.id && dist(u, defender) === 1) ? 2 : 0;
  const dmg = Math.max(1, attacker.atk + wetBonus + riptide - defender.def - dockDef - cover - bulwark);
  const lightHit = terrainAt(st, attacker.x, attacker.y).hit || 0;
  const hit = Math.max(55, Math.min(99, attacker.hit + lightHit - cover * 5));
  let counter = null;
  if (defender.hp - dmg > 0 && dist(attacker, defender) <= defender.range) {
    const cdmg = Math.max(1, defender.atk - attacker.def - (terrainAt(st, attacker.x, attacker.y).def || 0));
    counter = { dmg: cdmg, hit: Math.max(55, Math.min(99, defender.hit - 10)) };
  }
  return {
    dmg, hit, counter, wetBonus, riptide, cover, dockDef,
    defenderHpAfter: Math.max(0, defender.hp - dmg),
    kills: defender.hp - dmg <= 0,
  };
}
export function doMove(st, unit, x, y) {
  unit.x = x; unit.y = y; st.moved = true;
  log(st, unit.name + ' moves to ' + String.fromCharCode(65 + x) + (y + 1));
}
export function doAttack(st, attacker, defender) {
  const f = forecast(st, attacker, defender);
  const events = [];
  if (st.rng() * 100 < f.hit) {
    defender.hp -= f.dmg;
    events.push({ type: 'hit', unit: defender, amount: f.dmg });
    log(st, attacker.name + ' hits ' + defender.name + ' for ' + f.dmg + (f.riptide ? ' (Riptide!)' : ''));
    if (attacker.kind === 'finn') { defender.pinned = 1; log(st, defender.name + ' is PINNED (-2 move)'); }
  } else {
    events.push({ type: 'miss', unit: defender, amount: 0 });
    log(st, attacker.name + ' misses ' + defender.name + ' (' + f.hit + '% to hit)');
  }
  if (defender.hp <= 0) { defender.alive = false; defender.hp = 0; events.push({ type: 'ko', unit: defender }); log(st, defender.name + ' is washed away!'); }
  else if (f.counter && st.rng() * 100 < f.counter.hit) {
    attacker.hp -= f.counter.dmg;
    events.push({ type: 'counter', unit: attacker, amount: f.counter.dmg });
    log(st, defender.name + ' counters for ' + f.counter.dmg);
    if (attacker.hp <= 0) { attacker.alive = false; attacker.hp = 0; events.push({ type: 'ko', unit: attacker }); log(st, attacker.name + ' has fallen!'); }
  }
  st.acted = true;
  checkEnd(st);
  return events;
}
export function doHeal(st, healer, ally) {
  const amount = Math.min(12, ally.maxHp - ally.hp);
  ally.hp += amount; st.acted = true;
  log(st, healer.name + ' mends ' + ally.name + ' +' + amount + ' HP');
  return [{ type: 'heal', unit: ally, amount }];
}
export function checkEnd(st) {
  if (living(st, 'foe').length === 0) { st.phase = 'won'; st.winner = 'hero'; }
  else if (living(st, 'hero').length === 0) { st.phase = 'lost'; st.winner = 'foe'; }
  return st.phase;
}
// Advance to the next living unit; wrapping the queue turns the tide.
export function endTurn(st) {
  const u = activeUnit(st);
  if (u && u.pinned > 0) u.pinned--;
  st.moved = false; st.acted = false;
  do { st.turnPos++; } while (st.turnPos < st.queue.length && !st.queue[st.turnPos].alive);
  if (st.turnPos >= st.queue.length) {
    st.round++;
    st.tideIndex = (st.tideIndex + 1) % TIDES.length;
    log(st, '— Round ' + st.round + ': ' + tide(st).label + ' ' + tide(st).arrow + ' —');
    beginRound(st);
  }
  checkEnd(st);
  return activeUnit(st);
}
// Greedy AI for foes (and for the headless hero playtest): close in, hit the
// weakest reachable target, heal when an ally is badly hurt (Wren).
export function aiTakeTurn(st, unit) {
  const events = [];
  if (!unit.alive || st.phase !== 'battle') return events;
  if (unit.healer) {
    const hurtAll = living(st, unit.team).filter(a => a.id !== unit.id && a.hp <= a.maxHp - 6)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    const hurt = hurtAll.find(a => dist(unit, a) <= 2);
    if (hurt) return doHeal(st, unit, hurt);
    if (hurtAll.length) { // step toward the wounded ally, then mend if now in reach
      const tiles = moveRange(st, unit);
      const best = tiles.sort((a, b) => dist(a, hurtAll[0]) - dist(b, hurtAll[0]))[0];
      if (best && dist(best, hurtAll[0]) < dist(unit, hurtAll[0])) {
        doMove(st, unit, best.x, best.y);
        if (dist(unit, hurtAll[0]) <= 2) return doHeal(st, unit, hurtAll[0]);
      }
    }
  }
  let targets = targetsInRange(st, unit);
  if (!targets.length) {
    const foes = living(st, unit.team === 'hero' ? 'foe' : 'hero');
    if (!foes.length) return events;
    const tiles = moveRange(st, unit);
    let bestTile = null, bestScore = -1e9;
    for (const t of tiles) {
      const probe = { ...unit, x: t.x, y: t.y };
      const canHit = foes.some(f => dist(probe, f) <= unit.range);
      const nearest = Math.min(...foes.map(f => dist(probe, f)));
      // Ranged heroes keep their distance; melee heroes hug cover and Bram's shield.
      let score = (canHit ? 100 : 0) - nearest * 4 - (isFlooded(st, t.x, t.y) ? 6 : 0);
      if (unit.team === 'hero' && unit.range > 1 && nearest === 1) score -= 25;
      if (unit.team === 'hero' && neighbours({ x: t.x, y: t.y }).some(([x, y]) => inBounds(x, y) && st.rows[y][x] === '#')) score += 8;
      if (unit.team === 'hero' && unit.kind !== 'bram' &&
        living(st, 'hero').some(u => u.kind === 'bram' && Math.abs(u.x - t.x) + Math.abs(u.y - t.y) === 1)) score += 8;
      if (score > bestScore) { bestScore = score; bestTile = t; }
    }
    if (bestTile) doMove(st, unit, bestTile.x, bestTile.y);
    targets = targetsInRange(st, unit);
  }
  if (targets.length) {
    targets.sort((a, b) => {
      const fa = forecast(st, unit, a), fb = forecast(st, unit, b);
      return (fb.kills - fa.kills) || (a.hp - b.hp);
    });
    events.push(...doAttack(st, unit, targets[0]));
  } else {
    st.acted = true;
    log(st, unit.name + ' waits.');
  }
  return events;
}
// Headless full-campaign playtest: AI drives both sides, deterministic per seed.
export function autoPlayCampaign(seed) {
  const report = [];
  for (let m = 0; m < MISSIONS.length; m++) {
    const st = createBattle(m, seed);
    let guard = 0;
    while (st.phase === 'battle' && guard++ < 600) {
      const u = activeUnit(st);
      if (!u) break;
      aiTakeTurn(st, u);
      if (st.phase === 'battle') endTurn(st);
    }
    report.push({
      mission: MISSIONS[m].title, result: st.phase, rounds: st.round,
      heroesLeft: living(st, 'hero').map(u => u.name + ' ' + u.hp + '/' + u.maxHp),
      foesLeft: living(st, 'foe').length, turns: guard,
    });
    if (st.phase !== 'won') break;
  }
  return report;
}
