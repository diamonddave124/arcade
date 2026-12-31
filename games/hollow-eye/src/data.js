// All tuning lives here so new bosses and moves can be added without touching the engine.
export const ARENA = { radius: 16.5 };

export const PLAYER = {
  hp: 100, stamina: 100, regen: 40, regenDelay: 0.38, speed: 5.4, flasks: 3, flaskHeal: 46,
  buffer: 0.2, defBuffer: 0.36, get reserve() { return this.dodge.cost; }, phaseFlask: 1,
  dodge: { dur: 0.42, inv: 0.28, perfect: 0.12, dist: 4.3, cost: 21 },
  guard: { parry: 0.235, spamParry: 0.08, spamGap: 0.34, minHold: 0.24, staminaPerDmg: 1.35, chip: 0.2 },
  heal: { dur: 1.0, at: 0.62 },
  parry: { stag: 25, surge: 1, stop: 0.12, reel: 0.7, riposte: 2, ripTime: 1.4, heal: 5 },
  perfect: { stag: 8, surge: 0.8, slow: 0.55 },
  ward: { time: .45, reach: 6, judged: 4, bonus: 18 },
  aegis: { count: 3, refill: 1.05, dmg: 48 },
  rush: { time: .2, range: 10, armor: .8, dmg: 104, stag: 22 },
  clone: { time: 1.8, delay: .22 },
  sigil: { time: 3, first: .42, beat: .92 },
  phase: { speed: .82, beat: .095 },
  rift: { cost: 1, dur: 0.42, dmg: 66, stag: 5 },
  crescent: { cost: 2, dur: 0.62, at: 0.24, dmg: 192, stag: 14, speed: 21 },
  exec: { dur: 1.42, cuts: [0.36, 0.5, 0.64], land: 1.04, dmg: 330, range: 8.5 },
  clash: { tap: 0.092, drain: 0.27, ramp: 0.1, max: 3.6, stag: 42, dmg: 22 },
  overdrive: { cost: 5, time: 7, phaseTime: 6.5, rate: 1.35, dmg: 1.5, taken: 0.6, pipTime: 0.9 },
  // links: a skill becomes a stronger version of itself when it follows the right move
  hold: { time: 1.3, parry: 1.7 },
  links: { hits: 3, strTime: 1.5, wave: 2.8 },
  // the combo web: any two different moves in a row make a link. Three different links grow into a finisher
  web: { window: 1.0, chain: 3.4, clean: 0.2, timed: [-0.06, 0.24], gold: 1.7, starEvery: 5, finEvery: 7, finDelay: 0.78, lock: 0.5, lockDef: 0.26,
    dmg: [0, 3, 6, 6], stag: [0, 0.2, 0.4, 0.4], q: [1, 1.7, 2.6], fin: 34, finStag: 3, finQ: [1, 1.4, 1.9], stop: [0.05, 0.08, 0.12] },
  star: { cost: 1, dur: 1.52, first: 0.1, gap: 0.15, cuts: 5, dmg: 11, stag: 0.9, rise: 0.85, dive: 1.1, end: 1.26, endDmg: 58, endStag: 7, radius: 3.5 },
  cross: { window: 1.7, dmg: 220, stag: 17 },
  shatter: { dmg: 80, crossDmg: 140, stag: 9 },
};

// parry:true = white glint. parry:false = crimson flare.
export const ATTACKS = {
  sweep:     { name: 'Long Sweep',    parry: true, slow: true,  tell: 0.9, active: 0.26, rec: 0.85, chain: 0.3, dmg: 26, range: 7.0, arc: 2.0, reach: 4.6,
               tip: 'parry the white glint, or dodge in behind him' },
  hammer:    { name: 'Head Hammer',   parry: false, slow: true, tell: 1.0, active: 0.0, rec: 2.1, chain: 0.62, dmg: 31, radius: 2.15, lock: 0.24, reach: 7.2,
               tip: 'dodge sideways, then punish the eye' },
  erupt:     { name: 'Ink Eruption',  parry: false, tell: 0.55, warn: 0.95, rec: 0.95, chain: 0.3, dmg: 28, radius: 2.2, waveGap: 0.8,
               tip: 'leave the red circle before it fills' },
  lightning: { name: 'Red Lightning', parry: false, tell: 0.65, warn: 0.62, gap: 0.33, rec: 0.75, chain: 0.3, dmg: 21, radius: 1.2,
               tip: 'keep moving, and change direction' },
  gaze:      { name: 'Spiral Gaze',   parry: false, tell: 1.15, gap: 0.8, speed: 10.5, rec: 1.9, chain: 0.6, dmg: 24,
               tip: 'dodge through each ring as it reaches you' },
  hand:      { name: 'Reaching Hand',  parry: true,  tell: 1.0, active: 0.26, rec: 1.3, dmg: 25, lock: 0.24, from: 6.2, travel: 11,
               tip: 'watch for the reaching arm and parry it back into him', backDmg: 85, backStag: 27 },
};

