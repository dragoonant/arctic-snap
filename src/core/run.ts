import { Battle } from './battle';
import { EventChoice, EventDef, Fx, Need, needText } from './events';
import { BandSpec, FightStop, Stop, buildBand } from './map';
import { seatPilot } from './pilot';
import { nextRand, shuffle } from './rng';
import { REPAIR_ACE_HULL, REPAIR_ACE_PRICE, REPAIR_MECH_PRICE, RESCUE_CACHE, RESCUE_PRICE, cardPrice, payout, removalPrice } from './shop';
import { CardDef, Encounter, PilotDef, UnitCard, UnitDef, wreckedHull } from './types';
import { canUpgrade, upgradeCard } from './upgrade';

export type { BandSpec, FightStop, Stop, StopKind } from './map';

/** The three stops that hand out a pick (see `makeOffers`). */
export type NodeKind = 'holdfast' | 'salvage' | 'workshop';

export interface Mod {
  id: string;
  name: string;
  text: string;
  /** Changes the given frame in place. */
  apply: (unit: UnitDef) => void;
}

export type Offer = { type: 'card'; card: CardDef } | { type: 'mod'; mod: Mod };

export type RunStatus = 'active' | 'won' | 'lost';

export interface RunContent {
  ace: UnitDef;
  deck: CardDef[];
  /** The bands, lowest first. Each becomes a web of stops. */
  bands: BandSpec[];
  /** The final fight after the last band's boss. Left out, the climb ends at that boss. */
  cradle?: Encounter;
  /** Every story event; the bands name the ones that are theirs. */
  events: EventDef[];
  recruits: UnitCard[];
  /** Generic ordnance any house may be offered. */
  ordnance: CardDef[];
  /** Cards only this run's house may be offered. */
  housePool: CardDef[];
  mods: Mod[];
  /** Every pilot, so a pilot who leaves a mech keeps their printed bonus and skill. */
  pilots?: PilotDef[];
}

/** A unit card's Hull ceiling between fights. */
export const cardMaxHull = (card: UnitCard): number => (card.wrecked ? wreckedHull(card.unit.hull) : card.unit.hull);
/** The Hull a unit card carries into its next fight. */
export const cardHull = (card: UnitCard): number => Math.min(card.hullNow ?? cardMaxHull(card), cardMaxHull(card));

// No undefined values: they would not survive a JSON round trip.
const cloneUnit = (u: UnitDef): UnitDef => {
  const copy: UnitDef = { ...u, mods: [...(u.mods ?? [])] };
  if (u.keywords) copy.keywords = { ...u.keywords };
  else delete copy.keywords;
  if (u.bonus) copy.bonus = { ...u.bonus };
  if (u.skill) copy.skill = structuredClone(u.skill);
  return copy;
};
const cloneCard = (c: CardDef): CardDef => (c.kind === 'unit' ? { ...c, unit: cloneUnit(c.unit) } : structuredClone(c));

/** A card for sale. */
export interface ShopCard {
  card: CardDef;
  price: number;
  sold: boolean;
}

/** An effect that waits for the player to choose what it lands on. */
export type Pending = { t: 'lose' } | { t: 'upgrade' } | { t: 'mod'; id: string };

/** What the stop the squad is standing on has laid out. Plain JSON, so a save reopens it. */
export type Visit =
  | { type: 'holdfast'; offers: CardDef[] }
  | { type: 'salvage'; mods: string[]; cards: CardDef[] }
  | { type: 'workshop' }
  | { type: 'tuneup' }
  | { type: 'trader'; stock: ShopCard[]; bought: string[] }
  | { type: 'rescue'; card: UnitCard | null; fighting: boolean; cache: number }
  | { type: 'event'; eventId: string; /** The choice taken, once one has been. */ choice: number | null; /** What the choice did, once taken. */ outcome: Fx[]; result: string | null; pending: Pending[] }
  /** The pick after an elite fight. */
  | { type: 'reward'; offers: CardDef[] };

/** The ace's bonus in the next fight only. */
export interface Buff {
  power: number;
  plating: number;
  cycle: number;
}

export interface FightReport {
  wrecked: string[];
  lost: string[];
  benched: string[];
  repaired: boolean;
  /** Salvage the fight paid. */
  salvage: number;
}

const emptyReport = (): FightReport => ({ wrecked: [], lost: [], benched: [], repaired: false, salvage: 0 });

