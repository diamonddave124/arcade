import { echoCommit, echoGaze, stepPulse } from './apex.js';
import { modifiers } from './oaths.js';
import { takePortal, prepareSwing, surgeHit, signature } from './surge.js';
import { STING, stingGap, stingHP, stepSting, stingMoves } from './sting.js';
import { BLADE, bossOf, duelGap, separateDuel, bladeReach, deflect, stepDuel, duelMultiplier, encounter, hammerHeavy, heavyPosture } from './duel.js';
import { ASPECTS, aspectOf } from './aspects.js';
import { ARENA, PLAYER as P, ATTACKS as A, BOSS as B, LEVEL, WEAPONS, TIERS, STYLE, MARKS } from './data.js';
const TAU = Math.PI * 2;
const hammerReach = 8.6;
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export class Sim {
  constructor(emit, rng = Math.random) { this.emit = emit; this.rng = rng; this.stats = { str: 0, vit: 0, foc: 0 }; this.practice = null; this.god = false; this.reset(); }

  reset(firstTime = false) {
    this.boons = null;
    this.apex = false;
    this.grace = this.practice ? 0 : this.stats.grace || 0;
    this.oaths = modifiers();
    this.incoming = 1 - this.grace / 100;
    this.boss = bossOf(this.stats.boss);
    this.duel = this.boss === BLADE;
    this.sting = this.boss === STING;
    this.eye = this.boss === B.id;
    if (this.practice && !encounter(this.boss).drills.includes(this.practice.id)) this.practice = null;
    this.aspect = aspectOf(this.stats.aspect);
    this.kit = ASPECTS[this.aspect];
    this.W = WEAPONS[this.stats.weapon] || WEAPONS.sword; this.tier = TIERS[this.stats.tier || 0]; this.style = 0; this.styleT = 0; this.styleL = 0; this.clash = null; this.lastClash = -99; this.pr = { streak: 0, hit: false };
    const maxHp = Math.round(P.hp * (1 + this.stats.vit * LEVEL.vit));
    this.time = 0; this.hitstop = 0; this.slowT = 0; this.over = null; this.running = false;
    this.p = { x: 0, z: 6.2, vx: 0, vz: 0, yaw: Math.PI, hp: maxHp, maxHp, st: P.stamina, stDelay: 0, surge: 1, flasks: P.flasks + Number(!!this.grace),
      state: 'free', t: 0, combo: 0, comboT: 0, inv: 0, swords: 0, refill: 0, guardT: 9, lastGuard: -9, od: 0, move: 0, did: false, dir: [0, 1], buf: null, bufT: 0, stepT: 0, y: 0, rip: 0, hold: 0, caught: false, get riftT() { return this.pv === 'rift' ? this.skillT : 0; }, pv: null, pvT: 0, skillT: 0, lk: null, seen: [], chainT: 0, gold: 0, lock: 0, hitAt: -9, prT: -9, clean: null }; this.wave = null; this.used = {}; this.impact = this.signature = this.lance = null; this.finCd = 0;
    this.clone = null;
    this.portals = [];
    const bossHP = (this.sting ? stingHP : B.hp) * this.tier.hp;
    this.b = { x: 0, z: -2.2, yaw: 0, hp: bossHP, maxHp: bossHP, y: 0, air: false, stag: 0, stagDelay: 0, phase: 0, state: 'idle', t: 0, gap: 0.9, queue: [], act: null, move: 0, headDown: false, headX: 0, headZ: 0, lastS: -1, n: 0, flinch: 0, delay: 0, m: {} };
    this.hand = { state: 'rest', t: 0 };
    this.handN = 0; this.soft = false;
    this.pendingStagger = false; this.lateRing = 0; this.beam = null;
    this.handQ = []; this.zones = []; this.rings = []; this.waves = []; this.delayed = [];
    this.s = { dealt: 0, damageTaken: 0, punishes: 0, parries: 0, perfects: 0, hits: 0, handParries: 0, eyeHits: 0, execs: 0, clashes: 0, top: 0, flasksUsed: 0, killer: null };
    this.lethal = null;
    this.splits = this.practice ? null : Array.from({ length: 3 }, () => ({ time: 0, hits: 0 }));
    this.bt = 0; this.rad = this.sting ? stingGap : B.body;
  }
  get tempo() { return this.practice ? this.practice.speed : B.phases[this.b.phase].tempo * this.tier.tempo; }
  get powerTime() { return this.aspect === 'weaver' ? P.overdrive.phaseTime : P.overdrive.time; }
  get bossRate() {
    // Attack, recovery and cadence share this clock. Breaks have their own duration.
    const {state,readyUntil} = this.b;
    const speed = this.time < readyUntil || state === 'stagger' || state === 'trans' ||
      state === 'finish' || state === 'dead' ? 1 : this.oaths.speed;
    if (this.slowT > 0) return .28 * speed;
    return this.aspect === 'weaver' && this.p.od > 0 && this.b.state === 'idle' ? P.phase.speed * speed : speed;
  }
  get rate() { return this.p.od > 0 ? P.overdrive.rate : 1; }
  dist() { return Math.hypot(this.p.x - this.b.x, this.p.z - this.b.z); }
  distanceBand(d = this.dist()) {
    if (d >= 10) return 'far';
    return d < (this.sting ? 5.4 : this.duel ? bladeReach.cut : A.sweep.range) ? 'close' : 'mid';
  }
  toBoss() { return Math.atan2(this.b.x - this.p.x, this.b.z - this.p.z); }

  step(dt, inp) {
    const p = this.p;
    for (const a of ['dodge', 'guard', 'light', 'heavy', 's1', 's2', 's3', 'heal', 'exec']) if (inp.press[a]) { if (a !== 'heal' && a !== 'exec') { p.clean = this.time - p.prT > P.web.clean ? { a, t: this.time } : null; p.prT = this.time; } p.buf = a; p.bufT = a === 'dodge' || a === 'guard' ? P.defBuffer : P.buffer; if (this.clash && a !== 'heal') { this.clash.v += P.clash.tap; this.emit('clashTap', { v: this.clash.v }); } }
    if (!this.running) return;
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    this.time += dt;
    if (this.splits) this.splits[this.b.phase].time += dt;
    this.stepStyle(dt);
    const bdt = dt * this.bossRate;
    if (this.slowT > 0) this.slowT -= dt;
    this.stepPlayer(dt, inp);
    this.stepBoss(bdt);
    this.stepHazards(bdt); this.stepMarks(dt);
    for (let i = this.delayed.length - 1; i >= 0; i--) { const d = this.delayed[i]; d.t -= dt; if (d.t <= 0) { this.delayed.splice(i, 1); d.f(); } }
    // walls and body collision
    const r = Math.hypot(p.x, p.z), R = ARENA.radius - 0.6; if (r > R) { p.x *= R / r; p.z *= R / r; }
    const low = this.b.state === 'stagger' || this.b.state === 'finish'; this.rad += ((this.sting ? stingGap : low ? 2.95 : B.body) - this.rad) * Math.min(1, dt * 9);
    if (this.b.headDown && p.state !== 'rift' && p.state !== 'dodge' && p.state !== 'exec') { const hx = p.x - this.b.headX, hz = p.z - this.b.headZ, hd = Math.hypot(hx, hz) || .01; if (hd < 1.65) { const m = Math.min(1.65 - hd, dt * 9); p.x += hx / hd * m; p.z += hz / hd * m; } }
    if (this.duel || this.sting) return separateDuel(this, R);
    const d = this.dist();
    if (d < this.rad && p.state !== 'rift' && !this.b.air && this.b.state !== 'dead') { const k = this.rad / (d || 1); p.x = this.b.x + (p.x - this.b.x) * k; p.z = this.b.z + (p.z - this.b.z) * k; }
  }

  // ---------- PLAYER ----------
  keep(t) {
    const p = this.p, last = this.W.combo.length - 1;
    if (p.state === 'atk') p.hold = p.combo === last ? 0 : t;
    else if ((p.comboT > 0 && p.combo !== last) || p.hold > 0) p.hold = t;
  }
  // ---------- the combo web ----------
  mark(id) {
    const p = this.p;
    p.pv = id;
    p.pvT = P.web.window;
    p.skillT = P.web.window;
  }
  linkTime(next) {
    const p = this.p;
    if (!p.pv || p.pv === next || !this.kit.pairs.has(p.pv + '>' + next)) return 0;
    if (p.pv === 'crescent') {
      if (this.aspect === 'warden' && !this.b.m.judged) return 0;
      if (this.aspect === 'breaker' && !this.wave) return 0;
      if (this.aspect === 'weaver' && !this.portals.length) return 0;
    }
    if (p.pv === 'rift' && this.aspect === 'weaver' && !this.clone) return 0;
    return next === 'light' || next === 'heavy' ? p.pvT : p.skillT;
  }
  // called when a move starts. Two different buttons in a row make a link
  link(next) {
    const p = this.p, w = P.web, a = p.pv; p.lk = null;
    if (this.linkTime(next) > 0) {
      const id = a + '>' + next, q = p.gold > 0 ? 2 : p.clean && p.clean.a === { light: 'light', heavy: 'heavy', rift: 's1', crescent: 's2' }[next] && p.clean.t - p.hitAt > w.timed[0] && p.clean.t - p.hitAt < w.timed[1] ? 1 : 0;
      const move = this.kit.moves[id];
      if (p.chainT <= 0) p.seen = [];
      p.chainT = w.chain;
      if (!p.seen.includes(id)) p.seen = [...p.seen, id].slice(-2);
      const v = move ? 0 : this.used[id] = ((this.used[id] ?? -1) + 1) % 3;
      p.lk = { id: move?.key || id, move, from: a, to: next, tier: p.seen.length, q, v,
        counter: a === 'rift' && p.caught, powered: p.od > 0,
        rushed: a === 'rift' && !p.precise && !p.clean && !q && this.aspect !== 'weaver' };
      p.gold = 0;
      this.s.links = (this.s.links || 0) + 1;
      this.emit('combo', p.lk);
    }
    this.mark(next);
    return p.lk;
  }
  connect(lk, eye) {
    this.p.hitAt = this.time;
    if (!lk || this.b.state === 'trans' || this.b.state === 'dead' || this.over) return [0, 0];
    const pair = lk.from + '>' + lk.to;
    if (!this.kit.pairs.has(pair) || this.kit.moves[pair] !== lk.move) return [0, 0];
    const w = P.web, k = (this.W.link || 1) * w.q[lk.q];
    let damage = w.dmg[lk.tier] * k, posture = w.stag[lk.tier] * k;
    if (lk.move) {
      const [extra, stag] = surgeHit(this, lk);
      damage += extra;
      posture += stag;
      this.impact = { ...lk, start: this.time, x: this.p.x, z: this.p.z, yaw: this.toBoss() };
      this.s.combos = (this.s.combos || 0) + 1;
      this.boons?.combo(damage, posture);
    } else this.brand(lk.to, lk.q);
    this.emit('comboHit', { ...lk, eye });
    if (lk.move && lk.powered && this.p.od > 0 && this.finCd <= 0) signature(this, lk);
    this.soft = true;
    return [damage, posture];
  }
  anchor(id, t) {
    this.b.m[id] = { t };
    this.emit('mark', { id, lv: 2 });
  }
  // ---------- what a combo leaves on him ----------
  brand(to, lv) {
    const M = MARKS[to], b = this.b, old = b.m[M.id]; if (b.state === 'finish') return;
    this.brandNew(M, lv, old); if (M.id === 'echo') b.m.echo.at = this.time;
  }
  // a weaker one never replaces a stronger one that is still going
  brandNew(M, lv, old) { const b = this.b, l = old ? Math.max(old.lv, lv) : lv; b.m[M.id] = { lv: l, t: old ? Math.max(old.t, M.t[lv]) : M.t[lv], max: M.t[l], k: M.k ? M.k[l] : 0, dps: M.dps ? M.dps[l] : 0, n: M.n ? Math.max(old ? old.n : 0, M.n[lv]) : 0, tick: old ? old.tick : 0.5 }; this.emit('mark', { id: M.id, lv: l, fresh: !old, up: !!old && l > old.lv }); }
  unbrand(id) { const m = this.b.m; if (!m[id]) return; delete m[id]; this.emit('markEnd', { id }); }
  clearMarks() { for (const id in this.b.m) this.unbrand(id); }
  stepMarks(dt) {
    const b = this.b, m = b.m; if (b.state === 'trans' || b.state === 'dead' || this.over) return;
    if (m.burn && (m.burn.tick -= dt) <= 0) { m.burn.tick += 0.5; this.bleed(m.burn.dps * 0.5, 'burn'); if (!b.m.burn) return; }
    for (const id in m) if ((m[id].t -= dt) <= 0) this.unbrand(id);
  }
  // damage from a mark. Only Weaver recovers Surge from echo damage
  bleed(dmg, kind) { const b = this.b; if (b.state === 'dead' || b.state === 'trans' || b.state === 'finish' || this.over) return; const floor = this.floor(), hp0 = b.hp; b.hp = Math.max(b.hp - dmg, floor * b.maxHp); if (this.practice) b.hp = Math.max(b.hp, b.maxHp * .7); this.s.dealt += hp0 - b.hp; this.s[kind] = (this.s[kind] || 0) + hp0 - b.hp; if (kind === 'echo' && this.aspect === 'weaver' && b.hp < hp0) this.addSurge(.1); this.emit('bleed', { kind, dmg }); this.turnPoint(floor); }
  floor() { const b = this.b; if (this.sting) return [.66,.33,0][b.phase]; return b.phase < 2 ? B.phases[b.phase].until : B.finisherAt; }
  turnPoint(floor) { const b = this.b; if (!this.practice && b.hp <= floor * b.maxHp + 0.01) { if (b.phase < 2) this.phaseShift(); else if (b.state !== 'finish') this.finishReady(); } }
  dropCombo() { const p = this.p; p.pv = p.lk = null; p.seen = []; p.gold = 0; p.hold = 0; p.comboT = 0; }
  odCost(c) { const p = this.p; if (p.od > 0) p.od = Math.max(0.01, p.od - c * P.overdrive.pipTime); else p.surge -= c; }
  set(s) { this.p.state = s; this.p.t = 0; this.p.did = false; }
  spend(cost, attack) {
    const p = this.p;
    if (p.od > 0) return true;
    if (this.boons) cost *= this.boons.drain;
    if (p.st < cost + (attack && !this.linkTime(attack) ? P.reserve : 0)) return false;
    p.st -= cost;
    p.stDelay = P.regenDelay;
    return true;
  }
  addSurge(n, fixed = false) { const p = this.p, was = Math.floor(p.surge); if (p.od > 0) return; p.surge = Math.min(5, p.surge + n * this.oaths.surge * (fixed ? 1 : 1 + this.stats.foc * LEVEL.foc)); if (Math.floor(p.surge) > was) this.emit('pip', { full: p.surge >= 5 }); }
  stepStyle(dt) { if (this.styleT > 0) this.styleT -= dt; else this.style = Math.max(0, this.style - STYLE.decay * dt); let l = 0; while (l < 4 && this.style >= STYLE.step[l]) l++; if (l !== this.styleL) { const up = l > this.styleL; this.styleL = l; this.s.top = Math.max(this.s.top, l); this.emit('style', { l, up }); } }
  addStyle(n) { this.style = Math.min(138, this.style + n); this.styleT = STYLE.hold; }
  canCancel(def) {
    const p = this.p, s = p.state; if (p.lock > (def ? P.web.lock - P.web.lockDef : 0)) return false;
    if (s === 'free') return true;
    if (s === 'guard') return p.guardT > 5 || p.t > 0.16;
    // Resolve the swing (including a miss) before a buffered defense or skill can replace it.
    if (s === 'atk' || s === 'heavy') return p.did;
    if (s === 'ignite') return p.t > .25;
    if (s === 'dodge') return p.t > P.dodge.dur * 0.8;
    if (s === 'cres') return p.t > P.crescent.at + 0.1;
    if (s === 'heal') return p.t < 0.3 || p.t > P.heal.at + 0.05;
    return false;
  }
  canAttack() {
    // Reserve the full actionable window while a long-range pin travels.
    if (this.lance && this.p.pv === 'crescent') return false;
    const p = this.p, s = p.state; if (p.lock > 0) return false;
    if (s === 'free') return true; if (s === 'guard') return p.guardT > 5 || p.t >= P.guard.minHold;
    if (s === 'atk') return p.t >= this.W.combo[p.combo].next; if (s === 'heavy') return p.t >= this.W.heavy.next;
    if (s === 'dodge') return p.t >= P.dodge.dur * 0.62; if (s === 'cres') return p.t > 0.42; if (s === 'rift' || s === 'rush') return p.t > 0.3;
    return false;
  }
  stepPlayer(dt, inp) {
    const p = this.p;
    // Weapons and skills can open on different frames. Only starter recovery
    // pauses the clocks, so guarding or healing can't bank a link.
    if (p.pv && (p.pvT > 0 || p.skillT > 0)) {
      const recovering = p.state === 'atk' || p.state === 'heavy' || p.state === 'dodge' ||
        this.lance || p.state === 'ward' || p.state === 'rush' || p.state === 'ignite' || p.state === 'cres' || p.state === 'rift' || p.lock > 0;
      if (!recovering || this.canAttack()) p.pvT = Math.max(0, p.pvT - dt);
      if (!recovering || this.canCancel()) p.skillT = Math.max(0, p.skillT - dt);
    }
    this.stepSkills(dt);
    if (p.lock > 0) p.lock -= dt; if (this.finCd > 0) this.finCd -= dt; p.inv = Math.max(0, p.inv - dt); p.guardT += dt; p.comboT -= dt; if (p.state !== 'dodge' && p.state !== 'guard') { p.hold -= dt; p.gold -= dt; p.chainT -= dt; } if (p.rip > 0) p.rip -= dt;
    if (p.stDelay > 0) p.stDelay -= dt; else if (p.state !== 'guard' || p.guardT > 0.5) p.st = Math.min(P.stamina, p.st + P.regen * dt * (p.state === 'guard' ? 0.4 : 1));
    if (p.state === 'dead') { p.t += dt; return; }
    const at = p.state === 'atk' || p.state === 'heavy' || p.state === 'cres' ? dt * this.rate : dt;
    p.t += at;
    if (p.bufT > 0) p.bufT -= dt; else p.buf = null;
    const mag = Math.min(1, Math.hypot(inp.mx, inp.mz));

    if (p.buf && p.state !== 'clash' && p.state !== 'exec') this.tryAction(p.buf, inp, mag);

    p.move = 0;
    switch (p.state) {
      case 'free': this.locomote(dt, inp, mag, 1); break;
      case 'guard':
        this.locomote(dt, inp, mag, 0.42); p.yaw = this.toBoss();
        if (p.t > P.guard.minHold && !inp.hold.guard) this.set('free'); break;
      case 'atk': this.stepAttack(dt, this.W.combo[p.combo], false); break;
      case 'heavy': this.stepAttack(dt, this.W.heavy, true); break;
      case 'dodge': {
        const k = p.t / P.dodge.dur, v = P.dodge.dist / P.dodge.dur * 1.75 * Math.max(0.1, 1 - k * k * 0.95) * (k < 1 ? 0.82 : 0);
        p.x += p.dir[0] * v * dt; p.z += p.dir[1] * v * dt;
        if (p.t >= P.dodge.dur) this.set('free'); break;
      }
      case 'hurt':
        p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 0.88; p.vz *= 0.88;
        if (p.t > p.hurtDur) this.set('free'); break;
      case 'heal':
        this.locomote(dt, inp, mag, 0.3);
        if (!p.did && p.t >= P.heal.at) { p.did = true; p.flasks--; this.s.flasksUsed++; p.hp = Math.min(p.maxHp, p.hp + P.flaskHeal); this.emit('heal'); }
        if (p.t >= P.heal.dur) this.set('free'); break;
      case 'ward':
        p.yaw = this.toBoss();
        if (p.t >= P.ward.time - 1e-6) {
          const d = this.dist(), step = clamp(d - 2.7, 0, 2.3);
          p.x += Math.sin(p.yaw) * step;
          p.z += Math.cos(p.yaw) * step;
          // A missed guard commits to the thrust. A rushed
          // stance needs a full recovery and ends the prior light streak.
          if (!p.precise) {
            p.comboT = p.hold = 0;
            p.lock = .36;
          }
          this.set('free');
          p.thrust = .14;
          this.emit('thrust');
          if (d <= P.ward.reach) this.firstHit(p.lk);
        }
        break;
      case 'rush':
        if (!p.did) {
          const k = Math.min(1, p.t / P.rush.time);
          const step = p.range * k * (2 - k);
          p.x = p.rx0 + Math.sin(p.yaw) * step;
          p.z = p.rz0 + Math.cos(p.yaw) * step;
          if (k >= 1 - 1e-6) {
            p.did = true;
            if (this.dist() < 4.3 && !this.b.air) {
              // Successful impact braces the recovery against a late trade.
              p.inv = Math.max(p.inv, .25);
              this.firstHit(p.lk, P.rush.stag);
            }
          }
        }
        if (p.t >= P.rift.dur) this.set('free');
        break;
      case 'rift':
        p.yaw = this.toBoss();
        if (p.t >= P.rift.dur) this.set('free');
        break;
      case 'cres':
        p.yaw = this.toBoss();
        if (!p.did && p.t >= P.crescent.at) {
          p.did = true;
          this.secondSkill(p.lk);
        }
        if (p.t >= P.crescent.dur) this.set('free'); break;
      case 'clash': { const y = this.toBoss(); p.yaw = y; const w = (this.clash ? this.clash.v - .5 : 0) * 1.2, d = 3.1 - w; p.x += (this.b.x - Math.sin(y) * d - p.x) * Math.min(1, dt * 9); p.z += (this.b.z - Math.cos(y) * d - p.z) * Math.min(1, dt * 9); break; }
      case 'exec': {
        const X = P.exec, b = this.b, by = b.yaw, fx = b.x + Math.sin(by) * 3.35, fz = b.z + Math.cos(by) * 3.35, t = p.t; p.inv = 0.6;
        if (t < X.land) { const k = Math.min(1, dt * 15); p.x += (fx - p.x) * k; p.z += (fz - p.z) * k; p.yaw += angDiff(by + Math.PI, p.yaw) * k; } else { const y = by; const v = 7 * (1 - (t - X.land) / (X.dur - X.land)); p.x += Math.sin(y) * v * dt; p.z += Math.cos(y) * v * dt; }
        const up = clamp((t - 0.68) / (X.land - 0.68), 0, 1); p.y = t < 0.24 ? Math.sin(t / 0.24 * Math.PI) * 0.6 : t < 0.68 ? 0.5 : t < X.land ? 0.5 + Math.sin(up * 2.2) * 2.9 : 0;
        while (p.cut < 3 && t >= X.cuts[p.cut]) { this.emit('execCut', { n: p.cut }); this.hitstop = 0.035; p.cut++; }
        if (!p.did && t >= X.land) { p.did = true; this.s.execs++; this.addStyle(16); this.emit('execEnd'); this.hitBoss(X.dmg, 0, 'exec', 0.16, true, 0.5); }
        if (t >= X.dur) { p.y = 0; this.set('free'); } break;
      }
      case 'ignite': if (p.t > 0.55) this.set('free'); break;
    }
  }
  locomote(dt, inp, mag, k) {
    const p = this.p;
    if (mag > 0.12) {
      const n = Math.hypot(inp.mx, inp.mz), v = P.speed * k * Math.min(1, mag * 1.15) * (p.od > 0 ? 1.15 : 1);
      const dx = inp.mx / n, dz = inp.mz / n; p.x += dx * v * dt; p.z += dz * v * dt; p.move = mag * k;
      if (p.state === 'free') p.yaw += angDiff(Math.atan2(dx, dz), p.yaw) * Math.min(1, dt * 16);
      p.mvx = dx * v; p.mvz = dz * v; p.stepT -= dt * v; if (p.stepT <= 0) { p.stepT = 1.9; this.emit('step'); }
    } else { p.mvx = p.mvz = 0; if (p.state === 'free') p.yaw += angDiff(this.toBoss(), p.yaw) * Math.min(1, dt * 10); }
  }
  tryAction(a, inp, mag) {
    const p = this.p;
    // A failed input or intervening action ends the starter.
    // Waiting in the buffer during recovery doesn't consume the attempt.
    const useBuffer = () => { p.buf = null; p.bufT = 0; };
    const endStarter = () => { useBuffer(); p.pv = null; };
    if (this.b.state === 'finish' && (a === 'light' || a === 'heavy') && this.dist() < 9 && p.state !== 'hurt') { endStarter(); this.over = 'finisher'; this.running = false;
      if (this.boons) {
        this.b.hp = 0;
        p.inv = Infinity;
      }
      this.emit('finisher'); return; }
    if (a === 'dodge') {
      if (!this.canCancel(1)) return;
      if (!this.spend(P.dodge.cost)) { endStarter(); this.emit('noStamina', { dodge: true }); return; }
      endStarter(); this.keep(P.hold.time); p.lk = null; this.mark('dodge'); const y = this.toBoss();
      if (mag > 0.2) { const n = Math.hypot(inp.mx, inp.mz); p.dir = [inp.mx / n, inp.mz / n]; } else p.dir = [-Math.sin(y), -Math.cos(y)];
      this.set('dodge'); p.pd = false; p.back = mag <= 0.2; if (!p.back) p.yaw = Math.atan2(p.dir[0], p.dir[1]); else p.yaw = y; this.emit('dodge');
    } else if (a === 'guard') {
      if (!this.canCancel(1)) return; endStarter(); this.keep(P.hold.time);
      p.win = this.time - p.lastGuard < P.guard.spamGap ? P.guard.spamParry : P.guard.parry;
      p.win *= this.oaths.timing;
      if (this.sting) p.cleanGuard = p.clean?.a === 'guard';
      p.lastGuard = this.time; p.guardT = 0; this.set('guard'); this.emit('guard');
    } else if (a === 'light') {
      if (!this.canAttack()) return;
      const kept = p.hold > 0 && p.state !== 'atk';
      const next = p.state === 'atk' || p.comboT > 0 || kept ? (p.combo + 1) % this.W.combo.length : 0;
      if (!this.spend(this.W.combo[next].cost, 'light')) { endStarter(); this.emit('noStamina'); return; }
      // A rushed armored light chain can otherwise feed endless dash / Break
      // cycles against the Eye. Keep full rewards for deliberate taps and counters.
      p.rushed = !this.duel && this.W === WEAPONS.hammer && !p.clean && p.gold <= 0;
      p.combo = next;
      if (kept) this.emit('resume', { n: next });
      p.hold = 0; useBuffer(); this.set('atk'); this.link('light'); p.yaw = this.toBoss(); this.onSwing(this.W.combo[next], false); this.emit('swing', { kind: 'light', n: p.combo, last: p.combo === this.W.combo.length - 1 });
    } else if (a === 'heavy') {
      if (!this.canAttack()) return;
      if (!this.spend(this.W.heavy.cost, 'heavy')) { endStarter(); this.emit('noStamina'); return; }
      useBuffer(); this.set('heavy'); this.link('heavy'); p.yaw = this.toBoss(); this.onSwing(this.W.heavy, true); this.emit('swing', { kind: 'heavy' });
    } else if (a === 's1') {
      if (!this.canCancel()) return; if (p.surge < 1 && p.od <= 0) { endStarter(); this.emit('noSurge'); return; } useBuffer(); this.odCost(P.rift.cost); this.keep(P.hold.time);
      const lk = this.link('rift');
      // Capture timing on the cast, before buffered follow-ups change p.clean.
      p.precise = p.prT < 0 || p.clean?.a === 's1' || !!lk?.q;
      p.yaw = this.toBoss();
      p.caught = false;
      if (this.aspect === 'warden') {
        p.rushedWard = !p.precise;
        this.set('ward');
        this.emit('ward');
      } else if (this.aspect === 'breaker') {
        p.rx0 = p.x; p.rz0 = p.z;
        p.range = clamp(this.dist() - (this.sting ? stingGap : this.duel ? duelGap : 2.1), 0, P.rush.range);
        this.set('rush');
        this.emit('rush');
      } else {
        if (lk) {
          takePortal(this, lk);
          p.x = lk.gate.x;
          p.z = lk.gate.z;
          p.yaw = this.toBoss();
        }
        const d = this.dist(), through = !!lk || d < 11, length = through ? d + (this.sting ? stingGap : 3) : 9;
        this.clone = { x: p.x, z: p.z, t: P.clone.time };
        this.anchor('clone', P.clone.time);
        this.set('rift');
        this.emit('rift');
        this.boons?.emit('onPerfectDodge','blink');
        p.x += Math.sin(p.yaw) * length;
        p.z += Math.cos(p.yaw) * length;
        p.yaw = this.toBoss();
        p.inv = Math.max(p.inv, .45);
        if (through) this.delayed.push({ t: .36, f: () => this.firstHit(lk) });
      }
    } else if (a === 's2') {
      if (!this.canCancel()) return; if (p.surge < 2 && p.od <= 0) { endStarter(); this.emit('noSurge'); return; } useBuffer(); this.odCost(P.crescent.cost); this.keep(P.hold.time); this.link('crescent');
      p.slam = this.aspect === 'breaker'; this.set('cres'); this.emit('swing', { kind: 'crescent' });
    } else if (a === 's3') {
      if (!this.canCancel()) return; if (p.od > 0) { endStarter(); return; } if (p.surge < 5) { endStarter(); this.emit('noSurge'); return; } endStarter(); p.od = this.powerTime; if (this.aspect === 'warden') p.swords = P.aegis.count; p.st = P.stamina; p.inv = Math.max(p.inv, 0.6); this.set('ignite'); this.mark('overdrive'); this.emit('overdrive');
    } else if (a === 'exec') {
      if (this.b.state !== 'stagger' || this.b.execd || this.dist() > P.exec.range || p.state === 'hurt') return; endStarter(); this.b.execd = true; p.cut = 0; this.set('exec'); this.emit('exec');
    } else if (a === 'heal') {
      if (p.state !== 'free' && p.state !== 'guard') return; endStarter(); if (p.flasks <= 0) { this.emit('noFlask'); return; } this.set('heal'); this.emit('drink');
    }
  }
  // Aspect skills share the old link roles. Only the primary contact
  // resolves a link, never a companion, extra volley or afterimage.
  stepSkills(dt) {
    const p = this.p;
    if (p.thrust > 0) p.thrust -= dt;
    if (this.impact && this.time - this.impact.start > .55) this.impact = null;
    if (this.signature && this.time - this.signature.start > 1) this.signature = null;
    if (this.wave && (this.wave.t -= dt) <= 0) this.wave = null;
    if (this.clone && (this.clone.t -= dt) <= 0) this.clone = null;
    for (let i = this.portals.length - 1; i >= 0; i--) {
      const gate = this.portals[i];
      gate.t -= dt;
      if (gate.t <= 0) { this.portals.splice(i, 1); if (!this.portals.length) this.unbrand('portal'); }
      else if (gate.n < 3 && P.sigil.time - gate.t >= P.sigil.first + gate.n * P.sigil.beat) {
        const first = gate.n++ === 0;
        this.emit('volley', gate);
        this.projectile('volley', gate, .18, () => {
          if (first) this.secondHit(null, false, 3);
          else if (!this.over && !['trans','finish','dead'].includes(this.b.state)) {
            this.boons?.emit('onSigilHit');
            this.bleed(P.crescent.dmg / 3, 'volley');
          }
        });
      }
    }
    if (p.od <= 0) return;
    p.od = Math.max(0, p.od - dt);
    p.surge = 5 * p.od / this.powerTime;
    if (!p.od) {
      p.swords = p.refill = 0;
      this.emit('odEnd');
    } else if (this.aspect === 'warden' && p.swords < P.aegis.count && (p.refill -= dt) <= 0) {
      p.swords++;
      p.refill = P.aegis.refill;
    }
  }
  firstHit(lk, stag = P.rift.stag, counter = false) {
    if (this.over || this.b.state === 'trans' || (!counter && this.b.air)) return;
    if (!counter && this.duel && deflect(this, P.rift, lk)) return;
    const e = this.connect(lk);
    this.emit('riftCut', { lk });
    const rush = this.aspect === 'breaker';
    const rushedHammer = this.W === WEAPONS.hammer && !this.p.precise && this.aspect !== 'weaver';
    const damage = rush ? P.rush.dmg : this.aspect === 'warden' && this.p.precise && counter ? 106 : P.rift.dmg;
    if (rush) this.boons?.emit('onHeavyHit','charge');
    this.hitBoss(damage * (rushedHammer ? .4 : 1) + e[0], stag + e[1], 'rift', .09);
  }
  projectile(shot, origin, duration, f) {
    this.delayed.push({ shot, x: origin.x, z: origin.z, y: origin.y, duration, t: duration, f });
  }
  launchSword() {
    const p = this.p;
    if (!p.swords) return;
    if (p.swords === P.aegis.count) p.refill = P.aegis.refill;
    const a = this.time * 3 + --p.swords * TAU / P.aegis.count;
    const origin = { x: p.x + Math.sin(a) * 1.25, z: p.z + Math.cos(a) * 1.25, y: 1.7 };
    this.emit('swordLaunch');
    this.projectile('sword', origin, .22, () => {
      this.bleed(P.aegis.dmg, 'sword');
      this.emit('swordHit');
    });
  }
  judgment() {
    if (!this.b.m.judged) return 0;
    this.unbrand('judged');
    this.emit('judgment');
    return P.ward.bonus;
  }
  secondSkill(lk) {
    const cross = !!lk;
    const { p, b } = this;
    const origin = { x: p.x, z: p.z, yaw: p.yaw };
    if (this.aspect === 'warden') {
      const x = b.x, z = b.z;
      this.emit('lance');
      const shot = { ...origin, shot: 'lance', duration: Math.max(.09, this.dist() / 38), x1: x, z1: z };
      this.lance = shot;
      shot.t = shot.duration;
      shot.f = () => {
        if (this.lance !== shot) return;
        this.lance = null;
        if (Math.hypot(b.x - x, b.z - z) > this.rad + (lk ? 2 : .7) || !this.secondHit(lk, cross)) return;
        this.anchor('judged', P.ward.judged);
      };
      this.delayed.push(shot);
    } else if (this.aspect === 'breaker') {
      this.wave = { ...origin, cx: b.x, cz: b.z, length: Math.min(12, this.dist() + 1), t: P.links.wave, cross };
      this.anchor('magma', P.links.wave);
      this.emit('quake', this.wave);
      if (this.dist() <= 12) this.secondHit(lk, cross);
    } else {
      const gate = { ...origin, x: p.x + 1.45 * Math.cos(p.yaw), z: p.z - 1.45 * Math.sin(p.yaw),
        y: 2.1, t: P.sigil.time, n: 0 };
      this.portals.push(gate);
      this.anchor('portal', gate.t);
      this.emit('sigil', gate);
      this.set('free');
    }
  }
  secondHit(lk, cross, count = 1) {
    const c = cross ? P.cross : P.crescent;
    if (this.over || this.b.air || this.b.state === 'trans' || (this.duel && deflect(this, c, lk))) return false;
    const e = this.connect(lk);
    if (this.boons) {
      if (this.aspect === 'breaker') this.boons.emit('onHeavyHit','quake');
      else this.boons.emit(this.aspect === 'warden' ? 'onLanceHit' : 'onSigilHit');
    }
    this.hitBoss(c.dmg / count + e[0], c.stag + e[1], cross ? 'cross' : 'crescent', cross ? .13 : .1);
    return !this.over && this.b.state !== 'trans' && this.b.state !== 'finish';
  }
  onSwing(move, heavy) {
    // An automatic parry always opens the counter beat. After a rushed
    // WARD, take a clean swing to earn the full riposte multiplier.
    if (this.p.clean || this.p.gold > 0) this.p.rushedWard = false;
    if (this.p.rushedWard) this.p.rip = 0;
    prepareSwing(this, heavy);
    if (heavy && !(this.p.lk?.move && this.p.od && this.finCd <= 0)) this.launchSword();
    if (this.clone) {
      const anchor = this.clone;
      this.clone = null;
      this.unbrand('clone');
      this.projectile('mirror', anchor, P.clone.delay, () => {
        this.emit('mirror', { ...anchor, heavy });
        this.bleed(move.dmg * .65, 'mirror');
      });
    }
  }
  phaseEchoes(dmg) {
    const { x, z, yaw } = this.p;
    for (let i = 1; i <= 3; i++) {
      const echo = { x, z, yaw, i };
      this.delayed.push({ t: i * P.phase.beat, echoImage: echo, f: () => {
        this.emit('phaseEcho', echo);
        this.bleed(dmg * .09, 'phaseEcho');
      } });
    }
  }
  stepAttack(dt, m, heavy) {
    const p = this.p, y = this.toBoss(), d = this.dist();
    const name = p.lk?.move?.name;
    const charge = name === 'Ruin' || name === 'Battering Ram';
    const momentum = charge ? 2.4 : name === 'Riposte' ? 1.1 : 0;
    if (p.t < m.hit) { p.yaw += angDiff(y, p.yaw) * Math.min(1, dt * 25); const gap = d - Math.max(this.duel ? duelGap : 2.1, this.rad + .15); if (gap > 0 && d < 8.5 + momentum) { const v = Math.min((m.lunge + momentum) / m.hit * this.rate, gap / Math.max(dt, m.hit - p.t + dt)); p.x += Math.sin(y) * v * dt; p.z += Math.cos(y) * v * dt; } }
    if (!p.did && p.t >= m.hit) {
      p.did = true;
      if (p.od > 0 && this.aspect === 'breaker') {
        this.emit('tremor');
        if (d < 5.5 && !this.b.air) this.addStag(heavy ? 8 : 3,heavy || p.lk ? 0 : null);
      }
      const eyeD = this.sting && this.b.headDown ? Math.max(0,d-1.1) : this.b.headDown ? Math.hypot(p.x - this.b.headX, p.z - this.b.headZ) : 99;
      const ranged = name === 'Judgement' || name === 'Thread Barrage' || name === 'Collapse' ||
        (name === 'Cataclysm' && d <= 12);
      const reach = this.W.reach + (this.rad > 2 ? .6 : 0) + (heavy ? .5 : 0) +
        (this.W === WEAPONS.sword && p.lk ? .65 : 0);
      if ((!this.b.air && (d < reach || ranged)) || eyeD < 3.1) {
        if (this.duel && deflect(this, m, p.lk, heavy || p.combo === this.W.combo.length - 1)) {
          p.lk = null;
          return;
        }
        const lk = p.lk, e = this.connect(lk); p.lk = null;
        const kind = heavy ? 'heavy' : p.combo === this.W.combo.length - 1 ? 'finish' : 'light';
        // Reserve the old charged swing's damage per second for actual openings.
        const punish = heavy && (eyeD < 3.1 || this.b.state === 'stagger');
        const bonus = heavy ? this.judgment() : 0;
        // A flurry out of a rushed stance cannot immediately fund another
        // automatic parry. A clean swing, parry or perfect dodge restores it.
        const gain = !heavy && p.rushed && eyeD >= 3.1 && this.b.state !== 'stagger' ? .25 : 1;
        // Two rushed presses through armor or automatic guard must not
        // refill the same skill and chain free posture breaks. A clean
        // starter, deliberate follow-up or perfect defense keeps full force.
        const force = lk?.rushed ? .25 : 1;
        const cleave = this.W === WEAPONS.sword && p.rip > 0 && p.clean;
        this.hitBoss((punish ? m.punish : m.dmg) + e[0] * force,
          (m.stag * gain + e[1]) * force + bonus + (cleave ? 4 : 0),
          kind, m.stop, eyeD < 3.1, p.rushedWard || lk?.rushed ? 0 : m.surge * gain, punish);

      } else this.emit('whiff');
    }
    if (p.t >= m.dur) { p.comboT = heavy ? 0 : 0.22; this.set('free'); if (p.combo === this.W.combo.length - 1) p.comboT = 0; }
  }
  takeDamage(dmg) {
    const p = this.p;
    dmg *= this.incoming;
    this.s.damageTaken += Math.min(dmg, p.hp - (this.practice ? 1 : 0));
    p.hp -= dmg;
    if (p.hp > 0 && p.hp <= .25*p.maxHp) this.boons?.emit('lowHP');
  }
  // Returns what happened when something strikes the player.
  strike(id, dmg, sx, sz, parry, string = null) {
    const p = this.p; dmg *= B.damageScale * this.tier.dmg * (p.od > 0 ? P.overdrive.taken : 1);
    if (p.state === 'dead' || !this.running) return 'none';
    if (p.state === 'dodge' && p.t < P.dodge.inv) {
      if (p.t < P.dodge.perfect * this.oaths.timing && !p.pd) { p.pd = true; p.rushedWard = false; p.gold = P.web.gold; this.s.perfects++; this.slowT = P.perfect.slow; this.addSurge(P.perfect.surge); this.addStyle(20); this.addStag(P.perfect.stag); p.st = Math.min(P.stamina, p.st + 18); this.boons?.emit('onPerfectDodge'); this.emit('perfect'); this.launchSword(); }
      return 'dodged';
    }
    const ward = p.state === 'ward';
    if (p.inv > 0) return 'none';
    if (ward || (p.state === 'guard' && parry)) {
      if (ward || p.guardT <= p.win) {
        // Spending a pip on an automatic counter can't fund the next stance.
        if (ward) {
          const lk = p.lk;
          this.emit('counterBurst');
          this.delayed.push({ t: .05, f: () => this.firstHit(lk, 0, true) });
        } else this.addSurge(P.parry.surge);
        if (this.sting) p.cleanRiposte = !ward && p.cleanGuard;
        const precise = !ward || p.precise;
        this.s.parries++;
        this.hitstop = P.parry.stop;
        this.addStyle(precise ? 22 : 8);
        // Match the rushed hammer thrust's reduced force on an automatic
        // WARD catch. Manual parries and deliberate counters retain full posture.
        const brace = !precise && this.W === WEAPONS.hammer ? .4 : 1;
        this.addStag(P.parry.stag * brace + this.judgment());
        p.st = Math.min(P.stamina, p.st + 25);
        p.inv = .25;
        p.guardT = 9;
        p.lastGuard = -9;
        this.set('guard');
        p.t = .1;
        if (this.b.act && id !== 'hand') this.b.act.reel = P.parry.reel;
        p.rip = P.parry.ripTime;
        p.rushedWard = !precise;
        if (precise) p.gold = P.web.gold;
        p.caught = ward;
        this.mark(ward ? 'rift' : 'parry');
        if (p.hold > 0) p.hold = P.hold.parry;
        const heal = (precise ? P.parry.heal : 0) + Number(this.aspect === 'warden');
        p.hp = Math.min(p.maxHp, p.hp + heal);
        this.boons?.emit('onParry',ward ? 'ward' : null);
        this.emit('parry', { id, x: sx, z: sz });
        this.launchSword();
        return 'parried'; }
      if (!p.od) p.st -= dmg * P.guard.staminaPerDmg * (this.boons?.drain ?? 1);
      p.stDelay = 0.6; this.takeDamage(dmg * P.guard.chip); this.s.killer = id;
      if (p.st <= 0) { p.st = 0; this.hurt(sx, sz, 0.85, 5); this.emit('guardBreak'); } else { this.hitstop = 0.05; this.emit('block', { x: sx, z: sz }); }
      this.checkDeath(id, string); return 'blocked';
    }
    const armor = (p.state === 'rush' || (p.state === 'atk' && p.lk?.move?.name === 'Battering Ram')) && !p.did ? P.rush.armor : p.od > 0 && this.aspect === 'breaker' ? .2 :
      this.W.armor && (p.state === 'atk' || p.state === 'heavy') ? this.W.armor : 0;
    if (armor) dmg *= 1 - armor; if (!this.god) this.takeDamage(dmg); this.style = Math.max(0, this.style - STYLE.hurt); this.pr.hit = true; if (this.practice) p.hp = Math.max(p.hp, 1); this.s.hits++;
    if (this.splits) this.splits[this.b.phase].hits++;
    this.s.killer = id; this.hitstop = 0.09; if (!armor) this.hurt(sx, sz, 0.42, 9); p.inv = Math.max(p.inv,0.85); this.emit('hurt', { id, dmg, x: sx, z: sz, armor }); this.checkDeath(id, string); return 'hit';
  }
  hurt(sx, sz, dur, v) { const p = this.p; let dx = p.x - sx, dz = p.z - sz, n = Math.hypot(dx, dz) || 1; p.vx = dx / n * v; p.vz = dz / n * v; p.hurtDur = dur; this.dropCombo(); this.set('hurt'); p.y = 0; }
  checkDeath(id, string) {
    const p = this.p;
    if (this.practice) p.hp = Math.max(1, p.hp);
    if (p.hp > 0) return;
    this.lethal = { id, string };
    p.hp = 0;
    this.set('dead');
    this.over = 'death';
    this.emit('death', { id });
  }

  // ---------- BOSS ----------
  addStag(n, depth = 0) {
    const b = this.b;
    if (b.state === 'stagger' || b.state === 'finish' || b.state === 'trans' || b.state === 'dead') return;
    b.stag = Math.min(B.stagger, b.stag + n);
    b.stagDelay = 5;
    if (b.stag >= B.stagger && !this.pendingStagger) {
      this.pendingStagger = true;
      // Keep the originating depth until stepBoss consumes the break. Raw Attack is ineligible.
      if (this.boons) this.boons.breakDepth = depth;
    }
  }
  hitBoss(dmg, stag, kind, stop, eye = false, surge = 0, punish = false) {
    const b = this.b, p = this.p; if (b.state === 'dead' || this.over) { this.soft = false; return; }
    if (b.state === 'trans') { this.emit('immune'); return; }
    if (b.act?.pulse && (kind === 'rift' || kind === 'crescent' || kind === 'cross')) {
      b.act.pulse = null;
      // A Surge interrupt following a deflect also breaks posture.
      if (p.rip > 0) this.addStag(B.stagger);
      this.emit('interruptPulse');
    }
    if (kind === 'heavy') this.boons?.emit('onHeavyHit');
    if (kind === 'fin') this.boons?.emit('onFinisher');
    if (this.duel && kind === 'heavy' && this.stats.weapon === 'hammer') dmg *= hammerHeavy[this.aspect];
    dmg *= (1 + this.stats.str * LEVEL.str) * (p.od > 0 ? P.overdrive.dmg : 1) * STYLE.dmg[this.styleL]; if (kind !== 'hand') this.addStyle(kind === 'light' ? .8 * 13 / this.W.combo[0].dmg + .5 : 2);
    let rip = false; if (p.rip > 0 && ['light', 'finish', 'heavy'].includes(kind)) { rip = true; p.rip = 0; dmg *= P.parry.riposte; stop = Math.max(stop || 0, 0.09); }
    if (this.sting) {
      // Committed attacks brace the plates. Counters bypass them, and the
      // slower weapons get more force per opening between the claws.
      if (punish || rip) dmg *= this.W === WEAPONS.hammer ? 1.7 : this.W === WEAPONS.sword ? 1.4 : 1;
      else if (b.act && !b.act.done && p.gold <= 0) {
        dmg *= .62;
        stag *= .52;
      }
      // The quicker checks leave fewer slow swings. Let a deliberate
      // counter crack the shell for kits without Breaker's Heavy finisher.
      if ((rip || punish) && this.aspect !== 'breaker' && this.W !== WEAPONS.blades) dmg *= 1.25;
      // Blunt weapon contacts splinter the shell. Keep skill damage shared.
      if (this.W === WEAPONS.hammer && ['light','finish','heavy'].includes(kind)) {
        // Repeated armored taps glance off closed plates. Keep full force
        // on counters, exposed targets, charged swings and timed inputs.
        const glance = kind !== 'heavy' && p.rushed && !rip && !eye && b.state !== 'stagger';
        dmg *= glance ? .6 : 1.5;
        if (kind === 'heavy' && (punish || rip || !b.act || b.act.done)) stag *= 1.8;
      }
      // Only the blink still lands a through-cut. WARD already receives
      // parry posture and must not also collect the old dash bonus.
      if (this.aspect !== 'breaker' && this.W === WEAPONS.hammer) {
        if (kind === 'rift' && this.aspect === 'weaver') stag += 12;
        if (rip && p.cleanRiposte) dmg *= 1.8;
      }
      if (punish || kind === 'heavy' && this.impact?.start === this.time && this.impact.move.name === 'Cataclysm') b.cracks = Math.min(3,(b.cracks || 0)+1);
    }
    if (this.duel) {
      dmg *= duelMultiplier(this, punish, rip);
      if (kind === 'heavy') stag *= heavyPosture(this, punish, rip);
      else if (b.guardUntil > this.time) stag *= .35;
    }
    if (b.state === 'stagger') dmg *= B.staggerMul; else if (eye) dmg *= B.eyeMul;
    if (eye || b.state === 'stagger') { this.s.eyeHits++; eye = true; }
    if (b.m.crack) dmg *= 1 + b.m.crack.k;
    const floor = this.floor(), hp0 = b.hp;
    b.hp = Math.max(b.hp - dmg, floor * b.maxHp); if (this.practice) b.hp = Math.max(b.hp, b.maxHp * .7); this.s.dealt += hp0 - b.hp;
    if (stop) this.hitstop = stop; if (surge) this.addSurge(surge); this.addStag(stag,!this.soft && (kind === 'light' || kind === 'finish') ? null : 0); b.flinch = 1;
    if (p.od > 0 && this.aspect === 'weaver' && ['light', 'finish', 'heavy'].includes(kind))
      this.phaseEchoes(dmg);
    if (punish && hp0 > b.hp) this.s.punishes++;
    this.emit('hit', { kind, eye, dmg, rip, punish, soft: this.soft }); this.soft = false;
    { const e = b.m.echo; if (e && kind !== 'fin' && e.at !== this.time) { e.n--; const d = dmg * e.k; this.delayed.push({ echo: true, t: MARKS.rift.wait, f: () => this.bleed(d, 'echo') }); if (e.n <= 0) this.unbrand('echo'); } }
    this.turnPoint(floor);
  }
  clearActs() {
    const b = this.b;
    // A delayed hit can interrupt Grinding Arm during the clash itself.
    // Release its input capture before entering a transition or END IT.
    if (this.clash) {
      this.clash = null;
      if (this.p.state === 'clash') this.set('free');
    }
    if (this.duel) b.pressure = b.rear = 0;
    b.act = null; b.y = 0; b.air = false; this.beam = null; this.lateRing = 0;
    b.queue = []; this.handQ = []; b.headDown = false; this.waves = []; this.zones = []; this.rings = [];
    if (this.hand.state !== 'rest' && this.hand.state !== 'return') {
      this.hand.state = 'return'; this.hand.t = 0; this.emit('handReturn');
    }
    this.emit('clear');
  }
  phaseShift() {
    const b = this.b, p = this.p; this.clearActs(); this.clearMarks(); this.dropCombo(); this.impact = this.signature = this.lance = this.wave = this.clone = null; this.portals.length = 0; this.pendingStagger = false; b.phase++; if (!this.eye) b.n = 0; b.state = 'trans'; b.t = 0; b.dur = b.phase === 2 ? 3.4 : 2.3; b.stag = 0;
    const y = this.toBoss(); if (this.dist() < 6 && p.state !== 'dodge') { p.vx = -Math.sin(y) * 13; p.vz = -Math.cos(y) * 13; p.hurtDur = 0.45; this.set('hurt'); } p.inv = b.dur;
    if (!this.boons) p.flasks = Math.min(P.flasks + Number(!!this.grace), p.flasks + P.phaseFlask);
    this.emit('phase', { n: b.phase });
  }
  finishReady() { const b = this.b; this.clearActs(); this.clearMarks(); b.state = 'finish'; b.t = 0; b.stag = B.stagger; this.emit('finishReady'); }
  stepBoss(dt) {
    const b = this.b, p = this.p; if (!(b.state === 'stagger' && p.state === 'exec')) b.t += dt; this.bt += dt;
    b.flinch = Math.max(0, b.flinch - dt * 5); b.move = 0;
    if (b.stagDelay > 0) b.stagDelay -= dt; else if (b.state !== 'stagger' && b.state !== 'finish') b.stag = Math.max(0, b.stag - dt * 3);
    if (b.state === 'dead' || b.state === 'finish') return;
    if (b.state === 'clash') { this.stepClash(dt); return; }
    if (this.pendingStagger) {
      this.pendingStagger = false; this.clearActs(); b.state = 'stagger'; b.t = 0; b.execd = false;
      if (this.aspect === 'breaker') this.addSurge(.3);
      this.s.breaks = (this.s.breaks || 0) + 1;
      this.boons?.emit('onPostureBreak',null,this.boons.breakDepth);
      this.emit('stagger');
    }
    const staggerTime = B.staggerTime * this.oaths.stagger;
    if (b.state === 'stagger') { b.stag = B.stagger * Math.max(0, 1 - b.t / staggerTime); if (b.t >= staggerTime) { b.state = 'idle'; b.t = 0; b.gap = 0.7; b.stag = 0; this.emit('staggerEnd'); } this.stepHand(dt); return; }
    if (b.state === 'trans') { if (b.t >= b.dur) { b.state = 'idle'; b.t = 0; b.gap = 0.8; b.fresh = 2; this.emit('phaseGo', { n: b.phase }); } this.stepHand(dt); return; }
    if (p.state === 'dead') { this.stepHand(dt); return; }
    // Keep the player clock live, but suppress even proximity/rear counters.
    if (this.time < b.readyUntil) return;
    if (b.act?.pulse) stepPulse(this,b.act,dt);
    if (this.sting) return stepSting(this, dt);
    if (this.duel) return stepDuel(this, dt);
    if (this.lateRing > 0) { this.lateRing -= dt; if (this.lateRing <= 0) { const r = { x: b.x, z: b.z, r: 1.2, n: 0, id: 'leap' }; this.rings.push(r); this.emit('ring', r); } }
    // Let paired Hands follow the echo instead of striking through it.
    const echo = this.apex && b.phase > 0 && echoCommit(b.act?.id ?? b.queue[0]);
    if (!echo || this.hand.state !== 'rest') this.stepHand(dt);
    if (echo && (this.hand.state === 'aim' || this.hand.state === 'stab')) return;
    if (b.act) {
      const c = b.act, stage = c.stage;
      this.stepAct(dt);
      if (echo && b.act === c && c.stage !== stage && !this.over) echoGaze(this,c);
    }
    else if (b.queue.length) this.startAct(b.queue.shift());
    else {
      this.turn(dt, 3.2); const d = this.dist();
      if (d > 5.2) this.walk(dt, B.walk * (this.distanceBand(d) === 'far' ? (this.practice ? 1.7 : 2.4) : 1) / this.tempo);
      b.gap -= dt; if (b.gap <= 0 && !this.handQ.length && (this.hand.state === 'rest' || b.phase > 0)) this.pick();
    }
  }
  turn(dt, k) { const y = Math.atan2(this.p.x - this.b.x, this.p.z - this.b.z); this.b.yaw += clamp(angDiff(y, this.b.yaw), -k * dt, k * dt); }
  walk(dt, v) { const b = this.b, y = Math.atan2(this.p.x - b.x, this.p.z - b.z); b.x += Math.sin(y) * v * dt; b.z += Math.cos(y) * v * dt; const r = Math.hypot(b.x, b.z); if (r > 11) { b.x *= 11 / r; b.z *= 11 / r; } b.move = 1; }
  pick() {
    const b = this.b, ph = B.phases[b.phase], band = this.distanceBand();
    const base = !this.practice && !this.stats.tier;
    const blades = base && this.stats.weapon === 'blades';
    let s;
    if (this.practice) { if (b.n) { this.pr.streak = this.pr.hit ? 0 : this.pr.streak + 1; this.emit('drill', { streak: this.pr.streak }); } this.pr.hit = false; const id = this.practice.id; s = id === 'hand' ? { b: [], h: [0] } : { b: [id] }; }
    else if (this.apex && b.phase && band === 'far' && b.lastFar !== 'beam') {
      b.lastFar = 'beam';
      s = {b:['beam']};
    }
    else if (band === 'far') {
      // Keep Falling Eye exclusive to the higher tiers. Both ground attacks
      // target the hunter even across the full diameter of the arena.
      const moves = this.tier.add ? ['erupt', 'lightning', 'leap'] : ['erupt', 'lightning'];
      const choices = moves.filter(id => id !== b.lastFar);
      b.lastFar = choices[Math.floor(this.rng() * choices.length)];
      s = { b: [b.lastFar] };
    }
    else if (band === 'mid') {
      s = { b: [this.rng() < .6 ? 'hammer' : 'erupt'] };
    }
    else if (b.phase === 0 && b.n < B.opening.length) s = B.opening[b.n];
    else if (b.fresh > 0 && ph.intro) s = ph.intro[2 - b.fresh--];
    else {
      const pool = this.tier.add ? ph.strings.concat(this.tier.add[b.phase]) : ph.strings;
      // Fast blade chains get more pressure from the existing paired Hand strings.
      const weights = pool.map((move, i) => {
        if (i === b.lastS || (move.cool && this.bt - this.lastClash < move.cool) ||
            (move.below && b.hp / b.maxHp > move.below)) return 0;
        return blades && move.h && move.b.length ? move.w * 2 : move.w;
      });
      let roll = this.rng() * weights.reduce((sum, w) => sum + w, 0);
      b.lastS = weights.findIndex(w => (roll -= w) < 0);
      // A rounded upper endpoint can miss the final interval. Skip
      // trailing zeroes (cooldown, HP gate or repeat) without rerolling.
      if (b.lastS < 0) {
        b.lastS = weights.length - 1;
        while (b.lastS > 0 && !weights[b.lastS]) b.lastS--;
      }
      s = pool[b.lastS];
    }
    b.n++;
    b.queue = s.b.slice();
    b.delay = s.delay || 0;
    this.handQ = (s.h || []).map(t => this.bt + t);
    b.gap = this.practice ? 1 : (ph.gap[0] + this.rng() * (ph.gap[1] - ph.gap[0])) * this.tier.gap;
    if (!b.queue.length) b.gap += 2.4;
    // Tune only the neutral pause. Warden's hammer has long committed
    // swings and relies on defensive starters for its Heavy links.
    if (blades) b.gap *= .62;
    if (base && this.stats.weapon === 'hammer' && this.aspect === 'warden') b.gap += .25;
  }
  tellOf(id) { return Math.max(id === 'erupt' ? 0.35 : 0.55, A[id].tell * this.tempo); }
  startAct(id) {
    const b = this.b, a = A[id], last = !b.queue.length; const lag = b.m.slow && A[id].slow ? b.m.slow.k : 1; if (lag > 1) { this.unbrand('slow'); this.emit('late', { id }); } const act = b.act = { id, t: 0, pose: id === 'lie' ? 'sweep' : id, tell: this.tellOf(id) * lag + (id === 'sweep' ? b.delay : 0), last, stage: 0, side: 1, prev: 0 };
    if (id === 'sweep' || id === 'lie' || id === 'beam') act.side = (b.sw = -(b.sw || -1)); b.delay = 0;
    act.impact = this.bt + act.tell; this.emit('tell', { id, parry: a.parry || id === 'lie', dur: act.tell }); if (id === 'lie') act.flip = Math.min(act.tell * .5, act.tell - .42); if (id === 'clash') this.lastClash = this.bt;
  }
  endAct() {
    const b = this.b, next = b.queue[0];
    if (b.act?.pulse) return;
    // Decide at the chain boundary, after recovery. Keep the rolled neutral
    // gap, independent Hand clock and any already telegraphed hazards.
    if (next && !this.practice) {
      const reach = this.sting ? stingMoves[next].range : this.duel ? bladeReach[next] : next === 'hammer' ? hammerReach + A.hammer.radius : A[next].range;
      if (reach != null && this.dist() >= reach) b.queue.length = 0;
    }
    b.act = null; b.headDown = false; b.y = 0; b.air = false; this.beam = null;
    this.emit('actEnd');
  }
  stepAct(dt) {
    const b = this.b, p = this.p, c = b.act, a = A[c.id], ph = B.phases[b.phase]; if (c.reel > 0 && c.stage >= 3) { c.reel -= dt; return; } c.t += dt; const t = c.t;
    if (c.pose === 'sweep') {
      if (c.flip && t >= c.flip && !c.lied) { c.lied = true; this.emit('flip', { dur: c.tell - t }); }
      if (t < c.tell - 0.2) { this.turn(dt, 5); if (this.dist() > a.reach) this.walk(dt, 6.5); }
      if (c.stage === 0 && t >= c.tell - 0.3) { c.stage = 1; if (!c.flip) this.emit('glint', { x: b.x, z: b.z }); }
      if (c.stage === 1 && t >= c.tell) { c.stage = 2; c.prev = -c.side * a.arc; this.emit('sweepGo', { side: c.side }); }
      if (c.stage === 2) {
        const k = clamp((t - c.tell) / a.active, 0, 1), cur = -c.side * a.arc + c.side * 2 * a.arc * k, rel = angDiff(Math.atan2(p.x - b.x, p.z - b.z), b.yaw);
        if (!c.done && this.dist() < a.range && (rel - c.prev) * c.side >= -0.02 && (cur - rel) * c.side >= 0) { c.done = true; this.strike(c.id, a.dmg, b.x, b.z, a.parry); }
        c.prev = cur; if (k >= 1) c.stage = 3;
      }
      if (b.act === c && t >= c.tell + a.active + (c.last ? a.rec * this.tempo : a.chain)) this.endAct();
    } else if (c.id === 'clash') {
      if (t < c.tell - 0.2) { this.turn(dt, 5); if (this.dist() > a.reach) this.walk(dt, 6.5); }
      if (c.stage === 0 && t >= c.tell - 0.43) { c.stage = 1; this.emit('glint', { x: b.x, z: b.z }); }
      if (c.stage === 1 && t >= c.tell) { c.stage = 2; const rel = Math.abs(angDiff(Math.atan2(p.x - b.x, p.z - b.z), b.yaw)); let r = 'none'; if (this.dist() < a.range && rel < 1.1) r = this.strike('clash', a.dmg, b.x, b.z, true); this.emit('clashHit', { r }); if (r === 'parried') { this.beginClash(); return; } }
      if (b.act === c && t >= c.tell + (c.last ? a.rec * this.tempo : a.chain)) this.endAct();
    } else if (c.id === 'beam') {
      if (t < c.tell - 0.25) this.turn(dt, 4);
      if (c.stage === 0 && t >= c.tell) { c.stage = 2; c.prev = -c.side * a.arc; this.beam = { rel: c.prev }; this.emit('beamGo'); }
      if (c.stage === 2) { const k = clamp((t - c.tell) / (a.active * (.55 + .45 * this.tempo)), 0, 1), cur = -c.side * a.arc + c.side * 2 * a.arc * k, rel = angDiff(Math.atan2(p.x - b.x, p.z - b.z), b.yaw); this.beam.rel = cur; if (!c.done && (rel - c.prev) * c.side >= -0.02 && (cur - rel) * c.side >= 0) { c.done = true; this.strike('beam', a.dmg, b.x, b.z, false); if (b.act !== c) return; } c.prev = cur; if (k >= 1) { c.stage = 3; c.end = t; this.beam = null; this.emit('beamEnd'); } }
      if (c.stage === 3) { if (c.last && t > c.end + 0.2 && t < c.end + a.rec - 0.35) { if (!b.headDown) { b.headDown = true; b.headX = b.x + Math.sin(b.yaw) * 3; b.headZ = b.z + Math.cos(b.yaw) * 3; this.emit('daze'); } } else b.headDown = false; if (t >= c.end + (c.last ? a.rec : a.chain)) this.endAct(); }
    } else if (c.id === 'leap') {
      const u = c.tell * .32; if (t < u) this.turn(dt, 4); else if (t < c.tell) { b.air = true; const k = (t - u) / (c.tell - u); b.y = 13 * Math.sin(Math.min(1, k * 1.0) * Math.PI) ** .7; if (c.stage === 0) { c.stage = 1; this.emit('leapUp'); c.zone = { x: p.x, z: p.z, r: a.radius }; } if (t < c.tell - a.lock) { c.zone.x = p.x; c.zone.z = p.z; } if (!c.warned && t >= c.tell - 0.85) { c.warned = true; this.emit('zone', { kind: 'slam', z: c.zone, warn: 0.85, follow: true }); } const q = Math.min(1, dt * 7); b.x += (c.zone.x - b.x) * q; b.z += (c.zone.z - b.z) * q; }
      if (c.stage === 1 && t >= c.tell) { c.stage = 2; b.y = 0; b.air = false; b.x = c.zone.x; b.z = c.zone.z; this.emit('leapLand', { x: b.x, z: b.z }); if (Math.hypot(p.x - b.x, p.z - b.z) < a.radius) this.strike('leap', a.dmg, b.x, b.z, false); if (b.act !== c) return; this.lateRing = 0.3; if (c.last) { b.headDown = true; b.headX = b.x + Math.sin(b.yaw) * 3; b.headZ = b.z + Math.cos(b.yaw) * 3; } }
      if (c.stage === 2 && t >= c.tell + a.rec - 0.35) b.headDown = false; if (t >= c.tell + (c.last ? a.rec : a.chain)) this.endAct();
    } else if (c.id === 'hammer') {
      if (t < c.tell - a.lock) { this.turn(dt, 5); if (this.dist() > a.reach) this.walk(dt, 6); const d = clamp(this.dist(), 2.4, hammerReach), y = Math.atan2(p.x - b.x, p.z - b.z); b.headX = b.x + Math.sin(y) * d; b.headZ = b.z + Math.cos(y) * d; }
      if (c.stage === 0 && t >= c.tell - 0.5) { c.stage = 1; c.zone = { x: b.headX, z: b.headZ, r: a.radius }; this.emit('zone', { kind: 'slam', z: c.zone, warn: 0.5, follow: true }); }
      if (c.stage === 1) { c.zone.x = b.headX; c.zone.z = b.headZ; if (t >= c.tell) { c.stage = 2; this.emit('slam', { x: b.headX, z: b.headZ }); if (Math.hypot(p.x - b.headX, p.z - b.headZ) < a.radius) this.strike('hammer', a.dmg, b.headX, b.headZ, false); b.headDown = true; } }
      if (b.act === c && c.stage === 2 && t >= c.tell + (c.last ? a.rec : a.chain) - 0.35) b.headDown = false;
      if (b.act === c && t >= c.tell + (c.last ? a.rec : a.chain)) this.endAct();
    } else if (c.id === 'erupt') {
      if (t < c.tell) this.turn(dt, 4);
      const warn = Math.max(0.62, a.warn * this.tempo), gap = a.waveGap * this.tempo + 0.12;
      while (c.stage < ph.waves && t >= c.tell + c.stage * gap) {
        const n = 3 + b.phase; for (let i = 0; i < n; i++) { let x = p.x, z = p.z; if (i) { const g = this.rng() * TAU, r = 3.6 + this.rng() * 3.5; x += Math.cos(g) * r; z += Math.sin(g) * r; } if (Math.hypot(x, z) < ARENA.radius) { const zn = { id: 'erupt', x, z, r: a.radius, t: 0, warn, dmg: a.dmg }; this.zones.push(zn); this.emit('zone', { kind: 'erupt', z: zn, warn }); } } c.stage++;
      }
      if (t >= c.tell + (ph.waves - 1) * gap + warn * (c.last ? 1 : 0.7) + (c.last ? a.rec * this.tempo : a.chain)) this.endAct();
    } else if (c.id === 'lightning') {
      if (t < c.tell + 0.5) this.turn(dt, 3); const warn = Math.max(0.5, a.warn * (0.5 + this.tempo * 0.5)), gap = a.gap * (0.4 + this.tempo * 0.6);
      while (c.stage < ph.bolts && t >= c.tell + c.stage * gap) { const lead = c.stage % 3 === 2 ? 0 : 0.42; const zn = { id: 'lightning', x: p.x + (p.mvx || 0) * lead, z: p.z + (p.mvz || 0) * lead, r: a.radius, t: 0, warn, dmg: a.dmg }; this.zones.push(zn); this.emit('zone', { kind: 'bolt', z: zn, warn }); c.stage++; }
      if (t >= c.tell + ph.bolts * gap + warn * 0.6 + (c.last ? a.rec * this.tempo : a.chain)) this.endAct();
    } else if (c.id === 'gaze') {
      if (t < c.tell) this.turn(dt, 3.5);
      const gap = a.gap * (0.45 + this.tempo * 0.55);
      while (c.stage < ph.rings && t >= c.tell + c.stage * gap + (c.stage % 2 ? 0.12 : 0)) { this.rings.push({ x: b.x, z: b.z, r: 1, n: c.stage }); this.emit('ring', this.rings[this.rings.length - 1]); c.stage++; }
      const end = c.tell + ph.rings * gap; if (c.last && t > end + 0.25 && t < end + a.rec - 0.3) { if (!b.headDown) { b.headDown = true; b.headX = b.x + Math.sin(b.yaw) * 3; b.headZ = b.z + Math.cos(b.yaw) * 3; this.emit('daze'); } } else b.headDown = false;
      if (t >= end + (c.last ? a.rec : a.chain)) this.endAct();
    }
  }
  beginClash() { const b = this.b, p = this.p; this.clearActs(); this.pendingStagger = false; b.state = 'clash'; b.t = 0; this.set('clash'); this.hitstop = 0.12; this.clash = { v: 0.5, t: 0 }; this.emit('clash'); }
  stepClash(dt) { const c = this.clash, b = this.b, p = this.p, K = P.clash; c.t += dt; c.v -= (K.drain + K.ramp * c.t + (this.stats.tier || 0) * 0.03) * dt; p.inv = 0.3; if (c.v < 1 && c.v > 0 && c.t < K.max) return; const win = c.v >= 0.5; this.clash = null; b.state = 'idle'; b.t = 0; b.gap = win ? 1.6 : 0.9; this.emit('clashEnd', { win }); const y = this.toBoss();
    if (win) { this.s.clashes++; this.addStyle(24); this.addSurge(1); this.set('free'); p.inv = 0.6; this.hitBoss(140, K.stag, 'exec', 0.15); } else { p.inv = 0; this.strike('clash', K.dmg, b.x, b.z, false); } }
  bodyImpacts() { const c = this.b.act; if (!c) return []; if (c.pose === 'sweep' || c.id === 'hammer' || c.id === 'clash') return [c.impact + 0.1]; return []; }
  stepHand(dt) {
    const h = this.hand, p = this.p, a = A.hand; h.t += dt;
    if (this.handQ.length && this.bt >= this.handQ[0] && h.state === 'rest') {
      this.handQ.shift(); this.handN = (this.handN || 0) + 1; let tell = this.tellOf('hand') + 0.05; for (const i of this.bodyImpacts()) if (Math.abs(this.bt + tell - i) < 0.5) tell = Math.max(tell, i + 0.55 - this.bt);
      const y = Math.atan2(p.x - this.b.x, p.z - this.b.z), s = this.rng() < 0.5 ? -1 : 1; Object.assign(h, { state: 'aim', t: 0, tell, ang: y + s * (1.0 + this.rng() * 0.9), glint: false, done: false }); this.emit('tell', { id: 'hand', parry: true, dur: tell });
    }
    if (h.state === 'aim') {
      if (h.t < h.tell - a.lock) { h.x = p.x + Math.sin(h.ang) * a.from; h.z = p.z + Math.cos(h.ang) * a.from; const n = a.from; h.dx = (p.x - h.x) / n; h.dz = (p.z - h.z) / n; }
      if (!h.glint && h.t >= h.tell - 0.3) { h.glint = true; this.emit('glint', { x: h.x, z: h.z, hand: true }); }
      if (h.t >= h.tell) { h.state = 'stab'; h.t = 0; h.k = 0; this.emit('handGo'); }
    } else if (h.state === 'stab') {
      const k = Math.min(1, h.t / a.active), d0 = h.k * a.travel, d1 = k * a.travel; h.k = k;
      if (!h.done) { const rx = p.x - h.x, rz = p.z - h.z, al = rx * h.dx + rz * h.dz, off = Math.abs(rx * h.dz - rz * h.dx); if (al >= d0 - 0.3 && al <= d1 + 0.5 && off < 1.05) { h.done = true; const r = this.strike('hand', a.dmg, h.x, h.z, true); if (r === 'parried') { h.state = 'thrown'; h.t = 0; h.tx = p.x; h.tz = p.z; this.s.handParries++; this.emit('handThrown'); return; } } }
      if (k >= 1) { h.state = 'stuck'; h.t = 0; h.x += h.dx * a.travel; h.z += h.dz * a.travel; this.emit('handStuck', { x: h.x, z: h.z }); }
    } else if (h.state === 'thrown') { if (h.t >= 0.3) { h.state = 'return'; h.t = 0.35; this.emit('handBack'); this.hitBoss(a.backDmg, a.backStag, 'hand', 0.12); } }
    else if (h.state === 'stuck') { if (h.t > 0.65) { h.state = 'return'; h.t = 0; } }
    else if (h.state === 'return') { if (h.t > 0.6) { h.state = 'rest'; h.t = 0; } }
  }
  stepHazards(dt) {
    const p = this.p;
    for (let i = this.zones.length - 1; i >= 0; i--) { const z = this.zones[i]; if (!z) continue; z.t += dt; if (z.t >= z.warn) { this.zones.splice(i, 1); this.emit('burst', { kind: z.id, x: z.x, z: z.z, r: z.r }); if (Math.hypot(p.x - z.x, p.z - z.z) < z.r) this.strike(z.id, z.dmg, z.x, z.z, false); } }
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; if (!r) continue; const d = Math.hypot(p.x - r.x, p.z - r.z), o = r.r; r.r += A.gaze.speed * dt; if (!r.done && p.state === 'dodge' && p.t < P.dodge.inv && r.r > d - 1.5 && r.r < d + .5) { r.done = true; this.strike(r.id || 'gaze', A.gaze.dmg, r.x, r.z, false); } else if (!r.done && o < d + 0.25 && r.r >= d) { r.done = true; this.strike(r.id || 'gaze', A.gaze.dmg, r.x, r.z, false); } if (r.r > 26) { r.dead = true; this.rings.splice(i, 1); } }
  }
}
