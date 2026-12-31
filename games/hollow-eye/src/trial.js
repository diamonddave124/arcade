import { ATTACKS, BOSS, PLAYER } from './data.js';

const actives = { warden: 'COUNTER STANCE', breaker: 'ARMORED RUSH', weaver: 'BLINK CLONE' };

// Stage one Practice attack at a time. Only real contacts from Sim can award a rep.
export class CombatTrial {
  constructor(sim, ui, aspect, short) {
    this.sim = sim;
    this.ui = ui;
    this.aspect = aspect;
    this.short = short;
    this.step = short ? 4 : 1;
    this.live = false;
    this.timeScale = 1;
    this.remaining = 30;
    this.practice = { id: 'sweep', speed: 1 };
  }

  stage() {
    const s = this.sim, { step, live } = this;
    const side = s.p.z < s.b.z ? -1 : 1;
    const surge = s.p.surge;
    s.clearActs();
    s.clearMarks();
    this.practice.id = step === 2 ? 'hammer' : 'sweep';
    s.reset();
    s.running = true;
    s.b.gap = step <= 3 ? .52 : Infinity;
    s.p.z = s.b.z + side * 3.35;
    s.b.yaw = side > 0 ? 0 : Math.PI;
    s.p.yaw = s.toBoss();
    s.p.surge = step === 6 ? 5 : step >= 4 ? 3 : surge;
    this.timeScale = 1;
    this.ui.trialProgress(this.short ? step - 3 : step, this.short ? 3 : 6, live);
    if (step <= 3) {
      if (step === 3) {
        s.b.stag = BOSS.stagger - 1;
        s.b.stagDelay = 5;
      }
      this.prompt('tell', step === 2 ? 'DODGE RED ATTACKS' : 'PARRY THE WHITE FLASH');
    } else if (step === 6) {
      this.prompt('power', 'IGNITE ' + s.kit.skills.overdrive, 's3');
    } else {
      this.prompt('starter', s.kit.skills.rift + ' · ' + actives[s.aspect], 's1');
    }
  }

  prompt(beat, cue, target = null, rate = 1) {
    this.beat = beat;
    // Bound only committed actions, never the player's time to choose a move.
    this.contactLeft = beat === 'signature' ? 3 : beat === 'cast' || beat === 'contact' ? 2.4 : Infinity;
    this.target = target;
    this.rate = this.live ? 1 : rate;
    this.ui.trialCue(cue, target, beat === 'link');
  }

  // Hold the starting distance. Directional dodge and the original press,
  // hold and buffer rules still go through the ordinary fixed-step input.
  input(input) {
    const { beat, target, sim } = this;
    const press = {};
    if (beat === 'tell') {
      const defense = this.step === 2 ? 'dodge' : 'guard';
      if (input.press[defense]) press[defense] = true;
    } else if (beat === 'link') {
      for (const [id, role] of [['light','light'], ['heavy','heavy'], ['s2','crescent']]) {
        if (input.press[id] && sim.kit.moves[this.from + '>' + role]) press[id] = true;
      }
    } else if (target && input.press[target]) press[target] = true;
    return { press, hold: input.hold, mx: press.dodge ? input.mx : 0, mz: press.dodge ? input.mz : 0 };
  }

