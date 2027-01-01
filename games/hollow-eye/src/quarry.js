import { stingMoves } from './sting.js';
import { THREE as T, V, rnd, NOISE } from './gfx.js';
import { batch } from './blade.js';

// One fixed set of ground markers, including the expanding edge. Project
// their actual simulation coordinates rather than advancing a second timer.
export function makeQuarry(W,scene) {
  const root = new T.Group(), rand = rnd(731);
  root.name = 'The Sunken Quarry';
  scene.add(root);
  const sky = new T.Mesh(new T.SphereGeometry(88,24,12),new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    vertexShader:`varying vec3 ray; void main(){
      ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 ray;
    ${NOISE}
    void main(){
      vec3 d=normalize(ray);
      float light=pow(max(0.,dot(d,normalize(vec3(.43,.42,-1.)))),8.);
      float vein=fbm(d.xz*4.+d.y*3.);
      vec3 c=mix(vec3(.61,.26,.049),vec3(.043,.024,.029),smoothstep(.05,.87,d.y+vein*.2));
      gl_FragColor=vec4(c*(.48+vein)+vec3(1.,.48,.056)*light*vein,1.);
    }`
  }));
  sky.renderOrder = -1;
  root.add(sky);
  // Jittered Voronoi slabs. Use the distance to the runner-up for the
  // broken mortar and a thin amber bevel along the exposed edge.
  const floor = new T.Mesh(new T.CircleGeometry(30,64),new T.ShaderMaterial({
    uniforms:{slab:{value:W.floorM.map}},
    vertexShader:`varying vec2 p; void main(){
      p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 p; uniform sampler2D slab;
    ${NOISE}
    void main(){
      vec2 q=p*.39+vec2(vn(p*1.8),vn(p*1.4))*.065;
      float d=8.,e=8.,tone=0.;
      for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
        vec2 k=floor(q)+vec2(float(x),float(y));
        vec2 v=k+vec2(.13)+.74*vec2(h21(k),h21(k+21.))-q;
        float a=dot(v,v);
        if(a<d){e=d;d=a;tone=h21(k+6.);}else e=min(e,a);
      }
      float seam=e-d,r=length(p);
      float grain=dot(texture2D(slab,p*.081).rgb,vec3(.3,.59,.11));
      float ochre=smoothstep(.38,.85,vn(p*.71)+.18*tone)*(1.-smoothstep(.03,.31,seam));
      vec3 c=vec3(1.,.72,.53)*(.035+grain*.28)*(.52+tone*.48);
      c+=vec3(.091,.042,.006)*ochre;
      c*=.31+.69*smoothstep(.002,.031,seam);
      c+=vec3(.07,.043,.018)*(1.-smoothstep(.004,.019,abs(seam-.036)));
      c+=vec3(.54,.24,.022)*(1.-smoothstep(.0,.1,abs(r-16.45)));
      gl_FragColor=vec4(mix(c,vec3(.11,.056,.028),smoothstep(14.,26.,r)),1.);
    }`
  }));
  floor.rotation.x = -Math.PI/2;
  root.add(floor);
  const rock = new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1});
  batch(root,rock,add=>{
    for (let i=0;i<64;i++) {
      const a=i*Math.PI/32, r=26+rand()*4, h=4+rand()*10;
      add(new T.CylinderGeometry(1.5+rand()*2,4,h,5).rotateZ(rand()*.32-.16),
        i%3 ? 0x302528 : 0x1e1921,r*Math.sin(a),h*.46,r*Math.cos(a));
      const radius=17.6+rand()*1.2;
      add(new T.DodecahedronGeometry(1).scale(1.25,rand()*.86+.2,1.15),0x554034,radius*Math.sin(a),0,radius*Math.cos(a));
    }
    // Taper a fluted rib from a buried knuckle to a broken, inward-facing tip.
    for (let i=0;i<18;i++) {
      const a=i*Math.PI/9, h=7+rand()*5;
      const arc = new T.CubicBezierCurve3(V(0,-1,21),V(0,h*.49,22),V(.6,h,19),V(1,h,13+rand()*2));
      for (let j=0;j<8;j++) {
        const p=arc.getPoint(j/8), q=arc.getPoint((j+1)/8), dir=q.clone().sub(p);
        const m=p.lerp(q,.5).applyAxisAngle(V(0,1,0),a);
        const w=1.02-j*.116;
        // Only the broken tip needs caps. All other joints overlap.
        const rib=new T.CylinderGeometry(w-.11,w,dir.length()+.16,6,1,j<7)
          .scale(.78,1,1).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize())).rotateY(a);
        add(rib,j===0 ? 0x6a4934 : i%3 ? 0xb58c60 : 0x90664a,m.x,m.y,m.z);
      }
    }
  });

  const grains = new Float32Array(225*3);
  for (let i=0;i<grains.length;i++) grains[i]=rand();
  const clock = {value:0}, dust = new T.BufferGeometry();
  dust.setAttribute('position',new T.BufferAttribute(grains,3));
  const motes = new T.Points(dust,new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock;void main(){
      vec3 p=position*vec3(40.,10.,40.)-vec3(20.,0.,20.);
      p.x+=sin(clock*.29+p.z)*2.;p.y=mod(p.y+clock*.39,10.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      gl_PointSize=clamp(20./gl_Position.w,1.,2.5);
    }`,fragmentShader:'void main(){gl_FragColor=vec4(1.,.48,.048,.55);}'
  }));
  motes.frustumCulled=false;
  root.add(motes);
  const mist = W.mist.slice(0,6).map(sprite=>{
    const m = sprite.clone();
    m.material = sprite.material.clone();
    m.material.color.set(0xd88421);
    m.material.opacity=.38;
    m.scale.set(22,4,1);
    root.add(m);
    return m;
  });
  const marker = (g,color,opacity) => {
    const m=new T.Mesh(g,new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide}));
    root.add(m);
    m.rotation.x=-Math.PI/2;
    return m;
  };
  const shadow=marker(new T.CircleGeometry(1,16),0x08040b,.77);
  const edge=marker(new T.RingGeometry(.93,1,64),0xffbb29,1);
  const wash=marker(new T.CircleGeometry(1,48),0xff8100,.17);
  const line=marker(new T.PlaneGeometry(1,1),0xffbe35,.22);
  function update(s,t,cam) {
    const b=s.b,c=b.act;
    clock.value=t;
    sky.position.copy(cam.position);
    scene.fog.color.set(0x83502a);
    scene.fog.density=.024;
    W.hemi.color.set(0xffebd1);
    W.hemi.groundColor.set(0x6f5052);
    W.hemi.intensity=1.3;
    W.key.color.set(0xffedcf);
    W.key.intensity=2.48;
    W.evil.color.set(0xff9e15);
    W.evil.intensity=c && !c.done ? 7 : 2;
    mist.forEach((m,i)=>{
      const a=i*Math.PI/3+.14*Math.sin(t*.17+i);
      m.position.set(16*Math.sin(a),1.1,16*Math.cos(a));
    });
    shadow.position.set(b.x,.016,b.z);
    shadow.scale.set(2.28,1.86,1);
    shadow.material.opacity=b.state==='dead' ? 0 : .77-b.y*.1;
    const acid=c?.id==='acid' && !c.done;
    const z=c?.pulse || c?.wave || (!c?.done && c?.zone) || (acid && b);
    edge.visible=!!z;
    wash.visible=!!z && !c.wave;
    if (z) {
      const radius=acid ? 2+c.t/c.tell : Math.max(.15,z.r);
      edge.position.set(z.x,.072,z.z);
      edge.scale.setScalar(radius);
      edge.material.color.set(c.pulse ? 0xff4523 : c.wave || acid ? 0xffb813 : stingMoves[c.id].parry ? 0xfffbee : 0xff4523);
      edge.material.color.multiplyScalar(1.8);
      wash.position.copy(edge.position);
      wash.scale.copy(edge.scale);
      wash.material.opacity=.08+.22*(c.pulse ? z.t/z.warn : c.t/c.tell);
    }
    line.visible=c?.id==='skitter' && !c.done && c.travel!=null;
    if (line.visible) {
      const len=c.travel+5;
      line.position.set(c.x+c.dx*len*.5,.052,c.z+c.dz*len*.5);
      line.rotation.set(-Math.PI/2,b.yaw,0,'YXZ');
      line.scale.set(3.7,len,1);
    }
  }
  return {root,update};
}
