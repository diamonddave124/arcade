// Beats belong to the committing action. Clearing that action (break, phase,
// END IT or reset) also discards its warning and its only damage source.
export function echoCommit(id) {
  return id === 'sweep' || id === 'hammer' || id === 'beam';
}

export function echoGaze(s,c) {
  if (!echoCommit(c.id) || c.stage < (c.id === 'hammer' ? 2 : 3)) return;
  // A retreat still has to answer the gaze. Give the far camera a longer read.
  const warn = {close:.79, mid:.84, far:.9}[s.distanceBand()];
  c.pulse = {t:0,warn,x:s.b.x,z:s.b.z};
  s.emit('tell',{id:'echo',parry:true,dur:warn});
}

export function aftershock(s,c) {
  const {id} = c;
  if (id !== 'impale' && id !== 'crusher' && id !== 'quarry' &&
      !(id === 'skitter' && !s.b.queue.length) &&
      !(id === 'clamp' && s.b.last === 'skitter clamp')) return;
  // Mark the hunter once at impact. Even under Haste, walking clears the rim.
  c.pulse = {t:0,warn:.93,x:s.p.x,z:s.p.z,r:2.4};
  c.end = Math.max(c.end,c.t+c.pulse.warn+.4);
  s.emit('aftershock',c.pulse);
}

export function stepPulse(s,c,dt) {
  const q = c.pulse;
  q.t += dt;
  if (s.eye && !q.glint && q.t >= q.warn-.31) {
    q.glint = true;
    s.emit('glint',{x:q.x,z:q.z,echo:true});
  }
  if (q.t < q.warn) return;
  c.pulse = null;
  s.emit('pulse',q);
  if (s.eye) {
    // A second timed catch cashes in the first parry's riposte.
    const counter = s.p.rip > 0;
    if (s.strike('gaze',18,q.x,q.z,true) === 'parried' && counter) s.addStag(80);
  } else if (Math.hypot(s.p.x-q.x,s.p.z-q.z) < q.r) s.strike(c.id,18,q.x,q.z,false);
}
