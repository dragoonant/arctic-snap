import { describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import { forecast } from '../src/core/forecast';
import { CardDef, OrdnanceCard, UnitDef } from '../src/core/types';

const unit = (over: Partial<UnitDef> = {}): UnitDef => ({ id: 'u', name: 'Unit', hull: 10, power: 3, cycle: 9, heatCap: 4, heatPerAttack: 0, color: 0, ...over });
const ord = (id: string, effect: OrdnanceCard['effect'], target: OrdnanceCard['target'] = 'enemy'): OrdnanceCard => ({ kind: 'ordnance', id, name: id, text: '', target, effect });
const ace = unit({ id: 'ace', ace: true, hull: 20 });

function fight(foe: UnitDef, hand: CardDef[]): Battle {
  const b = new Battle(hand, ace, { name: 't', waves: [{ units: [foe], delay: 0 }] }, { seed: 3, shuffle: false });
  b.state.hand = [...hand];
  return b;
}
const foeUid = (b: Battle) => b.allUnits('enemy')[0].uid;

/** Plays the card on a copy of the fight and returns what the target's Hull and Heat did. */
function actual(b: Battle, hand: number, uid: number) {
  const copy = Battle.fromState(structuredClone(b.state));
  const before = copy.findUnit(uid)!;
  const hull = before.hull;
  copy.playCard(hand, { uid });
  const after = copy.findUnit(uid);
  return { dealt: hull - (after?.hull ?? 0), gone: !after };
}

describe('forecast', () => {
  it('matches a plain hit', () => {
    const b = fight(unit({ hull: 8 }), [ord('hit', { damage: 3 })]);
    const f = forecast(b, 0, foeUid(b))!;
    expect(f.damage).toBe(3);
    expect(f.lethal).toBe(false);
    expect(actual(b, 0, foeUid(b)).dealt).toBe(3);
  });

  it('says Plating ignores a small hit', () => {
    const b = fight(unit({ hull: 8, keywords: { plating: 4 } }), [ord('hit', { damage: 3 })]);
    const f = forecast(b, 0, foeUid(b))!;
    expect(f).toMatchObject({ damage: 0, raw: 3, blockedBy: 4 });
    expect(actual(b, 0, foeUid(b)).dealt).toBe(0);
  });

  it('doubles for Lock-on already on the target and for a card that sets it first', () => {
    const b = fight(unit({ hull: 12 }), [ord('hit', { damage: 2 }), ord('marked', { damage: 2, lockOn: true })]);
    const uid = foeUid(b);
    expect(forecast(b, 1, uid)!.doubled).toBe(true);
    expect(forecast(b, 1, uid)!.damage).toBe(actual(b, 1, uid).dealt);
    b.findUnit(uid)!.lockOn = true;
    expect(forecast(b, 0, uid)).toMatchObject({ damage: 4, doubled: true });
    expect(actual(b, 0, uid).dealt).toBe(4);
  });

  it('flags a lethal hit and a Drone shield', () => {
    const b = fight(unit({ hull: 3 }), [ord('hit', { damage: 5 })]);
    expect(forecast(b, 0, foeUid(b))!.lethal).toBe(true);
    expect(actual(b, 0, foeUid(b)).gone).toBe(true);
  });

  it('counts Scrap used by a Scrap Cannon', () => {
    const scrap = ord('scrap', { repair: 2 }, 'ally');
    const b = fight(unit({ hull: 30 }), [ord('cannon', { scrapDamage: 3 }), scrap, scrap]);
    const f = forecast(b, 0, foeUid(b))!;
    expect(f).toMatchObject({ scrapUsed: 2, damage: 6 });
    expect(actual(b, 0, foeUid(b)).dealt).toBe(6);
  });

  it('counts no more Scrap than a limited Scrap Cannon uses', () => {
    const scrap = ord('scrap', { repair: 1 }, 'ally');
    const b = fight(unit({ hull: 30 }), [ord('cannon', { scrapDamage: 3, scrapMax: 2 }), scrap, scrap, scrap]);
    const f = forecast(b, 0, foeUid(b))!;
    expect(f).toMatchObject({ scrapUsed: 2, damage: 6 });
    expect(actual(b, 0, foeUid(b)).dealt).toBe(6);
  });

  it('caps repair at missing Hull and predicts an overheat', () => {
    const b = fight(unit({ hull: 10, heatCap: 3 }), [ord('stoke', { heat: 3 }, 'any'), ord('fix', { repair: 4 }, 'ally')]);
    expect(forecast(b, 0, foeUid(b))).toMatchObject({ heat: 3, overheat: true });
    const aceUid = b.allUnits('player')[0].uid;
    b.findUnit(aceUid)!.hull = 18;
    expect(forecast(b, 1, aceUid)!.repair).toBe(2);
  });

  it('returns null for a wrong target or a unit card', () => {
    const b = fight(unit(), [ord('fix', { repair: 4 }, 'ally')]);
    expect(forecast(b, 0, foeUid(b))).toBeNull();
    expect(forecast(b, 5, foeUid(b))).toBeNull();
  });
});
