import { STING, stingMoves } from './sting.js';
// Encounter IDs are also the on-disk values. Unknown saves play the Eye.
import { ARENA, BOSS, PLAYER, ATTACKS, PRACTICE } from './data.js';
export const BLADE = 'veiled-blade';
export const bossOf = id => id === STING || id === BLADE ? id : BOSS.id;
export const bladeMoves = {
  cut: { name: 'Silk Cut', tell: .81, dmg: 17, parry: true, tip: 'parry each white flash in the string' },
  rise: { name: 'Rising Slash', tell: .84, dmg: 17, parry: true, tip: 'parry as the low point rises' },
  low: { name: 'Low Sweep', tell: .8, dmg: 17, parry: true, tip: 'parry the ankle-high sweep' },
  cleave: { name: 'High Cleave', tell: 1.21, dmg: 25, tip: 'wait for the red flash, then dodge sideways' },
  reverse: { name: 'Back-Slash', tell: .78, dmg: 17, parry: true, tip: 'parry as he pivots' },
  iai: { name: 'Iai Draw-Dash', tell: 1.12, dmg: 24, parry: true, tip: 'parry the draw or sidestep the line' },
  feint: { name: 'Feint-Step Needle Thrust', tell: 1.08, dmg: 22, parry: true, tip: 'wait out the sidestep, then parry' },
  mist: { name: 'Mist-Step', minTell: .96, tell: 1.27, dmg: 21, parry: true, tip: 'watch where he emerges and parry the cut' },
  vault: { name: 'Vaulting Leap-Slash', minTell: .76, tell: 1.04, dmg: 24, tip: 'dodge out of the landing circle' },
  draw: { name: 'Draw Slash', tell: 1.06, dmg: 25, tip: 'dodge through the red sweep' },
  thrust: { name: 'Needle Thrust', tell: .97, dmg: 22, parry: true, tip: 'parry the point or dodge sideways' },
  step: { name: 'Mirror Step', tell: 1.15, dmg: 25, parry: true, tip: 'leave the silver line or parry the dash' },
  ink: { name: 'Ink Crescent', tell: .94, dmg: 20, parry: true, tip: 'parry as the crescent reaches you' },
  plunge: { name: 'Moonfall', minTell: 1.12, tell: 1.58, dmg: 30, tip: 'dodge the landing, then tap Heavy' }
};
export const encounters = [
  { id: BOSS.id, name: 'The Hollow Eye', subtitle: 'He has never blinked.', moves: ATTACKS, drills: PRACTICE },
  { id: BLADE, name: 'The Veiled Blade', subtitle: 'Moonlight draws the first cut.', moves: bladeMoves, drills: Object.keys(bladeMoves) },
  { id: STING, name: 'The Marrow Sting', subtitle: 'Bone stirs in the Sunken Quarry.', moves: stingMoves, drills: Object.keys(stingMoves) }
];
export const encounter = id => encounters.find(e => e.id === id) || encounters[0];
export const stances = ['The Stance', 'The Mirror Step', 'Unbound Moon'];
// Allow the first tenth of a second of footwork plus the planted step.
const approachSpeed = 6, snapDistance = .74, thrustDistance = 6, pointRange = 5;
const cutRange = 5.3, drawRange = 6.2;
export const bladeReach = {
  ...Object.fromEntries(['cut','rise','low','cleave','reverse'].map(id =>
    [id, cutRange + snapDistance + approachSpeed * .1])),
  feint: thrustDistance + pointRange,
  draw: drawRange + snapDistance + approachSpeed * .1,
  thrust: thrustDistance + pointRange
};
const strings = [
  ['cut cut', 'thrust', 'draw', 'rise low', 'cut cleave', 'low rise thrust', 'feint cut'],
  ['step cut', 'ink thrust', 'rise cut cleave', 'low rise', 'cut draw', 'feint low', 'iai rise'],
  ['cut cut cut plunge', 'ink step cut', 'step cut plunge', 'cut low rise cleave', 'rise draw thrust', 'low cleave', 'iai low rise', 'vault cut']
];

// Practice replays the same queue as combat and scores the whole string.
export const bladeStrings = strings.flat().filter(key => key.includes(' '));
export function stringName(key, format = name => name) {
  return key.split(' ').map(id => {
    const name = id==='plunge' ? bladeMoves[id].name : id[0].toUpperCase()+id.slice(1);
    return format(name, bladeMoves[id].parry);
  }).join(' › ');
}

