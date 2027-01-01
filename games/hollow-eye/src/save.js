import { loadOaths } from './oaths.js';
import { BOSS } from './data.js';
import { bossOf } from './duel.js';
import { aspectOf } from './aspects.js';
import { bestGrade, migrateRecords } from './mastery.js';
import { unlockWings } from './combos.js';
import { loadProgress } from './progression.js';

// ---------- save (works without storage) ----------
const KEY = 'hollow-eye-1';
export function loadSave() {
  const FRESH = { grace: false, graceStacks: 0, tutorialDone: false, selectedBoss: BOSS.id, bladeBests: {}, stingBests: {}, selectedAspect: 'warden', aspectBests: {}, lvl: 1, xp: 0, pts: 0, str: 0, vit: 0, foc: 0, best: 0, bestRank: '', bestGrade: '', wins: 0, tries: 0, trials: {}, seen: {}, sound: true, reduced: false, weapon: 'sword', tier: 0, tierMax: 0, look: 'crimson', looks: ['crimson'], lay: {}, bests: {}, book: {}, fresh: 0 };
  let sv = FRESH;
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
  loadProgress(sv);
  loadOaths(sv);
  return sv;
}
export function saveGame(sv) {
  try { localStorage.setItem(KEY, JSON.stringify(sv)); } catch (e) {}
}
