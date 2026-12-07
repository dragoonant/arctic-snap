import { Screen, nav, state } from '../app';
import { button, h, plate } from '../dom';
import { Mod, NodeKind, Offer, Run, Stop } from '../../core/run';
import { CardDef, UnitDef } from '../../core/types';
import { holderName } from '../../core/watch';
import { WATCH_ZERO } from '../../data/content';
import { autosave } from '../../session';
import { clearRun, loadSave } from '../../storage';
import { artEl, cardFace, groupCards, hex, modFace, unitFace } from '../plates';
import { inspectCard, inspectDef, inspectRaw } from '../inspect';
import { spireMural } from '../mural';
import { bandNames, place } from '../bands';
import { bandTrack, problemLine } from './common';

const NODE_INFO: Record<NodeKind, { name: string; text: string; cta: string }> = {
  holdfast: { name: 'Holdfast', text: 'A patched-up settlement. Recruit one of three wingmates.', cta: 'Stop at the Holdfast' },
  salvage: { name: 'Salvage', text: 'A wreck worth picking over. Take a mod or a piece of ordnance.', cta: 'Pick over the wreck' },
  workshop: { name: 'Workshop', text: 'A quiet bay and a cutting torch. Scrap one card from your deck.', cta: 'Enter the Workshop' },
};

interface PickItem {
  id: string;
  face: HTMLElement;
  name: string;
  text: string;
  confirm: string;
  inspect: (source: HTMLElement) => void;
}

/** Card grid with select, then a named confirm (rule 33). */
function pickPanel(o: { title: string; sub: string; items: PickItem[]; onConfirm: (item: PickItem) => void; extra?: { label: string; onClick: () => void; color?: string }[]; empty?: string }): HTMLElement {
  let picked: PickItem | null = null;
  const tiles = new Map<string, HTMLElement>();
  const line = h('p', { class: 'picked-line', 'aria-live': 'polite', text: 'Pick one to read it, then confirm.' });
  const confirmHost = h('div', { class: 'confirm-host' });
  const draw = (): void => {
    confirmHost.replaceChildren(picked ? button(picked.confirm, () => o.onConfirm(picked!), { cls: 'confirm-btn', color: 'var(--green)', aria: picked.confirm }) : button('Pick one first', () => {}, { disabled: true, cls: 'confirm-btn' }));
    line.replaceChildren(picked ? h('b', { text: `${picked.name}: ` }) : '', picked ? picked.text : 'Pick one to read it, then confirm.');
  };
  const grid = h(
    'div',
    { class: 'grid pick' },
    o.items.map((item) => {
      const lens = h('button', { class: 'lens', type: 'button', 'aria-label': `Inspect ${item.name}`, text: '?', onclick: (ev: Event) => { ev.stopPropagation(); item.inspect(item.face); } });
      const tile = h(
        'div',
        {
          class: 'tile',
          role: 'button',
          tabindex: '0',
          'aria-pressed': 'false',
          'aria-label': `${item.name}. ${item.text}`,
          onclick: () => {
            if (picked === item) return item.inspect(item.face);
            picked = item;
            for (const [id, t] of tiles) {
              t.classList.toggle('picked', id === item.id);
              t.setAttribute('aria-pressed', String(id === item.id));
            }
            draw();
          },
          onkeydown: (ev: KeyboardEvent) => {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              (ev.currentTarget as HTMLElement).click();
            }
          },
        },
        item.face,
        lens,
      );
      tiles.set(item.id, tile);
      return tile;
    }),
  );
  draw();
  return h(
    'div',
    { class: 'stage-pick' },
    h('h2', { class: 'st', text: o.title }),
    h('p', { class: 'sub', text: o.sub }),
    o.items.length ? grid : h('p', { class: 'empty', text: o.empty ?? 'Nothing here.' }),
    line,
    h('div', { class: 'pick-actions' }, o.items.length ? confirmHost : null, (o.extra ?? []).map((e) => button(e.label, e.onClick, { cls: 'small pale', color: e.color }))),
  );
}

