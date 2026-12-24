import {
  ActiveHymn,
  Action,
  BattleEvent,
  BattleState,
  CardDef,
  Effect,
  Encounter,
  FEEDER_LIMIT,
  HAND_MAX,
  HAND_SIZE,
  Keywords,
  Lanes,
  MAX_RIGS,
  OrdnanceCard,
  LANES,
  SLOTS,
  Side,
  Target,
  Unit,
  wreckedHull,
  UnitDef,
} from './types';
import { nextRand, shuffle } from './rng';

export interface BattleOptions {
  seed?: number;
  shuffle?: boolean;
  /** The Hull the ace carries into this fight. Absent means full. */
  aceHull?: number;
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
  text: 'Free. Repair 1 Hull on an ally. Used up.',
  target: 'ally',
  effect: { repair: 1 },
  free: true,
  exhaust: true,
};

/** Whether the unit is delayed past its full Cycle (jammed or cooling off after an overheat). */
export const isJammed = (u: Unit): boolean => u.timer > u.def.cycle;

/** The unit's keywords as they stand now: its frame's, plus Rigs, its Stance and any skill Plating. */
export function unitKeywords(u: Unit): Keywords {
  const base = u.def.keywords ?? {};
  const st = u.stance?.stance;
  if (!st && u.rigs.length === 0 && u.shield === 0) return base;
  const plating = (base.plating ?? 0) + u.shield + (st?.plating ?? 0) + u.rigs.reduce((n, r) => n + (r.rig.plating ?? 0), 0);
  const retaliate = (base.retaliate ?? 0) + u.rigs.reduce((n, r) => n + (r.rig.retaliate ?? 0), 0);
  const out: Keywords = { ...base };
  if (plating > 0) out.plating = plating;
  if (retaliate > 0) out.retaliate = retaliate;
  if (st?.snipe) out.snipe = true;
  if (st?.attacks) out.multi = (base.multi ?? 1) + st.attacks;
  return out;
}

const isDrone = (u: Unit): boolean => u.def.id === DRONE.id;

/** The unit's Hull ceiling: its frame, Rigs and any Hymn. */
export function unitMaxHull(u: Unit, hymn: ActiveHymn | null = null): number {
  const rigs = u.rigs.reduce((n, r) => n + (r.rig.hull ?? 0), 0);
  const aura = u.side === 'player' && isDrone(u) ? (hymn?.card.hymn.droneHull ?? 0) : 0;
  return (u.wrecked ? wreckedHull(u.def.hull) : u.def.hull) + rigs + aura;
}

/** A unit's current attack Power, given the board it stands on. */
export function unitPower(unit: Unit, lanes: Lanes, hymn: ActiveHymn | null = null): number {
  const harmony = unit.def.keywords?.harmony ?? 0;
  const drones = harmony > 0 ? lanes[unit.side].flat().filter((u) => isDrone(u) && u.uid !== unit.uid).length : 0;
  const st = unit.stance?.stance;
  let p = unit.def.power + (st?.cold ? 0 : unit.heat) + unit.bonusPower + harmony * drones + (st?.power ?? 0);
  for (const r of unit.rigs) p += r.rig.power ?? 0;
  if (unit.side === 'player' && hymn) p += (hymn.card.hymn.power ?? 0) + (isDrone(unit) ? (hymn.card.hymn.dronePower ?? 0) : 0);
  return Math.max(0, p);
}

/**
 * Rules engine for one fight. It has no rendering code: the scene calls the
 * action methods and replays the events they produce.
 */
export class Battle {
  readonly state: BattleState;
  private events: BattleEvent[] = [];
  /** The unit whose attack or vent is dealing damage right now (for Requiem). */
  private source: Unit | undefined;
  /** A fork records no events. */
  private quiet?: boolean;

