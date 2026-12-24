import { button, h, plate } from '../dom';
import { Mod, Run, Stop, Visit, cardHull } from '../../core/run';
import { describeBonus } from '../../core/pilot';
import { describeList, previewChoice } from '../../core/events';
import { REPAIR_ACE_HULL, REPAIR_ACE_PRICE, REPAIR_MECH_PRICE, RESCUE_PRICE } from '../../core/shop';
import { canUpgrade, describeUpgrade, upgradeCard } from '../../core/upgrade';
import { CardDef, PilotDef, UnitCard, UnitDef } from '../../core/types';
import { mulberry32 } from '../../core/rng';
import { pilotId, pilotLine } from '../../data/pilotlines';
import { artEl, cardFace, modFace, unitFace } from '../plates';
import { inspectCard, inspectDef, inspectRaw } from '../inspect';
import { eventArt } from '../mapart';
import { nodeIcon } from '../mapicons';
import { holderName } from '../../core/watch';
import { WATCH_ZERO } from '../../data/content';
import { loadSave } from '../../storage';
import type { Kid } from '../dom';

/** What every stop panel needs from the map screen. */
export interface Ctx {
  run: Run;
  stage: HTMLElement;
  /** The stop is over: save, and draw the map again. */
  done: () => void;
  /** Something changed (Salvage, the deck, the squad): save and refresh the header. */
  changed: () => void;
  /** Start the fight on this stop. */
  launch: () => void;
}

export const KIND_NAME: Record<string, string> = {
  gate: 'Gate',
  fight: 'Fight',
  elite: 'Elite fight',
  boss: 'Boss',
  holdfast: 'Holdfast',
  salvage: 'Wreck',
  workshop: 'Workshop',
  trader: 'Trader',
  tuneup: 'Tune-up bay',
  rescue: 'Rescue',
  event: 'Event',
};

/** A stop's kind for names and icons: elite and boss are fights with a flag. */
export const kindKey = (s: Stop): string => (s.kind === 'fight' ? (s.cradle ? 'boss' : s.boss ? 'boss' : s.elite ? 'elite' : 'fight') : s.kind);

export interface PickItem {
  id: string;
  face: HTMLElement;
  name: string;
  text: string;
  confirm: string;
  inspect: (source: HTMLElement) => void;
}

/** Card grid with select, then a named confirm (rule 33). */
export function pickPanel(o: { title: string; sub: string; items: PickItem[]; onConfirm: (item: PickItem) => void; extra?: { label: string; onClick: () => void; color?: string }[]; empty?: string; top?: Kid }): HTMLElement {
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
    o.top,
    o.items.length ? grid : h('p', { class: 'empty', text: o.empty ?? 'Nothing here.' }),
    h('div', { class: 'pick-foot' }, line, h('div', { class: 'pick-actions' }, o.items.length ? confirmHost : null, (o.extra ?? []).map((e) => button(e.label, e.onClick, { cls: 'small pale', color: e.color })))),
  );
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

/** A pilot's line as a quote. Chosen from a seed so a redraw says the same thing. */
export function quote(run: Run, name: string, moment: 'start' | 'skill' | 'kill' | 'hurt' | 'wrecked', salt = 0): HTMLElement | null {
  const text = pilotLine(pilotId(name), moment, mulberry32(run.trail.length * 977 + run.index * 31 + salt));
  return text ? h('blockquote', { class: 'mapsay' }, h('b', { text: `${name}: ` }), `“${text}”`) : null;
}

/** "Potluck 4 of 7, Tinker Wrecked": the squad's trouble, for the repair choice. */
export function damageLine(run: Run): string {
  const parts: string[] = [];
  if (run.aceHull < run.ace.hull) parts.push(`${run.ace.name} ${run.aceHull} of ${run.ace.hull}`);
  for (const c of run.deck) {
    if (c.kind !== 'unit') continue;
    if (c.wrecked) parts.push(`${c.unit.name} Wrecked`);
    else if (cardHull(c) < c.unit.hull) parts.push(`${c.unit.name} ${cardHull(c)} of ${c.unit.hull}`);
  }
  return parts.length ? `Now: ${parts.join(', ')}.` : '';
}

