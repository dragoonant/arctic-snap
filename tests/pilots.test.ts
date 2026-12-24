import { describe, expect, it } from 'vitest';
import { Battle, DRONE, isJammed, unitPower } from '../src/core/battle';
import { forecastSkill } from '../src/core/forecast';
import { describeBonus, frameStats, seatPilot } from '../src/core/pilot';
import { Run } from '../src/core/run';
import { CradleParts, buildCradle, emptySave, recordVictory } from '../src/core/watch';
import { Action, CardDef, OrdnanceCard, PilotDef, Unit, UnitDef } from '../src/core/types';
import {
  BRAM, BANDS, FALK, IONE, KESTREL, MAKO, MODS, ORDNANCE_POOL, PILOTS, PILOT_DEFS, RECRUITS, SENTINEL, TWINS, WATCH_ZERO,
} from '../src/data/content';
import { EVENTS } from '../src/data/events';

const base = (over: Partial<UnitDef> = {}): UnitDef => ({ id: 'u', name: 'U', hull: 10, power: 3, cycle: 3, heatCap: 9, heatPerAttack: 0, color: 0, ...over });
const pd = (id: string): PilotDef => PILOT_DEFS.find((p) => p.id === id)!;
const ord = (effect: OrdnanceCard['effect'], target: OrdnanceCard['target'] = 'enemy'): OrdnanceCard => ({ kind: 'ordnance', id: 'o', name: 'O', text: '', target, effect });

/** A fight with a seated ace and some enemies, no waves later. */
function arena(pilotId: string, frame: Partial<UnitDef> = {}, foes: UnitDef[] = [base({ cycle: 99, hull: 40, power: 0 })], deck: CardDef[] = []): { b: Battle; ace: Unit } {
  const ace = seatPilot(base({ ace: true, id: 'ace', name: 'Ace', cycle: 99, ...frame }), pd(pilotId));
  const b = new Battle(deck, ace, { name: 't', waves: [{ units: foes, delay: 0 }] }, { shuffle: false });
  return { b, ace: b.allUnits('player')[0] };
}
const skillAction = (uid: number, target?: { uid?: number; lane?: number; slot?: number }): Action => ({ type: 'skill', uid, target });
const json = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe('pilots: bonus and frame', () => {
  it('seating adds the bonus to the frame and keeps the frame readable', () => {
    const m = seatPilot(base({ hull: 7 }), pd('mako'));
    expect(m.hull).toBe(8);
    expect(m.pilot).toBe('Mako');
    expect(m.bonus).toEqual({ hull: 1 });
    expect(frameStats(m).hull).toBe(7);
    expect(describeBonus(m.bonus)).toBe('+1 Hull');
    expect(describeBonus(seatPilot(base({ heatCap: 2 }), pd('kestrel')).bonus)).toBe('+1 Power, +1 Heat cap');
  });

  it('a Cycle bonus never takes the Cycle under 2', () => {
    expect(seatPilot(base({ cycle: 3 }), pd('juno')).cycle).toBe(2);
    const floor = seatPilot(base({ cycle: 2 }), pd('juno'));
    expect(floor.cycle).toBe(2);
    expect(floor.bonus).toEqual({});
  });

  it('the six aces have the bonuses and skills they were given', () => {
    const want: [UnitDef, string, object, string, number, string][] = [
      [MAKO, 'Mako', { hull: 1 }, 'Jury-Rig', 6, 'none'],
      [BRAM, 'Old Bram', { power: 1 }, 'Dig In', 5, 'none'],
      [IONE, 'Ione', { power: 1 }, 'Crescendo', 3, 'none'],
      [TWINS, 'Pip and Pop', { hull: 1 }, 'Switch Seats', 6, 'slot'],
      [KESTREL, 'Kestrel', { power: 1, heatCap: 1 }, 'Called Shot', 4, 'none'],
      [FALK, 'Falk', { hull: 1 }, 'Vent Forward', 4, 'none'],
    ];
    for (const [def, pilot, bonus, name, cd, target] of want) {
      expect(def.pilot).toBe(pilot);
      expect(def.bonus).toEqual(bonus);
      expect(def.skill).toMatchObject({ name, cooldown: cd, target });
    }
  });

  it('every piloted mech has a bonus and a distinct skill with a cooldown of 3 to 6', () => {
    const piloted = [...PILOTS.flatMap((p) => p.deck.flatMap((c) => (c.kind === 'unit' ? [c.unit] : []))), ...RECRUITS.map((r) => r.unit), ...PILOTS.map((p) => p.ace)];
    const unique = new Map(piloted.map((u) => [u.id, u]));
    expect(unique.size).toBe(21);
    const ids = new Set<string>();
    for (const u of unique.values()) {
      expect(u.pilot, u.name).toBeTruthy();
      expect(Object.keys(u.bonus ?? {}).length, u.name).toBeGreaterThan(0);
      expect(u.skill, u.name).toBeDefined();
      expect(u.skill!.cooldown).toBeGreaterThanOrEqual(3);
      expect(u.skill!.cooldown).toBeLessThanOrEqual(6);
      expect(ids.has(u.skill!.id)).toBe(false);
      ids.add(u.skill!.id);
      // the bonus is already in the numbers: frame plus bonus is what is printed
      const f = frameStats(u);
      expect(f.hull + (u.bonus?.hull ?? 0)).toBe(u.hull);
    }
  });

  it('a pilot bonus changes what the unit fights with', () => {
    const { ace } = arena('kestrel', { power: 2 });
    expect(ace.def.power).toBe(3);
    const { b } = arena('kestrel', { power: 2 });
    expect(unitPower(b.allUnits('player')[0], b.state.lanes)).toBe(3);
  });
});

