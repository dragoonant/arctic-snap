import {
  BattleEvent,
  BattleState,
  CardDef,
  Encounter,
  HAND_SIZE,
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

/**
 * Rules engine for one fight. It has no rendering code: the scene calls the
 * action methods and replays the events they produce.
 */
export class Battle {
  readonly state: BattleState;
  private events: BattleEvent[] = [];
  private nextUid = 1;
  private rng: Rng;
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
      s.discard.push(card);
      this.emit('info', `${card.name} on ${unit.def.name}.`, [unit.uid]);
      this.applyEffect(card, unit);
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
    return { uid: this.nextUid++, def, side, hull, timer: def.cycle, heat: 0, lockOn: false, corrode: 0 };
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
    if (e.repair) {
      const before = unit.hull;
      unit.hull = Math.min(unit.def.hull, unit.hull + e.repair);
      if (unit.hull > before) this.emit('status', `${unit.def.name} is repaired.`, [unit.uid], `+${unit.hull - before}`);
    }
    if (e.damage) this.hit(unit, e.damage);
    if (e.heat && this.alive(unit)) this.addHeat(unit, e.heat);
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
  }

  private damage(target: Unit, amount: number, platingApplies: boolean): void {
    if (!this.alive(target) || amount <= 0) return;
    const plating = target.def.keywords?.plating ?? 0;
    if (platingApplies && amount < plating) {
      this.emit('blocked', `${target.def.name}'s plating ignores ${amount} damage.`, [target.uid], 'PLATED');
      return;
    }
    target.hull -= amount;
    this.emit('damage', `${target.def.name} takes ${amount}.`, [target.uid], `-${amount}`);
    if (target.hull <= 0) this.destroy(target);
  }

  private destroy(unit: Unit): void {
    this.emit('destroyed', `${unit.def.name} is destroyed.`, [unit.uid], 'DOWN');
    for (const row of this.state.lanes[unit.side]) {
      const i = row.findIndex((u) => u.uid === unit.uid);
      if (i >= 0) row.splice(i, 1);
    }
    if (unit.def.ace) this.state.result = 'lost';
    else if (unit.side === 'player') this.lostWingmates.push(unit.def.id);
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
    const targets = this.pickTargets(unit);
    unit.timer = unit.def.cycle;
    if (targets.length === 0) return;
    const dmg = unit.def.power + unit.heat;
    this.emit('attack', `${unit.def.name} attacks for ${dmg}.`, [unit.uid]);
    for (const t of targets) {
      if (!this.alive(t)) continue;
      const retaliate = t.def.keywords?.retaliate ?? 0;
      const riposte = t.def.keywords?.riposte ?? 0;
      const careless = dmg < t.def.power + t.heat;
      this.hit(t, dmg);
      if (retaliate > 0 && this.alive(unit)) this.damage(unit, retaliate, false);
      if (riposte > 0 && careless && this.alive(t) && this.alive(unit)) {
        this.emit('info', `${t.def.name} ripostes.`, [t.uid], 'RIPOSTE');
        this.damage(unit, riposte, false);
      }
    }
    if (this.alive(unit) && unit.def.heatPerAttack > 0) this.addHeat(unit, unit.def.heatPerAttack);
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
    if (this.state.result !== 'ongoing' || this.checkWon()) return;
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
