"""Run after node build.mjs --test. Uses deterministic fights and real touch taps."""
from pathlib import Path
from shutil import which

from playwright.sync_api import sync_playwright

from phone import check_controls, positions


bundle = Path(__file__).resolve().parents[1] / 'the-hollow-eye.html'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=[
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=568, height=320), has_touch=True, is_mobile=True)
    cdp = page.context.new_cdp_session(page)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('http://localhost/**', lambda route: route.fulfill(path=bundle, content_type='text/html'))
    page.add_init_script("""window.__manual = 1;
      if (!localStorage.getItem('hollow-eye-1')) localStorage.setItem('hollow-eye-1', JSON.stringify({
        lvl: 1, best: 9, bestRank: 'A', bests: {0: [9, 'A']}, weapon: 'blades', sound: false, reduced: true
      }));
    """)

    def boot():
        page.goto('http://localhost/')
        page.wait_for_function('window.__g', timeout=90000)
        page.evaluate("""window.G = __g; window.S = G.sim;
          window.advance = (seconds) => {
            for (let i = 0; i < seconds * 60 && G.mode === 'fight'; i++) S.step(1/60, G.inp);
          };
          window.cine = () => {
            for (let i = 0; i < 200 && ['death', 'finisher'].includes(G.mode); i++) G.tick(.05);
          };
          G.tick(1/60);
        """)

    def within(selector, width, height, inset=0, bottom=0):
        for element in page.locator(selector).all():
            box = element.bounding_box()
            assert box and box['x'] >= inset and box['y'] >= 0, (selector, box)
            assert box['x'] + box['width'] <= width - inset + .01, (selector, box)
            assert box['y'] + box['height'] <= height - bottom + .01, (selector, box)

    def return_to_fight(before, width, height, inset=0, bottom=0):
        assert page.evaluate("G.mode === 'fight' && S.practice.speed === 1 && S.splits === null")
        within('#back-to-fight', width, height, inset, bottom)
        page.tap('#back-to-fight')
        assert page.evaluate("G.mode === 'fight' && S.running && !S.practice && !S.lethal && S.p.hp === S.p.maxHp")
        assert page.locator('#back-to-fight').is_hidden()
        assert positions(page) == before
        check_controls(page)

    boot()
    for width, height, inset, bottom in [(568, 320, 0, 0), (852, 393, 59, 21)]:
        page.set_viewport_size(dict(width=width, height=height))
        cdp.send('Emulation.setSafeAreaInsetsOverride', dict(
            insets=dict(left=inset, top=0, right=inset, bottom=bottom)))
        page.evaluate('G.layout()')
        for selector in ['#stage', '#c']:
            assert page.locator(selector).bounding_box() == dict(x=0, y=0, width=width, height=height)
        assert 'viewport-fit=cover' in page.locator('meta[name=viewport]').get_attribute('content')
        assert page.evaluate("""() => !scrollX && !scrollY && getComputedStyle(document.body).touchAction === 'none' &&
          ['touchstart', 'touchmove', 'touchend', 'gesturestart'].every(type =>
            !document.dispatchEvent(new Event(type, {bubbles: true, cancelable: true})))""")
        page.evaluate("G.sv.selectedBoss = 'hollow-eye'; G.fight(true); G.tick(1/60)")
        before = positions(page)
        page.evaluate("""S.b.gap = 999; advance(1); S.phaseShift();
          S.p.hp = 1; S.p.inv = 0;
          S.zones.push({id: 'lightning', x: S.p.x, z: S.p.z, t: 0, warn: 0, r: 1, dmg: 21});
          S.stepHazards(1/60); cine();
        """)
        assert page.evaluate("S.lethal.id === 'lightning' && S.lethal.string === null")
        assert page.locator('.phase-splits').inner_text().splitlines() == ['P1 1s · 0 hits', 'P2 0s · 1 hit']
        assert page.locator('#practice').inner_text() == 'Practice Red Lightning'
        within('.sys, .sys footer button', width, height, inset, bottom)
        page.tap('#practice')
        assert page.evaluate("S.boss === 'hollow-eye' && S.practice.id === 'lightning' && S.stats.weapon === 'blades'")
        return_to_fight(before, width, height, inset, bottom)

        for follow_up, label in [(False, 'Silk Cut'), (True, 'Cut › Cut')]:
            page.evaluate("""() => {
              Object.assign(G.sv, {selectedBoss: 'veiled-blade', selectedAspect: 'breaker'});
              G.fight(true); G.tick(1/60);
            }""")
            before = positions(page)
            page.evaluate("""followUp => {
              S.p.z = S.b.z + 3.5;
              S.b.gap = 0;
              // Let the authored opening pair run. Survive the opener when testing its follow-up.
              S.p.hp = followUp ? 100 : 1;
              for (let i = 0; i < 200 && G.mode === 'fight'; i++) {
                if (followUp && S.b.act?.string) { S.p.hp = 1; S.p.inv = 0; }
                S.step(1/60, G.inp);
              }
              cine();
            }""", follow_up)
            assert page.evaluate('S.lethal') == dict(id='cut', string='cut cut' if follow_up else None)
            assert page.locator('#practice').inner_text() == f'Practice {label}'
            within('.sys, .sys footer button', width, height, inset, bottom)
            page.tap('#practice')
            assert page.evaluate("""followUp => S.boss === 'veiled-blade' &&
              S.practice.id === 'cut' && S.practice.string === (followUp ? 'cut cut' : null) &&
              S.aspect === 'breaker' && S.stats.weapon === 'blades'""", follow_up)
            return_to_fight(before, width, height, inset, bottom)

    def clear(durations):
        page.evaluate("""durations => {
          Object.assign(G.sv, {selectedBoss: 'hollow-eye', selectedAspect: 'warden', tier: 0});
          G.fight(true);
          for (const [phase, duration] of durations.entries()) {
            S.b.gap = 999;
            advance(duration);
            if (phase === 1) S.strike('sweep', 26, S.b.x, S.b.z, true);
            if (phase < 2) S.phaseShift();
          }
          S.finishReady(); G.finisher(); cine();
        }""", durations)
        within('.sys, .sys footer button', 852, 393, 59, 21)
        return page.evaluate("JSON.parse(localStorage.getItem('hollow-eye-1'))")

    legacy = clear([3, 3, 4])
    assert legacy['bests']['0'] == [9, 'A']
    assert legacy['aspectBests']['warden']['0']['time'] == 9
    assert 'splits' not in legacy['aspectBests']['warden']['0']
    pb = clear([2, 3, 4])
    expected = [dict(time=2, hits=0), dict(time=3, hits=1), dict(time=4, hits=0)]
    assert pb['aspectBests']['warden']['0']['splits'] == expected
    boot()
    slower = clear([1, 5, 4])
    assert page.locator('.phase-splits').inner_text().splitlines() == [
        'P1 1s (−1s) · 0 hits', 'P2 5s (+2s) · 1 hit', 'P3 4s · 0 hits']
    assert slower['aspectBests']['warden']['0']['splits'] == expected
    # A foreground attempt can reject until a trusted touch arrives.
    page.evaluate("""() => {
      window.resumes = 0;
      const context = G.audio.ctx = new AudioContext();
      Object.defineProperty(context, 'state', {value: 'interrupted'});
      context.resume = () => ++resumes < 3 ?
        Promise.reject(new Error('Gesture required')) : Promise.resolve();
      window.dispatchEvent(new Event('pageshow'));
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    assert page.evaluate('resumes') == 0
    page.evaluate("""G.audio.on = true;
      window.dispatchEvent(new Event('pageshow'));
      document.dispatchEvent(new Event('visibilitychange'));
    """)
    assert page.evaluate('resumes') == 2
    page.touchscreen.tap(1, 1)
    assert page.evaluate('resumes >= 3')
    page.evaluate("G.audio.ctx.close()")
    assert not errors, errors
    print('PASS: lethal Eye hazard, Blade opener and follow-up, live rematch, phase PBs and legacy saves, landscape touch locks, audio retry and mute')
