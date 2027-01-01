import { snap, bladeMoves } from './duel.js';
import { THREE as T, V, patch, canvasTex, glowTex, ease, damp, clamp, lerp } from './gfx.js';

const ink = 0x10101a, steel = 0x283041, braid = 0x50474a, pearl = 0xd9fff5;
const stature = .655;
const restAngle = -1.96, restPitch = -.34;
const box = (w,h,d) => new T.BoxGeometry(w,h,d);
const tube = (a,b,h) => new T.CylinderGeometry(a,b,h,8);
// The wrapped cores close the bands. Omit their hidden end caps.
const wrap = (a,b,h) => new T.CylinderGeometry(a,b,h,8,1,true);
const ball = (x,y,z) => new T.SphereGeometry(1,8,5).scale(x,y,z);

// Bake the folds, wraps and trim into one draw per moving joint.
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

// Wrap the grin onto the jaw itself. Only the teeth emit light, fading
// into the cheek shadows on either side of the front quarter turn.
function grinMap() {
  const map=canvasTex(256,192,g=>{
    g.fillStyle='#000'; g.fillRect(0,0,256,192);
    g.fillStyle='#a8a296';
    for(const lower of [false,true]) {
      const n=lower?12:13;
      const seam=x=>133-69*((x-128)/124)**2;
      for(let i=0;i<n;i++) {
        const w=240/n, x=8+i*w, mid=x+w*.5, side=Math.abs(mid-128)/120;
        const h=(lower?41:-37)*(1-.7*side**3);
        const tip=lower?-4:8+8*(i%3);
        g.globalAlpha=(lower?.74:i%3?.94:1)*(1-.7*side**2);
        g.beginPath();
        g.moveTo(x+1,seam(x)+h);
        g.lineTo(x+w-1,seam(x+w)+h);
        g.lineTo(x+w*.9,seam(x+w*.9)+.38*h);
        g.lineTo(mid+2*Math.sin(i*9),seam(mid)+tip);
        g.lineTo(x+2,seam(x+2)+.34*h);
        g.fill();
      }
    }
  });
  map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
  return map;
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
  const grin=patch(new T.MeshLambertMaterial({color:0x10121d,emissive:0xffffff,emissiveMap:grinMap(),fog:false}),{rim:0x101323,rimPow:4,dissolve:true});
  const ember=patch(new T.MeshLambertMaterial({color:0,emissive:0xff0920,fog:false}),{dissolve:true});
  const edge = coat(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x386671}));
  const lacquer=patch(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),
    {rim:0x101323,rimPow:4,dissolve:true,edge:0xa0fff8});
  const mats=[mat,grin,ember,edge,lacquer];
  const part = (parent,build,m=mat) => {
    const mesh=batch(parent,m,build); mesh.castShadow=true; return mesh;
  };
  body.scale.setScalar(stature);
  const shadowMap=glowTex();
  const mouth=V(.83,-.04,.53), sheathAxis=V(.42,-.43,-.85).normalize();
  const torso=part(body,add=>{
    add(ball(.71,.85,.48),ink,0,.75);
    add(tube(.48,.7,.86).scale(1,1,.82),ink,0,-.29);
    add(ball(.83,.42,.55),ink,0,1.19,-.07);
    add(tube(.46,.65,.35).rotateZ(.12),0x202130,0,1.37,.09);

    // The sheath and the resting hand use the same hip-local anchor.
    const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),sheathAxis);
    // Bow the lacquer and fittings together along the length of the saya.
    const fit=(g,c,d)=>{
      g.translate(0,d,0);
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++) p.setZ(i,p.getZ(i)+.33*(p.getY(i)/3.46)**2);
      add(g.applyQuaternion(q),c,mouth.x,mouth.y,mouth.z);
    };
    fit(new T.CylinderGeometry(.053,.087,3.46,8,6),0x101119,1.73);
    fit(tube(.091,.095,.1),0x695344,.05);
    fit(wrap(.088,.091,.22),0x322d33,.42);
    fit(tube(.058,.063,.12),0x252430,3.42);
  },lacquer);
  const head=part(torso,add=>{
    // Stagger the two torn edges around a low notch under the chin.
    for(let layer=0;layer<2;layer++) {
      const collar=new T.CylinderGeometry(1,1,1,32,1,true), p=collar.attributes.position;
      for(let i=0;i<p.count;i++) {
        const j=i%33, a=(j+layer)*Math.PI/16, t=p.getY(i)+.5;
        const ridge=j%2, front=Math.max(0,Math.cos(a));
        const rim=.035-.47*front**2+.09*ridge+.04*Math.sin(a*5)-layer*.14;
        const r=.69+.1*layer-.19*t+.075*ridge-.085*front;
        p.setXYZ(i,r*Math.sin(a),lerp(-.79,rim,t),r*Math.cos(a)-.18*(1-t));
      }
      add(collar,layer?0x1b1c28:ink);
    }
    // A stepped, bound lip, radial reeds and charcoal lacquer.
    const lathe=(profile,color)=>add(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),32),color);
    lathe([[0,.87],[.17,.84],[.49,.58],[1.09,.23],[1.2,.18]],0x242431);
    lathe([[1.2,.18],[1.21,.14],[1.16,.12]],0x554846);
    lathe([[1.16,.12],[.31,.52]],0x04040b);
    lathe([[.32,.727],[.36,.695]],0x453b3b);
    for(let j=0;j<4;j++) {
      const x=.58+.15*j, y=.584-(x-.49)*.583;
      lathe([[x,y],[x+.013,y-.007]],j%2?0x161621:0x39343a);
    }
    for(let i=0;i<26;i++) {
      const a=i*Math.PI/13;
      const reed=box(.013,.018,1.18+.05*Math.sin(i*37));
      add(reed.rotateX(.547).translate(0,.49,.677).rotateY(a),i%3?0x37333b:0x161621);
    }
  },lacquer);
  head.position.set(0,1.73,.27);
  // The seam is behind the head. Use height for V so the teeth stay
  // aligned with the taper of the chin regardless of ring spacing.
  const jaw=[[0,-.46],[.23,-.39],[.36,-.25],[.42,-.09],[.43,.1],[.39,.29],[0,.4]];
  const face=new T.LatheGeometry(jaw.map(([r,y])=>new T.Vector2(r,y)),24,-Math.PI).scale(1,1,.94);
  const {position,uv}=face.attributes;
  for(let i=0;i<position.count;i++) {
    uv.setXY(i,.5+(uv.getX(i)-.5)*3.75,(position.getY(i)+.325)/.34);
  }
  const target=new T.Mesh(face,grin); head.add(target);
  const glow=new T.SpriteMaterial({map:shadowMap,color:0xff0016,depthWrite:false,blending:T.AdditiveBlending});
  const eyes=[-1,1].map(sign=>{
    const slit=new T.PlaneGeometry(1,1,4,1), p=slit.attributes.position;
    for(let i=0;i<p.count;i++) {
      const u=2*p.getX(i), a=sign*.48+.27*u;
      const y=.035+sign*.047*u+.048*p.getY(i)*(1-u*u);
      p.setXYZ(i,.435*Math.sin(a),y,.409*Math.cos(a));
    }
    const eye=new T.Mesh(slit,ember), halo=new T.Sprite(glow);
    halo.position.set(sign*.203,.035,.38);
    head.add(eye,halo);
    return halo;
  });
  const wrist=new T.Group();
  body.add(wrist);
  const blade=part(wrist,add=>{
    add(tube(.067,.073,1.05),ink,0,-.22);
    for(let j=0;j<7;j++) add(wrap(.078,.078,.038).rotateZ(.16),braid,0,-.66+j*.12);
    add(tube(.25,.25,.07),0x826344,0,.2);
    add(ball(.2,.2,.2),ink);
  });
  const steelwork=new T.Group();
  blade.add(steelwork);
  steelwork.position.y=.22;
  part(steelwork,add=>add(bladeStrip(-.149,.08),steel));
  part(steelwork,add=>{
    add(bladeStrip(.08,.139,.047),pearl);
    add(bladeStrip(.08,.139,-.047),pearl);
  },edge);

  // Solve in rig space. Shadows, ground tells and trails use world units.
  const up=V(0,1,0), axis=V(), knee=V(), hip=V(), ankle=V(), elbow=V(), shoulder=V(), palm=V();
  function span(m,a,b) {
    axis.subVectors(b,a);
    m.position.copy(a); m.scale.y=axis.length();
    m.quaternion.setFromUnitVectors(up,axis.normalize());
  }
  const limbs=[-1,1].map(sign=>{
    const thigh=part(body,add=>{
      // The local Y axis follows hip to knee. Pleats flare below the
      // outer mantle and ride with the knee through the lunge.
      for(let layer=0;layer<2;layer++) {
        const cloth=new T.CylinderGeometry(1,1,1,20,1,layer===1), p=cloth.attributes.position;
        for(let i=0;i<p.count;i++) {
          const t=p.getY(i)+.5, a=Math.atan2(p.getX(i),p.getZ(i));
          const fold=Math.cos(10*a), hem=1.1-.19*layer+.075*Math.sin(7*a+sign)+.045*fold;
          const r=.24+.1*t+.052*layer+.04*fold;
          p.setXYZ(i,r*p.getX(i),t*hem,r*p.getZ(i));
        }
        add(cloth.rotateY(layer*.31),layer?0x1d1e2b:0x141521);
      }
    },lacquer);
    const shin=part(body,add=>{
      add(tube(.105,.164,1.12),ink,0,.5);
      add(ball(.174,.154,.17),ink);
      for(let j=0;j<5;j++) {
        const r=.164-j*.011;
        add(wrap(r,r+.012,.124).rotateZ(j%2?.17:-.13),j%2?0x232433:0x343241,0,.19+j*.151);
      }
    });
    shin.scale.x=shin.scale.z=1.22;
    const foot=part(body,add=>{
      add(tube(.122,.148,.31),ink,0,.213);
      add(ball(.152,.121,.294),ink,0,.126,.126);
      add(tube(.156,.145,.055).scale(1,1,1.93),0x25222b,0,.036,.126);
      add(wrap(.14,.15,.062).rotateZ(.11),0x403c44,0,.255);
    });
    const shade = new T.Mesh(new T.PlaneGeometry(1.18,1.58),new T.MeshBasicMaterial({color:0x01030c,map:shadowMap,transparent:true,depthWrite:false}));
    shade.rotation.x=-Math.PI/2; root.add(shade);
    const sleeve=part(body,add=>add(tube(.186,.245,1.13),ink,0,.5));
    const bracer=part(body,add=>{
      add(tube(.135,.206,1.1),ink,0,.49);
      for(let j=0;j<4;j++) add(wrap(.19-j*.014,.205-j*.014,.085).rotateZ(.12),0x393544,0,.27+j*.168);
      add(ball(.18,.21,.18),ink,0,1);
    });
    return {sign,thigh,shin,foot,shade,sleeve,bracer};
  });

  const cloak=part(torso,add=>{
    // Three staggered skirts of overlapping, closed rush bundles. Each
    // section has a raised spine and an inset back, even at the sides.
    const tones=[0x161822,0x22232f,0x1a1c2a,0x262735,0x10121d];
    for(let tier=0;tier<3;tier++) for(let i=0;i<22;i++) {
      const seed=i+23*tier, a=(i+.34*tier)*Math.PI/11;
      const front=Math.max(0,Math.cos(a)), jitter=Math.sin(seed*13.23);
      const length=2.74-.7*tier-.62*front+.34*jitter+.13*Math.cos(seed*2);
      const pos=[], indices=[0,1,2,0,2,3];
      for(let j=0;j<4;j++) {
        const f=j/4, fall=length*f, slope=1-Math.exp(-3*fall);
        const taper=ease((f-.55)/.45), w=.215*(1-.97*taper);
        for(let k=0;k<4;k++) {
          const theta=a+(k===0?-w:k===2?w:0)+.19*f*f*jitter+.12*taper*Math.sin(seed*4);
          const r=.09*tier+.05*Math.sin(seed*7+f*4)+(k===1?.087:k===3?-.145:0)*(1-.94*taper)+.15*taper;
          const x=.36+.62*slope+.049*fall+r;
          const z=.32+.19*slope+.064*fall*fall+r;
          pos.push(x*Math.sin(theta),1.44+.056*tier-fall-.09*Math.abs(Math.sin(theta)),
            z*Math.cos(theta)-.05-.012*fall*fall+.12*front*fall);
          if(j) {
            const l=(j-1)*4+k, n=(j-1)*4+(k+1)%4;
            indices.push(l,l+4,n,n,l+4,n+4);
          }
        }
      }
      // Close the last section into a single torn tip.
      const tip=a+.19*jitter+.12*Math.sin(seed*4);
      pos.push((1.16+.05*length+.09*tier)*Math.sin(tip),1.37+.056*tier-length,
        (.64+.064*length*length+.09*tier)*Math.cos(tip)-.05-.012*length*length+.12*front*length);
      for(let k=0;k<4;k++) indices.push(12+k,16,12+(k+1)%4);
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setIndex(indices);
      add(g,tones[seed%tones.length]);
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
    dir.set(Math.sin(restAngle),restPitch,Math.cos(restAngle)).normalize();
    blade.position.set(-1.14,2.12,.32);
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
      edge.emissive.set(crimson ? 0x9e5260 : 0x386671);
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
    const rise=2.42+.047*Math.sin(t*2.2)-.8*dip-.72*crouch
      -sink-commit-.12*drive-.043*walked*Math.cos(2*gait);
    root.position.set(b.x,0,b.z); root.rotation.y=b.yaw;
    body.position.y=b.y;
    body.rotation.y=id==='plunge' ? side*Math.PI*2*ease((c.t/c.tell-.24)/.59) : 0;
    body.rotation.z=vault ? side*.52*air : 0;
    // Load over the trailing heel, drive the belt forward, then drop
    // the sword shoulder as the edge passes through the target.
    torso.position.set(.19*wind-.24*slash,rise,.63*slash+.14*drive-.31*wind-.14*recoil);
    const lean=.36+.032*Math.sin(t*2.2)+.08*walked;
    torso.rotation.set(lean+dip*.49+.27*crouch+commit*.45+.09*drive+sink*.28-recoil*.12,
      .48*coil+twist-.11*recoil,.16*twist+.25*commit-.065*lateral-.135*coil);
    // Counter-rotate in body space so winding either shoulder back
    // cannot tip the brim across the eyes during a tell.
    head.rotation.set(.108+.13*bow+.35*dip+.22*slash,
      .15*torso.rotation.y,.03*Math.sin(t*2)-.07*twist-.04*coil);
    head.quaternion.premultiply(inverse.copy(torso.quaternion).invert());
    cloak.rotation.set(-.15+.1*walked+.052*Math.sin(t*2.5)+.59*air+.24*slash,
      -.24*twist+.1*lateral+.052*Math.sin(t*2),.06*lateral);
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
    goal.lerp(v.set(-1.14,rise-.26+.045*Math.sin(t*2.2),.32),coil);
    if(embed) goal.set(-.61,2.18,.97);
    goal.lerp(v.set(-.79,2.84,1.19),block);
    blade.position.lerp(goal,speed);
    if(embed) goal.set(-.7,-.8,.39);
    else if(overhead) {
      const pitch=2.14*wind-(.38+.76*follow)*slash;
      goal.set(-.16*side,Math.sin(pitch),Math.cos(pitch));
    } else if(stab) goal.set(.09,-.12,1);
    else {
      const rest=hand>0 && left<0 ? 2*Math.PI+restAngle : restAngle;
      const angle=rest*coil+(draw||reverse?2.58:2.05)*sweep;
      goal.set(Math.sin(angle),restPitch*coil+plane*(1-coil),Math.cos(angle));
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
      blade.position.set(-1.14,rise-.26,.32).lerp(v,1-cut);
      // Always draw across the front, even if the canted sheath
      // points just past -pi while the shoulders breathe.
      const start=Math.atan2(axis.x,axis.z);
      const angle=lerp(start<0 ? start+Math.PI*2 : start,restAngle,cut);
      const pitch=lerp(Math.asin(axis.y),Math.atan(restPitch),cut)+.43*Math.sin(cut*Math.PI);
      dir.set(Math.sin(angle),Math.tan(pitch),Math.cos(angle)).normalize();
      steelwork.visible=pull>0;
      steelwork.scale.set(1,.303*pull+.697*cut,.303*pull+.697*cut);
    }
    // Preserve odachi reach independently of the smaller human-scale rig.
    steelwork.scale.y*=1.34;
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
        v.multiplyScalar(stature).applyQuaternion(body.quaternion).add(body.position).applyQuaternion(root.quaternion).add(root.position);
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
            const z=5.35-u*(4.1+c.distance);
            path.setXYZ(i,-.31+.09*(z-1.5)+width,1.44-.12*(z-1.5)+(layer-1)*.22*taper,z);
          } else {
            const r=1-(layer===0?.53*edge:layer===1?.059*edge:.21+.03*edge)*taper;
            path.setXYZ(i,v.x*r,Math.max(.07,v.y+(1.5+b.y-v.y)*(1-r)),v.z*r);
          }
        }
      }
      path.needsUpdate=true;
      trail.material.opacity=(fx.reduced?.42:.8)*ease((left+.27)/.19)*(stab||iai ? snapK : leap ? .83 : 1);
    }
    for(const {sign,thigh,shin,foot,shade,sleeve,bracer} of limbs) {
      const step=sign*Math.sin(gait)*walked, lift=Math.max(0,sign*Math.cos(gait))*walked;
      const z=-sign*(.47+.32*wind+.69*slash+.16*drive)+step*.52;
      const y=.16*lift+b.y*(sign===1?.19:.06)+air*(sign<0?.46:.05);
      foot.position.set(sign*(.41+dip*.12+.14*slash)+step*lateral*.31,y,z);
      if(walk && sign*Math.cos(oldGait)>0 && sign*Math.cos(gait)<=0 && !b.y && s.running) {
        v.copy(foot.position).multiplyScalar(stature).applyQuaternion(root.quaternion).add(root.position);
        v.y=.046;
        fx.shock(v,.85,0x71b5bd,.32,null,.65);
      }
      foot.rotation.set(lift*.15,sign*(.07+.19*wind+.23*slash),0);
      shade.position.set(stature*foot.position.x+.09*Math.sin(foot.rotation.y),.021,stature*(z+.13));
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
    const warning=!c && b.pressure && b.state==='idle' && b.warningUntil>s.time;
    const flare=Math.max(crimson?.73:0,warning?1:0,active?.58+.42*clamp(1-Math.abs(left-.23)*7):0);
    edge.emissiveIntensity=active || introTime!==null ? 1.8 : .52;
    ember.emissiveIntensity=1.6+flare*3.3;
    glow.opacity=(.34+flare*.4)*(1-clamp(mat.userData.u.uDis.value*3));
    for(const halo of eyes) halo.scale.set(.34+.22*flare,.17+.16*flare,1);
    aura.visible=tell.visible=!!(active || glimmer || warning);
    if(warning) {
      tell.material.color.set(0xffd799); aura.material.color.set(0xff491c);
      tell.scale.setScalar(.96*(b.warningUntil-s.time)/.25);
      aura.scale.setScalar(tell.scale.x*1.45);
    }
    if(glimmer) {
      tell.material.color.set(0xe5ffff); aura.material.color.set(0x7ddcea);
      tell.scale.setScalar(1.6*(1-release/.16)); aura.scale.setScalar(tell.scale.x*1.3);
    }
    if(active){
      const glint=Math.max(c.silk && left<.68 && left>.3 ? .7 : 0,
        clamp(1-Math.abs(left-.23)*8),iai ? clamp(1-Math.abs(c.t-.34)*10) : 0);
      tell.material.color.set(bladeMoves[id].parry?0xfffee9:0xff3427);
      tell.scale.setScalar(.5+glint*2.8);
      aura.material.color.copy(tell.material.color);
      aura.scale.setScalar(1.6+glint*2.1);
    }
    for(const m of mats) if(m!==grin && m!==ember) m.userData.u.uFlash.value.setRGB(flash,flash,flash+(low?.18:0));
  }
  return {root,torso,target,tell,mats,reset,update,react(k){recoil=Math.min(1.5,recoil+k);}};
}
