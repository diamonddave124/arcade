// Draws the combo web. One big shape at a time: a new one sweeps the last one away.
import { THREE, U, V, lerp } from './gfx.js';
import { NAMES } from './combos.js'; import { PIECE_MASS } from './pieces.js'; import { makeMatter } from './matter.js'; import { makeScenes } from './scenes.js';
export function makeShow({ scene, cam, fx, audio, kick, ghosts, P, B, BA, S, C, sim, sv }) {
  const X = { dim: 1, flash: () => {}, split: { a: 0, w: 0, ang: 0 } }, live = [], timers = []; let hero = null, gather = 0;
  const later = (t, f) => timers.push({ t, f, h: hero });
  const pool = (n, mk) => { const a = Array.from({ length: n }, () => { const o = mk(); o.visible = false; scene.add(o); return o; }); let i = 0; return () => { const o = a[i = (i + 1) % n]; for (let k = live.length - 1; k >= 0; k--) if (live[k].o === o) live.splice(k, 1); return o; }; };
  // up(t, a): a falls to 0 when the shape is swept away, and is lower while his eye is warning you
  const run = (o, life, up) => { o.visible = true; live.push({ o, t: 0, life, up, h: hero, k: 1 }); return o; };
  const loose = (o, life, up) => { o.visible = true; live.push({ o, t: 0, life, up, h: null, k: 1, free: 1 }); return o; }; // aftermath: stays when the next combo starts

  // ---- colours: gold, brighter gold when timed, white gold after a parry, blue in Overdrive
  const pal = (q, od) => { const pp = U.paper.value > .5, c = od ? [0x3a9cff, 0x7cc8ff, 0xc4ecff][q] : pp ? [0xf07a10, 0xff9a1c, 0xffb42e][q] : [0xff8a24, 0xffb044, 0xffe2a4][q], h = od ? 0xe8f8ff : q ? 0xffffff : 0xfff0c4; return { c: new THREE.Color(c), h: new THREE.Color(h), n: c, hn: h, hot: [1.05, 1.25, 1.3][q], list: od ? [0x8fdcff, 0xffffff, 0x4aa8ff] : q === 2 ? [0xffffff, 0xffe9b8, 0xffc860] : [0xffb347, 0xffe9b0, 0xff8a24], em: od ? 0x8fdcff : 0xffc070 }; };
  // the flat stage in front of him that faces the camera
  let c0 = V(), rt = V(), tc = V(); const frame = () => { const s = sim(), b = s.b; rt.set(1, 0, 0).applyQuaternion(cam.quaternion).setY(0).normalize(); tc.set(cam.position.x - b.x, 0, cam.position.z - b.z).normalize(); c0.set(b.x, s.sting ? 1.22+b.y : 3.0, b.z); };
  const at = (u, v, z = 1.25, o = V()) => o.copy(c0).addScaledVector(rt, u).addScaledVector(tc, z).setY(Math.max(.05, c0.y + v));

  X.c0 = c0; X.rt = rt; X.tc = tc; const M = X.M = makeMatter({ scene, cam, B, BA, sv }), Z = makeScenes({ scene, cam, fx, M, run, loose, later, pool, at, sim, audio, kick, BA, S, C, X, ghosts, P, sv });
  // ---- director
  const sweep = (keepPending=false) => { M.crack=0; M.quiet(1); Z.twinDrop(keepPending); for (const e of live) if (e.h === hero && !e.free) e.out = 1; else if(e.free && e.o.userData.rubble)e.life=Math.min(e.life,e.t+.105); for (let i = timers.length - 1; i >= 0; i--) if (timers[i].h === hero) timers.splice(i, 1); };

  const od = () => sim().aspect === 'weaver' && sim().p.od > 0;
  const size = lk => [1, 1, 1.07][lk.tier] * [1, 1.025, 1.05][lk.q];
  // Per-rotation material scale. Blend through the sky transition to compensate
  // for the bright ground and sky absorbing pale edges. Only mesh sizes change.
  const mass={
    //                         Dark 1, 2, 3     Bright 1, 2, 3
    'dodge>light'         : [0.913, 0.724, 0.687, 1.017, 0.832, 0.794],
    'parry>light'         : [1.013, 1.146, 0.726, 1.329, 1.307, 0.858],
    'heavy>light'         : [1.132, 0.991, 1.035, 1.239, 1.016, 1.073],
    'light>heavy'         : [1.453, 1.054, 0.895, 1.449, 1.052, 0.855],
    'dodge>heavy'         : [1.391, 1.019, 0.906, 1.302, 1.032, 0.907],
    'parry>heavy'         : [1.212, 0.838, 0.971, 1.263, 0.897, 1.226],
  };
  const palette=lk=>{
    const L=pal(lk.q,od()),m=mass[lk.id];
    // the second different combo in a row is clearly bigger, and good timing adds more
    const pk=lk.id+':'+lk.v,pm=PIECE_MASS[pk]||(NAMES[pk]?[1,1.08]:null);
    L.mass=(pm?lerp(pm[0],pm[1],U.paper.value):lerp(m[lk.v],m[lk.v+3],U.paper.value))*Math.min(1.25,[1,.9,1.2][lk.tier]*[1,1.05,1.12][lk.q]);
    return L;
  };
  X.press = lk => {
    frame();
    Z.twinDrop();
    gather=.38;
    Z.prepare(lk, palette(lk), size(lk));
  };
  X.hit = lk => {
    frame();
    const L = palette(lk);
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
  // One black-and-bone frame at the instant of the biggest blows, and the camera rolls with them
  let impT=9; X.imp={t:0,c:V(),acc:new THREE.Color()};
  X.impact=(T,c)=>{ if(sv.reduced||S.cue||impT<1.1)return; impT=0; X.imp.t=T; X.imp.c.copy(at(0,.1,1)); X.imp.acc.copy(c); };
  X.roll=k=>{ if(!sv.reduced) C.rv=(C.rv||0)+k*(S.cue?.35:1); };
  M.onPush=(x,z)=>{ if(!hero||hero.hitDone||hero.t<.09)return; hero.hitDone=1; const side=Math.sign(x*rt.x+z*rt.z)||1,k=hero.big?1:.45; X.roll(-side*.95*k); if(hero.big){ X.impact(.055,pal(1,od()).c); if(!S.cue)C.zoom=Math.max(C.zoom,.62); audio.play('boom',{g:.55,pan:0}); audio.groan(); } };
  // the open tear strikes again, a moment after you do
  X.echo = (pt, blue) => { const L = pal(0, blue); frame(); const a = Math.random() < .5 ? .8 : -.8; Z.tear(pt, a, 1.5, L, { hold: .06, w: .9 }); audio.say('riftCut', { g: .55, rate: 1.25 }); BA.jolt = Math.max(BA.jolt, .7); kick(Math.sign(a), .2, 0, 2.5); };
  X.tuck = () => gather>0 || (hero && hero.t<.69);
  X.busy = () => !!hero && hero.t < .72;
  X.want = () => 0;
  X.sweep = () => { if (hero) sweep(); hero = null; X.split.w = X.split.a = 0; };
  X.clear = () => { gather=0; X.imp.t=0; C.roll=C.rv=0; Z.clear(); for (const e of live) e.o.visible = false; live.length = timers.length = 0; hero = null; X.split.w = X.split.a = 0; };
  X.update = (dt, cue, realDt=dt) => {
    // Let the impact take shape through hitstop. Physics and poses stay frozen.
    if(hero && hero.t<.09) dt += (realDt-dt)*.53;
    if(hero?.lk && hero.t>.27 && hero.t<1.48){
      const id=hero.lk.id;
      const rate=id==='dodge>light'?1.24:
        id==='parry>heavy'&&hero.lk.v===0?.65:
        id==='parry>light'&&hero.lk.v===1?.655:
        id==='parry>heavy'||id==='parry>light'?.78:
        hero.lk.to==='heavy'&&hero.lk.v!==0?1.21:1.065;
      dt*=NAMES[id+':'+hero.lk.v]&&hero.lk.from!=='dodge'?1:rate;
    }
    gather-=realDt; X.dim = cue ? Math.max(.62,X.dim-realDt*5) : Math.min(1,X.dim+dt*6); impT+=realDt; X.imp.t=Math.max(0,X.imp.t-realDt); if (hero) hero.t += dt;
    for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) { const q = timers[i]; timers.splice(i, 1); const h = hero; hero = q.h; q.f(); hero = h; }
    for (let i = live.length - 1; i >= 0; i--) { const e = live[i]; e.t += dt; if (e.out) e.k -= dt * 11; if (e.t >= e.life || e.k <= 0) { e.o.visible = false; live.splice(i, 1); } else e.up(e.t, e.k * X.dim, !e.out); }
    Z.record(); Z.twinUpdate(dt, X.dim); M.update(dt, X.dim);
  };
  X.timers = timers; X.live = live; return X;
}
