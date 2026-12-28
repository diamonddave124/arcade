import { ATTACKS as A } from './data.js';
// Simple scripted player used only for balance testing.
export class Bot {
  constructor(sim, skill, rng = Math.random) { this.s = sim; this.k = skill; this.r = rng; this.seen = new Map(); this.hold = 0; this.hv = 0; }
  threats() { const s = this.s, b = s.b, p = s.p, o = [], c = b.act;
    if (c && (c.pose === 'sweep' || c.id === 'hammer' || c.id === 'clash' || c.id === 'leap') && !c.done && (c.pose === 'sweep' ? c.stage < 3 : c.stage < 2)) { let t = c.tell - c.t; if (c.pose === 'sweep') t += 0.12; if (c.pose === 'sweep' ? s.dist() < 7.4 : true) o.push({ k: c, t, parry: c.id === 'sweep' || c.id === 'clash' || (c.id === 'lie' && this.r() < .02), id: c.id }); }
    if (c && c.id === 'beam' && !c.done) { let t = c.tell - c.t + .65; if (c.stage === 2) { const rel = Math.atan2(p.x - b.x, p.z - b.z) - b.yaw, d = Math.atan2(Math.sin(rel), Math.cos(rel)); t = Math.max(0, (d - s.beam.rel) * c.side / 2.6); } o.push({ k: c, t, id: 'beam' }); }
    if (s.hand.state === 'aim' || (s.hand.state === 'stab' && !s.hand.done)) o.push({ k: 'h' + s.handN, t: (s.hand.state === 'aim' ? s.hand.tell - s.hand.t : -s.hand.t) + 0.13, parry: true, id: 'hand' });
    for (const z of s.zones) if (Math.hypot(p.x - z.x, p.z - z.z) < z.r + 0.3) o.push({ k: z, t: z.warn - z.t, zone: z, id: z.id });
    for (const r of s.rings) if (!r.done) o.push({ k: r, t: (s.dist() - r.r) / A.gaze.speed, id: 'gaze' });
    return o.sort((a, b) => a.t - b.t); }
  input(dt) {
    const s = this.s, p = s.p, b = s.b, k = this.k, i = { mx: 0, mz: 0, press: {}, hold: {} };
    this.hold -= dt; if (this.hold > 0) i.hold.guard = true; this.hv -= dt; if (this.hv > 0) i.hold.heavy = true;
    if (p.state === 'clash') { if (this.r() < dt * (k.skill > .8 ? 8 : k.skill > .3 ? 6.3 : 5)) i.press.light = true; return i; }
    if (b.state === 'stagger' && !b.execd && b.t > 1.5 && s.dist() < 7 && this.r() < .2) { i.press.exec = true; return i; }
    const th = this.threats(), y = s.toBoss(), sx = Math.cos(y), sz = -Math.sin(y); let danger = false;
    for (const t of th) {
      if (!this.seen.has(t.k)) this.seen.set(t.k, { at: (t.parry && this.r() < k.parry ? 0.1 : 0.12) + (this.r() + this.r() + this.r() - 1.5) * k.sig, miss: this.r() < k.miss, mode: t.parry && this.r() < k.parry ? 'p' : 'd', done: false });
      const m = this.seen.get(t.k); if (m.done || m.miss) continue;
      if (t.zone) { const dx = p.x - t.zone.x, dz = p.z - t.zone.z, n = Math.hypot(dx, dz) || 1; i.mx = n > 0.2 ? dx / n : sx; i.mz = n > 0.2 ? dz / n : sz; if (t.t < 0.2 && t.t < m.at + 0.05) { i.press.dodge = true; m.done = true; } if (t.t < 0.5) danger = true; continue; }
      if (t.t < 0.45) danger = true;
      if (t.t <= m.at) { m.done = true; if (m.mode === 'p') { i.press.guard = true; this.hold = 0.25; i.hold.guard = true; } else { i.mx = sx; i.mz = sz; i.press.dodge = true; } }
    }
    if (danger && this.r() > k.greed) return i;
    const d = s.dist();
    if (b.state === 'finish') { i.press.light = true; if (d > 5) { i.mx += Math.sin(y); i.mz += Math.cos(y); } return i; }
    if (!i.mx && !i.mz && d > 3.4) { i.mx = Math.sin(y); i.mz = Math.cos(y); }
    if (p.hp < 50 && p.flasks && d > 4 && !th.length) { i.press.heal = true; return i; } if (p.hp < 35 && p.flasks && !th.length && this.r() < 0.05) { i.press.heal = true; return i; }
    if (p.hp < 45 && p.flasks && d < 5 && !b.headDown && b.state !== 'stagger') { i.mx = -Math.sin(y); i.mz = -Math.cos(y); return i; }
    if (d < 5 && this.r() < k.apm && p.st > 15) { if (this.r() < k.skill && p.surge >= 5) i.press.s3 = true; else if (s.stats.arm && p.armCd <= 0 && p.surge >= 2 && this.r() < k.skill * .4) i.press.s4 = true; else if (p.surge >= 2 && p.surge < 4 && this.r() < k.skill * 0.3) i.press.s2 = true; else if ((b.headDown || b.state === 'stagger') && this.r() < 0.15) { i.press.heavy = true; this.hv = 0.68; i.hold.heavy = true; } else if (this.hv <= 0) i.press.light = true; }
    return i;
  }
}
export const SKILL = { new: { parry: 0.2, sig: 0.26, miss: 0.32, greed: 0.5, apm: 0.05, skill: 0.1 }, mid: { parry: 0.5, sig: 0.15, miss: 0.13, greed: 0.25, apm: 0.12, skill: 0.4 }, pro: { parry: 0.85, sig: 0.05, miss: 0.01, greed: 0.05, apm: 0.5, skill: 1 } };