// Keep this independent of the Eye's body radius, which also controls
// the hunter's bonus reach while the boss is down.
export const duelGap = 2.68;
export function separateDuel(s, wall) {
  const {b,p} = s, c = b.act;
  if (b.air || b.state==='dead' || p.state==='rift' || p.state==='star' ||
      (c?.id==='iai' && c.stage===1)) return;
  const gap = Math.max(duelGap,s.rad), d = s.dist();
  if (d>=gap) return;
  const dx=d ? (p.x-b.x)/d : Math.sin(b.yaw);
  const dz=d ? (p.z-b.z)/d : Math.cos(b.yaw);
  p.x=b.x+dx*gap; p.z=b.z+dz*gap;
  // Against the rim, transfer the blocked translation to the swordsman.
  const r=Math.hypot(p.x,p.z);
  if (r>wall) {
    p.x*=wall/r; p.z*=wall/r;
    b.x=p.x-dx*gap; b.z=p.z-dz*gap;
    contain(b);
    if (b.headDown) { b.headX=b.x; b.headZ=b.z; }
  }
}

function pick(s) {
  const b = s.b, pool = strings[b.phase], band = s.distanceBand();
  const intro = b.phase ? 2 : 3;
  if (s.practice) {
    if (b.n) {
      s.pr.streak = s.pr.hit ? 0 : s.pr.streak + 1;
      s.emit('drill', { streak: s.pr.streak });
    }
    s.pr.hit = false;
    b.queue = s.practice.string ? s.practice.string.split(' ') : [s.practice.id];
  } else if (band === 'far') {
    const choices = ['step','mist','vault','ink'].filter(id => id !== b.lastFar);
    b.lastFar = choices[Math.min(choices.length-1, Math.floor(s.rng()*choices.length))];
    b.queue = b.lastFar === 'step' ? ['step','cut'] : [b.lastFar];
  } else if (band === 'mid' && b.n >= intro) {
    const roll = s.rng();
    b.queue = b.phase && roll < .22 ? ['step','cut'] :
      [roll < .49 ? 'iai' : roll < .76 ? 'feint' : 'thrust'];
  } else {
    // Introduce each new tell before varying the order. Never repeat a string.
    const index = b.n < intro ? b.n : (b.lastS + 1 + Math.floor(s.rng() * (pool.length - 1))) % pool.length;
    b.lastS = index;
    b.queue = pool[index].split(' ');
  }
  b.n++;
  b.gap = s.practice ? 1 : (1.10 - .14 * b.phase + .32 * s.rng()) * s.tier.gap;
}

function start(s, counter = false, silk = false) {
  const b = s.b;
  const followUp = b.stringQueue === b.queue;
  if (!followUp) b.stringName = b.queue.join(' ');
  const id = b.queue.shift(), a = bladeMoves[id];
  b.stringQueue = b.queue.length ? b.queue : null;
  const tell = (silk ? 1.12 : Math.max(a.minTell ?? .56, a.tell * s.tempo)) * (b.m.slow?.k || 1);
  if (b.m.slow) { s.unbrand('slow'); s.emit('late', { id }); }
  b.pressure = 0;
  b.sw = -(b.sw || -1);
  b.act = { id, t: 0, tell, stage: 0, counter, side: b.sw, last: !b.queue.length, string: followUp ? b.stringName : null };
  if (silk) b.act.silk = true;
  // The opening pair stays familiar. Enter Rising Slash from the flank
  // in the Stance's rise/low pair, using the same lock and damage window.
  b.act.flank = !b.phase && id==='rise' && b.queue[0]==='low';
  // Retreat during the early tell only. The usual line lock and parry
  // clocks still apply and a hop grants no invulnerability.
  if (!s.practice && ['step','ink','thrust'].includes(id) && s.dist()<4.6 &&
      !(s.time < b.hopUntil) && Math.hypot(b.x,b.z)<11) {
    b.act.hop = true;
    b.hopUntil = s.time + 7;
    s.emit('skid');
  }
  s.emit('tell', { id, parry: !!a.parry, dur: tell });
}

function expose(s, c, duration) {
  const b = s.b;
  b.headDown = true;
  b.headX = b.x; b.headZ = b.z;
  c.end = c.t + duration;
  s.emit('exposed');
}

