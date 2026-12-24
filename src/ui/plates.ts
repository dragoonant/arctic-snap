import { unitKeywords, unitMaxHull, unitPower } from '../core/battle';
import { describeBonus } from '../core/pilot';
import { cardHull } from '../core/run';
import { ActiveHymn, CardDef, Lanes, OrdnanceCard, Unit, UnitDef, wreckedHull } from '../core/types';
import { h, svg } from './dom';
import { figureArt, figureFlip, mechArt, pilotArt } from './art';
import { gearChips, keywordLines, statusLines } from './keywords';

export const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

// ---- icons for ordnance (own drawings, one sprite) ----

const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="i-cannon" viewBox="0 0 64 64"><g fill="currentColor"><path d="M6 24h30l6-5h8v5h8v16h-8v5h-8l-6-5H6z"/><circle cx="14" cy="50" r="6"/><circle cx="34" cy="50" r="6"/></g><g fill="#f0e8d4"><rect x="12" y="29" width="22" height="6"/><circle cx="14" cy="50" r="2.4"/><circle cx="34" cy="50" r="2.4"/></g></symbol>
<symbol id="i-flush" viewBox="0 0 64 64"><g fill="currentColor"><path d="M32 4c9 13 17 22 17 33a17 17 0 0 1-34 0C15 26 23 17 32 4z"/></g><g fill="#f0e8d4"><path d="M32 22l3 9h9l-7 5 3 9-8-6-8 6 3-9-7-5h9z"/></g></symbol>
<symbol id="i-rivet" viewBox="0 0 64 64"><g fill="currentColor"><path d="M10 40a22 22 0 0 1 44 0v6H10z"/><rect x="6" y="46" width="52" height="8" rx="1"/></g><g fill="#f0e8d4"><circle cx="32" cy="33" r="6"/><rect x="29" y="12" width="6" height="12"/></g></symbol>
<symbol id="i-lock" viewBox="0 0 64 64"><g fill="none" stroke="currentColor" stroke-width="6"><circle cx="32" cy="32" r="19"/></g><g fill="currentColor"><rect x="29" y="2" width="6" height="18"/><rect x="29" y="44" width="6" height="18"/><rect x="2" y="29" width="18" height="6"/><rect x="44" y="29" width="18" height="6"/><circle cx="32" cy="32" r="6"/></g></symbol>
<symbol id="i-flame" viewBox="0 0 64 64"><g fill="currentColor"><path d="M34 3c2 12 16 18 16 34a18 18 0 0 1-36 0c0-9 5-14 9-19 1 6 4 8 6 8 1-8-1-14 5-23z"/></g><g fill="#f0e8d4"><path d="M32 33c1 6 8 9 8 15a8 8 0 0 1-16 0c0-4 3-6 5-9 1 3 2 4 3 4z"/></g></symbol>
<symbol id="i-jam" viewBox="0 0 64 64"><g fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"><path d="M6 20c8-8 14 8 22 0s14 8 22 0"/><path d="M6 34c8-8 14 8 22 0s14 8 22 0"/><path d="M6 48c8-8 14 8 22 0s14 8 22 0"/></g></symbol>
<symbol id="i-bolt" viewBox="0 0 64 64"><g fill="currentColor"><path d="M38 2L12 36h16l-4 26 28-38H36z"/></g></symbol>
<symbol id="i-acid" viewBox="0 0 64 64"><g fill="currentColor"><path d="M24 4h16v12l12 30a8 8 0 0 1-7 12H19a8 8 0 0 1-7-12l12-30z"/></g><g fill="#f0e8d4"><circle cx="28" cy="42" r="4"/><circle cx="38" cy="36" r="3"/><circle cx="36" cy="48" r="2.5"/></g></symbol>
<symbol id="i-gear" viewBox="0 0 64 64"><g fill="currentColor"><path d="M26 4h12l2 8 6 3 7-4 8 8-4 7 3 6 8 2v12l-8 2-3 6 4 7-8 8-7-4-6 3-2 8H26l-2-8-6-3-7 4-8-8 4-7-3-6-8-2V26l8-2 3-6-4-7 8-8 7 4 6-3z" transform="scale(.9) translate(4 4)"/></g><circle cx="32" cy="32" r="9" fill="#f0e8d4"/></symbol>
<symbol id="i-mech" viewBox="0 0 64 64"><g fill="currentColor"><rect x="14" y="6" width="36" height="26" rx="8"/><rect x="8" y="34" width="48" height="16" rx="3"/><rect x="14" y="50" width="12" height="10" rx="2"/><rect x="38" y="50" width="12" height="10" rx="2"/></g><rect x="20" y="14" width="24" height="8" rx="2" fill="#f0e8d4"/></symbol>
<symbol id="i-rig" viewBox="0 0 64 64"><g fill="currentColor"><rect x="6" y="14" width="52" height="36" rx="4"/></g><g fill="#f0e8d4"><circle cx="15" cy="23" r="3.4"/><circle cx="49" cy="23" r="3.4"/><circle cx="15" cy="41" r="3.4"/><circle cx="49" cy="41" r="3.4"/><path d="M24 22h16v6H24zM24 36h16v6H24z"/></g></symbol>
<symbol id="i-hymn" viewBox="0 0 64 64"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M6 32c6-14 10-14 13 0s7 14 13 0 7-14 13 0 5 8 13 0"/></g><g fill="currentColor"><circle cx="19" cy="14" r="4"/><circle cx="45" cy="50" r="4"/></g></symbol>
<symbol id="i-stance" viewBox="0 0 64 64"><g fill="currentColor"><path d="M8 52l14-24 8 4 6-20 6 6 10-8-6 22 6 4-12 26h-8l8-18-8-4-8 22z"/></g></symbol>
<symbol id="i-skill" viewBox="0 0 64 64"><g fill="currentColor"><path d="M32 4l7 18 19 2-14 12 5 19-17-10-17 10 5-19L6 24l19-2z"/></g></symbol>
<g id="link"><rect x="-6" y="0" width="12" height="17" rx="6" fill="none" stroke="#9a9086" stroke-width="3.2"/></g>
</defs></svg>`;

let spriteReady = false;
export function ensureSprite(): void {
  if (spriteReady) return;
  spriteReady = true;
  document.body.prepend(svg(SPRITE));
}

export function iconFor(card: OrdnanceCard): string {
  const e = card.effect;
  if (e.scrapDamage) return 'cannon';
  if (e.damage && !e.heat) return e.lockOn ? 'lock' : 'cannon';
  if (e.damage && e.heat) return 'flame';
  if (e.coolant) return 'flush';
  if (e.repair) return 'rivet';
  if (e.lockOn) return 'lock';
  if (e.heat) return 'flame';
  if (e.jam) return 'jam';
  if (e.overclock || e.overclockAllies) return 'bolt';
  if (e.corrode) return 'acid';
  if (e.gainScrap) return 'gear';
  return 'gear';
}

export const icon = (name: string): SVGSVGElement => svg(`<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#i-${name}"/></svg>`);

