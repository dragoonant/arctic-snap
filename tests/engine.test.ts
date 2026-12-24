import { describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import { Run, RunContent } from '../src/core/run';
import { Action, CardDef, Encounter, OrdnanceCard, UnitDef } from '../src/core/types';
import { BANDS, MODS, ORDNANCE_POOL, PILOTS, RECRUITS } from '../src/data/content';
import { EVENTS } from '../src/data/events';
import { toFight } from './helpers';

const unit = (over: Partial<UnitDef> = {}): UnitDef => ({
  id: 'u', name: 'Unit', hull: 10, power: 3, cycle: 3, heatCap: 4, heatPerAttack: 0, color: 0, ...over,
});
const ord = (id: string, effect: OrdnanceCard['effect'], target: OrdnanceCard['target'] = 'enemy'): OrdnanceCard => ({
  kind: 'ordnance', id, name: id, text: '', target, effect,
});
const wing = (id: string): CardDef => ({ kind: 'unit', id, name: id, text: '', unit: unit({ id, name: id, power: 1 }) });

/** A fight that makes Drones (hangar), halves (split) and a tether revival, with a small deck so it reshuffles. */
function busyFight(): Battle {
  const deck: CardDef[] = [
    ord('hit', { damage: 4 }), ord('hit2', { damage: 4 }), ord('fix', { repair: 3 }, 'ally'), ord('heat', { heat: 1 }, 'any'),
    wing('w1'), wing('w2'), ord('hit3', { damage: 2 }), ord('jam', { jam: 1 }),
  ];
  const enc: Encounter = {
    name: 'busy',
    waves: [
      { units: [
        unit({ id: 'hive', name: 'Hive', hull: 30, power: 1, cycle: 2, keywords: { hangar: true } }),
        unit({ id: 'splitter', name: 'Splitter', hull: 8, cycle: 4, keywords: { split: true } }),
        unit({ id: 'ta', name: 'TA', hull: 6, cycle: 5, keywords: { tether: 't' } }),
        unit({ id: 'tb', name: 'TB', hull: 30, cycle: 5, keywords: { tether: 't' } }),
      ], delay: 0 },
      { units: [unit({ id: 'late', name: 'Late', hull: 20, cycle: 6 })], delay: 7 },
    ],
  };
  return new Battle(deck, unit({ id: 'ace', name: 'Ace', ace: true, hull: 300, power: 4, cycle: 2 }), enc, { seed: 42 });
}

const pick = (n: number, len: number): number => Math.abs(Math.imul(n + 1, 2654435761)) % len;

/** Deterministic pick from the legal actions, so two fights given the same step numbers do the same thing. */
const stepAt = (b: Battle, i: number): string[] => {
  // Calling the wave in early is left out, so the step numbers below keep reaching the moments this fight was built to show.
  const actions = b.legalActions().filter((a) => a.type !== 'callWave');
  if (actions.length > 0) b.apply(actions[pick(i, actions.length)]);
  return b.takeEvents().map((e) => e.text);
};

const json = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe('plain-JSON fight state', () => {
  it('survives a JSON round trip unchanged', () => {
    const b = busyFight();
    for (let i = 0; i < 25; i++) stepAt(b, i);
    expect(json(b.state)).toStrictEqual(b.state);
    expect(Battle.fromState(json(b.state)).state).toStrictEqual(b.state);
  });

  it('a fight restored mid-way ends exactly where the uninterrupted fight does', () => {
    const N = 70;
    const whole = busyFight();
    let reshuffled = false;
    let sawDrone = false;
    let sawHalf = false;
    let revived = false;
    for (let i = 0; i < N; i++) {
      const before = whole.state.discard.length;
      const log = stepAt(whole, i);
      if (whole.state.discard.length < before) reshuffled = true;
      revived ||= log.some((t) => t.includes('back on its feet'));
      const ids = whole.allUnits().map((u) => u.def.id);
      sawDrone ||= ids.includes('drone');
      sawHalf ||= ids.includes('splitter-pip');
    }
    expect(reshuffled).toBe(true);
    expect(sawDrone).toBe(true);
    expect(sawHalf).toBe(true);
    expect(revived).toBe(true);

    for (const k of [1, 3, 8, 15, 30, 55]) {
      let b = busyFight();
      for (let i = 0; i < k; i++) stepAt(b, i);
      b = Battle.fromState(json(b.state));
      for (let i = k; i < N; i++) stepAt(b, i);
      expect(b.state).toStrictEqual(whole.state);
    }
  });

  it('a fork plays out exactly as the fight does, leaves the fight untouched and records no events', () => {
    for (const k of [0, 4, 12, 33]) {
      const b = busyFight();
      for (let i = 0; i < k; i++) stepAt(b, i);
      b.takeEvents();
      const before = json(b.state);
      const f = b.fork();
      expect(f.state).toStrictEqual(b.state);
      for (let i = k; i < k + 30; i++) stepAt(f, i);
      expect(f.takeEvents()).toHaveLength(0);
      expect(b.state).toStrictEqual(before);
      expect(b.takeEvents()).toHaveLength(0);
      for (let i = k; i < k + 30; i++) stepAt(b, i);
      expect(b.state).toStrictEqual(f.state);
    }
  });

  it('a withdrawal on a fork does not write Hull onto the fight\'s cards', () => {
    const b = busyFight();
    const hand = b.state.hand.findIndex((c) => c.kind === 'unit');
    expect(hand).toBeGreaterThanOrEqual(0);
    const f = b.fork();
    expect(f.apply({ type: 'play', hand, target: { lane: 0 } })).toBe(true);
    const wing = f.allUnits('player').find((u) => !u.def.ace)!;
    wing.hull = 1;
    expect(f.apply({ type: 'withdraw', uid: wing.uid })).toBe(true);
    expect(f.state.discard.some((c) => c.kind === 'unit' && c.hullNow === 1)).toBe(true);
    expect([...b.state.hand, ...b.state.deck, ...b.state.discard].every((c) => c.kind !== 'unit' || c.hullNow === undefined)).toBe(true);
  });

  it('restores the tether list and lost wingmates', () => {
    const b = busyFight();
    b.state.fallen.push({ def: unit({ id: 'x', keywords: { tether: 't' } }), side: 'enemy', lane: 0 });
    b.lostWingmates.push('w1');
    const r = Battle.fromState(json(b.state));
    expect(r.lostWingmates).toEqual(['w1']);
    expect(r.state.fallen).toHaveLength(1);
  });

  it('refuses damaged state', () => {
    expect(() => Battle.fromState({} as never)).toThrow();
    const s = json(busyFight().state) as unknown as Record<string, unknown>;
    delete s.rng;
    expect(() => Battle.fromState(s as never)).toThrow();
  });
});

const content = (pilot = PILOTS[0]): RunContent => ({ ace: pilot.ace, deck: pilot.deck, bands: BANDS, events: EVENTS, recruits: RECRUITS, ordnance: ORDNANCE_POOL, housePool: pilot.pool, mods: MODS });

describe('plain-JSON run', () => {
  it('a restored run gives the same offers and the same next fight', () => {
    const a = new Run(content(), 77);
    toFight(a);
    a.makeOffers('holdfast');
    a.applyMod(MODS[0], 'ace');
    const b = Run.fromJSON(content(), json(a.toJSON()));
    expect(b.toJSON()).toStrictEqual(a.toJSON());
    const ids = (r: Run) => (['holdfast', 'salvage', 'holdfast'] as const).map((k) => r.makeOffers(k).map((o) => (o.type === 'mod' ? o.mod.id : o.card.id)));
    expect(ids(b)).toEqual(ids(a));
    expect(b.startBattle().state).toStrictEqual(a.startBattle().state);
    expect(b.toJSON().rng).toBe(a.toJSON().rng);
  });

  it('keeps stops, progress and mods across the round trip', () => {
    const a = new Run(content(), 5);
    a.moveTo(a.legalMoves()[0]);
    a.advance();
    a.applyMod(MODS[0], 'ace');
    const b = Run.fromJSON(content(), json(a.toJSON()));
    expect(b.index).toBe(a.index);
    expect(b.phase).toBe('move');
    expect(b.trail).toEqual(a.trail);
    expect(b.ace.mods).toEqual([MODS[0].name]);
    expect(b.stops).toEqual(a.stops);
  });

  it('refuses a damaged snapshot', () => {
    expect(() => Run.fromJSON(content(), {} as never)).toThrow();
  });
});

describe('legalActions, apply and whyNot', () => {
  it('lists only accepted actions and is never empty while the fight is on', () => {
    let steps = 0;
    for (const pilot of PILOTS) {
      const run = new Run(content(pilot), 9);
      toFight(run);
      for (let fight = 0; fight < 3 && steps < 600; fight++) {
        const b = run.startBattle();
        for (let i = 0; i < 70 && b.state.result === 'ongoing'; i++, steps++) {
          const actions = b.legalActions();
          expect(actions.length).toBeGreaterThan(0);
          expect(actions).toContainEqual({ type: 'pass' });
          for (const a of actions) {
            expect(b.whyNot(a)).toBeNull();
            expect(Battle.fromState(json(b.state)).apply(a)).toBe(true);
          }
          b.apply(actions[pick(steps, actions.length)]);
          b.takeEvents();
        }
      }
    }
    expect(steps).toBeGreaterThan(300);
  });

  it('is empty once the fight is over', () => {
    const b = busyFight();
    b.state.result = 'won';
    expect(b.legalActions()).toEqual([]);
    expect(b.whyNot({ type: 'pass' })).toBe('The fight is over.');
    expect(b.apply({ type: 'pass' })).toBe(false);
  });

  it('whyNot explains refusals and returns null for legal plays', () => {
    const deck: CardDef[] = [ord('hit', { damage: 1 }), ord('fix', { repair: 1 }, 'ally'), wing('a'), wing('b'), wing('c')];
    const b = new Battle(deck, unit({ ace: true, name: 'Ace', cycle: 9 }), { name: 't', waves: [{ units: [unit({ cycle: 9, hull: 50 })], delay: 0 }] }, { shuffle: false });
    const hand = b.state.hand;
    const hit = hand.findIndex((c) => c.id === 'hit');
    const fix = hand.findIndex((c) => c.id === 'fix');
    const foe = b.allUnits('enemy')[0];
    const ace = b.allUnits('player')[0];
    expect(b.whyNot({ type: 'play', hand: hit, target: {} })).toBe('Pick an enemy.');
    expect(b.whyNot({ type: 'play', hand: hit, target: { uid: ace.uid } })).toBe('Pick an enemy.');
    expect(b.whyNot({ type: 'play', hand: fix, target: { uid: foe.uid } })).toBe('Pick one of your units.');
    expect(b.whyNot({ type: 'play', hand: 99, target: {} })).toBe('There is no card there.');
    expect(b.whyNot({ type: 'play', hand: hit, target: { uid: foe.uid } })).toBeNull();
    expect(b.whyNot({ type: 'move', uid: foe.uid, lane: 1, slot: 0 })).toBe('Pick one of your units.');
    expect(b.whyNot({ type: 'move', uid: ace.uid, lane: 5, slot: 0 })).toBe('Pick a lane.');
    expect(b.whyNot({ type: 'move', uid: ace.uid, lane: 1, slot: 0 })).toBeNull();

    // Fill lane 1, then a third wingmate cannot go there.
    const wings = () => b.state.hand.findIndex((c) => c.kind === 'unit');
    b.apply({ type: 'play', hand: wings(), target: { lane: 1 } });
    b.apply({ type: 'play', hand: wings(), target: { lane: 1 } });
    b.apply({ type: 'play', hand: wings(), target: { lane: 1 } });
    expect(b.state.lanes.player[1]).toHaveLength(3);
    const idx = b.state.hand.findIndex((c) => c.kind === 'unit');
    if (idx >= 0) expect(b.whyNot({ type: 'play', hand: idx, target: { lane: 1 } })).toBe('That lane is full.');
    expect(b.whyNot({ type: 'move', uid: ace.uid, lane: 1, slot: 2 })).toBeNull(); // swap is fine
  });

  it('apply returns false on garbage and changes nothing', () => {
    const b = busyFight();
    const before = json(b.state);
    const junk: unknown[] = [
      null, undefined, 5, 'pass', [], {}, { type: 'nope' }, { type: 'play' }, { type: 'play', hand: 'a', target: null },
      { type: 'play', hand: 0, target: { uid: {} } }, { type: 'play', hand: -1, target: { lane: 0 } }, { type: 'play', hand: 1.5, target: {} },
      { type: 'play', hand: 4, target: { lane: 'x' } }, { type: 'move' }, { type: 'move', uid: NaN, lane: 0, slot: 0 },
      { type: 'move', uid: 1, lane: 0, slot: 99 }, { type: 'move', uid: 1, lane: 0, slot: 1.5 }, { type: 'move', uid: 1, lane: -1, slot: 0 },
    ];
    for (const j of junk) {
      expect(() => b.apply(j as Action)).not.toThrow();
      expect(b.apply(j as Action)).toBe(false);
      expect(() => b.whyNot(j as Action)).not.toThrow();
    }
    expect(b.state).toStrictEqual(before);
  });
});
