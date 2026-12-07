import { Battle } from '../core/battle';
import { Run } from '../core/run';
import { PilotInfo } from '../data/content';
import { settings } from './settings';

export interface Screen {
  el: HTMLElement;
  destroy?: () => void;
}

/** What the player is in the middle of. Plain references; the saved copy lives in storage. */
export const state: {
  run: Run | null;
  battle: Battle | null;
  pilot: PilotInfo | null;
  /** Name of the holder the last victory relieved. */
  relieved: string | null;
  /** Who finished the ace off, when known. */
  fall: string | null;
  /** The fight where the climb ended. */
  fallAt: string | null;
} = { run: null, battle: null, pilot: null, relieved: null, fall: null, fallAt: null };

/** Screens call these; main.ts fills them in so screens never import each other. */
export const nav = {
  title: (): void => {},
  pilots: (): void => {},
  map: (): void => {},
  fight: (_resumed: boolean): void => {},
  end: (): void => {},
  howto: (): void => {},
  intro: (_then: 'pilots' | 'title'): void => {},
};

let current: Screen | null = null;
let busy = false;

/** Swaps the screen behind a hangar shutter that rolls down and up. */
export async function show(next: Screen): Promise<void> {
  const host = document.getElementById('screen')!;
  const swap = (): void => {
    current?.destroy?.();
    host.replaceChildren(next.el);
    current = next;
    (host.querySelector('[data-autofocus]') as HTMLElement | null)?.focus({ preventScroll: true });
  };
  if (settings().reduceMotion || !current || busy) {
    swap();
    return;
  }
  busy = true;
  const shutter = document.getElementById('shutter')!;
  const down = shutter.animate([{ transform: 'translateY(-101%)' }, { transform: 'translateY(0)' }], { duration: 130, easing: 'ease-in', fill: 'forwards' });
  await down.finished;
  swap();
  await shutter.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-101%)' }], { duration: 170, easing: 'ease-out', fill: 'forwards' }).finished;
  busy = false;
}
