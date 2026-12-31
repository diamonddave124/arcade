import { THREE, V, clamp } from './gfx.js';
import { PLAYER as P } from './data.js';

const gold = 0xffbd32, ivory = 0xfff2a2, blue = 0x285fff, ice = 0x86deff;
const tau = Math.PI * 2;

// One batch of faceted shapes. Live transforms come from the simulation,
// so hitstop, expiry and resets need no separate animation timers.
export function makeSkillFx(scene, guardEye) {
  const material = guardEye(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { dim: { value: 1 } },
    vertexShader: `varying vec3 tint;
      void main(){
        tint=instanceColor*(1.5+normal.x*.48+normal.y*.42);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec3 tint; uniform float dim;
      void main(){gl_FragColor=vec4(tint,dim);}`
  }));
  const batch = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), material, 256);
  batch.name = 'Aspect skills';
  batch.frustumCulled = batch.visible = false;
  batch.renderOrder = 4;
  scene.add(batch);
  const shape = new THREE.Object3D(), up = V(0, 1, 0), dir = V(), color = new THREE.Color();
  batch.setColorAt(0, color);
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  batch.instanceColor.setUsage(THREE.DynamicDrawUsage);
  function rod(x, y, z, dx, dy, dz, width, tint, depth = width) {
    if (batch.count >= batch.instanceMatrix.count) return;
    const length = dir.set(dx, dy, dz).length();
    if (length < .001) return;
    shape.position.set(x + dx/2, y + dy/2, z + dz/2);
    shape.quaternion.setFromUnitVectors(up, dir.normalize());
    shape.scale.set(width, length/2, depth);
    shape.updateMatrix();
    batch.setMatrixAt(batch.count, shape.matrix);
    batch.setColorAt(batch.count++, color.set(tint));
  }
  function sword(x, y, z, angle) {
    const u = Math.cos(angle), v = Math.sin(angle);
    rod(x, y-.28, z, .18*v, 1.13, .18*u, .115, gold);
    rod(x, y-.23, z, .18*v, 1.1, .18*u, .056, ivory, .14);
    rod(x-.26*u, y-.2, z+.26*v, .52*u, 0, -.52*v, .075, ivory);
    rod(x, y-.54, z, 0, .35, 0, .057, gold);
  }
  // Hood, swept mantle, split legs and blade.
  function shade(x, y, z, yaw, swing) {
    const u = Math.cos(yaw), v = Math.sin(yaw);
    rod(x,y+1.25,z,0,.56,0,.25,0x101b5a);
    rod(x,y+.4,z,0,1.12,0,.39,0x142576);
    rod(x-.5*u,y+1.25,z+.5*v,u,0,-v,.18,blue);
    for (let side = -1; side <= 1; side += 2) {
      const dx = side*u, dz = -side*v;
      rod(x,y+.91,z,dx*.3,-.88,dz*.3,.12,0x152793);
      rod(x,y+1.35,z,dx*.64-v*.48,-1.01,dz*.64-u*.48,.23,blue);
      rod(x,y+1.5,z,dx*.77-v*.35,-1.1,dz*.77-u*.35,.052,ice);
    }
    rod(x+.36*u,y+1.04,z-.36*v,1.35*Math.cos(yaw+swing),.64,-1.35*Math.sin(yaw+swing),.083,ice);
  }
  function portal(g, time) {
    const u = Math.cos(g.yaw), v = Math.sin(g.yaw);
    const r = .78 * clamp(Math.min(P.sigil.time - g.t, g.t) * 7);
    for (let i = 0; i < 24; i++) {
      const a = time*1.7 + i*tau/24, c = Math.cos(a), s = Math.sin(a);
      const x = g.x + u*c*r, y = g.y + s*r, z = g.z - v*c*r;
      rod(x+u*s*.18*r,y-c*.18*r,z-v*s*.18*r,-u*s*.36*r,c*.36*r,v*s*.36*r,.075,i%3 ? blue : ice);
      if (i%4 === 0) rod(x,y,z,-u*c*r*.78,-s*r*.78,v*c*r*.78,.055,blue);
    }
    rod(g.x,g.y-r*.8,g.z,0,r*1.6,0,.16,0x101573);
  }
  function spikes(w) {
    const u = Math.sin(w.yaw), v = Math.cos(w.yaw);
    for (let i = 1; i <= 9; i++) {
      const d = w.length*i/10, side = Math.sin(i*4);
      const x = w.x + u*d + v*side*.2, z = w.z + v*d - u*side*.2;
      const h = clamp((P.links.wave - w.t - i*.014)*12)*clamp(w.t*5)*(1.45+.43*side);
      if (!h) continue;
      rod(x,-h*.52,z,u*.42+v*side*.36,h*1.52,v*.42-u*side*.36,.36,0xe32811);
      rod(x,.05,z,u*.32+v*side*.34,h,v*.32-u*side*.34,.14,0xff9c22);
      rod(x-u*.65,.065,z-v*.65,u*1.3,0,v*1.3,.13,0xff620e);
    }
  }
  return (s, active, dim) => {
    batch.count = 0;
    batch.visible = false;
    if (!active) return;
    const { p, b, time } = s;
    const targetY = b.y + (s.eye ? 2.75 : 1.34);
    if (p.state === 'ward') {
      for (let i = -10; i <= 10; i++) {
        const a = p.yaw + i*.155, u = Math.sin(a), v = Math.cos(a);
        const x = p.x + u*1.3, z = p.z + v*1.3, h = 1.85 - i*i*.01;
        rod(x,.32,z,0,h,0,.135,gold,.06);
        rod(x-v*.17,.32+h,z+u*.17,v*.34,0,-u*.34,.065,ivory);
      }
    }
    for (let i = 0; i < p.swords; i++) {
      const a = time*3 + i*tau/P.aegis.count;
      sword(p.x+1.25*Math.sin(a),1.7+.18*Math.cos(2*a),p.z+1.25*Math.cos(a),a);
    }
    if (b.m.judged) {
      const a = s.toBoss(), u = Math.sin(a), v = Math.cos(a);
      const x = b.x-u*s.rad*.65, z = b.z-v*s.rad*.65;
      rod(x,targetY,z,-1.6*v-u,1.3,1.6*u-v,.105,gold);
      rod(x-v*1.1-u*.7,targetY+.92,z+u*1.1-v*.7,0,.8,0,.15,ivory);
    }
    if (s.wave) spikes(s.wave);
    for (const g of s.portals) portal(g,time);
    const hover = .28+.09*Math.sin(time*6);
    if (s.clone) shade(s.clone.x,hover,s.clone.z,Math.atan2(b.x-s.clone.x,b.z-s.clone.z),0);
    for (const d of s.delayed) {
      if (d.echoImage) {
        const { x, z, yaw, i } = d.echoImage, side = i === 2 ? 1 : i === 1 ? -1 : -1.6;
        shade(x+side*Math.cos(yaw),.08*i,z-side*Math.sin(yaw),yaw,d.t*10);
      }
      if (!d.shot) continue;
      const k = 1-d.t/d.duration;
      const lance = d.shot === 'lance', volley = d.shot === 'volley';
      const dx = (lance ? d.x1 : b.x)-d.x, dz = (lance ? d.z1 : b.z)-d.z;
      if (d.shot === 'mirror') {
        shade(d.x,hover,d.z,Math.atan2(dx,dz),-k*1.9);
        continue;
      }
      const y = d.y ?? 1.35, arc = lance ? 0 : Math.sin(k*Math.PI);
      const span = (lance ? 3.8 : 1.6)/Math.max(1,Math.hypot(dx,dz));
      const x = d.x+dx*k, z = d.z+dz*k, h = y+(targetY-y)*k+arc*.64;
      for (let i = volley ? -1 : 0; i <= (volley ? 1 : 0); i++) {
        rod(x,h+i*.32,z,dx*span,(targetY-y)*span,dz*span,.14,volley ? blue : gold);
        rod(x,h+i*.32+.04,z,dx*span*1.15,(targetY-y)*span,dz*span,.065,volley ? ice : ivory);
      }
    }
    if (!batch.count) return;
    batch.visible = true;
    material.uniforms.dim.value = dim;
    batch.instanceMatrix.needsUpdate = batch.instanceColor.needsUpdate = true;
  };
}
