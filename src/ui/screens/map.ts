import { Screen, nav, state } from '../app';
import { button, h, plate } from '../dom';
import { Stop } from '../../core/run';
import { autosave } from '../../session';
import { clearRun } from '../../storage';
import { BAND_NAMES } from '../../data/content';
import { cardFace, groupCards, unitFace } from '../plates';
import { inspectCard, inspectDef } from '../inspect';
import { settings } from '../settings';
import { bandSlug, mapBackdrop } from '../mapart';
import { nodeIcon } from '../mapicons';
import { problemLine } from './common';
import { KIND_NAME, kindKey, quote, showStop, waveRows, Ctx } from './stops';

const BLURB: Record<string, string> = {
  gate: 'The way into the band.',
  fight: 'An ordinary fight. It pays Salvage.',
  elite: 'An optional, harder squad. It pays more Salvage, then you pick one of three tuned-up cards.',
  boss: 'The band boss. Win and the whole squad is repaired.',
  holdfast: 'A patched-up settlement. Recruit one of three wingmates, or spend the stop on a field repair.',
  salvage: 'A wreck worth picking over. Take a mod or a piece of ordnance, or repair instead.',
  workshop: 'A quiet bay and a cutting torch. Scrap one card from your deck, or repair instead.',
  trader: 'A stall on the road. Spend Salvage on cards, repairs and thinning your deck. You can leave without buying.',
  tuneup: 'A bay with tools. Tune up one card for free, or remove one.',
  rescue: 'A distress call. Fight a short skirmish to free the stranded pilot, pay Salvage, or pass by.',
  event: 'Something is happening ahead. You will be given a choice, and told what each one costs.',
};

const SHORT: Record<string, string> = { gate: 'Gate', fight: 'Fight', elite: 'Elite', boss: 'Boss', holdfast: 'Holdfast', salvage: 'Wreck', workshop: 'Workshop', trader: 'Trader', tuneup: 'Tune-up', rescue: 'Rescue', event: 'Event?' };

