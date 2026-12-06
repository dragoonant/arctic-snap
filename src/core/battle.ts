import {
  BattleEvent,
  BattleState,
  CardDef,
  Encounter,
  HAND_MAX,
  HAND_SIZE,
  Lanes,
  OrdnanceCard,
  LANES,
  SLOTS,
  Side,
  Target,
  Unit,
  UnitDef,
} from './types';
import { Rng, mulberry32, shuffle } from './rng';

export interface BattleOptions {
  seed?: number;
  shuffle?: boolean;
}

const other = (side: Side): Side => (side === 'player' ? 'enemy' : 'player');

/** Token unit launched by Hangar. */
export const DRONE: UnitDef = { id: 'drone', name: 'Drone', hull: 2, power: 1, cycle: 2, heatCap: 2, heatPerAttack: 0, color: 0x9fd4c8 };

/** A side keeps at most this many Drones. */
export const MAX_DRONES = 2;

/** Junk card made by Rustwright effects. */
export const SCRAP: OrdnanceCard = {
  kind: 'ordnance',
  id: 'scrap',
  name: 'Scrap',
  text: 'Free. Repair 2 Hull on an ally. Used up.',
  target: 'ally',
  effect: { repair: 2 },
  free: true,
  exhaust: true,
};

/** A unit's current attack Power, given the board it stands on. */
export function unitPower(unit: Unit, lanes: Lanes): number {
  const harmony = unit.def.keywords?.harmony ?? 0;
  const drones = harmony > 0 ? lanes[unit.side].flat().filter((u) => u.def.id === DRONE.id && u.uid !== unit.uid).length : 0;
  return unit.def.power + unit.heat + unit.bonusPower + harmony * drones;
}

/**
 * Rules engine for one fight. It has no rendering code: the scene calls the
 * action methods and replays the events they produce.
 */
export class Battle {
  readonly state: BattleState;
  private events: BattleEvent[] = [];
  private nextUid = 1;
  private rng: Rng;
  /** Tethered units destroyed this turn, waiting to see if a partner survives. */
  private fallen: { def: UnitDef; side: Side; lane: number }[] = [];
  /** Ids of player wingmates destroyed in this fight. */
  readonly lostWingmates: string[] = [];

  constructor(deck: CardDef[], ace: UnitDef, encounter: Encounter, opts: BattleOptions = {}) {
    this.rng = mulberry32(opts.seed ?? 1);
    const cards = [...deck];
    if (opts.shuffle !== false) shuffle(cards, this.rng);
    const waves = encounter.waves.map((w) => ({ units: [...w.units], delay: w.delay }));
    this.state = {
      lanes: { player: [[], []], enemy: [[], []] },
      deck: cards,
      hand: [],
      discard: [],
      resupply: 0,
      resupplyMax: 4,
      turn: 1,
      pending: [],
      waves,
      waveTimer: 0,
      result: 'ongoing',
    };
    this.state.lanes.player[0].push(this.makeUnit(ace, 'player'));
    this.releaseWave();
    this.placePending();
    this.draw();
    this.events = [];
  }

  /** Returns the events produced since the last call and clears them. */
  takeEvents(): BattleEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  allUnits(side?: Side): Unit[] {
    const sides: Side[] = side ? [side] : ['player', 'enemy'];
    return sides.flatMap((s) => this.state.lanes[s].flat());
  }

  findUnit(uid: number): Unit | undefined {
    return this.allUnits().find((u) => u.uid === uid);
  }

  /** Whether the card in hand can be played on the given unit. */
  canTarget(card: CardDef, unit: Unit): boolean {
    if (card.kind !== 'ordnance') return false;
    if (card.target === 'any') return true;
    return card.target === 'enemy' ? unit.side === 'enemy' : unit.side === 'player';
  }

