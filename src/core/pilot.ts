import { PilotBonus, PilotDef, UnitDef } from './types';

/** Seats a pilot in a frame: the mech's numbers become frame plus the pilot's bonus, and it gains the pilot's skill. */
export function seatPilot(frame: UnitDef, pilot: PilotDef): UnitDef {
  const b = pilot.bonus;
  const cycle = b.cycle ? Math.max(2, frame.cycle + b.cycle) : frame.cycle;
  const bonus: PilotBonus = {};
  if (b.hull) bonus.hull = b.hull;
  if (b.power) bonus.power = b.power;
  if (cycle !== frame.cycle) bonus.cycle = cycle - frame.cycle;
  if (b.heatCap) bonus.heatCap = b.heatCap;
  return {
    ...frame,
    pilot: pilot.name,
    hull: frame.hull + (bonus.hull ?? 0),
    power: frame.power + (bonus.power ?? 0),
    cycle,
    heatCap: frame.heatCap + (bonus.heatCap ?? 0),
    bonus,
    skill: structuredClone(pilot.skill),
  };
}

/** The printed frame of a seated mech: its numbers without the pilot's bonus. */
export function frameStats(def: UnitDef): { hull: number; power: number; cycle: number; heatCap: number } {
  const b = def.bonus ?? {};
  return { hull: def.hull - (b.hull ?? 0), power: def.power - (b.power ?? 0), cycle: def.cycle - (b.cycle ?? 0), heatCap: def.heatCap - (b.heatCap ?? 0) };
}

/** "+2 Hull, +1 Heat cap" in plain words. */
export function describeBonus(b: PilotBonus | undefined): string {
  if (!b) return '';
  const out: string[] = [];
  if (b.hull) out.push(`${b.hull > 0 ? '+' : ''}${b.hull} Hull`);
  if (b.power) out.push(`${b.power > 0 ? '+' : ''}${b.power} Power`);
  if (b.cycle) out.push(`${b.cycle > 0 ? '+' : ''}${b.cycle} Cycle`);
  if (b.heatCap) out.push(`${b.heatCap > 0 ? '+' : ''}${b.heatCap} Heat cap`);
  return out.join(', ');
}