Object.assign(ATTACKS, {
  clash:     { name: 'Grinding Arm',  parry: true, slow: true,  tell: 1.15, active: 0, rec: 1.0, chain: 0.5, dmg: 30, range: 6.6, reach: 4.0,
               tip: 'parry it, then tap Attack fast to overpower him' },
  beam:      { name: 'Burning Gaze',  parry: false, tell: 1.15, active: 1.3, rec: 1.7, chain: 0.5, dmg: 30, arc: 1.45, range: 40,
               tip: 'dodge through the beam as it reaches you' },
  leap:      { name: 'Falling Eye',   parry: false, tell: 1.75, rec: 1.7, chain: 0.8, dmg: 33, radius: 3.3, lock: 0.34,
               tip: 'dodge as he lands, then dodge the ring' },
  lie:       { ...ATTACKS.sweep, name: 'Lying Eye', parry: false, tell: 1.08,
               tip: 'when the white eye turns red, dodge instead of parrying' },
});

// Weapons share one set of moves with their own numbers.
export const WEAPONS = {
  sword: { name: 'Greatsword', blurb: 'Balanced. Strong last hit.', reach: 3.6, combo: [
    { dur: 0.46, hit: 0.13, next: 0.25, dmg: 21, stag: 2.2, cost: 7, lunge: 2.8, surge: 0.12, stop: 0.05 },
    { dur: 0.46, hit: 0.12, next: 0.25, dmg: 21, stag: 2.2, cost: 7, lunge: 2.2, surge: 0.12, stop: 0.05 },
    { dur: 0.48, hit: 0.14, next: 0.28, dmg: 25, stag: 2.6, cost: 7, lunge: 2.2, surge: 0.13, stop: 0.06 },
    { dur: 0.78, hit: 0.26, next: 0.56, dmg: 52, stag: 6.5, cost: 10, lunge: 3.2, surge: 0.32, stop: 0.105 } ],
    heavy: { dur: 0.82, hit: 0.25, next: 0.60, dmg: 46, punish: 87, stag: 12, cost: 19, lunge: 4.2, surge: 0.32, stop: 0.11 } },
  blades: { name: 'Twin blades', blurb: 'Very fast. Fills Surge quickly, staggers slowly.', reach: 3.45, link: 0.7, combo: [
    { dur: 0.32, hit: 0.075, next: 0.155, dmg: 13, stag: 1.0, cost: 4, lunge: 2.6, surge: 0.1, stop: 0.03 },
    { dur: 0.32, hit: 0.07, next: 0.15, dmg: 13, stag: 1.0, cost: 4, lunge: 1.8, surge: 0.1, stop: 0.03 },
    { dur: 0.32, hit: 0.075, next: 0.155, dmg: 14, stag: 1.0, cost: 4, lunge: 1.8, surge: 0.1, stop: 0.03 },
    { dur: 0.32, hit: 0.07, next: 0.15, dmg: 14, stag: 1.1, cost: 4, lunge: 1.8, surge: 0.1, stop: 0.035 },
    { dur: 0.38, hit: 0.1, next: 0.2, dmg: 19, stag: 1.6, cost: 5, lunge: 2.2, surge: 0.13, stop: 0.045 },
    { dur: 0.6, hit: 0.17, next: 0.42, dmg: 33, stag: 4, cost: 7, lunge: 3, surge: 0.32, stop: 0.09 } ],
    heavy: { dur: 0.66, hit: 0.19, next: 0.46, dmg: 38, punish: 51, stag: 6, cost: 16, lunge: 5, surge: 0.34, stop: 0.085 } },
  hammer: { name: 'Ink hammer', armor: 0.25, blurb: 'Slow and huge. Hits cannot stop your swing.', reach: 3.8, link: 1.2, combo: [
    { dur: 0.78, hit: 0.29, next: 0.5, dmg: 44, stag: 5.8, cost: 12, lunge: 3.4, surge: 0.24, stop: 0.09 },
    { dur: 0.78, hit: 0.27, next: 0.5, dmg: 45, stag: 6, cost: 12, lunge: 2.8, surge: 0.24, stop: 0.09 },
    { dur: 1.05, hit: 0.4, next: 0.74, dmg: 86, stag: 12, cost: 15, lunge: 3.6, surge: 0.45, stop: 0.14 } ],
    heavy: { dur: 1.06, hit: 0.35, next: 0.78, dmg: 84, punish: 118, stag: 16, cost: 24, lunge: 4.4, surge: 0.45, stop: 0.14 } },
};

