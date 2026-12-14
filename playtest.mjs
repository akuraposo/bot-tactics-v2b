// Headless playtest: AI drives both sides through the whole campaign.
// Usage: node playtest.mjs [seed...]   (default seeds 7 1 2 3 42)
import { autoPlayCampaign } from './game/src/engine.js';

const seeds = process.argv.slice(2).map(Number);
const list = seeds.length ? seeds : [7, 1, 2, 3, 42];
let failures = 0;
for (const seed of list) {
  const report = autoPlayCampaign(seed);
  for (const r of report) {
    console.log(`seed ${seed} · ${r.mission}: ${r.result} in ${r.rounds} rounds (${r.turns} turns), heroes standing: ${r.heroesLeft.join(', ') || 'none'}`);
    if (r.result !== 'won') failures++;
  }
  if (report.length < 3) { console.log(`seed ${seed}: campaign incomplete`); failures++; }
}
console.log(failures === 0 ? 'PLAYTEST PASS: campaign completable, 0 errors' : 'PLAYTEST FAIL: ' + failures);
process.exit(failures === 0 ? 0 : 1);
