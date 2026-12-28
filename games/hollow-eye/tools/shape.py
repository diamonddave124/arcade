import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GAME='file://'+ROOT+'/the-hollow-eye.html'; os.makedirs(ROOT+'/shots',exist_ok=True); os.chdir(ROOT)
# usage: shape.py OUT W H cols "id,v,q,tier,od,frames" ... : montage of combos at the given frames after the hit
import sys,io
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
out,w,h,cols=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]); pre=open(os.path.join(ROOT,'tools','cb.js')).read().split('\n',1)[1]; ims=[]
P3=''
import os
if os.environ.get('P3'): P3="__g.sim.b.phase=1;__g.sim.b.hp=__g.sim.b.maxHp*.301;__g.sim.p.z=.6;L(8);__g.press('light');L(330);Z();__g.sim.p.inv=0;"
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,device_scale_factor=1).new_page(); g.on('pageerror',lambda e:print('ERR',e)); g.on('console',lambda m:print('LOG',m.text[:500]) if m.type=='error' else None)
    g.add_init_script("window.__manual=1"); g.goto(GAME); g.wait_for_function('window.__g',timeout=60000); g.evaluate('()=>{'+pre+'}'); g.evaluate('()=>{'+P3+'}')
    for a in sys.argv[5:]:
        id,v,q,t,od,fr=a.split(','); ok=g.evaluate(f"()=>go('{id}',{v},{q},{t},{od})"); n=0
        if not ok: print('NO HIT',a)
        for f in fr.split('/'):
            f=int(f); g.evaluate(f'()=>L({f-n})'); n=f; im=Image.open(io.BytesIO(g.screenshot())).convert('RGB'); ImageDraw.Draw(im).text((w-150,h-14),f'{id}:{v} q{q} t{t} f{f}',fill=(0,255,120)); ims.append(im)
        g.evaluate('()=>L(50)')
    b.close()
r=-(-len(ims)//cols); M=Image.new('RGB',(w*cols,h*r))
for i,m in enumerate(ims): M.paste(m,(i%cols*w,i//cols*h))
M.save(f'shots/{out}.png')
