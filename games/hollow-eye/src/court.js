import { THREE as T, TEX, canvasTex, NOISE, rnd, ease } from './gfx.js';
import { batch } from './blade.js';

// No reflection target or extra scene pass. The moon in the sky and the
// broken specular path on the flood share a single world-space direction.
export function makeCourt(W, scene) {
  const root=new T.Group(), blood={value:0}, clock={value:0};
  root.name='Moonlit Flooded Courtyard';
  scene.add(root);
  // Crossfade the last quarter of the painting into its first quarter.
  // Both ends of the tile meet at the same interior column of the source.
  const paint=canvasTex(512,1024,(g,w,h)=>{
    const span=w/3;
    g.drawImage(TEX.sky.image,-span,0,w+span,h);
    const fade=g.createLinearGradient(w-span,0,w,0);
    fade.addColorStop(0,'black'); fade.addColorStop(1,'transparent');
    g.globalCompositeOperation='destination-in';
    g.fillStyle=fade; g.fillRect(0,0,w,h);
    g.globalCompositeOperation='destination-over';
    g.drawImage(TEX.sky.image,w-span,0,w+span,h);
  });
  paint.wrapS=T.RepeatWrapping;
  paint.wrapT=T.MirroredRepeatWrapping;
  paint.magFilter=T.LinearFilter;
  const uniforms={blood,clock,paint:{value:paint},slab:{value:W.floorM.map}};
  const sky=new T.Mesh(new T.SphereGeometry(86,36,18),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray; varying float longitude;void main(){
      longitude=-4.*uv.x; ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 ray; varying float longitude; uniform sampler2D paint;uniform float blood,clock;
    ${NOISE}
    void main(){
      vec3 d=normalize(ray);
      // Sphere UVs keep mip derivatives local across the longitude cut.
      vec2 uv=vec2(longitude,d.y);
      float r=length(d-normalize(vec3(.21,.29,-1.)));
      float sky=texture2D(paint,uv+vec2(clock*.002,.25)).g;
      float haze=1.-smoothstep(-.08,.54,d.y);
      vec3 deep=mix(vec3(.009,.019,.058),vec3(.015,.004,.068),blood);
      vec3 fog=mix(vec3(.23,.44,.46),vec3(.51,.021,.058),blood);
      vec3 moon=mix(vec3(.83,1.1,1.),vec3(1.7,.042,.024),blood);
      vec3 c=mix(deep,fog,haze*(.34+.66*sky));
      c+=fog*(.15+.44*haze)*sky;
      c+=moon*.44*exp(-r*6.);
      float wash=vn(d.xz*5.1+vec2(clock*.014,d.y*64.));
      c=mix(c,moon*(.84+.12*sky+.06*wash),1.-smoothstep(.134,.138,r));
      c=mix(c,deep,smoothstep(.73,.94,wash)*.48);
      float ridge=vn(d.xz*8.)*.095+vn(d.xz*20.)*.048;
      c=mix(c,deep*.5+fog*.16,1.-smoothstep(ridge-.01,ridge,d.y));
      gl_FragColor=vec4(c,1.);
    }`
  }));
  root.add(sky);
  const stone=new T.MeshLambertMaterial({color:0x162a3e});
  stone.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader='varying vec3 world;\n'+s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n world=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader='varying vec3 world; uniform float blood,clock;uniform sampler2D slab;\n'+NOISE+'\n'+
      s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 ray=normalize(world-cameraPosition);
        vec2 p=world.xz;
        float grout=texture2D(slab,p*vec2(.066,.105)).g;
        vec2 grid=p*vec2(.53,.84);
        grid.x+=.5*mod(floor(grid.y),2.);
        vec2 joint=abs(fract(grid)-.5);
        float seam=1.-smoothstep(.474,.497,max(joint.x,joint.y));
        float wet=smoothstep(.19,.54,vn(p*1.2));
        float wave=vn(p*vec2(3.,13.)+vec2(0.,clock*.7))-.5;
        vec3 bounce=reflect(ray,vec3(0.,1.,0.));
        float spec=max(0.,dot(bounce,normalize(vec3(.21,.29,-1.))));
        float rim=1.-abs(ray.y);
        vec3 tint=mix(vec3(.26,.59,.63),vec3(.68,.048,.12),blood);
        float path=pow(spec,65.)*(.55+wave)+.36*pow(spec,9.);
        outgoingLight*=.21+grout*14.;
        outgoingLight+=tint*rim*rim*(.035+.082*wet+path*(.14+wet)*.98)*smoothstep(.009,.024,grout);
        outgoingLight*=.32+.68*seam;
        outgoingLight+=tint*.64*(1.-smoothstep(.01,.055,abs(length(p)-16.4)));
        #include <opaque_fragment>`);
  };
  const floor=new T.Mesh(new T.CircleGeometry(50,64),stone);
  floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; root.add(floor);

  // Silhouettes of layered tiled eaves, gates, railings and lanterns.
  const posts=0x151125, trim=0x37505f, tile=0x111528;
  const architecture=new T.MeshLambertMaterial({vertexColors:true});
  batch(root,architecture,add=>{
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8;
      const beam=(x,y,r,w,h,d,c,slope=0)=>{
        const g=new T.BoxGeometry(w,h,d).rotateZ(slope).translate(x,y,-r).rotateY(a);
        add(g,c);
      };
      for(let n=-2;n<3;n++) beam(n*1.5,.55,19,.25,1.1,.25,posts);
      for(const h of [.36,.88]) beam(0,h,19,7.65,.13,.18,trim);
      const gate=i%4===0, high=gate?5.4:2.3;
      if(!gate) beam(0,1,25,10,2,.7,posts);
      for(const side of [-1,1]){
        beam(side*3,high*.5,24,.47,high,.56,posts);
        beam(side*3,.43,24,.73,.85,.86,trim);
        beam(side*3,high-.67,24,.81,.22,.82,trim);
        beam(side*3.95,high+.24,24,2.64,.23,gate?3.5:2,tile,side*.21);
        beam(side*3.95,high+.36,24,2.7,.06,gate?3.55:2.05,trim,side*.21);
      }
      beam(0,high,24,6.2,.29,gate?3.5:2,tile);
      beam(0,high-.85,24,9.2,.19,.42,posts);
      if(gate){
        beam(0,high-.46,24,.82,1.25,.63,trim);
        for(let j=0;j<3;j++){
          const r=3.4-j*.69;
          add(new T.CylinderGeometry(.55,r,1.47,4).rotateY(.785).translate(7,high+j*1.87,-34).rotateY(a),tile);
          beam(7,high+j*1.87-.96,34,r,.98,r,posts);
        }
      }
    }
  });
  const lamps=new T.MeshBasicMaterial({color:0xff9b71});
  batch(root,lamps,add=>{
    for(let j=0;j<32;j++) {
      const a=(j+.5)*Math.PI/16;
      add(new T.CylinderGeometry(.17,.19,.49,6),0xffffff,19*Math.sin(a),1.13,19*Math.cos(a));
    }
  });
  const ash=new T.InstancedMesh(new T.OctahedronGeometry(.085),new T.MeshBasicMaterial(),84);
  const rand=rnd(173), dummy=new T.Object3D();
  const petals=Array.from({length:ash.count},()=>[(rand()-.5)*34,rand()*12,(rand()-.5)*34]);
  ash.frustumCulled=false; root.add(ash);
  const mist=W.mist.slice(0,8).map((sprite,i)=>{
    const m=sprite.clone();
    m.material=sprite.material.clone(); m.material.opacity=.31;
    m.scale.set(18,3.4,1);
    root.add(m);
    return m;
  });
  const frost=new T.Color(0xa2dee2), red=new T.Color(0xf33755);
  const fogA=new T.Color(0x63899a), fogB=new T.Color(0x572447);
  function update(sim,t,cam) {
    const b=sim.b;
    const k=blood.value=b.phase<2?0:b.state==='trans'?ease(b.t/2.1):1;
    clock.value=t;
    sky.position.copy(cam.position);
    scene.fog.color.lerpColors(fogA,fogB,k); scene.fog.density=.026;
    W.hemi.color.setRGB(.51,.72-.5*k,.91); W.hemi.groundColor.setRGB(.11,.12,.26);
    W.hemi.intensity=1.32;
    W.key.intensity=2.65; W.key.color.setRGB(.65+.35*k,.92-.57*k,1-.45*k);
    // Keep the mask's point light below the brim, including during the bow.
    W.evil.position.y-=.65;
    W.evil.color.lerpColors(frost,red,k); W.evil.intensity=5;
    for(let i=0;i<mist.length;i++){
      const a=i*Math.PI/4+.07*Math.sin(t*.25+i);
      mist[i].position.set(16*Math.sin(a),.72+.18*Math.cos(t*.56+i),16*Math.cos(a));
      mist[i].material.color.lerpColors(frost,red,k);
    }
    ash.material.color.lerpColors(frost,red,k);
    for(let j=0;j<petals.length;j++){
      const [x,y,z]=petals[j];
      dummy.position.set(x+2*Math.sin(t*.5+j),12-(y+t*.73)%12,z+Math.sin(t+j));
      dummy.rotation.set(t+j,t*.62,j+t*1.5); dummy.scale.set(1,.22,.53);
      dummy.updateMatrix(); ash.setMatrixAt(j,dummy.matrix);
    }
    ash.instanceMatrix.needsUpdate=true;
  }
  return {root,update,blood};
}
