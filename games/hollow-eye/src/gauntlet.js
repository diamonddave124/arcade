import { BoonBus, duos, primers, wires, keysFor } from './boons.js';
import { vault, tally } from './progression.js';
import { encounters } from './duel.js';
import { bestGrade } from './mastery.js';

export const reduction = sv => sv.grace ? Math.min(60,20 + (sv.graceStacks || 0)) : 0;
export function graceLoss(sv) {
  if (sv.grace) sv.graceStacks = Math.min(40,(sv.graceStacks || 0) + 4);
}

function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length-1; i > 0; i--) {
    const j = Math.floor(rng()*(i+1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a;
}

export class Gauntlet {
  constructor(sv, rng = Math.random) {
    const [eye, blade, sting] = encounters;
    this.rng = rng;
    this.order = rng() < .5 ? [eye,blade,sting] : [blade,eye,sting];
    this.vault = Object.keys(vault).filter(id => sv.vaultUnlocks?.includes(id));
    this.offered = new Set();
    this.aspect = sv.selectedAspect;
    this.weapon = sv.weapon;
    this.grace = reduction(sv);
    this.flasks = 5 + Number(!!this.grace);
    this.round = 1;
    this.seconds = this.hits = 0;
    this.owned = [];
    this.stage = 'opening';
  }
  get boss() { return this.order[this.round-1]; }
  synergy(id) {
    const has = key => this.owned.includes(key);
    switch (id) {
      case 'mirror': return has('bolt') || has('brand');
      case 'double': return has('fault');
      case 'siphon': case 'conduit': case 'vow': return true; // Every primer hits posture and HP.
      case 'rift': return has('shards') || has('brand') || has('double');
      case 'pulse': return has('mirror') || has('conduit') || has('siphon');
      default: return id !== 'rush' && id !== 'mend' && id !== 'greed' && (has('siphon') || has('conduit') || has('vow'));
    }
  }
  draft() {
    const deal = list => shuffle(list,this.rng);
    if (this.stage === 'opening') return deal(primers).slice(0,3);
    if (this.stage === 'altar') return ['mend','greed','vow'];
    if (!['second','greed','final'].includes(this.stage)) return [];
    const available = id => !this.owned.includes(id);
    const duo = Object.keys(duos).find(id => available(id) && !this.offered.has(id) &&
      duos[id].every(group => group.some(key => this.owned.includes(key))));
    if (duo) this.offered.add(duo);
    const linked = deal(wires.filter(id => available(id) && this.synergy(id)));
    if (this.stage === 'final') return [...keysFor(this.aspect),duo || linked[0]];
    // Withhold the last valid amplifier through GREED. Never offer a
    // forwarding trigger without a recipient, or a keystone before R3.
    const pool = [...primers,...wires,...this.vault].filter(id => available(id) &&
      (!['mirror','double'].includes(id) || this.synergy(id)) && id !== linked[linked.length-1]);
    const first = duo ? [duo] : linked.length > 1 ? [linked[0]] : [];
    return deal([...first,...deal(pool.filter(id => !first.includes(id)))].slice(0,3));
  }
  choose(id) {
    if (id === 'vow' || id === 'greed') this.risk = true;
    if (id === 'greed') { this.stage = 'greed'; return; }
    if (id === 'mend') {
      this.hp = Math.min(this.maxHp,this.hp + .45*this.maxHp);
      this.flasks++;
    } else this.owned.push(id);
    this.stage = this.stage === 'second' ? 'altar' : 'fight';
  }
  enter(s) {
    s.b.hp = s.b.maxHp *= [.78,.88,1][this.round-1];
    if (this.round > 1) s.b.deflectUntil = s.b.readyUntil = 1.3;
    this.maxHp = s.p.maxHp;
    s.p.hp = this.hp ?? this.maxHp;
    s.p.flasks = this.flasks;
    s.boons = new BoonBus(s,this.owned);
    if (this.owned.includes('vow')) s.incoming *= 1.2;
  }
  endRound(s, win, sv) {
    tally(s,win,this);
    this.seconds += s.time;
    this.hits += s.s.hits;
    this.stage = 'results';
    if (!win) return;
    this.hp = Math.min(this.maxHp,s.p.hp + .25*this.maxHp);
    this.flasks = s.p.flasks;
    if (this.round < 3) {
      this.stage = ++this.round === 2 ? 'second' : 'final';
      return;
    }
    const record = sv.gauntlet ??= {};
    record.completed = (record.completed || 0) + 1;
    if (this.grace) return;
    const time = Math.round(this.seconds);
    const score = (time <= 210 ? 3 : time <= 260 ? 2 : time <= 330 ? 1 : 0)
      + (this.hits <= 4 ? 3 : this.hits <= 9 ? 2 : this.hits <= 15 ? 1 : 0);
    this.grade = score >= 5 ? 'S' : score >= 3 ? 'A' : score >= 2 ? 'B' : 'C';
    record.bestGrade = bestGrade(record.bestGrade || '',this.grade);
    record.fastest = Math.min(record.fastest ?? Infinity,time);
  }
}
