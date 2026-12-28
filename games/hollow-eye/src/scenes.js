import { solids } from './solids.js';
import { makeLinks } from './links.js';
// The combos built from real materials. Each one has a beginning, a hit and an aftermath.
import { THREE, U, V, clamp, lerp, ease, outC } from './gfx.js';
const { Mesh } = THREE, R = Math.random, rr = (a, b) => a + R() * (b - a), TAU = 6.2832, inC = x => x * x * x;
export function makeScenes({ scene, cam, fx, M, run, loose, later, pool:basePool, at, sim, audio, kick, BA, S, C, X, ghosts, P, sv }) {
  const Z = {}, SMK = 0x2a2426, pearl = 0xe9e4d8, shade = 0xb4b6c6;
  const paperSmoke = () => U.paper.value > .5 ? 0x4a4038 : SMK;
  const pool=(n,make)=>basePool(n,()=>{const m=make();M.guardEye(m.mat||m.material);return m;});
  // ---------- pools ----------
  const flP = pool(6, () => { const m = new Mesh(M.flameG, M.flameMat()); m.renderOrder = 7; m.frustumCulled = false; m.rotation.order = 'YXZ'; return m; });
  const teP = pool(6, () => { const m = new Mesh(new THREE.PlaneGeometry(2, 2), M.tearMat()); m.renderOrder = 6; m.frustumCulled = false; return m; });
  const glP = pool(3, () => { const m = new Mesh(M.glassG, M.glassMat()); m.renderOrder = 9; m.frustumCulled = false; return m; });
  const moP = pool(8, () => { const m = new Mesh(M.moonG, M.moonMat()); m.renderOrder = 5; m.frustumCulled = false; return m; });
  const wvP = pool(4, () => { const m = new Mesh(M.waveG, M.waveMat()); m.renderOrder = 5; m.frustumCulled = false; return m; });
  const dcP = pool(5, () => { const m = new Mesh(M.floorG, M.floorMat()); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m; });
  const clock=pool(2,()=>new THREE.Group());
  const res = v => v.set(fx.pm.uniforms.h.value * cam.aspect, fx.pm.uniforms.h.value);
  const dirTo = (a, b) => b.clone().sub(a).normalize();

  // ---------- pieces ----------
  const flame = (x, y, z, yaw, tilt, dir, L, o = {}) => { for (let j=0;j<(sv.reduced?1:2);j++) { const m = flP(), u = m.material.uniforms, s = (o.size || 1) * (j ? .9 : 1)*(L.mass??1); m.position.set(x, y + (j ? .12 : 0), z); m.rotation.set(tilt + (j ? .2 : 0), yaw - Math.PI / 2, o.pitch || 0); u.c.value.copy(L.c).multiplyScalar(1.15); u.d.value = dir; u.sd.value = R(); run(m, o.life || .5, (t, k) => { const q = t / (o.life || .5); m.scale.setScalar(s * (1 + q * .22)); u.k.value = q; u.a.value = k * (j ? .8 : 1); }); } };
  const scorch = (x, z, r, L, life = 2.6) => { const m = dcP(), u = m.material.uniforms; u.sd.value = R() * 5; u.wet.value = 0; u.c.value.copy(L.c); m.position.set(x, .03 + R() * .01, z); m.scale.setScalar(r); loose(m, life, t => { u.k.value = t / life; u.a.value = Math.min(1, t * 12)*X.dim; }); };
  const puddle = (x, z, r, life = 1.9) => { const m = dcP(), u = m.material.uniforms; u.sd.value = R() * 5; u.wet.value = 1; m.position.set(x, .045 + R() * .01, z); loose(m, life, t => { m.scale.setScalar(r * outC(t / .4)); u.k.value = t / life; u.a.value = Math.min(1, t * 10)*X.dim*.68; }); };
  const smoke = (q, n, r, up = 1.1, o = {}) => M.gush('smoke', q, n, V(0, 1, 0), .7, up, r * .6, r * 1.5, 1.25, paperSmoke(), { box: r * .8, d: 1.1, a: .55, st: 0, over: .15, ...o });
  // his body answers: bends away, a gash opens, pieces break off, light falls on him
  const maul = (a, b, L, o = {}) => { const m = a.clone().lerp(b, .5), p = o.dir || dirTo(cam.position, V(m.x, cam.position.y, m.z)); const f = o.f ?? 1; M.wound(a, b, o.w || .34, o.c || L.c); M.push(p.x, p.z, 4.2 * f, o.soft); M.chips(m, 7 * f, p, 6.5, o.c || L.c, o.cold ? { cold: 1 } : {}); M.gush('ink', m, 5 * f, p, 1.6, 5, .16, .34, .45, 0x7a1420, { g: 11, d: .8, st: 1.4 }); BA.jolt = Math.min(1.8, .9 * f); S.bossF = Math.min(.5, S.bossF + .22 * f); };
  const big = (s, z = .35) => { if(S.cue||sv.reduced)return; C.zoom = Math.max(C.zoom, z * s); };

  // ================= Burning Double: a man made of fire answers your swing =================
  const list = P.list, nL = list.length, HN = 26, H = new Float32Array(HN * nL * 7); let hi = 0;
  Z.record = () => { hi = (hi + 1) % HN; let j = hi * nL * 7; for (let i = 0; i < nL; i++) { const o = list[i], p = o.position, q = o.quaternion; H[j++] = p.x; H[j++] = p.y; H[j++] = p.z; H[j++] = q.x; H[j++] = q.y; H[j++] = q.z; H[j++] = q.w; } };
  const twins = []; Z.twins = twins; const tq = new THREE.Quaternion(), UPv = V(0, 1, 0), tip = V();
  const wear = (g, mat) => { for (const o of g.list) if (o.isMesh) o.material = mat; };
  for(const g of ghosts)g.fire=M.guardEye(M.bodyMat());
  Z.twin = (ang, L, o = {}) => { const g = ghosts.find(g => g.t <= 0 && !g.tw); if (!g) return; wear(g, g.fire); g.fire.uniforms.c.value.copy(L.c); g.tw = { fire: !o.silent, a: ang, t: 0, L, lag: o.lag ?? 8, leap: o.leap, hitAt: 9, end: 2.2, dir: o.dir || (ang > 0 ? 1 : -1), s: o.s || 1 }; twins.push(g); g.root.visible = true; if(!o.silent)audio.play('flare'); return g; };
  Z.twinHit = () => { for (const g of twins) if (g.tw.hitAt > 8) { g.tw.hitAt = g.tw.t + g.tw.lag / 60; g.tw.end = g.tw.hitAt + (g.tw.fire?.64:.60); } };
  Z.twinDrop = keep => { for(const g of twins) if(!keep || g.tw.hitAt<8){
    g.tw.fire=false; g.tw.hitAt=-1;g.tw.end=Math.min(g.tw.end,g.tw.t+.1);
  }};
  const twinBlow = g => { const w = g.tw, L = w.L, b = sim().b, sF = Math.min(w.s, 1.1), r = g.root.position, y = Math.atan2(b.x - r.x, b.z - r.z), to = V(Math.sin(y), 0, Math.cos(y)), s = w.s;
    flame(r.x + to.x * .5, w.leap ? 2.1 : 1.5, r.z + to.z * .5, y, w.leap ? -1.45 : w.dir * .55, w.dir, L, { size: (w.leap?1.76:1.64) * sF, life: .72, pitch: .6 }); audio.play('flare'); audio.play('swingH');
    later(.05, () => { const c = V(b.x, 2.7, b.z), side = V(to.z, 0, -to.x), a = c.clone().addScaledVector(side, -.75).setY(w.leap ? 4.6 : 3.8), e = c.clone().addScaledVector(side, .6).setY(1.9); a.addScaledVector(to, -.3); e.addScaledVector(to, -.3); maul(a, e, L, { dir: to, f: 1.15 * s }); audio.play('hitH');
      // the fire goes into him and out of the other side
      M.gush('fire', c.clone().addScaledVector(to, .4), 11 * s, to.clone().setY(.05), 1.9, 9.5, .3, .85, .55, L.c, { d: 2.6, st: 1.1, over: .09, g: -.5, box: .35, tag: 1 }); M.gush('fire', c, 3, V(0, 1, 0), 1, 2.2, .35, .7, .6, L.c, { g: -1, box: .5, tag: 1, over: .1 }); M.glow(V(c.x, 2.6, c.z).addScaledVector(to, -1.4), L.c, 24, 4.2); kick(to.x, w.leap ? -.8 : .15, to.z, 7 * s); big(s);
      fx.embers(c, 10, L.em, 3); later(.16, () => { smoke(c.clone().addScaledVector(to, 1.6).setY(1.2), 5, .8); scorch(b.x + to.x * 2.2, b.z + to.z * 2.2, 1.5 * s, L); if (w.leap) { scorch(r.x + to.x * 1.3, r.z + to.z * 1.3, 1.9, L); M.gush('fire', V(r.x + to.x * 1.3, .3, r.z + to.z * 1.3), 9, V(0, 1, 0), 2.4, 3.5, .45, .8, .5, L.c, { g: -2, tag: 1 }); audio.play('slam'); } }); }); };
  Z.twinUpdate = (dt, dim) => { const b = sim().b; for (let i = twins.length - 1; i >= 0; i--) { const g = twins[i], w = g.tw, u = g.fire.uniforms; const t0 = w.t; w.t += dt; if (w.t >= w.end) { wear(g, g.m); g.tw = null; g.root.visible = false; twins.splice(i, 1); continue; }
      let j = ((hi - w.lag + HN) % HN) * nL * 7; const l = g.list; for (let k = 0; k < nL; k++) { const o = l[k]; o.position.set(H[j], H[j + 1], H[j + 2]); o.quaternion.set(H[j + 3], H[j + 4], H[j + 5], H[j + 6]); j += 7; o.scale.copy(list[k].scale); o.visible = list[k].visible; }
      const r = g.root.position, c = Math.cos(w.a), n = Math.sin(w.a), x = r.x - b.x, z = r.z - b.z; r.x = b.x + x * c + z * n; r.z = b.z - x * n + z * c; tq.setFromAxisAngle(UPv, w.a); g.root.quaternion.premultiply(tq); g.root.scale.multiplyScalar((w.fire?1.67:1.54)*Math.sqrt(w.L.mass??1));
      if(w.hitAt>=0){
        // The shadow flanks the target even when the hunter passes through it.
        const side=Math.sign(w.a),lunge=w.hitAt>8?0:outC((w.t-w.hitAt+.1)/.24);
        const y=r.y;
        at(side*(4.26-1.48*lunge),0,1.12+.16*lunge,r).y=y;
        g.root.rotation.set(0,Math.atan2(b.x-r.x,b.z-r.z),0);
      }
      if (w.leap) { const q = w.hitAt > 8 ? 1 : clamp((w.hitAt - w.t) / .22); r.y += (w.hitAt > 8 ? 1 : ease(q)) * 2.95; } const out = clamp((w.end - w.t) / .26), inn = clamp(w.t / .12); u.e.value = Math.max(1 - inn, 1 - out) * .95; u.a.value = dim; g.root.visible = true;
      if (w.fire && R() < dt * (sv.reduced?10:26)) { const h = rr(.3, 1.9); M.puff('fire', r.x + rr(-.25, .25), r.y + h, r.z + rr(-.25, .25), rr(-.3, .3), rr(1.4, 3), rr(-.3, .3), .2, .3, .42, w.L.c, { g: -2, st: .9, a: dim, tag: 1 }); }
      if (w.fire && t0 < w.hitAt && w.t >= w.hitAt) twinBlow(g); } };
  Z.double = (v, L, s) => { if (v === 0 || (sv.reduced && v === 1)) Z.twin(-1.2, L, { s }); else if (v === 1) { Z.twin(1.3, L, { lag: 7, s: .85 * s }); Z.twin(-1.3, L, { lag: 11, s: .95 * s }); } else Z.twin(.95, L, { leap: 1, lag: 10, s: 1.1 * s }); };

  // ================= Needle: a rip opens in his chest and fire pours out =================
  const tear = (q, ang, len, L, o = {}) => { const m = teP(), u = m.material.uniforms; m.position.copy(q); m.quaternion.copy(cam.quaternion); m.rotateZ(ang); len*=(L.mass??1);len*=1-.135*Math.abs(Math.sin(ang)); m.scale.set(len, len * (o.asp || .62), 1); u.asp.value = o.asp || .62; u.c.value.copy(L.c); u.sd.value = R() * 9; u.fire.value = o.fire ?? 1; const T = (o.hold || .34)+.165, sh = .205; run(m, T + sh + .05, (t, k) => { res(u.res.value); u.len.value = outC(t / .07); const op = outC((t - .04) / .13), cl = clamp((t - T) / sh); u.open.value = (op * (1 + .10 * Math.sin(t * 40)) * (1 - inC(cl))) * (o.w || 1); u.a.value = k; }); return m; };
  Z.needle = (v, L, s) => { const ang = [.95, .08, 1.5][v] + rr(-.08, .08), len = [4.15, 3.68, 3.64][v] * Math.min(s,1.12), q = at(0, [-.21, .5, -.21][v], .98), ax = V(Math.cos(ang), Math.sin(ang), 0).applyQuaternion(cam.quaternion), out = V(cam.position.x - q.x, 0, cam.position.z - q.z).normalize(); const T = [.38, .40, .39][v];
    tear(q, ang, len, L, { hold: T, w: [1.22, 1.12, 1.38][v] }); audio.play('rip'); M.glow(q.clone().addScaledVector(out, .8), L.c, 22, 1.6);
    const a = q.clone().addScaledVector(ax, -len * .5).addScaledVector(out, -.5), b = q.clone().addScaledVector(ax, len * .5).addScaledVector(out, -.5); maul(a, b, L, { dir: out.clone().negate(), f: .8 * s, w: .4 });
    const nr = V(-Math.sin(ang), Math.cos(ang), 0).applyQuaternion(cam.quaternion); if (nr.y < 0) nr.negate(); const lips = (n, f) => { for (let i = 0; i < n; i++) f(q.clone().addScaledVector(ax, rr(-.55, .55) * len)); };
    if (v === 0) for (let i = 0; i < 6; i++) later(.14 + i * .05, () => lips(2, p => M.gush('fire', p.addScaledVector(nr, -.38), 1, out.clone().multiplyScalar(.5).addScaledVector(nr, -.8), .8, 4.6, .26, .62, .5, L.c, { d: 2.4, g: 1.5, st: 1, tag: 1 })));
    else if (v === 1) for (let i = 0; i < 8; i++) later(.10 + i * .045, () => lips(2, p => { M.gush('fire', p.addScaledVector(nr, -.35), 1, out.clone().multiplyScalar(.45), .5, 3, .36, .7, .62, L.c, { d: .5, g: 11, st: 1.1, tag: 1 }); if (i > 3) M.gush('fire', V(p.x + out.x * 1.0, .2, p.z + out.z * 1.0), 1, out.clone().setY(.3), 2, 3, .35, .75, .4, L.c, { g: -1, tag: 1 }); }));
    else { for (let i = 0; i < 12; i++) { const an = R() * TAU, f = q.clone().add(V(Math.cos(an) * 3, Math.sin(an) * 2.1, 0).applyQuaternion(cam.quaternion)), d = q.clone().sub(f); M.puff('ink', f.x, f.y, f.z, d.x * 3.4, d.y * 3.4, d.z * 3.4, .22, .1, .3, L.c, { d: 0, st: 1.6, del: i * .012 }); } later(.28, () => { M.gush('fire', q, 18 * s, out.clone().setY(-.1), 4.6, 6, .4, 1.0, .5, L.c, { d: 2.6, st: .8, g: .5, box: .5, tag: 1 }); M.glow(q.clone().addScaledVector(out, 1), L.c, 42, 4); M.push(-out.x, -out.z, 5); kick(out.x, .2, out.z, 8); audio.play('hitH'); audio.play('flare'); big(s, .5); }); }
    later(.1, () => audio.play('flare')); later(T + .06, () => { audio.play('riftCut'); fx.embers(q, 12, L.em, 3); M.glow(q, L.c, 26, 6); smoke(q.clone().setY(q.y + .3), 5, .75, 1.3); scorch(q.x + out.x * 1.1, q.z + out.z * 1.1, (v === 1 ? 2.2 : 1.5) * s, L); }); };

  // ================= Echo: the air cracks like glass, then your sword drives it into him =================
  Z.echo = (v, L, s) => { const q = at([0, 0, .2][v], [-.35, -.3, -.6][v], 2.0), rad = [2.52, 2.39, 2.32][v] * Math.min(s,1.1), hit = [.17, .18, .205][v]; const m = glP(), u = m.material.uniforms; u.mode.value = v === 1 ? 1 : 0; u.c.value.copy(L.c); u.sz.value = rad; m.position.copy(q); m.quaternion.copy(cam.quaternion); m.rotateZ(v===0?R()*TAU:0); m.scale.set(rad*(v===1?1.57:v===2?.78:1),rad*(v===1?.69:v===2?1.49:1),rad);m.scale.multiplyScalar(L.mass??1);m.rotateZ(v===1?.15:v===2?-.25:0);
    run(m, hit + .95, (t, k) => { res(u.res.value); u.g.value = clamp(t / .11) * 1.4; u.b.value = Math.max(0, t - hit)*.72; u.a.value = k; if (v === 2 && t < hit) m.position.copy(q).addScaledVector(X.tc, ease(t / hit) * .7); });
    M.crackP.copy(q); M.crackR = 1.15 * rad; run(clock(), hit + .05, (t, k) => { M.crack = !S.cue && t < hit ? clamp(t / .10) * k + .001 : .001 * k; if (t > hit) M.crack = 0; }); audio.play('crackle');
    later(hit, () => { M.crack = 0; const c = at(0, 0, .55), up = V(0, 1, 0).applyQuaternion(cam.quaternion), r = V(1, 0, 0).applyQuaternion(cam.quaternion), w = X.tc; audio.play('glass'); kick(-w.x, .25, -w.z, 9 * s); big(s, .5); M.glow(at(0, .2, 2.2), L.h, 30, 5); X.flash(.05, 0xfff4e0);
      const p = sim().p, y = Math.atan2(c.x - p.x, c.z - p.z); flame(p.x + Math.sin(y) * .5, 1.9, p.z + Math.cos(y) * .5, y, [.5, -.5, 1.1][v], v === 1 ? -1 : 1, L, { size: 1.45 * Math.min(s, 1.12), life: .66, pitch: .62 });
      maul(c.clone().addScaledVector(r, -.8).addScaledVector(up, 1.2), c.clone().addScaledVector(r, .8).addScaledVector(up, -.9), L, { dir: V(-w.x, 0, -w.z), f: 1.2 * s }); later(.05, () => maul(c.clone().addScaledVector(r, .7).addScaledVector(up, .5), c.clone().addScaledVector(r, -.3).addScaledVector(up, -1.2), L, { dir: V(-w.x, 0, -w.z), f: .4, w: .22 }));
      fx.embers(c, 12, L.em, 3.4); if (v === 1) M.gush('fire', c, 10, w.clone().setY(.2), 3.6, 4, .4, .8, .4, L.c, { tag: 1, g: -2 }); later(.18, () => smoke(at(0, -1.6, .8), 4, .8, .7)); }); };

  // one small pane that cracks and breaks at time T
  const pane = (q, rad, T, L, a) => { const m = glP(), u = m.material.uniforms; rad *= (L.mass ?? 1); u.mode.value = 0; u.c.value.copy(L.c); u.sz.value = rad; m.position.copy(q); m.quaternion.copy(cam.quaternion); m.rotateZ(a); m.scale.setScalar(rad); run(m, T + .7, (t, k) => { res(u.res.value); u.g.value = clamp(t / .07) * 1.4; u.b.value = Math.max(0, t - T) * .8; u.a.value = k; }); };
  // ================= Crossmoon: two solid moons go through him =================
  const moon = (life, L, f, o = {}) => { const m = moP(), u = m.material.uniforms; u.c.value.copy(L.c); u.sd.value = R(); u.e.value = 0; run(m, life, (t, k, active) => { const e = f(m, t, active) || 0; m.scale.multiplyScalar(L.mass??1); u.e.value = Math.max(e, 1 - Math.min(1, k * 1.8)); u.a.value = Math.min(1, k); }); return m; };
  const face = (m, z, yaw = 0, pit = 0) => { m.quaternion.copy(cam.quaternion); m.rotateZ(z); if (yaw) m.rotateY(yaw); if (pit) m.rotateX(pit); };
  const splash = (q, n, dir, sp, L, o = {}) => { M.gush('water', q, n, dir, sp * .34, sp, .15, .30, .7, [pearl, shade, pearl], { g: 12, d: .9, st: 1.5, box: .35, ...o }); };
  Z.crossmoon = (v, L, s) => { const c = at(0, .1, 1.0); tear(at(0,0,.65),v===1?.15:1.32,2.35,L,{hold:.22,w:.78,fire:0});audio.play('rip');
    const pass = (d, a, sg) => later(d, () => { const ax = V(Math.cos(a), Math.sin(a), 0).applyQuaternion(cam.quaternion), nr = V(-Math.sin(a), Math.cos(a), 0).applyQuaternion(cam.quaternion); let hit = 0;
      moon(.755, L, (m, t, active) => { const e = t < .12 ? inC(t / .12) * .5 : .5 + outC((t - .12) / .42) * .5, tr = lerp(v === 1 ? -4 : -5, v === 2 ? 2.3 : 4, e); m.position.copy(at(0, .15, 1.5)).addScaledVector(ax, tr); if (m.position.y < 1.4) m.position.y = 1.4; face(m, a, 0, sg * (.5 + t * 1.5)); m.position.y=Math.min(3.63,m.position.y); m.scale.setScalar((2.6 + e * .46) * Math.min(1.1,s));
        if (active && !hit && t > .10) { hit = 1; audio.play('wash'); kick(ax.x, ax.y, ax.z, 7 * s); M.glow(at(0, .4, 2), L.h, 30, 4.4); maul(c.clone().addScaledVector(ax, -1.5), c.clone().addScaledVector(ax, 1.5), L, { dir: V(ax.x, 0, ax.z), f: .9 * s, w: .36, c: L.c }); splash(c, 13 * s, ax.clone().add(V(0, .45, 0)), 9, L); splash(c, 5, nr, 5, L); big(s, .4); }
        if (active && R() < .22 && t < .4) splash(m.position.clone().addScaledVector(nr, rr(-1.6, 1.6)), 1, ax, 3, L); return clamp((t - .42) / .33); }); });
    if (v === 0) { pass(0, -.4, 1); pass(.13, Math.PI + .4, -1); } else if (v === 1) { pass(0, -1.57, 1); pass(.14, 0, -1); } else { pass(0, .92, 1); pass(.09, 2.22, -1); if(!sv.reduced)pass(.22,-1.57,1); }
    later(.42, () => { puddle(c.x + X.tc.x * .8, c.z + X.tc.z * .8, 2.3 * s); splash(at(0, -2.6, 1.2), 8, V(0, 1, 0), 3.4, L, { box: 1.1 }); smoke(at(0, -2, 1), 3, .9, .7); }); };

  // ================= Moonsplit: the moon bursts into a burning wave that breaks over him =================
    const wave = (side, d, sz, L, T=.254) => later(d, () => { const c=X.c0,m = wvP(), u = m.material.uniforms, dir = X.rt.clone().multiplyScalar(-side * .62).addScaledVector(X.tc, .78).normalize(), st = V(c0().x, 0, c0().z).addScaledVector(dir, -4.4); m.rotation.set(0, Math.atan2(dir.x, dir.z), 0); u.c.value.copy(L.c); u.sd.value = R(); u.H.value = 7.7 * Math.min(sz, 1.09); u.W.value = 4.63 * Math.min(sz,1.14)*(1+.07*U.paper.value); let hit = 0, foam = 0; 
      run(m, .86, (t, k, active) => { const e = clamp(t / T), f = clamp((t - T) / .42); m.position.copy(st).addScaledVector(dir, lerp(0, 2.7, ease(e)) + f * 1.5); const rise = outC(t / .2) * (1 - inC(f)); m.scale.set(lerp(.7, 1, e), Math.max(.02, rise), 1); u.cu.value = lerp(.7, 3.3, ease(e)) + f * .7; u.e.value = Math.max(f * f * .95, 1 - Math.min(1, k * 1.8)); u.a.value = Math.min(1, k);
        if (!active) return;
        if (t < T + .12 && R() < .6) { const w = V(dir.z, 0, -dir.x), q = m.position.clone().addScaledVector(w, rr(-3.4, 3.4) * sz).addScaledVector(dir, .3).setY(.25); M.puff('water', q.x, q.y, q.z, dir.x * 3, rr(1, 3.4), dir.z * 3, .24, .42, .5, pearl, { g: 9, st: .6 }); }
        if (t>=foam && t < T + .2) { foam = t+(sv.reduced?.09:.036); const w = V(dir.z, 0, -dir.x), q = m.position.clone().addScaledVector(w, rr(-2.2, 2.2) * sz).addScaledVector(dir, 1.5 * e).setY(rr(2.7, 4.15) * rise * Math.min(sz,1.1)); splash(q, 1, dir.clone().setY(.5), 5, L); M.puff('fire', q.x, q.y, q.z, dir.x * 3, 2.4, dir.z * 3, .34, .7, .42, L.c, { g: -2, st: .9, tag: 1 }); }
        if (!hit && t >= T) { hit = 1; const q = V(c0().x, 2.6, c0().z); audio.play('wash');audio.play('stone'); kick(dir.x, -.7, dir.z, 10 * sz); M.glow(q.clone().addScaledVector(X.tc, 1.6).setY(3), L.c, 40, 3.6); maul(q.clone().addScaledVector(dir, -.4).setY(4.3), q.clone().addScaledVector(dir, .3).setY(1.7), L, { dir, f: 1.35 * sz, w: .5 }); splash(q, 16, dir.clone().setY(.7), 8, L, { box: .8 }); M.gush('fire', q, 12, dir.clone().setY(.5), 2.4, 6.5, .5, 1.05, .55, L.c, { g: -2, st: .8, box: .7, tag: 1, over: .06 }); big(sz, .35); later(.1, () => { puddle(q.x + dir.x * 1.6, q.z + dir.z * 1.6, 3.0 * sz, 2.1); smoke(q.clone().addScaledVector(dir, 1.4).setY(.8), 6, 1.0, 1.2); }); } }); });
  Z.moonsplit = (v, L, s) => { const c = at(0, .1, 1.1); audio.play('splash');
    // the moon stuck in him swells and bursts
    moon(.17, L, (m, t) => { face(m, .9 + t * 2, 0, .5); m.position.copy(at(0, .2, 1.4)); m.scale.setScalar((1.84 + t * 6.8) * s); return clamp((t - .09) / .08); }); splash(c, 9, V(0, 1, 0), 6, L); maul(at(-.5, 1, .6), at(.5, -.7, .6), L, { f: .6, dir: X.tc.clone().negate() });
    if (v === 0) wave(1, .025, s,L); else if (v === 1) wave(0,.015,1.05*s,L,.265); else { wave(1, .035, .82*s,L); if(!sv.reduced)wave(-1,.153,.9*s,L); } };
  const c0 = () => X.c0;
  const materials=solids({pool,run,X,cam,M,sv,loose});
  // Falling Star. Each cut casts a hot petal into a rotating crown. The hunter
  // and all five hooks follow the original sim events and animated points.
  Z.special=(name,d,L)=>{
    const {rock}=materials;
    if(name==='starCut'){
      const a=S.starV[d.i],b=S.starV[d.i+1],m=flP(),u=m.material.uniforms;
      BA.react(d.i%2?'crescent':'light',b.x-a.x,b.z-a.z,.45);
      u.c.value.copy(L.c);u.d.value=d.i%2?-1:1;u.sd.value=d.i;
      run(m,.316,(t,k)=>{
        m.position.lerpVectors(a,b,outC(t/.29)*.82+.08);
        face(m,d.i*2.51+t*4,1.08,.52);
        m.scale.setScalar(.72+outC(t/.13)*.33);
        u.k.value=t/.316;u.a.value=k;
      });
      // These are curved, fluid bodies, not connecting strokes.
      moon(1.37,L,(m,t)=>{
        const q=S.starE===undefined?0:clamp(S.starE/.22);
        if(!S.starV||q>=1)return 1;
        m.position.lerpVectors(a,b,.82).lerp(S.starC,.11);
        const x=m.position.clone().sub(S.starC);
        face(m,Math.atan2(x.y,x.dot(S.starR))+.65+.9*outC(t/.17),.36,.2);
        m.scale.setScalar((1.16+.21*ease((t-.12)/.43))*outC(t/.135)*(1+.52*q));
        return q;
      });
      M.gush('fire',a,6,b.clone().sub(a).normalize(),1.35,7,.47,.86,.35,L.c,{tag:1,st:.94});
      M.glow(b,L.c,23,5);
      return;
    }
    if(name==='starDive'){
      const q=S.starC.clone().setY(6);
      M.gush('fire',q,16,V(0,-1,0),2.34,14,.59,.25,.46,L.c,{box:.61,st:1.36,tag:1});
      return;
    }
    if(name==='starEnd'){
      const p=sim().p,q=V(p.x,.38,p.z);
      for(let i=0;i<5;i++){
        const a=i*TAU/5-.3,x=Math.sin(a),z=Math.cos(a);
        rock(q,q.clone().add(V(2.22*x,.42,2.22*z)),.68,2.67,-x*.86,.118,L,1.74*x+.01,x<0?-1:1);
        M.gush('fire',q,6,V(x,.49,z),1.58,10,.41,.89,.54,L.c,{d:2.8,st:1,g:3,tag:1});
      }
      maul(at(.32,1.3,.21),at(-.32,-1.3,.21),L,{f:1.52});
      later(.26,()=>scorch(q.x,q.z,3.2,L));
      return;
    }
    // Shatter. Break the embedded crescent from the inside out, followed by a splash.
    const m=glP(),u=m.material.uniforms,q=at(0,.08,1.03);
    m.position.copy(q);face(m,.73);m.scale.set(2.3,1.98,2);
    u.c.value.copy(L.c);u.sz.value=2.32;u.mode.value=1;
    run(m,.77,(t,k)=>{res(u.res.value);u.g.value=outC(t/.067);u.b.value=Math.max(0,t-.074);u.a.value=k*(1-ease((t-.25)/.51))});
    for(let i=0,n=d.cross?4:2;i<n;i++){
      const a=i*TAU/n+.41,axis=X.rt.clone().multiplyScalar(Math.cos(a)).setY(Math.sin(a));
      moon(.71,L,(o,t)=>{
        o.position.copy(q).addScaledVector(axis,3.72*outC(t/.57));
        o.position.y=clamp(o.position.y-4*t*t,.16,4.97);
        face(o,a+1.4+t*4,.38,.35);
        o.scale.setScalar((d.cross?1.23:1.72)*outC(t/.13));
        return ease((t-.22)/.49);
      });
      splash(q,11,axis,9,L);
    }
    maul(at(-1,.73,.25),at(.85,-.69,.25),L,{f:1.43});
    audio.play('glass');later(.146,()=>audio.play('wash'));later(.41,()=>puddle(q.x,q.z,3.14));
  };
  const castLink=makeLinks({materials,X,at,M,sv,run,loose,pool,cam,sim,later,audio,kick,fx,smoke,scorch,puddle,tear,moon,face,flame,wave,pane});
  // Windup belongs to the source button. Never show a wound on a whiff.
  Z.prepare = (lk,L,s) => {
    const {from,to,v}=lk,d=v===1?-1:1;
    if(from==='dodge'){
      if(to==='light')Z.double(v,L,s);
      else {
        Z.twin(d*1.34,L,{silent:true,leap:to==='heavy'||v===1,lag:6,s});
        if(v===2&&!sv.reduced)Z.twin(-1.34,L,{silent:true,lag:13,s});
      }
      return;
    }
    P.tip.getWorldPosition(tip);
    const p=sim().p;
    // A teleported hunter or a long backswing can leave the previous tip near the lens.
    const q=tip.clone().sub(P.root.position).clampLength(0,2.45);
    q.x+=p.x;q.z+=p.z;q.y=clamp(q.y,1,2.4);
    if(from==='heavy'){
      M.chips(V(p.x,.23,p.z),6,V(0,1,.1),3.1,L.c);smoke(V(p.x,.15,p.z),2,.46);
    }else if(from==='parry')fx.embers(q,sv.reduced?3:7,L.hn,1.45);
    else{
      const kind=from==='grasp'?'ink':from==='crescent'?'water':from==='rift'?'smoke':'fire';
      for(let i=0,n=sv.reduced?3:7;i<n;i++){
        const a=i*TAU/n,dx=Math.cos(a),dy=Math.sin(a);
        M.puff(kind,q.x+dx,q.y+dy,q.z+.3,-dx*6,-dy*6,-1.8,.18,.33,.195,kind==='water'?pearl:L.c,{d:0,st:1,tag:1});
      }
    }
  };
  const originals={'light>rift':Z.needle,'rift>light':Z.echo,'crescent>light':Z.moonsplit,'rift>crescent':Z.crossmoon};
  Z.cast = (lk,L,s) => {
    const {v,id,to}=lk,d=v===1?-1:1;
    if(lk.from==='dodge') Z.twinHit();
    // Anchor the first wound to the actual torso, including when he leans or staggers.
    const a=at(-.53*d,.9,.28),b=at(.46*d,-.57,.28);
    const dir=X.tc.clone().multiplyScalar(to==='grasp'?.62:-.82).addScaledVector(X.rt,d*.54);
    const piece=castLink.pieces[id+':'+v];
    if(piece||id!=='light>rift'&&id!=='crescent>light')maul(a,b,L,{dir,f:(to==='heavy'?1:.71)*s,w:.39,soft:.3});
    M.glow(at(.14*d,-.06,1.58),L.c,17*s,7);
    audio.impact(lk,piece||id==='dodge>light'&&v);
    if(id==='dodge>light'){
      // Firefall: the one that jumps brings the sky down with it. Ring of Fire: the two that meet light the floor
      if(v===2){later(.06,()=>audio.play('firefallIn'));for(let i=0,n=sv.reduced?4:8;i<n;i++)later(.10+i*.022,()=>M.gush('fire',at(rr(-.7,.7),2.7,1.2),2,V(0,-1,0),.5,13,.6,.95,.42,L.c,{d:.4,st:1.5,tag:1,box:.4}));
        later(.25,()=>{for(let i=0,n=sv.reduced?4:8;i<n;i++){const a=i/n*TAU;M.gush('fire',V(X.c0.x,.35,X.c0.z).addScaledVector(X.tc,.8),2,V(Math.cos(a),.35,Math.sin(a)),.7,9,.42,.95,.5,L.c,{d:2.6,st:1.1,tag:1})}M.push(-X.tc.x,-X.tc.z,3.2);audio.play('firefall');kick(0,-1,0,7)})}
      if(v===1)later(.2,()=>{for(let i=0,n=sv.reduced?8:16;i<n;i++){const a=i/n*TAU,d=V(Math.cos(a),0,Math.sin(a));M.gush('fire',V(X.c0.x,.4,X.c0.z).addScaledVector(d,1.3),1,d.setY(.04),.15,11,.55,1.05,.55,L.c,{d:2.7,st:.9,g:-1.6,tag:1})}audio.play('ringoffire');kick(0,-.5,0,5)});
      const side=v===0?1:-1;
      M.gush('fire',at(0,.24,1),v===0?18:11, X.rt.clone().multiplyScalar(v===2?.2:side).setY(v===2?1.2:.12),2.85,9,.58,1.04,.73,L.c,{d:2.4,st:1.1,over:.18,g:-1.35,box:.66,tag:1});
      return;
    }
    if(originals[id]&&!piece)originals[id](v,L,s);else castLink(lk,L,s);
  };
  Z.clear = () => { for (const g of twins) { wear(g, g.m); g.tw = null; g.root.visible = false; } twins.length = 0; M.clear(); };
  Z.tear = tear; return Z;
}