describe('pilot skills: the rules every skill shares', () => {
  it('uses no turn, then cools down one end-of-turn at a time', () => {
    const { b, ace } = arena('mako', { hull: 10 });
    ace.hull = 4;
    const turn = b.state.turn;
    expect(b.apply(skillAction(ace.uid))).toBe(true);
    expect(b.state.turn).toBe(turn);
    expect(ace.cd).toBe(6);
    expect(b.takeEvents().some((e) => e.kind === 'skill')).toBe(true);
    expect(b.whyNot(skillAction(ace.uid))).toBe('Jury-Rig is ready again in 6 turns.');
    b.pass();
    expect(ace.cd).toBe(5);
    for (let i = 0; i < 4; i++) b.pass();
    expect(b.whyNot(skillAction(ace.uid))).toBe('Jury-Rig is ready again in 1 turn.');
    b.pass();
    expect(ace.cd).toBe(0);
    expect(b.whyNot(skillAction(ace.uid))).toBeNull();
  });

  it('can be used once and the card for the turn can still be played', () => {
    const { b, ace } = arena('mako', { hull: 10 }, undefined, [ord({ damage: 1 })]);
    b.apply(skillAction(ace.uid));
    const foe = b.allUnits('enemy')[0];
    expect(b.apply({ type: 'play', hand: 0, target: { uid: foe.uid } })).toBe(true);
  });

  it('a jammed unit cannot use its skill', () => {
    const { b, ace } = arena('mako');
    ace.timer += 2;
    expect(isJammed(ace)).toBe(true);
    expect(b.whyNot(skillAction(ace.uid))).toBe('Ace is jammed and cannot use Jury-Rig.');
    expect(b.apply(skillAction(ace.uid))).toBe(false);
    expect(b.legalActions().some((a) => a.type === 'skill')).toBe(false);
  });

  it('is listed in legalActions only when legal, and every listed action is accepted', () => {
    const { b, ace } = arena('sable', {}, [base({ cycle: 99, hull: 40 }), base({ cycle: 99, hull: 40 })]);
    const listed = b.legalActions().filter((a) => a.type === 'skill');
    expect(listed).toHaveLength(2);
    for (const a of listed) {
      expect(b.whyNot(a)).toBeNull();
      expect(Battle.fromState(json(b.state)).apply(a)).toBe(true);
    }
    b.apply(listed[0]);
    expect(b.legalActions().some((a) => a.type === 'skill')).toBe(false);
    expect(b.whyNot({ type: 'skill', uid: ace.uid, target: { uid: b.allUnits('enemy')[0].uid } })).toMatch(/ready again in 5 turns/);
  });

  it('whyNot explains each refusal and apply changes nothing', () => {
    const { b, ace } = arena('sable');
    const foe = b.allUnits('enemy')[0];
    expect(b.whyNot({ type: 'skill', uid: ace.uid })).toBe('Pick an enemy.');
    expect(b.whyNot({ type: 'skill', uid: ace.uid, target: { uid: ace.uid } })).toBe('Pick an enemy.');
    expect(b.whyNot({ type: 'skill', uid: foe.uid, target: { uid: ace.uid } })).toBe('Pick one of your units.');
    expect(b.whyNot({ type: 'skill', uid: 999 })).toBe('Pick one of your units.');
    expect(b.whyNot({ type: 'skill', uid: ace.uid, target: { uid: 999 } })).toBe('That unit is not on the board.');
    const plain = new Battle([], base({ ace: true }), { name: 't', waves: [{ units: [base()], delay: 0 }] });
    expect(plain.whyNot({ type: 'skill', uid: plain.allUnits('player')[0].uid })).toBe('U has no pilot skill.');
    const before = json(b.state);
    for (const junk of [{ type: 'skill' }, { type: 'skill', uid: 'x' }, { type: 'skill', uid: ace.uid, target: 5 }, { type: 'skill', uid: ace.uid, target: null }] as unknown[]) {
      expect(() => b.whyNot(junk as Action)).not.toThrow();
      expect(b.apply(junk as Action)).toBe(false);
    }
    expect(b.state).toStrictEqual(before);
  });

  it('a newly deployed unit starts ready, and a moved unit keeps its cooldown', () => {
    const wing: CardDef = { kind: 'unit', id: 'w', name: 'W', text: '', unit: seatPilot(base({ id: 'w', name: 'W', cycle: 99 }), pd('gus')) };
    const { b, ace } = arena('mako', {}, undefined, [wing]);
    b.state.hand = [wing];
    ace.hull = 3;
    b.apply(skillAction(ace.uid));
    b.playCard(0, { lane: 1 });
    const w = b.allUnits('player').find((u) => u.def.id === 'w')!;
    expect(w.cd).toBe(0);
    expect(b.whyNot(skillAction(w.uid, { uid: b.allUnits('enemy')[0].uid }))).toBeNull();
    const cd = ace.cd;
    expect(b.apply({ type: 'move', uid: ace.uid, lane: 1, slot: 0 })).toBe(true);
    expect(ace.cd).toBe(cd);
  });

  it('keeps its cooldown through a save round trip', () => {
    const { b, ace } = arena('mako');
    ace.hull = 3;
    b.apply(skillAction(ace.uid));
    const r = Battle.fromState(json(b.state));
    expect(r.allUnits('player')[0].cd).toBe(6);
    expect(r.state).toStrictEqual(b.state);
  });

  it('can win the fight with a damaging skill without ending the turn', () => {
    const { b, ace } = arena('gus', {}, [base({ cycle: 99, hull: 2, power: 0 })]);
    expect(b.apply(skillAction(ace.uid, { uid: b.allUnits('enemy')[0].uid }))).toBe(true);
    expect(b.state.result).toBe('won');
  });
});

