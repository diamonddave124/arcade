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
    page.add_init_script("""window.__manual=1;
      localStorage.setItem('hollow-eye-1',JSON.stringify({
        lvl:7, best:91, bestRank:'B', bestGrade:'A', tries:4, wins:1, looks:['crimson','ashen'],
        look:'ashen', lay:{light:[100,62,72]}, book:{star:2}, selectedAspect:'breaker',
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

    for portrait in [False, True]:
        if portrait:
            page.set_viewport_size(dict(width=390, height=844))
            page.evaluate('G.layout()')
            swipe('hollow-eye', True)
        swipe('veiled-blade', portrait)
        assert page.locator('.records b').all_text_contents() == ['S','82s']
        swipe('marrow-sting', portrait)
    page.set_viewport_size(dict(width=844, height=390))
    page.evaluate('G.layout(); frame(40)')
    page.screenshot(path='shots/marrow-home.png')
    page.tap('#prep')
    assert page.locator('[data-boss].on').get_attribute('data-boss') == 'marrow-sting'
    page.tap('[data-boss="hollow-eye"]')
    page.tap('[data-boss="marrow-sting"]')
    page.tap('#bk')
    assert page.locator('.hero h1').inner_text() == 'The Marrow Sting'
    assert page.evaluate("""() => {
      const v=JSON.parse(localStorage.getItem('hollow-eye-1'));
      return v.best===91 && v.bestGrade==='A' && v.bladeBests.breaker[0].time===82 &&
        v.book.star===2 && v.look==='ashen' && v.lay.light.join()==='100,62,72';
    }""")
    page.tap('#go')
    assert page.evaluate("G.mode==='fight' && s.running && s.sting && G.quarry.root.visible")
    samples = [page.evaluate('frame(8)')]
    for name, x, z in [('front',0,9.5),('side',10,.6)]:
        page.evaluate("""([x,z])=>{
          G.P.root.visible=false; document.querySelector('#hud').style.visibility='hidden';
          G.shotcam({pos:{x,y:2.85,z:s.b.z+z},look:G.cam.position.clone().set(0,1.98,s.b.z),fov:35});
        }""", [x,z])
        page.screenshot(path='shots/marrow-'+name+'.png')
    samples.append(page.evaluate("""G.P.root.visible=true; document.querySelector('#hud').style.visibility='';
        frame(85)"""))
    page.screenshot(path='shots/marrow-combat.png')
    for cycle in range(3):
        # Warm all three caches, then compare identical rematches.
        result = page.evaluate("""() => {
          for(const boss of ['hollow-eye','veiled-blade','marrow-sting']) {
            G.sv.selectedBoss=boss; G.fight(true); frame(3);
          }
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
