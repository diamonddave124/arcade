// Level 10 with three points per stat, after unlocking Oaths.
// Full three-round attempts, including attrition, real drafts and both orders.
import assert from 'node:assert/strict';
import { ASPECTS } from '../src/aspects.js';
import { duos } from '../src/boons.js';
import { Gauntlet } from '../src/gauntlet.js';
import { Sim } from '../src/sim.js';
import { H, human, rngOf } from './human.mjs';
import { mashFight, MIX } from './masher.mjs';

class Hunter extends H {
  input(dt) {
    const i = super.input(dt);
    // The base bot spends WARD like an offensive dash. Also let it use its
    // real counter stance on a dodge decision, after the same reaction roll.
    if (this.s.aspect==='warden' && i.press.dodge && this.s.p.surge>=1 && this.r()<this.h.skills) {
      i.press={s1:true};
    }
    return i;
  }
  threats() {
    const threats = super.threats(), s = this.s, q = s.b.act?.pulse;
    if (q && (s.eye || Math.hypot(q.x-s.p.x,q.z-s.p.z)<q.r)) {
      threats.push({k:q,age:q.t,t:q.warn-q.t,parry:s.eye,zone:s.sting ? q : null});
    }
    for (const th of threats) th.t /= s.bossRate;
    return threats;
  }
}

const N = Number(process.env.N || 60);
assert.ok(Number.isInteger(N) && N>=60 && N<=80);
let mashWins=0, attackLinks=0, attackFinishers=0;
function attempt(aspect,i,mix) {
  const seed = (i+1)*7919, rng = rngOf(seed+13);
  const weapon = ['sword','blades','hammer'][i%3];
  const activeOaths = i%2 ? ['apex','haste','relentless'] : ['apex'];
  const sv = {weapon,selectedAspect:aspect,activeOaths,gauntlet:{completed:1}};
  const run = new Gauntlet(sv,rng);
  for (let n=1;n<=3;n++) {
    while (run.stage!=='fight') {
      const hand = run.draft();
      // Prioritize combo payloads, their amplifiers and Duo upgrades.
      const priorities = ['mend',...Object.keys(duos),'shards','brand','conduit','fault','bolt'];
      run.choose(priorities.find(id=>hand.includes(id)) || hand[0]);
    }
    const stats = {boss:run.boss.id,weapon,aspect,str:3,vit:3,foc:3};
    if (mix) {
      const r = mashFight(mix,stats,seed+n,6.5,null,run);
      if (mix==='attack') {
        attackLinks+=r.n;
        attackFinishers+=r.fin;
      }
      if (!r.win) return false;
    } else {
      const s = new Sim(()=>{},rng);
      s.stats=stats;
      s.reset();
      run.enter(s);
      s.b.gap=n===1 ? .7 : 0;
      s.running=true;
      const bot = new Hunter(s,human((i%5+1)/5,{links:.6,use:['s1','s2']}),rng);
      for (let k=0;!s.over && k<60*420;k++) s.step(1/60,bot.input(1/60));
      assert.ok(s.over,'timeout');
      run.endRound(s,s.over==='finisher',sv);
      if (s.over!=='finisher') return false;
    }
  }
  return true;
}

for (const aspect of Object.keys(ASPECTS)) {
  const wins=[0,0,0,0,0], stacks=[0,0];
  for (let i=0;i<N;i++) {
    if (attempt(aspect,i)) { wins[i%5]++; stacks[i%2]++; }
    for (const mix of Object.keys(MIX)) mashWins+=Number(attempt(aspect,i,mix));
  }
  console.log(aspect,stacks[0]+stacks[1]+'/'+N,{wins,stacks});
  const rate = (stacks[0]+stacks[1])/N;
  assert.ok(rate>=.5 && rate<=.78 && wins[4]>wins[0] && stacks.every(Boolean));
}
console.log({mashWins,attackLinks,attackFinishers});
assert.equal(mashWins+attackLinks+attackFinishers,0);
