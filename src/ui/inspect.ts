import { unitKeywords, unitMaxHull, unitPower } from '../core/battle';
import { describeBonus, frameStats } from '../core/pilot';
import { cardHull } from '../core/run';
import { ActiveHymn, CardDef, Lanes, Unit, UnitDef, wreckedHull } from '../core/types';
import { h } from './dom';
import { gearChips, keywordLines, statusLines, TERMS } from './keywords';
import { pushLayer } from './layers';
import { settings } from './settings';
import { cardFace, unitFace, unitPlate } from './plates';

interface Line {
  name: string;
  text: string;
}

const term = (key: string): string => TERMS.find((t) => t.key === key)!.text;

type Stat = 'hull' | 'power' | 'cycle' | 'heatCap';

/** "9 +2 Mako": the frame's number and what the pilot adds, or '' for a mech with no bonus on that stat. */
function fromPilot(def: UnitDef, stat: Stat): string {
  const b = def.bonus?.[stat];
  if (!b) return '';
  return ` (${frameStats(def)[stat]} ${b > 0 ? '+' : ''}${b} ${def.pilot ?? 'pilot'})`;
}

/** The pilot, what they add to the mech and the skill they bring. */
function pilotLines(def: UnitDef, state?: string): Line[] {
  if (!def.pilot || def.ace === undefined && !def.skill && !def.bonus) return [];
  const out: Line[] = [];
  const bonus = describeBonus(def.bonus);
  if (def.bonus) out.push({ name: `Pilot: ${def.pilot}${bonus ? ` (${bonus})` : ''}`, text: `${bonus ? `Adds ${bonus} to the frame. ` : ''}${term('pilot')}` });
  if (def.skill) out.push({ name: `Skill: ${def.skill.name} (cooldown ${def.skill.cooldown})`, text: `${def.skill.text} ${state ?? ''}`.trim() });
  return out;
}

function defLines(def: UnitDef, extra: { wrecked?: boolean; hull?: number } = {}): Line[] {
  const max = extra.wrecked ? wreckedHull(def.hull) : def.hull;
  const now = Math.min(extra.hull ?? max, max);
  const out: Line[] = [
    { name: `Cycle ${def.cycle}${fromPilot(def, 'cycle')}`, text: term('cycle') },
    { name: now < def.hull ? `Hull ${now} of ${max}` : `Hull ${def.hull}${fromPilot(def, 'hull')}`, text: `${term('hull')}${now < max ? ' ' + term('carry') : ''}` },
    { name: `Power ${def.power}${fromPilot(def, 'power')}`, text: term('power') },
  ];
  out.push(...pilotLines(def));
  if (def.heatCap > 0) {
    out.push({ name: `Heat cap ${def.heatCap}${fromPilot(def, 'heatCap')}`, text: `${term('heat')}${def.heatPerAttack > 0 ? ` This unit gains ${def.heatPerAttack} Heat each time it attacks.` : ' This unit does not heat up by attacking.'}` });
  }
  for (const k of keywordLines(def.keywords)) out.push({ name: k.name === 'Attacks' ? k.chip : k.chip, text: k.text });
  if (def.mods?.length) out.push({ name: `Mods: ${def.mods.join(', ')}`, text: 'Parts bolted on at salvage. Their bonuses are already in the numbers above.' });
  if (def.ace) out.push({ name: 'Ace', text: term('ace') });
  if (def.boss) out.push({ name: 'Boss', text: term('boss') });
  if (extra.wrecked) out.push({ name: 'Wrecked', text: term('wrecked') });
  return out;
}

