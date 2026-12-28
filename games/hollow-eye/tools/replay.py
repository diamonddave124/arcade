"""Capture a deterministic fight against the built game with its Web Audio mix.
Run python3 tools/replay.py NAME [seconds] [fps]. Requires ffmpeg."""
from playwright.sync_api import sync_playwright
import sys,os,base64,subprocess as sp
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
name=sys.argv[1]; sec=int(sys.argv[2]) if len(sys.argv)>2 else 10
fps=int(sys.argv[3]) if len(sys.argv)>3 else 20
assert not 60%fps
os.makedirs('shots/'+name,exist_ok=True)
out='shots/'+name
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=pw.webkit.executable_path) if os.getenv('WK') else pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 g=b.new_page(viewport={'width':736,'height':340},has_touch=True,is_mobile=True)
 g.on('pageerror',lambda e: print('ERROR',e))
 g.on('console',lambda m:print(m.text[:500]) if m.type=='error' else None)
 g.add_init_script('''window.__manual=1;window.time=0;window.AudioContext=function(){
 const c=window.mix=new OfflineAudioContext(1,44100*'''+str(sec)+''',44100);
 return new Proxy(c,{get(c,k){if(k==='currentTime')return time;if(k==='resume')return ()=>Promise.resolve();
 const v=c[k];return typeof v==='function'?v.bind(c):v}})};
 let seed=99; Math.random=()=>(seed=seed*16807%2147483647)/2147483647;''')
 g.goto('file://'+os.getcwd()+'/the-hollow-eye.html');g.wait_for_function('window.__g')
 g.evaluate('''()=>{window.dispatchEvent(new Event("pointerup")); const a=__g;
 a.sv.tries=1;a.sv.lvl=6;a.sv.arm=1;a.sv.str=a.sv.vit=4;a.fight();a.setBot("pro");
 window.hits=[];let old=a.show.hit;a.show.hit=d=>{hits.push([time.toFixed(3),d.id,d.v,d.tier]);old(d)}
 }''')
 # Optional controlled sequence with real input windups and contact times.
 if os.getenv("REEL"):
  pre=open("tools/cb.js").read().split("window.Z=",1)[1]
  setup="window.Z="+pre.split("let hit=false;")[0]+"p.prT=-9;p.hitAt=-10;__g.press"+pre.split("__g.press",1)[1].split("for(let i=0;i<90")[0]+"};"
  g.evaluate("()=>{__g.setBot(null);__g.sim.god=true;"+setup+"Z();}")
  g.evaluate("""moves=>{window.sequence=frame=>{
    const i=(frame-85)/98;
    if(moves[i])go(moves[i],0,0,1,+moves[i].startsWith("overdrive"));
  }}""",os.environ["REEL"].split(","))
 if os.getenv('MASH'):
  g.evaluate("""bright=>{
    const a=__g,s=a.sim; a.setBot(null);s.god=true;
    Object.assign(a.sv.seen,{mv:9,tw:9,tr:9,sg:9,od:9,wv:9,okp:9,eye:9,rg:9});
    let step=n=>{for(let j=0;j<n;j++)a.tick(1/60)};step(90);
    if(bright){
      s.b.phase=1;s.b.hp=s.b.maxHp*.301;s.p.z=.6;step(8);a.press("light");a.release("light");step(330);
      s.clearActs();s.b.gap=.64;s.handQ=[];s.b.hp=s.b.maxHp*.65;
    }
    s.p.z=s.b.z+3.2;s.p.x=s.b.x;s.p.surge=5;s.b.gap=.74;
    a.C.snap=true;step(8);
    let seed=bright?19:456;
    const rand=()=>(seed=seed*16807%2147483647)/2147483647;
    const keys=['light','s1','s4','light','dodge','s2','light','heavy','guard','s1','s2','light'];
    window.sequence=f=>{
      if(f%39===0)s.p.surge=Math.min(5,s.p.surge+1.4);
      if(f%7===0){const key=keys[Math.floor(rand()*keys.length)];a.press(key);a.release(key)}
    };
    hits.length=0;
    if(Math.round(a.U.paper.value)!==bright)throw Error("incorrect phase")
  }""",int(os.getenv('P3','0')))
 for i in range(sec*fps):
  jpg=g.evaluate("""([i,n])=>{for(let j=0;j<n;j++){window.time=(i*n+j)/60;window.sequence?.(i*n+j);__g.tick(1/60)}__g.draw();return document.querySelector('#c').toDataURL('image/jpeg',.96).split(',')[1]}""",[i,60//fps])
  open(out+'/%05d.jpg'%i,'wb').write(base64.b64decode(jpg))
 print(g.evaluate('hits'))
 data=g.evaluate("""async()=>{let a=(await mix.startRendering()).getChannelData(0),b=new Uint8Array(a.buffer),s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}""")
 b.close()
sp.run(['ffmpeg','-loglevel','error','-y','-framerate',str(fps),'-i',out+'/%05d.jpg','-f','f32le','-ar','44100','-ac','1','-i','pipe:0','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',out+'.mp4'],input=base64.b64decode(data),check=True)
