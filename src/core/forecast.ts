import { DRONE, SCRAP, type Battle } from './battle';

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
  const e = card.effect;
  const kw = unit.def.keywords ?? {};
  const plating = kw.plating ?? 0;
  const guard = !!kw.choirShield && battle.allUnits(unit.side).some((u) => u.def.id === DRONE.id);
  const f: Forecast = {
    damage: 0, raw: 0, blockedBy: 0, doubled: false, shielded: false, lethal: false, secondWind: false,
    repair: 0, heat: 0, overheat: false, cools: false, jam: e.jam ?? 0, overclock: e.overclock ?? 0, corrode: e.corrode ?? 0,
    lockOn: !!e.lockOn, scrapGained: 0, scrapUsed: 0, squadSpeedUp: e.overclockAllies ?? 0,
  };

  let hull = unit.hull;
  let heat = unit.heat;
  let lock = unit.lockOn || !!e.lockOn;
  if (e.coolant && unit.heat > 0) {
    f.cools = true;
    heat = 0;
  }
  if (e.repair) {
    f.repair = Math.max(0, Math.min(unit.def.hull, hull + e.repair) - hull);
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
    f.raw += d;
    if (guard) return void (f.shielded = true);
    if (d < plating) return void (f.blockedBy = plating);
    hull -= d;
    f.damage += d;
    if (hull > 0 && kw.furnace) heat += 1;
  };
  if (e.scrapDamage) {
    f.scrapUsed = battle.state.hand.filter((c) => c.id === SCRAP.id).length;
    if (f.scrapUsed > 0) hit(f.scrapUsed * e.scrapDamage);
  }
  if (e.damage) hit(e.damage);
  if (hull <= 0) {
    if (kw.secondWind && !unit.spent && heat === 0) f.secondWind = true;
    else f.lethal = true;
  } else if (e.heat) {
    f.heat = e.heat;
    f.overheat = heat + e.heat >= unit.def.heatCap;
  }
  return f;
}
