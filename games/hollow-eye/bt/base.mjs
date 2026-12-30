import assert from 'node:assert/strict';
import { av, many } from './human.mjs';
import { mashFight, MIX } from './masher.mjs';
const N = +process.env.N || 240;
const lv = { aspect: process.env.ASPECT || 'warden', str: 1, vit: 1, foc: 1 };
const only = (process.argv[2] || 'mash,human,wep').split(',');
if (only.includes('mash')) for (const m in MIX) {
  const R = Array.from({ length: N }, (_, i) => mashFight(m, { aspect: lv.aspect }, i + 1));
  if (m === 'attack') assert.ok(R.every(r => !r.n && !r.fin));
  console.log(('mash ' + m).padEnd(15), 'win', (av(R, r => r.win) * 100).toFixed(1) + '%', 'boss left', (av(R, r => r.left) * 100).toFixed(0) + '%', av(R, r => r.t).toFixed(0) + 's', 'links/min', (av(R, r => r.n) / av(R, r => r.t) * 60).toFixed(0), 'distinct', av(R, r => Object.keys(r.links).length).toFixed(1), 'finishers', av(R, r => r.fin).toFixed(1));
}
const H = { links: .6, use: ['s1', 's2'] };
// Use the same five skill bands for every weapon so the means are comparable.
for (const weapon of ['sword', 'blades', 'hammer']) {
  if (!only.includes(weapon === 'sword' ? 'human' : 'wep')) continue;
  const rates = [];
  const cells = [.2, .4, .6, .8, 1].map(q => {
    const R = many(N, q, H, { ...lv, weapon });
    assert.ok(!R.some(r => r.to), weapon + ' timeout');
    const rate = 100 * av(R, r => r.win);
    rates.push(rate);
    return `${q}: ${rate.toFixed(1)}% ${av(R, r => r.t).toFixed(0)}s left${(av(R, r => r.left) * 100).toFixed(0)}`;
  });
  console.log(lv.aspect, weapon, 'N='+N, cells.join(' | '), 'mean', av(rates, r => r).toFixed(1)+'%');
}