// ---- art and stand-ins ----

/** A stencilled silhouette plate for units with no picture yet: house colour stripe and initials. */
function standIn(def: UnitDef): SVGSVGElement {
  const c = hex(def.color);
  const wide = def.boss ? 1 : 0;
  return svg(`<svg class="standin" viewBox="0 0 100 100" aria-hidden="true">
    <rect width="100" height="100" fill="#d9d0bb"/>
    <rect y="76" width="100" height="24" fill="${c}"/>
    <g fill="#2a211b" opacity=".86">
      <rect x="${33 - wide * 4}" y="14" width="${34 + wide * 8}" height="26" rx="8"/>
      <rect x="${18 - wide * 6}" y="42" width="${64 + wide * 12}" height="26" rx="5"/>
      <rect x="${28 - wide * 3}" y="68" width="14" height="14" rx="2"/><rect x="${58 + wide * 3}" y="68" width="14" height="14" rx="2"/>
      ${def.ace ? '<rect x="48" y="2" width="4" height="13"/>' : ''}
      ${def.boss ? '<rect x="30" y="8" width="6" height="8"/><rect x="64" y="8" width="6" height="8"/>' : ''}
    </g>
    <rect x="39" y="22" width="22" height="7" rx="2" fill="#d9d0bb"/>
    <text x="6" y="96" font-family="Saira Stencil One, sans-serif" font-size="19" fill="#f3efe3" letter-spacing="1">${initials(def.name)}</text>
  </svg>`);
}

