import { THREE as T, V, patch, ease, damp, lerp, glowTex } from './gfx.js';
import { batch } from './blade.js';
import { stingMoves } from './sting.js';

const ivory = 0xffedc6, bone = 0xdac59f, tarnish = 0x957656;
const glass = 0x29232c, jet = 0x100e17, amber = 0xffad0b;
const facet = (x,y,z) => new T.DodecahedronGeometry(1).scale(x,y,z);

// Rings run from root to tip along local Z. Offset the keels independently
// for swept horns, thin cutting edges and the downturned hook of the sting.
function shell(rows,n=8) {
  const points = [], index = [];
  rows.forEach(([z,x,y,w,h],j) => {
    for (let i=0;i<n;i++) {
      const a = i*2*Math.PI/n, k = j*n+i, l = j*n+(i+1)%n;
      points.push(x+w*Math.cos(a),y+h*Math.sin(a),z);
      if (j) index.push(k-n,l-n,k,k,l-n,l);
    }
  });
  const end = (rows.length-1)*n;
  for (let i=1;i<n-1;i++) index.push(0,i+1,i,end,end+i,end+i+1);
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setIndex(index);
  return g;
}

export function makeMarrow(starMap) {
  const root = new T.Group(), torso = new T.Group(), target = new T.Group();
  root.name = 'The Marrow Sting';
  root.add(torso);
  torso.add(target);
  target.position.set(0,1.14,.46);
  const armor = patch(new T.MeshStandardMaterial({vertexColors:true,roughness:.81,flatShading:true}),
    {dissolve:true,rim:0x604324});
  const fire = patch(new T.MeshStandardMaterial({vertexColors:true,emissive:amber,emissiveIntensity:1.6}),
    {dissolve:true});
  const mats = [armor,fire];
  batch(torso,armor,add => {
    add(facet(1.45,.77,1.83),jet,0,.91,0);
    // Three overlapping saddles with a deep black reveal and a peaked spine.
    for (let j=0;j<3;j++) {
      const z = -.95+j*.79, w = [1.25,1.55,1.47][j], y = [1.05,1.21,1.13][j];
      const plate = shell([[-.81,0,-.16,.72,.28],[-.29,0,.04,1,.64],[.34,0,0,.93,.61],[.69,0,-.04,.69,.29]]);
      add(plate.clone().scale(w*1.025,1.05,1),jet,0,y-.13,z);
      add(plate.scale(w,1,1),j===2?ivory:bone,0,y,z);
      add(shell([[-.94,0,.66,.01,.01],[-.28,0,.62,.25,.16],[.52,0,.41,.09,.08]],4),ivory,0,y,z);
      for (const s of [-1,1]) {
        add(shell([[-.78,s*.5,.22,.015,.02],[-.22,0,.04,.42,.33],[.38,-s*.04,-.02,.31,.23]],6),
          j===1 ? ivory : bone,s*w*.77,y-.08,z);
      }
    }
    add(facet(.91,.48,.67),jet,0,.91,1.31);
    for (const s of [-1,1]) {
      add(facet(.64,.22,.65).rotateZ(s*.28),ivory,s*.44,1.25,1.4);
      add(shell([[0,0,0,.26,.24],[.34,s*.08,-.14,.21,.17],[.74,-s*.18,-.29,.025,.03]],6),glass,s*.43,.84,1.55);
      add(shell([[0,0,0,.18,.16],[.48,-s*.14,-.18,.01,.01]],5),tarnish,s*.26,.74,1.64);
    }
    add(shell([[0,0,0,.47,.28],[.63,0,-.04,.32,.23],[.94,0,-.38,.01,.02]],6),bone,0,1.4,1.25);
  });
  batch(torso,fire,add => {
    for (const s of [-1,1]) add(facet(.22,.044,.065).rotateZ(s*.27),amber,s*.47,1.023,1.884);
  });

  const seams = [0,1,2].map(j => batch(torso,fire,add => {
    for (const s of [-1,1]) {
      const x = s*(.47+j*.16);
      add(shell([[0,0,0,.026,.21],[.27,.16*s,-.05,.035,.21],[.38,0,-.1,.028,.2],
        [.64,s*.28,-.28,.022,.17],[.74,s*.39,-.42,.01,.06]],4),amber,x,1.59+(j===1?.10:0),1-j*.8);
    }
  }));

  // One skitter batch. The feet never extend past the silhouette of the spines.
  const foot = batch(torso,armor,add=>{
    add(shell([[-.2,0,0,.19,.23],[.2,0,-.05,.17,.21],[.36,0,-.49,.1,.14],[.49,0,-.65,.025,.025]],6),glass);
  });
  function instances(mesh,n) {
    mesh.removeFromParent();
    const m = new T.InstancedMesh(mesh.geometry,mesh.material,n);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    torso.add(m);
    return m;
  }
  const feet = instances(foot,6);
  const claws = [1,-1].map(s => {
    const arm = new T.Group();
    torso.add(arm);
    batch(arm,armor,add => {
      add(shell([[-.2,0,0,.33,.36],[.46,s*.71,0,.39,.36],[1,s*.9,0,.28,.29]]),jet);
      add(facet(.44,.42,.47),tarnish,s*.56,.04,.33);
      add(facet(.36,.35,.34),glass,s*.88,0,.91);
      if (s===1) {
        // The broad, chamfered hammer face is banded across its striking edge.
        add(shell([[.87,.9,0,.35,.35],[1.42,.98,.02,.78,.69],[2.17,.84,0,.7,.61],[2.4,.78,0,.49,.45]]),ivory);
        add(shell([[1.84,.89,0,.77,.67],[1.96,.87,0,.75,.65]]),glass);
        add(shell([[1.98,.87,0,.75,.65],[2.06,.86,0,.74,.64]]),tarnish);
        for (const h of [-1,1]) add(facet(.24,.29,.44),bone,.9,h*.44,1.51);
      } else {
        add(facet(.53,.41,.52),bone,-.94,0,1.32);
        add(shell([[1.22,-1,0,.38,.32],[1.89,-1.34,.08,.33,.25],[2.63,-1.3,.11,.21,.15],
          [3.14,-1.02,.09,.108,.09],[3.49,-.54,0,.01,.01]],6),ivory);
        for (let i=0;i<5;i++) add(shell([[0,0,0,.14,.12],[.27,.32,0,.01,.01]],4),bone,-1.12,.06,1.77+i*.221);
        add(shell([[1.19,-.86,0,.25,.32],[1.76,-.45,-.06,.19,.18],[2.52,-.66,0,.015,.012]],6),bone);
      }
    });
    return arm;
  });

  const links = instances(batch(torso,armor,add=>{
    add(shell([[-.09,0,0,.79,.79],[1.16,0,0,.63,.63]]),jet);
    add(shell([[.03,0,0,1,1],[.27,0,0,1.12,1.12],[.82,0,0,.84,.84]]),bone);
    add(shell([[.58,0,.84,.55,.12],[.77,0,.78,.41,.14],[.98,0,.7,.04,.03]],4),ivory);
  }),10);
  const barb = new T.Group();
  torso.add(barb);
  batch(barb,armor,add=>{
    add(shell([[-.44,0,0,.19,.2],[-.16,0,0,.42,.42],[.24,0,0,.31,.31]]),jet);
    for (const s of [-1,1]) add(shell([[-.32,0,0,.16,.27],[.03,s*.1,0,.17,.31],[.49,0,0,.01,.015]],6),ivory,s*.23,0,0);
  });
  batch(barb,fire,add=>add(shell([[.06,0,0,.29,.29],[.44,0,0,.23,.26],[.87,0,.1,.13,.13],[1.25,0,.34,.01,.01]],6),amber));
  const tell = new T.Group();
  torso.add(tell);
  function sprite(parent,map) {
    const m = new T.Sprite(new T.SpriteMaterial({map,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,fog:false}));
    parent.add(m);
    m.renderOrder = 12;
    return m;
  }
  const halo = sprite(barb,glowTex()), glint = sprite(tell,starMap);
  halo.position.z = .53;
  halo.material.color.set(amber);
  const axis = V(0,0,1), temp = new T.Object3D(), va = V(), vb = V(), dir = V();
  const arch = new T.CubicBezierCurve3(V(0,1,-1.17),V(),V(),V());
  let recoil = 0, crawl = 0, down = 0;
  function reset() {
    root.visible = true;
    recoil = crawl = down = 0;
    for (const m of mats) m.userData.u.uDis.value = 0;
  }
  function update(dt,s,t,flash) {
    const b = s.b, c = b.act, id = c?.id, left = c ? c.tell-c.t : 0;
    const strike = c ? ease(1-left/.165) : 0;
    const release = c?.done ? ease((c.end-c.t)/.32) : 1;
    const wind = c ? ease(c.t/(c.tell*.58))*(1-strike) : 0;
    const hit = strike*release;
    const slump = b.state==='stagger' || b.state==='finish';
    down = damp(down,slump ? 1 : b.headDown ? .54 : 0,10,dt);
    root.position.set(b.x,b.y,b.z);
    root.rotation.y = b.yaw;
    crawl += dt*(3+18*b.move);
    torso.position.set(0,.036*Math.sin(2.3*t)+b.move*.044*Math.sin(crawl*2)-.34*down,-.15*recoil);
    recoil = damp(recoil,0,13,dt);
    torso.rotation.x = .11*down-.055*recoil;
    armor.userData.u.uFlash.value.setRGB(flash,flash*.88,flash*.6);
    fire.emissiveIntensity = 1.45+.27*Math.sin(t*5)+b.phase*.5;
    seams.forEach((m,j)=>m.visible = j < Math.max(b.cracks || 0,b.phase===2 ? 3 : b.phase));
    temp.scale.setScalar(1);
    for (let i=0;i<6;i++) {
      const side = i<3 ? 1 : -1, beat = crawl+i*Math.PI;
      temp.rotation.set(0,side*(.97+i%3*.61),0);
      temp.position.set(side*(i%3===1 ? 1.19 : 1.05),.67+b.move*.16*Math.max(0,Math.sin(beat)),.94-i%3*.94+b.move*.18*Math.cos(beat));
      temp.updateMatrix();
      feet.setMatrixAt(i,temp.matrix);
    }
    feet.instanceMatrix.needsUpdate = true;
    claws.forEach((arm,i)=>{
      const side = i===0 ? 1 : -1, crusher = !i && id==='crusher', shear = i && id==='shear';
      arm.position.set(side*1.04,.9+.061*Math.sin(3*t+i)-down*.13,.43);
      let yaw = side*.08, pitch = -.06+side*.036*Math.sin(t*2);
      if (crusher) { yaw -= .52*hit; pitch += -1.02*wind+.2*hit; arm.position.z += .47*hit; }
      if (shear) yaw += c.side*(-.94*wind+1.04*hit);
      if (id==='clamp' || id==='skitter') yaw += side*(.74*wind-(id==='clamp' ? .94 : .35)*hit);
      arm.rotation.set(pitch,yaw,side*(.09+.16*wind),'YXZ');
    });

    const tail = id==='impale' || id==='lash' || id==='flick' || id==='acid';
    const cast = tail ? hit : 0, back = id==='flick', sweep = id==='lash' || back;
    const sway = .42*Math.sin(t*1.6)+.64;
    arch.v1.set(-1.68-sway*.6,3.4,-4.25+2*down);
    arch.v2.set(-.68+sway*.4,6.2-3*down+.7*wind,lerp(-.34,back ? -5 : c?.reach || 4,cast));
    const swing = sweep ? c.side*(wind*2.9-2.6*ease(-left/.19)*release) : 0;
    arch.v3.set(lerp(sway,0,cast)+swing,lerp(3.58+.14*Math.sin(t*2)-1.5*down+.55*wind,sweep ? 1.49 : 1.12,cast),
      lerp(.76-.79*wind,back ? -3.5 : c?.reach || (sweep ? 4.8 : 2.85),cast));
    arch.getPoint(0,va);
    for (let i=0;i<links.count;i++) {
      arch.getPoint((i+1)/links.count,vb);
      dir.subVectors(vb,va);
      const r = .42-i*.021;
      temp.scale.set(r,r,dir.length());
      temp.position.copy(va);
      temp.quaternion.setFromUnitVectors(axis,dir.normalize());
      temp.updateMatrix();
      links.setMatrixAt(i,temp.matrix);
      va.copy(vb);
    }
    links.instanceMatrix.needsUpdate = true;
    barb.position.copy(va);
    barb.quaternion.setFromUnitVectors(axis,dir);
    const active = c && !c.done;
    const pulse = active && tail ? 1+ease(1-left/.5) : 0;
    halo.scale.setScalar(1.73+pulse*.92);
    halo.material.opacity = (1-armor.userData.u.uDis.value)*(.54+pulse*.22);
    if (tail) tell.position.copy(barb.position);
    else if (id==='crusher' || id==='shear') {
      const arm = claws[Number(id==='shear')];
      tell.position.set(id==='crusher' ? .9 : -1,.44,1.65).applyQuaternion(arm.quaternion).add(arm.position);
    } else tell.position.set(0,1.63,1.62);
    glint.visible = !!active;
    if (active) {
      glint.material.color.set(stingMoves[id].parry ? 0xfffafa : 0xff2913);
      glint.material.opacity = .58+.42*ease(1-left/.4);
      glint.scale.setScalar(1.55+3.6*Math.sin(Math.PI*ease(1-left/.31)));
    }
  }
  return {root,torso,target,tell,mats,reset,update,react(k) { recoil = Math.max(recoil,k); }};
}
