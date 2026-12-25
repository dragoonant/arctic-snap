import { Screen, nav, state } from '../app';
import { button, h, Kid, sleep, svg } from '../dom';
import { Battle, unitMaxHull, unitPower } from '../../core/battle';
import { Forecast, forecast, forecastHouse, forecastSkill } from '../../core/forecast';
import { Action, ActiveHymn, BattleEvent, CardDef, Lanes, LANES, SLOTS, Unit, UnitCard, UnitDef } from '../../core/types';
import { recordVictory } from '../../core/watch';
import { WATCH_ZERO } from '../../data/content';
import { autosave } from '../../session';
import { clearRun, loadSave, storeSave } from '../../storage';
import { cardFace, groupCards, hoistSvg, figureUnit, figureStandIn, artEl, skillReady } from '../plates';
import { arrive, breakApart, clank, cutIn, flashWhite, kick, lunge, primeBounds, recoil, shake, slide, steam, walkIn, wobble } from '../figfx';
import { BoardFigure, makeFigure } from '../rig/figures';
import { LightKind, bandKey, createScene } from '../scene';
import { Moment, createSpeaker, lineFor } from '../pilotsay';
import { figureArt, figureFlip, pilotArt } from '../art';
import scorchUrl from '../../assets/fx/scorch-0.webp';
import { Weapon, weaponFor } from '../weapons';
import { InspectAction, inspectCard, inspectDef, inspectHymn, inspectUnit } from '../inspect';
import { openSlate, toast, pushLayer } from '../layers';
import { Fx, Pt, createFx } from '../fx';
import { settings, stepMs } from '../settings';
import { playSfx, Sfx } from '../audio';
import { bandTrack, problemLine } from './common';
import { place } from '../bands';

const DRAG_MOUSE = 6;
/** How long a unit is held still before its details open (D42). */
const HOLD_MS = 520;
const DRAG_TOUCH = 10;

interface Press {
  kind: 'card' | 'unit';
  id: number;
  el: HTMLElement;
  x: number;
  y: number;
  type: string;
  dragging: boolean;
  ghost?: HTMLElement;
  /** The long-press timer on a unit (details). */
  hold?: number;
}

