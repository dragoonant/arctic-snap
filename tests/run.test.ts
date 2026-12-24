import { describe, expect, it } from 'vitest';
import { Run, RunContent, cardHull, cardMaxHull } from '../src/core/run';
import { toFight } from './helpers';
import { UnitCard } from '../src/core/types';
import { EMBERLANCE_DECK, KESTREL, MODS, ORDNANCE_POOL, PILOT_DEFS, RECRUITS, WASTES_BAND } from '../src/data/content';
import { EVENTS } from '../src/data/events';

const content: RunContent = { ace: KESTREL, deck: EMBERLANCE_DECK, bands: [WASTES_BAND], events: EVENTS, recruits: RECRUITS, ordnance: ORDNANCE_POOL, housePool: [], mods: MODS, pilots: PILOT_DEFS };

describe('run', () => {
  it('starts at the first gate, with the whole map laid out and the first row to choose from', () => {
    const run = new Run(content, 3);
    expect(run.here().kind).toBe('gate');
    expect(run.phase).toBe('move');
    expect(run.current()).toBeUndefined();
    expect(run.legalMoves().length).toBeGreaterThanOrEqual(2);
    for (const i of run.legalMoves()) {
      const s = run.stops[i];
      expect(s.kind).toBe('fight');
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

  const winWith = (run: Run, lost: string[] = [], setup?: (b: ReturnType<Run['startBattle']>) => void) => {
    if (run.current()?.kind !== 'fight') toFight(run);
    const battle = run.startBattle();
    setup?.(battle);
    battle.lostWingmates.push(...lost);
    battle.state.result = 'won';
    run.finishBattle(battle);
    return battle;
  };
  const flintOf = (run: Run) => run.deck.find((c): c is UnitCard => c.kind === 'unit' && c.unit.id === 'flint');

  it('Hull carries from one fight into the next, for the ace and for wingmates', () => {
    const run = new Run(content, 1);
    winWith(run, [], (b) => {
      b.allUnits('player')[0].hull = 4;
      const i = b.state.hand.findIndex((c) => c.kind === 'unit' && c.unit.id === 'flint');
      if (i < 0) b.state.hand.unshift(b.state.deck.find((c) => c.kind === 'unit' && c.unit.id === 'flint')!);
      b.playCard(Math.max(i, 0), { lane: 1 });
      b.allUnits('player').find((u) => u.def.id === 'flint')!.hull = 2;
    });
    expect(run.aceHull).toBe(4);
    expect(cardHull(flintOf(run)!)).toBe(2);
    toFight(run);
    const next = run.startBattle();
    expect(next.allUnits('player')[0].hull).toBe(4);
  });

  it('a withdrawn wingmate carries the Hull it left the board with', () => {
    const run = new Run(content, 1);
    winWith(run, [], (b) => {
      const i = b.state.hand.findIndex((c) => c.kind === 'unit' && c.unit.id === 'flint');
      if (i < 0) b.state.hand.unshift(b.state.deck.find((c) => c.kind === 'unit' && c.unit.id === 'flint')!);
      b.playCard(Math.max(i, 0), { lane: 1 });
      const flint = b.allUnits('player').find((u) => u.def.id === 'flint')!;
      flint.hull = 3;
      b.withdraw(flint.uid);
    });
    expect(cardHull(flintOf(run)!)).toBe(3);
    expect(flintOf(run)!.wrecked).toBeUndefined();
  });

  it('a destroyed wingmate is Wrecked at half its Hull ceiling; destroyed again it is lost and its pilot is benched', () => {
    const run = new Run(content, 1);
    winWith(run, ['flint']);
    const flint = flintOf(run)!;
    expect(flint.wrecked).toBe(true);
    expect(cardMaxHull(flint)).toBe(Math.ceil(flint.unit.hull / 2));
    expect(run.lastReport.wrecked).toEqual(['Flint']);
    winWith(run, ['flint']);
    expect(flintOf(run)).toBeUndefined();
    expect(run.bench.map((p) => p.name)).toEqual(['Tomo']);
    expect(run.lastReport.lost).toEqual(['Flint']);
  });

  it('a benched pilot can be seated in another mech; the pilot who was there goes to the bench', () => {
    const run = new Run(content, 1);
    winWith(run, ['flint']);
    winWith(run, ['flint']);
    const at = run.deck.findIndex((c) => c.kind === 'unit' && c.unit.id === 'ashguard');
    const before = { ...(run.deck[at] as UnitCard).unit };
    expect(run.reseat(0, at)).toBe(true);
    const after = (run.deck[at] as UnitCard).unit;
    expect(after.pilot).toBe('Tomo');
    expect(after.skill?.id).toBe('flare-up');
    // Sable gave +1 Hull; Tomo gives +1 Power and +2 Heat cap.
    expect(after.hull).toBe(before.hull - 1);
    expect(after.power).toBe(before.power + 1);
    expect(after.heatCap).toBe(before.heatCap + 2);
    expect(run.bench.map((p) => p.name)).toEqual(['Sable']);
    expect(JSON.parse(JSON.stringify(run.toJSON())).bench[0].skill.id).toBe('stare-down');
  });

  it('a field repair and a beaten band boss both repair the whole squad and clear Wrecked', () => {
    const run = new Run(content, 1);
    expect(run.needsRepair()).toBe(false);
    expect(run.fieldRepair()).toBe(false);
    winWith(run, ['flint'], (b) => (b.allUnits('player')[0].hull = 3));
    expect(run.needsRepair()).toBe(true);
    expect(run.fieldRepair()).toBe(true);
    expect(run.aceHull).toBe(run.ace.hull);
    expect(flintOf(run)!.wrecked).toBeUndefined();

    winWith(run, ['flint'], (b) => (b.allUnits('player')[0].hull = 3));
    toFight(run, 'boss');
    expect(run.current()?.kind === 'fight' && run.current()).toMatchObject({ boss: true });
    winWith(run, [], (b) => (b.allUnits('player')[0].hull = 2));
    expect(run.aceHull).toBe(run.ace.hull);
    expect(run.needsRepair()).toBe(false);
    expect(run.lastReport.repaired).toBe(true);
  });

  it('a mod that adds Hull adds it to the Hull carried, not just to the ceiling', () => {
    const run = new Run(content, 1);
    run.aceHull = 5;
    const hullMod = MODS.find((m) => { const probe = { ...KESTREL }; m.apply(probe); return probe.hull > KESTREL.hull; });
    if (!hullMod) return;
    const probe = { ...KESTREL };
    hullMod.apply(probe);
    run.applyMod(hullMod, 'ace');
    expect(run.aceHull).toBe(5 + probe.hull - KESTREL.hull);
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
    toFight(lost);
    const b = lost.startBattle();
    b.state.result = 'lost';
    lost.finishBattle(b);
    expect(lost.status).toBe('lost');

    const won = new Run(content, 1);
    for (let guard = 0; guard < 80 && won.status === 'active'; guard++) {
      if (won.phase === 'node') won.advance();
      else won.moveTo(won.legalMoves()[0]);
    }
    expect(won.status).toBe('won');
  });
});
