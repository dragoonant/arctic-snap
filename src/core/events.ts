/**
 * Story events: a picture, a few sentences and two or three choices. Each choice states its cost and its outcome, or its
 * odds, in words the player can read before taking it. The rules that carry an outcome out live in `Run`.
 */

/** One thing an outcome does. */
export type Fx =
  /** Hull lost (negative) or gained (positive) by the ace, one random wingmate mech, or every mech. Nothing drops below 1. */
  | { t: 'hull'; who: 'ace' | 'wing' | 'squad'; n: number }
  | { t: 'salvage'; n: number }
  /** A random card of this kind joins the deck: a piece of ordnance, or a house card (Rig, Hymn or Stance). */
  | { t: 'card'; pool: 'ordnance' | 'house' }
  /** A random mod; the player picks the mech it goes on. */
  | { t: 'mod' }
  /** The player picks one card to lose (never the ace). */
  | { t: 'lose'; how: 'pick' | 'random' }
  /** Every Wrecked mech is rebuilt: no longer Wrecked, and back to full Hull. */
  | { t: 'unwreck' }
  /** The ace has this bonus in the next fight only. */
  | { t: 'buff'; stat: 'power' | 'plating' | 'cycle'; n: number }
  /** One card is tuned up: the player picks, or a random one. */
  | { t: 'upgrade'; how: 'pick' | 'random' };

/** Something the player must have to take a choice; the button says why it is off when it is not met. */
export type Need = { t: 'salvage'; n: number } | { t: 'wrecked' } | { t: 'cards'; n: number } | { t: 'hurt' } | { t: 'upgradable' };

export interface Gamble {
  /** `[2, 3]` is "2 in 3". */
  odds: [number, number];
  win: Fx[];
  lose: Fx[];
  winText: string;
  loseText: string;
}

export interface EventChoice {
  /** What the button says, short. */
  label: string;
  /** What happens for certain. */
  sure?: Fx[];
  /** Or a roll. A choice has one or the other. */
  gamble?: Gamble;
  /** What the story says happened, for a sure choice. */
  done?: string;
  needs?: Need[];
}

export interface EventDef {
  id: string;
  /** A band name, or `any`. */
  band: string;
  title: string;
  /** Two to four sentences. */
  text: string;
  choices: EventChoice[];
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** One effect in plain words, for the preview on a button. `ace` is the ace's name. */
export function describeFx(fx: Fx, ace: string): string {
  switch (fx.t) {
    case 'hull': {
      const who = fx.who === 'ace' ? ace : fx.who === 'wing' ? 'a random wingmate mech (the ace, if you have none)' : 'every mech';
      return fx.n < 0 ? `${who} loses ${plural(-fx.n, 'Hull', 'Hull')}` : `${who} repairs ${fx.n} Hull`;
    }
    case 'salvage':
      return fx.n < 0 ? `pay ${-fx.n} Salvage` : `gain ${fx.n} Salvage`;
    case 'card':
      return fx.pool === 'ordnance' ? 'gain a random piece of ordnance' : 'gain a random house card';
    case 'mod':
      return 'gain a random mod (you pick the mech)';
    case 'lose':
      return fx.how === 'pick' ? 'lose one card of your choice' : 'lose one random card';
    case 'unwreck':
      return 'every Wrecked mech is rebuilt at full Hull';
    case 'buff':
      return `${ace} has ${fx.stat === 'cycle' ? `${fx.n} Cycle` : `+${fx.n} ${fx.stat === 'power' ? 'Power' : 'Plating'}`} in your next fight`;
    case 'upgrade':
      return fx.how === 'pick' ? 'tune up one card of your choice' : 'tune up one random card';
  }
}

/** A list of effects in one line. */
export const describeList = (fx: Fx[], ace: string): string => fx.map((f) => describeFx(f, ace)).join('; ');
const list = describeList;

const needText = (n: Need): string => (n.t === 'salvage' ? `Needs ${n.n} Salvage` : n.t === 'wrecked' ? 'No mech is Wrecked' : n.t === 'cards' ? `Needs ${n.n} cards in the deck` : n.t === 'hurt' ? 'Nobody is hurt' : 'Every card is already tuned up');

/** What a choice does, as the sentence under its button. The first letter is a capital. */
export function previewChoice(choice: EventChoice, ace: string): string {
  const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
  if (choice.gamble) {
    const g = choice.gamble;
    const [n, d] = g.odds;
    return `${n} in ${d}: ${list(g.win, ace) || 'nothing happens'}. Otherwise: ${list(g.lose, ace) || 'nothing happens'}.`;
  }
  return `${cap(list(choice.sure ?? [], ace) || 'Nothing happens')}.`;
}

export { needText };
