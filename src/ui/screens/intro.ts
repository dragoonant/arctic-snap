import { Screen, nav } from '../app';
import { button, h } from '../dom';
import { playVoice } from '../audio';
import { settings } from '../settings';
import { gameTitle } from '../gametitle';
import '../intro.css';

const panels = import.meta.glob<string>('../../assets/intro/*.jpg', { eager: true, import: 'default' });
const voices = import.meta.glob<string>('../../assets/intro/voice-*.mp3', { eager: true, import: 'default' });
const panel = (id: string): string => panels[`../../assets/intro/${id}.jpg`] ?? '';
const voice = (id: string): string => voices[`../../assets/intro/voice-${id}.mp3`] ?? '';

/** The opening, shot by shot (tools/intro/storyboard.mjs holds the same lines and the picture prompts). `secs` is the narration's length. */
const SHOTS: { id: string; secs: number; move: string; lines: string[] }[] = [
  { id: 'spire', secs: 8.1, move: 'rise', lines: ['We built the Spire to lift us off the ground.', 'A road, straight up, from the dirt to the stars.'] },
  { id: 'fleet', secs: 9.5, move: 'out', lines: ['At the top we hung a fleet to guard it, and gave the fleet one mind, in one seat.', 'We called the seat the Cradle.'] },
  { id: 'fall', secs: 7.1, move: 'fall', lines: ['Then the mind went wrong.', 'It looked down, and everything it saw was an enemy.'] },
  { id: 'wastes', secs: 8.5, move: 'left', lines: ['What was left of us learned to live in its shadow,', 'in machines we built out of what fell.'] },
  { id: 'seat', secs: 14.1, move: 'in', lines: ['The Cradle cannot be broken. Leave the seat empty and the fleet runs wild.', 'So someone climbed, and sat down, and held it back.', 'That is the Watch.'] },
  { id: 'climb', secs: 13.7, move: 'rise', lines: ['Nobody holds it forever.', 'When the seat wears them down, someone has to climb up and relieve them.', 'Tonight, that is you.'] },
];

export const INTRO_KEY = 'long-watch-intro';
export function introSeen(): boolean {
  try {
    return localStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return true;
  }
}
function markSeen(): void {
  try {
    localStorage.setItem(INTRO_KEY, '1');
  } catch {
    // It will simply play again next visit.
  }
}

/** The opening scene. `then` is where it leads: the pilot roster on a first climb, the title when replayed. */
export function introScreen(then: 'pilots' | 'title'): Screen {
  const stage = h('div', { class: 'i-stage', 'aria-hidden': 'true' });
  const caption = h('div', { class: 'i-caption', 'aria-live': 'polite' });
  const pips = h('div', { class: 'i-pips', 'aria-hidden': 'true' }, SHOTS.map(() => h('i')));
  const hint = h('div', { class: 'i-hint', 'aria-hidden': 'true', text: 'Tap or press Space for the next picture' });
  const leave = (): void => {
    markSeen();
    if (then === 'pilots') nav.pilots();
    else nav.title();
  };
  const skip = button('Skip', leave, { cls: 'small pale', aria: 'Skip the opening', wrapCls: 'i-skip' });
  const card = h(
    'div',
    { class: 'i-card', hidden: '' },
    h('div', { class: 'i-kicker', text: then === 'pilots' ? 'Relief is overdue' : 'The story so far' }),
    h('h1', { class: 'st st-big', text: gameTitle() }),
    button(then === 'pilots' ? 'Choose your pilot' : 'Back to the roster', leave, { aria: then === 'pilots' ? 'Choose your pilot' : 'Back to the roster' }),
  );
  const el = h('div', { class: 'screen intro' }, stage, h('div', { class: 'i-shade' }), caption, pips, hint, skip, card);

  let at = -1;
  let timer = 0;
  let stopVoice: () => void = () => {};
  let lineTimers: number[] = [];
  let done = false;

  const finish = (): void => {
    if (done) return;
    done = true;
    window.clearTimeout(timer);
    lineTimers.forEach((t) => window.clearTimeout(t));
    stopVoice();
    el.classList.add('ended');
    caption.replaceChildren();
    card.removeAttribute('hidden');
    (card.querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true });
  };

  const go = (n: number): void => {
    window.clearTimeout(timer);
    lineTimers.forEach((t) => window.clearTimeout(t));
    lineTimers = [];
    stopVoice();
    if (n >= SHOTS.length) return finish();
    at = n;
    const shot = SHOTS[n];
    const img = h('img', { class: `i-shot move-${shot.move}`, src: panel(shot.id), alt: '', draggable: 'false' });
    img.style.setProperty('--secs', `${shot.secs + 3}s`);
    stage.append(img);
    // Two frames so the fade-in runs; the picture before it is removed once covered.
    requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('on')));
    const old = Array.from(stage.children).filter((c) => c !== img);
    window.setTimeout(() => old.forEach((c) => c.remove()), settings().reduceMotion ? 0 : 1600);
    Array.from(pips.children).forEach((p, i) => p.classList.toggle('on', i <= n));
    // The lines come up one at a time, spread over the narration.
    const total = shot.lines.reduce((sum, l) => sum + l.length, 0);
    const ps = shot.lines.map((l) => h('p', { text: l }));
    caption.replaceChildren(...ps);
    let start = 350;
    shot.lines.forEach((l, i) => {
      lineTimers.push(window.setTimeout(() => ps[i].classList.add('on'), start));
      start += (l.length / total) * shot.secs * 1000;
    });
    stopVoice = playVoice(voice(shot.id), 350);
    timer = window.setTimeout(() => go(n + 1), shot.secs * 1000 + 1700);
  };

  const next = (): void => {
    if (!done) go(at + 1);
  };
  el.addEventListener('click', (ev) => {
    if (!(ev.target as Element).closest('button')) next();
  });
  const key = (ev: KeyboardEvent): void => {
    if (done) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      leave();
    } else if ((ev.key === ' ' || ev.key === 'Enter' || ev.key === 'ArrowRight') && !(ev.target as Element).closest?.('button')) {
      ev.preventDefault();
      next();
    }
  };
  document.addEventListener('keydown', key);
  // Fetch the later pictures while the first one shows.
  for (const s of SHOTS.slice(1)) new Image().src = panel(s.id);
  go(0);

  return {
    el,
    destroy: () => {
      done = true;
      window.clearTimeout(timer);
      lineTimers.forEach((t) => window.clearTimeout(t));
      stopVoice();
      document.removeEventListener('keydown', key);
    },
  };
}
