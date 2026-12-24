import { describe, expect, it } from 'vitest';
import { Run, RunContent, cardHull } from '../src/core/run';
import { Stop } from '../src/core/map';
import { EventChoice, previewChoice } from '../src/core/events';
import { CARD_PRICE, REPAIR_ACE_HULL, REPAIR_ACE_PRICE, REPAIR_MECH_PRICE, RESCUE_PRICE, cardPrice, payout, rarity, removalPrice } from '../src/core/shop';
import { canUpgrade, upgradeCard } from '../src/core/upgrade';
import { CardDef, OrdnanceCard, UnitCard } from '../src/core/types';
import { mulberry32 } from '../src/core/rng';
import { BANDS, BAND_NAMES, CHOIR_DECK, EMBERLANCE_DECK, HOUSE_POOLS, KESTREL, MODS, ORDNANCE_POOL, PILOT_DEFS, PILOTS, RECRUITS, RUSTWRIGHT_DECK } from '../src/data/content';
import { EVENTS } from '../src/data/events';
import { MOMENTS, PILOT_LINES, pilotId, pilotLine } from '../src/data/pilotlines';
import { RUN_KEY, loadRun } from '../src/storage';
import { toFight } from './helpers';
import { PILOTS as ALL_PILOTS } from '../src/data/content';

const content = (over: Partial<RunContent> = {}): RunContent => ({ ace: KESTREL, deck: EMBERLANCE_DECK, bands: BANDS, events: EVENTS, recruits: RECRUITS, ordnance: ORDNANCE_POOL, housePool: HOUSE_POOLS['Emberlance'], mods: MODS, pilots: PILOT_DEFS, ...over });
const json = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const kindOf = (s: Stop): string => (s.kind === 'fight' ? (s.elite ? 'elite' : s.boss ? 'boss' : 'fight') : s.kind);

/** A run that stands on the first stop of this kind (found by walking the links; stops on the way are skipped). */
function runAt(kind: string, from = 1): Run {
  for (let seed = from; seed < from + 400; seed++) {
    const run = new Run(content(), seed);
    const path = find(run, run.index, kind);
    if (!path) continue;
    for (const i of path) {
      run.moveTo(i);
      if (kindOf(run.stops[i]) !== kind) run.advance();
      else return run;
    }
  }
  throw new Error(`no ${kind} stop found`);
}
function find(run: Run, at: number, kind: string, seen = new Set<number>()): number[] | null {
  for (const n of run.stops[at].next) {
    if (seen.has(n)) continue;
    seen.add(n);
    if (kindOf(run.stops[n]) === kind) return [n];
    const rest = find(run, n, kind, seen);
    if (rest) return [n, ...rest];
  }
  return null;
}

const winFight = (run: Run, setup?: (b: ReturnType<Run['startBattle']>) => void): void => {
  const b = run.startBattle();
  setup?.(b);
  b.state.result = 'won';
  run.finishBattle(b);
};

describe('Salvage, the currency', () => {
  it('is paid by won fights, more for elites and bosses, and starts at nothing', () => {
    const run = new Run(content(), 3);
    expect(run.salvage).toBe(0);
    run.moveTo(run.legalMoves()[0]);
    winFight(run);
    expect(run.salvage).toBe(payout('fight', 0));
    expect(run.lastReport.salvage).toBe(payout('fight', 0));
    expect(payout('elite', 0)).toBeGreaterThan(payout('fight', 0));
    expect(payout('boss', 0)).toBeGreaterThan(payout('elite', 0) - 1);
    expect(payout('fight', 2)).toBeGreaterThan(payout('fight', 0));
  });

  it('pays nothing for a lost fight, and the climb is over', () => {
    const run = new Run(content(), 3);
    run.moveTo(run.legalMoves()[0]);
    const b = run.startBattle();
    b.state.result = 'lost';
    run.finishBattle(b);
    expect(run.status).toBe('lost');
    expect(run.salvage).toBe(0);
  });

  it('never goes below zero, whatever an event takes', { timeout: 60000 }, () => {
    for (const def of EVENTS) {
      for (let c = 0; c < def.choices.length; c++) {
        const run = new Run(content(), 11);
        run.salvage = 40;
        const start = runAtEvent(def.id);
        start.salvage = 0;
        start.eventChoose(c);
        expect(start.salvage).toBeGreaterThanOrEqual(0);
        void run;
      }
    }
  });
});