  /** Plays a card from hand. Uses the turn's card play, then ends the turn. */
  playCard(handIndex: number, target: Target): boolean {
    const s = this.state;
    if (s.result !== 'ongoing') return false;
    const card = s.hand[handIndex];
    if (!card) return false;

    if (card.kind === 'unit') {
      const lane = target.lane ?? -1;
      if (lane < 0 || lane >= LANES) return false;
      const row = s.lanes.player[lane];
      if (row.length >= SLOTS) return false;
      const unit = this.makeUnit(card.unit, 'player', card.injured);
      const slot = Math.min(Math.max(target.slot ?? row.length, 0), row.length);
      row.splice(slot, 0, unit);
      s.hand.splice(handIndex, 1);
      this.emit('deploy', `${unit.def.name} deploys.`, [unit.uid]);
    } else {
      const unit = target.uid === undefined ? undefined : this.findUnit(target.uid);
      if (!unit || !this.canTarget(card, unit)) return false;
      s.hand.splice(handIndex, 1);
      if (!card.exhaust) s.discard.push(card);
      this.emit('info', `${card.name} on ${unit.def.name}.`, [unit.uid]);
      this.applyEffect(card, unit);
      if (card.free) {
        this.checkWon();
        return true;
      }
    }
    this.finishAction();
    return true;
  }

  /** Free action: move a player unit, swapping if the slot is occupied. */
  moveUnit(uid: number, lane: number, slot: number): boolean {
    const s = this.state;
    if (s.result !== 'ongoing') return false;
    if (lane < 0 || lane >= LANES) return false;
    const lanes = s.lanes.player;
    const from = lanes.findIndex((row) => row.some((u) => u.uid === uid));
    if (from < 0) return false;
    const fromSlot = lanes[from].findIndex((u) => u.uid === uid);
    const unit = lanes[from][fromSlot];
    const occupant = lanes[lane][slot];
    if (occupant) {
      if (occupant.uid === uid) return false;
      lanes[lane][slot] = unit;
      lanes[from][fromSlot] = occupant;
      return true;
    }
    if (from !== lane && lanes[lane].length >= SLOTS) return false;
    lanes[from].splice(fromSlot, 1);
    lanes[lane].push(unit);
    return true;
  }

  /** Redraws the hand. Free when fully charged, otherwise it ends the turn. */
  resupply(): boolean {
    const s = this.state;
    if (s.result !== 'ongoing') return false;
    const charged = s.resupply >= s.resupplyMax;
    s.discard.push(...s.hand);
    s.hand = [];
    s.resupply = 0;
    this.draw();
    this.emit('info', charged ? 'Resupply (free).' : 'Resupply (uses the turn).', []);
    if (!charged) this.endTurn(false);
    return true;
  }

  /** Ends the turn without playing a card. */
  pass(): boolean {
    if (this.state.result !== 'ongoing') return false;
    this.endTurn(true);
    return true;
  }

  // ---- internals ----

  private makeUnit(def: UnitDef, side: Side, injured = false): Unit {
    const hull = injured ? Math.ceil(def.hull / 2) : def.hull;
    return { uid: this.nextUid++, def, side, hull, timer: def.cycle, heat: 0, lockOn: false, corrode: 0, bonusPower: 0 };
  }

  private emit(kind: BattleEvent['kind'], text: string, uids: number[], float?: string): void {
    this.events.push({ kind, text, uids, float, snapshot: structuredClone(this.state.lanes) });
  }

  private alive(unit: Unit): boolean {
    return unit.hull > 0 && this.findUnit(unit.uid) !== undefined;
  }

  private draw(): void {
    const s = this.state;
    while (s.hand.length < HAND_SIZE) {
      if (s.deck.length === 0) {
        if (s.discard.length === 0) return;
        s.deck = s.discard;
        s.discard = [];
        shuffle(s.deck, this.rng);
      }
      s.hand.push(s.deck.pop()!);
    }
  }

