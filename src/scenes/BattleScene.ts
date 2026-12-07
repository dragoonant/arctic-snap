import Phaser from 'phaser';
import { Battle, unitPower } from '../core/battle';
import { BattleEvent, BattleState, CardDef, LANES, Lanes, SLOTS, Side, Unit } from '../core/types';
import { Run } from '../core/run';
import { recordVictory } from '../core/watch';
import { WATCH_ZERO } from '../data/content';
import { autosave } from '../session';
import { clearRun, loadSave, storageProblem, storeSave } from '../storage';

const W = 1280;
const CARD_W = 128;
const CARD_H = 172;
const LANE_Y = [190, 378];
const SLOT_X: Record<Side, number[]> = {
  player: [530, 390, 250],
  enemy: [750, 890, 1030],
};
const FONT = 'Trebuchet MS, Verdana, sans-serif';
const STEP_MS = 330;

type Obj = Phaser.GameObjects.GameObject;

export class BattleScene extends Phaser.Scene {
  private run!: Run;
  private battle!: Battle;
  private title = '';
  private victory = 'FIELD CLEAR';
  private layer!: Phaser.GameObjects.Container;
  private fx!: Phaser.GameObjects.Container;
  private infoText!: Phaser.GameObjects.Text;
  private logText!: Phaser.GameObjects.Text;
  private selCard: number | null = null;
  private selUnit: number | null = null;
  private busy = false;
  private viewLanes!: Lanes;
  private pos = new Map<number, { x: number; y: number }>();

