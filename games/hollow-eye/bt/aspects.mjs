import assert from 'node:assert/strict';
import { ASPECTS, aspectOf, owns } from '../src/aspects.js';
import { BOOK, COMBOS, FINISHERS, keyOf, nextVariant, pageOf } from '../src/combos.js';
import { PLAYER } from '../src/data.js';
import { migrateRecords, recordClear } from '../src/mastery.js';
import { Sim } from '../src/sim.js';
import { mashFight } from './masher.mjs';

const entries = BOOK.flatMap((_, i) => pageOf(i).keys);
const reached = new Set();
const sim = new Sim((event, d) => {
  if (event === 'comboHit') reached.add(keyOf(d.id, d.v));
  if (event === 'finStart') reached.add('fin:' + d.to);
  if (event === 'starEnd') reached.add('star');
  if (event === 'shatter') reached.add('shatter');
});
assert.equal(aspectOf('missing'), 'warden');
for (const [aspect, kit] of Object.entries(ASPECTS)) {
  sim.stats.aspect = aspect;
  sim.reset();
  assert.equal(sim.kit, kit);
  assert.equal(sim.p.lk, null);
  assert.deepEqual(sim.p.seen, []);
  assert.deepEqual(sim.b.m, {});
  assert.equal(sim.delayed.length, 0);
  assert.equal(sim.wave, null);
  assert.equal(sim.finCd, 0);
  assert.equal(mashFight('attack', { aspect }, 1).n, 0);
  for (const id of kit.pairs) assert.ok(COMBOS[id]);
  for (const id of Object.keys(COMBOS)) {
    const [from, to] = id.split('>');
    sim.reset();
    for (let v = 0; v < 3; v++) {
      sim.mark(from);
      const lk = sim.link(to);
      assert.equal(!!lk, owns(kit, id), aspect + ' ' + id);
      if (lk) {
        assert.equal(lk.v, v);
        sim.connect(lk);
      }
    }
  }
  for (const end of Object.keys(FINISHERS)) {
    sim.reset();
    const last = [...kit.pairs].find(id => id.endsWith('>' + end));
    const first = [...kit.pairs].filter(id => id !== last).slice(0, 2);
    for (const id of [...first, last]) {
      const [from, to] = id.split('>');
      sim.mark(from);
      sim.connect(sim.link(to));
    }
    assert.equal(!!sim.s.fins, owns(kit, 'fin:' + end));
  }

  // Check real input windows too. Move toward the target when dodging.
  const paths = {
    warden: { light: 'dodge light s1 light', rift: 'dodge s1 light s1' },
    breaker: { heavy: 'light heavy s2 heavy', crescent: 'heavy light heavy s2' },
    weaver: { rift: 's3 s1 s2 s1', crescent: 's3 light s1 s2' }
  };
  for (const end of kit.finishers) {
    sim.reset();
    sim.p.z = 1;
    sim.p.surge = 5;
    sim.b.gap = 10;
    sim.running = true;
    reached.delete('fin:' + end);
    for (const button of paths[aspect][end].split(' ')) {
      for (let i = 0; i < 48; i++) sim.step(1 / 60, {
        press: i ? {} : { [button]: true }, hold: {}, mx: 0, mz: button === 'dodge' ? -1 : 0
      });
    }
    // SIGIL resolves its link on the first delayed volley.
    if (aspect === 'weaver' && end === 'crescent') advance(sim, 12);
    assert.ok(reached.has('fin:' + end), aspect + ' ' + end);
  }

  sim.reset();
  sim.running = true;
  sim.p.hp = 50;
  sim.tryAction('guard');
  sim.strike('sweep', 1, 0, 0, true);
  assert.equal(sim.p.hp, 50 + PLAYER.parry.heal + Number(aspect === 'warden'));
  sim.p.surge = 1;
  sim.addStag(1000);
  sim.stepBoss(1 / 60);
  assert.equal(sim.p.surge, aspect === 'breaker' ? 1.3 : 1);
  sim.p.surge = 1;
  sim.bleed(1, 'echo');
  assert.equal(sim.p.surge, aspect === 'weaver' ? 1.1 : 1);

  sim.reset();
  sim.running = true;
  sim.p.z = 1;
  sim.b.gap = 10;
  sim.p.surge = 5;
  const step = n => {
    for (let i = 0; i < n; i++) sim.step(1 / 60, { press: {}, hold: {}, mx: 0, mz: 0 });
  };
  sim.tryAction('s2');
  step(44);
  assert.equal(!!sim.wave, owns(kit, 'shatter'));
  sim.tryAction('heavy');
  step(65);
  assert.equal(sim.wave, null);
  sim.p.str = 3;
  sim.p.strT = 1;
  assert.equal(sim.starReady, owns(kit, 'star'));
  sim.tryAction('s1');
  step(120);
  sim.delayed.push({ t: 1 });
  sim.finCd = 7;
  sim.wave = { t: 1 };
}
assert.deepEqual(entries.filter(key => !reached.has(key)), []);
console.log('Reached', reached.size, 'book entries. Kit gates, passives, resets and Attack-only checks passed.');

