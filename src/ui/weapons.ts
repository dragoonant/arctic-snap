import type { Keywords } from '../core/types';

/** What a machine shoots with. Purely cosmetic: it picks the picture and sound of an attack and never touches a rule. */
export type Weapon = 'fist' | 'blade' | 'autocannon' | 'cannon' | 'missile' | 'rail' | 'lance' | 'flame' | 'sonic' | 'drone';

const LISTS: Record<Weapon, string[]> = {
  fist: ['anvil', 'bulwark', 'dock-shield', 'potluck', 'scrap-drone', 'second-wind', 'thorn', 'tinker', 'tithe-bruiser', 'tithe-collector', 'tithe-raider', 'vigil-acolyte', 'vigil-bearer', 'vigil-zealot', 'warden-aegis'],
  blade: ['captain-arden', 'captain-voss', 'cradle-sentinel', 'scythe', 'watch-zero'],
  autocannon: ['magpie', 'rivet', 'tithe-gunner'],
  cannon: ['dock-gunner', 'homesick', 'longfuse'],
  missile: ['ashguard', 'hive', 'warden-mortar'],
  rail: ['dock-harpooner', 'sparrow', 'warden-scope'],
  lance: ['last-word'],
  flame: ['flint', 'kiln', 'vigil-thurifer', 'warden-furnace'],
  sonic: ['bell', 'cantor', 'descant', 'duet', 'vigil-reliquary'],
  drone: ['drone', 'warden-hive'],
};

export const WEAPON_BY_ART: Record<string, Weapon> = Object.fromEntries(Object.entries(LISTS).flatMap(([w, ids]) => ids.map((id) => [id, w as Weapon])));

/** The Watch-holder boss is the ace's frame with a `watch-` id (the same rule as figureArt). */
const baseId = (id: string): string => (id in WEAPON_BY_ART ? id : id.replace(/^watch-/, ''));

/**
 * The weapon for a unit: its art id first, then its keywords (Barrage fires missiles, Snipe a rail gun), else fists.
 * A Stance can change it for the fight: Lance Forward and Overdrive fire the lance, Sharpshooter the rail gun.
 */
export function weaponFor(id: string, keywords?: Keywords, stanceId?: string | null): Weapon {
  if (stanceId === 'lance-forward' || stanceId === 'overdrive') return 'lance';
  if (stanceId === 'sharpshooter') return 'rail';
  const known = WEAPON_BY_ART[baseId(id)];
  if (known) return known;
  if (keywords?.barrage) return 'missile';
  if (keywords?.snipe) return 'rail';
  return 'fist';
}
