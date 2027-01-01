import { WEAPONS } from './data.js';

export const curses = [
  ['razor', 'Razor', 1, 'Parry & perfect windows −18%', { timing:.82 }],
  ['scarcity', 'Scarcity', 1, 'Two Boons per intermission draft', { cards:2 }],
  ['haste', 'Haste', 2, 'Boss actions 12% faster', { speed:1.12 }],
  ['frail', 'Frail', 2, 'Half rest healing · +15% damage taken', { heal:.5, damage:1.15 }],
  ['relentless', 'Relentless', 2, 'Staggers end 22% sooner', { stagger:.78 }],
  ['drought', 'Drought', 2, 'Surge gain −18%', { surge:.82 }],
  ['apex', 'Apex', 2, 'Echo Gaze · Feint-to-Silk · Quarry Aftershock', { apex:true }]
];
const maxHeat = curses.reduce((sum, [,,cost]) => sum + cost, 0);
export const unlocked = sv => sv.gauntlet?.completed >= 1;
export const multiplier = heat => 1 + .1 * heat;
export function modifiers(ids = []) {
  const mods = { heat:0, timing:1, cards:3, speed:1, heal:1, damage:1, stagger:1, surge:1 };
  for (const [id,,cost,,effect] of curses) if (ids.includes(id)) {
    mods.heat += cost;
    Object.assign(mods,effect);
  }
  return mods;
}
export function selectOaths(sv, ids) {
  sv.activeOaths = unlocked(sv) && Array.isArray(ids)
    ? curses.map(([id]) => id).filter(id => ids.includes(id)) : [];
  if (sv.activeOaths.length) sv.grace = false;
}
export function toggleGrace(sv) {
  sv.grace = !sv.grace;
  if (sv.grace) sv.activeOaths = [];
}
export function loadOaths(sv) {
  selectOaths(sv,sv.activeOaths);
  const clamp = h => Number.isInteger(h) ? Math.max(0,Math.min(maxHeat,h)) : 0;
  if (!Number.isSafeInteger(sv.apexClears) || sv.apexClears < 0) sv.apexClears = 0;
  sv.bestHeat = clamp(sv.bestHeat);
  const best = sv.bestHeatByWeapon;
  sv.bestHeatByWeapon = {};
  for (const id of Object.keys(WEAPONS)) {
    if (clamp(best?.[id])) sv.bestHeatByWeapon[id] = clamp(best[id]);
  }
}