/** The field repair, offered at a rest stop in place of what the stop gives. */
function repairBox(ctx: Ctx): HTMLElement | null {
  const { run } = ctx;
  if (!run.needsRepair()) return null;
  return plate(
    'repairbox',
    {},
    h('b', { class: 'st', text: 'Field repair' }),
    h('p', { text: `Instead of the reward: every mech back to full Hull, Wrecked mechs rebuilt. ${damageLine(run)}` }),
    button('Repair the squad and move on', () => {
      if (run.repairAndLeave()) ctx.done();
    }, { cls: 'small', color: 'var(--amber)' }),
  );
}

/** Pilots without a mech, and the way to seat one. Free at any stop. */
export function benchRow(ctx: Ctx, back: () => void): HTMLElement | string {
  const { run } = ctx;
  if (run.bench.length === 0) return '';
  const canSeat = run.deck.some((c) => c.kind === 'unit');
  return h(
    'div',
    { class: 'bench-row' },
    h('span', { class: 'lbl st', text: `On the bench: ${run.bench.map((p) => p.name).join(', ')}` }),
    canSeat ? button('Seat a benched pilot', () => showBench(ctx, back), { cls: 'small pale' }) : h('span', { class: 'sub', text: 'No wingmate mech is left to seat them in.' }),
  );
}

function showBench(ctx: Ctx, back: () => void): void {
  const { run, stage } = ctx;
  const items: PickItem[] = run.bench.map((p, i) => ({
    id: `b${i}`,
    face: pilotFace(p),
    name: p.name,
    text: `${describeBonus(p.bonus) ? `${describeBonus(p.bonus)}. ` : ''}${p.skill.name}: ${p.skill.text}`,
    confirm: `Find ${p.name} a seat`,
    inspect: (src) => inspectRaw(src, pilotFace(p), [{ name: `Skill: ${p.skill.name} (cooldown ${p.skill.cooldown})`, text: p.skill.text }, { name: 'Bench', text: "This pilot's mech was lost. Seat them in a wingmate's mech and the pilot who was in it comes to the bench instead." }], 230),
  }));
  stage.replaceChildren(
    pickPanel({
      title: 'The bench',
      sub: 'These pilots lost their mechs. Pick one, then the mech they will fly. It costs nothing and does not use the stop.',
      items,
      onConfirm: (item) => showSeat(ctx, items.indexOf(item), back),
      extra: [{ label: 'Back', onClick: back }],
    }),
  );
}

function showSeat(ctx: Ctx, benchIndex: number, back: () => void): void {
  const { run, stage } = ctx;
  const pilot = run.bench[benchIndex];
  const seats = run.deck.map((c, i) => ({ c, i })).filter((x): x is { c: UnitCard; i: number } => x.c.kind === 'unit');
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
          ctx.changed();
          back();
        }
      },
      extra: [{ label: 'Back', onClick: () => showBench(ctx, back) }],
    }),
  );
}

// ---- fights ----

/** The enemy squad, wave by wave, as chips that open the unit. */
export function waveRows(waves: { units: UnitDef[]; delay: number }[]): HTMLElement {
  return h(
    'div',
    { class: 'waves' },
    waves.map((w, i) => {
      const counts = new Map<string, { def: UnitDef; n: number }>();
      for (const u of w.units) {
        const key = `${u.id}|${u.name}`;
        counts.set(key, { def: u, n: (counts.get(key)?.n ?? 0) + 1 });
      }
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
    }),
  );
}

