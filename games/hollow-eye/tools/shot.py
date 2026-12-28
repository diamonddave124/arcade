import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GAME='file://'+ROOT+'/the-hollow-eye.html'; os.makedirs(ROOT+'/shots',exist_ok=True); os.chdir(ROOT)
import sys,asyncio,json,base64
from playwright.sync_api import sync_playwright
# usage: shot.py w h script.js
w,h,js=int(sys.argv[1]),int(sys.argv[2]),open(sys.argv[3]).read()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,device_scale_factor=1)
    g=c.new_page(); g.on('console',lambda m:print('LOG',m.type,m.text[:600]) if m.type in('error','warning') and 'GPU stall' not in m.text else None); g.on('pageerror',lambda e:print('ERR',e))
    g.add_init_script("window.__manual=1"); g.goto(GAME)
    g.wait_for_function('window.__g',timeout=60000)
    g.evaluate("window.run=(s,d=1/30)=>{for(let i=0;i<s/d;i++)__g.tick(d);__g.draw()}")
    for i,part in enumerate(js.split('//---')):
        part=part.strip()
        if not part: continue
        name,code=part.split('\n',1); r=g.evaluate('()=>{'+code+'}')
        if r is not None: print(name,json.dumps(r)[:8000])
        if not name.startswith('_'): g.screenshot(timeout=120000,path=f'shots/{name}.png')
    b.close()
