import { describe, expect, it } from 'vitest';
import { Battle, DRONE, SCRAP, unitPower } from '../src/core/battle';
import { CardDef, OrdnanceCard, UnitDef } from '../src/core/types';
import { HOUSE_POOLS } from '../src/data/content';

const unit = (over: Partial<UnitDef> = {}): UnitDef => ({ id: 'u', name: 'U', hull: 10, power: 3, cycle: 3, heatCap: 9, heatPerAttack: 0, color: 0, ...over });
const ord = (effect: OrdnanceCard['effect'], target: OrdnanceCard['target'] = 'enemy'): OrdnanceCard => ({ kind: 'ordnance', id: 'o', name: 'O', text: '', target, effect });
const setup = (deck: CardDef[], enemies: UnitDef[], ace: Partial<UnitDef> = {}) =>
  new Battle(deck, unit({ ace: true, ...ace }), { name: 't', waves: [{ units: enemies, delay: 0 }] }, { shuffle: false });

describe('Rustwrights', () => {
  it('grit adds Power each time the unit survives damage', () => {
    const b = setup([], [unit({ power: 1, cycle: 1, hull: 99 })], { cycle: 9, keywords: { grit: 1 } });
    b.pass();
    b.pass();
    const ace = b.allUnits('player')[0];
    expect(unitPower(ace, b.state.lanes)).toBe(5);
  });

  it('scrapper makes Scrap, which is free and used up', () => {
    const b = setup([], [unit({ cycle: 99, hull: 99, power: 0 })], { cycle: 1, keywords: { scrapper: 1 } });
    b.pass();
    expect(b.state.hand.map((c) => c.id)).toEqual(['scrap']);
    const ace = b.allUnits('player')[0];
    ace.hull = 5;
    const turn = b.state.turn;
    expect(b.playCard(0, { uid: ace.uid })).toBe(true);
    expect(ace.hull).toBe(6);
    expect(b.state.turn).toBe(turn);
    expect(b.state.discard).toHaveLength(0);
  });

  it('scrap cannon uses up all Scrap for damage', () => {
    const b = setup([ord({ scrapDamage: 3 })], [unit({ cycle: 99, hull: 20 })], { power: 0 });
    b.state.hand.push(SCRAP, SCRAP);
    b.playCard(0, { uid: b.allUnits('enemy')[0].uid });
    expect(b.allUnits('enemy')[0].hull).toBe(14);
    expect(b.state.hand).toHaveLength(0);
  });

  it('scrap cannon with a limit uses up only that many Scrap, and the rest stay in hand', () => {
    const b = setup([ord({ scrapDamage: 3, scrapMax: 3 })], [unit({ cycle: 99, hull: 40 })], { power: 0 });
    b.state.hand.push(SCRAP, SCRAP, SCRAP, SCRAP, SCRAP);
    b.playCard(0, { uid: b.allUnits('enemy')[0].uid });
    expect(b.allUnits('enemy')[0].hull).toBe(31);
    expect(b.state.hand.filter((c) => c.id === SCRAP.id)).toHaveLength(2);
    expect(SCRAP.effect.repair).toBe(1);
  });

  it('the real Scrap Cannon takes at most 3 Scrap for 3 damage each', () => {
    const cannon = HOUSE_POOLS['Rustwrights'].find((c) => c.id === 'scrap-cannon');
    expect(cannon).toMatchObject({ kind: 'ordnance', effect: { scrapDamage: 3, scrapMax: 3 } });
  });

  it('absorb feeds on fallen opposing units', () => {
    const wing: CardDef = { kind: 'unit', id: 'w', name: 'W', text: '', unit: unit({ id: 'w', hull: 1, power: 0 }) };
    const b = setup([wing], [unit({ power: 2, cycle: 1, hull: 20, keywords: { absorb: 1 } })], { power: 0 });
    b.playCard(0, { lane: 0, slot: 0 });
    const boss = b.allUnits('enemy')[0];
    expect(boss.bonusPower).toBe(1);
    expect(b.lostWingmates).toEqual(['w']);
  });

  it('second wind revives once, but not with Heat', () => {
    const cold = setup([ord({ damage: 20 }), ord({ damage: 20 })], [unit({ cycle: 99, keywords: { secondWind: true } })], { power: 0 });
    const foe = cold.allUnits('enemy')[0];
    cold.playCard(0, { uid: foe.uid });
    expect(foe.hull).toBe(5);
    cold.playCard(0, { uid: foe.uid });
    expect(cold.state.result).toBe('won');

    const hot = setup([ord({ heat: 1 }, 'any'), ord({ damage: 20 })], [unit({ cycle: 99, keywords: { secondWind: true } })], { power: 0 });
    const target = hot.allUnits('enemy')[0];
    hot.playCard(hot.state.hand.findIndex((c) => c.kind === 'ordnance' && c.effect.heat), { uid: target.uid });
    hot.playCard(0, { uid: target.uid });
    expect(hot.state.result).toBe('won');
  });
});

