// Signed edge offset (negative = from left), bottom, base diameter, optional scale.
// Keep the first three fields of hollow-eye-1, including legacy custom diameters.
export const controls = [
  ['light', 'ATTACK', 80, 62, 88], ['dodge', 'DODGE', 14, 18, 68],
  ['guard', 'PARRY', 12, 112, 70], ['heavy', 'HEAVY', 180, 34, 62],
  ['s1', 'RIFT', 98, 164, 50], ['s2', 'CRESCENT', 164, 128, 50],
  ['s3', 'OVERDRIVE', 22, 194, 56], ['heal', 'HEAL', -34, 158, 56]
];
const bound = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const scaleOf = v => bound(Number.isFinite(v) ? v : 1, .75, 1.35);

export function readControls(saved, width) {
  return controls.map(([id, , r, b, base]) => {
    const old = saved[id];
    if (Array.isArray(old) && old.length >= 3 && old.slice(0, 3).every(Number.isFinite)) {
      [r, b, base] = old;
      base = bound(base, 38, 130);
    }
    const scale = scaleOf(old?.[3]), radius = base * scale / 2;
    return { id, base, scale, radius, left: r < 0, x: r < 0 ? radius - r : width - r - radius, y: b + radius };
  });
}

export function encode(c, width) {
  return [c.left ? c.radius - c.x : width - c.x - c.radius, c.y - c.radius, c.base, c.scale];
}

function scaled(c, delta) {
  const scale = scaleOf(Math.round((c.scale + delta) * 100) / 100);
  return { ...c, scale, radius: c.base * scale / 2 };
}

// In HUD units, origin at the bottom left of the dashed frame. Allow for
// the touch halos, the resting stick and the boss name, marks and bars.
export function fit(c, frame, placed) {
  const { width, height, bossLeft, bossRight } = frame, r = c.radius, pad = r + 6;
  const x = bound(c.x, pad, width - pad), y = bound(c.y, pad, height - pad);
  // Converting centers back to saved edge offsets can round a tangent
  // against the boss or another button a few ulps inside its clearance.
  const eps = 1e-7;
  const free = (a, b) => a >= pad && a <= width - pad && b >= pad && b <= height - pad &&
    (b >= 84 + pad - eps || a + pad <= bossLeft + eps || a - pad >= bossRight - eps) &&
    Math.hypot(a - 98, b - 80) >= 56 + pad - eps &&
    placed.every(p => Math.hypot(a - p.x, b - p.y) >= r + p.radius + 10 - eps);
  if (free(x, y)) return { ...c, x, y };
  // Only search on collisions. Prefer a nearby opening over pushing other
  // controls out of the way when dragging or enlarging a single button.
  for (let d = 2; d < width + height; d += 2) {
    for (let i = 0; i < 48; i++) {
      const angle = i * Math.PI / 24;
      const a = x + d * Math.cos(angle), b = y + d * Math.sin(angle);
      if (free(a, b)) return { ...c, x: a, y: b };
    }
  }
  return null;
}

export function arrange(items, frame) {
  const placed = [];
  for (const c of items) {
    const p = fit(c, frame, placed);
    if (!p) return null;
    placed.push(p);
  }
  return placed;
}

// Share the extra space between neighbors as the group grows. Otherwise
// the first large button can pin a smaller one against the edge and force
// it to jump to the opposite side of the cluster.
export function resize(items, delta, frame, selected) {
  const next = items.map(c => !selected || c.id === selected ? scaled(c, delta) : { ...c });
  for (let pass = 0; pass < 48; pass++) {
    let shifted = false;
    for (const [i, c] of next.entries()) {
      for (let j = 0; j < i; j++) {
        const p = next[j], dx = c.x - p.x, dy = c.y - p.y;
        const d = Math.hypot(dx, dy), gap = c.radius + p.radius + 10 - d;
        if (gap <= 0 || !d) continue;
        const k = (gap + .5) / (2 * d);
        c.x += dx * k;
        c.y += dy * k;
        p.x -= dx * k;
        p.y -= dy * k;
        shifted = true;
      }
    }
    if (!shifted) break;
    for (const c of next) {
      const pad = c.radius + 6;
      c.x = bound(c.x, pad, frame.width - pad);
      c.y = bound(c.y, pad, frame.height - pad);
      const l = frame.bossLeft - pad, r = frame.bossRight + pad, top = 84 + pad;
      if (c.y < top && c.x > l && c.x < r) {
        const edge = c.x - l < r - c.x ? l : r;
        if (Math.abs(edge - c.x) < top - c.y) c.x = edge;
        else c.y = top;
      }
    }
  }
  return arrange(next, frame);
}
