import { stingMoves, waveSpeed } from '../src/sting.js';
import { bladeMoves, inkSpeed } from '../src/duel.js';
import { Sim, angDiff } from '../src/sim.js'; import { WEAPONS, PLAYER as P, ATTACKS as A, BOSS as B, TIERS } from '../src/data.js';
const L=(a,b,k)=>a+(b-a)*k; export const rngOf=q=>()=>(q=(q*16807)%2147483647)/2147483647;
// q = skill 0..1. o = style overrides
export function human(q,o={}){ return { sd:L(.15,.035,q), miss:L(.34,.015,q), react:L(.42,.27,q), greed:L(.55,.04,q), apm:L(4.2,8,q), wrong:L(.3,.02,q), parry:.5, atk:'mix', heavyPunish:L(.15,.95,q), hes:L(.55,.05,q), skills:L(.25,1,q), timing:L(0,.8,q), healSense:L(.35,1,q), ...o }; }
export class H { constructor(s,h,r){this.pend=null;Object.assign(this,{s,h,r,seen:new Map(),g:0,cd:0,hv:0,rise:0});}
 n(){let x=0;for(let i=0;i<6;i++)x+=this.r();return (x-3)*1.41*this.h.sd;}
 threats(){const s=this.s,b=s.b,p=s.p,o=[],c=b.act,d=s.dist();
  if(s.sting && c) {
    if (c.wave) {
      const w = c.wave;
      o.push({k:w,id:c.id,t:Math.max(0,w.start-c.t)+(Math.hypot(p.x-w.x,p.z-w.z)-w.r-.38)/waveSpeed,age:c.t});
    } else if (!c.done && c.id!=='acid') {
      o.push({k:c,id:c.id,parry:stingMoves[c.id].parry,t:c.tell-c.t,age:c.t});
    }
  } else if(s.duel && c && !c.done) {
    const flight = c.id === 'ink' ? (d - .55 - (c.travel || 0)) / inkSpeed : 0;
    o.push({ k:c, id:c.id, parry:bladeMoves[c.id].parry, t:Math.max(0,c.tell-c.t)+flight, age:c.t });
  } else if(c&&!c.done){const rel=angDiff(Math.atan2(p.x-b.x,p.z-b.z),b.yaw); if(c.pose==='sweep'&&c.stage<3&&(d<7.6||c.t<c.tell-.2))o.push({k:c,id:c.id,parry:c.id==='sweep',t:c.tell-c.t+.13,age:c.t}); if((c.id==='hammer'||c.id==='clash')&&c.stage<2)o.push({k:c,id:c.id,parry:c.id==='clash',t:c.tell-c.t,age:c.t}); if(c.id==='leap'&&c.stage<2)o.push({k:c,id:c.id,t:c.tell-c.t,age:c.t}); if(c.id==='beam'&&c.stage<3)o.push({k:c,id:c.id,t:c.stage<2?c.tell-c.t+.6:Math.max(0,(rel-s.beam.rel)*c.side/2.5),age:c.t});}
  const h=s.hand; if(h.state==='aim'||(h.state==='stab'&&!h.done))o.push({k:'h'+s.handN,id:'hand',parry:true,t:(h.state==='aim'?h.tell-h.t:-h.t)+.14,age:h.state==='aim'?h.t:9});
  for(const z of s.zones){const m=Math.hypot(p.x-z.x,p.z-z.z)-z.r;if(m<.25)o.push({k:z,id:z.id,zone:z,t:z.warn-z.t,age:z.t,m});}
  for(const r of s.rings)if(!r.done)o.push({k:r,id:'ring',t:(d-r.r)/A.gaze.speed,age:9}); return o.sort((a,b)=>a.t-b.t);}
 input(D){const s=this.s,p=s.p,b=s.b,h=this.h,i={mx:0,mz:0,press:{},hold:{}},y=s.toBoss(),d=s.dist(),fx=Math.sin(y),fz=Math.cos(y),sx=fz,sz=-fx; this.cd-=D;this.g-=D; if(this.g>0)i.hold.guard=true;
  if(p.state==='clash'){if(this.cd<=0){i.press.light=true;this.cd=1/h.apm*(.7+this.r()*.6);}return i;}
  if(p.state==='charge'){const th=this.threats()[0];i.hold.heavy=p.t<s.W.heavy.charge+.03&&this.hv;if(!th||th.t>.35)return i;i.hold.heavy=false;}
  const th=this.threats();let danger=false;
  if(h.spam){this.sp=(this.sp||0)-D;if(this.sp<=0){this.sp=h.spam*(.8+this.r()*.4);i.mx=sx;i.mz=sz;i.press[h.spamKey||'dodge']=true;if(h.spamKey==='guard')this.g=.2;return i;}}
  for(const t of th){let m=this.seen.get(t.k);if(!m){m={miss:this.r()<h.miss,mode:t.parry&&this.r()<h.parry?'p':'d',at:0,done:false};if(this.r()<h.wrong*.5)m.mode=m.mode==='p'?'d':'p';if(!t.parry&&m.mode==='p'&&this.r()>.35)m.mode='d';m.at=(m.mode==='p'?.11:.14)+this.n()+(h.bias||0);this.seen.set(t.k,m);}
   if(m.miss||h.noDef)continue; if(t.age<h.react)continue; if(t.t<.5)danger=true; if(m.done)continue;
   if(t.zone){const z=t.zone,a=p.x-z.x,c=p.z-z.z,n=Math.hypot(a,c)||1,need=(z.r-n+.3)/5.4;i.mx=n>.2?a/n:sx;i.mz=n>.2?c/n:sz;if(need>t.t&&t.t<.28){i.press.dodge=true;m.done=true;}continue;}
   if(t.t<=m.at){m.done=true;if(m.mode==='p'){i.press.guard=true;this.g=.25;i.hold.guard=true;}else{const g=this.r()<.5?1:-1,bk=this.r()<(h.back??.15);i.mx=bk?-fx:sx*g;i.mz=bk?-fz:sz*g;i.press.dodge=true;}return i;}}
  if(h.pacifist){if(!i.mx){i.mx=sx-fx*(d<9?.6:0);i.mz=sz-fz*(d<9?.6:0);}return i;}
  if(this.pend){const q=this.pend;q.t-=D;if(q.t<=0||th.some(t=>t.t<.4)&&!s.b.headDown)this.pend=null;else{if(s.p.did||s.p.state==='free'){this.pend=null;i.press[q.k]=true;this.hv=0;this.cd=.2;}return i;}}
  if(danger&&this.r()>h.greed)return i;
  if(b.state==='finish'){i.press.light=true;if(d>6){i.mx=fx;i.mz=fz;}return i;}
  if(p.hp<p.maxHp*.45&&p.flasks&&p.state==='free'&&(d>5||b.headDown||b.state==='stagger'||!th.length)&&this.r()<h.healSense*.12){i.press.heal=true;return i;}
  const open=b.headDown||b.state==='stagger';
  if(b.state==='stagger'&&!b.execd&&b.t>h.react+.5&&d<8){if(this.r()<.12)i.press.exec=true;}
  if(!i.mx&&d>s.W.reach-.35+(open?1:0)&&!b.air){i.mx=fx;i.mz=fz;}
  if(h.hitrun&&!open){if(p.combo>=h.hitrun-1&&p.state!=='free'){}}
  if(h.links&&!b.air&&this.cd<=0&&p.state!=='star'&&d<7){const af=n=>p.surge>=n||p.od>1;if(p.riftT>0&&af(2)&&this.r()<h.links){i.press.s2=true;this.cd=.15;return i;}if(s.starReady&&af(1)&&this.r()<h.links){i.press.s1=true;this.cd=.15;return i;}if(s.wave&&this.r()<h.links&&(!th.length||th[0].t>1.1||open)&&d<s.W.reach+.6){i.press.heavy=true;this.hv=1;i.hold.heavy=true;this.cd=.15;return i;}}
  if(d<s.W.reach+1.1&&this.cd<=0&&!b.air){if(!open&&p.state==='free'&&this.r()<h.hes){this.cd=.45+this.r()*.6;return i;}this.cd=1/h.apm*(.7+this.r()*.6); if(p.st<h.stMin??0)return i;
   if(h.skills&&this.r()<h.skills*.35){if(p.surge>=5&&!h.noOD){i.press.s3=true;return i;}if(h.use)for(const k of h.use){this.lu=this.lu||{};const since=n=>s.time-(this.lu[n]??-9);
     if(!(k==='s1'?p.surge>=(h.smart?3:1):p.surge>=2))continue;
     if(h.smart&&!(k==='s1'?since('s1')>4:k==='s2'?since('s1')>.5&&since('s1')<4:!b.act&&!b.queue.length))continue;
     this.lu[k]=s.time;i.press[k]=true;return i;}}
   if(h.links&&s.p.pv==='light'&&s.p.pvT>0&&h.atk==='mix'&&this.r()<h.links*.22){if(p.state==='atk'&&!p.did&&this.r()<h.timing){this.pend={k:'heavy',t:.4};return i;}i.press.heavy=true;this.hv=0;return i;}
   if(h.atk==='heavy')i.press.heavy=true,this.hv=0; else if(h.atk==='charged'||(h.atk==='mix'&&open&&this.r()<h.heavyPunish*.7)){i.press.heavy=true;this.hv=1;i.hold.heavy=true;} else i.press.light=true;}
  return i;}}
