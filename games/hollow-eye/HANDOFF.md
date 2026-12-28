# The Hollow Eye: engineering handoff

## 0. Read this first

- **Do not un-minify the HTML.** `hollow-eye-source.zip` holds the real source. A clean `npm ci && node build.mjs` reproduces `soulslike-import.html` byte for byte (MD5 `2c9fda2760bd19dfb3ae2644168b9c41`).
- **Build:** `build.mjs` writes `the-hollow-eye.html`. It bundles `src/main.js` with esbuild (target safari15, chrome90) and inlines CSS, fonts, images and a sound worker.
- **It is a one-boss action game, not a full Soulslike.** It has no lock-on button, other enemies, bonfires, checkpoints, souls or currency.
- **Owner's standing rules:**
  - Difficulty must stay the same unless they ask.
  - Highly spammable, but skilled play must always do better.
  - Mashing only Attack must never trigger combos (they need two different buttons).
  - "Something cool should always be happening", with no visual clutter.
  - Played on an iPhone, always landscape.
  - Keep earlier versions so they can go back.
- `sim.js` + `data.js` are the rules. Everything else is presentation.

## 1. Identity

- **Title:** The Hollow Eye. **Slug:** `hollow-eye`.
- **Look:** chunky low-resolution 3D, dark arena, painted cloud sky, crisp serif HUD. Crimson and bone mean boss danger, gold is the player, violet is stagger, blue is Overdrive, white gold is strongest.
- **Boss art:** a black giant with a spiral eye, from the owner's painting (`reference/`).
- **Camera:** third person, over the shoulder, always turned toward the boss. 5.5 behind, FOV adapts from 56 to 76, orbit kept at least 6.75 from him.
- **Loop:** title → fight (about 1 to 3 minutes) → results with rank and XP → spend points → fight again. Unlocks harder tiers, one new skill, wing colors and a combo book.

## 2. Controls and combat

Movement is a floating stick on the left 48% of the screen, speed 5.4. Attacks auto-face the boss. Touch buttons can be moved and resized.

| Action | Touch | Keyboard / mouse | Gamepad button |
|---|---|---|---|
| Move | stick | WASD / arrows | left stick |
| Attack | ATTACK | J / left click | 2 |
| Heavy (hold to charge) | HEAVY | K / right click | 3 |
| Dodge | DODGE | Space, Left Shift | 0 |
| Parry / block (hold) | PARRY | F, L | 4 |
| Rift / Crescent / Overdrive | named | 1 / 2 / 3 | 5 / 6 / 7 |
| Grasp (after first win) | GRASP | 4 | 12 |
| Heal | HEAL | R | 1, 13 |
| Break (boss staggered) | BREAK HIM | E | 11 |
| Final blow (boss at 10%) | END IT | Attack or Heavy | 2, 3 |
| Pause | top right | Esc | none |

### Core numbers

- **Player:** 100 HP, 100 stamina, regen 40/s after 0.38 s (0.4x while blocking). 3 flasks of 46 HP.
- **Heal:** 1.0 s, HP arrives at 0.62 s. Starts only from idle or guard, moves at 0.3x. Each phase change returns one flask.
- **Stamina:** Attack and Heavy need more than 20 and never drain below 19, so a dodge is always kept. Dodge costs 21 and works with any stamina above 0.
- **Dodge:** 0.42 s, 4.3 units. Invulnerable while `p.t < 0.28`. A hit arriving while `p.t < 0.12` is a **perfect dodge**: boss runs at 0.28x for 0.55 s, +0.8 Surge, +18 stamina. With no stick input it is a backstep.
- **Parry:** hit must land within 0.235 s of the press (0.08 s if pressed again within 0.34 s). Gives +1 Surge, +25 stamina, +3 HP, 25 stagger, hitstop 0.12. The next weapon hit within 1.4 s does 2x.
- **Block:** costs stamina = damage × 1.35 and leaks 20% damage. At 0 stamina the guard breaks (0.85 s stun). Red attacks cannot be parried or blocked.
- **Getting hit:** 0.42 s stun, 0.85 s invulnerability, drops combo state. There is no player poise, except that the hammer takes 20% less and is not stunned while charging or swinging.
- **Surge:** 0 to 5, starts at 1. Comes from hits, parries, perfect dodges and clash wins.

### Weapons

Damage per hit. Frame timings are in `data.js` `WEAPONS`.

| Weapon | Light chain | Heavy tap / charged | Charge time |
|---|---|---|---|
| Greatsword | 21, 21, 25, 52 | 46 / 130 | 0.65 s |
| Twin blades | 13, 13, 14, 14, 19, 33 | 34 / 98 | 0.48 s |
| Ink hammer | 44, 45, 86 | 72 / 195 | 0.90 s |