export const TIERS = [
  { name: 'Initiate', blurb: 'The first fight.', hp: 1, dmg: 1, tempo: 1, gap: 1, xp: 1 },
  { name: 'Nightmare', blurb: 'Faster. Two new attacks, and his eye can lie.', hp: 1.18, dmg: 1.15, tempo: 0.92, gap: 0.82, xp: 1.6,
    add: [[{ w: 2, b: ['beam'] }, { w: 1, b: ['leap'] }], [{ w: 3, b: ['lie'] }, { w: 2, b: ['leap', 'sweep'] }, { w: 2, b: ['beam'] }], [{ w: 3, b: ['sweep', 'lie'] }, { w: 2, b: ['beam'], h: [2.6] }, { w: 2, b: ['leap', 'hammer'] }]] },
  { name: 'Unblinking', blurb: 'For people who have mastered him.', hp: 1.38, dmg: 1.32, tempo: 0.85, gap: 0.68, xp: 2.4,
    add: [[{ w: 2, b: ['beam'] }, { w: 2, b: ['leap'] }, { w: 2, b: ['lie'] }], [{ w: 3, b: ['lie', 'sweep'] }, { w: 2, b: ['leap', 'sweep'] }, { w: 2, b: ['beam'], h: [2.4] }], [{ w: 3, b: ['sweep', 'lie', 'hammer'] }, { w: 3, b: ['beam', 'lie'] }, { w: 3, b: ['leap', 'leap'] }]] },
];
export const STYLE = { step: [24, 54, 88, 120], names: ['', 'SHARP', 'FIERCE', 'SAVAGE', 'MONARCH'], dmg: [1, 1.05, 1.1, 1.16, 1.24], hold: 3.2, decay: 9, hurt: 45 };
export const PRACTICE = ['sweep', 'hammer', 'hand', 'erupt', 'lightning', 'gaze', 'clash', 'lie', 'beam', 'leap'];

export const BOSS = {
  id: 'hollow-eye', name: 'The Hollow Eye, Warden of the Torn Sky',
  // Compensate for committed swings and the loss of the windup interrupt across tiers.
  damageScale: 0.9,
  hp: 15000, stagger: 130, staggerTime: 5.0, staggerMul: 1.45, eyeMul: 1.55, body: 1.55, walk: 2.5, finisherAt: 0.10,
  phases: [
    { until: 0.65, tempo: 1.0,  gap: [0.85, 1.25], waves: 1, bolts: 5, rings: 2,
      strings: [ { w: 3, b: ['sweep'] }, { w: 3, b: ['hammer'] }, { w: 2, b: ['erupt'] }, { w: 2, b: [], h: [0] }, { w: 2, b: ['lightning'] }, { w: 1, b: ['gaze'], below: 0.88 } ] },
    { until: 0.30, tempo: 0.88, gap: [0.7, 1.05], waves: 2, bolts: 6, rings: 3, intro: [{ b: [], h: [0] }, { b: ['sweep', 'sweep'] }],
      strings: [ { w: 3, b: ['sweep', 'sweep'] }, { w: 3, b: ['sweep', 'hammer'] }, { w: 3, b: ['hammer'], h: [0.55] }, { w: 2, b: ['lightning'], h: [1.3] },
                 { w: 2, b: ['erupt', 'sweep'] }, { w: 2, b: ['sweep'], delay: 0.38 }, { w: 2, b: ['gaze'] }, { w: 2, b: ['clash'], cool: 22 } ] },
    { until: 0.0,  tempo: 0.74, gap: [0.5, 0.8], waves: 3, bolts: 8, rings: 4, intro: [{ b: ['hammer'] }, { b: ['sweep', 'sweep', 'hammer'] }],
      strings: [ { w: 3, b: ['sweep', 'sweep', 'hammer'] }, { w: 3, b: ['sweep', 'hammer'], h: [1.1] }, { w: 2, b: ['hammer', 'hammer'] }, { w: 2, b: ['erupt'], h: [1.2, 2.9] },
                 { w: 2, b: ['lightning', 'sweep'] }, { w: 2, b: ['gaze'] }, { w: 2, b: ['sweep', 'sweep'], delay: 0.3 }, { w: 2, b: ['clash'], cool: 22 } ] },
  ],
  opening: [ { b: ['sweep'] }, { b: ['hammer'] }, { b: [], h: [0] }, { b: ['erupt'] } ],
};

// What each finishing button leaves on him. Three strengths: an ordinary press, a well timed one, and white gold (after a parry
// or a perfect dodge). A finisher counts one step stronger. Mashing gets the first column.
export const MARKS = {
  light:    { id: 'burn',  t: [3, 4, 5], dps: [5, 24, 42] },            // he burns
  heavy:    { id: 'crack', t: [3, 4.5, 6], k: [0.04, 0.13, 0.22] },     // his armor is cracked: every hit hurts more
  rift:     { id: 'echo',  t: [5, 6, 7], n: [1, 2, 3], k: [0.2, 0.45, 0.7], wait: 0.28 }, // the tear repeats your next hits
  crescent: { id: 'slow',  t: [9, 9, 9], k: [1.08, 1.18, 1.28] },       // his next swing comes late
};

export const LEVEL = { max: 10, need: l => 70 + l * 38, str: 0.033, vit: 0.028, foc: 0.11 };

export const TRIALS = [
  { id: 'hand', text: 'Parry the Reaching Hand 3 times in one fight', test: s => s.handParries >= 3, xp: 90 },
  { id: 'pd', text: 'Land 6 perfect dodges in one fight', test: s => s.perfects >= 6, xp: 90 },
  { id: 'eye', text: 'Strike the exposed eye 12 times in one fight', test: s => s.eyeHits >= 12, xp: 90 },
];
