# ⚓ Tidewarden Squad

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/akuraposo/bot-tactics-v2b/rank.svg)](https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/akuraposo/bot-tactics-v2b/reward.svg)](https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](./LICENSE)

**Turn-based tactics where the sea takes a turn too.**

Lead four tidewardens — Mara the Tideblade, Finn the Harpooner, Wren the
Tidecaller and Bram the Bulwark — across three harbour missions against reef
beasts and the Maw of the Deep. Every round the tide turns:
**LOW → RISING → HIGH → FALLING**. Channels flood, low sand drowns, roads
close and open, wet heroes hit harder while the tide rises, and the falling
tide mends your squad. Positioning is a negotiation with the ocean.

## How to play

- Click a **blue tile** to move the active hero; red-hatched tiles are attack range.
- Click a **red foe** to see the full forecast — damage, hit chance, counter,
  HP after — then click again (or ATTACK / Enter) to commit.
- Wren can **MEND** a wounded ally (H) and wades through flooded tiles.
- Keys: arrows + Enter, W = wait, H = mend, Esc = cancel.
- Win by washing every foe away; lose if the squad falls. Three missions,
  the last against the boss Maw. Deterministic per `?seed=` (default 7).

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Static files only, no build step, no network. `game/index.html` also opens
directly in desktop Chrome.

## Structure

- `game/src/missions.js` — terrain, tide table, heroes, foes, three missions
- `game/src/engine.js` — pure tactics engine (grid, tide, forecast, AI); also drives the headless playtest
- `game/src/render.js` — canvas renderer (board, turn order, forecast panel)
- `game/src/main.js` — input, enemy turns, staged screenshot states
- `game/src/rng.js` — deterministic seeded RNG
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`, writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun kit library, unchanged

Screenshots in `screenshots/` are real renders of the game (`shots.json`
lists the deterministic `?shot=` states they were taken from).