  event(name, data) {
    const { sim: s, step, beat } = this;
    if (beat === 'tell' && name === 'parry') {
      if (step === 3) this.prompt('stagger', 'POSTURE BROKEN');
      else this.breathe(true, 'PARRY · SURGE GAINED');
    } else if (beat === 'stagger' && name === 'stagger') {
      this.prompt('punish', 'BREAK HIS POSTURE', 'heavy', .25);
    } else if (beat === 'punish') {
      if (name === 'swing') this.rate = 1;
      if (name === 'hit' && data.kind === 'heavy' && data.punish) this.breathe(true, 'HEAVY PUNISH');
      if (name === 'staggerEnd') this.breathe(false);
    } else if (beat === 'power' && name === 'overdrive') {
      this.prompt('ignite', s.kit.skills.overdrive + ' ACTIVE');
    } else if (beat === 'starter' && ['ward','rush','rift','swing'].includes(name)) {
      this.from = this.target === 's1' ? 'rift' : 'crescent';
      this.prompt('cast', s.kit.skills[this.from]);
    } else if (beat === 'cast' && name === 'hit' && data.kind === this.from) {
      if (step === 4) this.breathe(true, s.kit.skills.rift + ' LANDED');
      else this.prompt('link', 'CHAIN NOW · LINK WINDOW', s.aspect === 'weaver' ? 'light' : 'heavy', .22);
    } else if (beat === 'link' && name === 'combo' && data.move && data.from === this.from) {
      this.prompt('contact', data.move.name.toUpperCase());
    } else if (beat === 'contact' && name === 'whiff') {
      this.breathe(false);
    } else if (beat === 'contact' && name === 'comboHit' && data.move && data.from === this.from) {
      if (step === 5) this.breathe(true, data.move.name.toUpperCase());
      else this.prompt('signature', s.kit.fin.name.toUpperCase());
    } else if (beat === 'signature' && name === 'finHit' && data.last) {
      this.breathe(true, data.name.toUpperCase());
    }
  }

  afterStep() {
    const s = this.sim, { p, b } = s;
    p.hp = p.maxHp;
    if (this.beat === 'tell' && b.act) {
      const a = b.act, red = a.id === 'hammer';
      // The sweep crosses a centered hunter halfway through its arc.
      const left = a.tell + (red ? 0 : ATTACKS.sweep.active / 2) - a.t;
      if (red && a.stage === 2) {
        const avoided = p.state === 'dodge' && p.t < PLAYER.dodge.inv;
        this.breathe(avoided, 'RED EVADED');
      } else if (a.done || a.stage === 3) this.breathe(false);
      else if (!this.target && left <= (red ? PLAYER.dodge.inv : PLAYER.guard.parry) - .015) {
        this.prompt('tell', red ? 'DODGE RED ATTACKS' : 'PARRY THE WHITE FLASH', red ? 'dodge' : 'guard', .18);
      }
    } else if (this.beat === 'ignite' && s.canCancel()) {
      const blink = s.aspect === 'weaver';
      this.prompt('starter', 'CAST ' + (blink ? s.kit.skills.rift : s.kit.skills.crescent), blink ? 's1' : 's2');
    } else if (this.beat === 'cast' || this.beat === 'contact') {
      // A travelling Lance can still connect after the caster recovers.
      if (p.state === 'free' && !s.lance) this.breathe(false);
    } else if (this.beat === 'signature') {
      const fin = s.signature;
      if (!fin || s.time - fin.start > fin.duration) this.breathe(false);
    } else if (this.beat === 'link') {
      const left = s.linkTime(this.target);
      if (left <= 0) this.breathe(false);
      else this.ui.trialRing(left / PLAYER.web.window);
    }
    if (this.step === 6 && !['power','rest'].includes(this.beat) && p.od <= 0) this.breathe(false);
  }

  breathe(ok, cue) {
    this.passed = ok;
    this.rest = ok && this.step === 6 ? 1.15 : .88;
    this.prompt('rest', ok ? cue : 'MISSED — AGAIN');
  }

  // Real seconds for feedback and the drill clock, simulation seconds for attacks.
  frame(dt) {
    if (this.short && !(this.step === 6 && this.beat === 'rest' && this.passed)) {
      this.remaining -= dt;
      this.ui.trialClock(Math.max(0, Math.ceil(this.remaining)));
      if (this.remaining <= 0) return 'timeout';
    }
    this.contactLeft -= dt;
    if (this.contactLeft <= 0) this.breathe(false);
    this.timeScale += (this.rate - this.timeScale) * (1 - Math.exp(-22 * dt));
    if (this.beat !== 'rest') return;
    this.rest -= dt;
    const { p, b } = this.sim;
    if (this.rest < .4 && this.step <= 3) {
      const k = Math.min(1, dt * 13);
      p.x *= 1 - k;
      p.z += (b.z + 3.35 - p.z) * k;
    }
    if (this.rest > 0) return;
    if (this.passed) {
      if (this.step === 6) return 'complete';
      if (!this.live && [1, 2, 5].includes(this.step)) this.live = true;
      else { this.live = false; this.step++; }
    }
    this.stage();
  }
}