const sv = { selectedAspect: 'warden', aspectBests: {}, tier: 0, bestGrade: 'A', bests: { 0: [90, 'B'] } };
migrateRecords(sv);
assert.deepEqual(sv.aspectBests.warden[0], { time: 90, grade: 'A' });
assert.equal(recordClear(sv, 95, 'S'), true);
assert.equal(recordClear(sv, 80, 'C'), false);
sv.selectedAspect = 'breaker';
assert.equal(recordClear(sv, 110, 'B'), true);
sv.tier = 1;
recordClear(sv, 120, 'A');
migrateRecords(sv);
assert.deepEqual(sv.aspectBests.warden[0], { time: 80, grade: 'S' });
assert.deepEqual(sv.aspectBests.breaker[0], { time: 110, grade: 'B' });
assert.deepEqual(sv.aspectBests.breaker[1], { time: 120, grade: 'A' });
assert.deepEqual(sv.bests[0], [80, 'C']);
assert.equal(sv.bestGrade, 'S');
console.log('Legacy records, independent improvements and tier isolation passed.');

// Every starting offset must find each distinct name before repeating one.
for (const id of Object.keys(COMBOS)) {
  const names = new Set([0, 1, 2].map(v => keyOf(id, v)));
  for (let start = 0; start < 3; start++) {
    const book = {};
    let cursor = start;
    for (let i = 0; i < names.size; i++) {
      const v = nextVariant(id, book, cursor);
      const key = keyOf(id, v);
      assert.ok(!book[key], key);
      book[key] = i ? 1 : 2;
      cursor = (v + 1) % 3;
    }
    for (let i = 0; i < 3; i++) assert.equal(nextVariant(id, book, i), i);
  }
}
console.log('Undiscovered variants and completed book rotations passed.');

// Advance gameplay frames, excluding hitstop just as the link timers do.
function setup(aspect, weapon = 'hammer') {
  const s = new Sim(() => {});
  Object.assign(s.stats, { aspect, weapon });
  s.reset();
  s.b.gap = 10;
  s.p.z = 1;
  s.p.surge = 5;
  s.running = true;
  return s;
}
function advance(s, frames, button) {
  const input = { press: button ? { [button]: true } : {}, hold: {}, mx: 0, mz: -1 };
  for (let i = 0; i < frames; i++) {
    while (s.hitstop > 0) s.step(1 / 60, { ...input, press: {} });
    s.step(1 / 60, input);
    input.press = {};
  }
}

for (const weapon of ['sword', 'blades', 'hammer']) {
  for (const [aspect, starter, next] of [
    ['breaker', 'heavy', 'light'], ['breaker', 'light', 'heavy'],
    ['breaker', 's3', 'heavy'], ['weaver', 's3', 'light'], ['weaver', 's3', 'heavy'],
    ['warden', 's1', 'light'], ['breaker', 's2', 'heavy']
  ]) {
    const s = setup(aspect, weapon);
    // Exercise the slowest light-chain swing, including the hammer's .74s recovery.
    if (starter === 'light') {
      s.p.comboT = 1;
      s.p.combo = s.W.combo.length - 2;
    }
    advance(s, 1, starter);
    for (let i = 0; i < 90 && !s.canAttack(); i++) advance(s, 1);
    assert.ok(s.canAttack());
    assert.equal(s.linkTime(next), 1);
    advance(s, 58);
    assert.ok(s.linkTime(next) > 0 && s.linkTime(next) < .04);
    advance(s, 1, next);
    assert.equal(s.p.lk?.to, next, [weapon, aspect, starter, next].join(' '));
  }
}

// Weaver can cancel ignition into a skill before a weapon is available.
const ignition = setup('weaver');
advance(ignition, 1, 's3');
advance(ignition, 25);
assert.ok(ignition.linkTime('rift') < 1);
assert.equal(ignition.linkTime('light'), 1);
advance(ignition, 53);
assert.equal(ignition.linkTime('rift'), 0);
assert.ok(ignition.linkTime('light') > 0);

