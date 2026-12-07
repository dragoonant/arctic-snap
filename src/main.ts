import '@fontsource/saira-stencil-one/400.css';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow/800.css';
import './ui/wall.css';
import './ui/ui.css';
import { applySettings } from './ui/settings';
import { closeTop } from './ui/layers';
import { ensureSprite } from './ui/plates';
import { nav, show, state } from './ui/app';
import { titleScreen } from './ui/screens/title';
import { pilotScreen } from './ui/screens/pilots';
import { mapScreen } from './ui/screens/map';
import { fightScreen } from './ui/screens/fight';
import { endScreen } from './ui/screens/end';
import { howtoScreen } from './ui/screens/howto';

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

nav.title = () => void show(titleScreen());
nav.pilots = () => void show(pilotScreen());
nav.map = () => void show(state.run && state.run.status !== 'active' ? endScreen() : mapScreen());
nav.fight = (resumed) => void show(fightScreen(resumed));
nav.end = () => void show(endScreen());
nav.howto = () => void show(howtoScreen());

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && closeTop()) ev.preventDefault();
});

nav.title();

if (import.meta.env.DEV) Object.defineProperty(window, 'run', { get: () => state.run, configurable: true });
