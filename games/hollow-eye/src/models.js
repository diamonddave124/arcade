import { THREE, TEX, COL, U, patch, canvasTex, rnd, V, clamp, lerp, damp, ease, NOISE, glowTex } from './gfx.js';
import { TRACE } from './assets.gen.js';
const { BufferGeometry, Float32BufferAttribute, Group, Mesh } = THREE;
const S = 1 / 180, X0 = 1295, Y0 = 1756;

// Turn traced left/right edges from the painting into a solid with that exact front outline.
function loft(rows, { sides = 11, depth = 0.6, cx = null, y0 = 0, rag = 0.1, seed = 3, flip = 1, maxZ = 9 } = {}) {
  const r = rnd(seed), pos = [], uv = [], idx = [], n = rows.length;
  for (let i = 0; i < n; i++) { const [y, a, b] = rows[i]; const c = cx ? cx(i / (n - 1), y) : 0, m = (a + b) / 2 * S, h = Math.max(0.03, (b - a) / 2 * S), yy = (Y0 - y) * S - y0, end = (i === 0 || i === n - 1) ? 0.55 : 1;
    for (let s = 0; s <= sides; s++) { const t = s / sides * Math.PI * 2, j = 1 + (r() - .5) * rag * 2, side = Math.abs(Math.cos(t)) > .93 ? 1 : j; const k = s === sides ? null : side; if (k !== null) { pos.push((m - X0 * S - c) + Math.cos(t) * h * k * end, yy + (r() - .5) * .02, Math.sin(t) * Math.min(h * depth, maxZ) * k * end * flip); } else { const q = pos.length - sides * 3; pos.push(pos[q], pos[q + 1], pos[q + 2]); } uv.push(s / sides * 2, yy * .45); } }
  const w = sides + 1; for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) { const a = i * w + s, b = a + 1, c = a + w, d = c + 1; idx.push(a, c, b, b, c, d); }
  for (const [i, f] of [[0, 1], [n - 1, 0]]) { const c = pos.length / 3; let x = 0, y = 0, z = 0; for (let s = 0; s < sides; s++) { x += pos[(i * w + s) * 3]; y += pos[(i * w + s) * 3 + 1]; z += pos[(i * w + s) * 3 + 2]; } pos.push(x / sides, y / sides + (f ? .04 : -.04), z / sides); uv.push(.5, 0); for (let s = 0; s < sides; s++) f ? idx.push(c, i * w + s, i * w + s + 1) : idx.push(c, i * w + s + 1, i * w + s); }
  // merge the thin sliver triangles away by flat shading in the material
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const thin = (rows, k) => rows.filter((_, i) => i % k === 0 || i === rows.length - 1);

