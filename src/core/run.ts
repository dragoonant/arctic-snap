import { Battle } from './battle';
import { nextRand, shuffle } from './rng';
import { seatPilot } from './pilot';
import { CardDef, Encounter, PilotDef, UnitCard, UnitDef, wreckedHull } from './types';

export type NodeKind = 'holdfast' | 'salvage' | 'workshop';

export type Stop =
  | { kind: 'fight'; encounter: Encounter; boss?: boolean; cradle?: boolean; band?: string }
  | { kind: 'choice'; options: NodeKind[]; band?: string };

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
  stops: Stop[];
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

const NODE_KINDS: NodeKind[] = ['holdfast', 'salvage', 'workshop'];

// No undefined values: they would not survive a JSON round trip.
const cloneUnit = (u: UnitDef): UnitDef => {
  const copy: UnitDef = { ...u, mods: [...(u.mods ?? [])] };
  if (u.keywords) copy.keywords = { ...u.keywords };
  else delete copy.keywords;
  if (u.bonus) copy.bonus = { ...u.bonus };
  if (u.skill) copy.skill = structuredClone(u.skill);
  return copy;
};
const cloneCard = (c: CardDef): CardDef => (c.kind === 'unit' ? { ...c, unit: cloneUnit(c.unit) } : { ...c });

/** Everything about a run that is not content: plain JSON, RNG state included. */
export interface RunSnapshot {
  ace: UnitDef;
  aceHull: number;
  deck: CardDef[];
  bench: PilotDef[];
  stops: Stop[];
  index: number;
  status: RunStatus;
  rng: number;
}

/** One climb: the squad, the deck, and progress along the stops. */
export class Run {
  readonly ace: UnitDef;
  readonly deck: CardDef[];
  readonly stops: Stop[];
  /** The ace's Hull between fights. */
  aceHull: number;
  /** Pilots whose mech was lost, waiting for a seat. */
  bench: PilotDef[] = [];
  /** What the last finished fight cost: names for the debrief. */
  lastReport: { wrecked: string[]; lost: string[]; benched: string[]; repaired: boolean } = { wrecked: [], lost: [], benched: [], repaired: false };
  index = 0;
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
      this.status = copy.status;
      this.rngState.rng = copy.rng;
      return;
    }
    this.ace = cloneUnit(content.ace);
    this.aceHull = this.ace.hull;
    this.deck = content.deck.map(cloneCard);
    this.stops = content.stops.map((stop) =>
      stop.kind === 'choice' ? { ...stop, options: shuffle([...NODE_KINDS], this.rand).slice(0, 2) } : stop,
    );
  }

  private rand = (): number => nextRand(this.rngState);

  /** The run as plain JSON. Content (and its mod functions) is not included. */
  toJSON(): RunSnapshot {
    return structuredClone({ ace: this.ace, aceHull: this.aceHull, bench: this.bench, deck: this.deck, stops: this.stops, index: this.index, status: this.status, rng: this.rngState.rng });
  }

  /** Rebuilds a run from `toJSON` data. Throws if the data is damaged. */
  static fromJSON(content: RunContent, data: RunSnapshot): Run {
    const d = data as Partial<RunSnapshot> | null;
    const ok =
      typeof d === 'object' && d !== null && typeof d.ace === 'object' && d.ace !== null && Number.isInteger(d.aceHull) && d.aceHull! > 0 && Array.isArray(d.bench) && Array.isArray(d.deck) && Array.isArray(d.stops) &&
      d.stops.length > 0 && Number.isInteger(d.index) && typeof d.rng === 'number' && ['active', 'won', 'lost'].includes(d.status as string);
    if (!ok) throw new Error('The saved climb is damaged.');
    return new Run(content, 1, data);
  }

  current(): Stop | undefined {
    return this.status === 'active' ? this.stops[this.index] : undefined;
  }

  startBattle(): Battle {
    const stop = this.current();
    if (!stop || stop.kind !== 'fight') throw new Error('The current stop is not a fight.');
    return new Battle(this.deck, this.ace, stop.encounter, { seed: Math.floor(this.rand() * 2 ** 31), aceHull: this.aceHull });
  }

  /**
   * Records a finished fight. Hull is not repaired between fights: every mech keeps what it ended with. A wingmate
   * destroyed for the first time is Wrecked (half Hull ceiling); destroyed while Wrecked, the mech is lost for the climb
   * and its pilot goes to the bench. Beating a band boss repairs the whole squad.
   */
  finishBattle(battle: Battle): void {
    if (battle.state.result === 'ongoing') return;
    if (battle.state.result === 'lost') {
      this.status = 'lost';
      return;
    }
    const report: Run['lastReport'] = { wrecked: [], lost: [], benched: [], repaired: false };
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
    if (stop?.kind === 'fight' && stop.boss) {
      this.repairAll();
      report.repaired = true;
    }
    this.lastReport = report;
    this.advance();
  }

  /** The pilot seated in a mech, as printed (not as the frame clamped their bonus). */
  pilotOf(unit: UnitDef): PilotDef | undefined {
    if (!unit.pilot || !unit.skill) return undefined;
    const printed = this.content.pilots?.find((p) => p.name === unit.pilot);
    return structuredClone(printed ?? { id: unit.pilot.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: unit.pilot, bonus: unit.bonus ?? {}, skill: unit.skill });
  }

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

  /** Up to three things to pick from at a node. A workshop has none: it scraps a card. */
  makeOffers(kind: NodeKind): Offer[] {
    const pick = <T>(pool: T[]): T[] => shuffle([...pool], this.rand).slice(0, 3);
    if (kind === 'holdfast') {
      const owned = new Set(this.deck.flatMap((c) => (c.kind === 'unit' ? [c.unit.id] : [])));
      return pick(this.content.recruits.filter((c) => !owned.has(c.unit.id))).map((card) => ({ type: 'card', card }));
    }
    if (kind === 'salvage') {
      const mods: Offer[] = pick(this.content.mods).slice(0, 2).map((mod) => ({ type: 'mod', mod }));
      const cards: Offer[] = pick([...this.content.ordnance, ...this.content.housePool]).slice(0, 1).map((card) => ({ type: 'card', card }));
      return [...mods, ...cards];
    }
    return [];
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

  advance(): void {
    if (this.status !== 'active') return;
    this.index += 1;
    if (this.index >= this.stops.length) this.status = 'won';
  }
}