A dodge or parry keeps your place in the light chain for 1.3 s (1.7 s after a parry).

### Skills

| Skill | Cost | Effect |
|---|---|---|
| Rift | 1 | Dash through him, 66 damage at 0.36 s, 0.45 s invulnerable |
| Crescent | 2 | Projectile, 192 damage. The wave stays in him 2.8 s |
| Grasp | 2, 13 s cooldown | 140 damage, pulls him in, interrupts most windups |
| Overdrive | 5 | 10 s: 1.35x speed, 1.5x damage, 0.6x damage taken, no stamina cost |
| Break | stagger | 330 damage cinematic, once per stagger |

**Specials**

- **Falling Star:** 3 landed light hits in a row, then Rift within 7 units (every fifth link at most).
- **Crossmoon:** Crescent within 1.7 s after Rift, 220 damage.
- **Shatter:** charged Heavy while a Crescent wave is stuck, +80 (+140 if crossed).

### Combo web

- **Link:** two different moves within 1.6 s. 35 pairs (`combos.js`), three rotating versions each.
- **Finisher:** the third *different* link, each within 3.4 s. Picked by the last button, lands 0.78 s later, 7 s cooldown, locks attacks 0.5 s.
- **Quality:** 0 normal; 1 a clean press from -0.06 to +0.24 s around the previous hit (no other press in the last 0.2 s); 2 white gold, within 1.7 s of a parry or perfect dodge.
- **Marks:** what the last button leaves on him. Three strengths.

| Ends with | Mark | Values | Lasts |
|---|---|---|---|
| Attack | burn | 5 / 24 / 42 damage per s | 3 / 4 / 5 s |
| Heavy | crack | +4 / 13 / 22% damage taken | 3 / 4.5 / 6 s |
| Rift | echo | repeats next 1 / 2 / 3 hits at 20 / 45 / 70% | 5 / 6 / 7 s |
| Crescent | slow | next sweep, hammer, clash or lie windup 1.08 / 1.18 / 1.28x | 9 s |
| Grasp | drag | head held down, only if he is idle | 0.7 / 1.2 / 1.8 s |

- **Style rank:** Sharp, Fierce, Savage, Monarch at 24 / 54 / 88 / 120 points, damage 1.05 / 1.10 / 1.16 / 1.24x. Decays 9/s after 3.2 s idle; a hit taken costs 45.

## 3. Boss and progression

**The Hollow Eye, Warden of the Torn Sky.** 15000 HP, 130 stagger (lasts 5 s, takes 1.45x). Hits on a lowered eye do 1.55x (not stacked with stagger).

### Attacks (base values)

| Attack | White (parry) or red | Windup s | Damage | How to answer |
|---|---|---|---|---|
| Long Sweep | white | 0.90 | 26 | parry or dodge behind |
| Head Hammer | red | 1.00 | 31 | dodge sideways, then hit the stuck eye |
| Ink Eruption | red | 0.55 | 28 | leave the circles |
| Red Lightning | red | 0.65 | 21 | keep changing direction |
| Spiral Gaze (rings) | red | 1.15 | 24 | dodge through each ring |
| Reaching Hand | white | 1.00 | 25 | parry returns it: 85 damage, 27 stagger |
| Grinding Arm (phase 2+) | white | 1.15 | 30 | parry, then tap fast to win the clash |
| Burning Gaze (Nightmare+) | red | 1.15 | 30 | dodge through the beam |
| Falling Eye (Nightmare+) | red | 1.75 | 33 | dodge the landing, then the ring |
| Lying Eye (Nightmare+) | white that turns red | 1.08 | 26 | dodge, do not parry |

- **Telegraphs:** eye color, a glint about 0.3 s before the hit, ground circles, and a low or high chime.
- **Actual windup:** base × phase tempo × tier tempo, never under 0.55 s (eruption 0.35).

| Phase | HP | Tempo | Change |
|---|---|---|---|
| 1 | 100 to 65% | 1.0 | fixed opening: sweep, hammer, hand, eruption |
| 2 | 65 to 30% | 0.88 | pairs of attacks, more waves and rings, clash |
| 3 | 30 to 10% | 0.74 | triples, sky tears open |
| End | 10% | | waits for the final blow |

HP clamps at each threshold, so a phase can't be skipped. A transition is invulnerable (2.3 s, then 3.4 s), pushes you back and clears marks.

