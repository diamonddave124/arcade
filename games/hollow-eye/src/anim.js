import { THREE, V, clamp, lerp, damp, ease, outC, inC, outBack } from './gfx.js';
import { PLAYER as PD, ATTACKS as A, WEAPONS } from './data.js';
import { makeMoves, HITS, hopAt, part } from './moves.js';
// ---------- HUNTER ----------
const BASE = { hips: [0, .32, 0], chest: [.05, -.26, 0], head: [.02, -.04, 0], armR: [.35, 0, -.38], elR: [-.25, 0, 0], armL: [-.3, 0, .34], elL: [-1.1, 0, 0], legR: [.2, 0, -.14], knR: [.22, 0, 0], legL: [-.34, 0, .12], knL: [.36, 0, 0], sw: [-1.72, 0, .12], sl: [1.2, 0, 0], y: -.02, sp: .3, li: 0, turn: 0 };
const mix = (...o) => Object.assign({}, BASE, ...o), SW = 2.75;
// Resting stances: greatsword over the shoulder, blades held low and wide, hammer hung behind the neck
const REST = {
  sword: mix({ armR: [.18, 0, -.85], elR: [-.22, 0, 0], sw: [-1.85, 0, .5] }),
  blades: mix({ hips: [.06, .1, 0], chest: [.16, -.08, 0], armR: [.25, 0, -.62], elR: [-.5, 0, 0], armL: [.1, 0, .62], elL: [-.55, 0, 0], sw: [2.1, 0, .25], sl: [2.1, 0, -.25], legR: [.28, 0, -.2], legL: [-.45, 0, .18], knL: [.55, 0, 0], y: -.07 }),
  hammer: mix({ chest: [.02, -.34, 0], armR: [-.75, 0, -.5], elR: [-1.95, 0, 0], armL: [.12, 0, .3], elL: [-.5, 0, 0], sw: [2.2, 0, .45] }),
};
const RUN = { sword: { armR: [.75, 0, -.5], elR: [-.2, 0, 0], sw: [-1.75, 0, .1] }, blades: { armR: [.95, 0, -.45], elR: [-.25, 0, 0], armL: [.95, 0, .45], elL: [-.25, 0, 0], sw: [-1.5, 0, 0], sl: [-1.5, 0, 0] }, hammer: { armR: [.7, 0, -.55], elR: [-.15, 0, 0], sw: [-1.72, 0, .1] } };
const l0 = [mix({ chest: [.1, -1.15, 0], hips: [0, -.35, 0], armR: [-1.1, -.5, -.9], elR: [-.5, 0, 0], sw: [SW - .7, 0, 0], legL: [-.6, 0, .1], sp: .5 }), mix({ chest: [.3, 1.05, .1], hips: [.1, .6, 0], armR: [-1.45, .5, .35], elR: [-.05, 0, 0], sw: [SW + .3, 0, 0], legL: [-.9, 0, .1], knL: [.7, 0, 0], legR: [.7, 0, -.1], sp: .75, y: -.1 })];
const l1 = [mix({ chest: [.15, 1.25, 0], hips: [0, .5, 0], armR: [-1.4, .7, .4], elR: [-.7, 0, 0], sw: [SW - .4, 0, 0], sp: .6 }), mix({ chest: [.25, -1.1, -.1], hips: [.05, -.5, 0], armR: [-1.4, -.4, -.7], elR: [0, 0, 0], sw: [SW + .3, 0, 0], legR: [-.8, 0, -.1], knR: [.7, 0, 0], legL: [.6, 0, .1], sp: .8, y: -.1 })];
const l2 = [mix({ chest: [.4, -.9, .2], armR: [.5, 0, -.6], elR: [-.2, 0, 0], sw: [SW - .6, 0, 0], sp: .4, y: -.2 }), mix({ chest: [-.35, .7, -.1], armR: [-2.7, 0, .15], elR: [0, 0, 0], sw: [SW + .3, 0, 0], legL: [-.5, 0, .1], sp: 1, li: .5, y: .16 })];
const l3 = [mix({ chest: [-.4, -.35, 0], armR: [-3.0, 0, -.1], elR: [-.6, 0, 0], armL: [-2.8, 0, -.2], elL: [-.5, 0, 0], sw: [SW - .6, 0, 0], legL: [-.9, 0, .1], knL: [1.2, 0, 0], sp: 1, li: .9, y: .5 }), mix({ chest: [.75, .15, 0], hips: [.25, 0, 0], armR: [-1.0, 0, .1], elR: [0, 0, 0], armL: [-1.0, 0, -.2], elL: [-.2, 0, 0], sw: [SW + .35, 0, 0], legL: [-1.15, 0, .1], knL: [1.2, 0, 0], legR: [.8, 0, -.1], knR: [.4, 0, 0], sp: .5, li: -.4, y: -.28 })];
const two = p => mix(p, { armL: [p.armR[0], -p.armR[1] * .4, .25], elL: [-.35, 0, 0] });
// mirror a pose so the left hand leads
const flip = p => { const f = v => [v[0], -v[1], -v[2]]; return mix(p, { chest: f(p.chest), hips: f(p.hips), armR: f(p.armL), elR: f(p.elL), armL: f(p.armR), elL: f(p.elR), legR: f(p.legL), knR: f(p.knL), legL: f(p.legR), knL: f(p.knR), sw: f(p.sl), sl: f(p.sw) }); };
const B = p => mix(p, { armL: [.5, 0, .8], elL: [-.7, 0, 0], sl: [2, 0, 0] });
const b0 = l0.map(B), b2 = l2.map(B), cross = [mix({ chest: [.1, 0, 0], armR: [-1.2, -.9, -.8], armL: [-1.2, .9, .8], elR: [-.3, 0, 0], elL: [-.3, 0, 0], sw: [SW, 0, 0], sl: [SW, 0, 0], sp: .9, li: .3 }), mix({ chest: [.5, 0, 0], armR: [-1.4, .8, .5], armL: [-1.4, -.8, -.5], elR: [0, 0, 0], elL: [0, 0, 0], sw: [SW + .3, 0, 0], sl: [SW + .3, 0, 0], legL: [-1, 0, .1], knL: [.8, 0, 0], legR: [.7, 0, -.1], sp: .5, y: -.16 })];
const whirl = [mix({ chest: [.1, -.6, 0], armR: [-1.2, -.6, -1], armL: [-1.2, .2, 1], elR: [-.2, 0, 0], elL: [-.2, 0, 0], sw: [SW, 0, 0], sl: [SW, 0, 0], sp: .6, y: .1 }), mix({ chest: [.15, .3, 0], armR: [-1.45, -.1, -1.25], armL: [-1.45, .1, 1.25], elR: [0, 0, 0], elL: [0, 0, 0], sw: [SW + .3, 0, 0], sl: [SW + .3, 0, 0], legL: [-.5, 0, .3], legR: [.5, 0, -.3], sp: 1, li: .3, y: .12, turn: 1 })];
const CL = { sword: { l: [l0, l1, l2, l3], h: l3, c: l0 }, blades: { l: [b0, b0.map(flip), b2, b2.map(flip), cross, whirl], h: whirl, c: cross }, hammer: { l: [l0.map(two), l1.map(two), l3], h: l3, c: l0.map(two) } };
const P0 = {
  thrust: mix({ hips: [.22,.42,0], chest: [.18,.5,0], armR: [-1.55,0,-.15], elR: [0,0,0],
    sw: [Math.PI,0,0], legL: [-.9,0,0], knL: [1.05,0,0], legR: [.68,0,0], y: -.21 }),
  guard: mix({ chest: [.12, -.45, 0], armL: [-1.45, -.35, -.05], elL: [-.75, 0, 0], armR: [.5, 0, -.5], sl: [.3, 0, .9], legL: [-.6, 0, .1], knL: [.6, 0, 0], legR: [.45, 0, -.12], knR: [.3, 0, 0], y: -.12, sp: .2 }),
  parry: mix({ chest: [-.1, .55, 0], armL: [-1.7, .75, .7], elL: [-.1, 0, 0], armR: [.7, 0, -.7], legL: [-.7, 0, .1], knL: [.5, 0, 0], legR: [.6, 0, -.1], sp: .95, li: .3 }),
  charge: mix({ chest: [-.3, -.75, 0], armR: [-2.7, 0, -.35], elR: [-.9, 0, 0], armL: [-2.3, 0, -.4], elL: [-.8, 0, 0], sw: [SW - .3, 0, 0], legL: [-.6, 0, .1], knL: [.7, 0, 0], legR: [.5, 0, -.1], y: -.16, sp: .85, li: .5 }),
  dodgeF: mix({ hips: [.75, 0, 0], chest: [.35, 0, 0], head: [-.7, 0, 0], armR: [1.1, 0, -.4], armL: [.7, 0, .4], elL: [-.5, 0, 0], sl: [-1.6, 0, 0], legL: [-.9, 0, .05], knL: [1.3, 0, 0], legR: [.8, 0, -.05], knR: [.7, 0, 0], y: -.3, sp: .95, li: -.4 }),
  dodgeB: mix({ hips: [-.35, 0, 0], chest: [.35, 0, 0], armR: [-.4, 0, -.7], armL: [-.8, 0, .5], legL: [-.9, 0, .1], knL: [.3, 0, 0], legR: [-.3, 0, -.1], knR: [.9, 0, 0], y: -.15, sp: 1, li: .7 }),
  hurt: mix({ hips: [-.3, .2, 0], chest: [-.5, .5, .2], head: [.4, 0, .2], armR: [-.6, 0, -1.1], armL: [-.7, 0, 1.1], elL: [-.4, 0, 0], legL: [-.7, 0, .1], knL: [.4, 0, 0], sp: .7, li: .4 }),
  heal: mix({ head: [-.5, 0, 0], chest: [-.1, .2, 0], armL: [-2.0, 0, -.5], elL: [-1.7, 0, 0], sp: .3 }),
  rift: mix({ hips: [.9, 0, 0], chest: [.3, .6, 0], head: [-.8, 0, 0], armR: [.9, 0, -.8], elR: [0, 0, 0], armL: [.8, 0, .5], sl: [-1.6, 0, 0], legL: [-1.0, 0, 0], knL: [1.2, 0, 0], legR: [1.0, 0, 0], y: -.3, sp: .05, li: -.7 }),
  burst: mix({ chest: [-.45, 0, 0], head: [-.35, 0, 0], armR: [-.3, 0, -1.25], elR: [-.1, 0, 0], armL: [-.3, 0, 1.25], elL: [-.2, 0, 0], sw: [1.9, 0, 0], sl: [1.9, 0, 0], legL: [-.35, 0, .2], legR: [.3, 0, -.2], sp: 1, li: .75, y: .02 }),
  clash: mix({ hips: [.3, 0, 0], chest: [.35, -.2, 0], head: [-.4, 0, 0], armR: [-1.75, .35, .35], elR: [-.55, 0, 0], armL: [-1.75, -.35, -.35], elL: [-.55, 0, 0], sw: [1.7, 0, 1.2], sl: [1.7, 0, -1.2], legL: [-.95, 0, .12], knL: [.8, 0, 0], legR: [.95, 0, -.12], knR: [.25, 0, 0], y: -.24, sp: .9, li: .1 }),
  leapUp: mix({ hips: [-.2, 0, 0], chest: [-.5, 0, 0], armR: [-3.0, 0, 0], elR: [-.4, 0, 0], armL: [-2.9, 0, 0], elL: [-.4, 0, 0], sw: [SW - .4, 0, 0], sl: [SW - .4, 0, 0], legL: [-1.1, 0, .1], knL: [1.5, 0, 0], legR: [.3, 0, -.1], knR: [1.1, 0, 0], sp: 1, li: .6 }),
  slam: mix(l3[1], { armL: [-1.0, 0, -.2], sl: [SW + .35, 0, 0], y: -.34, sp: .8, li: .5 }),
  dead: mix({ hips: [.9, .3, 0], chest: [.7, 0, 0], head: [.6, 0, 0], armR: [-.3, 0, -.2], armL: [-.4, 0, .3], elL: [-.3, 0, 0], legL: [-1.5, 0, 0], knL: [2.3, 0, 0], legR: [-.55, 0, 0], knR: [2.2, 0, 0], y: -.55, sp: .02, li: -.6 }),
  raise: mix({ chest: [-.12, 0, 0], head: [-.25, 0, 0], armR: [-3.05, 0, .02], elR: [0, 0, 0], sw: [3.14, 0, 0], sl: [2.6, 0, 0], armL: [-.75, .2, .75], elL: [-.7, 0, 0], legL: [-.25, 0, .03], knL: [.1, 0, 0], legR: [.12, 0, -.03], knR: [.55, 0, 0], sp: 1, li: .1 }),
  dive: mix({ hips: [1.25, 0, 0], chest: [.2, 0, 0], head: [-.9, 0, 0], armR: [-2.9, 0, 0], elR: [0, 0, 0], armL: [-2.6, 0, 0], sw: [3.14, 0, 0], sl: [3.14, 0, 0], legL: [.2, 0, 0], legR: [.35, 0, 0], sp: .45, li: -.5 }),
  still: mix({ sp: .22, chest: [.02, 0, 0], hips: [0, 0, 0], armR: [.05, 0, -.2], elR: [-.1, 0, 0], armL: [-.05, 0, .2], elL: [-.2, 0, 0], legR: [0, 0, -.06], legL: [0, 0, .06], knL: [.02, 0, 0], knR: [.02, 0, 0], sw: [2.9, 0, 0], sl: [2.9, 0, 0], head: [-.12, 0, 0] }),
  reach: mix({ sp: .8, li: .3, chest: [-.25, 0, 0], head: [-.35, 0, 0], armR: [-.2, 0, -.7], elR: [-.2, 0, 0], armL: [-1.5, -.1, .15], elL: [-.1, 0, 0], legR: [.1, 0, -.12], legL: [-.15, 0, .12], sw: [2.7, 0, 0], sl: [2.7, 0, 0] }),
};
const M_SPIN = c => c.M && c.M.spin;
const JN = ['hips', 'chest', 'head', 'armR', 'elR', 'armL', 'elL', 'legR', 'knR', 'legL', 'knL'];
export const POSES = P0; const MV = makeMoves(mix), FROM = { heavy: 1, rift: 2, crescent: 1, dodge: 0, parry: 2, overdrive: 1 }, LINKED = { light: 'atk', heavy: 'heavy', rift: 'rift', crescent: 'cres' };
export class HunterAnim {
  constructor(m) { this.m = m; this.sp = 0; this.li = 0; this.y = 0; this.size = 0; this.run = 0; this.over = null; this.lx = 0; this.lz = 0; this.wind = 0; this.spin = 0; this.ly = 0; this.mv = null; this.fin = null; this.hop = 0; this.fl = 0; this.fw = 0; this.trail = 0; this.glow = 0; this.calm = 0; }
  // Instant rematches skip the ready pose that normally blends out the last animation.
  snapToRest(p) {
    const rest = REST[this.m.weapon], J = this.m.J;
    for (const n of JN) J[n].rotation.set(...rest[n]);
    this.fl = this.fw = this.spin = this.pose = this.hop = this.wind = this.run = 0;
    this.lx = p.x; this.lz = p.z;
    this.y = rest.y; this.sp = rest.sp; this.li = rest.li;
    this.m.sword.rotation.set(...rest.sw);
    this.m.swordL.rotation.set(...rest.sl);
  }
  // a linked move has begun: he performs it instead of swinging the plain way
  begin(lk) { this.glow = 0; this.fin = null; this.mv = { to: lk.to, M: MV[lk.to][(lk.v + (FROM[lk.from] || 0)) % 3], u: -9, st: 0, hit: 0, big: lk.tier > 1 || lk.q > 1 }; }
  // finisher: hold the image for d seconds, then break it
  finish(to, d) { this.fin = { F: MV.fin[to], to, t: 0, d }; this.mv = null; }
  drop() { this.mv = this.fin = null; }
  // where he is inside his linked move, in seconds from the blow. null = nothing to perform
  clip(dt, p) {
    this.trail = 0; const w = this.m.weapon, W = WEAPONS[w];
    if (this.fin) { const f = this.fin; f.t += dt; if (f.t > f.d + .45 || p.lock <= 0 && p.state !== 'free' && f.t > .3 || ['dodge', 'guard', 'hurt', 'dead', 'clash', 'exec', 'star'].includes(p.state) || (f.t > f.d + .12 && p.move > .3)) this.fin = null; else { this.trail = f.t > f.d - .05 && f.t < f.d + .12 ? 1 : 0; return f; } }
    const m = this.mv; if (!m) return null; const S = LINKED[m.to];
    if (p.state === S && m.st < 2 && !(m.st && p.t < m.pt - .001)) { m.st = 1; m.pt = p.t; m.u = p.t - (HITS[m.to] ?? (m.to === 'heavy' ? W.heavy.hit : W.combo[p.combo].hit)); }
    else if (p.state === 'free' && m.st === 1) { m.u += dt; if (p.move > .3 && m.u > .1) m.st = 3; } else m.st = 3;
    const K = m.M.keys; if (m.st === 3 || m.u > K[K.length - 1][0] + .02) { this.mv = null; return null; }
    this.trail = m.M.trail && m.u > m.M.trail[0] && m.u < m.M.trail[1] ? 1 : 0; return m;
  }
  target(p) {
    if (this.over) return [P0[this.over], this.overK || 9];
    if (p.state === 'ward') return [P0.guard, 36];
    if (p.state === 'free' && p.thrust > 0) return [P0.thrust, 54];
    if (p.state === 'rush') return [p.did ? P0.slam : P0.rift, 40];
    if (p.state === 'cres' && p.slam) return [p.t < .17 ? P0.charge : P0.slam, 36];
    const c0 = this.cur; if (c0) { if (c0.F) return c0.t < c0.d - .03 ? [c0.F.build, 15] : [c0.F.blow, 60]; if (c0.u < -5) return [c0.M.load, 18]; for (const [e, P, k] of c0.M.keys) if (c0.u <= e) { if (P) return [P, k]; break; } }
    const w = this.m.weapon, W = WEAPONS[w], C = CL[w], seq = (c, m) => { const t = p.t; if (t < m.hit * .55) return [c[0], 34 * Math.min(1.3, .16 / m.hit + .25)]; if (t < m.next + .06) return [c[1], 42]; return [REST[w], 10]; };
    switch (p.state) {
      case 'atk': return seq(C.l[p.combo], W.combo[p.combo]); case 'heavy': return seq(C.h, W.heavy); case 'cres': return seq(C.c, { hit: .24, next: .45 });
      case 'guard': return p.guardT > 5 ? [P0.parry, 40] : [P0.guard, 34]; case 'dodge': return [p.back ? P0.dodgeB : P0.dodgeF, 30];
      case 'hurt': return [P0.hurt, 26]; case 'heal': return [P0.heal, 14]; case 'rift': return [P0.rift, 40]; case 'star': { const X = PD.star, k = (p.t - X.first) / X.gap; if (p.t > X.end - .02) return [P0.slam, 55]; if (p.t > X.dive - .03) return [P0.dive, 45]; if (p.t > X.rise) return [P0.leapUp, 26]; const c = C.l[Math.max(0, Math.floor(k)) % C.l.length]; return [k < 0 ? P0.rift : c[1], 60]; } case 'ignite': return [P0.burst, 28]; case 'dead': return [P0.dead, 6]; case 'clash': return [P0.clash, 22];
      case 'exec': { const t = p.t, X = PD.exec; if (t < .24) return [P0.dodgeF, 26]; for (let i = 0; i < 3; i++) if (t < X.cuts[i] + .06) { const c = C.l[i % C.l.length]; return [t < X.cuts[i] - .07 ? c[0] : c[1], 48]; } return t < X.land - .03 ? [P0.leapUp, 18] : [P0.slam, 44]; }
    } return [REST[w], 11];
  }
  update(dt, p, t, wt) {
    const m = this.m, J = m.J; J.hips.rotation.x -= this.fl; const cl = this.cur = this.over ? null : this.clip(dt, p); let [T, k] = this.target(p); const mv = this.over || cl ? 0 : p.move, walk = p.state === 'free' || p.state === 'guard' || p.state === 'heal';
    if (p.state === 'free' && !this.over && mv > .25) T = Object.assign({}, T, RUN[m.weapon]);
    this.run += dt * (walk ? mv * 11 : 0); const s = Math.sin(this.run), c = Math.cos(this.run), r = walk ? mv : 0;
    for (const n of JN) { let [x, y, z] = T[n]; if (r > .1) { if (n === 'legR') { x = x * (1 - r) + s * .85 * r; } if (n === 'legL') { x = x * (1 - r) - s * .85 * r; } if (n === 'knR') x = x * (1 - r) + (.35 + Math.max(0, -c) * 1.0) * r; if (n === 'knL') x = x * (1 - r) + (.35 + Math.max(0, c) * 1.0) * r; if (n === 'hips' && p.state === 'free') { x += .3 * r; y *= 1 - r; } if (n === 'chest' && p.state === 'free') { y = y * (1 - r * .5) + s * .12 * r; } if (n === 'head' && p.state === 'free') x -= .25 * r; } else if (p.state === 'free' && !this.over) { const br = Math.sin(t * 1.9); if (n === 'chest') x += br * .03; if (n === 'armR' || n === 'armL') z += br * .02 * (n === 'armR' ? -1 : 1); if (n === 'head') y += Math.sin(t * .7) * .05; }
      const q = J[n].rotation, d = 1 - Math.exp(-k * dt); q.x += (x - q.x) * d; q.y += (y - q.y) * d; q.z += (z - q.z) * d; }
    for (const [o, v] of [[m.sword, T.sw], [m.swordL, T.sl]]) { const q = o.rotation, d = 1 - Math.exp(-k * 1.2 * dt), [x, y, z] = v; q.x += (x - q.x) * d; q.z += (z - q.z) * d; }
    // leaps, turns and somersaults: exact in time while the move lasts, and quick to settle when it is cut short
    { const q = this.calm ? .2 : 1; let hop = 0, sp = 0, fl = 0, fw = 0, aw = 0, own = 0;
      if (cl && cl.M && cl.u > -5) { const M = cl.M, u = cl.u; own = 1; if (M.hop) hop = hopAt(M.hop, u) * q * (cl.big ? 1.15 : 1); if (M.spin) sp = -6.2832 * M.spin[0] * (1 - part(M.spin, u)); if (M.flip) { fl = 6.2832 * M.flip[0] * part(M.flip, u); if (fl > 6.28 || fl < -6.28) fl = 0; } if (M.fwd) fw = M.fwd[0] * part(M.fwd, u, outC) * (1 - ease(clamp((u - .2) / .25))); if (M.away && u > -.16) aw = 1 - ease(clamp((u - M.away) / .16)); }
      else if (cl && cl.F) { own = 1; hop = cl.F.rise * q * ease(clamp(cl.t / .4)) * (1 - inC(clamp((cl.t - cl.d + .08) / .08))) + (cl.F.rise ? Math.sin(cl.t * 5) * .03 : 0); if (cl.F.away) aw = ease(clamp(cl.t / .16)) * (1 - ease(clamp((cl.t - cl.d - .3) / .16))); }
      if (own) { this.hop = hop; this.fl = fl; this.fw = fw; this.pose = sp + aw * Math.PI; if (M_SPIN(cl)) this.spin = 0; }
      else { if (this.pose) { this.spin += Math.atan2(Math.sin(this.pose), Math.cos(this.pose)); this.pose = 0; } this.hop = this.hop < .01 ? 0 : damp(this.hop, 0, 16, dt); this.fw = damp(this.fw, 0, 14, dt); if (this.fl) { this.fl = Math.atan2(Math.sin(this.fl), Math.cos(this.fl)); this.fl = Math.abs(this.fl) < .02 ? 0 : damp(this.fl, 0, 20, dt); } }
      J.hips.rotation.x += this.fl; }
    const yy = T.y + (r > .1 ? Math.abs(c) * .05 * r : 0); this.y = damp(this.y, yy, k, dt); J.hips.position.y = .95 + this.y;
    // full-body spin for whirling attacks
    if (T.turn && !this.sw) { this.sw = 1; this.spin = -Math.PI * 2; } if (!T.turn) this.sw = 0; this.spin = damp(this.spin, 0, 15, dt); if (Math.abs(this.spin) < .01) this.spin = 0;
    this.sp = damp(this.sp, T.sp + (r > .1 ? .12 : 0) + m.stage * .03, k * .55, dt); this.li = damp(this.li, T.li + (p.od > 0 ? .25 : 0), k * .5, dt); m.setWings(this.sp, this.li, this.size, wt ?? t);
    const vx = (p.x - this.lx) / Math.max(dt, .001), vz = (p.z - this.lz) / Math.max(dt, .001); this.lx = p.x; this.lz = p.z; const fw = clamp((vx * Math.sin(p.yaw) + vz * Math.cos(p.yaw)) / 9, -1, 1); this.wind = damp(this.wind, fw, 8, dt);
    if (m.cape.visible) m.setCape(t, Math.abs(this.wind) * .9 + (this.capeWind || 0), Math.sin(t * 1.3) * .15);
    J.cloth.forEach((g, i) => { const a = g.rotation.y; g.rotation.x = -.1 - Math.max(0, -Math.cos(a) * this.wind) * 1.0 - Math.max(0, Math.cos(a)) * (Math.abs(J.legL.rotation.x) * .34) - Math.sin(t * 4 + i) * .04 - Math.abs(this.wind) * .15; }); J.mane.forEach((g, i) => { g.rotation.x = .25 + Math.max(0, this.wind) * .9 + Math.sin(t * 3.4 + i * .8) * .07; }); m.halo.rotation.z += dt * .35;
    m.root.position.set(p.x + Math.sin(p.yaw) * this.fw, 0, p.z + Math.cos(p.yaw) * this.fw); m.root.rotation.y = p.yaw + this.spin + (this.pose || 0);
  }
}
// ---------- THE HOLLOW EYE ----------
const DN = V(0, -1, 0), UP = V(0, 1, 0), a = V(), b = V(), c = V(), d = V(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler();
export class GiantAnim {
  constructor(m, scene) { this.m = m; scene.add(m.sev); scene.add(m.sinew); this.hl = V(-1.55, .95, .2); this.join = 1; this.head = V(-1.15, 7.77, .1); this.hand = V(1.52, .95, .1); this.hr = V(0, 0, 0); this.lean = V(0, 0, 0); this.hipY = 0; this.k = 6; this.spin = 1; this.bootMatrix = new THREE.Matrix4(); this.legT = 0; this.over = null; this.acc = 0; this.t = 0; this.sevP = V(); this.sevQ = new THREE.Quaternion(); this.cue = null; this.shake = 0; this.jolt = 0; this.dead = 0; this.pp = V(0, 0, 0); this.pv = V(0, 0, 0); this.re = []; this.rs = 1; this.bl = { p: 0, y: 0, r: 0, drop: 0, sf: 0, ss: 0, hx: 0, hy: 0, hz: 0, rx: 0, ry: 0, rz: 0, lx: 0, ly: 0, lz: 0, nod: 0, tw: 0, leg: 0 }; }
  snap() { this.snapN = 2; this.re.length = 0; }
  // A blow lands. Each finishing button breaks him in its own way. dx,dz: the way he is thrown (world)
  react(kind, dx, dz, amp = 1) { const n = Math.hypot(dx, dz) || 1, L = this.re[this.re.length - 1]; if (L && L.t < .1 && L.kind === kind) { L.a = Math.max(L.a, amp); return; } this.side = -(this.side || 1); this.re.push({ t: 0, kind, dx: dx / n, dz: dz / n, a: Math.min(1.9, amp), s: this.side }); if (this.re.length > 3) this.re.shift(); }
  bodyBlow(bs, dt, sim) {
    const o = this.bl, cue = bs.act && bs.act.cue !== undefined, st = this.over ? 'cine' : bs.state; for (const k in o) o[k] = 0;
    // Never let a reaction hide an attack: small while he is swinging, almost none in his big set pieces
    const want = st === 'idle' ? (bs.air ? 0 : bs.headDown ? .4 : bs.act ? .38 : 1) : st === 'stagger' ? .5 : 0; this.rs += (want - this.rs) * (1 - Math.exp(-14 * dt));
    const cy = Math.cos(bs.yaw), sy = Math.sin(bs.yaw), E = t => t <= 0 ? 0 : t < .07 ? 1 - Math.pow(1 - t / .07, 3) : Math.exp(-(t - .07) * 4.4) * Math.cos((t - .07) * 6.2);
    for (let i = this.re.length - 1; i >= 0; i--) { const r = this.re[i]; r.t += dt; if (r.t > 1.3) { this.re.splice(i, 1); continue; }
      const m = r.a * this.rs, e = E(r.t) * m, h = E(r.t - .045) * m, w = E(r.t - .075) * m, x = r.dx * cy - r.dz * sy, f = r.dx * sy + r.dz * cy, s = r.s, q = Math.abs(x) > .25 ? Math.sign(x) : s;
      if (r.kind === 'heavy') { o.p += .6 * e; o.r += .16 * s * e; o.drop += 1.0 * e; o.sf += .15 * f * e; o.hx += .4 * s * h; o.hy -= 2.5 * h; o.hz += 1.5 * h; o.rx += .8 * w; o.ry += .5 * w; o.rz += .7 * w; o.lx -= .9 * w; o.ly += .3 * w; o.lz += .7 * w; o.nod += .5 * h; }
      else if (r.kind === 'crescent') { o.r -= .66 * q * e; o.p += .16 * e; o.drop += .3 * e; o.ss += .55 * q * e; o.hx += 2.1 * q * h; o.hy -= .95 * h; o.rx -= .9 * q * w; o.ry += 2.0 * w; o.rz += .5 * w; o.lx -= .9 * q * w; o.ly += 2.0 * w; o.tw += .25 * q * e; o.leg += .5 * q * e; }
      else if (r.kind === 'rift') { o.y += .95 * s * e; o.p -= .24 * e; o.r += .2 * s * e; o.sf -= .25 * e; o.hx += .9 * s * h; o.hy -= .2 * h; o.hz -= .9 * h; o.rx += 1.5 * w; o.ry += 2.3 * w; o.lx -= 1.5 * w; o.ly += 2.2 * w; }
      else { o.p -= .5 * e; o.r -= .3 * x * e + .1 * s * e; o.y += .3 * s * e; o.drop += .14 * e; o.sf -= .42 * e; o.ss += .3 * x * e; o.hx += (1.1 * x + .3 * s) * h; o.hy -= .25 * h; o.hz -= 1.5 * h; o.rx += .8 * w; o.ry += 1.5 * w; o.rz += 1.3 * w; o.lx -= .8 * w; o.ly += 1.4 * w; o.lz += 1.3 * w; o.nod -= .35 * h; } }
    return o;
  }
  toLocal(bs, x, y, z, out) { const s = Math.sin(-bs.yaw), k = Math.cos(-bs.yaw), dx = x - bs.x, dz = z - bs.z; return out.set(dx * k + dz * s, y, -dx * s + dz * k); }
  update(dt, sim, t) {
    const m = this.m, bs = sim.b, act = bs.act; this.t += dt; const T = this.t;
    let H = a.set(-1.0 + Math.sin(T * .6) * .3, 7.7 + Math.sin(T * .9) * .12, .25 + Math.sin(T * .45) * .25), h = b.set(1.6 + Math.sin(T * .7) * .08, 1.0, .2 + Math.sin(T * .5) * .15), L = c.set(.04, 0, Math.sin(T * .5) * .03), R = d.set(.12, 0, .1 + Math.sin(T * .4) * .05), kH = 5, kh = 6, hip = 0, spin = 1.3;
    const o = this.over; const st = o ? 'cine' : bs.state;
    if (st === 'cine') { ({ kH = 5, kh = 5, spin = 1.3, hip = 0 } = o(H, h, L, R, T) || {}); }
    else if (st === 'stagger' || st === 'finish') { const w = Math.sin(T * 1.6) * .06; H.set(-.25 + w, 1.75 + Math.sin(T * 1.3) * .06, 1.75); h.set(1.5, .15, 1.5); L.set(1.05, .1, .05); R.set(.35, 0, .25 + w); hip = -.95; kH = 9; kh = 9; spin = 0; }
    else if (st === 'clash') { const v = sim.clash ? sim.clash.v : .5, j = Math.sin(T * 47) * .05; h.set(.35 + j, lerp(1.3, 3.0, v), lerp(3.0, 2.5, v)); L.set(lerp(.85, .3, v), -.15, j); H.set(-.5 + j, lerp(5.2, 7.2, v), lerp(2.6, 1.0, v)); R.set(lerp(.75, .1, v), .1, j); hip = -.25; kH = 14; kh = 24; spin = 20; }
    else if (st === 'trans') { const k = bs.t / bs.dur, j = Math.sin(T * 50) * .08; if (k < .8) { H.set(-.3 + j, 8.7, -.9 + j); h.set(3.4, 7.4 + j, .4); L.set(-.35, 0, j); R.set(-.65, 0, j * 2); } kH = 8; kh = 8; spin = 26; }
    else if (act) {
      const A0 = A[act.id], k = clamp(act.t / act.tell), at = act.t - act.tell; spin = 1.3 + k * 6;
      if (act.id === 'clash') { if (at < 0) { const w = ease(k * 1.3); h.set(lerp(1.6, 1.9, w), lerp(1, 8.8, w), lerp(.2, -.9, w)); L.set(-.3 * w, .25 * w, -.1); H.set(-.8, 7.9, -.4 * w); kh = 9; } else { h.set(.4, .9, 4.2); L.set(.75, -.15, 0); H.set(-.5, 5.6, 2.4); kh = 34; kH = 16; } spin = 9; }
      else if (act.id === 'beam') { if (bs.headDown) { H.set(-.1 + Math.sin(T * 2) * .15, 1.9, 3.1); L.set(.85, 0, 0); R.set(.15, 0, Math.sin(T * 3) * .18); spin = .4; kH = 6; } else if (act.stage < 3) { const s = act.side, r = sim.beam ? sim.beam.rel : -s * A0.arc * ease(k), w = ease(k); H.set(Math.sin(r) * 1.3 - .4, lerp(7.7, 6.6, w), lerp(.2, 1.7, w) * Math.cos(r * .6)); R.set(.55 * w, r, 0); L.set(.28 * w, r * .5, 0); h.set(2.9, lerp(1, 3.4, w), -.6); kH = act.stage === 2 ? 22 : 8; spin = lerp(2, 34, k * k); } else kH = 4; }
      else if (act.id === 'leap') { const u = act.t / (act.tell * .32); if (act.stage === 0) { const w = ease(u); hip = -1.0 * w; L.set(.5 * w, 0, 0); H.set(-.6, lerp(7.7, 5.2, w), 1.2 * w); h.set(1.8, lerp(1, .4, w), .4); kH = 9; } else if (bs.air) { H.set(-.5, 8.3, .5); h.set(3.1, 6.2, .2); L.set(.1, 0, 0); R.set(.9, 0, 0); kH = 9; spin = 16; } else if (bs.headDown) { hip = -1.1; H.set(-.2 + Math.sin(T * 2) * .1, 1.9, 2.9); h.set(2.1, .1, 1.5); L.set(1.0, 0, 0); kH = 14; kh = 14; spin = .4; } else if (at < .5) { hip = -1.1; L.set(.7, 0, 0); H.set(-.4, 4.4, 1.6); h.set(2.2, .1, 1.2); kH = 16; kh = 16; } }
      else if (act.pose === 'sweep') { const s = act.side, arc = A0.arc; if (at < 0) { const w = ease(k * 1.25), an = -s * lerp(1.1, arc + .15, w), r = lerp(2.2, 4.2, w); h.set(Math.sin(an) * r, lerp(1.4, 3.1, w) + (k > .8 ? .4 : 0), Math.cos(an) * r); L.set(.1 + .12 * w, -s * .75 * w, -s * .1); H.set(-.5 - s * .7 * w, 7.3, .5); kH = 7; kh = 9; } else { const u = clamp(at / A0.active), an = -s * arc + 2 * s * arc * u + s * .15; const r = u < 1 ? 5.9 : 4.4; h.set(Math.sin(an) * r, u < 1 ? .75 : 1.1, Math.cos(an) * r); L.set(.5, s * .8 * (u * 2 - 1), 0); H.set(s * .6 * (u * 2 - 1) - .3, 6.4, 1.6); kh = u < 1 ? 60 : 9; kH = 12; if (at > A0.active + .3) { L.set(.2, 0, 0); H.set(-.8, 7.2, .6); kH = 5; } } }
      else if (act.id === 'hammer') { if (at < -A0.lock) { const w = ease(k * 1.3); H.set(0, lerp(7.7, 9.4, w), lerp(.2, -2.0, w)); L.set(-.32 * w, 0, 0); R.set(-.5 * w, 0, 0); h.set(1.9, 2.2 * w + 1, -.6); kH = 9; } else if (at < 0 || bs.headDown || act.stage === 2 && at < .3) { this.toLocal(bs, bs.headX, 1.12, bs.headZ, H); H.z -= .25; L.set(.95, clamp(Math.atan2(H.x, H.z), -.5, .5), 0); R.set(at < 0 ? .7 : -.2, Math.sin(T * 9) * .06, Math.sin(T * 7) * .07 + .15); h.set(2.0, .5, .8); kH = at < 0 ? 17 : 30; kh = 10; spin = at < 0 ? 12 : .5; } else kH = 4; }
      else if (act.id === 'erupt') { const w = ease(k * 1.4); if (k < .6) { h.set(2.1, lerp(1, 6.6, w), .8); L.set(-.1, 0, -.1); kh = 11; } else { h.set(1.3, -.1, 2.1); L.set(.6, .15, 0); H.set(-.7, 6.0, 1.9); R.set(.25, 0, .1); kh = 26; kH = 8; } spin = 5; }
      else if (act.id === 'lightning') { const w = ease(k * 1.2), j = Math.sin(T * 40) * .06 * w; h.set(2.3 + j, lerp(1, 8.6, w), .9); H.set(-.8 + j, 7.9, .2); R.set(-.35 * w, 0, .15 + j); L.set(-.12, .1, .06); kh = 9; spin = 9; }
      else if (act.id === 'gaze') { if (bs.headDown) { H.set(-.1 + Math.sin(T * 2) * .15, 1.9, 3.1); L.set(.85, 0, 0); R.set(.15, 0, Math.sin(T * 3) * .18); spin = .4; kH = 6; } else if (at > 0 && bs.act.last && act.t > act.tell + 2.4 && act.stage >= 4) { kH = 4; } else { const w = ease(k); H.set(-.25 * w - .6 * (1 - w), 7.2, lerp(.3, 1.7, w)); R.set(.32, 0, T * 0); L.set(.16 * w, 0, 0); h.set(2.6 * w + 1.2, 3.4 * w + 1, -.4); spin = lerp(2, 30, k * k); kH = 7; } }
    }
    else if (st === 'idle' && bs.headDown) { const w = Math.sin(T * 9) * .12; H.set(-.1 + w, 1.55, 3.1); h.set(1.5, .1, 2.2); L.set(.98, 0, w * .4); R.set(.3, w, Math.sin(T * 7) * .16); hip = -.5; spin = 7; kH = 15; kh = 9; }
    // paper-puppet timing: poses tick at ~22 fps except while striking
    this.acc += dt; const fast = kH > 14 || kh > 14; if (!fast && this.acc < 1 / 22 && !this.snapN) { this.place(bs, dt, sim, t); return; } const D = this.acc; this.acc = 0; const f = this.snapN ? 1 : 0; if (f) this.snapN--;
    const lp = (v, w, k) => { const u = f || 1 - Math.exp(-k * D); v.x += (w.x - v.x) * u; v.y += (w.y - v.y) * u; v.z += (w.z - v.z) * u; };
    lp(this.head, H, kH); lp(this.hand, h, kh); lp(this.lean, L, kH * .9); lp(this.hr, R, kH); this.hipY += (hip - this.hipY) * (f || 1 - Math.exp(-7 * D)); this.spin += (spin - this.spin) * (f || 1 - Math.exp(-5 * D)); this.legT += D * (bs.move ? 6 : 0); this.lg = (this.lg || 0) + ((bs.move ? 1 : 0) - (this.lg || 0)) * (1 - Math.exp(-6 * D));
    this.place(bs, dt, sim, t);
  }
  // Keep the swing and recoil of the traced legs, but aim each shin at a
  // level ankle. Work in boss space so the whole rig still travels on leaps.
  plant(i, pitch, roll, lift) {
    const m = this.m, leg = m.legs[i], ankle = leg.userData.ankle;
    const height = m.hips.position.y + leg.position.y - .32 - lift;
    const z = ankle.y * Math.sin(pitch);
    // Z roll precedes X pitch in the rig's XYZ Euler order.
    const length = Math.hypot(height, z);
    leg.rotation.set(Math.atan2(-z, height), 0, roll);
    leg.scale.y = (length + ankle.x * Math.sin(roll)) / (-ankle.y * Math.cos(roll));
    a.copy(ankle).multiply(leg.scale).applyQuaternion(leg.quaternion).add(leg.position).add(m.hips.position);
    this.bootMatrix.makeRotationY(i ? .19 : -.19).setPosition(a.x, lift, a.z);
    m.boots.setMatrixAt(i, this.bootMatrix);
    this.bootMatrix.setPosition(a.x, .009 - m.root.position.y, a.z);
    m.soleShadow.setMatrixAt(i, this.bootMatrix);
  }
  place(bs, dt, sim, t) {
    const m = this.m, B = this.bodyBlow(bs, dt, sim), ry = bs.yaw; m.root.position.set(bs.x + B.sf * Math.sin(ry) + B.ss * Math.cos(ry), bs.y || 0, bs.z + B.sf * Math.cos(ry) - B.ss * Math.sin(ry)); m.root.rotation.y = ry; const J = this.jolt = Math.max(0, this.jolt - dt * 6); const jx = J * Math.sin(t * 90) * .16;
    m.spiral.rotation.z -= this.spin * dt; const hp = Math.max(-1.25, this.hipY - Math.max(0, B.drop)); m.hips.position.set(jx, 2.05 + hp, 0); const sg = this.lg || 0, kn = -hp;
    const stride = Math.sin(this.legT) * .32 * sg, step = Math.cos(this.legT) * .14 * sg;
    this.plant(0, stride + kn * 1.05 - B.sf * .5, -kn * .15 - B.leg * .5, Math.max(0, step));
    this.plant(1, -stride - kn * .85 - B.sf * .5, kn * .15 - B.leg, Math.max(0, -step));
    m.boots.instanceMatrix.needsUpdate = m.soleShadow.instanceMatrix.needsUpdate = true;
    const opacity = .85 * clamp(1 - bs.y) * clamp(1 - m.boots.material.userData.u.uDis.value);
    m.soleShadow.visible = opacity > 0;
    m.soleShadow.material.opacity = opacity;
    { const h = Math.min(dt, .04), P = this.pp, Q = this.pv; Q.x += (-150 * P.x - 11 * Q.x) * h; Q.z += (-150 * P.z - 11 * Q.z) * h; P.x = clamp(P.x + Q.x * h, -.5, .5); P.z = clamp(P.z + Q.z * h, -.5, .5); } const cy = Math.cos(bs.yaw), sy0 = Math.sin(bs.yaw), pl = this.pp.x * cy - this.pp.z * sy0, pf = this.pp.x * sy0 + this.pp.z * cy; m.torso.rotation.set(clamp(this.lean.x - J * .06 + pf + B.p, -.95, 1.25), this.lean.y - pl * .5 + B.y + B.tw, this.lean.z + jx * .3 - pl + B.r); m.root.updateMatrixWorld(true);
    const nb = a.setFromMatrixPosition(m.neckBase.matrixWorld); m.root.worldToLocal(nb); const H = b.copy(this.head); H.x += jx * 1.6 + pl * 1.5; H.z += -J * .3 + pf * 1.5; H.x += B.hx; H.y = Math.max(1.6, H.y + B.hy); H.z += B.hz; m.head.position.copy(H); m.head.rotation.set(this.hr.x + B.nod, this.hr.y, this.hr.z + B.r * .7);
    c.copy(H).sub(nb); const n = c.length() || 1; c.divideScalar(n); m.neck.position.copy(nb).addScaledVector(c, -.12); m.neck.quaternion.setFromUnitVectors(UP, c); const w = clamp(2.9 / n, .55, 1.1); m.neck.scale.set(w, Math.max(.3, n - .75), w);
    const s = a.setFromMatrixPosition(m.shoulder.matrixWorld); m.root.worldToLocal(s); const T = b.copy(this.hand); T.x += B.rx; T.y = Math.max(.15, T.y + B.ry); T.z += B.rz; this.arm(s, T);
    this.sever(dt, sim, t, bs);
  }
  arm(s, T) { const m = this.m, L1 = 1.55, L2 = 2.25; const dx = d.copy(T).sub(s); let D = dx.length() || .1; const st = Math.max(1, D / ((L1 + L2) * .985)), l1 = L1 * st, l2 = L2 * st; D = Math.min(D, l1 + l2 - .001); dx.normalize(); const x = (D * D + l1 * l1 - l2 * l2) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); c.set(.75, .1, -.6); c.addScaledVector(dx, -c.dot(dx)).normalize(); const E = c.multiplyScalar(h).addScaledVector(dx, x).add(s);
    m.upper.position.copy(s); m.upper.quaternion.setFromUnitVectors(DN, d.copy(E).sub(s).normalize()); m.upper.scale.set(1, l1 * 1.04, 1); m.lower.position.copy(E); m.lower.quaternion.setFromUnitVectors(DN, d.copy(T).sub(E).normalize()); m.lower.scale.set(1, l2, 1); m.elbow.position.copy(E); m.wrist.position.copy(T); m.clawR.position.copy(T); m.clawR.quaternion.copy(m.lower.quaternion); }
  sever(dt, sim, t, bs) {
    const m = this.m, h = sim.hand, S = m.sev; const st = this.over ? 'cine' : bs.state, act = st === 'idle' || !bs.act ? bs.act : null;
    // resting pose: always rooted in the shoulder, reaching for its own hand target
    const G = d.set(-1.6 + Math.sin(t * .8) * .07, .95, .2 + Math.sin(t * .6) * .16); if (st === 'stagger' || st === 'finish') G.set(-1.5, .15, 1.5); else if (st === 'trans' && bs.t < bs.dur * .8) G.set(-3.4, 7.4, .4); else if (act && act.id === 'hammer') G.set(-2.1, .6, .6); else if (st === 'clash') G.set(-2.6, 3.2, -.8); else if (act && act.id === 'leap' && bs.air) G.set(-3.1, 6.2, .2); else if (act && (act.id === 'gaze' || act.id === 'beam')) G.set(-2.8, 2.6, -.4); if (this.hlOver) this.hlOver(G);
    const f = this.snapN ? 1 : 1 - Math.exp(-7 * dt); this.hl.lerp(G, f);
    const sh = a.setFromMatrixPosition(m.stump.matrixWorld), root = this.root = (this.root || V()).copy(sh); c.copy(this.hl); c.x += this.bl.lx; c.y += this.bl.ly; c.z += this.bl.lz; c.applyAxisAngle(UP, bs.yaw); c.x += bs.x; c.z += bs.z; c.y += bs.y || 0; c.sub(sh); let len = c.length(); if (len < 2.8) { const y = Math.min(c.y, -.4), hz = Math.sqrt(Math.max(.2, 7.84 - y * y)), q = Math.hypot(c.x, c.z) || 1; c.x *= hz / q; c.z *= hz / q; c.y = y; len = c.length(); } c.divideScalar(len); qb.setFromUnitVectors(DN, c); let sy = clamp(len / 3.35, .82, 1.45);
    const rp = a; let k = 9;
    if (h.state === 'aim') { const w = ease(h.t / (h.tell * .5)), pb = h.t > h.tell - .24 ? 1.1 : .3; d.set(h.dx, -.16, h.dz).normalize(); qb.setFromUnitVectors(DN, d); rp.set(h.x, 1.9, h.z).addScaledVector(d, -2.6 - pb); rp.y += Math.sin(t * 60) * .03 * w; k = h.t < .1 ? 8 : 16; }
    else if (h.state === 'stab') { d.set(h.dx, -.12, h.dz).normalize(); qb.setFromUnitVectors(DN, d); rp.set(h.x + h.dx * h.k * 11, 1.75 - h.k * .7, h.z + h.dz * h.k * 11).addScaledVector(d, -3.1); k = 200; }
    else if (h.state === 'stuck') { d.set(h.dx, -.75, h.dz).normalize(); qb.setFromUnitVectors(DN, d); rp.set(h.x, .2, h.z).addScaledVector(d, -2.9); rp.x += Math.sin(t * 70) * .04 * (1 - h.t); k = 30; }
    else if (h.state === 'thrown') { const u = clamp(h.t / .3); rp.set(lerp(h.tx, bs.x, u), 1.6 + Math.sin(u * 3.14) * 1.2 + u * 2.4, lerp(h.tz, bs.z, u)); eu.set(t * 26, bs.yaw, t * 9); qb.setFromEuler(eu); k = 200; }
    else { this.join = h.state === 'return' ? Math.min(1, this.join + dt * 2.2) : Math.min(1, this.join + dt * 5); k = 9; }
    const out = h.state === 'aim' || h.state === 'stab' || h.state === 'stuck' || h.state === 'thrown'; if (out) { this.join = 0; sy = 1; }
    const u = this.snapN || (!out && this.join >= 1) ? 1 : Math.max(1 - Math.exp(-k * dt), out ? 0 : this.join * this.join); if (this.snapN) this.join = 1; S.position.lerp(rp, u); S.quaternion.slerp(qb, u); S.scale.y += (sy - S.scale.y) * (out ? 1 - Math.exp(-14 * dt) : u);
    const gap = S.position.distanceTo(this.root); m.sinew.visible = S.visible && gap > .12; if (m.sinew.visible) m.setSinew(this.root, S.position, t, Math.min(1.1, gap * .12));
  }
}
