// Run from games/hollow-eye. Same player, seeds, skill bands and stats as base.mjs.
import assert from 'node:assert/strict';
import { BOSS, WEAPONS } from '../src/data.js';
import { BLADE, bladeMoves, bossOf } from '../src/duel.js';
import { ASPECTS } from '../src/aspects.js';
import { Sim } from '../src/sim.js';
import { migrateRecords, recordClear } from '../src/mastery.js';
import { many, av, rngOf } from './human.mjs';
import { MIX, mashFight } from './masher.mjs';

const N = Number(process.env.N || 120);
assert.ok(Number.isInteger(N) && N > 0);
const skills = [.2,.4,.6,.8,1], aspects = Object.keys(ASPECTS), weapons = Object.keys(WEAPONS);
const input = { press:{}, hold:{}, mx:0, mz:0 };
const events = [];
const sim = new Sim((name, data) => events.push([name, data]), rngOf(17));
function reset(boss = BLADE) {
  sim.stats.boss = boss;
  sim.reset();
  sim.running = true;
  events.length = 0;
}
function advance(until) {
  for (let i=0; i<300; i++) {
    sim.step(1/60, input);
    if (until()) return;
  }
  assert.fail('Timeout waiting for ' + until);
}

assert.equal(bossOf('__proto__'), BOSS.id);
for (const id of Object.keys(bladeMoves)) {
  reset();
  sim.b.queue.push(id);
  advance(() => sim.b.act?.stage === 1);
  assert.deepEqual(events.filter(([e]) => e === 'tell' || e === 'glint').map(([e]) => e), ['tell','glint']);
  if (id === 'step') assert.ok(sim.b.act.locked);
  if (id === 'plunge') assert.ok(sim.b.air && sim.b.act.zone);
  // Interrupt each tell, including Moonfall in flight, with a phase change.
  sim.hitBoss(1e6, 200, 'heavy');
  assert.equal(sim.b.state, 'trans');
  assert.equal(sim.b.phase, 1);
  assert.equal(sim.b.act, null);
  assert.equal(sim.b.air, false);
  assert.equal(sim.pendingStagger, false);
}
// Observe the real phase openers, including the airborne capstone, at
// every tier. Boss #1's Nightmare move pool must never enter this queue.
for (const tier of [0,1,2]) {
  sim.stats.tier = tier;
  for (const [phase, opener] of [['cut','cut'], ['step','cut'], ['cut','cut','cut','plunge']].entries()) {
    reset();
    sim.b.phase = phase;
    sim.b.gap = 0;
    advance(() => sim.b.n === 1);
    assert.deepEqual(sim.b.queue, opener);
    for (const id of opener) {
      advance(() => sim.b.act?.id === id);
      assert.ok(sim.b.act.tell >= .55);
      advance(() => !sim.b.act);
    }
    assert.equal(sim.hand.state,'rest');
  }
}
sim.stats.tier = 0;
// Use real buffered light swings against a neutral opponent. A clash spends
// that strike exactly once and offers both normal white-tell answers.
for (const weapon of weapons) for (const defense of ['guard','dodge']) {
  sim.stats.weapon = weapon;
  reset();
  sim.b.gap = 3;
  sim.p.z = sim.b.z+2.6;
  for (let i=0; i<120 && !sim.b.act; i++) {
    sim.step(1/60, {...input,press:{light:true}});
  }
  const c = sim.b.act;
  assert.ok(c?.counter && c.last && sim.hitstop>0,weapon);
  assert.equal(events.filter(([e])=>e==='deflect').length,1);
  assert.equal(events.filter(([e])=>e==='hit').length,weapon==='hammer'?1:weapon==='blades'?3:2);
  assert.ok(events.find(([e,d])=>e==='tell' && d.parry && d.dur>=.56));
  assert.equal(sim.s.links||0,0);
  advance(()=>c.tell-c.t<.1);
  sim.tryAction(defense,{mx:1,mz:0},1);
  advance(()=>c.done);
  assert.equal(sim.p.hp,sim.p.maxHp);
  if (defense==='guard') assert.ok(sim.b.headDown && sim.s.parries===1);
  else assert.equal(sim.s.perfects,1);
}
sim.stats.weapon='sword';
for (const protect of ['pending','break','planted','riposte','finisher','cooldown','linked']) {
  reset();
  const {b,p,W}=sim;
  p.z=b.z+2.5;
  sim.tryAction('light');
  b.pressure=5; b.lastLight=sim.time;
  if (protect==='pending') sim.pendingStagger=true;
  if (protect==='break') b.stag=BOSS.stagger-1;
  if (protect==='planted') b.headDown=true;
  if (protect==='riposte') p.rip=.5;
  if (protect==='finisher') sim.delayed.push({t:.5,f:()=>{}});
  if (protect==='cooldown') b.deflectUntil=1;
  if (protect==='linked') p.lk={tier:1,from:'heavy',to:'light',id:'heavy>light',q:1,v:0};
  p.t=W.combo[0].hit;
  sim.stepAttack(1/60,W.combo[0],false);
  assert.ok(b.hp<b.maxHp && !b.act,protect);
  if (protect==='break') assert.ok(sim.pendingStagger);
}
reset();
sim.p.z=sim.b.z+3;
advance(()=>sim.time>.55);
assert.ok(Math.abs(sim.b.x)>.5 && sim.b.move>0);
for (const id of ['step','ink','thrust']) {
  reset();
  sim.p.z=sim.b.z+3;
  sim.b.queue=[id];
  advance(()=>sim.b.y>.25);
  assert.ok(!sim.b.air && sim.b.act.hop);
  advance(()=>sim.b.act.locked);
  assert.ok(sim.dist()>4.6 && sim.b.y===0);
  assert.equal(events.filter(([e])=>e==='skid').length,2);
  const locked=sim.b.yaw;
  advance(()=>sim.b.act.stage===2);
  assert.equal(sim.b.yaw,locked);
  if(id!=='ink') assert.ok(sim.dist()<2.5);
}
reset();
sim.b.z=14.8; sim.p.z=15.8; sim.b.gap=4;
advance(()=>{
  assert.ok(Math.hypot(sim.b.x,sim.b.z)<=14.901);
  return sim.time>3;
});
console.log('PASS: pressure deflect, counter parry/dodge, protected hits, orbit, hop, lock and boundary');
sim.practice = { id:'hand', speed:1 };
reset();
assert.equal(sim.practice,null);
sim.practice = { id:'ink', speed:1 };
reset(BOSS.id);
assert.equal(sim.practice,null);
reset();
sim.brand('crescent',2);
sim.b.queue.push('thrust');
advance(() => !!sim.b.act);
assert.ok(sim.b.act.tell > bladeMoves.thrust.tell);
assert.equal(sim.b.m.slow, undefined);