function showFight(ctx: Ctx, s: Extract<Stop, { kind: 'fight' }>): void {
  const { run, stage } = ctx;
  const e = s.encounter;
  const tag = s.cradle ? `Held by ${holderName(loadSave(), WATCH_ZERO)}` : s.rescue ? 'Rescue skirmish' : s.boss ? 'Boss fight' : s.elite ? 'Elite fight' : 'Fight';
  const pay = run.payoutFor(s);
  const reward = s.elite ? `Pays ${pay} Salvage, then you pick one of three tuned-up cards.` : s.boss && !s.cradle ? `Pays ${pay} Salvage. Beating a band boss repairs the whole squad.` : s.rescue ? `Pays ${pay} Salvage, and the stranded pilot joins at half Hull.` : s.cradle ? 'Relieve the holder and take the Watch.' : `Pays ${pay} Salvage.`;
  stage.replaceChildren(
    plate(
      `panel foe-panel${s.boss ? ' boss' : ''}${s.elite ? ' elite' : ''}`,
      {},
      h('span', { class: 'lbl st', text: tag }),
      h('h2', { class: 'st st-big', text: e.name }),
      h('p', { class: 'intro', text: e.intro ?? '' }),
      waveRows(e.waves),
      h('p', { class: 'reward-line', text: reward }),
    ),
    button(`Launch: ${e.name}`, () => ctx.launch(), { cls: 'confirm-btn', color: 'var(--amber)', aria: `Launch: ${e.name}`, wrapCls: 'launch' }),
    benchRow(ctx, () => showFight(ctx, s)),
  );
  (stage.querySelector('.launch button') as HTMLElement)?.setAttribute('data-autofocus', '');
}

// ---- picks ----

function offerItems(run: Run): { items: PickItem[]; offers: ReturnType<Run['offers']> } {
  const offers = run.offers();
  const items: PickItem[] = offers.map((o, i) => {
    if (o.type === 'mod') {
      return { id: `m${i}`, face: modFace(o.mod), name: o.mod.name, text: `${o.mod.text} Bolt it onto one mech.`, confirm: `Take ${o.mod.name}`, inspect: (src) => inspectRaw(src, modFace(o.mod), [{ name: 'Mod', text: `${o.mod.text} After you take it, you choose which mech gets it.` }], 230) };
    }
    const card = o.card;
    return { id: `c${i}`, face: cardFace(card), name: card.name, text: card.text, confirm: card.kind === 'unit' ? `Recruit ${card.unit.pilot ?? card.name}` : `Take ${card.name}`, inspect: (src) => inspectCard(src, card) };
  });
  return { items, offers };
}

function showOffers(ctx: Ctx, kind: 'holdfast' | 'salvage'): void {
  const { run, stage } = ctx;
  const { items, offers } = offerItems(run);
  stage.replaceChildren(
    pickPanel({
      title: kind === 'holdfast' ? 'Holdfast: recruit one' : 'The wreck: pick one',
      sub: kind === 'holdfast' ? 'Recruit one wingmate. They join your deck as a mech card.' : 'Take a mod for one of your mechs, or a piece of ordnance for your deck.',
      top: repairBox(ctx),
      items,
      empty: kind === 'holdfast' ? 'Everyone here is already in your squad.' : 'The wreck is stripped bare.',
      onConfirm: (item) => {
        const offer = offers[items.indexOf(item)];
        if (offer.type === 'card') {
          if (run.takeOffer(offer.card)) ctx.done();
        } else showModTarget(ctx, offer.mod, (target) => run.takeMod(offer.mod, target), () => ctx.done(), () => showOffers(ctx, kind));
      },
      extra: [{ label: 'Leave with nothing', onClick: () => { if (run.leave()) ctx.done(); } }],
    }),
  );
}

/** Which mech gets a mod: the ace or a wingmate. `apply` bolts it on; `after` runs when it worked. */
function showModTarget(ctx: Ctx, mod: Mod, apply: (target: 'ace' | number) => boolean, after: () => void, back: () => void): void {
  const { run, stage } = ctx;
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
        if (apply(targets[items.indexOf(item)].target)) {
          ctx.changed();
          after();
        }
      },
      extra: [{ label: 'Back', onClick: back }],
    }),
  );
}

