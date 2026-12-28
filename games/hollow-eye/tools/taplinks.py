"""Touch Attack repeatedly, then link into Heavy. Exercise all five finishers.
Run with WEBKIT=1 for headless WebKit, otherwise uses Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]
os.chdir(root)
wk=bool(os.getenv('WEBKIT'))
errors=[]
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=pw.webkit.executable_path) if wk else pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 for w,h in [(390,844),(844,390)]:
  g=b.new_page(has_touch=True,is_mobile=True,viewport={'width':w,'height':h})
  g.on('pageerror',lambda e:errors.append(str(e)))
  g.on('console',lambda m:errors.append(m.text[:250]) if m.type=='error' else None)
  g.route('http**',lambda r:r.abort())
  g.add_init_script('window.__manual=1')
  g.goto((root/'the-hollow-eye.html').as_uri())
  g.wait_for_function('window.__g',timeout=60000)
  g.evaluate('()=>{'+Path('tools/cb.js').read_text().split('\n',1)[1]+'}')
  g.evaluate("""()=>{let s=__g.sim;s.p.z=s.b.z+2.7;s.p.x=s.b.x;s.p.st=100;window.hits=[];window.fins=[];
    const contact=__g.show.hit,fin=__g.show.finHit;
    __g.show.hit=d=>{hits.push(d.id);contact(d)};
    __g.show.finHit=d=>{fins.push(d.to);fin(d)};
    window.step=n=>{for(let i=0;i<n;i++)L0()};L(22)}""")
  def tap(key):
   x,y=g.eval_on_selector(f'#btns [data-b={key}]','e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}')
   g.touchscreen.tap(x,y)
  for i in range(12):
   tap('light')
   g.evaluate("step(14)")
  res=g.evaluate('[__g.sim.s.links||0,hits.length,__g.sim.p.hitAt]')
  assert res[:2]==[0,0] and res[2]>0,res
  print(w,h,'Attack only',res,flush=True)
  g.evaluate("step(65);Z();__g.sim.p.st=100;__g.sim.p.z=__g.sim.b.z+2.6;__g.sim.p.x=__g.sim.b.x;L(2)")
  tap('light');g.evaluate("step(27)");tap('heavy');g.evaluate("L(44)")
  print('paired touch',g.evaluate('hits'),flush=True)
  assert 'light>heavy' in g.evaluate('hits')
  if w>h:
   g.evaluate('step(90)')
   for end in ['light','heavy','rift','crescent','grasp']:
    assert g.evaluate("b=>go('parry>'+b,0,0,3,0)",end)
    g.evaluate('L(23);L(20);L(85)')
   print('finishers',g.evaluate('fins'),flush=True)
   assert g.evaluate('fins')==['light','heavy','rift','crescent','grasp']
  assert not errors,errors[:3]
  g.close()
 b.close()
