"""One mobile pass against the local --test bundle."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=[
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=844, height=372), has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: (print(e, flush=True), errors.append(str(e))))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.route('http://localhost/**', lambda r: r.fulfill(path=root/'the-hollow-eye.html', content_type='text/html'))
    page.route('**/manifest.webmanifest', lambda r: r.fulfill(path=root/'manifest.webmanifest',
               content_type='application/manifest+json'))
    page.add_init_script("""window.__manual=window.__fixv=1;
      Object.defineProperty(navigator,'standalone',{value:true});
      Object.defineProperties(screen,{width:{value:390},height:{value:844}});
      localStorage.setItem('hollow-eye-1',JSON.stringify({lvl:4,best:91,bestRank:'A',wins:1,
        selectedBoss:'veiled-blade',selectedAspect:'breaker',sound:false,
        looks:['crimson','ink','moon'],look:'ink',bestGrade:'S',
        bladeBests:{weaver:{0:{time:73,grade:'S',splits:[{time:19,hits:1}]}}},
        stingBests:{breaker:{1:{time:94,grade:'A'}}},lay:{light:[100,62,72],s1:[98,164,50,.75]},
        book:{star:2,'light>rift':1,'rift>light:1':2,'fin:heavy':1,'grasp>rift':1}}))""")
    page.goto('http://localhost/')
    page.wait_for_function('window.__g', timeout=60000)
    result = page.evaluate("""async () => {
      await document.fonts.ready;
      const G=__g, s=G.sim, info=G.renderer.info, $=q=>document.querySelector(q);
      const check=(ok,msg)=>{if(!ok) throw Error(msg)};
      const kits={warden:'WARD LANCE AEGIS',breaker:'CHARGE QUAKE WRATH',weaver:'RIFT SIGIL PHASE'};
      const icons=new Set(), samples=[], resources=[];
      G.tick(1/60);
      for(const [edge,n] of Object.entries({left:47,right:47,bottom:21}))
        $('#stage').style.setProperty('--safe-'+edge,n+'px');
      for(const offset of [0,8]) {
        Object.defineProperty(visualViewport,'offsetTop',{value:offset,configurable:true});
        visualViewport.dispatchEvent(new Event('scroll'));
        G.layout();
        const box=$('#c').getBoundingClientRect();
        check(box.y===-2-offset && box.bottom===392 && box.width===844 && !scrollY,'standalone bleed');
        check(Math.abs(G.cam.aspect-844/box.height)<.001,'render span');
      }
      const book=()=>{
        G.ui.book(G.sv,()=>{});
        check($('.book nav .on').textContent.trim().startsWith(svName()),'selected tab');
        for(const [i,fin] of ['Crownfall','Anvil','Eclipse'].entries()){
          const tab = $('.book [data-p="'+i+'"]'),box=tab.getBoundingClientRect();
          check(box.height>=44,'tap target');
          for(const type of ['pointerdown','pointerup']) tab.dispatchEvent(new PointerEvent(type,{
            pointerId:1,isPrimary:true,pointerType:'touch',clientX:box.x+20,clientY:box.y+16}));
          const panel=$('.book');
          check(panel.querySelectorAll('nav button').length===3 &&
            panel.querySelectorAll('.recipe').length===6 &&
            $('.signature').textContent.includes(fin) &&
            $('.book .on small').textContent===(samples.length?'2/6':'0/6'),fin+' recipes');
          for(const el of panel.querySelectorAll('button,.recipe>*,.does,footer span')){
            const r=el.getBoundingClientRect();
            check(r.x>=47 && r.right<=797 && r.y>=0 && r.bottom<=369 && r.height>0 &&
              el.scrollWidth<=el.clientWidth+1 && parseFloat(getComputedStyle(el).fontSize)>=12,
              'legibility '+el.textContent+' '+JSON.stringify(r));
          }
        }
      };
      const svName=()=>G.sv.selectedAspect[0].toUpperCase()+G.sv.selectedAspect.slice(1);
      book();
      info.autoReset=false;
      const step=n=>{while(n--) G.tick(1/60)};
      const sample=()=>{
        info.reset(); G.draw();
        samples.push(info.render.calls);
        if(samples.length>12) resources.push([info.memory.geometries,info.memory.textures,info.programs.length,G.scene.children.length]);
      };
      const batch=G.scene.getObjectByName('Aspect skills');
      for(let pass=0;pass<2;pass++) for(const [id,list] of Object.entries(kits)) {
        G.prepare(()=>{});
        $('[data-aspect='+id+']').click();
        const names=list.split(' '), summary=$('.kit strong');
        check(summary.textContent==='1 '+names[0]+' · 2 '+names[1]+' · 5 '+names[2] &&
          summary.getClientRects().length===1,id+' summary');
        G.fight(true);
        check(!batch.visible && s.aspect===id && !s.delayed.length,'rematch');
        s.b.gap=20; s.p.surge=5; s.p.z=1;
        for(const [i,name] of names.entries()) {
          const button=$('[data-b=s'+(i+1)+']'), label=button.querySelector('small');
          const path=button.querySelector('path');
          check(label.textContent===name && button.getAttribute('aria-label')===name && path.getTotalLength()>20,name);
          icons.add(path.getAttribute('d'));
          const old=button.style.getPropertyValue('--diameter');
          for(const scale of [.75,1.35]) {
            button.style.setProperty('--diameter',(i===2?56:50)*scale+'px');
            const box=button.getBoundingClientRect(), text=label.getBoundingClientRect();
            check(text.width>0 && text.width<=box.width && path.getBoundingClientRect().height>8,name+' fit');
          }
          button.style.setProperty('--diameter',old);
        }
        s.tryAction('s3'); step(6); sample();
        step(44); s.tryAction(id==='weaver'?'s2':'s1'); step(20); sample();
        step(30); s.tryAction(id==='weaver'?'s1':id==='breaker'?'s2':'heavy');
        for(let i=0;i<60 && !s.signature;i++) step(1);
        check(s.signature && s.s.fins===1 && s.s.links===1,id+' signature');
        step(13); sample();
        check(batch.visible && batch.count>0 && batch.count<256,id+' effects');
        step(32); sample();
      }
      book();
      const gl=G.renderer.getContext(), saved=JSON.parse(localStorage.getItem('hollow-eye-1'));
      check(saved.best===91 && saved.book.star===2 && saved.book['light>rift']===1 &&
        saved.bestGrade==='S' && saved.look==='ink' && saved.looks.join()==='crimson,ink,moon,basalt' &&
        saved.bladeBests.weaver[0].splits[0].time===19 && saved.bladeBests.weaver[0].grade==='S' &&
        saved.stingBests.breaker[1].time===94 && saved.aspectBests.warden[0].time===91 &&
        saved.book['grasp>rift']===1 && saved.book['rift>light:1']===2 &&
        Object.keys(kits).every(k=>saved.book[k+':fin']) && saved.lay.light.join()==='100,62,72' && saved.lay.s1.join()==='98,164,50,0.75','legacy save '+JSON.stringify(saved));
      check(icons.size===9 && !gl.isContextLost() && !gl.getError(),'icons or WebGL');
      return {calls:Math.max(...samples),resources,icons:icons.size,tabs:3};
    }""")
    print(result, errors, flush=True)
    assert not errors, errors
    assert result['calls'] <= 430
    assert len(set(map(tuple, result['resources']))) == 1
    browser.close()