  constructor(deck: CardDef[], ace: UnitDef, encounter: Encounter, opts: BattleOptions = {}) {
    const rng = { rng: (opts.seed ?? 1) >>> 0 };
    // Unit cards are copied: a withdrawn mech's Hull is written on its card, and the run reads it back after the fight.
    const cards = deck.map((c) => (c.kind === 'unit' ? { ...c } : c));
    if (opts.shuffle !== false) shuffle(cards, () => nextRand(rng));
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
      rng: rng.rng,
      nextUid: 1,
      fallen: [],
      lostWingmates: [],
      fielded: [],
      hymn: null,
    };
    this.state.lanes.player[0].push(this.makeUnit(ace, 'player', { hull: opts.aceHull }));
    this.releaseWave();
    this.placePending();
    this.draw();
    this.events = [];
  }

  /** Rebuilds a fight from `JSON.parse(JSON.stringify(battle.state))`. Throws if the data is damaged. */
  static fromState(raw: BattleState): Battle {
    checkState(raw);
    // Skips the constructor on purpose: it would deal a fresh fight.
    const b = Object.create(Battle.prototype) as { state: BattleState; events: BattleEvent[]; source: Unit | undefined };
    b.state = structuredClone(raw);
    b.events = [];
    b.source = undefined;
    return b as unknown as Battle;
  }

  /**
   * A copy to try actions on: the same rules and the same state, but it records no events, so it is much cheaper than
   * `fromState`. Nothing done to the copy changes this fight. The copy draws the same cards this fight would; a bot
   * that must not know the order of the deck should shuffle the copy's `state.deck` first.
   */
  fork(): Battle {
    const s = this.state;
    const unit = (u: Unit): Unit => ({ ...u, rigs: [...u.rigs] });
    // A withdrawn mech's Hull is written on its card, so unit cards are copied; other cards never change.
    const pile = (cards: CardDef[]): CardDef[] => cards.map((c) => (c.kind === 'unit' ? { ...c } : c));
    const state: BattleState = {
      ...s,
      lanes: { player: s.lanes.player.map((row) => row.map(unit)), enemy: s.lanes.enemy.map((row) => row.map(unit)) },
      deck: pile(s.deck),
      hand: pile(s.hand),
      discard: pile(s.discard),
      pending: [...s.pending],
      waves: [...s.waves],
      fallen: [...s.fallen],
      lostWingmates: [...s.lostWingmates],
      fielded: s.fielded.map((c) => ({ ...c })),
      hymn: s.hymn ? { ...s.hymn } : null,
    };
    const b = Object.create(Battle.prototype) as { state: BattleState; events: BattleEvent[]; source: Unit | undefined; quiet?: boolean };
    b.state = state;
    b.events = [];
    b.source = undefined;
    b.quiet = true;
    return b as unknown as Battle;
  }

  /** Ids of player wingmates destroyed in this fight. */
  get lostWingmates(): string[] {
    return this.state.lostWingmates;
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

  /** Whether the card in hand can be played on the given unit. Hymns and mech cards are not played on a unit. */
  canTarget(card: CardDef, unit: Unit): boolean {
    if (card.kind === 'rig' || card.kind === 'stance') return unit.side === 'player' && !isDrone(unit);
    if (card.kind !== 'ordnance') return false;
    if (card.target === 'any') return true;
    return card.target === 'enemy' ? unit.side === 'enemy' : unit.side === 'player';
  }

  /** Plays a card from hand. Uses the turn's card play, then ends the turn (unless the card is Free). */
  playCard(handIndex: number, target: Target): boolean {
    const s = this.state;
    if (this.whyNot({ type: 'play', hand: handIndex, target }) !== null) return false;
    const card = s.hand[handIndex];

    if (card.kind === 'unit') {
      const lane = target.lane ?? -1;
      const row = s.lanes.player[lane];
      const unit = this.makeUnit(card.unit, 'player', { hull: card.hullNow, wrecked: card.wrecked });
      const slot = Math.min(Math.max(target.slot ?? row.length, 0), row.length);
      row.splice(slot, 0, unit);
      s.hand.splice(handIndex, 1);
      s.fielded.push(card);
      this.emit('deploy', `${unit.def.name} deploys.`, [unit.uid]);
    } else if (card.kind === 'hymn') {
      s.hand.splice(handIndex, 1);
      if (!card.exhaust) s.discard.push(card);
      this.sing(card);
    } else {
      const unit = this.findUnit(target.uid!)!;
      s.hand.splice(handIndex, 1);
      if (card.kind === 'rig') {
        // A Rig stays on the mech for the rest of the fight: it is not in any pile.
        unit.rigs.push(card);
        if (card.rig.hull) unit.hull += card.rig.hull;
        this.emit('status', `${card.name} is bolted onto ${unit.def.name}.`, [unit.uid], card.name);
      } else if (card.kind === 'stance') {
        s.discard.push(card);
        unit.stance = card;
        if (card.stance.cold) unit.heat = 0;
        this.emit('status', `${unit.def.name} takes the ${card.name} stance.`, [unit.uid], card.name);
      } else {
        if (!card.exhaust) s.discard.push(card);
        this.emit('info', `${card.name} on ${unit.def.name}.`, [unit.uid]);
        this.applyEffect(card.effect, unit);
        if (card.free) {
          this.checkWon();
          return true;
        }
      }
    }
    this.finishAction();
    return true;
  }

  /** Free action: move a player unit, swapping if the slot is occupied. */
  moveUnit(uid: number, lane: number, slot: number): boolean {
    if (this.state.result !== 'ongoing') return false;
    const unit = this.findUnit(uid);
    if (!unit || unit.side !== 'player') return false;
    return this.shift(unit, lane, slot);
  }

  /** Free action: a player unit uses its pilot skill. Does not use the turn. */
  useSkill(uid: number, target: Target = {}): boolean {
    if (this.whyNot({ type: 'skill', uid, target }) !== null) return false;
    this.runSkill(this.findUnit(uid)!, target);
    this.checkWon();
    return true;
  }

  /**
   * Free action: pulls one of your wingmates off the board. Its card goes to the discard pile carrying the Hull it has
   * left, so getting it back costs a card play later; its Rigs go with it and its Stance is dropped.
   */
  withdraw(uid: number): boolean {
    if (this.whyNot({ type: 'withdraw', uid }) !== null) return false;
    const s = this.state;
    const unit = this.findUnit(uid)!;
    const at = s.fielded.findIndex((c) => c.unit.id === unit.def.id);
    const card = s.fielded.splice(at, 1)[0];
    const cap = unit.wrecked ? wreckedHull(unit.def.hull) : unit.def.hull;
    card.hullNow = Math.max(1, Math.min(cap, unit.hull));
    for (const row of s.lanes.player) {
      const i = row.findIndex((u) => u.uid === uid);
      if (i >= 0) row.splice(i, 1);
    }
    s.discard.push(card, ...unit.rigs);
    this.emit('status', `${unit.def.name} pulls back.`, [uid], 'WITHDRAWN');
    return true;
  }

  /** Brings the next wave in now instead of waiting out its timer. Free: the turn goes on. */
  callWave(): boolean {
    if (this.whyNot({ type: 'callWave' }) !== null) return false;
    this.emit('info', 'You call the next wave in.', []);
    this.releaseWave();
    this.placePending();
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

  /** Every action the player may take now. Pass is always among them while the fight is on. */
  legalActions(): Action[] {
    const s = this.state;
    if (s.result !== 'ongoing') return [];
    const out: Action[] = [];
    s.hand.forEach((card, hand) => {
      if (card.kind === 'unit') {
        for (let lane = 0; lane < LANES; lane++) {
          const len = s.lanes.player[lane].length;
          for (let slot = 0; len < SLOTS && slot <= len; slot++) out.push({ type: 'play', hand, target: { lane, slot } });
        }
      } else if (card.kind === 'hymn') {
        const a: Action = { type: 'play', hand, target: {} };
        if (this.whyNot(a) === null) out.push(a);
      } else {
        for (const u of this.allUnits()) {
          if (!this.canTarget(card, u)) continue;
          const a: Action = { type: 'play', hand, target: { uid: u.uid } };
          if (card.kind === 'ordnance' || this.whyNot(a) === null) out.push(a);
        }
      }
    });
    for (const u of this.allUnits('player')) {
      for (let lane = 0; lane < LANES; lane++) {
        // Occupied slots swap; the first empty slot stands for "move to the back".
        for (let slot = 0; slot <= s.lanes.player[lane].length && slot < SLOTS; slot++) {
          const move: Action = { type: 'move', uid: u.uid, lane, slot };
          if (!this.isNoop(u, lane, slot) && this.whyNot(move) === null) out.push(move);
        }
      }
    }
    for (const u of this.allUnits('player')) {
      const sk = u.def.skill;
      if (!sk) continue;
      if (sk.target === 'none') {
        const a: Action = { type: 'skill', uid: u.uid };
        if (this.whyNot(a) === null) out.push(a);
      } else if (sk.target === 'slot') {
        for (let lane = 0; lane < LANES; lane++) {
          for (let slot = 0; slot <= s.lanes.player[lane].length && slot < SLOTS; slot++) {
            const a: Action = { type: 'skill', uid: u.uid, target: { lane, slot } };
            if (!this.isNoop(u, lane, slot) && this.whyNot(a) === null) out.push(a);
          }
        }
      } else {
        for (const t of this.allUnits(sk.target === 'enemy' ? 'enemy' : 'player')) {
          const a: Action = { type: 'skill', uid: u.uid, target: { uid: t.uid } };
          if (this.whyNot(a) === null) out.push(a);
        }
      }
    }
    for (const u of this.allUnits('player')) {
      const a: Action = { type: 'withdraw', uid: u.uid };
      if (this.whyNot(a) === null) out.push(a);
    }
    if (this.whyNot({ type: 'callWave' }) === null) out.push({ type: 'callWave' });
    out.push({ type: 'resupply' }, { type: 'pass' });
    return out;
  }

  /** A short plain-English reason the action is refused, or null if it is legal. Never throws. */
  whyNot(action: Action): string | null {
    const s = this.state;
    if (typeof action !== 'object' || action === null) return 'That is not an action.';
    if (s.result !== 'ongoing') return 'The fight is over.';
    const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);
    switch (action.type) {
      case 'pass':
      case 'resupply':
        return null;
      case 'play': {
        const card = isInt(action.hand) ? s.hand[action.hand] : undefined;
        if (!card) return 'There is no card there.';
        if (card.kind === 'hymn') return s.hymn?.card.id === card.id ? `${card.name} is already being sung.` : null;
        const t = action.target;
        if (typeof t !== 'object' || t === null) return card.kind === 'unit' ? 'Pick a lane.' : 'Pick a target.';
        if (card.kind === 'unit') {
          if (!isInt(t.lane) || t.lane < 0 || t.lane >= LANES) return 'Pick a lane.';
          if (t.slot !== undefined && !isInt(t.slot)) return 'Pick a slot.';
          return s.lanes.player[t.lane].length >= SLOTS ? 'That lane is full.' : null;
        }
        if (card.kind === 'rig' || card.kind === 'stance') {
          const noun = card.kind === 'rig' ? 'Rigs bolt' : 'Stances go';
          if (t.uid === undefined) return 'Pick one of your mechs.';
          const unit = this.findUnit(t.uid);
          if (!unit) return 'That unit is not on the board.';
          if (!this.canTarget(card, unit)) return unit.side === 'player' ? `${noun} onto mechs, not Drones.` : `${noun} onto your own mechs.`;
          if (card.kind === 'rig' && unit.rigs.length >= MAX_RIGS) return `${unit.def.name} already carries ${MAX_RIGS} Rigs.`;
          if (card.kind === 'stance' && unit.stance?.id === card.id) return `${unit.def.name} already holds ${card.name}.`;
          return null;
        }
        if (t.uid === undefined) return card.target === 'enemy' ? 'Pick an enemy.' : card.target === 'ally' ? 'Pick one of your units.' : 'Pick a target.';
        const unit = this.findUnit(t.uid);
        if (!unit) return 'That unit is not on the board.';
        if (!this.canTarget(card, unit)) return card.target === 'enemy' ? 'Pick an enemy.' : 'Pick one of your units.';
        return null;
      }
      case 'move': {
        const lanes = s.lanes.player;
        const from = lanes.findIndex((row) => row.some((u) => u.uid === action.uid));
        if (from < 0) return 'Pick one of your units.';
        return this.moveWhyNot(lanes[from].find((u) => u.uid === action.uid)!, action.lane, action.slot);
      }
      case 'skill': {
        const u = isInt(action.uid) ? this.findUnit(action.uid) : undefined;
        if (!u || u.side !== 'player') return 'Pick one of your units.';
        const t = action.target;
        if (t !== undefined && (typeof t !== 'object' || t === null)) return 'Pick a target.';
        return this.skillWhyNot(u, t);
      }
      case 'withdraw': {
        const u = isInt(action.uid) ? this.findUnit(action.uid) : undefined;
        if (!u || u.side !== 'player') return 'Pick one of your mechs.';
        if (u.def.ace) return 'The ace cannot leave the fight.';
        if (!s.fielded.some((c) => c.unit.id === u.def.id)) return `${u.def.name} has no card to go back to.`;
        return null;
      }
      case 'callWave':
        return s.waves.length > 0 ? null : 'No more waves are coming.';
      default:
        return 'That is not an action.';
    }
  }

  /** Routes an action to the matching method. Returns false, and changes nothing, if it is refused. */
  apply(action: Action): boolean {
    if (this.whyNot(action) !== null) return false;
    switch (action.type) {
      case 'play':
        return this.playCard(action.hand, action.target);
      case 'move':
        return this.moveUnit(action.uid, action.lane, action.slot);
      case 'skill':
        return this.useSkill(action.uid, action.target ?? {});
      case 'resupply':
        return this.resupply();
      case 'withdraw':
        return this.withdraw(action.uid);
      case 'callWave':
        return this.callWave();
      default:
        return this.pass();
    }
  }

  // ---- moves and skills ----

  private moveWhyNot(u: Unit, lane: unknown, slot: unknown): string | null {
    const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);
    if (!isInt(lane) || lane < 0 || lane >= LANES) return 'Pick a lane.';
    if (!isInt(slot) || slot < 0 || slot >= SLOTS) return 'Pick a slot.';
    const rows = this.state.lanes[u.side];
    const from = rows.findIndex((row) => row.some((x) => x.uid === u.uid));
    const occupant = rows[lane][slot];
    if (occupant?.uid === u.uid) return 'It is already there.';
    if (!occupant && from !== lane && rows[lane].length >= SLOTS) return 'That lane is full.';
    return null;
  }

  /** Whether a move to this slot would change nothing (the unit's own slot, or the back of its own lane). */
  private isNoop(u: Unit, lane: number, slot: number): boolean {
    const row = this.state.lanes[u.side][lane];
    return row[slot]?.uid === u.uid || (slot === row.length && row[row.length - 1]?.uid === u.uid);
  }

  private shift(unit: Unit, lane: number, slot: number): boolean {
    if (lane < 0 || lane >= LANES) return false;
    const lanes = this.state.lanes[unit.side];
    const from = lanes.findIndex((row) => row.some((u) => u.uid === unit.uid));
    if (from < 0) return false;
    const fromSlot = lanes[from].findIndex((u) => u.uid === unit.uid);
    const occupant = lanes[lane][slot];
    if (occupant) {
      if (occupant.uid === unit.uid) return false;
      lanes[lane][slot] = unit;
      lanes[from][fromSlot] = occupant;
      return true;
    }
    if (from !== lane && lanes[lane].length >= SLOTS) return false;
    lanes[from].splice(fromSlot, 1);
    lanes[lane].push(unit);
    return true;
  }

  /** Why this unit cannot use its skill (on this target) right now, or null. Works for either side. */
  private skillWhyNot(u: Unit, t: Target | undefined): string | null {
    const sk = u.def.skill;
    if (!sk) return `${u.def.name} has no pilot skill.`;
    if (u.cd > 0) return `${sk.name} is ready again in ${u.cd} ${u.cd === 1 ? 'turn' : 'turns'}.`;
    if (isJammed(u)) return `${u.def.name} is jammed and cannot use ${sk.name}.`;
    const e = sk.effect;
    if (sk.target === 'enemy' || sk.target === 'ally') {
      if (t?.uid === undefined) return sk.target === 'enemy' ? 'Pick an enemy.' : 'Pick one of your units.';
      const tu = this.findUnit(t.uid);
      if (!tu) return 'That unit is not on the board.';
      if ((sk.target === 'enemy') === (tu.side === u.side)) return sk.target === 'enemy' ? 'Pick an enemy.' : 'Pick one of your units.';
    } else if (sk.target === 'slot') {
      if (t?.lane === undefined || t.slot === undefined) return 'Pick a slot.';
      const why = this.moveWhyNot(u, t.lane, t.slot);
      if (why) return why;
    }
    const foes = this.allUnits(other(u.side));
    if (e.droneStrike && !this.allUnits(u.side).some(isDrone)) return `${u.def.name} has no Drones to call.`;
    if (e.droneStrike && foes.length === 0) return 'There is nothing to hit.';
    if (e.launch && this.allUnits(u.side).filter(isDrone).length >= MAX_DRONES) return `${MAX_DRONES} Drones are already out.`;
    if (e.vent && u.heat < 1) return `${u.def.name} has no Heat to vent.`;
    if ((e.vent || e.strike || e.sweepDamage) && foes.length === 0) return 'There is nothing to hit.';
    return null;
  }

  private runSkill(u: Unit, t: Target): void {
    const sk = u.def.skill!;
    const e = sk.effect;
    const subject = sk.target === 'enemy' || sk.target === 'ally' ? this.findUnit(t.uid!)! : u;
    u.cd = sk.cooldown;
    this.emit('skill', `${u.def.pilot ?? u.def.name} uses ${sk.name}.`, [u.uid], sk.name);
    if (e.reseat && t.lane !== undefined && t.slot !== undefined && this.shift(u, t.lane, t.slot)) {
      u.timer = Math.max(1, u.timer - e.reseat);
      this.emit('status', `${u.def.name} changes seats.`, [u.uid], `CYCLE -${e.reseat}`);
    }
    if (e.guard) {
      subject.shield = Math.max(subject.shield, e.guard);
      this.emit('status', `${subject.def.name} digs in.`, [subject.uid], `PLATING ${e.guard}`);
    }
    if (e.aim) {
      u.aim = true;
      this.emit('status', `${u.def.name} lines up a shot.`, [u.uid], 'CALLED SHOT');
    }
    if (e.droneStrike) {
      for (const d of this.allUnits(u.side).filter(isDrone)) if (this.alive(d) && this.state.result === 'ongoing') this.attack(d);
    }
    if (e.strike && this.alive(u) && this.state.result === 'ongoing') this.attack(u);
    if (e.launch) {
      const lane = this.state.lanes[u.side].findIndex((row) => row.some((x) => x.uid === u.uid));
      this.spawn(DRONE, u.side, Math.max(0, lane));
    }
    if (e.repairAllies) for (const a of this.allUnits(u.side)) this.repair(a, e.repairAllies);
    if (e.sweepDamage) {
      for (const f of this.state.lanes[other(u.side)].map((row) => row[0]).filter((x): x is Unit => x !== undefined)) {
        this.withSource(u, () => this.hit(f, e.sweepDamage!));
      }
    }
    if (e.vent) {
      const vent = u.heat;
      u.heat = 0;
      this.emit('heat', `${u.def.name} vents ${vent} Heat forward.`, [u.uid], 'VENT');
      const lane = this.state.lanes[u.side].findIndex((row) => row.some((x) => x.uid === u.uid));
      const foes = this.state.lanes[other(u.side)];
      const row = foes[lane].length > 0 ? foes[lane] : foes[1 - lane];
      if (row[0]) this.withSource(u, () => this.hit(row[0], vent));
    }
    const plain: Effect = { ...e };
    if (u.side !== 'player') delete plain.gainScrap;
    if (this.alive(subject)) this.applyEffect(plain, subject);
  }

  /** The enemy side uses a ready skill at the start of its unit's action when it has something worth doing. */
  private autoSkill(u: Unit): void {
    const sk = u.def.skill;
    if (!sk || u.cd > 0) return;
    const e = sk.effect;
    let target: Target = {};
    if (sk.target === 'enemy') {
      const t = this.pickTargets(u)[0];
      if (!t) return;
      target = { uid: t.uid };
    } else if (sk.target === 'ally') {
      const mine = this.allUnits(u.side);
      const hurt = [...mine].sort((a, b) => a.hull / unitMaxHull(a, null) - b.hull / unitMaxHull(b, null))[0];
      const t = e.repair && hurt.hull < unitMaxHull(hurt, null) ? hurt : e.repair ? undefined : u;
      if (!t) return;
      target = { uid: t.uid };
    } else if (sk.target === 'slot') {
      const lane = this.state.lanes[u.side].findIndex((row) => row.some((x) => x.uid === u.uid));
      target = { lane: 1 - lane, slot: 0 };
    } else {
      const hurtAllies = this.allUnits(u.side).some((a) => a.hull < unitMaxHull(a, null));
      const worth = e.guard || e.aim || e.droneStrike || e.strike || e.launch || e.vent || e.sweepDamage || (e.repair && u.hull < unitMaxHull(u, null)) || (e.repairAllies && hurtAllies) || (e.overclock && u.timer > 1) || (e.coolant && u.heat > 0);
      if (!worth) return;
    }
    if (this.skillWhyNot(u, target) !== null) return;
    this.runSkill(u, target);
  }

  // ---- internals ----

  private rand(): number {
    return nextRand(this.state);
  }

  /** `half` is a tethered unit getting back up; `hull` is the Hull a mech carried into the fight. */
  private makeUnit(def: UnitDef, side: Side, o: { half?: boolean; hull?: number; wrecked?: boolean } = {}): Unit {
    const unit: Unit = { uid: this.state.nextUid++, def, side, hull: def.hull, timer: def.cycle, heat: 0, lockOn: false, corrode: 0, bonusPower: 0, cd: 0, shield: 0, aim: false, rigs: [], stance: null };
    if (o.wrecked) unit.wrecked = true;
    const max = unitMaxHull(unit, this.state.hymn);
    unit.hull = o.half ? Math.ceil(max / 2) : Math.max(1, Math.min(max, o.hull ?? max));
    return unit;
  }

  private emit(kind: BattleEvent['kind'], text: string, uids: number[], float?: string): void {
    if (this.quiet) return;
    this.events.push({ kind, text, uids, float, snapshot: structuredClone(this.state.lanes), hymn: structuredClone(this.state.hymn) });
  }

  private alive(unit: Unit): boolean {
    return unit.hull > 0 && this.findUnit(unit.uid) !== undefined;
  }

  private withSource<T>(src: Unit, fn: () => T): T {
    const prev = this.source;
    this.source = src;
    try {
      return fn();
    } finally {
      this.source = prev;
    }
  }

  private maxHull(u: Unit): number {
    return unitMaxHull(u, this.state.hymn);
  }

  private draw(): void {
    const s = this.state;
    while (s.hand.length < HAND_SIZE) {
      if (s.deck.length === 0) {
        if (s.discard.length === 0) return;
        s.deck = s.discard;
        s.discard = [];
        shuffle(s.deck, () => this.rand());
      }
      s.hand.push(s.deck.pop()!);
    }
  }

  /** Starts a Hymn, replacing the one being sung. */
  private sing(card: Extract<CardDef, { kind: 'hymn' }>): void {
    const s = this.state;
    const before = s.hymn?.card.hymn.droneHull ?? 0;
    s.hymn = { card, left: card.turns };
    this.emit('status', `${card.name} is sung.`, [], card.name);
    const gain = (card.hymn.droneHull ?? 0) - before;
    for (const d of this.allUnits('player').filter(isDrone)) {
      if (gain > 0) d.hull += gain;
    }
    this.clampHulls();
  }

  private clampHulls(): void {
    for (const u of this.allUnits()) u.hull = Math.min(u.hull, this.maxHull(u));
  }

  private applyEffect(e: Effect, unit: Unit): void {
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
      const count = Math.min(hand.filter((c) => c.id === SCRAP.id).length, e.scrapMax ?? Infinity);
      let left = count;
      this.state.hand = hand.filter((c) => c.id !== SCRAP.id || left-- <= 0);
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
    unit.hull = Math.min(this.maxHull(unit), unit.hull + amount);
    if (unit.hull > before) this.emit('status', `${unit.def.name} is repaired.`, [unit.uid], `+${unit.hull - before}`);
  }

  /** Adds a unit to a lane on its side, at a slot or at the back. Returns false if the side is full. */
  private spawn(def: UnitDef, side: Side, lane: number, slot?: number, injured = false): boolean {
    const rows = this.state.lanes[side];
    const pick = rows[lane].length < SLOTS ? lane : 1 - lane;
    if (rows[pick].length >= SLOTS) return false;
    const unit = this.makeUnit(def, side, { half: injured });
    rows[pick].splice(pick === lane && slot !== undefined ? slot : rows[pick].length, 0, unit);
    this.emit('deploy', injured ? `${def.name} is back on its feet.` : `${def.name} launches.`, [unit.uid], injured ? 'REVIVED' : undefined);
    return true;
  }

  /** A tethered unit that fell this turn returns at half Hull if a partner is still standing. */
  private reviveTethered(): void {
    const fallen = this.state.fallen;
    this.state.fallen = [];
    for (const f of fallen) {
      const partner = this.allUnits(f.side).some((u) => u.def.keywords?.tether === f.def.keywords?.tether);
      if (partner) this.spawn(f.def, f.side, f.lane, undefined, true);
    }
  }

  /** A direct hit: Lock-on doubles it, Stance can add to it, and Plating can ignore it. */
  private hit(target: Unit, amount: number, platingApplies = true): void {
    if (!this.alive(target)) return;
    let dmg = amount;
    if (target.lockOn) {
      dmg *= 2;
      target.lockOn = false;
    }
    dmg += target.stance?.stance.takes ?? 0;
    this.damage(target, dmg, platingApplies);
    if (target.def.keywords?.furnace && this.alive(target)) this.addHeat(target, 1);
  }

  private damage(target: Unit, amount: number, platingApplies: boolean): void {
    if (!this.alive(target) || amount <= 0) return;
    const kw = target.def.keywords ?? {};
    const guard = kw.choirShield ? this.allUnits(target.side).find(isDrone) : undefined;
    if (guard) {
      this.emit('blocked', `A drone takes the hit for ${target.def.name}.`, [target.uid], 'SHIELDED');
      this.damage(guard, amount, platingApplies);
      return;
    }
    const plating = unitKeywords(target).plating ?? 0;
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
      unit.hull = Math.ceil(this.maxHull(unit) / 2);
      this.emit('status', `${unit.def.name} gets a second wind.`, [unit.uid], 'SECOND WIND');
      return;
    }
    this.emit('destroyed', `${unit.def.name} is destroyed.`, [unit.uid], 'DOWN');
    const rows = this.state.lanes[unit.side];
    const lane = rows.findIndex((row) => row.some((u) => u.uid === unit.uid));
    const slot = rows[lane].findIndex((u) => u.uid === unit.uid);
    rows[lane].splice(slot, 1);
    // Rigs go to the discard pile; a Stance was already there.
    if (unit.rigs.length > 0) this.state.discard.push(...unit.rigs);
    if (unit.def.ace) {
      this.state.result = 'lost';
      return;
    }
    if (unit.side === 'player' && unit.def.id !== DRONE.id) {
      this.state.lostWingmates.push(unit.def.id);
      const at = this.state.fielded.findIndex((c) => c.unit.id === unit.def.id);
      if (at >= 0) this.state.fielded.splice(at, 1);
    }
    if (kw.tether) this.state.fallen.push({ def: unit.def, side: unit.side, lane });

    if (kw.split) {
      const { split: _split, ...rest } = kw;
      // The halves are not seated pilots: they have no bonus and no skill of their own.
      const { skill: _skill, bonus: _bonus, ...frame } = unit.def;
      const half = (name: string): UnitDef => ({ ...frame, id: `${unit.def.id}-${name.toLowerCase()}`, name, hull: Math.ceil(unit.def.hull / 2), keywords: rest });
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
    const requiem = this.state.hymn?.card.hymn.requiem ?? 0;
    const killer = this.source;
    if (unit.side === 'player' && requiem > 0 && killer && killer.side === 'enemy' && this.alive(killer)) {
      this.emit('info', `Requiem: ${killer.def.name} pays for it.`, [killer.uid]);
      this.damage(killer, requiem, true);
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
    if (unit.stance?.stance.cold) return;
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
    this.withSource(unit, () => {
      for (const n of hitList) this.damage(n, vent, true);
    });
  }

  private pickTargets(unit: Unit): Unit[] {
    const mine = this.state.lanes[unit.side];
    const foes = this.state.lanes[other(unit.side)];
    const lane = mine.findIndex((row) => row.some((u) => u.uid === unit.uid));
    const kw = unitKeywords(unit);
    if (kw.sweep) return foes.map((row) => row[0]).filter((u): u is Unit => u !== undefined);
    const row = foes[lane].length > 0 ? foes[lane] : foes[1 - lane];
    if (row.length === 0) return [];
    if (kw.barrage) return [...row];
    if (kw.snipe) return [row[row.length - 1]];
    return [row[0]];
  }

  private act(unit: Unit): void {
    const kw = unitKeywords(unit);
    unit.timer = unit.def.cycle;
    unit.shield = 0;
    if (unit.side === 'enemy') this.autoSkill(unit);
    if (!this.alive(unit) || this.state.result !== 'ongoing') return;
    const acting = unitKeywords(unit);
    let made = 0;
    for (let n = 0; n < (acting.multi ?? 1); n++) {
      if (!this.alive(unit) || this.state.result !== 'ongoing') break;
      if (this.attack(unit)) made++;
    }
    if (!this.alive(unit) || this.state.result !== 'ongoing') return;
    const attacked = made > 0;

    if (attacked && unit.side === 'player') {
      if (kw.scrapper) this.gainScrap(kw.scrapper);
      for (const r of unit.rigs) {
        if (r.rig.scrapOnAttack && this.state.hand.filter((c) => c.id === SCRAP.id).length < FEEDER_LIMIT) this.gainScrap(1);
      }
    }
    if (attacked && unit.rigs.some((r) => r.rig.pullOnAttack)) this.pullRear(unit);
    if (kw.mender) {
      for (const ally of this.allUnits(unit.side)) if (ally.uid !== unit.uid) this.repair(ally, kw.mender);
    }
    if (kw.hangar) {
      const lane = this.state.lanes[unit.side].findIndex((row) => row.some((u) => u.uid === unit.uid));
      const drones = this.allUnits(unit.side).filter(isDrone).length;
      if (drones < MAX_DRONES) this.spawn(DRONE, unit.side, lane);
    }
    const heat = attacked ? Math.max(0, unit.def.heatPerAttack) + (unit.stance?.stance.heat ?? 0) * made : 0;
    if (heat > 0) this.addHeat(unit, heat);
  }

  /** Tow Winch: the rearmost enemy in the unit's lane is pulled to the front. */
  private pullRear(unit: Unit): void {
    const lane = this.state.lanes[unit.side].findIndex((row) => row.some((u) => u.uid === unit.uid));
    const foes = this.state.lanes[other(unit.side)];
    const row = foes[lane].length > 0 ? foes[lane] : foes[1 - lane];
    if (row.length < 2) return;
    const rear = row.pop()!;
    row.unshift(rear);
    this.emit('status', `${rear.def.name} is dragged to the front.`, [rear.uid], 'PULLED');
  }

  /** One attack. Returns false if there was nothing to hit. */
  private attack(unit: Unit): boolean {
    const targets = this.pickTargets(unit);
    if (targets.length === 0) return false;
    const lanes = this.state.lanes;
    const dmg = unitPower(unit, lanes, this.state.hymn);
    const aimed = unit.aim;
    unit.aim = false;
    this.emit('attack', `${unit.def.name} attacks for ${dmg}.`, [unit.uid]);
    this.withSource(unit, () => {
      for (const t of targets) {
        if (!this.alive(t)) continue;
        const tkw = unitKeywords(t);
        const warded = t.timer > 2 && !aimed ? (tkw.ward ?? 0) : 0;
        const retaliate = aimed ? 0 : (tkw.retaliate ?? 0) + warded;
        const riposte = aimed ? 0 : (tkw.riposte ?? 0);
        const careless = dmg < unitPower(t, lanes, this.state.hymn);
        this.hit(t, dmg, !aimed);
        if (unit.stance?.stance.lockOnHit && this.alive(t)) t.lockOn = true;
        if (retaliate > 0 && this.alive(unit)) this.withSource(t, () => this.damage(unit, retaliate, false));
        if (riposte > 0 && careless && this.alive(t) && this.alive(unit)) {
          this.emit('info', `${t.def.name} ripostes.`, [t.uid], 'RIPOSTE');
          this.withSource(t, () => this.damage(unit, riposte, false));
        }
      }
    });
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
      this.state.fallen = [];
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

    const hush = s.hymn?.card.hymn.hush === true;
    // Enemies act first: a mech that is destroyed before its turn comes never gets it.
    for (const side of ['enemy', 'player'] as Side[]) {
      if (side === 'enemy' && hush) continue;
      for (const u of this.allUnits(side)) {
        if (s.result !== 'ongoing') return;
        if (!this.alive(u)) continue;
        u.timer = Math.max(0, u.timer - 1);
        if (u.timer === 0) this.act(u);
      }
    }
    if (s.result !== 'ongoing') return;
    this.reviveTethered();
    this.hymnTurn();
    if (s.result !== 'ongoing') return;

    if (s.waves.length > 0) {
      s.waveTimer -= 1;
      // A cleared field does not hurry the next wave (owner, 2026-12-24): the player keeps playing until its timer runs out, or calls it in.
      if (s.waveTimer <= 0) this.releaseWave();
    }
    this.placePending();
    if (this.checkWon()) return;

    for (const u of this.allUnits()) u.cd = Math.max(0, u.cd - 1);
    s.resupply = Math.min(s.resupplyMax, s.resupply + 1);
    s.turn += 1;
  }

  /** The end-of-turn part of a Hymn, then one turn off its count. */
  private hymnTurn(): void {
    const s = this.state;
    const active = s.hymn;
    if (!active) return;
    const mend = active.card.hymn.mend ?? 0;
    if (mend > 0) for (const a of this.allUnits('player')) this.repair(a, mend);
    active.left -= 1;
    if (active.left <= 0) {
      s.hymn = null;
      this.emit('info', `${active.card.name} falls silent.`, []);
      this.clampHulls();
    }
  }
}

