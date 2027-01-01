import { Gauntlet, graceLoss, reduction } from './gauntlet.js';
import { draft, recap, clock, icons } from './gauntlet-ui.js';
import { CombatTrial } from './trial.js';
import { makeSkillFx } from './skill-fx.js';
import { makeMarrow } from './marrow.js';
import { makeQuarry } from './quarry.js';
import { molts, stingMoves } from './sting.js';
import { showcase } from './showcase.js';
import { bossOf, encounter, stances, stringName } from './duel.js';
import { makeBlade } from './blade.js';
import { makeCourt } from './court.js';
import { aspectOf } from './aspects.js';
import { mastery, bestGrade, migrateRecords, recordsFor, recordClear } from './mastery.js';
import { makeWarden } from './warden.js';
let warden;
import { THREE, TEX, COL, U, V, loadTextures, clamp, lerp, damp, ease, outC, inC, outBack, NOISE } from './gfx.js';
import { Sim, angDiff } from './sim.js'; import { PLAYER as PD, ATTACKS as A, BOSS, LEVEL, TRIALS, ARENA, WEAPONS, TIERS, STYLE } from './data.js';
import { makeBoss, makePlayer } from './models.js'; import { makeWorld } from './world.js'; import { makeFx } from './fx.js'; import { makePost } from './post.js';
import { makeBody } from './body.js'; import { makeTrail } from './moves.js'; import { HunterAnim, GiantAnim, POSES } from './anim.js'; import { Audio } from './audio.js'; import { UI, $ } from './ui.js'; import { Bot, SKILL } from './bot.js'; import { makeShow } from './show.js'; import { COMBOS, EFFECT, NAMES, unlockWings, keyOf, nextVariant, pageOf } from './combos.js';

const stage = $('#stage'), canvas = $('#c'); $('#ltxt').textContent = 'Loading';
// ---------- save (works without storage) ----------
const KEY = 'hollow-eye-1', FRESH = { grace: false, graceStacks: 0, tutorialDone: false, selectedBoss: BOSS.id, bladeBests: {}, stingBests: {}, selectedAspect: 'warden', aspectBests: {}, lvl: 1, xp: 0, pts: 0, str: 0, vit: 0, foc: 0, best: 0, bestRank: '', bestGrade: '', wins: 0, tries: 0, trials: {}, seen: {}, sound: true, reduced: false, weapon: 'sword', tier: 0, tierMax: 0, look: 'crimson', looks: ['crimson'], lay: {}, bests: {}, book: {}, fresh: 0 };
let sv = { ...FRESH };
try {
  const old = JSON.parse(localStorage.getItem(KEY));
  if (old && old.lvl) {
    sv = { ...sv, ...old };
    for (const field of ['lay', 'book', 'seen', 'bests', 'aspectBests', 'bladeBests', 'stingBests']) {
      if (!sv[field] || typeof sv[field] !== 'object' || (field === 'lay' && Array.isArray(sv[field]))) sv[field] = {};
    }
  }
} catch (e) {}
// Pre-tier saves used the Grasp unlock as a migration flag. Wins and records stand on their own.
if (sv.wins) sv.tierMax = Math.max(1, sv.tierMax);
if (sv.best && !sv.bests[0]) sv.bests[0] = [sv.best, sv.bestRank];
// Keep the grade independent of the grade attached to a fastest time.
sv.bestGrade = Object.values(sv.bests).reduce((grade, record) =>
  bestGrade(grade, record?.[1]), bestGrade(bestGrade('', sv.bestGrade), sv.bestRank));
sv.selectedBoss = bossOf(sv.selectedBoss);
sv.selectedAspect = aspectOf(sv.selectedAspect);
migrateRecords(sv);
delete sv.arm;
delete sv.grasp;
delete sv.s4;
// Discovery keys are additive. Older builds still own their page entries.
unlockWings(sv);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(sv)); } catch (e) {} };

const audio = new Audio(); audio.on = sv.sound; audio.prepare(); const app = { audio }; app.sv = sv; app.save = save; app.isKeys = () => keys; const ui = new UI(app); let drill = null, edit = null, unit = 1; const stageOf = l => l >= 10 ? 3 : l >= 7 ? 2 : l >= 4 ? 1 : 0;
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { $('#ltxt').textContent = 'This device or viewer cannot show 3D graphics. Open the file in Safari or Chrome.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap; renderer.info.autoReset = true;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 2, .1, 200); const post = makePost(renderer);

// ---------- layout: always landscape, rotating the stage when the phone is upright ----------
let SW = 1, SH = 1, bleed = 0, rot = false, quality = 1; const coarse = matchMedia('(pointer: coarse)').matches; let keys = !coarse;
function layout() {
  const root = document.documentElement, vv = window.visualViewport;
  const top = vv?.offsetTop || 0, left = vv?.offsetLeft || 0;
  // Installed iPhones can report both a cropped viewport and a portrait-ordered
  // screen. Read orientation from the viewport before applying physical sizes.
  const short = Math.min(screen.width, screen.height), long = Math.max(screen.width, screen.height);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  const physical = standalone && short > 0 && short < 520;
  // Anchor the installed page to the layout origin. WebKit may retain the
  // portrait visual viewport offset for several frames after rotation.
  if (!physical) root.style.height = root.style.width = '';
  let w = innerWidth, h = innerHeight;
  if (!physical) {
    w = Math.ceil(Math.max(w, root.clientWidth, document.body.offsetWidth, left + (vv?.width || 0)));
    h = Math.ceil(Math.max(h, root.clientHeight, document.body.offsetHeight, top + (vv?.height || 0)));
  }
  const rotate = h > w * 1.05 && (physical || coarse || w < 700);
  if (physical) {
    w = rotate ? short : long;
    h = rotate ? long : Math.max(innerHeight, short);
    root.style.width = w + 'px';
    root.style.height = h + 'px';
  } else if (coarse && short < 520 && Math.abs(w - (rotate ? short : long)) <= 1) {
    h = Math.max(h, rotate ? long : short);
  }
  if (rotate !== rot) releasePointers();
  rot = rotate;
  SW = rot ? h : w;
  SH = rot ? w : h;
  stage.style.width = SW + 'px';
  const native = physical && !rot;
  bleed = native ? 2 : 0;
  stage.classList.toggle('native', native);
  stage.style.setProperty('--span', SH + 'px');
  stage.classList.toggle('rot', rot);

  // Only interactive content avoids cutouts and visible browser chrome.
  // Map physical edges once, then normalize the two iPhone home-indicator
  // clearances (34 portrait, 21 landscape) in landscape coordinates.
  const style = getComputedStyle(stage);
  const inset = edge => parseFloat(style.getPropertyValue('--safe-' + edge)) || 0;
  const cutout = rot ? inset('top') : inset('left');
  const end = rot ? inset('bottom') : inset('right');
  const bottom = rot ? inset('left') : inset('bottom');
  const chin = physical ? 0 : Math.max(0, h - top - (vv?.height || innerHeight));
  const sl = Math.max(cutout, rot ? top : left);
  // Small visual viewport shifts already fit in the HUD's top margin.
  const st = Math.max(rot ? inset('right') : inset('top'), !rot && !native && top > 9 ? top : 0);
  const sr = Math.max(end, rot ? chin : 0);
  const sb = Math.max(bottom, cutout || end ? 21 : 0, rot ? left : chin);
  // Landscape WebKit mirrors the Island inset. Reserve it on the right
  // only when the device is actually turned with the camera on that end.
  const angle = screen.orientation?.angle ?? window.orientation;
  const rightCutout = !rot && (angle === 270 || angle === -90 || end > cutout);
  // The outer button has another 12 HUD units of padding. Keep the full
  // browser inset when toolbars occupy more than the home indicator.
  const right = rightCutout ? sr : Math.max(cutout || end ? 22 : 0, rot && chin > 34 ? chin : 0);
  const width = SW - sl - right, height = SH - st - sb;
  if (width <= 0 || height <= 0) return; // transient during a WebKit rotation
  unit = Math.min(1.7, height / 390, width / 780);
  for (const [key, n] of Object.entries({ sl, sr, st, sb, right, u: unit })) {
    stage.style.setProperty('--' + key, n + 'px');
  }
  const bossCenter = (SW * .45 - sl) / unit, half = Math.min(SW * .23 / unit, 200);
  // The delayed WebKit resize notification can arrive mid-drag.
  if (edit && (ui.frame.width !== width / unit || ui.frame.height !== height / unit - 72)) {
    up({ pointerId: edit.id });
  }
  if (!edit) ui.placeAll({ width: width / unit, height: height / unit - 72,
    bossLeft: bossCenter - half, bossRight: bossCenter + half });
  // Keep the phone pass close to its original pixel budget, including with Safari chrome visible.
  const renderHeight = SH + 2 * bleed;
  const phoneHeight = Math.min(360, Math.sqrt(285000 * renderHeight / SW));
  const H = Math.round((SH < 520 ? phoneHeight : 420) * quality), W = Math.round(H * SW / renderHeight);
  if (canvas.width !== W || canvas.height !== H) {
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    post.resize(W, H);
    if (fx) fx.pm.uniforms.h.value = H;
  }
  cam.aspect = SW / renderHeight;
  cam.updateProjectionMatrix();
  if (paused) draw();
}
function toStage(e) {
  const box = stage.getBoundingClientRect();
  return rot ? [e.clientY - box.top, box.right - e.clientX] : [e.clientX - box.left, e.clientY - box.top - bleed];
}
const carousel = showcase($('#screen'), sv, toStage, selectBoss);
app.cancelDrag = carousel.cancel;
app.trial = startTrial;
let trial = null, run = null;
const runHud = document.createElement('div');
runHud.id = 'runHud';
$('#hud').append(runHud);
function startRun() {
  drill = cine = any = null;
  paused = false;
  audio.stop(.2);
  hudOn(false);
  run = new Gauntlet(sv);
  sim.reset();
  resetWorld();
  offer();
}
const guardNow = () => __TEST__ && window.__guardTime != null ? window.__guardTime : performance.now();
let guardUntil = 0;
let activePointerId = null, activeControl = null;
function clearTap() {
  activePointerId = activeControl = null;
}
function guardedTap(selector, activate) {
  for (const control of document.querySelectorAll(selector)) {
    control.onpointerdown = e => {
      if (activePointerId !== null || guardNow() < guardUntil || control.disabled) return;
      if (control.dataset.pick && (!e.isPrimary || e.button !== 0)) return;
      activePointerId = e.pointerId;
      activeControl = control;
    };
    control.onpointerup = e => {
      if (e.pointerId !== activePointerId) return;
      const accepted = activeControl === control;
      clearTap();
      if (!accepted || guardNow() < guardUntil || control.disabled) return;
      e.stopPropagation();
      if (control.contains(document.elementFromPoint(e.clientX, e.clientY))) activate(control);
    };
    // Preserve keyboard and assistive activation on draft cards.
    if (control.dataset.pick) control.onclick = e => {
      if (!e.detail && guardNow() >= guardUntil && !control.disabled) {
        clearTap();
        activate(control);
      }
    };
  }
}
window.addEventListener('pointerup', e => {
  if (e.pointerId === activePointerId && !activeControl.contains(e.target)) clearTap();
}, true);
for (const event of ['pointercancel', 'lostpointercapture']) window.addEventListener(event, e => {
  if (e.pointerId === activePointerId) clearTap();
}, true);
stage.addEventListener('pointerdown', e => {
  if (guardNow() < guardUntil) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}, true);
function offer() {
  clearTap();
  mode = 'draft';
  draft(ui,run,id => {
    audio.play('ui');
    // Block new pointer starts on the destination, including combat buttons.
    clearTap();
    guardUntil = guardNow() + 350;
    run.choose(id);
    if (run.stage === 'fight') fight(true);
    else offer();
  },title,guardedTap);
}
function roundEnd(win) {
  run.endRound(sim,win,sv);
  save();
  audio.ambient(.45);
  if (run.stage !== 'results') return offer();
  recap(ui,run,win,startRun,title);
}

let hall, blade, court, marrow, quarry;
const rival = () => sim.sting ? marrow : blade;
let vary = {}, flesh, trail, skillFx, show, fx, W, B, P, BA, PA, sim, sun, ghosts = [];

// ---------- input ----------
const inp = { mx: 0, mz: 0, press: {}, hold: {} }, stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, held = {}, kd = {}; const stE = $('#stick'), stI = $('#stick i'); let any = null;
const press = b => { inp.press[b] = true; held[b] = true; }; const release = b => { held[b] = false; };
const setKeys = v => { if (keys !== v) { keys = v; stage.classList.toggle('keys', v); } };
const ptr = new Map();
function releasePointers() {
  clearTap();
  carousel.cancel();
  for (const pointerId of ptr.keys()) up({ pointerId });
  if (stick.id !== null) up({ pointerId: stick.id });
  if (edit) up({ pointerId: edit.id });
}
// Keep the input origin under the finger. Only the artwork is inset, with
// space for the knob at full deflection (46 travel + 24 radius).
function placeStick() {
  stE.style.left = `clamp(var(--sl) + 72*var(--u), ${stick.ox}px, 100% - var(--sr) - 72*var(--u))`;
  stE.style.top = `clamp(var(--st) + 72*var(--u), ${stick.oy}px, 100% - var(--sb) - 72*var(--u))`;
  stE.style.bottom = 'auto';
}
for (const gesture of ['pointerdown', 'pointerup', 'touchend', 'click']) {
  window.addEventListener(gesture, () => audio.init(), { capture: true, passive: true });
}
const inBossIntro = () => mode === 'stingIntro' || mode === 'bladeIntro' || mode === 'wardenIntro';
stage.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse') setKeys(false);
  if (inBossIntro()) {
    e.preventDefault();
    // A release over the newly visible Pause button must stay on stage.
    if (e.isTrusted) stage.setPointerCapture(e.pointerId);
    return cine.end();
  }
  if (any) any(e);
  if (mode === 'edit') {
    const b = e.target.closest('#btns [data-b]');
    if (b && !edit) {
      const [x, y] = toStage(e);
      ui.pick(b.dataset.b);
      edit = { id: e.pointerId, x, y, start: ui.selected() };
      b.setPointerCapture(e.pointerId);
    }
    return;
  }
  if (e.target.closest('#back-to-fight, #leaveTrial')) return;
  if (mode !== 'fight' || paused) return; if (sim.clash) { e.preventDefault(); if (e.pointerType === 'mouse') setKeys(true); inp.press.light = true; return; } const b = e.target.closest('[data-b]'); if (e.target.closest('#pause')) return; e.preventDefault();
  if (b) { ptr.set(e.pointerId, b); b.classList.add('dn'); press(b.dataset.b); if (navigator.vibrate && !sv.reduced) try { navigator.vibrate(8); } catch (x) {} return; }
  if (e.pointerType === 'mouse') { setKeys(true); press(e.button === 2 ? 'heavy' : 'light'); ptr.set(e.pointerId, e.button === 2 ? 'heavy' : 'light'); return; }
  const [x, y] = toStage(e); if (x < SW * .48 && stick.id === null) { stick.id = e.pointerId; stick.ox = x; stick.oy = y; stick.x = stick.y = 0; placeStick(); } });
window.addEventListener('pointermove', e => {
  if (edit && e.pointerId === edit.id) {
    const [x, y] = toStage(e), { start } = edit;
    if (!edit.moved && Math.hypot(x - edit.x, y - edit.y) < 3) return;
    edit.moved = true;
    ui.replaceButton({ ...start, x: start.x + (x - edit.x) / unit, y: start.y - (y - edit.y) / unit });
    return;
  }
  if (e.pointerId !== stick.id) return; const [x, y] = toStage(e), R = 46 * unit; let dx = (x - stick.ox) / R, dy = (y - stick.oy) / R; const n = Math.hypot(dx, dy); if (n > 1) { const k = (n - 1) * R; stick.ox += dx / n * k; stick.oy += dy / n * k; dx /= n; dy /= n; placeStick(); } stick.x = dx; stick.y = dy; stI.style.transform = `translate(${dx * R}px,${dy * R}px)`; });
