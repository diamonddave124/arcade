import { curses, modifiers, toggleGrace, selectOaths } from '../src/oaths.js';
import assert from 'node:assert/strict';
import { CombatTrial } from '../src/trial.js';
import { Sim } from '../src/sim.js';
import { ASPECTS } from '../src/aspects.js';
import { BoonBus, duos, boons, keysFor, primers, wires } from '../src/boons.js';
import { Gauntlet, graceLoss, reduction } from '../src/gauntlet.js';
import { migrateRecords } from '../src/mastery.js';

const input = { press:{}, hold:{}, mx:0, mz:0 };
function setup(aspect, ids) {
  const s = new Sim(()=>{});
  Object.assign(s.stats,{aspect,weapon:'sword'});
  s.reset();
  s.boons = new BoonBus(s,ids);
  s.b.gap = 10;
  s.p.z = 1;
  s.p.surge = 5;
  s.running = true;
  return s;
}
function advance(s,n) { while(n--) s.step(1/60,input); }
function procs(s,...expected) {
  assert.deepEqual(Object.keys(s.boons.ready).sort(), expected.sort());
}
assert.equal(Object.keys(boons).length,25);
for (const b of Object.values(boons)) assert.ok(b.text.split(' ').length<=8);
for (const aspect of Object.keys(ASPECTS)) {
  const pool = [...primers,...wires,...keysFor(aspect)];
  assert.equal(pool.length,12);
  const s = setup(aspect,pool);
  for (let i=0;i<100;i++) {
    s.tryAction('light');
    advance(s,1);
  }
  assert.ok(s.s.dealt>0);
  procs(s);
  for (const [pair,move] of Object.entries(s.kit.moves)) {
    const k = setup(aspect,['shards','brand','rush']);
    const [from,to] = pair.split('>');
    k.p.od = 2;
    k.p.swords = 2;
    k.wave = {cross:false};
    k.connect({from,to,move,tier:1,q:0,anchor:{x:0,z:0},gate:{x:0,z:0,n:1},powered:true});
    procs(k,'shards','brand');
    advance(k,60);
    procs(k,'shards','brand','rush');
    assert.equal(k.boons.drain,.5);
    assert.ok(k.p.od>3 && k.s.boon===104);
    k.boons.emit('onHeavyHit');
    advance(k,6);
    assert.equal(k.s.boon,284);
    assert.equal(k.boons.branded,false);
    k.time+=3;
    assert.equal(k.boons.drain,1);
  }
  for (const opener of primers) for (const altar of ['mend','greed','vow']) {
    const sv = {selectedAspect:aspect,weapon:'sword'};
    const r = new Gauntlet(sv);
    assert.ok(r.draft().every(id=>primers.includes(id)));
    r.choose(opener);
    const fight = setup(aspect,[]);
    const hp = fight.b.hp;
    r.enter(fight);
    assert.equal(fight.b.hp,hp*.78);
    assert.equal(fight.p.flasks,5);
    fight.p.hp=30; fight.p.flasks=2; fight.phaseShift();
    r.endRound(fight,true,sv);
    assert.equal(r.hp,55);
    const draft = r.draft();
    const linked = draft.find(id=>wires.includes(id)&&r.synergy(id));
    assert.ok(linked);
    r.choose(linked);
    assert.deepEqual(r.draft(),['mend','greed','vow']);
    r.choose(altar);
    if (altar==='greed') r.choose(r.draft()[0]);
    fight.reset();
    r.enter(fight);
    assert.equal(fight.b.hp,hp*.88);
    assert.equal(fight.p.hp,altar==='mend'?100:55);
    assert.equal(fight.p.flasks,altar==='mend'?3:2);
    r.endRound(fight,true,sv);
    const final = r.draft();
    const keys = keysFor(aspect);
    assert.equal(final.length,3);
    assert.ok(keys.every(id=>final.includes(id)));
    const extra = final.find(id=>!keys.includes(id));
    assert.ok(!r.owned.includes(extra) && (duos[extra] || (wires.includes(extra) && r.synergy(extra))));
    r.choose(keys[0]);
    fight.reset();
    r.enter(fight);
    assert.equal(fight.b.hp,hp);
    fight.time=200;
    r.endRound(fight,true,sv);
    assert.deepEqual(sv.gauntlet,{completed:1,fastest:200,bestGrade:'S'});
    fight.reset();
    assert.ok(!fight.boons && !fight.delayed.length && fight.incoming===1);
    assert.deepEqual(new Gauntlet(sv).owned,[]);
  }
}
const ward = setup('warden',['bolt','gilded','pulse']);
ward.tryAction('s1');
procs(ward);
ward.strike('hammer',20,0,0,false);
procs(ward,'gilded','bolt');
advance(ward,36);
assert.equal(ward.s.boon,182);
const lance = setup('warden',['gilded','bolt','fault']);
lance.tryAction('s2');
advance(lance,60);
procs(lance,'gilded');
const aegis = setup('warden',['pulse','gilded']);
aegis.p.od=3;
aegis.tryAction('guard');
aegis.strike('sweep',20,0,0,true);
procs(aegis,'pulse');
for (const slot of ['s1','s2']) {
  const breaker = setup('breaker',['after','fault','wake']);
  breaker.tryAction(slot);
  advance(breaker,45);
  procs(breaker,...(slot==='s1'?['after','fault']:['fault']));
  breaker.boons.emit('onComboLand');
  assert.ok(!breaker.boons.ready.wake);
  breaker.p.od=1;
  breaker.boons.emit('onComboLand');
  assert.ok(breaker.boons.ready.wake);
}
const blink = setup('weaver',['echo','phantom']);
blink.tryAction('s1');
procs(blink,'echo','phantom');
assert.equal(blink.delayed.filter(d=>d.shot==='blue' && Math.abs(d.z-1)<.001).length,2);
advance(blink,24);
assert.equal(blink.s.boon,230);
const portal = setup('weaver',['rift','shards']);
portal.tryAction('s2');
advance(portal,110);
procs(portal,'rift');
portal.portals.length=portal.delayed.length=0;
portal.boons.emit('onComboLand');
advance(portal,20);
assert.equal(portal.s.boon,52*2.5);

