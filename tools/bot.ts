// The look-ahead bot the climb sim plays with. Each turn it tries every legal action on a copy of the fight
// (`Battle.fork`), lets a few turns run, scores what is left, and takes the best. It never reads the order of the deck:
// a copy that draws cards is shuffled first.
import { Battle, unitKeywords, unitPower } from '../src/core/battle';
import { Action, CardDef, UnitDef, wreckedHull } from '../src/core/types';
import { mulberry32, shuffle } from '../src/core/rng';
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
  /** Which stop to take when both are open, best first. */
  order: NodeKind[];
  /** Recruits, best first. */
  recruits: string[];
  /** Cards worth adding at salvage when no mod is worth taking, best first. */
  cards: string[];
  /** Cards to cut at a workshop, first to go first. */
  cut: string[];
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

/** Spends one stop: a field repair when the squad needs it, otherwise the best reward on offer. Returns what it did. */
export function takeStop(run: Run, stop: Extract<Stop, { kind: 'choice' }>, p: StopPolicy = STOPS): 'repair' | NodeKind | 'skip' {
  const wingmates = run.deck.filter((c) => c.kind === 'unit');
  const wrecks = wingmates.filter((c) => c.kind === 'unit' && c.wrecked === true).length;
  if (run.needsRepair() && (run.aceHull <= run.ace.hull * p.repairAt || wrecks >= p.wrecksAt) && run.fieldRepair()) {
    run.advance();
    return 'repair';
  }
  const open = p.order.filter((k) => stop.options.includes(k) && (k !== 'holdfast' || wingmates.length < p.squad));
  const kind = open[0];
  let did: NodeKind | 'skip' = 'skip';
  if (kind === 'holdfast') {
    const offers = run.makeOffers('holdfast').flatMap((o) => (o.type === 'card' ? [o.card] : []));
    const rank = (id: string): number => (p.recruits.includes(id) ? p.recruits.indexOf(id) : 99);
    const pick = offers.sort((a, b) => rank(a.id) - rank(b.id))[0];
    if (pick) {
      run.addCard(pick);
      did = kind;
    }
  } else if (kind === 'salvage') {
    const offers = run.makeOffers('salvage');
    const mods = offers.flatMap((o) => (o.type === 'mod' ? [o.mod] : [])).sort((a, b) => modWorth(b, run.ace, p) - modWorth(a, run.ace, p));
    const card = offers.flatMap((o) => (o.type === 'card' ? [o.card] : [])).find((c) => p.cards.includes(c.id));
    const best = mods[0];
    if (best && (modWorth(best, run.ace, p) >= 2 || !card)) {
      run.applyMod(best, 'ace');
      did = kind;
    } else if (card) {
      run.addCard(card);
      did = kind;
    }
  } else if (kind === 'workshop') {
    for (const id of p.cut) {
      const i = run.deck.findIndex((c) => c.id === id);
      if (i >= 0 && run.removeCard(i)) {
        did = kind;
        break;
      }
    }
  }
  run.advance();
  return did;
}