export function fight(q,o={},st={},seed=1,hook){const r=rngOf(seed*7919+13);const T={src:{},deal:{},ph:[0,0,0],att:0,idle:0,cue:{}};const s=new Sim((e,d)=>{if(e==='hurt')T.src[d.id]=(T.src[d.id]||0)+1;if(e==='tell')T.cue[d.id]=(T.cue[d.id]||0)+1;if(e==='hit')T.deal[d.kind]=(T.deal[d.kind]||0)+d.dmg;if(e==='stagger')T.stag=(T.stag||0)+1;if(e==='block')T.block=(T.block||0)+1;if(e==='noStamina')T.ns=(T.ns||0)+1;if(e==='heal')T.heal=(T.heal||0)+1;if(e==='drink')T.drink=(T.drink||0)+1;hook&&hook(s,e,d);},r);s.stats={str:0,vit:0,foc:0,weapon:'sword',tier:0,...st};s.reset();s.running=true;const b=new H(s,human(q,o),r);let n=0;while(!s.over&&n<60*420){s.step(1/60,b.input(1/60));T.ph[s.b.phase]+=1/60;if(['atk','heavy','charge'].includes(s.p.state))T.att++;if(s.p.st<8)T.low=(T.low||0)+1;n++;}return{win:s.over==='finisher',to:!s.over,t:s.time,left:s.b.hp/s.b.maxHp,phase:s.b.phase,...s.s,...T,n};}
export const many=(N,...a)=>Array.from({length:N},(_,i)=>fight(a[0],a[1],a[2],i+1));
export const av=(R,f)=>R.length?R.reduce((x,r)=>x+(f(r)||0),0)/R.length:0; export const sum=R=>{const W=R.filter(r=>r.win),F=R.filter(r=>!r.win);return `win ${(W.length/R.length*100).toFixed(0).padStart(3)}%  left ${(av(F,r=>r.left)*100).toFixed(0).padStart(3)}%  time ${av(R,r=>r.t).toFixed(0).padStart(3)}s  hits ${av(R,r=>r.hits).toFixed(1)}  parry ${av(R,r=>r.parries).toFixed(1)}  pdodge ${av(R,r=>r.perfects).toFixed(1)}  stag ${av(R,r=>r.stag).toFixed(1)}${R.some(r=>r.to)?' TIMEOUT '+R.filter(r=>r.to).length:''}`};