export function mapScreen(): Screen {
  const run = state.run!;
  const here = run.here();
  const band = here.band;
  const bandIx = BAND_NAMES.indexOf(band);
  const slug = bandSlug(band);
  const art = mapBackdrop(band);
  const stage = h('section', { class: 'stage' });
  const info = h('section', { class: 'nodeinfo', 'aria-live': 'polite' });
  const salvageChip = h('span', { class: 'salvage-chip', title: '' });
  const pilotName = (state.pilot ? state.pilot.ace.pilot : run.ace.pilot) ?? run.ace.name;
  const nodePhase = run.phase === 'node' && run.status === 'active';

  const drawSalvage = (): void => salvageChip.replaceChildren(nodeIcon('salvage'), h('span', { text: `Salvage ${run.salvage}` }));
  drawSalvage();

  let deckEl: HTMLElement | null = null;
  const ctx: Ctx = {
    run,
    stage,
    done: () => {
      if (run.status === 'active') autosave(run, null);
      else clearRun();
      state.battle = null;
      nav.map();
    },
    changed: () => {
      autosave(run, null);
      drawSalvage();
      // A repair, a purchase or a new pilot in a mech: the squad panel shows the new Hull and pilots.
      if (deckEl) {
        const top = deckEl.querySelector('.scroller')?.scrollTop ?? 0;
        const fresh = deckPanel();
        deckEl.replaceWith(fresh);
        deckEl = fresh;
        const sc = fresh.querySelector('.scroller');
        if (sc) sc.scrollTop = top;
      }
    },
    launch: () => {
      const battle = run.startBattle();
      state.battle = battle;
      autosave(run, battle);
      nav.fight(false);
    },
  };

  // ---- the web of the current band ----
  const inBand = run.stops.map((s, i) => ({ s, i })).filter(({ s }) => s.band === band);
  const topRow = Math.max(...inBand.map(({ s }) => s.row), 1);
  const pos = (s: Stop): { x: number; y: number } => ({ x: 14 + ((s.col + 0.5) / s.cols) * 72, y: 7 + (1 - s.row / topRow) * 80 });
  const reach = new Set(run.legalMoves());
  const walked = new Set(run.trail);
  let selected: number | null = null;

  const web = h('div', { class: 'web', role: 'group', 'aria-label': `The route through ${band}. Pick a lit stop to read about it.` });
  const links: string[] = [];
  for (const { s, i } of inBand) {
    for (const n of s.next) {
      const t = run.stops[n];
      if (t.band !== band) continue;
      const a = pos(s);
      const b = pos(t);
      const live = i === run.index && run.phase === 'move' && reach.has(n);
      const done = walked.has(i) && walked.has(n);
      links.push(`<line class="${live ? 'live' : done ? 'done' : ''}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`);
    }
  }
  const linkSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  linkSvg.setAttribute('class', 'links');
  linkSvg.setAttribute('viewBox', '0 0 100 100');
  linkSvg.setAttribute('preserveAspectRatio', 'none');
  linkSvg.setAttribute('aria-hidden', 'true');
  linkSvg.innerHTML = links.join('');
  web.append(linkSvg);

  const marker = h('div', { class: 'marker', 'aria-label': `Your squad, at ${KIND_NAME[kindKey(here)]}`, role: 'img' }, h('i', { class: 'ring' }), h('b', { class: 'st', text: 'YOU' }));
  const place = (el: HTMLElement, s: Stop): void => {
    const p = pos(s);
    el.style.left = `${p.x}%`;
    el.style.top = `${p.y}%`;
  };
  place(marker, here);

  const nodes = new Map<number, HTMLElement>();
  for (const { s, i } of inBand) {
    const k = kindKey(s);
    const isHere = i === run.index;
    const can = reach.has(i);
    const seen = walked.has(i) && !isHere;
    const label = k === 'gate' ? 'Gate' : s.kind === 'event' && !seen && !isHere ? 'Event?' : SHORT[k];
    const nodeEl = h(
      'button',
      {
        class: `mnode k-${k}${can ? ' reach' : ''}${seen ? ' seen' : ''}${isHere ? ' here' : ''}`,
        type: 'button',
        'aria-label': `${KIND_NAME[k] ?? k}, row ${s.row}${can ? ', you can go here' : seen ? ', already visited' : isHere ? ', where you are' : ', not linked to where you stand'}`,
        onclick: () => select(i),
      },
      h('span', { class: 'tok' }, nodeIcon(k)),
      h('span', { class: 'nlabel st', text: label }),
    );
    place(nodeEl, s);
    nodes.set(i, nodeEl);
    web.append(nodeEl);
  }
  web.append(marker);

  function select(i: number): void {
    selected = i;
    for (const [id, el] of nodes) el.classList.toggle('picked', id === i);
    drawInfo();
  }

  function walkTo(i: number): void {
    const target = run.stops[i];
    if (!run.moveTo(i)) return;
    autosave(run, null);
    info.replaceChildren(h('p', { class: 'sub walking', text: 'On the move...' }));
    place(marker, target);
    marker.classList.add('walk');
    window.setTimeout(() => nav.map(), settings().reduceMotion ? 0 : 700);
  }

  function drawInfo(): void {
    if (selected === null) {
      const hurt = run.aceHull * 2 <= run.ace.hull;
      info.replaceChildren(
        h('h3', { class: 'st', text: run.legalMoves().length ? 'Pick where to go' : 'The climb is over' }),
        h('p', { class: 'sub', text: 'The pulsing stops are linked to where the squad stands. Tap one to read about it; nothing happens until you confirm.' }),
        quote(run, pilotName, hurt ? 'hurt' : 'start') ?? '',
      );
      return;
    }
    const s = run.stops[selected];
    const k = kindKey(s);
    const why = run.whyNot(selected);
    const body: (HTMLElement | string | null)[] = [h('span', { class: 'lbl st', text: `${KIND_NAME[k] ?? k} · row ${s.row}` })];
    if (s.kind === 'fight') {
      const reward = s.elite ? `Pays ${run.payoutFor(s)} Salvage, then a pick of one of three tuned-up cards.` : s.boss ? `Pays ${run.payoutFor(s)} Salvage. The whole squad is repaired.` : `Pays ${run.payoutFor(s)} Salvage.`;
      body.push(h('h3', { class: 'st', text: s.encounter.name }), h('p', { class: 'sub', text: s.encounter.intro ?? BLURB[k] }), waveRows(s.encounter.waves), h('p', { class: 'reward-line', text: s.cradle ? 'Relieve the holder and take the Watch.' : reward }));
    } else if (s.kind === 'event' && !walked.has(selected)) {
      body.push(h('h3', { class: 'st', text: 'Something ahead' }), h('p', { class: 'sub', text: BLURB.event }));
    } else {
      body.push(h('h3', { class: 'st', text: KIND_NAME[k] ?? k }), h('p', { class: 'sub', text: BLURB[k] ?? '' }));
      if (s.kind === 'rescue') body.push(h('p', { class: 'sub', text: `If you fight, a short single-wave skirmish: ${s.encounter.name}.` }));
    }
    // The go button stays in view however long the wave list is (owner, 2026-12-24: it was scrolled out of sight on a landscape tablet).
    body.push(h('div', { class: 'go-bar' }, button(why === null ? `Go to ${s.kind === 'fight' ? s.encounter.name : KIND_NAME[k]}` : 'Cannot go there', () => walkTo(selected!), { cls: 'confirm-btn small', color: 'var(--green)', disabled: why !== null }), why !== null ? h('p', { class: 'why', text: why }) : ''));
    info.replaceChildren(...body.map((b) => b ?? ''));
  }
  drawInfo();

  // ---- the Spire strip ----
  const strip = h(
    'ol',
    { class: 'spire', 'aria-label': `The Spire: band ${bandIx + 1} of ${BAND_NAMES.length}, ${band}` },
    [...BAND_NAMES].reverse().map((name, r) => {
      const ix = BAND_NAMES.length - 1 - r;
      const cls = ix < bandIx ? 'done' : ix === bandIx ? 'here' : 'next';
      return h('li', { class: `${cls}${ix === BAND_NAMES.length - 1 ? ' cradle' : ''}` }, h('i', { class: 'dot' }), h('span', { text: name.replace(/^The /, '') }));
    }),
  );

  // ---- deck panel: every card, inspectable ----
  const deckPanel = (): HTMLElement => {
    const tiles: HTMLElement[] = [];
    const aceFace = unitFace(run.ace, { ace: true, hull: run.aceHull });
    tiles.push(h('button', { class: 'tile', type: 'button', 'aria-label': `${run.ace.name}, your ace. Inspect.`, onclick: () => inspectDef(aceFace, run.ace, { ace: true, hull: run.aceHull }) }, aceFace));
    for (const { card, count } of groupCards(run.deck)) {
      const injured = card.kind === 'unit' && card.wrecked === true;
      const face = cardFace(card, { count });
      tiles.push(h('button', { class: 'tile', type: 'button', 'aria-label': `${card.name}${count > 1 ? `, ${count} copies` : ''}${injured ? ', wrecked' : ''}. Inspect.`, onclick: () => inspectCard(face, card) }, face));
    }
    return plate('panel deckpanel', {}, h('h3', { class: 'st', text: `Squad and deck (${run.deck.length + 1} cards)` }), h('div', { class: 'grid scroller' }, tiles));
  };

  if (nodePhase) showStop(ctx);

  const rowText = here.kind === 'gate' ? 'At the gate' : `Row ${here.row} of ${topRow}`;
  const el = h(
    'div',
    { class: `screen map band-${slug} ${nodePhase ? 'in-node' : 'in-move'}`, style: art ? `--bd:url("${art}")` : undefined },
    h('div', { class: 'sky', 'aria-hidden': 'true' }, h('i', { class: 'drift d1' }), h('i', { class: 'drift d2' }), h('i', { class: 'drift d3' })),
    h('header', { class: 'bar' }, h('div', {}, h('h1', { class: 'st st-big', text: band }), h('p', {}, h('b', { text: rowText }), ` · ${pilotName} in ${run.ace.name}`)), salvageChip, h('div', { class: 'autosave', text: 'Saved automatically' })),
    problemLine(),
    h('div', { class: 'map-body' }, strip, nodePhase ? stage : web, h('div', { class: 'side' }, nodePhase ? null : plate('panel infopanel', {}, info), (deckEl = deckPanel()))),
  );
  return { el };
}
