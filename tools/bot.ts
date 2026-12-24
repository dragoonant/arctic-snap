// The look-ahead bot the climb sim plays with. Each turn it tries every legal action on a copy of the fight
// (`Battle.fork`), lets a few turns run, scores what is left, and takes the best. It never reads the order of the deck:
// a copy that draws cards is shuffled first.
import { Battle, unitKeywords, unitPower } from '../src/core/battle';
import { Action, CardDef, UnitDef, wreckedHull } from '../src/core/types';
import { mulberry32, shuffle } from '../src/core/rng';
import { canUpgrade } from '../src/core/upgrade';
import type { Fx } from '../src/core/events';
import type { Mod, NodeKind, Run, Stop } from '../src/core/run';

export interface Weights {
  /** Turns looked ahead after the action (the rest are passes). */
  horizon: number;
  /** Value of 1 Hull on the ace, on a fielded wingmate, on a wingmate in the deck, on a Drone. */
  ace: number;
  wing: number;
  bench: number;
  drone: number;
  /** Below this much Hull the ace counts as in danger; the cost grows with the square of the shortfall. */
  aceSafe: number;
  aceRisk: number;
  /** A wingmate destroyed in this fight; one that was already Wrecked and is now gone for the climb. */
  wreck: number;
  lost: number;
  /** Value of 1 damage a turn from a unit of mine; cost of 1 damage a turn from an enemy. */
  tempo: number;
  threat: number;
  /** Cost of 1 Hull left on an enemy. */
  foeHull: number;
  /** Cost of each enemy still standing or still to come. */
  foeBody: number;
  /** Cost of each Heat on an enemy that vents onto the whole squad; and the same when that vent would destroy the ace. */
  vent: number;
  ventLethal: number;
  /** A Scrap held in hand. */
  scrap: number;
  won: number;
  /** A skill is used only if it gains at least this much. */
  skillGain: number;
  /** Pay a turn to redraw when no card is worth playing and the free redraw is more than this many turns away. */
  redrawAt: number;
}

/** Ordinary fights: what is left of the squad carries into the next fight. */
export const FIGHT: Weights = {
  horizon: 4, ace: 2, wing: 1, bench: 0.9, drone: 0.25, aceSafe: 6, aceRisk: 0.4, wreck: 5, lost: 9, tempo: 5, threat: 6, foeHull: 1, foeBody: 1.5, vent: 1.2, ventLethal: 7, scrap: 0.4, won: 4, skillGain: 0.6, redrawAt: 2,
};
/** Band bosses: winning repairs the whole squad, so Hull is only worth what it does in this fight. */
export const BOSS: Weights = { ...FIGHT, ace: 1.5, wing: 0.5, bench: 0.3, wreck: 1.5 };

export interface BotContext {
  w: Weights;
  /** Ids of wingmates that came into the fight Wrecked: destroyed again, they are lost for the climb. */
  wrecked: Set<string>;
  /** Called after every action the bot takes on the real fight. */
  onStep?: (b: Battle) => void;
  /** Counts for the sim's report. */
  stats?: { skills: number; houseCards: number; withdrawn: number };
}

const hits = (kw: ReturnType<typeof unitKeywords>): number => (kw.multi ?? 1) * (kw.sweep ? 1.7 : kw.barrage ? 1.5 : 1);
const defRate = (d: UnitDef): number => (d.power * hits(d.keywords ?? {})) / Math.max(1, d.cycle);