const solo = setup('weaver',['rift']);
solo.boons.emit('onSigilHit');
solo.boons.combo(60,10);
advance(solo,12);
assert.equal(solo.s.boon,30);
assert.equal(solo.boons.charged,false);

const chain = setup('warden',['mirror','double','bolt','fault','conduit','siphon']);
chain.p.surge=0;
chain.boons.emit('onPerfectDodge',null,1);
chain.boons.emit('onParry',null,2);
procs(chain);
for (let i=0;i<100;i++) {
  chain.boons.emit('onPerfectDodge');
  chain.boons.emit('onComboLand');
}
procs(chain,'mirror','double','bolt','fault');
assert.equal(chain.delayed.length,2);
advance(chain,8);
assert.equal(chain.p.surge,0);
chain.boons.emit('onParry');
assert.equal(chain.delayed.length,0);
advance(chain,1);
chain.boons.emit('onParry');
chain.boons.emit('onHeavyHit');
advance(chain,5);
assert.equal(chain.p.surge,.5);
chain.addStag(500);
advance(chain,1);
assert.equal(chain.p.surge,2.5);
const legacy = {lvl:5,lay:{heavy:[2,3,4,.8]},bests:{0:[80,'A']},bestGrade:'S',aspectBests:{}};
migrateRecords(legacy);
const original = JSON.stringify(legacy);
graceLoss(legacy);
assert.equal(reduction(legacy),0);
assert.equal(JSON.stringify(legacy),original);
legacy.grace=true;
for(let i=0;i<15;i++){
  assert.equal(reduction(legacy),Math.min(20+i*4,60));
  graceLoss(legacy);
}
const assisted = new Gauntlet(legacy);
const target = setup('warden',[]);
target.stats.grace=60;
target.reset();
assisted.owned=['bolt','vow'];
assisted.enter(target);
assert.equal(target.p.flasks,6);
target.takeDamage(50);
assert.equal(target.p.hp,76);
target.running=true;
target.boons.emit('onParry');
advance(target,5);
assert.equal(target.s.boon,78*1.75);
assert.equal(target.b.stag,21*1.75);
assisted.round=3;
assisted.endRound(target,true,legacy);
assert.deepEqual(legacy.gauntlet,{completed:1});
assert.equal(assisted.grade,undefined);
assert.equal(legacy.bestGrade,'S');
assert.deepEqual(legacy.lay.heavy,[2,3,4,.8]);
assert.equal(legacy.bestHeat,undefined);
assert.equal(legacy.apexClears,undefined);
const ids = curses.map(([id])=>id);
assert.deepEqual([...new Set(Array.from({length:1<<ids.length},(_,mask)=>
  modifiers(ids.filter((_,i)=>mask & (1<<i))).heat))].sort((a,b)=>a-b),
  [0,1,2,3,4,5,6,7,8,9,10,11,12]);
