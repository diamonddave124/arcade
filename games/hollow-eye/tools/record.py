# plays the game by itself and records what a player would hear. record.py OUT.wav SECONDS MODE [weapon] [phase]
#  MODE: mash (all buttons)  attack  combos (each set piece in turn, prints how long each arrival really takes)
import os,sys,base64,json,wave
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out,sec,mode=sys.argv[1],float(sys.argv[2]),sys.argv[3]; wp=sys.argv[4] if len(sys.argv)>4 else 'sword'; ph=sys.argv[5] if len(sys.argv)>5 else '0'
pre=open(ROOT+'/tools/cb.js').read().split('\n',1)[1]; GAME=os.environ.get('GAME','file://'+ROOT+'/the-hollow-eye.html')
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_context(viewport={'width':736,'height':340},has_touch=True,is_mobile=True).new_page(); g.on('pageerror',lambda e:print('ERR',e))
    g.add_init_script('window.__manual=1'); g.goto(GAME); g.wait_for_function('window.__g',timeout=60000)
    if mode=='combos': g.evaluate('()=>{'+pre+'}')
    import re
    ids=[]
    for k,n in re.findall(r"^  '([^']+:\d)': \['(\w+)'",open(ROOT+"/src/audio.js").read(),re.M):
        for t in (1,2): ids.append([k,n,0,t])
    r=g.evaluate("""async([sec,mode,wp,ph,IDS,MUTE,STEM])=>{const G=__g,A=G.audio;window.T0=0;A.ctx=null;A.ok=false;A.testCtx=new OfflineAudioContext(STEM?5:2,44100*sec,44100);A.clock=()=>window.T0;A.init();if(STEM){const c=A.testCtx,m=c.createChannelMerger(5),mono=n=>{const g=c.createGain();g.channelCount=1;g.channelCountMode='explicit';A[n].connect(g);return g},sp=c.createChannelSplitter(2);A.comp.disconnect();A.comp.connect(sp);sp.connect(m,0,0);sp.connect(m,1,1);mono('warn').connect(m,0,2);mono('duckG').connect(m,0,3);for(const n of ['combo','hits','sfx'])mono(n).connect(m,0,4);c.destination.channelInterpretation='discrete';m.connect(c.destination)}
      const ev=[];const S=A.say.bind(A);A.say=(n,o)=>{const e=S(n,o);if(e)ev.push([+window.T0.toFixed(3),n]);return e};const pl=A.play.bind(A);A.play=(n,p)=>{ev.push([+window.T0.toFixed(3),'>'+n]);return pl(n,p)};
      const t0=G.tick;G.tick=d=>{t0(d);window.T0+=d};const tick=()=>G.tick(1/60);let seed=77;const R=()=>(seed=seed*16807%2147483647)/2147483647;let s2=4242;Math.random=()=>(s2=s2*16807%2147483647)/2147483647;if(MUTE)for(const n of MUTE.split(','))A[n].disconnect();
      if(mode==='combos'){const res=[];for(const [k,name,q,tier] of IDS){const [id,v]=k.split(':');let a=ev.length;go(id,+v,q,tier,+id.startsWith('overdrive'));let land=null,inn=null,conn=null;for(let i=0;i<60&&land===null;i++){window.L(1);for(;a<ev.length;a++){if(ev[a][1]===name+'In')inn=ev[a][0];if(ev[a][1]===name&&land===null)land=ev[a][0]}}for(const e of ev.slice(-40))if(e[1]===name+'In'&&e[0]>window.T0-1.2)inn=e[0];res.push([name,tier,inn===null?null:+(land-inn).toFixed(3)]);window.L(70)}return {res}}
      Object.assign(G.sv,{tries:1,arm:1,lvl:5,weapon:wp,sound:true});G.ui.screen('');G.fight();const s=G.sim;s.god=true;let cd=0;const K=['light','light','light','s1','s2','s4','heavy','dodge','guard'];
      while(window.T0<sec-1){if(G.mode==='fight'&&--cd<=0){if(mode==='attack'){cd=12;G.press('light');G.release('light')}else{cd=8+R()*8|0;const k=K[R()*K.length|0];G.press(k);G.release(k)}}s.b.hp=Math.max(s.b.hp,s.b.maxHp*[.72,.4,.2][+ph]);if(+ph&&s.b.phase<+ph)s.b.hp=s.b.maxHp*[.72,.5,.3][+ph];s.p.st=Math.max(s.p.st,40);tick()}
      const v0=ev.length;const buf=await A.testCtx.startRendering();const stems=STEM?[2,3,4].map(i=>{const x=buf.getChannelData(i),o=new Int16Array(x.length);for(let j=0;j<x.length;j++)o[j]=Math.max(-1,Math.min(1,x[j]/2))*32767;const u=new Uint8Array(o.buffer);let t='';for(let k=0;k<u.length;k+=32768)t+=String.fromCharCode.apply(null,u.subarray(k,k+32768));return btoa(t)}):[];const L=buf.getChannelData(0),Q=buf.getChannelData(1),o=new Int16Array(L.length*2);for(let i=0;i<L.length;i++){o[i*2]=Math.max(-1,Math.min(1,L[i]))*32767;o[i*2+1]=Math.max(-1,Math.min(1,Q[i]))*32767}let str='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)str+=String.fromCharCode.apply(null,u.subarray(i,i+32768));let peak=0;for(const x of L)peak=Math.max(peak,Math.abs(x));return {wav:btoa(str),ev,peak,stems}}""",[sec,mode,wp,ph,ids,os.environ.get('MUTE',''),bool(os.environ.get('STEM'))])
    if mode=='combos': json.dump(r['res'],open(out,'w')); print(r['res']); b.close(); sys.exit()
    w=wave.open(out,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(44100); w.writeframes(base64.b64decode(r['wav'])); w.close(); open(out+'.stems','wb').write(b''.join(base64.b64decode(x) for x in r['stems'])); json.dump(r['ev'],open(out+'.json','w')); print(out,'events',len(r['ev']),'peak',round(r['peak'],2)); b.close()