/** How good the board is for the player. Higher is better. */
export function score(b: Battle, ctx: BotContext): number {
  const s = b.state;
  const w = ctx.w;
  if (s.result === 'lost') return -300;
  let v = 0;
  let aceHull = 0;
  for (const row of s.lanes.player) {
    for (const u of row) {
      if (u.def.ace) {
        aceHull = u.hull;
        const short = Math.max(0, w.aceSafe - u.hull);
        v += w.ace * u.hull - w.aceRisk * short * short;
      } else if (u.def.id === 'drone') v += w.drone * u.hull;
      else v += w.wing * u.hull;
      v += (w.tempo * unitPower(u, s.lanes, s.hymn) * hits(unitKeywords(u))) / Math.max(1, u.def.cycle);
    }
  }
  for (const pile of [s.hand, s.deck, s.discard]) {
    for (const c of pile) {
      if (c.kind === 'unit') v += w.bench * Math.min(c.hullNow ?? Infinity, c.wrecked ? wreckedHull(c.unit.hull) : c.unit.hull);
      else if (c.id === 'scrap' && pile === s.hand) v += w.scrap;
    }
  }
  for (const id of s.lostWingmates) v -= ctx.wrecked.has(id) ? w.lost : w.wreck;
  if (s.result === 'won') return v + w.won;
  for (const row of s.lanes.enemy) {
    for (const u of row) {
      v -= w.foeBody + w.foeHull * u.hull + (w.threat * unitPower(u, s.lanes, s.hymn) * hits(unitKeywords(u))) / Math.max(1, u.def.cycle);
      if (u.def.keywords?.purge) v -= u.heat * (aceHull <= u.def.heatCap ? w.ventLethal : w.vent);
    }
  }
  for (const d of s.pending) v -= w.foeBody + w.foeHull * d.hull + w.threat * defRate(d);
  for (const wave of s.waves) for (const d of wave.units) v -= w.foeBody + w.foeHull * d.hull + w.threat * defRate(d);
  return v;
}

/** Lets the fight run on with passes and averages the score over the turns, so sooner is worth more than later. */
function lookAhead(f: Battle, ctx: BotContext): number {
  const n = ctx.w.horizon;
  let total = score(f, ctx);
  for (let t = 1; t < n; t++) {
    if (f.state.result === 'ongoing') f.pass();
    total += score(f, ctx);
  }
  return total / n;
}

const endsTurn = (b: Battle, a: Action): boolean => {
  if (a.type === 'pass') return true;
  if (a.type === 'resupply') return b.state.resupply < b.state.resupplyMax;
  if (a.type !== 'play') return false;
  const c = b.state.hand[a.hand];
  return !(c.kind === 'ordnance' && c.free);
};

/** The same card play on a fight whose hand may have shifted (a Scrap was spent first). */
function remap(f: Battle, a: Action, card: CardDef | undefined): Action {
  if (a.type !== 'play' || !card) return a;
  if (f.state.hand[a.hand]?.id === card.id) return a;
  return { ...a, hand: f.state.hand.findIndex((c) => c.id === card.id) };
}

/** Score of doing `free` (if any) and then `ender` on a copy. */
function tryActions(b: Battle, ctx: BotContext, free: Action | null, ender: Action): number {
  const f = b.fork();
  const card = ender.type === 'play' ? b.state.hand[ender.hand] : undefined;
  if (free && !f.apply(free)) return -Infinity;
  if (f.state.result === 'ongoing') {
    if (ender.type === 'resupply') shuffle(f.state.deck, mulberry32(f.state.turn * 7919 + 13));
    if (!f.apply(remap(f, ender, card))) f.pass();
  }
  return lookAhead(f, ctx);
}