export function fightScreen(resumed: boolean): Screen {
  const run = state.run!;
  const battle = state.battle as Battle;
  const stop = run.current();
  if (!stop || stop.kind !== 'fight') throw new Error('No fight at this stop.');
  const encounter = stop.encounter;
  if (import.meta.env.DEV) (window as unknown as { battle: Battle }).battle = battle;

  let viewLanes: Lanes | null = null;
  let busy = false;
  let skip = false;
  let armed: number | null = null;
  /** A unit whose skill is armed and waiting for a target. */
  let armedSkill: number | null = null;
  let viewHymn: ActiveHymn | null | undefined;
  /** A unit of yours picked up by a tap, waiting for a bay to be tapped. */
  let moving: number | null = null;
  let press: Press | null = null;
  let fx: Fx | null = null;
  let destroyed = false;
  const log: { turn: number; text: string }[] = [];
  /** The watch log is kept across a reload under its own small key (the save itself is not touched): the last 60 lines of this fight. */
  const LOG_KEY = 'long-watch-fightlog';
  const logId = `${run.ace.id}|${run.index}|${encounter.name}`;
  let logTimer = 0;
  const storeLog = (): void => {
    window.clearTimeout(logTimer);
    logTimer = window.setTimeout(() => {
      try {
        localStorage.setItem(LOG_KEY, JSON.stringify({ id: logId, lines: log.slice(-60).map((l) => ({ turn: l.turn, text: l.text.slice(0, 140) })) }));
      } catch {
        // A log that cannot be kept is only a log.
      }
    }, 250);
  };
  const readLog = (): { turn: number; text: string }[] => {
    try {
      const saved = JSON.parse(localStorage.getItem(LOG_KEY) ?? 'null') as { id?: string; lines?: { turn: number; text: string }[] } | null;
      return saved?.id === logId && Array.isArray(saved.lines) ? saved.lines.filter((l) => typeof l.text === 'string' && typeof l.turn === 'number') : [];
    } catch {
      return [];
    }
  };
  let plates = new Map<number, HTMLElement>();
  let lastRects = new Map<number, DOMRect>();
  let lastFig = new Map<number, { rect: DOMRect; src?: string; flip: boolean }>();
  let lastSide = new Map<number, 'player' | 'enemy'>();
  let drawer: { list: HTMLElement; close: () => void } | null = null;
  /** Burn marks left by wrecks, by bay (side-lane-slot), for the rest of the fight. */
  const scorches = new Map<string, boolean>();
  /** The attack being shown, so the hits that follow it know the weapon. */
  let shot: { weapon: Weapon; targets: number[] } | null = null;
  let woundTimer: number | undefined;
  /** The layered figure of every unit on the board, kept across redraws so its motion carries on. */
  const figs = new Map<number, BoardFigure>();

  const lanesNow = (): Lanes => viewLanes ?? battle.state.lanes;
  const hymnNow = (): ActiveHymn | null => (viewHymn !== undefined ? viewHymn : battle.state.hymn);
  /** The Withdraw button in a wingmate's details, when the engine allows it. */
  const withdrawAct = (u: Unit): InspectAction | undefined =>
    !busy && battle.whyNot({ type: 'withdraw', uid: u.uid }) === null
      ? { label: `Withdraw ${u.def.name}`, note: `Free. ${u.def.name} leaves the board and its card goes to your discard pile with ${u.hull} Hull.`, onClick: () => void perform({ type: 'withdraw', uid: u.uid }) }
      : undefined;

  // ---- skeleton ----
  const turnEl = h('p', {});
  const waveEl = h('button', { class: 'reinf slate', type: 'button', onclick: () => showWaves() });
  const board = h('main', { class: 'board' });
  const hint = h('div', { class: 'hint', role: 'status' });
  const banner = h('div', { class: 'banner', 'aria-live': 'polite' });
  const hoistBtn = h('button', { class: 'hoist', type: 'button', onclick: () => doResupply() });
  const drawBtn = h('button', { class: 'pile draw', type: 'button', onclick: () => showPile('draw') });
  const discardBtn = h('button', { class: 'pile discard', type: 'button', onclick: () => showPile('discard') });
  const handEl = h('div', { class: 'hand', role: 'group', 'aria-label': 'Your hand' });
  const holdBtn = button([h('b', { text: 'Hold' }), h('span', { text: 'End turn' })], () => perform({ type: 'pass' }), { aria: 'Hold: end the turn', wrapCls: 'hold' });
  const callBtn = button('Bring them in now', () => { if (!busy) void perform({ type: 'callWave' }); }, { aria: 'Bring the next wave in now. Free.', cls: 'small' });
  const callEl = h('div', { class: 'callwave', role: 'status' });
  callEl.style.display = 'none';
  const logBtn = h('button', { class: 'logbtn plate', type: 'button', 'aria-label': 'Open the watch log', onclick: () => openLog() });
  const fxHost = h('div', { class: 'fxhost', 'aria-hidden': 'true' });
  const floats = h('div', { class: 'floats', 'aria-hidden': 'true' });
  const speaker = createSpeaker(floats);
  const hymnBar = h('button', { class: 'hymnbar plate', type: 'button' });
  hymnBar.style.display = 'none';
  const forecastEl = h('div', { class: 'forecast slate', role: 'status' });
  forecastEl.style.display = 'none';

  const where = place(run);
  const band = bandKey(stop);
  const isBoss = stop.boss === true || stop.cradle === true;
  const scene = createScene(band, isBoss);
  const el = h(
    'div',
    { class: `screen fight band-${band}${isBoss ? ' boss' : ''}` },
    scene.back,
    h('header', { class: 'top' }, h('div', { class: 'where' }, h('div', { class: 'where-title' }, stop.elite ? h('span', { class: 'elite-tag st', text: 'Elite' }) : null, h('h1', { class: 'st st-big', text: encounter.name })), turnEl), h('div', { class: 'climb' }, bandTrack(run), h('div', { class: 'cap' }, 'Climb', h('b', { class: 'st', text: `Stop ${where.stop} of ${where.stops}` }))), waveEl),
    problemLine(),
    hymnBar,
    board,
    callEl,
    scene.front,
    h('footer', { class: 'zone' }, h('div', { class: 'rail d' }), hoistBtn, drawBtn, handEl, discardBtn, holdBtn, logBtn),
    hint,
    fxHost,
    floats,
    forecastEl,
    banner,
  );

  // ---- rendering ----
  function slotEl(side: 'player' | 'enemy', lane: number, slot: number): HTMLElement {
    const mine = side === 'player';
    return h('button', { class: 'slot', type: 'button', dataset: { side, lane, slot }, 'aria-label': `${mine ? 'Your' : 'Enemy'} open slot, lane ${lane + 1}, slot ${slot + 1}`, onclick: () => tapSlot(side, lane, slot) }, h('i', { class: 'open' }));
  }

  /** A spot on the floor (D42): four faint painted brackets round an oval, with chevrons on the front spot. */
  const markSvg = (): SVGSVGElement => svg('<svg class="mark" viewBox="0 0 160 40" preserveAspectRatio="none" aria-hidden="true"><ellipse class="edge" cx="80" cy="20" rx="76" ry="17"/><path class="tick" d="M14 9Q22 4 34 3M126 3Q138 4 146 9M14 31Q22 36 34 37M126 37Q138 36 146 31"/><g class="chev"><path d="M66 13L75 20L66 27H70L79 20L70 13Z"/><path d="M81 13L90 20L81 27H85L94 20L85 13Z"/></g></svg>');

  /** A burn mark on the deck under a bay's figure; it takes no pointer input. */
  function scorchEl(flip: boolean): HTMLElement {
    const s = h('i', { class: 'scorch', 'aria-hidden': 'true' });
    s.style.setProperty('--scorch', `url(${scorchUrl})`);
    if (flip) s.style.setProperty('--sx', '-1');
    return s;
  }

  const phaseOf = (uid: number): number => (performance.now() / 1000 + uid * 0.9) % 3.6;

  /** The unit's figure: made once, then the same one is put back in each redrawn plate. */
  function figureFor(u: Unit): BoardFigure {
    let f = figs.get(u.uid);
    if (!f) {
      f = makeFigure({ id: u.def.id, boss: u.def.boss, elite: /\belite\b/i.test(u.def.name) || (u.def as { elite?: boolean }).elite === true }, u.uid, figureFlip(u.def.id, u.side), () => figureStandIn(u.def));
      figs.set(u.uid, f);
    }
    return f;
  }
  const rigOf = (uid: number | undefined) => (uid === undefined ? null : (figs.get(uid)?.rig ?? null));

  function renderBoard(): void {
    const lanes = lanesNow();
    // Remember where each figure stood, so a destroyed one can still break apart there and a moved one can slide.
    const hostRect = el.getBoundingClientRect();
    lastRects = new Map();
    lastFig = new Map();
    lastSide = new Map();
    for (const [uid, node] of plates) {
      const r = node.getBoundingClientRect();
      lastRects.set(uid, new DOMRect(r.left - hostRect.left, r.top - hostRect.top, r.width, r.height));
      const sp = node.querySelector<HTMLElement>('.sprite');
      if (sp) {
        const q = sp.getBoundingClientRect();
        lastFig.set(uid, { rect: new DOMRect(q.left - hostRect.left, q.top - hostRect.top, q.width, q.height), src: figureArt(node.dataset.art ?? ''), flip: sp.classList.contains('flip') });
      }
      lastSide.set(uid, node.dataset.side as 'player' | 'enemy');
    }
    plates = new Map();
    const cell = (side: 'player' | 'enemy', lane: number, slot: number): HTMLElement => {
      const u = lanes[side][lane][slot];
      const kids: Kid[] = [markSvg()];
      const key = `${side}-${lane}-${slot}`;
      if (scorches.has(key)) kids.push(scorchEl(scorches.get(key)!));
      if (u) {
        primeBounds(figureArt(u.def.id));
        const fig = figureFor(u);
        const p = figureUnit(u, lanes, { phase: phaseOf(u.uid), hymn: hymnNow(), sprite: fig.sprite });
        // Badly hurt (a quarter Hull or less): the figure slumps.
        fig.rig?.setSlump(u.hull > 0 && u.hull / unitMaxHull(u, hymnNow()) <= 0.25 ? 1 : 0);
        plates.set(u.uid, p);
        kids.push(p);
      } else kids.push(slotEl(side, lane, slot));
      return h('div', { class: `bay s${slot} ${side === 'player' ? 'ally-side' : 'foe-side'}` }, kids);
    };
    const rows: HTMLElement[] = [];
    for (let lane = 0; lane < LANES; lane++) {
      const mine = [2, 1, 0].filter((sl) => sl < SLOTS).map((sl) => cell('player', lane, sl));
      const theirs = [0, 1, 2].filter((sl) => sl < SLOTS).map((sl) => cell('enemy', lane, sl));
      rows.push(h('section', { class: `side lane${lane + 1}p`, 'aria-label': `Your lane ${lane + 1}` }, mine));
      rows.push(h('section', { class: `side lane${lane + 1}e`, 'aria-label': `Enemy lane ${lane + 1}` }, theirs));
    }
    board.replaceChildren(h('div', { class: 'gut', 'aria-hidden': 'true' }), ...rows);
    // A unit that has left the board takes its figure with it.
    for (const [uid, f] of figs) {
      if (plates.has(uid)) continue;
      f.destroy();
      figs.delete(uid);
    }
    turnEl.replaceChildren(h('b', { text: where.band }), ` · Turn ${battle.state.turn}`, h('span', { class: 'm', text: `Stop ${where.stop} of ${where.stops}` }));
    // Machines that changed bay slide along the floor to the new one.
    if (!settings().reduceMotion && lastRects.size) {
      for (const [uid, node] of plates) {
        const old = lastRects.get(uid);
        if (!old) continue;
        const r = node.getBoundingClientRect();
        const dx = old.left - (r.left - hostRect.left);
        const dy = old.top - (r.top - hostRect.top);
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) slide(node, dx, dy, stepMs(300));
      }
    }
  }

  function waveInfo(): { n: string; label: string; text: string } {
    const s = battle.state;
    if (s.waves.length > 0) {
      const n = Math.max(1, s.waveTimer);
      return { n: String(n), label: 'Next wave', text: `Reinforcements in ${n} ${n === 1 ? 'turn' : 'turns'}` };
    }
    if (s.pending.length > 0) return { n: String(s.pending.length), label: 'Waiting', text: 'Waiting for a free slot' };
    return { n: String(battle.allUnits('enemy').length), label: 'Final wave', text: 'Enemies left on the field' };
  }

  /** The Hymn being sung: name, what it does in a few words, and the turns left. */
  function renderHymn(): void {
    const a = hymnNow();
    if (!a) {
      hymnBar.style.display = 'none';
      return;
    }
    hymnBar.style.display = '';
    hymnBar.onclick = () => inspectHymn(hymnBar, a);
    hymnBar.setAttribute('aria-label', `Hymn: ${a.card.name}. ${a.card.text} ${a.left} ${a.left === 1 ? 'turn' : 'turns'} left. Open for details.`);
    hymnBar.replaceChildren(
      h('i', { class: 'paint' }),
      h('span', { class: 'hb-type st', text: 'Hymn' }),
      h('b', { class: 'hb-name st', text: a.card.name }),
      h('span', { class: 'hb-text', text: a.card.text.replace(/\. Used up\.?$/, '.') }),
      h('span', { class: 'hb-left' }, h('b', { class: 'st', text: String(a.left) }), a.left === 1 ? 'turn left' : 'turns left', h('span', { class: 'pips' }, Array.from({ length: a.card.turns }, (_, i) => h('i', { class: i < a.left ? 'on' : '' })))),
    );
  }

  function renderWave(): void {
    const w = waveInfo();
    const s = battle.state;
    const clear = s.result === 'ongoing' && s.waves.length > 0 && s.pending.length === 0 && battle.allUnits('enemy').length === 0;
    callEl.style.display = clear ? '' : 'none';
    if (clear) {
      const n = Math.max(1, s.waveTimer);
      callEl.replaceChildren(h('b', { class: 'st', text: 'Field clear' }), h('span', { text: `Next wave in ${n} ${n === 1 ? 'turn' : 'turns'}. Keep playing cards, or` }), callBtn);
    }
    waveEl.replaceChildren(h('b', { class: 'n st', text: w.n }), h('span', {}, h('b', { text: w.label }), w.text));
    waveEl.setAttribute('aria-label', `${w.label}: ${w.text}. Open to see what is coming.`);
  }

  function renderZone(): void {
    const s = battle.state;
    const charged = s.resupply >= s.resupplyMax;
    hoistBtn.className = `hoist${charged ? ' charged' : ''}`;
    hoistBtn.setAttribute('aria-label', `Resupply, charge ${s.resupply} of ${s.resupplyMax}. ${charged ? 'Free: redraws your hand.' : 'Redraws your hand but uses the turn.'}`);
    hoistBtn.replaceChildren(hoistSvg(s.resupply, s.resupplyMax), h('div', { class: 'row' }, h('span', { text: 'Resupply' }), h('b', { class: 'st' }, String(s.resupply), h('small', { text: `/${s.resupplyMax}` })), h('em', { text: charged ? 'Free' : 'Uses turn' })));
    const pile = (btn: HTMLElement, n: number, label: string): void => {
      btn.replaceChildren(h('span', { class: 's plate' }, h('span', { class: 'paint' })), h('span', { class: 's plate' }, h('span', { class: 'paint' })), h('span', { class: 'top-card plate' }, h('span', { class: 'paint' }, h('i', { class: 'stripe' })), h('b', { class: 'st', text: String(n) }), h('span', { text: label })), h('span', { class: 'tap', text: 'View pile' }));
      btn.setAttribute('aria-label', `${label} pile, ${n} ${n === 1 ? 'card' : 'cards'}. Open to see them.`);
    };
    pile(drawBtn, s.deck.length, 'Draw');
    pile(discardBtn, s.discard.length, 'Discard');
    renderHand();
    renderLogBtn();
  }

  function renderHand(): void {
    // The card count sizes and overlaps the cards so a big hand never spreads over the piles.
    handEl.style.setProperty('--n', String(Math.max(1, battle.state.hand.length)));
    handEl.replaceChildren(
      h('div', { class: 'rail' }),
      ...battle.state.hand.map((card, i) => {
        const face = cardFace(card);
        const lens = h('button', { class: 'lens', type: 'button', 'aria-label': `Inspect ${card.name}`, text: '?', onclick: (ev: Event) => { ev.stopPropagation(); inspectCard(face, card); }, onpointerdown: (ev: Event) => ev.stopPropagation() });
        return h('div', { class: `hang${armed === i ? ' armed' : ''}`, dataset: { hand: i }, role: 'button', tabindex: '0', 'aria-pressed': String(armed === i), 'aria-label': `${card.name}. ${card.text}` }, h('i', { class: 'hook' }), face, lens);
      }),
    );
  }

  function renderLogBtn(): void {
    const last = log[log.length - 1];
    logBtn.replaceChildren(h('i', { class: 'paint' }), h('i', { class: 'pull' }), h('h5', { class: 'st' }, 'The watch log ', h('i', { text: '▲' })), ...(last ? [h('div', { class: 'ln' }, h('time', { text: `Turn ${last.turn}` }), h('span', { text: last.text }))] : []));
  }

  function renderAll(): void {
    renderBoard();
    renderHymn();
    renderWave();
    renderZone();
    setTargets(armed);
    if (moving !== null) {
      if (!busy && battle.findUnit(moving)) selectMove(moving);
      else moving = null;
    }
  }

  function say(text: string, turn = battle.state.turn): void {
    log.push({ turn, text });
    storeLog();
    if (drawer) drawer.list.append(logLine(log[log.length - 1]));
    if (drawer) drawer.list.scrollTop = drawer.list.scrollHeight;
  }
  const logLine = (l: { turn: number; text: string }): HTMLElement => h('li', {}, h('time', { text: `Turn ${l.turn}` }), l.text);

  function openLog(): void {
    if (drawer) return;
    const list = h('ol', { class: 'log-list' }, log.map(logLine));
    const panel = h('aside', { class: 'logdrawer plate', role: 'dialog', 'aria-label': 'The watch log' }, h('div', { class: 'paint' }), h('header', {}, h('h2', { class: 'st', text: 'The watch log' }), h('button', { class: 'inspect-x', type: 'button', text: 'Close', onclick: () => close() })), list);
    const wrap = h('div', { class: 'drawer-wrap' }, panel);
    let release = (): void => {};
    const close = (): void => {
      drawer = null;
      release();
      renderLogBtn();
    };
    release = pushLayer(wrap, close);
    drawer = { list, close };
    list.scrollTop = list.scrollHeight;
    (panel.querySelector('button') as HTMLElement).focus({ preventScroll: true });
  }

  // ---- piles and waves ----
  function showPile(which: 'draw' | 'discard'): void {
    const s = battle.state;
    const cards = which === 'draw' ? groupCards(s.deck) : s.discard.map((card) => ({ card, count: 1 }));
    const title = which === 'draw' ? `Draw pile (${s.deck.length})` : `Discard pile (${s.discard.length})`;
    const sub = which === 'draw' ? 'Sorted by type and name, so the draw order stays hidden.' : 'In the order they were played, oldest first.';
    const grid = h(
      'div',
      { class: 'grid scroller' },
      cards.map(({ card, count }) => {
        const face = cardFace(card, { count });
        return h('button', { class: 'tile', type: 'button', 'aria-label': `${card.name}${count > 1 ? `, ${count} copies` : ''}. Inspect.`, onclick: () => inspectCard(face, card) }, face);
      }),
    );
    openSlate({ title, cls: 'wide', body: [h('p', { class: 'sub', text: sub }), cards.length ? grid : h('p', { class: 'empty', text: 'No cards in this pile.' })], buttons: [{ label: 'Close' }] });
  }

  function showWaves(): void {
    const s = battle.state;
    const rows: HTMLElement[] = [];
    const chip = (def: import('../../core/types').UnitDef, n: number): HTMLElement => {
      const c = h('button', { class: 'foechip', type: 'button', 'aria-label': `${def.name}${n > 1 ? ` times ${n}` : ''}. Inspect.`, onclick: () => inspectDef(c, def) }, artEl(def, false), h('span', { text: `${def.name}${n > 1 ? ` ×${n}` : ''}` }));
      return c;
    };
    const group = (defs: import('../../core/types').UnitDef[]): HTMLElement => {
      const m = new Map<string, { def: import('../../core/types').UnitDef; n: number }>();
      for (const d of defs) m.set(d.id, { def: d, n: (m.get(d.id)?.n ?? 0) + 1 });
      return h('div', { class: 'foes' }, [...m.values()].map((x) => chip(x.def, x.n)));
    };
    if (s.pending.length) rows.push(h('div', { class: 'wave-row' }, h('span', { class: 'lbl st', text: 'Waiting for a free slot' }), group(s.pending)));
    let turns = Math.max(1, s.waveTimer);
    s.waves.forEach((w, i) => {
      if (i > 0) turns += w.delay;
      rows.push(h('div', { class: 'wave-row' }, h('span', { class: 'lbl st', text: `In about ${turns} ${turns === 1 ? 'turn' : 'turns'}${i === s.waves.length - 1 ? ' (last wave)' : ''}` }), group(w.units)));
    });
    openSlate({
      title: 'What is coming',
      body: [h('p', { class: 'sub', text: s.waves.length ? 'A wave arrives when its count runs out, even if the field is clear. You can bring the next one in now; it does not use your turn.' : 'No more waves. Clear the field to win.' }), ...rows],
      buttons: s.waves.length && !busy ? [{ label: 'Bring the next wave in now', color: 'var(--rust, #c4622d)', onClick: () => void perform({ type: 'callWave' }) }, { label: 'Close' }] : [{ label: 'Close' }],
    });
  }

  function doResupply(): void {
    if (busy) return;
    const s = battle.state;
    if (s.resupply >= s.resupplyMax) return void perform({ type: 'resupply' });
    openSlate({
      title: 'Resupply now?',
      body: h('p', { text: `The hoist is only at ${s.resupply} of ${s.resupplyMax}. You will redraw your hand, but it uses this turn. Wait until it is full and Resupply is free.` }),
      buttons: [{ label: 'Resupply and end turn', onClick: () => perform({ type: 'resupply' }) }, { label: 'Not yet' }],
    });
  }

  // ---- targets, forecast ----
  function chipText(f: Forecast): string {
    if (f.lethal) return 'Destroys';
    if (f.blockedBy) return 'Blocked';
    if (f.shielded) return 'Shielded';
    if (f.damage) return `-${f.damage}`;
    if (f.repair) return `+${f.repair} Hull`;
    if (f.heat) return `+${f.heat} Heat`;
    if (f.cools) return 'Cools';
    if (f.jam) return `Cycle +${f.jam}`;
    if (f.overclock) return `Cycle -${f.overclock}`;
    if (f.squadSpeedUp) return `Cycle -${f.squadSpeedUp}`;
    if (f.corrode) return `Corrode ${f.corrode}`;
    if (f.lockOn) return 'Lock-on';
    if (f.scrapGained) return `+${f.scrapGained} Scrap`;
    return 'No effect';
  }

  function forecastParts(f: Forecast, u: Unit): { head: string; lines: { text: string; strong?: string }[] } {
    const lines: { text: string; strong?: string }[] = [];
    let head = '';
    const add = (t: string): void => {
      if (!head) head = t;
      else lines.push({ text: t });
    };
    if (f.raw > 0) {
      head = `${f.raw} damage`;
      if (f.blockedBy) lines.push({ text: 'blocked by ', strong: `Plating ${f.blockedBy}` });
      else if (f.shielded) lines.push({ text: 'a Drone takes the hit instead' });
      else {
        if (f.doubled) lines.push({ text: 'doubled by Lock-on' });
        if (f.lethal) lines.push({ text: 'destroys ', strong: u.def.name });
        else if (f.secondWind) lines.push({ text: 'Second Wind brings it back' });
        else lines.push({ text: `${u.hull - f.damage} Hull left` });
      }
    }
    if (f.repair > 0) add(`Repair ${f.repair}`);
    else if (!head && u.hull >= u.def.hull && battle.state.hand.length) {
      /* a repair card on a full-Hull unit falls through below */
    }
    if (f.cools) add('Heat removed');
    if (f.heat) {
      add(`+${f.heat} Heat`);
      if (f.overheat) lines.push({ text: 'it overheats and vents' });
    }
    if (f.jam) add(`Cycle +${f.jam}`);
    if (f.overclock) add(`Cycle -${f.overclock}`);
    if (f.squadSpeedUp) add(`Whole squad Cycle -${f.squadSpeedUp}`);
    if (f.corrode) add(`Corrode ${f.corrode}`);
    if (f.lockOn && f.raw === 0) add('Lock-on');
    if (f.scrapGained) add(`+${f.scrapGained} Scrap`);
    if (!head) head = 'No effect';
    return { head, lines };
  }

  function clearTargets(): void {
    el.querySelectorAll('.legal,.legal-ins,.over,.picked,.fchip,.sk-armed').forEach((n) => (n.classList.contains('fchip') ? n.remove() : n.classList.remove('legal', 'legal-ins', 'over', 'picked', 'sk-armed')));
    el.classList.remove('targeting');
    board.classList.remove('sing');
    hint.classList.remove('on');
    hideForecast();
  }

  /** Short chip over a legal target for a house card or a skill on an ally. */
  function houseChip(card: CardDef): string {
    return card.kind === 'rig' ? 'Bolt on' : card.kind === 'stance' ? 'Take stance' : 'Sing';
  }

  /** Lights up what a card (or an armed skill) can be used on, using only the engine's own answers. */
  function setTargets(handIndex: number | null): void {
    clearTargets();
    if (armedSkill !== null && !busy) return setSkillTargets(armedSkill);
    if (handIndex === null || busy) return;
    const card = battle.state.hand[handIndex];
    if (!card) return;
    el.classList.add('targeting');
    const actions = battle.legalActions().filter((a): a is Extract<Action, { type: 'play' }> => a.type === 'play' && a.hand === handIndex);
    if (card.kind === 'ordnance') {
      for (const a of actions) {
        const p = a.target.uid !== undefined ? plates.get(a.target.uid) : undefined;
        if (!p) continue;
        p.classList.add('legal');
        const f = forecast(battle, handIndex, a.target.uid!);
        if (f) p.append(h('span', { class: `fchip${f.blockedBy || f.shielded ? ' dull' : ''}`, text: chipText(f) }));
      }
      hint.textContent = `${card.name}: pick ${card.target === 'enemy' ? 'an enemy' : card.target === 'ally' ? 'one of your units' : 'any unit'}`;
    } else if (card.kind === 'rig' || card.kind === 'stance') {
      for (const a of actions) {
        const p = a.target.uid !== undefined ? plates.get(a.target.uid) : undefined;
        if (!p) continue;
        p.classList.add('legal');
        p.append(h('span', { class: 'fchip', text: houseChip(card) }));
      }
      const why = actions.length ? '' : (battle.allUnits('player').map((u) => battle.whyNot({ type: 'play', hand: handIndex, target: { uid: u.uid } })).find((w) => w) ?? '');
      hint.textContent = actions.length ? `${card.name}: pick one of your mechs` : why;
    } else if (card.kind === 'hymn') {
      const why = battle.whyNot({ type: 'play', hand: handIndex, target: {} });
      board.classList.toggle('sing', !why);
      hint.textContent = why ?? `${card.name}: tap or drop it anywhere on the board to sing it`;
    } else {
      const open = new Set(actions.map((a) => `${a.target.lane}:${a.target.slot}`));
      for (let lane = 0; lane < LANES; lane++) {
        for (let slot = 0; slot < SLOTS; slot++) {
          if (!battle.state.lanes.player[lane] || !open.has(`${lane}:${Math.min(slot, battle.state.lanes.player[lane].length)}`)) continue;
          const u = battle.state.lanes.player[lane][slot];
          if (u) plates.get(u.uid)?.classList.add('legal-ins');
          else el.querySelector(`.slot[data-side="player"][data-lane="${lane}"][data-slot="${slot}"]`)?.classList.add('legal');
        }
      }
      hint.textContent = actions.length ? `${card.name}: pick an open slot (or drop it on a unit to deploy in front of it)` : battle.whyNot({ type: 'play', hand: handIndex, target: { lane: 0 } }) ?? '';
    }
    hint.classList.add('on');
  }

  /** Armed skill: its legal targets light up with a forecast chip each. */
  function setSkillTargets(uid: number): void {
    const u = battle.findUnit(uid);
    const sk = u?.def.skill;
    if (!u || !sk) return void (armedSkill = null);
    el.classList.add('targeting');
    const plate = plates.get(uid);
    plate?.classList.add('sk-armed');
    const say = plate?.querySelector('.sk-text');
    if (say) say.textContent = sk.target === 'none' ? 'Tap to use' : sk.target === 'slot' ? 'Pick a spot' : 'Pick a target';
    if (sk.target === 'none') {
      hint.textContent = `${sk.name}: ${sk.text} Tap ${u.def.name} again to use it. Escape or tap away to cancel.`;
      hint.classList.add('on');
      return;
    }
    const actions = battle.legalActions().filter((a): a is Extract<Action, { type: 'skill' }> => a.type === 'skill' && a.uid === uid);
    for (const a of actions) {
      const t = a.target ?? {};
      if (t.uid !== undefined) {
        const p = plates.get(t.uid);
        if (!p) continue;
        p.classList.add('legal');
        let text = '';
        if (sk.target === 'enemy') {
          const f = forecastSkill(battle, uid, t.uid);
          if (f) text = f.damage || f.blockedBy || f.shielded ? chipText(f) : f.jam ? `Cycle +${f.jam}` : f.lockOn ? 'Lock-on' : f.corrode ? `Corrode ${f.corrode}` : '';
          const e = sk.effect;
          if (f && e.damage && (e.jam || e.corrode)) text = `${chipText(f)} +`;
        } else text = sk.effect.repair ? `+${sk.effect.repair} Hull` : sk.effect.overclock ? `Cycle -${sk.effect.overclock}` : sk.effect.guard ? `Plating ${sk.effect.guard}` : '';
        if (text) p.append(h('span', { class: 'fchip', text }));
      } else if (t.lane !== undefined && t.slot !== undefined) {
        const occupant = battle.state.lanes.player[t.lane][t.slot];
        if (occupant) plates.get(occupant.uid)?.classList.add('legal-ins');
        else el.querySelector(`.slot[data-side="player"][data-lane="${t.lane}"][data-slot="${t.slot}"]`)?.classList.add('legal');
      }
    }
    hint.textContent = `${sk.name}: ${sk.target === 'enemy' ? 'pick an enemy' : sk.target === 'ally' ? 'pick one of your units' : 'pick a slot or a unit to swap with'}. Escape or tap away to cancel.`;
    hint.classList.add('on');
  }

  function hideForecast(): void {
    forecastEl.style.display = 'none';
  }

  /** The forecast slate over a target: for a card (hand index) or an armed skill (negative: -uid). */
  function showForecast(target: HTMLElement, handIndex: number): void {
    const uid = Number(target.dataset.uid);
    const u = battle.findUnit(uid);
    if (!u) return hideForecast();
    const card = handIndex >= 0 ? battle.state.hand[handIndex] : undefined;
    let head = '';
    let lines: { text: string; strong?: string }[] = [];
    if (card && (card.kind === 'rig' || card.kind === 'stance')) {
      const hf = forecastHouse(battle, handIndex, uid);
      if (!hf) return hideForecast();
      head = card.name;
      lines = hf.lines.map((text) => ({ text }));
    } else {
      const f = handIndex >= 0 ? forecast(battle, handIndex, uid) : armedSkill !== null ? forecastSkill(battle, armedSkill, uid) : null;
      if (!f) return hideForecast();
      ({ head, lines } = forecastParts(f, u));
    }
    const parts = { head, lines };
    forecastEl.replaceChildren(h('b', { text: parts.head }), ...parts.lines.map((l) => h('span', {}, l.text, l.strong ? h('em', { text: l.strong }) : '')));
    forecastEl.style.display = 'block';
    const hostR = el.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    const w = forecastEl.offsetWidth;
    const hgt = forecastEl.offsetHeight;
    let left = r.left < hostR.left + hostR.width / 2 ? r.right + 6 : r.left - w - 6;
    left = Math.max(hostR.left + 4, Math.min(hostR.right - w - 4, left));
    let top = r.top + 10;
    top = Math.max(hostR.top + 4, Math.min(hostR.bottom - hgt - 4, top));
    forecastEl.style.left = `${left - hostR.left}px`;
    forecastEl.style.top = `${top - hostR.top}px`;
  }

  function arm(i: number | null): void {
    armed = i;
    if (i !== null) {
      moving = null;
      armedSkill = null;
    }
    handEl.querySelectorAll('.hang').forEach((n, k) => {
      n.classList.toggle('armed', k === i);
      n.setAttribute('aria-pressed', String(k === i));
    });
    setTargets(i);
  }

  /** Arms (or disarms) a unit's skill; a skill with no target is used at once. */
  function armSkill(uid: number | null): void {
    el.querySelectorAll('.unit .sk-text').forEach((n) => (n.textContent = 'Skill ready'));
    armedSkill = uid;
    if (uid !== null) {
      armed = null;
      moving = null;
      handEl.querySelectorAll('.hang').forEach((n) => {
        n.classList.remove('armed');
        n.setAttribute('aria-pressed', 'false');
      });
    }
    setTargets(null);
  }

  function tapSkill(uid: number): void {
    if (busy || destroyed) return;
    const u = battle.findUnit(uid);
    const sk = u?.def.skill;
    if (!u || !sk) return;
    // A skill with no target asks first (owner, 2026-12-25): the first tap arms it, a second tap on the mech uses it.
    if (sk.target === 'none') {
      if (armedSkill === uid) return void perform({ type: 'skill', uid });
      const why = battle.whyNot({ type: 'skill', uid });
      if (why) return toast(why);
      return armSkill(uid);
    }
    if (armedSkill === uid) return armSkill(null);
    const probe = battle.legalActions().some((a) => a.type === 'skill' && a.uid === uid);
    if (!probe) {
      // Cooling, jammed or nothing to aim at: say why, the engine knows.
      const why = battle.whyNot({ type: 'skill', uid, target: sk.target === 'slot' ? { lane: 0, slot: 0 } : { uid: -1 } });
      toast(why && !/^Pick|not on the board/.test(why) ? why : `${sk.name} has no target right now.`);
      return;
    }
    armSkill(uid);
  }

  // ---- actions ----
  function perform(action: Action): boolean {
    if (busy || destroyed) return false;
    const why = battle.whyNot(action);
    if (why) {
      toast(why);
      return false;
    }
    const turnBefore = battle.state.turn;
    moving = null;
    if (!battle.apply(action)) {
      toast('That did not work.');
      return false;
    }
    autosave(run, battle);
    arm(null);
    armSkill(null);
    playSfx(action.type === 'skill' ? 'skill' : action.type === 'play' ? 'card-play' : action.type === 'resupply' ? 'hoist' : action.type === 'pass' ? 'turn-end' : 'tick');
    const events = battle.takeEvents();
    if (events.length === 0) {
      renderAll();
      checkResult();
      return true;
    }
    void playback(events, turnBefore);
    return true;
  }

  function locate(uid: number): { lane: number; slot: number } | null {
    const rows = battle.state.lanes.player;
    for (let lane = 0; lane < rows.length; lane++) {
      const slot = rows[lane].findIndex((u) => u.uid === uid);
      if (slot >= 0) return { lane, slot };
    }
    return null;
  }

  function tapCard(i: number, source: HTMLElement): void {
    const card = battle.state.hand[i];
    if (!card) return;
    if (armed === i) return inspectCard(source.querySelector('.card') as HTMLElement, card);
    arm(i);
  }

  /** Bays the unit may move to (the engine decides). */
  const canMove = (uid: number): boolean => {
    const here = locate(uid);
    for (let lane = 0; lane < LANES; lane++) {
      for (let slot = 0; slot < SLOTS; slot++) {
        if (battle.whyNot({ type: 'move', uid, lane, slot }) !== null) continue;
        const occupant = battle.state.lanes.player[lane][slot];
        if (occupant || (lane !== here?.lane && slot === battle.state.lanes.player[lane].length)) return true;
      }
    }
    return false;
  };

  /** Tap-to-move, step one: the figure is picked up and the bays it may go to light up. */
  function selectMove(uid: number): void {
    moving = uid;
    markMoves(uid);
    plates.get(uid)?.classList.add('picked');
    hint.textContent = 'Tap a lit bay to move it there (free). Tap it again for details, or tap elsewhere to cancel.';
  }

  function cancelMove(): void {
    if (moving === null) return;
    moving = null;
    clearTargets();
  }

  function tapUnit(uid: number, source: HTMLElement): void {
    const u = battle.findUnit(uid);
    if (!u) return;
    // A skill with no target: a second tap on its mech uses it; a tap on any other unit puts it away.
    if (armedSkill !== null && battle.findUnit(armedSkill)?.def.skill?.target === 'none') return armedSkill === uid ? tapSkill(uid) : armSkill(null);
    // Tapping the mech whose skill is armed again puts it away, unless it may aim the skill at itself.
    if (armedSkill === uid && !battle.legalActions().some((a) => a.type === 'skill' && a.uid === uid && (a.target as { uid?: number } | undefined)?.uid === uid)) return armSkill(null);
    if (armedSkill !== null) {
      const sk = battle.findUnit(armedSkill)?.def.skill;
      if (sk?.target === 'slot') {
        const loc = u.side === 'player' ? locate(uid) : null;
        if (loc) return void perform({ type: 'skill', uid: armedSkill, target: loc });
      } else if (sk) return void perform({ type: 'skill', uid: armedSkill, target: { uid } });
      return armSkill(null);
    }
    if (armed !== null) {
      const card = battle.state.hand[armed];
      if (!card) return;
      if (card.kind === 'ordnance' || card.kind === 'rig' || card.kind === 'stance') return void perform({ type: 'play', hand: armed, target: { uid } });
      if (card.kind === 'hymn') return void perform({ type: 'play', hand: armed, target: {} });
      const loc = u.side === 'player' ? locate(uid) : null;
      return void perform({ type: 'play', hand: armed, target: loc ?? {} });
    }
    if (moving !== null) {
      const from = moving;
      if (from !== uid && u.side === 'player') {
        const loc = locate(uid);
        if (loc) {
          const a: Action = { type: 'move', uid: from, lane: loc.lane, slot: loc.slot };
          const why = battle.whyNot(a);
          if (!why) return void perform(a);
          if (why !== 'It is already there.') toast(why);
          return;
        }
      }
      cancelMove();
      return inspectUnit(source, u, battle.state.lanes, battle.state.hymn, withdrawAct(u));
    }
    // A ready pilot skill (D42): tapping the mech uses it; it is still dragged to move, and held or right-clicked for details.
    if (u.side === 'player' && !busy && armed === null && skillReady(u)) return tapSkill(uid);
    if (u.side === 'player' && !busy && canMove(uid)) return selectMove(uid);
    inspectUnit(source, u, battle.state.lanes, battle.state.hymn, withdrawAct(u));
  }

  /** Details of a unit on the board, from a long press, a right click or the I key. */
  function inspectAt(uid: number, source: HTMLElement): void {
    const u = battle.findUnit(uid);
    if (!u) return;
    cancelMove();
    inspectUnit(source, u, battle.state.lanes, battle.state.hymn, withdrawAct(u));
  }

  function tapSlot(side: 'player' | 'enemy', lane: number, slot: number): void {
    if (busy) return;
    if (moving !== null) {
      if (side !== 'player') return cancelMove();
      const a: Action = { type: 'move', uid: moving, lane, slot };
      const why = battle.whyNot(a);
      if (why) {
        if (why !== 'It is already there.') toast(why);
        return;
      }
      return void perform(a);
    }
    if (armedSkill !== null) {
      if (side === 'player' && battle.findUnit(armedSkill)?.def.skill?.target === 'slot') return void perform({ type: 'skill', uid: armedSkill, target: { lane, slot } });
      return armSkill(null);
    }
    if (armed === null) return;
    const card = battle.state.hand[armed];
    if (!card) return;
    if (card.kind === 'hymn' || card.kind === 'rig' || card.kind === 'stance') return void perform({ type: 'play', hand: armed, target: {} });
    if (card.kind === 'ordnance' || side !== 'player') return void perform({ type: 'play', hand: armed, target: card.kind === 'ordnance' ? { lane, slot } : {} });
    perform({ type: 'play', hand: armed, target: { lane, slot } });
  }

  // ---- pointer: tap, drag ----
  const threshold = (type: string): number => (type === 'mouse' ? DRAG_MOUSE : DRAG_TOUCH);

  function onDown(ev: PointerEvent): void {
    if (busy) {
      skip = true;
      return;
    }
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    const t = ev.target as HTMLElement;
    if (t.closest('.lens,.fchip')) return;
    const hang = t.closest<HTMLElement>('.hang');
    const unit = t.closest<HTMLElement>('.unit');
    if (hang) press = { kind: 'card', id: Number(hang.dataset.hand), el: hang, x: ev.clientX, y: ev.clientY, type: ev.pointerType, dragging: false };
    else if (unit) {
      const p: Press = { kind: 'unit', id: Number(unit.dataset.uid), el: unit, x: ev.clientX, y: ev.clientY, type: ev.pointerType, dragging: false };
      press = p;
      // Held still for a moment: the unit's details, and the tap is used up.
      p.hold = window.setTimeout(() => {
        if (press !== p || p.dragging) return;
        press = null;
        removeListeners();
        inspectAt(p.id, p.el);
      }, HOLD_MS);
    }
    else {
      if (armed !== null && t.closest('.board') && !t.closest('.slot')) arm(null);
      if (armedSkill !== null && !t.closest('.slot')) armSkill(null);
      if (moving !== null && !t.closest('.slot')) cancelMove();
      return;
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  function startDrag(p: Press): void {
    p.dragging = true;
    const r = p.el.getBoundingClientRect();
    if (p.kind === 'card') {
      if (armed !== p.id) arm(p.id);
    } else {
      // Dragging one of your own units: light the slots it may move to.
      const u = battle.findUnit(p.id);
      if (!u || u.side !== 'player') return void (p.dragging = false);
      moving = null;
      markMoves(p.id);
    }
    const ghost = p.el.cloneNode(true) as HTMLElement;
    ghost.classList.add('drag-ghost');
    ghost.querySelectorAll('.fchip,.lens').forEach((n) => n.remove());
    ghost.style.width = `${r.width}px`;
    ghost.style.height = `${r.height}px`;
    ghost.style.left = `${r.left}px`;
    ghost.style.top = `${r.top}px`;
    document.body.append(ghost);
    p.ghost = ghost;
    p.el.classList.add('lifted');
    el.classList.add('dragging');
  }

  function markMoves(uid: number): void {
    clearTargets();
    const here = locate(uid);
    el.classList.add('targeting');
    for (let lane = 0; lane < LANES; lane++) {
      for (let slot = 0; slot < SLOTS; slot++) {
        const a: Action = { type: 'move', uid, lane, slot };
        if (battle.whyNot(a) !== null) continue;
        const occupant = battle.state.lanes.player[lane][slot];
        // A line closes up: an empty bay only counts where the unit would really stand (the next free one, in another lane).
        if (!occupant && (lane === here?.lane || slot !== battle.state.lanes.player[lane].length)) continue;
        if (occupant) plates.get(occupant.uid)?.classList.add('legal-ins');
        else el.querySelector(`.slot[data-side="player"][data-lane="${lane}"][data-slot="${slot}"]`)?.classList.add('legal');
      }
    }
    hint.textContent = 'Drop it on a bay, or on another of your units to swap places. Moving is free.';
    hint.classList.add('on');
  }

  function onMove(ev: PointerEvent): void {
    const p = press;
    if (!p) return;
    if (!p.dragging) {
      if (Math.hypot(ev.clientX - p.x, ev.clientY - p.y) < threshold(p.type)) return;
      window.clearTimeout(p.hold);
      startDrag(p);
      if (!p.dragging) return;
    }
    const g = p.ghost!;
    const r = g.getBoundingClientRect();
    g.style.left = `${ev.clientX - r.width / 2}px`;
    g.style.top = `${ev.clientY - r.height / 2 - (p.type === 'touch' ? 40 : 0)}px`;
    hover(ev.clientX, ev.clientY - (p.type === 'touch' ? 40 : 0), p);
  }

  function hover(x: number, y: number, p: Press): void {
    el.querySelectorAll('.over').forEach((n) => n.classList.remove('over'));
    const under = document.elementFromPoint(x, y);
    const target = under?.closest<HTMLElement>('.unit,.slot');
    if (target) target.classList.add('over');
    if (p.kind === 'card' && target?.classList.contains('unit') && target.classList.contains('legal')) showForecast(target, p.id);
    else hideForecast();
  }

  function removeListeners(): void {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
  }

  function endDrag(p: Press): void {
    p.el.classList.remove('lifted');
    el.classList.remove('dragging');
    hideForecast();
    el.querySelectorAll('.over').forEach((n) => n.classList.remove('over'));
  }

  function onCancel(): void {
    const p = press;
    press = null;
    removeListeners();
    window.clearTimeout(p?.hold);
    if (p?.dragging) {
      p.ghost?.remove();
      endDrag(p);
      if (p.kind === 'unit') clearTargets();
    }
  }

  function onUp(ev: PointerEvent): void {
    const p = press;
    press = null;
    removeListeners();
    if (!p) return;
    window.clearTimeout(p.hold);
    if (!p.dragging) {
      if (p.kind === 'card') tapCard(p.id, p.el);
      else tapUnit(p.id, p.el);
      return;
    }
    const y = ev.clientY - (p.type === 'touch' ? 40 : 0);
    const under = document.elementFromPoint(ev.clientX, y);
    const action = actionFor(p, under);
    const ghost = p.ghost!;
    endDrag(p);
    if (action === 'cancel') return giveBack(ghost, p, false);
    const why = battle.whyNot(action);
    if (why) {
      if (why !== 'It is already there.') toast(why);
      return giveBack(ghost, p, true);
    }
    ghost.remove();
    if (p.kind === 'unit') clearTargets();
    perform(action);
  }

  function giveBack(ghost: HTMLElement, p: Press, refused: boolean): void {
    const r = p.el.getBoundingClientRect();
    if (p.kind === 'unit') clearTargets();
    if (settings().reduceMotion || !ghost.animate) return ghost.remove();
    const gr = ghost.getBoundingClientRect();
    const a = ghost.animate([{ transform: 'none' }, { transform: `translate(${r.left - gr.left}px,${r.top - gr.top}px)` }], { duration: refused ? 220 : 160, easing: 'ease-out' });
    a.onfinish = () => ghost.remove();
  }

  /** Turns a drop point into an engine action. The engine decides if it is legal. */
  function actionFor(p: Press, under: Element | null): Action | 'cancel' {
    const unitEl = under?.closest<HTMLElement>('.unit') ?? null;
    const slot = under?.closest<HTMLElement>('.slot') ?? null;
    const overZone = !!under?.closest('.zone');
    if (p.kind === 'card') {
      const card = battle.state.hand[p.id];
      if (!unitEl && !slot) return overZone || card?.kind === 'rig' || card?.kind === 'stance' ? 'cancel' : { type: 'play', hand: p.id, target: {} };
      if (card?.kind === 'hymn') return { type: 'play', hand: p.id, target: {} };
      if (card?.kind === 'rig' || card?.kind === 'stance') return unitEl ? { type: 'play', hand: p.id, target: { uid: Number(unitEl.dataset.uid) } } : 'cancel';
      if (card?.kind === 'ordnance') {
        if (unitEl) return { type: 'play', hand: p.id, target: { uid: Number(unitEl.dataset.uid) } };
        return { type: 'play', hand: p.id, target: { lane: Number(slot!.dataset.lane), slot: Number(slot!.dataset.slot) } };
      }
      if (slot) return { type: 'play', hand: p.id, target: slot.dataset.side === 'player' ? { lane: Number(slot.dataset.lane), slot: Number(slot.dataset.slot) } : {} };
      const loc = unitEl!.dataset.side === 'player' ? locate(Number(unitEl!.dataset.uid)) : null;
      return { type: 'play', hand: p.id, target: loc ?? {} };
    }
    if (slot && slot.dataset.side === 'player') return { type: 'move', uid: p.id, lane: Number(slot.dataset.lane), slot: Number(slot.dataset.slot) };
    if (unitEl && unitEl.dataset.side === 'player') {
      const loc = locate(Number(unitEl.dataset.uid));
      if (loc) return { type: 'move', uid: p.id, lane: loc.lane, slot: loc.slot };
    }
    if (overZone || !under || under === p.el || p.el.contains(under)) return 'cancel';
    return { type: 'move', uid: p.id, lane: 0, slot: -1 };
  }

  el.addEventListener('pointerdown', onDown);
  // Right click on a unit: its details.
  el.addEventListener('contextmenu', (ev) => {
    const unit = (ev.target as HTMLElement).closest<HTMLElement>('.unit');
    if (!unit || !unit.closest('.board')) return;
    ev.preventDefault();
    if (busy) return;
    inspectAt(Number(unit.dataset.uid), unit);
  });
  // Keyboard: Enter or Space acts like a tap on a focused card or unit.
  el.addEventListener('keydown', (ev) => {
    const t = ev.target as HTMLElement;
    if (ev.key === 'Escape' && (armed !== null || armedSkill !== null)) {
      arm(null);
      armSkill(null);
      return;
    }
    if (ev.key.toLowerCase() === 'l' && !(t instanceof HTMLInputElement)) return void openLog();
    if (ev.key.toLowerCase() === 'i' && t.matches('.board .unit')) return void inspectAt(Number(t.dataset.uid), t);
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    if (busy) return void (skip = true);
    const hang = t.closest<HTMLElement>('.hang');
    const unit = t.closest<HTMLElement>('.unit');
    if (hang && t === hang) {
      ev.preventDefault();
      tapCard(Number(hang.dataset.hand), hang);
    } else if (unit && t === unit) {
      ev.preventDefault();
      tapUnit(Number(unit.dataset.uid), unit);
    }
  });

  // ---- playback of the engine's events (rule 34) ----
  /** Centre of the machine itself (not its plate), relative to the screen; a destroyed one is where it last stood. */
  const hostPoint = (node: HTMLElement | undefined, uid: number): { pt: Pt; rect: DOMRect } | null => {
    const hostRect = el.getBoundingClientRect();
    const sp = node && node.isConnected ? node.querySelector<HTMLElement>('.sprite') : null;
    if (sp) {
      const r = sp.getBoundingClientRect();
      const rect = new DOMRect(r.left - hostRect.left, r.top - hostRect.top, r.width, r.height);
      return { pt: { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.55 }, rect };
    }
    const last = lastFig.get(uid)?.rect;
    return last ? { pt: { x: last.left + last.width / 2, y: last.top + last.height * 0.55 }, rect: last } : null;
  };
  const hostBox = (): DOMRect => el.getBoundingClientRect();

  function float(text: string, at: Pt, cls: string): void {
    const f = h('span', { class: `float ${cls}`, text });
    f.style.left = `${at.x}px`;
    f.style.top = `${at.y}px`;
    floats.append(f);
    const ms = stepMs(950);
    if (settings().reduceMotion || !f.animate) {
      setTimeout(() => f.remove(), ms);
      return;
    }
    const a = f.animate([{ transform: 'translate(-50%,-30%) scale(.7)', opacity: 0 }, { transform: 'translate(-50%,-80%) scale(1.15)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-170%) scale(1)', opacity: 0 }], { duration: ms, easing: 'ease-out' });
    a.onfinish = () => f.remove();
  }

  const FLOAT_CLASS: Partial<Record<BattleEvent['kind'], string>> = { damage: 'dmg', destroyed: 'dmg', blocked: 'blk', heat: 'heat', overheat: 'heat', status: 'ok' };

  function unitIn(lanes: Lanes, uid: number): Unit | undefined {
    for (const side of ['player', 'enemy'] as const) for (const row of lanes[side]) for (const u of row) if (u.uid === uid) return u;
    return undefined;
  }

  async function showBanner(title: string, sub = '', ms = 1000, block = true): Promise<void> {
    banner.replaceChildren(h('b', { class: 'st', text: title }), ...(sub ? [h('span', { text: sub })] : []));
    banner.classList.remove('show');
    void banner.offsetWidth;
    banner.classList.add('show');
    banner.style.setProperty('--ms', `${stepMs(ms)}ms`);
    scene.sweep(/^Turn/.test(title) ? 'blade' : 'drone');
    const t = stepMs(ms);
    if (block) await sleep(skip ? 0 : t);
    else setTimeout(() => banner.classList.remove('show'), t);
    if (block) banner.classList.remove('show');
  }

  async function playback(events: BattleEvent[], turnBefore: number): Promise<void> {
    busy = true;
    skip = false;
    el.classList.add('busy');
    renderZone();
    renderWave();
    let aceFell = false;
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      say(ev.text, turnBefore);
      viewLanes = ev.snapshot;
      if (ev.hymn !== undefined) viewHymn = ev.hymn;
      renderBoard();
      renderHymn();
      if (skip) continue;
      const live = !settings().reduceMotion;
      const dur = await step(events, i, live);
      if (dur > 0) await sleep(skip ? 0 : dur);
      if (ev.kind === 'destroyed') {
        const prev = i > 0 ? events[i - 1].snapshot : null;
        const dead = prev ? unitIn(prev, ev.uids[0]) : undefined;
        if (dead?.def.ace) aceFell = true;
      }
    }
    if (!aceFell) {
      // Ace deaths are found even when the player skipped the playback.
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (ev.kind !== 'destroyed') continue;
        const prev = i > 0 ? events[i - 1].snapshot : null;
        if (prev && unitIn(prev, ev.uids[0])?.def.ace) aceFell = true;
      }
    }
    if (aceFell || battle.state.result === 'lost') {
      const lastAtk = [...events].reverse().find((e) => e.kind === 'attack');
      const atkUnit = lastAtk ? unitIn(lastAtk.snapshot, lastAtk.uids[0]) : undefined;
      state.fall = atkUnit && atkUnit.side === 'enemy' ? atkUnit.def.name : null;
    }
    viewLanes = null;
    viewHymn = undefined;
    busy = false;
    skip = false;
    el.classList.remove('busy');
    if (destroyed) return;
    renderAll();
    if (battle.state.result === 'ongoing' && battle.state.turn !== turnBefore && !settings().reduceMotion) void showBanner(`Turn ${battle.state.turn}`, '', 650, false);
    checkResult();
  }

  /** The sound of a damage, blocked, heat or status event; big hits get the heavy take. */
  function sound(ev: BattleEvent): void {
    const n = Math.abs(parseInt((ev.float ?? '').replace(/[^0-9-]/g, ''), 10) || 0);
    const text = `${ev.float ?? ''} ${ev.text}`;
    if (ev.kind === 'damage') playSfx(n >= 4 ? 'hit-heavy' : 'hit-light');
    else if (ev.kind === 'blocked') playSfx('blocked');
    else if (ev.kind === 'overheat') playSfx('overheat');
    else if (ev.kind === 'heat') playSfx('vent', 0.35);
    else if (/is bolted onto/i.test(ev.text)) playSfx('weld');
    else if (/stance\.$|is sung\.$/i.test(ev.text)) playSfx('aura');
    else if (/repair|\+\d+ hull/i.test(text)) playSfx('repair');
    else if (/jam/i.test(text)) playSfx('jam');
    else if (/lock/i.test(text)) playSfx('lock-on');
    else playSfx('tick');
  }

  /** Sound of a weapon, for when the effects layer is not there to play it. */
  const WEAPON_SFX: Partial<Record<Weapon, Sfx>> = { fist: 'punch', blade: 'slash', autocannon: 'shot-autocannon', cannon: 'shot-cannon', missile: 'shot-missile', rail: 'shot-rail', lance: 'shot-lance', flame: 'shot-flame', sonic: 'shot-sonic', drone: 'drone' };

  /** Who an attack event hits: the units on the other side that the damage or blocked events after it name. */
  function shotTargets(events: BattleEvent[], i: number, atk: Unit | undefined): { uid: number; blocked: boolean }[] {
    const out: { uid: number; blocked: boolean }[] = [];
    if (!atk) return out;
    for (let j = i + 1; j < events.length; j++) {
      const e = events[j];
      if (e.kind === 'attack' || e.kind === 'skill' || e.kind === 'heat' || e.kind === 'overheat' || e.kind === 'deploy' || e.kind === 'wave') break;
      if (e.kind !== 'damage' && e.kind !== 'blocked') continue;
      const t = unitIn(e.snapshot, e.uids[0]);
      if (t && t.side !== atk.side && !out.some((o) => o.uid === t.uid)) out.push({ uid: t.uid, blocked: e.kind === 'blocked' });
    }
    return out;
  }

  /** The attack event that a damage event answers (Retaliate, Ward, Riposte come back as damage to the attacker). */
  function attackBefore(events: BattleEvent[], i: number): number {
    for (let j = i - 1; j >= 0; j--) {
      const k = events[j].kind;
      if (k === 'attack') return j;
      if (k === 'overheat' || k === 'skill' || k === 'wave' || k === 'deploy') return -1;
    }
    return -1;
  }

  /** The area a side of the board covers, relative to the screen. */
  function sideBox(side: 'player' | 'enemy'): DOMRect | null {
    const rects = Array.from(board.querySelectorAll<HTMLElement>(side === 'player' ? '.lane1p,.lane2p' : '.lane1e,.lane2e')).map((n) => n.getBoundingClientRect());
    if (!rects.length) return null;
    const hr = hostBox();
    const l = Math.min(...rects.map((r) => r.left));
    const t = Math.min(...rects.map((r) => r.top));
    return new DOMRect(l - hr.left, t - hr.top, Math.max(...rects.map((r) => r.right)) - l, Math.max(...rects.map((r) => r.bottom)) - t);
  }

  /** Resolves with the promise, or early when the player skips. */
  function untilSkip(p: Promise<void>): Promise<void> {
    return new Promise((resolve) => {
      const t = window.setInterval(() => {
        if (skip) done();
      }, 30);
      const done = (): void => {
        window.clearInterval(t);
        resolve();
      };
      void p.then(done);
    });
  }

  /** Slow motion for the page animations and the effects layer. */
  function slowMo(ms: number, factor = 0.35): void {
    fx?.slow(factor, ms);
    const anims = document.getAnimations().filter((a) => {
      const t = (a.effect as KeyframeEffect | null)?.target;
      return t instanceof Element && el.contains(t) && a.effect?.getTiming().iterations !== Infinity;
    });
    for (const a of anims) a.playbackRate = factor;
    window.setTimeout(() => {
      for (const a of anims) {
        try {
          a.playbackRate = 1;
        } catch {
          // Already gone.
        }
      }
    }, ms);
  }

  /** One shared timer: machines under half Hull smoke, under a quarter they also spit sparks. */
  function woundTick(): void {
    if (destroyed || !fx || settings().reduceMotion || document.hidden) return;
    let n = 0;
    for (const [uid, node] of plates) {
      const u = unitIn(lanesNow(), uid);
      if (!u || u.hull <= 0 || node.classList.contains('wreck')) continue;
      const ratio = u.hull / unitMaxHull(u, hymnNow());
      if (ratio > 0.5 || Math.random() < 0.35) continue;
      const info = hostPoint(node, uid);
      if (!info) continue;
      fx.wound({ x: info.pt.x, y: info.rect.top + info.rect.height * 0.3 }, info.rect.height, ratio <= 0.25);
      if (++n >= 4) break;
    }
  }

  /** Page coordinates to screen coordinates. */
  const toHost = (p: { x: number; y: number }): Pt => {
    const r = hostBox();
    return { x: p.x - r.left, y: p.y - r.top };
  };

  /** Throws coloured light over the scene from a point, and a rim of it on the figures nearest to it. */
  function light(at: Pt, kind: LightKind, strength = 0.55, ms = 260, reach = 1.5): void {
    if (settings().reduceMotion) return;
    scene.flash(at, kind, strength, ms);
    const colour = { fist: '#ffe6b0', blade: '#cfe8ff', autocannon: '#ffcf6a', cannon: '#ff9a3a', missile: '#ff7a3a', rail: '#a8d8ff', lance: '#ff9a3a', flame: '#ff6a2a', sonic: '#7fe8d8', drone: '#ffe08a', blast: '#ffb060', vent: '#ff5a2a', hymn: '#7fe0d2', shield: '#9fdcff', heal: '#9fe8b0', stance: '#ff7a5a', jam: '#ff907b' }[kind];
    const near: { d: number; node: HTMLElement }[] = [];
    for (const [uid, node] of plates) {
      const info = hostPoint(node, uid);
      if (!info) continue;
      const d = Math.hypot(info.pt.x - at.x, info.pt.y - at.y);
      if (d < info.rect.height * reach) near.push({ d, node });
    }
    near.sort((a, b) => a.d - b.d);
    for (const { node } of near.slice(0, 4)) {
      const t = node.querySelector<HTMLElement>('.sprite.rigged .figrig') ?? node.querySelector<HTMLElement>('.sprite>img');
      t?.animate([{ filter: 'brightness(1)' }, { filter: `brightness(1.65) drop-shadow(0 0 6px ${colour})`, offset: 0.18 }, { filter: 'brightness(1)' }], { duration: stepMs(ms * 0.9), easing: 'ease-out' });
    }
  }

  /** How long `step` holds after an event (the same numbers as there), so a rocket can land as its damage is shown. */
  function holdOf(ev: BattleEvent): number {
    switch (ev.kind) {
      case 'damage': {
        const amount = Math.abs(parseInt((ev.float ?? '').replace(/[^0-9-]/g, ''), 10) || 0);
        const unit = unitIn(ev.snapshot, ev.uids[0]);
        const max = unit ? unitMaxHull(unit, ev.hymn) : 10;
        return 330 + (amount >= 4 || amount >= max * 0.3 ? 60 : 0);
      }
      case 'overheat':
        return 520;
      case 'blocked':
      case 'heat':
      case 'status':
        return 260;
      default:
        return ev.text ? 160 : 80;
    }
  }

  /** The pilot of a unit says a line, in a small tag by its figure. Never while skipping. */
  function speak(uid: number | undefined, def: UnitDef | undefined, moment: Moment, live: boolean): void {
    if (!live || uid === undefined || !def?.pilot) return;
    const node = plates.get(uid);
    const text = lineFor(def, moment);
    const info = node ? hostPoint(node, uid) : null;
    if (text && info) speaker.say(text, { x: info.pt.x, y: info.rect.top + info.rect.height * 0.12 }, node?.dataset.side === 'enemy');
  }

  /** The figure comes apart where it stands: its layers are lifted out of the plate and fly, then fade. Returns false if it has no layers. */
  function breakRig(uid: number, rect: DOMRect, flip: boolean, ms: number): boolean {
    const f = figs.get(uid);
    const rig = f?.rig;
    if (!f || !rig || !f.rigged) return false;
    figs.delete(uid);
    const wrap = h('div', { class: 'rigbreak' });
    wrap.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px${flip ? ';transform:scaleX(-1)' : ''}`;
    wrap.append(rig.el);
    floats.append(wrap);
    rig.el.classList.remove('hidden');
    rig.breakApart();
    const u = rect.height;
    // Smoke trails off the flying parts for the first part of the fall.
    for (let k = 1; k <= 6; k++) setTimeout(() => !destroyed && fx?.smoke({ x: rect.left + rect.width * (0.2 + Math.random() * 0.6), y: rect.top + rect.height * (0.2 + Math.random() * 0.6) }, u), stepMs(k * 90));
    setTimeout(() => {
      if (wrap.animate && !settings().reduceMotion) wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: stepMs(ms * 0.3), fill: 'forwards' }).onfinish = () => (rig.destroy(), wrap.remove());
      else (rig.destroy(), wrap.remove());
    }, stepMs(ms * 0.7));
    return true;
  }

  /** Shows one event and returns how long to hold before the next. */
  async function step(events: BattleEvent[], i: number, live: boolean): Promise<number> {
    const ev = events[i];
    const uid = ev.uids[0];
    const node = uid !== undefined ? plates.get(uid) : undefined;
    const info = uid !== undefined ? hostPoint(node, uid) : null;
    const side = node?.dataset.side as 'player' | 'enemy' | undefined;
    switch (ev.kind) {
      case 'wave':
        if (live) {
          playSfx('wave');
          scene.sweep('drone');
        }
        await showBanner('Reinforcements', ev.text, 900);
        return 0;
      case 'deploy': {
        if (live) playSfx(node?.dataset.art === 'drone' ? 'drone' : 'deploy');
        if (live) arrive(node, floats, hostBox(), stepMs(side === 'enemy' ? 520 : 380));
        else node?.classList.add('pulse');
        // An enemy stamps in on its legs; a drop-in lands with the squash `arrive` gives it.
        if (live && side === 'enemy') rigOf(uid)?.play('march', stepMs(900));
        if (live && side !== 'enemy' && info) {
          // The landing: a dust ring on the deck and a small shake.
          const at = { x: info.pt.x, y: info.rect.bottom - 4 };
          const u = info.rect.height;
          setTimeout(() => {
            if (destroyed) return;
            fx?.dust(at, u);
            shake(board, 3, stepMs(200));
          }, stepMs(380) * 0.6);
        }
        if (ev.float && info) float(ev.float, info.pt, 'ok');
        return stepMs(side === 'enemy' ? 520 : 380);
      }
      case 'attack': {
        const atk = unitIn(ev.snapshot, uid);
        const hits = shotTargets(events, i, atk);
        const tos = hits.map((t) => ({ ...t, at: hostPoint(plates.get(t.uid), t.uid) })).filter((t): t is typeof t & { at: NonNullable<typeof t.at> } => t.at !== null);
        const weapon = atk ? weaponFor(atk.def.id, atk.def.keywords, atk.stance?.id) : 'fist';
        shot = { weapon, targets: hits.map((t) => t.uid) };
        if (live && info && tos.length) {
          const dir = atk?.side === 'enemy' ? -1 : 1;
          const u = info.rect.height;
          const rig = rigOf(uid);
          // Shots leave from the weapon arm of the layered figure; a cut-out has only a fixed spot.
          const muzzle = weapon === 'fist' || weapon === 'blade' ? null : rig?.anchor('muzzle');
          const from = muzzle ? toHost(muzzle) : { x: info.pt.x, y: info.rect.top + info.rect.height * 0.33 };
          // Aim a little above the middle of the target; a blocked shot stops short of it.
          const aims = tos.map((t) => {
            const a = { x: t.at.pt.x, y: t.at.rect.top + t.at.rect.height * 0.45 };
            return t.blocked ? { x: from.x + (a.x - from.x) * 0.88, y: from.y + (a.y - from.y) * 0.88 } : a;
          });
          const melee = weapon === 'fist' || weapon === 'blade' || weapon === 'drone';
          if (rig) rig.play(melee ? 'strike' : 'fire', stepMs(melee ? 700 : 520));
          light(from, weapon, weapon === 'fist' || weapon === 'blade' ? 0.3 : 0.5, 220);
          // A salvo of rockets lands one at a time, each as its own damage is shown.
          let landAt: number[] | undefined;
          if (weapon === 'missile') {
            landAt = [];
            let t = 160;
            for (let j = i + 1; j < events.length; j++) {
              const e = events[j];
              if (e.kind === 'attack' || e.kind === 'skill' || e.kind === 'wave' || e.kind === 'deploy') break;
              if ((e.kind === 'damage' || e.kind === 'blocked') && hits.some((h2, k) => h2.uid === e.uids[0] && landAt![k] === undefined)) landAt[hits.findIndex((h2, k) => h2.uid === e.uids[0] && landAt![k] === undefined)] = t;
              t += holdOf(e);
            }
            for (let k = 0; k < aims.length; k++) landAt[k] ??= 160 + k * 340;
          }
          if (!fx) {
            lunge(node, info.pt, aims[0], stepMs(380));
            const sfx = WEAPON_SFX[weapon];
            if (sfx) playSfx(sfx);
            await sleep(skip ? 0 : stepMs(290));
          } else {
            if (weapon === 'fist' || weapon === 'blade') lunge(node, info.pt, aims[0], stepMs(480));
            else if (weapon === 'drone') lunge(node, info.pt, aims[0], stepMs(380), true);
            else kick(node, dir, weapon === 'cannon' ? 12 : weapon === 'autocannon' ? 4 : 3, stepMs(weapon === 'cannon' ? 320 : 220));
            await untilSkip(fx.shoot({ weapon, from, exact: !!muzzle, feet: { x: info.pt.x, y: info.rect.bottom - 4 }, targets: aims, dir, u, enemy: atk?.side === 'enemy', sweep: atk?.def.keywords?.sweep === true, landAt }));
            if (!destroyed && !skip && weapon !== 'missile') light(aims[0], weapon, 0.45, 240);
          }
        } else if (info) node?.classList.add('pulse');
        return stepMs(100);
      }
      case 'info': {
        if (ev.float === 'RIPOSTE' && live && info && fx) {
          // The defender strikes back: a shield flash and spikes at the attacker.
          const a = attackBefore(events, i);
          const aUid = a >= 0 ? events[a].uids[0] : undefined;
          const at = aUid !== undefined ? hostPoint(plates.get(aUid), aUid) : null;
          if (at) fx.reflect(info.pt, at.pt, info.rect.height);
        }
        return stepMs(ev.text ? 160 : 80);
      }
      case 'damage':
      case 'blocked':
      case 'heat':
      case 'overheat':
      case 'status': {
        if (ev.kind === 'status' && ev.uids.length === 0 && /is sung\./.test(ev.text)) {
          // A Hymn: a soft ring of light sweeps across your side.
          const box = sideBox('player');
          if (live) {
            playSfx('aura');
            if (box) {
              fx?.hymn(box);
              light({ x: box.left + box.width / 2, y: box.top + box.height / 2 }, 'hymn', 0.65, 800, 4);
              scene.sweep('hymn');
            }
          }
          return stepMs(200);
        }
        if (!info) return stepMs(200);
        if (ev.float) float(ev.float, info.pt, FLOAT_CLASS[ev.kind] ?? 'ok');
        if (live) sound(ev);
        let extra = 0;
        if (live) {
          const u = info.rect.height;
          if (ev.kind === 'damage') {
            const amount = Math.abs(parseInt((ev.float ?? '').replace(/[^0-9-]/g, ''), 10) || 0);
            const unit = unitIn(ev.snapshot, uid);
            const max = unit ? unitMaxHull(unit, ev.hymn) : 10;
            const heavy = amount >= 4 || amount >= max * 0.3;
            const hitDir = side === 'enemy' ? 1 : -1;
            recoil(node, side ?? 'player', stepMs(330));
            rigOf(uid)?.play('hit', stepMs(620));
            if (unit && unit.hull > 0 && unit.hull / max <= 0.25) {
              // Crossing into the bottom quarter of the Hull: the pilot says so.
              const before = i > 0 ? unitIn(events[i - 1].snapshot, uid) : undefined;
              if (!before || before.hull / max > 0.25) speak(uid, unit.def, 'hurt', live);
            }
            // Retaliate, Ward and Riposte come back as damage to the attacker: the defender flashes first.
            const a = attackBefore(events, i);
            let delay = 0;
            if (a >= 0 && events[a].uids[0] === uid && fx) {
              const defUid = shotTargets(events, a, unitIn(events[a].snapshot, uid))[0]?.uid;
              const def = defUid !== undefined ? hostPoint(plates.get(defUid), defUid) : null;
              if (def && events[i - 1]?.float !== 'RIPOSTE') fx.reflect(def.pt, info.pt, def.rect.height);
              delay = 90;
            }
            if (heavy) {
              flashWhite(node, stepMs(90));
              extra = stepMs(60);
            }
            shake(board, Math.min(9, amount * 0.9), stepMs(heavy ? 240 : 140));
            if (shot?.weapon === 'sonic' && shot.targets.includes(uid)) wobble(node, stepMs(300));
            const at = { x: info.pt.x, y: info.pt.y };
            const fire = (): void => fx?.hit(at, { u, amount, heavy, dir: hitDir, chip: 0x9b9183 });
            if (delay) setTimeout(fire, stepMs(delay));
            else fire();
          } else if (ev.kind === 'blocked') {
            clank(node, stepMs(300));
            fx?.block(info.pt);
            fx?.ricochet(info.pt, side === 'enemy' ? 1 : -1, u);
          } else if (ev.kind === 'overheat') {
            node?.classList.add('venting');
            const top = { x: info.pt.x, y: info.rect.top + info.rect.height * 0.25 };
            light(info.pt, 'vent', 0.7, 420, 1.8);
            steam(floats, top, stepMs(700));
            fx?.vent(top);
            fx?.heatFlash(info.rect);
            // A Purge unit vents across the whole opposing side.
            const venter = unitIn(ev.snapshot, uid);
            if (venter?.def.keywords?.purge) {
              const box = sideBox(venter.side === 'player' ? 'enemy' : 'player');
              if (box) fx?.ventSweep(box, venter.side === 'player' ? 1 : -1);
            }
          } else if (ev.kind === 'heat') node?.classList.add('warmpop');
          else {
            node?.classList.add('pulse');
            if (/Cycle\s*-/i.test(ev.float ?? '')) node?.querySelector('.stat-chips')?.append(h('em', { class: 'st-chip overclock', text: 'Overclock' }));
            if (/is repaired/i.test(ev.text)) (fx?.weld(info.rect), light(info.pt, 'heal', 0.45, 320));
            else if (/is bolted onto/i.test(ev.text)) (fx?.rivets(info.rect), light(info.pt, 'drone', 0.4, 260));
            else if (/stance\.$/i.test(ev.text)) (fx?.aura(info.rect, 0xe0583f), light(info.pt, 'stance', 0.6, 420));
            else if (/^JAM/i.test(ev.float ?? '')) (fx?.crackle(info.rect), light(info.pt, 'jam', 0.5, 300));
            else if (/LOCK/i.test(ev.float ?? '')) fx?.reticle(info.rect);
          }
        } else if (ev.kind === 'damage') node?.classList.add('flash');
        else node?.classList.add('pulse');
        return stepMs(ev.kind === 'overheat' ? 520 : ev.kind === 'damage' ? 330 : 260) + extra;
      }
      case 'skill': {
        const def = unitIn(ev.snapshot, uid)?.def;
        const sk = def?.skill;
        node?.classList.add('pulse');
        if (info) float(ev.float ?? 'Skill', info.pt, 'skill');
        // The pilot's cut-in comes first, then the skill itself.
        const cut = { pic: def?.ace ? pilotArt(def.id) : undefined, pilot: def?.pilot ?? def?.name ?? '', skill: ev.float ?? sk?.name ?? 'Skill', enemy: side === 'enemy' };
        if (live) {
          playSfx('cut-in');
          scene.sweep(side === 'enemy' ? 'jam' : 'drone');
          speak(uid, def, 'skill', live);
          cutIn(el, { ...cut, ms: stepMs(450) });
          setTimeout(() => playSfx('skill'), stepMs(330));
          return stepMs(700);
        }
        cutIn(el, { ...cut, ms: stepMs(420) });
        return stepMs(420);
      }
      case 'destroyed': {
        if (!info) return stepMs(200);
        if (ev.float) float(ev.float, info.pt, 'dmg');
        const boss = !!node?.classList.contains('is-boss');
        // The snapshot still holds the wreck, so the figure is on the board: swap it for its pieces.
        const gone = node ? { rect: info.rect, src: figureArt(node.dataset.art ?? ''), flip: !!node.querySelector('.sprite.flip') } : lastFig.get(uid);
        if (live && gone) {
          const u = info.rect.height;
          const r = info.rect;
          if (boss && fx) {
            // Three small blasts across the hull first, then the big one.
            for (let k = 0; k < 3; k++) {
              setTimeout(() => {
                if (destroyed) return;
                fx?.explode({ x: r.left + r.width * (0.25 + Math.random() * 0.5), y: r.top + r.height * (0.25 + Math.random() * 0.5) }, { u: u * 0.55, size: 'small' });
                playSfx('explosion-small');
                shake(board, 4, stepMs(160));
              }, stepMs(k * 150));
            }
            await sleep(skip ? 0 : stepMs(460));
          }
          playSfx('explosion');
          const centre = { x: r.left + r.width / 2, y: r.top + r.height * 0.55 };
          fx?.explode(centre, { u, size: boss ? 'big' : 'small' });
          // The layered figure comes apart into its own pieces; a cut-out is cut into shards instead.
          if (!breakRig(uid, gone.rect, gone.flip, boss ? 1100 : 950)) breakApart(floats, gone.rect, gone.src, gone.flip, stepMs(boss ? 1100 : 950), { trail: (p) => fx?.smoke(p, u) });
          light(centre, 'blast', boss ? 0.95 : 0.65, boss ? 620 : 380, boss ? 3 : 2);
          // The neighbours flinch.
          for (const [other, onode] of plates) {
            if (other === uid || onode.dataset.side !== node?.dataset.side) continue;
            const oi = hostPoint(onode, other);
            if (oi && Math.hypot(oi.pt.x - centre.x, oi.pt.y - centre.y) < u * 2.1) rigOf(other)?.play('flinch', stepMs(460));
          }
          // The pilot of the machine that fell, or of the one that felled it, has a word.
          const deadUnit = unitIn(ev.snapshot, uid);
          if (deadUnit?.side === 'player' && deadUnit.def.pilot) speak(uid, deadUnit.def, 'wrecked', live);
          else {
            const a = attackBefore(events, i);
            const killer = a >= 0 ? unitIn(events[a].snapshot, events[a].uids[0]) : undefined;
            if (killer && killer.def.pilot) speak(killer.uid, killer.def, 'kill', live);
          }
          shake(board, boss ? 10 : 5, stepMs(boss ? 420 : 260));
          node?.classList.add('wreck');
          // A burn mark stays on that bay for the rest of the fight.
          for (const sd of ['player', 'enemy'] as const) {
            ev.snapshot[sd].forEach((row, lane) => {
              const slot = row.findIndex((x) => x.uid === uid);
              if (slot < 0) return;
              const flip = Math.random() < 0.5;
              scorches.set(`${sd}-${lane}-${slot}`, flip);
              const bay = node?.closest('.bay');
              if (bay && !bay.querySelector('.scorch')) bay.insertBefore(scorchEl(flip), node ?? null);
            });
          }
          if (boss) {
            slowMo(stepMs(600));
            return stepMs(760);
          }
        } else node?.classList.add('wreck-soft');
        return stepMs(480);
      }
      default:
        return stepMs(ev.text ? 160 : 80);
    }
  }

  // ---- result ----
  let slateShown = false;
  function checkResult(): void {
    const s = battle.state;
    if (s.result === 'ongoing' || slateShown || destroyed) return;
    slateShown = true;
    const won = s.result === 'won';
    const last = run.index === run.stops.length - 1;
    const down = battle.lostWingmates.map((id) => run.deck.find((c): c is UnitCard => c.kind === 'unit' && c.unit.id === id)).filter((c): c is UnitCard => !!c);
    const gone = down.filter((c) => c.wrecked);
    const wrecked = down.filter((c) => !c.wrecked);
    const names = (cards: UnitCard[]): string => cards.map((c) => c.unit.name).join(', ');
    const boss = run.current()?.kind === 'fight' && (run.current() as { boss?: boolean }).boss === true;
    const here = run.current();
    const pay = won && here?.kind === 'fight' ? run.payoutFor(here) : 0;
    const lines = [
      pay ? `Salvage: +${pay}. You hold ${run.salvage + pay}.` : '',
      wrecked.length ? `Wrecked: ${names(wrecked)}. Half Hull ceiling until the squad is repaired.` : '',
      gone.length ? `Lost for the climb: ${names(gone)}. ${gone.map((c) => c.unit.pilot).filter(Boolean).join(', ')} ${gone.length > 1 ? 'wait' : 'waits'} on the bench for another seat.` : '',
      boss && !last ? 'The band is clear: the whole squad is repaired.' : down.length === 0 ? 'Nobody went down. Damage stays until the squad is repaired.' : '',
    ].filter(Boolean);
    if (!won) state.fallAt = encounter.name;
    openSlate({
      title: won ? (encounter.victory ?? 'FIELD CLEAR') : 'ACE DOWN',
      cls: won ? 'win' : 'loss',
      dismissible: false,
      body: [
        ...(won ? lines.map((text) => h('p', { text })) : [h('p', { text: `${run.ace.name} falls${state.fall ? ` to ${state.fall}` : ''}. The climb is over.` })]),
      ],
      buttons: [{ label: won ? (last ? 'Take the Watch' : 'Climb on') : 'See where the climb ended', color: won ? 'var(--green)' : 'var(--amber)', onClick: () => finish() }],
    });
  }

  function finish(): void {
    window.clearTimeout(logTimer);
    try {
      localStorage.removeItem(LOG_KEY);
    } catch {
      // Nothing to remove.
    }
    run.finishBattle(battle);
    if (run.status === 'won') {
      const { save, relieved } = recordVictory(loadSave(), run, WATCH_ZERO);
      storeSave(save);
      state.relieved = relieved;
    }
    if (run.status === 'active') autosave(run, null);
    else clearRun();
    state.battle = null;
    if (run.status === 'active') nav.map();
    else nav.end();
  }

  // ---- start ----
  const kept = resumed ? readLog() : [];
  log.push(...kept);
  say(resumed ? (kept.length ? `Reopened on turn ${battle.state.turn}.` : `Reopened on turn ${battle.state.turn}. The earlier log lines were not kept.`) : (encounter.intro ?? encounter.name), battle.state.turn);
  renderAll();
  if (!resumed && !settings().reduceMotion) {
    // The first wave walks in from each edge. Input is never blocked: it is only a movement of the pictures.
    const hr = el.getBoundingClientRect();
    let k = 0;
    for (const node of plates.values()) walkIn(node, hr, 650, (k++ % 6) * 70);
  }
  if (!settings().reduceMotion) {
    void createFx(fxHost).then((f) => {
      if (destroyed) f.destroy();
      else {
        fx = f;
        woundTimer = window.setInterval(woundTick, 700);
      }
    }).catch(() => undefined);
  }
  const onVisible = (): void => scene.pause(document.hidden);
  document.addEventListener('visibilitychange', onVisible);
  if (!resumed) {
    playSfx('fight-start');
    void showBanner(encounter.name, encounter.intro ?? '', 2600, false);
    // The ace has a word as the fight starts.
    if (!settings().reduceMotion) setTimeout(() => {
      const ace = battle.allUnits('player').find((u) => u.def.ace);
      if (!destroyed && !busy && ace) speak(ace.uid, ace.def, 'start', true);
    }, stepMs(1100));
  }
  queueMicrotask(checkResult);

  return {
    el,
    destroy() {
      destroyed = true;
      removeListeners();
      window.clearInterval(woundTimer);
      window.clearTimeout(logTimer);
      document.removeEventListener('visibilitychange', onVisible);
      speaker.clear();
      for (const f of figs.values()) f.destroy();
      figs.clear();
      scene.destroy();
      scorches.clear();
      el.querySelectorAll('.scorch,.cutin,.shards').forEach((n) => n.remove());
      fx?.destroy();
      drawer?.close();
      document.querySelectorAll('.drag-ghost').forEach((n) => n.remove());
      void unitPower;
    },
  };
}
