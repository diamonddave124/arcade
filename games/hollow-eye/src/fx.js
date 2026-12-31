import { THREE, COL, U, V, TEX, rnd, clamp, lerp, ease, outC, NOISE, patch, canvasTex } from './gfx.js';
const { Mesh } = THREE; const R = Math.random, rr = (a, b) => a + R() * (b - a); const TC = new THREE.Color();
export function makeFx(scene) {
  const F = { reduced: false, calm: 1 };
  // ---- square particles (pooled)
  const N = 1400, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), siz = new Float32Array(N * 2), P = Array.from({ length: N }, () => ({ l: 0 })); let head = 0; const g = new THREE.BufferGeometry(); const ap = new THREE.BufferAttribute(pos, 3), ac = new THREE.BufferAttribute(col, 4), as = new THREE.BufferAttribute(siz, 2); for (const a of [ap, ac, as]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', ap); g.setAttribute('c', ac); g.setAttribute('s', as);
  const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 320 } }, vertexShader: 'attribute vec4 c;attribute vec2 s;varying vec4 vC;varying float vR,vS,vA;uniform float h;void main(){vC=c;vR=s.y;vA=fract(c.r*37.3+c.g*91.7+s.x*13.1)*6.28+position.y*2.2;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=c.a<=0.?0.:clamp(s.x*1.35*h*projectionMatrix[1][1]*.5/-m.z,1.,h*.05);vS=gl_PointSize;vC.a*=smoothstep(.7,2.2,-m.z);}', fragmentShader: 'varying vec4 vC;varying float vR,vS,vA;void main(){vec2 q=gl_PointCoord-.5;if(vR>.5){if(length(q)>.5)discard;}else if(vS>4.){float c=cos(vA),s=sin(vA);q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);if(abs(q.x)*2.1+abs(q.y+q.x*.35)>.5)discard;}gl_FragColor=vC;}' });
  const pts = new THREE.Points(g, pm); pts.frustumCulled = false; pts.renderOrder = 20; scene.add(pts); F.pm = pm;
  F.p = (x, y, z, vx, vy, vz, size, color, life, o = {}) => { const p = P[head = (head + 1) % N]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s = size; TC.set(color); p.r = TC.r * (o.hot || 1); p.g = TC.g * (o.hot || 1); p.b = TC.b * (o.hot || 1); p.l = p.L = life; p.gr = o.g ?? 6; p.dr = o.drag ?? 1.5; p.rd = o.round ? 1 : 0; p.a = o.a ?? .92; };
  F.burst = (v, n, color, o = {}) => { n = Math.ceil(n * F.calm * (F.reduced ? .5 : 1)); const sp = o.speed ?? 5, sz = o.size ?? .16; for (let i = 0; i < n; i++) { const a = R() * 6.283, e = R() * 2 - .7, q = Math.sqrt(Math.max(0, 1 - e * e * .5)), s = sp * (.35 + R()); const c = Array.isArray(color) ? color[(R() * color.length) | 0] : color; F.p(v.x + rr(-.2, .2), v.y + rr(-.2, .2), v.z + rr(-.2, .2), Math.cos(a) * q * s + (o.dx || 0), e * s + (o.up ?? 1.5), Math.sin(a) * q * s + (o.dz || 0), sz * (R() < .15 ? 2.4 : .4 + R()), c, (o.life ?? .7) * (.5 + R() * .8), o); } };
  F.embers = (v, n, c = 0xffb45a, sp = 1) => { n = Math.ceil(n * F.calm); for (let i = 0; i < n; i++) F.p(v.x + rr(-.1, .1), v.y + rr(-.1, .1), v.z + rr(-.1, .1), rr(-1, 1) * sp, rr(-.3, 1.6) * sp, rr(-1, 1) * sp, rr(.025, .065), c, rr(.4, 1.1), { round: 1, g: -.6, drag: 1, hot: 2.2 }); };
  // ---- dust
  { const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = R(); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(p, 3)); const dm = F.dust = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.time, h: pm.uniforms.h, c: { value: V(0, 0, 0) }, pa: U.paper, storm: U.storm },
    vertexShader: `uniform float t,h,storm;uniform vec3 c;varying float f,ember;
      void main(){
        vec3 b=vec3(22.,13.,22.);
        float seed=fract(position.z*57.);
        vec3 q=position*b+vec3(sin(t*.3+position.y*20.)*.6,-t*.35,cos(t*.25+position.x*20.)*.6);
        ember=storm*step(.57,seed);
        q.x+=storm*1.65*sin(t*1.2+position.x*25.);
        q.y+=ember*2.1*sin(t*.96+position.z*27.);
        q=c+mod(q-c,b)-b*.5;q.y+=5.5;
        vec4 m=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*m;
        f=.35+.45*fract(position.x*91.)+ember*.18*sin(t*6.+seed*49.);
        gl_PointSize=clamp((.03+.05*seed+.032*ember)*h*projectionMatrix[1][1]*.5/-m.z,1.,h*.03);
      }`,
    fragmentShader: `varying float f,ember;uniform float pa;
      void main(){
        vec3 ash=mix(vec3(.55,.52,.46),vec3(.05,.04,.05),pa);
        gl_FragColor=vec4(mix(ash,vec3(2.,.08+.53*f,.032),ember),f);
      }` }); const d = new THREE.Points(dg, dm); d.frustumCulled = false; scene.add(d); }

  // ---- generic timed objects
  const live = []; const run = (o, life, up, end) => { o.visible = true; const e = { o, t: 0, life, up, end }; live.push(e); return e; }; const pool = (n, mk) => { const a = Array.from({ length: n }, () => { const o = mk(); o.visible = false; scene.add(o); return o; }); let i = 0; return () => { const o = a[i = (i + 1) % n]; for (let k = live.length - 1; k >= 0; k--) if (live[k].o === o) live.splice(k, 1); return o; }; };

  // ---- slash arcs
  const arcG = (r0, r1, a) => { const n = 26, p = [], u = [], ix = []; for (let i = 0; i <= n; i++) { const k = i / n, t = -a / 2 + a * k, w = Math.sin(Math.PI * k), ri = r1 - (r1 - r0) * w; p.push(Math.cos(t) * ri, 0, Math.sin(t) * ri, Math.cos(t) * r1, 0, Math.sin(t) * r1); u.push(k, 0, k, 1); if (i < n) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; };
  const aG = arcG(1.05, 2.5, 3.6); const slash = pool(8, () => new Mesh(aG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, c: { value: new THREE.Color() }, h: { value: new THREE.Color() }, d: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float k,d;uniform vec3 c,h;${NOISE} void main(){float x=d>0.?v.x:1.-v.x;float hd=k*2.1;float a=step(x,hd)*smoothstep(hd-1.15,hd-.1,x);a*=smoothstep(0.,.25,v.y);a*=step(vn(vec2(x*26.,v.y*5.))*.75+(1.-v.y)*.3,a*1.25);if(a<.06)discard;vec3 q=mix(c,h,smoothstep(.55,.95,v.y)*smoothstep(.3,.8,a));gl_FragColor=vec4(q,min(1.,a*1.5));}` })));
  F.slash = (x, y, z, yaw, tilt, dir, o = {}) => { const m = slash(); m.position.set(x, y, z); m.rotation.set(0, 0, 0); m.rotation.order = 'YXZ'; m.rotation.y = yaw - Math.PI / 2; m.rotation.x = tilt; m.rotation.z = o.pitch || 0; const s = o.size || 1; m.scale.set(s, s, s); const u = m.material.uniforms; u.c.value.set(o.c ?? 0xff7a1e).multiplyScalar(o.hot ?? 1.3); u.h.value.set(o.h ?? 0xfff0c0).multiplyScalar(1.7); u.d.value = dir; run(m, o.life || .26, k => { u.k.value = k * .5 + outC(k) * .5; m.scale.setScalar(s * (1 + k * .12)); }); };
  // Both tides share a mesh shape and resolve as one combat hit.
  const waveG = arcG(1.4, 2.6, 2.7);
  const waveMesh = geometry => new Mesh(geometry, new THREE.MeshBasicMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false
  }));
  const cres = pool(4, () => waveMesh(waveG));
  // One jagged strip for both the travelling fissure and embedded shards.
  const teeth = [];
  for (let i = 0; i < 12; i++) {
    const z = i / 12, x = i % 2 ? .12 : -.12;
    teeth.push(-.21, 0, z, .21, 0, z, x, .05, z + .15,
      -.16, 0, z, .16, 0, z, x * 3, .5 + i % 3 * .3, z + .1);
  }
  const emberG = new THREE.BufferGeometry();
  emberG.setAttribute('position', new THREE.Float32BufferAttribute(teeth, 3));
  const fissure = pool(2, () => waveMesh(emberG));
  F.wave = ({ x, z, yaw, d, speed }, aspect, kit) => {
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    if (aspect === 'breaker') {
      const m = fissure();
      m.position.set(x, .07, z);
      m.rotation.y = yaw;
      m.material.color.set(kit.ink).multiplyScalar(2.4);
      run(m, d + .3, (k, t) => {
        const q = Math.min(t, d) * speed;
        m.scale.set(1, 1 - k, q);
        m.material.opacity = Math.min(1, (1 - k) * 3);
        F.p(x + dx*q, .3, z + dz*q, rr(-1,1), 3, rr(-1,1), .16, kit.hot, .28);
      });
      return;
    }
    const twin = aspect === 'weaver';
    for (const side of twin ? [-1, 1] : [0]) {
      const m = cres();
      m.material.color.set(kit.ink).multiplyScalar(2.35);
      m.rotation.set(side * .32, yaw - Math.PI / 2, twin ? 0 : .42, 'YXZ');
      run(m, d + .16, (k, t) => {
        const q = speed * t;
        m.position.set(x + dx*q, 1.55 + side * .3, z + dz*q);
        m.scale.set(twin ? 1 : .56, 1, (twin ? 1.45 : 1) + k * .45);
        m.material.opacity = Math.min(1, (1-k) * (d + .16) / .16);
        F.p(m.position.x, 1.5, m.position.z, dz * side * 5, 1, -dx * side * 5, .12, kit.hot, .22);
      });
    }
  };
  // ---- twinkles on the five points
  const twT = canvasTex(64, 64, (g) => { g.translate(32, 32); g.fillStyle = '#fff'; for (const a of [0, Math.PI / 2]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(-31, 0); g.lineTo(0, -2.6); g.lineTo(31, 0); g.lineTo(0, 2.6); g.fill(); g.restore(); } g.beginPath(); g.arc(0, 0, 4.5, 0, 7); g.fill(); }); const tws = Array.from({ length: 5 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: twT, transparent: true, depthWrite: false, depthTest: false, fog: false })); s.visible = false; s.renderOrder = 8; scene.add(s); return s; });
  F.twinkle = (i, v, k, blue, rot) => { const s = tws[i]; s.visible = k > .01; if (!s.visible) return; s.position.copy(v); s.scale.setScalar(k); s.material.rotation = rot; s.material.color.setRGB(...(blue ? [1.1, 1.9, 2.6] : [2.4, 1.9, 1.1])); };
  // ---- the comet: one tapered streak behind the diving hunter
  const cmG = new THREE.ConeGeometry(1, 1, 7, 1, true); cmG.translate(0, -.5, 0); cmG.rotateX(Math.PI / 2); const mkC = () => { const m = new Mesh(cmG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending, uniforms: { c: { value: new THREE.Color() }, a: { value: 1 } }, vertexShader: 'varying float z;void main(){z=-position.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float z;uniform vec3 c;uniform float a;void main(){gl_FragColor=vec4(c,a*z*z);}' })); m.visible = false; m.renderOrder = 7; m.frustumCulled = false; scene.add(m); return m; }, comet = [mkC(), mkC()], cd = V();
  F.comet = (tail, head, w, a, blue) => { comet.forEach((m, i) => { m.visible = a > .01; if (!m.visible) return; m.position.copy(tail); cd.copy(tail).multiplyScalar(2).sub(head); m.lookAt(cd); const L = tail.distanceTo(head), q = w * (i ? .4 : 1); m.scale.set(q, q, Math.max(.01, L)); m.material.uniforms.a.value = a * (i ? 1 : .6); m.material.uniforms.c.value.setRGB(...(blue ? (i ? [2, 2.6, 3] : [.25, .9, 1.9]) : (i ? [2.8, 2.4, 1.7] : [1.9, .75, .16]))); }); };
  // ---- star branded into the floor
  const brT = canvasTex(256, 256, (g) => { g.translate(128, 128); g.lineJoin = 'miter'; for (const [w, c] of [[13, 'rgba(255,255,255,.16)'], [6, 'rgba(255,255,255,.5)'], [2.6, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * Math.PI * .8; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 108, Math.sin(a) * 108); } g.closePath(); g.stroke(); } }); const brand = new Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: brT, transparent: true, depthWrite: false, fog: false })); brand.rotation.x = -Math.PI / 2; brand.visible = false; brand.renderOrder = 3; scene.add(brand);
  F.brand = (x, z, r, blue) => { for (let k = live.length - 1; k >= 0; k--) if (live[k].o === brand) live.splice(k, 1); brand.position.set(x, .045, z); brand.rotation.z = R() * 1.2; run(brand, 1.9, (k, t) => { brand.scale.setScalar(r * outC(t / .16)); const h = Math.max(0, 1 - t / 1.1); brand.material.color.setRGB(...(blue ? [.12 + 1.0 * h, .2 + 1.7 * h, .35 + 2.2 * h] : [.28 + 2.1 * h, .06 + 1.2 * h, .03 + .35 * h])); brand.material.opacity = Math.min(1, (1 - k) * 2.2); }); };
  // ---- the wave that stays stuck in him, waiting to be shattered
  const stuck = waveMesh(emberG);
  stuck.visible = false;
  stuck.material.depthTest = false;
  stuck.renderOrder = 6;
  scene.add(stuck);
  F.stick = (on, cross) => {
    F.stuck = { on, cross, t: 0 };
    stuck.visible = on;
  };
  F.stick(false);
  F.stuckAt = (x, y, z, yaw, left, dt, dim) => {
    const s = F.stuck;
    s.t += dt;
    const pulse = Math.sin(s.t * (left < 1 ? 20 : 6));
    const width = s.cross ? 3.5 : 2.6;
    stuck.position.set(x - Math.cos(yaw)*width/2, y, z + Math.sin(yaw)*width/2);
    stuck.rotation.set(0, yaw + Math.PI/2, -.6, 'YXZ');
    stuck.scale.set(1, .8 + .18*pulse, width);
    stuck.material.color.setRGB(2, .13 + .09*pulse, .025);
    stuck.material.opacity = Math.min(1, left * 2) * dim;
  };
  // ---- glass-like shards thrown out by a shatter
  const shardG = new THREE.BufferGeometry(); shardG.setAttribute('position', new THREE.Float32BufferAttribute([0, .5, 0, -.16, -.2, 0, .2, -.35, .05], 3)); const shardP = pool(44, () => new Mesh(shardG, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false }))); F.shards = (v, n, cols) => { if (F.reduced) n >>= 1; for (let i = 0; i < n; i++) { const m = shardP(), a = R() * 6.28, e = R() * 1.6 - .4, sp = rr(5, 15), vx = Math.cos(a) * sp, vz = Math.sin(a) * sp, s = rr(.5, 1.7), rx = rr(-9, 9), ry = rr(-9, 9); let vy = e * sp * .7 + 3; const x0 = v.x, y0 = v.y, z0 = v.z; m.material.color.set(cols[i % cols.length]).multiplyScalar(1.25); run(m, rr(.6, 1.1), (k, t) => { const q = 1 - Math.exp(-3 * t); m.position.set(x0 + vx * q / 3, Math.max(.05, y0 + vy * q / 3 - 5 * t * t), z0 + vz * q / 3); m.rotation.set(rx * t, ry * t, rx * t * .6); m.scale.setScalar(s * (1 - k * .6)); m.material.opacity = 1 - k * k; }); } };
  // ---- ground warnings
  // All pool members use the same immutable shape. Keep only transforms
  // and fade uniforms per instance, including across rematches.
  const zoneG = new THREE.CircleGeometry(1.12, 40);
  const zoneP = pool(26, () => { const m = new Mesh(zoneG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, t: U.time, pa: U.paper, sl: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float k,t,pa,sl;${NOISE} void main(){float r=length(v),a=atan(v.y,v.x);float ring=smoothstep(.055,.03,abs(r-1.));float ed=k+(vn(vec2(a*3.,k*4.))-.5)*.07;float fill=step(r,ed)*step(r,1.);float ln=step(.84,fract(a*3.8197+t*.3))*step(.78,r)*step(r,.96);float sp=step(.5,fract(r*2.6-a/6.283+t*.6))*step(r,1.);float al=ring+fill*(.42+.16*sp)+ln*.8+step(r,1.)*.12;vec3 c=mix(vec3(1.5,.12,.12),vec3(.75,.0,.03),pa);c=mix(c,vec3(2.2,1.5,1.1)*(1.-pa*.6),ring*.55+smoothstep(.85,1.,k)*fill*.7);if(al<.03)discard;gl_FragColor=vec4(c,min(.95,al));}` })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; return m; });
  F.zones = []; F.zone = (z, warn, follow) => { const m = zoneP(); const e = run(m, warn + .06, (k, t) => { m.position.set(z.x, .035, z.z); m.scale.setScalar(z.r * (.75 + .25 * outC(t / .15))); m.material.uniforms.k.value = clamp(t / warn); }); e.world = true; e.zone = z; };
  F.reset = () => {
    F.stick(false);
    for (const e of live) e.o.visible = false;
    live.length = head = 0;
    for (const p of P) p.l = 0;
    col.fill(0);
    ac.needsUpdate = true;
  };
  F.clear = () => { for (const e of live) if (e.zone || e.isRing) { e.t = 1e9; } };
  // ---- lightning
  const bolt = pool(12, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 6 * 3 * 2), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(14 * 6 * 3 * 2), 3)); const m = new Mesh(g, new THREE.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{eyeMask:U.eyeMask,fade:{value:1}},
    vertexShader:'varying vec3 c;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 eyeMask;uniform float fade;varying vec3 c;void main(){if(distance(gl_FragCoord.xy,eyeMask.xy)<eyeMask.z)discard;gl_FragColor=vec4(c,fade);}'})); m.frustumCulled = false; m.renderOrder = 5; return m; });
  const fillBolt = (m, x, z, cam, branch=0) => { const p = m.geometry.attributes.position, c = m.geometry.attributes.color, dx = x - cam.position.x, dz = z - cam.position.z, n = Math.hypot(dx, dz) || 1, sx = -dz / n, sz = dx / n; const pt = []; let o = rr(-1, 1); for (let i = 0; i <= 14; i++) { pt.push([o*(branch?.6:1)+(branch?branch*Math.sin(i*.23)*1.12:0), i * (branch?.53:1.6)]); o += rr(-.75, .75); } pt[0][0] = 0; let q = 0; const put = (a, y, cl, f) => { p.setXYZ(q, x + sx * a - dx / n * f, y, z + sz * a - dz / n * f); c.setXYZ(q++, ...cl); }; for (const [w, cl, f] of [[.55, [1.7, .06, .1], 0], [.2, [2.6, 2.2, 1.7], .12]]) for (let i = 0; i < 14; i++) { const [a, y0] = pt[i], [b, y1] = pt[i + 1], w0 = w * rr(.6, 1.4)*(branch?.22:1), w1 = w * rr(.6, 1.4)*(branch?.22:1); put(a - w0, y0, cl, f); put(a + w0, y0, cl, f); put(b - w1, y1, cl, f); put(a + w0, y0, cl, f); put(b + w1, y1, cl, f); put(b - w1, y1, cl, f); } p.needsUpdate = c.needsUpdate = true; };
  F.bolt = (x, z, cam) => { if(!F.reduced) for(const side of [-1,1]){
    const fork=bolt();fillBolt(fork,x,z,cam,side);run(fork,.162,k=>{fork.material.uniforms.fade.value=.76*(1-k)});
  }const m = bolt(); fillBolt(m, x, z, cam); let fl = 0; run(m, .24, (k, t) => { if (t - fl > .06) { fl = t; fillBolt(m, x, z, cam); } m.material.uniforms.fade.value = 1 - k * k; }); F.burst(V(x, .3, z), 22, [0xf0e2c0, 0xc81f2d, 0xff4a40], { speed: 7, size: .19, up: 4, g: 12 }); };
  // ---- gaze rings
  // The bright lip is on the actual ring. A breaking wall of red ink trails it.
  const ringG=new THREE.CylinderGeometry(1,1,1,96,7,true);
  const ringP=pool(6,()=>new Mesh(ringG,new THREE.ShaderMaterial({
    transparent:true,side:THREE.DoubleSide,depthWrite:false,
    uniforms:{t:U.time,pa:U.paper,eyeMask:U.eyeMask,radius:{value:1}},
    vertexShader:`varying vec2 v; uniform float radius,t; void main(){
      v=uv;vec3 p=position;float j=sin(uv.x*144.51+t*5.)*.11+.14*sin(uv.x*94.25-t*7.);
      p.xz*=1.-min(.29,.51/radius)*uv.y*uv.y;
      p.y+=uv.y*(j+.27*sin(uv.x*50.27+t*6.));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 v;uniform float t,pa;uniform vec3 eyeMask; ${NOISE}
    void main(){
      if(distance(eyeMask.xy,gl_FragCoord.xy)<eyeMask.z)discard;
      float n=vn(vec2(v.x*88.+t*1.3,v.y*2.4-t*3.6));
      float z=v.y+.28*n;
      if(z>1.03 || (z>.58&&n<.18))discard;
      vec3 ink=mix(vec3(.035,.001,.012),vec3(.61,.008,.031),step(.51,n));
      vec3 o=mix(vec3(1.44,.007,.031),ink,smoothstep(.21,.66,z));
      if(v.y<.135 || (z>.89&&n>.58))o=mix(vec3(2.38,1.74,1.28),vec3(.65,.017,.027),pa);
      gl_FragColor=vec4(o,.96-smoothstep(.52,1.02,z)*.48);}`
  })));
  F.ring = (r) => { const m = ringP(); const e = run(m, 99, () => { m.position.set(r.x, .42, r.z); m.scale.set(r.r, .85, r.r); m.material.uniforms.radius.value=r.r; if (r.dead) e.t = 1e9; }); e.isRing = true; };
  // ---- eye beam: a burning curtain from the eye to the floor
  const bmG = new THREE.BufferGeometry(); bmG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)); bmG.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1], 2)); const bmM=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{t:U.time,a:{value:0},pa:U.paper,eyeMask:U.eyeMask},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float t,a,pa;uniform vec3 eyeMask;${NOISE}
    void main(){
      if(distance(eyeMask.xy,gl_FragCoord.xy)<eyeMask.z)discard;
      vec2 q=vec2(v.x+v.y*.46,v.y);
      float n=vn(q*vec2(37.,4.)-vec2(t*9.,t*3.));
      float f=vn(q*vec2(94.,8.)-vec2(t*21.,t*7.));
      float w=min(v.y,1.-v.y);
      float crest=w+.08*(n-.5)+.033*(f-.5);
      vec3 c=mix(vec3(.07,.001,.014),vec3(1.6,.012,.029),smoothstep(.31,.78,n+f*.3));
      c=mix(c,vec3(1.79,.04,.065),1.-smoothstep(.025,.126,crest));
      if(crest<.021)c=mix(vec3(2.5,1.7,1.24),vec3(1.35,.057,.042),pa);
      float al=max(1.-smoothstep(.035,.16,crest),.15+.39*step(.54,n+.19*f));
      gl_FragColor=vec4(c,min(.98,al*a));}`
  }); const bm = new Mesh(bmG, bmM); bm.frustumCulled = false; bm.visible = false; bm.renderOrder = 6; scene.add(bm);
  F.beam = (eye, x, z, ang, a, len = 24) => { bm.visible = a > .01; if (!bm.visible) return; bmM.uniforms.a.value = a; const p = bmG.attributes.position, sx = Math.sin(ang), sz = Math.cos(ang), nx = x + sx * .8, nz = z + sz * .8, fx = x + sx * len, fz = z + sz * len; p.setXYZ(0, eye.x, eye.y, eye.z); p.setXYZ(1, nx, .04, nz); p.setXYZ(2, fx, .04, fz); p.setXYZ(3, eye.x, eye.y, eye.z); p.setXYZ(4, fx, .04, fz); p.setXYZ(5, fx, .7, fz); p.needsUpdate = true; };
  // ---- expanding shockwaves on the floor / in the air
  const shockG = new THREE.RingGeometry(.94, 1, 48); const shockP = pool(8, () => new Mesh(shockG, new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }))); F.shock = (v, r, c, life = .35, up = null, hot = 1.6) => { const m = shockP(); m.position.copy(v); if (up) m.quaternion.copy(up); else m.rotation.set(-Math.PI / 2, 0, 0); m.material.color.set(c).multiplyScalar(hot); run(m, life, k => { m.scale.setScalar(Math.max(.01, r * outC(k))); m.material.opacity = (1 - k) * (1 - k); }); };
  // ---- delayed cuts in the air (Rift Step)
  const cutShape = new THREE.Shape();
  cutShape.moveTo(-1, 0); cutShape.lineTo(0, .035); cutShape.lineTo(1, 0); cutShape.lineTo(0, -.035);
  const cutG = new THREE.ShapeGeometry(cutShape);
  const cutP = pool(10, () => { return new Mesh(cutG, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false, fog: false })); }); F.cut = (v, cam, ang, len, c, life = .3) => { const m = cutP(); m.position.copy(v); m.quaternion.copy(cam.quaternion); m.rotateZ(ang); m.material.color.set(c).multiplyScalar(2); m.renderOrder = 9; run(m, life, k => { m.scale.set(len * outC(k * 4), len * (1.6 - k * 1.5), 1); m.material.opacity = 1 - k * k; }); };
  // ---- floor scars
  const scarG = new THREE.PlaneGeometry(2, 2);
  const scarT = canvasTex(64, 64, (g) => { g.translate(32, 32); const r = rnd(2); for (let i = 0; i < 16; i++) { g.strokeStyle = `rgba(5,3,5,${.5 + r() * .4})`; g.lineWidth = 1 + r() * 3; g.beginPath(); let a = r() * 6.28, x = 0, y = 0; g.moveTo(0, 0); for (let k = 0; k < 4; k++) { a += (r() - .5); x += Math.cos(a) * 7; y += Math.sin(a) * 7; g.lineTo(x, y); } g.stroke(); } }); const scarP = pool(8, () => { const m = new Mesh(scarG, new THREE.MeshBasicMaterial({ map: scarT, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; }); F.scar = (x, z, r) => { const m = scarP(); m.position.set(x, .025, z); m.rotation.z = R() * 6; m.scale.setScalar(r); run(m, 9, k => { m.material.opacity = clamp((1 - k) * 3); }); };

  // dt drives fast effects, wdt follows slow motion for hazards
  F.update = (dt, wdt) => {
    for (let i = live.length - 1; i >= 0; i--) { const e = live[i]; e.t += e.world || e.isRing ? wdt : dt; if (e.t >= e.life) { e.o.visible = false; live.splice(i, 1); e.end && e.end(); } else e.up(e.t / e.life, e.t); }
    for (let i = 0; i < N; i++) { const p = P[i]; if (p.l > 0) { p.l -= dt; const d = Math.exp(-p.dr * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.gr * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .04 && p.vy < 0) { p.y = .04; p.vy *= -.3; } pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; const k = p.l / p.L; col[i * 4] = p.r; col[i * 4 + 1] = p.g; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.l > 0 ? p.a * Math.min(1, k * 2.5) : 0; siz[i * 2] = p.s * (.55 + .45 * k); siz[i * 2 + 1] = p.rd; } else col[i * 4 + 3] = 0; } ap.needsUpdate = ac.needsUpdate = as.needsUpdate = true;
  };
  return F;
}