// The guard softens trades during the windup. Slower weapons have
// fewer hits per opening, but carry more force on Heavy and ripostes.
const counters = {
  blades: { posture: { warden: 0, breaker: 0, weaver: 0 }, damage: 1 },
  sword: { posture: { warden: 60, breaker: 22, weaver: 54 }, damage: 1.65 },
  hammer: { posture: { warden: 72, breaker: 46, weaver: 54 }, damage: 2.25 }
};
const counter = s => counters[s.stats.weapon] ?? counters.sword;
// Breaker already has Shatter and the full Heavy link set. Compensate
// for fewer Heavy follow-ups in the other two hammer kits in this duel.
export const hammerHeavy = { warden: 1.44, breaker: .95, weaver: 1.2 };
// Weaver's hammer lacks a Heavy finisher. Reward a committed hit with
// more posture damage instead of raising direct damage or echo strength.
export function heavyPosture(s, punish, rip) {
  if (s.stats.weapon !== 'hammer' || s.aspect === 'breaker') return 1.65;
  // An armored trade into a freshly raised guard shouldn't buy a break.
  if (!punish && !rip && s.b.guardUntil > s.time) return .35;
  return s.aspect === 'weaver' ? 2.4 : 1.65;
}
export function duelMultiplier(s, punish, rip) {
  if (punish || rip) return counter(s).damage;
  if (s.b.guardUntil > s.time) return .35;
  // Fast blades can trade many more hits during a windup. Keep
  // exposed hits and ripostes at full value and soften only the windup.
  if (s.b.act?.stage < 2) {
    if (s.stats.weapon === 'blades' && s.aspect !== 'weaver') return .60;
    return .72;
  }
  return 1;
}

function strike(s, c) {
  const a = bladeMoves[c.id], b = s.b;
  const result = s.strike(c.id, a.dmg, b.x, b.z, a.parry, c.string);
  if (c.silk && result === 'parried' && !s.p.caught) s.addStag(BOSS.stagger);
  if (result === 'hit' && !s.pendingStagger) {
    b.stag = Math.max(0, b.stag - 38);
    b.guardUntil = s.time + .85;
  }
  if (result === 'parried') s.addStag(counter(s).posture[s.aspect]);
  // Make evading the edge more valuable than trading through it in armor.
  if (result === 'dodged' && s.p.pd && s.stats.weapon === 'hammer' && s.aspect !== 'breaker') s.addStag(24);
  return result;
}

// A single moving front, resolved at most once. Its origin and bearing lock
// before release. Finish the projectile before the next windup can begin.
export const inkSpeed = 15;
function wave(s, c, dt) {
  const { b, p } = s;
  const x = p.x - b.x, z = p.z - b.z;
  const along = x * c.dx + z * c.dz, cross = x * c.dz - z * c.dx;
  const old = c.travel;
  c.travel += inkSpeed * dt;
  if (along >= old - .55 && along <= c.travel + .55 && Math.abs(cross) < 2.65) {
    strike(s, c);
    c.done = true;
  }
  if (c.travel > 31 || along < old - 1) c.done = true;
  if (c.done) c.end = c.t + .35;
}

// Test actual contacts, before awarding link damage or marks. Include the
// link's posture contribution so the breaking hit always gets through.
function protectedWindow(s) {
  const {b,p} = s;
  return s.practice || b.state !== 'idle' || b.headDown || s.pendingStagger ||
    p.rip > 0 || p.gold > 0 || p.lock > 0 || p.state === 'star' ||
    p.lk?.tier === 3 || s.delayed.some(hit => !hit.echo) || b.m.drag;
}

export function deflect(s, move, link, protectedHit = false) {
  const { b, time } = s;
  const web = PLAYER.web;
  const bonus = link ? web.stag[link.tier] * web.q[link.q] * (s.W.link || 1) : 0;
  if (protectedHit || b.act || b.queue.length || time < b.deflectUntil ||
      link?.tier === 3 || link?.q === 2 || protectedWindow(s) ||
      b.stag + move.stag + bonus >= BOSS.stagger || s.distanceBand() !== 'close') {
    b.pressure = 0;
    return false;
  }
  b.pressure = time - b.lastContact < .82 ? b.pressure + 1 : 1;
  b.lastContact = time;
  const threshold = s.stats.weapon === 'blades' ? 4 : s.stats.weapon === 'hammer' ? 2 : 3;
  if (b.pressure === threshold-1) {
    b.warningUntil = time + .25;
    s.emit('guardSpark');
  }
  if (b.pressure < threshold) return false;

  b.deflectUntil = time + 6;
  b.yaw = s.toBoss() + Math.PI;
  b.rear = 0;
  b.gap = Math.max(b.gap,.78);
  // Don't try to evade through a wall. Alternate answers to repeated pressure.
  const evade = b.evadeNext && Math.hypot(b.x,b.z) < 10;
  b.evadeNext = !evade;
  if (evade) {
    b.queue.push(s.rng() < .5 ? 'iai' : 'thrust');
    b.hopUntil = time + 7;
    start(s);
    b.act.hop = true;
    b.act.retreat = Math.max(2.4,7.5-s.dist());
    s.emit('skid');
  } else {
    s.hitstop = .085;
    s.emit('deflect');
    b.queue.push('cut');
    start(s, true);
  }
  return true;
}

