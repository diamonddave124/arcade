import { PLAYER } from './data.js';

// Every group needs one of its members.
export const duos = {
  storm: [['bolt'],['mirror']],
  chain: [['fault'],['double']],
  overload: [['shards'],['conduit']],
  eclipse: [['brand'],['siphon','rush']]
};
// Only the altar grants Vow. Keep the card and its trigger together.
const card = (name, icon, text, event, apply, aspect) => ({ name, icon, text, event, apply, aspect });
export const boons = {
  bolt: card('Voltaic Riposte','ϟ','Parry calls down lightning','onParry', b => b.hit('bolt',78,21)),
  phantom: card('Phantom Burst','≋','Perfect dodge fires slashes','onPerfectDodge', b => b.hit('slash',126,12,.24)),
  fault: card('Fault Tremor','▲','Heavy raises magma spikes','onHeavyHit', b => b.hit('spikes',62,9)),
  shards: card('Aegis Shards','✧','Combos fire two blades','onComboLand', b => b.pair('gold')),
  brand: card('Cinder Brand','◉','Combo marks. Heavy/parry ignites','onComboLand', b => { b.branded = true; }),
  mirror: card('Mirror Reflex','◈','Perfect dodge fires parry Boons','onPerfectDodge', b => b.forward('onParry')),
  double: card('Double Tap','»','Combos trigger Heavy Boons','onComboLand', b => b.forward('onHeavyHit')),
  conduit: card('Surge Conduit','✦','Boon hits give ½ Surge','effect', b => b.restore(.5)),
  siphon: card('Posture Siphon','◎','Break posture for 2 Surge','onPostureBreak', b => {
    b.restore(2);
    b.sim.emit('boon', 'ring');
  }),
  rush: card('Finisher Rush','✶','Finisher +2 Surge · 3s half drain','onFinisher', b => {
    b.restore(2);
    b.rushUntil = b.sim.time + 3;
  }),
  gilded: card('Gilded Volley','✴','WARD/LANCE fire twin blades',['ward','onLanceHit'], b => b.pair('gold'),'warden'),
  pulse: card('Sanctified Pulse','☼','AEGIS parries blast posture','onParry', b => b.hit('ring',65,38),'warden'),
  after: card('Aftershock','⋀','CHARGE raises magma spikes','charge', b => b.hit('spikes',108,17),'breaker'),
  wake: card('Molten Wake','≈','WRATH combos unleash fire','onComboLand', b => b.hit('wave',162,22),'breaker'),
  echo: card('Echo Cascade','❖','RIFT fires two echo blades','blink', b => b.pair('blue'),'weaver'),
  rift: card('Rift Siphon','◐','SIGIL boosts combo Boon +50%','onSigilHit', b => { b.charged = true; },'weaver'),
  storm: card('Stormcaller','ϟϟ','Parry or evade perfectly for twin bolts',['onParry','onPerfectDodge'], b => {
    b.twinUntil = b.sim.time + .22;
    b.hit('bolt',84,24);
    b.hit('bolt',84,24,.12);
  }),
  chain: card('Cataclysmic Chain','♨','Combos split ground, then burst','onComboLand', b => {
    b.hit('fissure',110,16);
    b.hit('fire',100,8,.36);
  }),
  overload: card('Phantom Overload','✥','Combo fires four blades · +¾ Surge','onComboLand', b => {
    let refunded = false;
    const contact = () => {
      if (!refunded) b.restore(.75);
      refunded = true;
    };
    for (const side of [-2,-1,1,2]) b.hit('blue',66,7,.22,true,side,contact);
  }),
  eclipse: card('Eclipse Detonation','◍','Brand blasts a ring, restores stamina',null, b => {
    b.stamina(40);
    b.hit('ring',145,22);
  }),
  dying: card('Dying Ember','♢','At ≤25% HP · shield +2 Surge once','lowHP', b => {
    b.sim.p.inv = 1.5;
    b.restore(2);
    b.sim.emit('boon','shield');
  }),
  quicksilver: card('Quicksilver Feint','»','Perfect dodge refunds stamina, fires blades','onPerfectDodge', b => {
    b.stamina(PLAYER.dodge.cost);
    b.pair('blue');
  }),
  crown: card('Shatter Crown','♛','Posture breaks rain golden spears','onPostureBreak', b => {
    for (const side of [-1,0,1]) b.hit('spear',68,0,.32+side*.08,false,side);
  }),
  tithe: card('Blood Tithe','♦','Heavy heals 3% HP every 4s','onHeavyHit', b => {
    const p = b.sim.p;
    p.hp = Math.min(p.maxHp,p.hp + .03*p.maxHp);
  }),
  vow: card('Glass Vow','◇','+20% hurt · 1.75× Boon power')
};
export const primers = ['bolt','phantom','fault','shards','brand'];
export const wires = ['mirror','double','conduit','siphon','rush'];
export const keysFor = aspect => Object.keys(boons).filter(id => boons[id].aspect === aspect);

