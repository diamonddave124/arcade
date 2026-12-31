// Input roles stay stable for controls and saves. A Surge recipe belongs to
// just one kit, even when another kit uses the same two physical buttons.
function kit(name, skills, ink, hot, accent, passive, basics, mechanic, rows, signature) {
  const id = name.toLowerCase();
  const moves = {};
  for (const [pair, move, effect] of rows) {
    moves[pair] = { key: id + ':' + pair, name: move, effect };
  }
  const pairs = new Set([...basics, ...Object.keys(moves)]);
  const fin = { key: id + ':fin', name: signature[0], effect: signature[1] };
  return { id, name, skills, ink, hot, accent, passive, mechanic, moves, fin, pairs,
    starters: new Set([...pairs].map(pair => pair.split('>')[0])) };
}
export const ASPECTS = {
  warden: kit('Warden', { rift: 'WARD', crescent: 'LANCE', overdrive: 'AEGIS' },
    0xffbf47, 0xfffae6, '#ffdc91', 'Counter · +1 HP per parry',
    ['parry>light','parry>heavy','dodge>light','dodge>heavy'],
    'Catch a hit with WARD to power your counter. LANCE pins Judged.', [
      ['rift>light', 'Riposte', 'Twin thrusts · faster on counter'],
      ['rift>heavy', 'Verdict', 'Execution cut · stronger on counter'],
      ['rift>crescent', 'Bastion', 'Shock lance · pins Judged'],
      ['crescent>light', 'Sanctuary', 'Flash to the spear and impale'],
      ['crescent>heavy', 'Judgement', 'Burst the spear for posture']
    ], ['Crownfall', 'Orbiting swords rain down']),
  breaker: kit('Breaker', { rift: 'CHARGE', crescent: 'QUAKE', overdrive: 'WRATH' },
    0xc31630, 0xffad51, '#ff8974', 'Impact · +0.3 Surge per stagger',
    ['light>heavy','dodge>heavy','parry>heavy','heavy>light'],
    'CHARGE carries momentum. QUAKE lodges magma spikes for Heavy.', [
      ['rift>light', 'Battering Ram', 'Armored bash · breaks posture'],
      ['rift>heavy', 'Ruin', 'Rushing overhead cleave'],
      ['rift>crescent', 'Faultline', 'Cross of ember spikes'],
      ['crescent>light', 'Cinder Crush', 'Rising cut · molten shards'],
      ['crescent>heavy', 'Cataclysm', 'Erupt the lodged spikes']
    ], ['Anvil', 'Meteor slam · fiery rings']),
  weaver: kit('Weaver', { rift: 'RIFT', crescent: 'SIGIL', overdrive: 'PHASE' },
    0x255dff, 0xfff4dc, '#91baff', 'Echo · +0.1 Surge per repeat', [],
    'RIFT anchors a clone. SIGIL opens a portal with three volleys.', [
      ['rift>light', 'Mirror Cut', 'Strike together from both sides'],
      ['rift>heavy', 'Phantom Rend', 'Clone cleaves 0.22s later'],
      ['crescent>light', 'Thread Barrage', 'Fan out all remaining blades'],
      ['crescent>heavy', 'Collapse', 'Implode the portal'],
      ['crescent>rift', 'Loom', 'Warp through the portal']
    ], ['Eclipse', 'Six clones converge in slow time'])
};
export const aspectOf = id => Object.prototype.hasOwnProperty.call(ASPECTS, id) ? id : 'warden';
