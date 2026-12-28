// The thirty new links. Coordinates are right / height / towards camera, in arena units.
// The sim owns the first contact. Follow-through here is entirely visual.
import { clamp, ease, outC } from './gfx.js';
import { makePieces } from './pieces.js';

export function makeLinks(env){
  const {X,at,M,sv,sim,later,audio,kick,fx,smoke,scorch,puddle,tear,moon,face,flame,wave}=env;
  // Every cast is thrown left- or right-handed at random. All helpers below work in mirrored space.
  let mir=1;
  const S0=env.materials,rock=(A,B,w,h,ang,T,L,fl=0,sp=1)=>S0.rock(A,B,w,h,ang*mir,T,L,fl*mir,sp*mir),ink=(A,B,C,D,w,T,L,pull=0)=>S0.ink(A,B,C,D,w,T,L,pull*mir),shard=(A,B,w,h,T,L,dr=.22)=>S0.shard(A,B,w,h,T,L,dr*mir);
  const P=(x,y,z=.85)=>at(x*mir,y-3,z);
  const v3=(x,y,z)=>X.rt.clone().multiplyScalar(x*mir).addScaledVector(X.tc,z).setY(y);
  const pieces=makePieces(env);
  const ice=[0x94dbff,0x338de8,0xe2f9ff];
  cast.pieces=pieces; return cast;
  function cast(lk,L,size){
    mir=Math.random()<.5?-1:1;
    const {id,v,from,to}=lk, s=Math.min(1.18,size),d=v===1?-1:1;
    const mid=P(0,3,.6),low=P(0,.2,.6);
    const both=(fn)=>{fn(d);fn(-d)};
    const prime=from==='overdrive'||sim().p.od>0;
    const hot=L.c, cold=prime?ice:[0xe5e6ee,0xaaaabb,0xfff5d9];
    const drop=(p,x,y,n=9)=>M.gush('water',p,n,v3(x,y,.25),1.9,6,.16,.36,.68,cold,{g:14,d:.65,st:1.1,tag:1});
    const tar=(p,x,y,n=10)=>M.gush('ink',p,n,v3(x,y,.27),2.1,6,.21,.5,.63,hot,{g:12,d:1,st:1.18,tag:1,box:.32});
    const fire=(p,x,y,n=11,r=1)=>M.gush('fire',p,n,v3(x,y,.28),2,8,.41*r,.96*r,.68,hot,{g:-1.2,d:2.6,st:1.15,tag:1,box:.41});
    const cinder=(p,x=0)=>{fire(p,x,.46);fx.embers(p,sv.reduced?4:10,L.em,2.8)};
    const rip=(x,y,a,len,T=.29,width=1,z=.96)=>tear(P(x,y,z),a*mir,len*1.12,L,{hold:T,fire:0,w:width*1.07});
    const root=(x,y=3,h=5,r=.49,z=.8,T=.17)=>ink(P(x,.04,z),P(x*1.32,h,z-.8),P(x*.46,h+.68,z+.6),P(0,y,z),r*s*1.22,T,L,-x*.36);
    const coiling=(x,y,T=.18,w=.55)=>{
      ink(P(x,y-2.2,.48),P(x*1.31,y+2.25,1.4),P(-x*.94,y+2.56,1.52),P(-x*.15,y-.71,.12),w*s*1.17,T,L,x*.42);
    };
    const splinter=(x,y,w=.24,t=.14,z=1)=>shard(P(x,y,z),P(x*.12,2.95+(y-3)*.13,.66),w*1.62,Math.hypot(x,y-3)*.97,t,L,-x*.36);
    const feathers=(x,y,k=3)=>{
      for(let i=0;i<(sv.reduced?2:k);i++){
        const j=i-(k-1)*.5;
        splinter(x-Math.sign(x)*Math.abs(j)*.42,y+j*1.05,.28-.04*Math.abs(j),.115+.026*i,.76+i*.18);
      }
    };
    const pillar=(x,h,w=.65,lean=.28,z=.32,T=.17)=>{
      rock(P(x,.06,z),P(x,h*.43,z),w*s,h,lean,T,L,0,Math.sign(x));
    };
    const ridge=(x,h=3.5)=>{
      const n=sv.reduced?2:3;
      for(let i=0;i<n;i++)pillar(x*(1+i*.82),h-i*.82,.69-i*.09,-x*(.31+.14*i),.36-i*.29,.125+i*.045);
    };
    const meteor=(x,y,r,T,z=.9)=>{
      for(let i=0;i<(sv.reduced?2:3);i++){
        const j=i===2?0:i===1?1:-1;
        rock(P(x+j*.57*r,y-.18*Math.abs(j),z-.38*i),P(.71*j,2.68-.36*i,.64),r*(j?.67:.81),r*(j?1.97:2.36),j*.24-x*.14,T+i*.018,L,(j||d*.5)*(2.6+.3*i),j||d);
      }
    };
    const swing=(sign,angle=.68,r=1.18)=>{
      const p=sim().p,b=sim().b,Y=Math.atan2(b.x-p.x,b.z-p.z);
      flame(p.x+Math.sin(Y)*.55,1.68,p.z+Math.cos(Y)*.55,Y,angle*sign*mir,sign*mir,L,{size:r*s,life:.63,pitch:.55});
    };
    // A silver body accelerates into the wound, rolls past it and breaks into droplets.
    function surf(A,B,C,r,a,T=.15,spin=0){
      moon(T+.64,L,(m,t)=>{
        const g=clamp(t/T),q=clamp((t-T)/.64);
        if(t<T)m.position.lerpVectors(A,B,g*g);else m.position.lerpVectors(B,C,outC(q));
        face(m,mir<0?Math.PI-a-spin*(g-.8+q):a+spin*(g-.8+q),.28*Math.sin(t*9)*mir,d*(.18+.57*q));
        m.scale.setScalar(r*s*1.39*(.22+.78*outC(t/.12))*(1-.19*q));
        return ease((q-.32)/.68);
      });
    }
    // a moon with a free path: f(t) gives [x, y, turn, scale, z, yaw], and out is when it starts to go
    const moonAt=(life,f,out=.6)=>moon(life,L,(m,t)=>{const [x,y,a,r,z=1.2,yaw=0]=f(t);m.position.copy(P(x,y,z));face(m,mir<0?Math.PI-a:a,yaw*mir,.2);m.scale.setScalar(Math.max(.01,r*s*1.39));return ease((t-life*out)/(life*(1-out)))});
    // stand a relic in the picture plane: right, height, roll, size
    const Y0=Math.atan2(X.tc.x,X.tc.z);
    const place=(m,x,y,z=.9,roll=0,k=1,yaw=0,pitch=0)=>{m.position.copy(P(x,y,z));m.rotation.set(0,Y0,0);m.rotateZ(roll*mir);m.rotateY(yaw*mir);m.rotateX(pitch);m.scale.setScalar(k*s*Math.sqrt(L.mass??1))};
    const sideMoon=(x,y=3,r=1.64,T=.15)=>surf(P(x*4.5,y),P(x*1.31,2.8,1.22),P(-x*3.6,2.15,.76),r,x>0?Math.PI:0,T,.36*x);
    const fall=(x,r=1.85)=>surf(P(x,4.24,.36),P(0,3.37,1.3),P(-x*.6,.72,.6),r,-1.57,.15,-x*.44);
    // One short accent, aligned with the moving mass instead of replaying the attack.
    function beat(T,x,y,voice,then){
      later(T,()=>{
        const dir=v3(x,0,-.63).normalize(),power=to==='heavy'?1.16:to==='grasp'?.94:.85;
        M.push(dir.x,dir.z,3.45*power*s);
        M.glow(P(.42*x,2.8,1.86),hot,24*power*s,6.2);
        kick(dir.x*.68,y,dir.z*.57,6.4*power);
        if(voice)audio.play(voice);
        then();
      });
    }
    // Keep residue near the ground. It may outlive the foreground.
    const ash=(x,r=1.56)=>{const p=P(x,.24);scorch(p.x,p.z,r,L,1.65);smoke(p,4,.73,.87)};
    const poolAt=(x,r=1.6)=>{const p=P(x,.17);puddle(p.x,p.z,r,1.42)};
    const stain=(x,r=1.55)=>{const p=P(x,.16);scorch(p.x,p.z,r,L,1.84);tar(p,x*.25,.32,5)};
    const gravel=(p=low,sign=d)=>{M.chips(p,10,v3(.55*sign,.2,.46),6.1,hot);smoke(p,4,.62,.9)};
    const glints=(p)=>{M.chips(p,8,v3(-d,.3,.15),6,hot);fx.embers(p,sv.reduced?3:8,L.hn,2.5)};
    // The other two rotations change the path through the target and the silhouette.
    // All secondary blows are visual. Damage comes exclusively from connect().
    // Second in a chain: the ground answers on both sides of him as well.
    if(to==='heavy'&&lk.tier===2)later(.13,()=>both(x=>{pillar(x*3.5,3.5,1.02,-x*.34,.5,.1);if(!sv.reduced)pillar(x*4.7,2.2,.8,-x*.5,.2,.14)}));
    if(v){
      const last=v===2;
      const rain=(count,h=3.6)=>{for(let i=0;i<count;i++){
        const j=i-(count-1)*.5;
        shard(P(j*1.6,5.68-.21*Math.abs(j),1.32),P(j*1.25,1.28,.96),.48,h,.16+.033*Math.abs(j),L,j*.48);
      }};
      const sunburst=(n=7)=>{for(let i=0;i<n;i++){
        const a=6.283*i/n;
        shard(P(.46*Math.cos(a),2.86+.31*Math.sin(a)),P(3.68*Math.cos(a),2.86+2.31*Math.sin(a),1.18),.41,2.32,.242,L,.83*Math.cos(a));
      }};
      const fromSky=(x,y=2.96,w=.59)=>ink(P(x,5.4,.83),P(x*1.4,4.5,2),P(x*.72,1.08,1.16),P(0,y,1.1),w,.208,L,-x*.37);
      const claw=(x,h=4.3,w=.62)=>ink(P(x,h,.54),P(x*.8,h+1.44,1.7),P(x*.21,.22,2.2),P(-x*.18,3.45,.38),w,.177,L,x*.24);
      const crash=(x,y,r,t=.178,side=-Math.sign(x)||1)=>rock(P(x,y,1.07),P(x*.39,2.66,.78),r,2.6*r,side*.64,t,L,-side*3.3,side);
      const fang=(x,y=3.3,sz=.96)=>pillar(x,y,sz,-.21*x,.84,.18);
      const flare=(x,y,dx,dy,n=10)=>fire(P(x,y,1.03),dx,dy,n,1.34);
      const arc=(x,y,toX,toY,r,a,turn,t=.166)=>surf(P(x,y,.66),P(.14*x,2.86,1.28),P(toX,toY,1.1),r,a,t,turn);
      const twinSlash=()=>both(x=>arc(x*4,2.35,-x*3.9,2.1,1.59,x>0?3.14:0,x*1.04));
      const scoop=(r=2.25)=>arc(0,.26,.2,3.79,r,1.57,1.54);
      const flameFan=()=>both(x=>{flare(.5*x,2.5,x,.53);later(.13,()=>flare(2.46*x,3.51,.58*x,-.66,6))});
      const crown=()=>{for(let i=-2;i<=2;i++) later((i+2)*.034,()=>fang(i*1.47,4.77-Math.abs(i)*.96,.9))};
      let voice=({heavy:'stone',light:'flare',grasp:'snap',rift:'fold',crescent:'wash'})[to],strike=.187;
      const piece=pieces[id+':'+v];
      if(piece){
        audio.arrive(id+':'+v,mir);
        const o=piece({L,s,v,P,v3,mir,both,rock,ink,shard,surf,rip,root,coiling,pillar,crash,fang,fire,flare,tar,drop,swing,cinder,gravel,glints,ash,poolAt,stain,mid,low,later:(t,f)=>later(t,f),hot,cold,moonAt,relic:S0.relic,curl:S0.curl,place,pane:(q,r,T,a)=>env.pane(q,r,T,L,a)})||{};
        if(o.strike)strike=o.strike;if('voice' in o)voice=o.voice;if(o.after)o.quiet=1;
        beat(strike,o.dir??d,o.up??(to==='heavy'?-.81:.3),null,()=>{audio.land(id+':'+v,mir);if(o.after)o.after()});
      }else switch(id){
        case 'parry>light':
          if(last){sunburst();flameFan()}
          else{rain(5);swing(-1,1.39,1.53);flare(.1,3.37,0,-1)}
          break;
        case 'heavy>light':
          if(last){crash(-4.6,4.6,1.41);swing(1,1.13);flare(0,3,1,.22,15)}
          else{crown();flare(0,.45,0,1,14)}
          voice='stone';break;
        case 'grasp>light':
          if(last){both(x=>fromSky(x*3.19,3.31,.54));flare(0,1.3,0,1,13)}
          else{claw(-4.85,3.94,.81);swing(-1,.26,1.54);flare(-1.95,2.94,.91,-.61)}
          voice='snap';break;
        case 'overdrive>light':
          if(last){for(let i=0;i<3;i++)later(.079*i,()=>{swing(i===1?-1:1,1.16-i*.5,1.19);flare(2.64*(i-1),4.26,.16,-.87,7)})}
          else{both(x=>flare(x*1.5,.46,-x*.23,1.25,13));swing(-1,1.49,1.55)}
          break;
        case 'light>heavy':
          if(last){crown();flare(-3.2,2.38,1,.44,13)}
          else{both(x=>{crash(4.3*x,3.17,1.22);flare(3.52*x,2.81,-x,.22,8)})}
          break;
        case 'dodge>heavy':
          if(last){both(x=>crash(x*4.33,4.67,1.35));later(.114,()=>fang(0,3.45,1.18))}
          else{for(let i=0;i<4;i++)later(.045*i,()=>fang(i*1.67-2.9,2.63+i*.96,1.05))}
          break;
        case 'parry>heavy':
          if(last){sunburst(8);crash(0,5.74,1.57)}
          else{rain(5,3.38);both(x=>fang(2.27*x,3.92,1.04))}
          break;
        case 'rift>heavy':
          if(last){rip(-2.5,3.78,.93,2.56,.25,1,.11);rip(2.5,3.78,-.93,2.56,.25,1,.11);both(x=>crash(3.46*x,4.48,1.08))}
          else{rip(0,1.07,.035,3.73,.39,1.04,.79);later(.09,crown)}
          strike=.276;break;
        case 'crescent>heavy':
          if(last){twinSlash();crash(0,5.52,1.51)}
          else{arc(-4,1.83,3.22,3.82,2.03,.1,1.78);for(let i=0;i<3;i++)later(.046*i,()=>fang(1+i,4.96-i*.71,1))}
          break;
        case 'grasp>heavy':
          if(last){coiling(-4.57,2.28,.21,.75);crash(4.84,5.18,1.37)}
          else{both(x=>fromSky(x*3.13,1.52,.56));fang(0,5.35,1.4)}
          break;
        case 'overdrive>heavy':
          if(last){crash(0,5.02,1.85);later(.124,flameFan)}
          else{crown();both(x=>flare(x*2.41,.87,-x*.14,.77,6))}
          break;
        case 'heavy>rift':
          if(last){both(x=>rip(2.23*x,2.94,.84*x,2.58,.35,.95));crash(.27,5.44,1.31)}
          else{rip(0,2.68,-.15,3.86,.34,.96);both(x=>fang(x*3.03,3.46,.96))}
          voice='stone';break;
        case 'dodge>rift':
          if(last){rip(0,2.8,1.5,3.3,.36,1.13);both(x=>rip(x*3.67,2.81,-x*.82,2.12,.19,.85))}
          else{rip(0,2.92,-.33,4.36,.42,1.05);later(.126,()=>flare(2.88,3.39,-.92,0,6))}
          break;
        case 'parry>rift':
          if(last){both(x=>rip(2.32*x,2.72,-.83*x,2.66,.36,1.06));rain(3,4.4)}
          else{rip(0,3,1.54,3.74,.35,1.33);both(x=>feathers(4.53*x,2.86,3))}
          voice='alloy';break;
        case 'crescent>rift':
          if(last){rip(0,1.91,.03,3.64,.36,.94);later(.122,scoop.bind(null,2.38))}
          else{both(x=>rip(x*3.35,3.01,x*1.27,2.46,.31,.97));fall(.85,2.19)}
          voice='wash';break;
        case 'grasp>rift':
          if(last){rip(0,4.49,.14,3.65,.28,.96,-.23);coiling(3.55,2.34,.25,.69)}
          else{rip(-1.82,2.91,1.33,3.38,.36,1.22);root(4.33,3.47,5.44,.69)}
          voice='snap';break;
        case 'overdrive>rift':
          if(last){for(let i=0;i<3;i++)later(.061*i,()=>rip(i-1,1.35+i*1.51,.16,3.26,.29,.61))}
          else{rip(0,3.04,-.54,4.11,.36,1.25);later(.142,flameFan)}
          break;
        case 'light>crescent':
          if(last){fall(1.23,2.29);both(x=>flare(3.1*x,1.05,-x*.74,.94,8))}
          else{arc(-4.9,4.58,4.17,1.16,2.45,.69,-1.63);swing(-1,.82,1.39);flare(2.82,1.6,.8,.16,9)}
          break;
        case 'heavy>crescent':
          if(last){crash(-4.5,4.14,1.32);arc(4.6,3.68,-4.18,1.24,2.19,3.02,-1.72)}
          else{twinSlash();fang(0,5.48,1.32)}
          voice='stone';break;
        case 'dodge>crescent':
          if(last){for(let j=0;j<3;j++){let a=j*2.094;arc(4.7*Math.cos(a),2.88+2.4*Math.sin(a),3.48*Math.sin(a),2.8-1.8*Math.cos(a),1.67,a,2.11,.16+j*.046)}}
          else{scoop(2.76);later(.135,()=>fall(2.5,1.91))}
          break;
        case 'parry>crescent':
          if(last){twinSlash();rain(4,3.12)}
          else{sunburst(8);scoop(2.41)}
          voice='alloy';break;
        case 'grasp>crescent':
          if(last){scoop(2.63);both(x=>fromSky(x*3.83,3,.52))}
          else{claw(-4.12,3.34,.73);later(.092,()=>arc(4.2,1.75,-3.82,3.77,2.4,3.02,1.21))}
          break;
        case 'overdrive>crescent':
          if(last){wave(0,.023,1,L,.23);fall(-2,2.1)}
          else{both(x=>wave(x*mir,.044,.74,L,.27));scoop(1.91)}
          voice=null;break;
        case 'light>grasp':
          if(last){both(x=>claw(4.3*x,3.38,.64));flare(.18,.95,0,.97,9)}
          else{fromSky(-2.84,1.63,.81);swing(1,1.35,1.36);flare(0,2,1,.07,9)}
          break;
        case 'heavy>grasp':
          if(last){coiling(4.19,2.74,.23,.67);both(x=>fang(x*2.54,2.86,.86))}
          else{fromSky(-3.89,2.51,.75);crash(3.76,4.71,1.37)}
          voice='stone';break;
        case 'dodge>grasp':
          if(last){both(x=>root(4.16*x,3.7,5.67,.64));tar(mid,0,1.12,13)}
          else{coiling(-4.88,2.84,.19,.78);claw(2.31,2.26,.49)}
          break;
        case 'parry>grasp':
          if(last){both(x=>claw(4*x,2.81,.49));sunburst(6)}
          else{rain(5);fromSky(-3.98,3.1,.79)}
          voice='alloy';break;
        case 'rift>grasp':
          if(last){both(x=>{rip(x*3.29,2.85,x*1.4,2.29,.32,.87,-.48);claw(x*3.11,3.33,.52)})}
          else{rip(0,1.12,-.02,3.65,.32,1);root(-3.89,3.18,6.56,.71)}
          break;
        case 'crescent>grasp':
          if(last){both(x=>fromSky(x*3.78,3.17,.51));fall(.34,2.33)}
          else{coiling(4.24,2.63,.22,.63);scoop(2.33)}
          voice='wash';break;
        case 'overdrive>grasp':
          if(last){for(let i=-1;i<=1;i++)later(.057*(i+1),()=>fromSky(i*3.46,1.62+i*.56,.67))}
          else{both(x=>root(x*4.57,2.48,5.84,.59));flare(0,2.69,0,1,9)}
          break;
        default:throw new Error('Unknown combo '+id);
      }
      if(voice&&!piece)beat(strike,d,to==='heavy'?-.81:last?.43:-.24,voice,()=>{
        if(from==='grasp'||to==='grasp')both(x=>tar(mid,x,.33,7));
        else if(from==='crescent'||to==='crescent')both(x=>drop(mid,x,.22,7));
        else if(from==='heavy'||to==='heavy')gravel();
        else if(from==='parry')glints(mid);
        else cinder(mid,d);
      });
      later(.49,()=>{
        if(to==='grasp'||from==='grasp')stain(d,2.35);
        else if(to==='crescent'||from==='crescent')poolAt(-d,2.18);
        else ash(-d,2.18);
      });
      return;
    }
    switch(id){
      // Fire
      case 'parry>light': // The Answer: the guard folds into a flaming counter.
        feathers(4.48*d,3.51,5);swing(-d,.85,1.4);
        beat(.135,-d,.18,'flare',()=>{cinder(mid,-d);glints(mid)});
        later(.31,()=>ash(-1.68*d));break;
      case 'heavy>light': // Aftershock: the furnace under the paving vents in sequence.
        both(x=>ridge(x,2.57));swing(d,.32);
        for(let i=0;i<(3);i++)later(.05+i*.046,()=>fire(P((i-(1))*1.13*d,.41),.14*d,.98,6,1.26));
        beat(.14,d,.58,'stone',()=>gravel(mid));later(.36,()=>ash(.41*d,2.55));break;
      case 'grasp>light': // Cut the Cord: a taut loop bursts apart at two burning ends.
        coiling(d*3.18,2.9,.115,.72);
        swing(-d,1.03);beat(.125,d,.16,'snap',()=>both(x=>{tar(mid,x,.15,6);fire(P(.55*x,2.96),x,.16,8)}));
        later(.3,()=>both(x=>ash(2.1*x,1.14)));break;
      case 'overdrive>light': // First Light: a blue phoenix opens from the blade.
        swing(d,.97,1.33);both(x=>{for(let i=0;i<(3);i++)later(.04*i,()=>fire(P(x*(.58+i*.82),2.18+i*.54),x,.68,5,1.2))});
        beat(.11,d,.34,'flare',()=>fire(mid,0,.94,10,1.34));later(.33,()=>ash(0,2.1));break;
      // Stone
      case 'light>heavy': // The Nail: a red-hot stake punches into the ground and splits.
        meteor(2.57*d,4.96,1.41,.14);fire(P(1.17*d,4.32),-.25*d,-1,12,1.33);
        beat(.17,-d,-.92,'stone',()=>{both(x=>fire(P(1.5*x,.94),x,.74,10,1.41));gravel()});
        later(.36,()=>ash(0,2.42));break;
      case 'dodge>heavy': // Meteor: the leaping double drops a shoulder of rock.
        meteor(3.91*d,4.7,1.44,.172);later(.09,()=>pillar(-2.75,3.77,.94,.48));
        beat(.195,-d,-.72,'stone',()=>{gravel(mid,-d);ridge(-d,2.25)});
        later(.36,()=>ash(-1.8*d));break;
      case 'parry>heavy': // Verdict: a descending gold blade cleaves the basalt anvil.
        both(x=>pillar(x*1.76,3.87,1.12,x*.51,.2,.115));
        shard(P(d*.44,5.26,1.6),P(0,1.7,1.4),.94,4.82,.16,L,.35*d);
        
        beat(.16,d,-.95,'stone',()=>{glints(mid);gravel()});later(.32,()=>ash(0));break;
      case 'rift>heavy': // Landfall: a quarry empties through a sloping tear.
        rip(0,4.52,-d*.17,3.48,.29,.93,-.2);
        for(let i=-1;i<=1;i++)later(.05+.036*(1+i*d),()=>rock(P(i*1.94,4.32),P(i*1.13,.88),.94,2.05,i*.42,.147,L,i*2.8||.57*d,d));
        beat(.22,d,-.85,'stone',()=>both(x=>gravel(P(1.28*x,.55),x)));later(.44,()=>ash(0,2.5));break;
      case 'crescent>heavy': // Moonfall: silver crashes down between two rising crags.
        fall(1.62*d,2.05);both(x=>ridge(x*1.36,3.05));
        beat(.176,-d,-.76,'stone',()=>both(x=>drop(P(0,1.32),x,.74)));
        later(.32,()=>poolAt(0,2.44));break;
      case 'grasp>heavy': // Break the Floor: ink pries up slabs then pulls them apart.
        both(x=>{root(2.69*x,1.38,3.61,.53);rock(P(1.21*x,.06),P(1.12*x,1.96,.5),.99,3.5,x*.75,.18,L,x*2.93,x)});
        beat(.185,d,-.8,'stone',()=>{tar(mid,-d,-.42);gravel()});later(.34,()=>stain(0,2.3));break;
      case 'overdrive>heavy': // Skyfall: a blue rockslide travels across his shoulders.
        for(let i=-1;i<=1;i++)later(.055*(i+1),()=>{meteor(d*(i*3.36+.65),4.8,1.09,.13);fire(P(d*(i*2.56+1),4.3),-d*.44,-1,4)});
        beat(.205,-d,-.83,'stone',()=>both(x=>gravel(low,x)));later(.43,()=>ash(0,2.32));break;
      // Space
      case 'heavy>rift': // Riftquake: the pavement peels away from a vertical fault.
        both(x=>ridge(x*1.28,3.96));rip(0,2.84,1.55+d*.24,2.64,.35,1.21,1.53);
        beat(.172,d,.5,'stone',()=>both(x=>gravel(P(.74*x,1.3),x)));later(.37,()=>ash(0,2.32));break;
      case 'dodge>rift': // Ghost Road: the hunter steps out of the second door.
        both(x=>rip(x*2.32,2.72,1.42*x,2.54,.28,.96,-.48));
        beat(.139,d,.1,'fold',()=>{M.chips(mid,11,v3(d,.1,.16),8,hot);smoke(low,4,.8)});
        later(.31,()=>both(x=>ash(x*2.28,1.14)));break;
      case 'parry>rift': // Stopped Clock: gilded teeth hang, then fall into the tear.
        rip(0,2.76,d*.26,2.47,.38,1.32);
        for(let i=0,n=sv.reduced?5:8;i<n;i++){
          const a=i*6.283/n+v*.26,x=Math.cos(a)*3.1,y=Math.sin(a)*2.08;
          shard(P(x,2.95+y,1.32),P(x*.32,2.95+y*.25,1.5),.32,1.68,.245,L,-x*.43);
        }
        beat(.236,-d,.08,'alloy',()=>glints(mid));later(.42,()=>smoke(low,3,.69));break;
      case 'crescent>rift': // Wave Rider: a crescent surfs out of a sideways gash.
        rip(-d*1.17,2.79,1.04*d,3.12,.33,1.28,.36);
        later(.074,()=>sideMoon(-d,2.51,1.83,.127));
        beat(.199,d,.26,'wash',()=>drop(mid,d,.35,15));later(.4,()=>poolAt(1.8*d));break;
      case 'grasp>rift': // Slingshot: the stretched ink snaps back into the cut.
        both(x=>ink(P(3.96*x,4.25),P(3.27*x,1),P(1.48*x,1.04,1.83),mid,.55,.141,L,x*1.63));
        later(.064,()=>rip(0,2.9,d*.71,2.98,.26,1.08,1.35));
        beat(.152,-d,.26,'snap',()=>both(x=>tar(mid,x,.58,7)));later(.39,()=>stain(-d));break;
      case 'overdrive>rift': // Blue Shift: three exposures of the same rip.
        for(let i=-1;i<=1;i++)later(.075*(i+1),()=>{rip(i*d*2.35,2.86,1.24*d,2.55,i===0?.33:.19,i===0?1.18:.56);fire(P(i*d*2.36,2.51),d,.34,5)});
        beat(.18,d,.22,'fold',()=>glints(mid));later(.41,()=>ash(1.5*d));break;
      // Moonlight
      case 'light>crescent': // Twin Moons: one burns, one quenches.
        sideMoon(d,3.65,1.71);fire(P(d*2.97,3.24),-d,.08);
        later(.102,()=>sideMoon(-d,1.84,1.45,.127));beat(.147,-d,.14,'flare',()=>cinder(mid,-d));
        later(.232,()=>{audio.play('wash');drop(mid,d,.42,12)});later(.44,()=>poolAt(d,2.38));break;
      case 'heavy>crescent': // Split Earth: a silver blade erupts from below.
        both(x=>ridge(x*1.25,2.63));surf(P(-d,.23),P(0,1.57,1.24),P(.74*d,3.39,1.16),2.24,1.57,.14,d*.56);
        beat(.144,d,.75,'stone',()=>{drop(low,d*.21,1.3,16);gravel()});later(.43,()=>poolAt(0,2.66));break;
      case 'dodge>crescent': // Mirror Moon: paired strikes from hunter and double.
        sideMoon(d,3.92,1.74,.13);sideMoon(-d,1.53,1.62,.186);
        beat(.162,d,.3,'wash',()=>both(x=>drop(mid,x,.39)));later(.42,()=>both(x=>poolAt(x*1.83,1.32)));break;
      case 'parry>crescent': // White Moon: a silver shell opens to reveal a gold fan.
        fall(d*1.34,2.47);later(.081,()=>feathers(-d*4.1,3.3,4));
        beat(.189,d,-.46,'alloy',()=>{glints(mid);drop(mid,d,.1,11)});later(.43,()=>poolAt(d));break;
      case 'grasp>crescent': // Reaper: a liquid blade on a bending ink shaft.
        root(3.85*d,3.1,5.12,.49,.66,.19);
        surf(P(d*3.4,3.53),P(0,3.18,1.39),P(-d*3,1.03),2.04,d>0?3.4:-.26,.172,d*1.24);
        beat(.175,-d,-.48,'wash',()=>{tar(mid,d,.4);drop(mid,-d,.24)});later(.41,()=>stain(-d*2));break;
      case 'overdrive>crescent': // Blue Tide: a breaker rolls in after the first blade.
        sideMoon(-d,2.75,1.52,.126);drop(mid,d,.84);wave(d*mir,.012,.91*s,L,.225);
        break;
      // Ink
      case 'light>grasp': // Hook: a burning barb dragged through him.
        root(4.42*d,2.6,5.95,.81,1.27,.17);
        fire(P(d*2.88,3.63),-d,.53,8);
        beat(.162,-d,-.38,'snap',()=>{tar(mid,-d,.25);cinder(mid,d)});later(.37,()=>stain(d*1.93));break;
      case 'heavy>grasp': // Uproot: two tar roots haul boulders out of the floor.
        both(x=>{ink(P(.42*x,.08),P(4.73*x,.37),P(3.96*x,4.82),mid,.66,.208,L,x);
          rock(P(2.46*x,.07),P(2.6*x,2.68),.76,1.92,-x*.63,.188,L,-x*1.88,x)});
        beat(.208,-d,.63,'stone',()=>{tar(mid,d,.39);gravel()});later(.4,()=>stain(0,2.28));break;
      case 'dodge>grasp': // Ambush: two claws close from the double's side.
        for(let j=0;j<3;j++)root(d*(2.46+1.02*j),2.36+j*.54,2.56+j*1.53,.60,.73+j*.3,.125+.033*j);
        beat(.175,-d,.1,'snap',()=>tar(mid,-d,.54,16));later(.38,()=>stain(-d*1.6));break;
      case 'parry>grasp': // Disarm: gilt barbs pin the ends of the twisting loop.
        coiling(4.12*d,2.91,.166,.78);both(x=>shard(P(x*3.3,4.81),P(x*1.2,2.41,1.36),.56,3.51,.153,L,x*.5));
        beat(.163,d,-.29,'alloy',()=>{tar(mid,d,.32);glints(mid)});later(.42,()=>stain(0));break;
      case 'rift>grasp': // Noose: ink spills out of a second sky and closes around him.
        rip(0,4.35,d*.14,3.1,.3,1,.37);
        later(.064,()=>both(x=>ink(P(x*2,4.32),P(x*3.7,1.54,1.7),P(-x*1.36,1.78,1.69),P(-x*.68,3.8,.1),.58,.157,L,x*.71)));
        beat(.22,-d,-.54,'snap',()=>both(x=>tar(mid,x,-.36,7)));later(.44,()=>stain(0,2.03));break;
      case 'crescent>grasp': // Moon on a Leash: tar whips a captive moon into the ribs.
        root(-d*3.58,3.38,4.33,.47,.55,.16);
        surf(P(-d*3.95,1.46),P(-d,3.36,1.12),P(d*1.21,1.32),1.99,1.55,.17,-d*2.81);
        beat(.173,d,-.38,'wash',()=>{drop(mid,d,.66);tar(mid,-d,.26)});later(.38,()=>poolAt(d,2.24));break;
      case 'overdrive>grasp': // Undertow: an ink whirlpool collapses downwards.
        coiling(3.76*d,3.32,.21,.77);coiling(-3.2*d,2.09,.153,.64);
        
        beat(.196,-d,-.8,'snap',()=>both(x=>{tar(mid,x,-.34,8);fire(low,x,.63,6)}));later(.42,()=>stain(0,2.45));break;
    }
  }
}
