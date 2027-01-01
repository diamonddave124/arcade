// Every sound is synthesised. No audio files. Hits, combos and his attacks are drawn by synth.js; menus and music are played live.
import { BANK, RATE, render } from './synth.js'; import { WORKER } from './worker.gen.js';
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17]; // E minor pentatonic: the music is in E
const BUS = { deflect: 'hits', mirror: 'warn', odachi: 'warn', bossSwing: 'warn', erupt: 'warn', bolt: 'warn', handGo: 'warn', slam: 'warn', roar: 'warn', drum: 'warn', clang: 'hits', grind: 'hits', stagger: 'hits' }; for (const n of ['hit', 'hitB', 'hitM', 'hitH', 'punish', 'eye', 'parry', 'block', 'dodge', 'perfect', 'hurt', 'thud', 'swing', 'swingB', 'swingM', 'swingH', 'cLight', 'cHeavy', 'cRift', 'cCrescent', 'note', 'chord', 'groan', 'odGo']) BUS[n] = 'hits';
const WARN = new Set(['mirror', 'odachi', 'chime', 'chimeLow', 'drum', 'flip', 'mark', 'ring', 'spin', 'bossSwing', 'handGo']);
// set piece: [sound, side it comes from, seconds its arrival waits]
export const PIECES = {
  'parry>light:1': ['judgement', .5],
  'parry>light:2': ['halo'],
  'parry>heavy:1': ['guillotine'],
  'parry>heavy:2': ['gavel', 1],
  'parry>rift:2': ['midnight', 0, .03],
  'parry>crescent:1': ['moonbow', .9],
  'parry>crescent:2': ['warfan', -.4],
  'light>heavy:2': ['uppercut'],
  'dodge>heavy:2': ['timber'],
  'rift>heavy:1': ['skyfist'],
  'rift>heavy:2': ['pistons'],
  'crescent>heavy:2': ['pendulum', .9],
  'overdrive>heavy:1': ['monolith'],
  'heavy>rift:1': ['maw', 0, .06],
  'heavy>crescent:1': ['geode'],
  'light>crescent:2': ['firewheel', 1],
  'overdrive>crescent:2': ['waterspout'],
  'crescent>rift:2': ['flock'],
  'dodge>rift:1': ['crossing'],
  'rift>light:1': ['firebird', .8],
  'rift>light:2': ['kaleidoscope'],
  'light>rift:1': ['zipper', -.5],
  'crescent>light:2': ['boomerangs'],
  'rift>crescent:2': ['moonrise', 0, .05],
};
// Sweep start/end (Hz), duration, envelope spacing and pulse count.
const SURGE = {
  Riposte: [1730, 840, .105, .117, 2], Verdict: [2110, 185, .28],
  Bastion: [520, 1640, .21, .04, 3], Sanctuary: [660, 2760, .14],
  Judgement: [2470, 720, .31, .032, 3], Crownfall: [188, 1580, .36, .095, 3],
  'Battering Ram': [162, 42, .16], Ruin: [340, 44, .28],
  Faultline: [143, 35, .16, .065, 4], 'Cinder Crush': [94, 420, .14, .032, 3],
  Cataclysm: [225, 39, .37, .068, 3], Anvil: [87, 380, .46],
  'Mirror Cut': [1360, 320, .13, .015, 2], 'Phantom Rend': [870, 163, .19, .22, 2],
  'Thread Barrage': [420, 1860, .095, .024, 4], Collapse: [2400, 82, .28],
  Loom: [185, 2140, .12, .065, 2], Eclipse: [1140, 162, .12, .066, 6]
};
export class Audio {
  constructor() { this.sources = new Set(); this.last = {}; this.turn = {}; this.voices = []; this.row = 0; this.on = true; this.ok = false; this.level = 0; this.playing = false; }
  // WebKit may accept the release gesture only. Retry after interruptions
  // and start a silent frame synchronously, before any async work.
  unlock(c) {
    try {
      c.resume?.()?.catch(() => {});
      const source = c.createBufferSource();
      source.buffer = c.createBuffer(1, 1, c.sampleRate);
      source.connect(c.destination);
      source.start();
    } catch {}
  }
  foreground() {
    if (!this.on || !this.ctx || this.ctx.state === 'running') return;
    this.ctx.resume?.()?.catch(() => {});
  }
  init() {
    if (!this.on) return;
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.unlock(this.ctx);
      return;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC && !this.testCtx) return;
    try {
      const c = this.ctx = this.testCtx || new AC();
      this.unlock(c);
      this.master = c.createGain(); this.master.gain.value = this.on ? .85 : 0; const comp = c.createDynamicsCompressor(); comp.threshold.value = -9; comp.knee.value = 8; comp.ratio.value = 9; comp.attack.value = .002; comp.release.value = .13; this.master.connect(comp); { const g = c.createGain(), w = this.comp = c.createWaveShaper(), v = new Float32Array(2049); g.gain.value = .5; for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); v[i] = Math.sign(x) * (a < .7 ? a : .7 + .28 * Math.tanh((a - .7) / .28)); } w.curve = v; comp.connect(g); g.connect(w); w.connect(c.destination); }
      this.sfx = c.createGain(); this.sfx.gain.value = .9; this.sfx.connect(this.master); for (const n of ['hits', 'combo', 'warn']) { this[n] = c.createGain(); this[n].connect(this.master); } this.warn.gain.value = 1.12; this.music = c.createGain(); this.music.gain.value = 0; this.duckG = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.music.connect(this.lp); this.lp.connect(this.duckG); this.duckG.connect(this.master); this.amb = c.createGain(); this.amb.gain.value = 0; this.amb.connect(this.master);
      const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const il = c.sampleRate * 1.9 | 0, ir = c.createBuffer(2, il, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); let y = 0; for (let i = 0; i < il; i++) { const x = i / il, k = .75 * Math.pow(1 - x, 1.6) + .05; y += ((Math.random() * 2 - 1) - y) * k; q[i] = y / Math.sqrt(k) * Math.exp(-x * 6.4) * Math.min(1, i / 300); } for (const [e, v] of [[.017, .9], [.029, -.7], [.043, .6], [.061, -.45], [.083, .35]]) q[(e + k * .0037) * c.sampleRate | 0] += v * 1.6; } const rv = c.createConvolver(); rv.buffer = ir; this.rev = c.createGain(); this.rev.gain.value = .34; this.rev.connect(rv); this.room = c.createGain(); this.room.gain.value = 1; this.room.connect(rv); rv.connect(this.master);
      const sh = this.shape = c.createWaveShaper(), cv = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; cv[i] = Math.tanh(x * 5); } sh.curve = cv; const sg = c.createGain(); sg.gain.value = .3; const sl = c.createBiquadFilter(); sl.type = 'lowpass'; sl.frequency.value = 1500; sh.connect(sl); sl.connect(sg); sg.connect(this.music);
      this.drone(); this.ok = true;
    } catch (e) { this.ctx = null; }
  }
  setOn(v) { this.on = v; if (v) this.init(); if (this.ctx) this.master.gain.setTargetAtTime(v ? .85 : 0, this.now(), .03); }
  drone() { const c = this.ctx; for (const [f, g] of [[55, .22], [55.4, .2], [82.4, .1], [110.3, .07], [130.8, .035]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 420; fl.Q.value = 1.1; const G = c.createGain(); G.gain.value = g; const l = c.createOscillator(); l.frequency.value = .07 + Math.random() * .1; const lg = c.createGain(); lg.gain.value = 170; l.connect(lg); lg.connect(fl.frequency); o.connect(fl); fl.connect(G); G.connect(this.amb); o.start(); l.start(); } }
  ambient(v, t = .6) { if (this.ok) this.amb.gain.setTargetAtTime(v, this.now(), t); }
  track(source) {
    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
  }
  reset(duel, sting = false) {
    this.sting = sting;
    clearTimeout(this.stopTimer);
    this.duel = duel;
    this.playing = false;
    this.bld = this.gT = this.rowT = undefined;
    this.heat = this.level = this.row = this.step = 0;
    this.last = {}; this.turn = {};
    this.voices.length = 0;
    if (!this.ok) return;
    const t = this.now();
    for (const source of this.sources) source.stop(t);
    this.sources.clear();
    for (const [param, value] of [[this.music.gain,0],[this.combo.gain,1],[this.amb.gain,0],
      [this.duckG.gain,1],[this.lp.frequency,18000]]) {
      param.cancelScheduledValues(t);
      param.setValueAtTime(value,t);
    }
  }
  // building blocks
  env(g, t, a, v, d) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  tone(type, f0, f1, v, a, d, o = {}) { if (!this.ok || !this.on) return; const c = this.ctx, t = this.now() + (o.at || 0), s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(8, f1), t + a + d * (o.sl ?? .8)); this.env(g, t, a, v, d); s.connect(g); g.connect(o.to || this.to || this.sfx); if (o.rev) g.connect(this.rev); this.track(s); s.start(t); s.stop(t + a + d + .05); }
  hiss(type, f0, f1, q, v, a, d, o = {}) { if (!this.ok || !this.on) return; const c = this.ctx, t = this.now() + (o.at || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + a + d); this.env(g, t, a, v, d); s.connect(f); f.connect(g); g.connect(o.to || this.to || this.sfx); if (o.rev) g.connect(this.rev); this.track(s); s.start(t, Math.random()); s.stop(t + a + d + .05); }
  // ---- drawn sounds: see synth.js
  now() { return this.clock ? this.clock() : this.ctx.currentTime; }
  // Draw every take in a background thread. If the browser will not give us one, a few at a time here instead
  prepare() {
    if (this.raw || typeof AudioBuffer !== 'function' ||
        !(globalThis.AudioContext || globalThis.webkitAudioContext || this.testCtx)) return;
    this.raw = {}; const first = ['hit', 'hitB', 'hitM', 'swing', 'swingB', 'swingM', 'swingH', 'dodge', 'parry', 'block', 'hurt', 'hitH', 'punish', 'eye', 'bossSwing', 'slam', 'cLight', 'cHeavy', 'cRift', 'cCrescent', 'note'], q = [], names = [...first, ...Object.keys(BANK).filter(n => !first.includes(n))];
    for (let v = 0; v < 4; v++) for (const n of names) if (v < BANK[n][2]) q.push([n, v]);
    const go = () => { if (q.length) this.take(...q.shift()); if (q.length) setTimeout(go, 30); else this.ready = true; }; let alive = false, slow = false; const here = () => { if (!slow && !alive) { slow = true; go(); } };
    try { const w = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }))); w.onerror = here; w.onmessage = e => { alive = true; if (!e.data) { this.ready = true; w.terminate(); return; } const [n, v, x] = e.data; this.raw[n + v] ||= this.wrap(x); }; w.postMessage(q); setTimeout(here, 4000); } catch (e) { here(); }
  }
  take(n, v) { const k = n + v; let b = this.raw[k]; if (b) return b; return this.raw[k] = this.wrap(render(n, v)); }
  wrap(x) {
    const b = this.ctx ? this.ctx.createBuffer(1, x.length, RATE)
      : new AudioBuffer({ length: x.length, numberOfChannels: 1, sampleRate: RATE });
    b.getChannelData(0).set(x);
    return b;
  }
  say(n, o = {}) {
    if (!this.ok || !this.on) return; const B = BANK[n], c = this.ctx, t = this.now() + (o.at || 0); if (!this.raw) this.raw = {};
    if (t - (this.last[n] ?? -9) < (o.gap ?? .04)) return; this.last[n] = t;
    // a version that is already drawn, and never the same one twice running
    let v = (this.turn[n] = (this.turn[n] ?? (Math.random() * B[2] | 0)) + 1) % B[2]; if (!this.raw[n + v]) for (let i = 0; i < B[2]; i++) if (this.raw[n + i]) { v = i; break; }
    const s = c.createBufferSource(), g = c.createGain(), bus = o.bus || BUS[n] || 'combo', pr = o.pr ?? (bus === 'warn' ? 3 : B[1] > -12 ? 2 : 1); s.buffer = this.take(n, v); s.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - .5) * (o.fix ? 0 : .06)); g.gain.value = o.g ?? 1;
    let out = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-.85, Math.min(.85, o.pan ?? (Math.random() - .5) * .3)); g.connect(p); out = p; } s.connect(g); out.connect(this[bus]); if (B[3] > .03) { const w = c.createGain(); w.gain.value = B[3]; out.connect(w); w.connect(this.room); }
    const V = this.voices = this.voices.filter(x => x.end > t), e = { s, g, n, pr, t, end: t + s.buffer.duration / s.playbackRate.value };
    if (V.length >= 18) { let low = V[0]; for (const x of V) if (x.pr < low.pr || x.pr === low.pr && x.t < low.t) low = x; this.cut(low, .03); V.splice(V.indexOf(low), 1); }
    V.push(e); this.track(s); s.start(t); return e;
  }
  cut(e, d = .02) { if (!e) return; const t = this.now(); try { e.g.gain.cancelScheduledValues(t); e.g.gain.setValueAtTime(e.g.gain.value, t); e.g.gain.linearRampToValueAtTime(0, t + d); e.s.stop(t + d + .01); } catch (x) {} }
  // His warnings always win. Combos step back while one is speaking
  yield(v = .42, d = .38) { if (!this.ok) return; const g = this.combo.gain, t = this.now(); g.cancelScheduledValues(t); g.setTargetAtTime(v, t, .012); g.setTargetAtTime(1, t + d, .11); }
  // The instant a combo connects: the finishing button's own contact, a touch of the button before it, and one note.
  // Every new combo in a row rings one note higher.
  impact({ from, to, q, tier }, piece) {
    if (!this.ok || !this.on) return; const heavy = to === 'heavy', t = this.now();
    this.duck(heavy ? .38 : .58, heavy ? .2 : .11); this.say('c' + to[0].toUpperCase() + to.slice(1), { g: tier === 2 ? 1.15 : 1, pan: 0 });
    if (!piece) { const F = { heavy: ['stone', .4], rift: ['fold', .6], crescent: ['wash', .45], parry: ['alloy', .6], overdrive: ['bolt', .3], dodge: null, light: null }[from]; if (F) this.say(F[0], { g: F[1], at: .012 }); }
    this.row = t - (this.rowT ?? -9) < 2.6 ? Math.min(7, this.row + 1) : 0; this.rowT = t; const f = Math.pow(2, SCALE[this.row] / 12); this.say('note', { rate: f, g: .8 + this.row * .05, at: .008, fix: 1, pan: 0, gap: 0 }); if (q === 2) this.say('note', { rate: f * 3, g: .55, at: .05, fix: 1, gap: 0 });
  }
  // a set piece: its arrival, then (from the blow itself) its own hit
  arrive(k, mir) { const P = PIECES[k]; if (!P) return; const n = P[0] + 'In'; if (BANK[n]) this.say(n, { pan: (P[1] || 0) * mir * .6, at: P[2] || 0 }); }
  land(k, mir) { const P = PIECES[k]; this.say(P[0], { pan: -(P[1] || 0) * mir * .15 }); }
  build(n) { this.cut(this.bld); this.bld = this.say(n, { pan: 0, pr: 3 }); }
  finish(n) { this.cut(this.bld, .012); this.bld = null; this.say(n, { pan: 0, pr: 3, fix: 1 }); this.say('chord', { pan: 0, fix: 1, g: .9, at: .02 }); this.row = 0; }
  groan(g = 1) { if (!this.ok) return; const t = this.now(); if (t - (this.gT ?? -9) < 4.2) return; this.gT = t; this.say('groan', { g, at: .05 }); }
  quarryCue(id, impact, parry) {
    if (!this.ok || !this.on) return;
    const to = impact ? this.hits : this.warn;
    if (!impact) {
      this.play(parry ? 'chimeLow' : 'drum');
      for (const at of id==='skitter' ? [.04,.12,.2,.26,.31] : [.04,.13]) {
        this.tone('triangle',1320,390,.19,.001,.039,{at,to});
        this.hiss('bandpass',3200,1400,3,.31,.001,.035,{at,to});
      }
    }
    if (id==='impale' || id==='flick' || id==='lash' || id==='acid') {
      this.hiss('highpass',impact ? 1800 : 6400,impact ? 8100 : 2500,1,.22,.006,impact ? .1 : .42,{to});
      this.tone('triangle',impact ? 1700 : 340,impact ? 115 : 1780,.24,.008,impact ? .09 : .23,{to});
    } else if (impact && (id==='crusher' || id==='quarry')) {
      this.tone('sine',172,37,.92,.003,.55,{to});
      this.hiss('lowpass',2100,90,1,.77,.003,.54,{to,rev:1});
      for (const at of [.07,.13,.21]) this.tone('triangle',510,95,.18,.002,.14,{at,to});
    } else if (impact) {
      this.hiss('bandpass',4800,940,1.2,.6,.003,.19,{to});
      for (const f of [992,2370,3810]) this.tone('sine',f,f*.95,.125,.001,.35,{to});
    } else if (id==='skitter') this.hiss('bandpass',160,2100,2,.42,.19,.34,{to});
  }
  bladeTell(id, parry) {
    if (!this.ok || !this.on) return;
    if (id === 'step') return this.play('mirror');
    this.play(parry ? 'chimeLow' : 'drum');
    // Directional accents sit above the common parry/dodge signal.
    const warn = { to:this.warn, at:.06 };
    switch (id) {
      case 'iai':
        this.hiss('bandpass',1250,6900,3,.29,.07,.22,warn);
        this.tone('sine',2630,2625,.17,.002,.42,{to:this.warn,at:.26});
        this.tone('sine',4110,4100,.08,.002,.29,{to:this.warn,at:.26});
        break;
      case 'mist': this.hiss('lowpass',3400,160,.9,.4,.03,.27,warn); break;
      case 'vault': this.hiss('highpass',650,7800,1,.23,.06,.29,warn); break;
      case 'rise': this.tone('triangle',390,1670,.19,.015,.25,warn); break;
      case 'low': this.tone('triangle',710,170,.21,.015,.27,warn); break;
      case 'reverse': this.hiss('bandpass',6100,1900,2,.35,.005,.14,warn); break;
      case 'cleave': this.tone('sine',165,58,.5,.01,.45,{to:this.warn,at:.22}); break;
      case 'feint':
        for (const at of [.03,.21]) this.tone('triangle',540,110,.27,.01,.09,{to:this.warn,at});
        break;
    }
  }
  surge(name, beat) {
    if (!this.ok || !this.on) return;
    const [a,b,d,gap=0,n=1] = SURGE[name], to = this.combo;
    const low = a < 400 && b < 500;
    for (let i=0; i<n; i++) {
      const at = i*(beat || gap);
      this.tone(low ? 'triangle' : 'sine', a, b, low ? .36 : .14, .003, d, {at,to});
      this.hiss(low ? 'lowpass' : 'bandpass', a*3, b*2, 1.5, low ? .39 : .19, .006, d*.76, {at,to});
    }
  }
  play(n, p) {
    if (!this.ok || !this.on) return; const w = this.weapon; if (w === 'blades') n = { hit: 'hitB', swing: 'swingB', quick: 'swingB' }[n] || n; else if (w === 'hammer') n = { hit: 'hitM', swing: 'swingM', swingH: 'swingM' }[n] || n;
    n = { rift: 'riftGo', od: 'odGo' }[n] || n; const loud = WARN.has(n); if (loud) this.yield(); if (BANK[n]) return this.say(n, p || {}); this.to = loud ? this.warn : this.sfx; { const t = this.now(), k = n === 'no' ? .7 : .05; if (t - (this.last[n] ?? -9) < k) return; this.last[n] = t; }
    const r = .92 + Math.random() * .16, T = (...a) => this.tone(...a), H = (...a) => this.hiss(...a);
    switch (n) {
      // Short, tracked envelopes on the effects bus leave priority to tells.
      case 'shieldChime':
        for (const f of [835, 1668, 2530]) T('sine', f, f*.995, .14, .002, .4);
        break;
      case 'spearThrow':
        H('bandpass', 680, 6100, 2, .43, .018, .18);
        T('triangle', 520, 2380, .17, .01, .13);
        break;
      case 'swordChoir':
        for (const at of [0,.065,.13]) T('sine', 340, 880+at*4800, .2, .04, .6, {at});
        break;
      case 'swordFlight':
        H('highpass', 5800, 950, .7, .24, .01, .16);
        T('sine', 2260, 760, .15, .003, .21);
        break;
      case 'bullRush':
        H('lowpass', 280, 2550, .9, .59, .12, .15);
        T('triangle', 165, 42, .54, .003, .26);
        break;
      case 'fissure':
        T('sine', 185, 37, .77, .002, .45);
        for (const at of [0,.054,.097,.16]) H('bandpass', 3100, 330, 1, .43, .002, .14, {at});
        break;
      case 'molten':
        T('triangle', 84, 48, .6, .05, .81);
        H('lowpass', 1800, 110, 1, .61, .004, .84);
        break;
      case 'blink':
        H('bandpass', 4200, 250, 2, .43, .036, .12);
        T('sine', 182, 970, .23, .003, .11, {at:.08});
        break;
      case 'inkSlash':
        H('highpass', 300, 5500, .8, .32, .01, .12);
        T('triangle', 810, 190, .14, .002, .1);
        break;
      case 'portalHum':
        for (const f of [185,191]) T('sine', f*2, f, .15, .09, 2.8);
        break;
      case 'portalVolley':
        for (const at of [0,.027,.054]) T('triangle', 1420, 250, .12, .003, .13, {at});
        break;
      case 'timeShift':
        H('bandpass', 3500, 160, 2, .39, .12, .67);
        for (const f of [430,860]) T('sine', f, f*.21, .23, .02, .88);
        break;
      case 'chitinWake':
        H('lowpass', 620, 135, 1.2, .6, .09, .56);
        for (const at of [.19,.32,.41,.47]) T('triangle', 670, 95, .22, .002, .09, { at });
        break;
      case 'chitinSnap':
        H('bandpass', 4100, 980, 2, .67, .001, .12);
        T('triangle', 1100*r, 210, .37, .002, .07);
        T('sine', 236, 64, .52, .003, .14, { at:.014 });
        break;
      case 'barbWhip':
        H('bandpass', 850, 7400, 2, .57, .074, .15);
        T('triangle', 270, 2100, .24, .054, .14);
        H('highpass', 5100, 1700, 1, .28, .002, .31, { at:.1 });
        break;
      case 'stoneWake':
        H('lowpass', 720, 145, 2, .74, .09, .86);
        T('triangle', 78, 46, .46, .14, .79);
        for (const at of [.12, .25, .36]) H('bandpass', 980, 210, 3, .39, .006, .21, { at });
        break;
      case 'eyeHorn':
        // Brass attack, slightly detuned upper partial and a falling foundation.
        T('triangle', 84, 98, .49, .064, 1.06, { rev: 1 });
        T('sawtooth', 174, 197, .12, .085, .82);
        T('sine', 270, 294, .16, .037, .64, { rev: 1 });
        T('sine', 105, 38, .74, .008, .83);
        break;
      case 'stoneBreak':
      case 'breakHim': {
        const amp = n === 'breakHim' ? 1 : .48;
        H('bandpass', 3900, 410, 1.4, .74 * amp, .002, .21);
        for (const at of [.023, .069, .102]) {
          H('highpass', 1600, 6200, .8, .22 * amp, .002, .12, { at });
        }
        T('triangle', 410, 137, .29 * amp, .003, .32, { rev: 1 });
        T('sine', 142, 32, .89 * amp, .003, .64, { sl: .36 });
        break;
      }
      case 'skyShock':
        H('bandpass', 4800, 130, .95, .71, .004, .54, { rev: 1 });
        T('sine', 214, 42, .71, .002, .66, { sl: .32 });
        break;
      case 'unsheathe':
        // Scabbard scrape, ringing steel and a short low title accent.
        H('bandpass', 1050, 7600, 3, .6, .09, .35);
        T('sine', 1920, 3200, .09, .045, .31);
        T('sine', 2780, 2790, .12, .002, .6, { at: .24 });
        T('sine', 4280, 4270, .05, .002, .38, { at: .24 });
        T('sine', 142, 42, .84, .005, .52, { at: .24 });
        break;
      case 'record':
        T('triangle', 440, 880, .22, .003, .12);
        T('sine', 1320, 1320, .18, .006, .34, { at: .085, rev: 1 });
        T('sine', 1760, 1760, .12, .004, .46, { at: .16, rev: 1 });
        break;
      case 'flip': T('sawtooth', 660, 92, .32, .002, .3, { rev: 1 }); T('sine', 100, 40, .9, .002, .3); break;
      case 'beam': T('sawtooth', 92, 100, .26, .04, 1.2); T('sawtooth', 138, 150, .18, .04, 1.2); H('bandpass', 900, 2600, 1.2, .5, .05, 1.25, { rev: 1 }); break;
      case 'absorb': T('sine', 50, 300, .5, 1.4, .5, { rev: 1 }); T('sawtooth', 80, 480, .1, 1.5, .4, { rev: 1 }); H('bandpass', 300, 4200, 1, .5, 1.5, .3, { rev: 1 }); break;
      case 'style': for (let i = 0; i <= (p || 1); i++) T('square', 440 * Math.pow(1.335, i), 440 * Math.pow(1.335, i), .055, .002, .12, { at: i * .045, rev: 1 }); break;
      case 'chime': {
        const pitch = p ?? 1;
        T('triangle', 2093*pitch, 2093*pitch, .26, .001, .5, { rev: 1 });
        T('sine', 3136*pitch, 3136*pitch, .18, .001, .42, { rev: 1 });
        break;
      }
      case 'chimeLow': T('triangle', 1046, 1046, .24, .001, .34, { rev: 1 }); T('sine', 1568, 1568, .09, .001, .2, { rev: 1 }); break;
      case 'mark': T('square', 620 * r, 560, .05, .002, .07); break;
      case 'ring': T('sawtooth', 130, 520, .2, .05, .4, { rev: 1 }); H('bandpass', 400, 1700, 2, .5, .03, .4); break;
      case 'spin': T('sawtooth', 48, 330, .16, .6, .5, { rev: 1 }); T('sine', 200, 1100, .08, .8, .3); break;
      case 'charge': H('bandpass', 200, 1900, 2, .16, .5, .15); T('sine', 90, 230, .2, .5, .15); break;
      case 'charged': T('triangle', 1568, 1568, .2, .001, .28, { rev: 1 }); break;
      case 'heal': for (const [i, f] of [523, 659, 784].entries()) T('sine', f, f, .16, .01, .4, { at: i * .07, rev: 1 }); break;
      case 'drink': H('bandpass', 700, 400, 6, .2, .04, .12); H('bandpass', 760, 420, 6, .2, .04, .12, { at: .2 }); break;
      case 'pip': T('triangle', 880, 1320, .13, .002, .16, { rev: 1 }); break;
      case 'full': for (const [i, f] of [660, 880, 1320].entries()) T('triangle', f, f, .15, .002, .25, { at: i * .05, rev: 1 }); break;
      case 'no': T('square', 130, 90, .1, .002, .1); break;
      case 'step': H('lowpass', 700 * r, 200, 1, .13, .002, .06); T('sine', 100 * r, 55, .15, .002, .06); break;
      case 'tear': H('highpass', 900, 5200, .5, .85, .4, 1.4, { rev: 1 }); H('bandpass', 180, 2400, .7, 1, .6, 1.2); T('sine', 60, 18, 1.3, .4, 2); break;
      case 'ignite': H('lowpass', 300, 6500, .8, 1, .05, 1, { rev: 1 }); T('sine', 75, 24, 1.5, .002, 1.3); T('sawtooth', 110, 440, .16, .05, .5, { rev: 1 }); break;
      case 'burn': H('highpass', 2400, 4200, .6, .12, .6, .6); break;
      case 'type': T('square', p ? 90 : 210, p ? 80 : 190, .045, .001, .03); break;
      case 'win': for (const [i, f] of [220, 277, 330, 440, 554].entries()) T('triangle', f, f, .16, .5, 3.2, { at: i * .16, rev: 1 }); break;
      case 'dead': for (const f of [110, 116.5, 164.8]) T('sawtooth', f, f * .7, .13, .3, 2.2, { rev: 1 }); T('sine', 62, 26, .9, .02, 1.6); break;
      case 'showcase':
        T('triangle', 370, 84, .085, .002, .08);
        T('sine', this.duel ? 1860 : 1180, this.duel ? 2240 : 910, .075, .002, .115);
        break;
      case 'ui': T('sine', 1250, 1700, .13, .002, .07); break;
      case 'linkTick': T('sine', 1450, 820, .085, .002, .045); break;
      case 'tick': T('square', 1800, 1800, .03, .001, .02); break;
      case 'level': for (const [i, f] of [523, 784, 1046, 1568].entries()) T('square', f, f, .07, .003, .24, { at: i * .07, rev: 1 }); T('sine', 130, 40, .7, .002, .4); break;
      case 'slide': H('bandpass', 400, 5200, 1, .28, .1, .14); break;
    }
  }
  // music: a small step sequencer, layers follow the boss phase
  start(level = 0) { clearTimeout(this.stopTimer); if (!this.ok) return; this.level = level; if (!this.playing) { this.playing = true; this.step = 0; this.next = this.now() + .05; } this.music.gain.cancelScheduledValues(this.now()); this.music.gain.setTargetAtTime(.62, this.now(), .04); }
  stop(t = .3) { if (!this.ok) return; this.music.gain.cancelScheduledValues(this.now()); this.music.gain.setTargetAtTime(0, this.now(), t); clearTimeout(this.stopTimer); this.stopTimer = setTimeout(() => { if (this.music.gain.value < .02) this.playing = false; }, t * 5000); }
  duck(v = .25, t = .25) { if (!this.ok) return; const g = this.duckG.gain, n = this.now(); g.cancelScheduledValues(n); g.setTargetAtTime(v, n, .01); g.setTargetAtTime(1, n + t, .12); }
  muffle(on) { if (this.ok) this.lp.frequency.setTargetAtTime(on ? 420 : 18000, this.now(), on ? .03 : .15); }
  update() { if (!this.ok || !this.playing || !this.on) { if (this.ctx) this.next = this.now() + .05; return; } const c = this.ctx; if (this.next < this.now() - .2) this.next = this.now() + .02; while (this.next < this.now() + .14) { this.seq(this.step, this.next - this.now()); this.step++; this.next += 60 / (this.sting ? [94,110,128][this.level] : this.duel ? [108,124,150][this.level] : this.level >= 2 ? 164 : 152) / 4; } }
  seq(i, at) {
    if (at < 0) at = 0; const s = i % 16, bar = Math.floor(i / 16), L = this.level, to = this.music; const root = [41.2, 41.2, 43.65, 38.9, 41.2, 41.2, 49, 46.25][bar % 8];
    if (this.sting) {
      // Offset stone drums and a low, slowly beating pair of quarry drones.
      if (!s) for (const f of [73.42,74.1]) this.tone('triangle',f,f*.99,.24,.14,2.6,{at,to});
      if ([0,3,8,14].includes(s) || (L && s===11)) {
        this.tone('sine',s===0 ? 166 : 127,42,.72,.003,.38,{at,to});
        this.hiss('lowpass',1310,106,.75,.32,.006,.19,{at,to});
      }
      if (s%4===2 || (L===2 && s%2)) this.hiss('bandpass',1940,620,2,.21,.002,.084,{at,to});
      return;
    }
    if (this.duel) {
      // Plucked double stops over a slow drum. Mirror the answer in phase
      // two, then fill the gaps with wind and a quicker low pulse.
      const bass = [55, 55, 49, 41.2][bar % 4];
      const degree = [12, null, null, 19, null, null, 13, null, 17, null, 24, null, null, 19, null, null][s];
      if (s === 0 || s === 10 || (L === 2 && (s === 6 || s === 13))) {
        this.tone('sine', 166, 43, .95, .003, .45, { at, to });
        this.tone('triangle', bass*2, bass*2, .32, .015, .68, { at, to });
      }
      if (degree != null) {
        const f = bass * 2 ** ((degree + 12) / 12);
        this.tone('triangle', f*1.025, f, .21, .002, .64, { at, to, rev:1 });
        if (L) this.tone('sine', f*1.5, f*1.5, .095, .022, .42, { at:at+.14, to });
      }
      if (L === 2 && s%2) this.hiss('bandpass', 3100, 800, 1.2, .19, .016, .13, { at, to });
      return;
    }
    const kick = L >= 2 ? [1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1] : L === 1 ? [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0] : [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0];
    if (kick[s]) { this.tone('sine', 150, 36, 1.05, .001, .2, { at, to }); this.hiss('highpass', 3000, 1500, .5, .16, .001, .015, { at, to }); }
    if (s === 4 || s === 12) { this.hiss('bandpass', 1900, 900, .7, .75, .001, .17, { at, to }); this.tone('triangle', 230, 130, .4, .001, .12, { at, to }); }
    if (L >= 1 ? s % 2 === 0 : s % 4 === 2) this.hiss('highpass', 8000, 7000, .7, s % 4 === 2 ? .17 : .09, .001, .04, { at, to });
    const riff = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1.0595, 1.189, 1.0595]; if (riff[s]) for (const d of [1, 1.007]) this.tone('sawtooth', root * 2 * riff[s] * d, root * 2 * riff[s] * d, .3, .003, .1, { at, to: this.shape }); if (s % 8 === 0) this.tone('sine', root, root, .55, .005, .34, { at, to });
    if (s === 0 && bar % 2 === 0) for (const m of [4, 4.03, 4.757, 5.993]) this.tone('sawtooth', root * m, root * m, L >= 1 ? .05 : .034, .25, 2.4, { at, to, rev: 1 });
    if (L >= 1) { const ld = [8, 0, 0, 9.51, 0, 0, 8.476, 0, 8, 0, 0, 7.55, 0, 0, 8, 0]; if (ld[s] && bar % 4 > 1) this.tone('square', root * ld[s], root * ld[s], .05, .004, .16, { at, to, rev: 1 }); }
    const h = this.heat || 0; if (h >= 2 && s % 2 === 1) this.hiss('highpass', 9500, 8000, .7, .07 + h * .02, .001, .03, { at, to }); if (h >= 3 && s % 4 === 2) this.tone('sine', 120, 40, .5, .001, .1, { at, to }); if (h >= 2 && s % 8 === 6) this.hiss('bandpass', 1500, 700, .8, .4, .001, .1, { at, to }); if (h >= 4) { const cl = [8, 8, 0, 9.51, 0, 8, 11.99, 0, 10.68, 0, 9.51, 0, 8, 0, 7.13, 7.55][s]; if (cl) for (const d of [1, 1.008, 2]) this.tone('sawtooth', root * cl * d, root * cl * d, .035, .004, .15, { at, to, rev: 1 }); } if (h >= 1 && s === 0) this.tone('sawtooth', root * 4, root * 4, .04 + h * .012, .01, .35, { at, to, rev: 1 });
    if (L >= 2) { const ar = [8, 9.51, 11.99, 16, 11.99, 9.51]; this.tone('sawtooth', root * ar[i % 6], root * ar[i % 6], .036, .002, .08, { at, to, rev: 1 }); if (s === 0) this.hiss('highpass', 5000, 3500, .5, .3, .001, .6, { at, to }); }
  }
}
