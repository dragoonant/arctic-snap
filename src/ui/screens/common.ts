import { h } from '../dom';
import { storageProblem } from '../../storage';

/** A red line when the browser refused to store progress (rule 22: never silent). */
export function problemLine(): HTMLElement | null {
  const p = storageProblem();
  return p ? h('p', { class: 'problem', role: 'alert', text: p }) : null;
}

import { Run } from '../../core/run';
import { place } from '../bands';

/** The stops of the current band as a chalk line of numbered nodes. */
export function bandTrack(run: Run): HTMLElement {
  const at = place(run);
  const first = run.stops.findIndex((s) => s.band === run.stops[Math.min(run.index, run.stops.length - 1)].band);
  const inBand = run.stops.filter((s) => s.band === run.stops[Math.min(run.index, run.stops.length - 1)].band);
  return h(
    'ol',
    { class: 'track', 'aria-label': `Stops in ${at.band}: stop ${at.stop} of ${at.stops}` },
    inBand.map((s, n) => {
      const i = first + n;
      const cls = i < run.index ? 'done' : i === run.index ? 'here' : 'next';
      const boss = s.kind === 'fight' && s.boss;
      const label = s.kind === 'fight' ? (s.cradle ? 'Cradle' : boss ? 'Boss' : 'Fight') : 'Stop';
      return h('li', { class: `${cls}${boss ? ' boss' : ''}` }, h('i', { class: 'node' }, String(n + 1)), h('span', { text: label }));
    }),
  );
}
