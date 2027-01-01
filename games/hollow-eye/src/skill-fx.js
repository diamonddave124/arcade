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
  function spikes(w, age = P.links.wave - w.t) {
    const u = Math.sin(w.yaw), v = Math.cos(w.yaw);
    for (let i = 1; i <= 9; i++) {
      const d = w.length*i/10, side = Math.sin(i*4);
      const x = w.x + u*d + v*side*.2, z = w.z + v*d - u*side*.2;
      const h = clamp((age - i*.014)*12)*clamp(w.t*5)*(1.45+.43*side);
      if (!h) continue;
      rod(x,-h*.52,z,u*.42+v*side*.36,h*1.52,v*.42-u*side*.36,.36,0xe32811);
      rod(x,.05,z,u*.32+v*side*.34,h,v*.32-u*side*.34,.14,0xff9c22);
      rod(x-u*.65,.065,z-v*.65,u*1.3,0,v*1.3,.13,0xff620e);
    }
  }
  function boonShapes(bus, s, y) {
    const { b, time } = s;
    for (const w of bus.spikes) {
      const age = time - w.start;
      if (age < .48) spikes({ ...w, t: .48-age }, age);
    }
    if (bus.branded) {
      const a = s.toBoss(), u = Math.sin(a), v = Math.cos(a);
      const x = b.x-u*s.rad*.82, z = b.z-v*s.rad*.82;
      for (const sign of [-1,1]) {
        rod(x-v*.36,y-sign*.46,z+u*.36,v*.72,sign*.92,-u*.72,.12,0xff4712);
      }
      rod(x,y-.3,z,0,.6,0,.14+.06*Math.sin(time*12),0xffbf36);
    }
    if (bus.boltUntil > time) for (const offset of bus.twinUntil > time ? [-.85,.85] : [0]) {
      for (let i=0; i<8; i++) {
        const x = .38*Math.sin(i*4), dx = .38*Math.sin((i+1)*4)-x;
        rod(b.x+x+offset,i*1.3,b.z,dx,1.3,0,.21,gold);
        rod(b.x+x+offset,i*1.3,b.z,dx,1.3,0,.08,0xffffff);
      }
    }
  }
  // Every Surge shape writes into the same fixed instance buffer. The sim
  // clock freezes these arcs, fragments and blades through hitstop.
  function ring(x, y, z, r, width, tint) {
    for (let i = 0; i < 24; i++) {
      const a = tau*i/24, u = Math.sin(a), v = Math.cos(a);
      rod(x+r*(u-v*.16), y, z+r*(v+u*.16), v*r*.32, 0, -u*r*.32, width, tint);
    }
  }
  function impact(s, y) {
    const { impact: m, b, kit } = s, t = s.time - m.start;
    const k = clamp(t/.39), fade = 1-k, u = Math.sin(m.yaw), v = Math.cos(m.yaw);
    const { ink, hot } = kit, x = b.x, z = b.z;
    const size = s.W.link || 1;
    const name = m.move.name;
    if (!fade) return;
    switch (name) {
      case 'Riposte':
      case 'Sanctuary': {
        const start = m.origin || m;
        for (let i = 0; i < (m.origin ? 1 : 2); i++) {
          const q = (t - (m.beat || 0)*i)/.21;
          if (q < 0 || q >= 1) continue;
          const w = (.25 + .1*size)*(1-q), side = i ? .44 : -.44;
          rod(start.x+side*v,1,start.z-side*u,x-start.x+u,y-1,z-start.z+v,w,gold);
          rod(start.x+side*v,1.1,start.z-side*u,x-start.x+u*1.5,y-1,z-start.z+v*1.5,w*.45,ivory);
        }
        break;
      }
      case 'Verdict':
      case 'Ruin':
      case 'Cinder Crush': {
        const rise = name === 'Cinder Crush', span = rise ? 3 : name === 'Ruin' ? 1.25 : .25;
        for (let i = -4; i <= 4; i++) {
          const a = i*.16, h = (3.7-a*a)*2;
          rod(x-v*span+v*a,.05,z+u*span-u*a,v*span*2-u*.6,h*(rise ? k : fade),-u*span*2-v*.6,
            (.22-Math.abs(a)*.2)*fade*size,i ? ink : hot);
        }
        if (rise) for (let i=0;i<22;i++) {
          const a = i*2.4, r = (2+i%5)*k;
          rod(x+r*Math.sin(a),k*(6+i%4)-5*k*k,z+r*Math.cos(a),.32*Math.sin(a),.32,.32*Math.cos(a),.13*fade,i%2?ink:hot);
        }
        break;
      }
      case 'Bastion':
      case 'Battering Ram':
        for (let i=-6;i<=6;i++) {
          const side = i*(name === 'Bastion' ? .54 : .31);
          rod(x+side*v-u*2,1.2,z-side*u-v*2,u*(2+3*k),.3,v*(2+3*k),.34*fade,i%3?ink:hot);
        }
        break;
      case 'Faultline':
        ring(x,.14,z,6*k,.24*fade,hot);
        break;
      case 'Judgement':
      case 'Cataclysm':
        for (let i=0;i<18;i++) {
          const a = i*2.4, magma = name === 'Cataclysm', r = magma ? 1.8 : 4;
          rod(x,magma?.1:y,z,r*Math.cos(a),magma?(4+i%5)*Math.sin(k*2.9):4*Math.sin(a*3),r*Math.sin(a),
            (magma?.6:.21)*fade,i%3?ink:hot);
        }
        ring(x,.18,z,k*5,.2*fade,ink);
        break;
      case 'Mirror Cut':
      case 'Phantom Rend':
        for (let i=0;i<2;i++) {
          const dt = t-(i && name==='Phantom Rend' ? P.clone.delay : 0);
          if (dt < 0 || dt > .17) continue;
          const a = i ? m.anchor : m;
          if (i) shade(a.x,.18,a.z,Math.atan2(x-a.x,z-a.z),-dt*10);
          const side = i ? -1 : 1;
          rod(a.x,1,a.z,x-a.x,y-1,z-a.z,.1,blue);
          rod(x-v*2, y-side*1.65,z+u*2,v*4,side*3.3,-u*4,.27*(1-dt/.17),i?ice:blue);
        }
        break;
      case 'Collapse':
      case 'Loom':
      case 'Thread Barrage': {
        const g = m.gate, crush = name==='Collapse';
        const r = crush ? 3*fade : 3*k;
        const cx = g.x+(x-g.x)*k, cz = g.z+(z-g.z)*k;
        for (let i=0;i<14;i++) {
          const a = tau*i/14+3*k, h = Math.sin(a)*r, w = Math.cos(a)*r;
          rod(cx+v*w,y+h,cz-u*w,-v*w*.72,-h*.72,u*w*.72,.19*fade,i%3?blue:ice);
        }
        if (name==='Loom') rod(g.x,g.y,g.z,m.x-g.x,-1,m.z-g.z,.46*fade,blue);
        break;
      }
    }
  }
  function finish(s, y) {
    const { signature: f, time, b, p } = s, t = time-f.start;
    if (f.name === 'Anvil') {
      if (t < f.first) {
        const h = 1+3*clamp(t/.38)*clamp((f.first-t)/.1);
        for (let i=0;i<12;i++) {
          const a=i*tau/12+t*5;
          rod(p.x+.62*Math.cos(a),h,p.z+.62*Math.sin(a),0,1.4+i%3*.5,0,.25,i%3?0xdf2010:0xffac34);
        }
      } else for (let i=0;i<3;i++) {
        const k = clamp((t-f.first-i*.07)/.38);
        if (k>0 && k<1) ring(b.x,.14+i*.09,b.z,12*k,.33*(1-k),i===1?0xffb321:0xf62b12);
      }
      return;
    }
    for (let i=0;i<f.count;i++) {
      const a = f.start*3+i*tau/f.count, u = Math.sin(a), v = Math.cos(a);
      const dt = t-f.first-i*f.beat;
      if (f.name === 'Crownfall') {
        const rise = clamp(t/.21), drop = clamp(1+dt/.15), w = clamp(1-dt/.22);
        if (!w) continue;
        const x=f.x+(b.x-f.x)*rise+1.25*u, z=f.z+(b.z-f.z)*rise+1.25*v;
        const h=1.7+(y+4.5)*rise-(y+5.9)*drop;
        rod(x,h,z,0,3.3,0,.24*w,gold);
        rod(x,h,z+.09,0,2.7,0,.12*w,ivory);
        rod(x-v*.55,h+2.5,z+u*.55,v*1.1,0,-u*1.1,.13*w,ivory);
      } else if (dt >= -.16 && dt < .14) {
        const k = clamp(1+dt/.16), r = 5.8-4.1*k;
        shade(b.x+u*r,.2+Math.sin(k*3),b.z+v*r,a+Math.PI,-2*k);
        rod(b.x+u*5,y+1,b.z+v*5,-u*6*k,-1.5*k,-v*6*k,.22*clamp(1-dt/.14),i%2?ice:blue);
      }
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
    if (s.boons) boonShapes(s.boons,s,targetY);
    if (s.wave) {
      const w = s.wave;
      spikes(w);
      if (w.cross) {
        const yaw = w.yaw+Math.PI/2;
        spikes({ yaw, length: 12, t: w.t, x: w.cx-6*Math.sin(yaw), z: w.cz-6*Math.cos(yaw) });
      }
    }
    if (s.impact) impact(s,targetY);
    if (s.signature) finish(s,targetY);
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
      const span = (lance ? 3.8 : 1.6)/Math.max(1,Math.hypot(dx,dz));
      if (d.shot === 'spear') {
        const y = d.y*(1-k), x = d.x+dx*k, z = d.z+dz*k;
        rod(x,y,z,-dx*.3,3,-dz*.3,.23,gold);
        rod(x,y,z,-dx*.32,3.2,-dz*.32,.09,ivory);
        continue;
      }
      if (d.shot === 'fan') {
        const a = Math.atan2(dx,dz);
        for (let i=-4;i<=4;i++) {
          const q = i*Math.sin(k*Math.PI)*.65;
          rod(d.x+dx*k+Math.cos(a)*q, d.y+i*.19, d.z+dz*k-Math.sin(a)*q,
            dx*1.4*span,0,dz*1.4*span,.11,i%2?blue:ice);
        }
        continue;
      }
      if (d.shot === 'mirror') {
        shade(d.x,hover,d.z,Math.atan2(dx,dz),-k*1.9);
        continue;
      }
      const cobalt = volley || d.shot === 'blue' || d.shot === 'slash';
      const y = d.y ?? 1.35, arc = lance ? 0 : Math.sin(k*Math.PI);
      const x = d.x+dx*k, z = d.z+dz*k, h = y+(targetY-y)*k+arc*.64;
      for (let i = volley ? -1 : 0; i <= (volley ? 1 : 0); i++) {
        rod(x,h+i*.32,z,dx*span,(targetY-y)*span,dz*span,.14,cobalt ? blue : gold);
        rod(x,h+i*.32+.04,z,dx*span*1.15,(targetY-y)*span,dz*span,.065,cobalt ? ice : ivory);
      }
    }
    if (!batch.count) return;
    batch.visible = true;
    material.uniforms.dim.value = dim;
    batch.instanceMatrix.needsUpdate = batch.instanceColor.needsUpdate = true;
  };
}
