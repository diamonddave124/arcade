// Giant objects the combos are built around: gold weapons, stone bodies. One silhouette each, so versions read apart at a glance.
import { THREE as T, rnd } from './gfx.js';
const e=new T.Euler(),q=new T.Quaternion(),m4=new T.Matrix4(),one=new T.Vector3(1,1,1);
const put=(g,x=0,y=0,z=0,rx=0,ry=0,rz=0,s)=>{g.applyMatrix4(m4.compose(new T.Vector3(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),s||one));return g};
const box=(w,h,d,...a)=>put(new T.BoxGeometry(w,h,d),...a), cyl=(a,b,h,n,...r)=>put(new T.CylinderGeometry(a,b,h,n),...r), flat=z=>new T.Vector3(1,1,z);
function merge(list,rough=0,seed=5){
  const p=[],u=[];
  for(const g0 of list){const g=g0.index?g0.toNonIndexed():g0;p.push(...g.attributes.position.array);u.push(...(g.attributes.uv?g.attributes.uv.array:new Array(g.attributes.position.count*2).fill(0)))}
  // the same corner always moves the same way, so stone stays watertight
  if(rough){const h=(x,y,z,k)=>{const s=Math.sin(Math.round(x*50)*12.98+Math.round(y*50)*78.23+Math.round(z*50)*37.7+k*9.1+seed)*43758.5;return s-Math.floor(s)-.5};
    for(let i=0;i<p.length;i+=3){const [x,y,z]=[p[i],p[i+1],p[i+2]];p[i]+=h(x,y,z,1)*rough;p[i+1]+=h(x,y,z,2)*rough;p[i+2]+=h(x,y,z,3)*rough}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.computeVertexNormals();return g;
}
const kite=(pts,d)=>{const g=new T.ExtrudeGeometry(new T.Shape(pts.map(p=>new T.Vector2(...p))),{depth:d,bevelEnabled:true,bevelSize:.05,bevelThickness:.06,bevelSegments:1});g.translate(0,0,-d/2);return g};
const G={
  // tip at the origin, pommel five metres up
  sword:()=>merge([cyl(.40,.46,2.5,4,0,2.25,0,0,0,0,flat(.34)),cyl(.46,.0,1,4,0,.5,0,0,0,0,flat(.34)),box(1.9,.2,.3,0,3.58),box(.2,.5,.26,-.92,3.68,0,0,0,.35),box(.2,.5,.26,.92,3.68,0,0,0,-.35),cyl(.1,.1,1,6,0,4.1),cyl(.0,.24,.24,4,0,4.72),cyl(.24,.0,.24,4,0,4.5)]),
  // slanted edge at the bottom, like a guillotine
  blade:()=>merge([kite([[-1.5,.95],[1.5,0],[1.5,1.7],[-1.5,1.7]],.14),box(3.5,.36,.4,0,1.9),box(.24,.7,.5,-1.62,1.85),box(.24,.7,.5,1.62,1.85)]),
  // swings about the foot of its handle
  gavel:()=>merge([cyl(.1,.13,4,6,0,2),cyl(.72,.72,1.5,8,0,4,0,0,0,Math.PI/2),cyl(.84,.84,.24,8,-.74,4,0,0,0,Math.PI/2),cyl(.84,.84,.24,8,.74,4,0,0,0,Math.PI/2),box(.4,1.2,.9,0,4)]),
  pointer:()=>merge([cyl(.13,.09,1.9,4,0,.95),kite([[-.12,1.7],[-.42,2.15],[0,3.05],[.42,2.15],[.12,1.7]],.08),cyl(.26,.26,.2,8,0,0,0,Math.PI/2)]),
  halo:()=>{const l=[new T.TorusGeometry(1.25,.1,4,26)];for(let i=0;i<12;i++){const a=i/12*Math.PI*2,h=i%3?.42:.95;l.push(cyl(0,.13,h,4,Math.sin(a)*(1.3+h/2),Math.cos(a)*(1.3+h/2),0,0,0,-a))}return merge(l)},
  shackle:()=>{const l=[put(new T.TorusGeometry(1,.17,5,18),0,0,0,Math.PI/2)];for(let i=0;i<6;i++){const a=i/6*Math.PI*2;l.push(cyl(0,.13,.34,4,Math.sin(a)*1.27,0,Math.cos(a)*1.27,Math.PI/2,a,0))}l.push(box(.42,.52,.24,0,0,1.12));return merge(l)},
  // flies towards -x
  arrow:()=>merge([cyl(.07,.07,4,5,.4,0,0,0,0,Math.PI/2),cyl(.0,.42,1.15,4,-2.1,0,0,0,0,Math.PI/2,new T.Vector3(1,1,.45)),box(.9,.5,.05,2.2,.2,0,0,0,-.3),box(.9,.5,.05,2.2,-.2,0,0,0,.3),box(.9,.05,.5,2.2,0,.2,0,.3)]),
  petal:()=>merge([kite([[0,0],[-.16,.5],[-.36,2.9],[0,3.75],[.36,2.9],[.16,.5]],.03)]),
  column:()=>merge([cyl(.52,.6,3.9,9,0,2.3),box(1.6,.36,1.6,0,.18),box(1.3,.26,1.3,0,.48),cyl(.8,.55,.4,9,0,4.4),box(1.7,.36,1.7,0,4.76)],.1),
  slab:()=>merge([put(new T.BoxGeometry(1.9,3.9,.8,2,5,1),0,0),cyl(.0,1.32,1.0,4,0,2.42,0,0,Math.PI/4,0,flat(.42)),cyl(1.32,0,.8,4,0,-2.3,0,0,Math.PI/4,0,flat(.42))],.16),
  half:()=>{const s=new T.SphereGeometry(1,5,6,-Math.PI/2,Math.PI);const c=put(new T.CircleGeometry(1,9),0,0,0,0,Math.PI);return merge([s,c],.2)},
};
const COUNT={petal:7,shackle:3,pointer:2,column:2,half:2},STONE={column:1,slab:1,half:1,hand:1};
export function relics({pool,make,run,X,L0,breakRock}){
  const P={},get=n=>{ if(!P[n]){const g=G[n]();P[n]=pool(COUNT[n]||1,()=>make(g,STONE[n]?0:1))} return P[n]()};
  // A stone hand with fingers that really close. curl 0 is open, 1 is a fist
  const palm=merge([box(1.45,1.3,.62,0,.95),box(1.0,1.9,.82,0,-.5),box(1.25,.3,1.0,0,-.05)],.12,3),bone=merge([box(.31,.86,.36,0,.4)],.07,8),tipG=merge([box(.27,.62,.31,0,.3),cyl(0,.17,.3,4,0,.72)],.05,2);
  const hands=pool(1,()=>{const h=new T.Group(),b=make(palm,0),mt=b.material;h.add(b);h.fingers=[];h.mat=mt;
    const add=(x,y,z,rz,s)=>{const a=new T.Group(),c=new T.Group();a.position.set(x,y,z);a.rotation.z=rz;a.scale.setScalar(s);const m1=new T.Mesh(bone,mt),m2=new T.Mesh(tipG,mt);c.position.y=.82;a.add(m1,c);c.add(m2);h.add(a);for(const m of [m1,m2]){m.frustumCulled=false;m.renderOrder=4}h.fingers.push([a,c])};
    add(-.54,1.55,0,.16,.95);add(-.18,1.62,0,.05,1.08);add(.18,1.62,0,-.05,1.04);add(.54,1.55,0,-.16,.86);add(.78,.85,.1,-.95,.95);return h});
  const curl=(h,k)=>h.fingers.forEach(([a,c],i)=>{a.rotation.x=(i===4?.55:1.45)*k+.12;c.rotation.x=(i===4?.7:1.65)*k+.18;if(i===4)a.rotation.z=-.95+1.15*k});
  // Firebird: two wings on hinges, a body and three tail feathers
  const wingG=merge([kite([[0,.18],[.8,.72],[1.9,.95],[3.1,.55],[2.55,.32],[2.75,-.05],[2.0,.02],[2.05,-.45],[1.35,-.22],[1.2,-.66],[.6,-.36],[0,-.3]],.05)]);
  const bodyG=merge([kite([[0,1.35],[.17,.95],[.13,.75],[.36,.3],[.2,-.7],[0,-.95],[-.2,-.7],[-.36,.3],[-.13,.75],[-.17,.95]],.16),kite([[0,-.7],[.2,-1.9],[0,-2.6],[-.2,-1.9]],.04),put(kite([[0,-.6],[.15,-1.7],[0,-2.1],[-.15,-1.7]],.04),0,0,0,0,0,.42),put(kite([[0,-.6],[.15,-1.7],[0,-2.1],[-.15,-1.7]],.04),0,0,0,0,0,-.42)]);
  const birds=pool(1,()=>{const b=new T.Group(),m=make(bodyG,1),mt=m.material;b.mat=mt;b.add(m);b.w=[1,-1].map(s=>{const a=new T.Group(),k=new T.Mesh(wingG,mt);k.frustumCulled=false;k.renderOrder=4;a.position.set(s*.15,.15,0);a.scale.x=s;a.add(k);b.add(a);return a});return b});
  for(const n of Object.keys(G))get(n);
  return {curl,
    // name, seconds to arrive, seconds it stays, pose(mesh, time, 0..1 arrival)
    relic(name,time,stay,L,pose,o={}){
      const m=name==='hand'?hands():name==='bird'?birds():get(name),u=(m.mat||m.material).uniforms,stone=STONE[name];u.c.value.copy(L.c);u.salt.value=Math.random()*6;let broken=false;m.position.set(0,-20,0);
      run(m,time+stay+.34,(t,k,active)=>{const g=Math.min(1,t/time),f=Math.max(0,(t-time-stay)/.34);pose(m,t,g);m.position.y-=f*f*(stone?2.1:.7);u.heat.value=stone?(.55+.45*g)*(1-.8*f):1-.5*f;u.a.value=k*Math.min(1,t/.04)*(1-f*f);
        if(active&&stone&&!broken&&f>0&&o.crumble!==0){broken=true;breakRock(m.position.clone().setY(Math.max(.5,Math.min(2.6,m.position.y))),.9,3,L,1,o.crumble||4)}});
      return m;
    }};
}
