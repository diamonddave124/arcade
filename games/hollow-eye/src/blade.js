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

export function makeBlade(starMap) {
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
  const trail=new T.Mesh(new T.PlaneGeometry(1,1,1,6),light.clone());
  trail.frustumCulled=false; body.add(trail);
  const path=trail.geometry.attributes.position, v=V(), dir=V(), goal=V();
  let gait=0, dip=0, recoil=0, walked=0;
  function reset() {
    gait=dip=recoil=walked=0;
    dir.set(Math.sin(-1.32),-.34,Math.cos(-1.32)).normalize();
    blade.position.set(-1.02,3.04,.66);
    steelwork.visible=true;
    steelwork.scale.setScalar(1);
    wrist.position.setScalar(0);
    root.visible=true; trail.visible=wave.visible=line.visible=false;
    for(const m of mats) m.userData.u.uDis.value=0;
  }
  function update(dt,s,t,flash,introTime=null) {
    const b=s.b, c=b.act, id=c?.id, side=c?.side || 1;
    const low=b.headDown || b.state==='stagger' || b.state==='finish' || b.state==='dead';
    const left=c ? c.tell-c.t : 9, leap=id==='plunge', thrust=id==='thrust'||id==='step';
    const wind=c ? ease(c.t/.31)*(1-ease((.12-left)/.24)) : 0;
    const slash=c ? ease((.12-left)/.24)*(1-ease((-left-.15)/.43)) : 0;
    const drive=thrust ? ease((.2-left)/.2)*(1-ease((-left-.08)/.42)) : 0;
    const embed=(leap && b.headDown) || (b.state==='stagger' && s.bt-b.plantedAt<2.25);
    const walk=b.move || 0;
    walked=damp(walked,walk,14,dt);
    gait+=dt*walk*9;
    dip=damp(dip,low?1:0,13,dt);
    recoil=damp(recoil,0,13,dt);
    const bow=introTime===null ? 0 : 1-ease((introTime-.18)/.42);
    const coil=1-clamp(wind+slash+drive+dip);
    const rise=2.46+.05*Math.sin(t*3)-.8*dip-.27*drive-.23*wind;
    root.position.set(b.x,0,b.z); root.rotation.y=b.yaw;
    body.position.y=b.y;
    torso.position.set(.12*coil,rise,drive*.42-.12*coil-.14*recoil);
    torso.rotation.set(.09+dip*.66+drive*.32-recoil*.18,
      .32*coil+side*(wind*-.56+slash*.54)-.11*recoil,.04*side*wind+.044*coil);
    head.rotation.set(.035+.23*bow-dip*.24,-torso.rotation.y*.7,.034*Math.sin(t*2)+.07*wind);
    for(let i=0;i<tassels.length;i++) {
      const sway=Math.sin(t*3.6+i*1.4);
      tassels[i].rotation.set(-head.rotation.x+.09*sway+.17*walked,
        0,-head.rotation.z+.065*Math.cos(t*4+i)+.09*(2*i-1));
    }
    cloak.rotation.x=-.07-.21*walked-.08*Math.sin(t*3);
    // One locked attack bearing in sim space. Wind back, cut through +Z,
    // then recover. Moonfall keeps the point beneath the stones.
    const sweep=side*(slash-wind), h=leap ? Math.min(1,Math.max(0,left*4)) : 0;
    const speed=1-Math.exp(-dt*(c?35:14));
    goal.set(lerp(-1.02,sweep*.74,wind+slash),rise+.58+wind*.91+1.48*h, .66+.94*drive);
    if(thrust) goal.set(-.42,rise+.63,.39+1.34*drive);
    if(id==='draw') goal.y-=wind*.91;
    if(embed) goal.set(-.61,2.18,.97);
    blade.position.lerp(goal,speed);
    if(embed) goal.set(-.7,-.8,.39);
    else if(leap) goal.set(-.38,1.8*h-.72,1-h*1.56);
    else if(thrust) goal.set(.13,-.08,1);
    else {
      const angle=lerp(-1.32,1.98*sweep,clamp(wind+slash));
      goal.set(Math.sin(angle),-.34+wind*(id==='draw'?.14:.78)+slash*.24,Math.cos(angle));
    }
    dir.lerp(goal.normalize(),speed).normalize();
    // Draw from the same socket held by the off hand. Reveal steel at
    // the guard as it leaves the sheath, then sweep into the idle pose.
    if(introTime!==null) {
      const pull=ease((introTime-.42)/.39), cut=ease((introTime-.72)/.42);
      axis.copy(sheathAxis).applyQuaternion(torso.quaternion);
      v.copy(mouth).applyQuaternion(torso.quaternion).add(torso.position)
        .addScaledVector(axis,-.22-1.19*pull);
      blade.position.set(-1.02,rise+.58,.66).lerp(v,1-cut);
      const angle=lerp(Math.atan2(axis.x,axis.z),-1.32,cut);
      const pitch=lerp(Math.asin(axis.y),Math.atan(-.34),cut)+.43*Math.sin(cut*Math.PI);
      dir.set(Math.sin(angle),Math.tan(pitch),Math.cos(angle)).normalize();
      steelwork.visible=pull>0;
      steelwork.scale.set(1,.303*pull+.697*cut,.303*pull+.697*cut);
    }
    // Add the impulse after smoothing so hitstop shows it immediately.
    wrist.position.set(-.09*recoil,.17*recoil,-.28*recoil);
    blade.quaternion.setFromUnitVectors(up,v.copy(dir).addScaledVector(up,.31*recoil).normalize());
    // Six samples of the true sword arc, cleared between swings.
    const cutting=c && left<.12 && left>-.26 && !s.slowT;
    const fresh=!trail.visible;
    trail.visible=!!cutting && !s.over;
    if(trail.visible) {
      if(!fresh) path.array.copyWithin(6,0,path.array.length-6);
      for(let i=0;i<2;i++) {
        v.set(0,i?4.1:1.5,i?.46:.07).applyQuaternion(blade.quaternion).add(blade.position).add(wrist.position);
        for(let j=i;j<(fresh?14:2);j+=2) path.setXYZ(j,v.x,v.y,v.z);
      }
      path.needsUpdate=true;
      trail.material.opacity=.26*ease((left+.26)/.19);
    }
    for(const {sign,thigh,shin,foot,shade,sleeve,bracer} of limbs) {
      const step=sign*Math.sin(gait)*walked, lift=Math.max(0,sign*Math.cos(gait))*walked;
      const z=-sign*(.55+.38*drive)+step*.51, y=.26*lift+b.y*(sign===1?.19:.06);
      foot.position.set(sign*(.48+dip*.14)+(sign>0?.13:0),y,z);
      foot.rotation.set(lift*.22,sign<0?-.18:.89,0);
      shade.position.set(foot.position.x+.16*Math.sin(foot.rotation.y),.021,z+.13);
      shade.rotation.z=foot.rotation.y;
      shade.material.opacity=(1-clamp(mat.userData.u.uDis.value*2))/(1+5*y+b.y*2);
      hip.set(sign*.26,0,0).applyQuaternion(torso.quaternion).add(torso.position);
      ankle.copy(foot.position); ankle.y+=.36;
      const bend=Math.sqrt(Math.max(.02,1.46-hip.distanceToSquared(ankle)*.25));
      knee.lerpVectors(hip,ankle,.5);
      knee.x+=sign*bend*.48; knee.z+=bend*.87;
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
    line.visible=active && id==='step' && c.distance!==undefined;
    if(line.visible) {
      line.scale.y=c.distance+5;
      line.position.set(0,.04,line.scale.y/2);
    }
    wave.visible=id==='ink' && c.stage===2 && !c.done && !s.over;
    if(wave.visible) wave.position.set(0,1.16,c.travel-3.23);
    aura.visible=tell.visible=!!active;
    if(active){
      const glint=clamp(1-Math.abs(left-.23)*8);
      tell.material.color.set(id==='draw'||leap?0xff3427:0xfffee9);
      tell.scale.setScalar(.5+glint*2.8);
      aura.material.color.copy(tell.material.color);
      aura.scale.setScalar(1.6+glint*2.1);
    }
    for(const m of mats) m.userData.u.uFlash.value.setRGB(flash,flash,flash+(low?.18:0));
  }
  return {root,torso,target,tell,mats,reset,update,react(k){recoil=Math.min(1.5,recoil+k);}};
}
