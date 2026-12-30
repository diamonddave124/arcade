import assert from 'node:assert/strict';
import { ASPECTS, aspectOf, owns } from '../src/aspects.js';
import { BOOK, COMBOS, FINISHERS, keyOf, pageOf } from '../src/combos.js';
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