for (const defense of ['guard','dodge']) {
  reset();
  sim.b.queue.push('ink');
  advance(() => sim.b.act?.travel > 7.2);
  sim.tryAction(defense,{mx:0,mz:-1},1);
  advance(() => sim.b.act?.done);
  assert.equal(sim.p.hp, sim.p.maxHp);
  assert.equal(defense === 'guard' ? sim.s.parries : sim.s.perfects, 1);
}
reset();
sim.b.queue.push('cut','cut');
advance(() => sim.b.act?.last && sim.b.act.tell-sim.b.act.t < .1);
sim.tryAction('guard');
advance(() => sim.b.headDown);
assert.equal(sim.s.parries, 1);
advance(() => sim.canAttack());
sim.tryAction('heavy');
advance(() => sim.s.punishes === 1);
assert.equal(sim.s.links, 1);
assert.ok(sim.b.m.crack);
assert.ok(sim.p.surge > 1);
reset();
sim.b.queue.push('plunge');
advance(() => sim.b.headDown);
assert.equal(sim.b.y, 0);
assert.equal(sim.b.air, false);
assert.ok(sim.b.act.end-sim.b.act.t >= 2);
sim.addStag(1000);
advance(() => sim.b.state === 'stagger');
advance(() => sim.p.state === 'free');
sim.tryAction('exec');
advance(() => sim.s.execs === 1);

