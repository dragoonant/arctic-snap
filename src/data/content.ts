import { CardDef, Encounter, Keywords, OrdnanceCard, UnitCard, UnitDef } from '../core/types';
import type { Mod, Stop } from '../core/run';

// ---- Emberlance: duelists who build heat for big hits ----

export const KESTREL: UnitDef = {
  id: 'last-word',
  name: 'Last Word',
  pilot: 'Kestrel',
  hull: 10,
  power: 3,
  cycle: 3,
  heatCap: 4,
  heatPerAttack: 1,
  ace: true,
  color: 0xe8553a,
};

export const FALK: UnitDef = {
  id: 'homesick',
  name: 'Homesick',
  pilot: 'Falk',
  hull: 12,
  power: 2,
  cycle: 4,
  heatCap: 5,
  heatPerAttack: 2,
  keywords: { barrage: true },
  ace: true,
  color: 0x4f8fd9,
};

const FLINT: UnitDef = {
  id: 'flint',
  name: 'Flint',
  pilot: 'Tomo',
  hull: 5,
  power: 2,
  cycle: 3,
  heatCap: 3,
  heatPerAttack: 1,
  color: 0xf2a03d,
};

const ASHGUARD: UnitDef = {
  id: 'ashguard',
  name: 'Ashguard',
  pilot: 'Sable',
  hull: 8,
  power: 1,
  cycle: 4,
  heatCap: 4,
  heatPerAttack: 0,
  keywords: { retaliate: 1 },
  color: 0x8a6f5c,
};

const SPARROW: UnitDef = {
  id: 'sparrow',
  name: 'Sparrow',
  pilot: 'Juno',
  hull: 3,
  power: 2,
  cycle: 3,
  heatCap: 3,
  heatPerAttack: 1,
  keywords: { snipe: true },
  color: 0xd9c14a,
};

const unitCard = (unit: UnitDef, text: string): UnitCard => ({ kind: 'unit', id: unit.id, name: unit.name, text, unit });

const SLUG: OrdnanceCard = {
  kind: 'ordnance',
  id: 'slug',
  name: 'Slug Round',
  text: 'Deal 3 damage to an enemy.',
  target: 'enemy',
  effect: { damage: 3 },
};

const STOKE: OrdnanceCard = {
  kind: 'ordnance',
  id: 'stoke',
  name: 'Stoke',
  text: 'Add 2 Heat to any unit.',
  target: 'any',
  effect: { heat: 2 },
};

const COOLANT: OrdnanceCard = {
  kind: 'ordnance',
  id: 'coolant',
  name: 'Coolant Flush',
  text: 'Remove all Heat from an ally and repair 2.',
  target: 'ally',
  effect: { coolant: true, repair: 2 },
};

const PAINT: OrdnanceCard = {
  kind: 'ordnance',
  id: 'paint',
  name: 'Target Paint',
  text: 'Lock-on: the next hit on an enemy is doubled.',
  target: 'enemy',
  effect: { lockOn: true },
};

const JAMMER: OrdnanceCard = {
  kind: 'ordnance',
  id: 'jammer',
  name: 'Jammer',
  text: 'Jam: add 2 to an enemy Cycle timer.',
  target: 'enemy',
  effect: { jam: 2 },
};

const OVERCLOCK: OrdnanceCard = {
  kind: 'ordnance',
  id: 'overclock',
  name: 'Overclock',
  text: 'Reduce an ally Cycle timer by 2.',
  target: 'ally',
  effect: { overclock: 2 },
};

const ACID: OrdnanceCard = {
  kind: 'ordnance',
  id: 'acid',
  name: 'Acid Canister',
  text: 'Corrode 3: damage each turn, decaying by 1. Bypasses Plating.',
  target: 'enemy',
  effect: { corrode: 3 },
};

export const EMBERLANCE_DECK: CardDef[] = [
  unitCard(FLINT, 'Brawler. Gains 1 Heat per attack.'),
  unitCard(ASHGUARD, 'Retaliate 1. Runs cold.'),
  unitCard(SPARROW, 'Snipe: hits the rear enemy.'),
  SLUG,
  SLUG,
  STOKE,
  STOKE,
  COOLANT,
  PAINT,
  PAINT,
  JAMMER,
  OVERCLOCK,
  ACID,
];

// ---- The Tithe: raiders of the Wastes ----

const RAIDER: UnitDef = {
  id: 'tithe-raider',
  name: 'Tithe Raider',
  hull: 4,
  power: 2,
  cycle: 3,
  heatCap: 3,
  heatPerAttack: 0,
  color: 0x6d7f8c,
};

