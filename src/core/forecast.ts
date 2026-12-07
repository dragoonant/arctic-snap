import { DRONE, SCRAP, unitKeywords, unitMaxHull, unitPower, type Battle } from './battle';
import type { Effect, Unit } from './types';

/** What playing an ordnance card on a unit would do, worked out from the live board without changing it. */
export interface Forecast {
  /** Damage that actually lands on the target (0 if everything is ignored or shielded). */
  damage: number;
  /** Total damage attempted, counting a Lock-on double. */
  raw: number;
  /** The Plating value that ignored a hit, or 0. */
  blockedBy: number;
  doubled: boolean;
  /** A Drone takes the hit instead. */
  shielded: boolean;
  lethal: boolean;
  /** Would be destroyed, but Second Wind brings it back. */
  secondWind: boolean;
  repair: number;
  heat: number;
  overheat: boolean;
  cools: boolean;
  jam: number;
  overclock: number;
  corrode: number;
  lockOn: boolean;
  scrapGained: number;
  scrapUsed: number;
  squadSpeedUp: number;
}

/** Mirrors the order in Battle.applyEffect. Returns null if the card cannot be played on that unit. */
export function forecast(battle: Battle, hand: number, uid: number): Forecast | null {
  const card = battle.state.hand[hand];
  const unit = battle.findUnit(uid);
  if (!card || card.kind !== 'ordnance' || !unit || !battle.canTarget(card, unit)) return null;
  return forecastEffect(battle, unit, card.effect);
}

/**
 * What a skill would do to its target, for skills that deal damage. `uid` is the target of an enemy skill; for a skill
 * with no target it is ignored and the front enemy in the user's lane is used. Returns null if the skill is refused or
 * deals no damage.
 */
export function forecastSkill(battle: Battle, userUid: number, uid?: number): Forecast | null {
  const user = battle.findUnit(userUid);
  const sk = user?.def.skill;
  if (!user || !sk) return null;
  if (sk.effect.vent) {
    const lane = battle.state.lanes[user.side].findIndex((row) => row.some((u) => u.uid === user.uid));
    const foes = battle.state.lanes[user.side === 'player' ? 'enemy' : 'player'];
    const front = (foes[lane].length > 0 ? foes[lane] : foes[1 - lane])[0];
    return front && user.heat > 0 ? forecastEffect(battle, front, { damage: user.heat }) : null;
  }
  if (sk.target !== 'enemy' || uid === undefined) return null;
  const target = battle.findUnit(uid);
  return target && target.side !== user.side ? forecastEffect(battle, target, sk.effect) : null;
}

/** What the card or skill effect would do to this unit. Does not change the battle. */
export function forecastEffect(battle: Battle, unit: Unit, e: Effect): Forecast {
  const kw = unit.def.keywords ?? {};
  const plating = unitKeywords(unit).plating ?? 0;
  const takes = unit.stance?.stance.takes ?? 0;
  const guard = !!kw.choirShield && battle.allUnits(unit.side).some((u) => u.def.id === DRONE.id);
  const f: Forecast = {
    damage: 0, raw: 0, blockedBy: 0, doubled: false, shielded: false, lethal: false, secondWind: false,
    repair: 0, heat: 0, overheat: false, cools: false, jam: e.jam ?? 0, overclock: e.overclock ?? 0, corrode: e.corrode ?? 0,
    lockOn: !!e.lockOn, scrapGained: 0, scrapUsed: 0, squadSpeedUp: e.overclockAllies ?? 0,
  };
  const maxHull = unitMaxHull(unit, battle.state.hymn);
  const cold = !!unit.stance?.stance.cold;

  let hull = unit.hull;
  let heat = unit.heat;
  let lock = unit.lockOn || !!e.lockOn;
  if (e.coolant && unit.heat > 0) {
    f.cools = true;
    heat = 0;
  }
  if (e.repair) {
    f.repair = Math.max(0, Math.min(maxHull, hull + e.repair) - hull);
    hull += f.repair;
  }
  if (e.gainScrap) f.scrapGained = Math.max(0, Math.min(e.gainScrap, 8 - battle.state.hand.length + 1));
  const hit = (amount: number): void => {
    if (hull <= 0) return;
    let d = amount;
    if (lock) {
      d *= 2;
      f.doubled = true;
      lock = false;
    }
    d += takes;
    f.raw += d;
    if (guard) return void (f.shielded = true);
    if (d < plating) return void (f.blockedBy = plating);
    hull -= d;
    f.damage += d;
    if (hull > 0 && kw.furnace && !cold) heat += 1;
  };
  if (e.scrapDamage) {
    f.scrapUsed = Math.min(battle.state.hand.filter((c) => c.id === SCRAP.id).length, e.scrapMax ?? Infinity);
    if (f.scrapUsed > 0) hit(f.scrapUsed * e.scrapDamage);
  }
  if (e.damage) hit(e.damage);
  if (hull <= 0) {
    if (kw.secondWind && !unit.spent && heat === 0) f.secondWind = true;
    else f.lethal = true;
  } else if (e.heat && !cold) {
    f.heat = e.heat;
    f.overheat = heat + e.heat >= unit.def.heatCap;
  }
  return f;
}

