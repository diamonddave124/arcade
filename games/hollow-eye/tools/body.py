# his body at different health: body.py OUT
import os,io
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
import sys
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));os.chdir(ROOT); pre=open('tools/cb.js').read().split('\n',1)[1]; W,H=640,300; T=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_context(viewport={'width':W,'height':H},has_touch=True,is_mobile=True).new_page(); g.on('pageerror',lambda e:print('ERR',e)); g.on('console',lambda m:print('LOG',m.text[:600]) if m.type=='error' else None)
    g.add_init_script('window.__manual=1'); g.goto('file://'+ROOT+'/the-hollow-eye.html'); g.wait_for_function('window.__g',timeout=60000); g.evaluate('()=>{'+pre+'}'); g.add_style_tag(content='#btns,#stick,#tl,#link,#brk,#pause,#hint{visibility:hidden!important}')
    g.evaluate("""()=>{L(60);Z();window.pose=(hp,ph,m)=>{const G=__g,s=G.sim,b=s.b;s.god=true;b.phase=ph;b.hp=b.maxHp*hp;b.m={};b.state='idle';b.act=null;b.headDown=false;b.stag=0;s.p.x=b.x;s.p.z=b.z+3.4;s.set('free');G.body.reset();if(window.P3)0;G.P.root.visible=false;G.body.eye(ph);const n=Math.round((1-hp)*150);for(let i=0;i<n;i++){const v=G.P.root.position.clone();v.set(b.x+(Math.random()-.5)*1.4,1.2+Math.random()*3.4,b.z+.5);G.body.hurt(v,1-hp,1)}Z();L(80);if(m)s.brand(m,2);Z();b.gap=99;L(24)}}""")
    for hp,ph,m in [(1,0,None),(.85,0,None),(.66,0,None),(.5,1,None),(.31,1,None),(.12,1,None),(.7,0,'light'),(.7,0,'heavy'),(.7,0,'grasp')]:
        g.evaluate('([a,b,c])=>pose(a,b,c)',[hp,ph,m]); im=Image.open(io.BytesIO(g.screenshot())).convert('RGB'); ImageDraw.Draw(im).text((6,4),f'{int(hp*100)}% {m or ""} broken {g.evaluate("__g.body.broken")}/{g.evaluate("__g.body.plates.length")}',fill=(0,255,120)); T.append(im)
    b.close()
M=Image.new('RGB',(W*3,H*3)); [M.paste(im,(i%3*W,i//3*H)) for i,im in enumerate(T)]; M.save(f'shots/{sys.argv[1]}.png')
