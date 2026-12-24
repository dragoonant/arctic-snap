import { CardDef, Encounter, HymnCard, Keywords, OrdnanceCard, PilotDef, RigCard, StanceCard, UnitCard, UnitDef } from '../core/types';
import { seatPilot } from '../core/pilot';
import type { BandSpec, Mod } from '../core/run';

// ---- Pilots: each adds to their mech and has one skill, used on a cooldown ----

const pilot = (id: string, name: string, bonus: PilotDef['bonus'], skill: PilotDef['skill']): PilotDef => ({ id, name, bonus, skill });
const skill = (id: string, name: string, text: string, cooldown: number, target: PilotDef['skill']['target'], effect: PilotDef['skill']['effect']): PilotDef['skill'] => ({ id, name, text, cooldown, target, effect });

export const PILOT_DEFS: PilotDef[] = [
  pilot('mako', 'Mako', { hull: 1 }, skill('jury-rig', 'Jury-Rig', 'Repair 1 Hull on this mech and add 1 Scrap to your hand.', 8, 'none', { repair: 1, gainScrap: 1 })),
  pilot('bram', 'Old Bram', { power: 1 }, skill('dig-in', 'Dig In', 'This mech has Plating 2 until its next action.', 5, 'none', { guard: 2 })),
  pilot('ione', 'Ione', { power: 1 }, skill('crescendo', 'Crescendo', 'Every Drone on your side attacks now.', 3, 'none', { droneStrike: true })),
  pilot('twins', 'Pip and Pop', { hull: 1 }, skill('switch-seats', 'Switch Seats', 'Move this mech to any open slot, or swap with an ally. Its Cycle timer drops by 1 (not below 1).', 8, 'slot', { reseat: 1 })),
  pilot('kestrel', 'Kestrel', { power: 1, heatCap: 1 }, skill('called-shot', 'Called Shot', 'This mech\'s next attack ignores Plating, Ward, Riposte and Retaliate.', 4, 'none', { aim: true })),
  pilot('falk', 'Falk', { hull: 1 }, skill('vent-forward', 'Vent Forward', 'Lose all Heat and deal that much damage to the front enemy in this lane. Needs 1 Heat.', 4, 'none', { vent: true })),
  pilot('tomo', 'Tomo', { power: 1, heatCap: 2 }, skill('flare-up', 'Flare Up', 'Gain 1 Heat and drop this mech\'s Cycle timer by 2 (not below 1).', 4, 'none', { heat: 1, overclock: 2 })),
  pilot('sable', 'Sable', { hull: 1 }, skill('stare-down', 'Stare Down', 'Add 1 to an enemy\'s Cycle timer.', 5, 'enemy', { jam: 1 })),
  pilot('juno', 'Juno', { cycle: -1 }, skill('mark', 'Mark', 'Lock-on: the next hit on an enemy is doubled.', 5, 'enemy', { lockOn: true })),
  pilot('nell', 'Nell', { hull: 1 }, skill('patch-up', 'Patch Up', 'Repair 2 Hull on an ally.', 5, 'ally', { repair: 2 })),
  pilot('gus', 'Gus', { hull: 2 }, skill('hammer-down', 'Hammer Down', 'Deal 2 damage to an enemy.', 5, 'enemy', { damage: 2 })),
  pilot('tam', 'Tam', { cycle: -1 }, skill('pin-down', 'Pin Down', 'Deal 1 damage to an enemy and add 1 to its Cycle timer.', 5, 'enemy', { damage: 1, jam: 1 })),
  pilot('ravi', 'Ravi', { hull: 1 }, skill('tune', 'Tune', 'Reduce an ally\'s Cycle timer by 1.', 4, 'ally', { overclock: 1 })),
  pilot('osha', 'Osha', { hull: 2 }, skill('toll', 'Toll', 'Repair every ally 1 Hull.', 5, 'none', { repairAllies: 1 })),
  pilot('lio', 'Lio', { cycle: -1 }, skill('scramble', 'Scramble', 'Launch a Drone (up to 2 on a side).', 5, 'none', { launch: true })),
  pilot('odile', 'Odile', { hull: 1 }, skill('shield-wall', 'Shield Wall', 'An ally has Plating 2 until its next action.', 5, 'ally', { guard: 2 })),
  pilot('ren', 'Ren', { hull: 1 }, skill('dive', 'Dive', 'This mech attacks now.', 4, 'none', { strike: true })),
  pilot('abel', 'Abel', { cycle: -1 }, skill('quick-reload', 'Quick Reload', 'Drop this mech\'s Cycle timer by 2 (not below 1).', 5, 'none', { overclock: 2 })),
  pilot('wren', 'Wren', { power: 1 }, skill('clean-sweep', 'Clean Sweep', 'Deal 1 damage to the front enemy in both lanes.', 4, 'none', { sweepDamage: 1 })),
  pilot('dara', 'Dara', { heatCap: 1 }, skill('quench', 'Quench', 'Remove all Heat from this mech and repair 1 Hull.', 4, 'none', { coolant: true, repair: 1 })),
  pilot('ib', 'Ib', { hull: 1 }, skill('rile', 'Rile', 'Corrode 2: an enemy takes damage each turn, shrinking by 1.', 4, 'enemy', { corrode: 2 })),
];

