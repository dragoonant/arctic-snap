import { describe, expect, it } from 'vitest';
import { Run, RunContent } from '../src/core/run';
import { EMBERLANCE_DECK, KESTREL, MODS, ORDNANCE_POOL, RECRUITS, WASTES } from '../src/data/content';

const content: RunContent = { ace: KESTREL, deck: EMBERLANCE_DECK, stops: WASTES, recruits: RECRUITS, ordnance: ORDNANCE_POOL, housePool: [], mods: MODS };

describe('run', () => {
  it('gives each choice stop two different node kinds', () => {
    const run = new Run(content, 3);
    for (const stop of run.stops) {
      if (stop.kind === 'choice') expect(new Set(stop.options).size).toBe(2);
    }
  });

  it('mods change one frame without touching the shared content', () => {
    const run = new Run(content, 1);
    const core = MODS.find((m) => m.id === 'core')!;
    expect(run.applyMod(core, 'ace')).toBe(true);
    expect(run.ace.power).toBe(KESTREL.power + 1);
    expect(run.ace.mods).toEqual(['Hot Core']);
    expect(KESTREL.mods).toBeUndefined();
    const ordIndex = run.deck.findIndex((c) => c.kind === 'ordnance');
    expect(run.applyMod(core, ordIndex)).toBe(false);
  });

  it('a wingmate destroyed in a won fight is injured for the next one', () => {
    const run = new Run(content, 1);
    const battle = run.startBattle();
    const flint = run.deck.find((c) => c.kind === 'unit' && c.unit.id === 'flint')!;
    battle.lostWingmates.push('flint');
    battle.state.result = 'won';
    run.finishBattle(battle);
    expect(flint.kind === 'unit' && flint.injured).toBe(true);
    expect(run.index).toBe(1);

    run.advance();
    const next = run.startBattle();
    next.state.hand.unshift(flint);
    next.playCard(0, { lane: 1 });
    expect(next.allUnits('player').find((u) => u.def.id === 'flint')?.hull).toBeLessThanOrEqual(3);
  });

  it('holdfast offers exclude wingmates already in the deck', () => {
    const run = new Run(content, 1);
    run.addCard(RECRUITS[0]);
    const offers = run.makeOffers('holdfast');
    expect(offers).toHaveLength(3);
    expect(offers.some((o) => o.type === 'card' && o.card.id === RECRUITS[0].id)).toBe(false);
  });

  it('losing a fight ends the run and clearing the last stop wins it', () => {
    const lost = new Run(content, 1);
    const b = lost.startBattle();
    b.state.result = 'lost';
    lost.finishBattle(b);
    expect(lost.status).toBe('lost');

    const won = new Run(content, 1);
    while (won.status === 'active') won.advance();
    expect(won.status).toBe('won');
  });
});