// A cuff, sloping instep and bevelled sole. The two boots share a single draw.
function makeBoots(skin) {
  const pos = [], uv = [], ix = [], sides = 10;
  // Height, half width, heel, toe. Flare the forefoot and flatten the toe box.
  const rings = [[.47,.19,-.17,.17], [.40,.22,-.19,.20], [.34,.19,-.17,.19],
    [.21,.22,-.22,.43], [.145,.245,-.24,.68], [.075,.26,-.25,.73], [0,.235,-.23,.69]];
  for (const [y, width, heel, toe] of rings) {
    for (let i = 0; i <= sides; i++) {
      const t = i * Math.PI * 2 / sides, z = Math.sin(t);
      pos.push(width * Math.cos(t) * (1 + z * .15), y, lerp(heel, toe, (1 + z) / 2));
      uv.push(2 * i / sides, y - 1);
      if (i < sides && y > 0) {
        const a = pos.length / 3 - 1, b = a + sides + 1;
        ix.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  // Split the underside so the rim light stops at the bevel.
  const last = pos.length / 3;
  pos.push(...pos.slice(-3 * (sides + 1), -3));
  uv.push(...uv.slice(-2 * (sides + 1), -2));
  for (let i = 1; i < sides - 1; i++) ix.push(0, i + 1, i, last, last + i, last + i + 1);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  // The UV wrap duplicates the outer vertex of each ring.
  const normals = g.attributes.normal;
  for (let i = 0; i < last; i += sides + 1) {
    const n = V().fromBufferAttribute(normals, i).add(V().fromBufferAttribute(normals, i + sides)).normalize();
    normals.setXYZ(i, n.x, n.y, n.z);
    normals.setXYZ(i + sides, n.x, n.y, n.z);
  }
  const boots = new THREE.InstancedMesh(g, skin, 2);
  boots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  boots.castShadow = true;
  boots.frustumCulled = false;
  return boots;
}

export function makeBoss() {
  const root = new Group(), mats = [];
  const ink = (rim = 0xa8987f) => { const m = patch(new THREE.MeshLambertMaterial({ map: TEX.skin, color: 0xa4a0a6 }), { rim, rimPow: 3.0, wound: true, dissolve: true, dscale: 1.6, edge: 0xff3020 }); mats.push(m); return m; };
  const skin = ink(); const add = (g, p, m = skin) => { const o = new Mesh(g, m); o.castShadow = true; p.add(o); return o; };
  const body = new Group(); root.add(body); const HY = 2.05;
  const hips = new Group(); hips.position.y = HY; body.add(hips);
  const boots = makeBoots(skin);
  // The floor runes are emissive. Keep a little contact even at low quality
  // when the directional shadow map is disabled.
  const shade = canvasTex(32, 32, g => {
    const fade = g.createRadialGradient(16, 16, 5, 16, 16, 16);
    fade.addColorStop(0, '#080408');
    fade.addColorStop(1, '#08040800');
    g.fillStyle = fade;
    g.fillRect(0, 0, 32, 32);
  });
  const soleShadow = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1.55).rotateX(-Math.PI / 2).translate(0, 0, .22),
    new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }), 2);
  soleShadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  soleShadow.frustumCulled = false;
  root.add(boots, soleShadow);
  const legs = ['legL', 'legR'].map((k, i) => {
    // Both traces narrow abruptly below this last full-width shin sample.
    const rows = thin(TRACE[k].filter(([y]) => y <= 1696), 3), hx = i ? .48 : -.42;
    const g = new Group(), [y, left, right] = rows[rows.length - 1];
    g.position.set(hx, .05, 0);
    g.userData.ankle = V(((left + right) / 2 - X0) * S - hx, (Y0 - y) * S - HY - .05, 0);
    hips.add(g);
    add(loft(rows, { depth: .8, cx: () => hx, y0: HY + .05, seed: 5 + i }), g);
    return g;
  });
  const torso = new Group(); hips.add(torso); add(loft(thin(TRACE.torso, 2), { depth: .62, maxZ: .43, y0: HY, seed: 9, rag: .05, sides: 13 }), torso);
  // torn strips hanging from the ribs give the paper-edge silhouette from the side too
  { const r = rnd(44), g = new BufferGeometry(), p = [], u = []; for (let i = 0; i < 34; i++) { const a = r() * 6.28, y = .1 + r() * 2.7, w = .07 + r() * .1, l = .18 + r() * .4, rr = .52 + (y > 2 ? .15 : 0), x = Math.cos(a) * rr, z = Math.sin(a) * rr * .5; const tx = -Math.sin(a), tz = Math.cos(a); p.push(x - tx * w, y, z - tz * w, x + tx * w, y + .05, z + tz * w, x + Math.cos(a) * .24, y - l, z + Math.sin(a) * .24); u.push(0, 0, .3, 0, .1, .5); } g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('uv', new Float32BufferAttribute(u, 2)); g.computeVertexNormals(); const m = ink(); m.side = THREE.DoubleSide; add(g, torso, m); }
  const neckBase = new Group(); neckBase.position.set(-.32, 2.92, 0); torso.add(neckBase);
  const shoulder = new Group(); shoulder.position.set(.8, 2.62, 0); torso.add(shoulder);
  const stump = new Group(); stump.position.set(-.9, 2.66, 0); torso.add(stump);
  // neck: unit-height tube stretched between shoulders and head
  const nk = TRACE.neck, neck = add(loft(thin(nk, 3).map(([y, a, b]) => [y, a, b]), { depth: .8, cx: (t, y) => { const i = Math.min(nk.length - 1, Math.round((y - 590) / 6)); return (nk[i][1] + nk[i][2]) / 2 * S - X0 * S; }, y0: 5.03, seed: 21 }), root); { neck.geometry.computeBoundingBox(); const b = neck.geometry.boundingBox; neck.geometry.translate(0, -b.min.y, 0); neck.geometry.scale(1, 1 / (b.max.y - b.min.y), 1); }

  // head
  const head = new Group(); root.add(head); const headIn = new Group(); head.add(headIn);
  { const pol = TRACE.head, N = pol.length, pos = [0, 0, .42], uv = [.5, .5], idx = [], rings = [[.45, .42], [.78, .4], [.93, .24], [1, 0], [.9, -.3], [.6, -.52], [.25, -.62]];
    for (const [f, z] of rings) for (let i = 0; i < N; i++) { const t = i / N * Math.PI * 2; let r = pol[i] * S; if (i > 74 && i < 82) r = Math.min(r, 1.24); if (f < .9) r = lerp(1.12, r, f * f); pos.push(Math.cos(t) * r * f, Math.sin(t) * r * f, z); uv.push(.5 + Math.cos(t) * f * .9, .5 + Math.sin(t) * f * .7); }
    for (let i = 0; i < N; i++) idx.push(0, 1 + i, 1 + (i + 1) % N); for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < N; i++) { const a = 1 + k * N + i, b = 1 + k * N + (i + 1) % N, c = a + N, d = b + N; idx.push(a, c, b, b, c, d); }
    const L = 1 + (rings.length - 1) * N; pos.push(0, 0, -.64); uv.push(.5, .5); const e = pos.length / 3 - 1; for (let i = 0; i < N; i++) idx.push(e, L + (i + 1) % N, L + i);
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); add(g, headIn, ink()); }
  // eye: domed eyeball and a separate spiral that really turns
  const eye = new Group(); eye.position.set(-.11, -.08, .02); headIn.add(eye);
  const dome = (rad, R, n = 30, rr = 6) => { const p = [0, 0, R], u = [.5, .5], ix = []; for (let k = 1; k <= rr; k++) for (let i = 0; i < n; i++) { const t = i / n * 6.2832, q = rad * k / rr, x = Math.cos(t) * q, y = Math.sin(t) * q; p.push(x, y, Math.sqrt(R * R - q * q)); u.push(.5 + x / rad * .485, .5 + y / rad * .485); } for (let i = 0; i < n; i++) ix.push(0, 1 + i, 1 + (i + 1) % n); for (let k = 0; k < rr - 1; k++) for (let i = 0; i < n; i++) { const a = 1 + k * n + i, b = 1 + k * n + (i + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('uv', new Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const R = 1.15, zc = -.42; const ballM = new THREE.MeshBasicMaterial({ map: TEX.eye, color: 0xe8e0d8, fog: false }); const ball = new Mesh(dome(.83, R), ballM); ball.position.z = zc; eye.add(ball);
  const spG = new Group(); spG.position.z = zc; spG.rotation.set(-.018, -.115, 0); eye.add(spG); const spM = new THREE.MeshBasicMaterial({ map: TEX.spiral, color: 0xe8e0d8, fog: false }); const spiral = new Mesh(dome(.5, R * 1.015, 26, 4), spM); spG.add(spiral);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); const ring = new Mesh(new THREE.RingGeometry(.5, .8, 36), ringM); ring.position.z = .74; eye.add(ring);
  const gt = glowTex(); const glowM = new THREE.SpriteMaterial({ map: gt, color: COL.crimson, transparent: true, opacity: .0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); const glow = new THREE.Sprite(glowM); glow.scale.setScalar(5); glow.position.z = -1.0; eye.add(glow);
  const starT = canvasTex(64, 64, (g) => { g.translate(32, 32); g.fillStyle = '#fff'; for (const [a, l, w] of [[0, 31, 3], [Math.PI / 2, 31, 3], [.785, 15, 2], [-.785, 15, 2]]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(-l, 0); g.lineTo(0, -w); g.lineTo(l, 0); g.lineTo(0, w); g.fill(); g.restore(); } g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); });
  const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starT, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false })); star.position.z = 1.2; eye.add(star);

  // attached arm: two stretchable bones
  const armRows = TRACE.armR, mk = (rows, par, len) => { const rr = thin(rows, 3), g = loft(rr, { depth: .85, cx: (t, y) => { const q = rows.reduce((a, b) => Math.abs(b[0] - y) < Math.abs(a[0] - y) ? b : a); return (q[1] + q[2]) / 2 * S - X0 * S; }, y0: 0, seed: 31, sides: 8 }); g.computeBoundingBox(); const b = g.boundingBox; g.translate(0, -b.max.y, 0); g.scale(1.12, len / (b.max.y - b.min.y), 1.12); return add(g, par); };
  const upper = new Group(), lower = new Group(); root.add(upper, lower); mk(armRows.filter(r => r[0] <= 1190), upper, 1); mk(armRows.filter(r => r[0] >= 1175), lower, 1);
  const kM = ink(0x1c1914); const knob = (r, p, x = 0, y = 0, z = 0, sy = 1) => { const o = add(new THREE.IcosahedronGeometry(r, 1), p, kM); o.position.set(x, y, z); o.scale.y = sy; return o; };
  knob(.2, torso, .8, 2.62, 0, 1.05); knob(.21, torso, -.86, 2.66, 0, 1.05); const elbow = knob(.115, root), wrist = knob(.085, root);
  const claws = (p) => { const g = new Group(); for (let i = 0; i < 4; i++) { const c = add(new THREE.ConeGeometry(.055, .5, 4), g); c.position.set((i - 1.5) * .1, -.2, .03); c.rotation.z = Math.PI + (i - 1.5) * .18; } p.add(g); return g; };
  const clawR = claws(root);
  // severed arm
  const sev = new Group(); root.add(sev); { const rows = TRACE.armL, rr = thin(rows, 3), g = loft(rr, { depth: .85, cx: (t, y) => { const q = rows[Math.min(rows.length - 1, Math.round((y - 1040) / 6))]; return (q[1] + q[2]) / 2 * S - X0 * S; }, y0: 0, seed: 37, sides: 8 }); g.computeBoundingBox(); g.translate(0, -g.boundingBox.max.y, 0); g.scale(1.15, 1, 1.15); const m = add(g, sev, ink(0xe8d8b0)); const c = claws(sev); c.position.y = -3.1; knob(.16, sev, 0, -.06, 0, 1.3); knob(.09, sev, 0, -3.05); }
  // ink sinew: keeps the reaching arm joined to the shoulder at full stretch
  const sinN = 14, sinS = 6, sinew = (() => { const g = new BufferGeometry(), ix = [], uv = []; for (let i = 0; i <= sinN; i++) for (let k = 0; k < sinS; k++) uv.push(k / sinS, i * .3); for (let i = 0; i < sinN; i++) for (let k = 0; k < sinS; k++) { const a = i * sinS + k, b = i * sinS + (k + 1) % sinS; ix.push(a, a + sinS, b, b, a + sinS, b + sinS); } g.setAttribute('position', new Float32BufferAttribute(new Float32Array((sinN + 1) * sinS * 3), 3)); g.setAttribute('normal', new Float32BufferAttribute(new Float32Array((sinN + 1) * sinS * 3), 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(ix); const m = ink(); m.side = THREE.DoubleSide; const o = new Mesh(g, m); o.frustumCulled = false; o.castShadow = true; o.visible = false; return o; })();
  const setSinew = (A, B, t, arch) => { const p = sinew.geometry.attributes.position, n = sinew.geometry.attributes.normal, dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz) || 1, sx = -dz / L, sz = dx / L; for (let i = 0; i <= sinN; i++) { const k = i / sinN, b = Math.sin(k * Math.PI), w = .19 - .1 * b + Math.sin(i * 2.7) * .015, x = A.x + dx * k + sx * Math.sin(t * 5 + k * 7) * .12 * b, y = A.y + (B.y - A.y) * k + arch * b, z = A.z + dz * k + sz * Math.sin(t * 5 + k * 7) * .12 * b; for (let q = 0; q < sinS; q++) { const a = q / sinS * 6.2832, c = Math.cos(a), s = Math.sin(a), j = i * sinS + q; p.setXYZ(j, x + sx * c * w, y + s * w, z + sz * c * w); n.setXYZ(j, sx * c, s, sz * c); } } p.needsUpdate = n.needsUpdate = true; };
  const sevGlow = new THREE.Sprite(glowM.clone()); sevGlow.scale.setScalar(2.4); sevGlow.position.y = -3; sev.add(sevGlow); const sevStar = new THREE.Sprite(star.material.clone()); sevStar.position.y = -3.2; sev.add(sevStar);

  return { root, body, hips, legs, boots, soleShadow, torso, neckBase, shoulder, stump, neck, head, headIn, eye, ball, spG, spiral, ring, glow, star, upper, lower, elbow, wrist, clawR, sev, sinew, setSinew, sevGlow, sevStar, mats, ballM, spM, height: 9 };
}

