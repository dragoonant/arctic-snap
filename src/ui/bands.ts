import { Run } from '../core/run';

/** Band names in climb order, ending with the Cradle. */
export function bandNames(stops: Run['stops']): string[] {
  return [...new Set(stops.map((s) => s.band ?? ''))];
}

/** One-line place text for a run: band, stop within the band. */
export function place(run: Run): { band: string; bandIndex: number; bands: number; stop: number; stops: number } {
  const at = run.stops[Math.min(run.index, run.stops.length - 1)];
  const bands = bandNames(run.stops);
  const inBand = run.stops.filter((s) => s.band === at.band);
  return { band: at.band ?? '', bandIndex: bands.indexOf(at.band ?? ''), bands: bands.length, stop: inBand.indexOf(at) + 1, stops: inBand.length };
}
