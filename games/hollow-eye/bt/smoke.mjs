// One small stratified sample per boss and Aspect. Pass boss IDs to limit scope.
import assert from 'node:assert/strict';
import { ASPECTS } from '../src/aspects.js';
import { encounters } from '../src/duel.js';
import { fight } from './human.mjs';
import { mashFight, MIX } from './masher.mjs';

const N = Number(process.env.N || 75);
assert.ok(Number.isInteger(N) && N >= 60 && N <= 80);
const ids = encounters.map(e => e.id);
const bosses = process.argv.length > 2 ? process.argv.slice(2) : ids;
let mashWins = 0, attackLinks = 0, attackFinishers = 0;
const rates = [];
for (const boss of bosses) {
  assert.ok(ids.includes(boss));
  for (const aspect of Object.keys(ASPECTS)) {
    let wins = 0;
    for (let i = 0; i < N; i++) {
      const weapon = ['sword', 'blades', 'hammer'][i % 3];
      const stats = { boss, aspect, weapon, str: 1, vit: 1, foc: 1 };
      const result = fight((i % 5 + 1) / 5, { links: .6, use: ['s1', 's2'] }, stats, i + 1);
      assert.ok(!result.to, 'fight timeout');
      wins += Number(result.win);
      for (const mix of Object.keys(MIX)) {
        const r = mashFight(mix, stats, i + 1);
        mashWins += Number(r.win);
        if (mix === 'attack') {
          attackLinks += r.n;
          attackFinishers += r.fin;
        }
      }
    }
    rates.push(wins / N);
    console.log(boss, aspect, wins + '/' + N);
  }
}
console.log({ mashWins, attackLinks, attackFinishers });
assert.equal(mashWins + attackLinks + attackFinishers, 0);
assert.ok(rates.every(r => r >= .5 && r <= .78));
