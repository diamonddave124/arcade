"""After node build.mjs --test, run python bt/boss2-browser.py with Playwright."""
from pathlib import Path
from shutil import which

from phone import check_controls, check_edges, positions
from playwright.sync_api import sync_playwright

bundle = Path(__file__).resolve().parents[1] / 'the-hollow-eye.html'
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=which('chromium'),
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    )
    page = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    # Isolated browser storage, no server and no external requests.
    page.route('http://localhost/**', lambda r: r.fulfill(path=bundle, content_type='text/html'))
    page.add_init_script("""window.__manual = 1;
        if (!localStorage.getItem('hollow-eye-1')) localStorage.setItem('hollow-eye-1', JSON.stringify({
          lvl:5, weapon:'hammer', best:91, bestRank:'A', bestGrade:'S', tries:4, wins:1,
          tierMax:2, xp:51, pts:1, str:2, vit:1, foc:1, looks:['crimson','ashen','dawn'], look:'ashen',
          selectedAspect:'breaker', aspectBests:{breaker:{1:{grade:'B',time:112}}},
          book:{star:2}, lay:{light:[26,108,68]}
        }))""")
    page.goto('http://localhost/')

    def ready():
        page.wait_for_function('window.__g', timeout=120000)
        page.evaluate("""() => {
          window.G = __g;
          window.s = G.sim;
          G.renderer.info.autoReset = false;
          window.run = n => {
            while (n--) G.tick(1/60);
            G.renderer.info.reset();
            G.draw();
            const {render, memory} = G.renderer.info;
            return {calls:render.calls, triangles:render.triangles, ...memory, nodes:G.scene.children.length};
          };
          run(50);
        }""")

    ready()
    page.tap('#prep')
    assert page.evaluate("G.sv.aspectBests.warden[0].time===91 && G.sv.aspectBests.warden[0].grade==='S'")
    for w, h in [(667, 300), (844, 270), (667, 375), (568, 320), (844, 300),
                 (812, 375), (932, 430), (390, 844), (844, 390)]:
        page.set_viewport_size(dict(width=w, height=h))
        page.evaluate('G.layout()')
        overflow = page.evaluate("""[...document.querySelectorAll('.loadout button')].filter(e => {
          const r = e.getBoundingClientRect();
          return r.x<0 || r.y<0 || r.right>innerWidth || r.bottom>innerHeight;
        }).map(e => e.innerText)""")
        assert not overflow, (w, h, overflow)

    page.tap('[data-boss="veiled-blade"]')
    page.tap('[data-t="1"]')
    page.reload()
    ready()
    assert page.evaluate("""s.duel && G.sv.xp===51 && G.sv.weapon==='hammer' &&
        G.sv.selectedAspect==='breaker' && G.sv.look==='ashen' && G.sv.lay.light[0]===26 &&
        G.sv.book.star===2 && G.sv.tier===1 && G.sv.str===2""")
    assert page.locator('#kitSummary').text_content() == 'Ink hammer · Breaker'
    page.tap('#kitSummary')
    page.tap('#pr')
    page.tap('#strings')
    assert page.locator('#strings').get_attribute('aria-pressed') == 'true'
    for width,height in [(568,320),(844,270),(390,844),(844,390)]:
        page.set_viewport_size(dict(width=width,height=height))
        page.evaluate('G.layout()')
        assert page.evaluate('''[...document.querySelectorAll('.prep button')].every(el=>{
          const r=el.getBoundingClientRect();
          return r.top>=0 && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
            el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1;
        })'''), (width,height)
    page.tap('[data-v="1.35"]')
    page.tap('[data-d="step cut"]')
    assert page.evaluate('''() => {
      run(128);
      if (s.b.act?.id!=='step' || s.practice.speed!==1.35 || s.b.act.last) return false;
      for(let i=0;i<160 && s.b.act?.id!=='cut';i++) G.tick(1/60);
      return s.b.act?.id==='cut' && s.b.act.last && s.pr.streak===0;
    }''')
    page.tap('#pause')
    page.tap('#pk')
    assert page.locator('[data-d="step cut"].on').count()
    page.tap('#strings')
    page.tap('[data-v="1"]')
    page.tap('[data-d="step"]')
    page.evaluate('run(128)')
    assert page.evaluate("s.b.act.id==='step' && s.b.act.last && G.audio.duel && G.audio.ok")
    # This legacy Attack overlaps the old Parry. Resolve on screen but
    # leave the original save intact until an explicit edit.
    cdp = page.context.new_cdp_session(page)
    for width,height,insets in [(844,390,(47,0,47,21)),(390,844,(0,47,0,34))]:
        page.set_viewport_size(dict(width=width,height=height))
        cdp.send('Emulation.setSafeAreaInsetsOverride',
                 dict(insets=dict(zip(['left','top','right','bottom'],insets))))
        page.evaluate('G.layout()')
        check_edges(page, cdp)
        check_controls(page)
        assert page.evaluate("G.ui.buttons.every(c=>c.scale===1) && G.sv.lay.light.join()==='26,108,68'")
        if width>height:
            native = positions(page)
        else:
            assert positions(page)==native
    print('PASS Blade edge pixels and legacy control parity', flush=True)
    page.set_viewport_size(dict(width=844,height=390))
    cdp.send('Emulation.setSafeAreaInsetsOverride',dict(insets={}))
    page.evaluate('G.layout()')
    page.tap('#pause')
    page.tap('#lv')
    page.tap('#prep')
    page.tap('#fg')
    shots = bundle.parent / 'shots'
    shots.mkdir(exist_ok=True)
    page.evaluate("run(23)")
    assert page.evaluate("""() => {
      const face=G.blade.target.getWorldPosition(G.cam.position.clone()).project(G.cam);
      return G.mode==='bladeIntro' && Math.abs(face.x)<.22 && Math.abs(face.y)<.35;
    }""")
    page.screenshot(path=shots / 'blade-intro.png')
    page.evaluate("run(31)")
    page.screenshot(path=shots / 'blade-draw.png')
    print('Stance', page.evaluate("run(30); s.god=true; s.p.z=s.b.z+3; run(66)"))
    page.evaluate("s.hitBoss(90000,0,'light'); run(180)")
    assert page.evaluate("s.b.phase===1 && G.audio.level===1")
    print('Unbound', page.evaluate("s.hitBoss(90000,0,'light'); run(250)"))
    assert page.evaluate("s.b.phase===2 && G.court.blood.value===1 && G.audio.level===2")
    page.evaluate("s.hitBoss(90000,0,'light'); s.p.z=s.b.z+3; s.tryAction('light'); run(604)")
    assert page.evaluate("""G.mode==='results' && G.sv.bladeBests.breaker[1].time>0 &&
        G.sv.aspectBests.breaker[1].time===112 && G.sv.best===91""")
    page.tap('#practice')
    assert page.locator('[data-d=mist]').count() and not page.locator('[data-d=sweep]').count()
    page.tap('#bk')
    page.tap('#ag')
    page.evaluate('run(5)')
    assert page.evaluate("""G.mode==='fight' && s.duel && !G.court.blood.value && !G.audio.level &&
        !s.b.phase && G.blade.root.visible && !G.S.cue""")
    page.evaluate("s.god=false; s.b.hp=s.b.maxHp/2; s.strike('draw',1000,0,0,false); run(145)")
    assert page.evaluate("G.mode==='results'")
    page.tap('#pp')
    page.tap('[data-boss="hollow-eye"]')
    page.tap('#bk')
    assert page.locator('.rank strong').inner_text() == '50%'
    assert 'The Veiled Blade' in page.locator('.results header').text_content()
    page.tap('#practice')
    assert not page.locator('#strings').count()
    assert page.locator('[data-d=sweep]').count() and not page.locator('[data-d=mist]').count()
    page.tap('#bk')
    page.tap('#pp')
    page.tap('#fg')
    assert page.evaluate("G.mode==='wardenIntro'")
    page.keyboard.press('Escape')
    page.evaluate("run(60)")
    assert page.evaluate("!s.duel && !G.audio.duel && !G.court.root.visible && s.b.act.id==='sweep'")

    # Warm each rig once before comparing the same frames across switches.
    samples = page.evaluate("""() => {
      const samples = [];
      for (let i=0; i<20; i++) {
        G.sv.selectedBoss = i%2 ? 'hollow-eye' : 'veiled-blade';
        G.fight(true);
        if (G.audio.voices.length || G.audio.level || G.audio.duel !== s.duel) throw Error('audio reset');
        samples.push(run(1));
      }
      return samples;
    }""")
    for i in range(4, len(samples)):
        for field in ['nodes', 'textures', 'geometries']:
            assert samples[i][field] == samples[i-2][field], (field, samples)
    print('Blade and Eye', samples[-2:])
    assert samples[-2]['calls'] <= samples[-1]['calls']
    assert samples[-2]['triangles'] <= samples[-1]['triangles']
    # Inspect the same resting rig from three angles without a hunter
    # or HUD blocking its feet. Keep the cap and floor inside the frame.
    page.evaluate("""() => {
      G.sv.selectedBoss='veiled-blade';
      G.fight(true);
      G.P.root.visible=false;
      document.querySelector('#hud').style.visibility='hidden';
      G.blade.update(1,s,2,0);
    }""")
    for name,x,z in [('front',0,6),('side',6,0),('rear',0,-6)]:
        assert page.evaluate("""([x,z]) => {
          const b=s.b, v=G.cam.position.clone();
          G.shotcam({pos:v.set(b.x+x,1.65,b.z+z),look:v.clone().set(b.x,1.65,b.z),fov:40});
          const crown=G.blade.target.localToWorld(v.set(0,.87,0)).project(G.cam).y;
          const floor=v.set(b.x,0,b.z).project(G.cam).y;
          return crown>.5 && crown<1 && floor<-.5 && floor>-1;
        }""",[x,z]), name
        page.screenshot(path=shots / f'blade-{name}.png')
    page.evaluate("G.P.root.visible=true; document.querySelector('#hud').style.visibility=''")
    print('PASS Blade intro, front, side, rear and single/full string Practice')
    # Trigger two real neutral deflects, across a rematch. Only the first
    # may display the counter hint, even after generic Silk Cut tips.
    page.evaluate("""() => {
      G.sv.selectedBoss = 'veiled-blade';
      window.deflect = () => {
        G.fight(true);
        s.b.gap=4;
        s.p.z=s.b.z+2.5;
        G.ui.say('waiting');
        let warned=false;
        for (let i=0;i<140 && !s.b.act;i++) {
          if (s.p.state==='free') s.tryAction('light');
          G.tick(1/60);
          if(!s.b.act && s.b.warningUntil>s.time && G.blade.tell.visible) warned=true;
        }
        if(!warned) throw Error('missing guard glint');
        if(!s.b.act?.counter) throw Error('missing counter');
      };
      deflect();
    }""")
    assert 'Parry the white Silk Cut' in page.locator('#hint').text_content()
    assert page.evaluate("JSON.parse(localStorage.getItem('hollow-eye-1')).seen.silkCounter===1")
    page.evaluate("deflect()")
    assert 'Silk Cut' not in page.locator('#hint').text_content()

    # Warm every strike, then repeat the exact sequence twice. Exercise
    # actual trail, mist and landing effects as well as the neutral rig.
    strikes = page.evaluate("""() => {
      const frames = [];
      for(let cycle=0;cycle<3;cycle++) {
        for(const id of ['rise','low','cleave','reverse','iai','feint','mist','vault','plunge']) {
          G.fight(true);
          s.b.phase = cycle ? 2 : 0;
          s.p.z=s.b.z+(['iai','feint','mist','vault'].includes(id)?9:3);
          s.b.queue=[id];
          for(let i=0;i<160 && s.b.act?.stage!==2;i++) G.tick(1/60);
          if(s.b.act?.stage!==2) throw Error(id);
          const sample = run(2);
          frames.push({...sample,id,programs:G.renderer.info.programs.length});
        }
      }
      if (G.renderer.getContext().isContextLost()) throw Error('context lost');
      return frames;
    }""")
    for earlier, later in zip(strikes[9:18], strikes[18:]):
        for field in ['nodes','textures','geometries','programs']:
            assert earlier[field] == later[field], (field, earlier, later)
    calls = max(r['calls'] for r in strikes)
    triangles = max(r['triangles'] for r in strikes)
    print('Peak sampled attack calls / triangles', calls, triangles, strikes[-1])
    assert calls <= 410 and triangles <= 32000
    assert not errors, errors
    browser.close()
    print('PASS: touch layout, migration, practice, phases, rematch, switch and WebGL resources')
