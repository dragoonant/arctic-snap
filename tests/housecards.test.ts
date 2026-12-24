import { describe, expect, it } from 'vitest';
import { Battle, DRONE, SCRAP, unitMaxHull, unitPower } from '../src/core/battle';
import { forecastHouse } from '../src/core/forecast';
import { Run } from '../src/core/run';
import { Action, CardDef, HymnCard, RigCard, StanceCard, Unit, UnitDef } from '../src/core/types';
import { BANDS, HOUSE_POOLS, HYMNS, MODS, ORDNANCE_POOL, PILOTS, RECRUITS, RIGS, STANCES } from '../src/data/content';
import { EVENTS } from '../src/data/events';

const base = (over: Partial<UnitDef> = {}): UnitDef => ({ id: 'u', name: 'U', hull: 10, power: 3, cycle: 3, heatCap: 9, heatPerAttack: 0, color: 0, ...over });
const rig = (id: string): RigCard => RIGS.find((r) => r.id === id)!;
const hymn = (id: string): HymnCard => HYMNS.find((r) => r.id === id)!;
const stance = (id: string): StanceCard => STANCES.find((r) => r.id === id)!;
const json = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

function arena(ace: Partial<UnitDef> = {}, foes: UnitDef[] = [base({ cycle: 99, hull: 40, power: 0 })]): Battle {
  return new Battle([], base({ ace: true, id: 'ace', name: 'Ace', cycle: 99, hull: 20, ...ace }), { name: 't', waves: [{ units: foes, delay: 0 }] }, { shuffle: false });
}
const hand = (b: Battle, ...cards: CardDef[]): void => void (b.state.hand = [...cards]);
const play = (b: Battle, card: CardDef, uid?: number): boolean => {
  hand(b, card);
  return b.apply({ type: 'play', hand: 0, target: uid === undefined ? {} : { uid } });
};
const ace = (b: Battle): Unit => b.allUnits('player')[0];
const foe = (b: Battle): Unit => b.allUnits('enemy')[0];

