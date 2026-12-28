// The sound workshop. Every sound is modelled from its material, drawn into memory once, then simply played back.
// Pure maths: no Web Audio in this file, so tools/listen.mjs can render and measure the same sounds.
export const RATE = 32000;
const TAU = Math.PI * 2, { sin, exp, min, max, pow, abs, tanh, tan, cos } = Math;
class K {
  constructor(sec, seed) { this.n = sec * RATE | 0; this.b = new Float32Array(this.n); let a = seed * 7919 + 17 | 0; this.r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  u(a, b) { return a + (b - a) * this.r(); }
  // filtered noise. f0 to f1 over its life. bell: swells and fades instead of decaying. am: [rate, depth] rough flutter
  noise(t, a, d, g, type, f0, f1 = f0, q = .8, o = {}) {
    const s = max(0, t * RATE | 0), len = (a + d) * RATE | 0, e = min(this.n, s + len), at = max(1, a * RATE), dk = 6.2 / (d * RATE), lf = Math.log(f1 / f0), mode = type === 'lp' ? 0 : type === 'bp' ? 1 : 2, R2 = 1 / q; let i1 = 0, i2 = 0, G = 0, h = 0, am = 1, amT = 1, cnt = 0, pk = o.peak ?? .5;
    for (let i = s, j = 0; i < e; i++, j++) {
      if (!(j & 15)) { const x = j / len, f = min(RATE * .46, f0 * exp(lf * (o.arch ? sin(x * Math.PI) : x))); G = tan(Math.PI * f / RATE); h = 1 / (1 + R2 * G + G * G); }
      if (o.am) { if (--cnt < 0) { cnt = RATE / o.am[0] * (.4 + 1.2 * this.r()); amT = 1 - o.am[1] * this.r(); } am += (amT - am) * (o.am[2] || .02); }
      const x = this.r() * 2 - 1, hp = (x - (R2 + G) * i1 - i2) * h, bp = hp * G + i1, lp = bp * G + i2; i1 = bp + hp * G; i2 = lp + bp * G;
      const X = j / len, v = o.bell ? pow(X < pk ? X / pk : (1 - X) / (1 - pk), o.bell) : j < at ? j / at : exp(-(j - at) * dk);
      this.b[i] += (mode === 0 ? lp : mode === 1 ? bp * R2 * 1.6 : hp) * v * g * am;
    } return this;
  }
  // struck resonances: [frequency, level, seconds to fade]
  ring(t, parts, g, o = {}) {
    const s = max(0, t * RATE | 0); for (const [f, v, d] of parts) { if (f > RATE * .46) continue; const e = min(this.n, s + d * 1.1 * RATE | 0), r = exp(-6.9 / (d * RATE)), at = max(1, (o.a || .0006) * RATE), bd = o.bend || 0, be = o.beat || 0; let ph = this.r() * .4, A = v * g; const w = TAU * f / RATE, bw = TAU * be / RATE, bp = this.r() * 6;
      for (let i = s, j = 0; i < e; i++, j++) { this.b[i] += sin(ph) * A * (j < at ? j / at : 1) * (be ? .72 + .28 * sin(bp + j * bw) : 1); ph += w * (1 + bd * exp(-j / (RATE * .03))); A *= r; } } return this;
  }
  // a body blow: a falling tone, driven so a phone speaker can still say it
  thump(t, f0, f1, d, g, drive = 3, sp = .035) { const s = max(0, t * RATE | 0), e = min(this.n, s + d * RATE | 0), dk = 5.5 / (d * RATE), kk = 1 / (sp * RATE), nm = 1 / tanh(drive); let ph = 0; for (let i = s, j = 0; i < e; i++, j++) { ph += TAU * (f1 + (f0 - f1) * exp(-j * kk)) / RATE; const v = exp(-j * dk) * min(1, j / 24) * min(1, (e - i) / 200); this.b[i] += tanh(sin(ph) * drive * (.3 + .7 * v)) * nm * v * g; } return this; }
  // a held or gliding tone. wave: 0 sine, 1 saw, 2 square
  tone(t, a, d, g, f0, f1, wave = 0, o = {}) { const s = max(0, t * RATE | 0), len = (a + d) * RATE | 0, e = min(this.n, s + len), at = max(1, a * RATE), dk = (o.k || 5.5) / (d * RATE), lf = Math.log(f1 / f0); let ph = this.r(), z = 0, z2 = 0; const c = o.lp ? 1 - exp(-TAU * o.lp / RATE) : 1; for (let i = s, j = 0; i < e; i++, j++) { ph += f0 * exp(lf * min(1, j / len)) * (1 + (o.vib || 0) * sin(j * TAU * (o.vr || 6) / RATE)) / RATE; const p = ph - Math.floor(ph), w = wave === 0 ? sin(p * TAU) : wave === 1 ? p * 2 - 1 : p < .5 ? .8 : -.8; z += (w - z) * c; z2 += (z - z2) * c; const X = j / len; this.b[i] += z2 * g * (o.bell ? pow(sin(X * Math.PI), o.bell) : j < at ? j / at : exp(-(j - at) * dk)); } return this; }
  // stick and slip: jittered clicks through resonances. Creaks, scrapes, grinding stone, bowstrings
  scrape(t, d, g, r0, r1, parts, o = {}) { const s = t * RATE | 0, e = min(this.n, s + d * RATE | 0), len = e - s, st = parts.map(([f, v, dc]) => { const r = exp(-6.9 / (dc * RATE)); return [2 * r * cos(TAU * f / RATE), -r * r, 0, 0, v * sin(TAU * f / RATE)]; }); let c = 0; for (let i = s, j = 0; i < e; i++, j++) { const X = j / len; let x = 0; if (--c < 0) { c = RATE / (r0 * pow(r1 / r0, X)) * (1 + (o.jit ?? .7) * (this.r() - .5)); x = .5 + this.r() * .5; } if (o.air) x += (this.r() - .5) * o.air; const v = o.flat ? min(1, X * 12) * min(1, (1 - X) * 12) : pow(sin(X * Math.PI), o.bell || .6); let y = 0; for (const q of st) { const z = q[0] * q[2] + q[1] * q[3] + x * q[4]; q[3] = q[2]; q[2] = z; y += z; } this.b[i] += y * v * g; } return this; }
  // many small things falling
  grains(t, d, n, g, f0, f1, dc = .03, o = {}) { for (let i = 0; i < n; i++) { const x = pow(this.r(), o.early || 1.7), f = f0 * pow(f1 / f0, this.r()), v = g * (1 - x * .75) * (.3 + .7 * this.r()); this.ring(t + x * d, [[f, v, dc * (.6 + this.r())], [f * (1.5 + this.r() * .8), v * .5, dc * .5]], 1, { bend: o.bend || 0 }); if (o.dust) this.noise(t + x * d, .0005, dc * 1.4, v * o.dust, 'bp', f * 1.6, f, 1.2); } return this; }
  drive(k) { const m = 1 / tanh(k); for (let i = 0; i < this.n; i++) this.b[i] = tanh(this.b[i] * k) * m; return this; }
  hp(f) { const c = exp(-TAU * f / RATE); let x1 = 0, y = 0; for (let i = 0; i < this.n; i++) { const x = this.b[i]; y = c * (y + x - x1); x1 = x; this.b[i] = y; } return this; }
  lp(f) { const c = 1 - exp(-TAU * f / RATE); let y = 0; for (let i = 0; i < this.n; i++) this.b[i] = y += (this.b[i] - y) * c; return this; }
  // take weight out below f, so the loudness goes where a phone can play it
  shelf(f, cut) { const c = 1 - exp(-TAU * f / RATE); let y = 0, z = 0; for (let i = 0; i < this.n; i++) { y += (this.b[i] - y) * c; z += (y - z) * c; this.b[i] -= z * cut; } return this; }
  flip(sec) { const n = min(this.n, sec * RATE | 0); this.b.subarray(0, n).reverse(); return this; }
  echo(t, g, times = 1) { const D = t * RATE | 0; for (let q = 0; q < times; q++) for (let i = this.n - 1; i >= D; i--) this.b[i] += this.b[i - D] * g; return this; }
}
// ---------- materials ----------
const E = 329.63, BLADE = [1, 2.76, 5.40, 8.93, 13.3], BELL = [.5, 1, 1.19, 1.5, 2, 2.52, 3.01, 4.17, 5.43], PLATE = [1, 1.47, 2.09, 2.56, 3.39, 4.08, 5.2, 6.6];
const parts = (k, f, R, d, tilt = .7) => R.map((r, i) => [f * r * (1 + (k.r() - .5) * .006), pow(tilt, i), d * pow(.8, i) * k.u(.85, 1.15)]);
const click = (k, t, g, f = 4200) => k.noise(t, .0003, .012, g, 'hp', f, f * .6);
const crack = (k, t, g, f = 1) => { click(k, t, g * .9, 3000); k.noise(t, .0005, .06, g * 1.1, 'bp', 1500 * f, 700 * f, 1); k.ring(t, [[430 * f * k.u(.9, 1.1), .5, .09], [790 * f * k.u(.9, 1.1), .42, .07], [1370 * f * k.u(.9, 1.1), .3, .045]], g); };
const boulder = (k, t, g, f = 1) => { crack(k, t, g, f); k.thump(t, 190 * f, 52 * f, .42, g * .95, 3.6); k.noise(t, .002, .3, g * .85, 'lp', 1500 * f, 260 * f, .7); };
const rubble = (k, t, d, n, g, f = 1) => k.grains(t, d, n, g, 380 * f, 2100 * f, .028, { dust: .8 });
const metal = (k, t, f, g, d = .9, R = PLATE, tilt = .72) => { click(k, t, g * .7, 5200); k.ring(t, parts(k, f, R, d, tilt), g * .34, { bend: .012, beat: k.u(3, 6) }); };
const shing = (k, t, d, g, f = 1) => { k.scrape(t, d, g * .05, 900 * f, 2600 * f, [[2650 * f, 1, .05], [4100 * f, .8, .05], [6350 * f, .6, .04]], { air: .5, bell: .8 }); k.ring(t + d * .75, parts(k, 2093 * f, BLADE, .45, .55), g * .16); };
const whoosh = (k, t, d, g, f0, f1, pk = .6, b = 1.6) => { k.noise(t, 0, d, g, 'bp', f0, f1, 1.1, { bell: b, peak: pk }); k.noise(t, 0, d, g * .55, 'lp', f0 * .7, f1 * .5, .8, { bell: b, peak: pk }); };
const flame = (k, t, d, g, a = .03) => { k.noise(t, a, d, g * 1.15, 'lp', 520, 1500, .7, { am: [26, .75, .012] }); k.noise(t, a * .5, d * .8, g * .5, 'bp', 1300, 700, .8, { am: [48, .8, .03] }); k.noise(t, a, d * .6, g * .16, 'hp', 4200, 6000); k.grains(t, d, d * 24 | 0, g * .3, 1600, 4800, .008, { early: 1 }); k.thump(t, 105, 48, .3, g * .5, 2); };
const water = (k, t, d, n, g) => { k.noise(t, .012, d, g * .55, 'bp', 2100, 620, .7, { am: [60, .6, .04] }); for (let i = 0; i < n; i++) { const x = t + pow(k.r(), 1.4) * d, f = k.u(420, 1500); k.tone(x, .003, k.u(.02, .06), g * .22 * k.u(.4, 1), f, f * k.u(1.3, 2.1)); } };
const glassy = (k, t, d, g, fs = [2, 3, 4.5, 6], a = .05) => { for (const m of fs) for (const e of [1, 1.0035]) k.tone(t, a, d, g * .3 / Math.sqrt(m), E * m * e, E * m * e, 0, { vib: .002, vr: 5, k: 4.5 }); };
const wet = (k, t, g, f = 1) => { k.noise(t, .001, .10, g, 'lp', 2300 * f, 380 * f, 1.6, { am: [130, .55, .08] }); k.noise(t + .012, .006, .13, g * .7, 'bp', 520 * f, 1500 * f, 3.2); k.thump(t, 240 * f, 85 * f, .17, g * .8, 2.6, .02); };
const goo = (k, t, d, g, f = 1) => { k.scrape(t, d, g * .16, 38, 120, [[320 * f, 1, .02], [610 * f, .8, .016], [1180 * f, .5, .012]], { jit: 1.3, air: .06 }); k.noise(t, 0, d, g * .35, 'bp', 350 * f, 1200 * f, 2.4, { bell: 1.2, peak: .7, am: [40, .8, .03] }); };
const rend = (k, t, d, g, f = 1) => { k.noise(t, .008, d, g, 'bp', 900 * f, 4300 * f, .9, { am: [210, .95, .16], bell: .5, peak: .55 }); k.noise(t, .004, d * .7, g * .4, 'hp', 3600 * f, 6500, .7, { am: [330, .9, .3] }); k.scrape(t, d, g * .05, 70, 420, [[780 * f, 1, .012], [1900 * f, .9, .008]], { jit: 1.2 }); };
const hollow = (k, t, d, g, f = 98) => { for (const m of [1, 1.5, 2.01, 3.02]) k.tone(t, d * .35, d * .65, g * .28 / m ** .4, f * m, f * m * .82, 0, { vib: .01, vr: 4 }); k.noise(t, 0, d, g * .3, 'bp', 420, 900, 3, { bell: 1 }); };
const creak = (k, t, d, g, f = 1, r0 = 26, r1 = 80) => k.scrape(t, d, g * .2, r0, r1, [[240 * f, 1, .03], [520 * f, .9, .025], [960 * f, .7, .02], [1650 * f, .4, .012]], { jit: .8 });
const choir = (k, t, a, d, g, f) => { const c = new K((a + d + .05), 3 + f); for (const e of [1, 1.006, .993, 2.004]) c.tone(0, a, d, .25, f * e, f * e, 1, { vib: .006, vr: 5.2, lp: 4200, k: 4 }); for (const [ff, q, v] of [[620, 7, 1], [1050, 8, .8], [2700, 9, .4]]) { const G = tan(Math.PI * ff / RATE), R = 1 / q, h = 1 / (1 + R * G + G * G); let i1 = 0, i2 = 0; const s = t * RATE | 0; for (let i = 0; i < c.n && s + i < k.n; i++) { const x = c.b[i], hp = (x - (R + G) * i1 - i2) * h, bp = hp * G + i1; i1 = bp + hp * G; i2 += 2 * bp * G; k.b[s + i] += bp * v * g * 1.3; } } };
const groan = (k, t, d, g, f = 62) => { const c = new K(d + .05, k.u(1, 99) | 0); for (const e of [1, 1.013, 1.49]) c.tone(0, d * .18, d * .82, .4, f * e * 1.25, f * e * .8, 1, { vib: .03, vr: 17, k: 3 }); c.noise(0, d * .2, d * .8, .3, 'bp', 500, 260, 1.4, { am: [30, .8, .02] }); for (const [a, b, q, v] of [[430, 300, 5, 1], [900, 620, 6, .8], [2100, 1700, 7, .35]]) { let i1 = 0, i2 = 0, G = 0, h = 0; const s = t * RATE | 0, R = 1 / q; for (let i = 0; i < c.n && s + i < k.n; i++) { if (!(i & 31)) { G = tan(Math.PI * (a + (b - a) * i / c.n) / RATE); h = 1 / (1 + R * G + G * G); } const x = c.b[i], hp = (x - (R + G) * i1 - i2) * h, bp = hp * G + i1; i1 = bp + hp * G; i2 += 2 * bp * G; k.b[s + i] += bp * v * g * 1.2; } } };
const boom = (k, t, g, d = 1.1, f = 1) => { k.thump(t, 150 * f, 38 * f, d, g, 4.5, .06); k.noise(t, .003, d * .7, g * .8, 'lp', 1300, 130, .7); k.noise(t + .03, .05, d, g * .22, 'bp', 700, 260, .7, { am: [22, .7, .01] }); };

// ---------- the bank ----------  name: [seconds, level in dB, versions, reverb send, how it is made]
export const BANK = {
  // --- your weapons
  swing: [.24, -25, 3, .05, k => { whoosh(k, 0, .22, 1, 700, 2500, .55, 1.8); shing(k, .05, .09, .35, 1.1); }],
  swingB: [.15, -26, 3, .03, k => { whoosh(k, 0, .13, 1, 1300, 4200, .5, 1.6); shing(k, .02, .06, .3, 1.5); }],
  swingM: [.38, -22, 3, .08, k => { whoosh(k, 0, .34, 1.2, 190, 900, .68, 1.8); k.tone(0, .1, .2, .22, 78, 60, 1, { bell: 1, lp: 700 }); }],
  swingH: [.36, -21, 3, .1, k => { whoosh(k, 0, .32, 1.2, 320, 1900, .66, 2); shing(k, .12, .14, .55, .85); }],
  hit: [.30, -17, 4, .08, k => { click(k, 0, 1); k.noise(0, .0006, .075, 1.2, 'bp', 2300, 800, .9); k.thump(0, 230, 72, .17, .95, 3); k.ring(.001, parts(k, 1480, BLADE, .16, .5), .22); rubble(k, .02, .14, 5, .22, 1.2); }],
  hitB: [.22, -18, 4, .05, k => { click(k, 0, 1, 5200); k.noise(0, .0005, .05, 1.2, 'bp', 3200, 1300, 1); k.thump(0, 300, 110, .11, .7, 2.5); k.ring(.001, parts(k, 2210, BLADE, .13, .5), .24); }],
  hitM: [.42, -15, 4, .12, k => { click(k, 0, .8, 2600); k.noise(0, .001, .11, 1.2, 'bp', 1200, 380, .8); k.thump(0, 185, 50, .32, 1.15, 4); k.ring(.001, parts(k, 415, PLATE, .3, .6), .3); rubble(k, .03, .24, 9, .3, .8); }],
  hitH: [.55, -14, 3, .16, k => { click(k, 0, 1.1, 3000); k.noise(0, .0006, .13, 1.3, 'bp', 1900, 420, .8); k.thump(0, 200, 44, .42, 1.2, 4.2); k.ring(.002, parts(k, 880, BLADE, .4, .55), .28, { beat: 5 }); rubble(k, .03, .32, 12, .3); }],
  eye: [.42, -16, 3, .2, k => { wet(k, 0, .8, 1.5); k.ring(.004, [[1318, .5, .3], [1976, .34, .25], [2637, .2, .2]], .7, { bend: -.12 }); k.tone(.02, .004, .22, .3, 900, 320, 0, { vib: .05, vr: 26 }); }],
  parry: [1.25, -11, 3, .34, k => { click(k, 0, 1.5, 4600); k.noise(0, .0005, .05, 1.1, 'hp', 3600, 5200); k.thump(0, 260, 70, .22, 1, 3.4); k.ring(0, parts(k, E * 2, PLATE, 1.1, .8), .34, { bend: .01, beat: 5 }); k.ring(.004, parts(k, E * 4.5, BLADE, .8, .55), .24, { beat: 7 }); }],
  block: [.32, -17, 3, .08, k => { click(k, 0, .8, 2200); k.noise(0, .001, .09, 1, 'bp', 1300, 520, 1.3); k.ring(0, parts(k, 310, PLATE, .16, .62), .5); k.thump(0, 170, 70, .17, .8, 3); }],
  dodge: [.28, -24, 3, .06, k => { whoosh(k, 0, .24, 1, 1700, 420, .25, 1.3); k.noise(.02, .01, .12, .25, 'lp', 700, 260, .8, { am: [70, .8, .1] }); }],
  perfect: [1.2, -15, 1, .4, k => { k.noise(0, .001, .3, .5, 'hp', 5000, 1300, .7); whoosh(k, 0, .5, .8, 2600, 260, .08, 1.2); k.thump(0, 130, 42, .55, .9, 3.4, .09); glassy(k, .02, 1.0, .8, [2, 3, 4], .02); k.tone(.0, .01, .5, .25, E * 4, E * 2); }],
  hurt: [.42, -13, 3, .1, k => { k.noise(0, .0008, .12, 1.3, 'lp', 2100, 320, .9); wet(k, 0, .7, .9); k.thump(0, 210, 58, .34, 1.2, 5); for (const e of [1, 1.06]) k.tone(0, .002, .3, .42, 466 * e, 196 * e, 1, { lp: 1900 }); k.noise(.06, .03, .2, .4, 'bp', 1500, 700, 2.2); }],
  riftGo: [.44, -19, 2, .26, k => { k.noise(0, 0, .16, .8, 'bp', 600, 5200, 1, { bell: 2.4, peak: .92 }); rend(k, .1, .16, .7, 1.2); k.tone(.1, .002, .24, .5, 640, 105, 0); }],
  riftCut: [.42, -16, 3, .26, k => { click(k, 0, 1.2, 6000); rend(k, 0, .1, .8, 1.6); k.ring(.002, parts(k, 2489, BLADE, .35, .6), .32, { bend: -.02 }); k.thump(0, 220, 80, .13, .5, 2.4); }],
  crescent: [.62, -18, 2, .3, k => { whoosh(k, 0, .5, 1, 480, 2700, .2, 1.2); glassy(k, 0, .55, .9, [1.5, 2, 3], .04); k.noise(.08, .05, .3, .3, 'hp', 4500, 6800); }],
  graspGo: [.34, -20, 2, .12, k => { goo(k, 0, .26, 1, .9); whoosh(k, 0, .3, .8, 240, 1300, .7, 2); }],
  odGo: [1.5, -10, 1, .4, k => { k.noise(0, 0, .22, .8, 'bp', 300, 5200, .9, { bell: 2.6, peak: .95 }); boom(k, .2, 1.1, 1.0, 1.2); flame(k, .2, .9, .8); for (const m of [.5, .75, 1, 1.5]) k.tone(.2, .02, 1.1, .2, E * m, E * m * 1.004, 1, { lp: 2600, vib: .004, k: 4 }); k.ring(.2, parts(k, E * 3, BELL, 1, .7), .2); }],

  // --- the instant a combo connects, one per finishing button
  cLight: [.34, -15, 3, .12, k => { click(k, 0, 1.2); k.noise(0, .0006, .07, 1.2, 'bp', 2700, 900, .9); k.thump(0, 260, 74, .2, 1, 3.4); k.noise(.004, .01, .22, .6, 'lp', 900, 2600, .8, { am: [44, .7, .03] }); }],
  cHeavy: [.5, -13, 3, .16, k => { click(k, 0, .9, 2200); k.noise(0, .001, .13, 1.2, 'bp', 1100, 330, .8); k.thump(0, 180, 46, .42, 1.25, 4.4); k.ring(0, [[230, .5, .14], [415, .4, .1], [690, .3, .07]], .9); }],
  cRift: [.34, -15, 3, .2, k => { k.thump(0, 420, 74, .2, 1, 3, .018); rend(k, 0, .12, .9, 1.3); click(k, 0, .9, 5400); }],
  cCrescent: [.4, -15, 3, .22, k => { click(k, 0, .8, 5000); k.noise(0, .001, .14, 1, 'bp', 3000, 900, .8); k.thump(0, 280, 92, .18, .8, 2.6); glassy(k, 0, .32, .7, [3, 4.5, 6], .002); }],
  cGrasp: [.32, -15, 3, .1, k => { wet(k, 0, 1.2); click(k, 0, .5, 2400); }],

  // --- the materials
  stone: [.95, -13, 4, .22, k => { boulder(k, 0, 1); crack(k, k.u(.05, .08), .55, .8); crack(k, k.u(.12, .17), .34, 1.2); rubble(k, .06, .7, 26, .42); }],
  alloy: [.8, -15, 3, .3, k => { metal(k, 0, E * 2, .9, .75); k.thump(0, 240, 90, .14, .6, 2.6); k.grains(.02, .3, 7, .16, 2600, 6200, .06); }],
  ink: [.34, -17, 3, .1, k => { goo(k, 0, .16, .9); wet(k, .12, .8, 1.1); }],
  snap: [.42, -15, 3, .14, k => { k.noise(0, .0005, .035, 1.2, 'bp', 3600, 1500, 1.2); wet(k, .004, 1, .9); goo(k, .08, .26, .5, .8); }],
  wash: [.85, -16, 3, .28, k => { water(k, 0, .7, 20, 1.1); k.thump(0, 170, 66, .2, .7, 2.4); glassy(k, .01, .5, .5, [3, 4.5], .01); }],
  splash: [.95, -14, 3, .26, k => { water(k, 0, .8, 26, 1.2); boom(k, 0, .55, .45, 1.3); k.grains(.12, .6, 14, .2, 900, 2600, .03, { bend: -.3 }); }],
  fold: [.42, -17, 3, .22, k => { rend(k, 0, .2, 1); k.tone(0, .004, .28, .5, 420, 84); }],
  rip: [.55, -16, 4, .2, k => { rend(k, 0, k.u(.26, .36), 1.1, k.u(.8, 1.15)); hollow(k, .06, .4, .5, 130); }],
  flare: [.75, -16, 4, .16, k => { whoosh(k, 0, .22, .7, 300, 1500, .7, 1.5); flame(k, .02, .6, 1.1); }],
  crackle: [.2, -21, 3, .16, k => { k.grains(0, .14, 9, .8, 3000, 7000, .02, { early: 1 }); click(k, 0, .8, 6000); }],
  glass: [.95, -13, 4, .3, k => { click(k, 0, 1.3, 5200); k.noise(0, .0005, .12, 1, 'hp', 3400, 6400); k.thump(0, 240, 80, .18, .8, 3); k.grains(0, .6, 40, .4, 2100, 7800, .11, { early: 2.4 }); }],
  slam: [1.15, -11, 3, .3, k => { boulder(k, 0, 1.1, .8); boom(k, 0, 1, .9); rubble(k, .08, .8, 24, .34, .8); }],
  final: [1.1, -13, 2, .4, k => { click(k, 0, 1.4, 5600); k.noise(0, .0006, .3, .8, 'hp', 7000, 2200, .7); shing(k, 0, .2, 1.1); k.ring(.002, parts(k, E * 4, BELL, .9, .66), .2, { beat: 5 }); }],
  boom: [2.0, -10, 2, .32, k => { boom(k, 0, 1.2, 1.7); k.noise(0, .001, .09, .8, 'bp', 1500, 420, .8); rubble(k, .2, 1.4, 22, .16, .7); }],
  thud: [.55, -14, 2, .16, k => { k.thump(0, 170, 48, .45, 1.2, 4.2); k.noise(0, .001, .2, .9, 'lp', 1500, 240, .8); }],
  groan: [1.25, -17, 4, .4, k => groan(k, 0, k.u(.8, 1.15), 1, k.u(54, 70))],
  note: [1.1, -21, 1, .4, k => { k.ring(0, [[E, 1, 1.0], [E * 2, .55, .8], [E * 3, .3, .5], [E * 4.02, .18, .35], [E * 6.8, .1, .16]], .6, { a: .002, beat: 4 }); click(k, 0, .12, 5000); }],
  chord: [2.0, -17, 1, .55, k => { for (const [m, v] of [[.5, .8], [.75, .6], [1, .7], [1.5, .55], [2, .5], [2.378, .3]]) k.ring(.0, parts(k, E * m, BELL, 1.8, .6), .22 * v, { a: .003, beat: 3 }); }],

  // --- gold
  judgementIn: [.34, -19, 1, .3, k => { whoosh(k, 0, .19, 1, 3600, 520, .88, 2); k.tone(0, .15, .05, .3, E * 6, E * 2.2); shing(k, .02, .16, .8, .7); }],
  judgement: [1.7, -10, 1, .42, k => { boulder(k, 0, .9); k.ring(.004, parts(k, E, BLADE, 1.6, .74), .5, { bend: .015, beat: 6 }); k.ring(.004, parts(k, E * 1.5, PLATE, 1.2, .7), .22, { beat: 9 }); flame(k, .02, .8, .55); rubble(k, .05, .4, 9, .25); }],
  haloIn: [.32, -20, 1, .4, k => { for (let i = 0; i < 6; i++) k.ring(i * .032, [[E * [2, 2.378, 3, 3.564, 4, 4.757][i], 1, .3]], .4); k.noise(0, 0, .22, .4, 'hp', 3000, 6000, .8, { bell: 2, peak: .9 }); }],
  halo: [1.5, -12, 1, .5, k => { metal(k, 0, E * 2, 1, 1.4, BELL, .84); k.ring(0, parts(k, E * 3, BELL, 1.2, .8), .24, { beat: 4 }); k.thump(0, 240, 82, .2, .8, 3); flame(k, .02, .6, .6); }],
  guillotineIn: [.3, -18, 1, .16, k => { click(k, .05, .8); k.scrape(.07, .15, .2, 60, 700, [[1250, 1, .02], [2300, .8, .02], [3900, .6, .015]], { air: .2, bell: .5 }); whoosh(k, .05, .16, .7, 700, 2600, .9, 2); }],
  guillotine: [1.0, -10, 1, .24, k => { click(k, 0, 1.6, 2600); k.noise(0, .0005, .06, 1.3, 'bp', 1800, 600, .9); k.thump(0, 230, 52, .4, 1.3, 4.6); k.ring(0, parts(k, 262, PLATE, .5, .78), .55, { bend: .03 }); k.ring(.05, parts(k, 262, PLATE, .3, .7), .2); rubble(k, .06, .5, 14, .3); }],
  gavelIn: [.28, -18, 1, .14, k => { whoosh(k, 0, .25, 1.2, 170, 1100, .85, 2.2); creak(k, 0, .12, .4, 1.3); }],
  gavel: [1.6, -9, 1, .4, k => { click(k, 0, 1.2, 2200); k.thump(0, 210, 48, .5, 1.4, 4.8); k.ring(0, parts(k, E * .5, BELL, 1.5, .84), .5, { bend: .02, beat: 4 }); k.ring(0, parts(k, E * 2, PLATE, .8, .74), .34, { beat: 6 }); k.noise(0, .001, .1, 1, 'bp', 1300, 480, .9); rubble(k, .06, .5, 12, .26); }],
  midnightIn: [.3, -19, 1, .3, k => { [0, .075, .135, .18, .212].forEach((t, i) => { k.ring(t, [[i % 2 ? 1900 : 2500, 1, .03], [i % 2 ? 3700 : 4600, .6, .02]], .8); click(k, t, .5, 5000); }); }],
  midnight: [2.1, -11, 1, .55, k => { k.ring(0, parts(k, E * .5, BELL, 2.0, .87), .6, { a: .002, beat: 2.2 }); k.ring(0, parts(k, E, BELL, 1.5, .84), .36, { beat: 3 }); k.ring(0, parts(k, E * 4, BLADE, .7, .6), .2); k.thump(0, 200, 80, .22, .7, 3); rend(k, 0, .22, .5); click(k, 0, .7); }],
  moonbowIn: [.34, -19, 1, .2, k => { creak(k, 0, .19, .9, 1.4, 40, 130); k.ring(.215, [[196, 1, .16], [392, .7, .12], [590, .4, .1]], 1, { bend: .09 }); whoosh(k, .21, .1, .8, 1800, 5200, .4, 1.4); }],
  moonbow: [1.1, -11, 1, .35, k => { click(k, 0, 1.4, 4200); k.noise(0, .0005, .06, 1.1, 'bp', 2600, 900, 1); k.thump(0, 270, 72, .24, 1.1, 3.6); k.scrape(.0, .22, .12, 60, 22, [[620, 1, .05], [1240, .6, .04]], { flat: 1, jit: .1 }); k.ring(0, parts(k, E * 3, BLADE, .8, .6), .28, { beat: 11 }); water(k, .04, .5, 9, .5); }],
  warfanIn: [.34, -18, 1, .24, k => { for (let i = 0; i < 7; i++) { const t = .015 + i * .026; click(k, t, .7, 4200); k.ring(t, parts(k, E * [1.5, 1.782, 2, 2.378, 2.67, 3, 4][i], BLADE, .2, .5), .3); } }],
  warfan: [1.1, -12, 1, .36, k => { click(k, 0, 1.3); k.noise(0, .001, .12, 1, 'bp', 2500, 900, .8); k.thump(0, 240, 80, .2, .9, 3); metal(k, 0, E * 2, .8, .9); whoosh(k, .01, .4, .7, 1500, 380, .15, 1.2); }],
  shacklesIn: [.32, -18, 1, .18, k => { for (let i = 0; i < 11; i++) k.ring(k.u(0, .24), parts(k, k.u(900, 1700), PLATE, .07, .6), .22); [.11, .165, .21].forEach((t, i) => { click(k, t, 1, 3200); k.ring(t, parts(k, [520, 415, 330][i], PLATE, .22, .7), .4); k.thump(t, 230, 110, .09, .5, 3); }); }],
  shackles: [.9, -11, 1, .24, k => { click(k, 0, 1.4, 2800); k.thump(0, 220, 62, .28, 1.1, 4); metal(k, 0, 247, 1.1, .6, PLATE, .8); k.scrape(.1, .4, .12, 90, 28, [[1100, 1, .04], [1720, .8, .04], [2900, .5, .03]], { jit: 1 }); }],
  stolenIn: [.26, -19, 1, .16, k => { goo(k, 0, .2, .9); shing(k, .03, .18, .9, .75); }],
  stolen: [1.0, -11, 1, .3, k => { shing(k, 0, .22, 1.6, .8); k.noise(0, .001, .1, 1.1, 'bp', 2200, 700, .8); k.thump(0, 240, 66, .26, 1, 3.6); k.ring(0, parts(k, E * 1.5, BLADE, .8, .62), .32, { beat: 7 }); wet(k, .05, .6); }],

  // --- stone
  uppercutIn: [.24, -17, 1, .14, k => { k.noise(0, 0, .18, 1, 'lp', 260, 1500, .8, { bell: 1.8, peak: .9, am: [50, .7, .04] }); rubble(k, 0, .15, 8, .4, .7); }],
  uppercut: [1.1, -9, 1, .26, k => { boulder(k, 0, 1.2, .85); k.thump(0, 260, 46, .5, 1, 5, .05); crack(k, .045, .6, .7); rubble(k, .1, .8, 24, .4); flame(k, .02, .45, .4); }],
  timberIn: [.32, -18, 1, .18, k => { creak(k, 0, .24, 1.3, .7, 18, 90); crack(k, .03, .4, 1.3); whoosh(k, .05, .25, .8, 200, 850, .9, 2); }],
  timber: [1.35, -10, 1, .28, k => { boulder(k, 0, 1, .8); boulder(k, .07, .95, .66); rubble(k, .1, .95, 34, .4, .8); boom(k, .07, .5, .7); }],
  skyfistIn: [.36, -18, 1, .3, k => { rend(k, 0, .14, .6, .7); k.tone(.06, .16, .06, .5, 980, 190, 0, { vib: .01 }); whoosh(k, .05, .24, 1, 2200, 260, .92, 2); }],
  skyfist: [1.5, -8, 1, .36, k => { boom(k, 0, 1.2, 1.2, .9); boulder(k, 0, 1.1, .72); crack(k, .05, .6, .8); rubble(k, .1, 1.1, 32, .36, .7); }],
  pistonsIn: [.3, -17, 1, .16, k => { k.scrape(0, .25, .3, 55, 260, [[210, 1, .03], [470, .9, .025], [890, .6, .02]], { air: .3, bell: .8 }); k.noise(0, 0, .25, .5, 'bp', 400, 1300, 1, { bell: 2, peak: .92 }); }],
  pistons: [1.0, -10, 1, .24, k => { boulder(k, 0, 1.1, 1); boulder(k, .022, .9, .84); k.ring(0, [[196, 1, .3], [311, .7, .22], [523, .4, .16]], .6); rubble(k, .06, .6, 20, .36); }],
  pendulumIn: [.36, -19, 1, .24, k => { creak(k, 0, .14, .7, .6, 14, 30); whoosh(k, .02, .32, 1.1, 260, 1500, .82, 2); glassy(k, .04, .3, .5, [1.5, 3], .16); }],
  pendulum: [1.1, -11, 1, .34, k => { click(k, 0, 1, 4000); k.noise(0, .001, .11, 1, 'bp', 2100, 640, .8); k.thump(0, 220, 58, .32, 1.1, 3.8); glassy(k, 0, .9, 1, [1, 2, 3], .003); water(k, .02, .4, 9, .6); rubble(k, .04, .4, 9, .3); }],
  flailIn: [.38, -18, 1, .16, k => { whoosh(k, 0, .17, .8, 260, 900, .5, 1.6); whoosh(k, .13, .2, 1.3, 320, 1500, .85, 1.8); goo(k, 0, .3, .5, .8); for (let i = 0; i < 6; i++) k.ring(i * .045, [[k.u(700, 1200), 1, .04]], .2); }],
  flail: [1.1, -9, 1, .24, k => { boulder(k, 0, 1.2, .8); wet(k, .01, .7, .8); crack(k, .06, .5, 1.1); rubble(k, .08, .8, 26, .42); }],
  monolithIn: [.28, -17, 1, .26, k => { whoosh(k, 0, .22, 1.2, 1300, 160, .92, 2.4); k.tone(0, .17, .05, .5, 240, 90, 1, { lp: 900 }); }],
  monolith: [2.0, -8, 1, .42, k => { boom(k, 0, 1.3, 1.6, .85); boulder(k, 0, 1, .6); k.ring(.01, [[82.4, .9, 1.6], [123.6, .8, 1.4], [247, .6, 1.1], [494, .3, .8], [741, .2, .6]], .5, { beat: 3 }); flame(k, .03, .8, .5); rubble(k, .12, 1, 18, .28, .7); }],
  mawIn: [.26, -18, 1, .18, k => { rend(k, 0, .12, .5, .8); groan(k, 0, .22, .7, 74); k.scrape(.02, .15, .24, 60, 220, [[330, 1, .02], [700, .8, .02]], {}); }],
  maw: [1.05, -10, 1, .24, k => { for (let i = 0; i < 6; i++) crack(k, k.r() * .035, .55, k.u(.7, 1.4)); boulder(k, .01, .9, .9); k.scrape(.08, .28, .3, 120, 30, [[420, 1, .02], [980, .8, .015], [1700, .4, .01]], { jit: 1.2 }); rubble(k, .1, .6, 20, .32); }],
  geodeIn: [.24, -18, 1, .14, k => { k.noise(0, 0, .17, 1, 'lp', 240, 1100, .8, { bell: 1.6, peak: .85, am: [60, .7, .05] }); whoosh(k, .06, .13, .7, 2400, 5200, .9, 2); }],
  geode: [1.5, -10, 1, .42, k => { crack(k, 0, 1.2, 1.1); boulder(k, .004, .8, .9); shing(k, 0, .1, 1, 1.2); for (let i = 0; i < 12; i++) k.ring(.04 + i * .026, [[E * [2, 2.378, 2.67, 3, 3.564, 4, 4.757, 5.34, 6, 7.13, 8, 9.5][i], 1, .7]], .17); k.grains(.05, .7, 24, .2, 2400, 7000, .1); rubble(k, .1, .6, 12, .3); }],
  gravehandIn: [.28, -17, 1, .16, k => { k.scrape(0, .2, .36, 34, 150, [[180, 1, .03], [390, .9, .025], [760, .6, .02]], { air: .2 }); rubble(k, 0, .2, 12, .4, .7); }],
  gravehand: [1.15, -10, 1, .24, k => { [0, .024, .05, .072].forEach((t, i) => crack(k, t, .9 - i * .13, .9 + i * .16)); k.thump(.01, 200, 50, .4, 1.2, 4.6); k.scrape(.09, .4, .34, 70, 20, [[210, 1, .03], [440, .9, .02], [900, .5, .015]], { jit: 1.1 }); wet(k, .03, .5, .8); rubble(k, .12, .7, 18, .34); }],

  // --- moonlight
  firewheelIn: [.36, -18, 1, .18, k => { for (let i = 0; i < 4; i++) whoosh(k, i * .066, .12, .7 + i * .16, 500 + i * 120, 1700 + i * 200, .5, 1.4); flame(k, 0, .32, .5); }],
  firewheel: [1.0, -11, 1, .28, k => { k.noise(0, .001, .14, 1, 'bp', 2400, 700, .8); k.thump(0, 220, 62, .3, 1.1, 3.8); glassy(k, 0, .6, .8, [2, 3, 4], .004); flame(k, .01, .7, .9); for (let i = 0; i < 4; i++) whoosh(k, .06 + i * .085, .13, .5 - i * .1, 900, 1900, .5, 1.4); }],
  scissorsIn: [.24, -18, 1, .2, k => { shing(k, 0, .19, 1, .9); shing(k, .02, .17, .9, 1.24); }],
  scissors: [.95, -10, 1, .36, k => { click(k, 0, 1.8, 5200); click(k, .012, 1.2, 3800); k.ring(0, parts(k, E * 4, BLADE, .8, .7), .4, { beat: 9 }); k.ring(.012, parts(k, E * 5.34, BLADE, .6, .6), .28); k.thump(0, 270, 78, .2, 1, 3.4); k.noise(0, .0005, .08, 1, 'bp', 3200, 1200, .9); water(k, .04, .4, 7, .5); }],
  waterspoutIn: [.26, -19, 1, .26, k => { for (let i = 0; i < 9; i++) k.tone(i * .022, .004, .05, .34, 380 + i * 85, 640 + i * 150); water(k, 0, .2, 5, .6); }],
  waterspout: [1.2, -12, 1, .36, k => { water(k, 0, .9, 30, 1.1); k.thump(0, 200, 72, .26, .9, 3); whoosh(k, 0, .7, .9, 400, 2700, .5, 1.1); for (let i = 0; i < 8; i++) k.ring(i * .05, [[E * [2, 2.378, 2.67, 3, 3.564, 4, 4.757, 5.34][i], 1, .4]], .16); }],
  flockIn: [.3, -19, 1, .2, k => { for (let i = 0; i < 12; i++) k.noise(.03 + i * .02 * k.u(.8, 1.2), 0, .032, .8, 'bp', k.u(900, 2200), 1500, 1.2, { bell: 1 }); rend(k, 0, .14, .6); }],
  flock: [1.1, -12, 1, .34, k => { k.noise(0, .001, .1, .9, 'bp', 2600, 900, .8); k.thump(0, 230, 82, .2, .8, 3); for (let i = 0; i < 20; i++) { const t = .02 + i * .036; k.noise(t, 0, .04, .7 * (1 - i / 24), 'bp', k.u(1000, 2600), 1500, 1.2, { bell: 1 }); if (i < 8) k.ring(t * .8, [[E * k.u(4, 9), 1, .22]], .16); } glassy(k, .02, .6, .5, [3, 4.5], .02); }],
  stapleIn: [.22, -18, 1, .24, k => { whoosh(k, 0, .17, 1, 2600, 520, .9, 2); glassy(k, 0, .16, .7, [4, 3], .08); }],
  staple: [1.05, -10, 1, .32, k => { boulder(k, 0, .7, .9); glassy(k, 0, .8, 1, [1.5, 2, 3], .003); click(k, 0, 1.2, 4400); wet(k, .16, .9, .8); k.thump(.17, 190, 52, .34, 1, 4); rubble(k, .2, .4, 9, .3); }],
  boomerangsIn: [.46, -18, 1, .24, k => { for (let i = 0; i < 9; i++) { const c = 1 - abs(i - 4) / 6; whoosh(k, i * .046, .075, .45 + (1 - c) * .7, 700, 2100 - c * 600, .5, 1.3); } flame(k, 0, .4, .35); }],
  boomerangs: [1.05, -10, 1, .32, k => { click(k, 0, 1.4, 4600); click(k, .016, 1.1, 5200); k.noise(0, .001, .11, 1, 'bp', 2600, 800, .8); k.thump(0, 240, 60, .32, 1.15, 4); glassy(k, 0, .7, .8, [2, 3, 4], .003); flame(k, .01, .7, .8); }],
  moonriseIn: [.62, -18, 1, .5, k => { for (const m of [.75, 1, 1.5, 2]) k.tone(0, .4, .2, .3 / m, E * m * .75, E * m, 0, { vib: .004 }); choir(k, 0, .38, .2, .7, E * .5); k.noise(0, 0, .5, .4, 'lp', 260, 1300, .8, { bell: 1.6, peak: .85, am: [30, .6, .02] }); }],
  moonrise: [1.7, -8, 1, .45, k => { boom(k, 0, 1.1, 1.3); water(k, 0, 1.1, 34, 1.2); glassy(k, 0, 1.3, 1, [1, 1.5, 2, 3], .004); k.noise(0, .001, .1, 1, 'bp', 1900, 600, .8); rubble(k, .1, .6, 10, .2); }],

  // --- torn sky and glass
  zipperIn: [.32, -17, 1, .16, k => { k.scrape(0, .26, .3, 60, 320, [[1500, 1, .012], [2700, .9, .01], [4300, .6, .008]], { jit: .15, flat: 1 }); rend(k, .03, .24, .5, 1.1); }],
  zipper: [.95, -11, 1, .26, k => { rend(k, 0, .16, .9); k.thump(0, 260, 66, .28, 1.1, 3.8); k.noise(0, .001, .09, .9, 'bp', 2100, 800, .8); flame(k, .01, .6, 1); }],
  crossingIn: [.2, -18, 1, .2, k => { rend(k, 0, .11, .9, 1); rend(k, .07, .11, 1, 1.3); }],
  crossing: [1.0, -11, 1, .32, k => { click(k, 0, 1.4, 5400); k.ring(0, parts(k, 2489, BLADE, .5, .6), .32, { bend: -.02 }); k.ring(.012, parts(k, 1865, BLADE, .5, .6), .28); k.thump(0, 300, 62, .3, 1.1, 3.6); flame(k, .01, .5, .7); hollow(k, .04, .7, .5, 123); }],
  insideoutIn: [.24, -18, 1, .3, k => { k.noise(0, 0, .19, 1.1, 'bp', 3600, 420, 1, { bell: 2.2, peak: .94 }); k.tone(0, .15, .03, .4, 160, 480); }],
  insideout: [1.0, -11, 1, .3, k => { rend(k, 0, .14, .8, .8); [0, .02, .045, .07].forEach((t, i) => wet(k, t, .9 - i * .13, .8 + i * .14)); goo(k, .1, .5, .7, .7); hollow(k, .02, .8, .6, 110); }],
  wellIn: [.28, -18, 1, .4, k => { hollow(k, 0, .26, 1.2, 82); goo(k, .04, .18, .8, .8); }],
  well: [1.3, -11, 1, .45, k => { [0, .03, .06].forEach((t, i) => wet(k, t, 1 - i * .14, .72 + i * .12)); k.thump(0, 190, 50, .4, 1, 4); hollow(k, .02, 1.1, 1, 82); goo(k, .14, .5, .6, .7); }],
  firebirdIn: [.3, -17, 1, .26, k => { for (let i = 0; i < 2; i++) whoosh(k, i * .115, .13, 1, 300, 1400, .55, 1.5); flame(k, 0, .26, .6); for (const e of [1, 1.51]) k.tone(.05, .05, .17, .3, 1900 * e, 2900 * e, 1, { vib: .03, vr: 34, lp: 5000, bell: .8 }); }],
  firebird: [1.2, -10, 1, .34, k => { k.noise(0, .001, .1, 1, 'bp', 2100, 700, .8); k.thump(0, 230, 58, .32, 1.1, 4); flame(k, 0, .9, 1.1); for (const e of [1, 1.26, 1.51]) k.tone(.02, .04, .5, .26, 2700 * e, 1500 * e, 1, { vib: .035, vr: 29, lp: 5000, bell: .9 }); for (let i = 0; i < 3; i++) whoosh(k, .1 + i * .125, .13, .7 - i * .18, 300, 1300, .5, 1.4); }],
  kaleidoscopeIn: [.12, -21, 1, .2, k => { k.grains(0, .08, 8, .8, 3000, 7000, .02, { early: 1 }); }],
  pane: [.5, -16, 1, .28, k => { click(k, 0, 1.2, 5200); k.ring(0, parts(k, E * 4, BLADE, .2, .6), .3); k.grains(0, .32, 18, .4, 2600, 7600, .08, { early: 2 }); k.noise(0, .0005, .07, .7, 'hp', 3600, 6000); }],
  kaleidoscope: [1.3, -10, 1, .4, k => { click(k, 0, 1.4); k.grains(0, .8, 56, .4, 1900, 7800, .13, { early: 2.2 }); k.thump(0, 250, 58, .32, 1.1, 4); flame(k, .01, .8, .9); k.ring(0, parts(k, E * 3, BELL, 1, .7), .2); }],

  // --- ink and fire
  cageIn: [.26, -17, 1, .16, k => { goo(k, 0, .2, 1, .8); creak(k, .02, .18, .7, .8, 24, 70); [.12, .145, .17].forEach(t => wet(k, t, .45, 1.2)); }],
  cage: [1.1, -11, 1, .24, k => { wet(k, 0, 1, .9); k.thump(0, 210, 58, .32, 1.1, 4); flame(k, .01, .85, 1.2); creak(k, .1, .5, .6, .7, 60, 16); }],
  fuseIn: [.3, -17, 1, .1, k => { k.noise(0, 0, .26, .9, 'hp', 3200, 6800, .8, { bell: .8, peak: .8, am: [90, .8, .1] }); k.grains(0, .25, 22, .5, 2600, 6800, .01, { early: 1 }); }],
  fuse: [1.3, -8, 1, .3, k => { boom(k, 0, 1.2, .9, 1.2); k.noise(0, .0005, .1, 1.2, 'bp', 1700, 500, .8); flame(k, .01, .95, 1.2); k.grains(.1, .8, 20, .2, 1500, 5000, .01); }],
  leviathanIn: [.28, -17, 1, .26, k => { groan(k, 0, .26, 1, 58); whoosh(k, .02, .21, 1.1, 900, 210, .92, 2); goo(k, 0, .22, .8, .6); }],
  leviathan: [1.5, -8, 1, .32, k => { wet(k, 0, 1.4, .6); boom(k, 0, 1.1, 1, 1); k.noise(0, .001, .16, 1.1, 'lp', 2600, 400, 1.2, { am: [70, .6, .05] }); wet(k, .07, .7, .8); goo(k, .16, .7, .8, .6); flame(k, .03, .6, .5); rubble(k, .1, .6, 10, .26, .7); }],
  ringoffire: [.95, -12, 1, .22, k => { whoosh(k, 0, .5, 1, 420, 1900, .3, 1.2); flame(k, 0, .8, 1.2, .015); k.thump(0, 190, 56, .34, .9, 3.6); }],
  firefall: [1.25, -9, 1, .3, k => { boom(k, 0, 1, .9); flame(k, 0, 1, 1.3, .008); k.noise(0, .001, .12, 1, 'bp', 1500, 500, .8); rubble(k, .1, .6, 12, .24); }],
  firefallIn: [.24, -18, 1, .2, k => { whoosh(k, 0, .2, 1.1, 1700, 420, .9, 2); k.noise(0, 0, .2, .6, 'lp', 1300, 700, .8, { bell: 1.4, peak: .9, am: [30, .7, .02] }); }],

  // --- finishers. The build stops a breath before the blow
  finSwordsIn: [.76, -17, 1, .34, k => { for (let i = 0; i < 11; i++) { const t = .12 + i * .052; k.tone(t - .08, .06, .03, .2, 5200, 2100); click(k, t, .9, 3800); k.ring(t, parts(k, E * [1, 1.189, 1.335, 1.5, 1.782, 2, 2.378, 2.67, 3, 3.564, 4][i], BLADE, .24, .58), .34); k.thump(t, 240, 110, .07, .4, 3); } k.noise(0, 0, .72, .35, 'hp', 1800, 6200, .8, { bell: 2.4, peak: .97 }); }],
  finSwords: [2.2, -7, 1, .5, k => { boom(k, 0, 1.1, 1.4); boulder(k, 0, .7); k.ring(.004, parts(k, E, BLADE, 2, .76), .5, { bend: .012, beat: 5 }); k.ring(.004, parts(k, E * 1.5, BELL, 1.6, .74), .3, { beat: 4 }); shing(k, 0, .3, 1); }],
  finSunIn: [.77, -16, 1, .4, k => { k.tone(0, .7, .05, .7, 55, 165, 1, { lp: 700 }); k.tone(0, .7, .05, .4, 82, 247, 1, { lp: 1100 }); k.noise(0, 0, .74, .9, 'bp', 240, 3200, 1, { bell: 2.6, peak: .97, am: [18, .5, .02] }); choir(k, .1, .6, .05, .6, E * .5); }],
  finSun: [2.6, -6, 1, .5, k => { boom(k, 0, 1.4, 2.1, .85); boulder(k, 0, .9, .7); k.noise(0, .001, .2, 1, 'bp', 1300, 300, .7); k.ring(.01, [[82.4, 1, 2.2], [123.6, .8, 1.9], [165, .7, 1.6], [247, .5, 1.3], [370, .3, 1]], .5, { beat: 2.4 }); flame(k, .03, 1.2, .7); rubble(k, .2, 1.6, 36, .26, .7); }],
  finHorizonIn: [.76, -21, 1, .5, k => { k.tone(0, .55, .15, .25, E * 8, E * 8.03, 0, { vib: .002 }); k.tone(0, .55, .15, .2, E * 6, E * 6.02, 0); shing(k, .05, .3, .7, 1.1); k.tone(.0, .6, .1, .3, 98, 92, 0); }],
  finHorizon: [2.3, -7, 1, .5, k => { click(k, 0, 1.8, 6000); shing(k, 0, .16, 2, 1.1); k.ring(0, parts(k, E * 4, BLADE, 1, .66), .3, { bend: -.01 }); rend(k, .05, .4, .8, .8); boom(k, .13, 1.2, 1.5, .95); glassy(k, .02, 1.6, .5, [1, 1.5, 2], .05); rubble(k, .3, 1.2, 18, .18); }],
  finWingIn: [.76, -16, 1, .28, k => { whoosh(k, 0, .4, 1, 160, 760, .6, 1.5); goo(k, .05, .5, .5, .7); whoosh(k, .4, .34, 1.5, 200, 1700, .9, 2.2); for (let i = 0; i < 14; i++) k.noise(.42 + i * .02, 0, .03, .4, 'bp', k.u(900, 2200), 1200, 1.2, { bell: 1 }); }],
  finWing: [2.0, -7, 1, .42, k => { boom(k, 0, 1.1, 1.2, 1.1); whoosh(k, 0, .9, 1.4, 1900, 260, .06, 1.1); wet(k, 0, .9, .7); k.noise(.02, .02, .8, .5, 'lp', 1600, 300, .8, { am: [24, .8, .02] }); glassy(k, 0, 1, .5, [1.5, 3], .004); }],
  finHandsIn: [.76, -16, 1, .28, k => { k.noise(0, 0, .72, .8, 'lp', 180, 900, .8, { bell: 1.6, peak: .95, am: [28, .8, .02] }); [.08, .19, .3, .41, .52].forEach((t, i) => wet(k, t, .7, .7 + i * .09)); groan(k, .15, .55, .8, 52); goo(k, .1, .6, .7, .7); }],
  finHands: [2.0, -7, 1, .4, k => { boom(k, 0, 1.2, 1.4, .95); [0, .016, .034, .05].forEach((t, i) => crack(k, t, .8 - i * .1, .7 + i * .14)); wet(k, 0, 1.2, .6); wet(k, .05, .8, .8); goo(k, .16, .8, .6, .6); rubble(k, .1, 1, 20, .3, .8); }],
  starCut: [.42, -14, 1, .28, k => { click(k, 0, 1.3, 5200); shing(k, 0, .1, .8, 1.1); k.ring(0, parts(k, E * 2, BLADE, .4, .6), .4); k.thump(0, 260, 86, .14, .8, 3); }],
  shatterHit: [1.7, -8, 1, .45, k => { boom(k, 0, 1, 1); k.grains(0, 1, 70, .4, 1700, 7600, .13, { early: 2 }); click(k, 0, 1.6, 4600); k.ring(0, parts(k, E * 2, BELL, 1.3, .78), .3, { beat: 4 }); boulder(k, 0, .6); }],

  // --- him
  drum: [.62, -12, 2, .22, k => { k.thump(0, 250, 92, .5, 1.1, 4.4, .045); k.noise(0, .001, .09, 1, 'bp', 1100, 420, 1); k.ring(0, [[184, .8, .3], [291, .6, .22], [422, .4, .15], [655, .25, .1]], .7, { bend: .12 }); k.tone(.02, .05, .4, .3, 73 * 2, 69 * 2, 1, { lp: 900 }); }],
  bossSwing: [.5, -14, 3, .24, k => { whoosh(k, 0, .42, 1.4, 210, 1150, .3, 1.2); k.tone(0, .16, .26, .4, 66, 100, 1, { lp: 620, bell: 1 }); k.noise(.05, 0, .3, .35, 'bp', 1100, 2100, 1.4, { bell: 2 }); }],
  erupt: [.7, -14, 3, .2, k => { k.thump(0, 190, 58, .3, 1, 4); k.noise(0, .002, .22, 1, 'bp', 700, 2100, .8); rubble(k, .02, .45, 14, .4); flame(k, 0, .3, .4); }],
  bolt: [.8, -12, 3, .3, k => { click(k, 0, 1.6, 4200); k.noise(0, .0004, .22, 1.3, 'hp', 1500, 3800, .7, { am: [160, .8, .2] }); k.thump(0, 300, 60, .32, 1, 4.4); k.tone(0, .001, .13, .5, 1700, 130, 1, { lp: 4200 }); k.noise(.05, .02, .6, .4, 'lp', 1200, 260, .7, { am: [26, .8, .02] }); }],
  handGo: [.36, -14, 2, .18, k => { whoosh(k, 0, .28, 1.2, 420, 2900, .35, 1.2); wet(k, 0, .5, .8); }],
  clang: [1.1, -11, 2, .34, k => { click(k, 0, 1.4, 3400); k.thump(0, 210, 62, .3, 1.1, 4); k.ring(0, parts(k, 311, PLATE, 1, .84), .5, { bend: .012, beat: 7 }); k.scrape(.05, .5, .14, 300, 120, [[1900, 1, .02], [3300, .8, .02]], { air: .3 }); }],
  grind: [.16, -19, 4, .08, k => { k.scrape(0, .13, .3, 260, 460, [[1700, 1, .02], [2900, .9, .015], [4600, .5, .01]], { air: .4 }); k.grains(0, .1, 6, .4, 3000, 7000, .012); k.thump(0, 190, 110, .06, .4, 3); }],
  stagger: [1.7, -10, 1, .42, k => { k.thump(0, 260, 40, .9, 1.2, 4.6, .12); k.noise(0, .001, .5, 1, 'lp', 3000, 260, .8); for (const f of [311, 466, 622]) k.ring(0, parts(k, f, BELL, 1.4, .7), .16, { bend: .1, beat: 5 }); groan(k, .06, 1.4, 1.1, 60); rubble(k, .1, .8, 16, .24); }],
  roar: [2.4, -9, 1, .5, k => { groan(k, 0, 2.1, 1.3, 74); groan(k, .05, 2.0, 1, 98); k.noise(0, .3, 1.7, .5, 'bp', 700, 1200, .8, { am: [32, .85, .02] }); k.thump(0, 120, 42, 1.4, .8, 3.6, .2); k.drive(1.6); }],
};
const loud = b => { // loudest twentieth of a second, as heard through a phone: almost nothing below 250 Hz
  const c = exp(-TAU * 250 / RATE); let x1 = 0, y = 0, x2 = 0, z = 0; const W = RATE / 20 | 0; let s = 0, m = 0; const q = new Float32Array(b.length); for (let i = 0; i < b.length; i++) { const x = b[i]; y = c * (y + x - x1); x1 = x; z = c * (z + y - x2); x2 = y; q[i] = z * z; s += q[i]; if (i >= W) s -= q[i - W]; if (s > m) m = s; } return Math.sqrt(max(1e-12, m / W)); };
export function render(name, v = 0) {
  const [sec, db, , , f] = BANK[name]; let h = 0; for (const c of name) h = h * 31 + c.charCodeAt(0) | 0; const k = new K(sec, abs(h) % 9973 + v * 131 + 1); f(k); k.hp(42); k.shelf(210, .72);
  const b = k.b, g = pow(10, db / 20) / loud(b); for (let i = 0; i < b.length; i++) { const x = b[i] * g; b[i] = abs(x) < .6 ? x : (x < 0 ? -1 : 1) * (.6 + .38 * tanh((abs(x) - .6) / .38)); }
  const F = min(b.length >> 2, RATE * .03 | 0); for (let i = 0; i < F; i++) b[b.length - 1 - i] *= i / F; return b;
}