const oathSave = {weapon:'sword',selectedAspect:'warden',grace:true};
selectOaths(oathSave,ids);
assert.deepEqual(oathSave.activeOaths,[]);
oathSave.gauntlet = {completed:1};
selectOaths(oathSave,ids);
assert.equal(oathSave.grace,false);
toggleGrace(oathSave);
assert.deepEqual(oathSave.activeOaths,[]);
oathSave.activeOaths = ids;
const hot = new Gauntlet(oathSave);
assert.equal(hot.grace,0);
assert.deepEqual(hot.mods,{heat:12,apex:true,timing:.82,cards:2,speed:1.12,heal:.5,damage:1.15,stagger:.78,surge:.82});
const heated = setup('warden',[]);
hot.enter(heated);
assert.equal(heated.bossRate,1.12);
assert.equal(heated.incoming,1.15);
heated.p.surge = 0;
heated.addSurge(1);
assert.equal(heated.p.surge,.82);
heated.p.od = 1;
heated.boons.restore(1);
assert.equal(heated.p.od,1+.82*heated.powerTime/5);
heated.p.od = 0;
heated.tryAction("guard");
assert.equal(heated.p.win,.235*.82);
for (const {id} of hot.order) for (const enabled of [false,true]) {
  const s = new Sim(()=>{});
  s.stats.boss = id;
  s.reset();
  s.running = true;
  if (enabled) hot.enter(s);
  s.b.queue = [s.eye ? 'sweep' : s.duel ? 'cut' : 'shear'];
  advance(s,1);
  const act = s.b.act, tick = (enabled ? 1.12 : 1)/60;
  s.p.inv = 3;
  for (const frames of [0,Math.ceil((act.tell+.3)/tick)]) {
    advance(s,frames);
    assert.equal(s.b.act,act);
    const t = act.t;
    advance(s,1);
    assert.ok(Math.abs(act.t-t-tick)<1e-9,id);
  }
  s.pendingStagger = true;
  s.stepBoss(0);
  advance(s,enabled ? 233 : 299);
  assert.equal(s.b.state,'stagger',id);
  advance(s,2);
  assert.equal(s.b.state,'idle',id);
}
heated.p.hp = 10;
hot.endRound(heated,true,oathSave);
assert.equal(hot.hp,10+heated.p.maxHp/8);
for (const stage of ['second','greed','final']) {
  hot.stage = stage;
  const hand = hot.draft();
  assert.equal(new Set(hand).size,2);
  assert.equal(hand,hot.draft());
  hot.choose(hand[0]);
}
hot.round = 3;
hot.endRound(heated,false,oathSave);
assert.equal(oathSave.bestHeat,undefined);
assert.equal(oathSave.apexClears,undefined);
hot.endRound(heated,true,oathSave);
assert.equal(oathSave.bestHeat,12);
assert.equal(oathSave.apexClears,1);
assert.deepEqual(oathSave.bestHeatByWeapon,{sword:12});
for (const practice of [null,{speed:1}]) {
  heated.practice = practice;
  heated.reset();
  assert.deepEqual(heated.oaths,modifiers());
  assert.equal(heated.incoming,1);
  assert.equal(heated.apex,false);
  assert.equal(heated.bossRate,1);
}
console.log('PASS: 24 Boons + Glass Vow, 15 pairs, depth, cooldown, drafts, endurance, GRACE and legacy records');

