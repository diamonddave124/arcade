import { THREE, TEX, COL, U, patch, canvasTex, rnd, V, clamp, lerp, NOISE, glowTex } from './gfx.js';
import { ARENA } from './data.js';
const { Mesh, Group } = THREE;

export function makeWorld(scene) {
  const W = {}; const R = 21;
  // Mirrored wrapping needs an even tile count. Sample distortion and
  // cloud noise on a circle so their endpoints meet at the cylinder seam.
  const skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { map: { value: TEX.sky }, storm: U.storm, uP: U.paper, uDim: { value: .34 }, t: U.time }, vertexShader: 'varying vec2 vU;varying float vY;void main(){vU=uv;vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}', fragmentShader: `varying vec2 vU;varying float vY;uniform sampler2D map;uniform float uP,uDim,t,storm;${NOISE}
    void main(){
      float a=vU.x*6.2831853;
      vec2 ring=vec2(cos(a),sin(a))*(5.+vU.y*7.);
      vec2 u=vec2(vU.x*6.+t*.0016,vU.y);
      u+=vec2(vn(ring+t*.05),vn(ring-t*.05))*.006;
      vec3 c=texture2D(map,u).rgb;float ridge=dot(c,vec3(.45,.4,.15));
      c=mix(c*uDim*vec3(1.,.93,.88),c,uP);
      // The painted cloud edges carry the hot light through the paper reveal.
      float fire=smoothstep(.055,.48,ridge+.04*sin(t*1.6+u.x*12.5663706));
      vec3 front=mix(vec3(.27,.003,.011),vec3(.96,.28,.033),fire);
      c=mix(c,c*vec3(.78,.38,.34)+front*(.24+.55*fire),storm);
      float low=smoothstep(.16,.0,vU.y);c=mix(c,vec3(.62,.05,.07)*mix(.55,1.1,uP),low*.8);float te=smoothstep(.62,.98,vU.y+(fbm(ring)-.5)*.34);c=mix(c,vec3(.006,.006,.008),smoothstep(.45,.52,te));gl_FragColor=vec4(c,1.);}` });
  const sky = W.sky = new Mesh(new THREE.CylinderGeometry(70, 70, 78, 40, 1, true), skyM); sky.position.y = 30; sky.renderOrder = -10; scene.add(sky); W.skyM = skyM;
  const cap = new Mesh(new THREE.CircleGeometry(70, 24), new THREE.MeshBasicMaterial({ color: 0x060507, side: THREE.DoubleSide, fog: false })); cap.rotation.x = Math.PI / 2; cap.position.y = 69; scene.add(cap); W.cap = cap;

  // --- floor
  const tile = canvasTex(512, 512, (g, w) => { g.fillStyle = '#34302e'; g.fillRect(0, 0, w, w); const r = rnd(4); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const o = (y % 2) * 32, v = 34 + r() * 22; g.fillStyle = `rgb(${v + 6},${v + 1},${v})`; g.fillRect((x * 64 + o) % 512 + 2, y * 64 + 2, 60, 60); if ((x * 64 + o) % 512 > 448) g.fillRect(0, y * 64 + 2, 30, 60); } for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '190,175,150'},${r() * .16})`; g.fillRect(r() * w, r() * w, 1 + r() * 7, 1 + r() * 2); } });
  tile.repeat.set(5, 5);
  const runes = canvasTex(1024, 1024, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.translate(512, 512); const r = rnd(19); g.lineCap = 'round';
    const pass = (lw, c) => { g.lineWidth = lw; g.strokeStyle = c; }; for (const [k, c] of [[3.2, '#3a060a'], [1.6, '#a81622'], [.7, '#ff6a50']]) { const q = rnd(19); for (const [rad, lw] of [[455, 3], [432, 2], [262, 3], [246, 1.6]]) { pass(lw * k, c); g.beginPath(); g.arc(0, 0, rad, 0, 7); g.stroke(); }
      for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283; g.save(); g.rotate(a); g.translate(443, 0); pass(1.5 * k, c); g.beginPath(); const p = [q(), q(), q(), q()]; g.moveTo(-6, -12 * p[0]); g.lineTo(6, 12 * p[1] - 4); g.lineTo(-5, 10 * p[2]); if (p[3] > .5) g.lineTo(6, -9); g.stroke(); g.restore(); }
      for (let i = 0; i < 11; i++) { let a = i / 11 * 6.283 + q() * .4, x = Math.cos(a) * 40, y = Math.sin(a) * 40; g.beginPath(); g.moveTo(x, y); pass((2.4 - i % 3 * .6) * k, c); for (let s = 0; s < 13; s++) { a += (q() - .5) * .9; x += Math.cos(a) * 36; y += Math.sin(a) * 36; g.lineTo(x, y); if (q() < .22) { const b = a + (q() < .5 ? 1 : -1); g.lineTo(x + Math.cos(b) * 45, y + Math.sin(b) * 45); g.moveTo(x, y); } } g.stroke(); }
      // the spiral at the heart of the floor
      pass(5 * k, c); g.beginPath(); for (let i = 0; i < 160; i++) { const a = i * .13, rr = 4 + i * .74; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); } });
  runes.wrapS = runes.wrapT = THREE.ClampToEdgeWrapping;
  const floorM = W.floorM = patch(new THREE.MeshLambertMaterial({ map: tile, emissiveMap: runes, emissive: 0xffffff, emissiveIntensity: .8 }), { reveal: true });
  const fg = new THREE.CircleGeometry(ARENA.radius + 1.4, 48); const floor = new Mesh(fg, floorM); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const pg = new THREE.CircleGeometry(68, 48); { const p = pg.attributes.position, u = pg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 17, p.getY(i) / 9); }
  const paperM = W.paperM = new THREE.MeshLambertMaterial({ map: TEX.paper, color: 0xffffff }); const paper = W.paper = new Mesh(pg, paperM); paper.rotation.x = -Math.PI / 2; paper.position.y = -.03; paper.receiveShadow = true; paper.visible = false; scene.add(paper);
  // ink rim drawn on the paper so the arena edge stays readable
  const inkT = canvasTex(1024, 1024, (g, w) => { g.clearRect(0, 0, w, w); g.translate(512, 512); const r = rnd(66); for (let i = 0; i < 520; i++) { const a = r() * 6.283, d = 470 + (r() - .5) * 34; g.fillStyle = `rgba(14,12,16,${.35 + r() * .6})`; g.save(); g.rotate(a); g.fillRect(d, -8 - r() * 20, 3 + r() * 13, 16 + r() * 40); g.restore(); } for (let i = 0; i < 130; i++) { const a = r() * 6.283, d = r() * 440; g.fillStyle = r() < .2 ? 'rgba(190,30,40,.7)' : 'rgba(14,12,16,.75)'; const q = r() * r() * 7 + 1; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, q, 0, 7); g.fill(); } g.strokeStyle = 'rgba(14,12,16,.5)'; g.lineWidth = 9; g.beginPath(); for (let i = 0; i < 300; i++) { const a = i * .075, rr = 10 + i * 1.35; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); });
  const inkDisc = W.inkDisc = new Mesh(new THREE.CircleGeometry(18.4, 48), new THREE.MeshBasicMaterial({ map: inkT, transparent: true, depthWrite: false })); inkDisc.rotation.x = -Math.PI / 2; inkDisc.position.y = -.015; inkDisc.visible = false; scene.add(inkDisc);

  // --- hall
  const brick = canvasTex(256, 256, (g, w) => { g.fillStyle = '#0c0a0a'; g.fillRect(0, 0, w, w); const r = rnd(9); for (let y = 0; y < 16; y++) for (let x = 0; x < 9; x++) { const v = 26 + r() * 26; g.fillStyle = `rgb(${v + 8},${v + 1},${v - 2})`; g.fillRect(x * 32 - (y % 2) * 16 + 1, y * 16 + 1, 29 + r() * 2, 13 + r()); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x * 32 - (y % 2) * 16 + 1, y * 16 + 11, 30, 3); } });
  const wallM = patch(new THREE.MeshLambertMaterial({ map: brick, side: THREE.DoubleSide }), { reveal: true }), stoneM = patch(new THREE.MeshLambertMaterial({ color: 0x3b3634, map: brick }), { reveal: true });
  W.wallMs = [wallM, stoneM];
  const seg = 18, r0 = rnd(31); const wallG = (h0, h1, rag) => { const n = 12, a = Math.PI * 2 / seg, p = [], u = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, an = (t - .5) * a, x = Math.sin(an) * R, z = -Math.cos(an) * R, h = lerp(h0, h1, t) + (rag ? (r0() - .5) * rag : 0); p.push(x, 0, z, x, h, z); u.push(t * 3.4, 0, t * 3.4, h / 4); if (i < n) { const b = i * 2; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  // height of each wall section: 0 is straight behind the boss. The hall is broken open there.
  const hs = [[1.2, 1.6], [1.6, 3.6], [3.6, 9], [20, 20], [20, 20], [8, 5], [3, 7], [20, 20], [20, 20], [20, 20], [20, 20], [20, 20], [7, 3], [5, 8], [20, 20], [20, 20], [9, 3.6], [3.6, 1.2]];
  hs.forEach(([a, b], i) => { const w = new Mesh(wallG(a, b, a > 15 ? 0 : 1.5), wallM); w.rotation.y = -i / seg * Math.PI * 2; scene.add(w); });
  // vaulted roof with a round opening
  const roof = new Mesh(new THREE.RingGeometry(4.2, R + .5, 36, 3), wallM.clone()); patch(roof.material, { reveal: true }); roof.material.color.set(0x6a6060); { const p = roof.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (R - Math.hypot(p.getX(i), p.getY(i))) * .42); } roof.rotation.x = -Math.PI / 2; roof.position.y = 20; const u = roof.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 9, u.getY(i) * 9); scene.add(roof); W.roof = roof;
  // cut the roof away over the broken side
  { const g = roof.geometry, p = g.attributes.position, ix = []; const o = g.index.array; for (let i = 0; i < o.length; i += 3) { let y = 0, x = 0; for (let k = 0; k < 3; k++) { y += p.getY(o[i + k]) / 3; x += p.getX(o[i + k]) / 3; } if (y > 6 && Math.abs(x) < y * .85) continue; ix.push(o[i], o[i + 1], o[i + 2]); } g.setIndex(ix); }
  const hole = W.hole = new Mesh(new THREE.CircleGeometry(4.25, 24), new THREE.MeshBasicMaterial({ color: 0xd8cbb0, fog: false, side: THREE.DoubleSide })); hole.rotation.x = Math.PI / 2; hole.position.y = 27.2; scene.add(hole);

  // pillars, flames, steps, skulls
  W.flames = []; const gt = glowTex(); const pillarG = new THREE.CylinderGeometry(.75, .85, 15, 8); { const q = pillarG.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * 2, q.getY(i) * 5); }
  for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * 6.283 + Math.PI, broken = Math.cos(a - Math.PI) > .72, x = Math.sin(a) * 18.7, z = Math.cos(a) * 18.7; const p = new Mesh(pillarG, stoneM); p.position.set(x, broken ? -4 - i % 2 * 1.4 : 7.5, z); p.castShadow = false; scene.add(p); W.pillars = W.pillars || []; W.pillars.push([p, a, x, z]); const b = new Mesh(new THREE.BoxGeometry(2.2, .7, 2.2), stoneM); b.position.set(x, .35, z); b.rotation.y = a; scene.add(b);
    if (!broken) { const fx = Math.sin(a) * 17.6, fz = Math.cos(a) * 17.6; const t = new Mesh(new THREE.ConeGeometry(.2, .6, 6), stoneM); t.rotation.x = Math.PI; t.position.set(fx, 3.7, fz); scene.add(t); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: 0xff3a22, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(fx, 4.4, fz); s.scale.set(5, 7, 1); scene.add(s); const c = new Mesh(new THREE.ConeGeometry(.17, .8, 5), new THREE.MeshBasicMaterial({ color: 0xffc89a, fog: false })); c.position.set(fx, 4.3, fz); scene.add(c); W.flames.push({ s, c, t, x: fx, y: 4.4, z: fz, on: true }); } }
  const ringStep = new Mesh(new THREE.RingGeometry(ARENA.radius + .9, R, 48), stoneM); ringStep.rotation.x = -Math.PI / 2; ringStep.position.y = .35; scene.add(ringStep); const lip = new Mesh(new THREE.CylinderGeometry(ARENA.radius + .9, ARENA.radius + .9, .35, 48, 1, true), stoneM); lip.position.y = .17; lip.material.side = THREE.DoubleSide; scene.add(lip);
  const skT = canvasTex(64, 32, (g) => { g.fillStyle = '#cfc3a4'; g.fillRect(0, 0, 64, 32); const r = rnd(6); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(60,45,30,${r() * .3})`; g.fillRect(r() * 64, r() * 32, 3, 2); } g.fillStyle = '#0a0808'; g.beginPath(); g.arc(12, 18, 3.4, 0, 7); g.arc(21, 18, 3.4, 0, 7); g.fill(); g.fillRect(15.5, 22, 2, 3); g.fillRect(12, 27, 10, 1); }); const skG = new THREE.SphereGeometry(.24, 9, 7); { const p = skG.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -.05) { p.setX(i, p.getX(i) * .72); p.setY(i, p.getY(i) * 1.15); } } skG.computeVertexNormals();
  const skM = patch(new THREE.MeshLambertMaterial({ map: skT }), { reveal: true }); const NS = 260, sk = new THREE.InstancedMesh(skG, skM, NS); { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), r = rnd(23); for (let i = 0; i < NS; i++) { const cl = Math.floor(r() * 15) / 15 * 6.283 + .2, a = cl + (r() - .5) * .3, d = 17.7 + r() * 1.9, h = .5 + Math.max(0, .75 - Math.abs(a - cl) * 6) * r(); e.set((r() - .5) * .9, Math.atan2(-Math.sin(a), -Math.cos(a)) + Math.PI * .47 + (r() - .5) * 1.4, (r() - .5) * .8); q.setFromEuler(e); m.compose(V(Math.sin(a) * d, h, Math.cos(a) * d), q, V(1, 1, 1).multiplyScalar(.85 + r() * .5)); sk.setMatrixAt(i, m); } } scene.add(sk); W.skulls = sk;

  // light shaft and haze that keep the giant readable
  const shaftM = W.shaftM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(.1, .092, .083) }, a: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform vec3 c;uniform float a;void main(){float k=mix(.62,1.25,v.y)*smoothstep(0.,.05,v.y);gl_FragColor=vec4(c*k*a,1.);}' });
  const sg = new THREE.PlaneGeometry(1, 28); { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, Math.sign(p.getX(i)) * (p.getY(i) > 0 ? 3.1 : 6.6) + (p.getY(i) > 0 ? -1.6 : 0)); } const shaft = W.shaft = new Mesh(sg, shaftM); shaft.position.y = 14; shaft.renderOrder = -4; scene.add(shaft);
  const haze = W.haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: 0x8f8472, transparent: true, opacity: .42, depthWrite: false, fog: false })); haze.renderOrder = -5; haze.scale.set(17, 17, 1); scene.add(haze);

  // Batch the Torn Sky mist to leave room for the impact ribbons. Keep the
  // original sprite transforms and material available to the court's clones.
  const mistMap = new THREE.SpriteMaterial({ map: gt, color: 0xb3121f, transparent: true, opacity: .3, depthWrite: false });
  W.mist = Array.from({ length: 14 }, (_, i) => {
    const sprite = new THREE.Sprite(mistMap);
    sprite.userData = { a: i / 14 * 6.283, r: .6 + (i % 3) * .7, p: i * 1.7 };
    return sprite;
  });
  const mist = new THREE.InstancedMesh(new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial({ map: gt, color: mistMap.color, transparent: true, depthWrite: false }), W.mist.length);
  mist.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mist.frustumCulled = false;
  scene.add(mist);

  // lights
  W.hemi = new THREE.HemisphereLight(0xb9b0a6, 0x2a1a1c, .95); scene.add(W.hemi); const key = W.key = new THREE.DirectionalLight(0xffeeda, 2.0); key.position.set(3, 24, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); const sc = key.shadow.camera; sc.left = sc.bottom = -17; sc.right = sc.top = 17; sc.near = 4; sc.far = 45; key.shadow.bias = -.002; key.shadow.normalBias = .05; scene.add(key, key.target);
  W.sword = new THREE.PointLight(0xff8a30, 0, 9, 1.6); W.evil = new THREE.PointLight(0xff2018, 10, 16, 1.5); scene.add(W.sword, W.evil);
  scene.background = new THREE.Color(.006, .006, .008); scene.fog = new THREE.FogExp2(0x0d0a0c, .021); const fogA = new THREE.Color(0x0d0a0c), fogB = new THREE.Color(0xd8caa8), hA = new THREE.Color(0xc6c5ce), hB = new THREE.Color(0xfff2da), gA = new THREE.Color(0x463341), gB = new THREE.Color(0xa08a78);
  W.update = (dt, t, cam, bx, bz, by = 5) => { { const cr = Math.hypot(cam.position.x, cam.position.z), ca = Math.atan2(cam.position.x, cam.position.z); for (const [m, a, x, z] of W.pillars) { const da = Math.abs(Math.atan2(Math.sin(a - ca), Math.cos(a - ca))); m.visible = !(Math.hypot(x - cam.position.x, z - cam.position.z) < 2.4 || (cr > 17.5 && da < .3)); } } const p = U.paper.value; scene.fog.color.lerpColors(fogA, fogB, p); scene.fog.density = lerp(.021, .011, p); W.hemi.color.lerpColors(hA, hB, p); W.hemi.groundColor.lerpColors(gA, gB, p); W.hemi.intensity = lerp(1.04, 1.9, p); W.shaftM.uniforms.a.value = 1 - p; shaft.visible = p < .98; hole.visible = cap.visible = p < .5; const dark = p > .02; paper.visible = inkDisc.visible = dark; key.intensity = lerp(2.38, 1.7, p);
    const dx = bx - cam.position.x, dz = bz - cam.position.z, n = Math.hypot(dx, dz) || 1; haze.position.set(bx + dx / n * 5, by + .5, bz + dz / n * 5); haze.material.opacity = lerp(.3, .0, p); shaft.position.set(bx + dx / n * 3.4, 14, bz + dz / n * 3.4); shaft.rotation.y = Math.atan2(-dx, -dz);
    for (let i = 0; i < W.mist.length; i++) {
      const m = W.mist[i], u = m.userData, a = u.a + t * .12, br = 1 + Math.sin(t * .8 + u.p) * .2;
      m.position.set(bx + Math.cos(a) * u.r * 1.7, .55 + Math.sin(t * .6 + u.p) * .15, bz + Math.sin(a) * u.r * 1.2);
      m.scale.set(3.4 * br, 1.9 * br, 1);
      mist.setMatrixAt(i, m.matrix.compose(m.position, cam.quaternion, m.scale));
    }
    mist.instanceMatrix.needsUpdate = true;
    mist.material.opacity = lerp(.3, .42, p);
    for (const f of W.flames) { const gone = U.reveal.value > 0 && Math.hypot(f.x - U.origin.value.x, f.z - U.origin.value.z) < U.reveal.value; f.s.visible = f.c.visible = !gone; f.on = !gone; const k = .85 + Math.sin(t * 17 + f.x) * .1 + Math.sin(t * 29 + f.z) * .08; f.c.scale.set(k, .8 + k * .4, k); f.s.material.opacity = .5 * k; } };
  return W;
}
