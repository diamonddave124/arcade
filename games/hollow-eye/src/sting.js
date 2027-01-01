import { aftershock } from './apex.js';
import { ARENA } from './data.js';

export const stingGap = 3.35;
export const stingHP = 13000;
export const STING = 'marrow-sting';
export const molts = ['The Carapace', 'Molted Fury', 'Venom Crown'];
export const stingMoves = {
  crusher: { name:'Left Crusher', tell:1.06, dmg:26, range:5.2, tip:'dodge the dust circle, then tap Heavy' },
  shear: { name:'Shear Pincer', tell:.83, dmg:18, range:5.4, parry:true, tip:'parry each white sweep' },
  impale: { name:'Overhead Tail Plunge', tell:1.04, dmg:20, range:9, parry:true, tip:'parry to pin the stinger, then tap Heavy' },
  flick: { name:'Tail-Flick Counter', tell:.59, dmg:16, range:4.9, parry:true, tip:'parry behind the shell or leave its back' },
  skitter: { name:'Skitter-Lunge', tell:1.02, dmg:21, parry:true, tip:'sidestep the scrape or parry the rush' },
  clamp: { name:'Pincer Cross-Clamp', tell:1.34, dmg:28, range:5.6, tip:'wait for the flash, then dodge through' },
  acid: { name:'Acid-Amber Arcs', tell:.98, dmg:21, tip:'dash through the amber front' },
  lash: { name:'Double Whip', tell:.82, dmg:20, range:7, parry:true, tip:'parry each flash of the barb' },
  quarry: { name:'Leaping Quarry Slam', tell:1.58, dmg:28, tip:'dodge the landing and the expanding ring' }
};
export const waveSpeed = 12;
const patterns = [
  ['crusher','shear shear','impale'],
  ['skitter','clamp','acid','shear shear','crusher','impale'],
  ['quarry','shear crusher impale','lash lash','skitter clamp','acid','shear shear','clamp']
];

function choose(s, rear) {
  const { b, practice } = s, band = s.distanceBand();
  let pattern;
  if (practice) {
    if (b.n) {
      s.pr.streak = s.pr.hit ? 0 : s.pr.streak + 1;
      s.emit('drill', { streak:s.pr.streak });
    }
    s.pr.hit = false;
    const id = practice.id;
    pattern = id === 'shear' || id === 'lash' ? id+' '+id : id;
  } else if (rear) {
    pattern = 'flick';
    b.flickUntil = s.bt + 4;
  } else if (b.last === 'impale' && s.dist() < 7.1) {
    // One advancing claw check after the plunge, with the full white tell.
    pattern = 'shear';
  } else if (band !== 'close') {
    if (!b.phase) pattern = b.last === 'impale' ? 'skitter' : 'impale';
    else if (b.phase === 2 && b.last !== 'quarry' && s.rng() < .35) pattern = 'quarry';
    else pattern = b.last === 'acid' ? 'skitter' : 'acid';
  } else {
    const pool = patterns[b.phase];
    const choices = pool.filter(key => key !== b.last);
    pattern = b.n < 3 ? pool[b.n] : choices[Math.floor(s.rng()*choices.length)];
  }
  b.last = pattern;
  b.n++;
  b.queue = pattern.split(' ');
  b.gap = practice ? 1 : (.78 - b.phase*.12 + s.rng()*.3)*s.tier.gap;
  // Match the base encounter's recovery allowance for the long hammer
  // swing. Warden has to defend before it can link into Heavy.
  if (!practice && !s.stats.tier && s.stats.weapon === 'hammer' && s.aspect === 'warden') b.gap += .25;
  b.beat = 0;
}

function start(s) {
  const { b } = s, id = b.queue.shift(), a = stingMoves[id];
  const tell = Math.max(id === 'quarry' ? 1.15 : .54, a.tell*s.tempo)*(b.m.slow?.k || 1);
  if (b.m.slow) { s.unbrand('slow'); s.emit('late', { id }); }
  b.act = { id, tell, t:0, stage:0, side:b.beat++ % 2 ? -1 : 1, x:b.x, z:b.z };
  s.emit('tell', { id, parry:!!a.parry, dur:tell });
}

function contain(b) {
  const r = Math.hypot(b.x,b.z), limit = ARENA.radius-1.6;
  if (r > limit) { b.x *= limit/r; b.z *= limit/r; }
}

// A single radial front. Keep its origin fixed and sweep the interval between
// frames so a dash crosses it once, even during perfect-dodge slow motion.
function advanceWave(s,c,dt) {
  const {p} = s, w = c.wave;
  if (c.t < w.start) return;
  const d = Math.hypot(p.x-w.x,p.z-w.z), old = w.r;
  w.r += dt*waveSpeed;
  if (d <= w.r+.38 && d >= old-.5) s.strike(c.id,21,w.x,w.z,false);
  if (d <= w.r+.38 || w.r > ARENA.radius*2) {
    c.wave = null;
    c.end = Math.max(c.end,c.t+.48);
  }
}

