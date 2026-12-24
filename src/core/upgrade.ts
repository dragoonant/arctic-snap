import { CardDef, Effect, OrdnanceCard, UnitCard } from './types';

/**
 * Every card has one upgraded form, made at a tune-up bay (or taken ready-made from an elite fight). It is the same
 * card with its main number one higher, or an added small effect, and its text says so. A card is upgraded once.
 *
 *  - Ordnance: +1 to its main number; a card with no number (Target Paint) becomes Free.
 *  - Rig, Hymn, Stance: +1 to its main number, or a small added bonus where the main number is already the whole point.
 *  - Mech card: +2 Hull for good (Wrecked mechs keep their Wrecked state).
 */

type Patch = (c: CardDef) => void;

interface Rule {
  text: string;
  patch: Patch;
}

const ord = (c: CardDef): OrdnanceCard => c as OrdnanceCard;
const bump = (key: keyof Effect, by = 1): Patch => (c) => {
  const e = ord(c).effect as Record<string, number>;
  e[key] = (e[key] ?? 0) + by;
};
const free: Patch = (c) => void (ord(c).free = true);

const RULES: Record<string, Rule> = {
  slug: { text: 'Deal 4 damage to an enemy.', patch: bump('damage') },
  stoke: { text: 'Add 2 Heat to any unit. Free: playing it does not use the turn.', patch: free },
  coolant: { text: 'Remove all Heat from an ally and repair 3.', patch: bump('repair') },
  paint: { text: 'Lock-on: the next hit on an enemy is doubled. Free: playing it does not use the turn.', patch: free },
  jammer: { text: 'Jam: add 3 to an enemy Cycle timer.', patch: bump('jam') },
  overclock: { text: 'Reduce an ally Cycle timer by 3.', patch: bump('overclock') },
  acid: { text: 'Corrode 4: damage each turn, decaying by 1. Bypasses Plating.', patch: bump('corrode') },
  'heavy-shell': { text: 'Deal 6 damage to an enemy.', patch: bump('damage') },
  'patch-kit': { text: 'Repair 4 Hull on an ally.', patch: bump('repair') },
  scrambler: { text: 'Jam: add 4 to an enemy Cycle timer.', patch: bump('jam') },
  'marked-shot': { text: 'Deal 3 damage to an enemy, then Lock-on.', patch: bump('damage') },
  'scrap-cannon': { text: 'Use up to 3 Scrap from your hand: deal 4 damage to an enemy for each.', patch: bump('scrapDamage') },
  haul: { text: 'Add 4 Scrap to your hand.', patch: bump('gainScrap') },
  weld: { text: 'Repair 4 Hull on an ally.', patch: bump('repair') },
  tempo: { text: 'Reduce every ally Cycle timer by 2.', patch: bump('overclockAllies') },
  thermite: { text: 'Deal 3 damage and add 2 Heat to an enemy.', patch: bump('damage') },
  'welded-plate': { text: 'Plating +3.', patch: (c) => void ((c as { rig: { plating: number } }).rig.plating += 1) },
  'spare-arm': { text: '+2 Power.', patch: (c) => void ((c as { rig: { power: number } }).rig.power += 1) },
  'scrap-feeder': { text: 'Adds 1 Scrap to your hand each time this mech attacks, while you hold fewer than 3. +1 Power.', patch: (c) => void ((c as { rig: { power?: number } }).rig.power = 1) },
  ballast: { text: '+4 Hull now and to its maximum.', patch: (c) => void ((c as { rig: { hull: number } }).rig.hull += 1) },
  'tow-winch': { text: 'After this mech attacks, the rearmost enemy in its lane is pulled to the front. Plating +1.', patch: (c) => void ((c as { rig: { plating?: number } }).rig.plating = 1) },
  'spite-spikes': { text: 'Retaliate +2.', patch: (c) => void ((c as { rig: { retaliate: number } }).rig.retaliate += 1) },
  'hymn-mending': { text: 'At the end of each turn, repair every ally 2.', patch: (c) => void ((c as { hymn: { mend: number } }).hymn.mend += 1) },
  'hymn-marching': { text: 'Your mechs have +2 Power.', patch: (c) => void ((c as { hymn: { power: number } }).hymn.power += 1) },
  'hymn-lullaby': { text: 'Enemy Cycle timers do not tick. Lasts 3 turns. Used up.', patch: (c) => void ((c as { turns: number }).turns += 1) },
  'hymn-descant': { text: 'Drones have +3 Power and +1 Hull.', patch: (c) => void ((c as { hymn: { dronePower: number } }).hymn.dronePower += 1) },
  'hymn-requiem': { text: 'When an ally is destroyed, the unit that destroyed it takes 4 damage.', patch: (c) => void ((c as { hymn: { requiem: number } }).hymn.requiem += 1) },
  'lance-forward': { text: '+4 Power, but takes +1 damage from every hit.', patch: (c) => void ((c as { stance: { power: number } }).stance.power += 1) },
  guard: { text: 'Plating 3.', patch: (c) => void ((c as { stance: { plating: number } }).stance.plating += 1) },
  overdrive: { text: 'Attacks twice each action. +1 Power.', patch: (c) => void ((c as { stance: { power?: number } }).stance.power = 1) },
  'cold-iron': { text: '+3 Power, but gains no Heat and gets no Power from Heat.', patch: (c) => void ((c as { stance: { power: number } }).stance.power += 1) },
  sharpshooter: { text: 'Snipe: hits the rearmost enemy.', patch: (c) => void ((c as { stance: { power: number } }).stance.power += 1) },
  duelist: { text: 'Each enemy it hits is locked on: the next hit on it is doubled. +1 Power.', patch: (c) => void ((c as { stance: { power?: number } }).stance.power = 1) },
};

/** Whether the card can still be tuned up. */
export const canUpgrade = (card: CardDef): boolean => !card.upgraded && (card.kind === 'unit' || card.id in RULES);

/** The Hull an upgrade gives a mech card. */
export const UPGRADE_HULL = 2;

/** The upgraded form of a card, or null when it is already upgraded. Pure: the original is untouched. */
export function upgradeCard(card: CardDef): CardDef | null {
  if (!canUpgrade(card)) return null;
  const copy = structuredClone(card);
  copy.upgraded = true;
  if (copy.kind === 'unit') {
    const u = copy as UnitCard;
    u.unit.hull += UPGRADE_HULL;
    u.unit.mods = [...(u.unit.mods ?? []), 'Tuned up'];
    if (u.hullNow !== undefined) u.hullNow += UPGRADE_HULL;
    u.text = `${u.text} Tuned up: +${UPGRADE_HULL} Hull.`;
    return copy;
  }
  const rule = RULES[card.id];
  rule.patch(copy);
  if (copy.kind === 'stance' && copy.id === 'sharpshooter') delete (copy.stance as { power?: number }).power;
  copy.text = rule.text;
  copy.name = `${card.name}+`;
  copy.id = `${card.id}+`;
  return copy;
}

/** Both forms in one line for a preview: "Slug Round: Deal 3 damage to an enemy. becomes Deal 4 damage to an enemy." */
export function describeUpgrade(card: CardDef): string {
  const up = upgradeCard(card);
  if (!up) return `${card.name} is already tuned up.`;
  if (card.kind === 'unit') return `${card.unit.name} gains ${UPGRADE_HULL} Hull for good.`;
  return `${card.text} becomes: ${up.text}`;
}
