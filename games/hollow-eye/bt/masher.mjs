import { Sim } from '../src/sim.js'; import { rngOf } from './human.mjs';
// presses random buttons and walks at him. mix = which buttons. never looks at the eye
export const MIX = { all: { light: 46, dodge: 13, guard: 5, heavy: 9, s1: 11, s2: 9, s3: 3 }, attack: { light: 1 }, two: { light: 70, s1: 30 }, atkdodge: { light: 75, dodge: 25 } };
export function mashFight(mix, st, seed, aps = 6.5, hook, run) { const r = rngOf(seed * 7919 + 31), T = { links: {}, fin: 0, n: 0 }; const s = new Sim((e, d) => { if (e === 'link' || e === 'combo') { const k = d.name || d.id; T.links[k] = (T.links[k] || 0) + 1; T.n++; } if (e === 'finStart') T.fin++; hook && hook(s, e, d); }, r); s.stats = { str: 1, vit: 1, foc: 1, weapon: 'sword', tier: 0, ...st }; s.reset(); if (run) { run.enter(s); s.b.gap=run.round===1 ? .7 : 0; } s.running = true; const K = Object.entries(MIX[mix]), tot = K.reduce((a, x) => a + x[1], 0); let cd = 0, hv = 0, n = 0;
  while (!s.over && n < 60 * 420) { const i = { mx: 0, mz: 0, press: {}, hold: {} }, y = s.toBoss(), d = s.dist(), p = s.p; if (d > 3) { i.mx = Math.sin(y); i.mz = Math.cos(y); } else { i.mx = Math.cos(y) * .5; i.mz = -Math.sin(y) * .5; } cd -= 1 / 60; hv -= 1 / 60; if (hv > 0) i.hold.heavy = true;
    if (cd <= 0) { cd = (.6 + r() * .8) / aps; let q = r() * tot, k = K[0][0]; for (const [a, w] of K) { q -= w; if (q <= 0) { k = a; break; } } if (p.hp < p.maxHp * .4 && p.flasks && r() < .1) k = 'heal'; if (s.b.state === 'stagger' && r() < .12) k = 'exec'; if (s.b.state === 'finish') k = 'light'; i.press[k] = true; if (k === 'heavy') hv = r() < .25 ? .8 : .05; }
    s.step(1 / 60, i); n++; }
  if (run) run.endRound(s,s.over==='finisher',{});
  return { win: s.over === 'finisher', t: s.time, left: s.b.hp / s.b.maxHp, ...s.s, ...T }; }
