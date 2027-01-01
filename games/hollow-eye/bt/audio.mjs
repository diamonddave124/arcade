import { BOOK } from '../src/combos.js';
import assert from 'node:assert/strict';
import { bladeMoves } from '../src/duel.js';
import { Audio } from '../src/audio.js';
import { BANK, RATE, render } from '../src/synth.js';

const names = ['swing','swingB','hit','hitB','hitH','punish','finSwords','finSun',
  'finHorizon','finWing','parry','deflect','hurt'];
const takes = [];
for (const name of names) {
  for (let v=0; v<BANK[name][2]; v++) {
    const b = render(name, v);
    assert.ok(b.every(Number.isFinite), name);
    const peak = b.reduce((m,x) => Math.max(m, Math.abs(x)), 0);
    assert.ok(peak>.04 && peak<=.481, name);
    assert.ok(b[0]===0);
    assert.ok(b.at(-1)===0);
    assert.ok(!takes.some(t => t.length===b.length && t.every((x,i)=>x===b[i])), name);
    takes.push(b);
  }
}

// Stress overlapping sword contacts at 10 attacks/s, before master compression.
for (const suffix of ['', 'B']) {
  const mix = new Float32Array(RATE*2);
  for (let i=0; i<16; i++) {
    for (const [name,delay] of [['swing',0],['hit',.07]]) {
      const b = render(name+suffix, i%3);
      const start = Math.round((i*.1+delay)*RATE);
      for (let j=0; j<b.length; j++) mix[start+j] += b[j];
    }
  }
  assert.ok(mix.every(x => Math.abs(x)<1));
}

const silent = new Audio();
silent.prepare();
silent.init();
silent.start();
for (const name of names) silent.play(name);
silent.finish('finSun');
silent.reset(true);
assert.equal(silent.ok,false);
console.log('PASS: distinct arcade cues, peak limits, rapid combos and silent headless playback');

// Compare scheduled warning gestures without opening an audio device.
for (const pitch of [1,1.25]) {
  const sound = new Audio(), notes = [];
  Object.assign(sound,{ok:true,on:true,last:{},yield:()=>{},now:()=>1,tone:(_,hz)=>notes.push(hz)});
  sound.play('chime',pitch);
  assert.deepEqual(notes,[2093*pitch,3136*pitch]);
}
const cues = new Set();
for (const id of ['rise','low','cleave','reverse','iai','feint','mist','vault']) {
  const {parry} = bladeMoves[id];
  const score = [];
  const record = (...args) => score.push(args);
  Audio.prototype.bladeTell.call({ok:true,on:true,play:record,tone:record,hiss:record},id,parry);
  assert.equal(score[0][0],parry ? 'chimeLow' : 'drum');
  assert.ok(score.length>1);
  for(const [,start,end,level] of score.slice(1)) assert.ok(start>0 && end>0 && level>0);
  cues.add(JSON.stringify(score));
}
assert.equal(cues.size,8);
console.log('PASS: eight distinct Blade windups with matching warning signals');

// Live boss layers use the same tracked tone/noise envelopes as the skip-safe intro.
for (const cue of ['shieldChime','spearThrow','swordChoir','swordFlight','bullRush','fissure',
  'molten','blink','inkSlash','portalHum','portalVolley','timeShift','chitinWake','chitinSnap','barbWhip','stoneWake','eyeHorn','stoneBreak','breakHim','skyShock']) {
  const score = [];
  const sound = new Audio();
  Object.assign(sound, { ok:true, now:()=>0, tone:(...args)=>score.push(args),
    hiss:(type,f0,f1,q,...args)=>score.push([type,f0,f1,...args]) });
  sound.on = false;
  sound.play(cue);
  assert.equal(score.length,0);
  sound.on = true;
  sound.play(cue);
  assert.ok(score.length>=2, cue);
  for (const [,start,end,level,attack,decay] of score)
    assert.ok([start,end,level,attack,decay].every(v=>Number.isFinite(v) && v>0), cue);
}
console.log('PASS: Aspect cues, Sting and Warden wake, impact and phase envelopes and mute');

for (const id of ['impale','crusher','shear','skitter']) {
  const sound = new Audio(), score = [];
  const note = (...args) => score.push(args);
  Object.assign(sound,{ok:true,on:false,play:note,tone:note,hiss:note});
  sound.quarryCue(id,false,true);
  sound.quarryCue(id,true);
  assert.equal(score.length,0);
  sound.on=true;
  sound.quarryCue(id,false,true);
  assert.equal(score[0][0],'chimeLow');
  const tells=score.length;
  sound.quarryCue(id,true);
  assert.ok(tells>1 && score.length>tells);
}
console.log('PASS: quarry warnings, impacts and mute');

const surge = new Set();
for (const {rows} of BOOK) for (const {name} of rows) {
  const sound = new Audio(), score = [];
  const record = (...args) => score.push(args);
  Object.assign(sound, {ok:true, on:false, tone:record, hiss:record});
  sound.surge(name);
  assert.equal(score.length,0);
  sound.on = true;
  sound.surge(name);
  assert.ok(score.length >= 2);
  for (const args of score) assert.ok(args.slice(1,-1).every(v => v>0 && Number.isFinite(v)));
  surge.add(JSON.stringify(score));
}
assert.equal(surge.size,18);
console.log('PASS: 18 distinct Surge envelopes and mute');