describe('the six aces', () => {
  it('Mako: Jury-Rig repairs and adds a Scrap to the hand', () => {
    const { b, ace } = arena('mako', { hull: 10 });
    ace.hull = 4;
    b.apply(skillAction(ace.uid));
    expect(ace.hull).toBe(5);
    expect(b.state.hand.map((c) => c.id)).toEqual(['scrap']);
    expect(pd('mako').skill.cooldown).toBe(6);
  });

  it('Old Bram: Dig In gives Plating 2 until his next action', () => {
    const { b, ace } = arena('bram', { cycle: 2 }, [base({ cycle: 1, power: 1, hull: 40 })]);
    b.apply(skillAction(ace.uid));
    expect(ace.shield).toBe(2);
    b.pass(); // foe acts for 1: ignored; Bram's timer 2 -> 1
    expect(ace.hull).toBe(ace.def.hull);
    expect(ace.shield).toBe(2);
    b.pass(); // enemies act first: the foe's hit is still ignored, then Bram acts and the shield is gone
    expect(ace.shield).toBe(0);
    expect(ace.hull).toBe(ace.def.hull);
    b.pass(); // no shield now
    expect(ace.hull).toBe(ace.def.hull - 1);
  });

  it('Ione: Crescendo makes every Drone attack now', () => {
    const { b, ace } = arena('ione', {}, [base({ cycle: 99, hull: 40, power: 0 })]);
    expect(b.whyNot(skillAction(ace.uid))).toBe('Ace has no Drones to call.');
    expect(b.legalActions().some((a) => a.type === 'skill')).toBe(false);
    b.state.lanes.player[0].push({ ...ace, uid: 50, def: DRONE, hull: 2, timer: 2, cd: 0, rigs: [], stance: null });
    b.state.lanes.player[1].push({ ...ace, uid: 51, def: DRONE, hull: 2, timer: 2, cd: 0, rigs: [], stance: null });
    b.state.nextUid = 52;
    expect(b.apply(skillAction(ace.uid))).toBe(true);
    expect(b.allUnits('enemy')[0].hull).toBe(38);
    expect(b.takeEvents().filter((e) => e.kind === 'attack')).toHaveLength(2);
    expect(b.state.lanes.player[0].find((u) => u.uid === 50)!.timer).toBe(2);
  });

  it('Pip and Pop: Switch Seats moves or swaps, and the Cycle timer drops by 1 but not below 1', () => {
    const wing: CardDef = { kind: 'unit', id: 'w', name: 'W', text: '', unit: base({ id: 'w', name: 'W', cycle: 99 }) };
    const { b, ace } = arena('twins', { cycle: 5 }, undefined, [wing]);
    expect(ace.def.cycle).toBe(5);
    ace.timer = 4;
    expect(b.whyNot(skillAction(ace.uid))).toBe('Pick a slot.');
    expect(b.whyNot(skillAction(ace.uid, { lane: 0, slot: 0 }))).toBe('It is already there.');
    expect(b.apply(skillAction(ace.uid, { lane: 1, slot: 0 }))).toBe(true);
    expect(b.state.lanes.player[1][0].uid).toBe(ace.uid);
    expect(ace.timer).toBe(3);
    // Swap with an ally
    b.state.hand = [wing];
    b.playCard(0, { lane: 1 });
    const ally = b.allUnits('player').find((u) => u.def.id === 'w')!;
    ace.cd = 0;
    ace.timer = 1;
    expect(b.apply(skillAction(ace.uid, { lane: 1, slot: 1 }))).toBe(true);
    expect(b.state.lanes.player[1].map((u) => u.uid)).toEqual([ally.uid, ace.uid]);
    expect(ace.timer).toBe(1);
    expect(b.legalActions().filter((a) => a.type === 'skill').length).toBe(0);
  });

  it('Switch Seats lists every open slot and every swap as legal', () => {
    const { b, ace } = arena('twins', { cycle: 4 });
    const legal = b.legalActions().filter((a): a is Extract<Action, { type: 'skill' }> => a.type === 'skill');
    expect(legal.map((a) => `${a.target!.lane}:${a.target!.slot}`)).toEqual(['1:0']);
    expect(legal[0].uid).toBe(ace.uid);
  });

  it('Kestrel: Called Shot ignores Plating, Ward, Riposte and Retaliate on her next attack only', () => {
    const wall = base({ cycle: 99, hull: 40, power: 5, keywords: { plating: 9, ward: 2, riposte: 2, retaliate: 2 } });
    const { b, ace } = arena('kestrel', { cycle: 1, power: 2, hull: 30 }, [wall]);
    b.pass(); // an ordinary attack: blocked by Plating 9, and Ward/Riposte punish it
    expect(b.allUnits('enemy')[0].hull).toBe(40);
    expect(ace.hull).toBeLessThan(30);
    const hurt = ace.hull;
    ace.cd = 0;
    b.apply(skillAction(ace.uid));
    expect(ace.aim).toBe(true);
    b.pass();
    expect(ace.aim).toBe(false);
    expect(b.allUnits('enemy')[0].hull).toBe(37); // Power 3, Plating ignored
    expect(ace.hull).toBe(hurt); // no Ward, no Riposte, no Retaliate
    b.pass();
    expect(b.allUnits('enemy')[0].hull).toBe(37); // plated again
  });

  it('Falk: Vent Forward turns all Heat into damage on the front enemy, and needs at least 1', () => {
    const { b, ace } = arena('falk', { heatCap: 5 });
    expect(b.whyNot(skillAction(ace.uid))).toBe('Ace has no Heat to vent.');
    ace.heat = 3;
    const f = forecastSkill(b, ace.uid)!;
    expect(f.damage).toBe(3);
    b.apply(skillAction(ace.uid));
    expect(ace.heat).toBe(0);
    expect(b.allUnits('enemy')[0].hull).toBe(37);
    expect(ace.timer).toBe(99); // not an overheat
  });
});