/** Throws if a saved fight is missing pieces the engine relies on. */
function checkState(s: BattleState): void {
  const bad = (why: string): never => {
    throw new Error(`The saved fight is damaged (${why}).`);
  };
  if (typeof s !== 'object' || s === null) return bad('not an object');
  for (const side of ['player', 'enemy'] as const) {
    const rows = s.lanes?.[side];
    if (!Array.isArray(rows) || rows.length !== LANES) bad(`${side} lanes`);
    for (const row of rows) {
      if (!Array.isArray(row) || row.length > SLOTS) bad(`${side} lane`);
      for (const u of row) {
        if (typeof u !== 'object' || u === null || !Array.isArray(u.rigs) || typeof u.cd !== 'number') bad(`${side} unit`);
      }
    }
  }
  for (const key of ['deck', 'hand', 'discard', 'pending', 'waves', 'fallen', 'lostWingmates', 'fielded'] as const) {
    if (!Array.isArray(s[key])) bad(key);
  }
  for (const key of ['resupply', 'resupplyMax', 'turn', 'waveTimer', 'rng', 'nextUid'] as const) {
    if (typeof s[key] !== 'number' || !Number.isFinite(s[key])) bad(key);
  }
  if (s.hymn === undefined || (s.hymn !== null && (typeof s.hymn !== 'object' || typeof s.hymn.left !== 'number'))) bad('hymn');
  if (!['ongoing', 'won', 'lost'].includes(s.result)) bad('result');
}
