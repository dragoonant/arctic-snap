import { describe, expect, it } from 'vitest';
import { Battle } from '../src/core/battle';
import { Run } from '../src/core/run';
import { CradleParts, buildCradle, emptySave, perkHull, recordVictory } from '../src/core/watch';
import { UnitDef } from '../src/core/types';
import { EMBERLANCE_DECK, KESTREL, MODS, ORDNANCE_POOL, PILOTS, RECRUITS, SENTINEL, WASTES_BAND, WATCH_ZERO } from '../src/data/content';
import { EVENTS } from '../src/data/events';

const parts: CradleParts = { zero: WATCH_ZERO, sentinel: SENTINEL, forms: Object.fromEntries(PILOTS.map((p) => [p.ace.id, p.form])) };
const makeRun = () => new Run({ ace: KESTREL, deck: EMBERLANCE_DECK, bands: [WASTES_BAND], events: EVENTS, recruits: RECRUITS, ordnance: ORDNANCE_POOL, housePool: [], mods: MODS }, 1);

const unit = (over: Partial<UnitDef>): UnitDef => ({ id: 'u', name: 'U', hull: 10, power: 3, cycle: 3, heatCap: 4, heatPerAttack: 0, color: 0, ...over });

describe('the Watch', () => {
  it('a first run faces Watch Zero', () => {
    const cradle = buildCradle(null, parts);
    expect(cradle.waves.at(-1)!.units[0].id).toBe('watch-zero');
  });

  it('the winner becomes the next Cradle boss, with mods, escorts and their Watch-form', () => {
    const run = makeRun();
    run.applyMod(MODS.find((m) => m.id === 'core')!, 'ace');
    const { save, relieved } = recordVictory(emptySave(), run, WATCH_ZERO);
    expect(relieved).toBe('Watch Zero');
    expect(save.reliefs).toEqual(['Watch Zero']);
    expect(perkHull(save)).toBe(1);

    const [boss, ...escorts] = buildCradle(save.watch, parts).waves.at(-1)!.units;
    expect(boss.name).toBe('Last Word');
    expect(boss.power).toBe(KESTREL.power + 1);
    expect(boss.hull).toBe(KESTREL.hull + 20);
    expect(boss.boss).toBe(true);
    expect(boss.ace).toBe(false);
    expect(boss.keywords?.riposte).toBe(2);
    expect(escorts.map((e) => e.name)).toEqual(['Flint', 'Ashguard']);

    const second = recordVictory(save, makeRun(), WATCH_ZERO);
    expect(second.relieved).toBe('Kestrel');
  });

  it('the snapshot survives a save round trip', () => {
    const { save } = recordVictory(emptySave(), makeRun(), WATCH_ZERO);
    const loaded = JSON.parse(JSON.stringify(save));
    expect(buildCradle(loaded.watch, parts)).toEqual(buildCradle(save.watch, parts));
  });

  it('riposte punishes hits weaker than the target Power', () => {
    const foe = unit({ power: 3, cycle: 9, hull: 30, keywords: { riposte: 2 } });
    const weak = new Battle([], unit({ ace: true, power: 2, cycle: 1 }), { name: 't', waves: [{ units: [foe], delay: 0 }] });
    weak.pass();
    expect(weak.allUnits('player')[0].hull).toBe(8);
    const strong = new Battle([], unit({ ace: true, power: 3, cycle: 1 }), { name: 't', waves: [{ units: [foe], delay: 0 }] });
    strong.pass();
    expect(strong.allUnits('player')[0].hull).toBe(10);
  });

  it('purge vents an overheat onto the whole opposing side', () => {
    const foe = unit({ power: 0, cycle: 1, heatCap: 2, heatPerAttack: 2, keywords: { purge: true } });
    const wing = { kind: 'unit' as const, id: 'w', name: 'W', text: '', unit: unit({ id: 'w', power: 0 }) };
    const b = new Battle([wing], unit({ ace: true, power: 0 }), { name: 't', waves: [{ units: [foe], delay: 0 }] }, { shuffle: false });
    b.playCard(0, { lane: 1 });
    expect(b.allUnits('player').map((u) => u.hull)).toEqual([8, 8]);
  });
});