/** Everything about a run that is not content: plain JSON, RNG state included. */
export interface RunSnapshot {
  ace: UnitDef;
  aceHull: number;
  deck: CardDef[];
  bench: PilotDef[];
  stops: Stop[];
  /** The stop the squad stands on. */
  index: number;
  /** `move`: choose the next stop. `node`: this stop is still to be played. */
  phase: 'move' | 'node';
  /** What this stop has laid out, if it has. */
  visit: Visit | null;
  /** Indexes of the stops played so far, in order. */
  trail: number[];
  salvage: number;
  removals: number;
  buff: Buff | null;
  lastReport: FightReport;
  status: RunStatus;
  rng: number;
}

/** One climb: the squad, the deck, the map and where the squad stands on it. */
export class Run {
  readonly ace: UnitDef;
  readonly deck: CardDef[];
  readonly stops: Stop[];
  /** The ace's Hull between fights. */
  aceHull: number;
  /** Pilots whose mech was lost, waiting for a seat. */
  bench: PilotDef[] = [];
  /** What the last finished fight cost, and paid. */
  lastReport: FightReport = emptyReport();
  index = 0;
  phase: 'move' | 'node' = 'move';
  visit: Visit | null = null;
  trail: number[] = [];
  /** The currency: fights pay it, the Trader and rescues take it. Never below 0. */
  salvage = 0;
  /** Cards the Trader has removed this climb. */
  removals = 0;
  buff: Buff | null = null;
  status: RunStatus = 'active';
  private rngState: { rng: number };

  /** Pass `saved` (see `Run.fromJSON`) to resume instead of starting fresh. */
  constructor(private content: RunContent, seed = 1, saved?: RunSnapshot) {
    this.rngState = { rng: seed >>> 0 };
    if (saved) {
      const copy = structuredClone(saved);
      this.ace = copy.ace;
      this.aceHull = copy.aceHull;
      this.bench = copy.bench;
      this.deck = copy.deck;
      this.stops = copy.stops;
      this.index = copy.index;
      this.phase = copy.phase;
      this.visit = copy.visit;
      this.trail = copy.trail;
      this.salvage = copy.salvage;
      this.removals = copy.removals;
      this.buff = copy.buff;
      this.lastReport = copy.lastReport;
      this.status = copy.status;
      this.rngState.rng = copy.rng;
      return;
    }
    this.ace = cloneUnit(content.ace);
    this.aceHull = this.ace.hull;
    this.deck = content.deck.map(cloneCard);
    // The whole map is laid out now, from this run's own RNG, so a save reopens the same one.
    const stops: Stop[] = [];
    const used = new Set<string>();
    const anywhere = content.events.filter((e) => e.band === 'any').map((e) => e.id);
    for (const spec of content.bands) {
      const base = stops.length;
      if (base > 0) stops[base - 1].next = [base];
      stops.push(...buildBand(spec, base, this.rand, anywhere, used));
    }
    if (content.cradle) {
      const base = stops.length;
      const at = { band: 'The Cradle', col: 0, cols: 1 };
      stops[base - 1].next = [base];
      stops.push({ kind: 'gate', ...at, row: 0, next: [base + 1] }, { kind: 'fight', encounter: content.cradle, boss: true, cradle: true, ...at, row: 1, next: [] });
    }
    this.stops = stops;
  }

  private rand = (): number => nextRand(this.rngState);

  /** The run as plain JSON. Content (and its mod functions) is not included. */
  toJSON(): RunSnapshot {
    return structuredClone({
      ace: this.ace,
      aceHull: this.aceHull,
      bench: this.bench,
      deck: this.deck,
      stops: this.stops,
      index: this.index,
      phase: this.phase,
      visit: this.visit,
      trail: this.trail,
      salvage: this.salvage,
      removals: this.removals,
      buff: this.buff,
      lastReport: this.lastReport,
      status: this.status,
      rng: this.rngState.rng,
    });
  }

  /** Rebuilds a run from `toJSON` data. Throws if the data is damaged. */
  static fromJSON(content: RunContent, data: RunSnapshot): Run {
    const d = data as Partial<RunSnapshot> | null;
    const ok =
      typeof d === 'object' && d !== null && typeof d.ace === 'object' && d.ace !== null && Number.isInteger(d.aceHull) && d.aceHull! > 0 && Array.isArray(d.bench) && Array.isArray(d.deck) && Array.isArray(d.stops) &&
      d.stops.length > 0 && Number.isInteger(d.index) && d.index! >= 0 && d.index! < d.stops.length && (d.phase === 'move' || d.phase === 'node') && Array.isArray(d.trail) && Number.isInteger(d.salvage) && d.salvage! >= 0 &&
      Number.isInteger(d.removals) && typeof d.lastReport === 'object' && d.lastReport !== null && typeof d.rng === 'number' && ['active', 'won', 'lost'].includes(d.status as string);
    if (!ok) throw new Error('The saved climb is damaged.');
    return new Run(content, 1, data);
  }

