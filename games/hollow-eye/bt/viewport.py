"""Run node build.mjs --test, then python bt/viewport.py with Playwright."""
from pathlib import Path
from shutil import which

from phone import check_controls, check_edges, positions
from playwright.sync_api import sync_playwright

bundle = Path(__file__).resolve().parents[1] / 'the-hollow-eye.html'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=[
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=852, height=393), has_touch=True,
                            is_mobile=True, device_scale_factor=3)
    cdp = page.context.new_cdp_session(page)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('http://localhost/**', lambda r: r.fulfill(path=bundle, content_type='text/html'))
    page.add_init_script('window.__manual = 1')
    page.goto('http://localhost/')
    page.wait_for_function('window.__g', timeout=90000)
    assert 'viewport-fit=cover' in page.locator('meta[name=viewport]').get_attribute('content')
    assert page.locator('meta[name=apple-mobile-web-app-status-bar-style]').get_attribute('content') == 'black-translucent'
    page.evaluate('window.G = __g; G.tick(1/60)')

    def check_frame(w, h):
        # Allow the emulated screen change and the game's deferred resize
        # to settle even on a busy software renderer.
        bleed = page.evaluate("navigator.standalone && innerWidth>innerHeight ? 2+visualViewport.offsetTop : 0")
        h += bleed + (2 if bleed else 0)
        page.wait_for_function("""([w,h]) => {
          const box = document.querySelector('#stage').getBoundingClientRect();
          return box.width === w && box.height === h;
        }""", arg=[w,h], timeout=10000)
        page.wait_for_timeout(400)
        for selector in ['#stage', '#c']:
            box = page.locator(selector).bounding_box()
            assert box == dict(x=0, y=-bleed, width=w, height=h), (selector, box, w, h)

    def resize(w, h, insets):
        global left, top, right, bottom, width, height
        width, height = w, h
        left, top, right, bottom = insets
        page.set_viewport_size(dict(width=w, height=h))
        cdp.send('Emulation.setSafeAreaInsetsOverride', dict(
            insets=dict(left=left, top=top, right=right, bottom=bottom)))
        page.evaluate("visualViewport.dispatchEvent(new Event('resize'))")
        check_frame(w, h)
        assert page.evaluate("!scrollX && !scrollY")
        assert page.evaluate("""() => {
          const c = G.renderer.domElement, ratio = Math.max(innerWidth,innerHeight)/Math.min(innerWidth,innerHeight);
          return Math.abs(G.cam.aspect-ratio)<.0001 && Math.abs(c.width-ratio*c.height)<=.5 &&
            G.renderer.getPixelRatio()===1 && c.height<=360 && c.width*c.height<287000;
        }""")

    def safe(selector):
        for node in page.locator(selector).all():
            r = node.bounding_box()
            assert r and r['x'] >= left and r['y'] >= top, (selector, r)
            assert r['x']+r['width'] <= width-right and r['y']+r['height'] <= height-bottom, (selector, r)

    def touch(kind, points):
        cdp.send('Input.dispatchTouchEvent', dict(type='touch'+kind, touchPoints=[
            dict(x=x, y=y, id=i) for i, (x, y) in enumerate(points)]))

    for w, h, insets in [(852, 393, (59, 0, 59, 21)), (393, 852, (0, 59, 0, 34)),
                         (390, 700, (0, 47, 0, 21)), (844, 300, (47, 0, 47, 21))]:
        resize(w, h, insets)
        safe('#arcade')
        page.evaluate('G.fight(true); G.tick(1/60)')
        safe('#tl,#boss,#stick,#btns [data-b=heal]')
        check_edges(page, cdp)
        check_controls(page)
        if max(w,h) == 852:
            hud = positions(page)
            if w > h:
                reference = hud
                print('Landscape centers and sizes', hud, flush=True)
            else:
                assert hud == reference, (hud, reference)
            for name in ['guard','dodge','pause']:
                x,y,d,_ = hud[name]
                assert 24 <= 852-x-d/2 <= 38, (name,hud[name])
            assert hud['pause'][1] < 34
            assert hud['heavy'][0]-hud['heavy'][2]/2 > hud['boss'][0]+hud['boss'][2]/2+10
        # Drag from beside the cutout while holding Attack, then cancel both.
        point = (lambda x,y: (w-y,x)) if h>w else (lambda x,y: (x,y))
        attack = page.locator('[data-b=light]').first.bounding_box()
        finger = (attack['x']+attack['width']/2, attack['y']+attack['height']/2)
        touch('Start', [point(64, 130), finger])
        touch('Move', [point(114, 130), finger])
        page.evaluate('G.tick(1/60)')
        assert page.evaluate("G.inp.hold.light && G.inp.mx>.9 && Math.abs(G.inp.mz)<.1")
        safe('#stick,#stick i')
        touch('Cancel', [])
        page.evaluate('G.tick(1/60)')
        assert page.evaluate("!G.inp.hold.light && !G.inp.mx && !G.inp.mz")
        page.tap('#pause')
        safe('#arcade')
        page.tap('#re')
        page.tap('#pause')
        page.tap('#lv')
        print('PASS', w, h, insets, flush=True)
    # Turn the device during a drag. Touch release can arrive after rotation.
    page.evaluate("G.fight(true)")
    touch('Start', [(110, 115)])
    touch('Move', [(165, 115)])
    page.evaluate("G.tick(1/60)")
    assert page.evaluate("G.inp.mx>.9")
    resize(393, 852, (0, 59, 0, 34))
    page.evaluate("G.tick(1/60)")
    assert page.evaluate("!G.inp.mx && !G.inp.mz")
    touch('End', [])
    touch('Start', [(263, 160)])
    touch('Move', [(263, 215)])
    page.evaluate("G.tick(1/60)")
    assert page.evaluate("G.inp.mx>.9")
    touch('End', [])
    page.tap('#pause')
    resize(852, 393, (59, 0, 59, 21))
    safe('#arcade')
    page.tap('#re')
    assert page.evaluate("G.mode==='fight'")
    print('PASS live rotation, paused rotation and fresh touch', flush=True)

    # Portrait-ordered screen even when landscape. Exercise both browser
    # modes, with short viewports and with a nonzero visual viewport origin.
    for standalone in (False, True):
        page.evaluate("""flag => {
          Object.defineProperty(navigator,'standalone',{value:flag,configurable:true});
          G.fight(true); G.tick(1/60);
        }""", standalone)
        for w, h, chin, insets in [(393,852,34,(0,59,0,34)), (852,393,21,(59,0,59,21))]:
            left, top, right, bottom = insets
            width, height = w, h
            cdp.send('Emulation.setDeviceMetricsOverride', dict(width=w, height=h-chin,
                     mobile=True, deviceScaleFactor=3, screenWidth=393, screenHeight=852))
            cdp.send('Emulation.setSafeAreaInsetsOverride', dict(
                insets=dict(left=left, top=top, right=right, bottom=bottom)))
            page.evaluate('G.layout()')
            check_frame(w,h)
            safe('#tl,#boss,#stick,#btns [data-b=heal]')
            assert page.evaluate("Math.abs(G.cam.aspect-852/document.querySelector('#c').clientHeight)<.0001")
            assert positions(page) == reference, positions(page)
            check_controls(page)
            check_edges(page, cdp)
            # Capture the whole display with the top offset inside the
            # layout viewport. Screen-space top is game left when rotated.
            cdp.send('Emulation.setDeviceMetricsOverride', dict(width=w, height=h,
                     mobile=True, deviceScaleFactor=3, screenWidth=393, screenHeight=852))
            page.evaluate("""offset => {
              Object.defineProperties(visualViewport,{
                offsetTop:{value:offset,configurable:true},height:{value:innerHeight-offset,configurable:true}
              });
              visualViewport.dispatchEvent(new Event('scroll'));
            }""", 59 if h>w else 8)
            check_frame(w,h)
            check_edges(page, cdp)
            check_controls(page)
            assert positions(page) == reference, positions(page)
            page.evaluate("delete visualViewport.offsetTop; delete visualViewport.height; G.layout()")
            assert positions(page) == reference
            print('PASS', 'standalone' if standalone else 'Safari', w, h, 'edge pixels and parity', flush=True)
    # Same-frame burn during Grinding Arm must leave END IT tappable.
    page.evaluate("""() => {
      const s = G.sim;
      s.b.phase = 2;
      s.b.hp = s.floor()*s.b.maxHp+1;
      s.p.z = s.b.z+3;
      s.beginClash();
      s.bleed(2,'burn');
      for (let i=0; i<15; i++) G.tick(1/60);
    }""")
    assert not page.locator('#clash.on').count()
    page.tap('#fin')
    page.evaluate("G.tick(1/60)")
    assert page.evaluate("G.sim.over==='finisher'")
    print('PASS touch finisher after interrupted clash', flush=True)
    assert not errors, errors
    browser.close()
