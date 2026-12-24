import { describe, expect, it } from 'vitest';
import { Run, RunContent } from '../src/core/run';
import { Stop, bandRoutes, linkRows } from '../src/core/map';
import { mulberry32 } from '../src/core/rng';
import { BANDS, BAND_NAMES, EMBERLANCE_DECK, KESTREL, MODS, ORDNANCE_POOL, PILOT_DEFS, RECRUITS, SENTINEL, WATCH_ZERO } from '../src/data/content';
import { EVENTS } from '../src/data/events';
import { buildCradle } from '../src/core/watch';

const content: RunContent = { ace: KESTREL, deck: EMBERLANCE_DECK, bands: BANDS, cradle: buildCradle(null, { zero: WATCH_ZERO, sentinel: SENTINEL, forms: {} }), events: EVENTS, recruits: RECRUITS, ordnance: ORDNANCE_POOL, housePool: [], mods: MODS, pilots: PILOT_DEFS };

const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);
const maps = SEEDS.map((seed) => new Run(content, seed));

/** The stops of one band, with their indexes. */
const bandOf = (run: Run, name: string): { s: Stop; i: number }[] => run.stops.map((s, i) => ({ s, i })).filter((x) => x.s.band === name);
const gateOf = (run: Run, name: string): number => run.stops.findIndex((s) => s.band === name && s.kind === 'gate');