const up = e => { if (edit && e.pointerId === edit.id) { if (edit.moved) ui.storeControls(); edit = null; } if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; stI.style.transform = ''; stE.style.left = stE.style.top = stE.style.bottom = ''; } const b = ptr.get(e.pointerId); if (b) { ptr.delete(e.pointerId); if (b.dataset) { b.classList.remove('dn'); release(b.dataset.b); } else release(b); } }; window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
for (const n of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'dblclick']) document.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); document.addEventListener('contextmenu', e => e.preventDefault());
const KM = { Space: 'dodge', ShiftLeft: 'dodge', KeyF: 'guard', KeyL: 'guard', KeyJ: 'light', KeyK: 'heavy', Digit1: 's1', Digit2: 's2', Digit3: 's3', KeyR: 'heal', KeyE: 'exec' };
window.addEventListener('keydown', e => { if (e.target.closest?.('#arcade')) return; audio.init();
  if (inBossIntro()) {
    e.preventDefault();
    return cine.end();
  }
  if (mode === 'title' && $('#go') && ['ArrowLeft','ArrowRight'].includes(e.code)) {
    e.preventDefault();
    if (!e.repeat) carousel.step(e.code === 'ArrowRight' ? 1 : -1);
    return;
  }
  if (e.target.closest?.('#screen button, #back-to-fight, #leaveTrial') && (e.code === 'Enter' || e.code === 'Space')) return;
  if (e.repeat) return; kd[e.code] = 1; if (any && mode !== 'title') any(e); if (e.code === 'Escape' && mode === 'fight') return paused ? resume() : pause(); if (mode === 'title' && (e.code === 'Enter' || e.code === 'Space') && $('#go')) return begin(); if (mode === 'results' && (e.code === 'Enter' || e.code === 'Space') && $('#ag')) return backToFight(); if (KM[e.code] && mode === 'fight' && !paused) { setKeys(true); e.preventDefault(); press(KM[e.code]); } });
window.addEventListener('keyup', e => { kd[e.code] = 0; if (KM[e.code]) release(KM[e.code]); }); window.addEventListener('blur', () => { releasePointers(); for (const k in kd) kd[k] = 0; for (const k in held) held[k] = false; });
const gpPrev = {}; const GB = { 0: 'dodge', 1: 'heal', 2: 'light', 3: 'heavy', 4: 'guard', 5: 's1', 6: 's2', 7: 's3', 13: 'heal', 11: 'exec' };
let waitForCenter = false;
function readInput() { let x = stick.x, y = -stick.y; if (kd.KeyA || kd.ArrowLeft) x -= 1; if (kd.KeyD || kd.ArrowRight) x += 1; if (kd.KeyW || kd.ArrowUp) y += 1; if (kd.KeyS || kd.ArrowDown) y -= 1; const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g) : null;
  if (mode === 'title') carousel.gamepad(gp);
  if (gp) {
    const moving = Math.hypot(gp.axes[0], gp.axes[1]) > .18;
    if (inBossIntro() && (moving || gp.axes.some(a => Math.abs(a) > .18) || gp.buttons.some(b => b.pressed))) {
      // Consume the entire sample, including simultaneous buttons, until release.
      for (const i in GB) gpPrev[i] = !!gp.buttons[i]?.pressed;
      waitForCenter = moving;
      return cine.end();
    }
    if (!moving) waitForCenter = false;
    if (moving && !waitForCenter) { x += gp.axes[0]; y -= gp.axes[1]; }
    for (const i in GB) { const d = gp.buttons[i] && gp.buttons[i].pressed; if (d && !gpPrev[i]) { setKeys(true); press(GB[i]); if (mode === 'results' && i === '0' && $('#ag')) fight(true); } if (!d && gpPrev[i]) release(GB[i]); gpPrev[i] = d; }
  }
  const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } const f = C.yaw, fx_ = Math.sin(f), fz = Math.cos(f); inp.mx = fx_ * y - fz * x; inp.mz = fz * y + fx_ * x; inp.hold = held; }

// ---------- camera ----------
const C = { yaw: Math.PI, pos: V(0, 2, 12), look: V(0, 4, 0), fov: 58, top: 8, kick: V(), kv: V(), zoom: 0, cine: null, snap: true, side: .95 };
const kick = (x, y, z, a) => { if (sv.reduced) a *= .3; C.kv.x += x * a; C.kv.y += y * a; C.kv.z += z * a; };
const inside = v => { const r = Math.hypot(v.x, v.z); if (r > 17) { v.x *= 17 / r; v.z *= 17 / r; } return v; };
const tmpCamQ=new THREE.Quaternion(), gazeQ=new THREE.Quaternion(), gazeAngles=new THREE.Euler(0,0,0,"YXZ");
function followEye(){
  // Preserve the animated head tilt. Beyond the normal viewing cone rotate only
  // the painted face. Attack direction and limb poses still belong to the sim.
  B.headIn.quaternion.identity();
  U.eyeMask.value.z=0;
  if(mode!=='fight'||C.cine||sim.b.headDown)return;
  if (sim.eye) {
    B.head.getWorldQuaternion(tmpCamQ);
    B.head.getWorldPosition(tmp2);
    tmp.copy(cam.position).sub(tmp2).normalize().applyQuaternion(tmpCamQ.invert());
    const angle=Math.acos(clamp(tmp.z,-1,1));
    if(angle>.36) {
      gazeAngles.set(-Math.asin(clamp(tmp.y,-1,1)),Math.atan2(tmp.x,tmp.z),0);
      gazeQ.setFromEuler(gazeAngles);
      B.headIn.quaternion.slerp(gazeQ,ease((angle-.36)/.86));
    }
  }
  // Screen-space clearance for the warning, even mid-orbit or during recoil.
  cam.updateMatrixWorld();
  (sim.eye ? B.ring : rival().tell).getWorldPosition(tmp2);
  tmp2.applyMatrix4(cam.matrixWorldInverse);
  const H=fx.pm.uniforms.h.value,depth=-tmp2.z;
  if(depth<=0)return;
  tmp2.applyMatrix4(cam.projectionMatrix);
  U.eyeMask.value.set((1+tmp2.x)*.5*H*cam.aspect,(1+tmp2.y)*.5*H,1.12*.5*H*cam.projectionMatrix.elements[5]/depth);
}
function camera(dt) {
  const p = sim.p, b = sim.b; if (C.cine) { const r = C.cine; cam.position.copy(r.pos); cam.fov = r.fov; cam.up.set(r.roll || 0, 1, 0); cam.updateProjectionMatrix(); cam.lookAt(r.look); if (r.soft) { C.pos.copy(r.pos); C.fov = r.fov; C.snap = false; } else C.snap = true; }
  else { cam.up.set(0, 1, 0); const want = sim.toBoss(), k = C.snap ? 1 : 1 - Math.exp(-7 * dt); C.yaw += angDiff(want, C.yaw) * k; const D = sim.sting ? 6.45 : 5.5, fX = Math.sin(C.yaw), fZ = Math.cos(C.yaw), db = sim.dist(); C.pos.lerp(V(p.x - fX * D - fZ * C.side, sim.sting ? 2.94 : sim.duel ? 1.63 : 1.7, p.z - fZ * D + fX * C.side), C.snap ? 1 : 1 - Math.exp(-13 * dt)); // Keep a safe orbit radius as Rift takes the hunter through him.
    if (mode==='fight' && (sim.sting || !b.headDown)) {
      const dx=C.pos.x-b.x,dz=C.pos.z-b.z,r=Math.hypot(dx,dz);
      const orbit = sim.sting ? 8.1 : 6.75;
      if(r<orbit && r>.01){C.pos.x=b.x+dx*orbit/r;C.pos.z=b.z+dz*orbit/r}
    }
    C.top += ((sim.sting ? 5.3 + b.y : sim.duel ? 4.05 + b.y : clamp(BA.head.y + 1.5, 6.4, 9.8)) - C.top) * (C.snap ? 1 : 1 - Math.exp(-2.6 * dt)); const ta = Math.atan2(C.top - C.pos.y, D + db - .6), ba = sim.sting ? -.51 : sim.duel ? -.36 : -.47, need = clamp((ta - ba) * 57.3 + 2, sim.sting ? 50 : sim.duel ? 45 : 56, 76); C.fov += (need - C.fov) * (C.snap ? 1 : 1 - Math.exp(-4 * dt)); const mid = Math.max(ba + C.fov / 57.3 / 2, (ta + ba) / 2); cam.position.copy(C.pos); const r = Math.hypot(cam.position.x, cam.position.z); if (r > 20 && U.reveal.value < 5) { cam.position.x *= 20 / r; cam.position.z *= 20 / r; } const lx = b.x - C.pos.x, lz = b.z - C.pos.z; cam.fov = C.fov - C.zoom * (S.cue ? 1.5 : sv.reduced ? 2.5 : 5.5); cam.updateProjectionMatrix(); const ly = Math.atan2(lx, lz), my = C.yaw + angDiff(ly, C.yaw) * (p.state==='rift'?.89:sim.eye ? .67 : .82); cam.lookAt(cam.position.x + Math.sin(my) * Math.cos(mid), cam.position.y + Math.sin(mid), cam.position.z + Math.cos(my) * Math.cos(mid)); C.snap = false; }
  { const h=Math.min(dt,.04); C.rv=(C.rv||0)+(-190*(C.roll||0)-15*(C.rv||0))*h; C.roll=clamp((C.roll||0)+C.rv*h,-.09,.09); if(!C.cine) cam.rotateZ(C.roll); }
  C.kv.clampLength(0,S.cue?5:14); C.kv.addScaledVector(C.kick, -260 * dt); C.kv.multiplyScalar(Math.exp(-13 * dt)); C.kick.addScaledVector(C.kv, dt); cam.position.addScaledVector(C.kick,S.cue?.45:1); if (cam.position.y < .25) cam.position.y = .25; C.zoom = damp(C.zoom, 0, 8, dt);
  // Falling Eye travels 13 units up. Leave the normal orbit intact and
  // open the lens along that arc so the landing circle stays on screen.
  const lift=(!C.cine && mode==='fight' && b.air) ? ease(b.y/13) : 0;
  if(lift>0){
    const back=tmp.copy(cam.position).sub(tmp2.set(b.x,cam.position.y,b.z)).normalize();
    cam.position.addScaledVector(back,4.35*lift);
    cam.fov+=10*lift;cam.updateProjectionMatrix();
  }
  // Blend into the actual gameplay camera, including its adaptive FOV.
  if (inBossIntro()) {
    const t = cine.t, k = ease((t - 1.05) / .6);
    tmpCamQ.copy(cam.quaternion);
    tmp.copy(cam.position);
    const pull=ease((t-.37)/.67);
    if (sim.sting) {
      const lift = sv.reduced ? 1 : pull;
      cam.position.set(b.x+1.95-lift, 1.14+1.42*lift, b.z+6.75+1.1*lift);
      cam.lookAt(b.x, .83+1.35*lift, b.z);
    } else if (sim.duel) {
      cam.position.set(b.x+.43+pull*.54, 2.48-.96*pull, b.z+2.85+2.95*pull);
      cam.lookAt(b.x+.13, 2.72-1.06*pull, b.z);
    } else {
      const lift = sv.reduced ? .75 : ease(t / 1.05);
      cam.position.set(b.x - 2.3 + lift * 1.7, .65 + lift, b.z + 10.6 - lift * 2.5);
      cam.lookAt(b.x - .5, 4.3 + lift * 1.35, b.z);
    }
    cam.position.lerp(tmp, k);
    cam.quaternion.slerp(tmpCamQ, k);
    cam.fov = lerp(sim.sting ? 43 : sim.duel ? 33+8*pull : 52, cam.fov, k);
    cam.updateProjectionMatrix();
  }
  // Keep a margin above the actual moving eye, including the recoil during hitstop.
  if (!C.cine && mode==='fight' && !b.headDown && headW.y>4.5) {
    tmp.copy(headW).sub(cam.position).applyQuaternion(tmpCamQ.copy(cam.quaternion).invert());
    const angle=Math.atan2(tmp.y+1.18,-tmp.z);
    const excess=angle-cam.fov*Math.PI/360+.045;
    if(tmp.z<0 && excess>0) cam.rotateX(Math.min(b.act?.id==='hammer'?.32:.19+.54*lift,excess));
  }
}
// ---------- screen effects ----------
const S = { flash: 0, fr: 1, fg: 1, fb: 1, hurt: 0, desat: 0, bossF: 0, plF: 0, cue: null, cueT: 0, star: 0, starH: false, inv: 0, black: 1, blackTo: 0 };
const flash = (a, c = 0xffffff) => { if (sv.reduced) a *= .3; const k = new THREE.Color(c); S.flash = Math.max(S.flash, a); S.fr = k.r; S.fg = k.g; S.fb = k.b; };
const headW = V(), tmp = V(), tmp2 = V(); const bossPt = (y = 2) => { if (sim.sting) return headW.clone(); const a = sim.toBoss(), d = Math.max(0, sim.dist() - .8); return tmp.set(sim.p.x + Math.sin(a) * d, y, sim.p.z + Math.cos(a) * d).clone(); };
const hint = (id, html, t) => { if (trial || drill || (sv.seen[id] || 0) >= 2) return; sv.seen[id] = (sv.seen[id] || 0) + 1; ui.say(html, t); }; const btn = (a, b) => `<b>${keys ? b : a}</b>`;
function ghost(c, life = .3) { const g = ghosts.find(g => g.t <= 0 && !g.tw) || ghosts.find(g => !g.tw); if (!g) return; g.m.blending = THREE.AdditiveBlending; g.t = g.life = life; g.root.visible = true; const a = P.list, b = g.list; for (let i = 0; i < a.length; i++) { b[i].position.copy(a[i].position); b[i].quaternion.copy(a[i].quaternion); b[i].scale.copy(a[i].scale); b[i].visible = a[i].visible; } g.m.color.set(c); }

