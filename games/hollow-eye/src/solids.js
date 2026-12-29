// Reusable solids. Stone and metal share a shader but have different silhouettes.
import { THREE as T, U, V, rnd, clamp, ease, outC } from './gfx.js';
import { relics } from './relics.js';
const TAU=Math.PI*2, seed=rnd(710);
function surface(kind) {
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:true,
    uniforms:{kind:{value:kind},t:U.time,sky:U.paper,c:{value:new T.Color()},a:{value:1},heat:{value:1},salt:{value:0},big:{value:0}},
    vertexShader:`
      varying vec3 p,viewP,world;
      void main(){p=position;world=(modelMatrix*vec4(p,1.)).xyz;
        viewP=(modelViewMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*vec4(viewP,1.);}`,
    fragmentShader:`
      varying vec3 p,viewP,world;
      uniform vec3 c; uniform float kind,t,sky,a,heat,salt,big;
      float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
      float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
      void main(){
        float alpha=a*(1.-smoothstep(5.85,6.48,world.y));if(alpha<.025)discard;
        vec3 n=normalize(cross(dFdx(viewP),dFdy(viewP))),e=normalize(-viewP);
        float rim=1.-abs(dot(n,e)),l=dot(n,vec3(-.6,.76,.23));
        vec3 col,hot=mix(c,vec3(1.,.92,.71),.65);
        if(c.b>c.r)hot=mix(c,vec3(.74,.94,1.),.7);
        if(kind<.5){
          // Cleavage planes in object space. Hot seams cool towards charcoal.
          vec3 q=p*vec3(1.22,2.45,1.56)*mix(1.,.36,big)+salt;
          q.x+=.18*abs(fract(q.y*1.8)-.5)+.37*q.z;
          float u=abs(fract(q.y+.36*q.x+.23*abs(fract(q.z*1.7)-.5)+.19*sin(q.x*6.))-.5);
          float r=abs(fract(q.z-.7*q.x+.41*q.y+.23*sin(q.y*5.))-.5);
          float seam=min(u,r+step(.58,fract(q.y*.46))*.2);
          float vein=1.-smoothstep(.01,(.038+.028*heat)*mix(1.,.55,big),seam);
          float facets=l>.52?1.:l>.08?.48:l>-.31?.2:.045;
          col=mix(vec3(.004,.003,.008),vec3(.089,.084,.101)*mix(1.,1.5,big),facets);
          col*=1.-sky*.2;
          col+=vec3(.012,.013,.018)*step(.66,fract((q.y+q.z*.35)*3.));
          col+=c*heat*(.14*step(.77,rim)+.14*(1.-smoothstep(.02,.15,seam)));
          col=mix(col,mix(c*1.48,hot*1.7,step(seam,.009)),vein*heat);
        }else{
          float spec=abs(dot(n,normalize(vec3(.3,.6,.75))));
          col=l<-.3?c*.19:l<.12?c*.58:l<.55?hot:vec3(1.45,1.35,1.1);
          col=mix(col,hot*1.55,max(step(.87,spec),step(.66,rim)));
          if(big>.5){
            // Giant gold: dark bronze, lit faces, engraved bands and one glint running through it
            float br=nz(vec2(p.x*7.+p.y*.6,p.y*.9))*.6+nz(p.xy*vec2(2.1,1.3))*.4;
            vec3 face=mix(c*(.42+.25*sky),mix(c,hot,.62+.2*sky)*1.08,smoothstep(.22,.78,br));
            col=l<-.25?c*(.09+.2*sky):l<.18?c*(.30+.32*sky):l<.52?face:hot*1.12;
            float eng=abs(fract(p.y*.62+.2)-.5);
            col=mix(col,c*.16,step(eng,.022)+step(abs(eng-.07),.010));
            col=mix(col,hot*1.35,step(.80,rim));
            col+=hot*1.2*step(abs(fract(p.x*.16+p.y*.13-t*1.35)-.5),.035);
          }
          col*=mix(.58,1.,heat);
        }
        gl_FragColor=vec4(col,alpha);
      }`
  }); m.forceSinglePass=true; return m;
}
function lattice(rows,n){
  const g=new T.BufferGeometry(),ix=[],uv=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<n;j++){
    uv.push(i/rows,j/n);
    if(i===rows)continue;
    const a=i*n+j,b=i*n+(j+1)%n;
    ix.push(a,b,a+n,a+n,b,b+n);
  }
  g.setIndex(ix);
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(3*(rows+1)*n),3));
  return g;
}
function mineral(metal){
  const n=metal?4:6,g=lattice(5,n),p=g.attributes.position;
  const profile=metal?[[0,-.5],[.5,-.34],[1,-.21],[.78,-.12],[.32,.32],[0,.5]]:
    [[0,-.58],[.81,-.36],[1,-.15],[.88,.14],[.59,.32],[0,.64]];
  const tipX=seed()-.5,tipZ=seed()-.5;
  for(let i=0;i<6;i++)for(let j=0;j<n;j++){
    const [r,y]=profile[i],k=TAU*j/n+(metal?0:seed()*.56),w=r*(metal?1:.62+.72*seed());
    const x=metal?0:tipX*y*1.65,z=metal?0:tipZ*y;
    p.setXYZ(i*n+j,x+w*Math.cos(k),y+(metal?0:(seed()-.5)*r*.29),z+w*Math.sin(k)*(metal?.48:1));
  }
  g.computeVertexNormals();return g;
}
export function solids({pool,run,X,sv,loose}){
  const stones=Array.from({length:5},()=>mineral(false)),metal=mineral(true);
  let i=0;
  const make=(g,k)=>{const m=new T.Mesh(g,surface(k));m.frustumCulled=false;m.renderOrder=4;return m};
  const basalt=pool(22,()=>make(stones[i++%5],0)),gold=pool(18,()=>make(metal,1));
  const configure=(m,L)=>{const u=m.material.uniforms;u.c.value.copy(L.c);u.salt.value=Math.random()*6;return u};
  const up=V(0,1,0),dir=V();
  // Shed separate tumbling chunks. They settle on the floor, then sink into it.
  const rubble=pool(46,()=>make(stones[i++%5],0));
  function breakRock(B,w,h,L,spin,count=4){
    const n=sv.reduced?2:count;
    for(let j=0;j<n;j++){
      const m=rubble(),u=configure(m,L),side=j%2?spin:-spin;
      const dx=side*(.51+Math.random()*2.34),dz=Math.random()*1.75-.9;
      const rise=.35+Math.random()*1.25,r=Math.min(1.12,.34*w+.084*h)*(.58+Math.random()*.69);
      const time=.37+Math.random()*.25,life=time+.56+Math.random()*.46;
      const pos=m.position;m.userData.rubble=true;pos.copy(B);
      loose(m,life,(t,dim)=>{
        const f=clamp(t/time),q=1-ease((t-life+.44)/.44);
        pos.copy(B).addScaledVector(X.rt,dx*outC(f)).addScaledVector(X.tc,dz*f);
        pos.y=Math.max(.06,B.y*(1-f*f)+4*f*(1-f)*rise)+.09*r;
        m.rotation.set(j+f*5,spin*f*3,side*(.33+f*4));
        m.scale.set(r*q*.85,r*q*(1.46-f*.91),r*q*.74);
        u.a.value=dim*q;u.heat.value=.91*(1-f)+.08*q;
      });
    }
  }
  function rock(A,B,w,h,angle,T,L,flight=0,spin=1){
    w*=L.mass??1;h*=Math.sqrt(L.mass??1);
    const m=basalt(),u=configure(m,L),toss=flight!==0;
    let smashed=false;
    run(m,T+.56,(t,k,active)=>{
      const g=clamp(t/T),q=clamp((t-T)/.56),fade=1-ease((q-.19)/.75);
      m.position.lerpVectors(A,B,toss?g*g:outC(g));
      m.position.addScaledVector(X.rt,flight*q);
      m.position.y+=toss?(1.55*q-4.4*q*q):(-h*q*q-.25*q);
      m.rotation.set(.09*spin,.48+spin*q,angle+(1-g)*spin*.34+q*spin*(toss?3:.35),'ZXY');
      const r=(.34+.66*outC(g))*fade;
      m.scale.set(w*r*1.14,h*r,w*r*.89);
      u.a.value=k*fade;u.heat.value=(.66+.34*g)*(1-q);
      if(active&&!smashed&&t>=T+.018){
        smashed=true;breakRock(B,w,h,L,spin,w>.88?5:3);
      }
    });
  }
  function shard(A,B,w,h,T,L,drift=.22){
    w*=L.mass??1;h*=L.mass??1;
    const m=gold(),u=configure(m,L);
    m.quaternion.setFromUnitVectors(up,dir.subVectors(B,A).normalize());m.rotateY(.7);
    run(m,T+.53,(t,k)=>{
      const e=clamp(t/T),f=clamp((t-T)/.53),g=outC(t/.065)*(1-ease((f-.28)/.72));
      m.position.lerpVectors(A,B,e*e).addScaledVector(X.rt,drift*outC(f));
      m.position.y-=f*f*1.93;m.scale.set(w*g,h*g,w*g);
      u.heat.value=1-f;u.a.value=k*(1-f*f);
    });
  }
  return {rock,shard,breakRock,...relics({pool,make:(g,k)=>{const m=make(g,k);m.material.uniforms.big.value=1;return m},run,X,breakRock})};
}
