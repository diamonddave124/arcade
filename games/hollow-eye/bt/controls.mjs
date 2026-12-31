import assert from 'node:assert/strict';
import { arrange, readControls, encode, resize } from '../src/controls.js';

// Exercise every size stop and round-trip through the legacy edge-based
// format, especially when enlarged controls are tangent to the boss bar.
let checks = 0;
for (const [w,h,left,right,bottom] of [
  [852,393,59,22,21], [568,320,0,0,0], [844,390,47,22,21], [812,375,44,22,21],
  [932,430,59,22,21], [667,375,0,0,0], [844,300,47,22,21], [852,393,59,59,21]
]) {
  const width = w-left-right, height = h-bottom, unit = Math.min(height/390, width/780);
  const center = (w*.45-left)/unit, half = Math.min(w*.23/unit, 200);
  const frame = { width:width/unit, height:height/unit-72, bossLeft:center-half, bossRight:center+half };
  const defaults = arrange(readControls({}, frame.width), frame);
  for (const id of [null, ...defaults.map(c => c.id)]) {
    let items = defaults;
    for (const [delta, steps, limit] of [[.05,7,1.35], [-.05,12,.75]]) {
      for (let step = 0; step < steps; step++) {
        items = resize(items, delta, frame, id);
        const saved = Object.fromEntries(items.map(c => [c.id, encode(c, frame.width)]));
        const loaded = arrange(readControls(saved, frame.width), frame);
        for (const [i,c] of items.entries()) {
          const r = c.radius + 5, msg = JSON.stringify({w,id,c,restored:loaded[i]});
          assert.ok(Math.hypot(loaded[i].x-c.x, loaded[i].y-c.y) < .01, msg);
          assert.equal(loaded[i].scale, c.scale);
          assert.ok(c.x >= r && c.x+r <= frame.width && c.y >= r && c.y+r <= frame.height, msg);
          assert.ok(c.y-r >= 84 || c.x+r <= frame.bossLeft || c.x-r >= frame.bossRight, msg);
          for (const p of items.slice(0,i)) {
            assert.ok(Math.hypot(p.x-c.x,p.y-c.y) >= p.radius+r+4.99, msg);
          }
        }
        checks++;
      }
      for (const c of items) assert.equal(c.scale, !id || c.id === id ? limit : 1);
    }
  }
}
console.log('PASS', checks, 'control size, hitbox and save round trips');
