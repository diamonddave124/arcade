import { encounters } from './duel.js';

// Bind once to the stable menu layer. Capture only gestures that start on
// the diorama so a release over Fight or Arcade can't activate either one.
export function showcase(screen, sv, toStage, select) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let drag, pad = 0, pan = 0, target = 0;
  const home = () => screen.querySelector('.home');
  const quiet = () => sv.reduced || reduced.matches;
  function cancel() {
    if (!drag) return;
    drag.hero.classList.remove('dragging');
    drag.hero.style.transform = '';
    drag = null;
    target = 0;
  }
  function step(direction) {
    cancel();
    if (!home()) return;
    const i = encounters.findIndex(b => b.id === sv.selectedBoss);
    const next = encounters[(i + direction + encounters.length) % encounters.length];
    pan = quiet() ? 0 : direction * .065;
    select(next.id, quiet() ? 0 : direction);
  }
  screen.addEventListener('pointerdown', e => {
    const root = home();
    if (!root || !e.isPrimary || e.button !== 0 || e.target.closest('button,a')) return;
    const [x, y] = toStage(e);
    drag = { id: e.pointerId, x, y, time: e.timeStamp, width: root.clientWidth, hero: root.querySelector('.hero') };
    screen.setPointerCapture(e.pointerId);
  });
  screen.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const [x, y] = toStage(e), dx = x - drag.x, dy = y - drag.y;
    if (Math.abs(dy) > Math.max(10, Math.abs(dx))) return cancel();
    if (quiet()) return;
    target = .08 * Math.tanh(dx / (drag.width * .19));
    drag.hero.classList.add('dragging');
    drag.hero.style.transform = 'translateX(' + target * drag.width + 'px)';
  });
  screen.addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    const [x, y] = toStage(e), dx = x - drag.x, distance = Math.abs(dx);
    const flick = distance >= 30 && distance > .5 * (e.timeStamp - drag.time);
    if (distance > 1.4 * Math.abs(y - drag.y) && (flick || distance > Math.min(96, drag.width * .13))) {
      step(dx < 0 ? 1 : -1);
    } else cancel();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    screen.addEventListener(type, e => { if (drag?.id === e.pointerId) cancel(); });
  }
  return {
    cancel, step,
    gamepad(gp) {
      const axis = gp?.axes[0] || 0;
      const dir = gp?.buttons[14]?.pressed || axis < -.62 ? -1 :
        gp?.buttons[15]?.pressed || axis > .62 ? 1 : 0;
      if (dir && dir !== pad) step(dir);
      if (dir || Math.abs(axis) < .3) pad = dir;
    },
    offset(dt) {
      pan += (target - pan) * (1 - Math.exp(-dt * (drag ? 35 : 15)));
      return pan;
    }
  };
}
