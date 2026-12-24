import { h } from '../dom';
import { storageProblem } from '../../storage';

/** A red line when the browser refused to store progress (rule 22: never silent). */
export function problemLine(): HTMLElement | null {
  const p = storageProblem();
  return p ? h('p', { class: 'problem', role: 'alert', text: p }) : null;
}

import { Run } from '../../core/run';
import { place } from '../bands';

const TRACK_LABEL: Record<string, string> = { fight: 'Fight', gate: 'Gate', holdfast: 'Holdfast', salvage: 'Wreck', workshop: 'Workshop', trader: 'Trader', tuneup: 'Tune-up', rescue: 'Rescue', event: 'Event' };

/** The rows of the current band as a chalk line of numbered nodes: what was played, where the squad is, what is left. */
export function bandTrack(run: Run): HTMLElement {
  const at = place(run);
  const here = run.stops[Math.min(run.index, run.stops.length - 1)];
  const played = new Map<number, Run['stops'][number]>();
  for (const i of run.trail) if (run.stops[i]?.band === here.band) played.set(run.stops[i].row, run.stops[i]);
  return h(
    'ol',
    { class: 'track', 'aria-label': `Rows of ${at.band}: row ${at.stop} of ${at.stops}` },
    Array.from({ length: at.stops }, (_, n) => {
      const row = n + 1;
      const stop = played.get(row);
      const isHere = row === here.row;
      const cls = isHere ? 'here' : row < here.row ? 'done' : 'next';
      const boss = row === at.stops;
      const label = boss ? (here.band === 'The Cradle' ? 'Cradle' : 'Boss') : stop ? (stop.kind === 'fight' && stop.elite ? 'Elite' : TRACK_LABEL[stop.kind]) : 'Choose';
      return h('li', { class: `${cls}${boss ? ' boss' : ''}` }, h('i', { class: 'node' }, String(row)), h('span', { text: label }));
    }),
  );
}