function cardItems(run: Run, filter: (c: CardDef) => boolean, confirm: (c: CardDef) => string, text: (c: CardDef) => string, inspect?: (src: HTMLElement, c: CardDef) => void): { items: PickItem[]; at: number[] } {
  const at: number[] = [];
  const items: PickItem[] = [];
  run.deck.forEach((c, i) => {
    if (!filter(c)) return;
    at.push(i);
    items.push({ id: `k${i}`, face: cardFace(c), name: c.name, text: text(c), confirm: confirm(c), inspect: (src) => (inspect ? inspect(src, c) : inspectCard(src, c)) });
  });
  return { items, at };
}

function showWorkshop(ctx: Ctx): void {
  const { run, stage } = ctx;
  const { items, at } = cardItems(run, () => true, (c) => `Scrap ${c.name}`, (c) => c.text);
  stage.replaceChildren(
    pickPanel({
      title: 'Workshop: scrap a card',
      sub: 'Cut one card out of your deck for good. A thinner deck draws its best cards more often. Your ace stays. Scrapping a mech card sends its pilot away with it.',
      top: repairBox(ctx),
      items,
      onConfirm: (item) => {
        if (run.workshopScrap(at[items.indexOf(item)])) ctx.done();
      },
      extra: [{ label: 'Leave it', onClick: () => { if (run.leave()) ctx.done(); } }],
    }),
  );
}

// ---- the tune-up bay ----

/** The card as it will be after the tune-up, enlarged, with what changes. */
const tuneInspect = (src: HTMLElement, c: CardDef): void => {
  const up = upgradeCard(c);
  if (!up) return inspectCard(src, c);
  if (up.kind === 'unit') inspectCard(src, up);
  else inspectRaw(src, cardFace(up), [{ name: 'Tuned up', text: describeUpgrade(c) }], 230);
};

function showTuneup(ctx: Ctx, mode: 'ask' | 'upgrade' | 'remove' = 'ask'): void {
  const { run, stage } = ctx;
  if (mode === 'upgrade') {
    const { items, at } = cardItems(run, canUpgrade, (c) => `Tune up ${c.name}`, (c) => describeUpgrade(c), tuneInspect);
    return stage.replaceChildren(
      pickPanel({
        title: 'Tune up one card',
        sub: 'Its main number goes up by 1, or it gains a small bonus. Tap a card to read what it becomes; tap the ? to see the new card. Free, once per card.',
        items,
        empty: 'Every card is already tuned up.',
        onConfirm: (item) => {
          if (run.tuneUp(at[items.indexOf(item)])) ctx.done();
        },
        extra: [{ label: 'Back', onClick: () => showTuneup(ctx) }],
      }),
    );
  }
  if (mode === 'remove') {
    const { items, at } = cardItems(run, () => true, (c) => `Remove ${c.name}`, (c) => c.text);
    return stage.replaceChildren(
      pickPanel({
        title: 'Tune-up bay: remove a card',
        sub: 'Cut one card out of your deck for good. Your ace stays. Removing a mech card sends its pilot away with it.',
        items,
        onConfirm: (item) => {
          if (run.workshopScrap(at[items.indexOf(item)])) ctx.done();
        },
        extra: [{ label: 'Back', onClick: () => showTuneup(ctx) }],
      }),
    );
  }
  const can = run.deck.filter(canUpgrade).length;
  stage.replaceChildren(
    h('h2', { class: 'st', text: 'Tune-up bay' }),
    h('p', { class: 'sub', text: 'An empty bay with a bench of tools. One job is free: pick one.' }),
    h(
      'div',
      { class: 'choices' },
      h(
        'button',
        { class: 'plate choice', type: 'button', disabled: can === 0, onclick: () => showTuneup(ctx, 'upgrade'), 'data-autofocus': '' },
        h('div', { class: 'paint' }, h('i', { class: 'stripe' })),
        h('span', { class: 'lbl st', text: 'Choose one' }),
        h('b', { class: 'st', text: 'Tune up a card' }),
        h('p', { text: can ? `Make one of your ${can} untuned cards better: +1 to its main number, or a small bonus.` : 'Every card is already tuned up.' }),
        h('span', { class: 'cta st', text: 'Choose a card' }),
      ),
      h(
        'button',
        { class: 'plate choice', type: 'button', onclick: () => showTuneup(ctx, 'remove') },
        h('div', { class: 'paint' }, h('i', { class: 'stripe' })),
        h('span', { class: 'lbl st', text: 'Or' }),
        h('b', { class: 'st', text: 'Remove a card' }),
        h('p', { text: 'Cut one card out of the deck for good. A thinner deck draws its best cards more often.' }),
        h('span', { class: 'cta st', text: 'Choose a card' }),
      ),
    ),
    repairBox(ctx) ?? "",
    button('Leave without a job', () => { if (run.leave()) ctx.done(); }, { cls: 'small pale' }),
    benchRow(ctx, () => showTuneup(ctx)),
  );
}

