import assert from 'node:assert/strict';
import { ARENA, BOSS, PLAYER } from '../src/data.js';
import { BLADE } from '../src/duel.js';
import { Sim } from '../src/sim.js';

const idle = { press: {}, hold: {}, mx: 0, mz: 0 };
function fight(boss, roll = .5, tier = 0) {
  const s = new Sim(() => {}, () => roll);
  Object.assign(s.stats, { boss, tier });
  s.reset();
  s.running = true;
  s.p.z = s.b.z + 3;
  return s;
}
function until(s, check, frames = 240) {
  for (let i = 0; i < frames; i++) {
    s.step(1/60, idle);
    if (check()) return;
  }
  assert.fail('Timed out waiting for ' + check);
}

for (const boss of [BOSS.id, BLADE]) {
  const blade = boss === BLADE, swing = blade ? 'cut' : 'sweep';
  const follow = blade ? ['cut','draw','thrust','rise','low','cleave','reverse','feint'] : ['sweep','hammer','clash','lie'];
  for (const next of follow) {
    for (const retreat of [true, false]) {
      const s = fight(boss);
      s.b.queue = [swing, next, swing];
      s.p.inv = 3;
      until(s, () => s.b.act?.stage === 2);
      if (retreat) s.p.z = ARENA.radius - .6;
      const gap = s.b.gap;
      until(s, () => !s.b.act);
      assert.equal(s.b.gap, gap);
      assert.deepEqual(s.b.queue, retreat ? [] : [next, swing]);
      s.step(1/60, idle);
      if (retreat) assert.ok(!s.b.act && s.b.move);
      else assert.equal(s.b.act.id, next);
    }
  }

  // A successful defense against the last hit leaves time for a real flask.
  for (const defense of ['guard','dodge']) {
    const s = fight(boss);
    s.p.hp = 30;
    s.b.queue = [swing];
    until(s, () => s.b.act && s.b.act.tell - s.b.act.t < (blade ? .07 : -.07));
    s.tryAction(defense, { mx: 0, mz: 1 }, 1);
    until(s, () => (s.s.parries || s.s.perfects) && s.p.state === 'free');
    const hp = s.p.hp;
    s.step(1/60, { ...idle, press: { heal: true } });
    until(s, () => s.s.flasksUsed, 50);
    assert.equal(s.p.hp, hp + PLAYER.flaskHeal);
    assert.equal(s.s.hits, 0);
  }

  for (const tier of [0,1,2]) for (const phase of [0,1,2]) {
    const seen = new Set();
    for (const roll of blade ? [.1,.35,.5,.95] : [.1,.5,.95]) {
      const s = fight(boss, roll, tier);
      s.b.phase = phase;
      s.b.gap = 0;
      s.p.z = ARENA.radius - .6;
      until(s, () => !!s.b.act, 3);
      seen.add(s.b.act.id);
      assert.ok(s.b.act.tell >= (s.b.act.id === 'erupt' ? .35 : .55));
      until(s, () => s.s.hits > 0);
    }
    assert.deepEqual(seen, new Set(blade ? ['step','mist','vault','ink'] :
      tier ? ['erupt','lightning','leap'] : ['erupt','lightning']));
  }
  const mid = new Set();
  for (const roll of blade ? [.1,.35,.65,.9] : [.1,.9]) {
    const s = fight(boss, roll);
    s.b.phase = 1;
    s.b.n = 4;
    s.b.gap = 0;
    s.p.z = s.b.z + 9;
    until(s, () => !!s.b.act, 3);
    mid.add(s.b.act.id);
  }
  assert.deepEqual(mid, new Set(blade ? ['step','iai','feint','thrust'] : ['hammer','erupt']));

  // Keep ranged follow-ups and gap closers, even across the entire arena.
  for (const id of blade ? ['ink','step','plunge','vault','mist','iai'] : ['erupt','lightning','leap']) {
    const s = fight(boss);
    s.b.queue = [swing, id];
    s.p.inv = 3;
    until(s, () => s.b.act?.stage === 2);
    s.p.z = ARENA.radius - .6;
    until(s, () => !s.b.act);
    assert.deepEqual(s.b.queue, [id]);
  }
  const drill = fight(boss);
  drill.practice = { id: swing, speed: 1 };
  drill.p.z = 15;
  drill.b.gap = 0;
  until(drill, () => !!drill.b.act, 3);
  assert.equal(drill.b.act.id, swing);
}
// Force a roll at the upper endpoint with both the HP-gated gaze
// and the previous lightning string excluded at the end of the pool.
{
  const s = fight(BOSS.id, 1);
  s.b.n = BOSS.opening.length;
  s.b.lastS = 4;
  s.pick();
  assert.equal(s.b.lastS, 3);
  assert.deepEqual(s.handQ, [s.bt]);
}
// A burn on the same frame as a parried Grinding Arm must release input.
for (const phase of [1,2]) {
  const s = fight(BOSS.id);
  s.b.phase = phase;
  s.b.hp = s.floor() * s.b.maxHp + 1;
  s.beginClash();
  s.bleed(2, 'burn');
  assert.equal(s.clash, null);
  assert.notEqual(s.p.state, 'clash');
  if (phase === 2) {
    s.tryAction('light');
    assert.equal(s.over, 'finisher');
  } else assert.equal(s.b.state, 'trans');
}
console.log('PASS: clash interruption, melee aborts, pursuit, continued strings, healing, wall pressure and practice');