const P = (id: string): PilotDef => PILOT_DEFS.find((p) => p.id === id)!;
/** A mech frame with its pilot seated: the numbers are frame plus the pilot's bonus. */
const seated = (frameDef: UnitDef, pilotId: string): UnitDef => seatPilot(frameDef, P(pilotId));

// ---- Emberlance: duelists who build heat for big hits ----

// Frames below are printed without the pilot; `seated` adds the pilot's bonus, so each total matches the old numbers.

export const KESTREL: UnitDef = seated(
  { id: 'last-word', name: 'Last Word', hull: 11, power: 2, cycle: 3, heatCap: 4, heatPerAttack: 1, ace: true, color: 0xe8553a },
  'kestrel',
);

export const FALK: UnitDef = seated(
  { id: 'homesick', name: 'Homesick', hull: 10, power: 2, cycle: 4, heatCap: 5, heatPerAttack: 2, keywords: { barrage: true }, ace: true, color: 0x4f8fd9 },
  'falk',
);

const FLINT: UnitDef = seated({ id: 'flint', name: 'Flint', hull: 6, power: 1, cycle: 3, heatCap: 3, heatPerAttack: 1, color: 0xf2a03d }, 'tomo');

const ASHGUARD: UnitDef = seated({ id: 'ashguard', name: 'Ashguard', hull: 7, power: 1, cycle: 4, heatCap: 4, heatPerAttack: 0, keywords: { retaliate: 1 }, color: 0x8a6f5c }, 'sable');

const SPARROW: UnitDef = seated({ id: 'sparrow', name: 'Sparrow', hull: 4, power: 2, cycle: 4, heatCap: 3, heatPerAttack: 1, keywords: { snipe: true }, color: 0xd9c14a }, 'juno');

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

// ---- The Tithe: raiders of the Wastes ----

const RAIDER: UnitDef = {
  id: 'tithe-raider',
  name: 'Tithe Raider',
  hull: 5,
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
  power: 3,
  cycle: 4,
  heatCap: 3,
  heatPerAttack: 0,
  keywords: { snipe: true },
  color: 0x7a6d8c,
};

const COLLECTOR: UnitDef = {
  id: 'tithe-collector',
  name: 'Tithe Collector',
  hull: 32,
  power: 5,
  cycle: 4,
  heatCap: 6,
  heatPerAttack: 0,
  keywords: { plating: 3 },
  boss: true,
  color: 0x4c5a66,
};

const BRUISER: UnitDef = {
  id: 'tithe-bruiser',
  name: 'Tithe Bruiser',
  hull: 8,
  power: 4,
  cycle: 4,
  heatCap: 4,
  heatPerAttack: 0,
  keywords: { retaliate: 1 },
  color: 0x8c5a5a,
};

const foe = (id: string, name: string, color: number, stats: Partial<UnitDef>): UnitDef => ({
  id,
  name,
  color,
  hull: 5,
  power: 2,
  cycle: 3,
  heatCap: 3,
  heatPerAttack: 0,
  ...stats,
});

/** A veteran version of a unit: the same picture and id, a new name and a tougher frame. */
const vet = (u: UnitDef, name: string, patch: Partial<UnitDef>): UnitDef => ({ ...u, name, ...patch, ...(patch.keywords ? { keywords: { ...u.keywords, ...patch.keywords } } : {}) });

const SCRAP_LINE: Encounter = {
  name: 'Scrap Line',
  intro: 'Tithe pickets on the scrap line. They want a toll you do not have.',
  waves: [
    { units: [RAIDER, DRONE, GUNNER], delay: 0 },
    { units: [DRONE, GUNNER, RAIDER], delay: 5 },
  ],
};

const WEIGH_STATION: Encounter = {
  name: 'The Weigh Station',
  intro: 'The Tithe weighs everything that passes. Today that is you.',
  waves: [
    { units: [RAIDER, RAIDER, DRONE], delay: 0 },
    { units: [BRUISER, GUNNER, DRONE, RAIDER], delay: 6 },
  ],
};

export const TITHE_TOLL: Encounter = {
  name: 'The Toll Road',
  intro: 'The Tithe Collector blocks the road to the Spire. Small hits will not scratch it.',
  victory: 'THE ROAD IS OPEN',
  waves: [
    { units: [RAIDER, RAIDER, DRONE, DRONE], delay: 0 },
    { units: [RAIDER, GUNNER, DRONE], delay: 6 },
    { units: [COLLECTOR, RAIDER, GUNNER], delay: 7 },
  ],
};

const RAIDER_SQUAD: Encounter = {
  name: 'The Raider Camp',
  intro: 'A Tithe camp built from a wrecked freight car. The raiders are loud and sure of themselves.',
  waves: [
    { units: [GUNNER, RAIDER, RAIDER], delay: 0 },
    { units: [RAIDER, BRUISER, DRONE, GUNNER], delay: 6 },
  ],
};