/** A run standing on a given event, with a hurt squad so every choice has a chance to be taken. */
const seedFor = new Map<string, number>();
function runAtEvent(id: string): Run {
  for (let seed = seedFor.get(id) ?? 1; seed < 3000; seed++) {
    const run = new Run(content(), seed);
    const at = run.stops.findIndex((s) => s.kind === 'event' && s.eventId === id);
    if (at < 0) continue;
    // Walk there: stop by stop along any route that reaches it.
    const path = pathTo(run, run.index, at);
    if (!path) continue;
    for (const i of path) {
      run.moveTo(i);
      if (i !== at) run.advance();
    }
    seedFor.set(id, seed);
    return run;
  }
  throw new Error(`event ${id} never placed`);
}
function pathTo(run: Run, from: number, to: number, seen = new Set<number>()): number[] | null {
  for (const n of run.stops[from].next) {
    if (n === to) return [n];
    if (seen.has(n)) continue;
    seen.add(n);
    const rest = pathTo(run, n, to, seen);
    if (rest) return [n, ...rest];
  }
  return null;
}

describe('the Trader', () => {
  it('sells three cards priced by rarity, and takes Salvage for them', () => {
    const run = runAt('trader');
    const v = run.visit!;
    expect(v.type).toBe('trader');
    if (v.type !== 'trader') return;
    expect(v.stock).toHaveLength(3);
    for (const item of v.stock) expect(item.price).toBe(CARD_PRICE[rarity(item.card)]);
    expect(run.buyCard(0)).toBe(false);
    expect(run.shopWhyNot('card:0')).toMatch(/Costs \d+ Salvage; you have 0/);
    run.salvage = 100;
    const before = run.deck.length;
    expect(run.buyCard(0)).toBe(true);
    expect(run.deck).toHaveLength(before + 1);
    expect(run.salvage).toBe(100 - v.stock[0].price);
    expect(run.buyCard(0)).toBe(false);
    expect(run.shopWhyNot('card:0')).toBe('Sold.');
  });

  it('repairs one mech in full, repairs the ace by some Hull, and says why when it cannot', () => {
    const run = runAt('trader');
    run.salvage = 100;
    expect(run.shopWhyNot('repair-mech')).toMatch(/Nothing in the squad/);
    expect(run.shopWhyNot('repair-ace')).toMatch(/full Hull/);
    run.aceHull = 2;
    const flint = run.deck.find((c): c is UnitCard => c.kind === 'unit')!;
    flint.wrecked = true;
    flint.hullNow = 1;
    expect(run.buyRepairAce()).toBe(true);
    expect(run.aceHull).toBe(2 + REPAIR_ACE_HULL);
    expect(run.salvage).toBe(100 - REPAIR_ACE_PRICE);
    expect(run.buyRepairAce()).toBe(false);
    expect(run.buyRepairMech(run.deck.indexOf(flint))).toBe(true);
    expect(flint.wrecked).toBeUndefined();
    expect(cardHull(flint)).toBe(flint.unit.hull);
    expect(run.salvage).toBe(100 - REPAIR_ACE_PRICE - REPAIR_MECH_PRICE);
    expect(run.buyRepairMech('ace')).toBe(false);
  });

  it('removes a card, and charges more each time', () => {
    const run = runAt('trader');
    run.salvage = 200;
    const before = run.deck.length;
    expect(run.removalPrice()).toBe(removalPrice(0));
    expect(run.buyRemoval(0)).toBe(true);
    expect(run.salvage).toBe(200 - removalPrice(0));
    expect(run.removalPrice()).toBe(removalPrice(1));
    expect(removalPrice(1)).toBeGreaterThan(removalPrice(0));
    expect(run.buyRemoval(0)).toBe(true);
    expect(run.deck).toHaveLength(before - 2);
    expect(run.salvage).toBe(200 - removalPrice(0) - removalPrice(1));
    run.salvage = 1;
    expect(run.buyRemoval(0)).toBe(false);
    expect(run.salvage).toBe(1);
  });

  it('can be left without buying, and the price of a removal carries to the next trader', () => {
    const run = runAt('trader');
    const deck = run.deck.length;
    expect(run.leave()).toBe(true);
    expect(run.phase).toBe('move');
    expect(run.deck).toHaveLength(deck);
    run.removals = 2;
    expect(run.removalPrice()).toBe(removalPrice(2));
  });
});