  // ---- the map ----

  /** The stop the squad stands on (a gate between stops). */
  here(): Stop {
    return this.stops[this.index];
  }

  /**
   * The stop being played now, or undefined while the squad is choosing where to go next. While a rescue's skirmish is
   * on, it is that fight.
   */
  current(): Stop | undefined {
    if (this.status !== 'active' || this.phase !== 'node') return undefined;
    const stop = this.stops[this.index];
    if (stop.kind === 'rescue' && this.visit?.type === 'rescue' && this.visit.fighting) {
      const { encounter, band, row, col, cols, next } = stop;
      return { kind: 'fight', encounter, rescue: true, band, row, col, cols, next };
    }
    return stop;
  }

  /** Where the squad can go from here: the stops linked to the one it stands on. Empty while a stop is being played. */
  legalMoves(): number[] {
    return this.status === 'active' && this.phase === 'move' ? [...this.here().next] : [];
  }

  /** Why the squad cannot go to a stop right now, or null when it can. */
  whyNot(id: number): string | null {
    if (this.status !== 'active') return 'The climb is over.';
    if (this.phase !== 'move') return 'Finish this stop first.';
    if (!this.stops[id]) return 'There is no such stop.';
    if (!this.here().next.includes(id)) return 'That stop is not linked to where the squad stands.';
    return null;
  }

  /** Moves to a linked stop and lays out what is there. */
  moveTo(id: number): boolean {
    if (this.whyNot(id) !== null) return false;
    this.index = id;
    this.phase = 'node';
    this.trail.push(id);
    this.visit = this.makeVisit(this.stops[id]);
    return true;
  }

  /** Index of the band the squad is in, counting from 0. */
  bandIndex(name = this.here().band): number {
    return [...new Set(this.stops.map((s) => s.band))].indexOf(name);
  }

  /** The stop is done: the squad stands on it and chooses where to go. Past a band boss it steps through the next gate. */
  advance(): void {
    if (this.status !== 'active') return;
    const here = this.stops[this.index];
    this.visit = null;
    this.phase = 'move';
    if (here.next.length === 0) {
      this.status = 'won';
      return;
    }
    if (here.next.length === 1 && this.stops[here.next[0]].kind === 'gate') {
      this.index = here.next[0];
      this.trail.push(this.index);
    }
  }

  private makeVisit(stop: Stop): Visit | null {
    switch (stop.kind) {
      case 'holdfast':
        return { type: 'holdfast', offers: this.makeOffers('holdfast').flatMap((o) => (o.type === 'card' ? [o.card] : [])) };
      case 'salvage': {
        const offers = this.makeOffers('salvage');
        return { type: 'salvage', mods: offers.flatMap((o) => (o.type === 'mod' ? [o.mod.id] : [])), cards: offers.flatMap((o) => (o.type === 'card' ? [o.card] : [])) };
      }
      case 'workshop':
        return { type: 'workshop' };
      case 'tuneup':
        return { type: 'tuneup' };
      case 'trader':
        return { type: 'trader', stock: this.makeStock(), bought: [] };
      case 'event':
        return { type: 'event', eventId: stop.eventId, choice: null, outcome: [], result: null, pending: [] };
      case 'rescue': {
        const owned = this.ownedUnits();
        const pool = this.content.recruits.filter((c) => !owned.has(c.unit.id));
        const card = pool.length ? cloneCard(shuffle([...pool], this.rand)[0]) as UnitCard : null;
        if (card) card.hullNow = Math.max(1, Math.floor(card.unit.hull / 2));
        else this.salvage += RESCUE_CACHE;
        return { type: 'rescue', card, fighting: false, cache: card ? 0 : RESCUE_CACHE };
      }
      default:
        return null;
    }
  }

  private ownedUnits(): Set<string> {
    return new Set(this.deck.flatMap((c) => (c.kind === 'unit' ? [c.unit.id] : [])));
  }

  // ---- fights ----