function impact(s,c) {
  const { b,p } = s, { id, dx,dz } = c, a = stingMoves[id];
  const d = s.dist(), f = (p.x-b.x)*dx+(p.z-b.z)*dz;
  c.stage = 2;
  c.done = true;
  c.end = c.t+(b.queue.length ? .22 : .68);
  b.air = false;
  b.y = 0;
  s.emit('stingImpact',c);
  const hit = c.zone ? Math.hypot(p.x-c.zone.x,p.z-c.zone.z)<c.zone.r :
    id === 'skitter' ? f > 0 && f < 5 && Math.abs((p.x-b.x)*dz-(p.z-b.z)*dx)<1.85 :
    d < a.range && (id === 'flick' ? f < -.35*d : f > -.24*d);
  const result = hit && s.strike(id,a.dmg,b.x,b.z,a.parry);
  // Slow weapons have fewer recovery swings. Let a timed defense
  // drive their weight into the shell, even between beats of a string.
  if (result === 'parried') {
    if (s.stats.weapon === 'hammer') s.addStag(68);
    if (s.stats.weapon === 'sword') s.addStag(32);
  }
  if (result === 'dodged' && p.pd && s.stats.weapon === 'hammer') s.addStag(26);
  // Replace the Quarry landing wave so there is only one second beat.
  if (id === 'acid' || (id === 'quarry' && !s.apex)) {
    const q = c.zone || b;
    c.wave = { x:q.x, z:q.z, start:c.t+(c.zone ? .48 : 0), r:0 };
  }
  c.pinned = id === 'impale' && result === 'parried';
  if (result === 'hit' && !s.pendingStagger) b.stag = Math.max(0,b.stag-34);
  if (!b.queue.length && (c.pinned || id === 'crusher' || id === 'quarry')) {
    b.headDown = true;
    b.headX = b.x;
    b.headZ = b.z;
    c.end = c.t+(c.pinned ? 2.25 : id === 'quarry' ? 1.85 : 1.12);
    s.emit('exposed');
  }
  if (s.apex && !s.over && !s.pendingStagger) aftershock(s,c);
}

function windup(s,c,dt) {
  const {b,p} = s, {id,tell} = c, left = tell-c.t;
  const jump = id === 'quarry', dash = id === 'skitter', plunge = id === 'impale';
  if (!c.locked) {
    if (id !== 'flick') s.turn(dt,8);
    c.dx = Math.sin(b.yaw);
    c.dz = Math.cos(b.yaw);
    const d = s.dist();
    if (!jump && !dash && id !== 'acid' && id !== 'flick') {
      const advance = Math.min(Math.max(0,d-(plunge ? 5.8 : stingGap)),dt*(plunge ? 8 : 4));
      b.x += c.dx*advance;
      b.z += c.dz*advance;
      b.move = advance > 0 ? 1 : 0;
      contain(b);
    }
    if (plunge || jump || id === 'crusher') {
      const r = jump ? 3.3 : plunge ? 1.95 : 2.35;
      const reach = jump ? d : Math.min(s.dist(),plunge ? 7.2 : 3.45);
      c.zone ??= {r};
      c.zone.x = jump ? p.x : b.x+c.dx*reach;
      c.zone.z = jump ? p.z : b.z+c.dz*reach;
      c.reach = reach;
    }
    if (dash) c.travel = Math.min(15,Math.max(0,d-stingGap));
    c.locked = left <= (dash || jump ? .4 : .26);
  }
  if (jump && left < tell*.77) {
    const k = Math.max(0,left/(tell*.77));
    b.air = true;
    b.y = 4.7*Math.sin(Math.PI*k);
    b.x = c.x*k+(c.zone.x-2.8*c.dx)*(1-k);
    b.z = c.z*k+(c.zone.z-2.8*c.dz)*(1-k);
    contain(b);
  }
  if (dash && left < .32) {
    const v = c.travel*(1-Math.max(0,left)/.32);
    b.move = 1;
    b.x = c.x+c.dx*v;
    b.z = c.z+c.dz*v;
    contain(b);
  }
  if (!c.stage && left <= .3) {
    c.stage = 1;
    s.emit('glint', { x:b.x, z:b.z });
  }
  if (left <= 0) impact(s,c);
}

export function stepSting(s,dt) {
  const {b,p} = s, c = b.act;
  if (c) {
    c.t += dt;
    if (!c.done) windup(s,c,dt);
    else if (c.wave) advanceWave(s,c,dt);
    else if (c.t >= c.end) s.endAct();
    return;
  }
  if (b.queue.length) return start(s);
  const d = s.dist(), drillRear = s.practice?.id === 'flick';
  const behind = d < 4.7 && (p.x-b.x)*Math.sin(b.yaw)+(p.z-b.z)*Math.cos(b.yaw) < -.55*d;
  const rear = !s.practice && behind && !(b.flickUntil > s.bt) && p.state !== 'rift' && p.state !== 'star';
  b.rear = rear ? (b.rear || 0)+dt : 0;
  if (drillRear) b.yaw = s.toBoss();
  else if (!rear) s.turn(dt,4);
  if (d > 3.85) {
    const k = Math.min(.9,dt*(d > 9 ? 6 : 2.6)/d);
    b.x += (p.x-b.x)*k;
    b.z += (p.z-b.z)*k;
    b.move = 1;
    contain(b);
  }
  // A short lateral burst in the last part of neutral. Leave the locked
  // tells, recovery windows and stationary practice targets predictable.
  if (!s.practice && !behind && b.n && d < 9 && d > 0 && b.gap > 0 && b.gap < .46) {
    const stride = (b.n % 2 ? 1 : -1)*5.3*Math.sin(Math.PI*b.gap/.46)*dt/d;
    const dx = p.x-b.x, dz = p.z-b.z;
    b.x += dz*stride;
    b.z -= dx*stride;
    b.move = 1;
    contain(b);
  }
  if (s.practice && d > (stingMoves[s.practice.id].range || Infinity)) return;
  b.gap -= dt;
  // Close to tail range before committing the first-phase ranged attack.
  if (b.rear >= .28 || (b.gap <= 0 && (b.phase || s.practice || d < 10))) {
    choose(s,rear);
    b.rear = 0;
    start(s);
  }
}