function liveLines(u: Unit, lanes: Lanes, hymn: ActiveHymn | null): Line[] {
  const power = unitPower(u, lanes, hymn);
  const max = unitMaxHull(u, hymn);
  const st = u.stance?.stance;
  const heatPower = st?.cold ? 0 : u.heat;
  const extra = power - u.def.power - heatPower - u.bonusPower;
  const rigPower = u.rigs.reduce((n, r) => n + (r.rig.power ?? 0), 0);
  const fromGear = rigPower + (st?.power ?? 0);
  const harmony = extra - fromGear;
  const out: Line[] = [
    { name: `Cycle: acts in ${u.timer}`, text: `${term('cycle')} Its full Cycle is ${u.def.cycle}${fromPilot(u.def, 'cycle')}.` },
    { name: `Hull ${u.hull} of ${max}${fromPilot(u.def, 'hull')}`, text: term('hull') },
    { name: `Power ${power}${fromPilot(u.def, 'power')}`, text: `Base ${u.def.power}${u.def.bonus?.power ? ` (including ${u.def.bonus.power > 0 ? '+' : ''}${u.def.bonus.power} from ${u.def.pilot})` : ''}${heatPower ? `, +${heatPower} from Heat` : ''}${u.bonusPower ? `, +${u.bonusPower} gained this fight` : ''}${fromGear ? `, ${fromGear > 0 ? '+' : ''}${fromGear} from Rigs and Stance` : ''}${harmony > 0 ? `, +${harmony} from Harmony` : ''}${harmony < 0 ? `, ${harmony} from the Hymn` : ''}. ${term('power')}` },
  ];
  out.push(...pilotLines(u.def, u.def.skill ? (u.cd > 0 ? `Ready again in ${u.cd} ${u.cd === 1 ? 'turn' : 'turns'}.` : 'Ready.') : undefined));
  for (const g of gearChips(u)) out.push({ name: `${g.kind === 'rig' ? 'Rig' : 'Stance'}: ${g.name}`, text: `${g.text} ${term(g.kind)}` });
  if (u.def.heatCap > 0) out.push({ name: `Heat ${u.heat} of ${u.def.heatCap}${fromPilot(u.def, 'heatCap')}`, text: `${term('heat')}${u.def.heatPerAttack > 0 ? ` It gains ${u.def.heatPerAttack} Heat each time it attacks.` : ''}` });
  for (const s of statusLines(u)) out.push({ name: s.chip, text: s.text });
  for (const k of keywordLines(unitKeywords(u))) out.push({ name: k.chip, text: k.text });
  if (u.def.mods?.length) out.push({ name: `Mods: ${u.def.mods.join(', ')}`, text: 'Parts bolted on at salvage. Their bonuses are already in the numbers above.' });
  if (u.def.ace) out.push({ name: 'Ace', text: term('ace') });
  if (u.def.boss) out.push({ name: 'Boss', text: term('boss') });
  if (u.wrecked) out.push({ name: 'Wrecked', text: term('wrecked') });
  return out;
}

function cardLines(card: CardDef): Line[] {
  if (card.kind === 'unit') return [{ name: 'Mech card', text: `${card.text} Play it into any open slot of a lane. It deploys with the Hull shown.` }, ...defLines(card.unit, { wrecked: card.wrecked, hull: cardHull(card) })];
  if (card.kind === 'rig') return [{ name: 'Rig', text: `${card.text} Play it on one of your mechs.` }, { name: 'Rig rules', text: term('rig') }];
  if (card.kind === 'hymn') return [{ name: `Hymn, ${card.turns} turns`, text: `${card.text} Drop it anywhere on the board.${card.exhaust ? ' It is used up once sung.' : ''}` }, { name: 'Hymn rules', text: term('hymn') }];
  if (card.kind === 'stance') return [{ name: 'Stance', text: `${card.text} Play it on one of your mechs.` }, { name: 'Stance rules', text: term('stance') }];
  const out: Line[] = [{ name: 'Ordnance', text: `${card.text} Target: ${card.target === 'enemy' ? 'an enemy unit' : card.target === 'ally' ? 'one of your units' : 'any unit'}.` }];
  const e = card.effect;
  if (card.free) out.push({ name: 'Free', text: term('free') });
  if (card.exhaust) out.push({ name: 'Used up', text: term('exhaust') });
  if (e.lockOn) out.push({ name: 'Lock-on', text: term('lockon') });
  if (e.jam) out.push({ name: 'Jam', text: term('jam') });
  if (e.corrode) out.push({ name: 'Corrode', text: term('corrode') });
  if (e.heat || e.coolant) out.push({ name: 'Heat', text: term('heat') });
  if (e.gainScrap || e.scrapDamage) out.push({ name: 'Scrap', text: term('scrap') });
  if (e.damage || e.scrapDamage) out.push({ name: 'Plating', text: 'Plating ignores a hit that deals less than its number. Hits are checked one at a time.' });
  return out;
}

