export interface Settings {
  speed: 'normal' | 'fast';
  reduceMotion: boolean;
}

export const SETTINGS_KEY = 'long-watch-settings';

const prefersReduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let current: Settings | null = null;

export function settings(): Settings {
  if (current) return current;
  let saved: Partial<Settings> = {};
  try {
    saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<Settings>;
  } catch {
    // A bad settings record is not worth a message: defaults are fine.
  }
  current = { speed: saved.speed === 'fast' ? 'fast' : 'normal', reduceMotion: typeof saved.reduceMotion === 'boolean' ? saved.reduceMotion : prefersReduced() };
  return current;
}

export function updateSettings(patch: Partial<Settings>): void {
  current = { ...settings(), ...patch };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(current));
  } catch {
    // The setting still applies for this visit.
  }
  applySettings();
}

export function applySettings(): void {
  document.documentElement.classList.toggle('reduce', settings().reduceMotion);
}

/** Milliseconds for an effect step at the chosen speed. */
export const stepMs = (ms: number): number => (settings().speed === 'fast' ? ms * 0.5 : ms);

export function forgetSettings(): void {
  current = null;
  try {
    localStorage.removeItem(SETTINGS_KEY);
  } catch {
    // Nothing to do.
  }
  applySettings();
}
