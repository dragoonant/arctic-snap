import { BattleState } from './core/types';
import { RunSnapshot } from './core/run';
import { SaveData, emptySave } from './core/watch';

export const RUN_KEY = 'long-watch-save';
export const WATCH_KEY = 'long-watch-watch';
const OLD_WATCH_KEY = 'the-long-watch/save-v1';
export const GAME_ID = 'the-long-watch';
export const SAVE_VERSION = 3;

/** The run in progress, as one versioned envelope. */
export interface RunSave {
  game: typeof GAME_ID;
  version: number;
  savedAt: string;
  pilotId: string;
  house: string;
  run: RunSnapshot;
  battle: BattleState | null;
}

export type LoadResult = { ok: true; save: RunSave } | { ok: false; reason: string; missing?: boolean };

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const browserStore = (): Store | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined; // Access itself can throw when storage is blocked.
  }
};

let problem: string | null = null;

/** Why the last write failed, or null. The screens show it so a lost save is never silent. */
export const storageProblem = (): string | null => problem;

function write(key: string, value: string, store: Store | undefined): boolean {
  try {
    if (!store) throw new Error('no storage');
    store.setItem(key, value);
    problem = null;
    return true;
  } catch {
    problem = 'This browser refused to store your progress, so it will be lost when you leave.';
    return false;
  }
}

// ---- who holds the Watch ----

export function loadSave(store: Store | undefined = browserStore()): SaveData {
  try {
    let raw = store?.getItem(WATCH_KEY) ?? null;
    if (raw === null) {
      const old = store?.getItem(OLD_WATCH_KEY) ?? null;
      if (old !== null && store) {
        // Migrate once: read old, write new, remove old.
        if (write(WATCH_KEY, old, store)) store.removeItem(OLD_WATCH_KEY);
        raw = old;
      }
    }
    if (!raw) return emptySave();
    const data = JSON.parse(raw) as SaveData;
    if (!Array.isArray(data.reliefs)) return emptySave();
    return { watch: data.watch ?? null, reliefs: data.reliefs };
  } catch {
    return emptySave();
  }
}

export function storeSave(save: SaveData, store: Store | undefined = browserStore()): boolean {
  return write(WATCH_KEY, JSON.stringify(save), store);
}

// ---- the run in progress ----

export function storeRun(
  parts: { pilotId: string; house: string; run: RunSnapshot; battle: BattleState | null },
  store: Store | undefined = browserStore(),
  now: Date = new Date(),
): boolean {
  const save: RunSave = { game: GAME_ID, version: SAVE_VERSION, savedAt: now.toISOString(), ...parts };
  return write(RUN_KEY, JSON.stringify(save), store);
}

export function clearRun(store: Store | undefined = browserStore()): void {
  try {
    store?.removeItem(RUN_KEY);
  } catch {
    // Nothing more to do; the next write will report if storage is broken.
  }
}

/** Reads the saved run. `pilotIds` lists the pilots that exist now. */
export function loadRun(pilotIds: string[], store: Store | undefined = browserStore()): LoadResult {
  let raw: string | null;
  try {
    raw = store?.getItem(RUN_KEY) ?? null;
  } catch {
    return { ok: false, reason: 'This browser would not let the game read its save.' };
  }
  if (raw === null) return { ok: false, reason: 'No saved climb.', missing: true };
  let data: Partial<RunSave> | null;
  try {
    data = JSON.parse(raw) as Partial<RunSave> | null;
  } catch {
    return { ok: false, reason: 'The saved climb is not readable (it is not valid data).' };
  }
  if (typeof data !== 'object' || data === null || data.game !== GAME_ID) return { ok: false, reason: 'The saved climb belongs to a different game.' };
  if (typeof data.version !== 'number' || data.version > SAVE_VERSION) return { ok: false, reason: 'The saved climb was made by a newer version of the game.' };
  if (!Number.isInteger(data.version) || data.version < 1) return { ok: false, reason: 'The saved climb is from an unknown old version.' };
  if (data.version < SAVE_VERSION) return { ok: false, reason: 'This climb was saved by an older version of the game and cannot be reopened.' };
  if (typeof data.pilotId !== 'string' || !pilotIds.includes(data.pilotId)) return { ok: false, reason: 'The saved climb uses a pilot that no longer exists.' };
  if (typeof data.run !== 'object' || data.run === null || (data.battle !== null && typeof data.battle !== 'object')) {
    return { ok: false, reason: 'The saved climb is missing its contents.' };
  }
  return { ok: true, save: data as RunSave };
}