for (const boss of [BLADE, BOSS.id, BLADE, BLADE]) {
  sim.b.queue.push('ink');
  sim.b.m.burn = { t:1 };
  sim.b.headDown = sim.pendingStagger = true;
  sim.beam = sim.wave = {};
  sim.lateRing = 1;
  sim.delayed.push({t:0,f:()=>assert.fail('stale delayed hit')});
  sim.zones.push({}); sim.rings.push({});
  reset(boss);
  const fresh = new Sim(()=>{});
  fresh.stats.boss = boss; fresh.reset();
  for (const field of ['p','b','s','duel','boss','pendingStagger','beam','lateRing','wave','delayed',
    'zones','rings','waves','hand','handQ','hitstop','slowT','clash','bt','finCd','used']) {
    assert.deepEqual(sim[field],fresh[field],field);
  }
  advance(() => !!sim.b.act);
  assert.equal(sim.b.act.id, boss === BLADE ? 'cut' : 'sweep');
}
const save = { tier:0, bests:{0:[75,'B']}, bestGrade:'A', aspectBests:{}, bladeBests:{}, selectedAspect:'warden' };
migrateRecords(save);
const eye = structuredClone(save);
save.selectedBoss = BLADE;
for (const aspect of aspects) {
  save.selectedAspect = aspect;
  for (let tier=0; tier<3; tier++) {
    save.tier = tier;
    const time = 90+tier+10*aspects.indexOf(aspect);
    assert.ok(recordClear(save,time+1,'S'));
    assert.ok(!recordClear(save,time,'C'));
    assert.deepEqual(save.bladeBests[aspect][tier], {time,grade:'S'});
  }
}
migrateRecords(save);
for (const field of ['bests','bestGrade','aspectBests','best','bestRank']) assert.deepEqual(save[field],eye[field]);
console.log('PASS: telegraphs, interruptions, ink parry/dodge, Heavy, Break, rematch, switch and legacy records');

const mean = values => values.reduce((a,b)=>a+b,0)/values.length;
const pct = value => (100*value).toFixed(1);
function checkCurve(id,curve) {
  console.log(id,curve.map(pct).join(' / '),pct(mean(curve)));
  assert.ok(curve.every((v,i)=>!i||v>curve[i-1]),id+' skill progression');
  assert.ok(mean(curve)>=.60 && mean(curve)<=.68,id+' mean outside target');
}
const rows = [], wins = Object.fromEntries(Object.keys(MIX).map(k=>[k,0]));
console.log('Base N =',N,'per cell. Skill',skills.join(' / '),'and mean (%)');
for (const aspect of aspects) for (const weapon of weapons) {
  const stats = { boss:BLADE, aspect, weapon, str:1, vit:1, foc:1 };
  const curve = skills.map(q=>{
    const results = many(N,q,{links:.6,use:['s1','s2']},stats);
    assert.ok(!results.some(r=>r.to),'fight timed out');
    return av(results,r=>r.win);
  });
  checkCurve(aspect+' '+weapon,curve);
  rows.push({aspect,weapon,curve});
  for (const m of Object.keys(MIX)) for (let seed=1;seed<=N;seed++) {
    const result = mashFight(m,stats,seed);
    wins[m] += Number(result.win);
    if (m === 'attack') assert.equal(result.n+result.fin,0);
  }
}
console.log('Mash wins per',N*rows.length,'trials',wins,'Attack-only links and finishers: 0');
for (const [profile,count] of Object.entries(wins)) assert.equal(count,0,profile);
for (const id of [...aspects,...weapons,'all']) {
  const subset = rows.filter(r=>id==='all'||r.aspect===id||r.weapon===id);
  const curve = skills.map((_,i)=>mean(subset.map(r=>r.curve[i])));
  checkCurve(id,curve);
}
console.log('PASS: all mash profiles and skill curves');