// ---- the Trader ----

function showTrader(ctx: Ctx, v: Extract<Visit, { type: 'trader' }>, view: 'shop' | 'mech' | 'remove' = 'shop'): void {
  const { run, stage } = ctx;
  const back = (): void => showTrader(ctx, run.visit as Extract<Visit, { type: 'trader' }>);
  const purse = h('p', { class: 'purse' }, 'You have ', h('b', { text: `${run.salvage} Salvage` }), '.');
  if (view === 'mech') {
    const targets: { target: 'ace' | number; def: UnitDef; hull: number; wrecked?: boolean; ace: boolean }[] = [];
    if (run.aceHull < run.ace.hull) targets.push({ target: 'ace', def: run.ace, hull: run.aceHull, ace: true });
    run.deck.forEach((c, i) => {
      if (c.kind === 'unit' && (c.wrecked || cardHull(c) < c.unit.hull)) targets.push({ target: i, def: c.unit, hull: cardHull(c), wrecked: c.wrecked, ace: false });
    });
    const items: PickItem[] = targets.map((t, i) => ({
      id: `r${i}`,
      face: unitFace(t.def, { ace: t.ace, hull: t.hull, wrecked: t.wrecked }),
      name: t.def.name,
      text: `Hull ${t.hull} of ${t.def.hull}${t.wrecked ? ', Wrecked' : ''}. Back to full Hull${t.wrecked ? ' and rebuilt' : ''}.`,
      confirm: `Repair ${t.def.name} for ${REPAIR_MECH_PRICE} Salvage`,
      inspect: (src) => inspectDef(src, t.def, { ace: t.ace, hull: t.hull, wrecked: t.wrecked }),
    }));
    return stage.replaceChildren(
      pickPanel({
        title: 'Repair one mech',
        sub: `The Trader's crew rebuilds one mech from top to bottom for ${REPAIR_MECH_PRICE} Salvage.`,
        top: purse,
        items,
        empty: 'Nothing in the squad needs repair.',
        onConfirm: (item) => {
          if (run.buyRepairMech(targets[items.indexOf(item)].target)) {
            ctx.changed();
            back();
          }
        },
        extra: [{ label: 'Back to the stall', onClick: back }],
      }),
    );
  }
  if (view === 'remove') {
    const price = run.removalPrice();
    const { items, at } = cardItems(run, () => true, (c) => `Remove ${c.name} for ${price} Salvage`, (c) => c.text);
    return stage.replaceChildren(
      pickPanel({
        title: 'Remove a card',
        sub: `The Trader takes one card out of your deck for ${price} Salvage. Each removal costs more than the one before. Removing a mech card sends its pilot away with it.`,
        top: purse,
        items,
        onConfirm: (item) => {
          if (run.buyRemoval(at[items.indexOf(item)])) {
            ctx.changed();
            back();
          }
        },
        extra: [{ label: 'Back to the stall', onClick: back }],
      }),
    );
  }

  const stock = v.stock.map((item, i) => {
    const why = run.shopWhyNot(`card:${i}`);
    const face = cardFace(item.card);
    const tile = h('button', { class: 'tile', type: 'button', 'aria-label': `${item.card.name}. ${item.card.text} Inspect.`, onclick: () => inspectCard(face, item.card) }, face);
    return h(
      'div',
      { class: `shop-item${item.sold ? ' sold' : ''}` },
      tile,
      h('span', { class: 'price st', text: item.sold ? 'Sold' : `${item.price} Salvage` }),
      button(item.sold ? 'Sold' : `Buy ${item.card.name}`, () => {
        if (run.buyCard(i)) {
          ctx.changed();
          back();
        }
      }, { cls: 'small', color: 'var(--green)', disabled: why !== null, aria: item.sold ? 'Sold' : `Buy ${item.card.name} for ${item.price} Salvage` }),
      why && !item.sold ? h('span', { class: 'why', text: why }) : null,
    );
  });
  const service = (label: string, price: number, text: string, why: string | null, act: () => void): HTMLElement =>
    h(
      'div',
      { class: 'service' },
      h('div', { class: 'svc-text' }, h('b', { class: 'st', text: label }), h('span', { text: text })),
      h('div', { class: 'svc-buy' }, button(`Pay ${price} Salvage`, act, { cls: 'small', color: 'var(--amber)', disabled: why !== null, aria: `${label} for ${price} Salvage` }), why ? h('span', { class: 'why', text: why }) : null),
    );
  stage.replaceChildren(
    h('h2', { class: 'st', text: 'The Trader' }),
    h('p', { class: 'sub', text: 'A stall on a dead road. Salvage buys cards, repairs and a thinner deck. You can leave without buying anything.' }),
    purse,
    h('div', { class: 'shop' }, stock),
    h(
      'div',
      { class: 'services' },
      service('Repair one mech', REPAIR_MECH_PRICE, 'Full Hull for one mech you pick; Wrecked is rebuilt.', run.shopWhyNot('repair-mech'), () => showTrader(ctx, v, 'mech')),
      service(`Ace +${REPAIR_ACE_HULL} Hull`, REPAIR_ACE_PRICE, `Repair ${run.ace.name} by ${REPAIR_ACE_HULL} Hull.`, run.shopWhyNot('repair-ace'), () => {
        if (run.buyRepairAce()) {
          ctx.changed();
          back();
        }
      }),
      service('Remove a card', run.removalPrice(), `Cut one card from your deck. The price goes up by 5 each time (${run.removals} so far).`, run.shopWhyNot('remove'), () => showTrader(ctx, v, 'remove')),
    ),
    button('Leave the stall', () => { if (run.leave()) ctx.done(); }, { cls: 'small pale' }),
    benchRow(ctx, back),
  );
}