  constructor() {
    super('battle');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x151a21);
    this.layer = this.add.container(0, 0);
    this.fx = this.add.container(0, 0);
    this.logText = this.label(W / 2, 62, '', 16, '#c9d3dd').setOrigin(0.5);
    this.infoText = this.label(W / 2, 508, '', 15, '#f0d9a0').setOrigin(0.5);
    this.infoText.setWordWrapWidth(1180).setAlign('center');
    this.newBattle();
  }

  private newBattle(): void {
    this.run = this.registry.get('run') as Run;
    const stop = this.run.current();
    if (!stop || stop.kind !== 'fight') {
      this.scene.start('run');
      return;
    }
    this.title = stop.encounter.name;
    this.victory = stop.encounter.victory ?? 'FIELD CLEAR';
    const resumed = this.registry.get('resume') as BattleState | undefined;
    this.registry.remove('resume');
    this.battle = resumed ? Battle.fromState(resumed) : this.run.startBattle();
    if (!resumed) autosave(this.run, this.battle);
    if (import.meta.env.DEV) (window as unknown as { battle: Battle }).battle = this.battle;
    this.selCard = null;
    this.selUnit = null;
    this.busy = false;
    this.logText.setText(resumed ? `${this.title}, turn ${this.battle.state.turn}.` : (stop.encounter.intro ?? `${this.title}.`));
    this.setInfo();
    this.render();
  }

  // ---- drawing helpers ----

  private label(x: number, y: number, text: string, size: number, color = '#ffffff', bold = false) {
    return this.add.text(x, y, text, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color,
      fontStyle: bold ? 'bold' : 'normal',
    });
  }

  private put<T extends Obj>(obj: T): T {
    this.layer.add(obj);
    return obj;
  }

  private onClick(obj: Phaser.GameObjects.Shape, fn: () => void): void {
    obj.setInteractive({ useHandCursor: true });
    obj.on('pointerdown', () => {
      if (this.busy) return;
      this.time.delayedCall(0, fn);
    });
  }

  private setInfo(text?: string): void {
    this.infoText.setText(text ?? this.hint());
  }

  private hint(): string {
    const s = this.battle.state;
    if (s.result !== 'ongoing') return '';
    if (this.selCard !== null) {
      const card = s.hand[this.selCard];
      return card.kind === 'unit' ? 'Pick a slot in one of your lanes to deploy.' : 'Pick a highlighted unit.';
    }
    if (this.selUnit !== null) return 'Pick a slot or an ally to move there. Moving is free.';
    return 'Play one card per turn. Click your units to reposition them for free.';
  }

  private describe(u: Unit): string {
    const kw = u.def.keywords ?? {};
    const parts = [
      `${u.def.name}${u.def.pilot ? ` (${u.def.pilot})` : ''}`,
      `Hull ${u.hull}/${u.def.hull}`,
      `Power ${unitPower(u, this.viewLanes)}`,
      `acts in ${u.timer}`,
      `Heat ${u.heat}/${u.def.heatCap}`,
    ];
    if (kw.plating) parts.push(`Plating ${kw.plating}: ignores hits under ${kw.plating}`);
    if (kw.retaliate) parts.push(`Retaliate ${kw.retaliate}`);
    if (kw.snipe) parts.push('Snipe: hits the rear');
    if (kw.barrage) parts.push('Barrage: hits the whole lane');
    if (kw.sweep) parts.push('Sweep: hits both fronts');
    if (kw.riposte) parts.push(`Riposte ${kw.riposte}: attackers that hit for less than its Power take ${kw.riposte}`);
    if (kw.purge) parts.push('Purge: its overheat vents onto your whole squad');
    if (kw.grit) parts.push(`Grit ${kw.grit}: gains Power when it survives damage`);
    if (kw.scrapper) parts.push('Scrapper: makes Scrap when it attacks');
    if (kw.absorb) parts.push('Absorb: gains Power and repairs when one of your units falls');
    if (kw.secondWind) parts.push(u.spent ? 'Second Wind used' : 'Second Wind: returns at half Hull unless it has Heat');
    if (kw.hangar) parts.push('Hangar: launches a Drone when it acts (up to 2)');
    if (kw.harmony) parts.push(`Harmony ${kw.harmony}: +Power per Drone`);
    if (kw.mender) parts.push(`Mender ${kw.mender}: repairs allies when it acts`);
    if (kw.choirShield) parts.push('Choir Shield: a Drone takes its damage for it');
    if (kw.multi) parts.push(`Attacks ${kw.multi} times`);
    if (kw.split) parts.push('Split: breaks into two halves when destroyed');
    if (kw.ward) parts.push(`Ward ${kw.ward}: attackers take ${kw.ward}, except while its timer is 2 or less`);
    if (kw.tether) parts.push('Tether: its partner raises it at the end of the turn unless both fall together');
    if (kw.furnace) parts.push('Furnace: gains 1 Heat each time it is hit');
    if (u.lockOn) parts.push('Locked on: next hit doubled');
    if (u.corrode) parts.push(`Corrode ${u.corrode}`);
    if (u.def.mods?.length) parts.push(`Mods: ${u.def.mods.join(', ')}`);
    return parts.join('  |  ');
  }

  /** Chunky placeholder mech: big head, small body. */
  private drawMech(x: number, y: number, u: Unit): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    const s = u.def.boss ? 1.2 : 1;
    const c = u.def.color;
    const dark = Phaser.Display.Color.IntegerToColor(c).darken(35).color;
    g.fillStyle(dark);
    g.fillRoundedRect(x - 20 * s, y + 26 * s, 14 * s, 14 * s, 3);
    g.fillRoundedRect(x + 6 * s, y + 26 * s, 14 * s, 14 * s, 3);
    g.fillRoundedRect(x - 32 * s, y + 4 * s, 12 * s, 20 * s, 4);
    g.fillRoundedRect(x + 20 * s, y + 4 * s, 12 * s, 20 * s, 4);
    g.fillStyle(c);
    g.fillRoundedRect(x - 20 * s, y + 2 * s, 40 * s, 28 * s, 6);
    g.fillRoundedRect(x - 30 * s, y - 38 * s, 60 * s, 42 * s, 10);
    g.fillStyle(0x10141a);
    g.fillRoundedRect(x - 22 * s, y - 26 * s, 44 * s, 14 * s, 5);
    g.fillStyle(u.side === 'player' ? 0x7ff0ff : 0xff6b5a);
    g.fillRect(x - 14 * s, y - 22 * s, 9 * s, 6 * s);
    g.fillRect(x + 5 * s, y - 22 * s, 9 * s, 6 * s);
    if (u.def.ace || u.def.boss) {
      g.fillStyle(u.def.ace ? 0xffe27a : 0xb0b8c0);
      g.fillTriangle(x - 4 * s, y - 38 * s, x + 4 * s, y - 38 * s, x, y - 56 * s);
    }
    return g;
  }

  private drawUnit(u: Unit, x: number, y: number): void {
    const s = this.battle.state;
    this.pos.set(u.uid, { x, y });
    const card = s.hand[this.selCard ?? -1];
    const targetable = card !== undefined && card.kind === 'ordnance' && this.battle.canTarget(card, u);
    const deployHere = card !== undefined && card.kind === 'unit' && u.side === 'player';
    const movable = this.selCard === null && u.side === 'player';
    const selected = this.selUnit === u.uid;

    const bg = this.put(this.add.rectangle(x, y, CARD_W, CARD_H, u.side === 'player' ? 0x223342 : 0x3a2428));
    const stroke = selected ? 0xffe27a : targetable || deployHere ? 0x7ff0ff : u.def.boss ? 0xb0b8c0 : 0x0c0f13;
    bg.setStrokeStyle(selected || targetable || deployHere ? 4 : 2, stroke);
    this.put(this.drawMech(x, y - 8, u));
    this.put(this.label(x, y - CARD_H / 2 + 6, u.def.name, 13, '#ffffff', true).setOrigin(0.5, 0));

    // Cycle timer
    this.put(this.add.circle(x + CARD_W / 2 - 18, y - CARD_H / 2 + 40, 15, u.timer <= 1 ? 0xffb02e : 0x39485a));
    this.put(this.label(x + CARD_W / 2 - 18, y - CARD_H / 2 + 40, `${u.timer}`, 17, '#ffffff', true).setOrigin(0.5));

    // Heat pips
    const pipW = 10;
    const startX = x - ((u.def.heatCap - 1) * (pipW + 3)) / 2;
    for (let i = 0; i < u.def.heatCap; i++) {
      this.put(this.add.rectangle(startX + i * (pipW + 3), y + 44, pipW, 7, i < u.heat ? 0xff7a1a : 0x11161c));
    }

    // Hull and power
    this.put(this.label(x - CARD_W / 2 + 8, y + CARD_H / 2 - 26, `♥ ${u.hull}`, 17, '#ff8f8f', true));
    const pow = unitPower(u, this.viewLanes);
    this.put(this.label(x + CARD_W / 2 - 8, y + CARD_H / 2 - 26, `⚔ ${pow}`, 17, pow > u.def.power ? '#ffb36b' : '#9fd4ff', true).setOrigin(1, 0));

    // Keywords and statuses
    const kw = u.def.keywords ?? {};
    const tags: string[] = [];
    if (kw.plating) tags.push(`PLATE ${kw.plating}`);
    if (kw.retaliate) tags.push(`RETAL ${kw.retaliate}`);
    if (kw.snipe) tags.push('SNIPE');
    if (kw.barrage) tags.push('BARRAGE');
    if (kw.sweep) tags.push('SWEEP');
    if (kw.riposte) tags.push(`RIPOSTE ${kw.riposte}`);
    if (kw.purge) tags.push('PURGE');
    if (kw.grit) tags.push(`GRIT ${kw.grit}`);
    if (kw.scrapper) tags.push('SCRAPPER');
    if (kw.absorb) tags.push('ABSORB');
    if (kw.secondWind) tags.push(u.spent ? 'WINDED' : '2ND WIND');
    if (kw.hangar) tags.push('HANGAR');
    if (kw.harmony) tags.push(`HARMONY ${kw.harmony}`);
    if (kw.mender) tags.push(`MENDER ${kw.mender}`);
    if (kw.choirShield) tags.push('SHIELD');
    if (kw.multi) tags.push(`x${kw.multi}`);
    if (kw.split) tags.push('SPLIT');
    if (kw.ward) tags.push(u.timer > 2 ? `WARD ${kw.ward}` : 'WARD DOWN');
    if (kw.tether) tags.push('TETHER');
    if (kw.furnace) tags.push('FURNACE');
    if (u.lockOn) tags.push('LOCKED');
    if (u.corrode) tags.push(`CORR ${u.corrode}`);
    if (tags.length) {
      this.put(this.label(x - CARD_W / 2 + 6, y - CARD_H / 2 + 26, tags.join('\n'), 10, '#f0d9a0', true));
    }

    bg.setInteractive({ useHandCursor: targetable || deployHere || movable });
    bg.on('pointerover', () => this.setInfo(this.describe(u)));
    bg.on('pointerout', () => this.setInfo());
    bg.on('pointerdown', () => {
      if (this.busy) return;
      this.time.delayedCall(0, () => this.clickUnit(u.uid));
    });
  }

  private render(lanes: Lanes = this.battle.state.lanes): void {
    const s = this.battle.state;
    this.viewLanes = lanes;
    this.layer.removeAll(true);
    this.pos.clear();

    const wavesLeft = s.waves.length;
    const waveText = wavesLeft > 0 ? `Next wave in ${Math.max(1, s.waveTimer)}  (${wavesLeft} left)` : 'Final wave';
    this.put(this.label(24, 16, 'THE LONG WATCH', 20, '#ffe27a', true));
    this.put(this.label(W / 2, 28, `Turn ${s.turn}   |   ${waveText}`, 18, '#ffffff', true).setOrigin(0.5));
    this.put(this.label(W - 24, 16, this.title, 16, '#9fb0c0').setOrigin(1, 0));
    const trouble = storageProblem();
    if (trouble) this.put(this.label(W / 2, 80, trouble, 14, '#ff8f8f', true).setOrigin(0.5));

    const card = s.hand[this.selCard ?? -1];
    const wantsSlot = (card !== undefined && card.kind === 'unit') || this.selUnit !== null;

    for (const side of ['player', 'enemy'] as Side[]) {
      for (let lane = 0; lane < LANES; lane++) {
        for (let slot = 0; slot < SLOTS; slot++) {
          const x = SLOT_X[side][slot];
          const y = LANE_Y[lane];
          const u = lanes[side][lane][slot];
          if (u) {
            this.drawUnit(u, x, y);
            continue;
          }
          const open = side === 'player' && wantsSlot;
          const r = this.put(this.add.rectangle(x, y, CARD_W, CARD_H, 0x1b222b, open ? 0.9 : 0.45));
          r.setStrokeStyle(open ? 3 : 1, open ? 0x7ff0ff : 0x2c3743);
          if (open) this.onClick(r, () => this.clickSlot(lane, slot));
        }
      }
    }
    this.put(this.label(W / 2, LANE_Y[0], 'VS', 22, '#3d4b5a', true).setOrigin(0.5));
    this.put(this.label(W / 2, LANE_Y[1], 'VS', 22, '#3d4b5a', true).setOrigin(0.5));

    this.drawHand();
    this.drawButtons();
    if (s.result !== 'ongoing' && !this.busy) this.drawResult();
  }

  private drawHand(): void {
    const s = this.battle.state;
    const w = s.hand.length > 5 ? 108 : 152;
    const h = 150;
    const gap = s.hand.length > 5 ? 6 : 12;
    const total = s.hand.length * w + (s.hand.length - 1) * gap;
    const x0 = 80 + (900 - total) / 2 + w / 2;
    s.hand.forEach((card, i) => {
      const x = x0 + i * (w + gap);
      const selected = this.selCard === i;
      const y = selected ? 612 : 626;
      const r = this.put(this.add.rectangle(x, y, w, h, card.kind === 'unit' ? 0x2a4152 : 0x3b3550));
      r.setStrokeStyle(selected ? 4 : 2, selected ? 0xffe27a : 0x0c0f13);
      this.put(this.label(x, y - h / 2 + 8, card.name, w < 150 ? 12 : 15, '#ffffff', true).setOrigin(0.5, 0));
      this.put(this.label(x, y - h / 2 + 30, card.kind === 'unit' ? 'WINGMATE' : card.free ? 'ORDNANCE · FREE' : 'ORDNANCE', 10, '#9fb0c0', true).setOrigin(0.5, 0));
      const body = this.put(this.label(x, y - h / 2 + 50, this.cardText(card), w < 150 ? 10 : 12, '#dfe6ee').setOrigin(0.5, 0));
      body.setWordWrapWidth(w - 16).setAlign('center');
      this.onClick(r, () => this.clickCard(i));
    });
    this.put(this.label(24, 548, `Deck ${s.deck.length}`, 14, '#9fb0c0'));
    this.put(this.label(24, 570, `Discard ${s.discard.length}`, 14, '#9fb0c0'));
  }

  private cardText(card: CardDef): string {
    if (card.kind === 'ordnance') return card.text;
    const u = card.unit;
    const hull = card.injured ? `${Math.ceil(u.hull / 2)} (injured)` : `${u.hull}`;
    return `♥ ${hull}  ⚔ ${u.power}  ⏱ ${u.cycle}\n${card.text}`;
  }

  private drawButtons(): void {
    const s = this.battle.state;
    const charged = s.resupply >= s.resupplyMax;
    const rb = this.put(this.add.rectangle(1130, 592, 220, 56, charged ? 0x2f6b4a : 0x39485a));
    rb.setStrokeStyle(2, 0x0c0f13);
    const rt = charged ? 'Resupply (free)' : `Resupply ${s.resupply}/${s.resupplyMax} (ends turn)`;
    this.put(this.label(1130, 592, rt, 15, '#ffffff', true).setOrigin(0.5));
    this.onClick(rb, () => this.act(() => this.battle.resupply()));

    const pb = this.put(this.add.rectangle(1130, 662, 220, 56, 0x39485a));
    pb.setStrokeStyle(2, 0x0c0f13);
    this.put(this.label(1130, 662, 'Hold (end turn)', 15, '#ffffff', true).setOrigin(0.5));
    this.onClick(pb, () => this.act(() => this.battle.pass()));
  }

  private drawResult(): void {
    const won = this.battle.state.result === 'won';
    const shade = this.put(this.add.rectangle(W / 2, 284, W, 420, 0x000000, 0.72));
    const head = won ? this.victory : 'ACE DOWN';
    this.put(this.label(W / 2, 250, head, 54, won ? '#ffe27a' : '#ff6b5a', true).setOrigin(0.5));
    const lost = this.battle.lostWingmates.length;
    const sub = !won
      ? `${this.run.ace.name} falls.`
      : lost > 0
        ? `${lost} wingmate${lost > 1 ? 's' : ''} ejected and will be injured next fight.`
        : 'Everyone made it through.';
    this.put(this.label(W / 2, 312, `${sub}  Click to continue.`, 20, '#ffffff').setOrigin(0.5));
    this.onClick(shade, () => {
      this.run.finishBattle(this.battle);
      if (this.run.status === 'won') {
        const { save, relieved } = recordVictory(loadSave(), this.run, WATCH_ZERO);
        storeSave(save);
        this.registry.set('relieved', relieved);
      }
      if (this.run.status === 'active') autosave(this.run, null);
      else clearRun();
      this.scene.start('run');
    });
  }

  // ---- input ----

  private clickCard(i: number): void {
    if (this.battle.state.result !== 'ongoing') return;
    this.selUnit = null;
    this.selCard = this.selCard === i ? null : i;
    this.setInfo();
    this.render();
  }

  private clickUnit(uid: number): void {
    const s = this.battle.state;
    if (s.result !== 'ongoing') return;
    const unit = this.battle.findUnit(uid);
    if (!unit) return;

    if (this.selCard !== null) {
      const index = this.selCard;
      const card = s.hand[index];
      if (card.kind === 'ordnance') {
        if (this.battle.canTarget(card, unit)) this.act(() => this.battle.playCard(index, { uid }));
        return;
      }
      if (unit.side !== 'player') return;
      const where = this.locate(uid);
      if (where) this.act(() => this.battle.playCard(index, where));
      return;
    }

    if (unit.side !== 'player') return;
    if (this.selUnit === null) {
      this.selUnit = uid;
    } else if (this.selUnit === uid) {
      this.selUnit = null;
    } else {
      const where = this.locate(uid);
      if (where && this.battle.moveUnit(this.selUnit, where.lane, where.slot)) autosave(this.run, this.battle);
      this.selUnit = null;
    }
    this.setInfo();
    this.render();
  }

  private clickSlot(lane: number, slot: number): void {
    if (this.selCard !== null) {
      const index = this.selCard;
      this.act(() => this.battle.playCard(index, { lane, slot }));
      return;
    }
    if (this.selUnit !== null) {
      if (this.battle.moveUnit(this.selUnit, lane, slot)) autosave(this.run, this.battle);
      this.selUnit = null;
      this.setInfo();
      this.render();
    }
  }

  private locate(uid: number): { lane: number; slot: number } | null {
    const rows = this.battle.state.lanes.player;
    for (let lane = 0; lane < rows.length; lane++) {
      const slot = rows[lane].findIndex((u) => u.uid === uid);
      if (slot >= 0) return { lane, slot };
    }
    return null;
  }

  // ---- playback ----

  private act(fn: () => boolean): void {
    if (this.busy) return;
    if (!fn()) return;
    autosave(this.run, this.battle);
    this.selCard = null;
    this.selUnit = null;
    this.playback(this.battle.takeEvents());
  }

  private playback(events: BattleEvent[]): void {
    this.busy = true;
    const next = () => {
      const ev = events.shift();
      if (!ev) {
        this.busy = false;
        this.setInfo();
        this.render();
        return;
      }
      this.render(ev.snapshot);
      this.logText.setText(ev.text);
      this.showEvent(ev);
      this.time.delayedCall(ev.uids.length > 0 ? STEP_MS : 140, next);
    };
    next();
  }

  private showEvent(ev: BattleEvent): void {
    for (const uid of ev.uids) {
      const p = this.pos.get(uid);
      if (!p) continue;
      if (ev.kind === 'attack') {
        const ring = this.add.rectangle(p.x, p.y, CARD_W + 8, CARD_H + 8).setStrokeStyle(5, 0xffffff);
        this.fx.add(ring);
        this.tweens.add({ targets: ring, alpha: 0, scale: 1.12, duration: STEP_MS, onComplete: () => ring.destroy() });
      }
      if (!ev.float) continue;
      const colors: Partial<Record<BattleEvent['kind'], string>> = {
        damage: '#ff5a4a',
        destroyed: '#ff5a4a',
        blocked: '#b0b8c0',
        heat: '#ffa03a',
        overheat: '#ff7a1a',
        status: '#7ff0ff',
      };
      const t = this.label(p.x, p.y - 20, ev.float, 26, colors[ev.kind] ?? '#ffffff', true).setOrigin(0.5);
      t.setStroke('#000000', 5);
      this.fx.add(t);
      this.tweens.add({ targets: t, y: p.y - 70, alpha: 0, duration: STEP_MS * 2.2, onComplete: () => t.destroy() });
    }
  }
}
