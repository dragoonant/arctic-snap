import { Rng, shuffle } from './rng';
import { Encounter } from './types';

/**
 * The climb map. Each band is a small web: a gate you enter by, some rows of stops (two or three to a row), and the
 * band boss at the top. Every stop links to one or two stops in the next row, links never cross, every stop can be
 * reached and every route ends at the boss. Pure data: it is stored in the run as plain JSON.
 */

/** Stops that have nothing to fight. */
export type RestKind = 'holdfast' | 'salvage' | 'workshop' | 'trader' | 'tuneup' | 'rescue' | 'event';

interface Placed {
  /** The band this stop is in. */
  band: string;
  /** 0 is the gate, 1..rows the stops, rows + 1 the boss. */
  row: number;
  col: number;
  /** How many stops share this row, for drawing. */
  cols: number;
  /** Indexes (in the run's stop list) of the stops you can move to from here. */
  next: number[];
}

export interface FightStop extends Placed {
  kind: 'fight';
  encounter: Encounter;
  boss?: boolean;
  cradle?: boolean;
  /** An optional harder fight with a better reward. */
  elite?: boolean;
  /** The skirmish of a rescue stop, once the player has chosen to fight it. */
  rescue?: boolean;
}
export interface GateStop extends Placed {
  kind: 'gate';
}
export interface PlainStop extends Placed {
  kind: 'holdfast' | 'salvage' | 'workshop' | 'trader' | 'tuneup';
}
export interface RescueStop extends Placed {
  kind: 'rescue';
  /** The short fight that frees the stranded pilot. */
  encounter: Encounter;
}
export interface EventStop extends Placed {
  kind: 'event';
  eventId: string;
}
export type Stop = FightStop | GateStop | PlainStop | RescueStop | EventStop;
export type StopKind = Stop['kind'];

/** What the generator needs to know about a band. */
export interface BandSpec {
  name: string;
  /** Rows of stops between the gate and the boss. */
  rows: number;
  /** Ordinary fights; the generator rotates through them so a route does not repeat one. */
  fights: Encounter[];
  elites: Encounter[];
  boss: Encounter;
  /** The short fight of a rescue. */
  skirmish: Encounter;
  /** Ids of the story events that belong to this band. */
  events: string[];
}

/** Stops that can be reached from the gate and lead somewhere: a row of `n` linked into a row of `m`, never crossing. */
export function linkRows(n: number, m: number, rand: Rng): number[][] {
  for (let tries = 0; tries < 300; tries++) {
    const lo: number[] = [];
    const hi: number[] = [];
    for (let i = 0; i < n; i++) {
      lo[i] = i === 0 ? 0 : Math.min(m - 1, hi[i - 1] + (rand() < 0.5 ? 0 : 1));
      hi[i] = Math.min(m - 1, lo[i] + (rand() < 0.5 ? 0 : 1));
    }
    if (hi[n - 1] !== m - 1) continue;
    return lo.map((l, i) => Array.from({ length: hi[i] - l + 1 }, (_, k) => l + k));
  }
  // A plain spread: node i goes to the stop under it.
  return Array.from({ length: n }, (_, i) => [Math.min(m - 1, Math.floor((i * m) / n))]).map((t, i, all) => (i === n - 1 && all[i][0] < m - 1 ? [all[i][0], m - 1] : t));
}

const MIDDLE: [RestKind | 'fight' | 'elite', number][] = [
  ['fight', 27],
  ['event', 17],
  ['salvage', 22],
  ['tuneup', 9],
  ['elite', 9],
  ['trader', 8],
  ['workshop', 7],
  ['rescue', 7],
  ['holdfast', 3],
];

function weighted<T>(table: [T, number][], rand: Rng): T {
  const total = table.reduce((n, [, w]) => n + w, 0);
  let r = rand() * total;
  for (const [v, w] of table) {
    r -= w;
    if (r < 0) return v;
  }
  return table[0][0];
}

type Plan = (RestKind | 'fight' | 'elite')[][];

/** Every route from row 1 to the last row, as lists of (row, col). */
function routes(links: number[][][], sizes: number[]): [number, number][][] {
  const out: [number, number][][] = [];
  const walk = (row: number, col: number, path: [number, number][]): void => {
    const here: [number, number][] = [...path, [row, col]];
    if (row === sizes.length - 1) return void out.push(here);
    for (const to of links[row][col]) walk(row + 1, to, here);
  };
  for (let c = 0; c < sizes[0]; c++) walk(0, c, []);
  return out;
}

/** What the rules ask of every route through a band; returns what is wrong, or null. */
export function planProblem(plan: Plan, links: number[][][], rows: number): string | null {
  const sizes = plan.map((r) => r.length);
  const maxFights = 3;
  for (const path of routes(links, sizes)) {
    const kinds = path.map(([r, c]) => plan[r][c]);
    const ordinary = kinds.filter((k) => k === 'fight').length;
    const elites = kinds.filter((k) => k === 'elite').length;
    if (ordinary < 2) return 'fewer than two ordinary fights on a route';
    if (elites > 1) return 'two elites on a route';
    if (ordinary + elites > maxFights) return 'too many fights on a route';
    if (!kinds.some((k) => k !== 'fight' && k !== 'elite')) return 'no stop on a route';
    if (!kinds.includes('holdfast')) return 'no Holdfast on a route';
    if (kinds.filter((k) => k === 'trader').length > 1) return 'two traders on a route';
  }
  return null;
}