describe('the climb map', () => {
  it('has the four bands and then the Cradle as a single final fight', () => {
    for (const run of maps.slice(0, 20)) {
      expect([...new Set(run.stops.map((s) => s.band))]).toEqual(BAND_NAMES);
      const last = run.stops[run.stops.length - 1];
      expect(last.kind === 'fight' && last.cradle && last.boss).toBe(true);
      expect(last.next).toEqual([]);
      expect(bandOf(run, 'The Cradle')).toHaveLength(2);
    }
  });

  it('is plain JSON and the same for the same seed', () => {
    const a = new Run(content, 99);
    const b = new Run(content, 99);
    expect(JSON.parse(JSON.stringify(a.toJSON()))).toStrictEqual(a.toJSON());
    expect(b.stops).toEqual(a.stops);
    expect(new Run(content, 100).stops).not.toEqual(a.stops);
    expect(JSON.stringify(a.toJSON())).not.toContain('undefined');
  });

  it('links every stop to one or two stops in the next row, never crossing', () => {
    for (const run of maps) {
      for (const band of BANDS) {
        const stops = bandOf(run, band.name);
        const rows = new Map<number, { s: Stop; i: number }[]>();
        for (const x of stops) rows.set(x.s.row, [...(rows.get(x.s.row) ?? []), x]);
        const top = Math.max(...rows.keys());
        expect(top).toBe(band.rows + 1);
        for (let r = 1; r < top; r++) {
          const row = rows.get(r)!;
          expect(row.length).toBeGreaterThanOrEqual(2);
          expect(row.length).toBeLessThanOrEqual(3);
          let furthest = -1;
          for (const { s } of row) {
            expect(s.next.length).toBeGreaterThanOrEqual(1);
            expect(s.next.length).toBeLessThanOrEqual(r === top - 1 ? 1 : 2);
            for (const to of s.next) {
              const target = run.stops[to];
              expect(target.row).toBe(r + 1);
              expect(target.band).toBe(band.name);
            }
            // Going left to right, no stop may link further left than an earlier stop's furthest link: lines cannot cross.
            const cols = s.next.map((to) => run.stops[to].col).sort((p, q) => p - q);
            expect(cols[0]).toBeGreaterThanOrEqual(furthest);
            furthest = cols[cols.length - 1];
            expect(cols[cols.length - 1] - cols[0]).toBeLessThanOrEqual(1);
          }
        }
        expect(rows.get(top)).toHaveLength(1);
      }
    }
  });

  it('can reach every stop from the gate, and every route ends at the band boss', () => {
    for (const run of maps) {
      for (const band of BANDS) {
        const gate = gateOf(run, band.name);
        const seen = new Set<number>();
        const walk = (i: number): void => {
          if (seen.has(i)) return;
          seen.add(i);
          run.stops[i].next.forEach(walk);
        };
        walk(gate);
        const mine = bandOf(run, band.name);
        for (const { i } of mine) expect(seen.has(i)).toBe(true);
        // Every stop is entered from the row below.
        for (const { s, i } of mine) if (s.kind !== 'gate') expect(mine.some((x) => x.s.next.includes(i))).toBe(true);
        const routes = bandRoutes(run.stops, gate);
        expect(routes.length).toBeGreaterThan(1);
        for (const route of routes) {
          const end = run.stops[route[route.length - 1]];
          expect(end.kind === 'fight' && end.boss).toBe(true);
          expect(route).toHaveLength(band.rows + 2);
        }
      }
    }
  });

  it('keeps the rules on every route of every band', () => {
    const lengths: number[] = [];
    for (const run of maps) {
      for (const band of BANDS) {
        for (const route of bandRoutes(run.stops, gateOf(run, band.name))) {
          const stops = route.map((i) => run.stops[i]);
          const inner = stops.slice(1, -1);
          const ordinary = inner.filter((s) => s.kind === 'fight' && !s.elite).length;
          const elites = inner.filter((s) => s.kind === 'fight' && s.elite).length;
          const rest = inner.filter((s) => s.kind !== 'fight');
          expect(inner[0].kind === 'fight' && !inner[0].elite).toBe(true);
          expect(ordinary).toBeGreaterThanOrEqual(2);
          expect(elites).toBeLessThanOrEqual(1);
          expect(rest.length).toBeGreaterThanOrEqual(1);
          expect(inner.some((s) => s.kind === 'holdfast')).toBe(true);
          const before = stops[stops.length - 2];
          expect(['holdfast', 'trader']).toContain(before.kind);
          lengths.push(ordinary + elites + 1);
        }
      }
    }
    // About three fights a band, boss included: close to the climb before the map.
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    expect(mean).toBeGreaterThan(3);
    expect(mean).toBeLessThan(4.1);
  });

  it('gives no event twice in one climb, and band events only in their band', () => {
    const bandEvents = new Map(BANDS.map((b) => [b.name, new Set(b.events)]));
    for (const run of maps) {
      const ids = run.stops.flatMap((s) => (s.kind === 'event' ? [s.eventId] : []));
      expect(new Set(ids).size).toBe(ids.length);
      for (const s of run.stops) {
        if (s.kind !== 'event') continue;
        const def = EVENTS.find((e) => e.id === s.eventId)!;
        expect(def.band === 'any' || def.band === s.band).toBe(true);
        expect(def.band === 'any' || bandEvents.get(s.band)!.has(s.eventId)).toBe(true);
      }
    }
  });

  it('puts every kind of stop on the map somewhere', () => {
    const seen = new Set<string>();
    for (const run of maps) for (const s of run.stops) seen.add(s.kind === 'fight' ? (s.elite ? 'elite' : s.boss ? 'boss' : 'fight') : s.kind);
    for (const k of ['fight', 'elite', 'boss', 'holdfast', 'salvage', 'workshop', 'trader', 'tuneup', 'rescue', 'event']) expect(seen.has(k)).toBe(true);
  });

  it('climbs a whole map by legal moves only, and ends won', () => {
    for (const run of maps.slice(0, 40)) {
      let steps = 0;
      const visited: number[] = [];
      while (run.status === 'active' && steps++ < 100) {
        if (run.phase === 'node') run.advance();
        else {
          const moves = run.legalMoves();
          expect(moves.length).toBeGreaterThan(0);
          const pick = moves[steps % moves.length];
          expect(run.whyNot(pick)).toBeNull();
          expect(run.moveTo(pick)).toBe(true);
          visited.push(pick);
        }
      }
      expect(run.status).toBe('won');
      // Every route is the same length: rows and a boss in each band (4, 5, 5, 5 rows), then the Cradle.
      const nodes = run.trail.filter((i) => run.stops[i].kind !== 'gate').length;
      expect(nodes).toBe(BANDS.reduce((n, b) => n + b.rows + 1, 0) + 1);
    }
  });

  it('refuses moves that are not linked, and moves while a stop is being played', () => {
    const run = new Run(content, 5);
    const moves = run.legalMoves();
    const far = run.stops.findIndex((s, i) => !moves.includes(i) && s.kind !== 'gate');
    expect(run.whyNot(far)).toMatch(/not linked/);
    expect(run.moveTo(far)).toBe(false);
    expect(run.whyNot(9999)).toMatch(/no such stop/);
    run.moveTo(moves[0]);
    expect(run.legalMoves()).toEqual([]);
    expect(run.whyNot(moves[1])).toMatch(/Finish this stop/);
    expect(run.moveTo(moves[1])).toBe(false);
  });
});

describe('linkRows', () => {
  it('never crosses and always covers the next row, for every size', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rand = mulberry32(seed);
      for (const [n, m] of [[2, 2], [2, 3], [3, 2], [3, 3]]) {
        const links = linkRows(n, m, rand);
        expect(links).toHaveLength(n);
        const covered = new Set(links.flat());
        expect(covered.size).toBe(m);
        let furthest = -1;
        for (const to of links) {
          expect(to.length).toBeGreaterThanOrEqual(1);
          expect(to.length).toBeLessThanOrEqual(2);
          expect(to[0]).toBeGreaterThanOrEqual(furthest);
          furthest = to[to.length - 1];
        }
      }
    }
  });
});
