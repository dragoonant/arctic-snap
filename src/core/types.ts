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

/** Stat changes a seated pilot gives their mech. */
export interface PilotBonus {
  hull?: number;
  power?: number;
  /** Negative makes the mech act sooner. */
  cycle?: number;
  heatCap?: number;
}

export type SkillTarget = 'none' | 'enemy' | 'ally' | 'slot';

/** What a pilot skill does. `none` skills act on the unit itself; `ally` and `enemy` skills act on the target. */
export interface SkillEffect extends Effect {
  /** Plating of this much on the unit (or ally target) until it next acts. */
  guard?: number;
  /** Every Drone on the user's side attacks now. */
  droneStrike?: boolean;
  /** Slot target: moves the user there (swapping if occupied) and drops its Cycle timer by this much (not below 1). */
  reseat?: number;
  /** The user's next attack ignores Plating, Ward and Riposte. */
  aim?: boolean;
  /** The user loses all Heat and deals that much damage to the front enemy in its lane. */
  vent?: boolean;
  /** The user attacks now. */
  strike?: boolean;
  /** Launches a Drone (up to the Drone limit). */
  launch?: boolean;
  /** Repairs every ally by this much. */
  repairAllies?: number;
  /** Deals this much damage to the front enemy of both lanes. */
  sweepDamage?: number;
}

export interface SkillDef {
  id: string;
  name: string;
  text: string;
  /** End-of-turns before it can be used again. */
  cooldown: number;
  target: SkillTarget;
  effect: SkillEffect;
}

export interface PilotDef {
  id: string;
  name: string;
  bonus: PilotBonus;
  skill: SkillDef;
}

export interface UnitDef {
  id: string;
  name: string;
  pilot?: string;
  /** Hull, Power, Cycle and Heat cap are frame plus `bonus`. */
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
  /** What the seated pilot adds; already counted in the numbers above. */
  bonus?: PilotBonus;
  /** The seated pilot's skill. */
  skill?: SkillDef;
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
  /** Uses up Scrap cards from the hand (up to `scrapMax`, or all of them) and deals this much damage for each. */
  scrapDamage?: number;
  /** The most Scrap a `scrapDamage` card will use up. */
  scrapMax?: number;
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
  /** Hull it carries between fights. Absent means full. */
  hullNow?: number;
  /** Destroyed once already: its Hull ceiling is halved, and destroyed again it is lost for the climb. */
  wrecked?: boolean;
  /** Tuned up at a bay: see `upgradeCard`. A card is upgraded once. */
  upgraded?: boolean;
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
  /** Tuned up at a bay: see `upgradeCard`. */
  upgraded?: boolean;
}

/** What a Rig does while bolted onto a mech. */
export interface RigEffect {
  plating?: number;
  power?: number;
  /** Hull now and to the mech's maximum. */
  hull?: number;
  retaliate?: number;
  /** Adds a Scrap to the hand each time the mech attacks, while the hand holds fewer than 3. */
  scrapOnAttack?: boolean;
  /** After the mech attacks, the rearmost enemy in its lane is pulled to the front. */
  pullOnAttack?: boolean;
}

/** Rustwrights: bolted onto one of your mechs for the rest of the fight. */
export interface RigCard {
  kind: 'rig';
  id: string;
  name: string;
  text: string;
  rig: RigEffect;
  upgraded?: boolean;
}

/** What a Hymn does while it is sung. */
export interface HymnEffect {
  /** At the end of each turn, every ally is repaired by this much. */
  mend?: number;
  /** Your mechs have this much extra Power. */
  power?: number;
  /** Enemy Cycle timers do not tick. */
  hush?: boolean;
  /** Drones have this much extra Power. */
  dronePower?: number;
  /** Drones have this much extra Hull. */
  droneHull?: number;
  /** When an ally is destroyed, the unit that destroyed it takes this much damage. */
  requiem?: number;
}

/** The Choir: played to the whole board and lasts a few turns. */
export interface HymnCard {
  kind: 'hymn';
  id: string;
  name: string;
  text: string;
  turns: number;
  hymn: HymnEffect;
  /** Removed from the fight once played. */
  exhaust?: boolean;
  upgraded?: boolean;
}

/** How a Stance changes the mech that holds it. */
export interface StanceEffect {
  power?: number;
  plating?: number;
  /** Extra damage taken from every hit. */
  takes?: number;
  /** Extra attacks each action. */
  attacks?: number;
  /** Extra Heat gained for each attack. */
  heat?: number;
  /** Gains no Heat and gets no Power from Heat. */
  cold?: boolean;
  snipe?: boolean;
  /** Each enemy it hits is locked on. */
  lockOnHit?: boolean;
}

/** Emberlance: a mech holds one Stance at a time. */
export interface StanceCard {
  kind: 'stance';
  id: string;
  name: string;
  text: string;
  stance: StanceEffect;
  upgraded?: boolean;
}

export type CardDef = UnitCard | OrdnanceCard | RigCard | HymnCard | StanceCard;

/** The Hymn being sung. */
export interface ActiveHymn {
  card: HymnCard;
  /** Turns left, counting this one. */
  left: number;
}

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
  /** End-of-turns until the pilot skill is ready again; 0 is ready. */
  cd: number;
  /** Plating from a skill, until the unit next acts. */
  shield: number;
  /** Called Shot: the next attack ignores Plating, Ward and Riposte. */
  aim: boolean;
  /** Rigs bolted on (at most 2). */
  rigs: RigCard[];
  /** The Stance it holds, or null. */
  stance: StanceCard | null;
  /** A Wrecked wingmate: its frame Hull is halved. */
  wrecked?: boolean;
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
  /** Cards of the wingmates now on the board, kept so a mech can be withdrawn. */
  fielded: UnitCard[];
  /** The Hymn being sung, or null. */
  hymn: ActiveHymn | null;
}

export interface BattleEvent {
  kind: 'info' | 'skill' | 'deploy' | 'attack' | 'damage' | 'blocked' | 'heat' | 'overheat' | 'status' | 'destroyed' | 'wave';
  text: string;
  uids: number[];
  /** Short text to float over the involved units. */
  float?: string;
  /** Board as it looked when the event happened. */
  snapshot: Lanes;
  /** The Hymn as it was when the event happened. */
  hymn: ActiveHymn | null;
}

export interface Target {
  uid?: number;
  lane?: number;
  slot?: number;
}

export type Action =
  | { type: 'play'; hand: number; target: Target }
  | { type: 'move'; uid: number; lane: number; slot: number }
  | { type: 'skill'; uid: number; target?: Target }
  | { type: 'withdraw'; uid: number }
  | { type: 'resupply' }
  | { type: 'callWave' }
  | { type: 'pass' };

/** A Wrecked frame's Hull ceiling. */
export const wreckedHull = (hull: number): number => Math.ceil(hull / 2);

export const LANES = 2;
export const SLOTS = 3;
export const HAND_SIZE = 5;
export const HAND_MAX = 8;
/** A mech carries at most this many Rigs. */
export const MAX_RIGS = 2;
/** The Scrap Feeder Rig only works while the hand holds fewer Scrap than this. */
export const FEEDER_LIMIT = 3;
