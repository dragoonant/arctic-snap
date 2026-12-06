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

export const LANES = 2;
export const SLOTS = 3;
export const HAND_SIZE = 5;
