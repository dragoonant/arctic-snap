/**
 * Sound: one music track at a time with cross-fades, and effects with several takes each
 * so a repeated sound never plays the same file twice running (KB rule 35).
 * Files are found by name: assets/audio/music-<id>.mp3 and assets/audio/<effect>-<n>.mp3.
 */
const files = import.meta.glob<string>('../assets/audio/*.mp3', { eager: true, import: 'default' });

const MUSIC: Record<string, string> = {};
const TAKES: Record<string, string[]> = {};
for (const [path, url] of Object.entries(files)) {
  const name = path.replace(/^.*\/|\.mp3$/g, '');
  const music = /^music-(.+)$/.exec(name);
  const take = /^(.+)-\d+$/.exec(name);
  if (music) MUSIC[music[1]] = url;
  else if (take) (TAKES[take[1]] ??= []).push(url);
}

export type Sfx =
  | 'card-play' | 'card-draw' | 'shuffle' | 'deploy' | 'hit-light' | 'hit-heavy' | 'blocked' | 'destroyed'
  | 'vent' | 'overheat' | 'repair' | 'tick' | 'turn-end' | 'wave' | 'hoist' | 'ui-click' | 'ui-confirm'
  | 'drone' | 'jam' | 'lock-on' | 'skill' | 'fight-start'
  | 'shot-autocannon' | 'shot-cannon' | 'shot-missile' | 'shot-rail' | 'shot-lance' | 'shot-flame' | 'shot-sonic'
  | 'slash' | 'punch' | 'explosion' | 'explosion-small' | 'shield' | 'cut-in' | 'weld' | 'aura';

export interface AudioSettings {
  music: number;
  sfx: number;
  muted: boolean;
}

export const AUDIO_KEY = 'long-watch-audio';
const DEFAULTS: AudioSettings = { music: 0.5, sfx: 0.8, muted: false };
const clamp = (n: unknown, fallback: number): number => (typeof n === 'number' && n >= 0 && n <= 1 ? n : fallback);

let current: AudioSettings | null = null;

export function audioSettings(): AudioSettings {
  if (current) return current;
  let saved: Partial<AudioSettings> = {};
  try {
    saved = JSON.parse(localStorage.getItem(AUDIO_KEY) ?? '{}') as Partial<AudioSettings>;
  } catch {
    // Defaults are fine.
  }
  current = { music: clamp(saved.music, DEFAULTS.music), sfx: clamp(saved.sfx, DEFAULTS.sfx), muted: saved.muted === true };
  return current;
}

export function updateAudio(patch: Partial<AudioSettings>): void {
  current = { ...audioSettings(), ...patch };
  try {
    localStorage.setItem(AUDIO_KEY, JSON.stringify(current));
  } catch {
    // Still applies for this visit.
  }
  if (track) track.el.volume = musicLevel();
}

export function forgetAudio(): void {
  current = null;
  try {
    localStorage.removeItem(AUDIO_KEY);
  } catch {
    // Nothing to do.
  }
  if (track) track.el.volume = musicLevel();
}

// Music sits well under the effects so hits stay readable.
const musicLevel = (): number => (audioSettings().muted ? 0 : audioSettings().music * 0.55);
const sfxLevel = (): number => (audioSettings().muted ? 0 : audioSettings().sfx);

let unlocked = false;
let wanted: string | null = null;
let track: { id: string; el: HTMLAudioElement } | null = null;

function fade(el: HTMLAudioElement, to: number, ms: number, done?: () => void): void {
  const from = el.volume;
  const start = performance.now();
  const step = (): void => {
    const t = Math.min(1, (performance.now() - start) / ms);
    el.volume = Math.max(0, Math.min(1, from + (to - from) * t));
    if (t < 1) requestAnimationFrame(step);
    else done?.();
  };
  step();
}

/** Switches the looping track; the same id again is left playing. Pass null for silence. */
export function playMusic(id: string | null, loop = true): void {
  wanted = id;
  if (!unlocked) return;
  if (track?.id === id) return;
  if (track) {
    const old = track.el;
    fade(old, 0, 700, () => old.pause());
    track = null;
  }
  const url = id ? MUSIC[id] : undefined;
  if (!id || !url) return;
  const el = new Audio(url);
  el.loop = loop;
  el.volume = 0;
  track = { id, el };
  void el.play().then(() => fade(el, musicLevel(), 900)).catch(() => {
    // The browser refused (no gesture yet): the next gesture retries.
    if (track?.el === el) track = null;
    unlocked = false;
  });
}

const last: Record<string, number> = {};
const lastAt: Record<string, number> = {};

/** Plays one take of an effect, never the same take twice in a row. */
export function playSfx(id: Sfx, gain = 1): void {
  const takes = TAKES[id];
  if (!unlocked || !takes?.length || sfxLevel() === 0) return;
  // The same effect fired in one burst (a barrage) would stack into a bang.
  const now = performance.now();
  if (now - (lastAt[id] ?? -1000) < 60) return;
  lastAt[id] = now;
  let n = Math.floor(Math.random() * takes.length);
  if (takes.length > 1 && n === last[id]) n = (n + 1) % takes.length;
  last[id] = n;
  const el = new Audio(takes[n]);
  el.volume = Math.max(0, Math.min(1, sfxLevel() * gain));
  void el.play().catch(() => undefined);
}

/** Plays one narration file at the effects level after a short delay; returns a function that stops it. */
export function playVoice(url: string, delayMs = 0): () => void {
  if (!unlocked || !url || sfxLevel() === 0) return () => undefined;
  const el = new Audio(url);
  el.volume = sfxLevel();
  const t = window.setTimeout(() => void el.play().catch(() => undefined), delayMs);
  return () => {
    window.clearTimeout(t);
    el.pause();
  };
}

/** Fetches the sound files in the background so a later band's music or a rare effect is already cached. */
function warm(): void {
  const urls = [...Object.values(TAKES).flat(), ...Object.values(MUSIC)].filter((u) => !u.startsWith('data:'));
  let i = 0;
  const next = (): void => {
    const url = urls[i++];
    if (!url) return;
    fetch(url).then((r) => r.blob()).catch(() => undefined).finally(next);
  };
  next();
  next();
}

/** Browsers only allow sound after a gesture; call once at start-up. */
export function initAudio(): void {
  const unlock = (): void => {
    if (unlocked) return;
    unlocked = true;
    warm();
    if (wanted) {
      const id = wanted;
      track = null;
      playMusic(id);
    }
  };
  for (const type of ['pointerdown', 'keydown'] as const) document.addEventListener(type, unlock, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (!track) return;
    if (document.hidden) track.el.pause();
    else void track.el.play().catch(() => undefined);
  });
}

/** Music for a stop of the climb, from its band name and what kind of fight it is. */
export function stopMusic(stop: { band?: string; boss?: boolean; cradle?: boolean } | null | undefined): string {
  if (stop?.cradle) return 'cradle';
  if (stop?.boss) return 'boss';
  const band = (stop?.band ?? '').toLowerCase();
  if (band.includes('cloud')) return 'cloud';
  if (band.includes('dock')) return 'docks';
  if (band.includes('orbit')) return 'orbit';
  if (band.includes('cradle')) return 'cradle';
  return 'wastes';
}
