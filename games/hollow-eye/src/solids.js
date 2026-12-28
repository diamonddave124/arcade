// Reusable solids. Stone and metal share a shader but have different silhouettes.
// Ink grows along a moving cubic spine, with a twisting, fluted cross section.
import { THREE as T, U, V, rnd, clamp, ease, outC } from './gfx.js';
import { relics } from './relics.js';
const N=32, sides=7, TAU=Math.PI*2, seed=rnd(710);
function surface(kind) {
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:true,
    uniforms:{kind:{value:kind},t:U.time,sky:U.paper,c:{value:new T.Color()},a:{value:1},heat:{value:1},salt:{value:0},big:{value:0}},
    vertexShader:`
      varying vec3 p,viewP,world,wetN; varying vec2 v;
      void main(){v=uv;wetN=normalMatrix*normal;p=position;world=(modelMatrix*vec4(p,1.)).xyz;
        viewP=(modelViewMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*vec4(viewP,1.);}`,
    fragmentShader:`
      varying vec3 p,viewP,world,wetN; varying vec2 v;
      uniform vec3 c; uniform float kind,t,sky,a,heat,salt,big;
      float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
      float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
      void main(){
        float alpha=a*(1.-smoothstep(5.85,6.48,world.y));if(alpha<.025)discard;
        vec3 n=normalize(cross(dFdx(viewP),dFdy(viewP))),e=normalize(-viewP);
        if(kind>1.5)n=normalize(wetN);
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
        }else if(kind<1.5){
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
        }else{
          // Brush ink: matt black, dry bristle streaks along the stroke, torn edges, a wet lip that catches the light.
          float ang=v.y*6.2832,len=v.x*9.-t*1.7+salt*3.;
          float st=nz(vec2(len*.55,ang*2.6+salt))*.6+nz(vec2(len*1.7,ang*6.+salt*2.))*.4;
          float blot=nz(world.xy*3.1+vec2(world.z*2.,-t*.8));
          float edge=smoothstep(.38,.97,rim);
          if(edge*1.15+(1.-st)*.42+(1.-blot)*.22+smoothstep(.72,1.,v.x)*.22>1.36)discard;
          col=mix(vec3(.004,.003,.007),vec3(.030,.024,.034),step(.60,st));
          float lip=smoothstep(.50,.72,edge+.30*(st-.5))*step(.34,blot);
          col=mix(col,c*vec3(.62,.42,.40),lip*.85*heat);
          col=mix(col,c*1.25,step(.80,edge+.34*(st-.5))*step(.47,blot)*heat);
          float wet=dot(reflect(-e,n),vec3(-.36,.68,.62));
          col=mix(col,vec3(.82,.76,.66),step(.955,wet+.05*st)*step(.62,blot));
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
export function solids({pool,run,X,cam,M,sv,loose}){
  const stones=Array.from({length:5},()=>mineral(false)),metal=mineral(true);
  let i=0;
  const make=(g,k)=>{const m=new T.Mesh(g,surface(k));m.frustumCulled=false;m.renderOrder=4;return m};
  const basalt=pool(22,()=>make(stones[i++%5],0)),gold=pool(18,()=>make(metal,1));
  // Each ink draw includes a main arm and two diverging fingers.
  const roots=pool(7,()=>{
    const g=lattice(N,sides),indices=Array.from(g.index.array),stride=(N+1)*sides;
    const pendant=lattice(6,sides),ds=7*sides;
    const indices3=[0,1,2].flatMap(k=>indices.map(j=>j+k*stride));
    const uv=Array.from(g.attributes.uv.array),all=uv.concat(uv,uv);
    for(let j=0;j<5;j++){
      const start=stride*3+j*ds;
      indices3.push(...Array.from(pendant.index.array,x=>x+start));
      all.push(...pendant.attributes.uv.array);
    }
    g.setIndex(indices3);
    g.setAttribute('uv',new T.Float32BufferAttribute(all,2));
    for(const key of ['position','normal'])g.setAttribute(key,new T.BufferAttribute(new Float32Array(all.length*1.5),3).setUsage(T.DynamicDrawUsage));
    return make(g,2)
  });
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
  const a=V(),b=V(),d=V(),p=V(),normal=V(),bin=V();
  const ring=Array.from({length:sides},(_,j)=>[Math.sin(TAU*j/sides),Math.cos(TAU*j/sides)]);
  // Bends are in world coordinates, so a moving camera can look around the coils.
  // A fine neck supports a heavy bead. The neck pinches off before the ink falls.
  const dropProfile=[[0,1.32],[.31,.42],[.61,.27],[.78,.65],[.89,1],[.965,.71],[1,.01]];
  function ink(A,B,C,D,w,T,L,pull=0){
    w*=(L.mass??1)*1.055;
    const m=roots(),u=configure(m,L),pos=m.geometry.attributes.position,norm=m.geometry.attributes.normal;
    let next=0;
    const phase=u.salt.value;
    run(m,T+.69,(t,k,active)=>{
      const g=outC(t/T),q=clamp((t-T)/.69),fade=1-ease((q-.36)/.64);
      const lurch=Math.sin(Math.PI*q),shed=active&&t>=next&&g>.48&&q<.82;
      if(shed)next=t+(sv.reduced?.13:.07);
      const count=3;
      m.geometry.setDrawRange(0,(count*N+(sv.reduced?0:30))*6*sides);
      for(let j=0;j<=N;j++){
        const r=j/N,v=r*g*(1-.28*ease((q-.51)/.49)),h=1-v;
        a.lerpVectors(A,B,v);b.lerpVectors(B,C,v);d.lerpVectors(C,D,v);
        a.lerp(b,v);d.lerpVectors(b,d,v);p.lerpVectors(a,d,v);
        p.y-=q*q*1.66*v;
        p.addScaledVector(X.rt,pull*lurch*v*v*.53);
        d.sub(a).normalize();
        normal.crossVectors(d,Math.abs(d.dot(X.tc))>.965?up:X.tc).normalize();
        bin.crossVectors(d,normal);
        const knot=Math.sin(27*v-15*t+phase),curl=Math.sin(14*v-10*t+phase);
        const size=w*g*fade*(.23+.77*Math.pow(Math.sin(Math.PI*r),.32))*(1-.55*r*r)*(.80+.26*knot+.22*curl+.16*Math.sin(61*v+phase*3));
        const fork=g*fade*w*(Math.sin(r*3.04)*1.3+.76*r);
        const twist=12*v-9*t+phase,tail=ease((r-.66)/.34);
        for(let branch=0;branch<count;branch++){
          const sign=branch===1?1:branch===2?-1:0,amp=sign*fork;
          const off=amp*(1.12+.32*curl-.84*tail)+w*.19*knot;
          const depth=amp*Math.sin(twist)+tail*sign*.5*g;
          const x=p.x+normal.x*off+bin.x*depth;
          const drip=Math.max(0,Math.sin(23*r+phase))**7;
          const y=p.y+normal.y*off+bin.y*depth+sign*tail*.74*g-.22*w*curl
            -drip*(.18+q*.74)*g;
          const z=p.z+normal.z*off+bin.z*depth;
          const thick=size*(branch?.249+.115*curl:.87)*(1-.31*tail);
          if(!branch && !sv.reduced && j>=4 && j%6===4 && j<30){
            const h=(j-4)/6,u=(t*2.07+h*.37+phase)%1;
            const ext=g*(.68+1.88*u*u+.3*Math.sin(h*3.7+phase)),detach=ease((u-.75)*4);
            const rad=g*fade*(.15+.069*w)*(1-.55*detach);
            const back=thick*.62;
            for(let row=0;row<7;row++){
              const [f,width]=dropProfile[row];
              const R=rad*width*(row<3?1-detach:1),ix=(3*(N+1)+7*h+row)*sides;
              const Y=y-back-f*ext-detach*.76,X0=x+f*.11*knot,Z=z+back;
              for(let l=0;l<sides;l++){
                const [dx,dz]=ring[l];norm.setXYZ(ix+l,dx,.38-row*.12,dz);
                pos.setXYZ(ix+l,X0+dx*R,Math.max(.046,Y),Z+dz*R);
              }
            }
          }
          if(!branch && shed && (j===9||j===21||j===29)){
            M.puff('ink',x,y-.14,z,.53*knot,-2.13+curl,.25,.21+.18*w,.11,.51,L.c,{g:15,st:3.1,tag:1});
            if(!sv.reduced)M.puff('ink',x,y,z,7.3*knot,4.3*curl,1,.22,.09,.57,L.c,{g:17,st:1.25,tag:1});
          }
          for(let l=0;l<sides;l++){
            const [ux,uy]=ring[l],xx=ux*thick,yy=uy*thick*.89;
            const ix=(branch*(N+1)+j)*sides+l;
            const nx=normal.x*xx+bin.x*yy,ny=normal.y*xx+bin.y*yy,nz=normal.z*xx+bin.z*yy;
            norm.setXYZ(ix,nx,ny,nz);pos.setXYZ(ix,x+nx,Math.max(.04,y+ny),z+nz);
          }
        }
      }
      norm.needsUpdate=pos.needsUpdate=true;u.heat.value=fade;u.a.value=k*fade;
    });
  }
  return {rock,shard,ink,breakRock,...relics({pool,make:(g,k)=>{const m=make(g,k);m.material.uniforms.big.value=1;return m},run,X,breakRock})};
}