const DRONE: UnitDef = {
  id: 'scrap-drone',
  name: 'Scrap Drone',
  hull: 2,
  power: 1,
  cycle: 2,
  heatCap: 2,
  heatPerAttack: 0,
  color: 0x9aa36b,
};

const GUNNER: UnitDef = {
  id: 'tithe-gunner',
  name: 'Tithe Gunner',
  hull: 3,
  power: 2,
  cycle: 4,
  heatCap: 3,
  heatPerAttack: 0,
  keywords: { snipe: true },
  color: 0x7a6d8c,
};

const COLLECTOR: UnitDef = {
  id: 'tithe-collector',
  name: 'Tithe Collector',
  hull: 18,
  power: 4,
  cycle: 4,
  heatCap: 6,
  heatPerAttack: 0,
  keywords: { plating: 4 },
  boss: true,
  color: 0x4c5a66,
};

const BRUISER: UnitDef = {
  id: 'tithe-bruiser',
  name: 'Tithe Bruiser',
  hull: 8,
  power: 3,
  cycle: 4,
  heatCap: 4,
  heatPerAttack: 0,
  keywords: { retaliate: 1 },
  color: 0x8c5a5a,
};

const SCRAP_LINE: Encounter = {
  name: 'Scrap Line',
  waves: [
    { units: [RAIDER, DRONE], delay: 0 },
    { units: [DRONE, DRONE, RAIDER], delay: 5 },
  ],
};

const SNIPERS_NEST: Encounter = {
  name: "Sniper's Nest",
  waves: [
    { units: [GUNNER, RAIDER, DRONE], delay: 0 },
    { units: [GUNNER, RAIDER, RAIDER], delay: 6 },
  ],
};

const WEIGH_STATION: Encounter = {
  name: 'The Weigh Station',
  waves: [
    { units: [RAIDER, RAIDER, DRONE], delay: 0 },
    { units: [BRUISER, GUNNER, DRONE], delay: 6 },
  ],
};

export const TITHE_TOLL: Encounter = {
  name: 'The Toll Road',
  victory: 'THE ROAD IS OPEN',
  waves: [
    { units: [RAIDER, DRONE, DRONE], delay: 0 },
    { units: [RAIDER, GUNNER, DRONE], delay: 6 },
    { units: [COLLECTOR, RAIDER], delay: 7 },
  ],
};

/** The Wastes: three fights with a stop between each, then the boss. */
export const WASTES: Stop[] = [
  { kind: 'fight', encounter: SCRAP_LINE },
  { kind: 'choice', options: [] },
  { kind: 'fight', encounter: SNIPERS_NEST },
  { kind: 'choice', options: [] },
  { kind: 'fight', encounter: WEIGH_STATION },
  { kind: 'choice', options: [] },
  { kind: 'fight', encounter: TITHE_TOLL, boss: true },
];

// ---- Rewards ----

const recruit = (unit: UnitDef, text: string): UnitCard => unitCard(unit, text);
const frame = (id: string, name: string, pilot: string, color: number, stats: Partial<UnitDef>): UnitDef => ({
  id,
  name,
  pilot,
  color,
  hull: 5,
  power: 2,
  cycle: 3,
  heatCap: 3,
  heatPerAttack: 0,
  ...stats,
});

export const RECRUITS: UnitCard[] = [
  recruit(frame('bulwark', 'Bulwark', 'Odile', 0x5f7fa3, { hull: 9, power: 1, cycle: 4, keywords: { plating: 2 } }), 'Plating 2. A wall for the front slot.'),
  recruit(frame('magpie', 'Magpie', 'Ren', 0x4fb3a5, { hull: 4, power: 1, cycle: 2 }), 'Fast. Attacks every 2 turns.'),
  recruit(frame('longfuse', 'Longfuse', 'Abel', 0xb37a4f, { hull: 4, cycle: 4, keywords: { barrage: true } }), 'Barrage: hits the whole lane.'),
  recruit(frame('scythe', 'Scythe', 'Wren', 0xa35f8f, { keywords: { sweep: true } }), 'Sweep: hits both front enemies.'),
  recruit(frame('kiln', 'Kiln', 'Dara', 0xd9683a, { hull: 6, power: 1, heatCap: 5, heatPerAttack: 2 }), 'Gains 2 Heat per attack.'),
  recruit(frame('thorn', 'Thorn', 'Ib', 0x7a9a4f, { hull: 6, power: 1, keywords: { retaliate: 2 } }), 'Retaliate 2.'),
];

