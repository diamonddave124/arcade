"""Check the position of the warning eye during mixed input. Save a sample of each tell."""
import os,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; os.chdir(root)
out=Path('shots/signals');out.mkdir(exist_ok=True,parents=True)
errors=[]
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=pw.webkit.executable_path) if os.getenv("WK") else pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 for sky in [0,1]:
  g=b.new_page(viewport={'width':736,'height':340},has_touch=True,is_mobile=True)
  g.add_init_script('window.__manual=1')
  g.on('pageerror',lambda e:errors.append(str(e)))
  g.on('console',lambda m:errors.append(m.text[:250]) if m.type=='error' else None)
  g.goto((root/'the-hollow-eye.html').as_uri());g.wait_for_function('window.__g')
  pre=Path('tools/cb.js').read_text().split('\n',1)[1]
  g.evaluate('()=>{'+pre+'}')
  if sky:g.evaluate("__g.sim.b.phase=1;__g.sim.b.hp=__g.sim.b.maxHp*.301;__g.sim.p.z=.6;L(8);__g.press('light');L(330);Z();__g.sim.p.inv=0;")
  g.evaluate("""()=>{
   const {sim:s,fx,renderer}=__g,b=s.b,p=s.p;
   let r=541,rand=()=>(r=r*16807%2147483647)/2147483647;
   const keys=['light','s1','s2','light','dodge','s1','heavy','light','s4','s2'];
   window.trial=id=>{
     Z();s.hand.state='rest';s.dropCombo();s.wave=null;
     Object.assign(b,{x:0,z:-2,state:'idle',gap:99,hp:b.maxHp*.9,yaw:0,stag:0,air:false,headDown:false,y:0});
     s.set('free');Object.assign(p,{x:0,z:1.05,st:100,surge:5,inv:0,lock:0,yaw:Math.PI});
     __g.C.snap=true;for(let i=0;i<90;i++)L0();
     if(id==='hand')s.handQ=[0];else s.startAct(id);
     let score=0,jpg='',samples=0,off=0,busy=0,miss=[];
     for(let i=0;i<120;i++){
       if(i%7===0){let k=keys[Math.floor(rand()*keys.length)];__g.press(k);__g.release(k)}
       L0();
       if(!__g.S.cue||b.headDown||__g.C.cine)continue;
       let {x,y,z}=__g.U.eyeMask.value,H=fx.pm.uniforms.h.value;
       if(z<=0||x<.65*z||y<.65*z||y>H-.65*z||x>H*736/340-.65*z){off++;miss.push([i,x,y,z,b.act?.t,b.act?.stage])}
       samples++;
       if(__g.show.busy())busy++;
       const rank=id==='leap'?1+b.y:__g.show.live.length+1+(i>10?5:0);
       if(!window.fast&&rank>score){score=rank;__g.draw();jpg=document.querySelector('#c').toDataURL('image/jpeg',.95).split(',')[1]}
     }
     return [samples,off,busy,jpg,miss]
   }
  }""")
  for id in 'sweep lie hammer leap hand lightning beam erupt clash gaze'.split():
   if os.getenv("FAST"):g.evaluate("window.fast=true")
   n,off,busy,jpg,miss=g.evaluate('id=>trial(id)',id)
   print(sky,id,n,off,busy,flush=True)
   if miss:print(miss[:4],flush=True)
   if jpg:(out/f'{sky}-{id}.jpg').write_bytes(base64.b64decode(jpg))
   assert not errors,errors
  g.close()
 b.close()
