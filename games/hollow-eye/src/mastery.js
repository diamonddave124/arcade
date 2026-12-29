// Results only. Use the same whole seconds as the per-tier time records.
const grades = ['C', 'B', 'A', 'S'];
export function bestGrade(a, b) {
  return grades.indexOf(b) > grades.indexOf(a) ? b : a;
}

export function mastery(s, seconds) {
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
    if (!heavy) tip = 'Tap Heavy when the eye drops.';
    else if (!parry) tip = 'Parry two white flashes.';
    else if (defense < 2) tip = 'Dodge red attacks to cut damage.';
    else if (speed < 2) tip = 'Aim for a clear in 110s or less.';
    else if (style < 2) tip = 'Chain different moves to reach Monarch.';
    else if (heavy < 2) tip = 'Land three Heavy punishes.';
    else tip = 'Land five parries.';
  }
  return { rank, tip };
}
