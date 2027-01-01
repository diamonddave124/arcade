import { curses, modifiers, selectOaths, unlocked } from './oaths.js';
import { goals, vault } from './progression.js';
import { boons, duos } from './boons.js';
import { WEAPONS } from './data.js';

const altar = {
  mend: { name:'MEND', icon:'✚', text:'+45% HP and one flask' },
  greed: { name:'GREED', icon:'✦', text:'Draft one extra Boon' },
  vow: { ...boons.vow, name:'VOW' }
};
const prompts = { opening:'Choose a primer', second:'Choose a Boon', altar:'The Altar', greed:'Choose an extra Boon', final:'Choose your final Boon' };
export function clock(t) {
  return Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2,'0');
}
export const icons = run => run.owned.map(id => boons[id].icon).join(' ');
const heading = run => `<small>The Shattered Gauntlet · ${WEAPONS[run.weapon].name} · ${run.aspect}${run.grace ? ' · GRACE' : ''}</small>`;
export const special = id => duos[id] ? 'DUO' : vault[id] ? 'VAULT' : '';
export function banner(reward,sv) {
  if (!reward) return '';
  const {earned,bonus,done} = reward;
  const details = done.map(id => goals[id][0]).join(' · ');
  return `<div class="payout"><b>+${earned} Embers</b>
    <span>${bonus ? 'Bounty +'+bonus+' · '+details : 'Spend in Prepare · Ember Vault'}</span>
    <b>${sv.embers} total</b></div>`;
}
export function draft(ui, run, choose, leave, guardedTap) {
  const hand = run.draft();
  const cards = hand.map(id => {
    const c = altar[id] || boons[id];
    const text = id === 'mend' && run.mods.heal < 1 ? '+22.5% HP and one flask'
      : id === 'rift' && !run.synergy(id) ? 'SIGIL boosts combo bonus +50%' : c.text;
    return `<button data-pick="${id}" data-type="${special(id)}"><i>${c.icon}</i><b>${c.name}</b><span>${text}</span>
      <em>${special(id) || (run.synergy(id) ? 'SYNERGY' : '')}</em></button>`;
  }).join('');
  ui.screen(`<div class="veil runVeil"><section class="panel gauntlet">${heading(run)}
    <h2>${prompts[run.stage]}</h2><div class="draft${hand.length === 2 ? ' pair' : ''}">${cards}</div>
    <footer><button class="b s" id="leaveRun">Exit</button>
      <span>Round ${run.round} / 3 · ${run.boss.name}</span>
      <span>${run.hp == null ? '100' : Math.ceil(100*run.hp/run.maxHp)}% HP · ${run.flasks} flasks</span>
    </footer></section></div>`);
  guardedTap('[data-pick]', b => {
    const panel = b.closest('.gauntlet');
    if (panel.querySelector('.chosen')) return;
    b.classList.add('chosen');
    for (const button of panel.querySelectorAll('button')) button.disabled = true;
    setTimeout(() => { if (b.isConnected) choose(b.dataset.pick); }, 250);
  });
  ui.tap('#leaveRun',leave);
}
export function recap(ui, run, win, again, leave) {
  const result = !win ? 'Fell in round '+run.round+' / 3' : run.grace ? 'GRACE CLEAR' : 'Gauntlet Mastery · '+run.grade;
  ui.screen(`<div class="veil runVeil"><section class="panel gauntlet">${heading(run)}
    <h2>${result}${win && run.mods.apex ? ' <small class="apexBadge">Apex Clear</small>' : ''}</h2><p>${clock(Math.round(run.seconds))} · ${run.hits} hits taken · ${win ? 'Cleared ' : ''}${heatLabel(run.heat)}</p>
    ${banner(run.payout,ui.app.sv)}
    <div class="build">${run.owned.map(id => `<span>${boons[id].icon} &nbsp;${boons[id].name}</span>`).join('')}</div>
    <footer><button class="b s" id="leaveRun">Home</button>
    <button class="b p" id="againRun">RUN AGAIN</button></footer></section></div>`);
  ui.tap('#leaveRun',leave);
  ui.tap('#againRun',again);
}


const heatLabel = heat => `HEAT ${heat} · +${10*heat}% EMBERS`;
export function oathTrigger(sv) {
  const heat = modifiers(sv.activeOaths).heat;
  return unlocked(sv)
    ? `<button id="oaths">OATHS · HEAT ${heat}<br>+${10*heat}% EMBERS</button>`
    : '<button id="oaths" disabled>OATHS · LOCKED<br>Clear Gauntlet to unlock Oaths</button>';
}
export function oathDrawer(panel,sv,on,back) {
  let disabledGrace = false;
  panel.classList.add('vault','oaths');
  function render() {
    const ids = sv.activeOaths;
    const heat = modifiers(ids).heat;
    panel.innerHTML = `<header><h2>Oath Curses</h2><b>${heatLabel(heat)}</b>
      <button class="b s" data-oath="close">Back to Prepare</button></header>
      <div>${curses.map(([id,name,cost,text]) => `<button data-oath="${id}" aria-pressed="${ids.includes(id)}">
        <b>${name}</b><span>${text}</span><strong>${ids.includes(id) ? '✓ ' : ''}+${cost} HEAT</strong></button>`).join('')}</div>
      <header><button class="b s" data-oath="clear">Clear Oaths</button>
      <b>${disabledGrace ? 'GRACE turned off' : 'Oaths disable GRACE'}</b>
      <span>Best Heat · ${sv.bestHeat}</span></header>`;
    on.guardedTap('[data-oath]', b => {
      const id = b.dataset.oath;
      if (id === 'close') return back();
      const grace = sv.grace;
      selectOaths(sv,id === 'clear' ? [] : ids.includes(id) ? ids.filter(x => x !== id) : [...ids,id]);
      disabledGrace ||= grace && !sv.grace;
      on.sfx();
      on.save();
      render();
    });
  }
  render();
}