/** The picture box for a unit: its picture if the art map has one, else the stand-in. Pilots get a round portrait. */
export function artEl(def: UnitDef, withPilot = true): HTMLElement {
  const src = mechArt(def.id);
  const box = h('div', { class: 'art' });
  if (src) box.append(h('img', { src, alt: '', draggable: 'false' }));
  else box.append(standIn(def));
  if (withPilot && def.ace) {
    const p = pilotArt(def.id);
    box.append(
      h('span', { class: 'pilot' }, p ? h('img', { src: p, alt: '', draggable: 'false' }) : h('b', { class: 'st', text: (def.pilot ?? '?')[0].toUpperCase() })),
    );
  }
  return box;
}

// ---- unit plate on the board ----

export interface PlateOpts {
  /** The Hymn being sung, for the numbers it changes. */
  hymn?: ActiveHymn | null;
  /** Inspect view: the whole, uncut picture beside the Cycle. */
  big?: boolean;
}

export function unitPlate(u: Unit, lanes: Lanes, opts: PlateOpts = {}): HTMLElement {
  const def = u.def;
  const power = unitPower(u, lanes, opts.hymn ?? null);
  const max = unitMaxHull(u, opts.hymn ?? null);
  const hpPct = Math.max(0, Math.min(100, (u.hull / max) * 100));
  const low = u.hull / max <= 0.5;
  const chips = [...keywordLines(unitKeywords(u)).map((k) => k.chip), ...statusLines(u).map((s) => s.chip)];
  const gear = gearChips(u);
  const lamps = Array.from({ length: def.heatCap }, (_, i) => h('i', { class: `lamp${i < u.heat ? ' on' : ''}${i < u.heat && u.heat >= def.heatCap - 1 ? ' hot' : ''}` }));
  const who = def.ace ? `Ace ${def.pilot ?? ''}` : (def.pilot ?? '');
  const el = h(
    'article',
    {
      class: `plate unit ${u.side === 'player' ? 'ally' : 'foe'}${def.ace ? ' is-ace' : ''}${def.boss ? ' is-boss' : ''}${u.wrecked ? ' is-injured' : ''}${opts.big ? ' big' : ''}`,
      style: `--house:${hex(def.color)}`,
      dataset: { uid: u.uid, side: u.side, hull: u.hull, timer: u.timer, name: def.name },
      tabindex: '0',
      role: 'button',
      'aria-label': `${def.name}${def.pilot ? `, pilot ${def.pilot}` : ''}. Cycle ${u.timer}. Hull ${u.hull} of ${max}. Power ${power}. Heat ${u.heat} of ${def.heatCap}.${u.wrecked ? ' Wrecked.' : ''}`,
    },
    h('div', { class: 'paint' }, h('i', { class: 'stripe' })),
    h('i', { class: 'hook' }),
    h('div', { class: 'top-row' }, artEl(def), h('div', { class: `cyc${u.timer <= 1 ? ' soon' : ''}` }, h('span', { class: 'lbl', text: 'Cycle' }), h('b', { class: 'st st-big', text: String(u.timer) }))),
    h('div', { class: 'name' }, h('h3', { class: `st${def.name.length > 10 ? ' long' : ''}`, text: def.name, title: def.name }), who ? h('span', { class: 'who', text: who }) : null),
    h('div', { class: 'hullrow' }, h('span', { class: 'lbl', text: 'Hull' }), h('span', { class: 'bar' }, h('i', { class: low ? 'low' : '', style: `width:${hpPct}%` })), h('b', {}, String(u.hull), h('small', { text: `/${max}` }))),
    h(
      'div',
      { class: 'mid' },
      h('div', { class: 'pow' }, h('span', { class: 'lbl', text: 'Power' }), h('b', { class: `st${power > def.power ? ' up' : ''}`, text: String(power) })),
      def.heatCap > 0 ? h('div', { class: 'heat' }, h('span', { class: 'lbl' }, 'Heat ', h('b', { text: `${u.heat}/${def.heatCap}` })), h('span', { class: 'lamps' }, lamps)) : null,
    ),
    h('div', { class: 'kw' }, chips.map((c) => h('em', { text: c })), gear.map((g) => h('em', { class: `gear ${g.kind}`, text: g.name }))),
    def.boss ? h('span', { class: 'tag boss-tag', text: 'Boss' }) : null,
    def.ace ? h('span', { class: 'tag ace-tag', text: 'Ace' }) : null,
    u.wrecked ? h('span', { class: 'tag hurt-tag', text: 'Wrecked' }) : null,
  );
  return el;
}