// ---------- combat events to spectacle ----------
const rand = (a, b) => a + (b - a) * Math.random(), MARK_SAY = {
  judged: 'Judged · LANCE → Attack for <b>Sanctuary</b> or Heavy for <b>Judgement</b>',
  magma: 'Magma · QUAKE → Heavy for <b>Cataclysm</b>',
  portal: 'Portal · SIGIL → RIFT for <b>Loom</b>',
  clone: 'Clone · RIFT → Attack for <b>Mirror Cut</b>',
  burn: '<b>Burning.</b> Weapon links ending in Attack set him alight',
  crack: '<b>Cracked.</b> Weapon links ending in Heavy weaken armor',
  echo: '<b>Echo.</b> Your next strikes repeat'
};
const chipA = new THREE.Color(), chipB = new THREE.Color(), chipGold = new THREE.Color(0xffaa47), chipIce = new THREE.Color(0x8fdcff);
let bloodOnce = 0, voicedContact = false; const GOLD = [0xffb347, 0xffd27a, 0xff8a24, 0xffe9b0], CR = [0xc81f2d, 0xf0e2c0, 0x8a1220], ICE = [0x8fdcff, 0xffffff, 0x4aa8ff];
// Velocity-stretched flecks in the existing instanced particle pool.
const hotSteel = new THREE.Color(3.4,1.15,.12);
function clashSparks(q, b) {
  const x=Math.cos(b.yaw), z=-Math.sin(b.yaw);
  const count=fx.reduced ? 15 : 40;
  for(let i=0;i<count;i++) {
    const v=(i%3 ? 1 : -1)*(b.act?.side || b.sw || 1)*rand(3,16);
    const vx=x*v+rand(-2,2), vy=rand(-4,9), vz=z*v+rand(-2,2);
    show.M.puff('smoke',q.x+vx*.025,q.y+vy*.025,q.z+vz*.025,vx,vy,vz,
      rand(.023,.056),.014,rand(.22,.51),i%3 ? hotSteel : 0xff5a10,{g:16,st:6,d:2});
    fx.p(q.x,q.y,q.z,vx,vy,vz,rand(.04,.09),i%3 ? 0xff941c : 0xffda68,.4,{g:16,hot:2});
  }
  fx.cut(q,cam,(b.sw || 1)*.45,1.42,0xffb143,.15);
}
function mistWake(x,z,dx,dz) {
  show.M.gush('smoke',V(x,.14,z),8,V(dx,.14,dz),.65,4,.23,.56,.38,0x9ab5c5,
    {a:.68,st:1.8,box:.24});
}
function recoil(pt, x, z, power) {
  // The giant's spring works in world space. Keep his telegraph legible.
  const strength = power * (sv.reduced || S.cue ? .45 : 1);
  BA.pv.x += x * strength;
  BA.pv.z += z * strength;
  warden.sparks(pt, -x, -z, power);
}
function shatter(pt, x, z, execution = false) {
  warden.shards(pt, x, z, execution);
  audio.play(execution ? 'breakHim' : 'stoneBreak');
  kick(-x, .25, -z, execution ? 7 : 3);
  if (!sv.reduced && !S.cue) C.punch = Math.max(C.punch, execution ? .078 : .04);
}
function onEvent(n, d = {}) {
  trial?.event(n, d);
  const { ink, hot, skills } = sim.kit;
  const p = sim.p, b = sim.b, od = p.od > 0 && sim.aspect === 'weaver', pal = od ? [...ICE, 0xffb347] : GOLD; const sx = Math.sin(p.yaw), sz = Math.cos(p.yaw);
  if (sim.eye) warden?.event(n,d);
  else if (n === 'tell') {
    S.cue = d.parry ? 'w' : 'r';
    S.cueD = S.cueT = d.dur;
    S.cueH = false;
    ui.cue(d.parry);
    if (sim.sting) {
      audio.quarryCue(d.id,false,d.parry);
      hint('sting_'+d.id,'<b>'+stingMoves[d.id].name+'</b> · '+stingMoves[d.id].tip,1.15);
      return;
    }
    audio.bladeTell(d.id, d.parry);
    if (b.act.counter && !sv.seen.silkCounter) {
      sv.seen.silkCounter = 1;
      save();
      ui.say('Deflected! ' + btn('Parry', 'Parry (F)') + ' the white Silk Cut', 1.75);
    } else if (!b.act.counter) hint('blade_' + d.id, '<b>' + encounter(sim.boss).moves[d.id].name + '</b> · ' +
      (d.parry ? 'Parry or dodge' : 'Dodge only'), 1.1);
    return;
  } else if (n === 'phase') {
    audio.level = d.n;
    if (sim.sting) {
      audio.quarryCue('crusher',true);
      flash(.22,0xffb829);
      fx.shock(V(b.x,.06,b.z),14,0xffad12,.71);
      fx.burst(headW,38,[0xffe2a7,0xdd831d,0x38281f],{speed:7,up:4,g:12,size:.16});
      $('#bname b').textContent = 'The Marrow Sting · '+molts[d.n];
      ui.say('<b>'+molts[d.n]+'</b> · '+(d.n===1 ? 'Dash through the acid' : 'Watch for the second whip'),2);
      return;
    }
    audio.play('mirror');
    flash(.24, d.n === 1 ? 0xbaffef : 0xed2545);
    fx.shock(V(b.x,.06,b.z),14,d.n === 1 ? 0x98eeef : 0xd22342,.7);
    $('#bname b').textContent = 'The Veiled Blade · ' + stances[d.n];
    ui.say('<b>' + stances[d.n] + '</b> · ' + (d.n === 1 ? 'Silver line marks the dash' : 'Dodge the slam'), 2);
    return;
  }
  switch (n) {
    case 'boon': {
      const pt = bossPt(1.7);
      if (d === 'ring' || d === 'wave') fx.shock(V(b.x,.08,b.z),6,d === 'wave' ? 0xe02732 : 0xffdc77,.35);
      if (d === 'slash') for (const angle of [-.52,.52]) fx.cut(pt,cam,angle,3.8,0x557aff,.23);
      if (d === 'fire') fx.burst(pt,16,[0xff5212,0xffb638],{speed:5,size:.18,up:2,life:.32});
      break;
    }
    case 'swing': {
      const combo = p.lk && p.lk.tier<3;
      if(combo && p.lk.to==='heavy') {
        P.tip.getWorldPosition(tmp);
        show.M.chips(tmp,5,V(sx,0,sz),2.2,od?chipIce:chipGold,{s:.29});
      }
      if (!p.lk) trail.set(chipA.set(sim.kit.ink), chipB.set(sim.kit.hot));
      const o = { c: sim.kit.ink, h: od ? 0xe8f8ff : sim.kit.hot }, w = P.weapon, cut = (dl, y, tilt, dir, x = {}) => !p.lk && later(dl, () => fx.slash(p.x + Math.sin(p.yaw) * .3, y, p.z + Math.cos(p.yaw) * .3, p.yaw, tilt, dir, { ...o, pitch: .72, ...x })), slam = (dl, r, c) => later(dl, () => { const q = V(p.x + Math.sin(p.yaw) * 1.7, .07, p.z + Math.cos(p.yaw) * 1.7); fx.shock(q, r, c, .32); fx.burst(q, 16, [0x5a4c44, 0x8a7a68, 0xffb347], { speed: 6, size: .2, up: 5, g: 15 }); fx.scar(q.x, q.z, r * .5); kick(0, -1, 0, 6); audio.play('thud'); });
      if (d.kind === 'light') { const M = sim.W.combo[d.n], dl = M.hit * .45 / sim.rate;
        if (w === 'blades') { audio.play(d.last ? 'swingH' : 'quick'); const T = [[1.35, .6, 1], [1.35, -.6, -1], [1.5, -1.1, 1], [1.5, 1.1, -1]][d.n]; if (T) cut(dl, ...T, { size: .92, life: .2 }); else if (d.last) { cut(dl, 1.2, .12, 1, { size: 1.35, life: .34, pitch: .3 }); cut(dl + .05, 1.5, -.2, -1, { size: 1.2, life: .32, pitch: .35 }); } else { cut(dl, 1.4, .8, 1, { size: 1.1 }); cut(dl, 1.4, -.8, -1, { size: 1.1 }); } }
        else if (w === 'hammer') { audio.play('swingH'); if (d.last) { cut(M.hit * .6 / sim.rate, 1.8, 1.15, -1, { size: 1.75, life: .4, pitch: .5, hot: 1.5 }); slam(M.hit / sim.rate, 4.2, od ? 0x8fdcff : 0xffa040); } else cut(M.hit * .55 / sim.rate, 1.35, d.n ? -.3 : .3, d.n ? -1 : 1, { size: 1.5, life: .34, pitch: .6 }); }
        else { audio.play(d.last ? 'swingH' : 'swing'); const T = [[1.35, .5, 1], [1.35, -.5, -1], [1.5, -1.05, 1], [1.7, 1.1, -1]][d.n]; cut(dl, ...T, { size: d.last ? 1.5 : 1.12, life: d.last ? .36 : .27, pitch: d.last ? .55 : .72 }); } }
      else if (d.kind === 'crescent') audio.play('swingH');
      else { audio.play('swingH'); const hh = sim.W.heavy.hit / sim.rate; if (w === 'blades') for (let i = 0; i < 2; i++) cut(hh * .4 + i * .05, 1.1 + i * .3, i % 2 ? -.25 : .25, i % 2 ? -1 : 1, { size: 1.45, life: .34, pitch: .35, hot: 1.7 }); else { cut(hh * .45, 1.6, 1.1, -1, { size: 1.75 * (w === 'hammer' ? 1.12 : 1), life: .4, hot: 1.7, pitch: .5 }); if (w === 'hammer') slam(hh, 4.8, od ? 0x8fdcff : 0xffa040); } } break; }
    case 'hit': { const linked = d.soft || d.kind === 'fin' || d.kind === 'cross', big = d.kind !== 'light', eye = d.eye; const pt = eye && b.headDown ? headW.clone().add(tmp2.set(p.x - headW.x, 0, p.z - headW.z).normalize().multiplyScalar(.8)) : bossPt(d.kind === 'rift' || d.kind === 'crescent' ? 3 : 1.5 + Math.random() * .8); if (d.kind === 'hand') pt.set(b.x, 4, b.z);
      if (sim.eye) flesh.hurt(pt, 1 - b.hp / b.maxHp, d.kind === 'light' ? 1 : 2);
      const w = { light: 1, finish: 2.1, heavy: 2.4, rift: 2.2, crescent: 2.3, hand: 2.6, exec: 2.4, cross: 2.6, fin: 3 }[d.kind] * (P.weapon === 'blades' ? .8 : P.weapon === 'hammer' ? 1.15 : 1);
      // linked moves draw their own shape, so the ordinary sparks stand down
      if (!linked) { fx.burst(pt, 5 + w * 7, eye ? [...pal, 0xf0e2c0, 0xc81f2d] : pal, { speed: 3.5 + w * 1.7, size: .12 + w * .026, up: 2, g: 10, dx: -sx * 2, dz: -sz * 2, hot: 1.1, life: .55 }); fx.embers(pt, 4 + w * 3.5, od ? 0x8fdcff : 0xffb45a, 1.6 + w * .5); fx.burst(pt, 2 + w * 2, [0x0d0b0f, 0x1c171b], { speed: 4, size: .18, g: 12 }); }
      S.bossF = Math.min(.75, linked ? .3 : .2 + w * .17); if (d.rip && (!d.punish || P.weapon === 'sword')) { audio.play('hitH'); audio.play('eye'); fx.cut(pt, cam, Math.random() * 3, 3.2, 0xffe6a8, .26); C.zoom = Math.max(C.zoom, .4); }
      if (sim.eye) {
        BA.jolt = Math.min(1.6, .45 + w * .35);
        if (!linked && (d.kind === 'light' || d.kind === 'finish' || d.kind === 'heavy')) recoil(pt, sx, sz, big ? 2.8 : 1.5);
      }
      else if (!linked) {
        if (d.kind === 'light') rival().react(.38);
        if (d.kind === 'finish') rival().react(.74);
        if (d.kind === 'heavy') rival().react(1.16);
      }
      if (d.punish) {
        C.zoom = Math.max(C.zoom, .55);
        // A white-gold cross at contact, even when a combo replaces the usual Heavy sparks.
        const size = sv.reduced || S.cue ? 1.25 : 2.15;
        fx.cut(pt, cam, Math.PI / 4, size, 0xffc047, .24);
        fx.cut(pt, cam, -Math.PI / 4, size, 0xfff8df, .29);
        fx.shock(pt, size, 0xffda81, .32, cam.quaternion);
        audio.play('punish', { fix: 1, pan: 0, pr: 2 });
      } else {
        if (!d.soft || !voicedContact) audio.play(big ? 'hitH' : 'hit');
        if (eye) audio.play('eye');
      }
      voicedContact = false;
      const a = Math.random() < .5 ? 1 : -1; kick(-sz * a * .5 + sx, .3 * a, sx * a * .5 + sz, 1.0 + w * 1.6);
      if (big && !linked && !d.punish) { C.zoom = Math.max(C.zoom, Math.min(.6, .2 + w * .13)); fx.shock(pt, .8 + w * .42, od ? 0x8fdcff : 0xffc070, .22, cam.quaternion, 1.1); } break; }
    case 'immune': audio.play('block'); break;
    case 'mark': { ui.mark(d.id, d.lv); if (sim.eye && d.id === 'crack') flesh.split(bossPt(2.6), 1 + d.lv); if (!trial && !sv.seen['m_' + d.id] && !drill) { sv.seen['m_' + d.id] = 1; later(.5, () => ui.say(MARK_SAY[d.id], 2)); } break; }
    case 'markEnd': ui.unmark(d.id); break;
    case 'late': audio.play('wash', { g: .5 }); break;
    case 'bleed': { const k = 1 - b.hp / b.maxHp, pt = bossPt(rand(1.4, 4)); if (sim.eye) flesh.hurt(pt, k); if (d.kind === 'echo') show.echo(pt, od); break; }
    case 'parry': { const y = d.id === 'hand' ? 1.4 : 1.5; const q = V(p.x + sx * .8, y, p.z + sz * .8); fx.burst(q, 20, [...GOLD, 0xffffff], { speed: 9, size: .15, up: 2, g: 9, hot: 1.3, life: .5 }); fx.embers(q, 18, 0xffd080, 3); fx.shock(q, 2.8, 0xffe0a0, .28, cam.quaternion, 1.5); flash(.1, 0xfff0d0); S.plF = .5; C.zoom = .6; kick(sx, .1, sz, -5); audio.play('parry'); audio.duck(.2, .3);
      if (!sim.eye) { rival().react(1.4); clashSparks(q,b); }
      else { BA.jolt = 1.5; recoil(q, sx, sz, 3.2); }
      hint('okp', 'Perfect. <b>Hit now for double damage</b>', 1.6); break; }
    case 'block': { const q = V(p.x + sx * .6, 1.2, p.z + sz * .6); fx.burst(q, 14, [0xd8d8e8, 0xffb347], { speed: 5, size: .12 }); kick(-sx, 0, -sz, 3.5); audio.play('block'); hint('late', `Blocked. Tap ${btn('Parry', 'F')} later, just before it lands`, 2); break; }
    case 'guardBreak': audio.play('hurt'); S.hurt = 1; kick(-sx, -.3, -sz, 8); ui.say('Guard broken', 1); break;
    case 'dodge': audio.play('dodge'); ghost(od ? 0x4aa8ff : 0xff6a30, .26); later(.09, () => ghost(od ? 0x4aa8ff : 0xff5a28, .26)); fx.burst(V(p.x, .15, p.z), 7, [0x6a5f58, 0x8a7a68], { speed: 2.5, size: .14, up: .8, g: 3 }); break;
    case 'perfect': audio.play('perfect'); audio.muffle(true); S.desat = 1; C.zoom = .9; for (let i = 0; i < 3; i++) later(i * .06, () => ghost(0xffc070, .5)); fx.shock(V(p.x, 1, p.z), 3.4, 0xffd9a0, .5, cam.quaternion); hint('pd', 'Perfect dodge. Time slows for him', 1.4); break;
    case 'hurt': { S.hurt = 1; S.plF = 1; const dx = p.x - d.x, dz = p.z - d.z, q = Math.hypot(dx, dz) || 1; kick(dx / q, -.25, dz / q, 9); C.zoom = -.6; fx.burst(V(p.x, 1.1, p.z), 26, CR, { speed: 6, size: .17, dx: dx / q * 4, dz: dz / q * 4 }); feathers(8); audio.play('hurt'); audio.duck(.3, .25); if (navigator.vibrate && !sv.reduced) try { navigator.vibrate(40); } catch (e) {} break; }
    case 'noStamina': if (d.dodge) hint('dodgeSt', 'Let stamina recover before dodging', 2); else hint('res', 'Out of attack stamina. The last part is <b>saved for dodging</b>', 2); ui.st.parentNode.classList.remove('low'); void ui.st.offsetWidth; ui.st.parentNode.classList.add('low'); audio.play('no'); break;
    case 'noSurge': case 'noFlask': audio.play('no'); break;
    case 'pip': audio.play(d.full ? 'full' : 'pip'); if (d.full) hint('od', `Surge is full. ${btn(skills.overdrive, '3')} is ready`, 2.2); else hint('sg', `You have Surge. Try ${btn(skills.rift, '1')}`, 1.8); break;
    case 'drink': audio.play('drink'); break;
    case 'heal': audio.play('heal'); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28; fx.p(p.x + Math.cos(a) * .7, .1 + Math.random(), p.z + Math.sin(a) * .7, 0, 2 + Math.random() * 1.6, 0, .1, i % 2 ? 0xd0383c : 0xffc9a0, .8, { g: 0, hot: 1.4 }); } break;
    case 'ward':
      audio.play('shieldChime');
      fx.shock(V(p.x, 1, p.z), 1.25, ink, .38, cam.quaternion);
      break;
    case 'thrust':
      audio.play('spearThrow');
      fx.cut(V(p.x + sx, 1.25, p.z + sz), cam, .25, 3.8, ink, .19);
      break;
    case 'rush':
      audio.play('bullRush');
      C.zoom = .55;
      for (let i = 0; i < 4; i++) later(i * .045, () => {
        fx.burst(V(p.x, .35, p.z), 8, [ink,hot], { speed: 5, dx: -sx*7, dz: -sz*7, up: 2, size: .17 });
      });
      break;
    case 'rift':
      audio.play('blink');
      fx.cut(V(p.x, 1, p.z), cam, .9, 3.6, ink, .35);
      fx.burst(V(p.x, 1, p.z), 18, [ink,0x081c80], { speed: 5, size: .17 });
      C.zoom = .38;
      break;
    case 'mirror':
    case 'phaseEcho': {
      const clone = n === 'mirror', angle = Math.atan2(b.x-d.x,b.z-d.z);
      fx.slash(d.x, 1.35, d.z, angle, d.heavy ? 1.2 : -.5, -1,
        { size: clone ? 1.45 : .9, c: ink, h: 0x9feaff, life: .17 });
      fx.cut(bossPt(1.65), cam, clone ? -.8 : d.i*.8, clone ? 4 : 2.2, ink, .18);
      if (clone) audio.play('inkSlash');
      break;
    }
    case 'swordLaunch': audio.play('swordFlight'); break;
    case 'swordHit':
    case 'judgment':
      fx.burst(bossPt(1.9), 12, [ink,hot], { speed: 6, size: .16, up: 1 });
      break;
    // Pick the visual before staging so the hit records the same version.
    case 'combo':
      if (!d.move && (!__TEST__ || !window.__fixv)) {
        d.v = nextVariant(d.id, sv.book, vary[d.id] ?? Math.floor(Math.random() * 3));
        vary[d.id] = (d.v + 1) % 3;
      }
      if (d.move) show.sweep(); else show.press(d);
      PA.begin(d); trail.set(chipA.set(sim.kit.ink), chipB.set(d.q === 2 ? 0xffffff : sim.kit.hot)); if (d.tier > 1 || d.q > 1) ghost(sim.kit.ink, .2); if (d.q) audio.play('charged'); break;
    case 'comboHit': {
      const key = keyOf(d.id, d.v);
      ui.link(d.move?.name || NAMES[key] || COMBOS[d.id], d.move?.effect || EFFECT[d.to],
        (d.q ? 'q' + d.q : '') + (sv.book[key] ? '' : ' new'));
      if (d.move) {
        found(key, d.q);
        audio.surge(d.move.name, d.beat);
        kick(sx, -.5, sz, P.weapon === 'hammer' ? 9 : 4);
      } else {
        show.hit(d);
        // Keep the original weapon-only variant rotation outside Surge counts.
        if (!run && !trial && !sv.book[key]) { sv.book[key] = 1; save(); }
      }
      voicedContact = true;
      PA.glow = d.tier > 1 ? 1 : .6;
      break;
    }
    case 'finStart':
      ui.link(d.name, d.effect, 'fin' + (sv.book[d.key] ? '' : ' new'));
      found(d.key, d.q);
      audio.surge(d.name);
      PA.finish(sim.aspect, d.duration);
      break;
    case 'finHit':
      audio.play(sim.aspect === 'warden' ? 'swordFlight' : sim.aspect === 'breaker' ? 'slam' : 'inkSlash');
      kick(0, -1, 0, d.last ? 10 : 2);
      PA.glow = 1;
      break;
    case 'riftCut': {
      if (sim.aspect === 'warden') break;
      audio.play(sim.aspect === 'breaker' ? 'thud' : 'riftCut');
      if (d.lk) break;
      const q = bossPt(sim.eye ? 3.3 : 1.6);
      if (sim.aspect === 'breaker') fx.burst(q, 16, [ink, hot], { speed: 6, up: 2, size: .16 });
      else for (const a of [.75, -.75]) fx.cut(q, cam, a, 5.2, ink, .34);
      break;
    }
    case 'lance': audio.play('spearThrow'); break;
    case 'quake':
      audio.play('fissure');
      kick(0, -1, 0, 8);
      fx.shock(V(p.x + sx, .07, p.z + sz), 3, ink, .36);
      break;
    case 'sigil': audio.play('portalHum'); break;
    case 'volley':
      audio.play('portalVolley');
      fx.embers(V(d.x,d.y,d.z), 4, ink, .6);
      break;
    case 'overdrive':
      hint('fin_' + sim.aspect, `<b>${skills.overdrive}</b> · ${skills.rift} → Heavy for <b>${sim.kit.fin.name}</b>`, 2.2);
      audio.play({ warden: 'swordChoir', breaker: 'molten', weaver: 'timeShift' }[sim.aspect]);
      audio.duck(.1, .35);
      flash(.4, hot);
      C.zoom = 1.4;
      fx.shock(V(p.x, .07, p.z), 8, ink, .55);
      fx.shock(V(p.x, 1.2, p.z), 4, hot, .4, cam.quaternion);
      fx.burst(V(p.x, 1, p.z), 50, [ink, hot], { speed: 9, size: .2, up: 4, hot: 1.6 });
      kick(0, 1, 0, 6);
      if (od) P.bladeM.emissiveMap = P.crackB;
      break;
    case 'counterBurst':
    case 'tremor': {
      const radiant = n === 'counterBurst';
      const q = radiant ? V(p.x, 1, p.z) : V(p.x, .08, p.z);
      fx.shock(q, radiant ? 4 : 5.5, ink, .36, radiant ? cam.quaternion : null);
      fx.burst(q, 18, [ink, hot], { speed: 7, size: .16, up: radiant ? 1 : 4, hot: 1.8 });
      audio.say(radiant ? 'aegis' : 'sunder', { rate: .77, g: .55 });
      break;
    }
    case 'odEnd': P.bladeM.emissiveMap = P.crack; break;
    case 'step': audio.play('step'); break;
    // boss
    case 'tell': S.cue = d.parry ? 'w' : 'r'; S.cueD = S.cueT = d.dur; S.cueH = d.id === 'hand'; ui.cue(d.parry); audio.play(d.parry ? 'chimeLow' : 'drum'); if (d.id === 'gaze') audio.play('spin'); hint(d.parry ? 'tw' : 'tr', d.parry ? `<span class="w">White eye.</span> Tap ${btn('Parry', 'F')} as it lands` : `<span class="r">Red eye.</span> ${btn('Dodge', 'Space')} out of the way`, 1.9); break;
    case 'glint': S.star = 1; S.starH = !!d.hand; audio.play('chime'); { const a = angDiff(Math.atan2(d.x - cam.position.x, d.z - cam.position.z), C.yaw), lim = Math.atan(Math.tan(cam.fov / 114.6) * cam.aspect) * .9; if (d.hand && Math.abs(a) > lim) ui.warn(a > 0 ? -1 : 1, .32); } break;
    case 'guardSpark': {
      const q = blade.tell.getWorldPosition(tmp2);
      fx.burst(q, 7, [0xffdf98,0xffffff], {speed:2.4,size:.078,life:.22,hot:2});
      fx.cut(q,cam,.67,.46,0xffeac0,.18);
      break;
    }
    case 'mist': {
      const dx=Math.sin(b.yaw), dz=Math.cos(b.yaw);
      for (const y of [.42,1.34,2.25]) {
        show.M.gush('ink',V(b.x,y,b.z),7,V(-dx,.7,-dz),1.6,3,.49,.19,.25,0x182438,{st:1.2,box:.35});
      }
      mistWake(b.x,b.z,-dx,-dz);
      if (d.from) {
        // Trace the actual displacement, including a curved Mist-Step exit.
        for(let i=1;i<9;i++) {
          const u=i/9;
          show.M.puff('smoke',lerp(d.from.x,b.x,u),.13,lerp(d.from.z,b.z,u),
            -dx*3,.36,-dz*3,.34,.65,.29,0x849dad,{a:.61,st:2});
        }
      }
      break;
    }
    case 'deflect': {
      audio.play('deflect');
      const q=V(b.x+1.12*Math.sin(b.yaw),1.96,b.z+1.12*Math.cos(b.yaw));
      clashSparks(q,b);
      fx.shock(q,1.35,0xffdc88,.18,cam.quaternion);
      break;
    }
    case 'skid':
      mistWake(b.x,b.z,Math.sin(b.yaw),Math.cos(b.yaw));
      fx.shock(V(b.x,.05,b.z),1.35,0x83c9db,.34);
      fx.burst(V(b.x,.1,b.z),13,0xb1e8ed,{speed:2,up:1,life:.3,size:.09,
        dx:3*Math.sin(b.yaw),dz:3*Math.cos(b.yaw)});
      break;
    case 'stingImpact': {
      audio.quarryCue(d.id,true);
      const land = d.id==='crusher' || d.id==='quarry';
      const point = d.zone || b;
      const q = V(point.x,.11,point.z);
      fx.burst(q,land ? 36 : 12,[0xffb01a,0xffeac2,0x754a20],
        {speed:land ? 7 : 4,size:land ? .19 : .1,g:14,up:land ? 4 : 2,life:.43});
      if (land) {
        kick(0,-1,0,11);
        fx.shock(q,d.zone.r*1.6,0xe5ad60,.37);
        fx.scar(point.x,point.z,d.zone.r*.82);
      }
      break;
    }
    case 'steel': {
      const moon = d.id === 'plunge', landing = moon || d.id === 'vault';
      const color = b.phase === 2 ? 0xff224c : 0x58edf1;
      audio.play('odachi');
      if (landing || d.id==='cleave' || d.id==='draw' || d.id==='thrust')
        mistWake(b.x,b.z,-Math.sin(b.yaw),-Math.cos(b.yaw));
      fx.burst(V(b.x,.12,b.z),landing?48:16,[color,0xefffff],
        {speed:landing?7:3,up:2.5,g:17,size:.115,life:.38,hot:1.7});
      if (landing) {
        const {x,z} = b.act.zone;
        kick(0,-1,0,moon?11:7);
        audio.play('slam');
        fx.shock(V(x,.06,z),moon?6.7:4.6,color,.54,null,2.2);
        fx.shock(V(x,.08,z),moon?5.4:3.8,0xf5ffff,.42,null,2.6);
        fx.scar(x,z,moon?2.7:1.75);
      }
      break;
    }
    case 'exposed':
      if (sim.sting && b.act.pinned) ui.say('Stinger pinned · <b>Heavy</b>',1.45);
      audio.play('charged');
      fx.shock(V(b.x,.1,b.z),3.5,0xffda81,.34);
      break;
    case 'sweepGo': audio.play('bossSwing'); break;
    case 'slam': { audio.play('slam'); const q = V(d.x, .1, d.z); kick(0, -1, 0, 13); C.zoom = -.5; fx.shock(V(d.x, .07, d.z), 4.6, 0xffd0b0, .4); fx.burst(q, 24, [0x4a403c, 0x6e6258, 0xc81f2d, 0xf0e2c0], { speed: 8, size: .24, up: 6, g: 16 }); fx.scar(d.x, d.z, 2.4); hint('eye', 'He is stuck. <b>Hit the eye</b>', 1.8); break; }
    case 'daze': hint('eye2', 'He is dazed. <b>Hit the eye</b>', 1.6); break;
    case 'zone': fx.zone(d.z, d.warn, d.follow); if (d.kind !== 'slam') audio.play('mark'); break;
    case 'burst': if (d.kind === 'erupt') { audio.play('erupt'); kick(0, 1, 0, 3); } else { fx.bolt(d.x, d.z, cam); audio.play('bolt'); flash(.1, 0xff8070); fx.scar(d.x, d.z, 1.2); kick(Math.random() - .5, .5, 0, 3); } break;
    case 'ring': fx.ring(d); audio.play('ring'); kick(0, 0, 0, 2); hint('rg', `${btn('Dodge', 'Space')} through each ring`, 1.6); break;
    case 'handGo': audio.play('handGo'); break;
    case 'handStuck': audio.play('block'); fx.burst(V(d.x, .3, d.z), 14, CR, { speed: 5 }); fx.scar(d.x, d.z, 1); break;
    case 'handBack': fx.burst(V(b.x, 4.2, b.z), 40, [...GOLD, ...CR], { speed: 8, size: .22, hot: 1.3 }); fx.shock(V(b.x, 4.2, b.z), 4, 0xffd080, .35, cam.quaternion); kick(sx, .4, sz, 8); break;
    case 'clear': $('#clash').classList.remove('on'); fx.clear(); S.cue = null; ui.cueE.className = ''; break;
    case 'stagger': audio.play('stagger'); audio.duck(.2, .4); flash(.12, 0xb890ff); C.zoom = .8; fx.burst(V(b.x, 3, b.z), 36, [0xa875ff, 0x7a3ae0, 0xe0c8ff, 0xffb347], { speed: 9, size: .26, up: 3, hot: 1.4 }); fx.shock(V(b.x, .08, b.z), 9, 0x9a5cff, .6); hint('stg', 'He is <b>staggered</b>. Hit him with everything', 2.2); break;
    case 'staggerEnd': audio.play('drum'); break;
    case 'resume': audio.play('pip'); break;
    case 'flip': S.cue = 'r'; S.cueD = d.dur + .12; S.cueT = d.dur; S.cueH = false; ui.cue(false); audio.play('flip'); fx.burst(headW, 26, [0xff2a30, 0xffffff], { speed: 6, size: .2, g: 3, hot: 1.6 }); hint('lie', '<span class="r">He lied.</span> White turned red, so dodge', 1.6); break;
    case 'style': audio.heat = d.l; ui.style(d.l, d.up); if (d.up) audio.play('style', d.l); break;
    case 'exec': show.sweep(); audio.play('rift'); audio.duck(.35, .8); ghost(0xffa040, .4); later(.08, () => ghost(0xffa040, .4)); fx.shock(V(p.x, .07, p.z), 5, 0xffa040, .4); fx.burst(V(p.x, .4, p.z), 24, GOLD, { speed: 7, size: .18, up: 3 }); ui.hint.classList.remove('on'); $('#brk').classList.remove('on'); break;
    case 'execCut': { audio.play('hitH'); audio.play('eye'); const q = headW.clone(); fx.cut(q, cam, [.7, -.7, .05][d.n] + Math.random() * .2, 3.6, 0xffe0a0, .3); fx.burst(q, 11, [...pal, 0xf0e2c0], { speed: 7, size: .16, hot: 1.1, life: .5 }); S.bossF = .35; BA.jolt = 1.5; kick(d.n % 2 ? 1 : -1, .3, 0, 6); break; }
    case 'execEnd': {
      if (sim.eye) shatter(headW, -sx, -sz, true);
      audio.play('slam'); audio.play('final'); const q = headW.clone(); flash(.08, 0xfff0d0); fx.shock(V(q.x, .08, q.z), 8, 0xffb050, .5, null, 1.1); fx.burst(q, 34, [...GOLD, 0xffffff, 0xc81f2d, 0x0d0b0f], { speed: 12, size: .28, up: 4, hot: 1.5 }); fx.scar(q.x, q.z, 2.6); kick(0, -1, 0, 15); C.zoom = .8; break; }
    case 'clash': audio.play('clang'); audio.duck(.3, .6); $('#clash').classList.add('on'); ui.hint.classList.remove('on'); break;
    case 'clashTap': { audio.play('grind'); const q = V((p.x + b.x) / 2, 2.1, (p.z + b.z) / 2); fx.embers(q, 7, 0xffc070, 3); fx.burst(q, 5, GOLD, { speed: 6, size: .1, hot: 1.6 }); kick(Math.random() - .5, Math.random() - .5, 0, 2.4); S.plF = .25; break; }
    case 'clashEnd': $('#clash').classList.remove('on'); audio.play(d.win ? 'parry' : 'clang'); if (d.win) { flash(.12, 0xfff0d0); ui.say('<b>Overpowered him</b>', 1.4); fx.shock(V(p.x, 1.4, p.z), 6, 0xffe0a0, .4, cam.quaternion, 2.2); } break;
    case 'clashHit': audio.play('slam'); kick(0, -1, 0, 8); { const q = V(b.x + Math.sin(b.yaw) * 4, .1, b.z + Math.cos(b.yaw) * 4); fx.shock(q, 3.4, 0xffd0b0, .35); fx.burst(q, 22, CR, { speed: 7, up: 4, g: 14 }); fx.scar(q.x, q.z, 1.8); } break;
    case 'beamGo': audio.play('beam'); flash(.2, 0xff5040); break;
    case 'leapUp': audio.play('bossSwing'); fx.shock(V(b.x, .07, b.z), 6, 0xffd0b0, .4); fx.burst(V(b.x, .2, b.z), 34, [0x4a403c, 0x6e6258, 0xc81f2d], { speed: 8, size: .24, up: 5, g: 14 }); kick(0, 1, 0, 6); break;
    case 'leapLand': audio.play('slam'); audio.play('boom'); kick(0, -1, 0, 17); C.zoom = -.8; fx.shock(V(d.x, .07, d.z), 7, 0xffd0b0, .45); fx.burst(V(d.x, .1, d.z), 64, [0x4a403c, 0x6e6258, 0xc81f2d, 0xf0e2c0], { speed: 11, size: .3, up: 7, g: 17 }); fx.scar(d.x, d.z, 3.4); hint('eye', 'He is stuck. <b>Hit the eye</b>', 1.8); break;
    case 'drill': p.hp = p.maxHp; p.flasks = PD.flasks; ui.drill(drillName(), d.streak); if (d.streak && d.streak % 5 === 0) ui.say(`<b>${d.streak} in a row</b>`, 1.2); break;
    case 'phase': audio.play('skyShock'); $('#clash').classList.remove('on'); audio.play('roar'); kick(0, .5, 0, 9); flash(.3, 0xff4030); fx.shock(V(b.x, .08, b.z), 14, 0xff3a30, .7); fx.burst(V(b.x, 4, b.z), 60, CR, { speed: 11, size: .28, up: 3 }); flesh.burst(5); flesh.eye(d.n); if (d.n === 1) { audio.level = 1; ui.say('Now his right arm hunts too', 2); } if (d.n === 2) { audio.duck(.05, 2.2); later(.9, () => { audio.play('tear'); tearT = 0; U.origin.value.set(b.x, 0, b.z); }); } break;
    case 'phaseGo': audio.play('drum'); if (d.n === 2) { audio.level = 2; kick(0, 1, 0, 6); } break;
    case 'finishReady': if (sim.eye) { flesh.burst(6); flesh.eye(3); } audio.play('stagger'); audio.muffle(true); flash(.4, 0xffe0b0); $('#fin').classList.add('on'); $('#fin').querySelector('span').textContent = keys ? 'END IT  [ Click ]' : 'END IT'; break;
    case 'finisher': finisher(); break;
    case 'death': death(d.id); break;
  }
}
const feathers = n => { const p = sim.p; for (let i = 0; i < n; i++) fx.p(p.x + (Math.random() - .5), 1.4, p.z + (Math.random() - .5), (Math.random() - .5) * 4, 1 + Math.random() * 3, (Math.random() - .5) * 4, .16, i % 2 ? 0x8a1822 : 0xb52a30, 1.4, { g: 2.2, drag: 2.4 }); };
const Q = []; const later = (t, f) => Q.push({ t, f });
let tearT = -1, mode = 'load', paused = false, T = 0, cine = null, acc = 0;

