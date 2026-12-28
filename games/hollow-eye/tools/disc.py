# discovery tag, marks, results and new wing looks: disc.py OUT
import os,io,sys,json
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));os.chdir(ROOT);T=[];pre=open('tools/cb.js').read().split('\n',1)[1]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    def page(save=None):
        c=b.new_context(viewport={'width':844,'height':390},has_touch=True,is_mobile=True); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',str(e)[:300])); g.add_init_script('window.__manual=1')
        if save: g.add_init_script("if(!localStorage.getItem('hollow-eye-1'))localStorage.setItem('hollow-eye-1',%s)"%json.dumps(json.dumps(save)))
        g.goto('file://'+ROOT+'/the-hollow-eye.html'); g.wait_for_function('window.__g',timeout=60000); return g
    def shot(g): T.append(Image.open(io.BytesIO(g.screenshot())).convert('RGB'))
    g=page(); g.evaluate('()=>{'+pre+'}')
    g.evaluate("()=>{L(60);Z();window.near=()=>{const s=__g.sim;s.p.x=s.b.x;s.p.z=s.b.z+2.8;s.b.gap=99};near();__g.sim.god=true;__g.press('light');L(22);__g.press('heavy');L(16)}"); shot(g); print('link class',g.evaluate("document.querySelector('#link').className"))
    g.evaluate("()=>{near();L(20);near();__g.press('light');L(30)}"); shot(g); print(g.evaluate("__g.sv.book"), g.evaluate("[...document.querySelectorAll('#marks .on')].map(e=>e.dataset.m+e.className).join()"))
    # attack alone leaves nothing
    print('attack only',g.evaluate("()=>{L(500);Z();const n=Object.keys(__g.sv.book).length;let m=0;for(let i=0;i<60;i++){near();Z();__g.press('light');L(12);if(Object.keys(__g.sim.b.m).length)m++}return [m,Object.keys(__g.sv.book).length-n]}"))
    g.context.close()
    # an old save from an earlier version still opens
    g=page({'lvl':9,'xp':120,'looks':['crimson','ashen'],'look':'ashen','wins':3,'tierMax':1,'weapon':'sword','trials':{}}); g.evaluate('()=>{'+pre+'}'); print('old save',g.evaluate("JSON.stringify([JSON.parse(localStorage.getItem('hollow-eye-1')).lvl])"))
    for l in ['ember','basalt','void','moon','ink','monarch']:
        g.evaluate("l=>{L(200);Z();__g.P.setPower?.(3,l);__g.sim.p.x=__g.sim.b.x;__g.sim.p.z=__g.sim.b.z+4;L(20)}",l); shot(g)
    b.close()
M=Image.new('RGB',(844*2,390*4)); [M.paste(im,(i%2*844,i//2*390)) for i,im in enumerate(T)]; M.save(f'shots/{sys.argv[1]}.png')
