import { CardDef, Encounter, OrdnanceCard, UnitCard, UnitDef } from '../core/types';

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

export const TITHE_TOLL: Encounter = {
  name: 'The Toll Road',
  waves: [
    { units: [RAIDER, DRONE, DRONE], delay: 0 },
    { units: [RAIDER, GUNNER, DRONE], delay: 6 },
    { units: [COLLECTOR, RAIDER], delay: 7 },
  ],
};