const SERGEANT = vet(RAIDER, 'Plated Raider', { hull: 6, keywords: { plating: 1 } });
const TITHE_SERGEANTS: Encounter = {
  name: "The Sergeant's Detail",
  intro: 'Veteran raiders in welded armour: Plating 1, and more Hull than the pickets.',
  waves: [
    { units: [SERGEANT, SERGEANT, vet(GUNNER, 'Veteran Gunner', { hull: 5 })], delay: 0 },
    { units: [BRUISER, SERGEANT, DRONE], delay: 6 },
  ],
};
const SCRAP_SWARM: Encounter = {
  name: 'The Scrap Swarm',
  intro: 'Three waves of drones and raiders. It does not seem to end.',
  waves: [
    { units: [DRONE, DRONE, RAIDER], delay: 0 },
    { units: [RAIDER, DRONE, DRONE, GUNNER], delay: 5 },
    { units: [BRUISER, DRONE, DRONE], delay: 5 },
  ],
};
const TITHE_SKIRMISH: Encounter = {
  name: 'The Stranded Pilot (Wastes)',
  intro: 'A small raiding party has pinned the pilot down behind a dead truck. Break them.',
  waves: [{ units: [RAIDER, GUNNER, DRONE], delay: 0 }],
};

export const WASTES_BAND: BandSpec = {
  name: 'The Wastes',
  rows: 4,
  fights: [SCRAP_LINE, WEIGH_STATION, RAIDER_SQUAD],
  elites: [TITHE_SERGEANTS, SCRAP_SWARM],
  boss: TITHE_TOLL,
  skirmish: TITHE_SKIRMISH,
  events: ['wastes-toll-booth', 'wastes-dry-well', 'wastes-wrecked-hauler', 'wastes-deserter', 'wastes-sandstorm'],
};

// ---- The Vigil: a cult of the cloud layer that venerates past Watch-holders ----

const ACOLYTE = foe('vigil-acolyte', 'Acolyte', 0xd8d2c0, { hull: 5, power: 1, keywords: { mender: 1 } });
const ZEALOT = foe('vigil-zealot', 'Zealot', 0xb04a4a, { hull: 7, power: 3, keywords: { grit: 1 } });
const THURIFER = foe('vigil-thurifer', 'Thurifer', 0x9a7ab0, { hull: 6, power: 3, cycle: 4, keywords: { barrage: true } });
const BEARER = foe('vigil-bearer', 'Relic Bearer', 0xc8b060, { hull: 9, power: 3, cycle: 4, keywords: { plating: 2 } });
const RELIQUARY = foe('vigil-reliquary', 'The Reliquary', 0xe8d890, { hull: 30, power: 4, cycle: 4, heatCap: 6, keywords: { ward: 2 }, boss: true });

const PILGRIM_STAIR: Encounter = {
  name: 'The Pilgrim Stair',
  intro: 'Above the clouds, the Vigil keeps the stair. They pray to the ones who never came down.',
  waves: [
    { units: [ZEALOT, ZEALOT, ACOLYTE], delay: 0 },
    { units: [BEARER, THURIFER, THURIFER, ACOLYTE, ZEALOT], delay: 7 },
  ],
};

const HALL_OF_SAINTS: Encounter = {
  name: 'Hall of Saints',
  intro: 'Every Watch-holder has a shrine here. The Vigil will not let you add to them.',
  waves: [
    { units: [BEARER, ZEALOT, ACOLYTE], delay: 0 },
    { units: [THURIFER, ZEALOT, ZEALOT, ACOLYTE, BEARER], delay: 7 },
  ],
};

const RELIQUARY_FIGHT: Encounter = {
  name: 'The Reliquary',
  intro: 'The Reliquary punishes every blow, except when its timer is at 2 or less.',
  victory: 'THE SAINTS ARE SILENT',
  waves: [
    { units: [ZEALOT, ACOLYTE, BEARER], delay: 0 },
    { units: [RELIQUARY, ACOLYTE], delay: 7 },
  ],
};

const BELL_TOWER: Encounter = {
  name: 'The Bell Tower',
  intro: 'A cracked bell still rings from the tower. The Vigil answers it.',
  waves: [
    { units: [ACOLYTE, THURIFER, ZEALOT, BEARER], delay: 0 },
    { units: [ZEALOT, THURIFER, ACOLYTE], delay: 6 },
  ],
};

const CENSER_BEARERS = vet(THURIFER, 'Censer Bearer', { hull: 8 });
const CENSER_PROCESSION: Encounter = {
  name: 'The Censer Procession',
  intro: 'Thurifers with twice the usual Hull, walking in step behind a relic.',
  waves: [
    { units: [CENSER_BEARERS, CENSER_BEARERS, ACOLYTE], delay: 0 },
    { units: [BEARER, vet(ZEALOT, 'Zealot', { hull: 8 }), CENSER_BEARERS, ACOLYTE], delay: 7 },
  ],
};
const PENITENTS: Encounter = {
  name: "The Penitents' Climb",
  intro: 'Zealots who gain Power faster than usual (Grit 2), with menders behind them. Three waves.',
  waves: [
    { units: [vet(ZEALOT, 'Penitent', { keywords: { grit: 2 } }), ACOLYTE, ACOLYTE], delay: 0 },
    { units: [vet(ZEALOT, 'Penitent', { keywords: { grit: 2 } }), vet(ZEALOT, 'Penitent', { keywords: { grit: 2 } }), THURIFER], delay: 6 },
    { units: [BEARER, ACOLYTE, ZEALOT], delay: 6 },
  ],
};
const VIGIL_SKIRMISH: Encounter = {
  name: 'The Stranded Pilot (Cloud layer)',
  intro: 'Zealots have cornered the pilot against a shrine wall. They are not here to talk.',
  waves: [{ units: [ZEALOT, ACOLYTE, ZEALOT], delay: 0 }],
};