// ---------- cinematics ----------
const play = (dur, f, end) => { cine = { t: 0, dur, f, end, fired: {} }; }; const once = (k, at, f) => { if (cine && cine.t >= at && !cine.fired[k]) { cine.fired[k] = 1; f(); } };
const shot = (px, py, pz, lx, ly, lz, fov, roll) => { C.cine = { pos: V(px, py, pz), look: V(lx, ly, lz), fov, roll }; };
function resetWorld() {
  // Allocate the alternate diorama only once. The light rig and all
  // player effects stay shared, the inactive arena never draws.
  if (sim.duel && !court) {
    court = makeCourt(W, scene);
    blade = makeBlade(B.star.material.map, fx);
    court.root.add(blade.root);
  }
  if (sim.sting && !quarry) {
    quarry = makeQuarry(W,scene);
    marrow = makeMarrow(B.star.material.map);
    quarry.root.add(marrow.root);
  }
  if (quarry) {
    quarry.root.visible = sim.sting;
    marrow.reset();
  }
  hall.visible = fx.dust.visible = sim.eye;
  if (court) {
    court.root.visible = sim.duel;
    court.blood.value = 0;
    blade.reset();
  }
  W.key.color.set(0xffeeda);
  W.wide = 0;
  P.fold = 0;
  PA.glow = PA.py = 0;
  PA.capeWind = 0;
  B.glow.material.opacity = B.ring.material.opacity = 0;
  W.dive = false;
  audio.reset(sim.duel,sim.sting);
  fx.reset();
  C.punch = 0;
  C.snap = true;
  C.yaw = Math.PI;
  C.side = sim.sting ? 2.85 : sim.duel ? 3.15 : .95;
  stage.classList.toggle('duel',sim.duel);
  stage.classList.toggle('sting',sim.sting);
  S.cueH = S.starH = S.muf = false;
  S.lookY = S.xs = S.slow = 0;
  U.storm.value = 0;
  U.eyeMask.value.setScalar(0);
  U.origin.value.setScalar(0);
  if (sun.on) setSun(false);
  if (sim.sting) $('#bname b').textContent = 'The Marrow Sting · ' + molts[0];
  else if (sim.duel) $('#bname b').textContent = 'The Veiled Blade · ' + stances[0];
  else $('#bname b').textContent = BOSS.name;
  PA.drop();
  BA.legT = BA.lg = BA.jolt = 0;
  BA.pp.setScalar(0); BA.pv.setScalar(0);
  S.beam = S.perf = 0;
  S.brk = false;
  warden?.clear(); flesh?.reset(); ui.noMarks(); voicedContact=false; B.headIn.quaternion.identity(); U.reveal.value = 0; U.paper.value = 0; tearT = -1; W.force = false; W.skyM.uniforms.uDim.value = .36; W.shaftM.uniforms.c.value.setRGB(.1, .092, .083); W.hole.material.color.set(0xd8cbb0); W.dark = 0; Q.length = 0; for (const m of [...B.mats]) m.userData.u.uDis.value = 0; B.sev.visible = B.eye.visible = true; B.root.visible = true; BA.over = BA.hlOver = PA.over = null; BA.snap(); P.root.scale.setScalar(1); P.root.position.y = 0; P.bladeM.emissiveMap = P.crack; show && show.clear(); skillFx(sim, false); S.dimT = S.dimV = 0; fx.comet(headW, headW, 0, 0); for (let i = 0; i < 5; i++) fx.twinkle(i, headW, 0); fx.beam(headW, 0, 0, 0, 0); audio.heat = 0; ui.style(0); $('#clash').classList.remove('on'); $('#brk').classList.remove('on'); P.J.head.visible = true; Object.assign(S, { flash: 0, hurt: 0, desat: 0, cue: null, star: 0, inv: 0, bossF: 0, plF: 0 }); C.kick.set(0, 0, 0); C.kv.set(0, 0, 0); C.zoom = 0; for (const g of ghosts) { g.t = 0; g.root.visible = false; } fx.clear(); ui.bigOff(); ui.hush(); $('#fin').classList.remove('on'); audio.muffle(false); ui.resetBars(); }
