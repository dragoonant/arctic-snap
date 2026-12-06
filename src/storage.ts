import { SaveData, emptySave } from './core/watch';

const KEY = 'the-long-watch/save-v1';

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptySave();
    const data = JSON.parse(raw) as SaveData;
    if (!Array.isArray(data.reliefs)) return emptySave();
    return { watch: data.watch ?? null, reliefs: data.reliefs };
  } catch {
    return emptySave();
  }
}

export function storeSave(save: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Storage can be unavailable (private browsing); the run still plays.
  }
}
