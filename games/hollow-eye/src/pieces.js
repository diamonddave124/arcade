// Set pieces: versions built around one object that no other combo uses.
// Each takes the drawing helpers from links.js and returns { strike, voice, after, up, dir } for the blow itself.
import { clamp, ease, outC, inC, lerp } from './gfx.js';
// size trims, [dark sky, bright sky]
export const PIECE_MASS={'rift>light:1':[.8,.95],'crescent>rift:2':[.78,.96],'rift>heavy:2':[.95,.84],'heavy>rift:1':[.95,.76],'grasp>light:2':[.84,.92],'light>crescent:2':[.88,1.05],'rift>grasp:1':[.92,.95],'overdrive>crescent:2':[1.12,1.28],'parry>crescent:2':[.92,1],'parry>light:1':[1.12,1.3]};
export function makePieces({audio,sv,fx,M,X}){
  const few=(a,b)=>sv.reduced?b:a, back=x=>1+2.2*Math.pow(x-1,3)+1.2*Math.pow(x-1,2);
  return {
    // ---------- the ones you see most ----------
    // Firebird: something made of flame flies out of the tear and through him
    'rift>light:1':h=>{ h.rip(4.0,1.75,1.25,2.5,.3,1.1);const n=few(9,5),at=u=>{const a=1-u;return [4.0*a*a+0*a*u*2-5.2*u*u,1.75*a*a+2*a*u*2.3+5.0*u*u]};
      h.relic('bird',.36,.05,h.L,(m,t,g)=>{const u=clamp(t/.36),[x,y]=at(u),f=Math.sin(t*27);m.w[0].rotation.y=-f*.95;m.w[1].rotation.y=f*.95;m.w[0].rotation.z=.18+f*.32;m.w[1].rotation.z=-.18-f*.32;h.place(m,x,y+.3,1.7,1.12-.35*u,.35+.85*Math.min(1,u*2.6),0,-.35)});
      for(let i=0;i<n;i++)h.later(.03+i*.33/n,()=>{const u=i/(n-1),[x,y]=at(u);h.fire(h.P(x+.5,y-.1,1.0),1.0,-.3,2,.95)});
      return {strike:.17,dir:-1,up:.4,after(){h.fire(h.mid,-1,.4,12,1.4);h.glints(h.mid)}}},
    // Kaleidoscope: three panes, broken one after another
    'rift>light:2':h=>{ [[-2.35,3.9,1.15],[2.35,3.5,1.25],[0,1.55,1.4]].forEach(([x,y,r],i)=>{const T=.09+i*.085;h.pane(h.P(x,y,1.5),r,T,i*2.1);h.later(T,()=>{h.fire(h.P(x,y,1.2),-x*.35,(3-y)*.4,6,1.15);h.glints(h.P(x,y,1.4));audio.say('pane',{rate:[.84,1,1.19][i],pan:x/5*h.mir,gap:0})})});
      return {strike:.265,up:.5,after(){h.fire(h.mid,0,.8,10,1.35)}}},
    // Zipper: the sky comes undone along a seam
    'light>rift:1':h=>{ const n=few(5,4),f=u=>[lerp(-3.1,3.1,u),2.85+Math.sin(u*6.283)*1.15];for(let i=0;i<n;i++)h.later(i*.042,()=>{const u=(i+.5)/n,[x,y]=f(u),[x1,y1]=f(u+.06),[x0,y0]=f(u-.06);h.rip(x,y,Math.atan2(y1-y0,x1-x0),1.75,.42-i*.03,1.5,1+i*.02);});
      return {strike:.22,after(){for(let i=0;i<few(5,3);i++){const [x,y]=f((i+.5)/few(5,3));h.fire(h.P(x,y,1.3),x*.12,-.9,3,1.2)}}}},
    // Boomerangs: both halves come back
    'crescent>light:2':h=>{ h.drop(h.mid,0,.6,10);const T=.40,f=(x,t)=>{const u=clamp(t/T);return [x*3.9*Math.sin(Math.PI*u),3+x*1.45*Math.sin(2*Math.PI*u)]};h.both(x=>{h.moonAt(.74,t=>[...f(x,t),x*t*21,1.32,1.4+.5*Math.sin(t*8)*x],.6);for(let i=1;i<few(8,4);i++)h.later(i*T/few(8,4),()=>{const [a,b]=f(x,i*T/few(8,4));h.fire(h.P(a,b,1.3),-x*.2,.3,2,.95)})});
      return {strike:.39,up:.4,after(){h.fire(h.mid,0,.6,14,1.45);h.both(x=>h.drop(h.mid,x,.4,7))}}},
    // Moonrise: it climbs out of the floor behind him, and then it falls
    'rift>crescent:2':h=>{ h.rip(0,.75,.02,4.5,.46,1.0,-.7);h.moonAt(.92,t=>{const k=inC(clamp((t-.31)/.15));return [0,t<.31?lerp(.8,6.9,outC(t/.29)):lerp(6.9,3.9,k),-1.57,2.75,lerp(-1.0,1.7,k)]},.62);
      return {strike:.455,up:-1,after(){h.both(x=>h.drop(h.P(x*.8,1.2,1.4),x,.7,11));h.drop(h.mid,0,1,8)}}},
    // ---------- gold ----------
    // Judgement: a sword as tall as he is comes down through the shoulder
    'parry>light:1':h=>{ h.relic('sword',.165,.34,h.L,(m,t,g)=>h.place(m,lerp(2.3,-.25,inC(g)),lerp(5.2,.25,inC(g))+(g>=1?Math.sin(t*70)*.05*Math.exp(-(t-.165)*16):0),1.35,.42,1.08,.5));
      return {strike:.165,up:-.6,after(){for(let i=0;i<few(6,3);i++){const a=i/few(6,3)*6.283;h.fire(h.P(Math.cos(a)*1.1,.4),Math.cos(a)*.8,.8,4,1.2)}h.glints(h.mid)}}},
    // Halo: a crown of spikes closes on his chest and lights
    'parry>light:2':h=>{ h.relic('halo',.21,.3,h.L,(m,t,g)=>h.place(m,0,3,1.3,2.6*t+(1-g)*2.4,lerp(2.35,.92,ease(g))+(g>=1?1.5*Math.max(0,t-.4):0),.18*Math.sin(t*9),-.12));
      return {strike:.21,after(){for(let i=0;i<few(8,4);i++){const a=i/few(8,4)*6.283;h.fire(h.P(Math.cos(a)*.9,3+Math.sin(a)*.9),Math.cos(a)*1.1,Math.sin(a)*1.1,3,1.15)}}}},
    // Guillotine
    'parry>heavy:1':h=>{ h.both(x=>h.pillar(x*2.15,4.9,.72,0,.55,.1));
      h.relic('blade',.2,.3,h.L,(m,t,g)=>h.place(m,0,g<.38?5.0+.25*Math.sin(g*8):lerp(5.1,1.35,inC((g-.38)/.62)),1.25,0,1.02));
      return {strike:.2,up:-1,after(){h.gravel();h.both(x=>h.fire(h.P(x*1.2,1.1),x*.8,.4,6,1.1))}}},
    // Gavel: the verdict arrives from the side
    'parry>heavy:2':h=>{ h.relic('gavel',.2,.3,h.L,(m,t,g)=>{const k=g<1?inC(g):1+.1*Math.sin((t-.2)*26)*Math.exp(-(t-.2)*9);h.place(m,4.7,.0,1.25,lerp(-.55,.98,k),1.28,.25)});
      return {strike:.2,dir:-1,after(){h.glints(h.mid);h.crash(3.2,3.2,.8,.02,-1);h.gravel(h.mid,-1)}}},
    // Midnight: two clock hands sweep round the tear and meet
    'parry>rift:2':h=>{ h.rip(0,2.9,.2,2.7,.36,1.3,.7);
      h.both(x=>h.relic('pointer',.236,.26,h.L,(m,t,g)=>h.place(m,0,2.7,1.5,x*lerp(2.9,.05,g*g*g),x>0?1.32:1.08)));
      return {strike:.236,after(){h.glints(h.P(0,4.6));h.cinder(h.mid,0)}}},
    // Moonbow: the crescent is the bow
    'parry>crescent:1':h=>{ h.moonAt(.74,t=>[t<.17?3.0+.7*ease(t/.17):lerp(3.7,2.7,outC((t-.17)/.12)),3,0,1.75+.18*ease(t/.17),1.1],.55);
      h.relic('arrow',.255,.05,h.L,(m,t,g)=>h.place(m,t<.17?2.2+1.4*ease(t/.17):lerp(3.6,-5.8,(t-.17)/.13),3.0,1.35,-.06,1.2));
      return {strike:.215,dir:-1,after(){h.drop(h.mid,-1,.2,16);h.fire(h.P(-.6,3),-1.2,.1,9,1.2);h.glints(h.mid)}}},
    // War Fan: seven leaves snap open from one hinge
    'parry>crescent:2':h=>{ const n=few(7,5);for(let i=0;i<n;i++)h.relic('petal',.2,.3,h.L,(m,t,g)=>{const a=lerp(-1.35,-1.35+2.7*i/(n-1),back(clamp(g*1.15)));h.place(m,0,.35,1.1+i*.035,-a,1.12+.06*Math.sin(t*30+i)*(1-g))});
      h.moonAt(.72,t=>{const a=lerp(-1.5,1.3,outC(clamp(t/.3)));return [Math.sin(a)*3.9,.5+Math.cos(a)*3.9,1.57-a,1.25,1.4]},.5);
      return {strike:.2,after(){h.drop(h.P(0,3.6),0,1,12);h.glints(h.P(0,3.8))}}},
    // Shackles: three rings, three locks
    'parry>grasp:1':h=>{ [1.25,2.75,4.15].forEach((y,i)=>h.relic('shackle',.11+i*.055,.34-.04*i,h.L,(m,t,g)=>h.place(m,0,y+(1-g)*(i-1)*1.1,.1,[.1,-.14,.08][i],lerp(2.5,[1.12,1.0,.86][i],ease(g)),t*[5,-6,5][i]*Math.max(0,1-g)+.2,.16)));
      h.ink(h.P(-3.8,.05),h.P(-4.6,2.6),h.P(-2.6,3.9),h.P(-.9,2.8),.5*h.s,.2,h.L,-1);
      return {strike:.22,up:-.4,after(){h.glints(h.mid);h.tar(h.mid,-1,.2,8)}}},
    // Stolen Blade: the ink drags a giant's sword clean through him
    'parry>grasp:2':h=>{ h.relic('sword',.2,.2,h.L,(m,t,g)=>h.place(m,g<1?lerp(4.6,-1.4,inC(g)):lerp(-1.4,-2.9,outC((t-.2)/.3)),2.75,1.4,-1.5,1.16,.4));
      h.ink(h.P(5.2,.05),h.P(5.6,4.4),h.P(3,4.6),h.P(1.3,2.9),.72*h.s,.17,h.L,-1.6);
      return {strike:.18,dir:-1,after(){h.tar(h.mid,-1,.2,14);h.glints(h.P(-1,2.8))}}},
    // ---------- stone ----------
    // Uppercut: a fist of basalt from under the floor
    'light>heavy:2':h=>{ h.relic('hand',.15,.34,h.L,(m,t,g)=>{h.curl(m,1);h.place(m,-.35,lerp(-2.6,1.55,outC(g))+(g>=1?.2*Math.sin((t-.15)*20)*Math.exp(-(t-.15)*7):0),1.05,-.1,1.42,.35)},{crumble:5});
      return {strike:.15,up:1,after(){h.both(x=>h.fire(h.P(x*.9,.5),x*.9,.7,7,1.25));h.gravel(h.low)}}},
    // Timber: both doubles bring a pillar down on him
    'dodge>heavy:2':h=>{ h.both(x=>h.relic('column',x>0?.19:.26,.26,h.L,(m,t,g)=>h.place(m,x*4.35,.0,x>0?1.2:.5,x*lerp(-.12,.93,inC(g)),1.02,.3)));
      return {strike:.19,after(){h.gravel(h.mid,-1);h.later(.07,()=>h.gravel(h.mid,1))}}},
    // Heaven's Fist: it was waiting behind the sky
    'rift>heavy:1':h=>{ h.rip(0,4.75,.06,3.2,.42,1.25,.2);
      h.relic('hand',.25,.3,h.L,(m,t,g)=>{h.curl(m,1);h.place(m,.2,lerp(7.8,3.5,inC(clamp((g-.3)/.7))),1.15,Math.PI+.08,1.45,-.3)},{crumble:5});
      return {strike:.25,up:-1,after(){h.gravel();h.both(x=>h.gravel(h.low,x))}}},
    // Pistons: two doors, two pillars, one of him
    'rift>heavy:2':h=>{ h.both(x=>{h.rip(x*3.55,2.7,x*1.5,2.3,.42,1.15,.5);h.relic('column',.24,.22,h.L,(m,t,g)=>h.place(m,x*lerp(8,5.35,inC(clamp((g-.25)/.75))),2.6,1.1,x*Math.PI/2,.92))});
      return {strike:.24,up:.1,after(){h.both(x=>h.gravel(h.mid,x));h.cinder(h.mid,0)}}},
    // Pendulum: hung from somewhere above the screen
    'crescent>heavy:2':h=>{ h.moonAt(.92,t=>{const a=1.25*Math.cos(clamp(t/.76)*6.283*.75+.0);return [Math.sin(a)*4.7,6.7-Math.cos(a)*4.7,-1.57+a,1.95,1.45]},.72);
      return {strike:.25,dir:-1,after(){h.drop(h.mid,-1,.2,14);h.gravel(h.mid,-1);h.later(.25,()=>{audio.play('wash',{g:.7});h.drop(h.mid,1,.3,9);h.gravel(h.mid,1);M.push(X.rt.x*h.mir,X.rt.z*h.mir,2.4)})}}},
    // Flail: a boulder on an ink chain, once around and in
    'grasp>heavy:1':h=>{ const e=h.P(3,3),c=h.P(4.4,3.4),c2=h.P(4,3.2),f=u=>{const a=lerp(.5,-5.5,u),r=lerp(4.5,.6,inC(u));return [Math.cos(a)*r,3.05+Math.sin(a)*r*.52,1.0+Math.sin(-a)*.9]};
      h.relic('half',.29,.2,h.L,(m,t,g)=>{const [x,y,z]=f(g);h.place(m,x,y,z,t*13,1.62);e.copy(m.position);c2.copy(e).lerp(h.P(0,4.6),.4)});h.relic('half',.29,.2,h.L,(m,t,g)=>{const [x,y,z]=f(g);h.place(m,x,y,z,t*13+Math.PI,1.62)});
      h.ink(h.P(-.4,.05,1.8),h.P(-1.2,3.4,2),c2,e,.5*h.s,.1,h.L,0);
      return {strike:.285,after(){h.gravel();h.tar(h.mid,-1,.4,10)}}},
    // Monolith
    'overdrive>heavy:1':h=>{ h.relic('slab',.19,.36,h.L,(m,t,g)=>h.place(m,.15,lerp(8.2,2.35,inC(g)),1.15,lerp(-.16,.05,g),1.12,.35),{crumble:6});
      return {strike:.19,up:-1.1,after(){for(let i=0;i<few(6,4);i++){const a=(i/(few(6,4)-1)-.5)*2;h.fire(h.P(a*2.2,.35),a*1.1,.5,5,1.3)}h.gravel(h.low)}}},
    // Maw: the floor and the sky both have teeth
    'heavy>rift:1':h=>{ h.rip(0,2.75,0,4.1,.36,1.25,.35);const n=few(5,3);for(let i=0;i<n;i++){const j=i-(n-1)/2,x=j*1.35,b=Math.abs(j)*.32;
        h.rock(h.P(x,-.7,1.05),h.P(x,.75+b,1.05),.6,2.7,-j*.12,.17,h.L,0,j<0?-1:1);h.rock(h.P(x+.65,6.4,1.2),h.P(x+.65,4.95-b,1.2),.56,2.6,Math.PI+j*.12,.17,h.L,0,j<0?1:-1)}
      return {strike:.17,up:.2,after(){h.both(x=>h.gravel(h.P(x*1.6,2.7),x))}}},
    // Geode: the moon opens the boulder with him behind it
    'heavy>crescent:1':h=>{ h.both(x=>h.relic('half',.12,.38,h.L,(m,t,g)=>{const q=outC(clamp((t-.17)/.34));h.place(m,x*(.03+2.35*q),lerp(-1.2,2.35,outC(g))-1.5*q*q,1.15,-x*.75*q+(x<0?Math.PI:0),1.62)}));
      h.moonAt(.66,t=>[0,lerp(5.4,-1.2,clamp((t-.08)/.24)),-1.57,1.55,1.7],.42);
      return {strike:.17,up:-.4,after(){h.drop(h.mid,0,1,18);h.both(x=>h.fire(h.P(x*.4,2.4),x,.3,6,1.1))}}},
    // Grave Hand: the ground closes its fingers
    'heavy>grasp:1':h=>{ h.relic('hand',.2,.42,h.L,(m,t,g)=>{h.curl(m,lerp(-.12,.86,inC(clamp((t-.05)/.16)))+.03*Math.sin(t*60)*(g>=1?1:0));h.place(m,.1,lerp(-3.2,.55,outC(clamp(t/.1))),-.75,.05,2.0,0,.12)},{crumble:5});
      h.both(x=>h.ink(h.P(x*2.9,.05),h.P(x*4.4,1.4),h.P(x*3.6,3.4),h.P(x*1.7,2.2),.5*h.s,.16,h.L,x));
      return {strike:.205,dir:1,after(){h.gravel(h.mid,1);h.tar(h.mid,1,.2,8)}}},
    // ---------- moonlight ----------
    // Firewheel: two moons make a wheel, and it rolls over him
    'light>crescent:2':h=>{ const c=t=>lerp(5.8,-5.4,clamp(t/.56)),y=2.05;[0,Math.PI].forEach(o=>h.moonAt(.62,t=>{const a=t*13+o;return [c(t)+Math.cos(a)*.95,y+Math.sin(a)*.95,a,1.5,1.35]},.7));
      for(let i=0;i<few(8,4);i++)h.later(.03+i*.055,()=>h.fire(h.P(c(.03+i*.055)+.4,.45),.7,.6,4,1.05));
      return {strike:.26,dir:-1,after(){h.cinder(h.mid,-1);h.drop(h.mid,-1,.5,8)}}},
    // Scissors
    'grasp>crescent:2':h=>{ h.both(x=>h.moonAt(.72,t=>{const k=t<.2?lerp(1.2,.12,inC(t/.2)):.12+.25*outC((t-.2)/.5),a=1.57-x*k;return [Math.cos(a)*2.5,.75+Math.sin(a)*2.5,a-x*Math.PI/2,1.95,1.3+x*.12]},.5));
      h.ink(h.P(-1.3,.04),h.P(-1.9,1.0),h.P(1.4,1.5),h.P(1.2,.3),.55*h.s,.14,h.L,.6);
      return {strike:.2,up:.6,after(){h.drop(h.mid,0,1,14);h.tar(h.mid,0,.6,6)}}},
    // Waterspout: small moons climb him in a helix
    'overdrive>crescent:2':h=>{ const n=few(6,4);for(let i=0;i<n;i++)h.moonAt(.72,t=>{const u=clamp((t+.02*i)/.6),a=i/n*6.283+t*12,r=lerp(3.1,1.7,u);return [Math.cos(a)*r,lerp(.4,2.2,u)+i/n*2.9,a+1.57,.92,1+Math.sin(a)*1.3,Math.sin(a)*.8]},.62);
      return {strike:.2,up:1,after(){for(let i=0;i<4;i++)h.later(i*.05,()=>h.drop(h.P(0,.8+i*1.1),i%2?1:-1,.8,7));h.fire(h.mid,0,1,8,1.3)}}},
    // Flock: the tear lets them all out at once
    'crescent>rift:2':h=>{ h.rip(0,2.7,1.52,3.3,.38,1.25,.4);const n=few(8,5);for(let i=0;i<n;i++){const j=i-(n-1)/2,dl=.05+Math.abs(j)*.018,sd=Math.sign(j);h.moonAt(.74,t=>{const u=outC(clamp((t-dl)/.62));return [j*1.18*u+sd*.2*u,2.8+Math.sin(u*2.6)*(1.5-Math.abs(j)*.22)-u*(.25+(i%3)*.75),(sd>0?.35:2.8)+sd*.3*Math.sin(t*26+i),.2+.72*u,1.2+u*1.1,.9*Math.sin(t*26+i)]},.6)}
      return {strike:.16,after(){h.both(x=>h.drop(h.mid,x,.4,8))}}},
    // Staple: horns down over his shoulders, then the ink hauls it into the floor
    'crescent>grasp:2':h=>{ h.moonAt(.84,t=>[0,t<.16?lerp(4.7,3.4,inC(t/.16)):lerp(3.4,1.5,ease((t-.2)/.2)),1.57,2.25,1.5],.62);
      h.later(.12,()=>h.both(x=>h.ink(h.P(x*3.3,.04),h.P(x*3.9,1.6),h.P(x*3.3,2.6),h.P(x*2.0,2.1),.52*h.s,.12,h.L,-x)));
      return {strike:.17,up:-1,after(){h.drop(h.mid,0,-.3,12);h.later(.17,()=>{h.both(x=>h.tar(h.P(x*2,1),x*.3,.8,6))})}}},
    // ---------- torn sky ----------
    // Crossing: the two doors cut an X
    'dodge>rift:1':h=>{ h.rip(0,2.8,.78,3.7,.36,.85);h.later(.07,()=>{h.rip(0,2.8,-.78,3.7,.3,.85,1.05)});
      return {strike:.15,after(){for(const [x,y] of [[1,1],[-1,1],[1,-1],[-1,-1]])h.fire(h.P(x*.7,2.8+y*.7),x,y,4,1.1)}}},
    // Inside Out: it reaches back through
    'grasp>rift:2':h=>{ h.rip(0,2.9,1.45,3.4,.42,1.5,.2);[[-1,1],[1,1],[-1,-1],[1,-1]].slice(0,few(4,2)).forEach(([x,y],i)=>h.ink(h.P(x*.15,2.9+y*.4,.5),h.P(x*1.6,3+y*1.7,1.2),h.P(x*3.9,3+y*1.9,1.8),h.P(x*3.1,3+y*.35,2.1),.46*h.s,.15+.02*i,h.L,x*.8));
      return {strike:.16,after(){h.both(x=>h.tar(h.mid,x,.3,7))}}},
    // The Well: hands over the rim
    'rift>grasp:1':h=>{ h.rip(0,.75,.02,4.3,.46,1.1,1.5);[-2.1,0,2.1].forEach((x,i)=>h.ink(h.P(x,.2,1.5),h.P(x*1.7,2.6+(i===1?1.6:0),1.7),h.P(x*1.1,4.6,.9),h.P(x*.25,3.0,.7),.5*h.s,.14+.03*i,h.L,-x*.3));
      return {strike:.18,up:-1,after(){h.tar(h.mid,0,-.4,14)}}},
    // ---------- ink ----------
    // Cage: bars from the floor, a fire inside
    'light>grasp:2':h=>{ [-3.1,-1.15,1.15,3.1].slice(few(0,1),few(4,3)).forEach((x,i)=>h.ink(h.P(x,.04,Math.abs(x)>2?.4:1.7),h.P(x*1.35,1.9,Math.abs(x)>2?.4:2.1),h.P(x*1.1,4.2,1.2),h.P(x*.08,4.9,.6),.46*h.s,.13+.02*i,h.L,0));
      return {strike:.19,up:.6,after(){h.fire(h.P(0,1.1),0,1,16,1.35);h.fire(h.P(0,2.4),0,.8,8,1.2)}}},
    // Fuse: a line of ink, lit at one end
    'grasp>light:2':h=>{ h.ink(h.P(4.9,4.3),h.P(2.4,2.0,1.6),h.P(-2.0,4.6,1.6),h.P(-4.7,1.9),.55*h.s,.09,h.L,0);const f=u=>{const a=1-u;return [4.9*a*a*a+7.2*a*a*u-6*a*u*u-4.7*u*u*u,4.3*a*a*a+6*a*a*u+13.8*a*u*u+1.9*u*u*u]},n=few(9,5);
      for(let i=0;i<n;i++)h.later(.05+i*.022,()=>{const [x,y]=f(i/(n-1));h.fire(h.P(x,y,1.3),-.4,.4,4,1.0)});
      return {strike:.25,after(){h.fire(h.mid,0,.5,16,1.5);h.both(x=>h.fire(h.P(x*2.6,3),x,.2,6,1.1))}}},
    // Leviathan: one arm, and it is enough
    'overdrive>grasp:2':h=>{ h.ink(h.P(-5.2,.04,.6),h.P(-6.2,6.6,1.0),h.P(1.0,7.4,1.6),h.P(.5,1.7,1.2),1.35*h.s,.2,h.L,.4);
      return {strike:.2,up:-1.1,after(){for(let i=0;i<few(6,3);i++){const a=(i/(few(6,3)-1)-.5)*2;h.fire(h.P(a*2,.4),a,.55,4,1.2)}h.tar(h.mid,1,-.3,12)}}},
  };
}