function wings(on) { PA.size = on ? 1 : 0; P.cape.visible = !on; P.capeM.userData.u.uDis.value = 0; P.setWeapon(sv.weapon); P.setPower(stageOf(sv.lvl), sv.look); P.halo.visible = on && P.stage >= 2; P.bladeM.emissiveIntensity = on ? P.glow : 0; P.visor.material.color.set(on ? sim.kit.ink : 0x6a4a28); }
function drillName() {
  if (!drill) return '';
  return drill.string ? stringName(drill.string) : encounter(sv.selectedBoss).moves[drill.id].name;
}
function backToFight() {
  paused = false;
  drill = null;
  fight(true);
}
function startTrial(aspect) {
  drill = null;
  trial = new CombatTrial(sim, ui, aspect || sv.selectedAspect, !!aspect);
  ui.trialStart(trial.short, () => endTrial('skip'));
  fight(true);
  trial.stage();
}
function endTrial(result) {
  const { short, aspect } = trial;
  trial = null;
  paused = false;
  ui.trialEnd();
  audio.stop(.2);
  if (result === 'complete' && !short) {
    sv.tutorialDone = true;
    save();
  }
  title();
  ui.update(0, sim);
  ui.combatCues(sim, false);
  if (result === 'skip') return;
  const timeout = result === 'timeout';
  ui.trialCard(timeout, timeout ? () => startTrial(aspect) : () => fight(true), home);
}
function startSim() {
  sim.stats = { boss: trial ? BOSS.id : run?.boss.id ?? sv.selectedBoss,
    aspect: trial?.aspect ?? run?.aspect ?? sv.selectedAspect, grace: drill || trial ? 0 : run?.grace ?? reduction(sv),
    str: sv.str, vit: sv.vit, foc: sv.foc, weapon: run?.weapon ?? sv.weapon, tier: run || drill || trial ? 0 : sv.tier };
  sim.practice = trial?.practice ?? drill;
  ui.drill(drillName(), 0); ui.drillReturn(drill?.targeted ? backToFight : null); sim.reset();
  run?.enter(sim);
  runHud.innerHTML = run ? `<span></span><br>${icons(run)}` : '';
  ui.setSkills(sim.aspect);
  trail.clear();
  trail.set(chipA.set(sim.kit.ink), chipB.set(sim.kit.hot));
  $('#pips').dataset.aspect = sim.kit.name;
  $('#pips').dataset.tier = run || drill || trial ? '' : ' · ' + sim.tier.name;
  $('#pips').style.setProperty('--ink', sim.kit.accent);
  acc = 0;
  waitForCenter = false;
  releasePointers();
  for (const k in held) held[k] = false;
  for (const k in kd) kd[k] = 0;
  inp.mx = inp.mz = 0;
  inp.press = {};
}
function hudOn(v) { $('#hud').classList.toggle('off', !v); }
function begin() { drill = null; fight(false, true, !sv.tries); }
function go() { cine = null; C.cine = null; C.snap = true; any = null; $('#skip').classList.add('off'); ui.hush(); mode = 'fight'; hudOn(true); ui.fillK = null; ui.bossE.style.opacity = 1; sim.running = true; PA.over = BA.over = null; sim.b.gap = 1.0; C.side = sim.sting ? 2.85 : sim.duel ? 3.15 : .95; if (sim.eye) $('#bname b').textContent = sv.tier && !run && !drill && !trial ? `The Hollow Eye, ${TIERS[sv.tier].name}` : BOSS.name; if (run) return; if (drill?.string) { ui.say('Parry white · Dodge red', 2); return; } if (drill) { ui.say(`<b>${encounter(sv.selectedBoss).moves[drill.id].name}</b> &nbsp;${encounter(sv.selectedBoss).moves[drill.id].tip}`, 4); return; } if (!coarse) hint('mv', 'WASD to move. Click to attack', 3); else hint('mv', 'Slide your left thumb to move', 2.6); }
const spread = (H, h, L, R, t) => { const j = Math.sin(t * 45) * .05; H.set(-.3 + j, 8.6, -.7); h.set(3.5, 7.7 + j, .7); L.set(-.3, 0, 0); R.set(-.5, 0, j * 2); return { kH: 6, kh: 6, spin: 18 }; };
const spreadS = G => G.set(-3.5, 7.7, .7);
function intro() {
  mode = 'intro'; startSim(); resetWorld(); wings(false); hudOn(false); audio.ambient(.9); $('#skip').classList.remove('off'); S.black = 1; S.blackTo = 0; const p = sim.p; const skip = () => { if (cine && cine.t > .5) { wings(true); p.x = 0; p.z = 6.2; p.yaw = Math.PI; resetWorld(); wings(true); audio.ambient(.25); audio.play('ignite'); audio.start(0); flash(.6, 0xffc070); go(); } }; any = skip;
  play(13.1, (t) => {
    if (t < 3.6) { p.x = -4.3; p.z = -1.6; p.yaw = 2.5; P.root.scale.setScalar(.62); PA.over = 'still'; W.skyM.uniforms.uDim.value = lerp(.95, .8, t / 3.6); W.wide = 1; const k = ease(t / 3.8); shot(-1.4 - .1 * k, 1.15, lerp(13.6, 12.2, k), -1.3, 4.35, -2, 40); }
    else if (t < 6.9) { W.wide = 0; W.skyM.uniforms.uDim.value = .5; const k = (t - 3.6) / 3.3; shot(-1.0, 6.9, lerp(2.6, 1.1, ease(k)), headW.x + .05, headW.y - .5, headW.z, 50); once('a', 3.7, () => { audio.play('drum'); ui.talk('eye', 'THE HOLLOW EYE', 'So small.', .06); }); once('b', 5.0, () => { audio.play('drum'); kick(0, 0, 1, 3); ui.talk('eye', 'THE HOLLOW EYE', 'THE LAST ONES LOOKED AWAY.', .04); }); }
    else if (t < 8.4) { p.x = 0; p.z = 6.2; p.yaw = Math.PI; P.root.scale.setScalar(1); shot(.75, 1.35, 3.7 + (t - 6.9) * .1, -.12, 1.42, 6.2, 36); once('c', 6.95, () => ui.talk('hunter', 'HUNTER', 'I won\u2019t.', .07)); }
    else if (t < 10.7) { once('d', 8.4, () => { ui.hush(); audio.play('roar'); BA.over = spread; BA.hlOver = spreadS; hudOn(true); ui.fillK = 0; ui.bossE.style.opacity = 1; $('#tl').style.opacity = $('#btns').style.opacity = $('#stick').style.opacity = $('#pause').style.opacity = 0; }); const k = (t - 8.4) / 2.3; ui.fillK = clamp((k - .08) / .8); shot(2.1, .7, lerp(8.4, 7.4, k), .1, lerp(4.2, 5.6, ease(k)), -2, 62); once('e', 10.45, () => { audio.play('stagger'); fx.burst(V(0, 5, -1), 80, [...CR, 0xf0e2c0], { speed: 11, size: .3, up: 2 }); kick(0, .6, 0, 8); flash(.25, 0xff6050); }); }
    else { once('f', 10.7, () => { hudOn(false); BA.over = BA.hlOver = null; audio.ambient(0, .08); PA.over = 'still'; }); const k = clamp((t - 10.9) / 1.15); shot(lerp(-1.5, -1.9, k), lerp(1.0, 1.15, k), lerp(8.3, 8.9, k), 0, 1.35, 6.2, lerp(42, 50, k)); once('g', 10.95, () => audio.play('burn')); P.capeM.userData.u.uDis.value = k * 1.05; PA.capeWind = k * .7; if (k > 0 && k < 1 && Math.random() < .8) fx.embers(V((Math.random() - .5) * .5, lerp(.3, 1.6, k), 6.45), 2, 0xffa040, .7); P.bladeM.emissiveIntensity = inC(k) * 1.2; P.halo.visible = false;
      once('h', 12.05, () => { P.cape.visible = false; PA.capeWind = 0; PA.over = 'burst'; PA.overK = 26; PA.sp = 0; audio.play('ignite'); audio.start(0); audio.ambient(.2, .1); flash(.7, 0xffc070); P.bladeM.emissiveIntensity = P.glow; P.visor.material.color.set(P.eye); P.halo.visible = P.stage >= 2; fx.shock(V(0, .07, 6.2), 9, 0xffa040, .6); fx.shock(V(0, 1.3, 6.2), 5, 0xffe0b0, .4, cam.quaternion); fx.burst(V(0, 1.2, 6.2), 90, GOLD, { speed: 10, size: .2, up: 4, hot: 1.6 }); fx.embers(V(0, 1.2, 6.2), 60, 0xffb050, 4); kick(0, .4, 1, 12); feathers(16); }); if (t >= 12.05) { PA.size = outBack((t - 12.05) / .22); const q = t - 12.05; shot(-1.9 - q * .25, 1.2, 8.9 + q * 1.4, 0, 1.6 + q * .7, 6.2 - q * 3, 52 + q * 6); } }
  }, () => { for (const s of ['#tl', '#btns', '#stick', '#pause']) $(s).style.opacity = ''; wings(true); go(); });
}
function wardenIntro(firstTitle) {
  mode = 'wardenIntro';
  PA.snapToRest(sim.p);
  hudOn(false);
  $('#skip').classList.remove('off');
  const title = $('#big');
  title.className = 'wardenTitle';
  title.textContent = 'THE HOLLOW EYE';
  audio.play('stoneWake');
  BA.over = (head, hand, lean, tilt) => {
    const rise = ease((cine.t - .12) / .53);
    head.set(-.65, 6.1 + 1.65 * rise, 1.25 - rise);
    hand.set(2.25 - .65 * rise, 2.4 - 1.4 * rise, .2);
    lean.x = .39 - .35 * rise;
    tilt.x = .68 - .36 * rise;
    return { kH: 19, kh: 15, spin: 1.3 + 13 * rise * (1 - ease((cine.t - .62) / .5)) };
  };
  play(1.65, t => {
    title.style.opacity = ease((t - .48) / .17) * (1 - ease((t - 1.18) / .28));
    flesh.settle(t);
    once('eye', .49, () => audio.play('eyeHorn'));
  }, () => {
    ui.bigOff();
    title.style.opacity = '';
    flesh.settle(1);
    P.root.position.y = 0;
    B.ballM.color.set(0xe8e0d8);
    B.spM.color.copy(B.ballM.color);
    B.star.material.color.set(0xffffff);
    B.star.material.opacity = B.glow.material.opacity = 0;
    BA.snap();
    S.black = 0;
    audio.reset(false);
    audio.ambient(.2);
    audio.start(0);
    go();
    // Preserve the original first-play prologue's opening gap.
    if (!firstTitle) sim.b.gap = .7;
  });
}
function wakeFlare(t) {
  const lit = ease((t - .39) / .14);
  const flare = lit * (1 - ease((t - .53) / .42)) * (sv.reduced ? .36 : 1);
  B.ballM.color.set(0xe8e0d8).multiplyScalar(.04 + .96 * lit + flare);
  B.spM.color.copy(B.ballM.color);
  B.star.material.color.setRGB(2, 1.16, .42);
  B.star.material.opacity = flare;
  B.star.scale.set(10 * flare, 3 * flare, 1);
  B.glow.material.color.setRGB(2.6, .055, .014);
  B.glow.material.opacity = .08 * lit + flare;
  B.glow.scale.setScalar(4.4 + 4 * flare);
  W.evil.intensity = 7 * lit + 42 * flare;
}
function bladeIntro() {
  mode = 'bladeIntro';
  PA.snapToRest(sim.p);
  hudOn(false);
  $('#skip').classList.remove('off');
  const title = $('#big');
  title.className = 'bladeTitle';
  title.textContent = 'THE VEILED BLADE';
  play(1.65, t => {
    title.style.opacity = ease((t - .45) / .18) * (1 - ease((t - 1.12) / .32));
    once('steel', .43, () => {
      audio.play('unsheathe');
      fx.burst(blade.tell.getWorldPosition(tmp2), 12, [0xf4ffff,0x91e5e8],
        { speed:3, up:1, size:.064, life:.24, hot:1.7 });
    });
  }, endBladeIntro);
}
function endBladeIntro() {
  ui.bigOff();
  $('#big').style.opacity = '';
  blade.reset();
  S.black = 0;
  audio.reset(true);
  audio.ambient(.2);
  audio.start(0);
  go();
  sim.b.gap = .7;
}
function stingIntro() {
  mode = 'stingIntro';
  PA.snapToRest(sim.p);
  hudOn(false);
  $('#skip').classList.remove('off');
  const title = $('#big'), b = sim.b;
  title.className = 'stingTitle';
  title.textContent = 'THE MARROW STING';
  audio.play('chitinWake');
  play(1.65, t => {
    title.style.opacity = ease((t-.48)/.18)*(1-ease((t-1.18)/.28));
    once('dust', .19, () => {
      for (const side of [-1,1]) {
        fx.burst(V(b.x+side*1.34,.13,b.z+.83),32,[0x9f6938,0x654331,0xefad45],
          { speed:3.8, up:1.7, size:.29, g:9, life:.67 });
      }
    });
    once('crusher', .64, () => audio.play('chitinSnap'));
    once('shear', .77, () => audio.play('chitinSnap'));
    once('barb', .82, () => audio.play('barbWhip'));
  }, () => {
    ui.bigOff();
    title.style.opacity = '';
    marrow.reset();
    fx.reset();
    S.black = 0;
    audio.reset(false,true);
    audio.ambient(.2);
    audio.start(0);
    go();
    sim.b.gap = .7;
  });
}
function fight(instant, showIntro = false, firstTitle = false) { vary = {}; audio.weapon = sv.weapon || 'sword'; audio.row = 0; ui.screen(''); mode = 'ready'; startSim(); resetWorld(); wings(true); for (const s of ['#tl', '#btns', '#stick', '#pause']) $(s).style.opacity = ''; hudOn(true); audio.ambient(.2); S.black = 1; S.blackTo = 0; any = null; C.cine = null; C.snap = true;
  if (showIntro && !instant && !drill) return sim.sting ? stingIntro() : sim.duel ? bladeIntro() : wardenIntro(firstTitle);
  audio.start(0); PA.over = 'burst'; PA.overK = 20; PA.sp = 0;
  if (instant || !sim.duel) {
    S.black = 0;
    C.yaw = sim.toBoss();
    PA.snapToRest(sim.p);
    go();
    sim.b.gap = sim.b.readyUntil ? 0 : .7;
    if (run) {
      ui.bigText(`ROUND ${run.round} / 3`,'quick');
      later(sim.b.readyUntil ? 1 : .7, () => ui.bigOff());
    }
    return;
  }
  play(1.05, t => { ui.fillK = clamp(t / .7); BA.over = spread; BA.hlOver = spreadS; C.side = sim.sting ? 2.85 : sim.duel ? 3.15 : .95; once('r', .05, () => audio.play('ignite')); once('s', .1, () => { fx.shock(V(0, .07, 6.2), 7, 0xffa040, .5); fx.burst(V(0, 1.2, 6.2), 50, GOLD, { speed: 8, size: .18, up: 3, hot: 1.5 }); }); }, () => { BA.hlOver = null; go(); sim.b.gap = .7; }); }