export const CLOUD_BAND: BandSpec = {
  name: 'The Cloud Layer',
  rows: 5,
  fights: [PILGRIM_STAIR, HALL_OF_SAINTS, BELL_TOWER],
  elites: [CENSER_PROCESSION, PENITENTS],
  boss: RELIQUARY_FIGHT,
  skirmish: VIGIL_SKIRMISH,
  events: ['cloud-shrine-offering', 'cloud-lost-pilgrim', 'cloud-whispering-vent', 'cloud-saints-wardrobe', 'cloud-white-out'],
};

// ---- The Dockborn: descendants of the Spire's crew, who have never touched ground ----

const MARINE = foe('dock-marine', 'Dock Marine', 0x4a7ab0, { hull: 10, power: 3 });
const HARPOONER = foe('dock-harpooner', 'Harpooner', 0x3a9a9a, { hull: 6, power: 4, cycle: 4, keywords: { snipe: true } });
const SHIELDBEARER = foe('dock-shield', 'Shieldbearer', 0x5a6a8a, { hull: 12, power: 2, cycle: 4, keywords: { retaliate: 1 } });
const DOCK_GUNNER = foe('dock-gunner', 'Deck Gunner', 0x6a5ab0, { hull: 7, power: 4, cycle: 4, keywords: { barrage: true } });
const ARDEN = foe('captain-arden', 'Captain Arden', 0x2a5ad0, { hull: 25, power: 3, cycle: 3, heatCap: 5, keywords: { tether: 'captains' }, boss: true });
const VOSS = foe('captain-voss', 'Captain Voss', 0xd05a2a, { hull: 25, power: 3, cycle: 4, heatCap: 5, keywords: { tether: 'captains', sweep: true }, boss: true });

const CARGO_RING: Encounter = {
  name: 'The Cargo Ring',
  intro: 'The Dockborn have held these docks for generations. To them you are the invader.',
  waves: [
    { units: [MARINE, HARPOONER, SHIELDBEARER], delay: 0 },
    { units: [SHIELDBEARER, DOCK_GUNNER, MARINE, HARPOONER], delay: 7 },
  ],
};

const LONG_GANTRY: Encounter = {
  name: 'The Long Gantry',
  intro: 'A narrow gantry over nothing at all. The Dockborn fight in formation.',
  waves: [
    { units: [SHIELDBEARER, HARPOONER, MARINE], delay: 0 },
    { units: [DOCK_GUNNER, HARPOONER, SHIELDBEARER, MARINE], delay: 7 },
  ],
};

const CAPTAINS_TABLE: Encounter = {
  name: "The Captains' Table",
  intro: 'The Twin Captains fight as one. Unless both fall in the same turn, the one standing raises the other.',
  victory: 'THE DOCKS STAND DOWN',
  waves: [
    { units: [MARINE, HARPOONER, SHIELDBEARER], delay: 0 },
    { units: [ARDEN, VOSS], delay: 7 },
  ],
};

const SHIP_YARD: Encounter = {
  name: 'The Ship Yard',
  intro: 'Half-built hulls, and a crew that has never let anyone watch them work.',
  waves: [
    { units: [DOCK_GUNNER, MARINE, MARINE], delay: 0 },
    { units: [HARPOONER, SHIELDBEARER, DOCK_GUNNER, MARINE], delay: 7 },
  ],
};

const BOARDING_MARINE = vet(MARINE, 'Boarding Marine', { hull: 10, keywords: { retaliate: 1 } });
const BOARDING_PARTY: Encounter = {
  name: 'The Boarding Party',
  intro: 'Marines in breaching gear: Retaliate 1 on every one, and Hull to spare.',
  waves: [
    { units: [BOARDING_MARINE, BOARDING_MARINE, HARPOONER], delay: 0 },
    { units: [BOARDING_MARINE, SHIELDBEARER, vet(HARPOONER, 'Harpooner', { hull: 6 })], delay: 7 },
  ],
};
const LOCKDOWN: Encounter = {
  name: "The Quartermaster's Lock",
  intro: 'The stores are sealed, and so is every door behind you. Three waves of shields and guns.',
  waves: [
    { units: [vet(SHIELDBEARER, 'Lock Guard', { keywords: { retaliate: 1, plating: 1 } }), DOCK_GUNNER, MARINE], delay: 0 },
    { units: [vet(SHIELDBEARER, 'Lock Guard', { keywords: { retaliate: 1, plating: 1 } }), vet(DOCK_GUNNER, 'Deck Gunner', { hull: 8 }), HARPOONER], delay: 6 },
    { units: [MARINE, MARINE, SHIELDBEARER], delay: 6 },
  ],
};
const DOCK_SKIRMISH: Encounter = {
  name: 'The Stranded Pilot (Dead Docks)',
  intro: 'A dock patrol has the pilot boxed in on a loading arm. Clear the arm.',
  waves: [{ units: [MARINE, HARPOONER, SHIELDBEARER], delay: 0 }],
};

