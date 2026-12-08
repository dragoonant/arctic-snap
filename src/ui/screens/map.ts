import { Screen, nav, state } from '../app';
import { button, h, plate } from '../dom';
import { Mod, NodeKind, Offer, Stop, cardHull } from '../../core/run';
import { describeBonus } from '../../core/pilot';
import { CardDef, PilotDef, UnitDef } from '../../core/types';
import { holderName } from '../../core/watch';
import { WATCH_ZERO } from '../../data/content';
import { autosave } from '../../session';
import { clearRun, loadSave } from '../../storage';
import { artEl, cardFace, groupCards, modFace, unitFace } from '../plates';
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
      h('p', { class: 'sub', text: run.needsRepair() ? 'Rest at one of two places, or spend the stop on repairs. Nothing else repairs the squad until the band boss falls.' : 'The squad can rest at one of two places before the next fight.' }),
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
        run.needsRepair()
          ? h(
              'button',
              { class: 'plate choice repair', type: 'button', onclick: () => { if (run.fieldRepair()) finishNode(); } },
              h('div', { class: 'paint' }, h('i', { class: 'stripe' })),
              h('span', { class: 'lbl st', text: 'Instead of a stop' }),
              h('b', { class: 'st', text: 'Field repair' }),
              h('p', { text: `Every mech back to full Hull; Wrecked mechs rebuilt. No reward from this stop. ${damageLine()}` }),
              h('span', { class: 'cta st', text: 'Repair the squad' }),
            )
          : null,
      ),
      benchRow(() => showStop(s)),
    );
  }

  /** "Potluck 4 of 7, Tinker Wrecked" for the repair choice. */
  function damageLine(): string {
    const parts: string[] = [];
    if (run.aceHull < run.ace.hull) parts.push(`${run.ace.name} ${run.aceHull} of ${run.ace.hull}`);
    for (const c of run.deck) {
      if (c.kind !== 'unit') continue;
      if (c.wrecked) parts.push(`${c.unit.name} Wrecked`);
      else if (cardHull(c) < c.unit.hull) parts.push(`${c.unit.name} ${cardHull(c)} of ${c.unit.hull}`);
    }
    return parts.length ? `Now: ${parts.join(', ')}.` : '';
  }

  const pilotFace = (p: PilotDef): HTMLElement =>
    h(
      'div',
      { class: 'plate card ord pilot-card', style: '--house:var(--green)' },
      h('div', { class: 'paint' }, h('i', { class: 'stripe' })),
      h('h4', { class: 'st', text: p.name }),
      h('div', { class: 'type', text: `Pilot${describeBonus(p.bonus) ? ` · ${describeBonus(p.bonus)}` : ''}` }),
      h('p', {}, h('b', { text: `${p.skill.name}: ` }), p.skill.text),
    );

  /** Pilots without a mech, and the way to seat one. Free at any stop. */
  function benchRow(back: () => void): HTMLElement | string {
    if (run.bench.length === 0) return '';
    const canSeat = run.deck.some((c) => c.kind === 'unit');
    return h(
      'div',
      { class: 'bench-row' },
      h('span', { class: 'lbl st', text: `On the bench: ${run.bench.map((p) => p.name).join(', ')}` }),
      canSeat ? button('Seat a benched pilot', () => showBench(back), { cls: 'small pale' }) : h('span', { class: 'sub', text: 'No wingmate mech is left to seat them in.' }),
    );
  }

  function showBench(back: () => void): void {
    const items: PickItem[] = run.bench.map((p, i) => ({
      id: `b${i}`,
      face: pilotFace(p),
      name: p.name,
      text: `${describeBonus(p.bonus) ? `${describeBonus(p.bonus)}. ` : ''}${p.skill.name}: ${p.skill.text}`,
      confirm: `Find ${p.name} a seat`,
      inspect: (src) => inspectRaw(src, pilotFace(p), [{ name: `Skill: ${p.skill.name} (cooldown ${p.skill.cooldown})`, text: p.skill.text }, { name: 'Bench', text: 'This pilot\'s mech was lost. Seat them in a wingmate\'s mech and the pilot who was in it comes to the bench instead.' }], 230),
    }));
    stage.replaceChildren(
      pickPanel({
        title: 'The bench',
        sub: 'These pilots lost their mechs. Pick one, then the mech they will fly. It costs nothing and does not use the stop.',
        items,
        onConfirm: (item) => showSeat(items.indexOf(item), back),
        extra: [{ label: 'Back', onClick: back }],
      }),
    );
  }

  function showSeat(benchIndex: number, back: () => void): void {
    const pilot = run.bench[benchIndex];
    const seats = run.deck.map((c, i) => ({ c, i })).filter((x): x is { c: Extract<CardDef, { kind: 'unit' }>; i: number } => x.c.kind === 'unit');
    const items: PickItem[] = seats.map(({ c, i }) => ({
      id: `u${i}`,
      face: cardFace(c),
      name: c.unit.name,
      text: `Flown by ${c.unit.pilot ?? 'nobody'} now${c.unit.skill ? ` (${c.unit.skill.name})` : ''}. They go to the bench.`,
      confirm: `Seat ${pilot.name} in ${c.unit.name}`,
      inspect: (src) => inspectCard(src, c),
    }));
    stage.replaceChildren(
      pickPanel({
        title: `A seat for ${pilot.name}`,
        sub: `The mech keeps its frame, mods and damage, and takes ${pilot.name}'s bonus${describeBonus(pilot.bonus) ? ` (${describeBonus(pilot.bonus)})` : ''} and skill (${pilot.skill.name}).`,
        items,
        onConfirm: (item) => {
          if (run.reseat(benchIndex, seats[items.indexOf(item)].i)) {
            autosave(run, null);
            nav.map();
          }
        },
        extra: [{ label: 'Back', onClick: () => showBench(back) }],
      }),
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
      benchRow(() => showFight(s)),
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
      const now = t.card?.kind === 'unit' ? { wrecked: t.card.wrecked, hull: cardHull(t.card) } : { hull: run.aceHull };
      return {
        id: `t${i}`,
        face: unitFace(t.def, { ace: t.target === 'ace', ...now }),
        name: t.def.name,
        text: `Hull ${t.def.hull}, Power ${t.def.power}, Cycle ${t.def.cycle}.`,
        confirm: `Fit ${mod.name} to ${t.def.name}`,
        inspect: (src) => inspectDef(src, t.def, { ace: t.target === 'ace', ...now }),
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
      face: cardFace(c),
      name: c.name,
      text: c.text,
      confirm: `Scrap ${c.name}`,
      inspect: (src) => inspectCard(src, c),
    }));
    stage.replaceChildren(
      pickPanel({
        title: 'Workshop: scrap a card',
        sub: 'Cut one card out of your deck for good. A thinner deck draws its best cards more often. Your ace stays. Scrapping a mech card sends its pilot away with it.',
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
    const aceFace = unitFace(run.ace, { ace: true, hull: run.aceHull });
    tiles.push(h('button', { class: 'tile', type: 'button', 'aria-label': `${run.ace.name}, your ace. Inspect.`, onclick: () => inspectDef(aceFace, run.ace, { ace: true, hull: run.aceHull }) }, aceFace));
    for (const { card, count } of groupCards(run.deck)) {
      const injured = card.kind === 'unit' && card.wrecked === true;
      const face = cardFace(card, { count });
      tiles.push(h('button', { class: 'tile', type: 'button', 'aria-label': `${card.name}${count > 1 ? `, ${count} copies` : ''}${injured ? ', wrecked' : ''}. Inspect.`, onclick: () => inspectCard(face, card) }, face));
    }
    return plate('panel deckpanel', {}, h('h3', { class: 'st', text: `Squad and deck (${run.deck.length + 1} cards)` }), h('div', { class: 'grid scroller' }, tiles));
  };

  if (stop) showStop(stop);
  const mural = spireMural(names.map((n) => ({ label: n })), at.bandIndex, { left: 'The Spire', right: `Band ${at.bandIndex + 1} of ${at.bands}` }, true, true);

  const el = h(
    'div',
    { class: 'screen map' },
    h('header', { class: 'bar' }, h('div', {}, h('h1', { class: 'st st-big', text: where }), h('p', {}, h('b', { text: `Stop ${at.stop} of ${at.stops}` }), ` · ${pilotLine}`)), bandTrack(run), h('div', { class: 'autosave', text: 'Saved automatically' })),
    problemLine(),
    h('div', { class: 'map-body' }, mural, stage, deckPanel()),
  );
  return { el };
}
