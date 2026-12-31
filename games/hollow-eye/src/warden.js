// Effects that belong to the Warden. The combat clock and hit areas live in sim.js.
// The moving edges are driven by that clock, never by a parallel attack timer.
import { THREE as T, V, U, clamp, ease, outC, rnd } from './gfx.js';
import { ATTACKS as attacks } from './data.js';
const TAU=Math.PI*2;
const clipping='uniform vec3 eyeMask; varying vec3 viewP; varying vec2 v; uniform float time;';
const watch='if(distance(gl_FragCoord.xy,eyeMask.xy)<eyeMask.z || -viewP.z<.56)discard;';
export function makeWarden({scene,fx,show,sv,sim}){
  const random=rnd(922),ink=new T.Color(0x9e071b),bone=new T.Color(0xffe5bf);
  const N=98,rows=Array.from({length:N},()=>({age:99,life:0}));let head=0;
  const object=new T.Object3D(),col=new T.Color();
  const guard=()=>({eyeMask:U.eyeMask,time:U.time});
  function mesh(g,m){
    m.forceSinglePass=true;
    const x=new T.Mesh(g,m);x.frustumCulled=false;x.renderOrder=6;x.visible=false;scene.add(x);return x
  }
  // One instanced batch for fragments, folded basalt, bone spurs and ink splashes.
  const geo=new T.IcosahedronGeometry(1,0);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    pos.setXYZ(i,x*(.77-.31*y)+.22*y,y+.16*z,z*(.74-.24*y));
  }
  const mat=new T.ShaderMaterial({
    uniforms:guard(),side:T.DoubleSide,
    vertexShader:clipping+`varying vec3 tint;void main(){tint=instanceColor;v=position.xy;
      vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);viewP=m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader:clipping+`varying vec3 tint;void main(){
      vec3 n=normalize(cross(dFdx(viewP),dFdy(viewP))); ${watch}
      float l=dot(n,vec3(-.36,.76,.47));
      float fil=abs(v.y+.29*v.x+.08*sin(v.x*9.)-.23);
      vec3 c=vec3(.007,.003,.011)+vec3(.087,.06,.067)*max(0.,l);
      c+=tint*(l>.66?.45:.094);c=mix(c,tint, max(step(.67,v.y),1.-smoothstep(.02,.08,fil)));
      gl_FragColor=vec4(c,1.);}`});
  const chips=new T.InstancedMesh(geo,mat,N);chips.instanceMatrix.setUsage(T.DynamicDrawUsage);
  chips.instanceColor=new T.InstancedBufferAttribute(new Float32Array(N*3),3);
  chips.frustumCulled=false;chips.visible=false;scene.add(chips);
  function piece(x,y,z,r,h,a,speed,rise,life,hot,spike=false,shard=false){
    const e=rows[head++%N];Object.assign(e,{x,y,z,r,h,a,speed,rise,life,hot,spike,shard,age:0,spin:random()*5});
  }
  const gold=new T.Color(2.7,1.04,.13),red=new T.Color(1.65,.025,.013);
  function sparks(pt,dx,dz,power){
    const count=Math.ceil((5+power*3)*(sv.reduced?.45:fx.calm));
    for(let i=0;i<count;i++){
      const side=(i%2?1:-1)*(3+random()*7),speed=2+random()*power;
      show.M.puff('smoke',pt.x,pt.y,pt.z,dx*speed+dz*side,random()*9-3,dz*speed-dx*side,
        .045,.008,.16+random()*.16,i%3?gold:red,{st:7,g:14,d:3});
    }
  }
  function shards(pt,dx,dz,execution){
    const yaw=Math.atan2(dx,dz),count=(execution?24:10)*(sv.reduced?.5:1);
    for(let i=0;i<count;i++){
      const angle=yaw+(random()-.5)*(execution?3.6:2.5);
      const size=.065+random()*(execution?.15:.08);
      piece(pt.x,pt.y,pt.z,size,size*2.7,angle,4+random()*6,random()*8-1,.43+random()*.29,i%3!==0,false,true);
    }
    sparks(pt,dx,dz,execution?5:2);
  }

  // One instanced strip for the scalloped floor rim and swept, upright ribbons.
  // Even simultaneous eruption circles share the same draw and buffers.
  const capacity=16, waves=Array.from({length:capacity},()=>({life:0,age:0}));
  let cursor=0;
  const strip=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,40,1));
  const attr=()=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
    return a.setUsage(T.DynamicDrawUsage);
  };
  const origins=attr(),arcs=attr();
  strip.setAttribute('origin',origins);
  strip.setAttribute('arc',arcs);
  const rims=mesh(strip,new T.ShaderMaterial({
    uniforms:guard(),transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:clipping+`attribute vec4 origin,arc;varying float fade;
    void main(){
      float k=origin.w,side=arc.z;
      v=uv;
      float a=uv.x*6.283185+arc.y;
      float r=arc.x*(1.-pow(1.-k,3.));
      float tooth=sin(7.*a+k*5.)*.035+sin(13.*a)*.023;
      vec3 p=vec3(sin(a),0.,cos(a))*r*(1.+tooth-uv.y*.32);
      p.y=.09+uv.y*(.26+tooth*2.);
      fade=(1.-k*k)*arc.w;
      if(side!=0.){
        float u=uv.x, w=sin(u*3.14159), height=abs(side);
        float along=arc.x*(.66-u*u*.97);
        // The slope opens rising ink spurs and narrows descending strokes.
        float slope=origin.y;
        float across=sign(side)*arc.x*(.35+slope*(u-.5)+(.48+.22*k-.26*uv.y)*w);
        p=vec3(across*cos(arc.y)+along*sin(arc.y),.13+height*u,
               along*cos(arc.y)-across*sin(arc.y));
        fade*=w*(1.-k)*.85;
      }
      vec4 q=modelViewMatrix*vec4(vec3(origin.x,0.,origin.z)+p,1.);
      viewP=q.xyz;gl_Position=projectionMatrix*q;
    }`,
    fragmentShader:clipping+`varying float fade;void main(){${watch}
      float y=v.y+.045*sin(v.x*63.);
      float line=1.-smoothstep(.07,.21,y);
      float thread=1.-smoothstep(.025,.095,abs(y-.46));
      vec3 c=mix(vec3(.27,.003,.017),vec3(1.65,.027,.014),1.-smoothstep(.18,.82,y));
      c=mix(c,vec3(2.3,1.15,.32),max(line,thread*.82));
      gl_FragColor=vec4(c,fade*(1.-smoothstep(.51,.96,y))*smoothstep(.7,2.,-viewP.z));
    }`}));
  function impact(x,z,r,height,yaw=0,slope=0,single=false){
    const put=(side,life)=>Object.assign(waves[cursor++%capacity],{x,z,r,yaw,slope,side,life,age:0});
    put(0,r>3?.49:.32);
    if(!sv.reduced && height) {
      put(height,.24);
      if(!single)put(-height,.21);
    }
    const n=sv.reduced?5:12;
    for(let i=0;i<n;i++){
      const a=i*TAU/n,dx=Math.sin(a),dz=Math.cos(a),speed=r*(1.7+random());
      show.M.puff('smoke',x+dx*r*.46,.12,z+dz*r*.46,dx*speed,.4+random(),dz*speed,
        .14,.43,.39,0xb2856d,{a:.62,d:3,st:1.8});
    }
  }
  function updateRims(dt){
    let n=0;
    for(const w of waves){
      if(w.age>=w.life)continue;
      w.age+=dt;
      origins.setXYZW(n,w.x,w.slope,w.z,clamp(w.age/w.life));
      arcs.setXYZW(n++,w.r,w.yaw,w.side,sv.reduced?.48:.92);
    }
    strip.instanceCount=n;
    rims.visible=n>0;
    if(n)origins.needsUpdate=arcs.needsUpdate=true;
  }
  function crater(x,z,r,n,kind){
    const eruption=kind==='erupt',bolt=kind==='lightning',hand=kind==='hand';
    const yaw=sim().b.yaw;
    if(eruption)impact(x,z,r,1.8,yaw,.78);
    if(bolt)impact(x,z,r,4,yaw+.56,-.62,true);
    if(kind==='slam')impact(x,z,r,5.5,yaw,-.55);
    if(kind==='leap')impact(x,z,r,8,yaw,.18);
    if(sv.reduced)n=Math.ceil(n*.6);
    const ph=random()*TAU;
    for(let i=0;i<n;i++){
      const a=ph+i*TAU/n,k=.34+.4*random(),dx=Math.sin(a),dz=Math.cos(a);
      const size=(.17+.17*random())*Math.min(r*.64,1.48);
      const thorn=eruption?1.21+random()*1.03:kind==='leap'?.58+random()*.38:size*1.64;
      piece(x+r*k*dx,.04,z+r*k*dz,Math.min(.36,size),thorn,a,r*(.85-k),0,eruption?.73:.63,i%4===0,true);
      piece(x+dx*r*.34,.1,z+dz*r*.34,size*.71,size*1.12,a,1.68+2.4*random(),2+5*random(),.62+random()*.41,i%6===0);
    }
    if(!hand)show.M.gush(eruption?'ink':'smoke',V(x,.24,z),bolt?4:9,V(0,1,0),2.8,eruption?6:1.72,
      eruption?.32:.48,eruption?.49:.96,.61,eruption?ink:0x2a1418,{g:eruption?11:0,box:r*.39,a:.76,st:1.35});
    fx.scar(x,z,r);
  }
  // Long Sweep and Lying Eye share their hit arc. The torn trailing edge stays
  // behind the advancing claw. Ivory and blood remain distinct on both skies.
  const shape=new T.PlaneGeometry(1,1,52,7);
  const fan=mesh(shape,new T.ShaderMaterial({
    uniforms:{...guard(),edge:{value:0},width:{value:0},radius:{value:0},alpha:{value:1},lie:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:clipping+`uniform float edge,width,radius;
    void main(){
      v=uv;float a=edge-width*uv.x;float tooth=pow(abs(sin(a*10.)),3.);
      float r=radius*(1.-uv.y*(.32+.20*tooth+.35*uv.x));float y=.81+.22*sin(2.*a)+(.39+.85*tooth)*uv.y;
      vec4 p=modelViewMatrix*vec4(r*sin(a),y,r*cos(a),1.);viewP=p.xyz;gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:clipping+`uniform float alpha,lie;void main(){${watch}
      float q=sin(42.*v.x+time*14.+v.y*5.)*.13+sin(v.x*84.-time*6.)*.07;
      float fade=1.-smoothstep(.62,1.,v.x+q);
      float band=v.y+q*.6;vec3 c=mix(vec3(.038,.002,.009),vec3(.73,.004,.015),1.-smoothstep(.1,.66,band));
      c=mix(c,vec3(1.6,.19,.095),1.-smoothstep(.0,.14,band));
      if(lie<.5){
        float seam=abs(v.y-.32-.055*sin(v.x*17.));
        c=mix(c,vec3(1.9,.035,.014),1.-smoothstep(.01,.14,seam));
        c=mix(c,vec3(2.4,1.14,.27),1.-smoothstep(.012,.045,seam));
      }
      if(v.y<.07 || band<.05 || v.x<.034)c=mix(vec3(2.4,1.7,.79),vec3(1.9,.025,.04),lie);
      gl_FragColor=vec4(c,fade*alpha*(1.-smoothstep(.61,.97,band))*smoothstep(.62,2.3,-viewP.z));
    }`}));
  const FU=fan.material.uniforms;
  let swing=null,trail=0,handTrail=0,scorch=0;
  function event(n,d){
    const b=sim().b,act=b.act;
    switch(n){
      case 'sweepGo':swing=act;trail=0;break;
      case 'slam':crater(d.x,d.z,attacks.hammer.radius,11,'slam');break;
      case 'leapUp':crater(b.x,b.z,1.45,7,'up');break;
      case 'leapLand':crater(d.x,d.z,attacks.leap.radius,17,'leap');break;
      case 'burst':crater(d.x,d.z,d.r,d.kind==='erupt'?9:6,d.kind);break;
      case 'phase':impact(b.x,b.z,9+d.n,0);break;
      case 'clashHit':
        impact(b.x+Math.sin(b.yaw)*4,b.z+Math.cos(b.yaw)*4,2.6,6.8,b.yaw+.35,.62,true);
        for(let i=1;i<=4;i++){
          const r=attacks.clash.range*i/4;
          for(const j of [-1,1]){
            const a=b.yaw+j*.24;
            piece(b.x+Math.sin(a)*r,.04,b.z+Math.cos(a)*r,.26,.43+i*.21,a,.06,0,.55,i===4,true);
          }
        }break;
      case 'handGo':handTrail=0;break;
      case 'handStuck':crater(d.x,d.z,1.05,7,'hand');break;
      case 'handBack':show.M.gush('ink',V(b.x,3.75,b.z),14,V(0,1,0),3.2,4,.34,.18,.67,ink,{g:15});break;
      case 'clear':swing=null;fan.visible=false;break;
    }
  }
  function update(dt){
    const s=sim(),b=s.b,h=s.hand;
    updateRims(dt);
    let live=0;
    for(const e of rows){
      if((e.age+=dt)>=e.life)continue;
      const t=e.age,k=t/e.life,settle=1-ease((k-.65)/.35),u=outC(k/.24)*settle;
      const r=e.speed*(e.spike?outC(k/.43):.61*outC(t/.82));
      const y=e.spike?e.y:Math.max(.09,e.y+e.rise*t-9*t*t);
      object.position.set(e.x+Math.sin(e.a)*r,y,e.z+Math.cos(e.a)*r);
      object.rotation.set(e.spike?.21+e.spin*.085:e.spin+t*8,e.a,e.spike?.1:e.spin-t*6,'YXZ');
      const scale=e.spike?u:settle;
      object.scale.set(e.r*scale,e.h*scale,e.r*scale);object.updateMatrix();
      chips.setMatrixAt(live,object.matrix);col.copy(e.shard?(e.hot?gold:red):(e.hot?bone:ink)).multiplyScalar(1.25*(1-k));chips.setColorAt(live++,col);
    }
    chips.count=live;chips.visible=live>0;
    if(live)chips.instanceMatrix.needsUpdate=chips.instanceColor.needsUpdate=true;
    fan.visible=false;
    if(swing && b.act===swing){
      const a=attacks[swing.id],t=swing.t-swing.tell,k=clamp(t/a.active),side=swing.side;
      fan.visible=t>=0&&t<a.active+.13;
      const edge=b.yaw+side*(2*k-1)*a.arc;
      fan.position.set(b.x,0,b.z);
      FU.edge.value=edge;FU.width.value=side*Math.min(2*k*a.arc,1.03)*(1-ease((t-a.active)/.14));
      FU.radius.value=a.range;FU.alpha.value=1-ease((t-a.active)/.12);FU.lie.value=+(swing.id==='lie');
      if(t<=a.active&&t>=trail){
        trail=t+(sv.reduced?.046:.022);
        for(const r of [3.83,5.92])piece(b.x+r*Math.sin(edge),.27,b.z+r*Math.cos(edge),.15,.39,edge,1.31,3,.51,r>5);
      }
    }
    // Cast off short-lived clinker along the moving beam's floor contact.
    scorch-=dt;
    if(s.beam&&scorch<=0){
      scorch=sv.reduced?.085:.043;
      const a=b.yaw+s.beam.rel;
      for(const distance of [2.1,4.7,7.4,10.2]){
        const x=b.x+distance*Math.sin(a),z=b.z+distance*Math.cos(a);
        piece(x,.12,z,.19,.37,a+.8,1.14,4.12,.41,false);
        show.M.puff('fire',x,.19,z,0,4.34,0,.41,.26,.29,ink,{st:1.43,g:7});
      }
    }
    if(h.state==='stab'&&h.t>=handTrail){
      handTrail=h.t+(sv.reduced?.04:.018);
      const r=h.k*attacks.hand.travel,x=h.x+r*h.dx,z=h.z+r*h.dz;
      for(const j of [-1,1]){
        show.M.puff('ink',x+j*h.dz*.43,1.37-h.k*.65,z-j*h.dx*.43,-h.dx*6,1.4,-h.dz*6,.58,.22,.43,ink,{g:11,st:2.6});
        piece(x,.89,z,.218,.59,Math.atan2(-h.dx,-h.dz)+j*.58,2,1.83,.39,true);
      }
    }
  }
  function clear(){
    rims.visible=fan.visible=chips.visible=false;
    swing=null;
    for(const e of rows)e.age=99;
    for(const w of waves)w.life=0;
  }
  return {event,update,clear,shards,sparks};
}