// Same acceleration profile for the planted foot, wrist and locked root.
export function snap(left) {
  const u = Math.max(0, Math.min(1, 1-left/.067));
  return u*u*(3-2*u);
}

function contain(b) {
  const r = Math.hypot(b.x,b.z), limit = ARENA.radius-1.6;
  if (r>limit) { b.x*=limit/r; b.z*=limit/r; }
}

function circle(s, dt) {
  const { b } = s, d = s.dist();
  const side = b.n%2 ? -1 : 1;
  const lateral = side * Math.min(1.14,d*.36);
  const advance = d>4 ? 1.85 : Math.min(0,(d-2.7)*1.2);
  const k = Math.min(1,dt*10);
  b.strafe = (b.strafe||0)*(1-k)+lateral*k;
  const x = Math.sin(b.yaw), z = Math.cos(b.yaw);
  b.x += (x*advance+z*b.strafe)*dt;
  b.z += (z*advance-x*b.strafe)*dt;
  b.move = Math.min(1,Math.hypot(advance,b.strafe)/2.2);
}

export function stepDuel(s, dt) {
  const {b,p} = s;
  // Accumulate time inside a 110-degree rear cone, including locked
  // recoveries. A single pass through him shouldn't force a pivot.
  const d = s.dist();
  const behind = d < 4.6 && (p.x-b.x)*Math.sin(b.yaw)+(p.z-b.z)*Math.cos(b.yaw) < -.57*d;
  if (d >= bladeReach.cut) b.pressure = 0;
  if (s.practice || b.headDown || s.time < b.reverseUntil) b.rear = 0;
  else {
    b.rear = Math.max(0,(b.rear || 0) + dt*(behind ? 1 : -.45));
    if (behind && b.rear >= .32 && !b.act && !protectedWindow(s)) {
      b.queue = ['reverse'];
      b.reverseUntil = s.time + 5;
      b.gap = Math.max(.8,b.gap);
    }
  }
  advanceBlade(s,dt);
  contain(s.b);
}

function vanish(s,c) {
  c.hidden=true;
  c.from={x:s.b.x,z:s.b.z};
  s.emit('mist');
}
function emerge(s,c) {
  c.hidden=false;
  c.emerged=true;
  s.emit('mist',{from:c.from});
}