  private applyEffect(card: Extract<CardDef, { kind: 'ordnance' }>, unit: Unit): void {
    const e = card.effect;
    if (e.lockOn) {
      unit.lockOn = true;
      this.emit('status', `${unit.def.name} is locked on.`, [unit.uid], 'LOCK-ON');
    }
    if (e.jam) {
      unit.timer += e.jam;
      this.emit('status', `${unit.def.name} is jammed for ${e.jam}.`, [unit.uid], `JAM +${e.jam}`);
    }
    if (e.overclock) {
      unit.timer = Math.max(1, unit.timer - e.overclock);
      this.emit('status', `${unit.def.name} is overclocked.`, [unit.uid], `CYCLE -${e.overclock}`);
    }
    if (e.corrode) {
      unit.corrode += e.corrode;
      this.emit('status', `${unit.def.name} is corroding.`, [unit.uid], `CORRODE ${unit.corrode}`);
    }
    if (e.coolant && unit.heat > 0) {
      unit.heat = 0;
      this.emit('heat', `${unit.def.name} cools down.`, [unit.uid], 'COOLED');
    }
    if (e.repair) this.repair(unit, e.repair);
    if (e.overclockAllies) {
      const allies = this.allUnits('player');
      for (const a of allies) a.timer = Math.max(1, a.timer - e.overclockAllies);
      this.emit('status', 'The whole squad speeds up.', allies.map((a) => a.uid), `CYCLE -${e.overclockAllies}`);
    }
    if (e.gainScrap) this.gainScrap(e.gainScrap);
    if (e.scrapDamage) {
      const hand = this.state.hand;
      const count = hand.filter((c) => c.id === SCRAP.id).length;
      this.state.hand = hand.filter((c) => c.id !== SCRAP.id);
      if (count > 0) this.hit(unit, count * e.scrapDamage);
    }
    if (e.damage) this.hit(unit, e.damage);
    if (e.heat && this.alive(unit)) this.addHeat(unit, e.heat);
  }

  private gainScrap(count: number): void {
    const hand = this.state.hand;
    const added = Math.max(0, Math.min(count, HAND_MAX - hand.length));
    for (let i = 0; i < added; i++) hand.push(SCRAP);
    if (added > 0) this.emit('info', `You gain ${added} Scrap.`, []);
  }

  private repair(unit: Unit, amount: number): void {
    const before = unit.hull;
    unit.hull = Math.min(unit.def.hull, unit.hull + amount);
    if (unit.hull > before) this.emit('status', `${unit.def.name} is repaired.`, [unit.uid], `+${unit.hull - before}`);
  }

  /** Adds a unit to a lane on its side, at a slot or at the back. Returns false if the side is full. */
  private spawn(def: UnitDef, side: Side, lane: number, slot?: number, injured = false): boolean {
    const rows = this.state.lanes[side];
    const pick = rows[lane].length < SLOTS ? lane : 1 - lane;
    if (rows[pick].length >= SLOTS) return false;
    const unit = this.makeUnit(def, side, injured);
    rows[pick].splice(pick === lane && slot !== undefined ? slot : rows[pick].length, 0, unit);
    this.emit('deploy', injured ? `${def.name} is back on its feet.` : `${def.name} launches.`, [unit.uid], injured ? 'REVIVED' : undefined);
    return true;
  }

  /** A tethered unit that fell this turn returns at half Hull if a partner is still standing. */
  private reviveTethered(): void {
    const fallen = this.fallen;
    this.fallen = [];
    for (const f of fallen) {
      const partner = this.allUnits(f.side).some((u) => u.def.keywords?.tether === f.def.keywords?.tether);
      if (partner) this.spawn(f.def, f.side, f.lane, undefined, true);
    }
  }

  /** A direct hit: Lock-on doubles it and Plating can ignore it. */
  private hit(target: Unit, amount: number): void {
    if (!this.alive(target)) return;
    let dmg = amount;
    if (target.lockOn) {
      dmg *= 2;
      target.lockOn = false;
    }
    this.damage(target, dmg, true);
    if (target.def.keywords?.furnace && this.alive(target)) this.addHeat(target, 1);
  }

  private damage(target: Unit, amount: number, platingApplies: boolean): void {
    if (!this.alive(target) || amount <= 0) return;
    const kw = target.def.keywords ?? {};
    const guard = kw.choirShield ? this.allUnits(target.side).find((u) => u.def.id === DRONE.id) : undefined;
    if (guard) {
      this.emit('blocked', `A drone takes the hit for ${target.def.name}.`, [target.uid], 'SHIELDED');
      this.damage(guard, amount, platingApplies);
      return;
    }
    const plating = target.def.keywords?.plating ?? 0;
    if (platingApplies && amount < plating) {
      this.emit('blocked', `${target.def.name}'s plating ignores ${amount} damage.`, [target.uid], 'PLATED');
      return;
    }
    target.hull -= amount;
    this.emit('damage', `${target.def.name} takes ${amount}.`, [target.uid], `-${amount}`);
    if (target.hull <= 0) this.destroy(target);
    else if (kw.grit) {
      target.bonusPower += kw.grit;
      this.emit('status', `${target.def.name} hits back harder.`, [target.uid], `POWER +${kw.grit}`);
    }
  }