function death(id) {
  if (sim.grace) { graceLoss(sv); save(); }
  mode = 'death'; audio.play('dead'); audio.stop(.35); audio.muffle(true); $('#hud').classList.add('dim'); S.cue = null; feathers(40); for (let i = 0; i < 3; i++) later(i * .15, () => feathers(12)); const p = sim.p, y = sim.toBoss(), a0 = cam.position.clone(); const a = encounter(sim.boss).moves[id];
  play(2.1, t => { S.desat = Math.min(1, t * 1.5); PA.size = 1 - ease((t - .2) / .9); const k = ease(t / 2.1); shot(lerp(a0.x, p.x + Math.sin(y) * -3 + Math.cos(y) * 1.8, k), lerp(a0.y, .8, k), lerp(a0.z, p.z - Math.cos(y) * 3 - Math.sin(y) * 1.8, k), lerp(sim.b.x, p.x + Math.sin(y), .35 + .4 * k), lerp(3.6, 1.8, k), lerp(sim.b.z, p.z + Math.cos(y), .35 + .4 * k), 58); once('x', .35, () => ui.bigText('YOU FELL', 'red quick')); }, () => { ui.bigOff(); finish(false, `${a.name}: ${a.tip}.`); });
}
function setSun(on) { if (on) { sun.scene.add(P.root); P.swap = []; P.root.traverse(o => { if (o.isMesh && o.material !== P.bladeM && !(o.parent && o.parent === P.tip)) { P.swap.push([o, o.material]); o.material = o.isInstancedMesh ? sun.vioW : sun.vio; if (o.isInstancedMesh) { o.userData.ic = o.instanceColor; o.instanceColor = null; } } }); } else if (P.swap) { for (const [o, m] of P.swap) { o.material = m; if (o.isInstancedMesh) o.instanceColor = o.userData.ic; } P.swap = null; scene.add(P.root); } sun.on = on; post.U.bloom.value = on ? .1 : .62; post.U.vig.value = on ? .35 : 1; }
function collapseEye() {
  BA.over = (H, h, L) => { H.set(-.3, 1.2, 3.2); h.set(1.6, .1, 1.2); L.set(1.15, 0, 0); return { kH: 4, kh: 4, hip: -1.25, spin: 0 }; };
}
function dissolveBoss(k) {
  const b = sim.b;
  for (const m of (sim.eye ? B : rival()).mats) m.userData.u.uDis.value = k * 1.02;
  if (sim.eye && k > .4) B.eye.visible = false;
  if (k < 1 && Math.random() < .9) for (let i = 0; i < 4; i++) fx.p(b.x + (Math.random() - .5) * 2.6, .4 + Math.random() * lerp(5, 1.5, k), b.z + (Math.random() - .5) * 2.6, (Math.random() - .5) * 2, 1.5 + Math.random() * 2.6, (Math.random() - .5) * 2, .1 + Math.random() * .24, i % 3 ? 0x141015 : [0xf0e2c0, 0xc81f2d][i % 2], 1.9, { g: -.6 });
  if (k >= 1) { if (!sim.eye) rival().root.visible = false; else B.root.visible = B.sev.visible = false; }
}
function finisher() {
  if (run) {
    mode = 'finisher';
    $('#fin').classList.remove('on');
    audio.muffle(false);
    audio.stop(.18);
    audio.play('final');
    flash(.42,0xffe8c0);
    fx.cut(headW.clone(),cam,.52,7,0xffffff,.4);
    hudOn(false);
    S.cue = null;
    play(2.2, t => {
      once('fall', .3, () => {
        if (sim.eye) collapseEye();
        else rival().react(1);
        fx.burst(headW, 80, [0xffe8c0,0xc81f2d,0x141015], { speed: 9, size: .28, up: 3, g: 5 });
        fx.shock(headW.clone(), 9, 0xffe0a0, .7, cam.quaternion);
        audio.play('win');
        ui.bigText(`ROUND ${run.round} CLEARED`, 'quick wardenTitle');
      });
      if (t >= .4) dissolveBoss(clamp((t - .4) / 1.55));
      once('fade', 2, () => ui.bigOff());
    }, () => finish(true));
    return;
  }
  mode = 'finisher'; const p = sim.p, b = sim.b; $('#fin').classList.remove('on'); $('#hud').classList.add('dim'); audio.muffle(false); audio.play('rift'); audio.play('od'); audio.duck(.5, .5); const y = sim.toBoss(), sx = Math.sin(y), sz = Math.cos(y); p.yaw = y; p.state = 'free'; p.t = 0; p.od = 0; P.bladeM.emissiveMap = P.crack; PA.over = 'charge'; PA.overK = 20; const px = p.x, pz = p.z; const rx = sz, rz = -sx; C.zoom = 0; const eyeP = V();
  fx.shock(V(px, .07, pz), 7, 0xffa040, .5); fx.burst(V(px, .4, pz), 50, GOLD, { speed: 8, size: .2, up: 5, hot: 1.5 }); S.slow = 1;
  play(9.6, t => {
    if (t < .75) { if (t > .16) PA.over = 'raise'; PA.py = t < .16 ? 0 : 46 * (t - .16) ** 2; shot(px - sx * 3.6 + rx * 1.4, .55, pz - sz * 3.6 + rz * 1.4, px, 1.6 + PA.py * .85, pz, 62); if (t > .16) fx.embers(V(px, PA.py, pz), 4, 0xffb050, 1.5); once('w', .64, () => flash(1, 0xfff2d0)); }
    else if (t < 3.25) { once('s', .75, () => { setSun(true); p.x = 0; p.z = 0; p.yaw = 0; PA.over = 'raise'; PA.py = 0; audio.play('final'); S.flash = .9; }); const k = t - .75, d = outC(k / .5); P.root.position.y = 0; PA.py = lerp(3.4, -1.05, d) + Math.sin(k * 1.6) * .05; shot(0, .1, 6.6 - k * .12, 0, .1, 0, 40); once('w2', 3.12, () => flash(1, 0xffe2a0)); }
    else if (t < 4.2) { once('d', 3.25, () => { setSun(false); W.dive = true; W.force = sim.eye; W.dark = 1; W.shaftM.uniforms.c.value.setRGB(.95, .5, .14); W.hole.material.color.setRGB(3.2, 2.6, 1.5); PA.over = 'dive'; PA.overK = 60; p.yaw = y; audio.play('crescent'); }); const k = (t - 3.25) / .95, e = k * k; eyeP.copy(headW); p.x = lerp(b.x - sx * 3, eyeP.x, e); p.z = lerp(b.z - sz * 3, eyeP.z, e); PA.py = lerp(25, eyeP.y - .9, e); shot(b.x + rx * 5.5 - sx * 4.5, .7, b.z + rz * 5.5 - sz * 4.5, lerp(b.x, p.x, .8), lerp(PA.py * .72, eyeP.y + .8, e * e), lerp(b.z, p.z, .8), lerp(70, 58, e)); fx.embers(V(p.x, PA.py + 1, p.z), 5, 0xffc060, 1.2); }
    else if (t < 4.85) { once('i', 4.2, () => { S.inv = 1; audio.stop(.02); audio.play('final'); for (const a of [.6, -.7, .05]) fx.cut(headW.clone(), cam, a, 9, 0xffffff, .62); PA.over = 'dodgeF'; }); if (t > 4.52) S.inv = 0; }
    else { once('b', 4.85, () => { audio.play('boom'); flash(1, 0xffe8c0); kick(0, 1, 0, 14); PA.py = 0; p.x = b.x + sx * 3.4; p.z = b.z + sz * 3.4; const r = Math.hypot(p.x, p.z); if (r > 14) { p.x *= 14 / r; p.z *= 14 / r; } p.yaw = y; PA.over = 'still2'; PA.over = 'guard'; collapseEye(); fx.burst(headW, 140, [0xf0e2c0, 0x0d0b0f, 0xc81f2d, 0xffb347, 0x0d0b0f], { speed: 13, size: .34, up: 4, g: 5, life: 1.8 }); fx.shock(headW.clone(), 12, 0xffe0a0, .8, cam.quaternion); fx.shock(V(b.x, .08, b.z), 16, 0xffb050, .9); });
      const k = clamp((t - 4.95) / 2.9); dissolveBoss(k); if (t > 5.6) PA.over = 'raiseEnd'; if (PA.over === 'raiseEnd') PA.over = t > 6.6 && t < 8.6 ? 'reach' : 'still'; if (t > 6.2 && t < 8.4) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, r = 1 + Math.random() * 2.4, x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r, y0 = .3 + Math.random() * 3.6; fx.p(x, y0, z, (p.x - x) * 1.9, (1.3 - y0) * 1.7, (p.z - z) * 1.9, .1 + Math.random() * .14, [0x0d0b0f, 0xc81f2d, 0x2a2028][i], .62, { g: 0, drag: .15 }); } once('ab', 6.3, () => audio.play('absorb')); if (t > 6.6 && t < 8.6) S.plF = Math.max(S.plF, .25 + .2 * Math.sin(t * 30)); PA.size = 1; const q = ease((t - 4.85) / 4.5); shot(p.x + sx * lerp(4.4, 5.6, q) + rx * 1.3, lerp(.7, 1.0, q), p.z + sz * lerp(4.4, 5.6, q) + rz * 1.3, lerp(p.x, b.x, .3), lerp(1.7, 2.1, q), lerp(p.z, b.z, .3), 50); once('t', 5.9, () => { ui.bigText(sim.sting ? 'THE STING IS BROKEN' : sim.duel ? 'THE BLADE FALLS' : 'THE EYE HAS CLOSED'); audio.play('win'); }); }
  }, () => { ui.bigOff(); W.dive = false; finish(true, sim.sting ? 'The Sting is broken.' : sim.duel ? 'The Blade falls.' : 'The Eye has closed.'); });
}
// a combo landed: write it in the book. Entries are worth a little XP on the next results screen, a full page gives wings
let earned = [];
function found(k, q) {
  if (run || trial) return;
  const v = q > 1 ? 2 : 1, was = sv.book[k] || 0;
  if (was >= v) return;
  sv.book[k] = v;
  if (!was) {
    sv.fresh++;
    const colors = unlockWings(sv);
    if (colors.length) {
      const message = colors.join(' · ') + ' wings unlocked';
      earned.push(message);
      later(.8, () => { ui.say(message, 2.6); audio.play('level'); });
    }
  }
  save();
}
function finish(win, line) {
  mode = 'results';
  $('#hud').classList.remove('dim');
  hudOn(false);
  if (run) return roundEnd(win);
  const grace = !!sim.grace;
  const s = sim.s, time = Math.round(sim.time), phase = sim.b.phase + 1;
  const { rank, tip } = win && !grace ? mastery(s, time, sim.boss) : {};
  const aspect = sim.kit.name, tier = sim.tier.name;
  // Prepare can replace the simulation while this results card is on the back stack.
  const bossId = sim.boss, boss = encounter(bossId).name;
  const left = Math.ceil(sim.b.hp / sim.b.maxHp * 100);
  const record = recordsFor(sv)[sv.selectedAspect]?.[sv.tier];
  const previous = grace ? null : record?.time;
  const splits = sim.splits.slice(0, phase).map(({ time, hits }) => ({ time: Math.round(time), hits }));
  const previousSplits = win && !grace ? record?.splits : null;
  const newGrade = win && !grace && recordClear(sv, time, rank, splits);
  const lethal = win ? null : sim.lethal;
  const target = lethal && (lethal.string ? stringName(lethal.string) : encounter(bossId).moves[lethal.id].name);
  const delta = previous ? time - previous : null;
  sv.tries++;
  if (win) {
    sv.wins++;
    const nw = [];
    if (sv.tierMax < 2 && sv.tier >= sv.tierMax) {
      sv.tierMax = Math.min(2, sv.tier + 1);
      nw.push(`${TIERS[sv.tierMax].name} unlocked`);
    }
    const lk = [0, 'ashen', 'dawn'][sv.tier];
    if (lk && !sv.looks.includes(lk)) {
      sv.looks = [...sv.looks, lk];
      nw.push(`${lk === 'ashen' ? 'Ashen' : 'Dawn'} wings unlocked`);
    }
    if (nw.length) line = nw.join(' · ');
  }
  if (earned.length) { line = earned.join(' · '); earned = []; } const fresh = sv.fresh; sv.fresh = 0;
  let gain = Math.round(s.dealt / sim.b.maxHp * 190 + s.parries * 7 + s.perfects * 5 + sim.b.phase * 22 + s.execs * 6 + s.clashes * 12 + (win ? 130 : 10)); gain = Math.round(gain * TIERS[sv.tier].xp) + fresh * 2; for (const t of TRIALS) if (!sv.trials[t.id] && t.test(s)) { sv.trials[t.id] = 1; gain += t.xp; } let l0 = sv.lvl, x0 = sv.xp; if (sv.lvl < LEVEL.max) { sv.xp += gain; while (sv.lvl < LEVEL.max && sv.xp >= LEVEL.need(sv.lvl)) { sv.xp -= LEVEL.need(sv.lvl); sv.lvl++; sv.pts++; } if (sv.lvl >= LEVEL.max) sv.xp = 0; } save(); audio.play('slide'); audio.ambient(.45);
  const celebrate = win && !grace && (newGrade || !previous || delta < 0);
  if (celebrate) audio.play('record');
  const show = (firstView = false) => ui.results({
    boss, bossId, aspect, tier, grace, newGrade, celebrate: firstView === true && celebrate, win, line, rank, tip, phase, previous, delta,
    left, time, s, l0, x0, gain, found: fresh, splits, previousSplits, target
  }, sv, {
    book: () => { audio.play('ui'); ui.book(sv, returnToCard); },
    again: () => { audio.play('ui'); backToFight(); },
    prep: () => { audio.play('ui'); prepare(returnToCard); },
    practice: lethal ? () => {
      sv.selectedBoss = bossId;
      const id = lethal.string ? lethal.string.split(' ')[0] : lethal.id;
      drill = { id, string: lethal.string, speed: 1, targeted: true };
      fight(true);
    } : () => practice(returnToCard),
    save, how: () => ui.how(returnToCard, keys)
  });
  function returnToCard() { gain = 0; l0 = sv.lvl; x0 = sv.xp; show(); }
  show(true);
}
function pause() { if (mode !== 'fight' || paused) return; paused = true; releasePointers(); audio.ctx && audio.music.gain.setTargetAtTime(0, audio.ctx.currentTime, .05); if (trial) {
    ui.screen(`<div class="veil"><div class="menu"><button class="b p" id="re">Resume</button>
      <button class="b s" id="lv">EXIT</button></div></div>`);
    ui.tap('#re', resume);
    ui.tap('#lv', () => endTrial('skip'));
    return;
  }
  const m = () => ui.pauseMenu(sv, {
    run: run && `${run.boss.name} · ${clock(run.seconds+sim.time)}`, owned: run?.owned,
    resume, restart: () => { paused = false; if (run) startRun(); else fight(false); }, drill, pick: () => ui.practice(sv, (id, speed, string) => { paused = false; drill = { id, speed, string }; fight(false); }, m, drill), leave: () => { paused = false; drill = null; audio.stop(.2); hudOn(false); title(); }, sound: () => { sv.sound = !sv.sound; audio.setOn(sv.sound); save(); m(); }, reduced: () => { sv.reduced = fx.reduced = !sv.reduced; save(); m(); }, how: () => ui.how(m, keys) }); m(); }
