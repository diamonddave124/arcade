import { multiplier } from './oaths.js';

// Permanent purchases change draft eligibility or presentation only.
export const vault = { dying:60, quicksilver:80, crown:100, tithe:120 };
export const palettes = {
  standard: { name:'Standard', cost:0 },
  obsidian: { name:'Obsidian Gold', cost:80, ink:0xcd831e, hot:0xffed98 },
  crimson: { name:'Crimson Eclipse', cost:110, ink:0xda123b, hot:0xff9d75 },
  celestial: { name:'Celestial Bone', cost:140, ink:0x84caff, hot:0xfff7db }
};
export const goals = {
  parries: ['Land 4 parries',4],
  perfects: ['3 perfect dodges',3],
  combos: ['2 exclusive combos',2],
  fins: ['Fire a signature',1],
  breaks: ['Break posture twice',2],
  punishes: ['2 heavy punishes',2],
  execs: ['Use Break',1],
  eyeHits: ['6 weak-point hits',6],
  stripped: ['Strip 50% boss HP',.5],
  rounds: ['Clear a boss',1],
  advance: ['Gauntlet round 2',1],
  altar: ['Take Vow or Greed',1]
};
const known = (map,id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(map,id);
function fill(active, exclude = active) {
  const pool = Object.keys(goals).filter(id => !exclude.includes(id));
  while (active.length < 3) active.push(...pool.splice(Math.floor(Math.random()*pool.length),1));
  return active;
}
export function loadProgress(sv) {
  const unique = a => Array.isArray(a) ? [...new Set(a)] : [];
  if (!Number.isSafeInteger(sv.embers) || sv.embers < 0) sv.embers = 0;
  // Stable first set even before the first save. Completed slots then rotate randomly.
  sv.bounties ??= ['parries','combos','stripped'];
  sv.bounties = fill(unique(sv.bounties).filter(id => known(goals,id)).slice(0,3));
  sv.vaultUnlocks = unique(sv.vaultUnlocks).filter(id => known(vault,id) || known(palettes,id));
  if (!known(palettes,sv.palette) || !sv.vaultUnlocks.includes(sv.palette)) sv.palette = 'standard';
}
export function purchase(sv,id) {
  const paint = known(palettes,id);
  if (!paint && !known(vault,id)) return false;
  const price = paint ? palettes[id].cost : vault[id];
  if (price && !sv.vaultUnlocks.includes(id)) {
    if (sv.embers < price) return false;
    sv.embers -= price;
    sv.vaultUnlocks.push(id);
  } else if (!paint || sv.palette === id) return false;
  if (paint) sv.palette = id;
  return true;
}

// Accumulate landed actions through the entire Gauntlet.
export function tally(sim, win, run) {
  const total = run ? (run.total ??= {}) : {};
  for (const id of Object.keys(goals)) {
    total[id] = (total[id] || 0) + (sim.s[id] || 0);
  }
  total.stripped += win ? 1 : 1 - sim.b.hp/sim.b.maxHp;
  total.rounds += Number(win);
  if (run && win) total.advance = 1;
  if (run?.risk) total.altar = 1;
  return total;
}
export function payout(sv, total, grace, heat = 0) {
  const base = 5 + 20*total.stripped + 2*(total.parries+total.perfects) + 10*total.rounds;
  const done = sv.bounties.filter(id => total[id] >= goals[id][1]);
  const bonus = done.length * 12;
  const reward = Math.round(base*(grace ? 1 : 1.2)) + bonus;
  const earned = Math.round(reward * multiplier(grace ? 0 : heat));
  sv.embers += earned;
  sv.bounties = fill(sv.bounties.filter(id => !done.includes(id)),sv.bounties);
  return { earned, bonus, done };
}
