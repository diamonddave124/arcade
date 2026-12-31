import { STING } from './sting.js';
import { controls, readControls, encode, fit, arrange, resize } from './controls.js';
import { BLADE, encounter, encounters, bladeStrings, stringName } from './duel.js';
import { bestGrade, recordsFor, bossRecord } from './mastery.js';
import { ASPECTS, owns } from './aspects.js';
import { PLAYER as P, LEVEL, TRIALS, BOSS, WEAPONS, TIERS, STYLE } from './data.js'; import { BOOK, BOOK_ALL, FINISHERS, DOES, SAYS, WINGS, pageOf } from './combos.js';
const MK = { burn: 'M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-4 3-7 2 1 2 3 2 5 2-3 2-7 1-11z', crack: 'M4 4h16v9l-8 8-8-8zM13 4l-3 6 4 2-3 7', echo: 'M7 21C5 14 8 8 12 3M13 21c-2-6 0-11 5-15M4 12l3 1M17 15l3 1', slow: 'M6 3h12M6 21h12M7 3c0 5 4 6 5 9-1 3-5 4-5 9M17 3c0 5-4 6-5 9 1 3 5 4 5 9' };
const $ = s => document.querySelector(s); export { $ };
const ARCADE = '<a id="arcade" href="../../">Arcade</a>';
const glyphs = {
  warden: [
    'M7 5l7-3 7 3v6q0 6-7 10-6-4-7-9M2 9h10M1 13h8M14 6v9',
    'M2 19Q6 5 22 3 9 10 2 19ZM13 12l7 7m-6 1 7-7',
    'M12 1v3m0 16v3M1 12h3m16 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M12 5l5 7-5 7-5-7z'
  ],
  breaker: [
    'M2 8h8l-4 5h6l-4 8L22 9l-8 1 3-7z',
    'M2 20l5-12 3 7 4-13 2 12 6-5-3 11M5 20h14',
    'M12 22C2 21 2 12 6 8l2 5Q13 9 11 2q8 4 6 12l4-5q2 11-9 13zM12 22l-2-4 3-4 2 5z'
  ],
  weaver: [
    'M3 21 21 3M8 21 21 8M3 14 14 3',
    'M2 8q10 0 14 14Q9 13 2 8ZM7 2q11 0 15 14Q14 7 7 2Z',
    'M13 2 5 13h6l-1 9 9-12h-6z'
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
      button.querySelector('small').textContent = name.toUpperCase().replace(' ', '\n');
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
      <div class="kit"><span><strong style="color:${selected.accent}">1 ${selected.skills.rift} · 2 ${selected.skills.crescent} · 5 ${selected.skills.overdrive}</strong><br>${selected.finishers.map(to => FINISHERS[to][1]).join(' · ')} · ${selected.special === 'star' ? 'Falling Star' : 'Shatter'}</span>
        ${sv.looks.length > 1 ? `<span class="lk">${WINGS[sv.look][0]} wings ${sv.looks.map(l => `<button class="sw${sv.look === l ? ' on' : ''}" data-l="${l}" aria-pressed="${sv.look === l}" aria-label="${WINGS[l][0]} wings"><i style="background:${WINGS[l][1]}"></i></button>`).join('')}</span>` :
        `<span>Level ${sv.lvl}${next ? ' · New look at ' + next : ' · Full power'}</span>`}</div>
      <footer><button class="b s" id="bk">Back</button><button class="b s" id="pr">Practice</button>
        <button class="b s" id="ed">Edit Controls</button><button class="b p" id="fg">Fight</button></footer>
    </div></div>`);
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
    const ready = count >= 2 && s.finCd <= 0;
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
    clearTimeout(this.ct); clearTimeout(this.ht);
    this.cueE.className = ''; this.hint.classList.remove('on');
    this.holdP = this.holdB = 0;
     $('#link').className = ''; this.chipP = this.chipB = this.pv = this.bv = 1; this.fillK = null;
  }
  update(dt, s) { const p = s.p, b = s.b, hp = p.hp / p.maxHp; let bh = b.hp / b.maxHp; if (this.fillK != null) bh = this.fillK; if (hp < this.pv - .001) this.holdP = .5; this.pv = hp; if ((this.holdP -= dt) < 0) this.chipP += (hp - this.chipP) * Math.min(1, dt * 7); if (this.chipP < hp) this.chipP = hp; if (bh < this.bv - .0005) this.holdB = .55; this.bv = bh; if ((this.holdB -= dt) < 0) this.chipB += (bh - this.chipB) * Math.min(1, dt * 6); if (this.chipB < bh) this.chipB = bh;
    this.sx(this.hp, hp, 'a'); this.sx(this.hpc, this.chipP, 'b'); this.sx(this.st, p.st / P.stamina, 'c'); this.sx(this.bf, bh, 'd'); this.sx(this.bc, this.chipB, 'e'); this.sx(this.sf, b.stag / BOSS.stagger, 'f'); for (let i = 0; i < 5; i++) { const v = Math.max(0, Math.min(1, p.surge - i)) * 100 | 0; if (this.last['p' + i] !== v) { this.last['p' + i] = v; this.pip[i].style.height = v + '%'; } } const od = p.od > 0; this.cls(this.pips, 'full', od || p.surge >= 5, 'full'); this.cls(this.s1, 'rdy', od || p.surge >= 1, 's1'); this.cls(this.s2, 'rdy', od || p.surge >= 2, 's2'); { const can = n => od || p.surge >= n, star = s.starReady && can(1), cross = s.crossReady && can(2), sh = !!s.wave; this.cls(this.s1, 'lk', star, 'l1'); this.cls(this.s2, 'lk', cross, 'l2'); this.cls(this.heavy, 'lk', sh, 'l3'); const N = s.W.combo.length, n = p.state === 'atk' ? p.combo + 1 : p.comboT > 0 || p.hold > 0 ? p.combo + 1 : 0, held = p.hold > 0 && p.state !== 'atk', key = `${N}|${n}|${held}|${document.body.id}`; if (this.last.dt !== key) { this.last.dt = key; this.dots.innerHTML = Array.from({ length: N }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join(''); this.dots.className = (n ? 'sh' : '') + (held ? ' held' : ''); } const kt = this.app.isKeys() ? (star ? '1: Falling Star' : cross ? '2: Crossmoon' : sh ? 'K: Shatter' : '') : ''; if (this.last.kt !== kt) { this.last.kt = kt; $('#lkt').textContent = kt; } }
    for (const k in this.mk) { const m = b.m && b.m[k]; this.cls(this.mk[k], 'end', !!m && m.t < 1, 'mk' + k); }
    if (this.stB && s.styleL) { const a = STYLE.step[s.styleL - 1], z = STYLE.step[s.styleL] || 138; this.sx(this.stB, (s.style - a) / (z - a), 'sty'); } this.cls(this.s3, 'rdy', !od && p.surge >= 5, 's3'); this.cls(this.bossE, 'stg', b.state === 'stagger' || b.state === 'finish', 'stg'); if (this.last.fl !== p.flasks) { this.last.fl = p.flasks; this.healN.textContent = `HEAL ${p.flasks}`; this.heal.classList.toggle('out', !p.flasks); } }
  cue(parry, dur) { this.cueE.className = parry ? 'w' : 'r'; clearTimeout(this.ct); this.ct = setTimeout(() => this.cueE.className = '', dur * 1000); }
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
      <footer><button class="b p" id="go">Fight</button><button class="b" id="prep">Prepare</button><button class="b s" id="practice">Practice</button></footer>
    </section>`);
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
  book(sv, back, at = 0) {
    const label = text => text.replace(/\b(Rift|Crescent|Overdrive)\b/g, role => this.labels[role.toLowerCase()]);
    const badges = key => Object.values(ASPECTS).filter(k => owns(k, key))
      .map(k => `<i style="color:${k.accent}">${k.name}</i>`).join(' ');
    const g = BOOK[at], pg = pageOf(at), n = pg.has(sv.book), all = pg.keys.length, W = WINGS[g.wings][0];
    this.screen(`<div class="veil"><div class="book panel"><nav>${BOOK.map((b, i) => `<button data-p="${i}" aria-pressed="${i === at}" class="${i === at ? 'on' : ''}">${label(b.tab)}<small>${pageOf(i).has(sv.book)}/${pageOf(i).keys.length}</small></button>`).join('')}</nav><p class="does">${g.to === 'fin' ? 'The biggest moves you have. They leave you open, so pick your moment' : `Ending a combo with <b>${label(g.tab)}</b> ${DOES[g.to]}`}</p><div class="rows${g.to === 'fin' ? ' f' : ''}">${g.rows.map(r => `<span class="owners">${badges(r.slots[0][0])}</span><span>${label(r.from)}${g.to === 'fin' ? '' : ' then'}</span>${[0, 1, 2].slice(0, g.to === 'fin' ? 1 : 3).map(i => { const s = r.slots[i], v = s && sv.book[s[0]]; return s ? `<b class="${v ? v > 1 ? 'gold' : '' : 'no'}">${v ? s[1] : '?'}</b>` : '<b></b>'; }).join('')}`).join('')}</div><footer><span>${n === all ? `Page complete. ${W} wings are yours` : `Fill this page to earn ${W} wings`}<br><i>Gold names were landed right after a parry or perfect dodge</i></span><button class="b p" id="bk">Back</button></footer></div></div>`);
    this.tap('[data-p]', b => { this.app.audio.play('ui'); this.book(sv, back, +b.dataset.p); }); this.tap('#bk', back);
  }
  how(back, keys) { const k = (a, b) => keys ? b : a; this.screen(`<div class="veil"><div class="menu"><div class="how"><b>White flash</b><span>Tap ${k('Parry', 'F')} when it flashes, then hit back for double damage</span><b>Red flash</b><span>${k('Dodge', 'Space')}. Red attacks cannot be blocked</span><b>He gets stuck or dazed</b><span>Tap Heavy at the gold target</span><b>${k('Attack', 'Left click or J')}</b><span>Dodge or parry after the swing lands</span><b>${k('Heavy', 'Right click or K')}</b><span>Tap to stagger. Hits harder during a punish</span><b>${k(Object.values(ASPECTS[this.app.sv.selectedAspect].skills).join(', '), '1, 2, 3')}</b><span>Cost 1, 2 and 5 Surge. Fighting well fills it</span><b>Break him</b><span>Appears when he is staggered. One huge finisher</span><b>${k('Heal', 'R')}</b><span>Three flasks. Drink when he is far away</span></div><button class="b s" id="cb">Combos</button><button class="b p" id="bk">Got it</button></div></div>`); this.tap('#bk', back); this.tap('#cb', () => this.combos(back, keys)); }
  combos(back, keys) { const k = (a, b) => keys ? b : a; this.screen(`<div class="veil"><div class="menu"><div class="how"><b>Link within one second</b><span>Use a pair listed for your Aspect in the Combo book</span><b>Three different combos</b><span>At two diamonds, use a new pair ending in ${ASPECTS[this.app.sv.selectedAspect].finishers.map(x => this.labels[x]).join(" or ")}</span><b>Your last button matters most</b><span>Attack burns him. Heavy cracks his armor. ${this.labels.rift} repeats your hits.<br>${this.labels.crescent} slows his next swing.</span><b>Press right as a hit lands</b><span>Brighter and stronger. Needs a clean press, not mashing</span><b>After a parry or perfect dodge</b><span>White gold, the strongest version of a combo</span><b>Finishers leave you open</b><span>Use them during a punish</span><b>Also try</b><span>${ASPECTS[this.app.sv.selectedAspect].special === "star" ? "Attack x3 then " + this.labels.rift : this.labels.crescent + " then Heavy"}</span></div><button class="b s" id="hb">Basics</button><button class="b p" id="bk">Got it</button></div></div>`); this.tap('#bk', back); this.tap('#hb', () => this.how(back, keys)); }
  pauseMenu(sv, on) {
    this.screen(`${ARCADE}<div class="veil"><div class="paused panel">
      <h2>Paused</h2><p>${encounter(sv.selectedBoss).name} · ${on.drill ? 'Practice' : TIERS[sv.tier].name}</p>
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
    const result = win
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
      <header><h2>${win ? 'Victory' : 'Defeat'}</h2><span>${d.boss} · ${d.aspect}</span><b>${d.line}</b></header>
      <div class="cols">
        <div class="summary">
          <div class="rank${d.celebrate && !sv.reduced ? ' record' : ''}">
            <strong>${win ? d.rank : d.left + '%'}</strong>
            <div>${result}</div>
          </div>
          <div class="metrics">${stats.map(([label, value]) => `<div>${label}<b>${value}</b></div>`).join('')}</div>
          ${d.tip ? `<p class="tip"><b>For next rank</b> ${d.tip}</p>` :
            `<p class="tip">${win ? 'Highest rank earned' : 'Keep your XP and try again.'}</p>`}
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
