import { multiplier } from '../src/oaths.js';
import assert from 'node:assert/strict';
import { BoonBus, duos } from '../src/boons.js';
import { Gauntlet } from '../src/gauntlet.js';
import { draft as renderDraft } from '../src/gauntlet-ui.js';
import { loadProgress, purchase, payout, tally, vault } from '../src/progression.js';
import { loadSave, saveGame } from '../src/save.js';
import { Sim } from '../src/sim.js';

const legacy = {lvl:5, xp:20, wins:1, best:90, bestRank:'A', lay:{heavy:[2,3,4,.8]},
  book:{old:1}, selectedAspect:'breaker', weapon:'hammer', gauntlet:{completed:2}};
const key = 'hollow-eye-1', storage = new Map([[key,JSON.stringify(legacy)]]);
globalThis.localStorage = { getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v) };
const sv = loadSave();
for (const [k,v] of Object.entries(legacy)) assert.deepEqual(sv[k],v);
assert.deepEqual(sv.activeOaths,[]);
assert.equal(sv.bestHeat,0);
assert.equal(sv.apexClears,0);
saveGame({...sv,activeOaths:['apex'],grace:true,bestHeat:10,apexClears:3,bestHeatByWeapon:{sword:12,hammer:99,blades:-1}});
const apex = loadSave();
assert.deepEqual(apex.activeOaths,['apex']);
assert.equal(apex.grace,false);
assert.equal(apex.bestHeat,10);
assert.deepEqual(apex.bestHeatByWeapon,{sword:12,hammer:12});
assert.equal(apex.apexClears,3);
for (const grace of [true,false]) {
  const sv = {...apex,activeOaths:[],gauntlet:{completed:2},grace};
  const r = new Gauntlet(sv);
  r.round=3;
  r.endRound(new Sim(()=>{}),true,sv);
  assert.equal(sv.apexClears,3);
}
saveGame({...apex,gauntlet:{completed:0},grace:true,apexClears:1.5});
assert.deepEqual(loadSave().activeOaths,[]);
assert.equal(loadSave().grace,true);
assert.equal(loadSave().apexClears,0);
assert.deepEqual(sv.bestHeatByWeapon,{});
saveGame({...sv,grace:true,activeOaths:['haste','haste','bad'],bestHeat:33,bestHeatByWeapon:{hammer:4}});
const restored = loadSave();
assert.deepEqual(restored.activeOaths,['haste']);
assert.equal(restored.grace,false);
assert.equal(restored.bestHeat,12);
assert.deepEqual(restored.bestHeatByWeapon,{hammer:4});
saveGame(sv);
for (let heat=0;heat<=12;heat++) {
  assert.equal(multiplier(heat),1+.1*heat);
  for (const rounds of [0,3]) {
    const total = {rounds,stripped:rounds||.5,parries:0,perfects:0};
    const earn = h => payout({...sv},total,false,h).earned;
    assert.equal(earn(heat),Math.round(earn(0)*multiplier(heat)));
  }
}
assert.equal(sv.embers,0);
assert.equal(sv.palette,'standard');
assert.deepEqual(sv.vaultUnlocks,[]);
assert.equal(new Set(sv.bounties).size,3);
assert.equal(purchase(sv,'dying'),false);

const orders = new Set();
for (let seed=0;seed<16;seed++) {
  const run = new Gauntlet(sv,()=>seed/16);
  orders.add(run.order.map(b=>b.id).join());
  for (const scale of [.78,.88,1]) {
    const s = new Sim(()=>{});
    s.stats.boss = run.boss.id;
    s.reset();
    const base = s.b.hp;
    run.enter(s);
    assert.equal(s.b.hp,base*scale);
    assert.equal(s.b.maxHp,s.b.hp);
    if (run.round>1) assert.equal(s.b.readyUntil,1.3);
    run.round++;
  }
}
assert.deepEqual(orders,new Set(['hollow-eye,veiled-blade,marrow-sting','veiled-blade,hollow-eye,marrow-sting']));

function draftMarkup(run) {
  let markup;
  const noop = () => {};
  renderDraft({screen: html => { markup = html; },tap: noop},run,noop,noop,noop);
  return markup;
}

