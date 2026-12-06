import { Run } from './run';
import { Encounter, Keywords, UnitDef } from './types';

/** The winner of a run, frozen as they were when they took the seat. */
export interface WatchSnapshot {
  ace: UnitDef;
  wingmates: UnitDef[];
}

export interface SaveData {
  /** Who holds the Cradle. Null means Watch Zero, the founder. */
  watch: WatchSnapshot | null;
  /** Names of everyone relieved so far, oldest first. */
  reliefs: string[];
}

export const PERK_CAP = 5;
const BOSS_HULL_BONUS = 12;
const ESCORT_HULL_BONUS = 3;

export const emptySave = (): SaveData => ({ watch: null, reliefs: [] });

/** Permanent bonus ace Hull earned by relieving past Watch-holders. */
export const perkHull = (save: SaveData): number => Math.min(PERK_CAP, save.reliefs.length);

export const holderName = (save: SaveData, zero: UnitDef): string => save.watch?.ace.pilot ?? zero.name;

const strength = (u: UnitDef): number => u.hull + 2 * u.power;

/** Saves the ace and the two strongest wingmates, mods included. */
export function takeSnapshot(run: Run): WatchSnapshot {
  const wingmates = run.deck
    .flatMap((c) => (c.kind === 'unit' ? [c.unit] : []))
    .sort((a, b) => strength(b) - strength(a))
    .slice(0, 2);
  return structuredClone({ ace: run.ace, wingmates });
}

export interface CradleParts {
  zero: UnitDef;
  sentinel: UnitDef;
  /** Watch-form rule for each ace id. */
  forms: Record<string, Keywords>;
}

/** Builds the final fight from whoever holds the Watch. */
export function buildCradle(watch: WatchSnapshot | null, parts: CradleParts): Encounter {
  const guards = { units: [parts.sentinel, parts.sentinel], delay: 0 };
  if (!watch) {
    return {
      name: 'The Cradle',
      intro: 'Watch Zero has held the seat since the fall. Relieve the Founder.',
      victory: 'WATCH RELIEVED',
      waves: [guards, { units: [parts.zero, parts.sentinel, parts.sentinel], delay: 6 }],
    };
  }
  const ace = watch.ace;
  const boss: UnitDef = {
    ...ace,
    id: `watch-${ace.id}`,
    pilot: `${ace.pilot}, Watch-holder`,
    hull: ace.hull + BOSS_HULL_BONUS,
    keywords: { ...ace.keywords, ...parts.forms[ace.id] },
    ace: false,
    boss: true,
  };
  const escorts = watch.wingmates.map((w) => ({ ...w, id: `watch-${w.id}`, hull: w.hull + ESCORT_HULL_BONUS }));
  return {
    name: 'The Cradle',
    intro: `${ace.pilot} took the seat and held as long as anyone could. Relieve them.`,
    victory: 'WATCH RELIEVED',
    waves: [guards, { units: [boss, ...escorts], delay: 6 }],
  };
}

/** The run's ace takes the seat and the previous holder is relieved. */
export function recordVictory(save: SaveData, run: Run, zero: UnitDef): { save: SaveData; relieved: string } {
  const relieved = holderName(save, zero);
  return { relieved, save: { watch: takeSnapshot(run), reliefs: [...save.reliefs, relieved] } };
}
