import { describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import { CardDef, Encounter, OrdnanceCard, UnitDef } from '../src/core/types';
import { FIGHT, playFight, score, takeTurn } from '../tools/bot';

const unit = (over: Partial<UnitDef> = {}): UnitDef => ({ id: 'u', name: 'Unit', hull: 10, power: 3, cycle: 3, heatCap: 4, heatPerAttack: 0, color: 0, ...over });
const ord = (id: string, effect: OrdnanceCard['effect'], target: OrdnanceCard['target'] = 'enemy'): OrdnanceCard => ({ kind: 'ordnance', id, name: id, text: '', target, effect });
const ace = unit({ id: 'ace', name: 'Ace', ace: true });
const ctx = () => ({ w: FIGHT, wrecked: new Set<string>() });

describe('the look-ahead bot', () => {
  it('shoots the enemy it can destroy before that enemy strikes, not the first one in lane 0', () => {
    const enc: Encounter = { name: 't', waves: [{ units: [unit({ id: 'tank', name: 'Tank', hull: 30, power: 1, cycle: 6 }), unit({ id: 'glass', name: 'Glass', hull: 3, power: 6, cycle: 1 })], delay: 0 }] };
    const b = new Battle([ord('hit', { damage: 3 }), ord('fix', { repair: 1 }, 'ally')], ace, enc, { seed: 3 });
    takeTurn(b, ctx());
    expect(b.allUnits('enemy').map((u) => u.def.id)).toEqual(['tank']);
    expect(b.allUnits('player')[0].hull).toBe(10);
  });

  it('puts a wingmate in front of an ace that the next strike would destroy', () => {
    const wing: CardDef = { kind: 'unit', id: 'w', name: 'W', text: '', unit: unit({ id: 'w', name: 'W', hull: 6, power: 1 }) };
    const enc: Encounter = { name: 't', waves: [{ units: [unit({ id: 'brute', name: 'Brute', hull: 40, power: 4, cycle: 1 })], delay: 0 }] };
    const b = new Battle([wing, ord('hit', { damage: 3 })], ace, enc, { seed: 3, aceHull: 3 });
    takeTurn(b, ctx());
    expect(b.state.result).toBe('ongoing');
    expect(b.state.lanes.player[0][0].def.id).toBe('w');
    expect(b.allUnits('player').find((u) => u.def.ace)!.hull).toBe(3);
  });

  it('wins a plain fight, and scores a win above a loss', () => {
    const enc: Encounter = { name: 't', waves: [{ units: [unit({ id: 'a', hull: 6, power: 1 }), unit({ id: 'b', hull: 6, power: 1 })], delay: 0 }] };
    const b = new Battle([ord('hit', { damage: 3 }), ord('hit', { damage: 3 }), ord('fix', { repair: 2 }, 'ally')], ace, enc, { seed: 5 });
    playFight(b, ctx());
    expect(b.state.result).toBe('won');
    const lost = b.fork();
    lost.state.result = 'lost';
    expect(score(b, ctx())).toBeGreaterThan(score(lost, ctx()));
  });
});
