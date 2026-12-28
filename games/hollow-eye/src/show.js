// Draws the combo web. One big shape at a time: a new one sweeps the last one away.
import { THREE, U, V, TEX, clamp, lerp, ease, outC, NOISE, patch, rnd } from './gfx.js';
import { makeGrasp } from './models.js';
import { FINISHERS, NAMES } from './combos.js'; import { PIECE_MASS } from './pieces.js'; import { makeMatter } from './matter.js'; import { makeScenes } from './scenes.js';
const { Mesh, Group } = THREE, R = Math.random, TAU = 6.2832, UP = V(0, 1, 0);
const inC = x => x * x * x;
export function makeShow({ scene, cam, fx, audio, kick, ghosts, P, B, BA, S, C, sim, sv }) {
  const X = { dim: 1, flash: () => {}, split: { a: 0, w: 0, ang: 0 } }, live = [], timers = []; let hero = null, gather = 0, wait = null, D = 0;
  const later = (t, f) => timers.push({ t, f, h: hero });
  const pool = (n, mk) => { const a = Array.from({ length: n }, () => { const o = mk(); o.visible = false; scene.add(o); return o; }); let i = 0; return () => { const o = a[i = (i + 1) % n]; for (let k = live.length - 1; k >= 0; k--) if (live[k].o === o) live.splice(k, 1); return o; }; };
  // up(t, a): a falls to 0 when the shape is swept away, and is lower while his eye is warning you
  const run = (o, life, up) => { o.visible = true; live.push({ o, t: 0, life, up, h: hero, k: 1 }); return o; };
  const loose = (o, life, up) => { o.visible = true; live.push({ o, t: 0, life, up, h: null, k: 1, free: 1 }); return o; }; // aftermath: stays when the next combo starts
  const basic = (o = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, ...o });
  const paint = (m, c, hot, a) => { m.material.color.copy(c).multiplyScalar(hot); m.material.opacity = a; };

  // ---- colours: gold, brighter gold when timed, white gold after a parry, blue in Overdrive
  const pal = (q, od) => { const pp = U.paper.value > .5, c = od ? [0x3a9cff, 0x7cc8ff, 0xc4ecff][q] : pp ? [0xf07a10, 0xff9a1c, 0xffb42e][q] : [0xff8a24, 0xffb044, 0xffe2a4][q], h = od ? 0xe8f8ff : q ? 0xffffff : 0xfff0c4; return { c: new THREE.Color(c), h: new THREE.Color(h), n: c, hn: h, hot: [1.05, 1.25, 1.3][q], list: od ? [0x8fdcff, 0xffffff, 0x4aa8ff] : q === 2 ? [0xffffff, 0xffe9b8, 0xffc860] : [0xffb347, 0xffe9b0, 0xff8a24], em: od ? 0x8fdcff : 0xffc070 }; };
  // the flat stage in front of him that faces the camera
  let c0 = V(), rt = V(), tc = V(); const frame = () => { const s = sim(), b = s.b; rt.set(1, 0, 0).applyQuaternion(cam.quaternion).setY(0).normalize(); tc.set(cam.position.x - b.x, 0, cam.position.z - b.z).normalize(); c0.set(b.x, 3.0, b.z); };
  const at = (u, v, z = 1.25, o = V()) => o.copy(c0).addScaledVector(rt, u).addScaledVector(tc, z).setY(Math.max(.05, c0.y + v));

  X.c0 = c0; X.rt = rt; X.tc = tc; const M = X.M = makeMatter({ scene, cam, B, BA, sv }), Z = makeScenes({ scene, cam, fx, M, run, loose, later, pool, at, sim, audio, kick, BA, S, C, X, ghosts, P, sv });
  // ---- swords
  const swG = (() => { const p = [], c = [], q = (a, b, d, k) => { p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) c.push(k, k, k); }; const T = [0, 0, 0], w = .11, h = 1.5; for (const s of [-1, 1]) for (const z of [-1, 1]) { q([s * w, .34, 0], [0, .34, z * .035], T, s * z > 0 ? 1.7 : .7); q([s * w, .34, 0], [s * w * .8, h, 0], [0, h, z * .035], s * z > 0 ? 1.7 : .7); q([s * w, .34, 0], [0, h, z * .035], [0, .34, z * .035], s * z > 0 ? 1.7 : .7); } const bx = (x0, x1, y0, y1, k) => { for (const z of [-.05, .05]) { q([x0, y0, z], [x1, y0, z], [x1, y1, z], k); q([x0, y0, z], [x1, y1, z], [x0, y1, z], k); } }; bx(-.34, .34, h, h + .09, .3); bx(-.045, .045, h + .09, h + .52, .22); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; })();
  const swP = pool(18, () => { const m = new Mesh(swG, basic({ vertexColors: true, depthWrite: true })); m.renderOrder = 5; return m; }); const dn = V(0, -1, 0), sd = V();
  // from: start point, to: where the tip lands, hover then fly
  const sword = (from, to, sz, hover, fly, stay, L, hit) => { const m = swP(), A = from.clone(), T = to.clone(), d = T.clone().sub(A).normalize(); m.quaternion.setFromUnitVectors(dn, d); m.rotateY(R() * .6 + (Math.abs(d.y) > .7 ? C.yaw : 0)); let done = false; run(m, hover + fly + stay, (t, k) => { const e = clamp((t - hover) / fly), f = clamp((t - hover - fly - stay + .22) / .22), g = outC(t / .12); if (e >= 1 && !done) { done = true; hit && hit(); } m.position.copy(A).lerp(T, e * e); if (t < hover) m.position.addScaledVector(d, -.35 * ease(t / hover)); const S1 = sz * (.4 + .6 * g); m.scale.set(S1 * (1 - f), S1, S1 * (1 - f)); paint(m, L.c, L.hot * (1.25 + (1 - g) * 1.2), k * (1 - f * f)); m.position.y += f * .6; }); };
  const clear = (i, n) => Math.atan2(tc.z, tc.x) + .75 + i / (n - 1) * (TAU - 1.5); // never between you and his eye
  // ---- ink arms from the floor
  const arP = pool(5, () => makeGrasp());
  const arm = (from, to, arch, life, d, L, up, w = 1.5) => later(d, () => { const g = arP(), A = from.clone(), T = to.clone(); g.w = w; run(g, life, (t, k) => { const e = Math.min(outC(t / .14), 1 - ease((t - life + .2) / .2)) * k; if (up) up(t, T); g.visible = e > .02; if (g.visible) g.set(A, T, e, arch, U.time.value, clamp((t - .12) / .08)); }); });
  // ---- small shared finish: a ring, a few sparks
  const pop = (L, s, v = 0) => { const q = at(0, v, 1.3); fx.shock(q, 1.1 + s * 1.7, L.n, .26, cam.quaternion, 1.15); fx.embers(q, Math.round(6 + s * 7), L.em, 1.6 + s); S.bossF = Math.min(.5, S.bossF + .14 * s); };
  const floor = (L, r) => fx.shock(V(c0.x, .07, c0.z), r, L.n, .4, null, 1.1);

  // ---- black sun, wing
  const suP = pool(1, () => { const m = new Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.time, a: { value: 1 }, c: { value: new THREE.Color() }, h: { value: new THREE.Color() }, k: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float t,a,k;uniform vec3 c,h;${NOISE} void main(){float r=length(v),g=atan(v.y,v.x);float R0=.5;float n=vn(vec2(g*4.+t*.6,t*1.4))*.55+vn(vec2(g*11.-t,r*6.-t*4.))*.45;float ray=smoothstep(R0+.1+.4*n,R0,r);float rim=smoothstep(.05,.0,abs(r-R0-.012));float core=step(r,R0);float al=max(core,max(ray*.85,rim))*a;if(al<.03)discard;vec3 o=mix(c*(.7+ray),h*1.6,max(rim,smoothstep(R0+.1,R0,r)));o=mix(o,vec3(.004,.002,.008),core*(1.-rim));gl_FragColor=vec4(o,al);}` })); m.renderOrder = 1; return m; });
  const feG = (() => { const n = 10, p = [], u = [], ix = []; for (let i = 0; i <= n; i++) { const k = i / n, w = .3 * Math.pow(Math.sin(Math.PI * Math.min(1, .1 + k * .9)), .7), bend = k * k * .35; p.push(k, bend - w * .35, 0, k, bend + w * .65, 0); u.push(k, 0, k, 1); if (i < n) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; })();
  const wiP = pool(2, () => { const g = new Group(); g.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color() }, a: { value: 1 }, t: U.time }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform vec3 c;uniform float a,t;${NOISE} void main(){float e=smoothstep(.16,.02,min(v.y,1.-v.y));float q=smoothstep(.03,.0,abs(v.y-.42))*.5;float bn=step(.38,vn(vec2(v.x*22.,v.y*5.+t*3.)));float tip=smoothstep(.55,1.,v.x);vec3 o=mix(vec3(.012,.009,.016),c,clamp(e*(.5+.5*bn)+q*.6+tip*bn*.55,0.,1.));gl_FragColor=vec4(o,a);}` }); g.f = Array.from({ length: 15 }, (_, i) => { const m = new Mesh(feG, g.m); m.renderOrder = 6 + i * .01; m.frustumCulled = false; g.add(m); return m; }); return g; });
  const wing = (side, L, big, T) => { const g = wiP(); let hit = 0; run(g, T + .5, (t, k) => { const o = outC(t / .42), sw = ease(clamp((t - T + .2) / .24)), f = clamp((t - T - .16) / .32); at(side * 5.0 * big, -2.6, 2.2, g.position); g.quaternion.copy(cam.quaternion); g.scale.set(-side * big, big, 1); g.m.uniforms.c.value.copy(L.c).multiplyScalar(L.hot * 1.25); g.m.uniforms.a.value = k * (1 - f) * clamp(t / .08); g.f.forEach((m, i) => { const cv = i > 8, j = cv ? (i - 9) / 5 : i / 8; m.rotation.z = lerp(1.75, 1.95 - j * 1.15, o) - sw * 1.75; const l = (cv ? 4.4 - j * .9 : 8.6 - Math.abs(j - .35) * 4.2) * (.55 + .45 * o); m.scale.set(l, cv ? 2.0 : 2.6 + j * 1.1, 1); m.position.z = i * .012; }); }); };

  // ---- finishers: about 0.8 s of build-up, then one blow
  const clock=pool(1,()=>new Group());
  const FT = .78, uses = {}; const FIN = {
    swords(L, v, s) { const b = sim().b; audio.build('finSwordsIn'); if (v) { for (let i = 0; i < 12; i++) { const a = clear(i, 12), r = 4.4; sword(V(b.x + Math.cos(a) * r, 3.2 + Math.sin(a * 3) * .8, b.z + Math.sin(a) * r), V(b.x + Math.cos(a) * .7, 2.4, b.z + Math.sin(a) * .7), 2.1 * s, FT - .1 - (11 - i) * .02, .1, .5, L, null); } return; }
      for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 1 + (i / 13) * 3.1, x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r; sword(V(x, 10.2 + (i % 3) * .5, z), V(x, .35, z), 1.75 * s, .3 + i * .03, .1, .75 - i * .02, L, () => { kick(R() - .5, -.6, 0, 2); fx.burst(V(x, .1, z), 3, [0x6e6258, L.n], { speed: 4, size: .14, up: 3 }); }); } sword(at(0, 11, 1), at(0, -2.9, .8), 3.2 * s, FT - .13, .13, .55, L); },
    sun(L, v, s) { const m = suP(), b = sim().b; audio.build('finSunIn'); run(m, FT + .3, (t, k) => { const e = outC(t / .4), q = inC(clamp((t - FT + .2) / .2)), f = clamp((t - FT) / .3), r = 6.6 * s; m.position.set(b.x, lerp(6.2, 3, q), b.z).addScaledVector(tc, lerp(-2.6, 1.6, q)); m.quaternion.copy(cam.quaternion); if (v) m.rotateZ(t * 2); m.scale.setScalar(Math.max(.01, lerp(r * e, .5, q) * (1 + f * 3))); m.material.uniforms.a.value = k * (1 - f); m.material.uniforms.c.value.copy(L.c).multiplyScalar(L.hot * 1.3); m.material.uniforms.h.value.copy(L.h); }); for (let i = 0; i < 14; i++) later(.1 + i * .035, () => { const a = R() * TAU, q = at(Math.cos(a) * 5, Math.sin(a) * 4, 1); fx.p(q.x, q.y, q.z, (c0.x - q.x) * 2.2, (c0.y - q.y) * 2.2, (c0.z - q.z) * 2.2, .1, L.em, .45, { g: 0, drag: 0, hot: 1.6 }); }); },
    horizon(L, v) { audio.build('finHorizonIn'); X.split.ang = v ? .5 : -.06; const h = hero; run(clock(), FT + .34, (t, k) => { X.split.w = k * (t < FT ? outC(t / .3) : 1 - clamp((t - FT) / .34)); X.split.a = t < FT ? 0 : .05 * (1 - ease((t - FT) / .3)); X.split.c = L; X.split.g = outC(t / .32); }); },
    wing(L, v, s) { audio.build('finWingIn'); wing(-1, L, s, FT); if (v) wing(1, L, s, FT); },
    hands(L, v, s) { const b = sim().b; audio.build('finHandsIn'); for (let i = 0; i < 5; i++) { const a = C.yaw + Math.PI + [-1.0, 1.05, -1.75, 1.8, 3.1][i], r = v ? 4.6 : 3.5; arm(V(b.x + Math.sin(a) * r, -.4, b.z + Math.cos(a) * r), V(b.x + Math.sin(a) * .75, 1.7 + i * .85, b.z + Math.cos(a) * .75), v ? 3.4 : 2.4, FT + .42, i * .07, L, (t, T) => { const q = t + i * .07 - FT + .1; if (q > 0) T.y = Math.max(.7, T.y - D * 14 * clamp(q * 9)); }, 2.5); } floor(L, 5); },
  };

  // ---- director
  const sweep = (keepPending=false) => { M.crack=0; M.quiet(1); Z.twinDrop(keepPending); for (const e of live) if (e.h === hero && !e.free) e.out = 1; else if(e.free && e.o.userData.rubble)e.life=Math.min(e.life,e.t+.105); for (let i = timers.length - 1; i >= 0; i--) if (timers[i].h === hero) timers.splice(i, 1); };

  const od = () => sim().p.od > 0;
  const size = lk => [1, 1, 1.07][lk.tier] * [1, 1.025, 1.05][lk.q];
  // Per-rotation material scale. Blend through the sky transition to compensate
  // for the bright ground and sky absorbing pale edges. Only mesh sizes change.
  const mass={
    //                         Dark 1, 2, 3     Bright 1, 2, 3
    'dodge>light'         : [0.913, 0.724, 0.687, 1.017, 0.832, 0.794],
    'parry>light'         : [1.013, 1.146, 0.726, 1.329, 1.307, 0.858],
    'heavy>light'         : [1.132, 0.991, 1.035, 1.239, 1.016, 1.073],
    'rift>light'          : [1.019, 0.816, 0.886, 1.119, 0.985, 0.969],
    'crescent>light'      : [0.988, 0.981, 0.971, 1.139, 1.089, 1.09],
    'grasp>light'         : [1.104, 1.103, 1.165, 1.237, 1.202, 1.232],
    'overdrive>light'     : [0.981, 1.202, 0.975, 1.024, 1.481, 1.088],
    'light>heavy'         : [1.453, 1.054, 0.895, 1.449, 1.052, 0.855],
    'dodge>heavy'         : [1.391, 1.019, 0.906, 1.302, 1.032, 0.907],
    'parry>heavy'         : [1.212, 0.838, 0.971, 1.263, 0.897, 1.226],
    'rift>heavy'          : [0.978, 0.887, 0.966, 1.017, 0.934, 1.02],
    'crescent>heavy'      : [1.099, 0.892, 0.862, 1.165, 0.957, 1.113],
    'grasp>heavy'         : [0.994, 0.986, 1.002, 1.043, 1.011, 1.026],
    'overdrive>heavy'     : [1.305, 0.958, 1.003, 1.433, 0.954, 1.043],
    'light>rift'          : [0.985, 0.969, 1.14, 1.046, 1.036, 1.312],
    'heavy>rift'          : [1.022, 0.709, 0.864, 1.071, 0.785, 0.921],
    'dodge>rift'          : [0.987, 0.697, 0.658, 1.066, 0.755, 0.736],
    'parry>rift'          : [1.023, 0.765, 0.75, 1.254, 1.002, 0.888],
    'crescent>rift'       : [0.884, 0.819, 0.856, 1.003, 0.894, 0.941],
    'grasp>rift'          : [0.904, 0.753, 0.909, 0.955, 0.811, 1.002],
    'overdrive>rift'      : [1.001, 0.816, 0.818, 1.07, 0.852, 0.901],
    'light>crescent'      : [1.002, 0.988, 1.182, 1.252, 1.185, 1.331],
    'heavy>crescent'      : [1.019, 0.969, 1.008, 1.146, 1.261, 1.187],
    'dodge>crescent'      : [0.922, 0.808, 0.805, 1.191, 0.929, 1.033],
    'parry>crescent'      : [1.041, 0.932, 0.99, 1.269, 1.176, 1.323],
    'rift>crescent'       : [0.768, 0.893, 0.835, 0.985, 1.192, 0.958],
    'grasp>crescent'      : [1.189, 0.874, 0.879, 1.44, 1.032, 0.965],
    'overdrive>crescent'  : [0.966, 0.957, 0.867, 1.225, 1.05, 1.094],
    'light>grasp'         : [1.331, 1.185, 1.323, 1.261, 1.207, 1.45],
    'heavy>grasp'         : [1.053, 1.219, 1.037, 1.075, 1.15, 1.082],
    'dodge>grasp'         : [1.224, 1.022, 0.886, 1.249, 1.085, 0.935],
    'parry>grasp'         : [1.217, 1.001, 1.039, 1.36, 1.104, 1.408],
    'rift>grasp'          : [1.05, 0.796, 1.175, 1.083, 0.859, 1.346],
    'crescent>grasp'      : [1.149, 0.959, 1.035, 1.396, 1.014, 1.102],
    'overdrive>grasp'     : [0.998, 1.01, 1.037, 1.061, 1.038, 1.098],
  };
  const palette=lk=>{
    const L=pal(lk.q,od()||lk.from==='overdrive'),m=mass[lk.id];
    // the second different combo in a row is clearly bigger, and good timing adds more
    const pk=lk.id+':'+lk.v,pm=PIECE_MASS[pk]||(NAMES[pk]?[1,1.08]:null);
    L.mass=(pm?lerp(pm[0],pm[1],U.paper.value):lerp(m[lk.v],m[lk.v+3],U.paper.value))*Math.min(1.25,[1,.9,1.2][lk.tier]*[1,1.05,1.12][lk.q]);
    return L;
  };
  X.press = lk => {
    if (lk.tier === 3 || (hero?.fin && hero.t < FT)) return;
    frame();
    Z.twinDrop();
    gather=.38;
    Z.prepare(lk, palette(lk), size(lk));
  };
  X.hit = lk => {
    if (lk.tier === 3) return;
    frame();
    const L = palette(lk);
    if (hero?.fin && hero.t < FT + .1) { fx.embers(at(0,-.4,1.4),7,L.em,2);return; }
    if (hero) sweep(lk.from==='dodge');
    hero = {t:0,lk,big:lk.tier===2||lk.q===2}; M.kind=lk.to; M.amp=[1,.88,1.3][lk.tier]*[1,1.08,1.2][lk.q];
    Z.cast(lk,L,size(lk));
    if (lk.tier === 2) M.glow(at(0,.4,2.1),L.c,26,5);
    if (lk.q) fx.embers(at(0,0,1.1),sv.reduced?3:7,L.em,2.6);
    if (!S.cue && !sv.reduced) {
      C.zoom = Math.max(C.zoom, lk.to==='heavy'?.42:lk.tier===2?.31:.21);
      if (lk.q === 2) X.flash(.045,L.hn);
    }
  };
  X.special=(name,d={},blue=od())=>{
    if(hero?.fin&&hero.t<FT)return;
    if(name==='shatter'||name==='starCut'&&d.i===0||name==='starEnd'){
      if(hero)sweep();
      hero={t:0,special:name,big:name!=='starCut'};
    }
    M.kind=name==='shatter'?'light':'heavy'; M.amp=1.25; frame();Z.special(name,d,pal(1,blue));
  };
  // One black-and-bone frame at the instant of the biggest blows, and the camera rolls with them
  let impT=9; X.imp={t:0,c:V(),acc:new THREE.Color()};
  X.impact=(T,c)=>{ if(sv.reduced||S.cue||impT<1.1)return; impT=0; X.imp.t=T; X.imp.c.copy(at(0,.1,1)); X.imp.acc.copy(c); };
  X.roll=k=>{ if(!sv.reduced) C.rv=(C.rv||0)+k*(S.cue?.35:1); };
  M.onPush=(x,z)=>{ if(!hero||hero.fin||hero.hitDone||hero.t<.09&&hero.lk?.id!=='light>rift')return; hero.hitDone=1; const side=Math.sign(x*rt.x+z*rt.z)||1,k=hero.big?1:.45; X.roll(-side*.95*k); if(hero.big){ X.impact(.055,pal(1,od()).c); if(!S.cue)C.zoom=Math.max(C.zoom,.62); audio.play('boom',{g:.55,pan:0}); audio.groan(); } };
  X.fin = lk => { M.kind=lk.to; M.amp=1; frame(); BA.react(lk.to,-tc.x,-tc.z,.4); if (hero) sweep(); const [k] = FINISHERS[lk.to], n = uses[k] = (uses[k] ?? -1) + 1; hero = { t: 0, lk, fin: k }; FIN[k](pal(lk.q, od()), n % 2, [1, 1.05, 1.12][lk.q]); audio.duck(.45, .8); };
  // the open tear strikes again, a moment after you do
  X.echo = (pt, blue) => { const L = pal(0, blue); frame(); const a = Math.random() < .5 ? .8 : -.8; Z.tear(pt, a, 1.5, L, { hold: .06, w: .9 }); audio.say('riftCut', { g: .55, rate: 1.25 }); BA.jolt = Math.max(BA.jolt, .7); kick(Math.sign(a), .2, 0, 2.5); };
  X.finHit = lk => { const L = pal(lk.q, od()), k = FINISHERS[lk.to][0]; frame(); { const d=lk.to==='crescent'?rt:tc, k=lk.to==='crescent'?1:-1; BA.react(lk.to,d.x*k,d.z*k,1.75); X.impact(.09,L.c); X.roll(lk.to==='crescent'?-1.7:1.2); } audio.finish({ swords: 'finSwords', sun: 'finSun', horizon: 'finHorizon', wing: 'finWing', hands: 'finHands' }[k]); audio.groan(1.3); kick(k === 'wing' ? 1 : 0, k === 'horizon' ? .3 : -1, 0, 14); C.zoom = .55; if (k !== 'horizon') { floor(L, 7.5); fx.shards(at(0, .2, 1), k === 'sun' ? 26 : 14, L.list); } pop(L, 1.7); if (lk.q === 2) X.flash(.12, 0xfff4dc); };
  X.tuck = () => gather>0 || (hero && !hero.fin && hero.t<.69);
  X.busy = () => !!hero && (hero.fin ? hero.t < FT + .3 : hero.t < .72); X.want = () => hero && hero.fin && hero.t < FT + .05 ? (hero.fin === 'horizon' ? .62 : .42) * clamp(hero.t / .2) : 0;
  X.sweep = () => { if (hero) sweep(); hero = null; X.split.w = X.split.a = 0; };
  X.clear = () => { gather=0; X.imp.t=0; C.roll=C.rv=0; Z.clear(); for (const e of live) e.o.visible = false; live.length = timers.length = 0; hero = null; X.split.w = X.split.a = 0; };
  X.update = (dt, cue, realDt=dt) => {
    // Let the impact take shape through hitstop. Physics and poses stay frozen.
    if(hero && !hero.fin && hero.t<.09) dt += (realDt-dt)*.53;
    if(hero?.lk && !hero.fin && hero.t>.27 && hero.t<1.48){
      const id=hero.lk.id;
      const rate=id==='crescent>light'?1.94:id==='overdrive>crescent'?1.65:
        id==='rift>crescent'||id==='dodge>light'?1.24:
        id==='parry>crescent'&&hero.lk.v===0?lerp(.84,.67,U.paper.value):
        id==='parry>heavy'&&hero.lk.v===0?.65:
        id==='parry>light'&&hero.lk.v===1?.655:
        id==='rift>light'?[.64,1.54,.595][hero.lk.v]:
        id==='parry>heavy'||id==='parry>light'?.78:
        hero.lk.to==='heavy'&&hero.lk.v!==0?1.21:1.065;
      dt*=NAMES[id+':'+hero.lk.v]&&hero.lk.from!=='dodge'?1:rate;
    }
    gather-=realDt; D = dt; X.dim = cue ? Math.max(.62,X.dim-realDt*5) : Math.min(1,X.dim+dt*6); impT+=realDt; X.imp.t=Math.max(0,X.imp.t-realDt); if (hero) hero.t += dt;
    for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) { const q = timers[i]; timers.splice(i, 1); const h = hero; hero = q.h; q.f(); hero = h; }
    for (let i = live.length - 1; i >= 0; i--) { const e = live[i]; e.t += dt; if (e.out) e.k -= dt * 11; if (e.t >= e.life || e.k <= 0) { e.o.visible = false; live.splice(i, 1); if (hero && hero.fin === 'horizon' && e.h === hero) X.split.w = X.split.a = 0; } else e.up(e.t, e.k * X.dim, !e.out); }
    Z.record(); Z.twinUpdate(dt, X.dim); M.update(dt, X.dim);
  };
  X.timers = timers; X.live = live; return X;
}