function resume() { paused = false; ui.screen(''); last = performance.now(); audio.start(sim.b.phase); }
guardedTap('#pause', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    audio.ctx?.suspend?.()?.catch(() => {});
  } else audio.foreground();
});
window.addEventListener('pageshow', () => {
  if (!document.hidden) audio.foreground();
});
function practice(back) {
  audio.play('ui');
  ui.practice(sv, (id, speed, string) => { drill = { id, speed, string }; fight(false); }, back, drill);
}
function prepare(back) { const again = () => prepare(back); ui.prepare(sv, stageOf(sv.lvl), { back, save,
    gauntlet: startRun, switchBoss: selectBoss, sfx: () => audio.play('ui'), fight: () => { drill = null; fight(false, true); }, practice: () => practice(again), edit: () => editor(again), look: () => { if (mode === 'title') { P.setWeapon(sv.weapon); P.setPower(stageOf(sv.lvl), sv.look); P.halo.visible = false; } } }); }
function editor(back) {
  const pm = mode;
  mode = 'edit';
  ui.screen('');
  hudOn(true);
  stage.classList.add('edit');
  setKeys(false);
  for (const s of ['#tl', '#btns', '#stick', '#pause']) $(s).style.opacity = '';
  ui.bossE.style.opacity = .45;
  ui.editBar(() => {
    edit = null;
    sv.lay = {};
    ui.placeAll();
    ui.pick('light');
    save();
    audio.play('ui');
  }, () => {
    releasePointers();
    mode = pm;
    stage.classList.remove('edit');
    hudOn(false);
    ui.bossE.style.opacity = 1;
    $('#ebar').remove();
    ui.pick(null);
    audio.play('ui');
    back();
  });
}
// Both menus use the same selection, rig cache and save path. Leave a
// results card's original encounter and earned records intact on Back.
function selectBoss(id, direction = 0) {
  if (id === sv.selectedBoss) return;
  sv.selectedBoss = id;
  save();
  drill = null;
  startSim();
  resetWorld();
  if (mode === 'title') {
    stagePortrait();
    if ($('#go')) {
      ui.portrait(sv, direction);
      S.black = direction ? .48 : 0;
    }
  } else {
    C.cine = null;
    wings(true);
    PA.snapToRest(sim.p);
  }
  audio.play('showcase');
}
function stagePortrait() {
  wings(false);
  PA.over = 'still';
  Object.assign(sim.p, { x: -4.3, z: -1.6, yaw: 2.5 });
  P.root.scale.setScalar(.62);
  W.skyM.uniforms.uDim.value = .9;
  W.wide = 1;
  // Frame each silhouette in the right half at any landscape aspect.
  let previous = 0;
  play(1e9, t => {
    const drift = sv.reduced ? 0 : Math.sin(t * .24);
    const offset = (.225 + carousel.offset(t - previous)) * cam.aspect;
    previous = t;
    if (sim.sting) shot(-3.35 + drift*.36, 3.75, 10.25, -offset*8.8, 1.95, -2.2, 39);
    else if (sim.duel) shot(-1.51 + drift * .2, 1.09, 3.65, -offset * 4.55, 1.9, -2.2, 42);
    else shot(-1.9 + drift * .36, 1.15, 13.2, -offset * 11.6, 4.35, -2, 41);
  });
}
function home() {
  ui.title(sv);
  ui.tap('[data-step]', b => carousel.step(+b.dataset.step));
  ui.tap('#gauntlet', startRun);
  ui.tap('#go', () => { audio.play('ui'); begin(); });
  ui.tap('#practice', () => practice(home));
  ui.tap('#prep,#kitSummary', () => { audio.play('ui'); prepare(home); });
  ui.tap('#book', () => { audio.play('ui'); ui.book(sv, home); });
  ui.tap('#how', () => ui.how(home, keys));
}
function title() {
  run = null;
  drill = any = C.cine = null;
  mode = 'title';
  startSim();
  resetWorld();
  hudOn(false);
  stagePortrait();
  home();
  S.black = 1;
  S.blackTo = 0;
}