describe('the other pilot skills', () => {
  const foes = (): UnitDef[] => [base({ cycle: 99, hull: 40, power: 0 }), base({ cycle: 99, hull: 40, power: 0 })];

  it('Tomo: Flare Up gains 1 Heat and 2 off the Cycle', () => {
    const { b, ace } = arena('tomo', { cycle: 5, heatCap: 5 }, foes());
    ace.timer = 5;
    b.apply(skillAction(ace.uid));
    expect([ace.heat, ace.timer]).toEqual([1, 3]);
  });

  it('Sable: Stare Down adds 1 to an enemy Cycle timer', () => {
    const { b, ace } = arena('sable', {}, foes());
    const e = b.allUnits('enemy')[0];
    b.apply(skillAction(ace.uid, { uid: e.uid }));
    expect(e.timer).toBe(100);
  });

  it('Juno: Mark locks an enemy on, so the next hit is doubled', () => {
    const { b, ace } = arena('juno', {}, foes(), [ord({ damage: 3 })]);
    const e = b.allUnits('enemy')[0];
    b.apply(skillAction(ace.uid, { uid: e.uid }));
    expect(e.lockOn).toBe(true);
    b.playCard(0, { uid: e.uid });
    expect(e.hull).toBe(34);
  });

  it('Nell: Patch Up repairs an ally 2', () => {
    const { b, ace } = arena('nell', { hull: 10 }, foes());
    ace.hull = 2;
    b.apply(skillAction(ace.uid, { uid: ace.uid }));
    expect(ace.hull).toBe(4);
  });

  it('Gus: Hammer Down deals 2 damage', () => {
    const { b, ace } = arena('gus', {}, foes());
    const e = b.allUnits('enemy')[0];
    expect(forecastSkill(b, ace.uid, e.uid)!.damage).toBe(2);
    b.apply(skillAction(ace.uid, { uid: e.uid }));
    expect(e.hull).toBe(38);
  });

  it('Tam: Pin Down deals 1 damage and adds 1 to the Cycle timer', () => {
    const { b, ace } = arena('tam', {}, foes());
    const e = b.allUnits('enemy')[0];
    b.apply(skillAction(ace.uid, { uid: e.uid }));
    expect([e.hull, e.timer]).toEqual([39, 100]);
  });

  it('Ravi: Tune takes 1 off an ally Cycle timer', () => {
    const { b, ace } = arena('ravi', { cycle: 6 }, foes());
    b.apply(skillAction(ace.uid, { uid: ace.uid }));
    expect(ace.timer).toBe(5);
  });

  it('Osha: Toll repairs every ally 1', () => {
    const wing: CardDef = { kind: 'unit', id: 'w', name: 'W', text: '', unit: base({ id: 'w', name: 'W', cycle: 99 }) };
    const { b, ace } = arena('osha', { hull: 10 }, foes(), [wing]);
    b.state.hand = [wing];
    b.playCard(0, { lane: 1 });
    const [a, w] = b.allUnits('player');
    a.hull = 3;
    w.hull = 9;
    b.apply(skillAction(ace.uid));
    expect([a.hull, w.hull]).toEqual([4, 10]);
  });

  it('Lio: Scramble launches a Drone, up to the limit', () => {
    const { b, ace } = arena('lio', {}, foes());
    b.apply(skillAction(ace.uid));
    expect(b.allUnits('player').filter((u) => u.def.id === DRONE.id)).toHaveLength(1);
    ace.cd = 0;
    b.apply(skillAction(ace.uid));
    ace.cd = 0;
    expect(b.whyNot(skillAction(ace.uid))).toBe('2 Drones are already out.');
  });

  it('Odile: Shield Wall gives an ally Plating 2 until it acts', () => {
    const { b, ace } = arena('odile', {}, foes());
    b.apply(skillAction(ace.uid, { uid: ace.uid }));
    expect(ace.shield).toBe(2);
  });

  it('Ren: Dive makes the mech attack now', () => {
    const { b, ace } = arena('ren', { power: 2 }, foes());
    b.apply(skillAction(ace.uid));
    expect(b.allUnits('enemy')[0].hull).toBe(38);
    expect(ace.timer).toBe(ace.def.cycle); // a skill attack does not reset the Cycle
  });

  it('Abel: Quick Reload drops the Cycle timer by 2, not below 1', () => {
    const { b, ace } = arena('abel', { cycle: 6 }, foes());
    expect(ace.timer).toBe(5);
    b.apply(skillAction(ace.uid));
    expect(ace.timer).toBe(3);
    ace.cd = 0;
    ace.timer = 2;
    b.apply(skillAction(ace.uid));
    expect(ace.timer).toBe(1);
  });

  it('Wren: Clean Sweep hits the front enemy in both lanes', () => {
    const { b, ace } = arena('wren', {}, foes());
    b.apply(skillAction(ace.uid));
    expect(b.allUnits('enemy').map((u) => u.hull)).toEqual([39, 39]);
  });

  it('Dara: Quench removes Heat and repairs 1', () => {
    const { b, ace } = arena('dara', { hull: 10 }, foes());
    ace.heat = 3;
    ace.hull = 5;
    b.apply(skillAction(ace.uid));
    expect([ace.heat, ace.hull]).toEqual([0, 6]);
  });

  it('Ib: Rile puts Corrode 2 on an enemy', () => {
    const { b, ace } = arena('ib', {}, foes());
    const e = b.allUnits('enemy')[0];
    b.apply(skillAction(ace.uid, { uid: e.uid }));
    expect(e.corrode).toBe(2);
    b.pass();
    expect(e.hull).toBe(38);
  });

  it('Mako alone gives Scrap, not enemies: a Watch-holder boss using Jury-Rig does not feed the player', () => {
    const boss = seatPilot(base({ id: 'b', name: 'Boss', boss: true, cycle: 1, hull: 20, power: 1 }), pd('mako'));
    const b = new Battle([], base({ ace: true, cycle: 99, hull: 50, power: 0 }), { name: 't', waves: [{ units: [boss], delay: 0 }] });
    b.allUnits('enemy')[0].hull = 10;
    b.pass();
    expect(b.allUnits('enemy')[0].hull).toBe(11);
    expect(b.allUnits('enemy')[0].cd).toBe(6 - 1);
    expect(b.state.hand).toHaveLength(0);
  });
});