// ---- card faces (hand, piles, rewards, deck) ----

export interface FaceOpts {
  count?: number;
  /** Destroyed once: half Hull ceiling. */
  wrecked?: boolean;
  /** Hull it carries now, if not full. */
  hull?: number;
  ace?: boolean;
  /** Mods bolted on, for the deck view. */
  mods?: string[];
  /** Stats to show instead of the card's own frame (the run's ace after mods). */
  def?: UnitDef;
}

/** House colours: the stripe on a Rig, Hymn or Stance card, and its tint. */
export const HOUSE_CARD: Record<'rig' | 'hymn' | 'stance', { house: string; type: string; icon: string }> = {
  rig: { house: '#e2b21f', type: 'Rig', icon: 'rig' },
  hymn: { house: '#2fa79a', type: 'Hymn', icon: 'hymn' },
  stance: { house: '#c8402c', type: 'Stance', icon: 'stance' },
};

export function cardFace(card: CardDef, o: FaceOpts = {}): HTMLElement {
  const common = (el: HTMLElement): HTMLElement => {
    if (o.count && o.count > 1) el.append(h('span', { class: 'count', text: `×${o.count}` }));
    return el;
  };
  if (card.kind === 'ordnance') {
    const flags = [card.free ? 'Free' : '', card.exhaust ? 'Used up' : ''].filter(Boolean).join(' · ');
    return common(
      h(
        'div',
        { class: 'plate card ord', style: '--house:var(--amber)' },
        h('div', { class: 'paint' }, h('i', { class: 'stripe' })),
        h('div', { class: 'ico' }, icon(iconFor(card))),
        h('h4', { class: 'st', text: card.name }),
        flags ? h('div', { class: 'type', text: flags }) : null,
        h('p', { text: card.text }),
      ),
    );
  }
  if (card.kind === 'rig' || card.kind === 'hymn' || card.kind === 'stance') {
    const k = HOUSE_CARD[card.kind];
    const extra = card.kind === 'hymn' ? `${card.turns} turns${card.exhaust ? ' · Used up' : ''}` : '';
    return common(
      h(
        'div',
        { class: `plate card house ${card.kind}`, style: `--house:${k.house}` },
        h('div', { class: 'paint' }, h('i', { class: 'stripe' })),
        h('div', { class: 'kind' }, h('b', { class: 'st', text: k.type.toUpperCase() })),
        h('div', { class: 'ico' }, icon(k.icon)),
        h('h4', { class: 'st', text: card.name }),
        extra ? h('div', { class: 'type', text: extra }) : null,
        h('p', { text: card.text }),
      ),
    );
  }
  return common(unitFace(o.def ?? card.unit, { wrecked: card.wrecked, hull: cardHull(card), ...o, text: card.text }));
}

export function unitFace(def: UnitDef, o: FaceOpts & { text?: string } = {}): HTMLElement {
  const max = o.wrecked ? wreckedHull(def.hull) : def.hull;
  const hull = Math.min(o.hull ?? max, max);
  const hurt = hull < max;
  const chips = keywordLines(def.keywords).map((k) => h('em', { text: k.chip }));
  const mods = (o.mods ?? def.mods ?? []).map((m) => h('em', { class: 'mod', text: m }));
  const pilotChips = def.bonus && describeBonus(def.bonus) ? [h('em', { class: 'bonus', text: describeBonus(def.bonus) })] : [];
  if (def.skill) pilotChips.push(h('em', { class: 'skill-chip', text: def.skill.name }));
  return h(
    'div',
    { class: `plate card mech${o.ace ? ' is-ace' : ''}${o.wrecked ? ' is-injured' : ''}${hurt ? ' is-hurt' : ''}`, style: `--house:${hex(def.color)}` },
    h('div', { class: 'paint' }, h('i', { class: 'stripe' })),
    artEl(def, o.ace === true),
    h('h4', { class: 'st', text: def.name }),
    h('div', { class: 'type', text: o.ace ? `Ace ${def.pilot ?? ''}` : def.pilot ? `Pilot ${def.pilot}` : 'Mech' }),
    h(
      'div',
      { class: 'stats' },
      h('span', { class: hurt ? 'hurt' : '' }, h('b', {}, String(hull), hurt || o.wrecked ? h('small', { text: `/${max}` }) : null), h('i', { text: 'Hull' })),
      h('span', {}, h('b', { text: String(def.power) }), h('i', { text: 'Power' })),
      h('span', {}, h('b', { text: String(def.cycle) }), h('i', { text: 'Cycle' })),
    ),
    chips.length || mods.length || pilotChips.length ? h('div', { class: 'kw' }, chips, mods, pilotChips) : null,
    o.wrecked ? h('span', { class: 'tag hurt-tag', text: 'Wrecked' }) : null,
  );
}