describe('Rigs', () => {
  it('bolt on for the rest of the fight: the card leaves every pile', () => {
    const b = arena();
    expect(play(b, rig('welded-plate'), ace(b).uid)).toBe(true);
    expect(ace(b).rigs.map((r) => r.id)).toEqual(['welded-plate']);
    expect([...b.state.deck, ...b.state.hand, ...b.state.discard]).toHaveLength(0);
    expect(b.state.turn).toBe(2); // playing one uses the turn
  });

  it('at most 2 per mech: a third is refused with a reason, and nothing changes', () => {
    const b = arena();
    play(b, rig('welded-plate'), ace(b).uid);
    play(b, rig('spare-arm'), ace(b).uid);
    hand(b, rig('ballast'));
    const act: Action = { type: 'play', hand: 0, target: { uid: ace(b).uid } };
    expect(b.whyNot(act)).toBe('Ace already carries 2 Rigs.');
    const before = json(b.state);
    expect(b.apply(act)).toBe(false);
    expect(b.state).toStrictEqual(before);
    expect(b.legalActions().some((a) => a.type === 'play')).toBe(false);
  });

  it('go on your own mechs only, never a Drone or an enemy', () => {
    const b = arena();
    hand(b, rig('spare-arm'));
    expect(b.whyNot({ type: 'play', hand: 0, target: { uid: foe(b).uid } })).toBe('Rigs bolt onto your own mechs.');
    expect(b.whyNot({ type: 'play', hand: 0, target: {} })).toBe('Pick one of your mechs.');
    b.state.lanes.player[1].push({ ...ace(b), uid: 70, def: DRONE, rigs: [], stance: null });
    expect(b.whyNot({ type: 'play', hand: 0, target: { uid: 70 } })).toBe('Rigs bolt onto mechs, not Drones.');
    expect(b.legalActions().filter((a) => a.type === 'play')).toEqual([{ type: 'play', hand: 0, target: { uid: ace(b).uid } }]);
  });

  it('Welded Plate gives Plating +2 and Spare Arm +1 Power', () => {
    const b = arena({ keywords: { plating: 1 }, power: 2 });
    play(b, rig('welded-plate'), ace(b).uid);
    play(b, rig('spare-arm'), ace(b).uid);
    expect(unitPower(ace(b), b.state.lanes)).toBe(3);
    const hitter = arena({ keywords: { plating: 1 } });
    play(hitter, rig('welded-plate'), ace(hitter).uid);
    hand(hitter, { kind: 'ordnance', id: 'o', name: 'O', text: '', target: 'ally', effect: { damage: 2 } });
    hitter.apply({ type: 'play', hand: 0, target: { uid: ace(hitter).uid } });
    expect(ace(hitter).hull).toBe(20); // Plating is now 3: a 2-damage hit does nothing
  });

  it('Ballast adds 3 Hull now and to its maximum, and it is lost with the Rig', () => {
    const b = arena();
    play(b, rig('ballast'), ace(b).uid);
    expect(ace(b).hull).toBe(23);
    expect(unitMaxHull(ace(b))).toBe(23);
    const fixer: CardDef = { kind: 'ordnance', id: 'f', name: 'F', text: '', target: 'ally', effect: { repair: 9 } };
    ace(b).hull = 10;
    play(b, fixer, ace(b).uid);
    expect(ace(b).hull).toBe(19);
  });

  it('Scrap Feeder adds a Scrap each attack while the hand holds fewer than 3', () => {
    const b = arena({ cycle: 1 });
    play(b, rig('scrap-feeder'), ace(b).uid);
    expect(b.state.hand.filter((c) => c.id === SCRAP.id)).toHaveLength(1);
    b.pass();
    b.pass();
    expect(b.state.hand.filter((c) => c.id === SCRAP.id)).toHaveLength(3);
    b.pass();
    expect(b.state.hand.filter((c) => c.id === SCRAP.id)).toHaveLength(3);
  });

  it('Tow Winch pulls the rearmost enemy in the lane to the front after the mech attacks', () => {
    const b = arena({ cycle: 1 }, [base({ id: 'a', name: 'A', cycle: 99, hull: 50, power: 0 }), base({ id: 'b', name: 'B', cycle: 99, hull: 50, power: 0 })]);
    // put both enemies in the ace's lane
    b.state.lanes.enemy[0].push(...b.state.lanes.enemy[1].splice(0));
    play(b, rig('tow-winch'), ace(b).uid);
    expect(b.state.lanes.enemy[0].map((u) => u.def.id)).toEqual(['b', 'a']);
    b.pass();
    expect(b.state.lanes.enemy[0].map((u) => u.def.id)).toEqual(['a', 'b']);
  });

  it('Spite Spikes add Retaliate to the mech', () => {
    const b = arena({ cycle: 99 }, [base({ cycle: 1, power: 1, hull: 40 })]);
    play(b, rig('spite-spikes'), ace(b).uid);
    expect(foe(b).hull).toBe(39);
  });

  it('a destroyed mech sends its Rigs to the discard pile', () => {
    const wing = base({ id: 'w', name: 'W', hull: 3, cycle: 99 });
    const b = arena();
    b.state.hand = [{ kind: 'unit', id: 'w', name: 'W', text: '', unit: wing }];
    b.playCard(0, { lane: 1 });
    const w = b.allUnits('player')[1];
    play(b, rig('welded-plate'), w.uid);
    play(b, rig('spare-arm'), w.uid);
    expect(b.state.discard).toHaveLength(0);
    hand(b, { kind: 'ordnance', id: 'k', name: 'K', text: '', target: 'ally', effect: { damage: 9 } });
    b.apply({ type: 'play', hand: 0, target: { uid: w.uid } });
    expect(b.allUnits('player').map((u) => u.def.id)).toEqual(['ace']);
    expect(b.state.discard.map((c) => c.id).sort()).toEqual(['k', 'spare-arm', 'welded-plate']);
  });

  it('survives a save round trip', () => {
    const b = arena();
    play(b, rig('ballast'), ace(b).uid);
    const r = Battle.fromState(json(b.state));
    expect(r.state).toStrictEqual(b.state);
    expect(r.allUnits('player')[0].rigs[0].name).toBe('Ballast');
  });
});