describe('the Watch and pilots', () => {
  const parts: CradleParts = { zero: WATCH_ZERO, sentinel: SENTINEL, forms: Object.fromEntries(PILOTS.map((p) => [p.ace.id, p.form])) };
  const run = () => new Run({ ace: KESTREL, deck: PILOTS[4].deck, bands: BANDS, events: EVENTS, recruits: RECRUITS, ordnance: ORDNANCE_POOL, housePool: PILOTS[4].pool, mods: MODS }, 1);

  it('the saved boss and escorts keep their pilot bonus and skill, through JSON', () => {
    const { save } = recordVictory(emptySave(), run(), WATCH_ZERO);
    const loaded = json(save);
    const [boss, ...escorts] = buildCradle(loaded.watch, parts).waves.at(-1)!.units;
    expect(boss.skill?.name).toBe('Called Shot');
    expect(boss.bonus).toEqual({ power: 1, heatCap: 1 });
    expect(boss.power).toBe(KESTREL.power);
    expect(escorts.every((e) => e.skill !== undefined && e.bonus !== undefined)).toBe(true);
  });

  it('the boss uses its ready skill at the start of its action; Watch Zero has none', () => {
    const { save } = recordVictory(emptySave(), run(), WATCH_ZERO);
    const boss = buildCradle(save.watch, parts).waves.at(-1)!.units[0];
    const b = new Battle([], base({ ace: true, cycle: 99, hull: 99, power: 0 }), { name: 't', waves: [{ units: [{ ...boss, cycle: 1 }], delay: 0 }] });
    b.pass();
    const e = b.allUnits('enemy')[0];
    expect(e.cd).toBe(3);
    expect(e.aim).toBe(false); // used up by the attack that followed
    expect(WATCH_ZERO.skill).toBeUndefined();
  });
});
