import { STING } from './sting.js';
import { BLADE } from './duel.js';
// Results only. Use the same whole seconds as the per-tier time records.
const grades = ['C', 'B', 'A', 'S'];
export function bestGrade(a, b) {
  return grades.indexOf(b) > grades.indexOf(a) ? b : a;
}

export function mastery(s, seconds, boss) {
  const damage = Math.round(s.damageTaken);
  const speed = seconds <= 80 ? 3 : seconds <= 110 ? 2 : seconds <= 150 ? 1 : 0;
  const defense = s.hits <= 1 && damage <= 30 ? 3 : s.hits <= 4 && damage <= 100 ? 2 :
    s.hits <= 7 && damage <= 160 ? 1 : 0;
  const parry = s.parries >= 5 ? 2 : s.parries >= 2 ? 1 : 0;
  const heavy = s.punishes >= 3 ? 2 : s.punishes >= 1 ? 1 : 0;
  const style = s.top >= 4 ? 2 : s.top >= 2 ? 1 : 0;
  const score = speed + defense + parry + heavy + style;
  const rank = score >= 10 ? 'S' : score >= 7 ? 'A' : score >= 4 ? 'B' : 'C';
  let tip = '';
  if (rank !== 'S') {
    // Suggest a reachable scoring step, prioritizing unused combat options.
    if (!heavy) tip = boss === STING ? 'Parry the tail plunge, then tap Heavy.' : boss === BLADE ? 'Tap Heavy when the blade drops.' : 'Tap Heavy when the eye drops.';
    else if (!parry) tip = 'Parry two white flashes.';
    else if (defense < 2) tip = 'Dodge red attacks to cut damage.';
    else if (speed < 2) tip = 'Aim for a clear in 110s or less.';
    else if (style < 2) tip = 'Chain different moves to reach Monarch.';
    else if (heavy < 2) tip = 'Land three Heavy punishes.';
    else tip = 'Land five parries.';
  }
  return { rank, tip };
}

// Legacy bests pair the fastest time with its own rank. Keep those tuples
// intact and track independent time and grade maxima for each Aspect.
export function migrateRecords(sv) {
  const records = sv.aspectBests;
  if (!records.warden) {
    records.warden = {};
    for (const [tier, record] of Object.entries(sv.bests)) {
      if (record?.[0]) records.warden[tier] = { time: record[0], grade: bestGrade('', record[1]) };
    }
    // A global grade can only be attributed when there's just one cleared tier.
    const tiers = Object.values(records.warden);
    if (tiers.length === 1) tiers[0].grade = bestGrade(tiers[0].grade, sv.bestGrade);
  }
}

// Eye records stay in place for older builds. A Blade clear must never
// populate the legacy global grade or fastest-time tuples.
export function recordsFor(sv) {
  if (sv.selectedBoss === STING) return sv.stingBests;
  return sv.selectedBoss === BLADE ? sv.bladeBests : sv.aspectBests;
}

// A best grade and a fastest clear may come from different kits or tiers.
export function bossRecord(sv) {
  const eye = sv.selectedBoss !== BLADE && sv.selectedBoss !== STING;
  let grade = eye ? bestGrade('', sv.bestGrade) : '';
  let time = eye && sv.best || Infinity;
  for (const tiers of Object.values(recordsFor(sv))) {
    for (const r of Object.values(tiers || {})) {
      grade = bestGrade(grade, r?.grade);
      if (r?.time > 0) time = Math.min(time, r.time);
    }
  }
  if (eye) for (const tuple of Object.values(sv.bests)) {
    if (tuple?.[0] > 0) time = Math.min(time, tuple[0]);
  }
  return { grade: grade || '—', time: Number.isFinite(time) ? time + 's' : '—' };
}

export function recordClear(sv, time, rank, splits) {
  const records = recordsFor(sv)[sv.selectedAspect] ??= {};
  const old = records[sv.tier] || {};
  const grade = bestGrade(old.grade, rank);
  const fastest = !old.time || time < old.time;
  records[sv.tier] = { ...old, time: fastest ? time : old.time, grade };
  if (splits && (fastest || (time === old.time && !old.splits))) records[sv.tier].splits = splits;
  else if (fastest) delete records[sv.tier].splits;
  if (sv.selectedBoss === BLADE || sv.selectedBoss === STING) return grade !== old.grade;
  sv.bestGrade = bestGrade(sv.bestGrade, rank);
  if (!sv.bests[sv.tier]?.[0] || time < sv.bests[sv.tier][0]) sv.bests[sv.tier] = [time, rank];
  if (sv.tier === 0) [sv.best, sv.bestRank] = sv.bests[0];
  return grade !== old.grade;
}