describe('Stances', () => {
  it('go to the discard pile when played, so they can come round again', () => {
    const b = arena();
    play(b, stance('guard'), ace(b).uid);
    expect(ace(b).stance?.id).toBe('guard');
    expect(b.state.discard.map((c) => c.id)).toContain('guard');
  });

  it('one at a time: a new Stance replaces the old one; the same one is refused', () => {
    const b = arena();
    play(b, stance('guard'), ace(b).uid);
    hand(b, stance('guard'));
    expect(b.whyNot({ type: 'play', hand: 0, target: { uid: ace(b).uid } })).toBe('Ace already holds Guard.');
    expect(play(b, stance('overdrive'), ace(b).uid)).toBe(true);
    expect(ace(b).stance?.id).toBe('overdrive');
  });

  it('are lost with the mech', () => {
    const b = arena();
    const wing = base({ id: 'w', name: 'W', hull: 3, cycle: 99 });
    b.state.hand = [{ kind: 'unit', id: 'w', name: 'W', text: '', unit: wing }];
    b.playCard(0, { lane: 1 });
    const w = b.allUnits('player')[1];
    play(b, stance('guard'), w.uid);
    hand(b, { kind: 'ordnance', id: 'k', name: 'K', text: '', target: 'ally', effect: { damage: 9 } });
    b.apply({ type: 'play', hand: 0, target: { uid: w.uid } });
    expect(b.allUnits('player')).toHaveLength(1);
    expect(b.state.discard.map((c) => c.id)).toContain('guard');
  });

  it('Lance Forward: +3 Power and +1 damage from every hit', () => {
    const b = arena({ power: 3 });
    play(b, stance('lance-forward'), ace(b).uid);
    expect(unitPower(ace(b), b.state.lanes)).toBe(6);
    hand(b, { kind: 'ordnance', id: 'h', name: 'H', text: '', target: 'ally', effect: { damage: 2 } });
    b.apply({ type: 'play', hand: 0, target: { uid: ace(b).uid } });
    expect(ace(b).hull).toBe(17);
  });

  it('Guard: Plating 2, no Power penalty', () => {
    const b = arena({ power: 3 });
    play(b, stance('guard'), ace(b).uid);
    expect(unitPower(ace(b), b.state.lanes)).toBe(3);
    hand(b, { kind: 'ordnance', id: 'h', name: 'H', text: '', target: 'ally', effect: { damage: 1 } });
    b.apply({ type: 'play', hand: 0, target: { uid: ace(b).uid } });
    expect(ace(b).hull).toBe(20);
  });

  it('Overdrive: attacks twice each action, with the usual Heat for the action', () => {
    const b = arena({ cycle: 1, power: 2, heatPerAttack: 1, heatCap: 9 });
    play(b, stance('overdrive'), ace(b).uid);
    expect(foe(b).hull).toBe(36);
    expect(ace(b).heat).toBe(1);
    const cold = arena({ cycle: 1, heatPerAttack: 0 });
    play(cold, stance('overdrive'), ace(cold).uid);
    expect(ace(cold).heat).toBe(0);
  });

  it('Cold Iron: +2 Power, no Heat gained and no Power from Heat', () => {
    const b = arena({ power: 3, heatPerAttack: 2, cycle: 1 });
    ace(b).heat = 3;
    expect(unitPower(ace(b), b.state.lanes)).toBe(6);
    play(b, stance('cold-iron'), ace(b).uid);
    expect(ace(b).heat).toBe(0);
    expect(unitPower(ace(b), b.state.lanes)).toBe(5);
    expect(ace(b).heat).toBe(0);
    hand(b, { kind: 'ordnance', id: 's', name: 'S', text: '', target: 'any', effect: { heat: 3 } });
    b.apply({ type: 'play', hand: 0, target: { uid: ace(b).uid } });
    expect(ace(b).heat).toBe(0);
  });

  it('Sharpshooter hits the rearmost enemy; Duelist locks on whatever it hits', () => {
    const b = arena({ cycle: 1, power: 3 }, [base({ id: 'a', cycle: 99, hull: 50, power: 0 }), base({ id: 'b', cycle: 99, hull: 50, power: 0 })]);
    b.state.lanes.enemy[0].push(...b.state.lanes.enemy[1].splice(0));
    play(b, stance('sharpshooter'), ace(b).uid);
    expect(b.state.lanes.enemy[0].map((u) => u.hull)).toEqual([50, 48]);
    const d = arena({ cycle: 1, power: 3 });
    play(d, stance('duelist'), ace(d).uid);
    expect(foe(d).lockOn).toBe(true);
  });

  it('survives a save round trip', () => {
    const b = arena();
    play(b, stance('duelist'), ace(b).uid);
    expect(Battle.fromState(json(b.state)).state).toStrictEqual(b.state);
  });
});

