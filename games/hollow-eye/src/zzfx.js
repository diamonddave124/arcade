// Compact ZzFX parameter subset (Frank Force's ZzFX Micro format).
// Write straight into the game's seeded mono buffer, including in the worker.
// Presets omit pitch jump and repeat. Slide is in kHz/s.
function zzfx(k, rate, [volume, randomness, frequency, attack, sustain, release,
  shape = 0, curve = 1, slide = 0, deltaSlide = 0, , , , noise = 0]) {
  const pitch = frequency * (1 + randomness * (2*k.r()-1));
  const end = attack + sustain + release;
  let phase = 0;
  for (let i=0; i<k.n; i++) {
    const t = i/rate;
    if (t >= end) break;
    const envelope = Math.min(1, t/attack, (end-t)/release);
    const hz = Math.max(35, pitch + 1000*t*(slide + 500*t*deltaSlide));
    phase += hz/rate * (1 + noise*(2*k.r()-1));
    const wave = shape === 1 ? 1-4*Math.abs(phase%1-.5) : Math.sin(2*Math.PI*phase);
    k.b[i] += volume * envelope * Math.sign(wave) * Math.abs(wave)**curve;
  }
}

// The normal sound bank sets loudness. Each layer shares one playback voice.
export function arcade(rate) {
  const cue = (seconds, db, ...layers) => [seconds, db, 3, .05, k => {
    for (const layer of layers) zzfx(k, rate, layer);
  }];
  const air = (hz, up, tail, slide) =>
    [1,.06,hz,up,0,tail,0,1,slide,0,0,0,0,.96];
  const drop = (hz, tail, slide) => [1,.03,hz,.002,.008,tail,1,1.4,slide];
  const ring = (hz, tail, gain) => [gain,.008,hz,.001,0,tail,0,1,-.04];
  const steel = hz => cue(.44,-17, air(4800,.001,.025,-90),
    ring(hz,.42,.78),ring(hz*1.53,.24,.52),ring(hz*2.64,.12,.29));
  const slam = (hz, edge) => cue(.46,-16,drop(hz,.38,-.66),
    drop(hz*1.6,.17,-1.8),air(3100,.001,.065,-35),ring(edge,.32,.38));
  return {
    swing: cue(.18,-26, air(2050,.036,.14,-9),ring(990,.075,.17)),
    swingB: cue(.13,-27, air(3400,.023,.10,-21)),
    hit: cue(.17,-20, drop(360,.15,-2),air(3400,.001,.045,-56),ring(1740,.09,.39)),
    hitB: cue(.13,-21, drop(460,.11,-3),air(4700,.001,.04,-75)),
    hitH: cue(.3,-18, drop(260,.28,-.81),air(2300,.002,.07,-28)),
    punish: slam(223,890),
    finSwords: slam(205,1520), finSun: slam(176,680),
    finHorizon: slam(192,1160), finWing: slam(215,1940),
    parry: steel(1680), deflect: steel(1160),
    hurt: cue(.17,-19,drop(195,.15,-.95),air(750,.001,.055,-10))
  };
}
