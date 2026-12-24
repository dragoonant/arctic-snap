import type { UnitDef } from '../core/types';
import { settings, stepMs } from './settings';

/**
 * Pilot lines as a small speech tag by the figure (M17). The words come from the pure helper `pilotLine`
 * in src/data/pilotlines.ts (the same lines the map's events use); this only decides when and where to show one.
 */
import { Moment, pilotId, pilotLine } from '../data/pilotlines';
export type { Moment };

/** One line for the pilot sitting in this mech at that moment, or null (no pilot, or no lines for them). */
export function lineFor(def: UnitDef, moment: Moment): string | null {
  if (!def.pilot) return null;
  return pilotLine(pilotId(def.pilot), moment, Math.random) || null;
}

/** Shows at most one tag at a time, never takes input, and goes after about 1.6 s (half that on Fast). */
export function createSpeaker(host: HTMLElement): { say(text: string, at: { x: number; y: number }, enemy: boolean): void; clear(): void } {
  let tag: HTMLElement | null = null;
  let timer = 0;
  const clear = (): void => {
    window.clearTimeout(timer);
    tag?.remove();
    tag = null;
  };
  return {
    clear,
    say(text, at, enemy) {
      clear();
      const t = document.createElement('div');
      t.className = `say${enemy ? ' foe' : ''}`;
      t.setAttribute('aria-hidden', 'true');
      t.textContent = text;
      t.style.left = `${at.x}px`;
      t.style.top = `${at.y}px`;
      host.append(t);
      tag = t;
      if (!settings().reduceMotion && t.animate) t.animate([{ opacity: 0, transform: 'translate(-50%,-90%) scale(.9)' }, { opacity: 1, transform: 'translate(-50%,-100%) scale(1)' }], { duration: stepMs(140), fill: 'both' });
      timer = window.setTimeout(clear, stepMs(1600));
    },
  };
}