  private destroy(unit: Unit): void {
    const kw = unit.def.keywords ?? {};
    if (kw.secondWind && !unit.spent && unit.heat === 0) {
      unit.spent = true;
      unit.hull = Math.ceil(unit.def.hull / 2);
      this.emit('status', `${unit.def.name} gets a second wind.`, [unit.uid], 'SECOND WIND');
      return;
    }
    this.emit('destroyed', `${unit.def.name} is destroyed.`, [unit.uid], 'DOWN');
    const rows = this.state.lanes[unit.side];
    const lane = rows.findIndex((row) => row.some((u) => u.uid === unit.uid));
    const slot = rows[lane].findIndex((u) => u.uid === unit.uid);
    rows[lane].splice(slot, 1);
    if (unit.def.ace) {
      this.state.result = 'lost';
      return;
    }
    if (unit.side === 'player' && unit.def.id !== DRONE.id) this.lostWingmates.push(unit.def.id);
    if (kw.tether) this.fallen.push({ def: unit.def, side: unit.side, lane });

    if (kw.split) {
      const { split: _split, ...rest } = kw;
      const half = (name: string): UnitDef => ({ ...unit.def, id: `${unit.def.id}-${name.toLowerCase()}`, name, hull: Math.ceil(unit.def.hull / 2), keywords: rest });
      this.spawn(half('Pip'), unit.side, lane, slot);
      this.spawn(half('Pop'), unit.side, lane, slot + 1);
    }
    for (const foe of this.allUnits(other(unit.side))) {
      const absorb = foe.def.keywords?.absorb ?? 0;
      if (absorb <= 0) continue;
      foe.bonusPower += absorb;
      this.emit('status', `${foe.def.name} absorbs the wreck.`, [foe.uid], `POWER +${absorb}`);
      this.repair(foe, 3);
    }
  }

  private neighbours(unit: Unit): Unit[] {
    const lanes = this.state.lanes[unit.side];
    const lane = lanes.findIndex((row) => row.some((u) => u.uid === unit.uid));
    if (lane < 0) return [];
    const slot = lanes[lane].findIndex((u) => u.uid === unit.uid);
    const picks = [lanes[lane][slot - 1], lanes[lane][slot + 1], lanes[1 - lane][slot]];
    return picks.filter((u): u is Unit => u !== undefined);
  }

  private addHeat(unit: Unit, amount: number): void {
    unit.heat += amount;
    if (unit.heat < unit.def.heatCap) {
      this.emit('heat', `${unit.def.name} heats up.`, [unit.uid], `HEAT ${unit.heat}`);
      return;
    }
    const vent = unit.heat;
    const hitList = unit.def.keywords?.purge ? this.allUnits(other(unit.side)) : this.neighbours(unit);
    unit.heat = 0;
    unit.timer += unit.def.cycle;
    this.emit('overheat', `${unit.def.name} overheats and vents ${vent}.`, [unit.uid], 'OVERHEAT');
    for (const n of hitList) this.damage(n, vent, true);
  }

  private pickTargets(unit: Unit): Unit[] {
    const mine = this.state.lanes[unit.side];
    const foes = this.state.lanes[other(unit.side)];
    const lane = mine.findIndex((row) => row.some((u) => u.uid === unit.uid));
    const kw = unit.def.keywords ?? {};
    if (kw.sweep) return foes.map((row) => row[0]).filter((u): u is Unit => u !== undefined);
    const row = foes[lane].length > 0 ? foes[lane] : foes[1 - lane];
    if (row.length === 0) return [];
    if (kw.barrage) return [...row];
    if (kw.snipe) return [row[row.length - 1]];
    return [row[0]];
  }