describe('The Choir', () => {
  it('hangar launches drones and harmony counts them', () => {
    const b = setup([], [unit({ cycle: 99, hull: 99, power: 0 })], { power: 1, cycle: 1, keywords: { hangar: true, harmony: 1 } });
    b.pass();
    b.pass();
    const [ace, ...drones] = b.state.lanes.player[0];
    expect(drones.map((d) => d.def.id)).toEqual([DRONE.id, DRONE.id]);
    expect(unitPower(ace, b.state.lanes)).toBe(3);
    b.pass();
    expect(b.allUnits('player')).toHaveLength(3);
    expect(b.lostWingmates).toEqual([]);
  });

  it('choir shield passes damage to a drone while one is alive', () => {
    const b = setup([ord({ damage: 5 }), ord({ damage: 5 })], [unit({ cycle: 99, keywords: { choirShield: true } }), DRONE], { power: 0, cycle: 99 });
    const boss = b.allUnits('enemy')[0];
    b.playCard(0, { uid: boss.uid });
    expect(boss.hull).toBe(10);
    expect(b.allUnits('enemy')).toHaveLength(1);
    b.playCard(0, { uid: boss.uid });
    expect(boss.hull).toBe(5);
  });

  it('multi attacks more than once and mender repairs allies', () => {
    const wing: CardDef = { kind: 'unit', id: 'w', name: 'W', text: '', unit: unit({ id: 'w', power: 0, cycle: 1, keywords: { mender: 1 } }) };
    const b = setup([wing], [unit({ cycle: 99, hull: 20, power: 0 })], { power: 2, cycle: 1, keywords: { multi: 2 } });
    b.allUnits('player')[0].hull = 5;
    b.playCard(0, { lane: 1 });
    expect(b.allUnits('enemy')[0].hull).toBe(16);
    expect(b.allUnits('player')[0].hull).toBe(6);
  });

  it('split leaves two halves that must also be destroyed', () => {
    const b = setup([ord({ damage: 20 })], [unit({ name: 'Duet', cycle: 99, keywords: { split: true } })], { power: 0 });
    b.playCard(0, { uid: b.allUnits('enemy')[0].uid });
    expect(b.state.result).toBe('ongoing');
    expect(b.allUnits('enemy').map((u) => [u.def.name, u.hull])).toEqual([['Pip', 5], ['Pop', 5]]);
    expect(b.allUnits('enemy')[0].def.keywords?.split).toBeUndefined();
  });
});

describe('band bosses', () => {
  it('ward punishes attackers except when its timer is 2 or less', () => {
    const warded = setup([], [unit({ cycle: 9, hull: 30, keywords: { ward: 2 } })], { cycle: 1 });
    warded.pass();
    expect(warded.allUnits('player')[0].hull).toBe(8);
    const open = setup([], [unit({ cycle: 2, power: 0, hull: 30, keywords: { ward: 2 } })], { cycle: 1 });
    open.pass();
    expect(open.allUnits('player')[0].hull).toBe(10);
  });

  it('a tethered unit is raised by its partner unless both fall in the same turn', () => {
    const twin = (name: string) => unit({ id: name, name, cycle: 99, power: 0, keywords: { tether: 't' } });
    const one = setup([ord({ damage: 20 })], [twin('A'), twin('B')], { power: 0 });
    one.playCard(0, { uid: one.allUnits('enemy')[0].uid });
    expect(one.allUnits('enemy').map((u) => [u.def.name, u.hull]).sort()).toEqual([['A', 5], ['B', 10]]);

    const both = setup([ord({ damage: 20 })], [twin('A'), twin('B')], { power: 20, cycle: 1, keywords: { sweep: true } });
    both.pass();
    expect(both.state.result).toBe('won');

    const split = setup([ord({ damage: 20 })], [twin('A'), twin('B')], { power: 20, cycle: 1 });
    split.playCard(0, { uid: split.state.lanes.enemy[1][0].uid });
    expect(split.state.result).toBe('won');
  });

  it('furnace gains Heat from each hit', () => {
    const b = setup([ord({ damage: 1 }), ord({ damage: 1 })], [unit({ cycle: 99, hull: 30, heatCap: 2, keywords: { furnace: true, purge: true } })], { power: 0 });
    const foe = b.allUnits('enemy')[0];
    b.playCard(0, { uid: foe.uid });
    expect(foe.heat).toBe(1);
    b.playCard(0, { uid: foe.uid });
    expect(foe.heat).toBe(0);
    expect(b.allUnits('player')[0].hull).toBe(8);
  });
});