const PH = 0.95;
// Feather with a painted vein, dark root and worn edge. Vertex colours are multiplied by the wing colour.
const featherGeo = () => { const g = new BufferGeometry(), p = [], c = [], W = [0, .1, .15, .165, .16, .135, .085, 0], n = W.length, z = q => -.16 * q * q, sh = [.35, .55, .75, .9, 1.05, 1.25, 1.6, 2.1]; for (let i = 0; i < n - 1; i++) { const q0 = i / (n - 1), q1 = (i + 1) / (n - 1), a = W[i], b = W[i + 1], nt = i === 4 ? .8 : 1; const v = (x, q, k) => { p.push(x, -q, z(q) + Math.abs(x) * -.25); c.push(k, k, k); }; const s0 = sh[i], s1 = sh[i + 1]; for (const s of [-1, 1]) { const e = s < 0 ? 1.15 : .8, m = s < 0 ? 1 : .72; v(0, q0, s0 * .55 * m); v(s * a * m * nt, q0, s0 * e); v(s * b * m, q1, s1 * e); v(0, q0, s0 * .55 * m); v(s * b * m, q1, s1 * e); v(0, q1, s1 * .55 * m); } } g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('color', new Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; };
export function makePlayer() {
  const root = new Group(), mats = [];
  const mat = (c, o = {}) => { const m = patch(new THREE.MeshPhongMaterial({ color: c, shininess: o.sh ?? 30, specular: o.sp ?? 0x555560, flatShading: true, side: o.side ?? THREE.FrontSide, map: o.map ?? null }), { rim: o.rim ?? 0x5a6a88, rimPow: o.rp ?? 2.4 }); mats.push(m); return m; };
  const plate = canvasTex(64, 64, g => { g.fillStyle = '#a9aebd'; g.fillRect(0, 0, 64, 64); const r = rnd(8); for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${r() < .55 ? '14,14,22' : '235,240,255'},${r() * .26})`; g.fillRect(r() * 64, r() * 64, 1 + r() * 9, 1); } g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, 0, 64, 2); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 60, 64, 4); for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(245,248,255,.55)'; g.beginPath(); const x = r() * 64, y = r() * 64; g.moveTo(x, y); g.lineTo(x + 6 + r() * 9, y + r() * 5); g.stroke(); } });
  const weave = canvasTex(32, 32, g => { g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, 32, 32); const r = rnd(4); for (let i = 0; i < 32; i++) { g.fillStyle = `rgba(0,0,0,${.12 + r() * .25})`; g.fillRect(i, 0, 1, 32); } g.fillStyle = 'rgba(0,0,0,.3)'; for (let i = 0; i < 40; i++) g.fillRect(r() * 32, r() * 32, 1, 5); });
  const steel = mat(0x3c4254, { map: plate, sh: 70, sp: 0x9fb0d0 }), dark = mat(0x171922, { map: plate, sh: 45, sp: 0x4a5266 }), trim = mat(0xb58a42, { sh: 80, sp: 0xffe2a0, rim: 0x3a2408 }), cloth = mat(0x7c1220, { map: weave, sp: 0x180000, side: THREE.DoubleSide, rim: 0x380a0c }), under = mat(0x2a1014, { map: weave, sp: 0x080000, side: THREE.DoubleSide }), leather = mat(0x241813);
  const hot = new THREE.MeshBasicMaterial({ color: 0xffb050 }), visor = { material: hot };
  const m = (g, mt, p, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const o = new Mesh(g, mt); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.castShadow = true; p.add(o); return o; };
  const cyl = (a, b, h, n = 8, open = false, t0 = 0, tl = Math.PI * 2) => new THREE.CylinderGeometry(a, b, h, n, 1, open, t0, tl), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cone = (r, h, n = 5) => new THREE.ConeGeometry(r, h, n), lathe = (pts, n = 10) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n), G = (p, x, y, z) => { const g = new Group(); g.position.set(x, y, z); p.add(g); return g; };
  // curved horn or claw: tapering boxes along a bend
  const horn = (p, mt, x, y, z, len, r, bend, rx, ry, rz) => { const g = G(p, x, y, z); g.rotation.set(rx, ry, rz); let c = g; for (let i = 0; i < 4; i++) { const a = r * (1 - i * .25), b = r * (1 - (i + 1) * .25) + .002; const n = G(c, 0, i ? len / 4 : 0, 0); n.rotation.x = i ? bend : 0; m(cyl(b, a, len / 4 + .01, 5), mt, n, 0, len / 8, 0); c = n; } return g; };
  const J = {}; J.hips = G(root, 0, PH, 0);
  m(lathe([[.0, -.12], [.15, -.1], [.19, 0], [.165, .1], [.0, .11]], 9), dark, J.hips); m(cyl(.185, .19, .06, 10), leather, J.hips, 0, .09); m(new THREE.OctahedronGeometry(.055), trim, J.hips, 0, .09, .18, 0, 0, 0, 1, 1.2, .5);
  for (let i = 0; i < 3; i++) m(cyl(.19 + i * .018, .215 + i * .02, .075, 10, true), i % 2 ? dark : steel, J.hips, 0, .035 - i * .06).material.side = THREE.DoubleSide;
  for (const [a, w] of [[.95, 1], [-.95, 1], [2.2, .85], [-2.2, .85]]) { const g = G(J.hips, Math.sin(a) * .2, -.1, Math.cos(a) * .18); g.rotation.set(0, a, 0); m(box(.17 * w, .2, .025), steel, g, 0, -.07, .02, -.2); m(cone(.09 * w, .12, 4), steel, g, 0, -.2, .045, Math.PI - .2, Math.PI / 4, 0, 1, 1, .3); m(box(.18 * w, .018, .03), trim, g, 0, .02, .02, -.2); }
  // torso
  J.chest = G(J.hips, 0, .14, 0); m(lathe([[.0, 0], [.155, 0], [.165, .08], [.15, .14]], 10), under, J.chest, 0, 0, 0, 0, 0, 0, 1, 1, .8);
  for (let i = 0; i < 3; i++) m(cyl(.165 + i * .018, .16 + i * .016, .055, 10), i === 1 ? steel : dark, J.chest, 0, .05 + i * .048, 0, 0, 0, 0, 1, 1, .8);
  m(lathe([[.0, .16], [.2, .17], [.255, .27], [.26, .36], [.2, .46], [.11, .5], [.0, .5]], 10), steel, J.chest, 0, 0, 0, 0, Math.PI / 10, 0, 1, 1, .74); for (const s of [-1, 1]) { m(box(.15, .15, .05), steel, J.chest, s * .085, .335, .17, -.12, s * .38, 0); m(box(.16, .014, .056), trim, J.chest, s * .085, .255, .168, -.12, s * .38, s * .22); }
  const core = m(new THREE.OctahedronGeometry(.045), hot, J.chest, 0, .33, .205, 0, 0, 0, 1, 1.5, .6); m(cyl(.075, .075, .03, 6), trim, J.chest, 0, .33, .19, Math.PI / 2, 0, 0, 1, 1, 1.25);
  // back: ridge of spines and glowing wing roots, this is what you see most
  for (let i = 0; i < 4; i++) m(cone(.035 - i * .004, .12, 4), trim, J.chest, 0, .45 - i * .095, -.2 + Math.abs(i - 1) * .015, -2.0, 0, 0); m(box(.24, .26, .05), dark, J.chest, 0, .33, -.17, .08); const roots = [-1, 1].map(s => { m(cyl(.062, .075, .06, 6), trim, J.chest, s * .11, .37, -.19, Math.PI / 2 + .1); return m(cyl(.04, .04, .07, 6), hot, J.chest, s * .11, .37, -.196, Math.PI / 2 + .1); });
  m(cyl(.17, .15, .1, 10, true), steel, J.chest, 0, .52, -.01, -.12).material.side = THREE.DoubleSide; m(cyl(.178, .17, .018, 10, true), trim, J.chest, 0, .575, -.016, -.12);
  // helm
  J.head = G(J.chest, 0, .52, 0); m(lathe([[.0, -.02], [.095, 0], [.125, .08], [.138, .17], [.12, .26], [.07, .325], [.0, .345]], 9), steel, J.head, 0, 0, 0, 0, Math.PI / 9, 0, 1, 1, 1.12);
  m(cone(.12, .26, 4), dark, J.head, 0, .07, .075, Math.PI + .28, Math.PI / 4, 0, .92, 1, .7); m(box(.022, .24, .05), trim, J.head, 0, .235, .1, -.35); m(box(.02, .05, .26), trim, J.head, 0, .335, -.02, .1); for (const s of [-1, 1]) { m(box(.085, .02, .02), hot, J.head, s * .055, .155, .142, 0, s * .42, s * .3); m(box(.1, .024, .03), steel, J.head, s * .058, .183, .142, 0, s * .42, s * .3); m(box(.02, .14, .1), steel, J.head, s * .118, .08, .055, 0, s * .2, -s * .08);
    horn(J.head, trim, s * .1, .25, -.01, .3, .034, -.3, -.75, 0, -s * .55); horn(J.head, trim, s * .075, .3, -.03, .22, .025, -.28, -.95, 0, -s * .22); }
  J.mane = []; for (let i = 0; i < 5; i++) { const g = G(J.head, (i - 2) * .034, .3 - Math.abs(i - 2) * .03, -.09); m(cone(.045, .46 - Math.abs(i - 2) * .06, 4), cloth, g, 0, -.2, -.03, Math.PI, 0, 0, 1, 1, .55); J.mane.push(g); }
  // arms
  const arm = s => { const a = G(J.chest, s * .285, .4, 0), big = s < 0 ? 1.14 : 1; for (let i = 0; i < 3; i++) { const q = new THREE.SphereGeometry(.165 - i * .014, 8, 4, 0, Math.PI * 2, 0, Math.PI * .5); m(q, i === 1 ? dark : steel, a, s * (.03 + i * .022), .035 - i * .062, 0, 0, 0, -s * (.22 + i * .16), big, .8 * big, 1.12 * big); m(cyl((.166 - i * .014) * big, (.166 - i * .014) * big, .014, 8, true), trim, a, s * (.03 + i * .022), .035 - i * .062, 0, 0, 0, -s * (.22 + i * .16), 1, 1, 1.12); } horn(a, trim, s * .09, .13, -.02, s < 0 ? .34 : .2, .045, -.18, -.25, 0, -s * .72);
    m(cyl(.066, .058, .27, 7), under, a, 0, -.15); m(cyl(.078, .07, .12, 7), steel, a, 0, -.2); const e = G(a, 0, -.29, 0); m(new THREE.OctahedronGeometry(.082), trim, e, 0, 0, -.015, 0, 0, 0, 1, .9, 1); m(cyl(.088, .056, .24, 7), steel, e, 0, -.14); m(cyl(.095, .09, .025, 7), trim, e, 0, -.03); m(box(.022, .2, .075), trim, e, s * .07, -.13, -.035, .18, 0, s * .1); const h = G(e, 0, -.29, 0); m(box(.095, .1, .1), dark, h); m(box(.1, .035, .11), steel, h, 0, .045); for (let i = 0; i < 3; i++) m(cone(.018, .05, 4), trim, h, s * .05, .0, -.03 + i * .03, 0, 0, -s * 1.57); return [a, e, h]; };
  [J.armR, J.elR, J.hR] = arm(-1); [J.armL, J.elL, J.hL] = arm(1);
  const leg = s => { const a = G(J.hips, s * .11, -.04, 0); m(cyl(.1, .07, .42, 7), under, a, 0, -.21); m(cyl(.115, .088, .26, 7, true, -1.9, 3.8), steel, a, 0, -.22, .008).material.side = THREE.DoubleSide; const k = G(a, 0, -.44, 0); m(new THREE.OctahedronGeometry(.095), trim, k, 0, .01, .035, 0, 0, 0, .95, 1.15, .9); m(cyl(.085, .058, .4, 7), steel, k, 0, -.22); m(box(.03, .32, .05), trim, k, 0, -.18, .078, .06); m(box(.115, .07, .17), dark, k, 0, -.445, .02); m(cone(.066, .2, 4), steel, k, 0, -.448, .17, Math.PI / 2, Math.PI / 4, 0, 1, 1, .6); return [a, k]; };
  [J.legR, J.knR] = leg(-1); [J.legL, J.knL] = leg(1);
  // long tabard front and back, shorter tails at the sides
  J.cloth = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, mid = i % 4 === 0, g = G(J.hips, Math.sin(a) * .185, .05, Math.cos(a) * .16); g.rotation.y = a; const L = mid ? .74 : i % 2 ? .5 : .4, q = new THREE.PlaneGeometry(mid ? .24 : .19, L, 2, 4); q.translate(0, -L / 2, .01); { const p = q.attributes.position; for (let k = 0; k < p.count; k++) { const t = -p.getY(k) / L; p.setX(k, p.getX(k) * (1 + t * .5)); if (t > .95) p.setY(k, p.getY(k) - (Math.abs(p.getX(k)) < .01 ? (mid ? .1 : .05) : 0)); } } m(q, mid ? cloth : i % 2 ? under : cloth, g); if (mid) { m(box(.018, L * .8, .012), trim, g, 0, -L * .42, .02); m(new THREE.OctahedronGeometry(.035), trim, g, 0, -.16, .025, 0, 0, 0, 1, 1.4, .5); } J.cloth.push(g); }

  // ---- weapons
  const crackDraw = (g, W, H, seed) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); const r = rnd(seed), pts = []; for (let y = 0; y < 15; y++) for (let x = 0; x < 4; x++) pts.push([x * 21 + (r() - .5) * 18, y * 18 + (r() - .5) * 15]); for (const [w, c] of [[6, '#5a1500'], [3, '#ff6a10'], [1.4, '#ffe9a0']]) { g.strokeStyle = c; g.lineWidth = w; const q = rnd(5); for (let i = 0; i < pts.length; i++) for (const d of [1, 4, 5]) if (pts[i + d] && q() < .55 && Math.abs(pts[i][0] - pts[i + d][0]) < 40) { g.beginPath(); g.moveTo(...pts[i]); g.lineTo(...pts[i + d]); g.stroke(); } } };
  const crack = canvasTex(64, 256, g => crackDraw(g, 64, 256, 77)); const crackB = canvasTex(64, 256, g => { g.drawImage(crack.image, 0, 0); g.globalCompositeOperation = 'color'; g.fillStyle = '#58b8ff'; g.fillRect(0, 0, 64, 256); });
  const bladeM = patch(new THREE.MeshPhongMaterial({ color: 0x2c2420, specular: 0x886644, flatShading: true, emissive: 0xffffff, emissiveMap: crack, emissiveIntensity: 1.7 }), { rim: 0x40240a });
  const sword = G(J.hR, 0, -.02, .02), swordL = G(J.hL, 0, -.02, .02); sword.rotation.x = swordL.rotation.x = Math.PI / 2; const arms = { sword: [G(sword, 0, 0, 0)], blades: [G(sword, 0, 0, 0), G(swordL, 0, 0, 0)], hammer: [G(sword, 0, 0, 0)] };
  const ext = (pts, d, uvx, uvy, y) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: d, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1 }), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) * uvx + .5, p.getY(i) * uvy); g.translate(0, y, -d / 2); return g; };
  { const w = arms.sword[0]; m(ext([[-.1, 0], [-.15, .28], [-.12, .5], [-.17, .86], [-.135, 1.16], [-.16, 1.5], [-.06, 1.8], [0, 2.08], [.07, 1.74], [.055, 1.6], [.14, 1.42], [.115, 1.1], [.16, .75], [.12, .45], [.145, .2], [.1, 0]], .045, 3, .48, .24), bladeM, w); m(box(.3, .07, .1), trim, w, 0, .2, 0); for (const s of [-1, 1]) horn(w, trim, s * .13, .2, 0, .2, .035, .3, 0, s * Math.PI / 2, -s * 1.1); m(new THREE.OctahedronGeometry(.045), hot, w, 0, .21, .05); m(cyl(.028, .028, .4, 6), leather, w); m(new THREE.OctahedronGeometry(.06), trim, w, 0, -.23, 0); }
  for (const w of arms.blades) { m(ext([[-.055, 0], [-.075, .25], [-.05, .55], [-.02, .85], [.09, 1.16], [.085, .8], [.075, .45], [.065, .15], [.05, 0]], .02, 6, .8, .13), bladeM, w); m(box(.17, .04, .06), trim, w, 0, .11, 0); m(cyl(.022, .022, .24, 6), leather, w); horn(w, trim, 0, -.12, 0, .16, .026, .2, Math.PI, 0, 0); }
  { const w = arms.hammer[0]; m(cyl(.032, .032, 1.75, 6), leather, w, 0, .62, 0); for (let i = 0; i < 4; i++) m(cyl(.042, .042, .04, 6), trim, w, 0, -.15 + i * .42, 0); const hd = G(w, 0, 1.55, 0); const bx = new THREE.BoxGeometry(.72, .4, .4); { const u = bx.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 1.4, u.getY(i) * .5); } m(bx, bladeM, hd); for (const s of [-1, 1]) { m(cyl(.27, .25, .09, 8), steel, hd, s * .39, 0, 0, 0, 0, Math.PI / 2); m(cone(.1, .16, 4), trim, hd, s * .5, 0, 0, 0, 0, -s * Math.PI / 2); } m(box(.2, .46, .46), trim, hd); m(cone(.08, .24, 4), trim, hd, 0, .33, 0); m(new THREE.OctahedronGeometry(.08), hot, hd, 0, 0, .23); }
  const tip = G(sword, 0, 2.2, 0), base = G(sword, 0, .5, 0);
  const shield = G(J.hL, .09, .02, 0); shield.rotation.set(0, Math.PI / 2, 0); const shT = canvasTex(64, 64, g => { g.fillStyle = '#474c5c'; g.fillRect(0, 0, 64, 64); const r = rnd(3); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < .5 ? '10,10,16' : '220,220,240'},${r() * .25})`; g.fillRect(r() * 64, r() * 64, 1 + r() * 6, 1); } g.strokeStyle = '#8c1a24'; g.lineWidth = 5; g.beginPath(); g.moveTo(32, 10); g.lineTo(47, 32); g.lineTo(32, 54); g.lineTo(17, 32); g.closePath(); g.stroke(); g.fillStyle = '#c9b88e'; g.fillRect(29, 27, 6, 10); });
  const shM = mat(0xffffff, { map: shT, sh: 20, sp: 0x30303a }); m(cyl(.36, .36, .05, 14), [trim, shM, dark], shield, 0, 0, 0, Math.PI / 2, Math.PI / 2); m(new THREE.TorusGeometry(.35, .028, 4, 14), trim, shield, 0, 0, .02); m(new THREE.OctahedronGeometry(.07), trim, shield, 0, 0, .04); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; m(cone(.035, .12, 4), trim, shield, Math.cos(a) * .4, Math.sin(a) * .4, 0, 0, 0, a - Math.PI / 2); }

  // cape: burns away at ignition
  const capeM = patch(new THREE.MeshLambertMaterial({ color: 0xb01c2a, map: weave, side: THREE.DoubleSide }), { rim: 0x300008, dissolve: true, dscale: 3.5, dgrad: '.62*clamp((vOP.y+1.25)/1.3,0.,1.)', edge: 0xff9a30 }); mats.push(capeM); const capeG = new THREE.PlaneGeometry(.62, 1.25, 5, 9); capeG.translate(0, -.625, 0); const cape = m(capeG, capeM, J.chest, 0, .46, -.21), capeRest = capeG.attributes.position.array.slice();

  // wings: 4 overlapping rows per side. A smaller second pair appears at full power.
  const fg = featherGeo(), wingM = patch(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, emissive: 0x000000 }), { rim: 0x3a1208, rimPow: 2.0 }); mats.push(wingM);
  const ROW = [[17, 0], [12, 1], [13, 2], [8, 3]], NF = 50, IDX = []; for (const [n, r] of ROW) for (let i = 0; i < n; i++) IDX.push([r, i / (n - 1), i]);
  const mkWing = (s, low) => { const w = new THREE.InstancedMesh(fg, wingM, NF); w.castShadow = !low; w.frustumCulled = false; J.chest.add(w); w.position.set(s * .11, low ? .22 : .38, -.2); w.userData = { s, low, k: low ? 0 : 1 }; for (let i = 0; i < NF; i++) w.setColorAt(i, new THREE.Color(1, 1, 1)); return w; };
  const wings = [mkWing(-1, 0), mkWing(1, 0), mkWing(-1, 1), mkWing(1, 1)];
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), a = V(), b = V(), col = new THREE.Color(); let big = 1;
  function setWings(spread, lift, size, t) {
    // Fold at shoulder and elbow. Keep the feathers resting along the spine.
    const tuck=out.fold||0;
    spread*=1-tuck;lift=lerp(lift,-.52,tuck);
    for (const w of wings) { const { s, low, k: on } = w.userData, sz = size * big * (low ? .62 * on : 1); w.visible = sz > .01; if (!w.visible) continue; const f = Math.sin(t * 2.1 - low * .8) * .045, L = low ? lift - .75 : lift;
      const a1 = lerp(lerp(1.02, .62, spread) + L * .55 + f,1.43+f,tuck), a2 = lerp(lerp(-.62, .1, spread) + L * .5 + f * 2,-1.37+f,tuck), L1 = lerp(.56, .74, spread), L2 = lerp(.66, 1.12, spread), ex = Math.cos(a1) * L1, ey = Math.sin(a1) * L1, tx = ex + Math.cos(a2) * L2, ty = ey + Math.sin(a2) * L2;
      for (let n = 0; n < NF; n++) { const [r, k, i] = IDX[n]; let px, py, pz, an, len, wd; const bone = u => u < .42 ? [lerp(0, ex, u / .42), lerp(0, ey, u / .42)] : [lerp(ex, tx, (u - .42) / .58), lerp(ey, ty, (u - .42) / .58)];
        if (r === 0) { [px, py] = bone(.42 + k * .58); an = lerp(lerp(.16, .3, spread), lerp(.62, 1.62, spread) + L * .35, k * k * .75 + k * .25); len = lerp(1.0, 1.42, Math.sin(k * 2.3)) * lerp(.86, 1, spread); pz = .02 - k * .05; wd = .9; }
        else if (r === 1) { [px, py] = bone(.12 + k * .4); an = lerp(.1, .22, k); len = lerp(.55, .98, k) * lerp(.85, 1, spread); pz = -.045 - (i % 2) * .012; wd = 1; }
        else if (r === 2) { [px, py] = bone(.1 + k * .88); an = lerp(.12, lerp(.45, 1.25, spread), k * k); len = lerp(.42, .66, k); pz = -.1; wd = 1.05; }
        else { [px, py] = bone(.06 + k * .8); py += .03; an = lerp(.15, lerp(.5, 1.0, spread), k); len = .33; pz = -.15; wd = 1.1; }
        an=lerp(an,.14+k*.15,tuck);len*=1-.19*tuck;
        an += Math.sin(t * 5 + n * 1.7) * .016 + Math.cos(n * 7.3) * .045; eu.set(.1 + Math.sin(n * 3.1) * .07, s * .12 * (r === 0 ? k : 0), s * an); q.setFromEuler(eu); a.set(s * px * sz, py * sz, (pz - Math.abs(px) * .2 * (1 - spread * .5)) * sz); b.set(wd * sz, len * sz, sz); M.compose(a, q, b); w.setMatrixAt(n, M); }
      w.instanceMatrix.needsUpdate = true; }
  }
  const setCape = (t, wind, sway) => { const p = capeG.attributes.position; for (let i = 0; i < p.count; i++) { const y = -capeRest[i * 3 + 1], x = capeRest[i * 3], k = y / 1.25; p.setX(i, x * (1 + k * .55) + sway * k * k * .5); p.setZ(i, -k * k * (.18 + wind * .7) - Math.sin(t * 5 - y * 4 + x * 3) * .06 * k - .02 + Math.abs(x) * .2); p.setY(i, -y * (1 - wind * .25 * k)); } p.needsUpdate = true; };
  // floating crown of light, earned at higher levels
  const haloM = new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false, fog: false }), halo = G(J.head, 0, .26, -.2); m(new THREE.RingGeometry(.3, .325, 40), haloM, halo); m(new THREE.RingGeometry(.36, .37, 40), haloM, halo); for (let i = 0; i < 9; i++) { const g = G(halo, 0, 0, 0); g.rotation.z = i / 9 * Math.PI * 2; m(cone(.03, i % 3 ? .1 : .22, 4), haloM, g, 0, i % 3 ? .4 : .46, 0, 0, 0, 0, 1, 1, .3); } halo.traverse(o => { if (o.isMesh) o.castShadow = false; }); halo.visible = false;

  const LOOKS = { crimson: [[.985, .76, .085], [.99, .82, .145], [.99, .8, .15]], ashen: [[.74, .22, .06], [.75, .28, .12], [.76, .42, .17]], dawn: [[.1, .18, .42], [.1, .3, .62], [.08, .75, .7]], ember: [[.02, .8, .09], [.045, .9, .24], [.075, 1, .46]], basalt: [[.07, .06, .07], [.07, .08, .17], [.1, .55, .4]], void: [[.51, .5, .05], [.5, .6, .14], [.48, .7, .38]], moon: [[.6, .2, .3], [.59, .3, .56], [.58, .5, .82]], ink: [[.98, .2, .018], [.98, .25, .035], [.98, .85, .3]], monarch: [[.73, .5, .035], [.73, .6, .1], [.74, .85, .46]] };
  let stage = 0; const out = { stage: 0, glow: 1.7 };
  // stage 0..3 comes from the hunter's level
  function setPower(st, look = 'crimson') { stage = out.stage = st; out.glow = [1.35, 1.75, 2.15, 2.6][st]; big = [.9, 1, 1.09, 1.18][st]; halo.visible = st >= 2; halo.scale.setScalar(st >= 3 ? 1.25 : 1); wings[2].userData.k = wings[3].userData.k = st >= 3 ? 1 : 0; steel.color.set([0x4a4f5e, 0x3c4254, 0x2c3142, 0x1b1d29][st]); trim.color.set([0x8d7350, 0xb58a42, 0xd59f45, 0xf0b850][st]); trim.emissive.set([0, 0, 0x2a1200, 0x4a2400][st]); const C = LOOKS[look] || LOOKS.crimson, r = rnd(12); wingM.emissive.set(look === 'dawn' ? 0x181008 : [0, 0, 0x120201, 0x200502][st]); for (const w of wings) { for (let i = 0; i < NF; i++) { const [row] = IDX[i], h = C[row === 0 ? 0 : row === 3 ? 2 : 1], v = .85 + r() * .4; col.setHSL((h[0] + r() * .015) % 1, h[1], Math.min(.9, h[2] * v * (st >= 2 && row === 3 ? 1.35 : 1))); w.setColorAt(i, col); } w.instanceColor.needsUpdate = true; } const hc = look === 'ashen' ? 0xb07cff : 0xffb050; haloM.color.set(hc).multiplyScalar(1.5); out.eye = [0xd08a40, 0xffb050, 0xffc468, 0xffe09a][st]; }
  let weapon = 'sword'; function setWeapon(id) { weapon = out.weapon = arms[id] ? id : 'sword'; for (const k in arms) for (const g of arms[k]) g.visible = k === weapon; shield.visible = weapon === 'sword'; tip.position.y = { sword: 2.25, blades: 1.25, hammer: 1.6 }[weapon]; base.position.y = { sword: .5, blades: .25, hammer: 1.3 }[weapon]; }
  setWeapon('sword'); setPower(0);
  return Object.assign(out, { root, J, sword, swordL, tip, base, shield, bladeM, crack, crackB, cape, capeM, setCape, wings, wingM, setWings, setPower, setWeapon, visor, core, halo, mats });
}