describe('upgraded cards', () => {
  const all: CardDef[] = [...new Map([...RUSTWRIGHT_DECK, ...CHOIR_DECK, ...EMBERLANCE_DECK, ...ORDNANCE_POOL, ...RECRUITS, ...Object.values(HOUSE_POOLS).flat()].map((c) => [c.id, c])).values()];

  it('every card has one upgraded form that reads differently and is marked', () => {
    expect(all.length).toBeGreaterThan(40);
    for (const card of all) {
      expect(canUpgrade(card)).toBe(true);
      const up = upgradeCard(card)!;
      expect(up.upgraded).toBe(true);
      expect(up.text).not.toBe(card.text);
      expect(JSON.stringify(up)).not.toBe(JSON.stringify(card));
      expect(canUpgrade(up)).toBe(false);
      expect(upgradeCard(up)).toBeNull();
      expect(card.upgraded).toBeUndefined();
      // The original is untouched.
      expect(JSON.stringify(card)).toBe(JSON.stringify(json(card)));
    }
  });

  it('ordnance gets +1 to its main number and says so in its text', () => {
    const slug = ORDNANCE_POOL.find((c) => c.id === 'slug') as OrdnanceCard;
    const up = upgradeCard(slug) as OrdnanceCard;
    expect(slug.effect.damage).toBe(3);
    expect(up.effect.damage).toBe(4);
    expect(up.text).toContain('4 damage');
    const paint = ORDNANCE_POOL.find((c) => c.id === 'paint') as OrdnanceCard;
    expect((upgradeCard(paint) as OrdnanceCard).free).toBe(true);
    const shell = ORDNANCE_POOL.find((c) => c.id === 'heavy-shell') as OrdnanceCard;
    expect((upgradeCard(shell) as OrdnanceCard).effect.damage).toBe(6);
  });

  it('a mech card gains Hull for good, and keeps its Wrecked state', () => {
    const bulwark = RECRUITS[0];
    const up = upgradeCard({ ...bulwark, wrecked: true, hullNow: 3 }) as UnitCard;
    expect(up.unit.hull).toBe(bulwark.unit.hull + 2);
    expect(up.wrecked).toBe(true);
    expect(up.hullNow).toBe(5);
    expect(up.text).toMatch(/\+2 Hull/);
  });

  it('plays: an upgraded card is a card the fight understands', () => {
    const run = new Run(content(), 8);
    const at = run.deck.findIndex((c) => c.id === 'slug');
    expect(run.upgradeAt(at)).toBe(true);
    expect(run.upgradeAt(at)).toBe(false);
    run.moveTo(run.legalMoves()[0]);
    const b = run.startBattle();
    const all = [...b.state.deck, ...b.state.hand, ...b.state.discard];
    expect(all.filter((c) => c.id === 'slug+')).toHaveLength(1);
    const up = all.find((c) => c.id === 'slug+') as OrdnanceCard;
    expect(up.effect.damage).toBe(4);
  });
});

describe('the tune-up bay', () => {
  it('upgrades one card and leaves; a card cannot be upgraded twice', () => {
    const run = runAt('tuneup');
    expect(run.visit?.type).toBe('tuneup');
    const at = run.deck.findIndex((c) => c.id === 'slug');
    expect(run.tuneUp(at)).toBe(true);
    expect(run.phase).toBe('move');
    expect(run.deck[at].upgraded).toBe(true);
    const again = runAt('tuneup', 50);
    const i = again.deck.findIndex((c) => c.id === 'slug');
    again.upgradeAt(i);
    expect(again.tuneUp(i)).toBe(false);
    expect(again.phase).toBe('node');
  });

  it('can remove a card instead, or repair the squad instead', () => {
    const run = runAt('tuneup', 20);
    const before = run.deck.length;
    expect(run.workshopScrap(0)).toBe(true);
    expect(run.deck).toHaveLength(before - 1);
    const hurt = runAt('tuneup', 20);
    hurt.aceHull = 3;
    expect(hurt.repairAndLeave()).toBe(true);
    expect(hurt.aceHull).toBe(hurt.ace.hull);
    expect(hurt.phase).toBe('move');
  });
});