// ---- rescue ----

function showRescue(ctx: Ctx, v: Extract<Visit, { type: 'rescue' }>): void {
  const { run, stage } = ctx;
  const s = run.here();
  const card = v.card;
  if (!card || s.kind !== 'rescue') {
    return void stage.replaceChildren(
      plate('panel', {}, h('span', { class: 'lbl st', text: 'Distress call' }), h('h2', { class: 'st', text: 'Nobody here' }), h('p', { class: 'intro', text: `The call is old. Whoever sent it was picked up long ago, and left a cache behind: ${v.cache} Salvage, now yours.` })),
      button('Move on', () => { if (run.leave()) ctx.done(); }, { cls: 'confirm-btn', color: 'var(--green)', wrapCls: 'launch' }),
    );
  }
  const pilot = card.unit.pilot ?? card.name;
  const payWhy = run.rescueWhyNot('pay');
  const skirmishPay = run.payoutFor({ ...s, kind: 'fight', rescue: true });
  stage.replaceChildren(
    plate(
      'panel rescue-panel',
      {},
      h('span', { class: 'lbl st', text: 'Distress call' }),
      h('h2', { class: 'st st-big', text: `${pilot} is stranded` }),
      h('div', { class: 'rescue-head' }, cardFace(card), h('div', {}, h('p', { class: 'intro', text: `${pilot} is flying ${card.unit.name}, half its Hull gone. ${s.encounter.intro ?? ''}` }), quote(run, pilot, 'hurt', 3))),
    ),
    h(
      'div',
      { class: 'choices rescue-choices' },
      h(
        'button',
        { class: 'plate choice', type: 'button', onclick: () => { if (run.rescueFight()) { ctx.changed(); ctx.stage.replaceChildren(); showStop(ctx); } }, 'data-autofocus': '' },
        h('div', { class: 'paint' }, h('i', { class: 'stripe' })),
        h('span', { class: 'lbl st', text: 'Fight' }),
        h('b', { class: 'st', text: 'Fight the skirmish' }),
        h('p', { text: `One short wave. Win and ${pilot} joins at half Hull, and you earn ${skirmishPay} Salvage. Lose and the climb is over.` }),
        h('span', { class: 'cta st', text: 'See the enemy' }),
      ),
      h(
        'button',
        { class: 'plate choice', type: 'button', disabled: payWhy !== null, onclick: () => { if (run.rescuePay()) ctx.done(); } },
        h('div', { class: 'paint' }, h('i', { class: 'stripe' })),
        h('span', { class: 'lbl st', text: 'Pay' }),
        h('b', { class: 'st', text: `Pay ${RESCUE_PRICE} Salvage` }),
        h('p', { text: payWhy ?? `Buy ${pilot} out without a fight. They join at half Hull.` }),
        h('span', { class: 'cta st', text: payWhy ? 'Not enough Salvage' : 'Pay and go' }),
      ),
    ),
    button('Pass by', () => { if (run.leave()) ctx.done(); }, { cls: 'small pale' }),
    benchRow(ctx, () => showRescue(ctx, v)),
  );
}

