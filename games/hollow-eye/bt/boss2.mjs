// Run from games/hollow-eye. Same player, seeds, skill bands and stats as base.mjs.
import assert from 'node:assert/strict';
import { ARENA, BOSS, WEAPONS } from '../src/data.js';
import { BLADE, bladeMoves, bladeStrings, duelGap, bossOf } from '../src/duel.js';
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
  assert.equal(events.filter(([e])=>e==='guardSpark').length,1);
  const warning=events.findIndex(([e])=>e==='guardSpark');
  assert.equal(events.slice(warning).filter(([e])=>e==='hit').length,1);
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
// Use the actual delayed Rift and both link directions, including a
// skill as the threshold hit. Verify a later encounter with the guard
// produces a water skid instead of a second consecutive counter.
for (const weapon of weapons) for (const evade of [false,true]) {
  sim.stats.weapon = weapon;
  sim.stats.aspect = 'weaver';
  reset();
  const {b,p} = sim;
  p.z=b.z+2.6; p.surge=5; b.gap=4;
  b.evadeNext=evade;
  for (const button of ['light','s1','light','s1']) {
    sim.tryAction(button);
    advance(()=>b.act || p.state==='free' && sim.hitstop<=0);
    if (b.act) break;
  }
  assert.ok(sim.s.links>=2);
  const cues = events.map(([name])=>name);
  assert.ok(cues.indexOf('guardSpark')>=0 && cues.indexOf('guardSpark')<cues.indexOf('tell'));
  assert.equal(b.evadeNext,!evade);
  if (evade) {
    assert.ok(b.act.hop && ['iai','thrust'].includes(b.act.id));
    advance(()=>!b.act.hop);
    assert.equal(sim.distanceBand(),'mid');
    assert.equal(cues.includes('deflect'),false);
    assert.equal(events.filter(([name])=>name==='skid').length,2);
  } else {
    assert.ok(b.act.counter && b.act.id==='cut' && cues.includes('deflect'));
  }
}
sim.stats.weapon='sword';
sim.stats.aspect='warden';
for (const protect of ['pending','break','planted','riposte','finisher','cooldown','thirdLink','stagger','linkedBreak','heavy','expired']) {
  reset();
  const {b,p,W}=sim;
  p.z=b.z+2.5;
  const heavy=protect==='heavy';
  sim.tryAction(heavy?'heavy':'light');
  const move=heavy?W.heavy:W.combo[0];
  b.pressure=2; b.lastContact=protect==='expired'?-1:sim.time;
  if (protect==='stagger') b.state='stagger';
  if (protect==='pending') sim.pendingStagger=true;
  if (protect==='break') b.stag=BOSS.stagger-1;
  if (protect==='planted') b.headDown=true;
  if (protect==='riposte') p.rip=.5;
  if (protect==='finisher') sim.delayed.push({t:.5,f:()=>{}});
  if (protect==='cooldown') b.deflectUntil=1;
  if (protect==='thirdLink'||protect==='linkedBreak') {
    p.lk={tier:protect==='thirdLink'?3:1,from:'rift',to:'light',id:'rift>light',q:1,v:0};
    if (protect==='linkedBreak') b.stag=BOSS.stagger-move.stag-.1;
  }
  p.t=move.hit;
  sim.stepAttack(1/60,move,heavy);
  assert.ok(b.hp<b.maxHp && !b.act,protect);
  if (protect==='break'||protect==='linkedBreak') assert.ok(sim.pendingStagger);
  if (protect==='thirdLink') assert.equal(sim.s.fins,1);
}
// Guarded armor trades give less posture than a committed punish.
sim.stats.weapon='hammer';
for (const aspect of ['warden','weaver']) {
  sim.stats.aspect=aspect;
  reset();
  sim.b.guardUntil=1;
  sim.hitBoss(10,10,'heavy');
  const trade=sim.b.stag;
  sim.b.stag=0;
  sim.b.headDown=true;
  sim.hitBoss(10,10,'heavy',0,true,0,true);
  assert.ok(trade<sim.b.stag && sim.s.punishes===1);
  reset();
  sim.p.z=sim.b.z+3;
  sim.b.queue=['cut'];
  advance(()=>sim.b.act && sim.b.act.tell-sim.b.act.t<.07);
  sim.tryAction('dodge',{mx:1,mz:0},1);
  advance(()=>sim.b.act.done);
  assert.equal(sim.s.perfects,1);
  assert.ok(sim.b.stag>trade);
}
sim.stats.weapon='sword';
sim.stats.aspect='warden';
// A passing rear contact is safe. Staying in the cone earns one
// telegraphed reverse cut. Front pressure alone never triggers it.
for (const rear of [false,true]) {
  reset();
  const b = sim.b;
  b.gap=3;
  for(let i=0;i<24&&!b.act;i++) {
    const d=rear?-3:3;
    sim.p.x=b.x+d*Math.sin(b.yaw);
    sim.p.z=b.z+d*Math.cos(b.yaw);
    sim.step(1/60,input);
    if(i<10) assert.ok(!b.act);
  }
  if (rear) {
    assert.equal(b.act.id,'reverse');
    advance(()=>b.act.done);
    assert.equal(sim.s.hits,1);
  } else assert.ok(!b.act);
}
for (const id of ['iai','feint','mist','vault','rise','low','cleave']) {
  reset();
  const b=sim.b;
  sim.p.z=b.z+(['mist','vault'].includes(id)?15:['iai','feint'].includes(id)?9:3);
  b.queue=[id];
  advance(()=>!!b.act);
  const c=b.act;
  if (id==='mist') {
    advance(()=>c.hidden);
    advance(()=>c.emerged);
    assert.ok(!c.hidden && c.tell-c.t>.6 && sim.dist()<4);
  }
  if (id==='feint') { advance(()=>c.t>.2); assert.ok(Math.abs(b.x)>1); }
  if (id==='vault') { advance(()=>c.t>.6); assert.ok(b.air && b.y>1 && b.y<2); }
  advance(()=>c.locked);
  const yaw=b.yaw;
  advance(()=>c.stage===2);
  assert.equal(b.yaw,yaw);
  assert.ok(!b.air && !b.headDown);
  assert.equal(sim.s.hits,1,id);
  if (id==='iai') assert.ok(b.z>sim.p.z);
  advance(()=>!b.act);
  assert.equal(sim.s.hits,1,id);
}
reset();
sim.b.queue=['iai'];
advance(()=>sim.b.act?.locked);
sim.p.x+=3;
advance(()=>sim.b.act.done);
assert.equal(sim.s.hits,0);
console.log('PASS: linked pressure, warning, evade, back-slash, Iai, feint, Mist-Step and vault');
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
  if(id!=='ink') assert.ok(Math.abs(sim.dist()-duelGap)<.01);
  if(id==='step') assert.equal(events.filter(([e])=>e==='mist').length,2);
}
reset();
sim.b.z=14.8; sim.p.z=15.8; sim.b.gap=4;
advance(()=>{
  assert.ok(Math.hypot(sim.b.x,sim.b.z)<=14.901);
  return sim.time>3;
});
console.log('PASS: pressure deflect, counter parry/dodge, protected hits, orbit, hop, lock and boundary');
// Coincident spawns, contact at the wall and sustained forward pressure.
assert.ok(duelGap>=2.5 && duelGap<Math.min(...weapons.map(w=>WEAPONS[w].reach)));
for (const z of [0,14.8]) {
  reset();
  sim.b.z=sim.p.z=z; sim.b.gap=4;
  for(let i=0;i<120;i++) {
    sim.step(1/60,{...input,mx:Math.sin(sim.toBoss()),mz:Math.cos(sim.toBoss())});
    assert.ok(sim.dist()>=duelGap-1e-6);
    assert.ok(Math.hypot(sim.p.x,sim.p.z)<=ARENA.radius-.599);
    assert.ok(Math.hypot(sim.b.x,sim.b.z)<=ARENA.radius-1.599);
  }
}
for(const id of Object.keys(bladeMoves)) {
  reset();
  sim.p.z=sim.b.z+3; sim.b.queue=[id]; sim.p.inv=4;
  advance(()=>{
    const c=sim.b.act;
    if(!sim.b.air && !(id==='iai' && c?.stage===1))
      assert.ok(sim.dist()>=duelGap-1e-6,id);
    return c?.stage===2;
  });
  if(['mist','iai','step'].includes(id)) {
    assert.ok(sim.b.act.emerged && !sim.b.act.hidden);
    assert.equal(events.filter(([e])=>e==='mist').length,2);
  }
}
for(const string of bladeStrings) {
  const ids=string.split(' ');
  sim.practice={id:ids[0],speed:1,string};
  reset();
  sim.p.z=sim.b.z+3; sim.p.inv=20;
  for(const [i,id] of ids.entries()) {
    advance(()=>!!sim.b.act);
    assert.equal(sim.b.act.id,id);
    assert.equal(sim.b.act.last,i===ids.length-1);
    assert.equal(sim.pr.streak,0);
    advance(()=>!sim.b.act);
  }
  advance(()=>sim.pr.streak===1);
  assert.deepEqual(sim.b.queue,ids);
}
console.log('PASS: duel separation, dash exits and',bladeStrings.length,'full string drills');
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
