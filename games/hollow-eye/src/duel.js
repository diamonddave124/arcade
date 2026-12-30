// The two encounter IDs are also the on-disk values. Unknown saves play the Eye.
import { BOSS, ATTACKS, PRACTICE } from './data.js';
export const BLADE = 'veiled-blade';
export const bossOf = id => id === BLADE ? BLADE : BOSS.id;
export const bladeMoves = {
  cut: { name: 'Silk Cut', tell: .81, dmg: 17, parry: true, tip: 'parry each white flash in the string' },
  draw: { name: 'Draw Slash', tell: 1.06, dmg: 25, tip: 'dodge through the red sweep' },
  thrust: { name: 'Needle Thrust', tell: .97, dmg: 22, parry: true, tip: 'parry the point or dodge sideways' },
  step: { name: 'Mirror Step', tell: 1.15, dmg: 25, parry: true, tip: 'leave the silver line or parry the dash' },
  ink: { name: 'Ink Crescent', tell: .94, dmg: 20, parry: true, tip: 'parry as the crescent reaches you' },
  plunge: { name: 'Moonfall', tell: 1.58, dmg: 30, tip: 'dodge the landing, then tap Heavy' }
};
export const encounters = [
  { id: BOSS.id, name: 'The Hollow Eye', moves: ATTACKS, drills: PRACTICE },
  { id: BLADE, name: 'The Veiled Blade', moves: bladeMoves, drills: Object.keys(bladeMoves) }
];
export const encounter = id => encounters[Number(id === BLADE)];
export const stances = ['The Stance', 'The Mirror Step', 'Unbound Moon'];
const strings = [
  ['cut cut', 'thrust', 'draw', 'cut cut thrust', 'cut draw'],
  ['step cut', 'ink thrust', 'cut draw', 'cut cut thrust', 'ink step'],
  ['cut cut cut plunge', 'ink step cut', 'step cut plunge', 'cut draw thrust']
];

function pick(s) {
  const b = s.b, pool = strings[b.phase];
  if (s.practice) {
    if (b.n) {
      s.pr.streak = s.pr.hit ? 0 : s.pr.streak + 1;
      s.emit('drill', { streak: s.pr.streak });
    }
    s.pr.hit = false;
    b.queue = [s.practice.id];
  } else {
    // Introduce each new tell before varying the order. Never repeat a string.
    const intro = b.phase ? 2 : 3;
    const index = b.n < intro ? b.n : (b.lastS + 1 + Math.floor(s.rng() * (pool.length - 1))) % pool.length;
    b.lastS = index;
    b.queue = pool[index].split(' ');
  }
  b.n++;
  b.gap = s.practice ? 1 : (1.10 - .14 * b.phase + .32 * s.rng()) * s.tier.gap;
}

function start(s) {
  const b = s.b, id = b.queue.shift(), a = bladeMoves[id];
  const tell = Math.max(id === 'plunge' ? 1.12 : .56, a.tell * s.tempo) * (b.m.slow?.k || 1);
  if (b.m.slow) { s.unbrand('slow'); s.emit('late', { id }); }
  b.sw = -(b.sw || -1);
  b.act = { id, t: 0, tell, stage: 0, side: b.sw, last: !b.queue.length };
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
  blades: { posture: 0, damage: 1 },
  sword: { posture: 30, damage: 1.65 },
  hammer: { posture: 36, damage: 2.25 }
};
const counter = s => counters[s.stats.weapon] ?? counters.sword;
// Breaker already has Shatter and the full Heavy link set. Compensate
// for fewer Heavy follow-ups in the other two hammer kits in this duel.
export const hammerHeavy = { warden: 1.75, breaker: 1, weaver: 1.35 };
export function duelMultiplier(s, punish, rip) {
  if (punish || rip) return counter(s).damage;
  if (s.b.guardUntil > s.time) return .35;
  return s.b.act?.stage < 2 ? .72 : 1;
}