  startBattle(): Battle {
    const stop = this.current();
    if (!stop || stop.kind !== 'fight') throw new Error('The current stop is not a fight.');
    let ace = this.ace;
    if (this.buff) {
      const b = this.buff;
      ace = cloneUnit(this.ace);
      ace.power += b.power;
      ace.cycle = Math.max(1, ace.cycle + b.cycle);
      if (b.plating) ace.keywords = { ...ace.keywords, plating: (ace.keywords?.plating ?? 0) + b.plating };
      this.buff = null;
    }
    return new Battle(this.deck, ace, stop.encounter, { seed: Math.floor(this.rand() * 2 ** 31), aceHull: this.aceHull });
  }

  /** The Salvage a fight at this stop pays. */
  payoutFor(stop: FightStop): number {
    const band = this.bandIndex(stop.band);
    return payout(stop.cradle ? 'cradle' : stop.boss ? 'boss' : stop.elite ? 'elite' : stop.rescue ? 'skirmish' : 'fight', band);
  }

  /**
   * Records a finished fight. Hull is not repaired between fights: every mech keeps what it ended with. A wingmate
   * destroyed for the first time is Wrecked (half Hull ceiling); destroyed while Wrecked, the mech is lost for the climb
   * and its pilot goes to the bench. Beating a band boss repairs the whole squad. A won fight pays Salvage; an elite
   * fight then lays out a reward to pick from, and a rescue's skirmish frees the pilot.
   */
  finishBattle(battle: Battle): void {
    if (battle.state.result === 'ongoing') return;
    if (battle.state.result === 'lost') {
      this.status = 'lost';
      return;
    }
    const report = emptyReport();
    const field = battle.allUnits('player');
    const ace = field.find((u) => u.def.ace);
    const piles = [...battle.state.deck, ...battle.state.hand, ...battle.state.discard].filter((c): c is UnitCard => c.kind === 'unit');
    if (ace) this.aceHull = Math.max(1, Math.min(this.ace.hull, ace.hull));
    for (let i = this.deck.length - 1; i >= 0; i--) {
      const card = this.deck[i];
      if (card.kind !== 'unit') continue;
      if (battle.lostWingmates.includes(card.unit.id)) {
        if (card.wrecked) {
          this.deck.splice(i, 1);
          report.lost.unshift(card.unit.name);
          const pilot = this.pilotOf(card.unit);
          if (pilot) {
            this.bench.push(pilot);
            report.benched.unshift(pilot.name);
          }
        } else {
          card.wrecked = true;
          card.hullNow = cardMaxHull(card);
          report.wrecked.unshift(card.unit.name);
        }
        continue;
      }
      const unit = field.find((u) => u.def.id === card.unit.id);
      // On the board at the end, or withdrawn earlier with its Hull written on the fight's copy of the card.
      const hull = unit?.hull ?? piles.find((c) => c.unit.id === card.unit.id && c.hullNow !== undefined)?.hullNow;
      if (hull !== undefined) card.hullNow = Math.max(1, Math.min(cardMaxHull(card), hull));
    }
    const stop = this.current();
    if (stop?.kind === 'fight') {
      if (stop.boss) {
        this.repairAll();
        report.repaired = true;
      }
      report.salvage = this.payoutFor(stop);
      this.salvage += report.salvage;
    }
    this.lastReport = report;
    if (stop?.kind === 'fight' && stop.elite) {
      this.visit = { type: 'reward', offers: this.eliteOffers() };
      return;
    }
    if (stop?.kind === 'fight' && stop.rescue && this.visit?.type === 'rescue' && this.visit.card) this.deck.push(this.visit.card);
    this.advance();
  }

  /** The three picks after an elite fight: two tuned-up house cards and a tuned-up wingmate. */
  private eliteOffers(): CardDef[] {
    const house = this.content.housePool.filter((c) => c.kind !== 'ordnance' && c.kind !== 'unit');
    const owned = this.ownedUnits();
    const wingmates = this.content.recruits.filter((c) => !owned.has(c.unit.id));
    const picks: CardDef[] = shuffle([...house], this.rand).slice(0, wingmates.length ? 2 : 3);
    if (wingmates.length) picks.push(shuffle([...wingmates], this.rand)[0]);
    while (picks.length < 3) picks.push(this.content.ordnance[picks.length % this.content.ordnance.length]);
    return picks.map((c) => upgradeCard(cloneCard(c)) ?? cloneCard(c));
  }

  /** Takes one of the elite reward's picks (or none, when `index` is -1). */
  takeReward(index: number): boolean {
    if (this.visit?.type !== 'reward') return false;
    if (index >= 0) {
      const card = this.visit.offers[index];
      if (!card) return false;
      this.addCard(card);
    }
    this.advance();
    return true;
  }

