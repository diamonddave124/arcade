"""Run once after node build.mjs --test. No server or external requests."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

bundle = Path(__file__).resolve().parents[1] / 'the-hollow-eye.html'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=[
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=844, height=390), has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.route('http://localhost/**', lambda r: r.fulfill(path=bundle, content_type='text/html'))
    page.route('**/manifest.webmanifest', lambda r: r.fulfill(
        path=bundle.with_name('manifest.webmanifest'), content_type='application/manifest+json'))
    page.add_init_script("""window.__manual=1;
      Object.defineProperty(navigator,'standalone',{value:true});
      Object.defineProperties(screen,{width:{value:390},height:{value:844}});
      localStorage.setItem('hollow-eye-1',JSON.stringify({
        lvl:7, best:91, bestRank:'B', bestGrade:'A', tries:4, wins:1, looks:['crimson','ashen'],
        look:'ashen', tier:0, lay:{light:[100,62,72],s1:[98,164,50,.75]}, book:{star:2}, selectedAspect:'breaker',
        bladeBests:{breaker:{0:{grade:'S',time:82}}}
      }))""")
    page.goto('http://localhost/')
    page.wait_for_function('window.__g', timeout=90000)
    page.evaluate("""window.G=__g; window.s=G.sim; G.renderer.info.autoReset=false;
      window.frame=(n=1)=>{
        while(n--) G.tick(1/60);
        const info=G.renderer.info;
        info.reset(); G.draw();
        const {calls,triangles}=info.render;
        return {calls,triangles,...info.memory,programs:info.programs.length,nodes:G.scene.children.length};
      }; frame(30)""")
    assert page.locator('.pager i').count() == 3
    cdp = page.context.new_cdp_session(page)

    def swipe(name, portrait=False):
        for event, x in [('Start', 490), ('Move', 290), ('End', 290)]:
            point = dict(x=195, y=x) if portrait else dict(x=x, y=195)
            cdp.send('Input.dispatchTouchEvent', dict(type='touch'+event,
                     touchPoints=[] if event == 'End' else [point]))
        assert page.evaluate('s.boss') == name, (name, errors)
        page.evaluate('frame(20)')

    def layout(portrait=False, cropped=False):
        w, h = (390, 844) if portrait else (844, 390)
        page.set_viewport_size(dict(width=726 if cropped else w, height=h))
        positions = page.evaluate("""portrait=>{
          const stage=document.querySelector('#stage');
          const edges=portrait ? [0,0,59,34] : [59,59,0,21];
          ['left','right','top','bottom'].forEach((edge,i)=>
            stage.style.setProperty('--safe-'+edge,edges[i]+'px'));
          G.layout();
          return G.ui.buttons.map(b=>[b.id,b.x,b.y,b.radius]);
        }""", portrait)
        for selector in ['html','body','#stage','#c']:
            box = page.locator(selector).bounding_box()
            bleed = 2 if not portrait and selector in ('#stage','#c') else 0
            width = 726 if cropped and selector in ('html','body') else w
            assert box == dict(x=0,y=-bleed,width=width,height=h+2*bleed), (selector,box)
        return positions

    assert page.locator('link[rel=manifest]').get_attribute('href') == './manifest.webmanifest'
    assert 'Initiate' in page.locator('.chapter').text_content()
    positions = layout(cropped=True)
    for portrait in [False, True]:
        assert layout(portrait) == positions
        if portrait:
            swipe('hollow-eye', True)
        swipe('veiled-blade', portrait)
        assert page.locator('.records b').all_text_contents() == ['S','82s']
        swipe('marrow-sting', portrait)
    layout()
    page.evaluate('frame(40)')
    page.tap('#prep')
    assert page.locator('[data-boss].on').get_attribute('data-boss') == 'marrow-sting'
    page.tap('[data-boss="hollow-eye"]')
    page.tap('[data-boss="marrow-sting"]')
    assert page.locator('[data-t="0"] b').text_content() == 'Initiate'
    page.tap('[data-aspect="weaver"]')
    page.tap('#bk')
    assert page.locator('.hero h1').inner_text() == 'The Marrow Sting'
    assert page.evaluate("""() => {
      const v=JSON.parse(localStorage.getItem('hollow-eye-1'));
      return v.best===91 && v.bestGrade==='A' && v.bladeBests.breaker[0].time===82 &&
        v.tier===0 && v.lay.s1.join()==='98,164,50,0.75' &&
        v.book.star===2 && v.look==='ashen' && v.lay.light.join()==='100,62,72';
    }""")
    page.tap('#go')
    assert page.evaluate("G.mode==='stingIntro' && !s.running && s.sting && G.quarry.root.visible")
    samples = [page.evaluate('frame(56)')]
    assert page.locator('#big').text_content() == 'THE MARROW STING'
    samples.append(page.evaluate('frame(45)'))
    assert page.evaluate("G.mode==='fight' && s.running && s.time<.05")
    assert page.locator('[data-b=s1] small').text_content() == 'RIFT'
    assert 'Initiate' in page.locator('#pips').get_attribute('data-tier')
    assert page.evaluate("""() => {
      for(const kit of ['warden','breaker','weaver']) {
        G.ui.setSkills(kit);
        for(const el of document.querySelectorAll('#btns .sk small')) {
          const b=el.parentNode, original=b.style.getPropertyValue('--diameter');
          for(const size of [.75,1.35]) {
            b.style.setProperty('--diameter',(b.dataset.b==='s3'?56:50)*size+'px');
            if(!/^[A-Z]+$/.test(el.textContent) || el.getBoundingClientRect().width>b.offsetWidth)
              throw Error(el.textContent+' overflow');
          }
          b.style.setProperty('--diameter',original);
        }
      }
      s.emit('pip',{full:false});
      return document.querySelector('#hint').textContent.includes('Try RIFT');
    }""")
    samples.append(page.evaluate('frame(85)'))
    page.tap('#pause')
    assert 'Initiate' in page.locator('.paused p').text_content()
    page.tap('#lv')
    layout(True)
    page.tap('#prep')
    page.tap('#fg')
    assert page.evaluate("G.mode==='stingIntro'")
    page.evaluate('frame(35)')
    # Real touch at the rotated Pause location must release to stage.
    page.touchscreen.tap(361,796)
    assert page.evaluate("G.mode==='fight' && s.running && !document.querySelector('.paused')")
    page.evaluate('frame(4)')
    assert page.evaluate('s.time>0')
    layout()
    page.tap('#pause')
    page.tap('#rs')
    assert page.evaluate("G.mode==='fight' && s.running")
    page.evaluate("G.drill('impale'); G.fight(false)")
    assert page.evaluate("G.mode==='fight' && s.running && s.practice.id==='impale'")
    page.evaluate('G.drill(null)')
    for cycle in range(3):
        # Warm all three caches, then compare identical rematches.
        result = page.evaluate("""() => {
          for(const boss of ['hollow-eye','veiled-blade','marrow-sting']) {
            G.sv.selectedBoss=boss; G.fight(true); frame(3);
          }
          if(G.mode!=='fight' || !s.running) throw Error('rematch');
          s.b.phase=2; s.b.queue=['quarry']; s.p.z=s.b.z+3;
          const sample=frame(103);
          if(G.renderer.getContext().isContextLost() || G.renderer.getContext().getError()) throw Error('WebGL');
          return sample;
        }""")
        samples.append(result)
    print(samples, errors)
    for key in ('textures','geometries','nodes','programs'):
        assert samples[-1][key] == samples[-2][key], key
    assert not errors
    assert all(f['calls'] <= 420 and f['triangles'] <= 35000 for f in samples)
    browser.close()