// Two eligible Duos compete for one slot in a fully unlocked GREED pool.
const positions = new Set();
for (let seed=1;seed<=128;seed++) {
  let state = seed;
  const rng = () => (state = state*16807 % 2147483647)/2147483647;
  const run = new Gauntlet({...sv,vaultUnlocks:Object.keys(vault)},rng);
  run.owned = ['bolt','mirror','fault','double'];
  run.stage = 'altar';
  run.choose('greed');
  const greed = run.draft();
  assert.equal(greed.length,3);
  assert.equal(new Set(greed).size,3);
  assert.ok(greed.includes('storm'), 'missing GREED Duo at seed '+seed);
  assert.ok(!greed.includes('chain'));
  assert.deepEqual(run.offered,new Set(greed));
  positions.add(greed.indexOf('storm'));

  const savedState = state;
  const screen = draftMarkup(run);
  assert.ok(screen.includes('data-pick="storm"'), 'GREED still shows its original Duo after dealing');
  assert.equal(draftMarkup(run),screen,'reopening GREED preserves all cards in order');
  assert.equal(state,savedState,'rendering a dealt hand does not roll again');
  assert.deepEqual(run.offered,new Set(greed));

  run.choose(greed.find(id=>id!=='storm'));
  run.stage = 'final';
  const final = run.draft();
  assert.ok(final.includes('chain') && !final.includes('storm'));
  assert.deepEqual(run.offered,new Set([...greed,...final]));
  const capstone = draftMarkup(run);
  assert.ok(capstone.includes('data-pick="chain"'));
  assert.equal(draftMarkup(run),capstone);
  assert.deepEqual(run.offered,new Set([...greed,...final]));
}
assert.equal(positions.size,3);

function fight(...ids) {
  const s = new Sim(()=>{});
  s.boons = new BoonBus(s,ids);
  s.running = true;
  s.b.gap = 10;
  s.p.z = 1;
  return s;
}
function step(s,n) {
  while(n--) s.step(1/60,{press:{},hold:{},mx:0,mz:0});
}
const pairs = [
  ['storm','bolt','mirror','onParry'], ['storm','bolt','mirror','onPerfectDodge'],
  ['chain','fault','double','onComboLand'], ['overload','shards','conduit','onComboLand'],
  ['eclipse','brand','siphon','onHeavyHit'], ['eclipse','brand','rush','onParry']
];
for (const [id,a,b,event] of pairs) {
  for (const stage of ['opening','second','altar','greed','final','fight','results']) {
    for (const owned of [[a],[b],[a,b]]) {
      const r = Object.assign(new Gauntlet(sv),{stage,owned});
      const eligible = owned.length===2 && ['second','greed','final'].includes(stage);
      const hand = r.draft();
      assert.equal(hand.includes(id),eligible);
      assert.deepEqual(r.draft(),hand);
      if (eligible) assert.ok(r.offered.has(id));
    }
  }
  const s = fight(a,b,id);
  const bus = s.boons;
  s.p.st=10;
  const fire = depth => {
    if (id==='eclipse') bus.branded=true;
    bus.emit(event,null,depth);
  };
  fire(2);
  assert.deepEqual(bus.ready,{});
  fire(0);
  assert.equal(bus.ready[id],.15);
  const count = s.delayed.length;
  assert.ok(count>0);
  if (id==='overload') {
    assert.equal(count,4);
    assert.equal(s.p.surge,1);
    for (const shot of s.delayed) shot.f();
    assert.equal(s.p.surge,2.25);
  }
  if (id==='storm') assert.equal(count,3); // base bolt + twins
  if (id==='chain') assert.ok(bus.spikes.some(w=>w.length>7) && s.delayed.some(d=>d.t>.3));
  if (id==='eclipse') assert.equal(s.p.st,50);
  s.time=.149;
  fire(0);
  assert.equal(s.delayed.length,count);
  s.time=.15;
  fire(1);
  assert.equal(bus.ready[id],.3);
}
const all = fight(...Object.keys(duos),...Object.keys(vault),'siphon');
for (let i=0;i<180;i++) { all.tryAction('light'); step(all,1); }
assert.ok(all.s.dealt>0);
all.hitBoss(5,500,'light',0);
step(all,15);
assert.equal(all.s.breaks,1);
assert.deepEqual(all.boons.ready,{});
const recursion = fight('mirror','bolt','crown');
recursion.b.stag=129;
recursion.boons.emit('onPerfectDodge');
step(recursion,10);
assert.equal(recursion.s.breaks,1);
assert.ok(!recursion.boons.ready.crown);

function pool(unlocks) {
  const cards = new Set();
  let seed = 99;
  const rng = () => (seed = seed*16807 % 2147483647)/2147483647;
  for (let i=0;i<64;i++) {
    const run = new Gauntlet({...sv,vaultUnlocks:unlocks},rng);
    run.choose('bolt');
    run.stage='second';
    const offer = run.draft();
    assert.equal(new Set(offer).size,3);
    offer.forEach(id=>cards.add(id));
  }
  return Object.keys(vault).filter(id=>cards.has(id));
}
assert.deepEqual(pool([]),[]);
assert.deepEqual(pool(Object.keys(vault)),Object.keys(vault));
const emberRun = new Gauntlet(sv,()=>0);
emberRun.owned = ['dying'];
const low = new Sim(()=>{});
emberRun.enter(low);
low.p.surge = 0;
low.takeDamage(.75*low.p.maxHp);
assert.equal(low.p.hp,.25*low.p.maxHp);
assert.equal(low.p.surge,2,'Dying Ember triggers at exactly 25% HP');
assert.ok(low.p.inv>0);
low.time += 6;
low.takeDamage(1);
assert.equal(low.p.surge,2,'Dying Ember is spent for Round 1');

