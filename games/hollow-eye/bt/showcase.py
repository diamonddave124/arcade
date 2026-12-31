"""Build with node build.mjs --test and run python bt/showcase.py."""
from pathlib import Path
from shutil import which
from time import time

from playwright.sync_api import sync_playwright

bundle = Path(__file__).resolve().parents[1] / 'the-hollow-eye.html'
eye, blade = 'hollow-eye', 'veiled-blade'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=[
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=568, height=320), has_touch=True, is_mobile=True)
    cdp = page.context.new_cdp_session(page)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('http://localhost/**', lambda r: r.fulfill(path=bundle, content_type='text/html'))
    page.add_init_script("""window.__manual = 1;
      const key = 'hollow-eye-1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        lvl:7, xp:45, tries:5, best:98, bestRank:'B', bestGrade:'A', weapon:'hammer',
        tierMax:2, lay:{light:[100,62,72]}, book:{star:2}, look:'ashen',
        looks:['crimson','ashen','dawn','ember','basalt','void','moon','ink','monarch']
      }));
      window.bindings = 0;
      const listen = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function(...args) {
        if (this===window || this===document || ['stage','screen'].includes(this.id)) bindings++;
        return listen.apply(this,args);
      };
    """)

    def ready():
        page.wait_for_function('window.__g', timeout=90000)
        page.evaluate("""window.G = __g;
          window.frame = () => {
            G.tick(1/60);
            G.draw();
            return {...G.renderer.info.memory, programs:G.renderer.info.programs.length,
                    nodes:G.scene.children.length, bindings};
          };
          frame()""")

    def size(w, h, insets):
        global width, height, margins
        width, height, margins = w, h, insets
        page.set_viewport_size(dict(width=w, height=h))
        cdp.send('Emulation.setSafeAreaInsetsOverride',
                 dict(insets=dict(zip(['left','top','right','bottom'], insets))))
        page.evaluate('G.layout()')

    def fits():
        bad = page.evaluate("""([l,t,r,b]) => {
          const bounds = el => el.getBoundingClientRect();
          const broken = el => {
            const box = bounds(el);
            return box.x<l-.5 || box.y<t-.5 || box.right>innerWidth-r+.5 ||
              box.bottom>innerHeight-b+.5 || el.scrollWidth>el.clientWidth+1 ||
              el.scrollHeight>el.clientHeight+1;
          };
          const list = [...document.querySelectorAll('#screen button,#arcade,#ebar button')];
          const overlap = (el,i) => list.slice(i+1).some(other=>{
            const a=bounds(el), b=bounds(other);
            return a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
          });
          const panels = document.querySelectorAll('.panel,.sys,.hero,.kit,.rows,.choices,.rank');
          return [...list.filter(overlap), ...[...list,...panels].filter(broken)]
            .map(el=>[el.id || el.className || el.outerHTML,el.scrollWidth,el.clientWidth,el.scrollHeight,el.clientHeight]);
        }""", margins)
        assert not bad, (width, height, bad)
        assert page.evaluate('!scrollX && !scrollY && visualViewport.scale===1')

    def swipe(dx, dy=0, duration=.32, cancel=False):
        # Supply event timestamps so SwiftShader latency can't turn a flick into a slow drag.
        start = time() - duration
        for phase, k in [('Start', 0), ('Move', 1), ('Cancel' if cancel else 'End', 1)]:
            x, y = max(width,height)*.52 + dx*k, min(width,height)*.48 + dy*k
            if height > width:
                x, y = width-y, x
            points = [dict(x=x,y=y,id=1)] if phase in ('Start','Move') else []
            cdp.send('Input.dispatchTouchEvent', dict(type='touch'+phase, touchPoints=points,
                                                     timestamp=start+duration*k))

    def selected(boss):
        assert page.evaluate("""id => G.sv.selectedBoss===id && G.sim.boss===id &&
            !!G.court?.root.visible===(id==='veiled-blade') &&
            JSON.parse(localStorage.getItem('hollow-eye-1')).selectedBoss===id""", boss)
        if page.locator('.home').count():
            assert page.locator('h1').inner_text() == ('The Hollow Eye' if boss == eye else 'The Veiled Blade')
            assert page.locator('.pager i.on').count() == 1
        else:
            assert page.locator('[data-boss][aria-pressed=true]').get_attribute('data-boss') == boss

    page.goto('http://localhost/')
    ready()
    assert page.locator('.records b').all_text_contents() == ['A','98s']
    assert page.locator('#kitSummary').text_content() == 'Ink hammer · Warden'
    page.tap('#practice')
    assert page.locator('[data-d=sweep]').count() and not page.locator('[data-d=iai]').count()
    page.tap('#bk')
    page.evaluate("""G.sv.bladeBests={weaver:{0:{time:100,grade:'S'}},breaker:{1:{time:87,grade:'B'}}}""")
    for w,h,insets in [(844,390,(47,0,47,21)), (390,844,(0,47,0,34))]:
        size(w,h,insets)
        swipe(-44, duration=.05)
        selected(blade)
        assert page.locator('.records b').all_text_contents() == ['S','87s']
        swipe(18, duration=.04)
        swipe(120, cancel=True)
        swipe(-22, 80)
        selected(blade)
        page.wait_for_timeout(300)
        assert page.locator('.hero').evaluate("el => getComputedStyle(el).transform==='none'")
        swipe(135)
        selected(eye)
        page.tap('[data-step="1"]')
        selected(blade)
        page.tap('[data-step="-1"]')
        selected(eye)
        page.keyboard.press('ArrowLeft')
        selected(blade)
        page.tap('#prep')
        selected(blade)
        page.tap('[data-boss="hollow-eye"]')
        page.tap('#bk')
        selected(eye)
        print('PASS swipe, flick, cancellation, taps, keys, sync', w,h,flush=True)

    page.evaluate("""window.pad={buttons:[], axes:[.8,0]}; navigator.getGamepads=()=>[pad];
                     G.tick(.016); G.tick(.016)""")
    selected(blade)
    page.evaluate("pad.axes[0]=0; G.tick(.016); pad.buttons[14]={pressed:true}; G.tick(.016); pad.buttons=[]")
    selected(eye)
    page.keyboard.press('ArrowRight')
    selected(blade)
    page.reload()
    ready()
    selected(blade)
    assert page.evaluate("""G.sv.xp===45 && G.sv.weapon==='hammer' && G.sv.lay.light[0]===100 &&
      G.sv.book.star===2 && G.sv.look==='ashen' && G.sv.aspectBests.warden[0].time===98 &&
      G.sv.bestRank==='B' && G.sv.bestGrade==='A' && G.sv.bladeBests.weaver[0].grade==='S'""")
    page.evaluate('for(let i=0;i<5;i++) for(const k of G.keys(i)) G.sv.book[k]=2')
    print('PASS gamepad edges, legacy save, independent boss records and reload',flush=True)

    for w,h,insets in [(568,320,(0,0,0,0)),(667,375,(0,0,0,0)),(812,375,(44,0,44,21)),
                       (844,390,(47,0,47,21)),(390,844,(0,47,0,34)),(320,568,(0,0,0,0)),
                       (844,300,(47,0,47,21))]:
        size(w,h,insets)
        fits()
        page.tap('#practice')
        assert page.locator('[data-d=iai]').count() and not page.locator('[data-d=sweep]').count()
        fits()
        page.tap('#bk')
        page.tap('#kitSummary')
        for aspect in ['warden','breaker','weaver']:
            page.tap(f'[data-aspect="{aspect}"]')
            fits()
        page.tap('#ed')
        fits()
        assert page.evaluate("""() => {
          const pad=document.querySelector('#btns'), r=pad.getBoundingClientRect();
          const guide=getComputedStyle(pad,'::before');
          return guide.borderStyle==='dashed' && guide.pointerEvents==='none' &&
            guide.width===r[document.querySelector('.rot')?'height':'width']+'px' &&
            ['top','right','bottom','left'].every(edge=>guide[edge]==='0px');
        }""")
        page.tap('[data-e="+"]')
        page.tap('[data-e="r"]')
        assert page.evaluate("""G.ui.lay('light').join() === '88,62,88' &&
          !Object.keys(JSON.parse(localStorage.getItem('hollow-eye-1')).lay).length""")
        page.tap('[data-e="d"]')
        page.tap('#bk')
        assert not page.locator('.edit,#ebar').count()
        assert page.locator('#kitSummary').text_content() == 'Ink hammer · Weaver'
        page.tap('#book')
        for tab in range(5):
            page.tap(f'[data-p="{tab}"]')
            fits()
        page.tap('#bk')
        # Check long Results labels even when the seeded save already
        # owns every wing and cannot trigger a second unlock notification.
        page.evaluate('G.fight(true); G.tick(1/60)')
        page.tap('#pause')
        fits()
        page.tap('#lv')
        for win in (True, False):
            page.evaluate("""win => G.ui.results({boss:'The Hollow Eye',bossId:'hollow-eye',
              aspect:'Breaker',win,rank:'S',left:100,time:117,s:G.sim.s,gain:0,phase:3,
              previous:134,delta:-17,l0:7,x0:45,newGrade:win,tip:'Land three Heavy punishes.',
              line:'Unblinking unlocked · Ashen wings unlocked'},G.sv,{})""", win)
            fits()
        page.evaluate('G.title()')
        print('PASS safe menus, results, editor bounds and persisted reset',w,h,flush=True)

    size(844,390,(47,0,47,21))
    # Warm each lazy rig, then draw on every switch. Check long-lived
    # registration sites as well as WebGL allocations and audio tails.
    for prepare in [False, True]:
        if prepare:
            page.tap('#prep')
        samples = []
        for i in range(20):
            boss = blade if i%2 else eye
            if prepare:
                page.tap(f'[data-boss="{boss}"]')
            else:
                swipe(140 if i%2 else -140)
            selected(boss)
            samples.append(page.evaluate("frame()"))
        assert all(s == samples[i-2] for i,s in enumerate(samples) if i>=4), samples
        page.wait_for_function('G.audio.ok && !G.audio.sources.size && !G.audio.voices.length')
        print('PASS', 'Prepare' if prepare else 'Home', '20 switches', samples[-2:],flush=True)
    page.tap('#bk')
    page.evaluate("G.audio.setOn(false); G.sv.reduced=true")
    page.keyboard.press('ArrowLeft')
    assert page.evaluate("!G.audio.sources.size && !G.S.black && !document.querySelector('.hero').getAnimations().length")
    assert not errors, errors
    browser.close()
    print('PASS mute and reduced effects')