/** Picks what each stop is. Tries random plans until every route keeps the rules, then falls back to a plain one. */
function makePlan(rows: number, links: number[][][], sizes: number[], rand: Rng): Plan {
  for (let tries = 0; tries < 800; tries++) {
    const plan: Plan = sizes.map((n, r) => {
      if (r === 0) return Array(n).fill('fight');
      if (r === rows - 1) return Array.from({ length: n }, () => (rand() < 0.5 ? 'holdfast' : 'trader'));
      return Array.from({ length: n }, () => weighted(MIDDLE, rand));
    });
    // Rows should not be one repeated kind, and a band should have its elite and its story.
    const flat = plan.flat();
    if (plan.some((row, r) => r > 0 && r < rows - 1 && row.length > 1 && new Set(row).size === 1)) continue;
    if (tries < 600 && !(flat.includes('elite') && flat.includes('event') && (flat.includes('tuneup') || flat.includes('rescue') || flat.includes('trader')))) continue;
    if (flat.filter((k) => k === 'elite').length > 2) continue;
    // Not a wall of campfires: at most three Holdfasts in a band, and the row before the boss is not all one kind.
    if (tries < 600 && flat.filter((k) => k === 'holdfast').length > 3) continue;
    if (planProblem(plan, links, rows) === null) return plan;
  }
  // Always valid: fights all the way up, and a Holdfast before the boss.
  return sizes.map((n, r) => Array(n).fill(r === rows - 1 ? 'holdfast' : 'fight'));
}

/** Row sizes for the stops of a band: two or three each, and at least one row of three. */
function rowSizes(rows: number, rand: Rng): number[] {
  for (;;) {
    const sizes = Array.from({ length: rows }, (_, r) => (r === 0 ? (rand() < 0.5 ? 2 : 3) : rand() < 0.45 ? 2 : 3));
    if (sizes.includes(3) && sizes.includes(2)) return sizes;
  }
}

/**
 * One band's stops, in the order gate, row by row, boss. `base` is the index the gate will have in the run's list.
 * `events` are event ids to hand out (already free of repeats); `used` collects the ones taken.
 */
export function buildBand(spec: BandSpec, base: number, rand: Rng, anywhere: string[], used: Set<string>): Stop[] {
  const rows = spec.rows;
  const sizes = rowSizes(rows, rand);
  // links[r][c] = columns of row r + 1 that stop (r, c) leads to, for r in 0..rows - 2.
  const links: number[][][] = [];
  for (let r = 0; r < rows - 1; r++) links.push(linkRows(sizes[r], sizes[r + 1], rand));
  const plan = makePlan(rows, links, sizes, rand);

  // Flat index of each stop: gate, then rows 1..rows, then the boss.
  const starts: number[] = [];
  let at = base + 1;
  for (let r = 0; r < rows; r++) {
    starts.push(at);
    at += sizes[r];
  }
  const bossAt = at;
  const stops: Stop[] = [];
  const common = (row: number, col: number, cols: number, next: number[]): Placed => ({ band: spec.name, row, col, cols, next });

  stops.push({ kind: 'gate', ...common(0, 0, 1, Array.from({ length: sizes[0] }, (_, c) => starts[0] + c)) });

  const eventPool = shuffle([...spec.events.filter((id) => !used.has(id)), ...anywhere.filter((id) => !used.has(id))], rand);
  const elitePool = shuffle([...spec.elites], rand);
  let elitesUsed = 0;
  const lastFights = new Map<string, number>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < sizes[r]; c++) {
      const kind = plan[r][c];
      const next = r === rows - 1 ? [bossAt] : links[r][c].map((to) => starts[r + 1] + to);
      const place = common(r + 1, c, sizes[r], next);
      if (kind === 'fight') {
        // Prefer an encounter that none of the stops leading here already uses.
        const before = new Set<string>();
        if (r > 0) for (let pc = 0; pc < sizes[r - 1]; pc++) if (links[r - 1][pc].includes(c)) before.add(stopNameAt(stops, starts[r - 1] + pc - base));
        const order = spec.fights.map((_, k) => spec.fights[(r + c + k) % spec.fights.length]);
        const encounter = order.find((e) => !before.has(e.name)) ?? order[0];
        lastFights.set(encounter.name, (lastFights.get(encounter.name) ?? 0) + 1);
        stops.push({ kind: 'fight', encounter, ...place });
      } else if (kind === 'elite') {
        const encounter = elitePool[elitesUsed++ % elitePool.length];
        stops.push({ kind: 'fight', encounter, elite: true, ...place });
      } else if (kind === 'event') {
        const id = eventPool.shift() ?? spec.events[0];
        used.add(id);
        stops.push({ kind: 'event', eventId: id, ...place });
      } else if (kind === 'rescue') stops.push({ kind: 'rescue', encounter: spec.skirmish, ...place });
      else stops.push({ kind, ...place });
    }
  }
  stops.push({ kind: 'fight', encounter: spec.boss, boss: true, ...common(rows + 1, 0, 1, []) });
  return stops;
}

const stopNameAt = (stops: Stop[], local: number): string => {
  const s = stops[local];
  return s && 'encounter' in s ? s.encounter.name : '';
};

/** Every route through one band's stops (flat indexes, gate to boss), for tests and for the bot. */
export function bandRoutes(stops: Stop[], gate: number): number[][] {
  const out: number[][] = [];
  const walk = (i: number, path: number[]): void => {
    const here = [...path, i];
    const s = stops[i];
    if (s.kind === 'fight' && s.boss) return void out.push(here);
    for (const n of s.next) walk(n, here);
  };
  walk(gate, []);
  return out;
}