  /** The pilot seated in a mech, as printed (not as the frame clamped their bonus). */
  pilotOf(unit: UnitDef): PilotDef | undefined {
    if (!unit.pilot || !unit.skill) return undefined;
    const printed = this.content.pilots?.find((p) => p.name === unit.pilot);
    return structuredClone(printed ?? { id: unit.pilot.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: unit.pilot, bonus: unit.bonus ?? {}, skill: unit.skill });
  }

  // ---- repair and the bench ----

  /** Full Hull for everyone, and nobody is Wrecked any more. */
  repairAll(): void {
    this.aceHull = this.ace.hull;
    for (const card of this.deck) {
      if (card.kind !== 'unit') continue;
      delete card.wrecked;
      delete card.hullNow;
    }
  }

  /** Whether anything in the squad is below full Hull or Wrecked. */
  needsRepair(): boolean {
    return this.aceHull < this.ace.hull || this.deck.some((c) => c.kind === 'unit' && (c.wrecked === true || cardHull(c) < c.unit.hull));
  }

  /** A stop's repair, taken instead of its reward: the same full repair a band boss gives. */
  fieldRepair(): boolean {
    if (!this.needsRepair()) return false;
    this.repairAll();
    return true;
  }

  /**
   * Seats a benched pilot in a wingmate's mech. The pilot who was in it goes to the bench. The frame keeps its mods,
   * its damage and its Wrecked state; only the pilot's bonus and skill change.
   */
  reseat(benchIndex: number, deckIndex: number): boolean {
    const pilot = this.bench[benchIndex];
    const card = this.deck[deckIndex];
    if (!pilot || card?.kind !== 'unit') return false;
    const out = this.pilotOf(card.unit);
    const b = card.unit.bonus ?? {};
    const frame: UnitDef = { ...card.unit, hull: card.unit.hull - (b.hull ?? 0), power: card.unit.power - (b.power ?? 0), cycle: card.unit.cycle - (b.cycle ?? 0), heatCap: card.unit.heatCap - (b.heatCap ?? 0) };
    const had = cardHull(card);
    card.unit = seatPilot(frame, pilot);
    card.hullNow = Math.max(1, Math.min(cardMaxHull(card), had));
    this.bench.splice(benchIndex, 1);
    if (out) this.bench.push(out);
    return true;
  }

  // ---- picks at the stops ----

  /** Up to three things to pick from at a node. A workshop has none: it scraps a card. */
  makeOffers(kind: NodeKind): Offer[] {
    const pick = <T>(pool: T[]): T[] => shuffle([...pool], this.rand).slice(0, 3);
    if (kind === 'holdfast') {
      const owned = this.ownedUnits();
      return pick(this.content.recruits.filter((c) => !owned.has(c.unit.id))).map((card) => ({ type: 'card', card }));
    }
    if (kind === 'salvage') {
      const mods: Offer[] = pick(this.content.mods).slice(0, 2).map((mod) => ({ type: 'mod', mod }));
      const cards: Offer[] = pick([...this.content.ordnance, ...this.content.housePool]).slice(0, 1).map((card) => ({ type: 'card', card }));
      return [...mods, ...cards];
    }
    return [];
  }

  /** What the Holdfast or the wreck has laid out, as picks. */
  offers(): Offer[] {
    const v = this.visit;
    if (v?.type === 'holdfast') return v.offers.map((card) => ({ type: 'card', card }));
    if (v?.type === 'salvage') return [...v.mods.map((id) => ({ type: 'mod' as const, mod: this.content.mods.find((m) => m.id === id)! })), ...v.cards.map((card) => ({ type: 'card' as const, card }))];
    return [];
  }

  /** Takes a card offered at the Holdfast or the wreck, and leaves. */
  takeOffer(card: CardDef): boolean {
    if (!this.offers().some((o) => o.type === 'card' && o.card === card)) return false;
    this.addCard(card);
    this.advance();
    return true;
  }

  /** Takes a mod offered at the wreck, bolts it on a mech, and leaves. */
  takeMod(mod: Mod, target: 'ace' | number): boolean {
    if (!this.offers().some((o) => o.type === 'mod' && o.mod.id === mod.id)) return false;
    if (!this.applyMod(mod, target)) return false;
    this.advance();
    return true;
  }

  addCard(card: CardDef): void {
    this.deck.push(cloneCard(card));
  }