describe('Hymns', () => {
  it('are played to the board, last their turns and fall silent', () => {
    const b = arena();
    expect(play(b, hymn('hymn-marching'))).toBe(true);
    expect(b.state.hymn).toMatchObject({ left: 3 });
    expect(b.state.discard.map((c) => c.id)).toContain('hymn-marching');
    expect(b.takeEvents().some((e) => e.text === 'Marching Hymn is sung.')).toBe(true);
    b.pass();
    expect(b.state.hymn?.left).toBe(2);
    b.pass();
    b.pass();
    expect(b.state.hymn).toBeNull();
    expect(b.takeEvents().some((e) => e.text === 'Marching Hymn falls silent.')).toBe(true);
  });

  it('only one at a time: a different Hymn replaces it, the same one cannot be sung again', () => {
    const b = arena();
    play(b, hymn('hymn-marching'));
    hand(b, hymn('hymn-marching'));
    expect(b.whyNot({ type: 'play', hand: 0, target: {} })).toBe('Marching Hymn is already being sung.');
    expect(b.apply({ type: 'play', hand: 0, target: {} })).toBe(false);
    expect(play(b, hymn('hymn-requiem'))).toBe(true);
    expect(b.state.hymn?.card.id).toBe('hymn-requiem');
    expect(b.state.hymn?.left).toBe(3);
  });

  it('can be dropped anywhere: any target is accepted, even none', () => {
    const b = arena();
    hand(b, hymn('hymn-mending'));
    expect(b.whyNot({ type: 'play', hand: 0, target: { uid: foe(b).uid } })).toBeNull();
    expect(b.legalActions()).toContainEqual({ type: 'play', hand: 0, target: {} });
  });

  it('Hymn of Mending repairs every ally 1 at the end of each turn', () => {
    const b = arena();
    ace(b).hull = 10;
    play(b, hymn('hymn-mending'));
    expect(ace(b).hull).toBe(11);
    b.pass();
    b.pass();
    expect(ace(b).hull).toBe(13);
    b.pass();
    expect(ace(b).hull).toBe(14);
    b.pass();
    expect(ace(b).hull).toBe(14);
  });

  it('Marching Hymn gives your mechs +1 Power and the enemy none', () => {
    const b = arena({ power: 3 }, [base({ cycle: 99, power: 2 })]);
    play(b, hymn('hymn-marching'));
    expect(unitPower(ace(b), b.state.lanes, b.state.hymn)).toBe(4);
    expect(unitPower(foe(b), b.state.lanes, b.state.hymn)).toBe(2);
  });

  it('Lullaby stops enemy Cycle timers for 2 turns, is used up, and cannot be chained into a lock', () => {
    const b = arena({ cycle: 99 }, [base({ cycle: 3, power: 1, hull: 40 })]);
    expect(hymn('hymn-lullaby').exhaust).toBe(true);
    play(b, hymn('hymn-lullaby'));
    expect(foe(b).timer).toBe(3);
    expect(b.state.discard.map((c) => c.id)).not.toContain('hymn-lullaby');
    b.pass();
    expect(foe(b).timer).toBe(3);
    expect(b.state.hymn).toBeNull();
    b.pass();
    expect(foe(b).timer).toBe(2);
    // a second copy cannot be sung while the first is active
    const c = arena();
    play(c, hymn('hymn-lullaby'));
    hand(c, hymn('hymn-lullaby'));
    expect(c.whyNot({ type: 'play', hand: 0, target: {} })).toMatch(/already being sung/);
  });

  it('Descant of Drones: Drones get +2 Power and +1 Hull while it lasts, and lose the Hull when it ends', () => {
    const b = arena();
    b.state.lanes.player[1].push({ ...ace(b), uid: 70, def: DRONE, hull: 2, rigs: [], stance: null });
    const drone = b.state.lanes.player[1][0];
    play(b, hymn('hymn-descant'));
    expect(drone.hull).toBe(3);
    expect(unitPower(drone, b.state.lanes, b.state.hymn)).toBe(3);
    expect(unitPower(ace(b), b.state.lanes, b.state.hymn)).toBe(3);
    b.pass();
    b.pass();
    b.pass();
    expect(b.state.hymn).toBeNull();
    expect(drone.hull).toBe(2);
    expect(unitPower(drone, b.state.lanes, b.state.hymn)).toBe(1);
  });

  it('Requiem: the unit that destroyed an ally takes 3', () => {
    const wing = base({ id: 'w', name: 'W', hull: 1, cycle: 99 });
    const b = arena({ cycle: 99, hull: 30 }, [base({ cycle: 1, power: 5, hull: 40 })]);
    b.state.hand = [{ kind: 'unit', id: 'w', name: 'W', text: '', unit: wing }, hymn('hymn-requiem')];
    b.playCard(0, { lane: 1 });
    // the enemy attacks the front unit in its own lane; put the wingmate in its lane
    b.state.lanes.player[foeLane(b)] = [b.allUnits('player').find((u) => u.def.id === 'w')!];
    b.state.lanes.player[1 - foeLane(b)] = [ace(b)];
    hand(b, hymn('hymn-requiem'));
    b.apply({ type: 'play', hand: 0, target: {} });
    expect(foe(b).hull).toBe(37);
    expect(b.state.lostWingmates).toEqual(['w']);
  });

  it('survives a save round trip mid-song', () => {
    const b = arena();
    play(b, hymn('hymn-mending'));
    const r = Battle.fromState(json(b.state));
    expect(r.state).toStrictEqual(b.state);
    expect(r.state.hymn?.left).toBe(3);
    r.pass();
    b.pass();
    expect(r.state).toStrictEqual(b.state);
  });
});

