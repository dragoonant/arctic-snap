import { describe, expect, it } from 'vitest';
import { Run } from '../src/core/run';
import { emptySave } from '../src/core/watch';
import { BANDS, HYMNS, MODS, ORDNANCE_POOL, PILOTS, RECRUITS, STANCES } from '../src/data/content';
import { EVENTS } from '../src/data/events';
import { RUN_KEY, WATCH_KEY, clearRun, loadRun, loadSave, storageProblem, storeRun, storeSave } from '../src/storage';
import { Battle } from '../src/core/battle';

class FakeStore {
  data = new Map<string, string>();
  full = false;
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.full) throw new Error('quota'); this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

const pilot = PILOTS[0];
const ids = PILOTS.map((p) => p.ace.id);
const run = () => new Run({ ace: pilot.ace, deck: pilot.deck, bands: BANDS, events: EVENTS, recruits: RECRUITS, ordnance: ORDNANCE_POOL, housePool: pilot.pool, mods: MODS }, 3);
const parts = (battle: Battle | null = null) => ({ pilotId: pilot.ace.id, house: pilot.house, run: run().toJSON(), battle: battle ? battle.state : null });
const put = (s: FakeStore, v: unknown) => s.data.set(RUN_KEY, typeof v === 'string' ? v : JSON.stringify(v));

describe('run save envelope', () => {
  it('round trips a run with and without a fight', () => {
    const s = new FakeStore();
    const r = run();
    r.moveTo(r.legalMoves()[0]);
    const battle = r.startBattle();
    expect(storeRun({ ...parts(battle), run: r.toJSON() }, s, new Date('2026-12-07T10:00:00Z'))).toBe(true);
    const got = loadRun(ids, s);
    expect(got.ok).toBe(true);
    if (!got.ok) return;
    expect(got.save).toMatchObject({ game: 'the-long-watch', version: 4, savedAt: '2026-12-07T10:00:00.000Z', pilotId: pilot.ace.id });
    expect(got.save.battle).toStrictEqual(battle.state);
    expect(Battle.fromState(got.save.battle!).state).toStrictEqual(battle.state);
    expect(Run.fromJSON({ ace: pilot.ace, deck: [], bands: [], events: [], recruits: RECRUITS, ordnance: ORDNANCE_POOL, housePool: pilot.pool, mods: MODS }, got.save.run).toJSON()).toStrictEqual(r.toJSON());

    storeRun(parts(), s);
    const again = loadRun(ids, s);
    expect(again.ok && again.save.battle).toBeNull();
  });

  it('a mid-fight save keeps Rigs, a Stance, the Hymn and a cooling skill', () => {
    const s = new FakeStore();
    const r = run();
    r.moveTo(r.legalMoves()[0]);
    const battle = r.startBattle();
    const ace = battle.allUnits('player')[0];
    for (const foe of battle.allUnits('enemy')) foe.timer = 9; // enemies act first now: keep them off the lone ace while the cards go down
    const card = (kind: string) => battle.state.deck.find((c) => c.kind === kind)!;
    for (const c of [card('rig'), card('rig')]) battle.state.hand = [c], battle.apply({ type: 'play', hand: 0, target: { uid: ace.uid } });
    battle.state.hand = [STANCES[0]];
    battle.apply({ type: 'play', hand: 0, target: { uid: ace.uid } });
    battle.state.hand = [HYMNS[0]];
    battle.apply({ type: 'play', hand: 0, target: {} });
    ace.hull = 3;
    expect(battle.whyNot({ type: 'skill', uid: ace.uid })).toBeNull();
    expect(battle.apply({ type: 'skill', uid: ace.uid })).toBe(true);
    expect(storeRun({ ...parts(battle), run: r.toJSON() }, s)).toBe(true);
    const got = loadRun(ids, s);
    expect(got.ok).toBe(true);
    if (!got.ok) return;
    const back = Battle.fromState(got.save.battle!);
    expect(back.state).toStrictEqual(battle.state);
    const u = back.allUnits('player')[0];
    expect([u.rigs.length, u.stance?.id, back.state.hymn?.card.id, u.cd]).toEqual([2, STANCES[0].id, HYMNS[0].id, 8]);
    for (const b of [back, battle]) b.pass();
    expect(back.state).toStrictEqual(battle.state);
  });

  it('reports no save, then clears one', () => {
    const s = new FakeStore();
    expect(loadRun(ids, s)).toMatchObject({ ok: false, missing: true });
    storeRun(parts(), s);
    clearRun(s);
    expect(loadRun(ids, s)).toMatchObject({ ok: false, missing: true });
  });

  const good = () => {
    const s = new FakeStore();
    storeRun(parts(), s);
    return { s, env: JSON.parse(s.data.get(RUN_KEY)!) as Record<string, unknown> };
  };
  const reason = (s: FakeStore) => {
    const r = loadRun(ids, s);
    return r.ok ? null : r.reason;
  };

  it('says why each bad save cannot be read', () => {
    const { s, env } = good();
    put(s, '{not json');
    expect(reason(s)).toMatch(/not readable/);
    put(s, { ...env, game: 'other-game' });
    expect(reason(s)).toMatch(/different game/);
    put(s, null);
    expect(reason(s)).toMatch(/different game/);
    put(s, { ...env, version: 5 });
    expect(reason(s)).toMatch(/newer version/);
    put(s, { ...env, version: 3 });
    expect(reason(s)).toBe('This climb was saved by an older version of the game and cannot be reopened.');
    put(s, { ...env, version: 0 });
    expect(reason(s)).toMatch(/unknown old version/);
    put(s, { ...env, version: 'x' });
    expect(reason(s)).toMatch(/newer version/);
    put(s, { ...env, pilotId: 'gone' });
    expect(reason(s)).toMatch(/no longer exists/);
    put(s, { ...env, run: null });
    expect(reason(s)).toMatch(/missing/);
    const { battle: _b, ...noBattle } = env;
    put(s, noBattle);
    expect(reason(s)).toMatch(/missing/);
  });

  it('shows a visible problem when the browser refuses to store', () => {
    const s = new FakeStore();
    s.full = true;
    expect(storeRun(parts(), s)).toBe(false);
    expect(storageProblem()).toMatch(/refused/);
    expect(storeRun(parts(), undefined)).toBe(false);
    s.full = false;
    expect(storeRun(parts(), s)).toBe(true);
    expect(storageProblem()).toBeNull();
  });
});

describe('who holds the Watch', () => {
  it('migrates the old key once', () => {
    const s = new FakeStore();
    const old = { watch: null, reliefs: ['Ione'] };
    s.data.set('the-long-watch/save-v1', JSON.stringify(old));
    expect(loadSave(s)).toEqual(old);
    expect(s.data.has('the-long-watch/save-v1')).toBe(false);
    expect(JSON.parse(s.data.get(WATCH_KEY)!)).toEqual(old);
    expect(loadSave(s)).toEqual(old);
  });

  it('starts empty and round trips', () => {
    const s = new FakeStore();
    expect(loadSave(s)).toEqual(emptySave());
    storeSave({ watch: null, reliefs: ['A', 'B'] }, s);
    expect(loadSave(s).reliefs).toEqual(['A', 'B']);
  });
});