| Tier | HP | Damage | Tempo | Pause between | XP | Unlock |
|---|---|---|---|---|---|---|
| Warden | 1 | 1 | 1 | 1 | 1 | start |
| Nightmare | 1.18 | 1.15 | 0.92 | 0.82 | 1.6 | win Warden |
| Unblinking | 1.38 | 1.32 | 0.85 | 0.68 | 2.4 | win Nightmare |

### Progression and end states

- **Death:** straight to results with a tip about what killed you. XP is kept, nothing is lost.
- **XP:** `(share of HP dealt × 190 + parries × 7 + perfects × 5 + phase × 22 + breaks × 6 + clashes × 12 + (win ? 130 : 10)) × tier XP + new combos × 2`, plus 90 for each one-time trial.
- **Levels:** max 10, next needs `70 + level × 38`. One point each: +3.3% damage, +2.8% HP or +11% Surge gain. Hunter's look changes at 4, 7 and 10.
- **Rank on a win:** time (<100 s 4, <140 3, <190 2, else 1) + hits taken (≤1 4, ≤4 3, ≤7 2, else 1) + parries (≥6 2, ≥3 1). S ≥9, A ≥6, else B. On a loss: C, D or E by HP left.
- **Unlocks:** first win gives Grasp. Ashen and Dawn wings for Nightmare and Unblinking wins.
- **Combo book:** 79 entries, 6 pages, each full page gives a wing color. Grasp-based entries need the first win.
- **Practice:** drill one attack at three speeds. You cannot die and he stays above 70%.

## 4. Code map

### Files (`src/`)