function advanceBlade(s, dt) {
  const { b, p } = s, c = b.act;
  if (!c) {
    if (b.queue.length) start(s);
    else {
      s.turn(dt, 5);
      if (!s.practice) circle(s,dt);
      else if (s.dist() > 4) s.walk(dt, 1.85);
      if ((b.gap -= dt) <= 0) pick(s);
    }
    return;
  }
  c.t += dt;
  const left = c.tell - c.t;
  const iai = c.id === 'iai', dash = c.id === 'step' || iai;
  const feint = c.id === 'feint', lunge = dash || feint || c.id === 'thrust';
  const vault = c.id === 'vault', jump = c.id === 'plunge' || vault;
  if (c.stage < 2) {
    if (c.id === 'mist' && !c.emerged) {
      if (!c.hidden && c.t >= .17) vanish(s,c);
      if (c.t >= .31) {
        // Reappear on the near flank, with at least .63s left to react.
        const angle = s.toBoss() + c.side*.93;
        b.x = p.x + 3.65*Math.sin(angle);
        b.z = p.z + 3.65*Math.cos(angle);
        contain(b);
        b.yaw = s.toBoss()+Math.PI;
        emerge(s,c);
      }
    }
    if ((feint || c.flank) && c.t <= .24) {
      const step = c.side * Math.sin(Math.PI*c.t/.24)*dt*12;
      b.x += Math.cos(b.yaw)*step; b.z -= Math.sin(b.yaw)*step;
      if (!c.skid) { s.emit('skid'); c.skid = true; }
    }
    if (c.hop) {
      const u = Math.min(1,c.t/.26);
      const delta = (c.retreat || 1.8)*(Math.cos(Math.PI*Math.max(0,(c.t-dt)/.26))-Math.cos(Math.PI*u))*.5;
      b.y = 1.6*u*(1-u);
      b.x -= Math.sin(b.yaw)*delta; b.z -= Math.cos(b.yaw)*delta;
      if (u===1) { c.hop=false; s.emit('skid'); }
    }
    if (!c.locked) {
      if (!b.air) s.turn(dt, c.id === 'reverse' ? 16 : 9);
      if (!c.silk && !lunge && !jump && c.id !== 'ink' && c.id !== 'mist' && s.dist() > 3.7) {
        const k = dt*approachSpeed/s.dist();
        b.x += (p.x-b.x)*k;
        b.z += (p.z-b.z)*k;
        contain(b);
        b.move = 1;
      }
      c.dx = Math.sin(b.yaw); c.dz = Math.cos(b.yaw);
      c.x = b.x; c.z = b.z;
      c.distance = Math.max(0, Math.min(dash ? 14 : thrustDistance, s.dist() - duelGap));
      if (iai) c.distance = Math.min(14,s.dist()+duelGap);
      if (!lunge && !c.silk) c.distance = Math.max(0, Math.min(snapDistance, s.dist()-duelGap));
      c.locked = left <= (dash ? .48 : jump ? .36 : .29);
    }
    if (jump && left < c.tell * .78) {
      if (!c.zone) {
        c.zone = { x: p.x, z: p.z, r: vault ? 2.95 : 3.35 };
        s.emit('zone', { kind: 'slam', z: c.zone, warn: left, follow: true });
      }
      if (!c.locked) { c.zone.x = p.x; c.zone.z = p.z; }
      b.air = true;
      b.y = (vault ? 1.86 : 4.2) * Math.sin(Math.PI * Math.max(0, left) / (c.tell * .78));
      const k = Math.min(1, dt * 8);
      b.x += (c.zone.x - c.dx * duelGap - b.x) * k; b.z += (c.zone.z - c.dz * duelGap - b.z) * k;
    }
    if (!c.stage && left <= .3) {
      c.stage = 1;
      s.emit('glint', { x: b.x, z: b.z });
    }
    if (!jump && c.id !== 'ink' && left < .16) {
      // Long dashes start with a sliding step so even the longest approach
      // remains trackable before the four-frame snap.
      if (dash && !c.hidden && !c.emerged && left<=.11) vanish(s,c);
      const slide = Math.max(0,c.distance-2.1);
      const d = slide*Math.min(1,1-left/.16) + (c.distance-slide)*snap(left);
      b.x = c.x + c.dx * d; b.z = c.z + c.dz * d;
    }
    if (left > 0) return;
    contain(b);
    if (c.hidden) emerge(s,c);
    c.stage = 2;
    c.end = c.t + (c.last ? .68 * s.tempo : .29);
    s.emit('steel', { id: c.id });
    if (jump) {
      // Land just behind the point. Leave room for body collision even
      // when the hunter stands perfectly still in the centre of the tell.
      b.x = c.zone.x - c.dx * duelGap; b.z = c.zone.z - c.dz * duelGap; b.y = 0; b.air = false;
      contain(b);
      if (Math.hypot(p.x-c.zone.x, p.z-c.zone.z) < c.zone.r) strike(s, c);
      if (vault) c.done = true;
      else {
        b.plantedAt = s.bt;
        expose(s, c, 2.25);
        s.addStag(38);
      }
    } else if (c.id === 'ink') {
      c.travel = 0; c.end = Infinity;
    } else {
      const x = p.x - b.x, z = p.z - b.z, forward = x * c.dx + z * c.dz;
      const along = (p.x-c.x)*c.dx + (p.z-c.z)*c.dz;
      const hit = iai ? along > 0 && along < c.distance+1 && Math.abs(x*c.dz-z*c.dx) < 1.85 :
        lunge ? forward > -.4 && forward < pointRange && Math.abs(x * c.dz - z * c.dx) < 1.3 :
        s.dist() < (c.id === 'draw' ? drawRange : cutRange) && forward > -s.dist() * (c.id === 'draw' ? .88 : .32);
      c.done = true;
      if (hit && strike(s, c) === 'parried' && c.last) expose(s, c, 1.45);
    }
  }
  if (c.id === 'ink' && !c.done) wave(s, c, dt);
  if (c.t >= c.end) {
    // Branch before range pruning so a retreat can bait the gap-closer.
    const silk = s.apex && b.phase && b.queue.length &&
      (c.id === 'step' || c.id === 'rise' || c.id === 'cut' && b.queue[0] === 'low');
    s.endAct();
    if (silk) {
      b.queue = ['cut'];
      start(s,false,true);
    }
  }
}
