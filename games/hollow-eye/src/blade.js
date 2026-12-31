import { snap, bladeMoves } from './duel.js';
import { THREE as T, V, patch, canvasTex, glowTex, ease, damp, clamp, lerp } from './gfx.js';

const ink = 0x101226, steel = 0x354760, jade = 0x6dacae, pearl = 0xd9fff5, cord = 0xb32843;
const box = (w,h,d) => new T.BoxGeometry(w,h,d);
const tube = (a,b,h,n=8) => new T.CylinderGeometry(a,b,h,n);
const ball = (x,y,z) => new T.SphereGeometry(1,8,5).scale(x,y,z);

// Bake the plates, welts and trim into one draw per moving joint.
export function batch(parent, material, build) {
  const xyz = [], rgb = [], col = new T.Color();
  build((geometry, color, x=0, y=0, z=0) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const p = g.attributes.position;
    col.set(color);
    for (let i=0; i<p.count; i++) {
      xyz.push(x+p.getX(i), y+p.getY(i), z+p.getZ(i));
      rgb.push(col.r,col.g,col.b);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  const m = new T.Mesh(g,material);
  parent.add(m);
  return m;
}

function maskMap() {
  return canvasTex(128,112,g => {
    g.fillStyle='#f8edd4'; g.fillRect(0,0,128,112);
    function line(color,w,...points) {
      g.strokeStyle=color; g.lineWidth=w; g.beginPath();
      for(const [x,y] of points) g.lineTo(x,y);
      g.stroke();
    }
    for(const x of [0,128]) {
      const d=x? -1:1;
      line('#811f34',5,[x+15*d,42],[x+35*d,62],[x+26*d,93]);
      line('#0d0d22',19,[x+9*d,30],[x+39*d,41],[x+55*d,40]);
      line('#69e4db',5,[x+33*d,39],[x+40*d,40]);
    }
    const shadow=g.createLinearGradient(0,5,0,60);
    shadow.addColorStop(0,'#100e21ee'); shadow.addColorStop(1,'#100e2100');
    g.fillStyle=shadow; g.fillRect(0,0,128,60);
    line('#252131',4,[74,0],[66,21],[78,37],[69,46],[75,63],[63,80],[67,112]);
    line('#383039',2,[75,63],[94,70],[97,86],[112,97]);
    line('#413941',3,[3,68],[25,73],[34,82],[30,109]);
  });
}

// Local +Y runs from the wrapped grip to the point. The back bows away
// from the honed edge and the final section tapers to a single vertex.
function bladeStrip(inner,outer,thickness=0) {
  const g = new T.PlaneGeometry(1,1,1,20), p=g.attributes.position;
  for(let i=0;i<p.count;i++) {
    const t=p.getY(i)+.5;
    const width=(i%2?outer:inner)*Math.min(1,6*(1-t));
    const bevel=thickness*(1-i%2)*Math.min(1,6*(1-t));
    p.setXYZ(i,width*.68-bevel*.74,3.93*t,.46*t*t+width*.74+bevel*.68);
  }
  return g;
}

export function makeBlade(starMap, fx) {
  const root = new T.Group(), body = new T.Group();
  root.name='Veiled Blade'; root.add(body);
  const coat = m => patch(m,{rim:0x29405e, rimPow:3.4, dissolve:true, edge:0xa0fff8});
  const mat = coat(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const porcelain = coat(new T.MeshLambertMaterial({map:maskMap(),emissive:0x4c423d}));
  const edge = coat(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x91dfdb}));
  const lacquer=patch(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),
    {rim:0x101323,rimPow:4,dissolve:true,edge:0xa0fff8});
  const mats=[mat,porcelain,edge,lacquer];
  const part = (parent,build,m=mat) => {
    const mesh=batch(parent,m,build); mesh.castShadow=true; return mesh;
  };
  const mouth=V(.64,.09,.5), sheathAxis=V(.42,-.32,-.85).normalize();
  const torso=part(body,add=>{
    add(tube(.61,.31,1.27).scale(1,1,.68),ink,0,.66);
    add(tube(.36,.67,.72).scale(1,1,.7),ink,0,-.28);
    for(let j=0;j<5;j++) {
      const r=.39+.057*j;
      add(tube(r-.04,r,.21).scale(1,1,.67),j%2?steel:0x25354b,0,.21+.2*j);
      add(tube(r,r,.021).scale(1,1,.67),jade,0,.12+.2*j);
    }
    add(tube(.425,.43,.23).scale(1,1,.83),cord,0,.04);
    add(box(.19,.19,.1).rotateZ(.78),pearl,0,.04,.34);
    for(const sign of [-1,1]) {
      add(box(.145,1.04,.11).rotateX(.14).rotateZ(-sign*.5),ink,sign*.2,.79,.33);
      add(box(.028,1.04,.12).rotateX(.14).rotateZ(-sign*.5),jade,sign*.28,.79,.33);
      for(let j=0;j<3;j++) add(box(.39,.165,.66).rotateZ(-sign*.29),j===1?steel:ink,sign*(.65+.085*j),1.28-.135*j);
    }
    add(tube(.41,.59,.34).rotateZ(.1),0x711f3d,0,1.35);
    add(tube(.43,.48,.12).rotateZ(-.14),cord,0,1.46);

    // The sheath and the resting hand use the same hip-local anchor.
    const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),sheathAxis);
    const fit=(g,c,d)=>add(g.translate(0,d,0).applyQuaternion(q),c,mouth.x,mouth.y,mouth.z);
    fit(tube(.076,.124,4),ink,2);
    fit(tube(.13,.135,.12),0xcfad6d,.06);
    fit(tube(.127,.129,.24),cord,.42);
    fit(tube(.085,.09,.15),steel,3.96);
  });
  const head=part(torso,add=>{
    add(ball(.38,.49,.37),ink);
    add(tube(.4,.35,.28),ink,0,-.44);
    add(tube(.41,.44,.15),0x8f192d,0,-.49);

    // Lacquered ribs, a bound lip and a nearly black underside.
    const lathe=(profile,color)=>add(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),32),color);
    lathe([[0,1.01],[.16,.99],[.57,.73],[1.55,.18],[1.74,.11]],0x241c29);
    lathe([[1.74,.11],[1.76,.055],[1.69,.04]],0x88694a);
    lathe([[1.69,.04],[.34,.46]],0x050410);
    lathe([[.29,.918],[.42,.837]],0x841f32);
    add(tube(.11,.19,.105),steel,0,1.015);
    for(let i=0;i<16;i++)
      add(box(.021,.024,1.6).rotateX(.525).translate(0,.54,.93).rotateY(i*Math.PI/8),0x463339);
  },lacquer);
  head.position.y=1.86;
  const tassels=[-1,1].map(sign=>{
    const knot=part(head,add=>{
      add(tube(.021,.023,.54,5),cord,0,-.26);
      add(tube(.053,.094,.38,6),0xd32339,0,-.74);
      add(tube(.067,.054,.105,6),0xe5c38a,0,-.51);
    });
    knot.position.set(sign*1.69,.08,.34);
    return knot;
  });
  const face=new T.PlaneGeometry(.78,.65,10,4), fp=face.attributes.position;
  for(let i=0;i<fp.count;i++){
    const x=fp.getX(i), y=fp.getY(i);
    fp.setXYZ(i,x*(.85+y*.69),y-.09+Math.abs(x)*.31,.48-x*x*1.65-Math.abs(y)*.19);
  }
  face.computeVertexNormals();
  const target=new T.Mesh(face,porcelain); head.add(target);
  const wrist=new T.Group();
  body.add(wrist);
  const blade=part(wrist,add=>{
    add(tube(.067,.073,1.05),ink,0,-.22);
    for(let j=0;j<7;j++) add(tube(.078,.078,.038).rotateZ(.16),jade,0,-.66+j*.12);
    add(tube(.25,.25,.07),0xbca465,0,.2);
    add(ball(.2,.2,.2),ink);
  });
  const steelwork=new T.Group();
  blade.add(steelwork);
  steelwork.position.y=.22;
  part(steelwork,add=>add(bladeStrip(-.118,.04),steel));
  part(steelwork,add=>{
    add(bladeStrip(.04,.153,.047),pearl);
    add(bladeStrip(.04,.153,-.047),pearl);
  },edge);

  // Each leg solves from hip to ankle. Batch the sabatons with the
  // boot so the moving tassels can use the former toe joints' draw calls.
  const shadowMap=glowTex(), up=V(0,1,0), axis=V(), knee=V(), hip=V(), ankle=V(), elbow=V(), shoulder=V(), palm=V();
  function span(m,a,b) {
    axis.subVectors(b,a);
    m.position.copy(a); m.scale.y=axis.length();
    m.quaternion.setFromUnitVectors(up,axis.normalize());
  }
  const limbs=[-1,1].map(sign=>{
    const thigh=part(body,add=>add(tube(.19,.29,1.12),ink,0,.49));
    const shin=part(body,add=>{
      add(tube(.134,.202,1.06),ink,0,.5);
      add(tube(.142,.218,.78,6).scale(1,1,.8),steel,0,.48,-.055);
      add(tube(.214,.22,.048),jade,0,.13,-.025);
      add(ball(.215,.19,.206),0x24334e,0,0,-.05);
      add(box(.035,.68,.052).rotateX(.08),jade,0,.49,-.2);
    });
    const foot=part(body,add=>{
      add(tube(.17,.185,.09).scale(1,1,2.26),ink,0,.045,.18);
      add(tube(.15,.17,.24).scale(1,1,1.34),ink,0,.211,.02);
      add(tube(.17,.17,.068),steel,0,.34);
      for(let j=0;j<3;j++)
        add(tube(.128,.185,.117,6).scale(1,1,1.14).rotateX(.27),
          j===1?0x536a78:steel,0,.214-.043*j,.148+.132*j);
    });
    const shade = new T.Mesh(new T.PlaneGeometry(1.8,2.4),new T.MeshBasicMaterial({color:0x01030c,map:shadowMap,transparent:true,depthWrite:false}));
    shade.rotation.x=-Math.PI/2; root.add(shade);
    const sleeve=part(body,add=>add(tube(.186,.245,1.13),ink,0,.5));
    const bracer=part(body,add=>{
      add(tube(.135,.206,1.1),steel,0,.49);
      add(tube(.204,.21,.08),jade,0,.74);
      add(ball(.18,.21,.18),ink,0,1);
    });
    return {sign,thigh,shin,foot,shade,sleeve,bracer};
  });

  const cloak=part(torso,add=>{
    // Join four-sided rings and cap both ends. Even an edge-on fold
    // has thickness, and all the folds share one opaque draw.
    function strip(color,point) {
      const pos=[], indices=[0,1,2,0,2,3];
      for(let j=0;j<=6;j++){
        for(let k=0;k<4;k++){
          pos.push(...point(j/6,k===1||k===2?1:-1,k<2?0:1));
          if(j) {
            const l=(j-1)*4+k, n=(j-1)*4+(k+1)%4;
            indices.push(l,l+4,n,n,l+4,n+4);
          }
        }
      }
      indices.push(24,26,25,24,27,26);
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setIndex(indices);
      add(g,color);
    }
    // Overlap through the upper folds, separate into uneven torn points.
    for(let i=0;i<17;i++){
      const a=(i-8)*.158, h=2.69+.4*Math.cos(i*7.9)+.21*Math.sin(i*3.4);
      strip([0x0d1020,0x17182c,0x101226][i%3],(f,side,back)=>{
        const w=.152*(1-.86*ease((f-.72)/.28));
        const flare=f*(1.55-.55*f);
        const angle=a+side*w+f*.05*Math.sin(i);
        const r=.065*Math.sin(i*2.4+f*3)+back*.12;
        return [(.65+flare+r)*Math.sin(angle),1.36-h*f,
          -(.42+1.12*f*f+r)*Math.cos(angle)-.22*flare];
      });
    }
    for(const sign of [-1,1]) {
      strip(0x352037,(f,side,back)=>[
        sign*(.25+1.65*f+.22*Math.sin(f*5)+back*.084),
        1.35-.62*f+.24*Math.sin(f*7+sign)*f+side*(.14-.105*f),
        -.27-2.35*f]);
    }
  },lacquer);
  const tell=new T.Sprite(new T.SpriteMaterial({map:starMap,transparent:true,depthWrite:false,depthTest:false}));
  tell.position.y=.32; blade.add(tell); tell.renderOrder=25;
  const aura=new T.Sprite(new T.SpriteMaterial({map:shadowMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  aura.position.y=.24; blade.add(aura);
  const light = new T.MeshBasicMaterial({color:0xaffff8,transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false});
  const line=new T.Mesh(new T.PlaneGeometry(.13,1),light);
  line.rotation.x=-Math.PI/2; root.add(line);
  const waveGeo=new T.RingGeometry(3.03,3.45,32,1,.7,Math.PI-1.4);
  const wave=new T.Mesh(waveGeo,light);
  wave.rotation.x=Math.PI/2; root.add(wave);
  const segments=27, history=Array.from({length:13},()=>V());
  const arc=new T.CatmullRomCurve3(history);
  const collar=V(0,1.36,-.42);
  const inverse=new T.Quaternion(), geo=new T.BufferGeometry(), indices=[], colors=[];
  const path=new T.BufferAttribute(new Float32Array((segments+1)*18),3);
  for(let layer=0;layer<3;layer++) for(let j=0;j<=segments;j++){
    const i=2*(layer*(segments+1)+j), k=1-j/segments;
    if(j) indices.push(i-2,i-1,i,i,i-1,i+1);
    if(!layer) colors.push(.1*k,1.18*k,1.32*k,0,.06*k,.14*k);
    else for(let n=0;n<2;n++) colors.push(1.6*k,2*k,2*k);
  }
  geo.setIndex(indices);
  geo.setAttribute('position',path);
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  // Swap the tint only on a phase change. The fine edges stay silver.
  const ocean = geo.attributes.color.array.slice(), blood = ocean.slice();
  for(let i=0;i<(segments+1)*6;i+=3) {
    blood[i]=ocean[i+2]*1.35; blood[i+1]=ocean[i+1]*.04; blood[i+2]=ocean[i+2]*.12;
  }
  let crimson=false;
  const trail=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  trail.material.forceSinglePass=true;
  trail.frustumCulled=false; root.add(trail);
  const v=V(), dir=V(), goal=V();
  let gait=0, dip=0, recoil=0, walked=0, lateral=0, lastSwing, lastTime;
  function reset() {
    gait=dip=recoil=walked=lateral=0; lastSwing=null;
    dir.set(Math.sin(-1.32),-.39,Math.cos(-1.32)).normalize();
    blade.position.set(-.92,2.74,.53);
    steelwork.visible=true;
    steelwork.scale.setScalar(1);
    wrist.position.setScalar(0);
    root.visible=body.visible=true; trail.visible=wave.visible=line.visible=false;
    for(const m of mats) m.userData.u.uDis.value=0;
  }
  function update(dt,s,t,flash,introTime=null) {
    const b=s.b, c=b.act, id=c?.id, side=c?.side || 1;
    const low=b.headDown || b.state==='stagger' || b.state==='finish' || b.state==='dead';
    const left=c ? c.tell-c.t : 9, vault=id==='vault', leap=id==='plunge'||vault;
    const iai=id==='iai', stab=id==='thrust'||id==='feint', thrust=stab||id==='step';
    const overhead=id==='cleave'||leap, rising=id==='rise', sweepLow=id==='low';
    const draw=id==='draw'||iai, reverse=id==='reverse';
    if(crimson!==(b.phase===2)) {
      crimson=b.phase===2;
      geo.attributes.color.array.set(crimson ? blood : ocean);
      geo.attributes.color.needsUpdate=true;
      light.color.set(crimson ? 0xff5970 : 0xaffff8);
      edge.emissive.set(crimson ? 0xffa6b5 : 0x91dfdb);
    }
    body.visible=!c?.hidden;
    // Hold the coil until four frames before contact. The edge crosses
    // centre at impact, travels past it, then settles before the next link.
    const snapK=snap(left), block=c?.counter ? 1-ease((c.t-.075)/.12) : 0;
    const load=c ? ease(c.t/(c.counter ? .23 : .32)) : 0;
    const wind=load*(1-snapK), settle=ease((-left-.095)/(c?.last ? .43 : .19));
    const follow=ease(-left/.105), slash=snapK*(1-settle);
    const drive=thrust ? slash : 0;
    const air=leap ? clamp(b.y/(vault?1.86:4.2)) : 0;
    const crouch=leap ? ease(c.t/.2)*(1-ease((c.t/c.tell-.21)/.12)) : 0;
    const embed=(leap && b.headDown) || (b.state==='stagger' && s.bt-b.plantedAt<2.25);
    const walk=b.move || 0, strafe=c ? 0 : (b.strafe||0);
    walked=damp(walked,walk,14,dt);
    lateral=damp(lateral,strafe/2.2,11,dt);
    const oldGait=gait;
    gait+=dt*walk*(c ? 8.5 : 5.25);
    dip=damp(dip,low?1:0,13,dt);
    recoil=damp(recoil,0,13,dt);
    const bow=introTime===null ? 0 : 1-ease((introTime-.18)/.42);
    const coil=1-clamp(wind+slash+dip+block);
    const hand=iai ? -1 : side;
    const twist=hand*((.78+.78*follow)*slash-wind*1.17)*(overhead?.39:stab?.61:1);
    const sink=wind*(iai?.79:stab||sweepLow||rising?.58:draw?.42:.24);
    const commit=slash*(rising ? .58-.35*follow : overhead ? .59+.24*follow : .59);
    const rise=2.46+.036*Math.sin(t*2.2)-.8*dip-.72*crouch
      -sink-commit-.12*drive-.043*walked*Math.cos(2*gait);
    root.position.set(b.x,0,b.z); root.rotation.y=b.yaw;
    body.position.y=b.y;
    body.rotation.y=id==='plunge' ? side*Math.PI*2*ease((c.t/c.tell-.24)/.59) : 0;
    body.rotation.z=vault ? side*.52*air : 0;
    // Load over the trailing heel, drive the belt forward, then drop
    // the sword shoulder as the edge passes through the target.
    torso.position.set(.19*wind-.24*slash,rise,.63*slash+.14*drive-.31*wind-.14*recoil);
    torso.rotation.set(.07+dip*.66+.36*crouch+commit*.69+.15*drive+sink*.4-recoil*.18,
      .23*coil+twist-.11*recoil,.16*twist+.25*commit-.065*lateral);
    head.rotation.set(.035+.23*bow-dip*.24+.13*wind,-torso.rotation.y*.72,.034*Math.sin(t*2)-.09*twist);
    for(let i=0;i<tassels.length;i++) {
      const sway=Math.sin(t*3.6+i*1.4);
      tassels[i].rotation.set(-head.rotation.x+.09*sway+.09*walked+.38*air,
        0,-head.rotation.z+.065*Math.cos(t*4+i)+.09*(2*i-1)-.1*lateral-.16*twist);
    }
    cloak.rotation.set(.07+.08*walked+.04*Math.sin(t*2.5)+.67*air+.24*slash,
      -.24*twist+.1*lateral,.06*lateral);
    cloak.position.copy(collar).sub(v.copy(collar).applyQuaternion(cloak.quaternion));
    // Hitstop reduces dt on the contact frame. Sample the authored strike
    // directly so steel is already on target when the freeze begins.
    const speed=block===1 || slash ? 1 : 1-Math.exp(-dt*(c?30:14));
    const sweep=hand*(follow*slash-wind);
    const plane=iai ? -.09 : rising ? .84*sweep*hand : sweepLow ? -.46 : -.21-.59*sweep*hand;
    goal.set(-.92*coil+sweep*1.12,rise+.28+wind*(draw?-.21:rising||sweepLow?-.04:1.12)
      +slash*(iai?.14:rising?.99*follow:sweepLow?-.12:.42-.55*follow), .53+1.17*slash);
    if(stab) goal.set(-.47,rise+.49,.24+2.02*drive);
    if(overhead) goal.set(-.22,rise+.58+1.62*wind-.51*follow*slash,.46+1.27*slash);
    if(embed) goal.set(-.61,2.18,.97);
    goal.lerp(v.set(-.79,2.84,1.19),block);
    blade.position.lerp(goal,speed);
    if(embed) goal.set(-.7,-.8,.39);
    else if(overhead) {
      const pitch=2.14*wind-(.38+.76*follow)*slash;
      goal.set(-.16*side,Math.sin(pitch),Math.cos(pitch));
    } else if(stab) goal.set(.09,-.12,1);
    else {
      const rest=hand>0 && left<0 ? 2*Math.PI-1.32 : -1.32;
      const angle=rest*coil+(draw||reverse?2.58:2.05)*sweep;
      goal.set(Math.sin(angle),-.39*coil+plane*(1-coil),Math.cos(angle));
    }
    goal.normalize().lerp(v.set(.81,.56,.16),block);
    dir.lerp(goal.normalize(),speed).normalize();
    // Meet the sheath mouth with the guard during Iai's low hold.
    if(iai && wind>0) {
      axis.copy(sheathAxis).applyQuaternion(torso.quaternion);
      v.copy(mouth).applyQuaternion(torso.quaternion).add(torso.position).addScaledVector(axis,-.22);
      blade.position.lerp(v,wind);
      dir.lerp(axis,wind).normalize();
    }
    steelwork.visible=!iai || wind<1;
    steelwork.scale.set(1,iai ? 1-wind : 1,iai ? 1-wind : 1);
    // Draw from the same socket held by the off hand. Reveal steel at
    // the guard as it leaves the sheath, then sweep into the idle pose.
    if(introTime!==null) {
      const pull=ease((introTime-.42)/.39), cut=ease((introTime-.72)/.42);
      axis.copy(sheathAxis).applyQuaternion(torso.quaternion);
      v.copy(mouth).applyQuaternion(torso.quaternion).add(torso.position)
        .addScaledVector(axis,-.22-1.19*pull);
      blade.position.set(-.92,rise+.28,.53).lerp(v,1-cut);
      const angle=lerp(Math.atan2(axis.x,axis.z),-1.32,cut);
      const pitch=lerp(Math.asin(axis.y),Math.atan(-.39),cut)+.43*Math.sin(cut*Math.PI);
      dir.set(Math.sin(angle),Math.tan(pitch),Math.cos(angle)).normalize();
      steelwork.visible=pull>0;
      steelwork.scale.set(1,.303*pull+.697*cut,.303*pull+.697*cut);
    }
    // Add the impulse after smoothing so hitstop shows it immediately.
    wrist.position.set(-.09*recoil,.17*recoil,-.28*recoil);
    blade.quaternion.setFromUnitVectors(up,v.copy(dir).addScaledVector(up,.31*recoil).normalize());
    // Store samples in world space so a dash or spin leaves the edge behind.
    // Write three tapered strips into a single persistent vertex buffer.
    const cutting=c && left<(leap?c.tell*.7:iai?.15:.1) && left>-.27 && !s.over;
    trail.visible=!!cutting;
    if(cutting) {
      const fresh=lastSwing!==c;
      if(fresh || lastTime!==c.t) {
        for(let i=history.length-1;i>0;i--) history[i].copy(history[i-1]);
        v.set(0,.22+3.88*steelwork.scale.y,.46*steelwork.scale.z).applyQuaternion(blade.quaternion).add(blade.position).add(wrist.position);
        v.applyQuaternion(body.quaternion).add(body.position).applyQuaternion(root.quaternion).add(root.position);
        history[0].copy(v);
        if(fresh) for(const point of history) point.copy(v);
        lastTime=c.t; lastSwing=c;
      }
      inverse.copy(root.quaternion).invert();
      for(let j=0;j<=segments;j++) {
        const u=j/segments, taper=Math.sin(Math.PI*u)**.55;
        arc.getPoint(u,v).sub(root.position).applyQuaternion(inverse);
        for(let layer=0;layer<3;layer++) for(let edge=0;edge<2;edge++) {
          const i=(layer*(segments+1)+j)*2+edge;
          if(stab) {
            const width=(edge-.5)*taper*(layer===0?.92:.135);
            const z=6.15-u*(4.9+c.distance);
            path.setXYZ(i,-.47+.09*(z-2)+width,2.19-.12*(z-2)+(layer-1)*.22*taper,z);
          } else {
            const r=1-(layer===0?.53*edge:layer===1?.059*edge:.21+.03*edge)*taper;
            path.setXYZ(i,v.x*r,Math.max(.07,v.y+(2.3+b.y-v.y)*(1-r)),v.z*r);
          }
        }
      }
      path.needsUpdate=true;
      trail.material.opacity=(fx.reduced?.49:1)*ease((left+.27)/.19)*(stab||iai ? snapK : leap ? .83 : 1);
    }
    for(const {sign,thigh,shin,foot,shade,sleeve,bracer} of limbs) {
      const step=sign*Math.sin(gait)*walked, lift=Math.max(0,sign*Math.cos(gait))*walked;
      const z=-sign*(.3+.39*wind+.69*slash+.16*drive)+step*.52;
      const y=.16*lift+b.y*(sign===1?.19:.06)+air*(sign<0?.46:.05);
      foot.position.set(sign*(.32+dip*.12+.14*slash)+step*lateral*.31,y,z);
      if(walk && sign*Math.cos(oldGait)>0 && sign*Math.cos(gait)<=0 && !b.y && s.running) {
        v.copy(foot.position).applyQuaternion(root.quaternion).add(root.position);
        v.y=.046;
        fx.shock(v,.85,0x71b5bd,.32,null,.65);
      }
      foot.rotation.set(lift*.15,sign*(.07+.19*wind+.23*slash),0);
      shade.position.set(foot.position.x+.16*Math.sin(foot.rotation.y),.021,z+.13);
      shade.rotation.z=foot.rotation.y;
      shade.visible=body.visible;
      shade.material.opacity=(1-clamp(mat.userData.u.uDis.value*2))/(1+5*y+b.y*2);
      // Keep the pelvis quieter than the shoulders. Bend the knee
      // perpendicular to the hip-ankle line in the sagittal plane.
      hip.set(sign*.29*Math.cos(.46*twist),0,-sign*.29*Math.sin(.46*twist)).add(torso.position);
      ankle.copy(foot.position); ankle.y+=.36;
      const bend=Math.sqrt(Math.max(.02,1.46-hip.distanceToSquared(ankle)*.25));
      knee.lerpVectors(hip,ankle,.5);
      axis.set(0,ankle.z-hip.z,hip.y-ankle.y).normalize();
      knee.addScaledVector(axis,bend);
      span(thigh,hip,knee); span(shin,knee,ankle);
      shoulder.set(sign*.64,1.16,0).applyQuaternion(torso.quaternion).add(torso.position);
      if(sign<0) palm.copy(blade.position).add(wrist.position);
      else palm.copy(mouth).addScaledVector(sheathAxis,.19).applyQuaternion(torso.quaternion).add(torso.position);
      elbow.lerpVectors(shoulder,palm,.52);
      elbow.x+=sign*(sign>0?.26:.36);
      elbow.z-=sign>0?.42:.28;
      elbow.y-=sign>0?.21:.27;
      span(sleeve,shoulder,elbow); span(bracer,elbow,palm);
    }
    const active=!!c && left>0 && !s.over;
    line.visible=active && (id==='step'||iai||id==='feint' && c.locked) && c.distance!==undefined;
    if(line.visible) {
      const traveled=(b.x-c.x)*c.dx+(b.z-c.z)*c.dz;
      line.scale.y=c.distance+(iai?1:5)-traveled;
      line.position.set(0,.04,line.scale.y/2);
    }
    wave.visible=id==='ink' && c.stage===2 && !c.done && !s.over;
    if(wave.visible) wave.position.set(0,1.16,c.travel-3.23);
    const release=introTime===null ? -1 : introTime-.43;
    const glimmer=release>=0 && release<.16;
    aura.visible=tell.visible=!!active || glimmer;
    if(glimmer) {
      tell.material.color.set(0xe5ffff); aura.material.color.set(0x7ddcea);
      tell.scale.setScalar(1.6*(1-release/.16)); aura.scale.setScalar(tell.scale.x*1.3);
    }
    if(active){
      const glint=Math.max(clamp(1-Math.abs(left-.23)*8),iai ? clamp(1-Math.abs(c.t-.34)*10) : 0);
      tell.material.color.set(bladeMoves[id].parry?0xfffee9:0xff3427);
      tell.scale.setScalar(.5+glint*2.8);
      aura.material.color.copy(tell.material.color);
      aura.scale.setScalar(1.6+glint*2.1);
    }
    for(const m of mats) m.userData.u.uFlash.value.setRGB(flash,flash,flash+(low?.18:0));
  }
  return {root,torso,target,tell,mats,reset,update,react(k){recoil=Math.min(1.5,recoil+k);}};
}