// ---------- per-frame visuals ----------
function visuals(dt, wdt, realDt=dt) {
  T += dt; U.time.value = T; const p = sim.p, b = sim.b;
  for (let i = Q.length - 1; i >= 0; i--) { Q[i].t -= dt; if (Q[i].t <= 0) { const f = Q[i].f; Q.splice(i, 1); f(); } }
  if (tearT >= 0) { tearT += dt; const k = tearT / 2.3; U.reveal.value = 48 * k * k + tearT * 2; U.paper.value = ease((tearT - .25) / 1.7); if (Math.random() < .7 && k < 1) for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28, r = U.reveal.value; fx.p(b.x + Math.cos(a) * r, Math.random() * 5, b.z + Math.sin(a) * r, Math.cos(a) * 4, 3, Math.sin(a) * 4, .3 * Math.random() + .08, [0x201814, 0xc81f2d, 0xf0e2c0][i % 3], 1.3); } if (k > 1.3) tearT = -1; }
  if (W.dark) U.paper.value = damp(U.paper.value, .0, 30, dt);
  const folding=mode==='fight' && ((!sim.eye && sim.dist()<6) || show.tuck() || !!sim.impact);
  P.fold=damp(P.fold||0,folding?1:0,folding?22:9,realDt);
  if (sim.sting) {
    marrow.update(wdt,sim,T,S.bossF,mode === 'stingIntro' ? cine.t : undefined);
    if (b.act?.id==='skitter' && b.move && wdt>0)
      fx.embers(V(b.x,.16,b.z),2,0xffac32,1.5);
  }
  else if (sim.duel) blade.update(wdt, sim, T, S.bossF, mode === 'bladeIntro' ? cine.t : null);
  else BA.update(wdt, sim, T);
  PA.calm = !!S.cue; PA.update(dt, p, T, T); P.root.position.y = (PA.py || 0) + (mode === 'fight' ? PA.hop : 0);
  if (mode === 'wardenIntro') P.root.position.y -= 5 * (1 - ease((cine.t - 1.23) / .42));
  P.root.updateMatrixWorld(true); trail.molten = sim.aspect === 'breaker' && p.od > 0 && (p.state === 'atk' || p.state === 'heavy');
  trail.on = mode === 'fight' && (PA.trail > 0 || trail.molten); trail.dim = S.cue ? .6 : 1; if (dt > .004) trail.update(dt); PA.glow = damp(PA.glow, 0, 7, dt); if (!cine || mode !== 'finisher') PA.py = 0;
  (sim.eye ? B.eye : rival().target).getWorldPosition(headW); if (p.state === 'exec' && mode === 'fight') P.root.position.y = p.y; if (mode !== 'fight') trail.clear(); skillFx(sim, mode === 'fight', S.cue ? .4 : sv.reduced ? .6 : .87); show.update(dt, !!S.cue && mode === 'fight',realDt); if (sim.eye) flesh.update(dt, sim, !!S.cue); { const q = show.split, u = post.U.sp.value; u.set(sv.reduced ? 0 : q.a, q.w, q.ang, q.g || 0); if (q.c) post.U.spc.value.copy(q.c.c); { const I=show.imp, w=post.U.im.value; if (I.t > 0) { tmp.copy(I.c).project(cam); w.set(tmp.x * .5 + .5, tmp.y * .5 + .5, 1); post.U.ima.value.copy(I.acc); } else w.z = 0; } const K = show.M, v = post.U.ck.value; if (K.crack > 0 && !sv.reduced) { tmp.copy(K.crackP).project(cam); v.set(tmp.x * .5 + .5, tmp.y * .5 + .5, K.crackR / (cam.position.distanceTo(K.crackP) * Math.tan(cam.fov / 114.59) * 2), K.crack); post.U.cs.value = Math.floor(K.crackP.x * 9) % 7; } else v.w = 0; }
  { const act = b.act, on = sim.beam && mode === 'fight', aim = act && act.id === 'beam' && act.stage === 0 && act.t > act.tell * .45; S.beam = damp(S.beam || 0, on ? 1 : aim ? .16 : 0, on ? 30 : 14, dt); if (on) S.bang = b.yaw + sim.beam.rel; else if (aim) S.bang = b.yaw - act.side * A.beam.arc; fx.beam(headW, b.x, b.z, S.bang || 0, S.beam); if (on) { const r = 2 + Math.random() * 13; fx.burst(V(b.x + Math.sin(S.bang) * r, .1, b.z + Math.cos(S.bang) * r), 3, [0xff4030, 0xf0e2c0], { speed: 4, size: .16, up: 4, g: 9, hot: 1.4 }); } }
  if (mode === 'fight') { if (p.state === 'exec') { const t = p.t, by = b.yaw, sd = S.xs || (S.xs = Math.random() < .5 ? 1 : -1), a = by + sd * lerp(.95, 1.35, t / 1.4), r = t < PD.exec.land ? 5.6 : 6.6, w = V(b.x + Math.sin(a) * r, t < .7 ? 1.1 : lerp(1.1, .55, ease((t - .7) / .3)), b.z + Math.cos(a) * r), q = 1 - Math.exp(-14 * dt); C.cine = { pos: cam.position.clone().lerp(inside(w), q), look: V(lerp(p.x, headW.x, .5), 1.5 + p.y * .62, lerp(p.z, headW.z, .5)), fov: lerp(cam.fov, 52 + p.y * 4, q), soft: 1 }; } else if (p.state === 'clash') { const v = sim.clash ? sim.clash.v : .5, y = sim.toBoss(), a = y + 1.15, q = 1 - Math.exp(-7 * dt), mx = (p.x + b.x) / 2, mz = (p.z + b.z) / 2; C.cine = { pos: cam.position.clone().lerp(inside(V(mx + Math.sin(a) * 8.6, 1.3, mz + Math.cos(a) * 8.6)), q), look: V(mx, 3.5, mz), fov: lerp(cam.fov, 60 - v * 6, q), soft: 1, roll: Math.sin(T * 38) * .008 }; $('#clash i').style.transform = `scaleX(${clamp(v).toFixed(3)})`; } else { if (C.cine) C.cine = null; S.xs = 0; } const br = b.state === 'stagger' && !b.execd && p.state !== 'exec'; if (br !== S.brk) { S.brk = br; $('#brk').classList.toggle('on', br); if (br) $('#brk span').textContent = keys ? 'BREAK HIM  [ E ]' : 'BREAK HIM'; } }
  // eye cues
  if (ui.cueE.className && (!S.cue || S.cueT <= 0)) ui.cueE.className = '';
  if (S.cue) { S.cueT -= wdt; if (S.cueT < -.12) S.cue = null; } const k = S.cue ? 1 - clamp(S.cueT / S.cueD) : 0, pul = .72 + .28 * Math.sin(T * 30), body = S.cue && !S.cueH ? 1 : 0, hd = S.cue && S.cueH ? 1 : 0; const cc = S.cue === 'w' ? [1.5, 1.45, 1.3] : [2.2, .08, .08]; const gone = b.state === 'stagger' || b.state === 'finish'; if (sim.eye) { B.ring.material.color.setRGB(...cc); B.ring.material.opacity = damp(B.ring.material.opacity, body * (.35 + .65 * k) * pul, 25, dt); B.glow.material.color.setRGB(...(body ? cc : gone ? [.7, .3, 1.6] : [1.1, .08, .08])); B.glow.material.opacity = damp(B.glow.material.opacity, body ? (.4 + .5 * k) * pul : .16, 18, dt); B.glow.scale.setScalar(body ? 5 + k * 3 : 4.4); B.sevGlow.material.color.setRGB(2.2, 2.1, 1.9); B.sevGlow.material.opacity = hd * (.3 + .6 * k) * pul; S.star = Math.max(0, S.star - wdt * 3.2); const sm = S.starH ? B.sevStar : B.star, so = S.starH ? B.star : B.sevStar; sm.material.opacity = S.star > 0 ? 1 : 0; sm.scale.setScalar(S.star > 0 ? (S.starH ? 4 : 7) * Math.sin(Math.min(1, S.star * 1.05) * 3.14) + .01 : .01); sm.material.rotation = S.star * 1.5; so.material.opacity = 0; }
  W.evil.position.set(headW.x + Math.sin(b.yaw) * 1.5, headW.y, headW.z + Math.cos(b.yaw) * 1.5); W.evil.color.setRGB(...(S.cue === 'w' && body ? [1, .95, .85] : gone ? [.6, .3, 1] : [1, .13, .1])); W.evil.intensity = (body ? 20 + 18 * k : 7) * (W.dark ? .5 : 1);
  if (mode === 'wardenIntro') wakeFlare(cine.t);
  if (sim.eye && mode === 'fight') {
    U.storm.value = damp(U.storm.value, b.phase * (sv.reduced ? .32 : .5), 3, dt);
    if (!S.cue && !gone) {
      B.glow.material.opacity += U.storm.value * .16 * (1 - Math.exp(-18 * dt));
      W.evil.intensity += U.storm.value * (7 + Math.sin(T * 4) * 2);
    }
  }
  S.bossF = Math.max(0, S.bossF - dt * 9); const st = gone ? .1 + .05 * Math.sin(T * 7) : 0; for (const m of B.mats) m.userData.u.uFlash.value.setRGB(S.bossF * .62 + st * .8, S.bossF * .55 + st * .25, S.bossF * .42 + st * 1.6); S.plF = Math.max(0, S.plF - dt * 5); const od = p.od > 0 ? .16 + .06 * Math.sin(T * 16) : 0, ch = p.rip > 0 ? .13 + .08 * Math.sin(T * 34) : p.state === 'heavy' && !p.did ? clamp(p.t / sim.W.heavy.hit) * .22 : 0, glo = PA.glow * (S.cue ? .15 : .34), gb = p.od > 0 && sim.aspect === 'weaver';
  const glow = chipA.set(sim.kit.ink); S.perf = damp(S.perf || 0, PA.cur && mode === 'fight' ? 1 : 0, PA.cur ? 26 : 7, dt); for (const m of P.mats) { const w = m === P.wingM, r = m.userData.u.uRim.value; if (!m.userData.rim0) m.userData.rim0 = r.clone(); r.copy(m.userData.rim0); if (!w) { const k = S.perf * (S.cue ? .4 : 1); r.r += .85 * k * (gb ? .4 : 1); r.g += .5 * k * (gb ? 1.2 : 1); r.b += .2 * k * (gb ? 4 : 1); } const gl = w ? 0 : glo; m.userData.u.uFlash.value.setRGB(S.plF * .9 + ch + od * glow.r * 1.8 + gl * (gb ? .4 : 1), S.plF * .7 + ch * .5 + od * glow.g * 1.8 + gl * (gb ? .8 : .62), S.plF * .45 + od * glow.b * 1.8 + gl * (gb ? 1.3 : .28)); }
  if (gone && Math.random() < dt * 40) fx.p(b.x + (Math.random() - .5) * 3.4, Math.random() * 1.2, b.z + (Math.random() - .5) * 3.4, 0, 2 + Math.random() * 2, 0, .08 + Math.random() * .16, [0x9a5cff, 0xc79bff][Math.random() * 2 | 0], 1, { g: 0, hot: 1.3 });
  // sword light and embers
  if (P.bladeM.emissiveIntensity > .3 && !sun.on) { if (P.stage && PA.size > .9 && Math.random() < dt * [0, 7, 18, 38][P.stage]) { const a = Math.random() * 6.28; fx.p(p.x + Math.cos(a) * .7, .1 + Math.random() * 1.5, p.z + Math.sin(a) * .7, 0, .9 + Math.random(), 0, .035 + Math.random() * .06, sv.look === 'ashen' ? 0xa06aff : [0xffb050, 0xff6a30][Math.random() * 2 | 0], .9, { g: -.4, hot: 1.6 }); } P.tip.getWorldPosition(tmp); P.base.getWorldPosition(tmp2); const sw = p.state === 'atk' || p.state === 'heavy'; if (Math.random() < dt * (sw ? 160 : 34)) { const u = Math.random(); fx.embers(tmp2.clone().lerp(tmp, u), 1, p.od > 0 ? sim.kit.hot : sim.kit.ink, .5); } W.sword.position.copy(tmp2).lerp(tmp, .5); W.sword.color.set(sim.kit.ink); W.sword.intensity = damp(W.sword.intensity, sw ? 9 : 2.5, 12, dt); } else W.sword.intensity = 0; { const l = show.M.light; if (l.k > .4) { W.sword.position.copy(l.p); W.sword.color.copy(l.c); W.sword.intensity = l.k * show.dim; W.sword.distance = 13; } else W.sword.distance = 9; }
  if (p.od > 0) { if (Math.random() < dt * 26) fx.p(p.x + (Math.random() - .5) * .8, Math.random() * 1.8, p.z + (Math.random() - .5) * .8, 0, 2.5, 0, .05 + Math.random() * .1, Math.random() < .5 ? sim.kit.ink : sim.kit.hot, .6, { g: 0, hot: 1.8 }); }
  for (const g of ghosts) if (g.t > 0) { g.t -= dt; const q = g.t / g.life; g.m.opacity = q * .55; if (g.t <= 0) g.root.visible = false; }
  if (sim.eye) for (const f of W.flames) if (f.on && Math.random() < dt * 5) fx.p(f.x + (Math.random() - .5) * .3, f.y + .2, f.z + (Math.random() - .5) * .3, 0, 1.4 + Math.random(), 0, .05 + Math.random() * .1, Math.random() < .5 ? 0xff5a30 : 0xffb080, 1.3, { g: -.5, hot: 1.5 });
  if (sim.eye) { if(mode==='fight')warden.update(wdt); else warden.clear(); }
  // Use the lens zoom independently of cinematic FOV and hitstop.
  cam.zoom = 1 + C.punch;
  C.punch = Math.max(0, C.punch - realDt * .62);
  fx.update(dt, wdt); camera(dt); followEye();
  if (ui.combatCues(sim, mode === 'fight')) {
    // Project the animated eye, including during head-down poses where followEye skips the mask.
    cam.updateMatrixWorld();
    tmp.copy(headW);
    tmp.y += sim.duel ? 1.02 : 1.35;
    tmp.project(cam);
    ui.target.style.transform = `translate3d(${Math.round((1 + tmp.x) * SW / 2)}px,${Math.round((1 - tmp.y) * SH / 2)}px,0) translate(-50%,-100%)`;
  }
  if (post.U.im.value.z) { const r = post.U.res.value, e = U.eyeMask.value; post.U.ime.value.set(e.x / r.x, e.y / r.y, e.z / r.y * 1.08); } fx.dust.uniforms.c.value.set(cam.position.x, 0, cam.position.z); if (sim.sting) quarry.update(sim,T,cam);
  else if (sim.duel) court.update(sim,T,cam);
  else W.update(dt, T, cam, b.x, b.z, 5);
  if (W.force) { W.paper.visible = W.inkDisc.visible = U.reveal.value > 1; W.shaft.visible = true; W.hole.visible = true; W.cap.visible = true; W.hole.position.x = b.x; W.hole.position.z = b.z; W.hemi.intensity = .55; W.key.intensity = 1.3; W.skyM.uniforms.uDim.value = .16; } else { W.hole.position.x = W.hole.position.z = 0; } if (mode === 'intro' || mode === 'title') W.haze.material.opacity = W.wide ? 0 : .42; if (mode === 'fight' || mode === 'ready') { W.wide = 0; P.root.scale.setScalar(1); if (!W.force) W.skyM.uniforms.uDim.value = .36; }
  W.key.position.set(p.x * .5 + b.x * .5 + 3, 24, p.z * .5 + b.z * .5 + 5); W.key.target.position.set((p.x + b.x) / 2, 0, (p.z + b.z) / 2);
  S.flash = Math.max(0, S.flash - dt * 4.2); S.hurt = Math.max(0, S.hurt - dt * 2.2); if (mode !== 'death') S.desat = damp(S.desat, sim.slowT > 0 ? .75 : 0, 10, dt); if (sim.slowT <= 0 && S.muf) { S.muf = false; audio.muffle(false); } if (sim.slowT > 0) S.muf = true; S.black = damp(S.black, S.blackTo, 5, dt); const u = post.U; u.flash.value.set(S.fr, S.fg, S.fb, clamp(S.flash)); u.hurt.value = Math.max(S.hurt * .75, mode === 'fight' && p.hp / p.maxHp < .3 ? .22 + .1 * Math.sin(T * 5) : 0); u.desat.value = S.desat; u.blue.value = gb && mode === 'fight' ? (S.cue ? .55 : 1) : 0; fx.calm = S.cue && mode === 'fight' ? .45 : 1; u.zoom.value = sv.reduced ? 0 : Math.max(0, C.zoom - .4) * .55 * (S.cue && mode === 'fight' ? 0 : 1); u.time.value = T; u.paper.value = U.paper.value; u.black.value = S.black < .01 ? 0 : S.black; u.dim.value = S.dimV = damp(S.dimV || 0, Math.max(S.dimT || 0, show.want()), S.dimT || show.want() ? 24 : 10, dt); u.inv.value = S.inv && !sv.reduced ? 1 : 0;
}
let last = 0, slow = 0, frames = 0; const FIX = 1 / 60; let bot = null;
function tick(dt) {
  if (paused) return;
  readInput();
  const realDt = dt;
  if (trial) {
    const result = trial.frame(dt);
    if (result) return endTrial(result);
    // Preserve native impact stops and the fixed 60 Hz step. Only the
    // accumulator and world animations run on the assisted clock.
    if (sim.hitstop <= 0) dt *= trial.timeScale;
  }
  let wdt = dt;
  if (mode === 'fight') {
    if (run) {
      const label = run.round + '/3 · ' + clock(run.seconds+sim.time);
      if (runHud.firstChild.textContent !== label) runHud.firstChild.textContent = label;
    }
    acc += dt;
    let n = 0;
    while (acc >= FIX && n < 5) {
      acc -= FIX;
      n++;
      const i = __TEST__ && bot ? bot.input(FIX) : inp;
      sim.step(FIX, trial ? trial.input(i) : i);
      trial?.afterStep();
      inp.press = {};
      if (mode !== 'fight') break;
    }
    if (n === 5) acc = 0;
    if (sim.hitstop > 0) wdt = dt * .06;
    else wdt = dt * sim.bossRate;
  } else { inp.press = {}; sim.b.flinch = 0; }
  if (cine) { const c = cine; c.t += dt; c.f(Math.min(c.t, c.dur)); if (cine === c && c.t >= c.dur) { cine = null; c.end && c.end(); } }
  if (run && mode === 'finisher' && cine.t < .3) dt = wdt = 0;
  const frz = mode === 'fight' && sim.hitstop > 0; visuals(frz ? dt * .1 : dt, wdt, realDt); ui.update(realDt, sim); audio.update();
}
function draw() { if (sun.on) { post.U.paper.value = 0; post.render(sun.scene, cam); } else post.render(scene, cam); }
function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = clamp(raw, .001, .05); if (__TEST__ && window.__manual) return; tick(dt); if (!paused) draw(); if (mode === 'fight' && !document.hidden) { frames++; slow += raw > .024 ? 1 : 0; if (frames >= 150) { if (slow > 75 && quality > .6) { quality -= .15; if (quality < .8) renderer.shadowMap.enabled && (W.key.castShadow = false); layout(); } frames = slow = 0; } } }

function makeSun() {
  const s = new THREE.Scene(); const bg = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.ShaderMaterial({ depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float t;${NOISE}void main(){float y=(v.y-.5)*2.8+.5;vec3 c=mix(vec3(.60,.17,.13),vec3(.86,.40,.12),smoothstep(.0,1.,y));gl_FragColor=vec4(c,1.);}` })); bg.position.z = -12; s.add(bg);
  const mk = (r, c, z) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 72), new THREE.MeshBasicMaterial({ color: c })); m.position.set(0, .1, z); s.add(m); return m; }; mk(4.15, 0x43205c, -4); mk(3.75, 0xfff3c4, -3.98); mk(2.3, 0xfffbe6, -3.97); const pts = []; for (let i = 0; i < 260; i++) { const a = i * .09, r = .1 + i * .0137; pts.push([a, r]); } { const p = []; for (let i = 0; i < pts.length - 1; i++) { const [a, r] = pts[i], [b, q] = pts[i + 1], w = .05 + i * .0003; const P0 = [Math.cos(a) * (r - w), Math.sin(a) * (r - w)], P1 = [Math.cos(a) * (r + w), Math.sin(a) * (r + w)], P2 = [Math.cos(b) * (q - w), Math.sin(b) * (q - w)], P3 = [Math.cos(b) * (q + w), Math.sin(b) * (q + w)]; for (const x of [P0, P1, P2, P1, P3, P2]) p.push(x[0], x[1], 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf6d98e, side: THREE.DoubleSide })); m.position.set(0, .1, -3.95); s.add(m); s.userData.sp = m; }
  const cl = new THREE.MeshBasicMaterial({ color: 0xe9b04a }), cl2 = new THREE.MeshBasicMaterial({ color: 0xc9702e }); let q = 5; const r = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const x = (r() - .5) * 24, m = new THREE.Mesh(new THREE.PlaneGeometry(1.2 + r() * 2.2, 2.0 + r() * 1.8 + Math.abs(x) * .08), i % 2 ? cl : cl2); m.position.set(x, -4.6 + r() * .5, -3.6 + i * .01); m.rotation.z = (r() - .5) * .35; s.add(m); }
  s.add(new THREE.AmbientLight(0xffffff, 1)); return { scene: s, vio: new THREE.MeshBasicMaterial({ color: 0x4b1f6b, side: THREE.DoubleSide }), vioW: new THREE.MeshBasicMaterial({ color: 0x3f1a5c, side: THREE.DoubleSide }), on: false };
}
async function boot() {
  await Promise.all([loadTextures(), document.fonts ? Promise.race([document.fonts.load('600 20px "Cormorant Garamond"'), new Promise(r => setTimeout(r, 1500))]) : 0]); W = makeWorld(scene);
  hall = new THREE.Group();
  hall.name = 'Torn Sky';
  for (const node of [...scene.children]) if (!node.isLight && node !== W.key.target) hall.add(node);
  scene.add(hall);
  fx = makeFx(scene); fx.reduced = sv.reduced; B = makeBoss(); hall.add(B.root); P = makePlayer(); scene.add(P.root); sun = makeSun(); P.list = []; P.root.traverse(o => { if (!o.isInstancedMesh) P.list.push(o); });
  for (let i = 0; i < 8; i++) { const hidden = P.wings.map(w => { const pr = w.parent; pr.remove(w); return [pr, w]; }); const g = P.root.clone(true); for (const [pr, w] of hidden) pr.add(w); const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending }); const list = []; g.traverse(o => { list.push(o); if (o.isMesh) { o.material = m; o.castShadow = false; } }); g.visible = false; scene.add(g); ghosts.push({ root: g, m, list, t: 0, life: 1 }); }
  sim = new Sim((n, d) => onEvent(n, d)); BA = new GiantAnim(B, hall); PA = new HunterAnim(P); stage.classList.toggle('keys', keys); layout();
  let rz, frame;
  const relay = () => {
    window.scrollTo(0, 0);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(layout);
    clearTimeout(rz);
    rz = setTimeout(layout, 350);
  };
  window.addEventListener('resize', relay);
  window.addEventListener('orientationchange', relay);
  window.visualViewport?.addEventListener('resize', relay);
  window.visualViewport?.addEventListener('scroll', relay);
  window.addEventListener('pageshow', relay);
  // Combo effects need only a torso anchor and a reaction sink.
  const anchor = { get torso() { return sim.eye ? B.torso : rival().torso; } };
  const reactions = {
    react(kind,x,z,k) { if (!sim.eye) rival().react(k); else BA.react(kind,x,z,k); },
    get jolt() { return BA.jolt; },
    set jolt(k) { if (!sim.eye) rival().react(k); else BA.jolt = k; }
  };
  show = makeShow({ scene, cam, fx, audio, kick, ghosts, P, B:anchor, BA:reactions, S, C, sim: () => sim, sv }); trail = makeTrail(scene, P, show.M.guardEye); skillFx = makeSkillFx(scene, show.M.guardEye); flesh = makeBody({ B, scene:hall, cam, sv, audio, show, shatter }); warden=makeWarden({scene:hall,fx,show,sv,sim:()=>sim}); show.flash = flash;
  title(); renderer.compile(scene, cam); last = performance.now(); requestAnimationFrame(loop);
  if (__TEST__) window.__g = { get run(){ return run; }, get trial(){ return trial; }, get timeScale(){ return trial?.timeScale ?? 1; }, get marrow(){ return marrow; }, get quarry(){ return quarry; }, get blade(){ return blade; }, get court(){ return court; }, audio, body: flesh, found, keys: i => pageOf(i).keys, cam, scene, shotcam(o) { cam.position.copy(o.pos); cam.fov = o.fov; cam.up.set(0, 1, 0); cam.updateProjectionMatrix(); cam.lookAt(o.look); draw(); }, sim, tick, draw, get mode() { return mode; }, intro, fight, S, C, U, W, B, BA, PA, P, fx, show, ui, sv, layout, setBot(k) { bot = k ? new Bot(sim, SKILL[k]) : null; }, finisher, prepare, title, sv_: sv, drill(id, speed = 1) { drill = id ? { id, speed } : null; }, inp, press, release, renderer };
}
boot().catch(e => { $('#screen').innerHTML = `<div id="load"><h1>The Hollow Eye</h1><p>Could not start: ${e.message}</p></div>`; console.error(e); });
