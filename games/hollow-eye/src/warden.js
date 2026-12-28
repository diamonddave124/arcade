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
  function piece(x,y,z,r,h,a,speed,rise,life,hot,spike=false){
    const e=rows[head++%N];Object.assign(e,{x,y,z,r,h,a,speed,rise,life,hot,spike,age:0,spin:random()*5});
  }
  function crater(x,z,r,n,kind){
    const eruption=kind==='erupt',bolt=kind==='lightning',hand=kind==='hand';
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
      if(v.y<.07 || band<.05 || v.x<.034)c=mix(vec3(1.8,1.5,1.),vec3(1.9,.025,.04),lie);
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
      case 'clashHit':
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
      chips.setMatrixAt(live,object.matrix);col.copy(e.hot?bone:ink).multiplyScalar(1.25*(1-k));chips.setColorAt(live++,col);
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
  function clear(){fan.visible=chips.visible=false;swing=null;for(const e of rows)e.age=99}
  return {event,update,clear};
}
