import { THREE as T, V, patch, canvasTex, glowTex, ease, damp, clamp, lerp } from './gfx.js';

const ink = 0x101226, steel = 0x354760, jade = 0x6dacae, pearl = 0xd9fff5, cord = 0xb32843;
const box = (w,h,d) => new T.BoxGeometry(w,h,d);
const tube = (a,b,h,n=10) => new T.CylinderGeometry(a,b,h,n);
const ball = (x,y,z) => new T.SphereGeometry(1,10,7).scale(x,y,z);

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
    p.setXYZ(i,width*.68-bevel*.74,.22+3.93*t,.46*t*t+width*.74+bevel*.68);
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
  const mats=[mat,porcelain,edge];
  const part = (parent,build,m=mat) => {
    const mesh=batch(parent,m,build); mesh.castShadow=true; return mesh;
  };
  const torso=part(body,add=>{
    add(tube(.73,.41,1.29).scale(1,1,.68),ink,0,.67);
    add(tube(.42,.91,.8).scale(1,1,.72),ink,0,-.29);
    for(let j=0;j<5;j++) {
      const r=.51+.042*j;
      add(tube(r-.07,r,.21).scale(1,1,.72),j%2?steel:0x25354b,0,.21+.2*j);
      add(tube(r,r,.021).scale(1,1,.72),jade,0,.12+.2*j);
    }
    add(tube(.55,.54,.25).scale(1,1,.83),cord,0,.04);
    add(box(.24,.24,.1).rotateZ(.78),pearl,0,.04,.43);
    for(const sign of [-1,1]) {
      add(box(.16,1.01,.12).rotateZ(-sign*.55),ink,sign*.22,.79,.39);
      add(box(.033,1.04,.14).rotateZ(-sign*.55),jade,sign*.31,.79,.39);
      for(let j=0;j<3;j++) add(box(.45,.19,.79).rotateZ(-sign*.25),j===1?steel:ink,sign*(.71+.08*j),1.31-.14*j);
    }
    add(tube(.47,.68,.36).rotateZ(.1),0x711f3d,0,1.36);
    add(tube(.48,.53,.12).rotateZ(-.14),cord,0,1.48);
  });
  const head=part(torso,add=>{
    add(ball(.4,.53,.39),ink);
    add(tube(.44,.37,.28),ink,0,-.44);
    add(tube(.44,.47,.15),0x8f192d,0,-.5);
    add(tube(.35,.42,.24),ink,0,.34);
    const profile=[[0,.78],[.23,.78],[.47,.61],[1.13,.33],[1.68,.21],[1.79,.26],[1.78,.17],[1.1,.2],[.36,.42]];
    add(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),32),0x111324);
    add(tube(1.79,1.78,.035,32),jade,0,.2);
    add(tube(.65,.75,.052,32),0x94253a,0,.55);
    add(tube(.13,.21,.14),steel,0,.82);
    for(const side of [-1,1]) {
      add(box(.035,.78,.04),cord,side*1.23,-.16);
      add(tube(.043,.095,.33),cord,side*1.23,-.67);
      add(ball(.07,.07,.07),pearl,side*1.23,-.49);
    }
  });
  head.position.y=1.91;
  const face=new T.PlaneGeometry(.78,.65,10,4), fp=face.attributes.position;
  for(let i=0;i<fp.count;i++){
    const x=fp.getX(i), y=fp.getY(i);
    fp.setXYZ(i,x*(.85+y*.69),y-.09+Math.abs(x)*.31,.48-x*x*1.65-Math.abs(y)*.19);
  }
  face.computeVertexNormals();
  const target=new T.Mesh(face,porcelain); head.add(target);
  const blade=part(body,add=>{
    add(tube(.067,.073,1.05),ink,0,-.22);
    for(let j=0;j<7;j++) add(tube(.078,.078,.038).rotateZ(.16),jade,0,-.66+j*.12);
    add(tube(.25,.25,.07),0xbca465,0,.2);
    add(bladeStrip(-.118,.04),steel);
    add(ball(.2,.2,.2),ink);
  });
  part(blade,add=>{
    add(bladeStrip(.04,.153,.047),pearl);
    add(bladeStrip(.04,.153,-.047),pearl);
  },edge);

  // Each leg solves from hip to ankle. The whole boot follows the planted
  // sole, with a separate toe plate flexing off the ground on the swing.
  const shadowMap=glowTex(), up=V(0,1,0), axis=V(), knee=V(), hip=V(), ankle=V(), elbow=V(), shoulder=V(), palm=V();
  function span(m,a,b) {
    axis.subVectors(b,a);
    m.position.copy(a); m.scale.y=axis.length();
    m.quaternion.setFromUnitVectors(up,axis.normalize());
  }
  const limbs=[-1,1].map(sign=>{
    const thigh=part(body,add=>add(tube(.245,.38,1.15),ink,0,.49));
    const shin=part(body,add=>{
      add(tube(.18,.25,1.12),steel,0,.5);
      for(let j=0;j<4;j++) add(tube(.225-j*.01,.24-j*.01,.065),j===0?jade:ink,0,.17+j*.19);
      add(ball(.275,.24,.265),0x24334e);
      add(box(.085,.66,.09),jade,0,.5,-.195);
    });
    const foot=part(body,add=>{
      add(box(.47,.13,.69),ink,0,.065,.07);
      add(box(.46,.09,.7),jade,0,.14,.07);
      add(ball(.244,.2,.36),steel,0,.247,.06);
      add(tube(.222,.24,.32),ink,0,.39);
      add(tube(.242,.248,.09),jade,0,.47);
    });
    const toe=part(foot,add=>{
      add(box(.46,.14,.37),ink,0,.07,.12);
      add(ball(.236,.139,.25),steel,0,.171,.095);
      add(box(.45,.042,.088),jade,0,.29,.1);
    });
    toe.position.z=.32;
    const shade = new T.Mesh(new T.PlaneGeometry(1.8,2.4),new T.MeshBasicMaterial({color:0x01030c,map:shadowMap,transparent:true,depthWrite:false}));
    shade.rotation.x=-Math.PI/2; root.add(shade);
    const sleeve=part(body,add=>add(tube(.226,.29,1.13),ink,0,.5));
    const bracer=part(body,add=>{
      add(tube(.146,.235,1.1),steel,0,.49);
      add(tube(.204,.21,.08),jade,0,.74);
      add(ball(.18,.21,.18),ink,0,1);
    });
    return {sign,thigh,shin,foot,toe,shade,sleeve,bracer};
  });

  const cloak=part(torso,add=>{
    for(let i=0;i<23;i++){
      const a=(i-11)*.119, h=2.28+.62*Math.cos(i*7.9)+.26*Math.cos(i*3.4);
      const g=new T.PlaneGeometry(1,1,1,6), p=g.attributes.position;
      for(let j=0;j<p.count;j++) {
        const f=.5-p.getY(j), w=(.5-j%2)*(.15+.19*f)*(f===1?.08:1);
        p.setXYZ(j,(.7+f*1.24)*Math.sin(a+w),1.44-h*f,-(.39+1.07*f)*Math.cos(a)+.13*Math.sin(i+f*4));
      }
      add(g,i%4?ink:0x213147);
    }
  });
  const ribbons=[-1,1,-1,1].map(sign=>{
    const g=new T.PlaneGeometry(1,1,1,14), m=new T.Mesh(g,mat);
    const colors=[];
    for(let i=0;i<30;i++) colors.push(...new T.Color(i%2?0x111222:jade).toArray());
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    m.frustumCulled=false; torso.add(m);
    return {sign,p:g.attributes.position};
  });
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
    dir.set(-1,-.34,.28).normalize();
    blade.position.set(-1,2.7,.55);
    root.visible=true; trail.visible=wave.visible=line.visible=false;
    for(const m of mats) m.userData.u.uDis.value=0;
  }
  function update(dt,s,t,flash) {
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
    recoil=damp(recoil,0,8,dt);
    const rise=2.1+.05*Math.sin(t*3)-.8*dip-.27*drive-.23*wind;
    root.position.set(b.x,0,b.z); root.rotation.y=b.yaw;
    body.position.y=b.y;
    torso.position.set(0,rise,drive*.42);
    torso.rotation.set(.09+dip*.66+drive*.32-recoil*.16,side*(wind*-.56+slash*.54),.04*side*wind);
    head.rotation.set(-.02-dip*.24,-torso.rotation.y*.7,.055*Math.sin(t*2)+.09*wind);
    cloak.rotation.x=-.07-.21*walked-.08*Math.sin(t*3);
    for(let j=0;j<ribbons.length;j++) {
      const {sign,p}=ribbons[j];
      for(let i=0;i<p.count;i++) {
        const u=(i>>1)/14, w=(i%2-.5)*(.21-u*.17), a=t*4+j-u*7;
        p.setXYZ(i,sign*(.42+u*(1.95+.53*Math.sin(a))),1.39+w+u*(.53*Math.cos(a)-.34*j),-.32-u*(2.7+drive)+w);
      }
      p.needsUpdate=true;
    }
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
    blade.quaternion.setFromUnitVectors(up,dir);
    // Six samples of the true sword arc, cleared between swings.
    const cutting=c && left<.12 && left>-.26 && !s.slowT;
    const fresh=!trail.visible;
    trail.visible=!!cutting && !s.over;
    if(trail.visible) {
      if(!fresh) path.array.copyWithin(6,0,path.array.length-6);
      for(let i=0;i<2;i++) {
        v.set(0,i?4.1:1.5,i?.46:.07).applyQuaternion(blade.quaternion).add(blade.position);
        for(let j=i;j<(fresh?14:2);j+=2) path.setXYZ(j,v.x,v.y,v.z);
      }
      path.needsUpdate=true;
      trail.material.opacity=.26*ease((left+.26)/.19);
    }
    for(const {sign,thigh,shin,foot,toe,shade,sleeve,bracer} of limbs) {
      const step=sign*Math.sin(gait)*walked, lift=Math.max(0,sign*Math.cos(gait))*walked;
      const z=sign*(.39+.48*drive)+step*.51, y=.26*lift+b.y*(sign===1?.19:.06);
      foot.position.set(sign*(.53+dip*.14),y,z);
      foot.rotation.set(lift*.22,sign*.3,0);
      toe.rotation.x=-lift*.46;
      shade.position.set(foot.position.x,.021,z+.13);
      shade.material.opacity=(1-clamp(mat.userData.u.uDis.value*2))/(1+5*y+b.y*2);
      hip.set(sign*.34,rise,torso.position.z);
      ankle.copy(foot.position); ankle.y+=.36;
      const bend=Math.sqrt(Math.max(.02,1.04-hip.distanceToSquared(ankle)*.25));
      knee.lerpVectors(hip,ankle,.5);
      knee.x+=sign*bend*.48; knee.z+=bend*.87;
      span(thigh,hip,knee); span(shin,knee,ankle);
      shoulder.set(sign*.73,1.16,0).applyQuaternion(torso.quaternion).add(torso.position);
      if(sign<0) palm.copy(blade.position);
      else palm.set(.86+.66*drive,rise+.1+wind*.5,-.36*drive+.39);
      elbow.lerpVectors(shoulder,palm,.52);
      elbow.x+=sign*.38; elbow.z-=.39; elbow.y-=.3;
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
