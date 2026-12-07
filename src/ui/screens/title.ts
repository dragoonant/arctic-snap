import { Screen, nav, state } from '../app';
import { button, h, plate } from '../dom';
import { WATCH_ZERO, PILOTS } from '../../data/content';
import { holderName } from '../../core/watch';
import { describeSave, openSave, readSave } from '../../session';
import { RUN_KEY, WATCH_KEY, clearRun, loadSave } from '../../storage';
import { forgetSettings, settings, updateSettings } from '../settings';
import { audioSettings, forgetAudio, playSfx, updateAudio } from '../audio';
import { artEl } from '../plates';
import { mechArt, pilotArt } from '../art';
import { openSlate } from '../layers';
import { spireMural } from '../mural';
import { bandNames } from '../bands';
import { CLIMB } from '../../data/content';
import { problemLine } from './common';
import { INTRO_KEY, introSeen } from './intro';

const STRIPES = ['#e2b21f', '#2fa79a', '#c8402c', '#9c4b2b', '#15110e'];

/** The duty roster plate: who holds the Watch, this climb, and everyone relieved. Also used on the victory screen. */
export function rosterPlate(o: { newHolder?: string; relieved?: string[]; climbNo: number; note?: string }): HTMLElement {
  const save = loadSave();
  const holder = o.newHolder ? undefined : save.watch;
  const name = o.newHolder ?? holderName(save, WATCH_ZERO);
  const def = holder?.ace ?? WATCH_ZERO;
  const relieved = o.relieved ?? [...save.reliefs].reverse();
  const picture = mechArt(def.id) || o.newHolder ? artEl(state.run?.ace ?? def, false) : artEl(def, false);
  return plate(
    'roster',
    {},
    h('div', { class: 'r-head' }, h('b', { class: 'st', text: 'Duty roster' }), h('span', { text: 'Painted fresh each relief' })),
    h(
      'div',
      { class: `r-row holder${o.newHolder ? ' repaint' : ''}` },
      h('div', { class: 'portrait' }, picture),
      h('div', {}, h('span', { class: 'lbl st', text: 'On the watch now' }), h('h2', { class: 'st st-big holder-name', text: name }), h('p', { text: o.note ?? (holder ? `${holder.ace.name}, with ${holder.wingmates.map((w) => w.name).join(' and ') || 'no wingmates'}. Holds the Cradle, the last stop of every climb.` : 'Holds the Cradle. The last stop of this climb.') })),
      h('div', { class: 'lampbox' }, h('i', { class: 'lamp on' }), 'On watch'),
    ),
    h('div', { class: 'r-row relief' }, h('div', { class: 'slotnum' }, 'Relief', h('b', { class: 'st', text: String(o.climbNo) })), h('div', {}, h('span', { class: 'lbl st', text: o.newHolder ? 'This relief' : 'This climb' }), h('h2', { class: 'st', text: `Relief no. ${o.climbNo}` })), o.newHolder ? h('div', { class: 'stamp done', text: 'Relieved' }) : h('div', { class: 'stamp', text: 'Your turn' })),
    h(
      'div',
      { class: 'r-row relieved' },
      h('div', { class: 'slotnum', text: 'Relieved' }),
      h('div', { class: 'lines' }, relieved.length ? relieved.map((n, i) => h('i', { text: `${relieved.length - i}. ${n}` })) : [h('i', { text: 'No one yet. The first climb is under way.' })]),
      h('span'),
    ),
  );
}

export function titleScreen(): Screen {
  state.run = null;
  state.battle = null;
  const save = loadSave();
  const saved = readSave();
  const bands = bandNames([...CLIMB]);
  const names = [...bands, 'The Cradle'];
  let here = -1;
  if (saved.ok) {
    const stops = saved.save.run.stops;
    const stop = stops[Math.min(saved.save.run.index, stops.length - 1)];
    here = names.indexOf(stop.band ?? '');
  }
  const mural = spireMural(names.map((n) => ({ label: n })), Math.max(0, here), { left: 'The Spire', right: here >= 0 ? 'Chalk marks the climb so far' : 'Five stops to the Cradle' }, here >= 0);

  let cont: HTMLElement | null = null;
  if (saved.ok) {
    const pilot = PILOTS.find((p) => p.ace.id === saved.save.pilotId)!;
    const lines = describeSave(saved.save).split('\n');
    const mech = pilot.ace;
    const art = mechArt(mech.id);
    const pil = pilotArt(mech.id);
    cont = h(
      'div',
      { class: 'cont btn-wrap' },
      h(
        'button',
        { class: 'btn', type: 'button', 'data-autofocus': '', 'aria-label': `Continue: ${lines.join(', ')}`, onclick: () => resume() },
        h('span', { class: 'thumb' }, art ? h('img', { src: art, alt: '' }) : artEl(mech, false), pil ? h('span', { class: 'pilot' }, h('img', { src: pil, alt: '' })) : h('span', { class: 'pilot' }, h('b', { class: 'st', text: (mech.pilot ?? '?')[0] }))),
        h('span', { class: 'txt' }, h('b', { class: 'st', text: 'Continue' }), h('span', { text: lines[0] }), h('span', { text: lines.slice(1).join(' · ') })),
        h('span', { class: 'go', 'aria-hidden': 'true', text: '▶' }),
      ),
    );
  } else if (!saved.missing) {
    cont = plate(
      'badsave',
      {},
      h('b', { class: 'st', text: 'Your saved climb cannot be opened' }),
      h('p', { text: saved.reason }),
      button('Discard it', () => {
        clearRun();
        nav.title();
      }, { cls: 'small', color: 'var(--red)' }),
    );
  }

  // The opening plays once, before the first climb; the title can replay it.
  const begin = (): void => (introSeen() ? nav.pilots() : nav.intro('pilots'));
  const newClimb = (): void => {
    if (saved.ok || !saved.missing) {
      openSlate({
        title: 'This replaces your saved climb',
        body: h('p', { text: 'Starting a new climb throws away the climb you saved. Your Watch roster stays.' }),
        buttons: [
          { label: 'Start a new climb', color: 'var(--red)', onClick: () => begin() },
          { label: 'Keep my saved climb' },
        ],
      });
    } else begin();
  };

  const el = h(
    'div',
    { class: 'screen title' },
    mural,
    h(
      'section',
      { class: 'col' },
      h(
        'header',
        { class: 'head' },
        h('div', { class: 'kicker', text: 'Holdfast duty roster' }),
        h('h1', { class: 'title st st-big', text: 'The Long Watch' }),
        h('div', { class: 'stripes' }, STRIPES.map((c) => h('i', { style: `--c:${c}` }))),
        h('p', { class: 'tag', text: 'Climb the ruined Spire. Whoever reaches the Cradle holds the Watch, until someone relieves them.' }),
      ),
      rosterPlate({ climbNo: save.reliefs.length + 1 }),
      problemLine(),
      h(
        'nav',
        { class: 'menu' },
        cont,
        h(
          'div',
          { class: 'row3' },
          button('New climb', newClimb, { cls: 'pale', aria: 'New climb' }),
          button('How to play', () => nav.howto(), { cls: 'pale' }),
          button('Settings', () => openSettings(), { cls: 'pale' }),
        ),
      ),
      h('div', { class: 'credit' }, button('Watch the opening', () => nav.intro('title'), { cls: 'small pale' }), plate('pl', {}, h('span', { class: 'st', text: 'a game by evilgouki' }))),
    ),
  );
  return { el };
}

