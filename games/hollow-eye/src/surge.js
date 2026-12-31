import { PLAYER as P, WEAPONS } from './data.js';

// Consume the actual anchor, including its remaining ammunition. Already
// launched blades are independent projectiles and must still land once.
export function takePortal(s, lk) {
  lk.gate = s.portals.pop();
  if (!s.portals.length) s.unbrand('portal');
}

export function prepareSwing(s, heavy) {
  const { p, b } = s, lk = p.lk;
  if (!lk?.move) return;
  const name = lk.move.name;
  if (name === 'Sanctuary') {
    lk.origin = { x: p.x, z: p.z };
    p.x = b.x - Math.sin(p.yaw) * s.rad;
    p.z = b.z - Math.cos(p.yaw) * s.rad;
    p.t = s.W.combo[p.combo].hit;
  }
  if (name === 'Riposte' && lk.counter) p.t = s.W.combo[p.combo].hit * .55;
  if (s.aspect === 'weaver') {
    if (lk.from === 'rift') {
      lk.anchor = s.clone;
      s.clone = null;
      s.unbrand('clone');
    } else takePortal(s, lk);
  }
  if (heavy && name === 'Ruin') p.t = s.W.heavy.hit * .2;
}

// Called once per contact. Fractional repeats bypass weapon Surge gain,
// phase echoes and the link resolver.
export function surgeHit(s, lk) {
  const { p, b, W } = s, name = lk.move.name;
  const heavy = lk.to === 'heavy', move = heavy ? W.heavy : W.combo[p.combo];
  const scale = W.link || 1;
  let dmg = 0, posture = 0;
  switch (name) {
    case 'Riposte':
      posture = lk.counter ? 7 : 2;
      lk.beat = lk.counter ? .067 : .117;
      s.delayed.push({ t: lk.beat, f: () => s.bleed(move.dmg * .48, 'riposte') });
      break;
    case 'Verdict':
      dmg = lk.counter ? 18 : 6;
      posture = lk.counter ? 10 : 3;
      break;
    case 'Bastion': posture = 8; break;
    case 'Sanctuary':
      s.unbrand('judged');
      dmg = 22;
      break;
    case 'Judgement':
      posture = s.judgment() + 5;
      break;
    case 'Battering Ram': posture = 10; break;
    case 'Ruin': dmg = 21; posture = 4; break;
    case 'Faultline': posture = 6; break;
    case 'Cinder Crush':
      s.delayed.push({ t: .12, f: () => s.bleed(17 * scale, 'shards') });
      break;
    case 'Cataclysm':
      dmg = s.wave.cross ? 110 : 70;
      posture = 9;
      s.wave = null;
      s.unbrand('magma');
      break;
    case 'Mirror Cut':
    case 'Phantom Rend': {
      const strike = () => {
        s.emit('mirror', { ...lk.anchor, heavy });
        s.bleed(move.dmg * .65, 'mirror');
      };
      if (heavy) s.projectile('mirror', lk.anchor, P.clone.delay, strike);
      else s.delayed.push({ t: 0, f: strike });
      s.brand('rift', lk.q);
      break;
    }
    case 'Thread Barrage':
    case 'Collapse':
    case 'Loom': {
      const remaining = (3 - lk.gate.n) * P.crescent.dmg / 3;
      if (name === 'Thread Barrage') {
        s.projectile('fan', lk.gate, .18, () => s.bleed(remaining, 'volley'));
        posture = 5;
      } else {
        dmg = remaining + (heavy ? 18 : 8);
        posture = heavy ? 12 : 6;
      }
      break;
    }
  }
  if (W === WEAPONS.blades && (heavy || lk.to === 'light')) {
    s.delayed.push({ t: .065, f: () => s.bleed(move.dmg * .22, 'offhand') });
  }
  return [dmg, posture * scale];
}

export function signature(s, lk) {
  const { p, kit } = s;
  const crown = s.aspect === 'warden', eclipse = s.aspect === 'weaver';
  const count = crown ? p.swords : eclipse ? 6 : 1;
  if (!count) return;
  if (crown) {
    p.swords = 0;
    p.refill = P.aegis.refill;
  }
  const first = eclipse ? .14 : crown ? .38 : .48;
  const beat = eclipse ? .066 : .095;
  const duration = first + (count - 1) * beat;
  const fin = { ...kit.fin, q: lk.q, x: p.x, z: p.z, start: s.time, count, first, beat, duration };
  s.signature = fin;
  s.finCd = P.web.finEvery;
  p.lock = P.web.lock;
  s.s.fins = (s.s.fins || 0) + 1;
  s.emit('finStart', fin);
  for (let i = 0; i < count; i++) {
    s.delayed.push({ t: first + i * beat, f: () => {
      if (s.signature !== fin || s.over || s.b.state === 'trans' || s.b.state === 'finish') return;
      const last = i === count - 1;
      s.emit('finHit', { ...fin, i, last });
      const damage = P.web.fin * P.web.finQ[lk.q] / count;
      if (last) s.hitBoss(damage, P.web.finStag * (s.W.link || 1), 'fin', P.web.stop[2], s.b.headDown);
      else s.bleed(damage, 'barrage');
    } });
  }
}