/** Legal actions with duplicates removed (two copies of a card on the same target are one choice). */
function choices(b: Battle): { enders: Action[]; frees: Action[] } {
  const enders: Action[] = [];
  const frees: Action[] = [];
  const seen = new Set<string>();
  const charged = b.state.resupply >= b.state.resupplyMax;
  for (const a of b.legalActions()) {
    if (a.type === 'play') {
      const key = `${b.state.hand[a.hand].id}|${a.target.uid ?? ''}|${a.target.lane ?? ''}|${a.target.slot ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
    }
    if (a.type === 'resupply' && charged) continue; // weighed on its own, against sampled hands
    (endsTurn(b, a) ? enders : frees).push(a);
  }
  return { enders, frees };
}

function bestEnder(b: Battle, ctx: BotContext, enders: Action[]): { action: Action; value: number; pass: number } {
  let action: Action = { type: 'pass' };
  let value = -Infinity;
  let pass = -Infinity;
  for (const a of enders) {
    if (a.type === 'resupply') continue; // a paid redraw is chosen by rule: its value is in cards not yet seen
    const v = tryActions(b, ctx, null, a);
    if (a.type === 'pass') pass = v;
    if (v > value) {
      value = v;
      action = a;
    }
  }
  return { action, value, pass };
}

/**
 * What a redraw is worth now: the best play from a few sampled new hands. A free redraw is followed by this turn's play;
 * a paid one ends the turn, so the play comes a turn later.
 */
function redrawValue(b: Battle, ctx: BotContext): number {
  const s = b.state;
  if (s.deck.length + s.discard.length === 0) return -Infinity;
  let total = 0;
  const samples = 2;
  for (let i = 0; i < samples; i++) {
    const f = b.fork();
    const rand = mulberry32(s.turn * 104729 + i * 31 + 7);
    shuffle(f.state.deck, rand);
    f.state.rng = Math.floor(rand() * 2 ** 31);
    f.resupply();
    total += f.state.result === 'ongoing' ? bestEnder(f, ctx, choices(f).enders).value : lookAhead(f, ctx);
  }
  return total / samples;
}

/** Plays one turn: free actions while they help, then the action that ends the turn. */
export function takeTurn(b: Battle, ctx: BotContext): void {
  const step = (a: Action): boolean => {
    const s = b.state;
    const card = a.type === 'play' ? s.hand[a.hand] : undefined;
    if (!b.apply(a)) return false;
    if (ctx.stats) {
      if (a.type === 'skill') ctx.stats.skills++;
      if (a.type === 'withdraw') ctx.stats.withdrawn++;
      if (card && (card.kind === 'rig' || card.kind === 'hymn' || card.kind === 'stance')) ctx.stats.houseCards++;
    }
    ctx.onStep?.(b);
    return true;
  };
  for (let guard = 0; guard < 40 && b.state.result === 'ongoing'; guard++) {
    const { enders, frees } = choices(b);
    const best = bestEnder(b, ctx, enders);
    const charged = b.state.resupply >= b.state.resupplyMax;
    if (charged && redrawValue(b, ctx) > best.value + 0.05) {
      step({ type: 'resupply' });
      continue;
    }
    let free: Action | null = null;
    let freeValue = best.value;
    for (const a of frees) {
      const v = tryActions(b, ctx, a, best.action) - (a.type === 'skill' ? ctx.w.skillGain : 0.02);
      if (v > freeValue) {
        freeValue = v;
        free = a;
      }
    }
    if (free && step(free)) continue;
    const s = b.state;
    const idle = best.action.type === 'pass' || best.value < best.pass + 0.05;
    // A paid redraw: when nothing in hand is worth the turn and the free one is far off, or when this hand loses the fight.
    const far = s.resupplyMax - s.resupply > ctx.w.redrawAt;
    if (!charged && ((idle && far && s.deck.length + s.discard.length > 0) || (best.value < -40 && redrawValue(b, ctx) > best.value + 1))) step({ type: 'resupply' });
    else step(best.action);
    return;
  }
  if (b.state.result === 'ongoing') step({ type: 'pass' });
}

/** Plays the fight to its end (or gives up after far too many turns). */
export function playFight(b: Battle, ctx: BotContext): void {
  for (let guard = 0; guard < 400 && b.state.result === 'ongoing'; guard++) takeTurn(b, ctx);
}

// ---- Between fights ----

export interface StopPolicy {
  /** Take the field repair when the ace is at or below this share of its Hull... */
  repairAt: number;
  /** ...or when this many wingmates are Wrecked. */
  wrecksAt: number;
  /** Recruit while the squad has fewer wingmates than this. */
  squad: number;
  /** The ace wants Reinforced Frames first until it has this much Hull. */
  hullFirst: number;
  /** Which stop to take when both are open, best first (kept for the older sim knobs). */
  order: NodeKind[];
  /** Recruits, best first. */
  recruits: string[];
  /** Cards worth adding at salvage when no mod is worth taking, best first. */
  cards: string[];
  /** Cards to cut at a workshop, first to go first. */
  cut: string[];
  /** Walk the branching map by need (false: always the first linked stop). */
  route: boolean;
  /** Keep this much Salvage in hand before buying cards (the Trader's repairs come first). */
  reserve: number;
}

export const STOPS: StopPolicy = {
  repairAt: 0.5,
  wrecksAt: 2,
  squad: 5,
  hullFirst: 10,
  order: ['salvage', 'holdfast', 'workshop'],
  recruits: ['bulwark', 'thorn', 'scythe', 'magpie', 'kiln', 'longfuse'],
  cards: ['heavy-shell', 'slug', 'marked-shot', 'acid'],
  cut: ['tow-winch', 'hymn-requiem', 'cold-iron', 'paint', 'stoke'],
  route: true,
  reserve: 0,
};

/** What a mod is worth on this frame, in rough Hull points. */
function modWorth(mod: Mod, u: UnitDef, p: StopPolicy): number {
  const multi = u.keywords?.multi ?? 1;
  switch (mod.id) {
    case 'frame': return u.hull < p.hullFirst ? 8 : 3;
    case 'core': return 4 + (multi - 1) * 2;
    case 'servos': return u.cycle <= 2 ? 0 : u.cycle === 3 ? 5 : 3;
    case 'plates': return (u.keywords?.plating ?? 0) >= 1 ? 4.5 : 1;
    case 'sink': return u.heatPerAttack > 0 ? 2 : 0;
    case 'spite': return 2;
    default: return 0;
  }
}

const wingCount = (run: Run): number => run.deck.filter((c) => c.kind === 'unit').length;
const wreckCount = (run: Run): number => run.deck.filter((c) => c.kind === 'unit' && c.wrecked === true).length;
/** Does the squad need a repair badly enough to go out of its way for one? */
const hurtBadly = (run: Run, p: StopPolicy): boolean => run.needsRepair() && (run.aceHull <= run.ace.hull * (p.repairAt + 0.15) || wreckCount(run) >= p.wrecksAt);
const healthy = (run: Run): boolean => run.aceHull >= run.ace.hull * 0.7 && wreckCount(run) === 0;

/** How much the squad wants to stop at a kind of stop right now. */
function want(run: Run, s: Stop, p: StopPolicy): number {
  const hurt = hurtBadly(run, p);
  switch (s.kind) {
    case 'fight': return s.elite ? (healthy(run) ? 3.5 : hurt ? -6 : -1) : 0;
    case 'holdfast': return hurt ? 6 : wingCount(run) < p.squad ? 3.2 : 1;
    case 'salvage': return 2.6;
    case 'workshop': return hurt ? 2 : 0.6;
    case 'trader': return run.salvage >= 24 ? 3.4 : run.salvage >= 14 ? hurt ? 3.5 : 1.8 : -0.5;
    case 'tuneup': return run.deck.some(canUpgrade) ? 3 : 0.5;
    case 'rescue': return wingCount(run) < p.squad ? 2.4 : 0.6;
    case 'event': return hurt ? -0.5 : 1.2;
    default: return 0;
  }
}

/** The stop to move to: its own worth, and half the best worth of what it leads to. */
export function chooseRoute(run: Run, p: StopPolicy = STOPS): number {
  const moves = run.legalMoves();
  if (!p.route || moves.length === 1) return moves[0];
  const ahead = (id: number, depth: number): number => {
    const s = run.stops[id];
    const own = want(run, s, p);
    if (depth === 0 || s.next.length === 0) return own;
    return own + 0.5 * Math.max(...s.next.map((n) => (run.stops[n].band === s.band ? ahead(n, depth - 1) : 0)));
  };
  let best = moves[0];
  let bestV = -Infinity;
  for (const id of moves) {
    const v = ahead(id, 2);
    if (v > bestV) {
      bestV = v;
      best = id;
    }
  }
  return best;
}

/** Rough worth of one event outcome to the squad. */
function fxWorth(f: Fx, run: Run): number {
  switch (f.t) {
    case 'hull': return f.n * (f.who === 'ace' ? 1.4 : f.who === 'wing' ? 0.7 : 1.4 + 0.5 * wingCount(run));
    case 'salvage': return f.n * 0.35;
    case 'card': return f.pool === 'ordnance' ? 2.5 : 4;
    case 'mod': return 5;
    case 'lose': return f.how === 'pick' ? -2 : -3.5;
    case 'unwreck': return 4 * wreckCount(run);
    case 'buff': return f.stat === 'power' ? 3 * f.n : f.stat === 'plating' ? 2 * f.n : -4 * f.n;
    case 'upgrade': return 3;
  }
}

/** Picks the event choice with the best expected worth that the squad can take. Returns its index, or -1. */
function bestChoice(run: Run): number {
  const def = run.eventDef();
  if (!def) return -1;
  let best = -1;
  let bestV = -Infinity;
  def.choices.forEach((c, i) => {
    if (run.choiceWhyNot(c) !== null) return;
    const sum = (fx: typeof c.sure): number => (fx ?? []).reduce((n, f) => n + fxWorth(f, run), 0);
    const v = c.gamble ? (c.gamble.odds[0] / c.gamble.odds[1]) * sum(c.gamble.win) + (1 - c.gamble.odds[0] / c.gamble.odds[1]) * sum(c.gamble.lose) : sum(c.sure);
    // A little weight against taking a risk for nothing.
    if (v - (c.gamble ? 0.4 : 0) > bestV) {
      bestV = v - (c.gamble ? 0.4 : 0);
      best = i;
    }
  });
  return best;
}

/** The first card the bot would cut, or -1. */
function cutIndex(run: Run, p: StopPolicy): number {
  for (const id of p.cut) {
    const i = run.deck.findIndex((c) => c.id === id);
    if (i >= 0) return i;
  }
  return -1;
}

/** Settles whatever an event left to pick. */
function settlePending(run: Run, p: StopPolicy): void {
  for (let guard = 0; guard < 6; guard++) {
    const v = run.visit;
    if (v?.type !== 'event' || v.pending.length === 0) return;
    const pend = v.pending[0];
    let ok = false;
    if (pend.t === 'mod') {
      const mod = run.modById(pend.id)!;
      ok = run.eventPick('ace') || !mod;
    } else if (pend.t === 'upgrade') {
      const order = ['heavy-shell', 'slug', 'marked-shot'];
      let at = -1;
      for (const id of order) if (at < 0) at = run.deck.findIndex((c) => c.id === id && canUpgrade(c));
      if (at < 0) at = run.deck.findIndex(canUpgrade);
      ok = at >= 0 && run.eventPick(at);
    } else {
      // Lose a card: the first on the cut list, else the last card.
      const at = cutIndex(run, p);
      ok = run.eventPick(at >= 0 ? at : run.deck.length - 1);
    }
    if (!ok) return;
  }
}

/** A tune-up for the best card in the deck, or -1. */
function upgradeIndex(run: Run): number {
  for (const id of ['heavy-shell', 'slug', 'marked-shot', 'acid']) {
    const at = run.deck.findIndex((c) => c.id === id && canUpgrade(c));
    if (at >= 0) return at;
  }
  const ord = run.deck.findIndex((c) => c.kind === 'ordnance' && canUpgrade(c));
  return ord >= 0 ? ord : run.deck.findIndex(canUpgrade);
}

/** Which kind of stop the bot took, for the sim's report. */
export type StopDone = 'repair' | 'skip' | NodeKind | 'trader' | 'tuneup' | 'rescue-fight' | 'rescue-paid' | 'event' | 'reward';

/**
 * Plays the stop the squad stands on (not a fight): a field repair when the squad needs it, otherwise the best the stop
 * offers. Leaves the run in the move phase, except for a rescue it chooses to fight (the fight is the next current stop).
 */
export function playStop(run: Run, p: StopPolicy = STOPS): StopDone {
  const v = run.visit;
  if (!v) {
    run.advance();
    return 'skip';
  }
  const wingmates = wingCount(run);
  const repairable = v.type === 'holdfast' || v.type === 'salvage' || v.type === 'workshop' || v.type === 'tuneup';
  if (repairable && run.needsRepair() && (run.aceHull <= run.ace.hull * p.repairAt || wreckCount(run) >= p.wrecksAt) && run.repairAndLeave()) return 'repair';
  switch (v.type) {
    case 'holdfast': {
      const offers = run.offers().flatMap((o) => (o.type === 'card' ? [o.card] : []));
      const rank = (id: string): number => (p.recruits.includes(id) ? p.recruits.indexOf(id) : 99);
      const pick = offers.sort((a, b) => rank(a.id) - rank(b.id))[0];
      if (pick && wingmates < p.squad + 1) run.takeOffer(pick);
      else run.leave();
      return 'holdfast';
    }
    case 'salvage': {
      const offers = run.offers();
      const mods = offers.flatMap((o) => (o.type === 'mod' ? [o.mod] : [])).sort((a, b) => modWorth(b, run.ace, p) - modWorth(a, run.ace, p));
      const card = offers.flatMap((o) => (o.type === 'card' ? [o.card] : [])).find((c) => p.cards.includes(c.id));
      const best = mods[0];
      if (best && (modWorth(best, run.ace, p) >= 2 || !card)) run.takeMod(best, 'ace');
      else if (card) run.takeOffer(card);
      else run.leave();
      return 'salvage';
    }
    case 'workshop': {
      const at = cutIndex(run, p);
      if (at >= 0) run.workshopScrap(at);
      else run.leave();
      return 'workshop';
    }
    case 'tuneup': {
      const at = upgradeIndex(run);
      if (at >= 0) run.tuneUp(at);
      else if (cutIndex(run, p) >= 0) run.workshopScrap(cutIndex(run, p));
      else run.leave();
      return 'tuneup';
    }
    case 'trader': {
      // Repairs first, then a card removal, then the best card on the stall.
      if (run.needsRepair()) {
        const wrecked = run.deck.findIndex((c) => c.kind === 'unit' && c.wrecked === true);
        if (wrecked >= 0) run.buyRepairMech(wrecked);
        if (run.aceHull <= run.ace.hull * 0.6) run.buyRepairMech('ace') || run.buyRepairAce();
        else if (run.aceHull < run.ace.hull) run.buyRepairAce();
      }
      const cut = cutIndex(run, p);
      if (cut >= 0 && run.salvage >= run.removalPrice() + 8) run.buyRemoval(cut);
      const stock = run.visit?.type === 'trader' ? run.visit.stock : [];
      const rank = (c: { id: string; kind: string }): number => (p.cards.includes(c.id) ? p.cards.indexOf(c.id) : c.kind === 'unit' && p.recruits.includes(c.id) ? p.recruits.indexOf(c.id) : c.kind === 'unit' ? 20 : c.kind === 'ordnance' ? 30 : 15);
      const order = stock.map((item, i) => ({ item, i })).sort((a, b) => rank(a.item.card) - rank(b.item.card));
      for (const { item, i } of order) {
        if (item.sold || item.card.kind === 'unit' && wingCount(run) >= p.squad + 1) continue;
        if (rank(item.card) < 25 && run.salvage - item.price >= p.reserve) run.buyCard(i);
      }
      run.leave();
      return 'trader';
    }
    case 'rescue': {
      if (!v.card) {
        run.leave();
        return 'skip';
      }
      if (wingmates >= p.squad + 1) {
        run.leave();
        return 'skip';
      }
      if (run.salvage >= 14 + 6 && run.rescuePay()) return 'rescue-paid';
      if (healthy(run) && run.rescueFight()) return 'rescue-fight';
      run.leave();
      return 'skip';
    }
    case 'event': {
      const i = bestChoice(run);
      if (i < 0 || run.eventChoose(i) === null) {
        // Nothing can be taken: every choice needs something the squad lacks. The first cheap one is always open.
        const open = (run.eventDef()?.choices ?? []).findIndex((c) => run.choiceWhyNot(c) === null);
        if (open >= 0) run.eventChoose(open);
      }
      settlePending(run, p);
      run.eventDone();
      return 'event';
    }
    case 'reward': {
      const offers = v.offers;
      const rank = (c: (typeof offers)[number]): number => (p.cards.includes(c.id) ? p.cards.indexOf(c.id) : c.kind === 'unit' ? (wingCount(run) < p.squad ? 4 : 50) : c.kind === 'ordnance' ? 10 : 8);
      const best = offers.map((c, i) => ({ c, i })).sort((a, b) => rank(a.c) - rank(b.c))[0];
      run.takeReward(best && rank(best.c) < 50 ? best.i : -1);
      return 'reward';
    }
  }
}
