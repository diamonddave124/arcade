import { THREE, NOISE } from './gfx.js';
const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function makePost(renderer) {
  const gl = renderer.getContext(); const hf = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); const type = hf ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const rt = (d) => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: d, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); const A = rt(true), B = rt(false), C = rt(false);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; sc.add(q);
  const mk = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: f, depthTest: false, depthWrite: false });
  const bright = mk({ t: { value: null }, p: { value: new THREE.Vector2() }, th: { value: .85 } }, 'varying vec2 v;uniform sampler2D t;uniform vec2 p;uniform float th;void main(){vec3 c=(texture2D(t,v+p*vec2(.5,.5)).rgb+texture2D(t,v+p*vec2(-.5,.5)).rgb+texture2D(t,v+p*vec2(.5,-.5)).rgb+texture2D(t,v+p*vec2(-.5,-.5)).rgb)*.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(min(c,vec3(4.))*smoothstep(th,th+.5,l),1.);}');
  const blur = mk({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.2;for(int i=1;i<5;i++){float f=float(i);float w=.4*exp(-f*f*.14)*.62;c+=(texture2D(t,v+d*f).rgb+texture2D(t,v-d*f).rgb)*w;}gl_FragColor=vec4(c,1.);}');
  const U = { t: { value: null }, b: { value: null }, res: { value: new THREE.Vector2() }, flash: { value: new THREE.Vector4(1, 1, 1, 0) }, vig: { value: 1 }, hurt: { value: 0 }, desat: { value: 0 }, blue: { value: 0 }, zoom: { value: 0 }, time: { value: 0 }, paper: { value: 0 }, bloom: { value: .62 }, black: { value: 0 }, dim: { value: 0 }, inv: { value: 0 }, sp: { value: new THREE.Vector4(0, 0, 0, 0) }, ck: { value: new THREE.Vector4(0, 0, .3, 0) }, im: { value: new THREE.Vector3() }, ime: { value: new THREE.Vector3() }, ima: { value: new THREE.Color() }, cs: { value: 0 }, spc: { value: new THREE.Color(1, 1, 1) } };
  const comp = mk(U, `varying vec2 v;uniform sampler2D t,b;uniform vec2 res;uniform vec4 flash;uniform float vig,hurt,desat,blue,zoom,time,paper,bloom,black,inv,dim;uniform vec4 sp,ck;uniform vec3 spc,im,ime,ima;uniform float cs;${NOISE}
  float bay(vec2 p){p=mod(floor(p),4.);float i=p.x+p.y*4.;
    vec4 r=i<4.?vec4(0.,8.,2.,10.):i<8.?vec4(12.,4.,14.,6.):i<12.?vec4(3.,11.,1.,9.):vec4(15.,7.,13.,5.);float x=p.x;return (x<.5?r.x:x<1.5?r.y:x<2.5?r.z:r.w)/16.;}
  void main(){vec2 c=v-.5;vec2 u=v;vec3 o;float sl=0.,gl=0.;if(ck.w>0.){vec2 q=(v-ck.xy)*vec2(res.x/res.y,1.);float r=length(q)/ck.z;if(r<1.){float an=atan(q.y,q.x)/6.2832+.5;an+=(vn(vec2(r*2.2,cs+floor(an*13.)))-.5)*.055;float s1=an*13.;float si=floor(s1+h21(vec2(floor(s1),cs))*.45);float rr=pow(r,.7)*3.6+h21(vec2(si,cs+3.))*.9;float ri=floor(rr);vec2 id=vec2(si,ri+cs*7.);float in1=step(r,ck.w*1.25-.1);vec2 of=vec2(h21(id),h21(id+9.3))-.5;u+=of*.085*in1*(1.-r*.6);float ea=abs(fract(s1+h21(vec2(floor(s1),cs))*.45)-.5),er=abs(fract(rr)-.5);float px=.0062/max(r*ck.z,.008);gl=in1*max(step(.5-min(px,.2),ea)*step(.05,r),step(.482,er)*step(.45,h21(id+2.)));gl+=in1*(h21(id+5.)-.45)*.24*(1.-gl);gl*=1.-smoothstep(.75,1.,r);}}if(sp.y>0.){float as=res.x/res.y;vec2 q=(c-vec2(0.,.05))*vec2(as,1.),dr=vec2(cos(sp.z),sin(sp.z));float nn=dot(q,vec2(-dr.y,dr.x)),al=dot(q,dr)/as;u+=sign(nn)*dr*vec2(1./as,1.)*sp.x;float w=.011*sp.y*sqrt(max(0.,1.-3.2*al*al))+sp.x*.12;sl=step(abs(al),.56*sp.w)*sp.y;float d=abs(nn);sl*=smoothstep(w*3.,w,d)*.55+step(d,w*.6);}
    if(zoom>.001){o=vec3(0.);for(int i=0;i<5;i++){o+=texture2D(t,u-c*(zoom*float(i)*.03)).rgb;}o*=.2;}else o=texture2D(t,u).rgb;
    o*=1.-dim*mix(.72,.8,paper);o+=texture2D(b,u).rgb*bloom;
    o=mix(o,mix(spc*1.2,vec3(1.6),step(1.,sl)),clamp(sl,0.,1.));o=mix(o,vec3(1.25,1.2,1.05),clamp(gl,0.,1.)*.85);o*=1.+min(gl,0.)*2.;float r=dot(c,c);o*=1.-vig*mix(.88,.5,paper)*r;
    o=mix(o,vec3(dot(o,vec3(.3,.55,.15)))*vec3(.92,1.,1.12),desat);
    o+=vec3(.012,.09,.24)*blue*smoothstep(.12,.5,r)*(.55+.2*sin(time*9.+v.y*20.));
    o*=mix(1.,.93+.1*vn(v*res*.5),paper);
    // Lift dark midtones without boosting bright tells or the paper arena.
    float peak=max(o.r,max(o.g,o.b));
    o*=1.+.36*(1.-paper)*(1.-smoothstep(.12,.80,peak));
    o=o/(1.+max(vec3(0.),o-.75)*.6);
    o=pow(clamp(o,0.,1.),vec3(1./2.2));
    o=mix(o,vec3(.62,.03,.07),hurt*smoothstep(.05,.45,r));o=mix(o,flash.rgb,flash.a);
    if(im.z>.5){vec2 as=vec2(res.x/res.y,1.);vec2 q=(v-im.xy)*as;float r2=length(q),an=atan(q.y,q.x);vec3 rw=texture2D(t,u).rgb;float l=dot(rw/(1.+rw*.35),vec3(.4,.42,.18));float hotp=smoothstep(.10,.32,rw.r-rw.b)*step(.16,rw.r)+smoothstep(.10,.3,rw.b-rw.r)*step(.2,rw.b);
      float ray=step(.70,vn(vec2(an*19.,3.+floor(time*24.))))*step(.28+.30*vn(vec2(an*9.,7.)),r2);float k=max(step(mix(.40,.62,paper),pow(l,.4545))*step(.06,l),ray*.85);vec3 z=mix(vec3(.022,.014,.03),vec3(.97,.92,.82),k);z=mix(z,ima*1.05,clamp(hotp,0.,1.)*step(r2,.62)*.85);
      if(length((v-ime.xy)*as)>ime.z)o=z;}
    if(inv>.5){float l=dot(o,vec3(.4,.4,.2));o=l>.42?vec3(.04,.03,.05):vec3(.95,.9,.78);}
    float d=(bay(gl_FragCoord.xy)-.46875)/31.;o=floor((o+d)*31.+.5)/31.;
    o*=1.-black;gl_FragColor=vec4(o,1.);}`);
  let w = 4, h = 4;
  const pass = (m, to) => { q.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); };
  return { U, resize(W, H) { w = W; h = H; A.setSize(W, H); B.setSize(W >> 1, H >> 1); C.setSize(W >> 1, H >> 1); U.res.value.set(W, H); },
    render(scene, camera) { renderer.setRenderTarget(A); renderer.render(scene, camera); bright.uniforms.t.value = A.texture; bright.uniforms.p.value.set(1 / w, 1 / h); bright.uniforms.th.value = U.paper.value > .5 ? 1.25 : .95; pass(bright, B); for (let i = 0; i < 2; i++) { const s = (1 + i * 1.5) * 2; blur.uniforms.t.value = B.texture; blur.uniforms.d.value.set(s / w, 0); pass(blur, C); blur.uniforms.t.value = C.texture; blur.uniforms.d.value.set(0, s / h); pass(blur, B); } U.t.value = A.texture; U.b.value = B.texture; pass(comp, null); } };
}