describe('the rescue', () => {
  it('names a stranded pilot the run does not have, at half Hull', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const run = runAt('rescue', seed);
      const v = run.visit!;
      expect(v.type).toBe('rescue');
      if (v.type !== 'rescue') continue;
      expect(v.card).not.toBeNull();
      expect(run.deck.some((c) => c.kind === 'unit' && c.unit.id === v.card!.unit.id)).toBe(false);
      expect(cardHull(v.card!)).toBe(Math.max(1, Math.floor(v.card!.unit.hull / 2)));
      expect(v.card!.unit.pilot).toBeTruthy();
    }
  });

  it('can be bought out with Salvage, for a price, or passed by', () => {
    const run = runAt('rescue');
    expect(run.rescueWhyNot('pay')).toMatch(/Costs/);
    expect(run.rescuePay()).toBe(false);
    run.salvage = RESCUE_PRICE + 1;
    const card = (run.visit as { card: UnitCard }).card;
    expect(run.rescuePay()).toBe(true);
    expect(run.salvage).toBe(1);
    expect(run.deck.some((c) => c.kind === 'unit' && c.unit.id === card.unit.id)).toBe(true);
    expect(run.phase).toBe('move');
    const pass = runAt('rescue');
    const n = pass.deck.length;
    expect(pass.leave()).toBe(true);
    expect(pass.deck).toHaveLength(n);
  });

  it('is a short single-wave fight that frees the pilot when it is won', () => {
    const run = runAt('rescue');
    const card = (run.visit as { card: UnitCard }).card;
    expect(run.current()?.kind).toBe('rescue');
    expect(run.rescueFight()).toBe(true);
    const stop = run.current()!;
    expect(stop.kind === 'fight' && stop.rescue).toBe(true);
    expect(stop.kind === 'fight' && stop.encounter.waves).toHaveLength(1);
    expect(run.leave()).toBe(false);
    const before = run.salvage;
    winFight(run);
    expect(run.deck.some((c) => c.kind === 'unit' && c.unit.id === card.unit.id)).toBe(true);
    expect(run.salvage).toBeGreaterThan(before);
    expect(run.phase).toBe('move');
  });

  it('a lost skirmish ends the climb', () => {
    const run = runAt('rescue');
    run.rescueFight();
    const b = run.startBattle();
    b.state.result = 'lost';
    run.finishBattle(b);
    expect(run.status).toBe('lost');
  });
});

describe('elite fights', () => {
  it('pay more, and then offer three tuned-up cards to pick one from', () => {
    const run = runAt('elite');
    const stop = run.current()!;
    expect(stop.kind === 'fight' && stop.elite).toBe(true);
    const deck = run.deck.length;
    winFight(run);
    expect(run.salvage).toBe(payout('elite', run.bandIndex()));
    expect(run.phase).toBe('node');
    const v = run.visit!;
    expect(v.type).toBe('reward');
    if (v.type !== 'reward') return;
    expect(v.offers).toHaveLength(3);
    for (const c of v.offers) expect(c.upgraded).toBe(true);
    expect(run.leave()).toBe(false);
    expect(run.takeReward(1)).toBe(true);
    expect(run.deck).toHaveLength(deck + 1);
    expect(run.phase).toBe('move');
  });

  it('may be skipped for no card', () => {
    const run = runAt('elite', 30);
    winFight(run);
    const deck = run.deck.length;
    expect(run.takeReward(-1)).toBe(true);
    expect(run.deck).toHaveLength(deck);
    expect(run.phase).toBe('move');
  });

  it('every band has two named elite squads with a one-line description', () => {
    for (const band of BANDS) {
      expect(band.elites).toHaveLength(2);
      for (const e of band.elites) {
        expect(e.name.length).toBeGreaterThan(3);
        expect(e.intro).toBeTruthy();
        expect(e.intro!.length).toBeLessThan(160);
      }
      expect(band.elites[0].name).not.toBe(band.elites[1].name);
    }
  });
});

