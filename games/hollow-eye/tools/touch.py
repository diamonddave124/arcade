import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GAME='file://'+ROOT+'/the-hollow-eye.html'; os.makedirs(ROOT+'/shots',exist_ok=True); os.chdir(ROOT)
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    def ctx(w,h):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e)); g.on('console',lambda m:print('LOG',m.text[:200]) if m.type=='error' else None); g.goto(GAME); g.wait_for_function('window.__g',timeout=60000); return c,g
    # upright phone, real loop, real touches
    c,g=ctx(390,844); g.wait_for_timeout(1200); g.screenshot(path='shots/t_title.png')
    cd=c.new_cdp_session(g)
    def st(x,y): return (390-y, x)   # stage -> client
    def T(t,pts): cd.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':a,'y':b_,'id':i} for i,(a,b_) in pts]})
    def tapsel(s): 
        r=g.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}",s); T('touchStart',[(0,r)]); T('touchEnd',[]); return r
    tapsel('#go'); g.wait_for_timeout(900); print('mode',g.evaluate('__g.mode')); tapsel('#stage'); g.wait_for_timeout(1200); print('after skip',g.evaluate('__g.mode'), 'audio', g.evaluate('__g.sv && 1'))
    g.evaluate('__g.sim.b.gap=60;__g.sim.god=true')
    p0=g.evaluate('[__g.sim.p.x,__g.sim.p.z]')
    a=st(130,280); T('touchStart',[(1,a)]); m=st(130,235); T('touchMove',[(1,m)]); g.wait_for_timeout(700)
    # second finger attacks while the first holds the stick
    r=g.evaluate("()=>{const r=document.querySelector('#btns [data-b=light]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}")
    T('touchStart',[(1,m),(2,r)]); g.wait_for_timeout(250); s1=g.evaluate('__g.sim.p.state'); g.screenshot(path='shots/t_play.png'); T('touchEnd',[(1,m)]); T('touchEnd',[])
    print('moved',p0,g.evaluate('[__g.sim.p.x,__g.sim.p.z]'),'state',s1)
    g.wait_for_timeout(600)
    for bt in ['guard','dodge','heavy']:
        tapsel(f'#btns [data-b={bt}]'); g.wait_for_timeout(60); print(bt,g.evaluate('__g.sim.p.state')); g.wait_for_timeout(900)
    tapsel('#pause'); g.wait_for_timeout(200); g.screenshot(path='shots/t_pause.png'); tapsel('#hw'); g.wait_for_timeout(150); g.screenshot(path='shots/t_how.png'); tapsel('#bk'); g.wait_for_timeout(100); tapsel('#re'); g.wait_for_timeout(200); print('resumed',g.evaluate("[__g.mode,document.querySelector('#screen').className]"))
    # clash: mash with real taps anywhere, then drag a button in the editor
    g.evaluate("__g.sim.b.act=null;__g.sim.b.gap=60;__g.sim.p.z=__g.sim.b.z+3;__g.sim.beginClash()"); n=0
    while g.evaluate('!!__g.sim.clash') and n<60: T('touchStart',[(3,st(300,150))]); T('touchEnd',[]); n+=1; g.wait_for_timeout(60)
    print('clash taps',n,g.evaluate('__g.sim.s.clashes'))
    g.wait_for_timeout(900); g.evaluate("__g.sim.b.gap=60;__g.sim.addStag(300)"); g.wait_for_timeout(500); tapsel('#brk'); g.wait_for_timeout(120); print('break',g.evaluate('__g.sim.p.state')); g.wait_for_timeout(5000)
    tapsel('#btns [data-b=heavy]'); g.wait_for_timeout(1500); tapsel('#pause'); g.wait_for_timeout(100); tapsel('#lv'); g.wait_for_timeout(200); print('left',g.evaluate('__g.mode')); tapsel('#prep'); g.wait_for_timeout(100); tapsel('#ed'); g.wait_for_timeout(200)
    r=g.evaluate("()=>{const r=document.querySelector('#btns [data-b=dodge]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}"); T('touchStart',[(5,r)]); T('touchMove',[(5,(r[0]+40,r[1]-60))]); T('touchEnd',[])
    r2=g.evaluate("()=>{const r=document.querySelector('#btns [data-b=dodge]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}"); print('drag',[round(r2[0]-r[0]),round(r2[1]-r[1])],'wanted [40,-60]'); g.screenshot(path='shots/t_edit.png')
    tapsel('[data-e="+"]'); tapsel('[data-e=d]'); g.wait_for_timeout(100); tapsel('#fg'); g.wait_for_timeout(2500); print('fight',g.evaluate('[__g.mode,__g.sv.lay]')); g.evaluate('__g.sim.b.gap=60')
    g.evaluate("__g.sim.god=false;__g.sim.p.hp=1;__g.sim.startAct('erupt')"); g.wait_for_timeout(9000); print(g.evaluate('__g.mode')); g.screenshot(path='shots/t_res.png'); tapsel('[data-s=str]'); tapsel('#ag'); g.wait_for_timeout(300); print('again',g.evaluate('[__g.mode,__g.sv.tries,__g.sv.pts]')); c.close()
    for w,h in [(667,331),(844,340),(1280,720)]:
        c,g=ctx(w,h); g.evaluate("__g.sv.tries=1;__g.ui.screen('');__g.fight()"); g.wait_for_timeout(2600); g.screenshot(path=f'shots/v{w}.png'); g.evaluate("__g.sim.p.hp=1;__g.sim.b.act=null;__g.sim.startAct('erupt')"); g.wait_for_timeout(8500); g.screenshot(path=f'shots/r{w}.png'); c.close()
    b.close()
