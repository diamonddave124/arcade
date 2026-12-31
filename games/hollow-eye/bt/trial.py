"""One mobile Chromium pass through the trial and its entry/exit paths."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=[
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=844, height=372), has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.route('http://localhost/**', lambda r: r.fulfill(path=root/'the-hollow-eye.html', content_type='text/html'))
    page.route('**/manifest.webmanifest', lambda r: r.fulfill(path=root/'manifest.webmanifest',
               content_type='application/manifest+json'))
    page.add_init_script("""window.__manual=1;
      Object.defineProperty(navigator,'standalone',{value:true});
      Object.defineProperties(screen,{width:{value:390,configurable:true},height:{value:844,configurable:true}});
      localStorage.setItem('hollow-eye-1',JSON.stringify({lvl:4,best:91,bestRank:'A',wins:1,
        selectedBoss:'veiled-blade',selectedAspect:'breaker',weapon:'hammer',sound:false,
        bladeBests:{weaver:{0:{time:73,grade:'S',splits:[{time:19,hits:1}]}}},
        lay:{light:[100,62,72],s1:[298,162,50,.75],heavy:[240,105,62,1.35]},
        book:{star:2,'light>rift':1}}))""")
    page.goto('http://localhost/')
    page.wait_for_function('window.__g', timeout=60000)
    page.evaluate("""async () => {
      await document.fonts.ready;
      for(const [edge,n] of Object.entries({left:47,right:47,bottom:21}))
        document.querySelector('#stage').style.setProperty('--safe-'+edge,n+'px');
      Object.defineProperty(visualViewport,'offsetTop',{value:8,configurable:true});
      __g.layout();
      __g.tick(1/60);
    }""")
    # Manual ticks advance the game clock without waiting for CSS transitions.
    page.add_style_tag(content="#btns button { transition: none !important }")
    page.locator('#tutorial.untried').tap(timeout=5000)
    result = page.evaluate("""() => {
      const G=__g, s=G.sim, $=q=>document.querySelector(q), info=G.renderer.info;
      const check=(ok,msg)=>{if(!ok) throw Error(msg+' '+JSON.stringify({
        step:G.trial?.step,beat:G.trial?.beat,scale:G.timeScale,state:s.p.state,time:s.time,kit:s.aspect}))};
      const tick=(n=1)=>{while(n--) G.tick(1/60)};
      const until=(f,msg,limit=420)=>{
        while(!f() && limit-->0) tick();
        check(f(),msg);
      };
      const tap=q=>{
        const el=$(q), r=el?.getBoundingClientRect();
        check(r && r.width>0 && r.x>=47 && r.right<=822 && r.bottom<=369,'bounds '+q);
        const x=r.x+r.width/2,y=r.y+r.height/2;
        check(el.contains(document.elementFromPoint(x,y)),'covered '+q);
        for(const type of ['pointerdown','pointerup']) el.dispatchEvent(new PointerEvent(type,{
          bubbles:true,cancelable:true,pointerId:2,isPrimary:true,pointerType:'touch',clientX:x,clientY:y}));
        tick();
      };
      const framing=()=>{
        const r=$('#c').getBoundingClientRect();
        check(r.top===-10 && r.bottom===392 && r.width===844 && !scrollY &&
          Math.abs(G.cam.aspect-r.width/r.height)<.001,'standalone bleed');
      };
      const target=(id,slow=false)=>{
        until(()=>$('#btns .lit')===G.ui[id] && (!slow || G.timeScale<.3),'waiting for '+id);
        const el=G.ui[id], c=G.ui.buttons.find(x=>x.id===id), r=el.getBoundingClientRect();
        const unit=parseFloat($('#stage').style.getPropertyValue('--u'));
        check(Math.abs(r.width-2*c.radius*unit)<1 && getComputedStyle(el,'::after').content!=='none' &&
          getComputedStyle(G.ui.heal).opacity<=.5,'halo '+id);
        if(id==='s1'||id==='heavy') check(c.scale===(id==='s1'?.75:1.35),'custom scale');
        if(G.trial.live) check(G.timeScale===1,'live rep');
      };
      const press=id=>tap('#btns [data-b='+id+']');
      const clean=()=>{
        check(!G.trial && G.timeScale===1 && !s.practice && !s.god && !s.over && !s.delayed.length &&
          !s.signature && !s.p.od && !s.s.hits && !s.b.act && s.duel && s.aspect===G.sv.selectedAspect &&
          s.splits.every(x=>!x.hits) && !$('#lesson,.guiding,.lit,.training'),'leaked trial');
        framing();
      };
      const launch=(step,aspect)=>{
        check(G.trial?.step===step && s.eye && s.aspect===aspect && s.stats.weapon==='hammer' &&
          s.practice && !s.splits && $('#lesson span').textContent==='1 / '+(step===1?6:3),'entry');
      };
      launch(1,'breaker');
      target('guard',true);
      const t=s.time;
      tick(12);
      check(s.time>t && s.time-t<.07,'soft clock');
      until(()=>$('#lesson b').textContent.includes('AGAIN'),'miss');
      check(s.s.hits===1 && s.p.hp>=1 && !s.over,'miss must land');
      target('guard',true);
      tap('#leaveTrial');
      clean();
      check(!G.sv.tutorialDone,'skip');
      tap('#prep'); tap('#tutorial');
      launch(1,'breaker');
      const before=JSON.stringify({...G.sv,tutorialDone:true});
      for(const id of ['guard','dodge']) for(const live of [false,true]) {
        target(id,!live);
        check(G.trial.live===live,'rep order');
        const surge=s.p.surge;
        press(id);
        until(()=>G.trial.beat==='rest','defense');
        check(G.trial.passed && (id!=='guard'||s.p.surge>surge),'defense contact');
      }
      target('guard',true); press('guard');
      target('heavy',true);
      check(s.b.state==='stagger','posture');
      press('heavy');
      const retry=step=>{
        until(()=>G.trial?.beat==='rest','missed contact '+step,190);
        check(!G.trial.passed && $('#lesson b').textContent==='MISSED — AGAIN','retry cue');
        target(step===6?'s3':'s1');
        check(G.trial.step===step && s.p.surge===(step===6?5:3) && !s.p.od,'retry reset');
      };
      const finish=(id,miss=false)=>{
        if(miss) {
          for(const step of [4,5]) {
            target('s1');
            s.p.z=15; // Beyond Charge range
            press('s1');
            check(G.trial.beat==='cast','starter committed');
            retry(step);
            press('s1');
          }
          target('heavy',true);
          s.p.z=15;
          press('heavy');
          retry(5);
        } else {
          target('s1'); press('s1');
        }
        const follow=id==='weaver'?'light':'heavy';
        if(miss) {
          target('s1'); press('s1'); target(follow,true);
          until(()=>G.trial.beat==='rest','link expires');
          check(!G.trial.passed,'unearned link');
        }
        for(const live of [false,true]) {
          target('s1');
          check(G.trial.step===5 && G.trial.live===live,'combo rep');
          press('s1'); target(follow,!live);
          const ring=()=>parseFloat(G.ui[follow].style.getPropertyValue('--ring')), start=ring();
          tick(live?18:80);
          check(ring()<start && G.ui[follow].classList.contains('timing'),'shrinking ring');
          press(live?(follow==='heavy'?'light':'heavy'):follow);
          until(()=>G.trial.beat==='rest','link contact');
          check(G.trial.passed && s.s.links===1,'exclusive link');
        }
        const signature=()=>{
          target('s3');
          check(s.p.surge===5 && G.trial.step===6,'finisher ready');
          press('s3');
          const starter=id==='weaver'?'s1':'s2';
          target(starter); press(starter);
          target(follow,true); press(follow);
          until(()=>s.signature,'signature');
          check(s.s.fins===1 && s.signature.name===s.kit.fin.name,'signature type');
        };
        if(miss || id==='warden') {
          signature();
          const time=G.trial.remaining;
          s.delayed.length=0; // Animation continues without the final contact.
          retry(6);
          if(G.trial.short) check(G.trial.remaining<time-1,'drill clock stopped');
        }
        signature();
        const hp=s.b.hp; tick(12); G.draw();
        until(()=>G.trial?.beat==='rest','last strike');
        check(s.b.hp<hp,'signature damage');
        until(()=>!G.trial,'complete');
        check($('.trialCard h2')?.textContent==='TRIAL COMPLETE','card');
        clean();
      };
      finish('breaker',true);
      check(before===JSON.stringify(G.sv),'unexpected progression');
      const saved=JSON.parse(localStorage.getItem('hollow-eye-1'));
      check(saved.tutorialDone && saved.best===91 && saved.book.star===2 &&
        saved.lay.light.join()==='100,62,72' && saved.lay.heavy[3]===1.35 &&
        saved.bladeBests.weaver[0].splits[0].time===19,'legacy save');
      tap('#trialGo'); clean();
      check(G.mode==='fight' && s.running,'fight now');
      s.strike('sweep',20,0,0,true);
      check(s.p.hp<s.p.maxHp && s.s.hits===1,'live damage');
      G.title(); tick();
      check(!$('#tutorial').classList.contains('untried'),'completed highlight');
      const memory=()=>[info.memory.geometries,info.memory.textures,info.programs.length,G.scene.children.length];
      const kits=['warden','breaker','weaver'], resources=[];
      for(const source of ['prep','book']) {
        for(const [i,id] of kits.entries()){
          tap('#'+source);
          tap(source==='prep'?'[data-aspect='+id+']':'[data-p="'+i+'"]');
          const original=JSON.stringify(G.sv);
          tap('#tryAspect'); launch(4,id);
          finish(id);
          check(original===JSON.stringify(G.sv),'drill modified save');
          tap('#trialBack'); G.draw();
        }
        resources.push(memory());
      }
      tap('#prep'); tap('#tryAspect');
      tick(1801);
      check($('.trialCard h2')?.textContent==='TIME’S UP','drill clock');
      clean();
      tap('#trialGo'); launch(4,'weaver');
      tap('#leaveTrial'); clean();
      tap('#practice'); tap('[data-d]');
      check(s.duel && s.practice && !s.splits && !G.trial && G.timeScale===1,'practice');
      const gl=G.renderer.getContext();
      check(!gl.isContextLost() && !gl.getError() && resources[0].join()===resources[1].join(),
        'WebGL '+JSON.stringify(resources));
      return {full:true,drills:6,resources};
    }""")
    for width, height, inset in [(568, 320, 0), (852, 393, 59)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.evaluate("""([w,h,inset]) => {
          const G=__g, $=q=>document.querySelector(q);
          Object.defineProperties(screen,{width:{value:h},height:{value:w}});
          Object.defineProperty(visualViewport,'offsetTop',{value:0});
          for(const [edge,n] of Object.entries({left:inset,right:inset,bottom:inset?21:0}))
            $('#stage').style.setProperty('--safe-'+edge,n+'px');
          G.title(); G.layout();
          const box=q=>$(q).getBoundingClientRect();
          for(const short of [false,true]){
            $('#prep').click();
            const footer=box('.loadout footer');
            $(short?'#tryAspect':'#tutorial').click();
            G.tick(1/60);
            for(const cue of ['PARRY THE WHITE FLASH','WARD · COUNTER STANCE','CHAIN NOW · LINK WINDOW']){
              G.ui.trialCue(cue,null);
              const r=box('#lesson');
              if(!r.width || r.right>box('#leaveTrial').left || r.left<box('.hp').right ||
                 r.bottom>Math.min(footer.top,box('#boss').top,box('#btns').top) ||
                 $('#lesson').scrollWidth>$('#lesson').clientWidth+1)
                throw Error(w+' '+cue+' '+JSON.stringify(r));
            }
            $('#leaveTrial').click();
          }
        }""", [width, height, inset])
    assert not errors, errors
    print(result)
    browser.close()
