import * as THREE from 'three';
import { IMG } from './assets.gen.js';
export { THREE };
export const COL = { crimson: 0xc81f2d, bone: 0xf0e2c0, gold: 0xffa63a, violet: 0x9a5cff, blue: 0x5cc8ff, ink: 0x0c0b0e };
export const U = { storm: { value: 0 }, plates: { value: (() => { const t = new THREE.DataTexture(new Uint8Array(256 * 4), 256, 1); t.needsUpdate = true; return t; })() }, armorHot: { value: 0 }, eyeMask: { value: new THREE.Vector3() }, time: { value: 0 }, reveal: { value: 0 }, origin: { value: new THREE.Vector3() }, paper: { value: 0 }, woundA: { value: [0, 0, 0].map(() => new THREE.Vector3()) }, woundB: { value: [0, 0, 0].map(() => new THREE.Vector3()) }, woundK: { value: new THREE.Vector3() }, woundW: { value: new THREE.Vector3(.3, .3, .3) }, woundC: { value: new THREE.Color(1, .5, .1) } };
export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}`;
export const TEX = {};
export function loadTextures() {
  return Promise.all(Object.entries(IMG).map(([k, src]) => new Promise((res, rej) => { const i = new Image(); i.onload = () => { const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.magFilter = THREE.NearestFilter; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; TEX[k] = t; res(); }; i.onerror = rej; i.src = src; })));
}
export function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export function rnd(seed) { let q = seed || 1; return () => (q = (q * 16807) % 2147483647) / 2147483647; }

// Adds a rim light, white flash, dissolve edge or "torn away" reveal to a stock material.
export function patch(mat, o = {}) {
  const u = mat.userData.u = { uRim: { value: new THREE.Color(o.rim ?? 0) }, uRimP: { value: o.rimPow ?? 2.5 }, uFlash: { value: new THREE.Color(0) }, uDis: { value: 0 }, uDisC: { value: new THREE.Color(o.edge ?? 0xffa030) }, uTime: U.time, uReveal: U.reveal, uOrigin: U.origin };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); if (o.wound) Object.assign(s.uniforms, { uWA: U.woundA, uWB: U.woundB, uWK: U.woundK, uWW: U.woundW, uWC: U.woundC, uPl: U.plates, uAH: U.armorHot });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vOP;${o.wound ? 'attribute float aId,aIn;uniform sampler2D uPl;varying vec3 vPl;' : ''}`).replace('#include <begin_vertex>', o.wound ? `#include <begin_vertex>\n{vec4 pl=texelFetch(uPl,ivec2(int(aId+.5),0),0);vPl=vec3(pl.r+(aId>.5?.05:0.),pl.g,aIn);transformed+=normal*(.16*pl.b-.085*step(.7,pl.r)*(.35+.65*aIn));}` : '#include <begin_vertex>').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wpp=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        wpp=instanceMatrix*wpp;
      #endif
      vOP=wpp.xyz; vWP=(modelMatrix*wpp).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vOP;uniform vec3 uRim,uFlash,uDisC,uOrigin;uniform float uRimP,uDis,uTime,uReveal;${o.wound ? 'uniform vec3 uWA[3],uWB[3],uWK,uWW,uWC;uniform float uAH;varying vec3 vPl;' : ''}${NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      vec3 burn=vec3(0.);
      ${o.dissolve ? `{float n=fbm(vOP.xy*${(o.dscale ?? 3).toFixed(1)}+vOP.z*2.)*.7+${o.dgrad ?? '0.3*h21(floor(vOP.xy*9.))'}; if(n<uDis) discard; if(uDis>0.){float e=smoothstep(.09,0.,n-uDis);burn=uDisC*e*3.;}}` : ''}
      ${o.reveal ? `{float d=distance(vWP,uOrigin)+(fbm(vWP.xz*.9+vWP.y*.7)-.5)*5.; if(d<uReveal) discard; burn+=vec3(1.6,.18,.12)*smoothstep(.7,0.,d-uReveal)*step(.01,uReveal);}` : ''}`)
      .replace('#include <opaque_fragment>', `
      { float rm=pow(1.-clamp(abs(dot(normalize(normal),normalize(vViewPosition))),0.,1.),uRimP); outgoingLight+=uRim*rm; ${o.wound ? `
        // Catch a sliver of rim light on the existing plate boundaries.
        if(vPl.x>.02) outgoingLight+=uRim*(.035+.06*rm)*(1.-smoothstep(.0,.24,vPl.z));
        if(vPl.x>.02&&(vPl.x>.2||uAH>.01)){float n1=vn(vOP.xy*8.+vOP.z*6.),n2=vn(vec2(vOP.x*2.4+vOP.z*2.4,vOP.y*6.5)),lt=.35+.65*clamp(dot(normalize(normal),vec3(-.3,.75,.55)),0.,1.),v1=abs(vn(vOP.xy*2.9+vOP.z*2.6+3.)-.5),v2=abs(vn(vOP.xy*1.7-vOP.z*2.2+11.)-.5);
        vec3 ember=mix(vec3(.42,.022,.018),vec3(1.25,.50,.09),uAH),hot=mix(ember,vec3(2.4,1.0,.30),vPl.y);
        if(vPl.x>.7){vec3 f=mix(vec3(.010,.0015,.003),vec3(.085,.006,.009),smoothstep(.3,.75,n1));f=mix(f,vec3(.20,.145,.095),smoothstep(.76,.78,n2));f*=lt;f+=hot*smoothstep(.055,.012,min(v1,v2))*(.55+.45*vPl.y);f+=hot*vPl.y*vPl.y*.55;outgoingLight=f+uRim*rm*.5;}
        else{float w=vPl.x>.2?.030:.017*uAH;outgoingLight=mix(outgoingLight,hot,smoothstep(w,w*.4,v1));}}` : ''} outgoingLight=mix(outgoingLight,uFlash,clamp(max(uFlash.r,max(uFlash.g,uFlash.b)),0.,1.)*.85); outgoingLight+=burn; ${o.wound ? `for(int i=0;i<3;i++){float wk=i==0?uWK.x:i==1?uWK.y:uWK.z,ww=i==0?uWW.x:i==1?uWW.y:uWW.z;if(wk>.01){vec3 ba=uWB[i]-uWA[i],pa=vWP-uWA[i];float hh=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);float nn=vn(vWP.xy*4.2+vWP.z*3.)*.6+vn(vWP.xy*11.+vWP.z*5.)*.4;float dd=length(pa-ba*hh)/(ww*(.35+.65*sin(3.14*(.12+.76*hh))))+(nn-.5)*1.5;vec3 hot=mix(uWC*vec3(.55,.14,.08),mix(uWC*1.6,vec3(2.2,2.,1.6),smoothstep(.75,1.,wk)),smoothstep(.1,.8,wk));outgoingLight=mix(outgoingLight,vec3(.008),smoothstep(1.9,1.15,dd)*min(1.,wk*3.)*.85);outgoingLight=mix(outgoingLight,hot,smoothstep(1.05,.8,dd)*min(1.,wk*2.5));}}` : ''} }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => JSON.stringify([o.dissolve, o.dscale, o.dgrad, o.reveal, o.wound]);
  return mat;
}
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
export const outC = k => 1 - Math.pow(1 - clamp(k), 3);
export const inC = k => Math.pow(clamp(k), 3);
export const outBack = k => { k = clamp(k) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };
export const lerp = (a, b, k) => a + (b - a) * k;

export function glowTex() { return canvasTex(128, 128, (g, w) => { const d = g.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const r = Math.min(1, Math.hypot(x - 63.5, y - 63.5) / 63.5), i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = 255 * Math.pow(1 - r, 2.6); } g.putImageData(d, 0, 0); }); }