// ---- story events ----

function showEvent(ctx: Ctx, v: Extract<Visit, { type: 'event' }>): void {
  const { run, stage } = ctx;
  const def = run.eventDef();
  if (!def) return void stage.replaceChildren(h('p', { class: 'empty', text: 'This story has been lost.' }), button('Move on', () => { if (run.leave()) ctx.done(); }, { cls: 'small' }));
  const art = eventArt(def.id);
  const head = [
    art ? h('div', { class: 'event-art' }, h('img', { src: art, alt: '' })) : null,
    h('span', { class: 'lbl st', text: 'Story' }),
    h('h2', { class: 'st st-big', text: def.title }),
    h('p', { class: 'intro', text: def.text }),
  ];
  const ace = run.ace.name;
  if (v.result === null) {
    const hurt = run.aceHull * 2 <= run.ace.hull;
    return void stage.replaceChildren(
      plate('panel event-panel', {}, ...head, quote(run, run.ace.pilot ?? run.ace.name, hurt ? 'hurt' : 'start')),
      h(
        'div',
        { class: 'event-choices' },
        def.choices.map((c, i) => {
          const why = run.choiceWhyNot(c);
          return h(
            'button',
            { class: 'plate evchoice', type: 'button', disabled: why !== null, onclick: () => { if (run.eventChoose(i) !== null) { ctx.changed(); showStop(ctx); } }, 'data-autofocus': i === 0 ? '' : undefined },
            h('div', { class: 'paint' }),
            h('b', { class: 'st', text: c.label }),
            h('span', { class: 'ev-what', text: previewChoice(c, ace) }),
            why ? h('span', { class: 'why', text: why }) : null,
          );
        }),
      ),
      benchRow(ctx, () => showEvent(ctx, v)),
    );
  }
  const choice = v.choice === null ? undefined : def.choices[v.choice];
  const happened = describeList(v.outcome, ace);
  const next = v.pending[0];
  const pickBlock: HTMLElement[] = [];
  if (next) {
    // Settle what the story asks the player to choose.
    return void showPending(ctx, v, def.title, choice?.label ?? '', v.result, happened);
  }
  void pickBlock;
  stage.replaceChildren(
    plate('panel event-panel', {}, ...head, h('p', { class: 'result' }, h('b', { text: choice ? `${choice.label}: ` : '' }), v.result), h('p', { class: 'happened', text: happened ? `What happened: ${happened}.` : 'Nothing else happened.' }), quote(run, run.ace.pilot ?? run.ace.name, v.outcome.some((f) => f.t === 'hull' && f.n < 0) ? 'hurt' : 'start', 5)),
    button('Move on', () => { if (run.eventDone()) ctx.done(); }, { cls: 'confirm-btn', color: 'var(--green)', wrapCls: 'launch', aria: 'Move on' }),
  );
  (stage.querySelector('.launch button') as HTMLElement)?.setAttribute('data-autofocus', '');
}

