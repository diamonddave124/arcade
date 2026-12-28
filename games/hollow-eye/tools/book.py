# the combo book on a phone: book.py OUT
import os,io,sys
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));os.chdir(ROOT);T=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_context(viewport={'width':844,'height':390},has_touch=True,is_mobile=True).new_page(); g.on('pageerror',lambda e:print('ERR',str(e)[:300]))
    g.goto('file://'+ROOT+'/the-hollow-eye.html'); g.wait_for_function('window.__g',timeout=60000); g.wait_for_timeout(1500)
    def shot(): g.wait_for_timeout(500); T.append(Image.open(io.BytesIO(g.screenshot())).convert('RGB'))
    shot(); g.tap('#book'); shot()
    g.evaluate("()=>{const G=__g;const ids=[...document.querySelectorAll('.book')];}")
    g.evaluate("()=>{const G=__g;for(const k of G.keys(0))G.found(k,Math.random()<.35?2:0);G.keys(1).forEach((k,i)=>i%2&&G.found(k,i%4==1?2:0));G.keys(5).forEach((k,i)=>i%2&&G.found(k,0))}")
    for i in (0,1,2,4,5): g.tap(f'[data-p="{i}"]'); shot()
    print('overflow',g.evaluate("[...document.querySelectorAll('.book *')].filter(e=>{const r=e.getBoundingClientRect();return r.right>844||r.bottom>390||r.left<0||r.top<0}).length"))
    g.tap('#bk'); g.wait_for_timeout(300); g.tap('#prep'); shot(); print(g.evaluate("localStorage.getItem('hollow-eye-1')")[:400]); b.close()
M=Image.new('RGB',(844*2,390*4)); [M.paste(im,(i%2*844,i//2*390)) for i,im in enumerate(T)]; M.save(f'shots/{sys.argv[1]}.png')