const ord = (id: string, name: string, text: string, target: OrdnanceCard['target'], effect: OrdnanceCard['effect']): OrdnanceCard => ({
  kind: 'ordnance',
  id,
  name,
  text,
  target,
  effect,
});

export const ORDNANCE_POOL: OrdnanceCard[] = [
  SLUG,
  STOKE,
  COOLANT,
  PAINT,
  JAMMER,
  OVERCLOCK,
  ACID,
  ord('heavy-shell', 'Heavy Shell', 'Deal 5 damage to an enemy.', 'enemy', { damage: 5 }),
  ord('patch-kit', 'Patch Kit', 'Repair 4 Hull on an ally.', 'ally', { repair: 4 }),
  ord('scrambler', 'Scrambler', 'Jam: add 3 to an enemy Cycle timer.', 'enemy', { jam: 3 }),
  ord('thermite', 'Thermite', 'Deal 2 damage and add 2 Heat to an enemy.', 'enemy', { damage: 2, heat: 2 }),
  ord('marked-shot', 'Marked Shot', 'Deal 2 damage to an enemy, then Lock-on.', 'enemy', { damage: 2, lockOn: true }),
];

const addKeyword = (u: UnitDef, key: 'plating' | 'retaliate', amount: number): void => {
  u.keywords = { ...u.keywords, [key]: (u.keywords?.[key] ?? 0) + amount };
};

export const MODS: Mod[] = [
  { id: 'frame', name: 'Reinforced Frame', text: '+3 Hull.', apply: (u) => void (u.hull += 3) },
  { id: 'servos', name: 'Tuned Servos', text: '-1 Cycle (minimum 2).', apply: (u) => void (u.cycle = Math.max(2, u.cycle - 1)) },
  { id: 'core', name: 'Hot Core', text: '+1 Power.', apply: (u) => void (u.power += 1) },
  { id: 'sink', name: 'Heat Sink', text: '+2 Heat cap.', apply: (u) => void (u.heatCap += 2) },
  { id: 'plates', name: 'Reactive Plates', text: '+1 Plating.', apply: (u) => addKeyword(u, 'plating', 1) },
  { id: 'spite', name: 'Spite Rig', text: '+1 Retaliate.', apply: (u) => addKeyword(u, 'retaliate', 1) },
];

// ---- Rustwrights: junk as fuel, stronger when battered ----

export const MAKO: UnitDef = frame('potluck', 'Potluck', 'Mako', 0xc98a3a, { hull: 9, cycle: 3, heatCap: 4, keywords: { grit: 1 }, ace: true });
export const BRAM: UnitDef = frame('second-wind', 'Second Wind', 'Old Bram', 0x8c7a5a, { hull: 11, power: 3, cycle: 4, heatCap: 4, keywords: { scrapper: 1 }, ace: true });

const TINKER = frame('tinker', 'Tinker', 'Nell', 0xb5a04a, { power: 1, keywords: { scrapper: 1 } });
const ANVIL = frame('anvil', 'Anvil', 'Gus', 0x77706a, { hull: 8, power: 1, cycle: 4, keywords: { grit: 1 } });
const RIVET = frame('rivet', 'Rivet', 'Tam', 0xa86a4a, { hull: 4, keywords: { snipe: true } });

const SCRAP_CANNON = ord('scrap-cannon', 'Scrap Cannon', 'Use up every Scrap in hand: deal 3 damage to an enemy for each.', 'enemy', { scrapDamage: 3 });
const HAUL = ord('haul', 'Haul', 'Add 3 Scrap to your hand.', 'ally', { gainScrap: 3 });
const WELD = ord('weld', 'Weld', 'Repair 4 Hull on an ally.', 'ally', { repair: 4 });

export const RUSTWRIGHT_DECK: CardDef[] = [
  unitCard(TINKER, 'Scrapper 1: adds a Scrap to your hand when it attacks.'),
  unitCard(ANVIL, 'Grit 1: gains 1 Power each time it survives damage.'),
  unitCard(RIVET, 'Snipe: hits the rear enemy.'),
  SLUG,
  SLUG,
  SCRAP_CANNON,
  SCRAP_CANNON,
  HAUL,
  HAUL,
  WELD,
  PAINT,
  JAMMER,
  ACID,
];

// ---- The Choir: drone swarms and units that sing together ----