function showPending(ctx: Ctx, v: Extract<Visit, { type: 'event' }>, title: string, label: string, result: string, happened: string): void {
  const { run, stage } = ctx;
  const p = v.pending[0];
  const resume = (): void => showStop(ctx);
  const story = h('p', { class: 'result' }, h('b', { text: label ? `${label}: ` : '' }), result, ' ', happened ? `So far: ${happened}.` : '');
  if (p.t === 'mod') {
    const mod = run.modById(p.id)!;
    return showModTarget(ctx, mod, (target) => run.eventPick(target), resume, resume);
  }
  if (p.t === 'lose') {
    const { items, at } = cardItems(run, () => true, (c) => `Give up ${c.name}`, (c) => c.text);
    return stage.replaceChildren(
      pickPanel({ title: `${title}: give up a card`, sub: 'Pick the card this costs you. It leaves the deck for good. Your ace stays; a mech card takes its pilot with it.', top: story, items, onConfirm: (item) => { if (run.eventPick(at[items.indexOf(item)])) { ctx.changed(); resume(); } } }),
    );
  }
  const { items, at } = cardItems(run, canUpgrade, (c) => `Tune up ${c.name}`, (c) => describeUpgrade(c), tuneInspect);
  stage.replaceChildren(
    pickPanel({ title: `${title}: tune up a card`, sub: 'Pick the card that gets better. Its main number goes up by 1, or it gains a small bonus.', top: story, items, onConfirm: (item) => { if (run.eventPick(at[items.indexOf(item)])) { ctx.changed(); resume(); } } }),
  );
}

// ---- the pick after an elite fight ----

function showReward(ctx: Ctx, v: Extract<Visit, { type: 'reward' }>): void {
  const { run, stage } = ctx;
  const items: PickItem[] = v.offers.map((card, i) => ({
    id: `e${i}`,
    face: cardFace(card),
    name: card.name,
    text: card.text,
    confirm: card.kind === 'unit' ? `Recruit ${card.unit.pilot ?? card.name}` : `Take ${card.name}`,
    inspect: (src) => inspectCard(src, card),
  }));
  stage.replaceChildren(
    pickPanel({
      title: 'Elite reward: pick one',
      sub: `The squad's spoils: ${run.lastReport.salvage} Salvage already in the purse, and one of these. Every card here is already tuned up.`,
      items,
      onConfirm: (item) => {
        if (run.takeReward(items.indexOf(item))) ctx.done();
      },
      extra: [{ label: 'Take none', onClick: () => { if (run.takeReward(-1)) ctx.done(); } }],
    }),
  );
}

/** Draws whatever the squad's current stop needs. */
export function showStop(ctx: Ctx): void {
  const { run } = ctx;
  const v = run.visit;
  const stop = run.current();
  if (v?.type === 'reward') return showReward(ctx, v);
  if (stop?.kind === 'fight') return showFight(ctx, stop);
  switch (v?.type) {
    case 'holdfast':
      return showOffers(ctx, 'holdfast');
    case 'salvage':
      return showOffers(ctx, 'salvage');
    case 'workshop':
      return showWorkshop(ctx);
    case 'tuneup':
      return showTuneup(ctx);
    case 'trader':
      return showTrader(ctx, v);
    case 'rescue':
      return showRescue(ctx, v);
    case 'event':
      return showEvent(ctx, v);
    default:
      ctx.stage.replaceChildren(h('p', { class: 'empty', text: 'Nothing to do here.' }), button('Move on', () => { run.advance(); ctx.done(); }, { cls: 'small' }));
  }
}

export { nodeIcon };