  /** Bolts a mod onto the ace or onto the wingmate card at a deck index. */
  applyMod(mod: Mod, target: 'ace' | number): boolean {
    const card = target === 'ace' ? undefined : this.deck[target];
    const unit = target === 'ace' ? this.ace : card?.kind === 'unit' ? card.unit : undefined;
    if (!unit) return false;
    const before = unit.hull;
    mod.apply(unit);
    // Extra Hull arrives as Hull, not as damage to be repaired.
    const gained = unit.hull - before;
    if (target === 'ace') this.aceHull = Math.max(1, Math.min(unit.hull, this.aceHull + gained));
    else if (card?.kind === 'unit' && card.hullNow !== undefined) card.hullNow = Math.max(1, Math.min(cardMaxHull(card), card.hullNow + gained));
    unit.mods = [...(unit.mods ?? []), mod.name];
    return true;
  }

  removeCard(index: number): boolean {
    if (index < 0 || index >= this.deck.length) return false;
    this.deck.splice(index, 1);
    return true;
  }

  /** Tunes up the card at a deck index (see `upgradeCard`). Does not leave the stop. */
  upgradeAt(index: number): boolean {
    const card = this.deck[index];
    const up = card ? upgradeCard(card) : null;
    if (!up) return false;
    this.deck[index] = up;
    return true;
  }

  /** The Workshop's scrap, the tune-up bay's choice of scrap or upgrade: leaves the stop afterwards. */
  workshopScrap(index: number): boolean {
    if (this.visit?.type !== 'workshop' && this.visit?.type !== 'tuneup') return false;
    if (!this.removeCard(index)) return false;
    this.advance();
    return true;
  }

  /** The tune-up bay's other choice: upgrade a card, and leave. */
  tuneUp(index: number): boolean {
    if (this.visit?.type !== 'tuneup' || !this.upgradeAt(index)) return false;
    this.advance();
    return true;
  }

  /** A stop's field repair instead of its reward, and leaves. */
  repairAndLeave(): boolean {
    if (!this.fieldRepair()) return false;
    this.advance();
    return true;
  }

  // ---- the Trader ----

  private makeStock(): ShopCard[] {
    const owned = this.ownedUnits();
    const pool: CardDef[] = [...this.content.ordnance, ...this.content.housePool.filter((c) => c.kind !== 'unit')];
    const wing = this.content.recruits.filter((c) => !owned.has(c.unit.id));
    const picks = shuffle([...pool], this.rand).slice(0, 3);
    // One stall in three sells a wingmate in place of the last card.
    if (wing.length && this.rand() < 0.34) picks[2] = shuffle([...wing], this.rand)[0];
    return picks.map((card) => ({ card: cloneCard(card), price: cardPrice(card), sold: false }));
  }

  /** The price of removing a card from the deck, now. */
  removalPrice(): number {
    return removalPrice(this.removals);
  }

  private shop(): Extract<Visit, { type: 'trader' }> | null {
    return this.visit?.type === 'trader' ? this.visit : null;
  }

  /** Why a purchase cannot be made, or null. `what` is `card:<n>`, `repair-mech`, `repair-ace` or `remove`. */
  shopWhyNot(what: string): string | null {
    const shop = this.shop();
    if (!shop) return 'No trader here.';
    if (what.startsWith('card:')) {
      const item = shop.stock[Number(what.slice(5))];
      if (!item) return 'No such card.';
      if (item.sold) return 'Sold.';
      return this.salvage < item.price ? `Costs ${item.price} Salvage; you have ${this.salvage}.` : null;
    }
    if (what === 'repair-mech') {
      if (shop.bought.includes(what)) return 'Already done at this stall.';
      if (!this.needsRepair()) return 'Nothing in the squad needs repair.';
      return this.salvage < REPAIR_MECH_PRICE ? `Costs ${REPAIR_MECH_PRICE} Salvage; you have ${this.salvage}.` : null;
    }
    if (what === 'repair-ace') {
      if (shop.bought.includes(what)) return 'Already done at this stall.';
      if (this.aceHull >= this.ace.hull) return `${this.ace.name} is at full Hull.`;
      return this.salvage < REPAIR_ACE_PRICE ? `Costs ${REPAIR_ACE_PRICE} Salvage; you have ${this.salvage}.` : null;
    }
    if (what === 'remove') {
      if (this.deck.length <= 1) return 'The deck is as thin as it goes.';
      return this.salvage < this.removalPrice() ? `Costs ${this.removalPrice()} Salvage; you have ${this.salvage}.` : null;
    }
    return 'No such item.';
  }

