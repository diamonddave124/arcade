"""Exercise all links through the live sim. Check the requested version/tier/quality
actually connected, capture WebGL, and fail on shader errors or remote requests."""
import os,sys,base64,re,io
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[1]; os.chdir(root)
ids=re.findall(r"^  '([^']+>[^']+)':",Path('src/combos.js').read_text(),re.M)
assert len(set(ids))==35
pre=Path('tools/cb.js').read_text().split('\n',1)[1]
pre=pre.replace('s.used[id]',"p.prT=-9;p.hitAt=q===1?s.time-.06:-10;s.used[id]").replace('hit=true;h(k)','hit=k;h(k)')
errors=[]
wk=bool(os.getenv('WEBKIT'))
with sync_playwright() as p:
 b=p.webkit.launch(executable_path=p.webkit.executable_path) if wk else p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 for phase in [0,1]:
  g=b.new_page(viewport={'width':736,'height':340},has_touch=True,is_mobile=True,offline=not wk)
  if wk:g.route("http**",lambda route:route.abort())
  g.on('pageerror',lambda e:errors.append(str(e)))
  g.on('console',lambda m:errors.append(m.text[:650]) if m.type=='error' else None)
  g.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') else None)
  g.add_init_script("window.__manual=1");g.goto((root/'the-hollow-eye.html').as_uri());g.wait_for_function('window.__g')
  g.evaluate('()=>{'+pre+'}')
  if phase:g.evaluate("__g.sim.b.phase=1;__g.sim.b.hp=__g.sim.b.maxHp*.301;__g.sim.p.z=.6;L(8);__g.press('light');L(330);Z();__g.sim.p.inv=0;")
  assert g.evaluate('Math.round(__g.U.paper.value)')==phase
  for v in range(3):
   sheet=Image.new('RGB',(5*306,7*200));pen=ImageDraw.Draw(sheet)
   for i,id in enumerate(ids):
    q=v;t=1 if v!=2 else 2;od=int(id.startswith('overdrive'))
    result=g.evaluate('''([id,v,q,t,od])=>{
      __g.sv.reduced=__g.fx.reduced=v===1;
      const hit=go(id,v,q,t,od);
      for(let i=0;i< (id.endsWith('>heavy')?17:15);i++)L0();
      __g.draw();const jpg=document.querySelector('#c').toDataURL('image/jpeg',.95).split(',')[1];
      const light=__g.U.paper.value;
      for(let i=0;i<75;i++){L0();if(!Number.isFinite(__g.BA.head.x+__g.C.pos.x+__g.C.pos.y))throw Error('NaN')}
      return [hit,jpg,light]
    }''',[id,v,q,t,od])
    k,jpg,sky=result
    assert k and [k['id'],k['v'],k['q'],k['tier']]==[id,v,q,t] and round(sky)==phase,(id,v,k,sky)
    assert not errors,errors[:2]
    im=Image.open(io.BytesIO(base64.b64decode(jpg)))
    x=i%5*306;y=i//5*200
    sheet.paste(im.resize((392,181)).crop((43,0,349,181)),(x,y))
    pen.text((x+4,y+182),id)
   sheet.save('shots/'+('wk-' if wk else '')+f'matrix-{phase}-{v}.jpg',quality=93)
   print('sky',phase,'version',v,'passed',len(ids),flush=True)
  g.close()
 b.close()
