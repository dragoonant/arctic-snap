import { describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import { CardDef, Encounter, OrdnanceCard, UnitDef } from '../src/core/types';

const unit = (over: Partial<UnitDef> = {}): UnitDef => ({
  id: 'u',
  name: 'Unit',
  hull: 10,
  power: 3,
  cycle: 3,
  heatCap: 4,
  heatPerAttack: 0,
  color: 0,
  ...over,
});

const ord = (effect: OrdnanceCard['effect'], target: OrdnanceCard['target'] = 'enemy'): OrdnanceCard => ({
  kind: 'ordnance',
  id: 'o',
  name: 'Ord',
  text: '',
  target,
  effect,
});

const setup = (deck: CardDef[], enemies: UnitDef[], ace: Partial<UnitDef> = {}, extraWaves: Encounter['waves'] = []) =>
  new Battle(deck, unit({ ace: true, name: 'Ace', ...ace }), { name: 't', waves: [{ units: enemies, delay: 0 }, ...extraWaves] }, { shuffle: false });

describe('battle rules', () => {
  it('plating ignores hits below its value', () => {
    const b = setup([ord({ damage: 3 })], [unit({ keywords: { plating: 4 }, cycle: 9 })]);
    b.playCard(0, { uid: b.allUnits('enemy')[0].uid });
    expect(b.allUnits('enemy')[0].hull).toBe(10);
  });

  it('lock-on doubles the next hit, which can beat plating', () => {
    const b = setup([ord({ damage: 3 }), ord({ lockOn: true })], [unit({ keywords: { plating: 4 }, cycle: 9 })]);
    const foe = b.allUnits('enemy')[0];
    b.playCard(b.state.hand.findIndex((c) => c.kind === 'ordnance' && c.effect.lockOn), { uid: foe.uid });
    b.playCard(0, { uid: foe.uid });
    expect(foe.hull).toBe(4);
    expect(foe.lockOn).toBe(false);
  });

  it('corrode bypasses plating and decays', () => {
    const b = setup([ord({ corrode: 3 })], [unit({ keywords: { plating: 4 }, cycle: 9 })], { power: 0 });
    const foe = b.allUnits('enemy')[0];
    b.playCard(0, { uid: foe.uid });
    b.pass();
    b.pass();
    expect(foe.hull).toBe(10 - 3 - 2 - 1);
    expect(foe.corrode).toBe(0);
  });

  it('units act when their timer reaches zero and heat adds power', () => {
    const b = setup([], [unit({ hull: 20, cycle: 9 })], { cycle: 1, heatPerAttack: 1, heatCap: 9 });
    const foe = b.allUnits('enemy')[0];
    b.pass();
    b.pass();
    expect(foe.hull).toBe(20 - 3 - 4);
  });

  it('overheating vents onto neighbours and delays the next action', () => {
    const b = setup([ord({ heat: 2 }, 'any')], [unit({ heatCap: 2, cycle: 9 }), unit({ hull: 5, cycle: 9 })], { power: 0 });
    const [hot, neighbour] = b.allUnits('enemy');
    b.playCard(0, { uid: hot.uid });
    expect(neighbour.hull).toBe(3);
    expect(hot.heat).toBe(0);
    expect(hot.timer).toBe(9 + 9 - 1);
  });

  it('retaliate damages the attacker', () => {
    const b = setup([], [unit({ keywords: { retaliate: 2 }, cycle: 9 })], { cycle: 1 });
    b.pass();
    expect(b.allUnits('player')[0].hull).toBe(8);
  });

  it('snipe hits the rear enemy in the lane', () => {
    const foes = [unit({ cycle: 9 }), unit({ cycle: 9 }), unit({ cycle: 9, name: 'Rear' })];
    const b = setup([], foes, { cycle: 1, keywords: { snipe: true } });
    b.pass();
    const lane0 = b.state.lanes.enemy[0];
    expect(lane0[0].hull).toBe(10);
    expect(lane0[lane0.length - 1].hull).toBe(7);
  });

  it('moving units is free and swaps occupied slots', () => {
    const wing: CardDef = { kind: 'unit', id: 'w', name: 'Wing', text: '', unit: unit({ name: 'Wing' }) };
    const b = setup([wing], [unit({ cycle: 9, hull: 99 })]);
    b.playCard(0, { lane: 0 });
    const turn = b.state.turn;
    const [ace, wingUnit] = b.state.lanes.player[0];
    expect(b.moveUnit(wingUnit.uid, 0, 0)).toBe(true);
    expect(b.state.lanes.player[0][0].uid).toBe(wingUnit.uid);
    expect(b.moveUnit(ace.uid, 1, 0)).toBe(true);
    expect(b.state.lanes.player[1][0].uid).toBe(ace.uid);
    expect(b.state.turn).toBe(turn);
  });

  it('resupply is free only when fully charged', () => {
    const b = setup([ord({ damage: 1 }), ord({ damage: 1 })], [unit({ cycle: 99, hull: 99 })], { power: 0 });
    b.resupply();
    expect(b.state.turn).toBe(2);
    for (let i = 0; i < 4; i++) b.pass();
    const turn = b.state.turn;
    b.resupply();
    expect(b.state.turn).toBe(turn);
  });

  it('losing the ace loses the fight', () => {
    const b = setup([], [unit({ power: 99, cycle: 1 })], { cycle: 9 });
    b.pass();
    expect(b.state.result).toBe('lost');
  });

  it('a cleared field does not hurry the next wave: it comes when its count runs out', () => {
    const b = setup([], [unit({ hull: 1, cycle: 9 })], { cycle: 1 }, [{ units: [unit({ hull: 1, cycle: 9 })], delay: 3 }]);
    b.pass(); // the ace clears the field
    expect(b.state.result).toBe('ongoing');
    expect(b.allUnits('enemy')).toHaveLength(0);
    b.pass();
    expect(b.allUnits('enemy')).toHaveLength(0);
    b.pass(); // third turn: the count runs out
    expect(b.allUnits('enemy')).toHaveLength(1);
    b.pass();
    expect(b.state.result).toBe('won');
  });

  it('the next wave can be called in early, and that does not use the turn', () => {
    const b = setup([], [unit({ hull: 1, cycle: 9 })], { cycle: 1 }, [{ units: [unit({ hull: 1, cycle: 9 })], delay: 5 }]);
    b.pass();
    expect(b.allUnits('enemy')).toHaveLength(0);
    expect(b.legalActions().some((a) => a.type === 'callWave')).toBe(true);
    const turn = b.state.turn;
    expect(b.apply({ type: 'callWave' })).toBe(true);
    expect(b.state.turn).toBe(turn);
    expect(b.allUnits('enemy')).toHaveLength(1);
    expect(b.whyNot({ type: 'callWave' })).toBe('No more waves are coming.');
    expect(b.legalActions().some((a) => a.type === 'callWave')).toBe(false);
    b.pass();
    expect(b.state.result).toBe('won');
  });
  const mech = (id: string, over: Partial<UnitDef> = {}): CardDef => ({ kind: 'unit', id, name: id, text: '', unit: unit({ id, name: id, ...over }) });

  it('enemies at Cycle 0 act before the player\'s mechs: a mech destroyed first never attacks', () => {
    const b = setup([mech('wing', { hull: 3, cycle: 1 })], [unit({ hull: 5, power: 3, cycle: 2 })], { cycle: 9 });
    b.playCard(0, { lane: 0, slot: 0 }); // wing in front; both timers tick: foe 1, wing acts at 0 and hits for 3
    const foe = b.allUnits('enemy')[0];
    expect(foe.hull).toBe(2);
    b.pass(); // foe and wing both reach 0: the foe goes first and destroys the wing, so the foe is still alive
    expect(b.allUnits('player').map((u) => u.def.name)).toEqual(['Ace']);
    expect(foe.hull).toBe(2);
    expect(b.lostWingmates).toEqual(['wing']);
  });

  it('a mech deploys with the Hull it carried in, and a Wrecked one has half its ceiling', () => {
    const hurt: CardDef = { ...(mech('hurt', { hull: 8 }) as Extract<CardDef, { kind: 'unit' }>), hullNow: 3 };
    const wreck: CardDef = { ...(mech('wreck', { hull: 7 }) as Extract<CardDef, { kind: 'unit' }>), wrecked: true };
    const b = new Battle([wreck, hurt], unit({ ace: true, name: 'Ace', hull: 10 }), { name: 't', waves: [{ units: [unit({ cycle: 9 })], delay: 0 }] }, { shuffle: false, aceHull: 4 });
    expect(b.allUnits('player')[0].hull).toBe(4);
    b.playCard(b.state.hand.findIndex((c) => c.id === 'hurt'), { lane: 1 });
    b.playCard(b.state.hand.findIndex((c) => c.id === 'wreck'), { lane: 1 });
    const [h, w] = ['hurt', 'wreck'].map((id) => b.allUnits('player').find((u) => u.def.id === id)!);
    expect(h.hull).toBe(3);
    expect(w.hull).toBe(4);
    expect(w.wrecked).toBe(true);
  });

  it('Withdraw is free, sends the card to the discard pile with its Hull and Rigs, and the ace cannot do it', () => {
    const b = setup([mech('wing', { hull: 6 })], [unit({ cycle: 9 })], { cycle: 9 });
    const ace = b.allUnits('player')[0];
    expect(b.whyNot({ type: 'withdraw', uid: ace.uid })).toBe('The ace cannot leave the fight.');
    b.playCard(0, { lane: 0 });
    const wing = b.allUnits('player').find((u) => u.def.id === 'wing')!;
    wing.hull = 2;
    wing.rigs.push({ kind: 'rig', id: 'r', name: 'R', text: '', rig: { power: 1 } });
    const turn = b.state.turn;
    expect(b.legalActions()).toContainEqual({ type: 'withdraw', uid: wing.uid });
    expect(b.apply({ type: 'withdraw', uid: wing.uid })).toBe(true);
    expect(b.state.turn).toBe(turn);
    expect(b.allUnits('player')).toHaveLength(1);
    expect(b.state.discard.map((c) => c.id)).toEqual(['wing', 'r']);
    expect(b.state.discard[0]).toMatchObject({ hullNow: 2 });
    expect(b.lostWingmates).toEqual([]);
    expect(Battle.fromState(JSON.parse(JSON.stringify(b.state))).state).toStrictEqual(b.state);
  });
});