  private act(unit: Unit): void {
    const kw = unit.def.keywords ?? {};
    unit.timer = unit.def.cycle;
    let attacked = false;
    for (let n = 0; n < (kw.multi ?? 1); n++) {
      if (!this.alive(unit) || this.state.result !== 'ongoing') break;
      attacked = this.attack(unit) || attacked;
    }
    if (!this.alive(unit) || this.state.result !== 'ongoing') return;

    if (attacked && unit.side === 'player' && kw.scrapper) this.gainScrap(kw.scrapper);
    if (kw.mender) {
      for (const ally of this.allUnits(unit.side)) if (ally.uid !== unit.uid) this.repair(ally, kw.mender);
    }
    if (kw.hangar) {
      const lane = this.state.lanes[unit.side].findIndex((row) => row.some((u) => u.uid === unit.uid));
      const drones = this.allUnits(unit.side).filter((u) => u.def.id === DRONE.id).length;
      if (drones < MAX_DRONES) this.spawn(DRONE, unit.side, lane);
    }
    if (attacked && unit.def.heatPerAttack > 0) this.addHeat(unit, unit.def.heatPerAttack);
  }

  /** One attack. Returns false if there was nothing to hit. */
  private attack(unit: Unit): boolean {
    const targets = this.pickTargets(unit);
    if (targets.length === 0) return false;
    const lanes = this.state.lanes;
    const dmg = unitPower(unit, lanes);
    this.emit('attack', `${unit.def.name} attacks for ${dmg}.`, [unit.uid]);
    for (const t of targets) {
      if (!this.alive(t)) continue;
      const warded = t.timer > 2 ? (t.def.keywords?.ward ?? 0) : 0;
      const retaliate = (t.def.keywords?.retaliate ?? 0) + warded;
      const riposte = t.def.keywords?.riposte ?? 0;
      const careless = dmg < unitPower(t, lanes);
      this.hit(t, dmg);
      if (retaliate > 0 && this.alive(unit)) this.damage(unit, retaliate, false);
      if (riposte > 0 && careless && this.alive(t) && this.alive(unit)) {
        this.emit('info', `${t.def.name} ripostes.`, [t.uid], 'RIPOSTE');
        this.damage(unit, riposte, false);
      }
    }
    return true;
  }

  private releaseWave(): void {
    const s = this.state;
    const wave = s.waves.shift();
    if (!wave) return;
    s.pending.push(...wave.units);
    s.waveTimer = s.waves[0]?.delay ?? 0;
    this.emit('wave', s.waves.length === 0 ? 'The last wave arrives.' : 'A new wave arrives.', []);
  }

  private placePending(): void {
    const s = this.state;
    while (s.pending.length > 0) {
      const rows = s.lanes.enemy;
      const lane = rows[0].length <= rows[1].length ? 0 : 1;
      if (rows[lane].length >= SLOTS) return;
      const unit = this.makeUnit(s.pending.shift()!, 'enemy');
      rows[lane].push(unit);
      this.emit('deploy', `${unit.def.name} arrives.`, [unit.uid]);
    }
  }

  private checkWon(): boolean {
    const s = this.state;
    if (s.result !== 'ongoing') return s.result === 'won';
    if (this.allUnits('enemy').length === 0 && s.pending.length === 0 && s.waves.length === 0) {
      s.result = 'won';
      this.emit('info', 'The field is clear.', []);
      return true;
    }
    return false;
  }

  private finishAction(): void {
    if (this.state.result !== 'ongoing') return;
    if (this.checkWon()) {
      this.fallen = [];
      return;
    }
    this.endTurn(false);
  }

  private endTurn(announce: boolean): void {
    const s = this.state;
    if (announce) this.emit('info', 'You hold position.', []);

    for (const u of this.allUnits()) {
      if (s.result !== 'ongoing') return;
      if (!this.alive(u) || u.corrode <= 0) continue;
      const amount = u.corrode;
      u.corrode -= 1;
      this.damage(u, amount, false);
    }

    for (const side of ['player', 'enemy'] as Side[]) {
      for (const u of this.allUnits(side)) {
        if (s.result !== 'ongoing') return;
        if (!this.alive(u)) continue;
        u.timer = Math.max(0, u.timer - 1);
        if (u.timer === 0) this.act(u);
      }
    }
    if (s.result !== 'ongoing') return;
    this.reviveTethered();

    if (s.waves.length > 0) {
      s.waveTimer -= 1;
      const fieldEmpty = this.allUnits('enemy').length === 0 && s.pending.length === 0;
      if (s.waveTimer <= 0 || fieldEmpty) this.releaseWave();
    }
    this.placePending();
    if (this.checkWon()) return;

    s.resupply = Math.min(s.resupplyMax, s.resupply + 1);
    s.turn += 1;
  }
}