  buyCard(i: number): boolean {
    if (this.shopWhyNot(`card:${i}`) !== null) return false;
    const item = this.shop()!.stock[i];
    this.salvage -= item.price;
    item.sold = true;
    this.addCard(item.card);
    return true;
  }

  /** Full repair of one mech: the ace (`'ace'`) or the wingmate at a deck index. */
  buyRepairMech(target: 'ace' | number): boolean {
    if (this.shopWhyNot('repair-mech') !== null) return false;
    if (target === 'ace') {
      if (this.aceHull >= this.ace.hull) return false;
      this.aceHull = this.ace.hull;
    } else {
      const card = this.deck[target];
      if (card?.kind !== 'unit' || (!card.wrecked && cardHull(card) >= card.unit.hull)) return false;
      delete card.wrecked;
      delete card.hullNow;
    }
    this.salvage -= REPAIR_MECH_PRICE;
    this.shop()!.bought.push('repair-mech');
    return true;
  }

  buyRepairAce(): boolean {
    if (this.shopWhyNot('repair-ace') !== null) return false;
    this.aceHull = Math.min(this.ace.hull, this.aceHull + REPAIR_ACE_HULL);
    this.salvage -= REPAIR_ACE_PRICE;
    this.shop()!.bought.push('repair-ace');
    return true;
  }

  buyRemoval(index: number): boolean {
    if (this.shopWhyNot('remove') !== null || !this.deck[index]) return false;
    this.salvage -= this.removalPrice();
    this.removals += 1;
    this.removeCard(index);
    return true;
  }

  /** Walks away from the stall, the bay, the pick or the wreck with nothing more. */
  leave(): boolean {
    if (this.phase !== 'node' || this.status !== 'active') return false;
    if (this.visit?.type === 'rescue' && this.visit.fighting) return false;
    if (this.visit?.type === 'event' && (this.visit.pending.length > 0 || this.visit.result === null)) return false;
    if (this.visit?.type === 'reward') return false;
    const stop = this.here();
    if (stop.kind === 'fight') return false;
    this.advance();
    return true;
  }

  // ---- rescue ----

  /** Pays to buy the stranded pilot out of trouble: they join at half Hull. */
  rescuePay(): boolean {
    const v = this.visit;
    if (v?.type !== 'rescue' || !v.card || v.fighting || this.salvage < RESCUE_PRICE) return false;
    this.salvage -= RESCUE_PRICE;
    this.deck.push(v.card);
    this.advance();
    return true;
  }

  /** Why a rescue option is off, or null. */
  rescueWhyNot(what: 'pay' | 'fight'): string | null {
    const v = this.visit;
    if (v?.type !== 'rescue') return 'No rescue here.';
    if (!v.card) return 'Nobody is stranded here any more.';
    if (what === 'pay' && this.salvage < RESCUE_PRICE) return `Costs ${RESCUE_PRICE} Salvage; you have ${this.salvage}.`;
    return null;
  }

  /** Chooses to fight the skirmish: the stop becomes a fight to launch. */
  rescueFight(): boolean {
    const v = this.visit;
    if (v?.type !== 'rescue' || !v.card || v.fighting) return false;
    v.fighting = true;
    return true;
  }

  // ---- story events ----

  eventDef(): EventDef | undefined {
    const v = this.visit;
    return v?.type === 'event' ? this.content.events.find((e) => e.id === v.eventId) : undefined;
  }

  private needMet(n: Need): boolean {
    switch (n.t) {
      case 'salvage': return this.salvage >= n.n;
      case 'wrecked': return this.deck.some((c) => c.kind === 'unit' && c.wrecked === true);
      case 'cards': return this.deck.length >= n.n;
      case 'hurt': return this.needsRepair();
      case 'upgradable': return this.deck.some(canUpgrade);
    }
  }

  /** Why an event choice is off, or null. Costs in Salvage are checked for every outcome, so no outcome can take more than you hold. */
  choiceWhyNot(choice: EventChoice): string | null {
    const needs: Need[] = [...(choice.needs ?? [])];
    const fx = [...(choice.sure ?? []), ...(choice.gamble?.win ?? []), ...(choice.gamble?.lose ?? [])];
    const cost = Math.max(0, ...fx.map((f) => (f.t === 'salvage' && f.n < 0 ? -f.n : 0)));
    if (cost > 0) needs.push({ t: 'salvage', n: cost });
    if (fx.some((f) => f.t === 'lose')) needs.push({ t: 'cards', n: 2 });
    if (fx.some((f) => f.t === 'unwreck')) needs.push({ t: 'wrecked' });
    if (fx.some((f) => f.t === 'upgrade')) needs.push({ t: 'upgradable' });
    const bad = needs.find((n) => !this.needMet(n));
    return bad ? needText(bad) + (bad.t === 'salvage' ? `; you have ${this.salvage}` : '') : null;
  }