export function mapScreen(): Screen {
  const run = state.run!;
  const at = place(run);
  const names = [...bandNames(run.stops)];
  const stop = run.current();
  const stage = h('section', { class: 'stage' });
  const where = `${at.band}`;
  const pilotLine = state.pilot ? `${state.pilot.ace.pilot} in ${state.pilot.ace.name}` : `${run.ace.pilot} in ${run.ace.name}`;

  function finishNode(): void {
    run.advance();
    if (run.status === 'active') autosave(run, null);
    else clearRun();
    state.battle = null;
    nav.map();
  }

  function showStop(s: Stop): void {
    if (s.kind === 'fight') return showFight(s);
    stage.replaceChildren(
      h('h2', { class: 'st', text: 'Choose where to stop' }),
      h('p', { class: 'sub', text: 'The squad can rest at one of two places before the next fight.' }),
      h(
        'div',
        { class: 'choices' },
        s.options.map((kind) =>
          h(
            'button',
            { class: 'plate choice', type: 'button', onclick: () => enter(kind), 'data-autofocus': kind === s.options[0] ? '' : undefined },
            h('div', { class: 'paint' }, h('i', { class: 'stripe' })),
            h('span', { class: 'lbl st', text: 'Stop' }),
            h('b', { class: 'st', text: NODE_INFO[kind].name }),
            h('p', { text: NODE_INFO[kind].text }),
            h('span', { class: 'cta st', text: NODE_INFO[kind].cta }),
          ),
        ),
      ),
    );
  }

  function showFight(s: Extract<Stop, { kind: 'fight' }>): void {
    const e = s.encounter;
    const tag = s.cradle ? `Held by ${holderName(loadSave(), WATCH_ZERO)}` : s.boss ? 'Boss fight' : 'Fight';
    const waves = e.waves.map((w, i) => {
      const counts = new Map<string, { def: UnitDef; n: number }>();
      for (const u of w.units) counts.set(u.id, { def: u, n: (counts.get(u.id)?.n ?? 0) + 1 });
      return h(
        'div',
        { class: 'wave-row' },
        h('span', { class: 'lbl st', text: i === 0 ? 'Wave 1, on arrival' : `Wave ${i + 1}, about ${w.delay} turns later` }),
        h(
          'div',
          { class: 'foes' },
          [...counts.values()].map(({ def, n }) => {
            const chip = h('button', { class: 'foechip', type: 'button', 'aria-label': `${def.name}${n > 1 ? ` times ${n}` : ''}. Inspect.`, onclick: () => inspectDef(chip, def) }, artEl(def, false), h('span', { text: `${def.name}${n > 1 ? ` ×${n}` : ''}` }));
            return chip;
          }),
        ),
      );
    });
    stage.replaceChildren(
      plate(
        `panel foe-panel${s.boss ? ' boss' : ''}`,
        {},
        h('span', { class: 'lbl st', text: tag }),
        h('h2', { class: 'st st-big', text: e.name }),
        h('p', { class: 'intro', text: e.intro ?? '' }),
        h('div', { class: 'waves' }, waves),
      ),
      button(`Launch: ${e.name}`, () => launch(), { cls: 'confirm-btn', color: 'var(--amber)', aria: `Launch: ${e.name}`, wrapCls: 'launch' }),
    );
    (stage.querySelector('.launch button') as HTMLElement)?.setAttribute('data-autofocus', '');
  }

  function launch(): void {
    const battle = run.startBattle();
    state.battle = battle;
    autosave(run, battle);
    nav.fight(false);
  }

  function enter(kind: NodeKind): void {
    if (kind === 'workshop') return showScrap();
    const offers = run.makeOffers(kind);
    showOffers(kind, offers);
  }

  function backToChoice(): void {
    if (stop) showStop(stop);
  }

  function showOffers(kind: NodeKind, offers: Offer[]): void {
    const items: PickItem[] = offers.map((o, i) => {
      if (o.type === 'mod') {
        const face = modFace(o.mod);
        return { id: `m${i}`, face, name: o.mod.name, text: `${o.mod.text} Bolt it onto one mech.`, confirm: `Take ${o.mod.name}`, inspect: (src) => inspectRaw(src, modFace(o.mod), [{ name: 'Mod', text: `${o.mod.text} After you take it, you choose which mech gets it.` }], 230) };
      }
      const card = o.card;
      return {
        id: `c${i}`,
        face: cardFace(card),
        name: card.name,
        text: card.text,
        confirm: card.kind === 'unit' ? `Recruit ${card.unit.pilot ?? card.name}` : `Take ${card.name}`,
        inspect: (src) => inspectCard(src, card),
      };
    });
    const sub = kind === 'holdfast' ? 'Recruit one wingmate. They join your deck as a mech card.' : 'Take a mod for one of your mechs, or a piece of ordnance for your deck.';
    stage.replaceChildren(
      pickPanel({
        title: `${NODE_INFO[kind].name}: pick one`,
        sub,
        items,
        empty: kind === 'holdfast' ? 'Everyone here is already in your squad.' : 'The wreck is stripped bare.',
        onConfirm: (item) => {
          const offer = offers[items.indexOf(item)];
          if (offer.type === 'card') {
            run.addCard(offer.card);
            finishNode();
          } else showModTarget(kind, offers, offer.mod);
        },
        extra: [{ label: 'Skip', onClick: finishNode }],
      }),
    );
  }

  function showModTarget(kind: NodeKind, offers: Offer[], mod: Mod): void {
    const targets: { target: 'ace' | number; def: UnitDef; card?: CardDef }[] = [{ target: 'ace', def: run.ace }];
    run.deck.forEach((c, i) => {
      if (c.kind === 'unit') targets.push({ target: i, def: c.unit, card: c });
    });
    const items: PickItem[] = targets.map((t, i) => {
      const injured = t.card?.kind === 'unit' && t.card.injured;
      return {
        id: `t${i}`,
        face: unitFace(t.def, { ace: t.target === 'ace', injured }),
        name: t.def.name,
        text: `Hull ${t.def.hull}, Power ${t.def.power}, Cycle ${t.def.cycle}.`,
        confirm: `Fit ${mod.name} to ${t.def.name}`,
        inspect: (src) => inspectDef(src, t.def, { ace: t.target === 'ace', injured }),
      };
    });
    stage.replaceChildren(
      pickPanel({
        title: `Fit ${mod.name}`,
        sub: `${mod.text} Choose the mech that gets it.`,
        items,
        onConfirm: (item) => {
          const t = targets[items.indexOf(item)];
          if (run.applyMod(mod, t.target)) finishNode();
        },
        extra: [{ label: 'Back', onClick: () => showOffers(kind, offers) }],
      }),
    );
  }

  function showScrap(): void {
    const groups = run.deck.map((c, i) => ({ c, i }));
    const items: PickItem[] = groups.map(({ c, i }) => ({
      id: `s${i}`,
      face: cardFace(c, { injured: c.kind === 'unit' && c.injured }),
      name: c.name,
      text: c.text,
      confirm: `Scrap ${c.name}`,
      inspect: (src) => inspectCard(src, c, { injured: c.kind === 'unit' && c.injured }),
    }));
    stage.replaceChildren(
      pickPanel({
        title: 'Workshop: scrap a card',
        sub: 'Cut one card out of your deck for good. A thinner deck draws its best cards more often. Your ace stays.',
        items,
        onConfirm: (item) => {
          if (run.removeCard(groups[items.indexOf(item)].i)) finishNode();
        },
        extra: [{ label: 'Leave it', onClick: finishNode }],
      }),
    );
  }

  // ---- deck panel: every card, inspectable ----
  const deckPanel = (): HTMLElement => {
    const tiles: HTMLElement[] = [];
    const aceFace = unitFace(run.ace, { ace: true });
    tiles.push(h('button', { class: 'tile', type: 'button', 'aria-label': `${run.ace.name}, your ace. Inspect.`, onclick: () => inspectDef(aceFace, run.ace, { ace: true }) }, aceFace));
    for (const { card, count } of groupCards(run.deck)) {
      const injured = card.kind === 'unit' && card.injured;
      const face = cardFace(card, { count, injured });
      tiles.push(h('button', { class: 'tile', type: 'button', 'aria-label': `${card.name}${count > 1 ? `, ${count} copies` : ''}${injured ? ', injured' : ''}. Inspect.`, onclick: () => inspectCard(face, card, { injured }) }, face));
    }
    return plate('panel deckpanel', {}, h('h3', { class: 'st', text: `Squad and deck (${run.deck.length + 1} cards)` }), h('div', { class: 'grid scroller' }, tiles));
  };

  if (stop) showStop(stop);
  const mural = spireMural(names.map((n) => ({ label: n })), at.bandIndex, { left: 'The Spire', right: `Band ${at.bandIndex + 1} of ${at.bands}` }, true);

  const el = h(
    'div',
    { class: 'screen map' },
    h('header', { class: 'bar' }, h('div', {}, h('h1', { class: 'st st-big', text: where }), h('p', {}, h('b', { text: `Stop ${at.stop} of ${at.stops}` }), ` · ${pilotLine}`)), bandTrack(run), h('div', { class: 'autosave', text: 'Saved automatically' })),
    problemLine(),
    h('div', { class: 'map-body' }, mural, stage, deckPanel()),
  );
  return { el };
}
