import '@fontsource/saira-stencil-one/400.css';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow/800.css';
import './ui/wall.css';
import './ui/ui.css';
import './ui/board.css';
import './ui/map.css';
import './ui/rig/rig.css';
import './ui/scene.css';
import { applySettings } from './ui/settings';
import { initAudio, playMusic, playSfx, stopMusic } from './ui/audio';
import { closeTop } from './ui/layers';
import { ensureSprite } from './ui/plates';
import { preloadArt } from './ui/art';
import { nav, show, state } from './ui/app';
import { titleScreen } from './ui/screens/title';
import { pilotScreen } from './ui/screens/pilots';
import { mapScreen } from './ui/screens/map';
import { fightScreen } from './ui/screens/fight';
import { endScreen } from './ui/screens/end';
import { howtoScreen } from './ui/screens/howto';
import { introScreen } from './ui/screens/intro';
import { framesScreen } from './ui/screens/frames';
import { fightUnitIds, preloadKits } from './ui/rig/figures';

// KB rule 24 fallback for browsers that ignore the CSS: no text selection or context menu outside form fields.
const typing = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
for (const type of ['selectstart', 'contextmenu'] as const) {
  document.addEventListener(type, (event) => {
    if (!typing(event.target)) event.preventDefault();
  });
}

applySettings();
ensureSprite();
initAudio();
preloadArt();

// A picture that fails to load is tried once more, then hidden so no broken-image box shows.
document.addEventListener('error', (event) => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement) || !img.src || img.src.startsWith('data:')) return;
  if (!img.dataset.retried) {
    img.dataset.retried = '1';
    const src = img.src;
    setTimeout(() => { img.src = src; }, 600);
  } else {
    img.style.visibility = 'hidden';
    img.closest('.fig, .figure, .sprite-wrap')?.classList.add('art-missing');
  }
}, true);

// Every button gets the same switch click; screens add their own sounds on top.
document.addEventListener('click', (event) => {
  const el = event.target instanceof Element ? event.target.closest('button, [role="button"]') : null;
  if (el && !(el as HTMLButtonElement).disabled) playSfx(el.matches('.hold, .confirm, [data-confirm]') ? 'ui-confirm' : 'ui-click', 0.6);
});
const stop = (): Parameters<typeof stopMusic>[0] => (state.run && state.run.status === 'active' ? (state.run.current() ?? state.run.here()) as Parameters<typeof stopMusic>[0] : null);

nav.title = () => (playMusic('title'), void show(titleScreen()));
nav.pilots = () => (playMusic('title'), void show(pilotScreen()));
const endMusic = (): void => playMusic(state.run?.status === 'won' ? 'victory' : 'defeat', false);
nav.map = () => {
  const over = !!state.run && state.run.status !== 'active';
  if (over) endMusic();
  // The map plays the band's own track, never the boss track: that starts with the fight.
  else playMusic(stopMusic({ band: stop()?.band }));
  void show(over ? endScreen() : mapScreen());
};
// The layers of the fight's figures are fetched first, so every figure is whole the moment the shutter lifts (it never waits more than 1.2 s).
nav.fight = (resumed) => {
  playMusic(stopMusic(stop()));
  const run = state.run;
  void (run ? preloadKits(fightUnitIds(run, stop()), 1200) : Promise.resolve()).then(() => show(fightScreen(resumed)));
};
nav.end = () => (endMusic(), void show(endScreen()));
nav.howto = () => void show(howtoScreen());
nav.intro = (then) => (playMusic('intro', false), void show(introScreen(then)));

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && closeTop()) ev.preventDefault();
});

// The frame shop (layered figures on audition) is opened by address only: add #frames.
if (location.hash === '#frames') void show(framesScreen());
else nav.title();
window.addEventListener('hashchange', () => { if (location.hash === '#frames') void show(framesScreen()); });

if (import.meta.env.DEV) Object.defineProperty(window, 'run', { get: () => state.run, configurable: true });
