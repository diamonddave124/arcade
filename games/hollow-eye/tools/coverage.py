"""Measure combo footprint with paired renders of each captured frame. See IMPACT.md."""
from pathlib import Path
import os,sys,re,base64,csv,time
from playwright.sync_api import sync_playwright
os.chdir(Path(__file__).resolve().parents[1])
label=sys.argv[1]; phase=int(os.getenv('P3','0')); versions=os.getenv('V','0')
step=int(os.getenv('STEP','5'));height=int(os.getenv('H','340'));wk=os.getenv('WK')
ids=re.findall(r"^  '([^']+>[^']+)':",Path('src/combos.js').read_text(),re.M)
if os.getenv('IDS'):ids=os.environ['IDS'].split(',')
f=Path('playable/the-hollow-eye-main.html' if label.startswith('before') else 'the-hollow-eye.html')
out=Path('shots')/label;out.mkdir(exist_ok=True,parents=True)
pre=Path('tools/cb.js').read_text().split('\n',1)[1].replace('hit=true','hit=k').replace('s.used[id]', 'p.prT=-9;p.hitAt=-10;p.clean=null;s.used[id]')
errors=[]
start=time.time()
with sync_playwright() as pw, (out/f'{phase}.csv').open('w') as stream:
 b=pw.webkit.launch(executable_path=pw.webkit.executable_path) if wk else pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 g=b.new_page(viewport={'width':736,'height':340},has_touch=True,is_mobile=True)
 g.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
 g.on('pageerror',lambda e:errors.append(str(e)));g.route("http**",lambda r:r.abort())
 g.add_init_script("window.__manual=1;let seed=77;Math.random=()=>(seed=seed*16807%2147483647)/2147483647")
 if height!=340:
  g.set_content(f.read_text().replace('340:420',f'{height}:420'))
 else:g.goto(f.resolve().as_uri())
 g.wait_for_function('window.__g',timeout=30000)
 g.evaluate('()=>{'+pre+'}')
 if phase:g.evaluate("__g.sim.b.phase=1;__g.sim.b.hp=__g.sim.b.maxHp*.301;__g.sim.p.z=.6;L(8);__g.press('light');L(330);Z();__g.sim.p.inv=0")
 g.evaluate("""()=>{
 const {renderer,scene,show,U}=__g,gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
 const a=new Uint8Array(w*h*4),b=new Uint8Array(a.length);
 const aux=scene.children.filter(o=>o.geometry?.attributes?.iP || o.isInstancedMesh&&o.count===46);
 const read=ar=>{__g.draw();gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,ar)};
 window.measure=(id,v,i,step,skip)=>{
  const {sim:s,fx}=__g,p=s.p;
  for(let j=0;j<115;j++)L0();
  show.clear();fx.clear();Z();s.wave=null;s.b.yaw=0;p.x=s.b.x;p.z=s.b.z+3.1;p.yaw=Math.PI;p.od=0;s.set('free');s.b.stag=0;s.b.state='idle';
  __g.C.snap=true;for(let j=0;j<18;j++)L0();
  let seed=321+i;Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
  const hit=go(id,v,0,1,+id.startsWith('overdrive'));
  if(!hit||hit.id!==id||hit.v!==v||hit.tier!==1||hit.q!==0)throw Error(id+JSON.stringify(hit));
  if(skip){for(let j=0;j<60;j++)L0();return null}
  const values=[];let jpg='',peak=-1,frame=-1;
  for(let t=0;t<=60;t+=step){
   if(t)for(let j=0;j<step;j++)L0();
   const hidden=[...new Set([...aux,...show.live.map(e=>e.o),...show.M.twins||[],...scene.children.filter(o=>o.isGroup&&o.children.some(x=>x.material?.uniforms?.eyeMask))])].filter(o=>o.visible);
   for(const o of scene.children)if(o.visible&&o.isGroup&&o!==__g.B.root&&o!==__g.P.root&&!hidden.includes(o)){
    let isTwin=false;o.traverse(c=>{if(c.material?.uniforms?.eyeMask&&c.material?.uniforms?.e)isTwin=true});
    if(isTwin)hidden.push(o)
   }
   for(const o of hidden)o.visible=false;
   const wound=U.woundK.value.clone();U.woundK.value.setScalar(0);
   read(b);U.woundK.value.copy(wound);for(const o of hidden)o.visible=true;read(a);
   let count=0;
   for(let j=0;j<a.length;j+=4)if(Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]))>=24)count++;
   let value=count*100/(w*h);values.push(+value.toFixed(3));
   if(value>peak){peak=value;frame=t;jpg=gl.canvas.toDataURL('image/jpeg',.97).split(',')[1]}
  }
  return [w,h,values,frame,jpg,Math.round(U.paper.value)]
 }
}""")
 wr=csv.writer(stream);wr.writerow(['id','v','peak_pct','seconds_above_2pct','peak_frame']+list(range(0,61,step)))
 focus=set(os.getenv('FOCUS','').split(',')) if os.getenv('FOCUS') else None
 for v in versions:
  for i,id in enumerate(ids):
   skip=bool(focus and id+'-'+v not in focus)
   row=g.evaluate('args=>measure(...args)',[id,int(v),i,step,skip])
   if skip:continue
   w,h,vals,k,jpg,sky=row
   assert not errors and h==height and phase==sky,(errors[:3],h,sky)
   above=sum(x>=2 for x in vals)
   row=[id,v,max(vals),round(above*step/60,3),k]
   wr.writerow(row+vals);stream.flush()
   print(round(time.time()-start,1),*row,flush=True)
   (out/f'{phase}-{id.replace(">","_")}-{v}.jpg').write_bytes(base64.b64decode(jpg))
 b.close()
