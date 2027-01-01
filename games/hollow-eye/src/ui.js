import { toggleGrace } from './oaths.js';
import { goals, vault, palettes, purchase } from './progression.js';
import { banner, special, oathDrawer, oathTrigger } from './gauntlet-ui.js';
import { boons } from './boons.js';
import { reduction } from './gauntlet.js';
import { STING } from './sting.js';
import { controls, readControls, encode, fit, arrange, resize } from './controls.js';
import { BLADE, encounter, encounters, bladeStrings, stringName } from './duel.js';
import { bestGrade, recordsFor, bossRecord } from './mastery.js';
import { ASPECTS } from './aspects.js';
import { PLAYER as P, LEVEL, TRIALS, BOSS, WEAPONS, TIERS, STYLE } from './data.js'; import { BOOK, BOOK_ALL, SAYS, WINGS, pageOf } from './combos.js';
const tutorial = sv => `<button class="b s${sv.tutorialDone ? '' : ' untried'}" id="tutorial">TUTORIAL</button>`;
const tryAspect = '<button class="b s" id="tryAspect">TRY ASPECT</button>';
const MK = {
  magma: 'M2 20 4 8l5 8 3-14 3 14 5-8 2 12z',
  portal: 'M12 2a7 10 0 1 0 .1 0M12 6v12',
  clone: 'M9 3 2 18h7l4-9zM16 4l-6 17h12z',
  judged: 'M3 21 16 8M12 8l10-6-6 10zM5 15l4 4', burn: 'M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-4 3-7 2 1 2 3 2 5 2-3 2-7 1-11z', crack: 'M4 4h16v9l-8 8-8-8zM13 4l-3 6 4 2-3 7', echo: 'M7 21C5 14 8 8 12 3M13 21c-2-6 0-11 5-15M4 12l3 1M17 15l3 1', slow: 'M6 3h12M6 21h12M7 3c0 5 4 6 5 9-1 3-5 4-5 9M17 3c0 5-4 6-5 9 1 3 5 4 5 9' };
