import Phaser from 'phaser';
import { Mod, NodeKind, Offer, Run, Stop } from '../core/run';
import { CardDef, UnitDef } from '../core/types';
import { holderName, perkHull } from '../core/watch';
import { PILOTS, PilotInfo, WATCH_ZERO } from '../data/content';
import { autosave, newRun, openSave, readSave } from '../session';
import { clearRun, loadSave, storageProblem } from '../storage';

const W = 1280;
const FONT = 'Trebuchet MS, Verdana, sans-serif';

type Mode =
  | { type: 'map' }
  | { type: 'offer'; kind: NodeKind; offers: Offer[] }
  | { type: 'mod'; mod: Mod }
  | { type: 'scrap' };

const NODE_INFO: Record<NodeKind, { name: string; text: string; color: number }> = {
  holdfast: { name: 'Holdfast', text: 'A patched-up settlement. Recruit one of three wingmates.', color: 0x2f6b4a },
  salvage: { name: 'Salvage', text: 'A wreck worth picking over. Take a mod or a piece of ordnance.', color: 0x6b5a2f },
  workshop: { name: 'Workshop', text: 'A quiet bay and a cutting torch. Scrap one card from your deck.', color: 0x4a4a6b },
};

export class RunScene extends Phaser.Scene {
  private run?: Run;
  private layer!: Phaser.GameObjects.Container;
  private infoText!: Phaser.GameObjects.Text;
  private mode: Mode = { type: 'map' };
  /** A pilot waiting on "This replaces your saved climb". */
  private confirming?: PilotInfo;