export const DOCKS_BAND: BandSpec = {
  name: 'The Dead Docks',
  rows: 5,
  fights: [CARGO_RING, LONG_GANTRY, SHIP_YARD],
  elites: [BOARDING_PARTY, LOCKDOWN],
  boss: CAPTAINS_TABLE,
  skirmish: DOCK_SKIRMISH,
  events: ['docks-ration-ledger', 'docks-drowned-hold', 'docks-the-wager', 'docks-old-crew-photo', 'docks-cold-bay'],
};

// ---- The Wardens: the fleet's own machines ----

const LANCER = foe('warden-lancer', 'Warden Lancer', 0xa0a8b0, { hull: 10, power: 3 });
const AEGIS = foe('warden-aegis', 'Warden Aegis', 0x7a8898, { hull: 12, power: 3, cycle: 4, keywords: { plating: 2 } });
const WARDEN_HIVE = foe('warden-hive', 'Warden Hive', 0x8898c8, { hull: 7, power: 1, keywords: { hangar: true } });
const MORTAR = foe('warden-mortar', 'Warden Mortar', 0x98887a, { hull: 7, power: 4, cycle: 5, keywords: { barrage: true } });
const SCOPE = foe('warden-scope', 'Warden Scope', 0xb0a0c0, { hull: 6, power: 4, keywords: { snipe: true } });
const FURNACE = foe('warden-furnace', 'Warden Furnace', 0xd06030, { hull: 36, power: 2, cycle: 4, heatCap: 6, keywords: { furnace: true, purge: true }, boss: true });

const OUTER_RING: Encounter = {
  name: 'The Outer Ring',
  intro: 'No pilots up here. Only the fleet, doing what it was told long ago.',
  waves: [
    { units: [LANCER, SCOPE, LANCER, AEGIS], delay: 0 },
    { units: [AEGIS, WARDEN_HIVE, MORTAR, LANCER, SCOPE], delay: 7 },
  ],
};

const KILL_CORRIDOR: Encounter = {
  name: 'The Kill Corridor',
  intro: 'Every gun on the ring can see this corridor.',
  waves: [
    { units: [AEGIS, SCOPE, MORTAR, LANCER], delay: 0 },
    { units: [LANCER, WARDEN_HIVE, AEGIS, SCOPE, MORTAR], delay: 7 },
  ],
};

const FURNACE_FIGHT: Encounter = {
  name: 'The Furnace',
  intro: 'The Furnace drinks heat from every hit. At 6 it vents onto your whole squad, so make each hit count.',
  victory: 'THE FLEET FALLS QUIET',
  waves: [
    { units: [LANCER, SCOPE, AEGIS], delay: 0 },
    { units: [FURNACE, WARDEN_HIVE], delay: 8 },
  ],
};

const DRY_DOCK: Encounter = {
  name: 'The Dry Dock',
  intro: 'A repair arm swings out of the dark and keeps working on a hull no one is in.',
  waves: [
    { units: [LANCER, MORTAR, AEGIS], delay: 0 },
    { units: [WARDEN_HIVE, SCOPE, LANCER, AEGIS, MORTAR], delay: 7 },
  ],
};

const PATROL_WING: Encounter = {
  name: 'The Patrol Wing',
  intro: 'A fleet patrol with extra Hull on every frame and a hangar in the second wave.',
  waves: [
    { units: [vet(LANCER, 'Wing Lancer', { hull: 12 }), vet(SCOPE, 'Wing Scope', { hull: 8 }), AEGIS], delay: 0 },
    { units: [vet(LANCER, 'Wing Lancer', { hull: 12 }), vet(WARDEN_HIVE, 'Wing Hive', { hull: 9 }), SCOPE, AEGIS], delay: 7 },
  ],
};
const BULWARK_DETAIL: Encounter = {
  name: 'The Bulwark Detail',
  intro: 'Aegis frames with Plating 3, and mortars to cover them. Three waves.',
  waves: [
    { units: [vet(AEGIS, 'Bulwark Aegis', { keywords: { plating: 3 } }), MORTAR, LANCER], delay: 0 },
    { units: [vet(AEGIS, 'Bulwark Aegis', { keywords: { plating: 3 } }), SCOPE, MORTAR, LANCER], delay: 7 },
    { units: [AEGIS, LANCER, WARDEN_HIVE], delay: 6 },
  ],
};
const WARDEN_SKIRMISH: Encounter = {
  name: 'The Stranded Pilot (Orbit)',
  intro: 'A lone Warden squad is hunting the pilot through a service tunnel.',
  waves: [{ units: [LANCER, SCOPE, AEGIS], delay: 0 }],
};