const $ = s => document.querySelector(s); export { $ };
const ARCADE = '<a id="arcade" href="../../">Arcade</a>';
const glyphs = {
  warden: [
    'M12 2 3 6v5q0 6 9 11 9-5 9-11V6zM7 11h10M12 6v11',
    MK.judged,
    'M12 2v20M8 16h8M3 5l3 15M21 5l-3 15M2 14l5-1M22 14l-5-1'
  ],
  breaker: [
    'M3 4l8 8-8 8M12 4l9 8-9 8M2 12h3',
    'M2 20l4-12 3 7 4-13 2 12 7-5-3 11z',
    'M12 22C2 21 2 12 6 8l2 5Q13 9 11 2q8 4 6 12l4-5q2 11-9 13zM10 21l3-7 2 6'
  ],
  weaver: [
    'M2 16 12 3 9 14 4 21M13 10l7-7-5 12-6 6',
    'M12 2a8 10 0 1 1 0 20 8 10 0 1 1 0-20M12 6l3 6-3 6-3-6zM1 12h5m12 0h5',
    'M5 2h14M5 22h14M7 3q0 6 5 9-5 3-5 9M17 3q0 6-5 9 5 3 5 9M9 7h6'
  ]
};
const I = { light: 'M5 19 16 8M14 6l4 4M19 3l2 2-5 5-3-3 5-5zM4 15l5 5', heavy: 'M12 2v12M8 4l4-3 4 3v9l-4 4-4-4zM6 17h12M12 17v5', dodge: 'M3 8h9a4 4 0 1 0-4-4M3 13h15a3.5 3.5 0 1 1-3.5 3.5M3 18h6', guard: 'M12 2.5 20 6v6c0 5-3.5 8-8 9.8C7.500 20 4 17 4 12V6z', heal: 'M10 2h4M10.500 2v6L6 15a5 5 0 0 0 4.500 7h3A5 5 0 0 0 18 15l-4.500-7V2M7 15h10' };
export class UI {
  constructor(app) { this.app = app; const w = $('#btns'); for (const [id, lb] of controls) { const e = document.createElement('button'); e.dataset.b = id; e.setAttribute('aria-label', lb); e.innerHTML = `<svg viewBox="0 0 24 24"><path d="${I[id] || ''}"/></svg><small>${lb}</small>`; if (/^s\d/.test(id)) e.className = 'sk' + (id === 's3' ? ' od' : ''); w.appendChild(e); this[id] = e; } this.dots = $('#dots'); $('.bar.st s').style.left = P.reserve / P.stamina * 100 + '%'; this.stE = $('#style');
    { const e = document.createElement('div'); e.id = 'marks'; e.innerHTML = Object.keys(MK).map(k => `<i data-m="${k}"><svg viewBox="0 0 24 24"><path d="${MK[k]}"/></svg></i>`).join(''); $('#boss').appendChild(e); this.mk = Object.fromEntries([...e.children].map(x => [x.dataset.m, x])); }
    this.setSkills(app.sv.selectedAspect);
    this.chain = $('#chain');
    this.target = document.createElement('div');
    this.target.id = 'punishTarget';
    this.target.innerHTML = `<svg viewBox="0 0 24 24"><path d="${I.heavy}"/></svg>`;
    $('#hud').prepend(this.target);
    this.healN = this.heal.querySelector('small'); const p = $('#pips'); for (let i = 0; i < 5; i++) p.innerHTML += '<s><i></i></s>'; this.pip = [...p.querySelectorAll('i')]; this.pips = p; this.hp = $('.hp .fill'); this.hpc = $('.hp .chip'); this.st = $('.st .fill'); this.bf = $('.bbar .fill'); this.bc = $('.bbar .chip'); this.sf = $('.sbar .fill'); this.bossE = $('#boss'); this.cueE = $('#cue'); this.hint = $('#hint'); this.last = {}; this.chipP = 1; this.chipB = 1; this.holdP = 0; this.holdB = 0; this.pv = 1; this.bv = 1; }
  setSkills(aspect) {
    const { skills, accent } = ASPECTS[aspect];
    this.labels = { ...SAYS, ...skills };
    ['rift', 'crescent', 'overdrive'].forEach((role, i) => {
      const button = this['s' + (i + 1)], name = skills[role];
      button.setAttribute('aria-label', name);
      button.style.setProperty('--skill', accent);
      button.querySelector('path').setAttribute('d', glyphs[aspect][i]);
      button.querySelector('small').textContent = name;
    });
  }
  placeAll(frame = this.frame) {
    this.frame = frame;
    const saved = readControls(this.app.sv.lay, frame.width);
    // A collection of oversized legacy controls may not fit on a smaller phone.
    // Fall back for this viewport only, without overwriting the original save.
    this.buttons = arrange(saved, frame) || arrange(readControls({}, frame.width), frame);
    this.paintControls();
  }
  paintControls() {
    const length = n => `calc(${n} * var(--u))`;
    for (const c of this.buttons) {
      const el = this[c.id];
      el.style.left = length(c.x - c.radius);
      el.style.bottom = length(c.y - c.radius);
      el.style.setProperty('--diameter', length(2 * c.radius));
    }
    if (this.sel) this.pick(this.sel);
  }
  selected() { return this.buttons.find(c => c.id === this.sel); }
  replaceButton(next) {
    const others = this.buttons.filter(c => c.id !== next.id);
    const position = fit(next, this.frame, others);
    if (position) {
      this.buttons = this.buttons.map(c => c.id === next.id ? position : c);
      this.paintControls();
    }
  }
  storeControls() {
    for (const c of this.buttons) this.app.sv.lay[c.id] = encode(c, this.frame.width);
    this.app.save();
  }
  resizeControls(delta, all) {
    const next = resize(this.buttons, delta, this.frame, all ? null : this.sel);
    if (!next) return;
    this.buttons = next;
    this.paintControls();
    this.storeControls();
  }
  pick(id) {
    this.sel = id;
    for (const [k] of controls) this[k].classList.toggle('sel', k === id);
    if (!id) return;
    const scale = this.selected().scale;
    $('#ebar output').textContent = `${this[id].getAttribute('aria-label')} · ${scale.toFixed(2)}×`;
    for (const b of document.querySelectorAll('#ebar [data-step]')) {
      const limit = +b.dataset.step > 0 ? 1.35 : .75;
      b.disabled = b.hasAttribute('data-all') ? this.buttons.every(c => c.scale === limit) : scale === limit;
    }
  }
  link(name, effect, cls = '') {
    const e = $('#link');
    e.className = '';
    e.firstElementChild.textContent = name;
    e.lastElementChild.textContent = effect;
    void e.offsetWidth;
    e.className = 'on ' + cls;
  }
  mark(id, lv) { const e = this.mk[id]; e.className = ''; void e.offsetWidth; e.className = `on l${lv}`; }
  unmark(id) { this.mk[id].className = ''; }
  style(l, up) { this.stE.innerHTML = l ? `<b>${STYLE.names[l]}</b> +${Math.round((STYLE.dmg[l] - 1) * 100)}%<u><i></i></u>` : ''; this.stE.className = 's' + l + (up ? ' up' : ''); this.stB = $('#style i'); }
  trialStart(short, exit) {
    $('#hud').classList.add('training');
    $('#hud').insertAdjacentHTML('beforeend', `<div id="lesson">
      <div><span></span><time></time></div><b role="status"></b>
    </div><button id="leaveTrial" class="b s">${short ? 'EXIT' : 'SKIP'}</button>`);
    this.tap('#leaveTrial', exit);
    if (short) this.trialClock(30);
  }
  trialClock(seconds) {
    const el = $('#lesson time'), label = ' · ' + seconds + 's';
    if (el.textContent !== label) el.textContent = label;
  }
  trialProgress(step, total, live) {
    $('#lesson span').textContent = step + ' / ' + total + (live ? ' · LIVE' : '');
  }
  trialCue(cue, target, link) {
    $('#lesson b').textContent = cue;
    this.lit?.classList.remove('lit', 'timing');
    this.lit = this[target];
    $('#btns').classList.toggle('guiding', !!target);
    if (target) {
      this.lit.classList.add('lit');
      if (link) {
        this.lit.classList.add('timing');
        this.trialRing(1);
      }
    }
  }
  trialRing(left) {
    this.lit.style.setProperty('--ring', 1 + .45 * left);
  }
  trialEnd() {
    this.trialCue('', null);
    for (const [id] of controls) this[id].style.removeProperty('--ring');
    $('#hud').classList.remove('training');
    $('#lesson').remove();
    $('#leaveTrial').remove();
  }
  trialCard(timeout, go, back) {
    this.screen(`<div class="veil"><section class="panel trialCard">
      <h2>${timeout ? 'TIME’S UP' : 'TRIAL COMPLETE'}</h2>
      <footer><button class="b p" id="trialGo">${timeout ? 'TRY AGAIN' : 'FIGHT NOW'}</button>
      <button class="b s" id="trialBack">BACK TO MENU</button></footer></section></div>`);
    this.tap('#trialGo', go);
    this.tap('#trialBack', back);
  }
  drillReturn(go) {
    $('#back-to-fight').classList.toggle('off', !go);
    if (go) this.tap('#back-to-fight', go);
  }
  drill(name, n) { $('#drill').innerHTML = name ? `Practice: ${name}<b>${n} clean in a row</b>` : ''; }
  editBar(reset, done) {
    const d = document.createElement('div');
    d.id = 'ebar';
    const stepper = (label, all = false) => `<div role="group" aria-label="${label}">
      <button data-e="${all ? 'all-' : '-'}" data-step="-.05" ${all ? 'data-all' : ''} aria-label="Decrease ${label}">−</button>
      <span>${label}${all ? '' : '<output></output>'}</span>
      <button data-e="${all ? 'all+' : '+'}" data-step=".05" ${all ? 'data-all' : ''} aria-label="Increase ${label}">+</button></div>`;
    d.innerHTML = `<p>Tap to select<br>Drag to move</p>${stepper('Size')}${stepper('Scale All', true)}
      <button data-e="r">Reset Layout</button><button data-e="d">Done</button>`;
    $('#stage').appendChild(d);
    this.tap('#ebar button', b => {
      if (b.dataset.e === 'd') done();
      else if (b.dataset.e === 'r') reset();
      else this.resizeControls(+b.dataset.step, b.hasAttribute('data-all'));
    });
    this.pick('light');
  }
  prepare(sv, stage, on) {
    this.setSkills(sv.selectedAspect);
    const selected = ASPECTS[sv.selectedAspect], records = recordsFor(sv);
    const next = [4, 7, 10][stage];
    const card = (key, id, active, name, text, lock = false, color = '') =>
      `<button class="card${active ? ' on' : ''}${lock ? ' lock' : ''}" data-${key}="${id}"
        aria-pressed="${active}" ${lock ? 'disabled' : ''} style="--ink:${color || 'var(--accent)'}">
        <b>${name}</b><span>${text}</span></button>`;
    const row = (name, cells) => `<div class="choices" role="group" aria-label="${name}">
      <span>${name}</span>${cells.join('')}</div>`;
    const tiers = TIERS.map((t, i) => {
      const locked = i > sv.tierMax, best = records[sv.selectedAspect]?.[i];
      const note = ['Base challenge', sv.selectedBoss === STING ? 'Faster strikes' : sv.selectedBoss === BLADE ? 'Faster cuts' : 'New attacks', 'Highest challenge'][i];
      return card('t', i, sv.tier === i, t.name, locked ? 'Beat ' + TIERS[i - 1].name :
        best ? `${selected.name} · ${bestGrade('', best.grade) || '—'} · ${Number(best.time)}s` : note, locked);
    });
    const weapons = {sword:'Strong final hit', blades:'Fast Surge gain', hammer:'Slow, armored swings'};
    this.screen(`<div class="veil"><div class="loadout panel">
      ${row('Boss', encounters.map(({id, name}) => card('boss', id, id === sv.selectedBoss, name,
        id === sv.selectedBoss ? 'Mastery ' + bossRecord(sv).grade : '')))}
      ${row('Tier', tiers)}
      ${row('Weapon', Object.entries(WEAPONS).map(([id, w]) => card('w', id, sv.weapon === id, w.name, weapons[id])))}
      ${row('Aspect', Object.entries(ASPECTS).map(([id, k]) =>
        card('aspect', id, k === selected, k.name, k.passive.split(' · ')[1], false, k.accent)))}
      <div class="kit"><span><strong style="color:${selected.accent}">1 ${selected.skills.rift} · 2 ${selected.skills.crescent} · 5 ${selected.skills.overdrive}</strong><br>${selected.skills.overdrive} + any Surge pair · ${selected.fin.name}</span>
        ${sv.looks.length > 1 ? `<span class="lk">${WINGS[sv.look][0]} wings ${sv.looks.map(l => `<button class="sw${sv.look === l ? ' on' : ''}" data-l="${l}" aria-pressed="${sv.look === l}" aria-label="${WINGS[l][0]} wings"><i style="background:${WINGS[l][1]}"></i></button>`).join('')}</span>` :
        `<span>Level ${sv.lvl}${next ? ' · New look at ' + next : ' · Full power'}</span>`}</div>
      <div class="bounties"><button data-vault="open">Ember Vault · ${sv.embers}</button>
        ${oathTrigger(sv)}${sv.bounties.map(id => `<span>${goals[id][0]}</span>`).join('')}</div>
      <footer><button class="b s" id="bk">Back</button><button class="b s" id="pr">Practice</button>
        <button class="b s" id="ed">Edit Controls</button>${tutorial(sv)}${tryAspect}
        <button class="b s" id="grace" aria-pressed="${!!sv.grace}" aria-label="Grace · extra flask and damage reduction">GRACE<br>${sv.grace ? '−'+reduction(sv)+'%' : 'OFF'}</button>
        <button class="b s" id="gauntlet">GAUNTLET</button><button class="b p" id="fg">Fight</button></footer>
    </div></div>`);
    const drawer = () => {
      const panel = $('.loadout');
      const item = (id,name,price,desc,color) => {
        const owned = !price || sv.vaultUnlocks.includes(id);
        const label = !owned ? 'Unlock · '+price : !palettes[id] ? 'Unlocked' : sv.palette === id ? 'Equipped' : 'Equip';
        const disabled = owned ? label !== 'Equip' : price > sv.embers;
        return `<button data-vault="${id}" ${disabled ? 'disabled' : ''}>
          <b style="color:${color || '#ffdf9c'}">${name}</b><span>${desc}</span><strong>${label}</strong></button>`;
      };
      panel.classList.add('vault');
      panel.innerHTML = `<header><h2>Ember Vault</h2><b>${sv.embers} Embers</b>
        <button class="b s" data-vault="close">Back to Prepare</button></header>
        <h3>Gauntlet Boons</h3><div>${Object.entries(vault).map(([id,cost]) =>
          item(id,boons[id].name,cost,boons[id].text)).join('')}</div>
        <h3>Blade &amp; aura</h3><div>${Object.entries(palettes).map(([id,{name,cost,ink,hot}]) =>
          item(id,name,cost,ink ? `<i style="background:linear-gradient(90deg,#${ink.toString(16)},#${hot.toString(16)})"></i>` : 'Aspect colors')).join('')}</div>`;
      on.guardedTap('[data-vault]', b => {
        const id = b.dataset.vault;
        if (id === 'close') return this.prepare(sv,stage,on);
        if (purchase(sv,id)) { on.sfx(); on.save(); drawer(); }
      });
    };
    on.guardedTap('[data-vault=open]',drawer);
    const refresh = () => { on.sfx(); on.save(); on.look(); this.prepare(sv, stage, on); };
    this.tap('[data-boss]', b => {
      if (sv.selectedBoss === b.dataset.boss) return;
      on.switchBoss(b.dataset.boss);
      this.prepare(sv, stage, on);
    });
    this.tap('[data-aspect]', b => { sv.selectedAspect = b.dataset.aspect; refresh(); });
    this.tap('[data-w]', b => { sv.weapon = b.dataset.w; refresh(); });
    this.tap('[data-t]', b => { if (+b.dataset.t <= sv.tierMax) { sv.tier = +b.dataset.t; refresh(); } });
    this.tap('[data-l]', b => { sv.look = b.dataset.l; refresh(); });
    this.tap('#tutorial', () => this.app.trial());
    on.guardedTap('#oaths', () => oathDrawer($('.loadout'),sv,on,() => this.prepare(sv,stage,on)));
    on.guardedTap('#grace', () => { toggleGrace(sv); refresh(); });
    this.tap('#gauntlet',on.gauntlet);
    this.tap('#tryAspect', () => this.app.trial(selected.id));
    this.tap('#bk', on.back); this.tap('#pr', on.practice); this.tap('#ed', on.edit); this.tap('#fg', on.fight);
  }
  practice(sv, go, back, cur) {
    const { moves, drills } = encounter(sv.selectedBoss);
    const blade = sv.selectedBoss === BLADE;
    let sp = cur?.speed || 1, chains = blade && !!cur?.string;
    const draw = () => {
      const cards = (chains ? bladeStrings : drills).map(key => {
        const active = (cur?.string || cur?.id) === key;
        const label = chains ? stringName(key, (name, parry) => parry ? name : `<em>${name}</em>`) : moves[key].name;
        const tip = chains ? '' : `<span>${moves[key].parry ? 'Parry or dodge' : 'Dodge only'}</span>`;
        return `<button class="card${active ? ' on' : ''}" data-d="${key}"><b>${label}</b>${tip}</button>`;
      });
      this.screen(`<div class="veil"><div class="prep">
        <div class="drills${blade ? ' swordDrills' : ''}${chains ? ' chains' : ''}">${cards.join('')}</div>
        <footer><span><button class="b s" id="bk">Back</button></span>
          ${blade ? `<button class="b s" id="strings" aria-pressed="${chains}">Full strings ${chains ? '✓' : ''}</button>` : ''}
          <span class="spd">Speed ${[[1.35, 'Slow'], [1, 'Normal'], [.74, 'Fast']].map(([v, n]) =>
            `<button class="b s${sp === v ? ' p' : ''}" data-v="${v}">${n}</button>`).join('')}</span>
        </footer></div></div>`);
      this.tap('[data-d]', b => go(b.dataset.d.split(' ')[0], sp, chains ? b.dataset.d : null));
      this.tap('#strings', () => { chains = !chains; draw(); });
      this.tap('[data-v]', b => { sp = +b.dataset.v; if (cur) cur.speed = sp; draw(); });
      this.tap('#bk', back);
    };
    draw();
  }
  sx(e, v, k) { v = Math.max(0, Math.min(1, v)); const r = v.toFixed(3); if (this.last[k] !== r) { this.last[k] = r; e.style.transform = `scaleX(${r})`; } }
  cls(e, c, on, k) { if (this.last[k] !== on) { this.last[k] = on; e.classList.toggle(c, on); } }
  noMarks() { for (const k in this.mk) this.unmark(k); }
  combatCues(s, active) {
    const { p, b } = s;
    const live = active && !s.over && b.state !== 'finish';
    const punish = live && (b.headDown || b.state === 'stagger');
    this.cls(this.heavy, 'punish', punish, 'punish');
    this.cls(this.target, 'on', punish, 'target');
    this.cls(this.heavy, 'quiet', this.app.sv.reduced, 'quiet');

    // Warn once as the last available follow-up expires. chainT separately
    // remembers earned diamonds after the starter's window closes.
    const left = live && s.kit.starters.has(p.pv) ? Math.max(
      s.linkTime('light'), s.linkTime('heavy'),
      p.od > 0 || p.surge >= P.rift.cost ? s.linkTime('rift') : 0,
      p.od > 0 || p.surge >= P.crescent.cost ? s.linkTime('crescent') : 0
    ) : 0;
    const urgent = left > 0 && left <= .28;
    if (urgent && !this.last.urgent) this.app.audio.play('linkTick');
    const count = p.chainT > 0 ? p.seen.length : 0;
    const ready = p.od > 0 && s.finCd <= 0 && left > 0 &&
      (p.pv === 'rift' || p.pv === 'crescent');
    this.cls(this.chain, 'on', left > 0 || count > 0, 'chain');
    this.cls(this.chain, 'urgent', urgent, 'urgent');
    if (urgent) this.chain.style.setProperty('--left', (left / .28).toFixed(2));
    if (this.last.count !== count || this.last.ready !== ready) {
      this.last.count = count;
      this.last.ready = ready;
      [...this.chain.children].forEach((x, i) => {
        x.className = i < Math.min(count, 2) ? 'on' : i === 2 && ready ? 'nx' : '';
      });
    }
    return punish;
  }
  resetBars() {
    clearTimeout(this.ht);
    this.cueE.className = ''; this.hint.classList.remove('on');
    this.holdP = this.holdB = 0;
     $('#link').className = ''; this.chipP = this.chipB = this.pv = this.bv = 1; this.fillK = null;
  }
  update(dt, s) { const p = s.p, b = s.b, hp = p.hp / p.maxHp; let bh = b.hp / b.maxHp; if (this.fillK != null) bh = this.fillK; if (hp < this.pv - .001) this.holdP = .5; this.pv = hp; if ((this.holdP -= dt) < 0) this.chipP += (hp - this.chipP) * Math.min(1, dt * 7); if (this.chipP < hp) this.chipP = hp; if (bh < this.bv - .0005) this.holdB = .55; this.bv = bh; if ((this.holdB -= dt) < 0) this.chipB += (bh - this.chipB) * Math.min(1, dt * 6); if (this.chipB < bh) this.chipB = bh;
    this.sx(this.hp, hp, 'a'); this.sx(this.hpc, this.chipP, 'b'); this.sx(this.st, p.st / P.stamina, 'c'); this.sx(this.bf, bh, 'd'); this.sx(this.bc, this.chipB, 'e'); this.sx(this.sf, b.stag / BOSS.stagger, 'f'); for (let i = 0; i < 5; i++) { const v = Math.max(0, Math.min(1, p.surge - i)) * 100 | 0; if (this.last['p' + i] !== v) { this.last['p' + i] = v; this.pip[i].style.height = v + '%'; } } const od = p.od > 0; this.cls(this.pips, 'full', od || p.surge >= 5, 'full'); this.cls(this.s1, 'rdy', od || p.surge >= 1, 's1'); this.cls(this.s2, 'rdy', od || p.surge >= 2, 's2');
    {
      const first = s.linkTime('rift') > 0 && (od || p.surge >= 1);
      const second = s.linkTime('crescent') > 0 && (od || p.surge >= 2);
      this.cls(this.s1, 'lk', first, 'l1');
      this.cls(this.s2, 'lk', second, 'l2');
      this.cls(this.heavy, 'lk', s.linkTime('heavy') > 0, 'l3');
      this.cls(this.light, 'lk', s.linkTime('light') > 0, 'l4');
      const N = s.W.combo.length, n = p.state === 'atk' ? p.combo + 1 : p.comboT > 0 || p.hold > 0 ? p.combo + 1 : 0, held = p.hold > 0 && p.state !== 'atk', key = `${N}|${n}|${held}|${document.body.id}`; if (this.last.dt !== key) { this.last.dt = key; this.dots.innerHTML = Array.from({ length: N }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join(''); this.dots.className = (n ? 'sh' : '') + (held ? ' held' : ''); }
      const follow = first ? 'rift' : second ? 'crescent' : s.linkTime('heavy') ? 'heavy' : '';
      const move = s.kit.moves[p.pv + '>' + follow];
      const kt = this.app.isKeys() && move ? this.labels[follow] + ' · ' + move.name : ''; if (this.last.kt !== kt) { this.last.kt = kt; $('#lkt').textContent = kt; } }
    for (const k in this.mk) { const m = b.m && b.m[k]; this.cls(this.mk[k], 'end', !!m && m.t < 1, 'mk' + k); }
    if (this.stB && s.styleL) { const a = STYLE.step[s.styleL - 1], z = STYLE.step[s.styleL] || 138; this.sx(this.stB, (s.style - a) / (z - a), 'sty'); } this.cls(this.s3, 'rdy', !od && p.surge >= 5, 's3'); this.cls(this.bossE, 'stg', b.state === 'stagger' || b.state === 'finish', 'stg'); if (this.last.fl !== p.flasks) { this.last.fl = p.flasks; this.healN.textContent = `HEAL ${p.flasks}`; this.heal.classList.toggle('out', !p.flasks); } }
  cue(parry) { this.cueE.className = parry ? 'w' : 'r'; }
  say(html, t = 2) { this.hint.innerHTML = html; this.hint.classList.add('on'); clearTimeout(this.ht); this.ht = setTimeout(() => this.hint.classList.remove('on'), t * 1000); }
  bigText(t, c = '') { const e = $('#big'); e.className = c; e.textContent = t; void e.offsetWidth; e.classList.add('on'); }
  bigOff() { $('#big').className = ''; }
  warn(side, dur) { const e = $(side < 0 ? '#warnL' : '#warnR'); e.animate ? e.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: .3 }, { opacity: 1 }, { opacity: 0 }], { duration: dur * 1000 }) : 0; }
  face(who) { const g = $('#face').getContext('2d'); g.fillStyle = '#0b090c'; g.fillRect(0, 0, 24, 24); const px = (c, l) => { g.fillStyle = c; for (const [x, y, w, h] of l) g.fillRect(x, y, w || 1, h || 1); };
    if (who === 'eye') { g.fillStyle = '#8d8064'; g.fillRect(0, 0, 24, 24); px('#5b7fa8', [[0, 17, 6, 4], [19, 16, 5, 5]]); px('#d8caa6', [[1, 2, 7, 3], [15, 1, 8, 3], [0, 10, 3, 4]]); px('#0d0b0f', [[6, 3, 12, 13], [5, 5, 14, 9], [7, 1, 3, 3], [12, 2, 3, 2], [4, 6, 2, 2], [11, 15, 3, 5], [6, 19, 13, 5]]); px('#efe2c0', [[7, 5, 9, 9], [8, 4, 7, 11]]); px('#c8303a', [[8, 6, 7, 7], [9, 5, 5, 9]]); px('#0d0b0f', [[9, 6, 5, 7], [8, 7, 7, 5]]); px('#efe2c0', [[10, 7, 3, 1], [13, 8, 1, 3], [10, 11, 3, 1], [9, 9, 1, 2], [11, 9, 1, 1]]); px('#b01c28', [[0, 22, 24, 2]]); }
    else { px('#5a0e16', [[2, 15, 5, 9], [17, 15, 5, 9]]); px('#4b5162', [[7, 4, 10, 12], [8, 3, 8, 1], [4, 16, 16, 5]]); px('#767e92', [[8, 4, 3, 5], [5, 16, 4, 2], [15, 16, 4, 2]]); px('#23242d', [[7, 11, 10, 5], [9, 21, 6, 3]]); px('#a87f3c', [[11, 3, 2, 7], [6, 1, 1, 4], [17, 1, 1, 4]]); px('#ffb050', [[8, 9, 3, 1], [13, 9, 3, 1]]); px('#8a1a24', [[10, 17, 4, 7]]); } }
  talk(who, name, text, speed = .035) { this.face(who); $('#dlg').classList.remove('off'); $('#dbox b').textContent = name; const p = $('#dbox p'); p.textContent = ''; clearInterval(this.ti); let i = 0; this.ti = setInterval(() => { p.textContent = text.slice(0, ++i); if (i % 2) this.app.audio.play('type', who === 'eye'); if (i >= text.length) clearInterval(this.ti); }, speed * 1000); }
  hush() { clearInterval(this.ti); $('#dlg').classList.add('off'); }
  screen(html) {
    this.app.cancelDrag();
    $('#stage').classList.toggle('reduced', this.app.sv.reduced);
    clearInterval(this.xt);
    const e = $('#screen'); e.innerHTML = html; e.classList.toggle('off', !html);
    // Safari suppresses the synthetic click because the stage cancels touchend.
    this.tap('#arcade', (a, ev) => {
      if (ev.pointerType === 'touch' && a.isConnected && document.elementFromPoint(ev.clientX, ev.clientY) === a) a.click();
    });
  }
  tap(sel, fn) {
    for (const e of document.querySelectorAll(sel)) {
      let down;
      e.onpointerdown = ev => { if (ev.isPrimary && ev.button === 0) down = ev.pointerId; };
      e.onpointercancel = () => { down = null; };
      e.onpointerup = ev => {
        if (down !== ev.pointerId) return;
        down = null;
        ev.stopPropagation();
        if (e.contains(document.elementFromPoint(ev.clientX, ev.clientY))) fn(e, ev);
      };
      // Keyboard and assistive activation. Pointer taps already fired on up.
      if (e.tagName === 'BUTTON') e.onclick = ev => { if (!ev.detail) fn(e, ev); };
    }
  }
  title(sv) {
    this.screen(`${ARCADE}<section class="home" aria-label="Boss showcase">
      <nav><button class="b s" id="book"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 6Q8 3 2 4V19Q8 18 12 21Q16 18 22 19V4Q16 3 12 6V21"/></svg>Combo book <em>${this.found(sv)} / ${BOOK_ALL}</em></button>
        <button class="b s" id="how"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${I.light}"/></svg>How to fight</button></nav>
      <button id="kitSummary" aria-label="Prepare · ${WEAPONS[sv.weapon].name} · ${ASPECTS[sv.selectedAspect].name}">${WEAPONS[sv.weapon].name} <span>· ${ASPECTS[sv.selectedAspect].name}</span></button>
      <div class="hero" aria-live="polite" aria-atomic="true"></div>
      <div class="pager"><button data-step="-1" aria-label="Previous boss"></button>
        <span>${encounters.map(() => '<i></i>').join('')}</span>
        <button data-step="1" aria-label="Next boss"></button></div>
      <footer><button class="b p" id="go">Fight${sv.grace ? '<br><em>GRACE</em>' : ''}</button><button class="b s" id="gauntlet">GAUNTLET</button><button class="b" id="prep">Prepare</button><button class="b s" id="practice">Practice</button>${tutorial(sv)}</footer>
    </section>`);
    this.tap('#tutorial', () => this.app.trial());
    this.portrait(sv);
  }
  portrait(sv, direction = 0) {
    const {name, subtitle} = encounter(sv.selectedBoss), {grade, time} = bossRecord(sv);
    const index = encounters.findIndex(b => b.id === sv.selectedBoss);
    $('.hero').innerHTML = `<div class="chapter">Hunter Lv. ${sv.lvl} <i></i> ${TIERS[sv.tier].name}</div>
      <h1>${name}</h1><p>${subtitle}</p>
      <div class="records"><span>Best mastery <b>${grade}</b></span><span>Fastest clear <b>${time}</b></span></div>`;
    document.querySelectorAll('.pager i').forEach((e, i) => e.classList.toggle('on', i === index));
    if (direction) $('.hero').animate([
      { transform: 'translateX(' + direction * 32 + 'px)', opacity: .25 },
      { transform: 'translateX(0)', opacity: 1 }
    ], {duration: 240, easing: 'ease-out'});
  }
  found(sv) { return BOOK.reduce((a, _, i) => a + pageOf(i).has(sv.book), 0); }
  book(sv, back, at = BOOK.findIndex(page => page.kit.id === sv.selectedAspect)) {
    const { kit, rows, wings } = BOOK[at], page = pageOf(at);
    const tabs = BOOK.map(({kit}, i) => {
      const p = pageOf(i);
      return `<button data-p="${i}" aria-pressed="${i === at}" class="${i === at ? 'on' : ''}">
        ${kit.name}<small>${p.has(sv.book)}/${p.keys.length}</small></button>`;
    }).join('');
    const entries = rows.map(({key, recipe, name, effect}) => {
      const v = sv.book[key];
      return `<div class="recipe${key === kit.fin.key ? ' signature' : ''}">
        <span>${recipe}</span><b class="${v > 1 ? 'gold' : ''}">${v ? '◆' : '◇'} ${name}</b>
        <span>${effect}</span></div>`;
    }).join('');
    this.screen(`<div class="veil"><div class="book panel" style="--accent:${kit.accent}">
      <nav aria-label="Combo book">${tabs}</nav>
      <p class="does">${kit.mechanic}</p>${entries}
      <footer><span>${WINGS[wings][0]} wings · ${page.has(sv.book) === rows.length ? 'Unlocked' : 'Land all six'}
        <br><i>Link within 1s of recovery · ◆ Discovered</i></span>${tryAspect}
        <button class="b p" id="bk">Back</button></footer></div></div>`);
    this.tap('#tryAspect', () => this.app.trial(kit.id));
    this.tap('[data-p]', b => { this.app.audio.play('ui'); this.book(sv, back, +b.dataset.p); });
    this.tap('#bk', back);
  }
  how(back, keys) { const k = (a, b) => keys ? b : a; this.screen(`<div class="veil"><div class="menu"><div class="how"><b>White flash</b><span>Tap ${k('Parry', 'F')} when it flashes, then hit back for double damage</span><b>Red flash</b><span>${k('Dodge', 'Space')}. Red attacks cannot be blocked</span><b>He gets stuck or dazed</b><span>Tap Heavy at the gold target</span><b>${k('Attack', 'Left click or J')}</b><span>Dodge or parry after the swing lands</span><b>${k('Heavy', 'Right click or K')}</b><span>Tap to stagger. Hits harder during a punish</span><b>${k(Object.values(ASPECTS[this.app.sv.selectedAspect].skills).join(', '), '1, 2, 3')}</b><span>Cost 1, 2 and 5 Surge. Fighting well fills it</span><b>Break him</b><span>Appears when he is staggered. One huge finisher</span><b>${k('Heal', 'R')}</b><span>Three flasks. Drink when he is far away</span></div><button class="b s" id="cb">Combos</button><button class="b p" id="bk">Got it</button></div></div>`); this.tap('#bk', back); this.tap('#cb', () => this.combos(back, keys)); }
  combos(back, keys) {
    const kit = ASPECTS[this.app.sv.selectedAspect];
    const example = kit.moves['rift>light'];
    this.screen(`<div class="veil"><div class="menu"><div class="how">
      <b>${kit.name}</b><span>${kit.mechanic}</span>
      <b>Link within one second</b><span>Recovery pauses the timer. Follow-ups can spend your dodge reserve.</span>
      <b>${kit.skills.rift} → Attack</b><span>${example.name} · ${example.effect}</span>
      <b>${kit.fin.name}</b><span>Land any Surge pair during ${kit.skills.overdrive}.</span>
      <b>White gold</b><span>Link after a parry or perfect dodge for extra power.</span>
      </div><button class="b s" id="hb">Basics</button><button class="b p" id="bk">Got it</button></div></div>`);
    this.tap('#bk', back);
    this.tap('#hb', () => this.how(back, keys));
  }
  pauseMenu(sv, on) {
    this.screen(`${ARCADE}<div class="veil"><div class="paused panel${on.run ? ' runPause' : ''}">
      <h2>Paused</h2><p>${on.run || (encounter(sv.selectedBoss).name + ' · ' + (on.drill ? 'Practice' : TIERS[sv.tier].name))}</p>
      ${on.owned ? `<dl class="owned">${on.owned.map(id => {
        const {name,text} = boons[id];
        return `<dt>${name}${special(id) ? ` <small>${special(id)}</small>` : ''}</dt><dd>${text}</dd>`;
      }).join('')}</dl>` : ''}
      <div class="row"><button class="b s" id="so">Sound · ${sv.sound ? 'On' : 'Off'}</button>
        <button class="b s" id="rf">Shake &amp; flashes · ${sv.reduced ? 'Low' : 'Full'}</button>
        <button class="b s" id="hw">How to fight</button></div>
      <footer><button class="b s" id="lv">${on.drill ? 'Leave practice' : 'Leave fight'}</button>
        ${on.drill ? '<button class="b s" id="pk">Change attack</button>' : ''}
        <button class="b s" id="rs">Restart</button><button class="b p" id="re">Resume</button></footer>
    </div></div>`);
    this.tap('#re', on.resume); this.tap('#pk', on.pick); this.tap('#lv', on.leave);
    this.tap('#rs', on.restart); this.tap('#so', on.sound); this.tap('#rf', on.reduced); this.tap('#hw', on.how);
  }
  results(d, sv, on) {
    const st = (k, n, w) => `<div class="stat"><span>${n}<small>${w}</small></span><b id="v${k}">${sv[k]}</b><button data-s="${k}" aria-label="Raise ${n}">+</button></div>`;
    const { win, s, delta, previous } = d;
    const blade = d.bossId === BLADE;
    const trials = blade || d.bossId === STING ? TRIALS.filter(t => t.id !== 'hand') : TRIALS;
    const badge = delta === null ? 'First PB' : delta === 0 ? 'PB tied' :
      delta < 0 ? `New PB · −${-delta}s` : `+${delta}s`;
    const result = d.grace && win ? `<em>GRACE CLEAR</em><p>${d.time}s</p>` : win
      ? `<span>Clear time</span> <b>${d.time}s</b>${d.newGrade ? '<em>New best grade</em>' : ''}
         <p>${previous ? `${delta < 0 ? 'Previous PB' : 'Personal best'} ${previous}s` : 'Personal best'} <em>${badge}</em></p>`
      : `<span>Boss HP remaining</span><p>Time survived <b>${d.time}s</b>${d.newGrade ? '<em>New best grade</em>' : ''}</p>`;
    const splits = d.splits.map(({ time, hits }, i) => {
      const pb = d.previousSplits?.[i];
      const diff = pb ? time - pb.time : 0;
      const change = diff ? ` <em>(${diff > 0 ? '+' : '−'}${Math.abs(diff)}s)</em>` : '';
      return `<div><b>P${i + 1}</b> ${time}s${change} · ${hits} ${hits === 1 ? 'hit' : 'hits'}</div>`;
    }).join('');
    const stats = [
      ...(win ? [['Damage taken', Math.round(s.damageTaken)], ['Hits taken', s.hits]] :
        [['Boss phase', d.phase + ' / 3'], ['Perfect dodges', s.perfects]]),
      ['Parries', s.parries], ['Heavy punishes', s.punishes],
      ['Peak style', STYLE.names[s.top] || '—'], [win ? 'Perfect dodges' : 'Hits taken', win ? s.perfects : s.hits]
    ];
    this.screen(`<div class="veil results"><section class="sys ${win ? 'victory' : 'defeat'}">
      <header><h2>${win ? 'Victory' : 'Defeat'}</h2><span>${d.boss} · ${d.aspect} · ${d.tier}</span><b>${d.line}</b></header>
      ${banner(d.reward,sv)}
      <div class="cols">
        <div class="summary">
          <div class="rank${d.celebrate && !sv.reduced ? ' record' : ''}">
            <strong>${win ? d.grace ? '◇' : d.rank : d.left + '%'}</strong>
            <div>${result}</div>
          </div>
          <div class="metrics">${stats.map(([label, value]) => `<div>${label}<b>${value}</b></div>`).join('')}</div>
          ${d.tip ? `<p class="tip"><b>For next rank</b> ${d.tip}</p>` :
            `<p class="tip">${win ? d.grace ? 'Unassisted records unchanged' : 'Highest rank earned' : 'Keep your XP and try again.'}</p>`}
        </div>
        <div class="upgrades">
          <div class="ln"><span>Level <b id="lv">${d.l0}</b></span><b id="xp">+0 XP</b></div>
          <div class="xpb"><i id="xb"></i></div><div id="pt"></div>
          ${st('str', 'Strength', 'damage')}${st('vit', 'Vitality', 'health')}${st('foc', 'Focus', 'Surge gain')}
        </div>
      </div>
      <div class="phase-splits" aria-label="Phase splits">${splits}</div>
      <div class="trials">${trials.map(t => `<span class="${sv.trials[t.id] ? 'ok' : ''}">${sv.trials[t.id] ? '✓' : '◇'} ${d.bossId === STING && t.id === 'eye' ? 'Strike the exposed shell 12 times in one fight' : blade && t.id === 'eye' ? 'Strike the exposed Blade 12 times in one fight' : t.text}</span>`).join('')}</div>
      <footer>${ARCADE}<button class="b s" id="bo">Combo book${d.found ? ' +' + d.found : ''}</button>
        <button class="b s" id="pp">Prepare</button><button class="b s" id="practice">${d.target ? `Practice ${d.target}` : 'Practice'}</button><button class="b p" id="ag">Rematch</button></footer>
    </section></div>`);
    const pts = () => { $('#pt').textContent = sv.pts ? `${sv.pts} point${sv.pts > 1 ? 's' : ''} to spend` : 'No points to spend'; document.querySelectorAll('[data-s]').forEach(b => b.disabled = !sv.pts); }; pts(); this.tap('[data-s]', b => { if (!sv.pts) return; sv.pts--; sv[b.dataset.s]++; $('#v' + b.dataset.s).textContent = sv[b.dataset.s]; this.app.audio.play('pip'); on.save(); pts(); }); this.tap('#ag', on.again); this.tap('#pp', on.prep); this.tap('#practice', on.practice); this.tap('#bo', on.book);
    let l = d.l0, x = d.x0, left = d.gain, shown = 0; const bar = $('#xb'), need = () => LEVEL.need(l); bar.style.width = Math.min(100, x / need() * 100) + '%'; clearInterval(this.xt); this.xt = setInterval(() => { if (!$('#xb')) return clearInterval(this.xt); const q = Math.min(left, Math.ceil(d.gain / 26)); left -= q; shown += q; x += q; while (l < LEVEL.max && x >= need()) { x -= need(); l++; $('#lv').textContent = l; this.app.audio.play('level'); } bar.style.width = (l >= LEVEL.max ? 100 : Math.min(100, x / need() * 100)) + '%'; $('#xp').textContent = `+${shown} XP`; this.app.audio.play('tick'); if (left <= 0) clearInterval(this.xt); }, 32);
  }
}