/** A button in the details panel that does something to the thing shown. */
export interface InspectAction {
  label: string;
  note: string;
  onClick: () => void;
}

/** Opens `face` enlarged where `source` sits, with every line explained below it. Tap away or Escape closes it. */
export function inspectRaw(source: HTMLElement, face: HTMLElement, lines: Line[], wide: number): void {
  open(source, face, lines, wide);
}

function open(source: HTMLElement, face: HTMLElement, lines: Line[], wide: number, act?: InspectAction): void {
  const rf = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 10;
  const faceW = face.classList.contains('unit') ? 172 : 118;
  const target = Math.min(vw - 2 * margin - 16, wide * Math.max(1, rf));
  const zoom = Math.max(1, target / (faceW * rf));
  const wrap = h('div', { class: 'inspect-wrap', onpointerdown: (ev: Event) => { if (ev.target === wrap) release(); } });
  const holder = h('div', { class: 'inspect-face', style: `zoom:${zoom}` }, face);
  const list = h('ul', { class: 'inspect-lines' }, lines.map((l) => h('li', {}, h('b', { text: l.name }), ' ', l.text)));
  const panel = h('div', { class: 'inspect', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Details' }, holder,
    act ? h('button', { class: 'inspect-act', type: 'button', text: act.label, onclick: () => { release(); act.onClick(); } }) : null,
    act ? h('p', { class: 'inspect-act-note', text: act.note }) : null,
    list,
    h('button', { class: 'inspect-x', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: () => release() }));
  wrap.append(panel);
  const release = pushLayer(wrap, () => release());
  // Grow out of the source: measure after layout, then place so the face sits over the original.
  const r = source.getBoundingClientRect();
  const pw = panel.offsetWidth;
  const ph = Math.min(panel.offsetHeight, vh - 2 * margin);
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const left = Math.max(margin, Math.min(vw - pw - margin, cx - pw / 2));
  const top = Math.max(margin, Math.min(vh - ph - margin, cy - ph / 2));
  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;
  panel.style.maxHeight = `${vh - 2 * margin}px`;
  if (!settings().reduceMotion) {
    const dx = cx - (left + pw / 2);
    const dy = cy - (top + ph / 2);
    panel.animate([{ transform: `translate(${dx}px,${dy}px) scale(${Math.min(0.5, r.width / pw)})`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  (panel.querySelector('.inspect-x') as HTMLElement).focus({ preventScroll: true });
}

/** A unit on the board. */
export function inspectUnit(source: HTMLElement, u: Unit, lanes: Lanes, hymn: ActiveHymn | null = null, act?: InspectAction): void {
  open(source, unitPlate(u, lanes, { big: true, hymn }), liveLines(u, lanes, hymn), 290, act);
}

/** The Hymn being sung: its card enlarged, with the turns left. */
export function inspectHymn(source: HTMLElement, active: ActiveHymn): void {
  open(source, cardFace(active.card), [{ name: `${active.left} ${active.left === 1 ? 'turn' : 'turns'} left`, text: `${active.card.text} It started at ${active.card.turns} turns and loses one at the end of each turn.` }, { name: 'Hymn rules', text: term('hymn') }], 230);
}

/** A card, wherever it is shown. */
export function inspectCard(source: HTMLElement, card: CardDef, o: { ace?: boolean; def?: UnitDef } = {}): void {
  if (card.kind === 'unit') {
    const def = o.def ?? card.unit;
    open(source, unitFace(def, { ace: o.ace, wrecked: card.wrecked, hull: cardHull(card) }), cardLines({ ...card, unit: def }), 250);
  } else open(source, cardFace(card), cardLines(card), 230);
}

/** A mech that is only a frame (the ace in the deck view, a wave preview). */
export function inspectDef(source: HTMLElement, def: UnitDef, o: { ace?: boolean; wrecked?: boolean; hull?: number } = {}): void {
  open(source, unitFace(def, { ace: o.ace ?? def.ace, wrecked: o.wrecked, hull: o.hull }), defLines(def, { wrecked: o.wrecked, hull: o.hull }), 250);
}
