// new rules against the old: win rate, time and what the marks added
import { many, av } from './human.mjs'; import { mashFight, MIX } from './masher.mjs'; const N = +process.env.N || 300, lv = { str: 1, vit: 1, foc: 1, arm: 1 }, H = { links: .6, use: ['s4', 's1', 's2'] };
const row = (n, R) => console.log(n.padEnd(12), 'win', (av(R, r => r.win) * 100).toFixed(0).padStart(3) + '%', 'left', (av(R, r => r.left) * 100).toFixed(1).padStart(5) + '%', av(R, r => r.t).toFixed(0) + 's', ' hits', av(R, r => r.hits).toFixed(1), ' burn', (av(R, r => (r.burn || 0) / r.dealt) * 100).toFixed(1) + '%', 'echo', (av(R, r => (r.echo || 0) / r.dealt) * 100).toFixed(1) + '%', 'links', av(R, r => r.links && typeof r.links === 'object' ? r.n : r.links).toFixed(0), 'fins', av(R, r => r.fins || 0).toFixed(1));
for (const m in MIX) row('mash ' + m, Array.from({ length: N }, (_, i) => mashFight(m, {}, i + 1)));
for (const q of [.2, .4, .6, .8, 1]) row('sword ' + q, many(N, q, H, lv)); for (const w of ['blades', 'hammer']) for (const q of [.4, .8]) row(w + ' ' + q, many(N, q, H, { ...lv, weapon: w }));
for (const q of [.4, .6, .8]) row('planned ' + q, many(N, q, { ...H, smart: 1 }, lv));