export class BoonBus {
  constructor(sim, owned) {
    this.sim = sim;
    this.owned = new Set(owned);
    this.ready = {};
    this.rushUntil = 0;
    this.spikes = [];
  }
  get drain() { return this.sim.time < this.rushUntil ? .5 : 1; }
  stamina(n) {
    const p = this.sim.p;
    p.st = Math.min(PLAYER.stamina,p.st+n);
  }
  restore(n) {
    const { p, powerTime } = this.sim;
    // During a signature the Surge meter is the remaining power clock.
    if (p.od > 0) {
      p.od = Math.min(powerTime, p.od + n * this.sim.oaths.surge * powerTime / 5);
      p.surge = 5 * p.od / powerTime;
    } else this.sim.addSurge(n, true);
  }
  proc(id, apply = boons[id].apply) {
    if (!this.owned.has(id) || this.sim.time + 1e-9 < this.ready[id]) return;
    // Dying Ember stays spent until Gauntlet.enter installs the next round's bus.
    this.ready[id] = this.sim.time + (id === 'dying' ? Infinity : id === 'tithe' ? 4 : .15);
    apply(this);
  }
  emit(event, source, depth = 0) {
    if (depth !== 0 && depth !== 1) return;
    const previous = this.context;
    this.context = { depth, combo: event === 'onComboLand' || previous?.combo };
    if (this.branded && (event === 'onHeavyHit' || event === 'onParry')) {
      this.proc('brand', b => {
        b.branded = false;
        b.hit('fire',180,18,.05,true);
        b.proc('eclipse');
      });
    }
    for (const id of this.owned) {
      const trigger = boons[id].event;
      if (!trigger || trigger === 'effect') continue;
      const matches = Array.isArray(trigger)
        ? trigger.includes(event) || trigger.includes(source)
        : trigger === event || trigger === source;
      if (!matches) continue;
      if (depth && (id === 'mirror' || id === 'double')) continue;
      if (id === 'tithe' && (depth || source)) continue; // Direct weapon heavies only.
      if (id === 'shards' && this.owned.has('overload')) continue;
      if ((id === 'pulse' || id === 'wake') && !this.sim.p.od) continue;
      this.proc(id);
    }
    this.context = previous;
  }
  combo(damage, posture) {
    this.emit('onComboLand');
    // A build without a combo payload can still take Rift Siphon. Treat
    // the earned pair bonus as its base, never the underlying weapon hit.
    if (!this.charged || this.owned.has('shards') || this.owned.has('brand') || this.owned.has('double')) return;
    this.charged = false;
    this.hit('blue',damage*.5,posture*.5,.16,false,1);
  }
  forward(event) {
    if (!this.context.depth) this.emit(event, null, 1);
  }
  pair(color) {
    for (const side of [-1,1]) this.hit(color,52,6,.2,undefined,side);
  }
  hit(kind, damage, posture, delay = .05, combo = this.context.combo, side = 0, contact) {
    const s = this.sim, { p, b } = s, depth = this.context?.depth ?? 0;
    const yaw = s.toBoss();
    // Resolve after the originating contact so a phase clamp cannot eat it.
    const land = () => {
      if (s.over || ['trans','finish','dead'].includes(b.state)) return;
      let scale = this.owned.has('vow') ? 1.75 : 1;
      if (combo && this.charged) { scale *= 1.5; this.charged = false; }
      s.addStag(posture * scale,depth+1);
      s.bleed(damage * scale,'boon');
      s.emit('boon',kind);
      contact?.();
      if (!depth) this.proc('conduit');
    };
    if (kind === 'bolt') this.boltUntil = s.time + .18;
    if (kind === 'spear') {
      s.projectile(kind,{ x:b.x+side*2, z:b.z+1, y:9 },delay,land);
    } else if (side || kind === 'slash') {
      s.projectile(kind, { x:p.x + side*Math.cos(yaw), z:p.z - side*Math.sin(yaw), y:1.6 + side*.36 }, delay, land);
    } else {
      if (kind === 'spikes' || kind === 'fissure') {
        this.spikes = this.spikes.filter(w => s.time - w.start < .48);
        this.spikes.push({ x:p.x, z:p.z, yaw, length:kind === 'fissure' ? 13 : Math.min(7,s.dist()+1), start:s.time });
      }
      s.delayed.push({ t:delay, f:land });
    }
  }
}