for (const aspect of ['breaker', 'weaver']) {
  for (const frames of [99, 104]) {
    const s = setup(aspect);
    s.p.surge = 3;
    advance(s, 1, 's1');
    advance(s, frames);
    assert.equal(s.linkTime('heavy'), 0);
    assert.equal(s.crossReady, frames === 99);
    advance(s, 1, 's2');
    assert.equal(s.p.cross, frames === 99);
    assert.equal(s.p.lk?.id, frames === 99 ? 'rift>crescent' : undefined);
  }
}

for (const aspect of Object.keys(ASPECTS)) {
  const s = setup(aspect);
  const cost = s.W.heavy.cost;
  s.p.st = cost + PLAYER.dodge.cost;
  s.p.stDelay = PLAYER.regenDelay;
  advance(s, 1, 'dodge');
  advance(s, 17);
  assert.equal(s.p.st, cost);
  advance(s, 1, 'heavy');
  if (aspect === 'weaver') {
    assert.equal(s.p.st, cost);
    assert.equal(s.p.lk, null);
  } else {
    assert.equal(s.p.st, 0);
    assert.equal(s.p.lk.id, 'dodge>heavy');
    advance(s, 30);
    assert.ok(s.s.dealt > 0);
  }
}
for (const next of ['light', 'heavy']) {
  const s = setup('breaker');
  const cost = next === 'light' ? s.W.combo[0].cost : s.W.heavy.cost;
  s.p.st = cost + PLAYER.reserve - 1;
  s.tryAction(next);
  assert.equal(s.p.state, 'free');
  s.mark(next);
  s.tryAction(next);
  assert.equal(s.p.state, 'free');
  s.mark(next === 'light' ? 'heavy' : 'light');
  advance(s, 61);
  s.p.st = cost;
  s.tryAction(next);
  assert.equal(s.p.state, 'free');
  s.mark(next === 'light' ? 'heavy' : 'light');
  s.p.st = cost - 1;
  s.tryAction(next);
  assert.equal(s.p.state, 'free');
  assert.equal(s.linkTime(next), 0);
  s.mark(next === 'light' ? 'heavy' : 'light');
  s.p.st = cost;
  s.tryAction(next);
  assert.equal(s.p.st, 0);
  assert.equal(s.p.lk.to, next);
}
// A third button consumed between the two moves closes the starter, even
// when the skill fails. The previous link still counts toward a finisher.
const interrupted = setup('breaker');
interrupted.mark('light');
interrupted.tryAction('heavy');
advance(interrupted, 50);
interrupted.p.surge = 0;
advance(interrupted, 1, 's2');
assert.deepEqual(interrupted.p.seen, ['light>heavy']);
assert.equal(interrupted.linkTime('light'), 0);
interrupted.p.st = interrupted.W.combo[0].cost;
interrupted.tryAction('light');
assert.equal(interrupted.p.state, 'heavy');

// A buffered press during the hammer's recovery still gets the link.
const buffered = setup('breaker');
advance(buffered, 40, 'heavy');
advance(buffered, 10, 'light');
assert.equal(buffered.p.lk?.id, 'heavy>light');
console.log('Actionable weapon windows, Crossmoon, Dodge → Heavy, neutral reserves and interrupted inputs passed.');

assert.equal(entries.length, 56);
assert.equal(reached.size, 56);
assert.equal(Object.keys(COMBOS).length, 24);
assert.equal(Object.keys(FINISHERS).length, 4);
const skills = Object.values(ASPECTS).flatMap(kit => Object.values(kit.skills));
assert.equal(skills.join(' '), 'WARD LANCE AEGIS CHARGE QUAKE WRATH RIFT SIGIL PHASE');
function cast(aspect, slot, z = 1) {
  const s = setup(aspect, 'sword');
  s.p.z = z;
  s.events = [];
  s.emit = (name, d) => s.events.push({ name, d, at: s.time });
  s.count = name => s.events.filter(e => e.name === name).length;
  s.tryAction(slot);
  if (slot === 's3') assert.equal(s.p.od, aspect === 'weaver' ? 6.5 : 7);
  else assert.equal(s.p.surge, slot === 's1' ? 4 : 3);
  return s;
}