emberRun.endRound(low,true,sv);
assert.equal(emberRun.round,2);
// The normal round-clear heal lifts HP above 25%. Seed a low carryover
// to exercise the first hit from below the threshold through round entry.
emberRun.hp = .2*low.p.maxHp;
low.reset();
emberRun.enter(low);
assert.ok(low.p.hp < .25*low.p.maxHp);
low.p.surge = 0;
low.takeDamage(1);
assert.equal(low.p.surge,2,'Dying Ember resets and triggers from low HP in Round 2');
assert.ok(low.p.inv>0);
low.time += 6;
low.takeDamage(1);
assert.equal(low.p.surge,2,'Dying Ember is spent for Round 2');

for (const excess of [0,1]) {
  // Use a fresh Round 2 entry so a spent proc cannot mask a lethal trigger.
  const lethal = new Sim(()=>{});
  emberRun.enter(lethal);
  lethal.p.surge = 0;
  lethal.takeDamage(lethal.p.hp+excess);
  assert.ok(lethal.p.hp<=0);
  assert.equal(lethal.p.surge,0,'Lethal damage never grants Surge');
  assert.equal(lethal.p.inv,0,'Lethal damage never grants the shield');
}
const heavy = fight('tithe','double','fault');
heavy.p.hp=50;
heavy.boons.emit('onComboLand');
assert.equal(heavy.p.hp,50);
for (const [t,hp] of [[0,53],[3.999,53],[4,56]]) {
  heavy.time=t;
  heavy.hitBoss(1,0,'heavy',0);
  assert.equal(heavy.p.hp,hp);
}
const dodge = fight('quicksilver');
dodge.p.st=10;
dodge.boons.emit('onPerfectDodge');
assert.equal(dodge.p.st,31);
assert.deepEqual(dodge.delayed.map(d=>d.shot),['blue','blue']);
const broken = fight('crown');
broken.addStag(500);
step(broken,1);
assert.equal(broken.delayed.filter(d=>d.shot==='spear').length,3);
step(broken,30);
assert.equal(broken.s.boon,204);

// A first-round defeat pays once, even without touching the boss.
for (const grace of [true,false]) {
  const fresh = loadSave();
  fresh.grace = grace;
  const first = new Gauntlet(fresh);
  const s = fight();
  first.enter(s);
  first.endRound(s,false,fresh);
  assert.equal(first.stage,'results');
  assert.equal(payout(fresh,first.total,first.grace).earned,grace ? 5 : 6);
}

const run = new Gauntlet(sv);
const loss = fight();
sv.bounties=['parries','perfects','combos'];
Object.assign(loss.s,{parries:4,perfects:3,combos:2});
loss.b.hp*=.5;
const assisted = payout(sv,tally(loss,false),true);
assert.equal(assisted.earned,5+10+14+36);
assert.equal(assisted.done.length,3);
assert.equal(new Set(sv.bounties).size,3);
assert.ok(sv.bounties.every(id=>!assisted.done.includes(id)));
sv.bounties=['advance','rounds','altar'];
run.enter(loss);
run.endRound(loss,true,sv);
run.choose('mirror');
run.choose('greed');
run.endRound(fight(),false,sv);
const fell = payout(sv,run.total,false);
assert.equal(fell.earned,Math.round((5+20+14+10)*1.2)+36);
sv.bounties=['rounds','stripped','fins'];
const win = fight();
win.s.fins=1;
const won = payout(sv,tally(win,true),false);
assert.equal(won.earned,42+36);
assert.equal(sv.embers,assisted.earned+fell.earned+won.earned);
assert.ok(purchase(sv,'dying') && purchase(sv,'obsidian'));
const balance = sv.embers;
assert.ok(!purchase(sv,'dying') && purchase(sv,'standard') && purchase(sv,'obsidian'));
assert.equal(sv.embers,balance);
saveGame(sv);
assert.deepEqual(loadSave(),sv);
assert.equal(storage.size,1);
const bad = {embers:-1,bounties:['fins','fins','invalid'],palette:'obsidian',vaultUnlocks:{}};
loadProgress(bad);
assert.equal(bad.embers,0);
assert.equal(bad.palette,'standard');
assert.equal(new Set(bad.bounties).size,3);
console.log('PASS: orders, round HP, Duo gates, Attack, depth, timers, Vault, rewards, rotation and legacy saves');
