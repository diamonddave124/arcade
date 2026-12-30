import assert from 'node:assert/strict';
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
