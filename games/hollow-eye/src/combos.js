import { ASPECTS } from './aspects.js';

// Weapon-only links retain their original staging and legacy save keys.
export const COMBOS = {
  'dodge>light': 'Burning Double', 'parry>light': 'The Answer',
  'heavy>light': 'Aftershock', 'light>heavy': 'The Nail',
  'dodge>heavy': 'Meteor', 'parry>heavy': 'Reversal'
};
export const NAMES = {
  'dodge>light:1': 'Ring of Fire', 'dodge>light:2': 'Firefall',
  'parry>light:1': 'Reprisal', 'parry>light:2': 'Halo',
  'parry>heavy:1': 'Guillotine', 'parry>heavy:2': 'Gavel',
  'light>heavy:2': 'Uppercut', 'dodge>heavy:2': 'Timber'
};
export const SAYS = { light: 'Attack', heavy: 'Heavy', dodge: 'Dodge', parry: 'Parry' };
export const EFFECT = { light: 'Burning wound', heavy: 'Armor cracked' };
export const WINGS = { crimson: ['Crimson', '#b01c2a'], ashen: ['Ashen', '#7a68a8'], dawn: ['Dawn', '#e8b45a'], ember: ['Ember', '#f0701c'], basalt: ['Basalt', '#77706a'], void: ['Void', '#1f8f96'], moon: ['Moon', '#c4d6ee'], ink: ['Ink', '#2a1518'], monarch: ['Monarch', '#6a2fd0'] };
export const keyOf = (id, v) => NAMES[id + ':' + v] ? id + ':' + v : id;
// Unnamed visuals share the base entry. Only a landed hit fills the book.
export function nextVariant(id, book, start) {
  for (let i = 0; i < 3; i++) {
    const v = (start + i) % 3;
    if (!book[keyOf(id, v)]) return v;
  }
  return start;
}

export const BOOK = Object.values(ASPECTS).map((kit, i) => {
  const labels = { ...SAYS, ...kit.skills };
  const rows = Object.entries(kit.moves).map(([pair, move]) => ({
    ...move, recipe: pair.split('>').map(role => labels[role]).join(' → ')
  }));
  rows.push({ ...kit.fin, recipe: labels.overdrive + ' + any pair' });
  return { kit, rows, wings: ['moon', 'ember', 'void'][i] };
});
export const pageOf = i => {
  const keys = BOOK[i].rows.map(r => r.key);
  return { keys, has: book => keys.filter(key => book[key]).length };
};
export const BOOK_ALL = BOOK.reduce((n, page) => n + page.rows.length, 0);

// Preserve every earned color. Keep the other page rewards attainable too.
export function unlockWings(sv) {
  const unlocked = [];
  const grant = id => {
    if (sv.looks.includes(id)) return;
    sv.looks.push(id);
    unlocked.push(WINGS[id][0]);
  };
  let complete = 0;
  BOOK.forEach(({ wings }, i) => {
    const page = pageOf(i);
    if (page.has(sv.book) === page.keys.length) { grant(wings); complete++; }
  });
  if (BOOK.every(({kit}) => sv.book[kit.fin.key])) grant('basalt');
  if (complete === BOOK.length) grant('monarch');
  return unlocked;
}