/** Stable, sorted copy of a pile for display: units first, then ordnance, by name, with counts. */
export function groupCards(cards: CardDef[]): { card: CardDef; count: number }[] {
  const map = new Map<string, { card: CardDef; count: number }>();
  for (const c of cards) {
    const key = `${c.kind}|${c.id}|${c.kind === 'unit' ? `${c.wrecked ? 'w' : ''}${c.hullNow ?? ''}` : ''}`;
    const hit = map.get(key);
    if (hit) hit.count++;
    else map.set(key, { card: c, count: 1 });
  }
  const order: Record<CardDef['kind'], number> = { unit: 0, ordnance: 1, rig: 2, hymn: 2, stance: 2 };
  return [...map.values()].sort((a, b) => (a.card.kind === b.card.kind ? a.card.name.localeCompare(b.card.name) : order[a.card.kind] - order[b.card.kind]));
}

/** A salvage mod shown as a card. */
export function modFace(mod: { name: string; text: string }): HTMLElement {
  return h('div', { class: 'plate card mod', style: '--house:#9c4b2b' }, h('div', { class: 'paint' }, h('i', { class: 'stripe' })), h('div', { class: 'ico' }, icon('gear')), h('h4', { class: 'st', text: mod.name }), h('div', { class: 'type', text: 'Mod' }), h('p', { text: mod.text }));
}

/** The supply hoist: one crate per charge, a dashed outline for each missing one. */
export function hoistSvg(charge: number, max: number): SVGSVGElement {
  const crates = Array.from({ length: max }, (_, i) => {
    const x = 9 + i * 32;
    return i < charge
      ? `<rect x="${x}" y="121" width="30" height="30" rx="2" fill="#f2a929" stroke="#1b1511" stroke-width="2"/><path d="M${x} 121 L${x + 30} 151 M${x + 30} 121 L${x} 151" stroke="#8a5207" stroke-width="2.2"/>`
      : `<rect x="${x}" y="121" width="30" height="30" rx="2" fill="none" stroke="#f3efe3" stroke-opacity=".5" stroke-width="2.4" stroke-dasharray="5 4"/>`;
  }).join('');
  return svg(`<svg viewBox="0 0 150 162" aria-hidden="true">
    <rect x="0" y="4" width="150" height="9" rx="2" fill="#4a423b"/><rect x="0" y="4" width="150" height="3" fill="#8b8177"/>
    <rect x="56" y="13" width="38" height="18" rx="2" fill="#6b625a" stroke="#1b1511" stroke-width="1.5"/><circle cx="64" cy="22" r="2.4" fill="#2a211b"/><circle cx="86" cy="22" r="2.4" fill="#2a211b"/>
    <g transform="translate(75,33)"><use href="#link"/><use href="#link" y="14"/><use href="#link" y="28"/><use href="#link" y="42"/></g>
    <path d="M75 78 v8 a12 12 0 1 1 -12 12" fill="none" stroke="#a49a8f" stroke-width="5.5" stroke-linecap="round"/><path d="M59 94 l4 6 l6 -5" fill="none" stroke="#a49a8f" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
    <rect x="${Math.max(0, 9)}" y="108" width="${Math.min(141, 9 + max * 32 - 2)}" height="7" rx="2" fill="#6b625a" stroke="#1b1511" stroke-width="1.2"/>
    ${crates}
  </svg>`);
}

// ---- the machine itself, standing on the fight board ----