// Drive real commitments through the fixed step. No timeouts independent of
// the boss clock, even when a parry freezes both combatants.
function remix(boss,queue,activeOaths=['apex','haste','relentless'],phase=1) {
  const events = [];
  const s = new Sim((name,data)=>events.push({name,data,at:s.time}),()=>.5);
  Object.assign(s.stats,{boss,weapon:'sword',aspect:'breaker'});
  s.reset();
  const hp = s.b.hp;
  if (activeOaths) {
    const r = new Gauntlet({gauntlet:{completed:1},activeOaths},()=>0);
    r.round = r.order.findIndex(e=>e.id===boss)+1;
    r.enter(s);
    assert.equal(s.b.hp,hp*[.78,.88,1][r.round-1]);
  }
  s.running=true;
  if (s.b.readyUntil) {
    advance(s,77);
    assert.ok(!s.b.act && !events.some(e=>e.name==='tell'));
  }
  s.b.phase=phase;
  s.b.queue=queue.split(' ');
  s.b.gap=10;
  s.p.z=s.b.z+4;
  s.events=name=>events.filter(e=>e.name===name);
  return s;
}
function until(s,condition) {
  for(let i=0;i<300;i++) {
    if (condition()) return;
    advance(s,1);
  }
  assert.fail(s.boss+' missed '+condition);
}
const [eye,blade,sting] = new Gauntlet({},()=>0).order.map(e=>e.id);
const attacks = [[eye,'sweep'],[blade,'rise cut cleave'],[sting,'impale']];
for (const [boss,queue] of attacks) {
  // Compare actual windups, releases and hit outcomes in base and unheated runs.
  const traces = [null,[]].map(oaths=>{
    const s = remix(boss,queue,oaths);
    const trace=[];
    for(let i=0;i<210;i++) {
      advance(s,1);
      const c=s.b.act;
      assert.ok(!s.apex && !c?.pulse && !c?.silk);
      trace.push([c?.id,c?.stage,c?.tell,c?.t,s.dist(),s.p.hp]);
    }
    return trace;
  });
  assert.deepEqual(...traces);
  if (boss!==sting) {
    const opening=remix(boss,queue,['apex'],0);
    advance(opening,210);
    assert.equal(opening.events('pulse').length,0);
    assert.ok(!opening.events('tell').some(e=>e.data.dur===1.12));
  }
  for(const reset of ['phase','finish','restart']) {
    const s=remix(boss,queue);
    until(s,()=>s.b.act?.pulse || s.b.act?.silk);
    if(reset==='restart') {
      s.reset();
      assert.ok(!s.apex && !s.boons);
      s.running=true;
      s.b.gap=10;
    } else {
      if(reset==='finish') s.b.phase=2;
      s.hitBoss(1e6,0,'light',0);
      assert.equal(s.b.state,reset==='finish'?'finish':'trans');
    }
    assert.equal(s.b.act,null);
    advance(s,120);
    assert.equal(s.events('pulse').length,0);
    assert.ok(!s.events('steel').some(e=>e.data.id==='cut'));
  }
}
for (const id of ['sweep','hammer','beam']) {
  const s=remix(eye,id);
  s.p.inv=4;
  until(s,()=>s.b.act?.pulse);
  s.p.inv=0;
  until(s,()=>s.events('pulse').length);
  assert.equal(s.events('glint').filter(e=>e.data.echo).length,1);
  assert.equal(s.s.hits,1);
  advance(s,60);
  assert.equal(s.events('pulse').length,1);
}
for (const short of [true,false]) {
  const s=remix(eye,'sweep');
  until(s,()=>s.b.act?.pulse);
  const trial=new CombatTrial(s,{trialProgress(){},trialCue(){}},s.aspect,short);
  s.practice=trial.practice;
  trial.stage();
  assert.ok(!s.apex && !s.boons && !s.b.act && s.bossRate===1);
  advance(s,120);
  assert.equal(s.events('pulse').length,0);
  assert.equal(s.b.act?.tell,short ? undefined : .9);
}
const twice=remix(eye,'sweep');
twice.handQ=[0];
until(twice,()=>twice.b.act?.t>=twice.b.act?.tell+.035);
twice.tryAction('guard');
until(twice,()=>twice.b.act?.pulse?.glint);
assert.equal(twice.s.parries,1);
assert.equal(twice.hand.state,'rest');
advance(twice,10);
twice.tryAction('guard');
until(twice,()=>twice.s.parries===2);
assert.equal(twice.s.hits,0);
assert.ok(twice.pendingStagger);
const punish=remix(eye,'sweep');
until(punish,()=>punish.b.act?.t>=punish.b.act?.tell+.035);
punish.tryAction('guard');
until(punish,()=>punish.b.act?.pulse);
punish.tryAction('s1');
until(punish,()=>punish.b.state==='stagger');
assert.equal(punish.events('interruptPulse').length,1);
assert.equal(punish.events('pulse').length,0);
const silk=remix(blade,'rise cut cleave');
silk.p.inv=2;
until(silk,()=>silk.b.act?.silk);
assert.deepEqual(silk.b.queue,[]);
silk.p.z=silk.b.z+8;
silk.p.inv=0;
const cut=silk.b.act;
until(silk,()=>cut.tell-cut.t<.18);
assert.equal(silk.dist(),8);
silk.tryAction('guard');
until(silk,()=>silk.b.state==='stagger');
assert.ok(silk.dist()<4 && silk.s.parries===1 && silk.s.hits===0);
for(const id of ['impale','crusher','quarry','skitter']) {
  const s=remix(sting,id);
  s.p.inv=3;
  until(s,()=>s.b.act?.pulse);
  assert.ok(!s.b.act.wave);
  s.p.inv=0;
  advance(s,80);
  assert.equal(s.events('pulse').length,1);
  assert.equal(s.s.hits,1);
}
for(const action of ['move','s1']) {
  const s=remix(sting,'impale');
  s.p.inv=2;
  until(s,()=>s.b.act?.pulse);
  s.p.inv=0;
  if(action==='s1') s.tryAction('s1');
  for(let i=0;i<80;i++) s.step(1/60,{...input,mx:Number(action==='move')});
  assert.equal(s.s.hits,0);
  assert.equal(s.events('pulse').length,Number(action==='move'));
}
console.log('PASS: Apex isolation, Echo Gaze, Feint-to-Silk, Quarry Aftershock, interrupts and resets');
