import { Keywords, Unit, UnitDef } from '../core/types';
import { MAX_DRONES } from '../core/battle';

/**
 * One table for every keyword and game term. The chips on plates, the inspect view
 * and the How to play glossary all read it, so they cannot disagree.
 */
export interface Term {
  key: string;
  name: string;
  /** Chip text for a value (the number, or true). */
  chip: (v: number | string | boolean) => string;
  /** Plain-words rule. */
  text: (v: number | string | boolean) => string;
}

const n = (v: unknown): number => (typeof v === 'number' ? v : 1);
const t = (key: string, name: string, chip: Term['chip'], text: Term['text']): Term => ({ key, name, chip, text });
const flag = (key: string, name: string, text: string): Term => t(key, name, () => name, () => text);
const valued = (key: string, name: string, text: (v: number) => string): Term => t(key, name, (v) => (typeof v === 'number' ? `${name} ${v}` : name), (v) => text(n(v)));

export const KEYWORDS: Term[] = [
  valued('plating', 'Plating', (v) => `A hit or heat vent that deals less than ${v} damage does nothing. Retaliate, Riposte and Corrode go straight through.`),
  valued('retaliate', 'Retaliate', (v) => `Whoever attacks this unit takes ${v} damage back.`),
  flag('barrage', 'Barrage', 'Its attacks hit every enemy in the lane in front of it.'),
  flag('snipe', 'Snipe', 'Its attacks hit the rearmost enemy in the lane instead of the front one.'),
  flag('sweep', 'Sweep', 'Its attacks hit the front enemy in both lanes.'),
  valued('riposte', 'Riposte', (v) => `If an attacker hits this unit for less than its current Power, the attacker takes ${v} damage.`),
  flag('purge', 'Purge', 'When it overheats, the vent hits every enemy instead of its neighbours.'),
  valued('grit', 'Grit', (v) => `Gains ${v} Power each time it takes damage and survives.`),
  valued('scrapper', 'Scrapper', (v) => `Adds ${v} Scrap ${v === 1 ? 'card' : 'cards'} to your hand each time it attacks.`),
  valued('absorb', 'Absorb', (v) => `When an opposing unit is destroyed, gains ${v} Power and repairs 3 Hull.`),
  flag('secondWind', 'Second Wind', 'The first time it would be destroyed with no Heat, it comes back at half Hull.'),
  flag('hangar', 'Hangar', `Launches a Drone each time it acts, up to ${MAX_DRONES} on a side.`),
  valued('harmony', 'Harmony', (v) => `Has ${v} extra Power for each Drone on its side.`),
  valued('mender', 'Mender', (v) => `Repairs every other ally by ${v} each time it acts.`),
  flag('choirShield', 'Choir Shield', 'While a Drone is on its side, the Drone takes its damage instead.'),
  t('multi', 'Attacks', (v) => `Attacks x${n(v)}`, (v) => `Attacks ${n(v)} times each time it acts.`),
  flag('split', 'Split', 'When destroyed, it breaks into two halves, each with half its Hull.'),
  valued('ward', 'Ward', (v) => `Whoever attacks it takes ${v} damage back, unless its Cycle timer is 2 or less.`),
  t('tether', 'Tether', () => 'Tether', () => 'Units sharing a tether raise each other at the end of the turn, unless every one of them falls in the same turn.'),
  flag('furnace', 'Furnace', 'Gains 1 Heat each time it is hit.'),
];

/** Game terms that are not keywords on a unit. Shown in How to play and in inspect. */
export const TERMS: { key: string; name: string; text: string }[] = [
  { key: 'cycle', name: 'Cycle', text: 'The big number on a unit: turns until it acts. It drops by 1 at the end of every turn. At 0 the unit attacks, then starts over.' },
  { key: 'hull', name: 'Hull', text: 'A unit\'s health. At 0 it is destroyed. If your Ace is destroyed, the climb is over.' },
  { key: 'power', name: 'Power', text: 'How much damage its attack deals. Heat adds to it.' },
  { key: 'heat', name: 'Heat', text: 'Builds as a unit attacks or is stoked. Each Heat adds 1 Power. At its Heat cap it overheats: it vents damage equal to its Heat onto its neighbours (left, right and the unit in the same slot of the other lane), and its next action is delayed by one full Cycle.' },
  { key: 'lockon', name: 'Lock-on', text: 'The next direct hit on this unit deals double damage.' },
  { key: 'jam', name: 'Jam', text: 'Adds turns to a unit\'s Cycle, so it acts later.' },
  { key: 'corrode', name: 'Corrode', text: 'Damage at the end of each turn that shrinks by 1 every turn. It ignores Plating.' },
  { key: 'resupply', name: 'Resupply', text: 'Throws away your whole hand and draws a new one. It charges by 1 each turn. When it is full, Resupply is free. Otherwise it uses your turn.' },
  { key: 'hold', name: 'Hold', text: 'End the turn without playing a card.' },
  { key: 'drone', name: 'Drone', text: 'A small unit launched by Hangar. Each side keeps at most two.' },
  { key: 'scrap', name: 'Scrap', text: 'A free card that repairs 2 Hull on an ally and is used up.' },
  { key: 'free', name: 'Free', text: 'A card marked Free does not use your turn.' },
  { key: 'exhaust', name: 'Used up', text: 'A card marked Used up leaves the fight once played.' },
  { key: 'wave', name: 'Wave', text: 'Enemies arrive in waves. The counter at the top says how many turns until the next one. If the field is empty, it comes at once.' },
  { key: 'injured', name: 'Injured', text: 'A wingmate that was destroyed in the last fight. It deploys at half Hull next time.' },
  { key: 'ace', name: 'Ace', text: 'Your pilot\'s own mech. It starts every fight on the board.' },
  { key: 'boss', name: 'Boss', text: 'A larger enemy that guards the end of a band.' },
  { key: 'watch', name: 'The Watch', text: 'Whoever wins the last fight holds the Watch. Next climb, that pilot and their two strongest wingmates are the final boss.' },
];

const byKey = new Map(KEYWORDS.map((k) => [k.key, k]));

export interface KeywordLine {
  key: string;
  chip: string;
  name: string;
  text: string;
}

/** The keywords a unit has, in table order. */
export function keywordLines(kw: Keywords | undefined): KeywordLine[] {
  const out: KeywordLine[] = [];
  const have = (kw ?? {}) as Record<string, number | boolean | string | undefined>;
  for (const term of KEYWORDS) {
    const v = have[term.key];
    if (v === undefined || v === false || v === 0) continue;
    out.push({ key: term.key, chip: term.chip(v), name: term.name, text: term.text(v) });
  }
  return out;
}

export const termByKey = (key: string): Term | undefined => byKey.get(key);

/** Live statuses on a unit on the board. */
export function statusLines(u: Unit): KeywordLine[] {
  const out: KeywordLine[] = [];
  const find = (key: string) => TERMS.find((x) => x.key === key)!;
  if (u.lockOn) out.push({ key: 'lockon', chip: 'Lock-on', name: 'Lock-on', text: find('lockon').text });
  if (u.corrode > 0) out.push({ key: 'corrode', chip: `Corrode ${u.corrode}`, name: 'Corrode', text: `Takes ${u.corrode} damage at the end of this turn, then ${Math.max(0, u.corrode - 1)} the next. It ignores Plating.` });
  if (u.spent) out.push({ key: 'spent', chip: 'Wind spent', name: 'Second Wind used', text: 'Its Second Wind has already been used this fight.' });
  return out;
}

export const unitChips = (def: UnitDef): string[] => keywordLines(def.keywords).map((k) => k.chip);
