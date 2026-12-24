import { Run } from '../src/core/run';

/** Steps from stop to stop, skipping every stop that is not an ordinary fight, until one is on. */
export function toFight(run: Run, want: 'fight' | 'boss' = 'fight'): void {
  for (let guard = 0; guard < 40; guard++) {
    const cur = run.current();
    if (cur?.kind === 'fight' && (want === 'boss' ? cur.boss : !cur.elite && !cur.boss)) return;
    if (run.phase === 'node') run.advance();
    const moves = run.legalMoves();
    const fights = moves.filter((i) => { const s = run.stops[i]; return s.kind === 'fight' && (want === 'boss' ? s.boss : !s.elite && !s.boss); });
    run.moveTo(fights[0] ?? moves[0]);
  }
  throw new Error('no fight found');
}