export const ORBIT_BAND: BandSpec = {
  name: 'Orbit',
  rows: 5,
  fights: [OUTER_RING, KILL_CORRIDOR, DRY_DOCK],
  elites: [PATROL_WING, BULWARK_DETAIL],
  boss: FURNACE_FIGHT,
  skirmish: WARDEN_SKIRMISH,
  events: ['orbit-silent-console', 'orbit-frozen-crew', 'orbit-solar-flare', 'orbit-the-offer', 'orbit-hull-breach'],
};

/** The four bands of the climb, lowest first. The Cradle comes after them (see `session.ts`). */
export const BANDS: BandSpec[] = [WASTES_BAND, CLOUD_BAND, DOCKS_BAND, ORBIT_BAND];
/** Band names in climb order, ending with the Cradle. */
export const BAND_NAMES: string[] = [...BANDS.map((b) => b.name), 'The Cradle'];

// ---- Rewards ----

const recruit = (unit: UnitDef, text: string): UnitCard => unitCard(unit, text);
/** A frame with no pilot yet; `seated` gives it one. */
const frame = (id: string, name: string, _pilot: string, color: number, stats: Partial<UnitDef>): UnitDef => ({
  id,
  name,
  color,
  hull: 5,
  power: 2,
  cycle: 3,
  heatCap: 3,
  heatPerAttack: 0,
  ...stats,
});

export const RECRUITS: UnitCard[] = [
  recruit(seated(frame('bulwark', 'Bulwark', 'Odile', 0x5f7fa3, { hull: 8, power: 1, cycle: 4, keywords: { plating: 2 } }), 'odile'), 'Plating 2. A wall for the front slot.'),
  recruit(seated(frame('magpie', 'Magpie', 'Ren', 0x4fb3a5, { hull: 3, power: 1, cycle: 2 }), 'ren'), 'Fast. Attacks every 2 turns.'),
  recruit(seated(frame('longfuse', 'Longfuse', 'Abel', 0xb37a4f, { hull: 4, cycle: 5, keywords: { barrage: true } }), 'abel'), 'Barrage: hits the whole lane.'),
  recruit(seated(frame('scythe', 'Scythe', 'Wren', 0xa35f8f, { power: 1, keywords: { sweep: true } }), 'wren'), 'Sweep: hits both front enemies.'),
  recruit(seated(frame('kiln', 'Kiln', 'Dara', 0xd9683a, { hull: 6, power: 1, heatCap: 4, heatPerAttack: 2 }), 'dara'), 'Gains 2 Heat per attack.'),
  recruit(seated(frame('thorn', 'Thorn', 'Ib', 0x7a9a4f, { hull: 5, power: 1, keywords: { retaliate: 2 } }), 'ib'), 'Retaliate 2.'),
];

const ord = (id: string, name: string, text: string, target: OrdnanceCard['target'], effect: OrdnanceCard['effect']): OrdnanceCard => ({
  kind: 'ordnance',
  id,
  name,
  text,
  target,
  effect,
});

const PATCH_KIT = ord('patch-kit', 'Patch Kit', 'Repair 3 Hull on an ally.', 'ally', { repair: 3 });

