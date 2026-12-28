// The hunter's own performance for every linked move: three per finishing button, plus one for each finisher.
// Purely visual. Times are seconds before (-) or after (+) the instant the blow lands, so hits never move.
import { THREE, V, clamp, ease, outC, NOISE } from './gfx.js';
const PI = Math.PI;
// key: [until, pose, speed]   hop: [height, from, to, skew]   spin/flip: [turns, from, to]   fwd: [metres, from, to]   away: hold his back to the boss until this time
export function makeMoves(mix) {
  const both = (x, z = .2) => ({ armR: [x, 0, -z], armL: [x, 0, z] });
  const arms = (r, er, l, el) => ({ armR: r, elR: [er, 0, 0], armL: l, elL: [el, 0, 0] });
  const legs = (r, kr, l, kl, w = .14) => ({ legR: [r, 0, -w], knR: [kr, 0, 0], legL: [l, 0, w], knL: [kl, 0, 0] });
  const sw = (x, z = 0) => ({ sw: [x, 0, z], sl: [x, 0, -z] });
  const kneel = { ...legs(.7, 1.45, -1.25, 1.35, .18), y: -.36 }, lunge = { ...legs(.95, .3, -1.25, 1.1, .1), y: -.34 }, air = legs(.55, 1.2, -1.15, 1.6, .12), dangle = legs(.35, .75, -.35, 1.15, .1);
  const l = [
    // Rising Spin: coils low, tears upward through a full turn
    { keys: [[-.03, mix({ hips: [.3, -.7, 0], chest: [.4, -.9, 0], ...arms([.6, 0, -.7], -.2, [-.6, 0, .5], -.9), ...sw(2.7), ...kneel, y: -.3 }), 40], [.2, mix({ hips: [-.2, .3, 0], chest: [-.45, .5, -.15], head: [-.35, 0, 0], ...arms([-2.95, 0, .05], 0, [.4, 0, 1.15], -.2), ...sw(3.05), ...dangle, y: .1 }), 46], [.36, mix({ chest: [-.1, .7, 0], ...arms([-1.5, .3, -1.35], 0, [.3, 0, .8], -.4), ...sw(3.0), ...lunge }), 22]], hop: [1.15, -.08, .3, .7], spin: [1, -.08, .2], trail: [-.05, .19] },
    // Impaler: everything behind one straight thrust
    { keys: [[-.065, mix({ hips: [.25, -.9, 0], chest: [.2, -.7, 0], head: [-.2, 1.2, 0], ...arms([.95, 0, -.35], -1.5, [-1.6, -.2, .1], 0), ...sw(2.3), ...legs(.5, 1.0, -.8, 1.1), y: -.22 }), 44], [.4, mix({ hips: [.45, .5, 0], chest: [.35, .75, 0], head: [-.55, -.9, 0], ...arms([-2.75, .15, .15], 0, [1.1, 0, .9], -.1), ...sw(PI), ...legs(1.15, .12, -1.35, 1.15, .06), y: -.4 }), 80]], hop: [.95, -.11, .3, .75], fwd: [.75, -.07, .02], trail: [-.05, .1] },
    // Falling Leaf: over his own shoulder and down through the target
    { keys: [[-.02, mix({ hips: [.2, 0, 0], chest: [-.1, 0, 0], ...arms([-2.9, 0, -.1], -.5, [-2.7, 0, -.15], -.6), ...sw(2.6), ...air }), 44], [.1, mix({ hips: [.35, 0, -.35], chest: [.6, -.3, -.2], ...arms([-1.5, 0, -.75], 0, [-1.5, 0, .75], -.1), ...sw(3.05), ...air, y: .05 }), 44], [.4, mix({ hips: [.3, .2, 0], chest: [.55, .35, 0], head: [-.5, 0, 0], ...arms([-.75, 0, .15], 0, [.8, 0, .9], -.3), ...sw(2.9), ...kneel }), 34]], hop: [1.05, -.12, .17, .8], flip: [1, -.12, .13], trail: [-.05, .16] },
  ];
  const h = [
    // Meteor: up over the rocks, both hands, all the way down
    { load: mix({ hips: [.25, 0, 0], chest: [.35, -.25, 0], head: [-.4, 0, 0], ...arms([.75, 0, -.5], -.3, [.65, 0, .5], -.4), ...sw(2.4), ...legs(.4, 1.1, -.95, 1.5), y: -.32 }), keys: [[-.05, mix({ hips: [-.25, 0, 0], chest: [-.6, 0, 0], head: [-.2, 0, 0], ...arms([-3.05, 0, .1], -.45, [-3.05, 0, -.1], -.45), ...sw(2.5), ...air, y: .1 }), 40], [.5, mix({ hips: [.55, 0, 0], chest: [.75, 0, 0], head: [-.75, 0, 0], ...arms([-.95, 0, .22], 0, [-.95, 0, -.22], -.1), ...sw(2.95), ...kneel }), 60]], hop: [2.3, -.19, .01, .62], trail: [-.07, .06] },
    // Grave Marker: turns the blade over and stakes it into the floor
    { load: mix({ hips: [0, -.3, 0], chest: [-.35, -.4, 0], ...arms([-2.4, 0, -.3], -1.1, [-2.2, 0, -.1], -1.2), ...sw(4.6), ...legs(.3, .4, -.5, .7), y: -.12 }), keys: [[-.05, mix({ hips: [-.1, 0, 0], chest: [-.45, 0, 0], head: [-.3, 0, 0], ...arms([-2.75, 0, .25], -.7, [-2.75, 0, -.25], -.7), ...sw(6.6), ...legs(.1, .9, -1.2, 1.8) }), 40], [.55, mix({ hips: [.35, 0, 0], chest: [.45, 0, 0], head: [.25, 0, 0], ...arms([-1.35, 0, .35], -.5, [-1.35, 0, -.35], -.5), ...sw(4.25), ...kneel }), 58]], hop: [1.75, -.18, .0, .66], trail: [-.05, .05] },
    // Millstone: winds a full turn on his heels, then brings it over the top
    { load: mix({ hips: [.1, -.9, 0], chest: [.15, -1.0, 0], head: [0, 1.3, 0], ...arms([-1.2, -.3, -1.2], 0, [-1.1, .2, .3], -.8), ...sw(3), ...legs(.5, .6, -.6, .9, .25), y: -.24 }), keys: [[-.06, mix({ hips: [.1, 0, 0], chest: [-.15, .2, 0], ...arms([-1.65, 0, -1.35], 0, [-1.4, 0, 1.2], -.2), ...sw(3.05), ...legs(.4, .5, -.5, .6, .3), y: -.1 }), 44], [.5, mix({ hips: [.4, .35, 0], chest: [.65, .4, .1], head: [-.6, -.5, 0], ...arms([-1.15, .1, .3], 0, [.6, 0, 1.15], -.2), ...sw(2.95), ...legs(1.1, .2, -1.25, 1.35, .2), y: -.42 }), 56]], hop: [1.1, -.17, .0, .75], spin: [1, -.2, -.02], trail: [-.17, .06] },
  ];
  const s1 = [
    // Unseen Cut: stops with his back turned. The wound opens behind him
    { away: .34, keys: [[-.17, null], [-.02, mix({ hips: [.35, 0, 0], chest: [.45, .2, 0], head: [-.35, 0, 0], ...arms([-.9, 0, -1.35], 0, [.6, 0, .8], -.6), ...sw(3), ...lunge, y: -.42 }), 44], [.4, mix({ hips: [.05, 0, 0], chest: [.02, .1, 0], head: [.28, 0, 0], ...arms([.28, 0, -.75], 0, [.1, 0, .25], -.35), ...sw(3.0), ...legs(.25, .1, -.35, .15, .1), y: -.04 }), 26]], trail: [-.17, .02] },
    // Last Step: slides in on one knee, blade dragging a line through the floor
    { away: .2, keys: [[-.17, null], [.12, mix({ hips: [.25, -.4, 0], chest: [.35, -.6, 0], head: [-.4, .6, 0], ...arms([1.15, 0, -.75], 0, [-.5, 0, .4], -.6), ...sw(2.75), ...legs(1.0, 1.1, -1.5, 1.2, .2), y: -.52 }), 40], [.45, mix({ hips: [-.05, .3, 0], chest: [-.25, .5, 0], ...arms([-2.1, 0, -.95], 0, [.4, 0, .7], -.3), ...sw(3.05), ...legs(.5, .3, -.6, .5), y: -.1 }), 30]], trail: [-.12, .24] },
    // Corkscrew: leaves the rift spinning
    { away: .1, keys: [[-.17, null], [.03, mix({ hips: [.5, 0, .3], chest: [.1, .3, 0], ...arms([-1.5, 0, -1.3], 0, [-1.4, 0, 1.2], 0), ...sw(3.05), ...air }), 44], [.45, mix({ hips: [.45, .4, 0], chest: [.4, .4, .15], head: [-.7, -.5, 0], ...arms([.9, 0, -1.2], 0, [-.75, 0, .15], 0), ...sw(2.9), ...kneel, y: -.5 }), 34]], hop: [1.2, -.17, .1, .8], spin: [1.5, -.17, .1], trail: [-.15, .11] },
  ];
  const s2 = [
    // Full Moon: one flat turn with the blade at arm's length
    { keys: [[-.07, mix({ hips: [.1, -.9, 0], chest: [.2, -1.0, 0], head: [0, 1.2, 0], ...arms([-1.0, -.5, -.9], -.4, [-1.2, .2, .2], -1), ...sw(2.8), ...legs(.5, .8, -.6, 1.0, .2), y: -.26 }), 36], [.22, mix({ hips: [.05, .3, 0], chest: [.05, .5, 0], ...arms([-.35, 0, -1.05], 0, [-.35, 0, 1.2], 0), ...sw(3.05), ...legs(.5, .5, -.7, 1.1, .3), y: .02 }), 52], [.42, mix({ hips: [.1, .7, 0], chest: [.15, .95, 0], head: [-.1, -1, 0], ...arms([-1.5, .3, .1], 0, [.4, 0, 1.0], -.2), ...sw(3.0), ...lunge }), 24]], hop: [.7, -.12, .24, .8], spin: [1, -.09, .14], trail: [-.08, .17] },
    // Moonfall: a backward somersault, the edge drawn up under it
    { keys: [[-.08, mix({ hips: [.35, 0, 0], chest: [.5, 0, 0], ...arms([.5, 0, -.35], 0, [.5, 0, .35], 0), ...sw(2.9), ...legs(.2, 1.1, -.9, 1.7), y: -.36 }), 38], [.14, mix({ hips: [-.3, 0, 0], chest: [-.6, 0, 0], head: [-.3, 0, 0], ...arms([-2.7, 0, -.2], 0, [-2.5, 0, .5], 0), ...sw(3.1), ...legs(-.2, .5, -.9, .9, .15) }), 50], [.42, mix({ hips: [.3, -.3, 0], chest: [.25, -.4, 0], head: [-.4, .5, 0], ...arms([.8, 0, -1.0], 0, [-.7, 0, .4], -.3), ...sw(2.85), ...kneel }), 30]], hop: [1.7, -.1, .28, .75], flip: [-1, -.09, .2], fwd: [-.7, -.05, .2], trail: [-.07, .13] },
    // Moonrise: one knee down, and the blade goes from the floor to the sky
    { keys: [[-.06, mix({ hips: [.25, -.6, 0], chest: [.45, -.8, .1], head: [-.3, .8, 0], ...arms([.9, 0, -.8], -.1, [-.9, 0, .1], -1.1), ...sw(2.8), ...kneel }), 36], [.5, mix({ hips: [0, .35, 0], chest: [-.3, .5, -.1], head: [-.35, -.4, 0], ...arms([-2.75, 0, -.35], 0, [.2, 0, 1.25], -.1), ...sw(3.1), ...legs(.8, 1.2, -1.2, 1.25, .16), y: -.4 }), 46]], trail: [-.08, .12] },
  ];
  const s4 = [
    // Heave: takes hold, then throws his whole back into the pull
    { keys: [[-.03, mix({ hips: [.3, .5, 0], chest: [.35, .6, 0], head: [-.4, -.8, 0], ...arms([.8, 0, -.8], -.2, [-1.75, .1, .05], 0), ...sw(2.7), ...legs(1.0, .2, -1.1, 1.0), y: -.26 }), 34], [.45, mix({ hips: [-.35, -.6, 0], chest: [-.4, -.75, 0], head: [.35, 1, 0], ...arms([-.4, 0, -1.3], -.1, [.75, 0, .75], -1.75), ...sw(2.9), ...legs(.35, 1.0, -1.05, .25, .26), y: -.28 }), 48]], fwd: [-.45, .0, .08], fist: 1 },
    // Unearth: hand to the floor, then up with everything under it
    { keys: [[-.03, mix({ hips: [.6, .3, 0], chest: [.65, .3, 0], head: [-.7, 0, 0], ...arms([.8, 0, -.9], 0, [-1.35, 0, .1], 0), ...sw(2.8), ...kneel, y: -.52 }), 34], [.5, mix({ hips: [-.2, 0, 0], chest: [-.5, 0, 0], head: [-.35, 0, 0], ...arms([-.35, 0, -1.25], 0, [-2.85, 0, .4], -.35), ...sw(2.9), ...legs(.2, .25, -.3, .2, .24), y: .03 }), 40]], hop: [1.15, -.02, .34, .7], fist: 1 },
    // Crush: an open hand held high, closed against the ground
    { keys: [[-.04, mix({ hips: [-.15, .2, 0], chest: [-.4, .3, 0], head: [-.2, 0, 0], ...arms([.35, 0, -1.0], 0, [-3.0, 0, .15], 0), ...sw(2.8), ...legs(.2, .3, -.75, 1.2), y: .02 }), 32], [.5, mix({ hips: [.5, -.35, 0], chest: [.65, -.4, 0], head: [-.7, .4, 0], ...arms([.7, 0, -1.25], 0, [-.95, 0, -.1], 0), ...sw(2.85), ...kneel, y: -.54 }), 56]], hop: [1.3, -.17, .0, .68], fist: 1 },
  ];
  // finishers: he holds one image while it builds, then breaks it
  const F = {
    light: { build: mix({ hips: [-.05, 0, 0], chest: [-.35, 0, 0], head: [-.45, 0, 0], ...arms([-3.05, 0, .05], 0, [.15, 0, .85], -.15), ...sw(PI), ...legs(.12, .1, -.2, .1, .12), sp: 1, li: .7 }), blow: mix({ hips: [.3, .35, 0], chest: [.35, .5, 0], head: [-.4, -.6, 0], ...arms([-1.55, .1, .1], 0, [.7, 0, 1.0], -.2), ...sw(PI), ...lunge, sp: 1, li: .5 }), rise: .5 },
    heavy: { build: mix({ hips: [-.15, 0, 0], chest: [-.5, 0, 0], head: [-.45, 0, 0], ...arms([-2.75, 0, -.45], -.15, [-2.75, 0, .45], -.15), ...sw(3), ...dangle, sp: 1, li: .8 }), blow: h[0].keys[1][1], rise: 1.7 },
    rift: { away: 1, build: mix({ hips: [.3, -.5, 0], chest: [.35, -.7, 0], head: [-.35, .9, 0], ...arms([-.35, .9, .35], -.9, [.35, 0, .3], -.9), ...sw(5.2), ...legs(.7, .9, -1.05, 1.15, .2), y: -.2, sp: .15, li: -.4 }), blow: mix({ hips: [0, .4, 0], chest: [-.05, .7, 0], head: [.2, -.4, 0], ...arms([-1.45, 0, -1.4], 0, [.35, 0, .5], -.3), ...sw(3.08), ...legs(.6, .15, -.7, .5, .16), y: -.16, sp: .4, li: -.2 }), rise: 0 },
    crescent: { build: mix({ hips: [.1, 0, 0], chest: [.3, 0, 0], head: [.35, 0, 0], ...arms([-1.15, .85, .3], -1.4, [-1.15, -.85, -.3], -1.4), ...sw(3.4, .6), ...dangle, sp: .2, li: -.3 }), blow: mix({ hips: [-.15, 0, 0], chest: [-.55, 0, 0], head: [-.4, 0, 0], ...arms([-.9, 0, -1.5], 0, [-.9, 0, 1.5], 0), ...sw(3), ...legs(.4, .5, -.25, .9, .12), sp: 1.1, li: .8 }), rise: 1.1 },
    grasp: { build: mix({ hips: [.55, 0, 0], chest: [.6, 0, 0], head: [-.65, 0, 0], ...arms([.6, 0, -1.0], 0, [-1.2, 0, .05], 0), ...sw(2.8), ...kneel, y: -.54, sp: .7, li: .5 }), blow: mix({ hips: [-.25, -.35, 0], chest: [-.4, -.5, 0], head: [.1, .6, 0], ...arms([-.4, 0, -1.25], 0, [-.7, 0, .75], -2.1), ...sw(2.9), ...legs(.4, .9, -1.0, .2, .24), y: -.22, sp: 1, li: .7 }), rise: 0 },
  };
  return { light: l, heavy: h, rift: s1, crescent: s2, grasp: s4, fin: F };
}
export const HITS = { rift: .36, crescent: .24, grasp: .24 };
export const hopAt = (H, u) => { const s = clamp((u - H[1]) / (H[2] - H[1])); return H[0] * Math.sin(PI * Math.pow(s, H[3] || 1)); };
export const part = (S, u, f = ease) => f(clamp((u - S[1]) / (S[2] - S[1])));