/** A plain-words preview of a Rig, Stance or Hymn on a unit (or on the board). Null if it cannot be played there. */
export function forecastHouse(battle: Battle, hand: number, uid?: number): { head: string; lines: string[] } | null {
  const card = battle.state.hand[hand];
  if (!card) return null;
  const board = battle.state;
  if (card.kind === 'hymn') {
    const h = card.hymn;
    const lines = [`${card.turns} turns`];
    if (board.hymn && board.hymn.card.id !== card.id) lines.push(`replaces ${board.hymn.card.name}`);
    if (h.hush) lines.push('enemy Cycle timers stand still');
    return { head: card.name, lines };
  }
  const unit = uid === undefined ? undefined : battle.findUnit(uid);
  if (!unit || (card.kind !== 'rig' && card.kind !== 'stance') || !battle.canTarget(card, unit)) return null;
  const lines: string[] = [];
  const before = { power: unitPower(unit, board.lanes, board.hymn), plating: unitKeywords(unit).plating ?? 0, hull: unit.hull, max: unitMaxHull(unit, board.hymn) };
  const probe: Unit = structuredClone(unit);
  if (card.kind === 'rig') probe.rigs.push(card);
  else {
    probe.stance = card;
    if (card.stance.cold) probe.heat = 0;
  }
  const after = { power: unitPower(probe, board.lanes, board.hymn), plating: unitKeywords(probe).plating ?? 0, max: unitMaxHull(probe, board.hymn) };
  if (card.kind === 'stance' && unit.stance) lines.push(`replaces ${unit.stance.name}`);
  const stats: string[] = [];
  if (before.plating !== after.plating) stats.push(before.plating === 0 ? `Plating ${after.plating}` : `Plating ${before.plating} to ${after.plating}`);
  if (before.power !== after.power) stats.push(`Power ${before.power} to ${after.power}`);
  if (before.max !== after.max) stats.push(`Hull ${before.hull} to ${before.hull + (card.kind === 'rig' ? card.rig.hull ?? 0 : 0)} (max ${before.max} to ${after.max})`);
  const extra = card.kind === 'stance' ? stanceNotes(card.stance) : rigNotes(card.rig);
  return { head: `${card.name}: ${[...stats, ...extra].join(', ') || 'no change'}`, lines };
}

const rigNotes = (r: import('./types').RigEffect): string[] => {
  const out: string[] = [];
  if (r.retaliate) out.push(`Retaliate +${r.retaliate}`);
  if (r.scrapOnAttack) out.push('Scrap on each attack');
  if (r.pullOnAttack) out.push('pulls the rear enemy forward');
  return out;
};

const stanceNotes = (s: import('./types').StanceEffect): string[] => {
  const out: string[] = [];
  if (s.takes) out.push(`takes +${s.takes} from every hit`);
  if (s.attacks) out.push(`${s.attacks} extra attack`);
  if (s.heat) out.push(`+${s.heat} Heat per attack`);
  if (s.cold) out.push('no Heat');
  if (s.snipe) out.push('Snipe');
  if (s.lockOnHit) out.push('Locks on what it hits');
  return out;
};
