import { Run } from '../core/run';

/** Band names in climb order, ending with the Cradle. */
export function bandNames(stops: Run['stops']): string[] {
  return [...new Set(stops.map((s) => s.band))];
}

/** One-line place text for a run: band, and how far up that band the squad has got (the gate is row 0, the boss the last row). */
export function place(run: Run): { band: string; bandIndex: number; bands: number; stop: number; stops: number } {
  const at = run.stops[Math.min(run.index, run.stops.length - 1)];
  const bands = bandNames(run.stops);
  const top = Math.max(...run.stops.filter((s) => s.band === at.band).map((s) => s.row));
  return { band: at.band, bandIndex: bands.indexOf(at.band), bands: bands.length, stop: Math.max(1, at.row), stops: top };
}
