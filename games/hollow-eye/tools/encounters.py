"""Real boss and special events, with a controlled opening position. Fail on missing events or shader errors."""
from pathlib import Path
import os,base64
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];os.chdir(root)
before=bool(os.getenv('BEFORE'))
dst=Path('shots/'+('past' if before else 'encounters'));dst.mkdir(parents=True,exist_ok=True)
errors=[]
pre=Path('tools/cb.js').read_text().split('\n',1)[1]
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=pw.webkit.executable_path) if os.getenv('WK') else pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for phase in [0,1]:
  g=b.new_page(viewport={'width':736,'height':340},is_mobile=True,has_touch=True)
  g.on('pageerror',lambda e:errors.append(str(e)))
  g.on('console',lambda m:errors.append(m.text[:600]) if m.type=='error' else None)
  g.add_init_script('window.__manual=1')
  g.goto((root/('playable/the-hollow-eye-main.html' if before else 'the-hollow-eye.html')).as_uri());g.wait_for_function('window.__g')
  g.evaluate('()=>{'+pre+'}')
  if phase:g.evaluate("__g.sim.b.phase=1;__g.sim.b.hp=__g.sim.b.maxHp*.301;__g.sim.p.z=.6;L(8);__g.press('light');L(330);Z();__g.sim.p.inv=0;")
  g.evaluate("""()=>{
    const {sim:s,C,show}=__g,b=s.b,p=s.p;
    let tick=0,events=[],emit=s.emit;
    s.emit=(n,d)=>{events.push([n,tick]);emit.call(s,n,d)};
    window.check=(id,event)=>{
      Z();show.clear();s.dropCombo();s.hand.state='rest';s.sinceStar=12;s.wave=null;
      Object.assign(b,{x:0,z:-2,state:'idle',gap:99,hp:b.maxHp*.9,yaw:0,stag:0,air:false,headDown:false,y:0});
      s.set('free');Object.assign(p,{x:0,z:id==='star'||id==='shatter'?.64:2.8,st:100,surge:5,inv:0,lock:0,yaw:Math.PI});
      C.snap=true;for(let i=0;i<66;i++)L0();events=[];tick=0;
      if(id==='hand')s.handQ=[0];
      else if(id==='star'){p.str=4;p.strT=2;__g.press('s1');__g.release('s1')}
      else if(id==='shatter'){__g.press('s2');__g.release('s2')}
      else s.startAct(id);
      let frames=[],end=320;
      for(tick=0;tick<end;tick++){
        if(id==='shatter'&&tick===56)__g.press('heavy');
        if(id==='shatter'&&tick===104)__g.release('heavy');
        L0();
        const f=events.find(([n,t])=>n===event)?.[1];
        if(f!==undefined)end=f+(id==='star'?128:65);
        if((f!==undefined&&[0,4,8,13,19,27,39,57,72,83,95,105].includes(tick-f))||tick===18){
          __g.draw();frames.push([f===undefined?-1:tick-f,document.querySelector('#c').toDataURL('image/jpeg',.94).split(',')[1]])
        }
      }
      return [events,frames,Math.round(__g.U.paper.value)]
    }
  }""")
  for name,ev in zip('sweep lie hammer leap clash erupt lightning gaze beam hand star shatter'.split(),'sweepGo sweepGo slam leapLand clashHit burst burst ring beamGo handGo starCut shatter'.split()):
   log,frames,sky=g.evaluate('args=>check(...args)',[name,ev])
   print(phase,name,[e for e in log if e[0] in [ev,'tell','flip','starRise','starDive','starEnd']],flush=True)
   assert not errors,errors[:3]
   assert phase==sky and any(e[0]==ev for e in log),(sky,log)
   if name=='star':assert sum(e[0]=='starCut' for e in log)==5 and any(e[0]=='starEnd' for e in log)
   for i,jpg in frames:(dst/f'{phase}-{name}-{i}.jpg').write_bytes(base64.b64decode(jpg))
  g.close()
 b.close()
