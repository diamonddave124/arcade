import sys,io,numpy as np
from playwright.sync_api import sync_playwright
from PIL import Image
f=sys.argv[1]; ims=[];br=[];cu=[];hid=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_context(viewport={'width':560,'height':260},has_touch=True,is_mobile=True).new_page(); g.on('pageerror',lambda e:print('ERR',e))
    g.add_init_script("window.__manual=1"); g.goto(f); g.wait_for_function('window.__g',timeout=60000)
    g.evaluate("""()=>{let q=31;window.R=()=>(q=q*16807%2147483647)/2147483647;Math.random=R;__g.ui.screen('');Object.assign(__g.sv,{tries:1,arm:1,lvl:5,seen:{mv:9,tw:9,tr:9,sg:9,od:9,wv:9,okp:9,eye:9,eye2:9,rg:9,res:9,late:9,pd:9,stg:9}});__g.fight();__g.sim.god=true;window.K=['light','light','light','light','s1','s2','s3','s4','heavy','dodge','guard'];window.go=n=>{for(let i=0;i<n;i++){if(R()<.11){const k=K[R()*K.length|0];__g.press(k);__g.release(k)}__g.tick(1/60)}__g.draw();return __g.S.cue}}""")
    g.add_style_tag(content='#hud{visibility:hidden!important}') if len(sys.argv)>3 else None
    for i in range(170):
        c=g.evaluate('()=>go(23)'); im=Image.open(io.BytesIO(g.screenshot())).convert('RGB'); a=np.asarray(im).astype(int); v=(a.max(2)>235).mean()*100; br.append(v); 
        if c: cu.append(v)
        if c and len(ims)<24: ims.append(im)
    b.close()
print(f[-34:],'very bright area: average %.1f%%, during warnings %.1f%%, worst %.1f%%'%(np.mean(br),np.mean(cu),max(br)),'frames',len(br),len(cu))
M=Image.new('RGB',(560*4,260*6)); [M.paste(m,(i%4*560,i//4*260)) for i,m in enumerate(ims)]; M.save(sys.argv[2])