function resume(): void {
  const saved = readSave();
  if (!saved.ok) return nav.title();
  const { run, battle } = openSave(saved.save);
  state.run = run;
  state.battle = battle;
  state.pilot = PILOTS.find((p) => p.ace.id === saved.save.pilotId) ?? null;
  if (battle) nav.fight(true);
  else nav.map();
}

function openSettings(): void {
  const body = h('div', { class: 'settings' });
  const render = (): void => {
    const s = settings();
    const seg = (label: string, active: boolean, on: () => void): HTMLElement => h('button', { class: `seg${active ? ' on' : ''}`, type: 'button', 'aria-pressed': String(active), onclick: on, text: label });
    const a = audioSettings();
    const LEVELS: [string, number][] = [['Off', 0], ['Low', 0.25], ['Mid', 0.5], ['High', 0.8], ['Full', 1]];
    const level = (name: string, value: number, set: (v: number) => void): HTMLElement =>
      h('div', { class: 'set-row' }, h('span', { class: 'set-name', text: name }), h('div', { class: 'segs' }, ...LEVELS.map(([label, v]) => seg(label, Math.abs(value - v) < 0.01, () => { set(v); render(); }))));
    body.replaceChildren(
      h('div', { class: 'set-row' }, h('span', { class: 'set-name', text: 'Effects speed' }), h('div', { class: 'segs' }, seg('Normal', s.speed === 'normal', () => { updateSettings({ speed: 'normal' }); render(); }), seg('Fast', s.speed === 'fast', () => { updateSettings({ speed: 'fast' }); render(); }))),
      h('div', { class: 'set-row' }, h('span', { class: 'set-name', text: 'Reduce motion' }), h('div', { class: 'segs' }, seg('Off', !s.reduceMotion, () => { updateSettings({ reduceMotion: false }); render(); }), seg('On', s.reduceMotion, () => { updateSettings({ reduceMotion: true }); render(); }))),
      level('Music', a.music, (v) => updateAudio({ music: v })),
      level('Sound effects', a.sfx, (v) => { updateAudio({ sfx: v }); playSfx('hit-light'); }),
      h('div', { class: 'set-row' }, h('span', { class: 'set-name', text: 'Mute everything' }), h('div', { class: 'segs' }, seg('Off', !a.muted, () => { updateAudio({ muted: false }); render(); }), seg('On', a.muted, () => { updateAudio({ muted: true }); render(); }))),
      h('p', { class: 'set-note', text: 'Reduce motion turns off lunges, shakes, shatters and the hangar shutter. Numbers and banners still show.' }),
      h('div', { class: 'set-row' }, h('span', { class: 'set-name', text: 'Saved data' }), button('Delete all saved data', () => confirmDelete(), { cls: 'small', color: 'var(--red)' })),
    );
  };
  render();
  openSlate({ title: 'Settings', body, buttons: [{ label: 'Done' }] });
}

function confirmDelete(): void {
  openSlate({
    title: 'Delete all saved data?',
    body: h('p', { text: 'This erases your saved climb, who holds the Watch, the roster of relieved pilots and your settings, in this browser. It cannot be undone.' }),
    buttons: [
      {
        label: 'Delete everything',
        color: 'var(--red)',
        onClick: () => {
          try {
            localStorage.removeItem(RUN_KEY);
            localStorage.removeItem(WATCH_KEY);
            localStorage.removeItem(INTRO_KEY);
            localStorage.removeItem('the-long-watch/save-v1');
          } catch {
            // Nothing stored if storage is blocked.
          }
          forgetSettings();
          forgetAudio();
          nav.title();
        },
      },
      { label: 'Keep it' },
    ],
  });
}