function strike(s, c) {
  const a = bladeMoves[c.id], b = s.b;
  const result = s.strike(c.id, a.dmg, b.x, b.z, a.parry);
  if (result === 'hit' && !s.pendingStagger) {
    b.stag = Math.max(0, b.stag - 38);
    b.guardUntil = s.time + .85;
  }
  if (result === 'parried') s.addStag(counter(s).posture * (s.aspect === 'warden' ? 2 : 1));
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

export function stepDuel(s, dt) {
  const { b, p } = s, c = b.act;
  if (!c) {
    if (b.queue.length) start(s);
    else {
      s.turn(dt, 5);
      if (s.dist() > 4) s.walk(dt, 3.7 / s.tempo);
      if ((b.gap -= dt) <= 0) pick(s);
    }
    return;
  }
  c.t += dt;
  const left = c.tell - c.t;
  const dash = c.id === 'step', lunge = dash || c.id === 'thrust', jump = c.id === 'plunge';
  if (c.stage < 2) {
    if (!c.locked) {
      if (!b.air) s.turn(dt, 9);
      if (!lunge && !jump && c.id !== 'ink' && s.dist() > 3.7) s.walk(dt, 6);
      c.dx = Math.sin(b.yaw); c.dz = Math.cos(b.yaw);
      c.x = b.x; c.z = b.z;
      c.distance = Math.max(0, Math.min(dash ? 14 : 6, s.dist() - 2.25));
      c.locked = left <= (dash ? .48 : jump ? .36 : .29);
    }
    if (jump && left < c.tell * .78) {
      if (!c.zone) {
        c.zone = { x: p.x, z: p.z, r: 3.35 };
        s.emit('zone', { kind: 'slam', z: c.zone, warn: left, follow: true });
      }
      if (!c.locked) { c.zone.x = p.x; c.zone.z = p.z; }
      b.air = true;
      b.y = 4.2 * Math.sin(Math.PI * Math.max(0, left) / (c.tell * .78));
      const k = Math.min(1, dt * 8);
      b.x += (c.zone.x - c.dx * 1.6 - b.x) * k; b.z += (c.zone.z - c.dz * 1.6 - b.z) * k;
    }
    if (!c.stage && left <= .3) {
      c.stage = 1;
      s.emit('glint', { x: b.x, z: b.z });
    }
    if (lunge && left < .16) {
      const d = c.distance * Math.min(1, 1 - left / .16);
      b.x = c.x + c.dx * d; b.z = c.z + c.dz * d;
    }
    if (left > 0) return;
    c.stage = 2;
    c.end = c.t + (c.last ? .68 * s.tempo : .29);
    s.emit('steel', { id: c.id });
    if (jump) {
      // Land just behind the point. Leave room for body collision even
      // when the hunter stands perfectly still in the centre of the tell.
      b.x = c.zone.x - c.dx * 1.6; b.z = c.zone.z - c.dz * 1.6; b.y = 0; b.air = false;
      if (Math.hypot(p.x-c.zone.x, p.z-c.zone.z) < c.zone.r) strike(s, c);
      b.plantedAt = s.bt;
      expose(s, c, 2.25);
      s.addStag(38);
    } else if (c.id === 'ink') {
      c.travel = 0; c.end = Infinity;
    } else {
      const x = p.x - b.x, z = p.z - b.z, forward = x * c.dx + z * c.dz;
      const hit = lunge ? forward > -.4 && forward < 5 && Math.abs(x * c.dz - z * c.dx) < 1.3 :
        s.dist() < (c.id === 'draw' ? 6.2 : 5.3) && forward > -s.dist() * (c.id === 'draw' ? .88 : .32);
      c.done = true;
      if (hit && strike(s, c) === 'parried' && c.last) expose(s, c, 1.45);
    }
  }
  if (c.id === 'ink' && !c.done) wave(s, c, dt);
  if (c.t >= c.end) s.endAct();
}