export const IONE: UnitDef = frame('cantor', 'Cantor', 'Ione', 0x6a8fd9, { hull: 9, power: 1, cycle: 3, keywords: { hangar: true, harmony: 1 }, ace: true });
export const TWINS: UnitDef = frame('duet', 'Duet', 'Pip and Pop', 0xc86ad9, { hull: 10, power: 2, cycle: 4, keywords: { multi: 2 }, ace: true });

const DESCANT = frame('descant', 'Descant', 'Ravi', 0x5ac8b0, { hull: 4, power: 1, keywords: { harmony: 1 } });
const BELL = frame('bell', 'Bell', 'Osha', 0xd9c86a, { hull: 7, power: 1, cycle: 4, keywords: { mender: 1 } });
const HIVE = frame('hive', 'Hive', 'Lio', 0x7a8ad0, { hull: 5, power: 1, cycle: 4, keywords: { hangar: true } });

const CRESCENDO = ord('crescendo', 'Crescendo', 'Reduce every ally Cycle timer by 1.', 'ally', { overclockAllies: 1 });

export const CHOIR_DECK: CardDef[] = [
  unitCard(DESCANT, 'Harmony 1: +1 Power for each Drone on your side.'),
  unitCard(BELL, 'Mender 1: repairs every other ally by 1 when it acts.'),
  unitCard(HIVE, 'Hangar: launches a Drone when it acts (up to 2).'),
  SLUG,
  SLUG,
  CRESCENDO,
  CRESCENDO,
  OVERCLOCK,
  PAINT,
  PAINT,
  JAMMER,
  WELD,
  ACID,
];

// ---- Pilots and the Cradle ----

export interface PilotInfo {
  house: string;
  ace: UnitDef;
  deck: CardDef[];
  blurb: string;
  /** The rule this pilot gains as the Watch-holder. */
  form: Keywords;
  formText: string;
}

export const PILOTS: PilotInfo[] = [
  {
    house: 'Rustwrights',
    ace: MAKO,
    deck: RUSTWRIGHT_DECK,
    blurb: 'Teenage scrapper raised in a crashed hull. Grit 1: gains Power every time she survives damage.',
    form: { absorb: 1 },
    formText: 'Absorb: gains 1 Power and repairs 3 whenever one of your units falls.',
  },
  {
    house: 'Rustwrights',
    ace: BRAM,
    deck: RUSTWRIGHT_DECK,
    blurb: 'The only pilot to climb halfway and turn back. Scrapper 1: makes Scrap when he attacks.',
    form: { secondWind: true },
    formText: 'Second Wind: returns at half Hull the first time he falls, unless he has Heat.',
  },
  {
    house: 'The Choir',
    ace: IONE,
    deck: CHOIR_DECK,
    blurb: 'A conductor. Launches a Drone when she acts (up to 2) and gains Power for each one.',
    form: { choirShield: true },
    formText: 'Choir Shield: while she has a Drone, it takes her damage for her.',
  },
  {
    house: 'The Choir',
    ace: TWINS,
    deck: CHOIR_DECK,
    blurb: 'Twins in two half-mechs that fight as one. Attacks twice each action.',
    form: { split: true },
    formText: 'Split: when destroyed, breaks into Pip and Pop at half Hull each.',
  },
  {
    house: 'Emberlance',
    ace: KESTREL,
    deck: EMBERLANCE_DECK,
    blurb: 'Undefeated arena ace. Hits harder with every attack until she overheats.',
    form: { riposte: 2 },
    formText: 'Riposte 2: a unit that hits her for less than her Power takes 2.',
  },
  {
    house: 'Emberlance',
    ace: FALK,
    deck: EMBERLANCE_DECK,
    blurb: 'Dockborn deserter who came down the Spire. Barrage, and gains 2 Heat per attack.',
    form: { purge: true },
    formText: 'Purge: when he overheats, the vent hits your whole squad.',
  },
];

export const WATCH_ZERO: UnitDef = {
  id: 'watch-zero',
  name: 'Watch Zero',
  pilot: 'the Founder',
  hull: 22,
  power: 4,
  cycle: 4,
  heatCap: 6,
  heatPerAttack: 0,
  keywords: { plating: 3, sweep: true },
  boss: true,
  color: 0xc9d3dd,
};

export const SENTINEL: UnitDef = {
  id: 'cradle-sentinel',
  name: 'Cradle Sentinel',
  hull: 5,
  power: 2,
  cycle: 3,
  heatCap: 3,
  heatPerAttack: 0,
  color: 0x8fa3b8,
};
