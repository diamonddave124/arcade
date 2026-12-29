// Move labels. The sim rotates v=0..2. Staging lives in scenes.js and links.js.
export const COMBOS = {
  'dodge>light': 'Burning Double',
  'parry>light': 'The Answer',
  'heavy>light': 'Aftershock',
  'rift>light': 'Echo',
  'crescent>light': 'Moonsplit',
  'grasp>light': 'Cut the Cord',
  'overdrive>light': 'First Light',
  'light>heavy': 'The Nail',
  'dodge>heavy': 'Meteor',
  'parry>heavy': 'Verdict',
  'rift>heavy': 'Landfall',
  'crescent>heavy': 'Moonfall',
  'grasp>heavy': 'Break the Floor',
  'overdrive>heavy': 'Skyfall',
  'light>rift': 'Needle',
  'heavy>rift': 'Riftquake',
  'dodge>rift': 'Ghost Road',
  'parry>rift': 'Stopped Clock',
  'crescent>rift': 'Wave Rider',
  'grasp>rift': 'Slingshot',
  'overdrive>rift': 'Blue Shift',
  'light>crescent': 'Twin Moons',
  'heavy>crescent': 'Split Earth',
  'dodge>crescent': 'Mirror Moon',
  'parry>crescent': 'White Moon',
  'rift>crescent': 'Crossmoon',
  'grasp>crescent': 'Reaper',
  'overdrive>crescent': 'Blue Tide',
  'light>grasp': 'Hook',
  'heavy>grasp': 'Uproot',
  'dodge>grasp': 'Ambush',
  'parry>grasp': 'Disarm',
  'rift>grasp': 'Noose',
  'crescent>grasp': 'Moon on a Leash',
  'overdrive>grasp': 'Undertow',
};
// The third different link in a row. The last button decides which one you get.
export const FINISHERS = { light: ['swords', 'Rain of Swords'], heavy: ['sun', 'Black Sun'], rift: ['horizon', 'Horizon'], crescent: ['wing', 'Ink Wing'], grasp: ['hands', 'Thousand Hands'] };
// Versions with a set piece of their own (pieces.js) are announced by their own name.
export const NAMES = {
  'rift>light:1': 'Firebird',
  'rift>light:2': 'Kaleidoscope',
  'light>rift:1': 'Zipper',
  'crescent>light:2': 'Boomerangs',
  'rift>crescent:2': 'Moonrise',
  'dodge>light:1': 'Ring of Fire',
  'dodge>light:2': 'Firefall',
  'parry>light:1': 'Judgement',
  'parry>light:2': 'Halo',
  'parry>heavy:1': 'Guillotine',
  'parry>heavy:2': 'Gavel',
  'parry>rift:2': 'Midnight',
  'parry>crescent:1': 'Moonbow',
  'parry>crescent:2': 'War Fan',
  'parry>grasp:1': 'Shackles',
  'parry>grasp:2': 'Stolen Blade',
  'light>heavy:2': 'Uppercut',
  'dodge>heavy:2': 'Timber',
  'rift>heavy:1': "Heaven's Fist",
  'rift>heavy:2': 'Pistons',
  'crescent>heavy:2': 'Pendulum',
  'grasp>heavy:1': 'Flail',
  'overdrive>heavy:1': 'Monolith',
  'heavy>rift:1': 'Maw',
  'heavy>crescent:1': 'Geode',
  'heavy>grasp:1': 'Grave Hand',
  'light>crescent:2': 'Firewheel',
  'grasp>crescent:2': 'Scissors',
  'overdrive>crescent:2': 'Waterspout',
  'crescent>rift:2': 'Flock',
  'crescent>grasp:2': 'Staple',
  'dodge>rift:1': 'Crossing',
  'grasp>rift:2': 'Inside Out',
  'rift>grasp:1': 'The Well',
  'light>grasp:2': 'Cage',
  'grasp>light:2': 'Fuse',
  'overdrive>grasp:2': 'Leviathan',
};

// ---------- the combo book ----------
export const SAYS = { light: 'Attack', heavy: 'Heavy', rift: 'Rift', crescent: 'Crescent', grasp: 'Grasp', dodge: 'Dodge', parry: 'Parry', overdrive: 'Overdrive' };
export const DOES = { light: 'sets him burning', heavy: 'cracks his armor, so every hit hurts more', rift: 'leaves a tear that repeats your next hits', crescent: 'makes his next swing come late', grasp: 'drags his head down where you can reach the eye' };
export const WINGS = { crimson: ['Crimson', '#b01c2a'], ashen: ['Ashen', '#7a68a8'], dawn: ['Dawn', '#e8b45a'], ember: ['Ember', '#f0701c'], basalt: ['Basalt', '#77706a'], void: ['Void', '#1f8f96'], moon: ['Moon', '#c4d6ee'], ink: ['Ink', '#2a1518'], monarch: ['Monarch', '#6a2fd0'] };
// one entry per name you can see on screen. key is id:v when that version has a name of its own
export const keyOf = (id, v) => NAMES[id + ':' + v] ? id + ':' + v : id;
export const BOOK = ['light', 'heavy', 'rift', 'crescent', 'grasp'].map((to, i) => ({ to, tab: SAYS[to], wings: ['ember', 'basalt', 'void', 'moon', 'ink'][i], rows: Object.keys(COMBOS).filter(id => id.endsWith('>' + to)).map(id => ({ from: SAYS[id.split('>')[0]], slots: [[id, COMBOS[id]], ...[0, 1, 2].filter(v => NAMES[id + ':' + v]).map(v => [id + ':' + v, NAMES[id + ':' + v]])] })) }));
BOOK.push({ to: 'fin', tab: 'Finishers', wings: 'monarch', rows: [...['light', 'heavy', 'rift', 'crescent', 'grasp'].map(to => ({ from: `Three different combos, last one ends with ${SAYS[to]}`, slots: [['fin:' + to, FINISHERS[to][1]]] })), { from: 'Attack three times, then Rift', slots: [['star', 'Falling Star']] }, { from: 'Crescent, then Heavy while the wave sticks', slots: [['shatter', 'Shatter']] }] });
export const pageOf = i => { const k = BOOK[i].rows.flatMap(r => r.slots.map(s => s[0])); return { keys: k, has: b => k.filter(x => b[x]).length }; };
export const BOOK_ALL = BOOK.reduce((a, _, i) => a + pageOf(i).keys.length, 0);