/** Silhouettes for units that have no cut-out yet, in the same box as a figure. */
export function figureStandIn(def: UnitDef): SVGSVGElement {
  const c = hex(def.color);
  return svg(`<svg class="fig-standin" viewBox="0 0 100 100" aria-hidden="true"><g fill="#2a211b" stroke="#1b1511" stroke-width="1.5">
    <rect x="34" y="22" width="32" height="24" rx="8" fill="${c}"/><rect x="22" y="46" width="56" height="26" rx="5" fill="${c}"/>
    <rect x="28" y="72" width="16" height="22" rx="3"/><rect x="56" y="72" width="16" height="22" rx="3"/></g>
    <rect x="40" y="29" width="20" height="6" rx="2" fill="#f3efe3"/></svg>`);
}

export interface FigureOpts {
  /** The Hymn being sung, for the numbers it changes. */
  hymn?: ActiveHymn | null;
  /** Seconds into the sway loop, so the idle motion never restarts when the board is redrawn. */
  phase?: number;
  /** The figure itself (layered, from `makeFigure`): kept between redraws so its motion carries on. */
  sprite?: HTMLElement;
}

/** The statuses that stay on a unit, as plain names. */
export function statusChips(u: Unit): string[] {
  const out = statusLines(u).map((s) => s.chip);
  if (u.timer > u.def.cycle) out.push('Jammed');
  if (u.wrecked) out.push('Wrecked');
  return out;
}

/**
 * One unit on the board: its cut-out figure over a contact shadow, and a small base plate under the feet
 * with the numbers (Cycle, Hull, Power, Heat), the name, keyword chips and the pilot.
 */
export function figureUnit(u: Unit, lanes: Lanes, opts: FigureOpts = {}): HTMLElement {
  const def = u.def;
  const power = unitPower(u, lanes, opts.hymn ?? null);
  const max = unitMaxHull(u, opts.hymn ?? null);
  const hpPct = Math.max(0, Math.min(100, (u.hull / max) * 100));
  const low = u.hull / max <= 0.5;
  const heatRatio = def.heatCap > 0 ? Math.min(1, u.heat / def.heatCap) : 0;
  const hot = def.heatCap > 0 && u.heat >= def.heatCap - 1 && u.heat > 0;
  const kw = keywordLines(unitKeywords(u)).map((k) => k.chip);
  const gear = gearChips(u);
  const lamps = Array.from({ length: def.heatCap }, (_, i) => h('i', { class: `lamp${i < u.heat ? ' on' : ''}${i < u.heat && u.heat >= def.heatCap - 1 ? ' hot' : ''}` }));
  const src = figureArt(def.id);
  const flip = figureFlip(def.id, u.side);
  const status = statusChips(u);
  const pilotImg = def.ace ? pilotArt(def.id) : undefined;
  const side = u.side === 'player' ? 'ally' : 'foe';
  const sprite = opts.sprite ?? h('div', { class: `sprite${flip ? ' flip' : ''}` }, src ? figureImg(src, def) : figureStandIn(def));
  const el = h(
    'article',
    {
      class: `unit fig ${side}${def.ace ? ' is-ace' : ''}${def.boss ? ' is-boss' : ''}${u.wrecked ? ' is-injured' : ''}${u.timer <= 1 ? ' soon' : ''}${hot ? ' hot' : ''}${heatRatio > 0 ? ' warm' : ''}${low && u.hull > 0 ? (u.hull / max <= 0.25 ? ' crit hurt' : ' hurt') : ''}`,
      style: `--house:${hex(def.color)};--heat:${heatRatio.toFixed(2)};--src:${src ? `url(${src})` : 'none'};--dir:${u.side === 'player' ? 1 : -1};--phase:${(opts.phase ?? 0).toFixed(2)}s`,
      dataset: { uid: u.uid, side: u.side, hull: u.hull, timer: u.timer, name: def.name, art: def.id },
      tabindex: '0',
      role: 'button',
      'aria-label': `${def.name}${def.pilot ? `, pilot ${def.pilot}` : ''}. Cycle ${u.timer}. Hull ${u.hull} of ${max}. Power ${power}. Heat ${u.heat} of ${def.heatCap}.${status.length ? ` ${status.join(', ')}.` : ''}${gear.length ? ` Carries ${gear.map((g) => g.name).join(', ')}.` : ''}${def.skill ? ` Skill ${def.skill.name}, ${u.cd > 0 ? `ready in ${u.cd}` : 'ready'}.` : ''}`,
    },
    h('div', { class: 'stat-chips' }, status.map((t) => h('em', { class: `st-chip ${t.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '')}`, text: t }))),
    gear.length ? h('div', { class: 'gear-chips' }, gear.map((g) => h('em', { class: `gear ${g.kind}`, text: g.name, title: undefined }))) : null,
    h('div', { class: 'fig-box' }, h('i', { class: 'shadow' }), h('i', { class: 'powerup' }), def.ace ? h('i', { class: 'beacon' }) : null, h('div', { class: 'fig-body' }, h('div', { class: 'sway' }, sprite, h('i', { class: 'glow' })))),
    h(
      'div',
      { class: 'base' },
      h('i', { class: 'bpaint' }),
      h('div', { class: 'bs-name' }, h('h3', { class: 'st', text: def.name }), def.pilot && !def.ace && !def.boss && def.name.length + def.pilot.length <= 14 ? h('span', { class: 'who', text: def.pilot }) : null, kw.length ? h('em', { class: 'bs-kwc', text: `+${kw.length}`, title: kw.join(', ') }) : null),
      h(
        'div',
        { class: 'bs-main' },
        h('div', { class: `bs-cyc${u.timer <= 1 ? ' soon' : ''}` }, h('span', { class: 'lbl', text: 'Cycle' }), h('b', { class: 'st', text: String(u.timer) })),
        h(
          'div',
          { class: 'bs-vit' },
          h('div', { class: 'bs-hull' }, h('span', { class: 'bar' }, h('i', { class: low ? 'low' : '', style: `width:${hpPct}%` })), h('b', { class: 'st' }, String(Math.max(0, u.hull)), h('small', { text: `/${max}` }))),
          h(
            'div',
            { class: 'bs-line' },
            h('div', { class: 'bs-pow' }, h('span', { class: 'lbl', text: 'Power' }), h('b', { class: `st${power > def.power ? ' up' : ''}`, text: String(power) })),
            def.heatCap > 0 ? h('div', { class: 'bs-heat', 'aria-hidden': 'true' }, h('span', { class: 'lbl', text: 'Heat' }), h('span', { class: 'lamps' }, lamps), h('b', { text: `${u.heat}/${def.heatCap}` })) : null,
          ),
        ),
      ),
      kw.length ? h('div', { class: 'bs-kw' }, kw.map((c, i) => h('em', { class: i >= 2 ? 'extra' : '', text: c })), kw.length > 2 ? h('em', { class: 'bs-kwn', text: `+${kw.length - 2}` }) : null) : null,
      def.ace ? h('span', { class: 'pchip' }, pilotImg ? h('img', { src: pilotImg, alt: '', draggable: 'false' }) : h('b', { class: 'st', text: (def.pilot ?? '?')[0].toUpperCase() })) : null,
      def.boss ? h('span', { class: 'bs-boss', text: 'Boss' }) : null,
      def.skill ? skillButton(u) : null,
    ),
  );
  return el;
}