/** Ordnance any house may be offered. */
export const ORDNANCE_POOL: OrdnanceCard[] = [
  SLUG,
  PAINT,
  JAMMER,
  OVERCLOCK,
  ACID,
  ord('heavy-shell', 'Heavy Shell', 'Deal 5 damage to an enemy.', 'enemy', { damage: 5 }),
  PATCH_KIT,
  ord('scrambler', 'Scrambler', 'Jam: add 3 to an enemy Cycle timer.', 'enemy', { jam: 3 }),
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

export const MAKO: UnitDef = seated(frame('potluck', 'Potluck', 'Mako', 0xc98a3a, { hull: 6, cycle: 3, heatCap: 4, keywords: { grit: 1 }, ace: true }), 'mako');
export const BRAM: UnitDef = seated(frame('second-wind', 'Second Wind', 'Old Bram', 0x8c7a5a, { hull: 9, power: 2, cycle: 4, heatCap: 4, keywords: { scrapper: 1 }, ace: true }), 'bram');

const TINKER = seated(frame('tinker', 'Tinker', 'Nell', 0xb5a04a, { hull: 4, power: 1, keywords: { scrapper: 1 } }), 'nell');
const ANVIL = seated(frame('anvil', 'Anvil', 'Gus', 0x77706a, { hull: 6, power: 1, cycle: 4, keywords: { grit: 1 } }), 'gus');
const RIVET = seated(frame('rivet', 'Rivet', 'Tam', 0xa86a4a, { hull: 4, cycle: 4, keywords: { snipe: true } }), 'tam');

// ---- The Choir: drone swarms and units that sing together ----

export const IONE: UnitDef = seated(frame('cantor', 'Cantor', 'Ione', 0x6a8fd9, { hull: 6, power: 1, cycle: 4, heatCap: 2, keywords: { hangar: true, harmony: 1 }, ace: true }), 'ione');
export const TWINS: UnitDef = seated(frame('duet', 'Duet', 'Pip and Pop', 0xc86ad9, { hull: 6, power: 2, cycle: 7, keywords: { multi: 2 }, ace: true }), 'twins');

const DESCANT = seated(frame('descant', 'Descant', 'Ravi', 0x5ac8b0, { hull: 3, power: 1, keywords: { harmony: 1 } }), 'ravi');
const BELL = seated(frame('bell', 'Bell', 'Osha', 0xd9c86a, { hull: 5, power: 1, cycle: 4, keywords: { mender: 1 } }), 'osha');
const HIVE = seated(frame('hive', 'Hive', 'Lio', 0x7a8ad0, { hull: 5, power: 1, cycle: 5, keywords: { hangar: true } }), 'lio');


// ---- House cards: one type that no other house has ----

const rig = (id: string, name: string, text: string, effect: RigCard['rig']): RigCard => ({ kind: 'rig', id, name, text, rig: effect });
const hymn = (id: string, name: string, text: string, turns: number, effect: HymnCard['hymn'], exhaust = false): HymnCard => ({ kind: 'hymn', id, name, text, turns, hymn: effect, ...(exhaust ? { exhaust } : {}) });
const stance = (id: string, name: string, text: string, effect: StanceCard['stance']): StanceCard => ({ kind: 'stance', id, name, text, stance: effect });

/** Rustwrights: bolted onto a mech for the rest of the fight. */
export const RIGS: RigCard[] = [
  rig('welded-plate', 'Welded Plate', 'Plating +2.', { plating: 2 }),
  rig('spare-arm', 'Spare Arm', '+1 Power.', { power: 1 }),
  rig('scrap-feeder', 'Scrap Feeder', 'Adds 1 Scrap to your hand each time this mech attacks, while you hold fewer than 3.', { scrapOnAttack: true }),
  rig('ballast', 'Ballast', '+3 Hull now and to its maximum.', { hull: 3 }),
  rig('tow-winch', 'Tow Winch', 'After this mech attacks, the rearmost enemy in its lane is pulled to the front.', { pullOnAttack: true }),
  rig('spite-spikes', 'Spite Spikes', 'Retaliate +1.', { retaliate: 1 }),
];

/** The Choir: sung to the whole board for a few turns. */
export const HYMNS: HymnCard[] = [
  hymn('hymn-mending', 'Hymn of Mending', 'At the end of each turn, repair every ally 1.', 4, { mend: 1 }),
  hymn('hymn-marching', 'Marching Hymn', 'Your mechs have +1 Power.', 4, { power: 1 }),
  hymn('hymn-lullaby', 'Lullaby', 'Enemy Cycle timers do not tick. Used up.', 2, { hush: true }, true),
  hymn('hymn-descant', 'Descant of Drones', 'Drones have +2 Power and +1 Hull.', 4, { dronePower: 2, droneHull: 1 }),
  hymn('hymn-requiem', 'Requiem', 'When an ally is destroyed, the unit that destroyed it takes 3 damage.', 4, { requiem: 3 }),
];

/** Emberlance: a mech holds one Stance at a time. */
export const STANCES: StanceCard[] = [
  stance('lance-forward', 'Lance Forward', '+3 Power, but takes +1 damage from every hit.', { power: 3, takes: 1 }),
  stance('guard', 'Guard', 'Plating 2.', { plating: 2 }),
  stance('overdrive', 'Overdrive', 'Attacks twice each action.', { attacks: 1 }),
  stance('cold-iron', 'Cold Iron', '+2 Power, but gains no Heat and gets no Power from Heat.', { cold: true, power: 2 }),
  stance('sharpshooter', 'Sharpshooter', 'Snipe: hits the rearmost enemy. -1 Power.', { snipe: true, power: -1 }),
  stance('duelist', 'Duelist', 'Each enemy it hits is locked on: the next hit on it is doubled.', { lockOnHit: true }),
];

const byId = <T extends { id: string }>(list: T[], id: string): T => list.find((c) => c.id === id)!;
const rigCard = (id: string): RigCard => byId(RIGS, id);
const hymnCard = (id: string): HymnCard => byId(HYMNS, id);
const stanceCard = (id: string): StanceCard => byId(STANCES, id);

// ---- House ordnance and the three starting decks ----

const SCRAP_CANNON = ord('scrap-cannon', 'Scrap Cannon', 'Use up to 3 Scrap from your hand: deal 3 damage to an enemy for each.', 'enemy', { scrapDamage: 3, scrapMax: 3 });
const HAUL = ord('haul', 'Haul', 'Add 3 Scrap to your hand.', 'ally', { gainScrap: 3 });
const WELD = ord('weld', 'Weld', 'Repair 3 Hull on an ally.', 'ally', { repair: 3 });
const TEMPO = ord('tempo', 'Tempo', 'Reduce every ally Cycle timer by 1.', 'ally', { overclockAllies: 1 });
const THERMITE = ord('thermite', 'Thermite', 'Deal 2 damage and add 2 Heat to an enemy.', 'enemy', { damage: 2, heat: 2 });

/** Each deck: its mech cards, at most 3 generic ordnance cards, then its own house cards. */
export const RUSTWRIGHT_DECK: CardDef[] = [
  unitCard(TINKER, 'Scrapper 1: adds a Scrap to your hand when it attacks.'),
  unitCard(ANVIL, 'Grit 1: gains 1 Power each time it survives damage.'),
  unitCard(RIVET, 'Snipe: hits the rear enemy.'),
  SLUG,
  SLUG,
  PAINT,
  SCRAP_CANNON,
  SCRAP_CANNON,
  HAUL,
  WELD,
  rigCard('welded-plate'),
  rigCard('spare-arm'),
  rigCard('scrap-feeder'),
  rigCard('ballast'),
  rigCard('tow-winch'),
];

export const CHOIR_DECK: CardDef[] = [
  unitCard(DESCANT, 'Harmony 1: +1 Power for each Drone on your side.'),
  unitCard(BELL, 'Mender 1: repairs every other ally by 1 when it acts.'),
  unitCard(HIVE, 'Hangar: launches a Drone when it acts (up to 2).'),
  SLUG,
  SLUG,
  PATCH_KIT,
  TEMPO,
  TEMPO,
  hymnCard('hymn-mending'),
  hymnCard('hymn-marching'),
  hymnCard('hymn-lullaby'),
  hymnCard('hymn-descant'),
  hymnCard('hymn-requiem'),
];

export const EMBERLANCE_DECK: CardDef[] = [
  unitCard(FLINT, 'Brawler. Gains 1 Heat per attack.'),
  unitCard(ASHGUARD, 'Retaliate 1. Runs cold.'),
  unitCard(SPARROW, 'Snipe: hits the rear enemy.'),
  SLUG,
  SLUG,
  PAINT,
  STOKE,
  COOLANT,
  COOLANT,
  stanceCard('lance-forward'),
  stanceCard('guard'),
  stanceCard('overdrive'),
  stanceCard('cold-iron'),
];

/** What each house may be offered at salvage, besides the generic ordnance. */
export const HOUSE_POOLS: Record<string, CardDef[]> = {
  Rustwrights: [SCRAP_CANNON, HAUL, WELD, ...RIGS],
  'The Choir': [TEMPO, ...HYMNS],
  Emberlance: [STOKE, COOLANT, THERMITE, ...STANCES],
};

// ---- Pilots and the Cradle ----

export interface PilotInfo {
  house: string;
  ace: UnitDef;
  deck: CardDef[];
  /** Cards this pilot's house may be offered at salvage, besides the generic ordnance. */
  pool: CardDef[];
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
    pool: HOUSE_POOLS['Rustwrights'],
    blurb: 'Young scrapper raised in a crashed hull. Grit 1: gains Power every time she survives damage.',
    form: { absorb: 1 },
    formText: 'Absorb: gains 1 Power and repairs 3 whenever one of your units falls.',
  },
  {
    house: 'Rustwrights',
    ace: BRAM,
    deck: RUSTWRIGHT_DECK,
    pool: HOUSE_POOLS['Rustwrights'],
    blurb: 'The only pilot to climb halfway and turn back. Scrapper 1: makes Scrap when he attacks.',
    form: { secondWind: true },
    formText: 'Second Wind: returns at half Hull the first time he falls, unless he has Heat.',
  },
  {
    house: 'The Choir',
    ace: IONE,
    deck: CHOIR_DECK,
    pool: HOUSE_POOLS['The Choir'],
    blurb: 'A conductor. Launches a Drone when she acts (up to 2) and gains Power for each one.',
    form: { choirShield: true },
    formText: 'Choir Shield: while she has a Drone, it takes her damage for her.',
  },
  {
    house: 'The Choir',
    ace: TWINS,
    deck: CHOIR_DECK,
    pool: HOUSE_POOLS['The Choir'],
    blurb: 'Twins in two half-mechs that fight as one. Attacks twice each action.',
    form: { split: true },
    formText: 'Split: when destroyed, breaks into Pip and Pop at half Hull each.',
  },
  {
    house: 'Emberlance',
    ace: KESTREL,
    deck: EMBERLANCE_DECK,
    pool: HOUSE_POOLS['Emberlance'],
    blurb: 'Undefeated arena ace. Hits harder with every attack until she overheats.',
    form: { riposte: 2 },
    formText: 'Riposte 2: a unit that hits her for less than her Power takes 2.',
  },
  {
    house: 'Emberlance',
    ace: FALK,
    deck: EMBERLANCE_DECK,
    pool: HOUSE_POOLS['Emberlance'],
    blurb: 'Dockborn deserter who came down the Spire. Barrage, and gains 2 Heat per attack.',
    form: { purge: true },
    formText: 'Purge: when he overheats, the vent hits your whole squad.',
  },
];

export const WATCH_ZERO: UnitDef = {
  id: 'watch-zero',
  name: 'Watch Zero',
  pilot: 'the Founder',
  hull: 48,
  power: 5,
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
  hull: 10,
  power: 3,
  cycle: 3,
  heatCap: 3,
  heatPerAttack: 0,
  color: 0x8fa3b8,
};