| File | Role |
|---|---|
| `sim.js`, `data.js` | All rules and tuning. No DOM, runs in Node |
| `main.js` | Boot, layout, input, camera, event handling, cinematics, save, loop |
| `ui.js`, `index.html`, `style.css` | HUD and menus |
| `combos.js` | Combo names, finishers, book pages |
| `show.js`, `scenes.js`, `links.js`, `pieces.js`, `moves.js` | Combo staging |
| `matter.js`, `solids.js`, `relics.js`, `fx.js`, `warden.js` | Effects (`warden.js` is the boss's) |
| `models.js`, `anim.js`, `body.js`, `world.js` | Characters, animation, breaking armor, arena |
| `gfx.js`, `post.js` | Shared uniforms, shader patches, post-processing |
| `audio.js`, `synth.js` | Sound |
| `bot.js` | Scripted player (bundled) |
| `*.gen.js` | Written by the build, do not edit |

### Names that will confuse you

The same letters mean different things in different files.

| Name | In `sim.js` | Elsewhere |
|---|---|---|
| `P` | `PLAYER` tuning | hunter's 3D model in `main.js` (tuning is `PD`) |
| `B` | `BOSS` tuning | boss's 3D model in `main.js` |
| `W` | current weapon | world/arena in `main.js` |
| `A` | `ATTACKS` | same |
| `p`, `b` | player state, boss state | `sim.p`, `sim.b` |

Also: `S` screen effects and warning state, `C` camera, `U` shared shader uniforms, `V()` makes a vector, `BA`/`PA` giant and hunter animators, `sv` save data.

**Player `p`:** `state` (free, guard, charge, atk, heavy, dodge, hurt, heal, rift, star, cres, grasp, clash, exec, ignite, dead), `t` seconds in state, `st` stamina, `inv` invulnerable time left, `guardT` since parry press, `win` current parry window, `buf`/`bufT` buffered input, `did` hit already resolved, `combo` chain step, `comboT`/`hold` chain memory, `pv`/`pvT` previous move for links, `seen`/`chainT` links in the chain, `gold`, `clean`, `hitAt`, `prT`, `lock`, `str` light-hit streak, `riftT`, `rip` riposte, `od`, `armCd`, `pd` perfect used.

**Boss `b`:** `state` (idle, stagger, trans, clash, finish, dead), `phase` 0 to 2, `act` {id, t, tell, stage, side, zone, impact}, `queue` rest of the string, `gap` until next pick, `stag`, `headDown` + `headX/Z` eye hit point, `m` marks. **`hand`:** rest, aim, stab, stuck, thrown, return.

**Sim → presentation** is one callback, `emit(name, data)`, handled by `onEvent` in `main.js`. Change events on both sides.

### Fragile: keep verbatim unless retuning on purpose

1. Fixed step of 1/60, at most 5 per frame. Order: input, hitstop, style, player, boss, hazards, marks, delayed hits, walls.
2. Hitstop returns early: time and buffer timers freeze, but presses are still recorded.
3. One buffer slot: 0.2 s, or 0.36 s for dodge and parry. Same-frame presses are read in the order dodge, guard, light, heavy, s1–s4, heal, exec; the last wins.
4. Perfect-dodge slow motion slows the boss and hazards only, not the player.
5. `strike()` checks dodge frames, then `inv`, then guard, then damage.
6. A weapon hit resolves once, when `p.t >= hit`, as a range check (weapon reach, +0.5 heavy, +0.6 if he is down; or within 3.1 of a lowered eye).
7. `canCancel` and `canAttack` are the whole cancel table. The hammer can only cancel early in its windup or after the hit.
8. Delayed damage: Rift 0.36 s, Crescent travel time, finisher 0.78 s, echo 0.28 s.
9. The Hand runs on its own clock and delays itself to avoid landing within 0.5 s of a body attack.
10. Lying Eye flips at `min(tell × 0.5, tell − 0.42)`.
11. Readability: effects dim while `S.cue` is set, `U.eyeMask` keeps effects off the eye, `followEye()` turns it to the camera.
12. The `combo` event handler rewrites `d.v` (the sim's own link object) so each fight starts on a random version. The book keys off it. Tests set `window.__fixv`.

### DOM, canvases, audio, storage

- **IDs in `index.html`:** `stage c hud tl emb bars pips style lrow chain link drill dots lkt clash boss bname cue hint warnL warnR pause stick btns fin brk dlg face dbox big skip screen load ltxt dbg`. `ui.js` also creates `marks`, `ebar` and screen buttons.
- **Canvases:** `#c` (WebGL, 340 px tall on phones, else 420, scaled up), `#face` (24×24 portrait), plus offscreen texture canvases.
- **Audio (all synthesized):** `synth.js` draws samples into buffers, in a Blob worker with a main-thread fallback. `audio.js`: `init` (needs a gesture), `say` (samples, 18 voices), `play` (router and live tones), `impact`, `duck`, `yield` (boss warnings win), `muffle`, `start/update/seq` (simple music).
- **localStorage:** one key, `hollow-eye-1`, JSON: `lvl xp pts str vit foc best bestRank wins tries trials seen sound reduced weapon tier tierMax arm look looks lay bests book fresh`. New fields need a default in `FRESH`. Changing the key or the site address loses saves.

## 5. State and backlog

### Testing

- `node bt/base.mjs` (set `N=600`) and `node bt/marks.mjs` are the difficulty guard. Run both before and after any rules change.
- `tools/` holds Playwright screenshot and touch tests in headless Chromium. `size.py` and `ears.py` have hardcoded paths to fix.
- `?debug=1` adds phase-skip and god-mode buttons. `window.__g` exposes the game.

**Baseline, bot win rate by skill 0.2 / 0.4 / 0.6 / 0.8 / 1.0** (Warden, level-1 stats): Greatsword 26 / 41 / 70 / 85 / 98%. Blades at 0.4 / 0.8: 56 / 92%. Hammer: 44 / 74%. Mashing never wins; boss HP left is 75% (all buttons), 90% (Attack only).

### Works well

Full fights on all weapons, touch controls, the combo web and its effects, breaking armor, the combo book, old saves loading, a single offline file with no network requests.

### Known bugs and quirks

- **Confirmed, minor:** `Sim.reset()` does not clear `pendingStagger`, `lateRing` or `beam`. A restart at the wrong instant could carry a stagger or ring into the new fight. Fix: clear all three in `reset()`.
- **Shipped debug hooks:** remove `__g`, `?debug=1` and `__manual` for a public release, or keep them for tests.
- **Licences:** `build.mjs` strips legal comments. Restore three.js's MIT notice and the Cormorant Garamond OFL before publishing.
- **Never tested on a real iPhone**, and the previous developer could not hear the audio.
- **Safari, handled:** zoom and scroll gestures blocked, portrait is rotated by CSS (`toStage()` remaps touches), safe areas swap when rotated.
- **Safari, watch out:** `touchend` is cancelled, so `click` won't fire from taps; use `pointerup`. Vibration does nothing on iOS. The silent switch will likely mute Web Audio. File preview apps may not run the game.
- **Performance:** resolution drops by itself if frames are slow; "Shake and flashes: low" reduces effects.

### Next three

1. **Play on a real iPhone:** frame rate, sound mix, button reach, and whether each finishing button's effect is readable without the icons (asked, not yet answered).
2. **Make smart finishing choices pay:** a bot that picks finishers on purpose does not yet beat one that doesn't. Keep the baseline steady.
3. **Music:** the owner postponed it.

**Proposed but not approved, ask first:** a last-stand mechanic, gear or relics, a boss that learns your habits. The owner has also said more content beyond this demo fight comes later.