/** The round skill button on a piloted unit's plate: lit when ready, dim with the number while it cools. */
export function skillButton(u: Unit): HTMLElement {
  const sk = u.def.skill!;
  const jammed = u.timer > u.def.cycle;
  const ready = u.cd === 0 && !jammed;
  const mine = u.side === 'player';
  const state = u.cd > 0 ? `ready in ${u.cd} ${u.cd === 1 ? 'turn' : 'turns'}` : jammed ? 'jammed' : 'ready';
  return h(
    'button',
    {
      class: `skill ${ready ? 'ready' : 'cool'}${mine ? '' : ' foe-skill'}${jammed ? ' jam' : ''}`,
      type: 'button',
      disabled: !mine,
      dataset: { skill: u.uid },
      'aria-label': `${sk.name}: ${sk.text} Cooldown ${sk.cooldown} turns, ${state}.`,
    },
    h('b', { class: 'st' }, u.cd > 0 ? String(u.cd) : icon('skill')),
    h('span', { class: 'sk-name', text: sk.name }),
  );
}

/** A figure picture that, if it fails to load twice (main.ts retries once), is replaced by the drawn stand-in. */
function figureImg(src: string, def: UnitDef): HTMLImageElement {
  const img = h('img', { src, alt: '', draggable: 'false' });
  img.addEventListener('error', () => {
    img.dataset.fails = String(Number(img.dataset.fails ?? 0) + 1);
    if (Number(img.dataset.fails) >= 2) img.replaceWith(figureStandIn(def));
  });
  return img;
}
