import { CardDef } from './types';

/** Salvage: the currency fights pay out and the Trader takes. Every number the player sees comes from here. */
export type Rarity = 'common' | 'uncommon' | 'rare';

const UNCOMMON_ORDNANCE = new Set(['heavy-shell', 'acid', 'scrambler', 'marked-shot', 'scrap-cannon', 'thermite']);
const RARE_HOUSE = new Set(['scrap-feeder', 'tow-winch', 'hymn-lullaby', 'hymn-requiem', 'hymn-descant', 'overdrive', 'duelist']);

/** How scarce a card is. A mech is always rare; house cards are uncommon unless named rare. */
export function rarity(card: CardDef): Rarity {
  const id = card.id.replace(/\+$/, '');
  if (card.kind === 'unit') return 'rare';
  if (card.kind === 'ordnance') return UNCOMMON_ORDNANCE.has(id) ? 'uncommon' : 'common';
  return RARE_HOUSE.has(id) ? 'rare' : 'uncommon';
}

export const CARD_PRICE: Record<Rarity, number> = { common: 8, uncommon: 14, rare: 22 };
export const cardPrice = (card: CardDef): number => CARD_PRICE[rarity(card)];

/** Trader prices that are not cards. */
export const REPAIR_MECH_PRICE = 12;
export const REPAIR_ACE_PRICE = 8;
export const REPAIR_ACE_HULL = 6;
const REMOVE_BASE = 10;
const REMOVE_STEP = 5;
/** Removing a card costs more each time the Trader has done it this climb. */
export const removalPrice = (done: number): number => REMOVE_BASE + REMOVE_STEP * done;

/** What buying out a stranded pilot costs. */
export const RESCUE_PRICE = 14;
/** The cache left where a pilot you already have was stranded. */
export const RESCUE_CACHE = 6;

/** Salvage paid for winning a fight. `band` counts from 0 (the Wastes). */
export const payout = (kind: 'fight' | 'elite' | 'boss' | 'skirmish' | 'cradle', band: number): number =>
  kind === 'fight' ? 4 + band : kind === 'elite' ? 10 + 2 * band : kind === 'boss' ? 12 + 2 * band : kind === 'skirmish' ? 3 + band : 0;
