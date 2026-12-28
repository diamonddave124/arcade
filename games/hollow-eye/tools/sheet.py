# sheet.py OUT [frame] : every combo, three versions side by side, effects only area
import os,sys,io
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));os.chdir(ROOT)
pre=open('tools/cb.js').read().split('\n',1)[1]; out=sys.argv[1]; fr=[int(x) for x in sys.argv[2].split('/')]; only=sys.argv[3].split(',') if len(sys.argv)>3 else None; GAME=os.environ.get('GAME','file://'+ROOT+'/the-hollow-eye.html')
TO=['light','heavy','rift','crescent','grasp']; FROM=['light','heavy','rift','crescent','grasp','dodge','parry','overdrive']
W,H=520,240; T=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_context(viewport={'width':W,'height':H},has_touch=True,is_mobile=True,device_scale_factor=1).new_page(); g.on('pageerror',lambda e:print('ERR',e))
    g.add_init_script('window.__manual=1'); g.goto(GAME); g.wait_for_function('window.__g',timeout=60000); g.evaluate('()=>{'+pre+'}'); g.add_style_tag(content='#hud,#btns,#stick,#tl,#link,#brk,#pause{visibility:hidden!important}')
    if os.environ.get('P3'): g.evaluate("()=>{__g.sim.b.phase=1;__g.sim.b.hp=__g.sim.b.maxHp*.301;__g.sim.p.z=.6;L(8);__g.press('light');L(330);Z();__g.sim.p.inv=0;}")
    for t in TO:
        for f in FROM:
            if f==t: continue
            id=f+'>'+t
            if only and id not in only and t not in only: continue
            for v in range(3):
                ok=g.evaluate(f"()=>go('{id}',{v},0,1,0)"); n=0; row=[]
                if not ok: print('NO',id,v)
                for x in fr:
                    g.evaluate(f'()=>L({x-n})'); n=x; im=Image.open(io.BytesIO(g.screenshot())).convert('RGB').crop((90,0,430,240)); ImageDraw.Draw(im).text((4,2),f'{id}:{v} f{x}',fill=(0,255,120)); row.append(im)
                T.append((id,v,row)); g.evaluate('()=>L(70)')
    b.close()
import pickle
ids=[]; [ids.append(i) for i,_,_ in T if i not in ids]
per=int(os.environ.get('PER','7')); nf=len(fr)
for k in range(0,len(ids),per):
    sub=ids[k:k+per]; M=Image.new('RGB',(340*3*nf,240*len(sub)))
    for (id,v,row) in T:
        if id in sub:
            for j,im in enumerate(row): M.paste(im,((v*nf+j)*340,sub.index(id)*240))
    M.save(f'shots/{out}{k//per}.png'); print(f'shots/{out}{k//per}.png',M.size)
