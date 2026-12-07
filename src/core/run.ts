import { Battle } from './battle';
import { nextRand, shuffle } from './rng';
import { CardDef, Encounter, UnitCard, UnitDef } from './types';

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
}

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
  deck: CardDef[];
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
  index = 0;
  status: RunStatus = 'active';
  private rngState: { rng: number };

  /** Pass `saved` (see `Run.fromJSON`) to resume instead of starting fresh. */
  constructor(private content: RunContent, seed = 1, saved?: RunSnapshot) {
    this.rngState = { rng: seed >>> 0 };
    if (saved) {
      const copy = structuredClone(saved);
      this.ace = copy.ace;
      this.deck = copy.deck;
      this.stops = copy.stops;
      this.index = copy.index;
      this.status = copy.status;
      this.rngState.rng = copy.rng;
      return;
    }
    this.ace = cloneUnit(content.ace);
    this.deck = content.deck.map(cloneCard);
    this.stops = content.stops.map((stop) =>
      stop.kind === 'choice' ? { ...stop, options: shuffle([...NODE_KINDS], this.rand).slice(0, 2) } : stop,
    );
  }

  private rand = (): number => nextRand(this.rngState);

  /** The run as plain JSON. Content (and its mod functions) is not included. */
  toJSON(): RunSnapshot {
    return structuredClone({ ace: this.ace, deck: this.deck, stops: this.stops, index: this.index, status: this.status, rng: this.rngState.rng });
  }

  /** Rebuilds a run from `toJSON` data. Throws if the data is damaged. */
  static fromJSON(content: RunContent, data: RunSnapshot): Run {
    const d = data as Partial<RunSnapshot> | null;
    const ok =
      typeof d === 'object' && d !== null && typeof d.ace === 'object' && d.ace !== null && Array.isArray(d.deck) && Array.isArray(d.stops) &&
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
    return new Battle(this.deck, this.ace, stop.encounter, { seed: Math.floor(this.rand() * 2 ** 31) });
  }

  /** Records a finished fight: injuries carry over and the run moves on or ends. */
  finishBattle(battle: Battle): void {
    if (battle.state.result === 'ongoing') return;
    if (battle.state.result === 'lost') {
      this.status = 'lost';
      return;
    }
    for (const card of this.deck) {
      if (card.kind === 'unit') card.injured = battle.lostWingmates.includes(card.unit.id);
    }
    this.advance();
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
    mod.apply(unit);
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
