"""Shared phone assertions for the two arenas and touch editor."""
from base64 import b64decode
from io import BytesIO
from itertools import combinations
from math import hypot

from PIL import Image


def check_edges(page, cdp):
    # Read immediately after drawing (the buffer isn't preserved). Then
    # inspect the compositor too: a displaced canvas can pass readPixels.
    assert page.evaluate("""() => {
      G.draw();
      const gl=G.renderer.getContext(), w=gl.drawingBufferWidth, h=gl.drawingBufferHeight;
      return [[0,0,w,1],[0,h-1,w,1],[0,0,1,h],[w-1,0,1,h]].every(([x,y,a,b])=>{
        const data=new Uint8Array(a*b*4);
        gl.readPixels(x,y,a,b,gl.RGBA,gl.UNSIGNED_BYTE,data);
        const red=data.filter((_,i)=>i%4===0);
        return Math.max(...red)>16 && new Set(red).size>2;
      });
    }""")
    # Avoid Playwright resetting device metrics to its cached viewport when
    # CDP emulates a portrait-ordered screen with a shorter visible area.
    width,height = page.evaluate('[innerWidth,innerHeight]')
    data = cdp.send('Page.captureScreenshot', dict(format='png', captureBeyondViewport=True,
                    clip=dict(x=0, y=0, width=width, height=height, scale=1)))['data']
    image = Image.open(BytesIO(b64decode(data))).convert('RGB')
    assert list(image.size) == page.evaluate('[innerWidth*devicePixelRatio,innerHeight*devicePixelRatio]'), image.size
    w, h = image.size
    for box in [(0,0,w,1), (0,h-1,w,h), (0,0,1,h), (w-1,0,w,h)]:
        colors = image.crop(box).getcolors(max(w,h))
        lit = sum(n for n, rgb in colors if max(rgb) > 16)
        assert len(colors) > 3 and lit > .1*sum(n for n,_ in colors), (box,lit,colors[:5])


def positions(page):
    # Compare rendered centers and diameters in landscape CSS pixels.
    return page.evaluate("""() => {
      const stage=document.querySelector('#stage'), box=stage.getBoundingClientRect();
      return Object.fromEntries([...document.querySelectorAll('#btns button,#pause,#stick,#boss,#tl')].map(el=>{
        const r=el.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;
        return [el.dataset.b || el.id, stage.classList.contains('rot') ?
          [y-box.top,box.right-x,r.height,r.width] : [x-box.left,y-(stage.classList.contains('native') ? 0 : box.top),r.width,r.height]];
      }));
    }""")


def check_controls(page):
    rects = positions(page)
    buttons = {k:r for k,r in rects.items() if k not in ('pause','stick','tl','boss')}
    assert len(buttons) == 8
    bx,by,bw,bh = rects['boss']
    for name,(x,y,w,h) in buttons.items():
        assert w == h and (abs(bx-x) >= (bw+w)/2 or abs(by-y) >= (bh+h)/2), (name,rects)
    for a,b in combinations(buttons,2):
        x,y,w,_ = buttons[a]
        u,v,d,_ = buttons[b]
        assert hypot(x-u,y-v) >= (w+d)/2, (a,b,rects)
    assert page.evaluate("""() => {
      const frame=document.querySelector('#btns').getBoundingClientRect();
      return [...document.querySelectorAll('#btns button')].every(el=>{
        const r=el.getBoundingClientRect();
        return [el,el.querySelector('svg'),el.querySelector('small')].every(child=>{
          const b=child.getBoundingClientRect();
          return b.left>=frame.left && b.right<=frame.right && b.top>=frame.top && b.bottom<=frame.bottom &&
            b.left>=r.left-.1 && b.right<=r.right+.1 && b.top>=r.top-.1 && b.bottom<=r.bottom+.1;
        }) && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===el;
      });
    }"""), rects
    return buttons