const ward = cast('warden','s1');
advance(ward, 26);
ward.p.st = 40;
assert.equal(ward.strike('hammer', 30, 0, 0, false), 'parried');
assert.ok(ward.p.st > 40 && ward.p.rip && ward.canAttack() && ward.b.stag === PLAYER.parry.stag);
advance(ward, 6);
assert.equal(ward.count('counterBurst'), 1);
assert.equal(ward.count('thrust'), 0);
const thrust = cast('warden','s1');
advance(thrust, 27);
assert.ok(thrust.count('thrust') === 1 && thrust.p.z < 1 && thrust.s.dealt > 0);

for (const action of ['heavy','guard']) {
  const lance = cast('warden','s2');
  advance(lance, 42);
  assert.ok(lance.b.m.judged.t > 3.5);
  const before = lance.b.stag;
  lance.tryAction(action);
  if (action === 'guard') lance.strike('sweep', 10, 0, 0, true);
  else advance(lance, 20);
  assert.equal(lance.b.m.judged, undefined);
  assert.equal(lance.b.stag-before, PLAYER.ward.bonus + (action === 'guard' ? PLAYER.parry : lance.W.heavy).stag);
}
for (const action of ['heavy','guard','dodge']) {
  const aegis = cast('warden','s3');
  advance(aegis, 42);
  assert.equal(aegis.p.swords, 3);
  aegis.tryAction(action, {}, 0);
  if (action !== 'heavy') aegis.strike('sweep', 10, 0, 0, true);
  assert.equal(aegis.p.swords, 2);
  advance(aegis, 66);
  assert.equal(aegis.s.sword, PLAYER.aegis.dmg);
  assert.equal(aegis.p.swords, 3);
  assert.equal(aegis.p.st, PLAYER.stamina);
}
const rush = cast('breaker','s1', 6);
advance(rush, 4);
assert.equal(rush.strike('sweep', 10, 0, 0, true), 'hit');
assert.ok(rush.p.hp < 100 && rush.p.state === 'rush');
advance(rush, 12);
assert.ok(rush.dist() < 3 && rush.p.z > rush.b.z && rush.b.stag === PLAYER.rush.stag);
const quake = cast('breaker','s2');
advance(quake, 15);
assert.equal(quake.wave.t, 2.8);
assert.ok(quake.wave.length > quake.dist());
advance(quake, 20);
advance(quake, 30, 'heavy');
assert.equal(quake.count('shatter'), 1);
assert.equal(quake.wave, null);
const wrath = cast('breaker','s3');
advance(wrath, 42);
wrath.strike('sweep', 15, 0, 0, false);
assert.equal(wrath.p.state, 'free');
advance(wrath, 30, 'light');
advance(wrath, 25, 'heavy');
assert.equal(wrath.count('tremor'), 2);
assert.equal(wrath.p.st, PLAYER.stamina);

const rift = cast('weaver','s1');
assert.ok(rift.p.z < rift.b.z && rift.clone.z === 1);
advance(rift, 30);
advance(rift, 10, 'light');
assert.equal(rift.count('mirror'), 0);
advance(rift, 20);
assert.ok(rift.s.mirror > 0 && !rift.clone && rift.events.find(e => e.name === 'mirror').d.z === 1);
const sigil = cast('weaver','s2');
advance(sigil, 20);
assert.ok(sigil.p.state === 'free' && sigil.portals.length === 1);
advance(sigil, 180);
const beats = sigil.events.filter(e => e.name === 'volley');
assert.equal(beats.length, 3);
assert.ok(beats.slice(1).every((e,i) => Math.abs(e.at-beats[i].at-PLAYER.sigil.beat)<.02));
assert.ok(!sigil.portals.length && sigil.s.volley > 0);
const phase = cast('weaver','s3');
advance(phase, 60);
assert.ok(Math.abs(phase.bt - .82) < .001);
advance(phase, 40, 'light');
assert.ok(phase.count('phaseEcho') === 3 && phase.s.phaseEcho > 0);
assert.equal(phase.p.st, PLAYER.stamina);
advance(phase, 292);
assert.equal(phase.bossRate, 1);
for (const s of [cast('weaver','s3'), rift, sigil, wrath, ward]) {
  s.stats.boss = 'veiled-blade';
  s.stats.aspect = 'warden';
  s.reset();
  assert.ok(s.duel && s.bossRate === 1 && !s.p.od && !s.p.swords && !s.clone && !s.wave);
  assert.equal(s.portals.length + s.delayed.length, 0);
}
console.log('Nine Aspect skills, Shatter, clock restoration and cross-boss resets passed.');
