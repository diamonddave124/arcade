# pose.py OUT weapon "id,v,tier" ... : the hunter's own moves, close up. Hides the combo effects
import os,sys,io
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));os.chdir(ROOT);os.makedirs('shots',exist_ok=True)
pre=open('tools/cb.js').read().split('\n',1)[1]; out,wp=sys.argv[1],sys.argv[2]; W,H=300,300; rows=[]
F=[-7,-5,-3,-1,1,4,8,13,19]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_context(viewport={'width':W,'height':H},has_touch=False,device_scale_factor=1).new_page(); g.on('pageerror',lambda e:print('ERR',e))
    g.add_init_script('window.__manual=1'); g.goto('file://'+ROOT+'/the-hollow-eye.html'); g.wait_for_function('window.__g',timeout=60000)
    g.evaluate("w=>{__g.sv.weapon=w}",wp); g.evaluate('()=>{'+pre+'}'); g.add_style_tag(content='#hud,#ui,#btns,#stick,#tl,#screen,#link,#rot{display:none!important}')
    g.evaluate("""()=>{window.snap=(side)=>{const G=__g,p=G.sim.p,b=G.sim.b,q=G.P.root.position,V=G.cam3=G.P.root.position.clone(),y=Math.atan2(b.x-p.x,b.z-p.z)+(p.state==='rift'||window.RF?0:0);const a=G.C.yaw;const hid=[];G.scene.traverse(o=>{});
      V.set(p.x+Math.sin(a+side)*-1,0,0);const pos=q.clone();pos.set(p.x+Math.sin(CY+side)*5.2,2.0,p.z+Math.cos(CY+side)*5.2);G.shotcam({pos,look:q.clone().set(p.x,1.45,p.z),fov:50})};
      window.play=(id,v,tier)=>{const s=__g.sim,p=s.p;s.b.z=0;s.b.x=0;return 1}}""")
    for a in sys.argv[3:]:
        id,v,t=a.split(','); row=[]
        # find when it lands, then replay for each frame
        r=g.evaluate("""([id,v,tier])=>{const G=__g,s=G.sim,p=s.p,[a,b]=id.split('>');const set=()=>{L(40);Z();s.b.state='idle';s.b.stag=0;s.b.hp=s.b.maxHp*.9;p.surge=5;p.armCd=0;p.st=100;p.x=s.b.x;p.z=s.b.z+3.1;s.set('free');p.lock=0;p.od=0;s.used[id]=v-1;s.finCd=tier>2?0:9;p.seen=tier>1?['a','b']:[];p.chainT=9;p.gold=0;s.wave=null;p.pv=a;p.pvT=2;p.riftT=0;p.combo=0;p.comboT=0;L(1)};
          window.setup=()=>{set();window.CY=Math.atan2(p.x-s.b.x,p.z-s.b.z);if(b==='rift')CY+=0;G.press({light:'light',heavy:'heavy',rift:'s1',crescent:'s2',grasp:'s4'}[b]);G.release('heavy')};setup();return p.lk||G.PA.mv&&1}""",[id,int(v),int(t)])
        n=g.evaluate("()=>{let n=0;const h=__g.show.hit;let hit=0;__g.show.hit=k=>{hit=1;h(k)};while(!hit&&n<80){L0();n++}__g.show.hit=h;return n}")
        fr=F if int(t)<3 else [0,8,20,40,46,48,51,56,64]
        g.evaluate("()=>{L(80);setup()}"); c=0
        for f in fr:
            k=max(0,n+f); g.evaluate(f"()=>{{for(let i=0;i<{max(0,k-c)};i++)L0();const hid=[];const G=__g;for(const e of G.show.live){{hid.push([e.o,e.o.visible]);e.o.visible=false}}G.B.root.visible={'true' if a.endswith('b') else 'false'};snap({.7 if '>rift' in id else .7});G.B.root.visible=true;for(const [o,v] of hid)o.visible=v}}"); c=k
            im=Image.open(io.BytesIO(g.screenshot())).convert('RGB'); ImageDraw.Draw(im).text((4,4),f'{id}:{v} {f}',fill=(0,255,120)); row.append(im)
        rows.append(row); g.evaluate('()=>L(60)')
    b.close()
M=Image.new('RGB',(W*len(rows[0]),H*len(rows)))
for y,r in enumerate(rows):
    for x,im in enumerate(r): M.paste(im,(x*W,y*H))
M.save(f'shots/{out}.png'); print(M.size)