function foeLane(b: Battle): number {
  return b.state.lanes.enemy.findIndex((row) => row.length > 0);
}

describe('forecasts for house cards', () => {
  it('say what a Stance or Rig will change', () => {
    const b = arena({ power: 3 });
    hand(b, stance('guard'), rig('ballast'), hymn('hymn-mending'));
    expect(forecastHouse(b, 0, ace(b).uid)!.head).toBe('Guard: Plating 2');
    expect(forecastHouse(b, 1, ace(b).uid)!.head).toContain('Hull 20 to 23');
    expect(forecastHouse(b, 2)!.lines).toContain('4 turns');
    expect(forecastHouse(b, 0, foe(b).uid)).toBeNull();
  });
});

describe('houses and decks', () => {
  const kinds = (deck: CardDef[]): Record<string, number> => deck.reduce<Record<string, number>>((n, c) => ({ ...n, [c.kind]: (n[c.kind] ?? 0) + 1 }), {});
  const houseKind: Record<string, 'rig' | 'hymn' | 'stance'> = { Rustwrights: 'rig', 'The Choir': 'hymn', Emberlance: 'stance' };
  const generic = new Set(ORDNANCE_POOL.map((c) => c.id));

  it('there are at least 5 of each house type', () => {
    expect(RIGS.length).toBeGreaterThanOrEqual(5);
    expect(HYMNS.length).toBeGreaterThanOrEqual(5);
    expect(STANCES.length).toBeGreaterThanOrEqual(5);
  });

  for (const house of Object.keys(houseKind)) {
    it(`${house}: units, at most 3 generic ordnance, 4 to 5 of its own type, and no other house's type`, () => {
      const pilot = PILOTS.find((p) => p.house === house)!;
      const k = kinds(pilot.deck);
      expect(k.unit).toBe(3);
      expect(pilot.deck.filter((c) => c.kind === 'ordnance' && generic.has(c.id)).length).toBeLessThanOrEqual(3);
      expect(k[houseKind[house]]).toBeGreaterThanOrEqual(4);
      expect(k[houseKind[house]]).toBeLessThanOrEqual(5);
      for (const other of Object.values(houseKind)) if (other !== houseKind[house]) expect(k[other] ?? 0).toBe(0);
      expect(pilot.pool).toBe(HOUSE_POOLS[house]);
    });
  }

  it('house-specific ordnance stays with its house', () => {
    const only = (id: string): string[] => PILOTS.filter((p) => p.deck.some((c) => c.id === id)).map((p) => p.house);
    expect([...new Set(only('scrap-cannon'))]).toEqual(['Rustwrights']);
    expect([...new Set(only('haul'))]).toEqual(['Rustwrights']);
    expect([...new Set(only('stoke'))]).toEqual(['Emberlance']);
    expect([...new Set(only('tempo'))]).toEqual(['The Choir']);
    expect(ORDNANCE_POOL.some((c) => ['scrap-cannon', 'haul', 'stoke', 'tempo', 'coolant'].includes(c.id))).toBe(false);
  });

  it('salvage offers come from the generic pool and the run\'s own house, never another house', () => {
    for (const pilot of PILOTS) {
      const own = new Set([...ORDNANCE_POOL, ...pilot.pool].map((c) => c.id));
      const foreign = new Set(PILOTS.filter((p) => p.house !== pilot.house).flatMap((p) => p.pool).map((c) => c.id));
      const run = new Run({ ace: pilot.ace, deck: pilot.deck, bands: BANDS, events: EVENTS, recruits: RECRUITS, ordnance: ORDNANCE_POOL, housePool: pilot.pool, mods: MODS }, 11);
      let sawHouse = false;
      for (let i = 0; i < 80; i++) {
        for (const o of run.makeOffers('salvage')) {
          if (o.type !== 'card') continue;
          expect(own.has(o.card.id), `${pilot.house} offered ${o.card.id}`).toBe(true);
          expect(foreign.has(o.card.id)).toBe(false);
          sawHouse ||= o.card.kind === houseKind[pilot.house];
        }
      }
      expect(sawHouse, pilot.house).toBe(true);
    }
  });
});
