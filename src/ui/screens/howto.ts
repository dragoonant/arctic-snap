import { Screen, nav } from '../app';
import { button, h, plate } from '../dom';
import { KEYWORDS, TERMS } from '../keywords';
import { Unit, UnitDef } from '../../core/types';
import { cardFace, figureUnit, hoistSvg, icon } from '../plates';
import { SLUG_CARD } from './sample';
import { HYMNS, RIGS, STANCES } from '../../data/content';

const GLOSS_VALUE = new Set(['plating', 'retaliate', 'riposte', 'grit', 'scrapper', 'absorb', 'harmony', 'mender', 'ward', 'multi']);
const def = (id: string, name: string, over: Partial<UnitDef> = {}): UnitDef => ({ id, name, hull: 8, power: 2, cycle: 3, heatCap: 4, heatPerAttack: 1, color: 0x9c4b2b, ...over });
const sample = (d: UnitDef, side: 'player' | 'enemy', timer: number, hull = d.hull, heat = 0): Unit => ({ uid: Math.floor(Math.random() * 1e6), def: d, side, hull, timer, heat, lockOn: false, corrode: 0, bonusPower: 0, cd: 0, shield: 0, aim: false, rigs: [], stance: null });
const lanes = { player: [[], []], enemy: [[], []] };

export function howtoScreen(): Screen {
  const mine = def('potluck', 'Potluck', { color: 0xc98a3a, ace: true, pilot: 'Mako', hull: 9 });
  const piloted = def('potluck-p', 'Potluck', { color: 0xc98a3a, ace: true, pilot: 'Mako', hull: 11, skill: { id: 'jury-rig', name: 'Jury-Rig', text: 'Repair 1.', cooldown: 6, target: 'none', effect: { repair: 1 } } });
  const foe = def('tithe-raider', 'Tithe Raider', { color: 0x9c4b2b, hull: 4, heatCap: 3, heatPerAttack: 0 });
  const lamps = (on: number, cap: number): HTMLElement => h('span', { class: 't-heat big' }, Array.from({ length: cap }, (_, i) => h('i', { class: `pip${i < on ? ' on' : ''}${i < on && on >= cap - 1 ? ' hot' : ''}` }, icon('pip'))));
  /** A mech as it stands on the fight board (D42), on a patch of floor. */
  const fig = (u: Unit, l: typeof lanes): HTMLElement => h('div', { class: 'bay ill-fig' }, figureUnit(u, l));
  const step = (n: number, title: string, text: string, art: HTMLElement): HTMLElement =>
    plate('panel step', {}, h('div', { class: 'step-art' }, art), h('div', { class: 'step-text' }, h('span', { class: 'slotnum' }, h('b', { class: 'st', text: String(n) })), h('h3', { class: 'st', text: title }), h('p', { text })));
  const steps = [
    step(1, 'Play one card', 'Each turn you may play one card from your hand: drag it onto a target, or tap it and then tap a target. Mech cards go into an open slot in either lane. Ordnance cards hit a unit. Moving your own units between slots is free.', h('div', { class: 'ill' }, cardFace(SLUG_CARD), h('span', { class: 'arrow', 'aria-hidden': 'true', text: '➜' }), fig(sample(foe, 'enemy', 3, 4), lanes))),
    step(2, 'Timers tick down', 'After your card, the Cycle number in the hexagon under every unit drops by 1. A red number means it acts next turn.', h('div', { class: 'ill' }, fig(sample(mine, 'player', 2), lanes), h('span', { class: 'arrow', 'aria-hidden': 'true', text: '➜' }), fig(sample(mine, 'player', 1), lanes))),
    step(3, 'Units at 0 act, enemies first', 'When a Cycle reaches 0 the unit attacks the front enemy in its lane, then starts its Cycle again. Enemies at 0 act before your mechs do, so a mech they destroy never gets its attack. Move a healthy mech to the front before the red numbers hit.', h('div', { class: 'ill' }, fig(sample(mine, 'player', 0), lanes), h('span', { class: 'arrow', 'aria-hidden': 'true', text: '➜' }), fig(sample(foe, 'enemy', 3, 2), lanes))),
    step(4, 'Heat', 'Attacking builds Heat. Each Heat adds 1 Power, but at the cap the unit overheats and vents its Heat as damage onto its neighbours, and loses a whole Cycle.', h('div', { class: 'ill col' }, lamps(2, 5), lamps(4, 5))),
    step(5, 'Resupply', 'The hoist charges by one crate each turn. When it is full, Resupply throws away your hand and draws a fresh one for free. Before that it still works, but it uses your turn.', h('div', { class: 'ill hoist-ill' }, hoistSvg(3, 4))),
    step(6, 'Pilots and skills', 'A pilot adds a bonus to their mech (the numbers show the total) and a skill. When the skill is ready the mech glows and says "Skill ready": tap the mech, then tap a target (or tap the mech again if it needs none). It costs no turn, then cools down; the small dark badge counts the turns. A jammed mech cannot use it. Hold a mech still, or right-click it, for its details.', h('div', { class: 'ill' }, fig(sample(piloted, 'player', 2), lanes))),
    step(7, 'Rigs, Hymns and Stances', 'Each house has its own kind of card. A Rig bolts onto one of your mechs and stays (two at most). A Hymn plays to the whole board for a few turns, one at a time. A Stance sets one mech\'s manner of fighting; a new one replaces the old.', h('div', { class: 'ill' }, cardFace(RIGS[0]), cardFace(HYMNS[0]), cardFace(STANCES[0]))),
    step(8, 'Damage stays', 'Nothing is repaired between fights: every mech carries its Hull into the next one. A wingmate that is destroyed comes back Wrecked, with half its Hull ceiling; destroyed again, the mech is gone and its pilot waits for another seat. Open the details of a wingmate (tap it twice) and press Withdraw to pull it off the board before that happens: it is free, and its card goes to your discard pile. A stop can repair the whole squad instead of its reward, and every band boss you beat repairs everyone.', h('div', { class: 'ill' }, fig({ ...sample(mine, 'player', 2, 3), wrecked: true }, lanes))),
    step(9, 'Waves and the Watch', 'Enemies come in waves; the sign at the top says when the next one lands. Clear every wave to win the fight. Win the last fight of the climb and your pilot holds the Watch: next climb, you are the boss at the top.', h('div', { class: 'ill' }, h('span', { class: 'bignum st', text: '2' }), h('span', { class: 'ill-cap', text: 'turns to the next wave' }))),
  ];
  const glossary = plate(
    'panel glossary',
    {},
    h('h2', { class: 'st', text: 'Glossary' }),
    h('p', { class: 'sub', text: 'Every term in the game, in plain words. Tap any card or mech in a fight to see the ones it uses.' }),
    h('dl', {}, [...TERMS.map((t) => [h('dt', { class: 'st', text: t.name }), h('dd', { text: t.text })]), ...KEYWORDS.map((k) => [h('dt', { class: 'st', text: k.name }), h('dd', { text: k.text(GLOSS_VALUE.has(k.key) ? 'N' : true) })])]),
  );
  const el = h(
    'div',
    { class: 'screen howto' },
    h('header', { class: 'bar' }, h('div', {}, h('h1', { class: 'st', text: 'How to play' }), h('p', { text: 'One turn, nine steps. Then the glossary.' })), button('Back', () => nav.title(), { cls: 'small pale' })),
    h('div', { class: 'howto-body' }, h('div', { class: 'steps' }, steps), glossary),
  );
  return { el };
}
