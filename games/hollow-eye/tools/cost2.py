import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import sys
from playwright.sync_api import sync_playwright
pre=open(os.path.join(ROOT,'tools','cb.js')).read().split('\n',1)[1]
for f in sys.argv[1:]:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_context(viewport={'width':844,'height':390},has_touch=True,is_mobile=True).new_page(); g.on('pageerror',lambda e:print('ERR',e))
    g.add_init_script("window.__manual=1"); g.goto(f); g.wait_for_function('window.__g',timeout=60000); g.evaluate('()=>{'+pre+'}')
    r=g.evaluate("""()=>{const gl=__g.renderer.getContext(),px=new Uint8Array(4),out={};const T=()=>{const a=performance.now();__g.draw();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return performance.now()-a};for(let i=0;i<5;i++)T();let q=0;for(let i=0;i<10;i++)q+=T();out.idle=(q/10).toFixed(0);for(const id of ['parry>light','parry>heavy','parry>crescent','heavy>rift','grasp>heavy','overdrive>heavy','heavy>grasp','overdrive>crescent','crescent>rift','light>grasp','grasp>rift','rift>grasp']){go(id,VV,0,1,+id.startsWith("overdrive"));let m=0,s=0,c=0,n=0,dc=0;for(let i=0;i<30;i++){const a=performance.now();__g.tick(1/60);c+=performance.now()-a;if(i%3===0){const t=T();s+=t;n++;m=Math.max(m,t)}}out[id]='avg '+(s/n).toFixed(0)+' worst '+m.toFixed(0)+' ms, cpu '+(c/30).toFixed(2);L(60)}return out}"""); print(f[-40:],r); b.close()
