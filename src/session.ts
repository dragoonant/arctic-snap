import { Battle } from './core/battle';
import { Run, RunContent } from './core/run';
import { buildCradle, perkHull } from './core/watch';
import { BANDS, MODS, ORDNANCE_POOL, PILOT_DEFS, PILOTS, PilotInfo, RECRUITS, SENTINEL, WATCH_ZERO } from './data/content';
import { EVENTS } from './data/events';
import { RunSave, loadRun, loadSave, storeRun } from './storage';

const FORMS = Object.fromEntries(PILOTS.map((p) => [p.ace.id, p.form]));

const contentFor = (pilot: PilotInfo, cradle: RunContent['cradle'], hullBonus = 0): RunContent => ({
  ace: { ...pilot.ace, hull: pilot.ace.hull + hullBonus },
  deck: pilot.deck,
  bands: BANDS,
  cradle,
  events: EVENTS,
  recruits: RECRUITS,
  ordnance: ORDNANCE_POOL,
  housePool: pilot.pool,
  mods: MODS,
  pilots: PILOT_DEFS,
});

/** Starts a climb: the Wastes, then the Cradle and whoever holds it. */
export function newRun(pilot: PilotInfo): Run {
  const save = loadSave();
  const cradle = buildCradle(save.watch, { zero: WATCH_ZERO, sentinel: SENTINEL, forms: FORMS });
  return new Run(contentFor(pilot, cradle, perkHull(save)), Math.floor(Math.random() * 2 ** 31));
}

/** Writes the run (and the fight, if one is on) to storage. Returns false if the browser refused. */
export function autosave(run: Run, battle: Battle | null): boolean {
  const pilot = PILOTS.find((p) => p.ace.id === run.ace.id);
  return storeRun({ pilotId: run.ace.id, house: pilot?.house ?? '', run: run.toJSON(), battle: battle ? battle.state : null });
}

export const pilotIds = (): string[] => PILOTS.map((p) => p.ace.id);

/** Reads the save and checks it can be reopened. Never throws. */
export function readSave(): { ok: true; save: RunSave; label: string } | { ok: false; reason: string; missing?: boolean } {
  const loaded = loadRun(pilotIds());
  if (!loaded.ok) return loaded;
  try {
    openSave(loaded.save);
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : 'The saved climb could not be restored.' };
  }
  return { ok: true, save: loaded.save, label: describeSave(loaded.save) };
}

/** Rebuilds the run and, if one was on, the fight. Throws if either fails to restore. */
export function openSave(save: RunSave): { run: Run; battle: Battle | null; house: string } {
  const pilot = PILOTS.find((p) => p.ace.id === save.pilotId)!;
  const run = Run.fromJSON(contentFor(pilot, undefined), save.run);
  const battle = save.battle ? Battle.fromState(save.battle) : null;
  if (battle && run.current()?.kind !== 'fight') throw new Error('The saved fight does not match the saved stop.');
  return { run, battle, house: pilot.house };
}

/** One line (or two) naming what Continue reopens. */
export function describeSave(save: RunSave): string {
  const pilot = PILOTS.find((p) => p.ace.id === save.pilotId)!;
  const { stops, index, phase } = save.run;
  const stop = stops[Math.min(index, stops.length - 1)];
  const bands = [...new Set(stops.map((s) => s.band))];
  const band = stop?.band ?? '';
  const last = Math.max(...stops.filter((s) => s.band === band).map((s) => s.row));
  const where = `${band}, ${phase === 'move' ? `row ${stop?.row ?? 0} of ${last} done` : `row ${stop?.row ?? 0} of ${last}`} (band ${bands.indexOf(band) + 1} of ${bands.length})`;
  const fight = save.battle && stop?.kind === 'fight' ? ` | in a fight: ${stop.encounter.name}, turn ${save.battle.turn}` : '';
  const when = new Date(save.savedAt);
  const stamp = Number.isNaN(when.getTime()) ? 'at an unknown time' : when.toLocaleString();
  return `${pilot.ace.pilot} in ${pilot.ace.name}\n${where}${fight}\nSaved ${stamp}`;
}
