import sys,json
from playwright.sync_api import sync_playwright
f,out,ids=sys.argv[1],sys.argv[2],sys.argv[3].split(' ')
pre=open('/home/claude/game9/tools/cb.js').read().split('\n',1)[1]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_context(viewport={'width':640,'height':300},has_touch=True,is_mobile=True).new_page(); g.on('pageerror',lambda e:print('ERR',e))
    g.add_init_script("window.__manual=1"); g.goto(f); g.wait_for_function('window.__g',timeout=60000); g.evaluate('()=>{'+pre+'}')
    if __import__('os').environ.get('P3'): g.evaluate("()=>{__g.sim.b.phase=1;__g.sim.b.hp=__g.sim.b.maxHp*.301;__g.sim.p.z=.6;L(8);__g.press('light');L(330);Z();__g.sim.p.inv=0;}")
    g.evaluate("""()=>{const gl=__g.renderer.getContext();window.px=()=>{__g.draw();const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);return a};
    window.area=()=>{const A=px(),h=[];const hide=o=>{if(o.visible){o.visible=false;h.push(o)}};for(const e of __g.show.live)hide(e.o);__g.scene.children.forEach(o=>{if(o.geometry&&o.geometry.isInstancedBufferGeometry||(o.isInstancedMesh&&!o.frustumCulled))hide(o)});const B=px();h.forEach(o=>o.visible=true);let n=0,t=A.length/4;for(let i=0;i<A.length;i+=4)if(Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2])>60)n++;return n/t*100};}""")
    R={}
    for id in ids:
        for v in (sys.argv[4].split(',') if len(sys.argv)>4 else ['0']):
            od=1 if id.startswith('overdrive') else 0
            r=g.evaluate("([id,v,od])=>{if(!go(id,v,0,1,od))return null;const o=[];for(let i=0;i<14;i++){L0();L0();L0();L0();o.push(+area().toFixed(1))}for(let i=0;i<70;i++)L0();return o}",[id,int(v),od]); R[id+':'+v]=r
    json.dump(R,open(out,'w')); b.close()
