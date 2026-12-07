export type Side = 'player' | 'enemy';

export interface Keywords {
  /** Ignores hits that deal less than this much damage. */
  plating?: number;
  /** Deals this much damage back to any unit that attacks it. */
  retaliate?: number;
  /** Attacks hit every enemy in the lane. */
  barrage?: boolean;
  /** Attacks hit the rearmost enemy in the lane. */
  snipe?: boolean;
  /** Attacks hit the front enemy of both lanes. */
  sweep?: boolean;
  /** A unit that attacks this one for less than its current Power takes this much damage. */
  riposte?: number;
  /** Overheating vents onto every opposing unit instead of onto neighbours. */
  purge?: boolean;
  /** Gains this much Power each time it survives damage. */
  grit?: number;
  /** Player units only: adds this many Scrap cards to the hand when it attacks. */
  scrapper?: number;
  /** When an opposing unit is destroyed: gains this much Power and repairs 3. */
  absorb?: number;
  /** The first time it would be destroyed with no Heat, it returns at half Hull. */
  secondWind?: boolean;
  /** Launches a Drone each time it acts, up to the Drone limit. */
  hangar?: boolean;
  /** Has this much extra Power for each Drone on its side. */
  harmony?: number;
  /** Repairs every other ally by this much each time it acts. */
  mender?: number;
  /** While a Drone is on its side, the Drone takes its damage instead. */
  choirShield?: boolean;
  /** Attacks this many times each action. */
  multi?: number;
  /** When destroyed, splits into two halves. */
  split?: boolean;
  /** Deals this much damage back to attackers, except while its Cycle timer is 2 or less. */
  ward?: number;
  /** Units sharing a tether name revive each other at the end of the turn unless all fall together. */
  tether?: string;
  /** Gains 1 Heat each time it is hit. */
  furnace?: boolean;
}

export interface UnitDef {
  id: string;
  name: string;
  pilot?: string;
  hull: number;
  power: number;
  cycle: number;
  heatCap: number;
  heatPerAttack: number;
  keywords?: Keywords;
  ace?: boolean;
  boss?: boolean;
  color: number;
  /** Names of mods bolted onto this frame. */
  mods?: string[];
}

export interface Effect {
  damage?: number;
  heat?: number;
  coolant?: boolean;
  repair?: number;
  jam?: number;
  overclock?: number;
  lockOn?: boolean;
  corrode?: number;
  /** Adds this many Scrap cards to the hand. */
  gainScrap?: number;
  /** Uses up every Scrap card in hand and deals this much damage for each. */
  scrapDamage?: number;
  /** Reduces every ally Cycle timer by this much. */
  overclockAllies?: number;
}

export type TargetRule = 'enemy' | 'ally' | 'any';

export interface UnitCard {
  kind: 'unit';
  id: string;
  name: string;
  text: string;
  unit: UnitDef;
  /** Destroyed last fight: deploys at half Hull. */
  injured?: boolean;
}

export interface OrdnanceCard {
  kind: 'ordnance';
  id: string;
  name: string;
  text: string;
  target: TargetRule;
  effect: Effect;
  /** Playing it does not use the turn. */
  free?: boolean;
  /** Removed from the fight once played. */
  exhaust?: boolean;
}

export type CardDef = UnitCard | OrdnanceCard;

export interface Unit {
  uid: number;
  def: UnitDef;
  side: Side;
  hull: number;
  timer: number;
  heat: number;
  lockOn: boolean;
  corrode: number;
  /** Power gained during the fight. */
  bonusPower: number;
  /** Second Wind already used. */
  spent?: boolean;
}

/** Each side has two lanes; index 0 of a lane is the front slot. */
export type Lanes = Record<Side, Unit[][]>;

export interface Wave {
  units: UnitDef[];
  /** Turns after the previous wave before this one arrives. */
  delay: number;
}

export interface Encounter {
  name: string;
  /** Line shown when the fight starts. */
  intro?: string;
  /** Headline shown when the fight is won. */
  victory?: string;
  waves: Wave[];
}

export type BattleResult = 'ongoing' | 'won' | 'lost';

/** A tethered unit that fell this turn, waiting to see if a partner survives. */
export interface FallenUnit {
  def: UnitDef;
  side: Side;
  lane: number;
}

/** Plain JSON only: survives JSON.stringify and JSON.parse unchanged. */
export interface BattleState {
  lanes: Lanes;
  deck: CardDef[];
  hand: CardDef[];
  discard: CardDef[];
  resupply: number;
  resupplyMax: number;
  turn: number;
  pending: UnitDef[];
  waves: Wave[];
  waveTimer: number;
  result: BattleResult;
  /** Integer RNG state (mulberry32). */
  rng: number;
  nextUid: number;
  fallen: FallenUnit[];
  /** Ids of player wingmates destroyed in this fight. */
  lostWingmates: string[];
}

export interface BattleEvent {
  kind: 'info' | 'deploy' | 'attack' | 'damage' | 'blocked' | 'heat' | 'overheat' | 'status' | 'destroyed' | 'wave';
  text: string;
  uids: number[];
  /** Short text to float over the involved units. */
  float?: string;
  /** Board as it looked when the event happened. */
  snapshot: Lanes;
}

export interface Target {
  uid?: number;
  lane?: number;
  slot?: number;
}

export type Action =
  | { type: 'play'; hand: number; target: Target }
  | { type: 'move'; uid: number; lane: number; slot: number }
  | { type: 'resupply' }
  | { type: 'pass' };

export const LANES = 2;
export const SLOTS = 3;
export const HAND_SIZE = 5;
export const HAND_MAX = 8;
