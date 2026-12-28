# how often does the hunter himself stand between you and the eye? cover.py FILE...
import sys,os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for f in sys.argv[1:]:
        g=b.new_context(viewport={'width':736,'height':340},has_touch=True,is_mobile=True).new_page(); g.on('pageerror',lambda e:print('ERR',e))
        g.add_init_script('window.__manual=1'); g.goto('file://'+os.path.abspath(f)); g.wait_for_function('window.__g',timeout=60000)
        print(os.path.basename(f),g.evaluate("""()=>{const G=__g;let q=4711;const R=()=>(q=q*16807%2147483647)/2147483647;Math.random=R;const out={};
        for(const w of ['sword','blades','hammer'])for(const p3 of [0,1]){Object.assign(G.sv,{tries:1,arm:1,lvl:5,weapon:w,seen:{mv:9,tw:9,tr:9,sg:9,od:9,wv:9,okp:9,eye:9,eye2:9,rg:9,res:9,late:9,pd:9,stg:9}});G.ui.screen('');G.fight();const s=G.sim;s.god=true;const K=['light','light','light','light','s1','s2','s4','heavy','heavy','dodge'];let cd=0,n=0,c=0,nc=0,cc=0,hop=0;const v=G.P.root.position.clone(),e=v.clone(),pts=[G.P.J.chest,G.P.J.head,G.P.J.hL,G.P.J.hR,G.P.base,G.P.tip,G.P.J.knL,G.P.J.knR];
         for(let i=0;i<4200;i++){if(G.mode==='fight'&&--cd<=0){cd=6+R()*8|0;const k=K[R()*K.length|0];G.press(k);G.release(k)}s.b.hp=Math.max(s.b.hp,s.b.maxHp*(p3?.5:.75));s.p.st=Math.max(s.p.st,30);if(i%30===0)s.p.surge=Math.min(5,s.p.surge+1);G.tick(1/60);if(G.mode!=='fight'||s.b.air||s.b.headDown||s.p.state==='star'||s.p.state==='exec'||s.p.state==='clash')continue;
          G.scene.updateMatrixWorld();G.B.eye.getWorldPosition(e);const d=e.distanceTo(G.cam3||(G.cam3=G.C.pos));const E=e.clone().project(G.shotc||(G.shotc=(()=>{let c;G.scene.traverse(o=>{});return __g.cam})()));let hit=0;for(let k=0;k<=pts.length;k++){pts[Math.min(k,pts.length-1)].getWorldPosition(v);v.project(__g.cam);if(Math.hypot((v.x-E.x)*2.16,v.y-E.y)<.19)hit=1}
          n++;c+=hit;if(G.S.cue){nc++;cc+=hit}hop=Math.max(hop,G.P.root.position.y)}
         out[w+p3]=[(100*c/n).toFixed(1)+'% all',(100*cc/nc).toFixed(1)+'% in warnings',hop.toFixed(1)+' m',n]}return JSON.stringify(out,null,0)}"""))
    b.close()
