// One seeded, stratified smoke sample per kit, using the shared human and mash inputs.
import assert from 'node:assert/strict';
import { ASPECTS } from '../src/aspects.js';
import { WEAPONS } from '../src/data.js';
import { STING } from '../src/sting.js';
import { Sim } from '../src/sim.js';
import { recordClear, bossRecord } from '../src/mastery.js';
import { fight } from './human.mjs';
import { mashFight, MIX } from './masher.mjs';

const s = new Sim(()=>{});
s.stats.boss=STING;
s.reset();
s.running=true;
s.p.z=s.b.z+3;
s.b.queue=['impale'];
s.stepBoss(1/60);
s.stepBoss(.92);
s.tryAction('guard');
s.stepBoss(.13);
assert.ok(s.b.headDown && s.b.act.pinned);
assert.ok(s.b.act.end-s.b.act.t>=2);
s.endAct();
s.b.queue=['shear','shear'];
s.stepBoss(1/60);
for (let i=0;i<50;i++) s.stepBoss(1/60);
assert.ok(s.b.act.done);
s.p.z+=6;
for (let i=0;i<14;i++) s.stepBoss(1/60);
assert.equal(s.b.queue.length,0);
for (const threshold of [.66,.33,0]) {
  s.b.state='idle';
  s.bleed(s.b.maxHp,'burn');
  assert.equal(s.b.hp,s.b.maxHp*threshold);
}
assert.equal(s.b.state,'finish');
const sv={selectedBoss:STING,selectedAspect:'warden',tier:0,stingBests:{},best:93,bestGrade:'B'};
recordClear(sv,120,'S',[{time:42,hits:1}]);
assert.deepEqual(bossRecord(sv),{time:'120s',grade:'S'});
assert.equal(sv.bestGrade,'B');
assert.equal(sv.best,93);

const N=Number(process.env.N || 75);
assert.ok(Number.isInteger(N) && N>=60 && N<=80);
const rates=[];
let mashWins=0, attackLinks=0, attackFinishers=0;
const weapons=process.argv.length>2 ? process.argv.slice(2) : Object.keys(WEAPONS);
assert.ok(weapons.every(id=>Object.hasOwn(WEAPONS,id)));
for (const weapon of weapons) for (const aspect of Object.keys(ASPECTS)) {
  const stats={boss:STING,weapon,aspect,str:1,vit:1,foc:1};
  let wins=0;
  for (let i=0;i<N;i++) {
    const result=fight((i%5+1)/5,{links:.6,use:['s1','s2']},stats,i+1);
    assert.ok(!result.to,'fight timeout');
    wins+=Number(result.win);
    for (const mix of Object.keys(MIX)) {
      const r=mashFight(mix,stats,i+1);
      if (r.win) console.error("Mash win", {weapon,aspect,mix,seed:i+1});
      mashWins+=Number(r.win);
      if (mix==='attack') {
        attackLinks+=r.n;
        attackFinishers+=r.fin;
      }
    }
  }
  console.log(weapon,aspect,wins+'/'+N);
  rates.push(wins/N);
}
console.log({mashWins,attackLinks,attackFinishers});
assert.equal(mashWins+attackLinks+attackFinishers,0);
assert.ok(rates.every(rate=>rate>=.5 && rate<=.78));
