import assert from 'node:assert/strict';
import { ASPECTS, aspectOf } from '../src/aspects.js';
import { BOOK, COMBOS, unlockWings, keyOf, nextVariant, pageOf } from '../src/combos.js';
import { PLAYER } from '../src/data.js';
import { migrateRecords, recordClear } from '../src/mastery.js';
import { Sim } from '../src/sim.js';
import { mashFight } from './masher.mjs';

const entries = BOOK.flatMap((_, i) => pageOf(i).keys);
const reached = new Set();
const sim = new Sim(() => {});
const expected = {
  warden: ['Riposte','Verdict','Sanctuary','Judgement','Bastion','Crownfall'],
  breaker: ['Battering Ram','Ruin','Cinder Crush','Cataclysm','Faultline','Anvil'],
  weaver: ['Mirror Cut','Phantom Rend','Thread Barrage','Collapse','Loom','Eclipse']
};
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
  const names = expected[aspect];
  for (const from of ['rift','crescent','light','heavy','parry','dodge','overdrive']) {
    for (const to of ['rift','crescent','light','heavy']) {
      const pair = from+'>'+to;
      if (COMBOS[pair]) continue;
      const allowed = ['rift>light','rift>heavy','crescent>light','crescent>heavy',
        aspect === 'weaver' ? 'crescent>rift' : 'rift>crescent'];
      assert.equal(kit.pairs.has(pair), allowed.includes(pair), aspect+' '+pair);
      if (!allowed.includes(pair)) {
        sim.mark(from);
        assert.equal(sim.link(to), null);
        continue;
      }
      for (const powered of [false,true]) for (const weapon of ['sword','blades','hammer']) {
        const s = setup(aspect,weapon), hits = [], finishes = [], strikes = [];
        s.emit = (event,d) => {
          assert.ok(!['link','star','starEnd','shatter'].includes(event), event);
          if (event==='comboHit') hits.push(d);
          if (event==='finStart') finishes.push(d);
          if (event==='finHit') strikes.push(d);
        };
        if (powered) advance(s,42,'s3');
        advance(s,36,from==='rift'?'s1':'s2');
        advance(s,78,({rift:'s1',crescent:'s2'})[to] || to);
        const label = [aspect,pair,weapon,powered].join(' ');
        assert.deepEqual(hits.map(h=>h.move.name), [names[allowed.indexOf(pair)]], label);
        assert.equal(hits[0].id,aspect+':'+pair);
        reached.add(hits[0].id);
        assert.deepEqual(finishes.map(f=>f.name), powered ? [names[5]] : [],label);
        if (powered) {
          assert.equal(finishes[0].key, aspect+':fin');
          reached.add(finishes[0].key);
          assert.equal(strikes.length, {warden:3,breaker:1,weaver:6}[aspect]);
        }
        if (weapon==='blades' && ['light','heavy'].includes(to)) assert.ok(s.s.offhand>0);
        if (aspect==='weaver' && from==='crescent') assert.equal(s.portals.length,0);
        if (aspect==='weaver' && to==='light' && from==='crescent') assert.ok(s.s.volley>0);
        if (aspect==='breaker' && to==='crescent') assert.ok(s.wave.cross);
        if (aspect==='warden' && to==='crescent') assert.ok(s.b.m.judged);
      }
    }
  }
  for (const id of Object.keys(COMBOS)) {
    const [from,to] = id.split('>');
    sim.mark(from);
    const lk = sim.link(to);
    assert.equal(!!lk,kit.pairs.has(id));
    assert.equal(lk?.move,undefined);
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

  const streak = setup(aspect,'sword');
  for (let i=0;i<3;i++) advance(streak,32,'light');
  advance(streak,45,'s1');
  assert.equal(streak.s.links || 0,0);
  assert.ok(['ward','rush','rift','free'].includes(streak.p.state));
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
    ['weaver', 's1', 'heavy'], ['weaver', 's2', 'light'],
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

for (const aspect of Object.keys(ASPECTS)) {
  const reverse = aspect === 'weaver', role = reverse ? 'rift' : 'crescent';
  const s = setup(aspect);
  advance(s,1,reverse ? 's2' : 's1');
  while (!s.canCancel()) advance(s,1);
  assert.equal(s.linkTime(role),1);
  advance(s,59);
  assert.ok(s.linkTime(role)>0);
  advance(s,2);
  assert.equal(s.linkTime(role),0);
  const follow = setup(aspect);
  advance(follow,38,'s1');
  follow.p.st = follow.W.heavy.cost;
  follow.p.stDelay = PLAYER.regenDelay;
  advance(follow,1,'heavy');
  assert.equal(follow.p.st,0);
  assert.equal(follow.p.lk.move.name,expected[aspect][1]);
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
console.log('Recovery-paused windows, follow-up reserves, buffered and interrupted inputs passed.');
assert.equal(BOOK.length,3);
assert.equal(entries.length,18);
assert.equal(reached.size,18);
const legacy = {looks:['ink','crimson'],book:{star:1,'fin:light':2,'rift>light:1':2}};
assert.equal(pageOf(0).has(legacy.book),0);
for (const key of reached) legacy.book[key] = 1;
assert.equal(unlockWings(legacy).length,5);
assert.deepEqual(unlockWings(legacy),[]);
assert.equal(legacy.looks[0],'ink');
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
  assert.ok(lance.b.stag-before >= PLAYER.ward.bonus + (action === 'guard' ? PLAYER.parry : lance.W.heavy).stag);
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
assert.equal(quake.count('shatter'), 0);
assert.equal(quake.impact.move.name,'Cataclysm');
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
assert.equal(rift.count('mirror'), 1);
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
const phantom = cast('weaver','s1');
advance(phantom,35);
advance(phantom,50,'heavy');
const delay = phantom.events.find(e=>e.name==='mirror').at - phantom.events.find(e=>e.name==='comboHit').at;
assert.ok(Math.abs(delay-.22)<1/60);
ward.tryAction('light');
assert.ok(ward.p.lk.counter && ward.p.t>0);
const ram = cast('breaker','s1');
advance(ram,32);
ram.tryAction('light');
ram.p.inv = 0;
ram.strike('sweep',20,0,0,true);
assert.equal(ram.p.state,'atk');
// An unbroken stream of presses cannot finance another automatic counter
// or rush with its armored follow-up. Clean pairs still recover Surge.
for (const aspect of ['warden','breaker']) {
  const s = setup(aspect);
  s.p.prT = 0;
  advance(s,1,'s1');
  if (aspect==='warden') {
    s.strike('sweep',10,0,0,true);
    assert.ok(s.b.stag < PLAYER.parry.stag);
    advance(s,6);
  } else advance(s,24);
  s.p.prT = s.time;
  const before = s.p.surge;
  advance(s,1,'light');
  assert.ok(s.p.lk.rushed);
  advance(s,32);
  assert.equal(s.p.surge,before);
}
const sanctuary = cast('warden','s2',10);
advance(sanctuary,50);
advance(sanctuary,1,'light');
assert.ok(sanctuary.dist()<3 && !sanctuary.b.m.judged);
for (const s of [cast('weaver','s3'), rift, sigil, wrath, ward]) {
  s.stats.boss = 'veiled-blade';
  s.stats.aspect = 'warden';
  s.reset();
  assert.ok(s.duel && s.bossRate === 1 && !s.p.od && !s.p.swords && !s.clone && !s.wave);
  assert.equal(s.portals.length + s.delayed.length, 0);
}
console.log('Nine Aspect skills, counters, anchors, armor, clock restoration and cross-boss resets passed.');