// A ribbon that really follows the edge of the blade, so the hunter is seen making the cut.
export function makeTrail(scene, P, guard = m => m) {
  const N = 60, mk = () => {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), uv = new Float32Array(N * 4), ix = []; for (let i = 0; i < N; i++) { uv[i * 4 + 1] = 0; uv[i * 4 + 3] = 1; if (i < N - 1) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color() }, h: { value: new THREE.Color() }, a: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform vec3 c,h;uniform float a;${NOISE} void main(){float l=v.x;float n=vn(vec2(l*4.,v.y*17.))*.6+vn(vec2(l*13.,v.y*34.))*.4;float w=l*(.2+.8*v.y*v.y);if(w<n*.62+.03)discard;float r=smoothstep(.90,.97,v.y);vec3 q=mix(c*(.35+.75*v.y*n*1.5),h,r*smoothstep(.2,.6,l));gl_FragColor=vec4(q,min(.92,a*(.25+l*.8)));}` }));
    guard(m.material); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m); return { m, g, pts: [] };
  };
  const R = [mk(), mk()], A = V(), B = V(), cr = (a, b, c, d, t, o) => { const t2 = t * t, t3 = t2 * t; for (const k of ['x', 'y', 'z']) o[k] = .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3); return o; };
  const T = { on: false, dim: 1, set(c, hot) { for (const r of R) { r.m.material.uniforms.c.value.copy(c).multiplyScalar(1.15); r.m.material.uniforms.h.value.copy(hot).multiplyScalar(1.25); } },
    clear() { for (const r of R) { r.pts.length = 0; r.m.visible = false; } },
    update(dt) {
      const two = P.weapon === 'blades'; R.forEach((r, i) => {
        for (const p of r.pts) p.t += dt; while (r.pts.length && r.pts[0].t > .17) r.pts.shift();
        if (T.on && (i === 0 || two)) { const s = i ? P.swordL : P.sword; s.updateWorldMatrix(true, false); const L = P.tip.position.y; r.pts.push({ t: 0, a: V(0, L * .42, 0).applyMatrix4(s.matrixWorld), b: V(0, L * 1.04, 0).applyMatrix4(s.matrixWorld) }); if (r.pts.length > 12) r.pts.shift(); }
        const n = r.pts.length; r.m.visible = n > 2; if (n < 3) return; const pos = r.g.attributes.position, uv = r.g.attributes.uv, q = r.pts;
        for (let k = 0; k < N; k++) { const f = k / (N - 1) * (n - 1), j = Math.min(n - 2, f | 0), t = f - j, z = x => q[clamp(x, 0, n - 1)]; cr(z(j - 1).a, q[j].a, q[j + 1].a, z(j + 2).a, t, A); cr(z(j - 1).b, q[j].b, q[j + 1].b, z(j + 2).b, t, B); const age = 1 - (q[j].t + (q[j + 1].t - q[j].t) * t) / .17; pos.setXYZ(k * 2, A.x, A.y, A.z); pos.setXYZ(k * 2 + 1, B.x, B.y, B.z); uv.setX(k * 2, age); uv.setX(k * 2 + 1, age); }
        pos.needsUpdate = uv.needsUpdate = true; r.m.material.uniforms.a.value = T.dim; });
    } };
  return T;
}
