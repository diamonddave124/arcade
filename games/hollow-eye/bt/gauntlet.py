"""One offline mobile Chromium session. Accelerate HP thresholds, keep real inputs and scene swaps."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

bundle = Path(__file__).resolve().parents[1] / 'the-hollow-eye.html'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=[
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=568,height=320), is_mobile=True, has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.route('http://localhost/**', lambda r: r.fulfill(path=bundle, content_type='text/html'))
    page.route('**/manifest.webmanifest', lambda r: r.fulfill(path=bundle.with_name('manifest.webmanifest'), content_type='application/manifest+json'))
    page.add_init_script("""window.__manual=1;
        Object.defineProperty(navigator,'standalone',{value:true});
        Object.defineProperties(screen,{width:{get:()=>innerHeight},height:{get:()=>innerWidth}});
        localStorage.setItem('hollow-eye-1',JSON.stringify({lvl:4,wins:1,best:88,bestRank:'A',
          selectedAspect:'breaker',selectedBoss:'veiled-blade',weapon:'hammer',lay:{s1:[98,164,50,.75]}}))""")
    page.goto('http://localhost/')
    page.wait_for_function('window.__g', timeout=90000)
    js = page.evaluate
    js("""window.G=__g; window.s=G.sim; G.renderer.info.autoReset=false;
      window.step=n=>{while(n--) G.tick(1/60)};
      window.frame=n=>{
        step(n);
        const info=G.renderer.info;
        info.reset(); G.draw();
        return [info.render.calls,info.memory.geometries,info.memory.textures,info.programs.length];
      };
      window.shape=w=>{
        for(const edge of ['left','right','bottom']) document.querySelector('#stage').style.setProperty(
          '--safe-'+edge, (w===568?0:edge==='bottom'?21:59)+'px');
        G.layout(); step(15);
      }; shape(568);""")

    def bounds(selector):
        result = page.eval_on_selector_all(selector, """els=>els.map(el=>{
          const {left,right,top,bottom}=el.getBoundingClientRect();
          return [el.id||el.dataset.pick,left,right,top,bottom,el.scrollWidth-el.clientWidth,
            [...el.children].every(c=>{const r=c.getBoundingClientRect();
              return r.left>=left && r.right<=right && r.top>=top && r.bottom<=bottom})];
        })""")
        w,h = js('[innerWidth,innerHeight]')
        inset = 59 if w==852 else 0
        assert result
        last = inset
        for key,x,r,y,b,overflow,ok in result:
            assert x>=last and r<=w-inset and y>=0 and b<=h and overflow<=1 and ok, result
            last=r

    def pick(stage, selector='[data-pick]'):
        assert js('G.run.stage') == stage, errors
        assert page.locator('[data-pick]').count()==3
        bounds('[data-pick]')
        page.locator(selector).first.tap()

    def defeat_boss():
        js("""() => {
          for(let i=0;i<3;i++){
            s.hitBoss(1e6,0,'heavy',0);
            if(i<2) step(Math.ceil(s.b.dur*60)+2);
          }
          s.p.x=s.b.x; s.p.z=s.b.z+3; s.set('free'); s.hitstop=0;
          G.press('light'); step(1); G.release('light'); step(38);
        }""")

    bounds('.home footer button')
    page.tap('#prep')
    bounds('.loadout footer button')
    assert page.get_attribute('#grace','aria-pressed')=='false'
    page.tap('#grace')
    page.tap('#fg')
    js('G.fight(true)')
    assert js('s.grace===20 && s.p.flasks===4 && !s.boons')
    defeat_boss()
    js('step(600)')
    assert 'GRACE CLEAR' in page.inner_text('.results')
    assert js('G.sv.wins===2 && !Object.keys(G.sv.bladeBests).length && G.sv.best===88')
    page.tap('#pp')
    page.tap('#grace')
    page.tap('#gauntlet')
    samples=[]
    for i,w in enumerate([568,852,852]):
        page.set_viewport_size(dict(width=w,height=320 if w==568 else 393))
        js('shape('+str(w)+')')
        pick('opening')
        for n,boss in enumerate(['hollow-eye','veiled-blade','marrow-sting'],1):
            assert js('s.boss')==boss and js("G.mode==='fight' && s.boons.owned.size>0"), errors
            assert page.inner_text('#big')==f'ROUND {n} / 3'
            for sel in ['#stage','#c']:
                box=page.locator(sel).bounding_box()
                assert box==dict(x=0,y=-2,width=w,height=(324 if w==568 else 397)),box
            js("s.p.surge=5; s.b.gap=10; s.p.z=1; s.tryAction('s1')")
            frames=[js(f'frame({k})') for k in [1,11,8,16]]
            js("s.set('free'); s.tryAction('heavy')")
            frames.extend(js(f'frame({k})') for k in [10,14,8,14])
            print(i+1,boss,max(f[0] for f in frames),frames[-1][1:],flush=True)
            samples.extend(frames)
            defeat_boss()
            if n==1:
                assert page.locator('.draft em:not(:empty)').count()>=1
                pick('second','.draft button:has(em:not(:empty))')
                pick('altar','[data-pick=vow]')
            elif n==2:
                assert page.locator('[data-pick=after],[data-pick=wake]').count()==2
                pick('final','[data-pick=after]')
        assert 'Gauntlet Mastery' in page.inner_text('.gauntlet')
        assert js('G.sv.gauntlet.completed')==i+1
        page.tap('#againRun')
        assert js('!G.run.owned.length && !s.boons && G.run.seconds===0')
    page.tap('#leaveRun')
    bounds('.home footer button')
    page.tap('#prep')
    bounds('.loadout footer button')
    page.tap('#fg')
    js('G.fight(true)')
    assert js("""!G.run && !s.boons && !s.grace && s.duel && s.incoming===1 &&
       s.p.flasks===3 && G.sv.lay.s1.join()==='98,164,50,0.75' && G.sv.best===88""")
    assert not errors, errors
    peak=max(f[0] for f in samples)
    warm={tuple(f[1:]) for f in samples[-24:]}
    print('peak',peak,'warm',warm)
    assert peak<=430 and len(warm)==1
    browser.close()
