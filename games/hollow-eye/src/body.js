// His body keeps score. The black skin is about a hundred plates. Hits crack the nearest one, then break it off, and the
// raw ink underneath shows. The eye splits as he weakens. Purely visual: the sim only tells us how much health is gone.
import { THREE as T, U, V, rnd, clamp, canvasTex, TEX } from './gfx.js';
const N = 256, R = Math.random, rr = (a, b) => a + (b - a) * R();

export function makeBody({ B, scene, cam, sv, audio, show, shatter }) {
  const data = U.plates.value.image.data, plates = [];
  const seed = rnd(91);
  // Group the triangles of a part around random centres. want = how many plates, sy = stretch of its long axis
  const armor = (mesh, part, want, sy = 1, skip = null) => {
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, p = g.attributes.position, nr = g.attributes.normal, F = p.count / 3, C = [], id = new Float32Array(p.count), inn = new Float32Array(p.count);
    for (let f = 0; f < F; f++) { const c = V(0, 0, 0), n = V(0, 0, 0); for (let k = 0; k < 3; k++) { c.x += p.getX(f * 3 + k) / 3; c.y += p.getY(f * 3 + k) / 3; c.z += p.getZ(f * 3 + k) / 3; n.x += nr.getX(f * 3 + k); n.y += nr.getY(f * 3 + k); n.z += nr.getZ(f * 3 + k); } C.push({ c, n: n.normalize() }); }
    const live = C.map((q, i) => i).filter(i => !skip || !skip(C[i].c)), S = []; const D = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * sy, (a.z - b.z) * 1.3);
    // spread the centres out, but unevenly, so plates differ in size
    while (S.length < want) { let best = null, bd = -1; for (let t = 0; t < 7; t++) { const i = live[seed() * live.length | 0], d = S.length ? Math.min(...S.map(s => D(s, C[i].c))) : 1; if (d > bd) { bd = d; best = i; } } S.push(C[best].c); }
    const own = new Int16Array(F).fill(-1), base = plates.length; for (const f of live) { let b = 0, bd = 9e9; S.forEach((s, k) => { const d = D(s, C[f].c); if (d < bd) { bd = d; b = k; } }); own[f] = b; }
    S.forEach((s, k) => plates.push({ id: base + k + 1, mesh, part, c: V(0, 0, 0), n: V(0, 0, 0), k: 0, st: 0, heat: 0 })); const at = new Map(), key = i => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
    for (let f = 0; f < F; f++) { if (own[f] >= 0) { const q = plates[base + own[f]]; q.c.add(C[f].c); q.n.add(C[f].n); q.k++; } for (let k = 0; k < 3; k++) { const h = key(f * 3 + k), o = at.get(h); id[f * 3 + k] = own[f] < 0 ? 0 : base + own[f] + 1; at.set(h, o === undefined ? own[f] : o === own[f] ? o : -9); } }
    for (let i = 0; i < p.count; i++) inn[i] = at.get(key(i)) >= 0 ? 1 : 0; for (let k = 0; k < want; k++) { const q = plates[base + k]; q.c.multiplyScalar(1 / Math.max(1, q.k)); q.n.normalize(); }
    g.setAttribute('aId', new T.BufferAttribute(id, 1)); g.setAttribute('aIn', new T.BufferAttribute(inn, 1)); mesh.geometry = g;
  };
  const big = g => g.children.filter(o => o.isMesh && o.geometry.type === 'BufferGeometry' && o.material.side !== T.DoubleSide)[0];
  armor(big(B.torso), 'torso', 38); B.legs.forEach(l => armor(big(l), 'leg', 14)); armor(big(B.upper), 'arm', 8, 1.7); armor(big(B.lower), 'arm', 8, 1.7); armor(big(B.sev), 'arm', 14); armor(big(B.headIn), 'head', 16, 1, c => Math.hypot(c.x + .11, c.y + .08) < .98 && c.z > -.1);
  const TOTAL = plates.length;

  // ---- the eye splits: three sets of cracks, one per channel
  const ct = canvasTex(256, 256, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'lighter'; const r = rnd(12), line = (x, y, a, l, w, c) => { while (l > 0) { const s = 7 + r() * 12; a += (r() - .5) * 1.25; const x2 = x + Math.cos(a) * s, y2 = y + Math.sin(a) * s; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); if (r() < .3 && l > 25) line(x2, y2, a + (r() < .5 ? 1 : -1) * (.6 + r() * .6), l * .45, w * .7, c); x = x2; y = y2; l -= s; w *= .93; } };
    line(222, 96, 2.75, 96, 5, '#f00'); line(60, 214, -1.0, 80, 4.5, '#f00'); line(40, 70, .5, 120, 6, '#0f0'); line(170, 232, -1.9, 120, 6, '#0f0'); line(128, 14, 1.5, 230, 8, '#00f'); line(14, 140, 0, 110, 7, '#00f'); line(240, 160, 3.3, 110, 7, '#00f'); }, false); ct.wrapS = ct.wrapT = T.ClampToEdgeWrapping; ct.magFilter = T.LinearFilter;
  const eyeM = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { m: { value: ct }, k: { value: new T.Vector3() }, t: U.time, h: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*1.03,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D m;uniform vec3 k;uniform float t,h;void main(){vec3 q=texture2D(m,v).rgb;float a=max(q.r*k.x,max(q.g*k.y,q.b*k.z));if(a<.16)discard;vec3 c=a>.5?vec3(.02,.0,.01):mix(vec3(.75,.05,.05),vec3(2.4,1.5,.7),h);gl_FragColor=vec4(c,1.);}' });
  const lid = new T.Mesh(B.ball.geometry, eyeM); lid.position.copy(B.ball.position); lid.renderOrder = 3; B.eye.add(lid); let eyeS = 0, eyeH = 0;

  // ---- plates that come off, fall, bounce and sink
  const CN = 26, slab = (() => { const g = new T.CylinderGeometry(.5, .36, .22, 5, 1), p = g.attributes.position, h = rnd(7), M = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(x => x.toFixed(2)).join(); let j = M.get(k); if (!j) M.set(k, j = [h(), h(), h()].map(x => (x - .5) * .26)); p.setXYZ(i, (p.getX(i) + j[0]) * 1.15, p.getY(i) + j[1] * .4, p.getZ(i) * .8 + j[2]); } g.computeVertexNormals(); return g; })();
  const chM = new T.MeshLambertMaterial({ map: TEX.skin, flatShading: true }), ch = new T.InstancedMesh(slab, chM, CN); ch.frustumCulled = false; ch.castShadow = true; const C = Array.from({ length: CN }, () => ({ l: 0, p: V(0, -9, 0), v: V(0, 0, 0), e: new T.Euler(), w: V(0, 0, 0), s: 1, h: 0 })), mx = new T.Matrix4(), qt = new T.Quaternion(), sc = V(1, 1, 1), col = new T.Color(); let ci = 0; for (let i = 0; i < CN; i++) { ch.setMatrixAt(i, mx.makeScale(0, 0, 0)); ch.setColorAt(i, col.set(0x8a8486)); } scene.add(ch);
  const drop = (at, dir, s, up = 2) => { const c = C[ci = (ci + 1) % CN]; c.l = rr(2.2, 3.2); c.p.copy(at); c.v.set(dir.x * rr(2, 4.6) + rr(-1.2, 1.2), rr(.6, 1.6) * up, dir.z * rr(2, 4.6) + rr(-1.2, 1.2)); c.w.set(rr(-9, 9), rr(-6, 6), rr(-9, 9)); c.e.set(R() * 6, R() * 6, R() * 6); c.s = s; c.h = 1; c.b = 0; };

  const w = V(0, 0, 0), nw = V(0, 0, 0), cd = V(0, 0, 0), pos = q => q.mesh.localToWorld(w.copy(q.c)), nor = q => nw.copy(q.n).transformDirection(q.mesh.matrixWorld); let quiet = 0, wet = 0, mt = 0, want = 0;
  const put = q => { data[q.id * 4] = q.st * 110; data[q.id * 4 + 1] = clamp(q.heat) * 255; U.plates.value.needsUpdate = true; };
  const BIAS = { torso: 0, leg: .5, arm: .35, head: 1.3 };
  const near = (pt, st) => { let b = null, bd = 9e9; for (const q of plates) if (q.st === st) { const p = pos(q), d = p.distanceTo(pt) * .8 + BIAS[q.part] * (1.25 - want) + (nor(q).dot(cd.copy(cam.position).sub(p).normalize()) < .1 ? 1.6 : 0) + R() * .7; if (d < bd) { bd = d; b = q; } } return b; };
  const breakOff = (q, force = 1) => { q.st = 2; q.heat = 1; put(q); const p = pos(q).clone(), n = nor(q).clone(); drop(p.addScaledVector(n, .15), n, rr(.42, .66), force); if (R() < .6) drop(p, n, rr(.22, .36), force); show.M.gush('ink', p, 3, n, 1.3, 3.4, .12, .26, .5, 0x7a1420, { g: 13, d: .7, st: 1.4 }); if (quiet <= 0) { audio.play('crackle', { g: .8 }); shatter(p, n.x, n.z); quiet = .22; } };
  const X = {
    plates, breakOff,
    // Blue is the plate's outward displacement, independent of damage and heat.
    settle(t) {
      if (t > .64 && t < 1) return;
      for (const q of plates) {
        const k = clamp((t - (q.id * 17 % 31) * .013) / .19);
        data[q.id * 4 + 2] = 255 * (1 - k * k);
      }
      U.plates.value.needsUpdate = true;
    },
    get broken() { return plates.filter(q => q.st === 2).length; },
    reset() { for (const q of plates) { q.st = q.heat = 0; } data.fill(0); U.plates.value.needsUpdate = true; for (const c of C) c.l = 0; eyeS = eyeH = 0; eyeM.uniforms.k.value.set(0, 0, 0); U.armorHot.value = 0; want = quiet = 0; },
    // a blow landed at pt, and this much of his health is gone (0 to 1)
    hurt(pt, lost, hard = 1) { want = lost; const goal = Math.round(TOTAL * .66 * Math.pow(clamp(lost / .92), .9)); let have = X.broken, n = Math.min(hard > 1 ? 3 : 1, goal - have); while (n-- > 0) { const q = near(pt, 1) || near(pt, 0); if (!q) break; breakOff(q, hard > 1 ? 1.5 : 1); }
      // one or two more nearby are always just about to go
      const cr = plates.filter(q => q.st === 1).length, ahead = lost > .015 ? 5 + 6 * lost : 0; if (cr < ahead) { const q = near(pt, 0); if (q) { q.st = 1; q.heat = .8; put(q); } } },
    // a Heavy combo splits plates around the blow
    split(pt, n) { for (let i = 0; i < n; i++) { const q = near(pt, 0); if (q) { q.st = 1; q.heat = 1; put(q); } } },
    burst(n) { for (let i = 0; i < n; i++) { const q = near(B.torso.localToWorld(cd.set(rr(-.8, .8), rr(.2, 2.8), .3)).clone(), 1) || near(B.torso.localToWorld(cd.set(rr(-.8, .8), rr(.2, 2.8), .3)).clone(), 0); if (q) breakOff(q, 2.4); } },
    eye(stage) { if (stage <= eyeS) return; eyeS = stage; eyeH = 1; audio.play('glass', { g: .7 }); },
    update(dt, s, cue) {
      quiet -= dt; const b = s.b, m = b.m || {}, M = show.M; let up = false; for (const q of plates) if (q.heat > 0) { q.heat = Math.max(0, q.heat - dt * (q.st === 2 ? .55 : .9)); data[q.id * 4 + 1] = q.heat * 255; up = true; } if (up) U.plates.value.needsUpdate = true;
      const heat = b.phase * (.21 + .045 * Math.sin(U.time.value * 4)) * (cue ? .5 : 1);
      U.armorHot.value += ((m.crack ? .55 + .45 * m.crack.lv / 2 : heat) - U.armorHot.value) * Math.min(1, dt * 9);
      eyeH = Math.max(0, eyeH - dt * 1.4); eyeM.uniforms.h.value = Math.max(eyeH, eyeS === 3 ? .35 + .3 * Math.sin(U.time.value * 9) : 0); const kv = eyeM.uniforms.k.value; for (let i = 0; i < 3; i++) kv.setComponent(i, clamp(kv.getComponent(i) + (eyeS > i ? dt * 5 : 0)));
      const fight = s.running && b.state !== 'dead' && !b.air, k = (cue ? .3 : 1) * (sv.reduced ? .5 : 1), pick = () => { const q = plates[R() * TOTAL | 0]; return q; };
      if (fight) {
        // he leaks from whatever is open
        wet -= dt * k; if (wet <= 0) { const q = pick(); wet = q.st === 2 ? .16 : .02; if (q.st === 2 && want > .12) { const p = pos(q).clone(); M.gush('ink', p, 1, nor(q).multiplyScalar(.4).setY(-.2), .2, 1, .10, .2, .75, 0x7a1420, { g: 9, d: .3, st: 1.8, box: .08 }); } }
        mt -= dt * k; if (mt <= 0) { mt = .07;
          if (m.burn) { const q = pick(), p = pos(q).clone(); M.gush('fire', p, 1, V(0, 1, 0), .35, 2.2, .24 + .07 * m.burn.lv, .5 + .13 * m.burn.lv, .5, 0xff7a1e, { g: -2.4, d: 1.4, st: 1, box: .12 }); }
          if (m.slow && R() < .7) { const p = B.lower.localToWorld(cd.set(rr(-.1, .1), -R(), 0)).clone(); M.gush('water', p, 1, V(0, -1, 0), .3, 1.2, .1, .24, .5, 0xbfe0ff, { g: 9, d: .4, st: 1.1, box: .1 }); }
        }
      }
      let any = false; for (let i = 0; i < CN; i++) { const c = C[i]; if (c.l <= -1) continue; any = true; if (c.l > 0) { c.l -= dt; c.v.y -= 15 * dt; c.p.addScaledVector(c.v, dt); c.e.x += c.w.x * dt; c.e.y += c.w.y * dt; c.e.z += c.w.z * dt; c.h = Math.max(0, c.h - dt * 1.5); const fl = .1 * c.s; if (c.p.y < fl) { c.p.y = fl; if (c.v.y < -2.2 && c.b++ < 2) { c.v.y *= -.3; c.v.x *= .55; c.v.z *= .55; c.w.multiplyScalar(.45); } else { c.v.set(0, 0, 0); c.w.set(0, 0, 0); c.e.x *= .8; c.e.z *= .8; } } sc.setScalar(c.s); if (c.l < .5) c.p.y = fl - (.5 - c.l) * .6 * c.s; ch.setMatrixAt(i, mx.compose(c.p, qt.setFromEuler(c.e), sc)); ch.setColorAt(i, col.setRGB(.3 + 2.6 * c.h, .28 + .75 * c.h, .3 + .1 * c.h)); } if (c.l <= 0) { c.l = -1; ch.setMatrixAt(i, mx.makeScale(0, 0, 0)); } }
      ch.visible = any; if (any) { ch.instanceMatrix.needsUpdate = true; ch.instanceColor.needsUpdate = true; }
    },
  };
  X.reset(); return X;
}
