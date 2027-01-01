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
    page.add_init_script("""window.__manual=1; window.__guardTime=0;
        let seed=12345; Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
        Object.defineProperty(navigator,'standalone',{value:true});
        Object.defineProperties(screen,{width:{get:()=>innerHeight},height:{get:()=>innerWidth}});
        localStorage.setItem('hollow-eye-1',JSON.stringify({lvl:4,wins:1,best:88,bestRank:'A',
          embers:500,bounties:['parries','perfects','combos'],selectedAspect:'breaker',selectedBoss:'veiled-blade',weapon:'hammer',lay:{s1:[98,164,50,.75]}}))""")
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

    def safe(selector):
        bad = page.eval_on_selector_all(selector, """els=>els.filter(el=>{
          const r=el.getBoundingClientRect(), side=innerWidth===852?59:0;
          return r.left<side || r.right>innerWidth-side || r.top<0 ||
            r.bottom>innerHeight-(side?21:0) || el.scrollWidth>el.clientWidth+1 ||
            el.scrollHeight>el.clientHeight+1;
        }).map(el=>[el.outerHTML.slice(0,100),el.getBoundingClientRect(),el.scrollHeight])""")
        assert not bad, bad

    def full_screen():
        w,h = js('[innerWidth,innerHeight]')
        for sel in ['html','body','#stage','#c','#screen','.veil']:
            box = page.locator(sel).bounding_box()
            x,y = box['x'],box['y']
            assert x<=0 and y<=0 and x+box['width']>=w and y+box['height']>=h,(sel,box)

    def pause_build(w):
        page.tap('#pause')
        assert page.locator('.runPause').count()==1, 'fresh tap did not pause'
        full_screen()
        assert js("""[...document.querySelectorAll('.owned dt')].length===G.run.owned.length &&
          [...document.querySelectorAll('.owned dt,.owned dd')].every(e=>e.textContent.trim() &&
            e.scrollWidth<=e.clientWidth && e.offsetHeight<=Math.ceil(parseFloat(getComputedStyle(e).lineHeight)))""")
        if js('G.run.round')>1:
            assert ('VAULT' if js("G.run.owned.includes('dying')") else 'DUO') in page.inner_text('.owned')
        if js('G.run.round')==3:
            assert 'Aftershock' in page.inner_text('.owned') and 'CHARGE raises magma spikes' in page.inner_text('.owned')
        box = page.locator('.runPause').bounding_box()
        side,bottom = (59,21) if w==852 else (0,0)
        assert side<=box['x'] and box['x']+box['width']<=w-side and box['y']>=0
        assert box['y']+box['height']<=js('innerHeight')-bottom,box
        bounds('.runPause footer button')
        page.tap('#re')

    def pick(stage, selector='[data-pick]'):
        assert js('G.run.stage') == stage, errors
        assert page.locator('[data-pick]').count()==(2 if i%2 and stage in ['second','greed','final'] else 3)
        bounds('[data-pick]')
        full_screen()
        card = page.locator(selector).first
        box = card.bounding_box()
        card.tap()
        assert page.locator('.chosen').count()==1
        if selector=='[data-pick=greed]':
            page.wait_for_selector('[data-pick=chain]')
        elif stage=='second':
            x,y = box['x']+box['width']/2,box['y']+box['height']/2
            page.touchscreen.tap(x,y)
            page.wait_for_selector('[data-pick=vow]')
            page.touchscreen.tap(x,y)
            assert js("G.run.stage==='altar' && !document.querySelector('.chosen')")
        else:
            page.wait_for_function("G.mode==='fight'")
        if stage=='opening':
            pause = page.locator('#pause').bounding_box()
            button = dict(id=2,x=pause['x']+pause['width']/2,y=pause['y']+pause['height']/2)
            arena = dict(id=1,x=100,y=200)
            cdp = page.context.new_cdp_session(page)

            def touch(kind,*points):
                cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=list(points)))

            js("""window.addEventListener('pointerdown', e => { window.pauseDown=e },
                {capture:true,once:true})""")
            touch('Start',button)
            assert js("pauseDown.target.closest('#pause') && pauseDown.defaultPrevented")
        # Advance only the guard clock, after the altar tap or held Pause press.
        js('window.__guardTime+=350')
        if stage=='opening':
            touch('End')
            assert not page.locator('.runPause').count(), 'guarded touch paused on release'

            js("""window.order=[];
                const events=new AbortController();
                window.stopRecording=()=>events.abort();
                for (const type of ['pointerdown','pointerup'])
                  window.addEventListener(type,e=>order.push([type,e.pointerId,!!e.target.closest('#pause')]),{capture:true,signal:events.signal})
            """)
            touch('Start',arena)
            touch('Start',arena,button)
            touch('End',arena)
            assert not page.locator('.runPause').count()
            touch('End')
            order = js('stopRecording(); order')
            first,second = order[0][1],order[1][1]
            assert first!=second and order==[
                ['pointerdown',first,False],['pointerdown',second,True],
                ['pointerup',first,False],['pointerup',second,True]],order
            assert page.locator('.runPause').count()==1, 'arena release cancelled pause'
            page.tap('#re')

            touch('Start',button)
            touch('Move',dict(id=2,x=200,y=200))
            touch('End')
            assert not page.locator('.runPause').count(), 'drag off paused'
            cdp.detach()

    def defeat_boss():
        js("""() => {
          for(let i=0;i<3;i++){
            s.hitBoss(1e6,0,'heavy',0);
            if(i<2) step(Math.ceil(s.b.dur*60)+2);
          }
          s.p.x=s.b.x; s.p.z=s.b.z+3; s.set('free'); s.hitstop=0;
          G.press('light'); step(1); G.release('light'); step(38);
        }""")

    def owned(selector):
        page.eval_on_selector(selector, """el=>{
          const r=el.getBoundingClientRect();
          const send=(type,pointerId)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId,
            pointerType:'touch',clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
          for(const event of ['pointercancel','resize','orientationchange']){
            send('pointerdown',6);
            if(event==='pointercancel') send(event,6);
            else window.dispatchEvent(new Event(event));
            send('pointerup',6);
          }
          send('pointerdown',7); send('pointerdown',8); send('pointerup',8);
          if(!el.isConnected) throw Error('wrong pointer activated '+el.outerHTML);
          send('pointerup',7);
        }""")

    def check_oaths(active):
        safe('#oaths')
        owned('#oaths')
        owned('[data-oath=clear]')
        assert js('!G.sv.activeOaths.length')
        owned('[data-oath=close]')
        if not active:
            return
        owned('#grace')
        assert js('G.sv.grace')
        owned('#oaths')
        for id in ['apex','razor','scarcity','haste','frail','relentless','drought']:
            owned(f'[data-oath={id}]')
        safe('.oaths,.oaths header,.oaths>div,.oaths button,.oaths span,.oaths b,.oaths strong')
        assert js("""(() => {
          const tiles=[...document.querySelectorAll('.oaths>div button')].map(e=>e.getBoundingClientRect());
          const apex=tiles.pop();
          return tiles.length===6 && tiles.every((r,i)=>r.height>=44 &&
            r.top===tiles[i<3?0:3].top && r.left===tiles[i%3].left && r.bottom<=apex.top) &&
            apex.left===tiles[0].left && apex.right===tiles[2].right && apex.height>=44
        })()""")
        assert 'HEAT 12 · +120% EMBERS' in page.inner_text('.oaths')
        assert 'GRACE turned off' in page.inner_text('.oaths')
        assert js('!G.sv.grace && G.sv.activeOaths.length===7')
        owned('[data-oath=close]')
        owned('#grace')
        assert js('G.sv.grace && !G.sv.activeOaths.length')
        owned('#oaths')
        for id in ['scarcity','apex','haste','relentless','razor','drought','frail']:
            owned(f'[data-oath={id}]')
        owned('[data-oath=close]')
        assert 'HEAT 12' in page.inner_text('#oaths')

    bounds('.home footer button')
    page.tap('#prep')
    bounds('.loadout footer button')
    assert page.get_attribute('#grace','aria-pressed')=='false'
    for w,h in [(852,393),(568,320)]:
        page.set_viewport_size(dict(width=w,height=h))
        js(f'shape({w})')
        assert page.locator('#oaths').is_disabled()
        safe('.loadout,.bounties,#oaths')
    page.tap('#fg')
    js("G.fight(true); s.s.parries=4; s.strike('cut',999,0,0,false); step(180)")
    assert 'Defeat' in page.inner_text('.results')
    assert 'Bounty +12' in page.inner_text('.payout') and js('G.sv.embers>512')
    assert js("!G.sv.bounties.includes('parries') && new Set(G.sv.bounties).size===3")
    safe('.payout,.results footer button')
    page.tap('#pp')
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
    assert page.locator('.bounties span').count()==3
    safe('.loadout,.choices button,.bounties,.loadout footer button')
    page.tap('[data-vault=open]')
    safe('.vault,.vault button')
    assert page.locator('[data-vault=dying]').is_enabled()
    js("""const target=document.querySelector('[data-vault=dying]');
        const rect=target.getBoundingClientRect();
        for(const [type,pointerId] of [['pointerdown',41],['pointerup',42],['pointercancel',41],['pointerup',41]])
          target.dispatchEvent(new PointerEvent(type,{bubbles:true,isPrimary:true,button:0,pointerId,
            clientX:rect.left+10,clientY:rect.top+10}))""")
    assert js('G.sv.vaultUnlocks.length===0')
    before=js('G.sv.embers')
    page.tap('[data-vault=dying]')
    assert page.locator('[data-vault=dying]').is_disabled()
    page.tap('[data-vault=obsidian]')
    assert js("JSON.parse(localStorage.getItem('hollow-eye-1')).palette==='obsidian' && G.sv.embers")==before-140
    page.tap('[data-vault=close]')
    js('window.random=Math.random; Math.random=()=>.999')
    page.tap('#gauntlet')
    js('Math.random=random')
    # Warm both encounter orders before comparing complete runs across a palette swap.
    samples=[]
    warm=set()
    for i,w in enumerate([568,568,852,852]):
        page.set_viewport_size(dict(width=w,height=320 if w==568 else 393))
        js('shape('+str(w)+')')
        if i==2:
            page.set_viewport_size(dict(width=393,height=852))
            js('G.layout()')
            full_screen()
            page.set_viewport_size(dict(width=852,height=393))
            js("""Object.defineProperties(visualViewport,{
              offsetTop:{value:15},height:{value:378}}); shape(852)""")
        if i:
            page.tap('#leaveRun')
            page.tap('#prep')
            safe('.loadout,.choices button,.bounties,.loadout footer button')
            check_oaths(i%2)
            page.tap('[data-vault=open]')
            safe('.vault,.vault button')
            palette=['obsidian','crimson','celestial','standard'][i]
            page.tap(f'[data-vault={palette}]')
            page.tap('[data-vault=close]')
            js('Math.random=()=>.25' if i%2 else 'Math.random=()=>.999')
            page.tap('#gauntlet')
            js('Math.random=random; G.run.rng=()=>.999' if i%2 else 'Math.random=random; G.run.rng=()=>1/7')
        pick('opening','[data-pick=fault]')
        if i%2:
            assert page.inner_text('#runHud b')=='HEAT 12 · APEX'
            safe('#runHud,#runHud b')
            assert js("""document.querySelector('#runHud').getBoundingClientRect().right <=
              document.querySelector('#pause').getBoundingClientRect().left""")
        if i<3:
            assert js('s.kit.ink')==[0xcd831e,0xda123b,0x84caff][i]
        else:
            assert js("G.sv.palette==='standard' && s.kit.ink!==0x84caff")
        order=js('G.run.order.map(b=>b.id)')
        assert sorted(order[:2])==['hollow-eye','veiled-blade'] and order[2]=='marrow-sting'
        assert order[0]==('hollow-eye' if i%2 else 'veiled-blade')
        for n,boss in enumerate(order,1):
            assert js('s.boss')==boss and js("G.mode==='fight' && s.boons.owned.size>0"), errors
            assert page.inner_text('#big')==f'ROUND {n} / 3'
            pause_build(w)
            if n>1:
                assert js("""Array.from({length:74},()=>{
                  step(1); return s.b.state==='idle' && !s.b.act && !s.b.move
                }).every(Boolean)""")
                js('step(6)')
                assert js("s.time>=1.3 && !document.querySelector('#big.on')")
            js("s.p.surge=5; s.b.gap=10; s.p.z=1; s.tryAction('s1')")
            frames=[js(f'frame({k})') for k in [1,11,8,16]]
            js("s.set('free'); s.tryAction('heavy')")
            frames.extend(js(f'frame({k})') for k in [10,14,8,14])
            if i%2:
                js("""s.clearActs(); s.set('free'); s.hitstop=0; s.p.inv=6; s.p.z=s.b.z+4;
                  s.p.x=s.b.x; s.b.yaw=0; s.b.phase=1; s.b.gap=10;
                  s.b.queue=s.eye?['sweep']:s.duel?['rise','cut','cleave']:['impale']""")
                frames.append(js('frame(64)'))
                assert js('s.apex && !!(s.duel?s.b.act.silk:s.b.act.pulse)'), (boss,js('s.b.act'))
                assert js("""document.querySelector('#runHud').getBoundingClientRect().bottom <
                  document.querySelector('#hint').getBoundingClientRect().top""")
                frames.extend(js(f'frame({k})') for k in [16,10,12,14,12])
                assert js('!s.b.act?.pulse && (!s.duel || s.b.act?.done)')
                js('s.b.phase=0; s.p.inv=0')
            print(i+1,boss,max(f[0] for f in frames),frames[-1][1:],flush=True)
            samples.extend(frames)
            if i==1 and n==3:
                warm.add(tuple(frames[-1][1:]))
            if i>=2:
                warm.update(tuple(f[1:]) for f in frames)
            defeat_boss()
            assert js("G.mode==='finisher' && !s.running && s.b.hp===0")
            hp = js('s.p.hp')
            js("s.strike('sweep',999,s.b.x,s.b.z,false); frame(57)")
            assert js("G.mode==='finisher' && !document.querySelector('.gauntlet') && s.p.hp")==hp
            assert page.inner_text('#big.on')==f'ROUND {n} CLEARED'
            js('frame(40)')
            full_screen()
            if n==1:
                assert page.locator('.draft em:not(:empty)').count()>=1
                if i==2:
                    assert page.inner_text('[data-pick=dying] em')=='VAULT'
                    pick('second','[data-pick=dying]')
                    pick('altar','[data-pick=vow]')
                else:
                    pick('second','[data-pick=double]')
                    pick('altar','[data-pick=greed]')
                    assert page.inner_text('[data-pick=chain] em')=='DUO'
                    safe('.draft button,.draft b,.draft span')
                    pick('greed','[data-pick=chain]')
                    if i%2:
                        js('G.run.rng=()=>.75')  # Drop Wake, keep Aftershock for the pause check.
            elif n==2:
                assert page.locator('[data-pick=after],[data-pick=wake]').count()==2-i%2
                pick('final','[data-pick=after]')
        safe('.gauntlet,.payout,.gauntlet footer button')
        assert 'Embers' in page.inner_text('.payout')
        if i%2:
            assert 'HEAT 12 · +120% EMBERS' in page.inner_text('.gauntlet')
            safe('.apexBadge')
            assert 'APEX CLEAR' in page.inner_text('.apexBadge').upper()
        assert js('G.sv.apexClears')==(i+1)//2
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
    assert js("""!G.run && !s.apex && !s.boons && !s.grace && s.duel && s.incoming===1 &&
       s.p.flasks===3 && G.sv.lay.s1.join()==='98,164,50,0.75' && G.sv.best===88""")
    assert not errors, errors
    peak=max(f[0] for f in samples)
    print('peak',peak,'warm',warm)
    assert peak<=430 and len(warm)==1
    browser.close()
