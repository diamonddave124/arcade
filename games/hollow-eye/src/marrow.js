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
    // Short saddles leave the taller black underplates visible at every joint.
    for (let j=0;j<3;j++) {
      const z = -.98+j*.85, w = [1.25,1.53,1.4][j], y = [1.15,1.3,1.14][j];
      add(shell([[-.62,0,-.1,.78,.35],[0,0,0,1,.63],[.57,0,-.11,.86,.44]]).scale(w,1,1),jet,0,y,z);
      add(shell([[-.39,0,.08,.98,.61],[-.19,0,.09,1.03,.72],[.32,0,-.04,.87,.54]]).scale(w,1,1),
        j===2 ? ivory : bone,0,y,z);
      add(shell([[-.86,0,1.35,.01,.01],[-.22,0,.7,.29,.29],[.32,0,.39,.11,.1]],4),ivory,0,y,z);
      for (const s of [-1,1]) {
        add(shell([[-.71,s*.67,.69,.01,.01],[-.23,0,.11,.42,.36],[.28,-s*.07,-.05,.32,.21]],6),
          j===1 ? ivory : bone,s*w*.78,y,z);
        add(shell([[-.6,s*.33,1.02,.01,.01],[-.12,0,.49,.19,.27],[.21,0,.35,.09,.09]],4),
          glass,s*w*.56,y,z);
      }
    }
    add(facet(.94,.51,.74),jet,0,.93,1.34);
    for (const s of [-1,1]) {
      // Angled brow, long hooked jaw and an inner row of fangs.
      add(shell([[0,0,0,.63,.26],[.51,-s*.06,0,.47,.14],[.81,-s*.34,-.06,.04,.03]],5)
        .rotateZ(s*.31),bone,s*.5,1.26,1.36);
      add(shell([[0,0,0,.24,.25],[.41,s*.16,-.08,.19,.21],[.76,s*.04,-.32,.12,.13],
        [.91,-s*.28,-.23,.01,.01]],5),glass,s*.46,.88,1.52);
      add(shell([[0,0,0,.14,.15],[.41,-s*.12,-.3,.01,.01]],4),ivory,s*.3,.74,1.89);
    }
    add(shell([[0,0,0,.36,.23],[.62,0,-.12,.19,.16],[.88,0,-.44,.01,.02]],5),tarnish,0,1.4,1.34);
  });
  batch(torso,fire,add => {
    for (const s of [-1,1]) add(shell([[-.16,s*.33,.11,.01,.01],[0,0,0,.18,.051],
      [.04,-s*.24,-.095,.01,.01]],4),amber,s*.47,1.04,1.99);
  });

  const seams = [0,1,2].map(j => batch(torso,fire,add => {
    for (const s of [-1,1]) {
      const x = s*(.47+j*.16);
      add(shell([[0,0,0,.026,.21],[.27,.16*s,-.05,.035,.21],[.38,0,-.1,.028,.2],
        [.64,s*.28,-.28,.022,.17],[.74,s*.39,-.42,.01,.06]],4),amber,x,1.59+(j===1?.10:0),1-j*.8);
    }
  }));

  function instances(mesh,n) {
    mesh.removeFromParent();
    const m = new T.InstancedMesh(mesh.geometry,mesh.material,n);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    torso.add(m);
    return m;
  }
  // Two draws for all twelve articulated segments. Both meshes run along +Z.
  const thighs = instances(batch(torso,armor,add=>{
    add(shell([[-.09,0,0,.18,.18],[.56,0,0,.15,.16],[1.06,0,0,.23,.22]],5),jet);
    add(shell([[.39,0,0,.19,.2],[.86,0,0,.28,.26],[1.19,0,0,.09,.09]],5),0x443439);
  }),6);
  const shins = instances(batch(torso,armor,add=>{
    add(shell([[-.06,0,0,.22,.21],[.36,0,0,.17,.19],[1,0,0,.019,.02]],5),glass);
    add(shell([[.06,0,0,.24,.24],[.17,0,0,.25,.25],[.48,0,0,.18,.18]],5),jet);
    add(shell([[.52,0,0,.17,.16],[.6,0,0,.15,.14]],5),tarnish);
  }),6);
  const planted = Array.from({length:6},()=>V()), toe = V();
  const jaws = [];
  const claws = [1,-1].map(s => {
    const arm = new T.Group();
    torso.add(arm);
    batch(arm,armor,add => {
      add(shell([[-.2,0,0,.33,.36],[.46,s*.71,0,.39,.36],[1,s*.9,0,.28,.29]]),jet);
      add(facet(.44,.42,.47),tarnish,s*.56,.04,.33);
      add(facet(.36,.35,.34),glass,s*.88,0,.91);
      if (s===1) {
        // Split crusher: obsidian knuckle, swept outer plate and serrated bite.
        add(facet(.69,.56,.69),jet,.96,0,1.36);
        add(shell([[1.16,1.13,0,.47,.46],[1.8,1.41,.04,.44,.46],[2.41,1.4,.1,.31,.34],
          [2.87,1.1,.06,.19,.22],[3.12,.68,0,.018,.02]],6),bone);
        for (let i=0;i<3;i++) {
          const z = 1.36+i*.38;
          add(shell([[0,0,.21,.47,.29],[.17,0,.26,.46,.28],[.36,0,.19,.29,.13]],5),
            i===1 ? bone : ivory,1.18+i*.09,0,z);
          add(shell([[0,0,0,.17,.21],[.31,.49,.48,.01,.01]],5),glass,1.54,.21,z);
          add(shell([[0,0,0,.19,.19],[.24,-.39,0,.01,.01]],4),jet,1.17,.06,z+.41);
        }
      } else {
        add(facet(.53,.41,.52),bone,-.94,0,1.32);
        add(shell([[1.22,-1,0,.38,.32],[1.89,-1.34,.08,.33,.25],[2.63,-1.3,.11,.21,.15],
          [3.14,-1.02,.09,.108,.09],[3.49,-.54,0,.01,.01]],6),ivory);
        for (let i=0;i<5;i++) add(shell([[0,0,0,.14,.12],[.27,.32,0,.01,.01]],4),bone,-1.12,.06,1.77+i*.221);
      }
    });
    const jaw = new T.Group();
    arm.add(jaw);
    jaw.position.set(s*.86,0,1.24);
    batch(jaw,armor,add=>{
      add(shell([[0,0,0,.26,.32],[.59,-s*.47,-.06,.21,.23],[1.04,-s*.46,0,.13,.17],
        [1.43,-s*.17,.04,.01,.01]],6),ivory);
      for (let i=0;i<2;i++) add(shell([[0,0,0,.13,.14],[.16,s*.29,0,.01,.01]],4),
        glass,-s*.34,0,.59+.29*i);
    });
    if (s===1) jaw.scale.set(1.17,1.46,1.16);
    jaws.push(jaw);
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
  const axisX = V(1,0,0), axis = V(0,0,1), temp = new T.Object3D(), va = V(), vb = V(), dir = V();
  const arch = new T.CubicBezierCurve3(V(0,1,-1.17),V(),V(),V());
  let recoil = 0, crawl = 0, down = 0;
  function segment(mesh,i,a,b) {
    dir.subVectors(b,a);
    temp.scale.set(1,1,dir.length());
    temp.position.copy(a);
    temp.quaternion.setFromUnitVectors(axis,dir.normalize());
    temp.updateMatrix();
    mesh.setMatrixAt(i,temp.matrix);
  }
  function reset() {
    root.visible = true;
    recoil = crawl = down = 0;
    for (const foot of planted) foot.setScalar(0);
    for (const m of mats) m.userData.u.uDis.value = 0;
  }
  function update(dt,s,t,flash,wake=1.65) {
    const rise = ease((wake-.06)/.55), archUp = ease((wake-.34)/.57);
    const lit = ease((wake-.76)/.16), flare = lit*(1-ease((wake-.94)/.38));
    const b = s.b, c = b.act, id = c?.id, left = c ? c.tell-c.t : 0;
    const strike = c ? ease(1-left/.165) : 0;
    const release = c?.done ? ease((c.end-c.t)/.32) : 1;
    const wind = c ? ease(c.t/(c.tell*.58))*(1-strike) : 0;
    const hit = strike*release;
    const slump = b.state==='stagger' || b.state==='finish';
    down = damp(down,slump ? 1 : b.headDown ? .54 : 0,10,dt);
    root.position.set(b.x,b.y-1.13*(1-rise),b.z);
    root.rotation.y = b.yaw;
    crawl += dt*23;
    torso.position.set(0,.036*Math.sin(2.3*t)+b.move*.044*Math.sin(crawl*2)-.34*down,-.15*recoil);
    recoil = damp(recoil,0,13,dt);
    torso.rotation.x = .11*down-.055*recoil;
    armor.userData.u.uFlash.value.setRGB(flash,flash*.88,flash*.6);
    fire.color.setScalar(.04+.96*lit);
    fire.emissiveIntensity = (1.45+.27*Math.sin(t*5)+b.phase*.5)*lit+2*flare;
    seams.forEach((m,j)=>m.visible = j < Math.max(b.cracks || 0,b.phase===2 ? 3 : b.phase));
    // Alternate tripods. Hold each toe in world space on the stance half
    // of the step, then swing it to the new heading and settle on the floor.
    const sin = Math.sin(b.yaw), cos = Math.cos(b.yaw);
    for (let i=0;i<6;i++) {
      const side=i<3 ? 1 : -1, row=1-i%3, beat=crawl+i*Math.PI;
      const x=side*(row ? 2.56 : 3.05), z=row*1.69;
      const foot=planted[i], swing=Math.sin(beat)>0;
      toe.set(b.x+cos*x+sin*z,0,b.z+cos*z-sin*x);
      if (!b.move || b.air || foot.distanceToSquared(toe)>1.21) foot.copy(toe);
      else if (swing) foot.lerp(toe,1-Math.exp(-31*dt));
      const dx=foot.x-b.x, dz=foot.z-b.z;
      const lift=b.move*.33*Math.max(0,Math.sin(beat));
      va.set(side*1.02,.84,row*.79);
      vb.set(x*.85,1.43+.36*lift-.24*down,z*.72);
      toe.set(cos*dx-sin*dz,lift+.02,sin*dx+cos*dz);
      // Legs inherit the torso's bob and pitch. Undo both at the toe.
      toe.sub(torso.position).applyAxisAngle(axisX,-torso.rotation.x);
      segment(thighs,i,va,vb);
      segment(shins,i,vb,toe);
    }
    thighs.instanceMatrix.needsUpdate = shins.instanceMatrix.needsUpdate = true;
    claws.forEach((arm,i)=>{
      const side = i===0 ? 1 : -1, crusher = !i && id==='crusher', shear = i && id==='shear';
      arm.position.set(side*1.04,.9+.061*Math.sin(3*t+i)-down*.13,.43);
      let yaw = side*.08, pitch = -.06+side*.036*Math.sin(t*2);
      if (crusher) { yaw -= .52*hit; pitch += -1.02*wind+.2*hit; arm.position.z += .47*hit; }
      if (shear) yaw += c.side*(-.94*wind+1.04*hit);
      if (id==='clamp' || id==='skitter') yaw += side*(.74*wind-(id==='clamp' ? .94 : .35)*hit);
      const snap = ease((wake-.58-i*.13)/.065)*(1-ease((wake-.75-i*.13)/.35));
      jaws[i].rotation.y = side*(.32*snap+.19*hit-.25*wind-.24*(1-rise));
      yaw += side*(.39*(1-rise)-.32*snap);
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
    arch.v1.y *= archUp;
    arch.v2.y *= archUp;
    arch.v3.y *= archUp;
    arch.v3.z -= 2.3*(1-archUp);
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
    halo.scale.setScalar(1.73+pulse*.92+flare*1.63);
    halo.material.opacity = (1-armor.userData.u.uDis.value)*(.54*lit+pulse*.22+.44*flare);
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
