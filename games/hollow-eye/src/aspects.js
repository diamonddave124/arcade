// All variants of a pair stay together. Book discovery and wing rewards remain shared.
function kit(name, skills, ink, hot, accent, passive, links, finishers, special) {
  const pairs = new Set(links.split(/\s+/));
  return { name, skills, ink, hot, accent, passive, pairs, finishers, special,
    starters: new Set([...pairs].map(id => id.split('>')[0])) };
}
export const ASPECTS = {
  warden: kit('Warden', { rift: 'Aegis Step', crescent: 'Judgement Arc', overdrive: 'Sanctum Focus' },
    0xffbf47, 0xfffae6, '#ffdc91', 'Counter · +1 HP per parry',
    'parry>light parry>heavy parry>rift parry>crescent dodge>light dodge>heavy dodge>rift dodge>crescent light>rift rift>light',
    ['light', 'rift'], 'star'),
  breaker: kit('Breaker', { rift: 'Cinder Lunge', crescent: 'Sundering Wave', overdrive: 'Cataclysm' },
    0xc31630, 0xffad51, '#ff8974', 'Shatter · +0.3 Surge per stagger',
    'light>heavy dodge>heavy parry>heavy rift>heavy crescent>heavy overdrive>heavy heavy>light rift>light heavy>rift heavy>crescent light>crescent crescent>light rift>crescent',
    ['heavy', 'crescent'], 'shatter'),
  weaver: kit('Weaver', { rift: 'The Rift', crescent: 'Twin Tide', overdrive: 'Overdrive' },
    0x255dff, 0xfff4dc, '#91baff', 'Echo · +0.1 Surge per repeat',
    'overdrive>light overdrive>heavy overdrive>rift overdrive>crescent light>rift heavy>rift dodge>rift crescent>rift rift>light rift>heavy rift>crescent',
    ['rift', 'crescent'], 'star')
};
export const aspectOf = id => Object.prototype.hasOwnProperty.call(ASPECTS, id) ? id : 'warden';
export function owns(kit, key) {
  if (key.startsWith('fin:')) return kit.finishers.includes(key.slice(4));
  return kit.special === key || kit.pairs.has(key.split(':')[0]);
}