  /** Takes a choice at an event. Returns the story's line for what happened, or null if it cannot be taken. */
  eventChoose(index: number): string | null {
    const v = this.visit;
    const def = this.eventDef();
    const choice = def?.choices[index];
    if (v?.type !== 'event' || !choice || v.result !== null || this.choiceWhyNot(choice) !== null) return null;
    let text = choice.done ?? '';
    let fx: Fx[] = choice.sure ?? [];
    if (choice.gamble) {
      const g = choice.gamble;
      const win = this.rand() * g.odds[1] < g.odds[0];
      fx = win ? g.win : g.lose;
      text = win ? g.winText : g.loseText;
    }
    for (const f of fx) this.applyFx(f, v);
    v.choice = index;
    v.result = text;
    v.outcome = fx;
    return text;
  }

  private wingmates(): { card: UnitCard; index: number }[] {
    return this.deck.flatMap((card, index) => (card.kind === 'unit' ? [{ card, index }] : []));
  }

  private applyFx(f: Fx, v: Extract<Visit, { type: 'event' }>): void {
    switch (f.t) {
      case 'hull': {
        const hurtAce = (): void => void (this.aceHull = Math.max(1, Math.min(this.ace.hull, this.aceHull + f.n)));
        const hurtCard = (c: UnitCard): void => void (c.hullNow = Math.max(1, Math.min(cardMaxHull(c), cardHull(c) + f.n)));
        if (f.who === 'ace') hurtAce();
        else if (f.who === 'squad') {
          hurtAce();
          for (const { card } of this.wingmates()) hurtCard(card);
        } else {
          const w = this.wingmates();
          if (w.length) hurtCard(w[Math.floor(this.rand() * w.length)].card);
          else hurtAce();
        }
        break;
      }
      case 'salvage':
        this.salvage = Math.max(0, this.salvage + f.n);
        break;
      case 'card': {
        const pool = f.pool === 'ordnance' ? this.content.ordnance : this.content.housePool.filter((c) => c.kind !== 'ordnance' && c.kind !== 'unit');
        const list = pool.length ? pool : this.content.ordnance;
        this.addCard(list[Math.floor(this.rand() * list.length)]);
        break;
      }
      case 'mod':
        v.pending.push({ t: 'mod', id: this.content.mods[Math.floor(this.rand() * this.content.mods.length)].id });
        break;
      case 'lose':
        if (f.how === 'pick') v.pending.push({ t: 'lose' });
        else this.removeCard(Math.floor(this.rand() * this.deck.length));
        break;
      case 'unwreck':
        for (const { card } of this.wingmates()) {
          if (!card.wrecked) continue;
          delete card.wrecked;
          delete card.hullNow;
        }
        break;
      case 'buff': {
        const b = this.buff ?? { power: 0, plating: 0, cycle: 0 };
        b[f.stat] += f.n;
        this.buff = b;
        break;
      }
      case 'upgrade':
        if (f.how === 'pick') v.pending.push({ t: 'upgrade' });
        else {
          const ok = this.deck.map((c, i) => ({ c, i })).filter(({ c }) => canUpgrade(c));
          if (ok.length) this.upgradeAt(ok[Math.floor(this.rand() * ok.length)].i);
        }
        break;
    }
  }

  /** Settles the first pending choice of an event: a card to lose or to tune up (by deck index), or a mod's target. */
  eventPick(target: 'ace' | number): boolean {
    const v = this.visit;
    if (v?.type !== 'event' || v.pending.length === 0) return false;
    const p = v.pending[0];
    let ok = false;
    if (p.t === 'lose') ok = typeof target === 'number' && this.removeCard(target);
    else if (p.t === 'upgrade') ok = typeof target === 'number' && this.upgradeAt(target);
    else {
      const mod = this.content.mods.find((m) => m.id === p.id);
      ok = !!mod && this.applyMod(mod, target);
    }
    if (ok) v.pending.shift();
    return ok;
  }

  /** The event is over. */
  eventDone(): boolean {
    const v = this.visit;
    if (v?.type !== 'event' || v.result === null || v.pending.length > 0) return false;
    this.advance();
    return true;
  }

  /** The Mod a pending event pick holds. */
  modById(id: string): Mod | undefined {
    return this.content.mods.find((m) => m.id === id);
  }
}