describe('story events', () => {
  it('there are at least five for each band and four for anywhere, each with two or three choices', () => {
    for (const name of BAND_NAMES.slice(0, 4)) expect(EVENTS.filter((e) => e.band === name).length).toBeGreaterThanOrEqual(5);
    expect(EVENTS.filter((e) => e.band === 'any').length).toBeGreaterThanOrEqual(4);
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
    for (const band of BANDS) for (const id of band.events) expect(EVENTS.find((e) => e.id === id)?.band).toBe(band.name);
    for (const e of EVENTS) {
      expect(e.choices.length).toBeGreaterThanOrEqual(2);
      expect(e.choices.length).toBeLessThanOrEqual(3);
      const sentences = e.text.split(/(?<=[.!?])\s+/).length;
      expect(sentences).toBeGreaterThanOrEqual(2);
      expect(sentences).toBeLessThanOrEqual(4);
      for (const c of e.choices) {
        expect(c.label.length).toBeGreaterThan(3);
        expect(!!c.sure !== !!c.gamble).toBe(true);
        expect(previewChoice(c, 'Potluck')).not.toBe('');
        if (c.gamble) {
          expect(previewChoice(c, 'Potluck')).toMatch(/^\d in \d: /);
          expect(c.gamble.winText && c.gamble.loseText).toBeTruthy();
        } else expect(c.done).toBeTruthy();
      }
      // Never two options that the preview line cannot tell apart.
      expect(new Set(e.choices.map((c: EventChoice) => c.label)).size).toBe(e.choices.length);
    }
  });

  it('every choice can be taken and settles, with Hull kept between 1 and the ceiling', { timeout: 60000 }, () => {
    for (const def of EVENTS) {
      for (let c = 0; c < def.choices.length; c++) {
        for (const rich of [true, false]) {
          const run = runAtEvent(def.id);
          run.salvage = rich ? 50 : 0;
          if (rich) {
            run.aceHull = 4;
            const w = run.deck.find((x): x is UnitCard => x.kind === 'unit')!;
            w.wrecked = true;
            w.hullNow = 1;
          }
          const why = run.choiceWhyNot(def.choices[c]);
          const result = run.eventChoose(c);
          if (why) {
            expect(result).toBeNull();
            expect(run.phase).toBe('node');
            continue;
          }
          expect(result).toBeTruthy();
          // Settle every pending pick.
          for (let guard = 0; guard < 6 && (run.visit as { pending: unknown[] }).pending.length; guard++) {
            const p = (run.visit as { pending: { t: string }[] }).pending[0];
            const at = p.t === 'upgrade' ? run.deck.findIndex((x) => canUpgrade(x)) : 0;
            expect(run.eventPick(p.t === 'mod' ? 'ace' : at)).toBe(true);
          }
          expect(run.eventDone()).toBe(true);
          expect(run.phase).toBe('move');
          expect(run.salvage).toBeGreaterThanOrEqual(0);
          expect(run.aceHull).toBeGreaterThanOrEqual(1);
          expect(run.aceHull).toBeLessThanOrEqual(run.ace.hull);
          for (const x of run.deck) if (x.kind === 'unit') expect(cardHull(x)).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });

  it('shows what a choice does, and refuses a choice you cannot pay for', () => {
    const run = runAtEvent('wastes-toll-booth');
    expect(run.eventDef()!.id).toBe('wastes-toll-booth');
    const pay = run.eventDef()!.choices[0];
    expect(previewChoice(pay, 'Kestrel')).toBe('Pay 8 Salvage; Kestrel has +1 Power in your next fight.');
    expect(run.choiceWhyNot(pay)).toMatch(/Needs 8 Salvage/);
    expect(run.eventChoose(0)).toBeNull();
    expect(run.leave()).toBe(false);
    run.salvage = 8;
    expect(run.eventChoose(0)).toBeTruthy();
    expect(run.salvage).toBe(0);
    expect(run.eventChoose(0)).toBeNull();
    expect(run.eventDone()).toBe(true);
    // The buff is used up by the next fight, and only that one.
    const power = run.ace.power;
    toFight(run);
    const b = run.startBattle();
    expect(b.allUnits('player')[0].def.power).toBe(power + 1);
    expect(run.buff).toBeNull();
  });

  it('rolls its odds from the run RNG: the same seed gives the same result, and both ends happen', () => {
    const roll = (seed: number): string => {
      const run = runAtEvent('wastes-toll-booth');
      (run as unknown as { rngState: { rng: number } }).rngState.rng = seed;
      return run.eventChoose(1)!;
    };
    expect(roll(5)).toBe(roll(5));
    const results = new Set(Array.from({ length: 60 }, (_, i) => roll(i + 1)));
    expect(results.size).toBe(2);
  });

  it('a Wrecked mech can be rebuilt by giving up a card', () => {
    const run = runAtEvent('wastes-wrecked-hauler');
    const choice = run.eventDef()!.choices[1];
    expect(run.choiceWhyNot(choice)).toMatch(/No mech is Wrecked/);
    const w = run.deck.find((x): x is UnitCard => x.kind === 'unit')!;
    w.wrecked = true;
    w.hullNow = 1;
    const n = run.deck.length;
    expect(run.eventChoose(1)).toBeTruthy();
    expect(w.wrecked).toBeUndefined();
    expect(run.eventPick(0)).toBe(true);
    expect(run.deck).toHaveLength(n - 1);
    expect(run.eventDone()).toBe(true);
  });
});

describe('saving at every kind of stop', () => {
  it('a save made at any kind of stop reopens exactly, and the stop still works', () => {
    for (const kind of ['fight', 'elite', 'boss', 'holdfast', 'salvage', 'workshop', 'trader', 'tuneup', 'rescue', 'event']) {
      const run = kind === 'boss' ? bossRun() : runAt(kind, 5);
      const back = Run.fromJSON(content(), json(run.toJSON()));
      expect(back.toJSON()).toStrictEqual(run.toJSON());
      expect(back.phase).toBe(run.phase);
      expect(back.visit).toStrictEqual(run.visit);
      expect(JSON.stringify(run.toJSON())).not.toContain('undefined');
      if (kind === 'fight' || kind === 'elite' || kind === 'boss') expect(back.startBattle().state).toStrictEqual(run.startBattle().state);
      if (kind === 'trader') {
        back.salvage = 99;
        expect(back.buyCard(0)).toBe(true);
        const again = Run.fromJSON(content(), json(back.toJSON()));
        expect(again.shopWhyNot('card:0')).toBe('Sold.');
      }
      if (kind === 'event') {
        back.salvage = 50;
        const first = back.eventDef()!.choices.findIndex((c) => back.choiceWhyNot(c) === null);
        expect(first).toBeGreaterThanOrEqual(0);
        expect(back.eventChoose(first)).toBeTruthy();
        const again = Run.fromJSON(content(), json(back.toJSON()));
        expect(again.visit).toStrictEqual(back.visit);
      }
    }
  });

  it('a save made between stops reopens at the same place with the same moves', () => {
    const run = new Run(content(), 21);
    run.moveTo(run.legalMoves()[0]);
    run.advance();
    const back = Run.fromJSON(content(), json(run.toJSON()));
    expect(back.legalMoves()).toEqual(run.legalMoves());
    expect(back.trail).toEqual(run.trail);
  });

  it('refuses a climb saved before the map, with a plain reason', () => {
    const store = new Map<string, string>();
    const fake = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    const ids = PILOTS.map((p) => p.ace.id);
    for (const version of [1, 2, 3]) {
      store.set(RUN_KEY, JSON.stringify({ game: 'the-long-watch', version, savedAt: '2026-12-01T00:00:00Z', pilotId: ids[0], house: 'x', run: {}, battle: null }));
      const got = loadRun(ids, fake);
      expect(got.ok).toBe(false);
      if (!got.ok) expect(got.reason).toBe('This climb was saved by an older version of the game and cannot be reopened.');
    }
  });

  it('refuses a damaged map snapshot', () => {
    const run = new Run(content(), 2);
    const snap = json(run.toJSON()) as unknown as Record<string, unknown>;
    delete snap.phase;
    expect(() => Run.fromJSON(content(), snap as never)).toThrow();
    const snap2 = json(run.toJSON()) as unknown as Record<string, unknown>;
    snap2.salvage = -3;
    expect(() => Run.fromJSON(content(), snap2 as never)).toThrow();
  });
});

function bossRun(): Run {
  const run = new Run(content(), 5);
  for (let guard = 0; guard < 40; guard++) {
    const s = run.current();
    if (s?.kind === 'fight' && s.boss) return run;
    if (run.phase === 'node') run.advance();
    else run.moveTo(run.legalMoves()[0]);
  }
  throw new Error('no boss');
}

describe('stops that already worked', () => {
  it('the Holdfast offers three wingmates the squad does not have, and recruiting leaves', () => {
    const run = runAt('holdfast');
    const offers = run.offers();
    expect(offers).toHaveLength(3);
    const card = offers[0].type === 'card' ? offers[0].card : null;
    expect(card).not.toBeNull();
    expect(run.takeOffer(card!)).toBe(true);
    expect(run.deck.some((c) => c.id === card!.id)).toBe(true);
    expect(run.phase).toBe('move');
  });

  it('the wreck offers three mods and a card, and a mod goes onto the mech you pick', () => {
    const run = runAt('salvage');
    const offers = run.offers();
    expect(offers.filter((o) => o.type === 'mod')).toHaveLength(3);
    const mod = offers.find((o) => o.type === 'mod');
    if (mod?.type !== 'mod') throw new Error('no mod');
    expect(run.takeMod(mod.mod, 'ace')).toBe(true);
    expect(run.ace.mods).toEqual([mod.mod.name]);
    expect(run.phase).toBe('move');
  });

  it('the Workshop scraps a card and leaves; a field repair at any rest stop repairs the squad and leaves', () => {
    const run = runAt('workshop');
    const n = run.deck.length;
    expect(run.workshopScrap(1)).toBe(true);
    expect(run.deck).toHaveLength(n - 1);
    const hold = runAt('holdfast');
    expect(hold.repairAndLeave()).toBe(false);
    hold.aceHull = 2;
    expect(hold.repairAndLeave()).toBe(true);
    expect(hold.aceHull).toBe(hold.ace.hull);
  });

  it('a boss repairs the whole squad and pays the most', () => {
    const run = bossRun();
    run.aceHull = 2;
    const band = run.bandIndex();
    winFight(run);
    expect(run.aceHull).toBe(run.ace.hull);
    expect(run.lastReport.salvage).toBe(payout('boss', band));
  });
});

describe('pilot lines', () => {
  it('every pilot has the lines the brief asks for, one short sentence each', () => {
    const ids = PILOT_DEFS.map((p) => p.id);
    expect(ids).toHaveLength(21);
    const aces = new Set(ALL_PILOTS.map((p) => pilotId(p.ace.pilot!)));
    for (const id of ids) {
      const lines = PILOT_LINES[id];
      expect(lines, id).toBeDefined();
      const want = aces.has(id) ? { start: 5, skill: 5, kill: 5, hurt: 5, wrecked: 3 } : { start: 3, skill: 3, kill: 3, hurt: 3, wrecked: 2 };
      for (const m of MOMENTS) {
        expect(lines[m].length, `${id} ${m}`).toBeGreaterThanOrEqual(want[m]);
        for (const text of lines[m]) {
          expect(text.length).toBeGreaterThan(4);
          expect(text.length).toBeLessThan(90);
          expect(text).not.toMatch(/damn|hell|shit|fuck/i);
        }
        expect(pilotLine(id, m, mulberry32(3))).toBeTruthy();
      }
    }
    expect(aces.size).toBe(6);
  });

  it('is pure and takes its choice from the rng; an unknown pilot gets an empty line', () => {
    expect(pilotLine('mako', 'start', mulberry32(1))).toBe(pilotLine('mako', 'start', mulberry32(1)));
    const seen = new Set(Array.from({ length: 40 }, (_, i) => pilotLine('mako', 'start', mulberry32(i + 1))));
    expect(seen.size).toBeGreaterThan(2);
    expect(pilotLine('nobody', 'start', mulberry32(1))).toBe('');
    expect(pilotId('Old Bram')).toBe('bram');
    expect(pilotId('Pip and Pop')).toBe('twins');
    expect(pilotId('Kestrel')).toBe('kestrel');
  });

  it('every printed pilot name maps to a pilot with lines', () => {
    for (const p of PILOT_DEFS) expect(pilotId(p.name)).toBe(p.id);
  });
});

void cardPrice;

describe('event pictures', () => {
  it('there is one prompt for every event, in the same band', async () => {
    // @ts-ignore the art list is a plain .mjs file with no types
    const { EVENT_ART } = await import('../tools/art/events.mjs');
    expect(EVENT_ART.map((e: { id: string }) => e.id).sort()).toEqual(EVENTS.map((e) => e.id).sort());
    for (const art of EVENT_ART as { id: string; band: string; prompt: string }[]) {
      expect(EVENTS.find((e) => e.id === art.id)?.band).toBe(art.band);
      expect(art.prompt.length).toBeGreaterThan(80);
    }
  });
});