  constructor() {
    super('run');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x151a21);
    this.run = this.registry.get('run') as Run | undefined;
    if (import.meta.env.DEV) (window as unknown as { run?: Run }).run = this.run;
    this.mode = { type: 'map' };
    this.confirming = undefined;
    this.layer = this.add.container(0, 0);
    this.infoText = this.label(W / 2, 462, '', 15, '#f0d9a0').setOrigin(0.5);
    this.render();
  }

  // ---- helpers ----

  private label(x: number, y: number, text: string, size: number, color = '#ffffff', bold = false) {
    return this.add.text(x, y, text, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color,
      fontStyle: bold ? 'bold' : 'normal',
    });
  }

  private put<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.layer.add(obj);
    return obj;
  }

  private onClick(obj: Phaser.GameObjects.Shape, fn: () => void): void {
    obj.setInteractive({ useHandCursor: true });
    obj.on('pointerdown', () => this.time.delayedCall(0, fn));
  }

  private button(x: number, y: number, w: number, text: string, color: number, fn: () => void): void {
    const r = this.put(this.add.rectangle(x, y, w, 52, color));
    r.setStrokeStyle(2, 0x0c0f13);
    this.put(this.label(x, y, text, 17, '#ffffff', true).setOrigin(0.5));
    this.onClick(r, fn);
  }

  /** A large clickable panel with a title and wrapped body text. */
  private panel(x: number, title: string, tag: string, body: string, color: number, fn: () => void): void {
    const y = 300;
    const w = 300;
    const h = 200;
    const r = this.put(this.add.rectangle(x, y, w, h, color));
    r.setStrokeStyle(3, 0x0c0f13);
    r.on('pointerover', () => r.setStrokeStyle(4, 0xffe27a));
    r.on('pointerout', () => r.setStrokeStyle(3, 0x0c0f13));
    this.put(this.label(x, y - h / 2 + 14, tag, 12, '#c9d3dd', true).setOrigin(0.5, 0));
    this.put(this.label(x, y - h / 2 + 34, title, 24, '#ffffff', true).setOrigin(0.5, 0));
    const t = this.put(this.label(x, y - h / 2 + 76, body, 15, '#e6ecf2').setOrigin(0.5, 0));
    t.setWordWrapWidth(w - 32).setAlign('center');
    this.onClick(r, fn);
  }

  private unitLine(u: UnitDef): string {
    const kw = u.keywords ?? {};
    const tags = [
      kw.plating ? `Plating ${kw.plating}` : '',
      kw.retaliate ? `Retaliate ${kw.retaliate}` : '',
      kw.snipe ? 'Snipe' : '',
      kw.barrage ? 'Barrage' : '',
      kw.sweep ? 'Sweep' : '',
      kw.riposte ? `Riposte ${kw.riposte}` : '',
      kw.purge ? 'Purge' : '',
      kw.grit ? `Grit ${kw.grit}` : '',
      kw.scrapper ? 'Scrapper' : '',
      kw.hangar ? 'Hangar' : '',
      kw.harmony ? `Harmony ${kw.harmony}` : '',
      kw.mender ? `Mender ${kw.mender}` : '',
      kw.multi ? `Attacks x${kw.multi}` : '',
    ].filter(Boolean);
    return `♥ ${u.hull}  ⚔ ${u.power}  ⏱ ${u.cycle}  Heat cap ${u.heatCap}${tags.length ? `\n${tags.join(', ')}` : ''}`;
  }

  // ---- rendering ----

  private render(): void {
    this.layer.removeAll(true);
    this.infoText.setText('');
    this.put(this.label(24, 16, 'THE LONG WATCH', 20, '#ffe27a', true));
    const trouble = storageProblem();
    if (trouble) this.put(this.label(W / 2, 54, trouble, 14, '#ff8f8f', true).setOrigin(0.5));
    if (!this.run) return this.drawPilots();
    this.put(this.label(W - 24, 16, `${this.registry.get('house') ?? ''}`, 16, '#9fb0c0').setOrigin(1, 0));
    const stop = this.run.current();
    const bands = [...new Set(this.run.stops.map((s) => s.band ?? ''))];
    const band = (stop ?? this.run.stops[Math.min(this.run.index, this.run.stops.length - 1)]).band ?? '';
    this.put(this.label(W / 2, 28, `${band}  (${bands.indexOf(band) + 1} of ${bands.length})`, 20, '#ffffff', true).setOrigin(0.5));
    this.drawTrack(this.run);
    this.drawSquad(this.run);

    if (this.run.status !== 'active') return this.drawEnd(this.run);
    if (this.mode.type === 'offer') return this.drawOffers(this.mode.kind, this.mode.offers);
    if (this.mode.type === 'mod') return this.drawPrompt(`Choose a mech below for ${this.mode.mod.name} (${this.mode.mod.text})`);
    if (this.mode.type === 'scrap') {
      this.drawPrompt('Choose a card below to scrap from your deck.');
      this.button(W / 2, 400, 220, 'Leave it', 0x39485a, () => this.finishNode());
      return;
    }
    this.drawStop(stop!);
  }

  private drawPilots(): void {
    const save = loadSave();
    const holder = save.watch?.ace;
    const saved = readSave();
    if (this.confirming) return this.drawConfirm(this.confirming);
    this.put(this.label(W / 2, 28, 'Choose your pilot', 20, '#ffffff', true).setOrigin(0.5));
    const held = holder
      ? `${holder.pilot} holds the Watch in ${holder.name}. Someone has to climb up and relieve them.`
      : 'Watch Zero, the Founder, has held the Watch since the fall. Someone has to climb up and relieve them.';
    this.put(this.label(W / 2, 110, held, 18, '#f0d9a0').setOrigin(0.5));

    const w = 196;
    const h = 250;
    PILOTS.forEach((pilot, i) => {
      const x = W / 2 + (i - (PILOTS.length - 1) / 2) * (w + 10);
      const y = 300;
      const away = holder?.id === pilot.ace.id;
      if (i % 2 === 0) this.put(this.label(x + (w + 10) / 2, 152, pilot.house.toUpperCase(), 14, '#ffe27a', true).setOrigin(0.5));
      const r = this.put(this.add.rectangle(x, y, w, h, away ? 0x2b3138 : 0x5a2f2a));
      r.setStrokeStyle(3, 0x0c0f13);
      this.put(this.label(x, y - h / 2 + 12, away ? 'IN THE CRADLE' : pilot.ace.name.toUpperCase(), 11, '#c9d3dd', true).setOrigin(0.5, 0));
      this.put(this.label(x, y - h / 2 + 30, `${pilot.ace.pilot}`, 20, '#ffffff', true).setOrigin(0.5, 0));
      const body = away ? 'Holding the Watch.\nCannot fly until relieved.' : `${pilot.blurb}\n\n${this.unitLine(pilot.ace).split('\n')[0]}`;
      this.put(this.label(x, y - h / 2 + 64, body, 13, '#e6ecf2').setOrigin(0.5, 0).setWordWrapWidth(w - 20).setAlign('center'));
      this.put(this.label(x, y + h / 2 + 10, `As Watch-holder: ${pilot.formText}`, 11, '#9fb0c0').setOrigin(0.5, 0).setWordWrapWidth(w - 8).setAlign('center'));
      if (away) return;
      r.on('pointerover', () => r.setStrokeStyle(4, 0xffe27a));
      r.on('pointerout', () => r.setStrokeStyle(3, 0x0c0f13));
      this.onClick(r, () => {
        if (saved.ok || !saved.missing) {
          this.confirming = pilot;
          this.render();
        } else this.begin(pilot);
      });
    });

    if (saved.ok) {
      const r = this.put(this.add.rectangle(W / 2, 528, 560, 66, 0x2f6b4a));
      r.setStrokeStyle(3, 0x0c0f13);
      this.put(this.label(W / 2, 528, `Continue\n${saved.label}`, 13, '#ffffff', true).setOrigin(0.5).setAlign('center'));
      this.onClick(r, () => this.resume());
    } else if (!saved.missing) {
      this.put(this.label(W / 2, 520, `Your saved climb cannot be opened: ${saved.reason}`, 15, '#ff8f8f', true).setOrigin(0.5));
      this.button(W / 2, 556, 220, 'Discard it', 0x6b2f33, () => {
        clearRun();
        this.render();
      });
    }

    if (save.reliefs.length > 0) {
      const perk = perkHull(save);
      this.put(this.label(W / 2, 600, `Relieved and home at the holdfast: ${save.reliefs.join(', ')}`, 16, '#c9d3dd').setOrigin(0.5));
      this.put(this.label(W / 2, 624, `Their thanks: every ace starts with +${perk} Hull.`, 14, '#7ff0ff').setOrigin(0.5));
    }
  }

  private drawConfirm(pilot: PilotInfo): void {
    this.put(this.label(W / 2, 270, 'This replaces your saved climb.', 30, '#ffe27a', true).setOrigin(0.5));
    this.put(this.label(W / 2, 320, `Start a new climb as ${pilot.ace.pilot}? The climb you saved is discarded.`, 18, '#ffffff').setOrigin(0.5));
    this.button(W / 2 - 150, 400, 260, 'Start the new climb', 0x6b2f33, () => this.begin(pilot));
    this.button(W / 2 + 150, 400, 260, 'Keep my saved climb', 0x39485a, () => {
      this.confirming = undefined;
      this.render();
    });
  }

  private begin(pilot: PilotInfo): void {
    const run = newRun(pilot);
    clearRun();
    this.registry.set('run', run);
    this.registry.set('house', pilot.house);
    autosave(run, null);
    this.scene.restart();
  }

  private resume(): void {
    const saved = readSave();
    if (!saved.ok) return this.render();
    const { run, battle, house } = openSave(saved.save);
    this.registry.set('run', run);
    this.registry.set('house', house);
    if (battle) {
      this.registry.set('resume', battle.state);
      this.scene.start('battle');
    } else this.scene.restart();
  }

  private drawTrack(run: Run): void {
    const at = run.stops[Math.min(run.index, run.stops.length - 1)];
    const first = run.stops.findIndex((s) => s.band === at.band);
    const stops = run.stops.filter((s) => s.band === at.band);
    const x0 = stops.length > 1 ? 250 : W / 2;
    const dx = stops.length > 1 ? (W - 2 * x0) / (stops.length - 1) : 0;
    const y = 110;
    this.put(this.add.rectangle(W / 2, y, W - 2 * x0, 4, 0x2c3743));
    stops.forEach((stop, n) => {
      const i = first + n;
      const x = x0 + n * dx;
      const done = i < run.index || run.status === 'won';
      const here = i === run.index && run.status === 'active';
      const boss = stop.kind === 'fight' && stop.boss;
      const color = here ? 0xffb02e : done ? 0x2f6b4a : stop.kind === 'fight' ? 0x6b2f33 : 0x39485a;
      const c = this.put(this.add.circle(x, y, boss ? 24 : 18, color));
      c.setStrokeStyle(here ? 4 : 2, here ? 0xffffff : 0x0c0f13);
      const mark = stop.kind === 'fight' ? (boss ? 'B' : '⚔') : '?';
      this.put(this.label(x, y, done ? '✓' : mark, 16, '#ffffff', true).setOrigin(0.5));
      const name = stop.kind === 'fight' ? stop.encounter.name : 'Stop';
      this.put(this.label(x, y + 34, name, 12, here ? '#ffffff' : '#7d8b99').setOrigin(0.5, 0));
    });
  }

  private drawPrompt(text: string): void {
    this.put(this.label(W / 2, 290, text, 22, '#ffffff', true).setOrigin(0.5));
  }

  private drawStop(stop: Stop): void {
    if (stop.kind === 'fight') {
      const foes = [...new Set(stop.encounter.waves.flatMap((w) => w.units.map((u) => u.name)))].join(', ');
      const body = `${stop.encounter.waves.length} waves: ${foes}.`;
      const tag = stop.cradle ? `HELD BY ${holderName(loadSave(), WATCH_ZERO).toUpperCase()}` : stop.boss ? 'BOSS FIGHT' : 'FIGHT';
      this.panel(W / 2, stop.encounter.name, tag, `${body}\n\nClick to launch.`, stop.boss ? 0x6b2f33 : 0x4a3035, () =>
        this.scene.start('battle'),
      );
      return;
    }
    this.put(this.label(W / 2, 172, 'Choose where to stop', 16, '#9fb0c0').setOrigin(0.5));
    stop.options.forEach((kind, i) => {
      const info = NODE_INFO[kind];
      const x = W / 2 + (i - (stop.options.length - 1) / 2) * 340;
      this.panel(x, info.name, 'STOP', info.text, info.color, () => this.enterNode(kind));
    });
  }

  private drawOffers(kind: NodeKind, offers: Offer[]): void {
    this.put(this.label(W / 2, 172, `${NODE_INFO[kind].name}: pick one`, 16, '#9fb0c0').setOrigin(0.5));
    offers.forEach((offer, i) => {
      const x = W / 2 + (i - (offers.length - 1) / 2) * 320;
      if (offer.type === 'mod') {
        this.panel(x, offer.mod.name, 'MOD', `${offer.mod.text}\n\nBolt it onto one mech.`, 0x6b5a2f, () => {
          this.mode = { type: 'mod', mod: offer.mod };
          this.render();
        });
        return;
      }
      const card = offer.card;
      const body = card.kind === 'unit' ? `Pilot: ${card.unit.pilot}\n${this.unitLine(card.unit)}\n${card.text}` : card.text;
      this.panel(x, card.name, card.kind === 'unit' ? 'WINGMATE' : 'ORDNANCE', body, card.kind === 'unit' ? 0x2a4152 : 0x3b3550, () => {
        this.run?.addCard(card);
        this.finishNode();
      });
    });
    this.button(W / 2, 432, 180, 'Skip', 0x39485a, () => this.finishNode());
  }

  private drawEnd(run: Run): void {
    clearRun(); // A finished climb leaves nothing to continue.
    const won = run.status === 'won';
    const pilot = run.ace.pilot;
    this.put(this.label(W / 2, 220, won ? `${pilot?.toUpperCase()} TAKES THE WATCH` : 'THE CLIMB ENDS HERE', 44, won ? '#ffe27a' : '#ff6b5a', true).setOrigin(0.5));
    const relieved = this.registry.get('relieved') as string | undefined;
    const sub = won
      ? `${relieved ?? 'The last holder'} is relieved and goes home. ${pilot} sits in the Cradle and holds the fleet back.\nNext climb, ${pilot} and this squad will be waiting at the top.`
      : `${run.ace.name} is down. Another pilot will have to make the climb.`;
    this.put(this.label(W / 2, 300, sub, 18, '#ffffff').setOrigin(0.5).setAlign('center'));
    this.button(W / 2, 390, 220, 'New run', 0x2f6b4a, () => {
      this.registry.remove('run');
      this.scene.restart();
    });
  }

  private drawSquad(run: Run): void {
    const picking = this.mode.type === 'mod';
    const scrapping = this.mode.type === 'scrap';
    this.put(this.label(24, 480, `Squad and deck (${run.deck.length} cards)`, 14, '#9fb0c0', true));

    const w = 148;
    const h = 46;
    const gap = 6;
    const perRow = 8;
    const tiles: { card?: CardDef; unit?: UnitDef; index: number }[] = [
      { unit: run.ace, index: -1 },
      ...run.deck.map((card, index) => ({ card, unit: card.kind === 'unit' ? card.unit : undefined, index })),
    ];
    tiles.forEach((tile, i) => {
      const x = 24 + w / 2 + (i % perRow) * (w + gap);
      const y = 528 + Math.floor(i / perRow) * (h + gap);
      const isAce = tile.index === -1;
      const active = (picking && tile.unit !== undefined) || (scrapping && !isAce);
      const color = isAce ? 0x5a2f2a : tile.unit ? 0x2a4152 : 0x3b3550;
      const r = this.put(this.add.rectangle(x, y, w, h, color));
      r.setStrokeStyle(active ? 3 : 1, active ? 0x7ff0ff : 0x0c0f13);
      const name = tile.unit ? tile.unit.name : tile.card!.name;
      this.put(this.label(x - w / 2 + 6, y - h / 2 + 3, name, 13, '#ffffff', true));
      const injured = tile.card?.kind === 'unit' && tile.card.injured;
      const sub = tile.unit
        ? `♥ ${tile.unit.hull} ⚔ ${tile.unit.power} ⏱ ${tile.unit.cycle}${isAce ? '  ACE' : ''}${injured ? '  INJURED' : ''}`
        : 'Ordnance';
      this.put(this.label(x - w / 2 + 6, y - h / 2 + 19, sub, 11, injured ? '#ff8f8f' : '#c9d3dd'));
      const mods = tile.unit?.mods ?? [];
      if (mods.length) this.put(this.label(x - w / 2 + 6, y - h / 2 + 33, mods.join(', '), 9, '#f0d9a0'));

      r.setInteractive({ useHandCursor: active });
      r.on('pointerover', () => this.infoText.setText(this.tileInfo(tile.card, tile.unit)));
      r.on('pointerout', () => this.infoText.setText(''));
      r.on('pointerdown', () => this.time.delayedCall(0, () => this.clickTile(tile.index)));
    });
  }

  private tileInfo(card: CardDef | undefined, unit: UnitDef | undefined): string {
    if (unit) {
      const who = unit.pilot ? `${unit.name} (${unit.pilot})` : unit.name;
      const injured = card?.kind === 'unit' && card.injured ? '  |  Injured: deploys at half Hull next fight' : '';
      return `${who}  |  ${this.unitLine(unit).replace('\n', '  |  ')}${injured}`;
    }
    return card ? `${card.name}: ${card.text}` : '';
  }

  // ---- flow ----

  private enterNode(kind: NodeKind): void {
    if (kind === 'workshop') this.mode = { type: 'scrap' };
    else this.mode = { type: 'offer', kind, offers: this.run?.makeOffers(kind) ?? [] };
    this.render();
  }

  private clickTile(index: number): void {
    if (this.mode.type === 'mod') {
      if (this.run?.applyMod(this.mode.mod, index === -1 ? 'ace' : index)) this.finishNode();
      return;
    }
    if (this.mode.type === 'scrap' && index >= 0) {
      if (this.run?.removeCard(index)) this.finishNode();
    }
  }

  private finishNode(): void {
    this.run?.advance();
    if (this.run) {
      if (this.run.status === 'active') autosave(this.run, null);
      else clearRun();
    }
    this.mode = { type: 'map' };
    this.render();
  }
}
