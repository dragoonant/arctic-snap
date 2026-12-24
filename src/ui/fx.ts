import type PhaserNS from 'phaser';
import { playSfx } from './audio';
import { stepMs } from './settings';
import type { Weapon } from './weapons';

export interface Pt {
  x: number;
  y: number;
}

/** One shot: where it leaves, what it hits, and how big the machine firing it is (`u` is that machine's height in pixels). */
export interface Shot {
  weapon: Weapon;
  /** Weapon point of the attacker (upper part of the figure). */
  from: Pt;
  /** Feet of the attacker, for dust. */
  feet: Pt;
  /** Aim points; Barrage and Sweep have several. A blocked shot's point is already pulled short of the target. */
  targets: Pt[];
  /** 1 shoots to the right (your side), -1 to the left. */
  dir: 1 | -1;
  u: number;
  enemy: boolean;
  /** A Sweep also swings a wide arc across both lanes. */
  sweep?: boolean;
  /** `from` is already the muzzle itself (from the weapon arm of a layered figure), not the middle of the machine. */
  exact?: boolean;
  /** Missiles: when each rocket should land, in ms after the call (base speed), one per target, so each lands with its own damage. */
  landAt?: number[];
}

export interface HitOpts {
  u: number;
  /** Damage, for how many chips fly. */
  amount: number;
  heavy: boolean;
  dir: 1 | -1;
  chip: number;
}

export interface DeathOpts {
  u: number;
  /** A boss: three small blasts first, then the big one (the caller times them). */
  size: 'small' | 'big';
}

/** Effects layer over the fight board: a transparent Phaser canvas that never takes pointer input. */
export interface Fx {
  /** Resolves when the hit lands, so the damage event after it lines up. */
  shoot(s: Shot): Promise<void>;
  hit(at: Pt, o: HitOpts): void;
  /** A blocked shot: a spark flies off at an angle. */
  ricochet(at: Pt, dir: 1 | -1, u: number): void;
  /** Retaliate, Ward, Riposte: the defender flashes and spikes fly back at the attacker. */
  reflect(defender: Pt, attacker: Pt, u: number): void;
  explode(at: Pt, o: DeathOpts): void;
  /** Smoke puff, for trails off flying pieces. */
  smoke(at: Pt, u: number): void;
  dust(at: Pt, u: number): void;
  /** A machine under half Hull smokes; under a quarter it also spits sparks. */
  wound(at: Pt, u: number, sparks: boolean): void;
  weld(rect: DOMRect): void;
  rivets(rect: DOMRect): void;
  aura(rect: DOMRect, color: number): void;
  crackle(rect: DOMRect): void;
  reticle(rect: DOMRect): void;
  heatFlash(rect: DOMRect): void;
  hymn(box: DOMRect): void;
  /** A purge: fire sweeps across the opposing side, moving in `dir`. */
  ventSweep(box: DOMRect, dir: 1 | -1): void;
  /** Slow motion for the Phaser layer (the caller slows the page animations). */
  slow(factor: number, ms: number): void;
  spark(at: Pt, color?: number): void;
  vent(at: Pt): void;
  block(at: Pt): void;
  /** Particles and sprites alive now. */
  load(): number;
  destroy(): void;
}

const fxFiles = import.meta.glob<string>('../assets/fx/*.webp', { eager: true, import: 'default' });
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const deg = (r: number): number => (r * 180) / Math.PI;
/** Past this many live objects the optional extras are skipped, so a phone never chokes on a barrage. */
const CAP = 120;

/** Lazy: Phaser is a large chunk, so the title screen does not wait for it. */
export async function createFx(host: HTMLElement): Promise<Fx> {
  const Phaser = (await import('phaser')).default as typeof PhaserNS;
  let scene!: PhaserNS.Scene;
  let gameRef: PhaserNS.Game | undefined;
  let gone = false;
  const waiting = new Set<() => void>();

  // The painted sheets load as plain images and are added to Phaser's texture list.
  const images = await Promise.all(
    Object.entries(fxFiles).map(
      ([path, url]) =>
        new Promise<[string, HTMLImageElement] | null>((resolve) => {
          const img = new Image();
          img.onload = () => resolve([path.replace(/^.*\/|\.webp$/g, ''), img]);
          img.onerror = () => resolve(null);
          img.src = url;
        }),
    ),
  );

  const ready = new Promise<void>((resolve) => {
    class FxScene extends Phaser.Scene {
      constructor() {
        super('fx');
      }
      create(): void {
        scene = this;
        for (const entry of images) if (entry) this.textures.addImage(entry[0], entry[1]);
        const g = this.make.graphics({ x: 0, y: 0 }, false);
        g.fillStyle(0xffffff).fillCircle(5, 5, 5);
        g.generateTexture('dot', 10, 10);
        g.clear().fillStyle(0xffffff).fillTriangle(0, 10, 6, 0, 12, 10);
        g.generateTexture('shard', 12, 10);
        g.clear().fillStyle(0xffffff).fillRect(0, 0, 6, 3);
        g.generateTexture('brick', 6, 3);
        // A tracer: bright at the head (right), fading to nothing at the tail.
        g.clear();
        for (let i = 0; i < 12; i++) g.fillStyle(0xffffff, (i + 1) / 12).fillRect(i * 4, 0, 4, 5);
        g.generateTexture('streak', 48, 5);
        g.clear().lineStyle(4, 0xffffff, 1).strokeCircle(32, 32, 28);
        g.lineStyle(3, 0xffffff, 0.35).strokeCircle(32, 32, 22);
        g.generateTexture('ring', 64, 64);
        // A four-pointed glint.
        g.clear().fillStyle(0xffffff, 1);
        g.fillPoints([{ x: 32, y: 0 }, { x: 37, y: 27 }, { x: 64, y: 32 }, { x: 37, y: 37 }, { x: 32, y: 64 }, { x: 27, y: 37 }, { x: 0, y: 32 }, { x: 27, y: 27 }], true);
        g.generateTexture('star', 64, 64);
        // A soft round glow.
        g.clear();
        for (let i = 0; i < 16; i++) g.fillStyle(0xffffff, 0.07).fillCircle(32, 32, 32 - i * 1.9);
        g.generateTexture('glow', 64, 64);
        g.destroy();
        resolve();
      }
    }
    gameRef = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: host,
      transparent: true,
      width: host.clientWidth || 800,
      height: host.clientHeight || 600,
      scale: { mode: Phaser.Scale.RESIZE },
      banner: false,
      audio: { noAudio: true },
      input: { mouse: false, touch: false, keyboard: false, gamepad: false },
      scene: FxScene,
    });
  });
  await ready;
  const canvas = scene.game.canvas;
  canvas.style.pointerEvents = 'none';
  const ADD = Phaser.BlendModes.ADD;

  const room = (n = 1): boolean => !gone && scene.children.length + n < CAP;
  const S = stepMs;
  const wait = (ms: number, fn: () => void): void => {
    if (gone) return;
    scene.time.delayedCall(S(ms), () => {
      if (!gone) fn();
    });
  };
  const variant = (name: string): string => {
    const keys = [0, 1, 2].map((n) => `${name}-${n}`).filter((k) => scene.textures.exists(k));
    return keys.length ? keys[Math.floor(Math.random() * keys.length)] : 'glow';
  };

  /** A tween that removes its targets when done. */
  const fadeOut = (obj: PhaserNS.GameObjects.GameObject | PhaserNS.GameObjects.GameObject[], props: Record<string, unknown>, ms: number, ease = 'Cubic.easeOut', delay = 0): void => {
    scene.tweens.add({
      targets: obj,
      ...props,
      duration: S(ms),
      delay: S(delay),
      ease,
      onComplete: () => {
        for (const o of Array.isArray(obj) ? obj : [obj]) o.destroy();
      },
    });
  };

  const burst = (at: Pt, tex: string, color: number | number[], count: number, speed: number, life: number, scale: number, o: { angle?: [number, number]; gravity?: number; rotate?: boolean; speedMin?: number } = {}): void => {
    if (!room(2)) return;
    // The canvas renderer takes one tint per emitter, so a palette is split across several small bursts.
    if (Array.isArray(color)) {
      const each = Math.max(1, Math.ceil(count / color.length));
      for (const c of color) burst(at, tex, c, each, speed, life, scale, o);
      return;
    }
    const e = scene.add.particles(at.x, at.y, tex, {
      speed: { min: o.speedMin ?? speed * 0.4, max: speed },
      angle: { min: o.angle?.[0] ?? 0, max: o.angle?.[1] ?? 360 },
      lifespan: S(life),
      scale: { start: scale, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: color,
      rotate: o.rotate ? { min: 0, max: 360 } : 0,
      emitting: false,
      gravityY: o.gravity ?? 160,
    });
    e.explode(count);
    scene.time.delayedCall(S(life) + 100, () => e.destroy());
  };

  /** A painted sprite that pops: grows to `size` pixels across and fades. */
  const pop = (key: string, at: Pt, size: number, o: { grow?: number; hold?: number; fade?: number; rot?: number; blend?: boolean; alpha?: number; delay?: number } = {}): void => {
    if (!room()) return;
    const im = scene.add.image(at.x, at.y, key).setRotation(o.rot ?? rnd(0, 6.28)).setAlpha(0);
    if (o.blend) im.setBlendMode(ADD);
    const full = size / im.width;
    im.setScale(full * 0.25);
    const grow = o.grow ?? 130;
    const hold = o.hold ?? 30;
    scene.tweens.add({ targets: im, scale: full, alpha: o.alpha ?? 1, duration: S(grow), delay: S(o.delay ?? 0), ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: im, alpha: 0, scale: full * 1.12, duration: S(o.fade ?? 220), delay: S((o.delay ?? 0) + grow + hold), ease: 'Quad.easeIn', onComplete: () => im.destroy() });
  };

  const ring = (at: Pt, size: number, color: number, ms: number, o: { flat?: boolean; from?: number; alpha?: number; delay?: number } = {}): void => {
    if (!room()) return;
    const r = scene.add.image(at.x, at.y, 'ring').setTint(color).setAlpha(o.alpha ?? 0.9);
    const full = size / 64;
    r.setScale(full * (o.from ?? 0.15), full * (o.from ?? 0.15) * (o.flat ? 0.34 : 1));
    fadeOut(r, { scaleX: full, scaleY: full * (o.flat ? 0.34 : 1), alpha: 0 }, ms, 'Cubic.easeOut', o.delay ?? 0);
  };

  const flare = (at: Pt, size: number, color: number, ms: number, key = 'star', delay = 0): void => {
    if (!room()) return;
    const f = scene.add.image(at.x, at.y, key).setTint(color).setBlendMode(ADD).setAlpha(0).setRotation(rnd(0, 1));
    f.setScale(size / 64 * 0.3);
    scene.tweens.add({ targets: f, alpha: 1, scale: size / 64, duration: S(ms * 0.4), delay: S(delay), ease: 'Quad.easeOut' });
    scene.tweens.add({ targets: f, alpha: 0, scale: size / 64 * 0.4, duration: S(ms * 0.6), delay: S(delay + ms * 0.4), onComplete: () => f.destroy() });
  };

  const puff = (at: Pt, size: number, o: { rise?: number; life?: number; alpha?: number; tint?: number } = {}): void => {
    if (!room()) return;
    const p = scene.add.image(at.x, at.y, variant('smoke')).setRotation(rnd(0, 6.28)).setAlpha(o.alpha ?? 0.5);
    if (o.tint !== undefined) p.setTint(o.tint);
    const full = size / p.width;
    p.setScale(full * 0.4);
    fadeOut(p, { y: at.y - (o.rise ?? size * 0.5), x: at.x + rnd(-0.15, 0.15) * size, scale: full * rnd(1.1, 1.5), alpha: 0 }, o.life ?? 600, 'Quad.easeOut');
  };

  /** A muzzle flash (sprite points right) at `at`, aimed along `angle`. */
  const muzzle = (at: Pt, size: number, angle: number, life = 70): void => {
    if (!room()) return;
    // The sprite points right; for a shot going left it is mirrored, not turned upside down.
    // (A flipped sprite is mirrored inside its frame, so its anchor moves to the other side.)
    const left = Math.cos(angle) < 0;
    const m = scene.add.image(at.x, at.y, variant('muzzle')).setOrigin(left ? 0.88 : 0.12, 0.5);
    m.setFlipX(left).setRotation(left ? angle - Math.PI : angle);
    m.setScale(size / m.width);
    fadeOut(m, { alpha: 0, scaleX: m.scaleX * 1.25 }, life, 'Quad.easeIn');
  };

  /** Lightning-like jagged line between two points. */
  const jag = (g: PhaserNS.GameObjects.Graphics, a: Pt, b: Pt, amp: number, n = 5): void => {
    const pts: Pt[] = [a];
    for (let i = 1; i < n; i++) pts.push({ x: lerp(a.x, b.x, i / n) + rnd(-amp, amp), y: lerp(a.y, b.y, i / n) + rnd(-amp, amp) });
    pts.push(b);
    g.strokePoints(pts, false);
  };

  /** Runs `draw` each frame for `ms`, on one Graphics object that is then removed. */
  const animated = (ms: number, draw: (g: PhaserNS.GameObjects.Graphics, t: number) => void, o: { blend?: boolean; tick?: number } = {}): PhaserNS.GameObjects.Graphics | null => {
    if (!room()) return null;
    const g = scene.add.graphics();
    if (o.blend) g.setBlendMode(ADD);
    const proxy = { t: 0 };
    scene.tweens.add({
      targets: proxy,
      t: 1,
      duration: S(ms),
      onUpdate: () => {
        g.clear();
        draw(g, proxy.t);
      },
      onComplete: () => g.destroy(),
    });
    return g;
  };

  /** A curved sweep: a bright ribbon that draws along a quadratic curve, thick at the head and tapering to a tail. */
  const arcSweep = (a: Pt, c: Pt, b: Pt, width: number, color: number, ms: number, delay = 0, tail = 0.55): void => {
    const at = (t: number): Pt => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });
    const ribbon = (g: PhaserNS.GameObjects.Graphics, t0: number, t1: number, w: number, col: number, alpha: number): void => {
      const n = 14;
      const left: Pt[] = [];
      const right: Pt[] = [];
      for (let i = 0; i <= n; i++) {
        const t = lerp(t0, t1, i / n);
        const p = at(t);
        const q = at(Math.min(1, t + 0.01));
        const o = at(Math.max(0, t - 0.01));
        const len = Math.hypot(q.x - o.x, q.y - o.y) || 1;
        const nx = -(q.y - o.y) / len;
        const ny = (q.x - o.x) / len;
        const half = (w * Math.pow(i / n, 0.9)) / 2;
        left.push({ x: p.x + nx * half, y: p.y + ny * half });
        right.push({ x: p.x - nx * half, y: p.y - ny * half });
      }
      g.fillStyle(col, alpha).fillPoints([...left, ...right.reverse()], true);
    };
    wait(delay, () => {
      animated(ms, (g, t) => {
        const head = Math.min(1, t * 1.25);
        const fade = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
        const tailT = Math.max(0, head - tail);
        if (head - tailT < 0.02) return;
        ribbon(g, tailT, head, width * 1.8, color, 0.4 * fade);
        ribbon(g, tailT, head, width * 0.7, 0xffffff, 0.95 * fade);
      });
    });
  };

  const tracer = (a: Pt, b: Pt, ms: number, color: number, len: number, delay = 0, done?: () => void, thick = 1.6): void => {
    wait(delay, () => {
      if (!room()) return done?.();
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const t = scene.add.image(a.x, a.y, 'streak').setOrigin(1, 0.5).setRotation(ang).setTint(color).setBlendMode(ADD);
      t.setScale(len / 48, thick);
      scene.tweens.add({
        targets: t,
        x: b.x,
        y: b.y,
        duration: S(ms),
        ease: 'Linear',
        onComplete: () => {
          t.destroy();
          done?.();
        },
      });
    });
  };

  const sparksAt = (at: Pt, u: number, n = 8, color: number | number[] = 0xffd27a): void => {
    burst(at, 'dot', color, n, 280 * (u / 120), 420, 1.05 * (u / 120));
    // A few long streaks make a spark read at a glance, not only as dots.
    if (n >= 6) burst(at, 'streak', color, Math.ceil(n / 3), 330 * (u / 120), 260, 0.45 * (u / 120), { rotate: true, gravity: 200 });
  };

  const quad = (a: Pt, c: Pt, b: Pt, t: number): Pt => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });
  const quadTan = (a: Pt, c: Pt, b: Pt, t: number): number => Math.atan2(2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y), 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x));

  /** Resolves `ms` from now, or at once if the effects layer is torn down first. */
  const landing = (ms: number): Promise<void> =>
    new Promise<void>((resolve) => {
      waiting.add(resolve);
      wait(ms, () => {
        waiting.delete(resolve);
        resolve();
      });
      if (gone) resolve();
    });

  const shoot = (s: Shot): Promise<void> => {
    const { weapon, from, targets, dir, u, feet } = s;
    const main = targets[0];
    const k = u / 120;
    const mz = s.exact ? from : { x: from.x + dir * u * 0.28, y: from.y };
    const ang = Math.atan2(main.y - mz.y, main.x - mz.x);
    const tint = s.enemy ? 0xff9a7a : 0xffe08a;
    const dist = Math.hypot(main.x - mz.x, main.y - mz.y);
    if (s.sweep) {
      // A wide slash across both lanes, whatever the weapon.
      const ys = targets.map((t) => t.y);
      const cx = targets.reduce((n, t) => n + t.x, 0) / targets.length;
      const top = Math.min(...ys) - u * 0.7;
      const bottom = Math.max(...ys) + u * 0.7;
      arcSweep({ x: cx - dir * u * 0.9, y: top }, { x: cx + dir * u * 1.1, y: (top + bottom) / 2 }, { x: cx - dir * u * 0.9, y: bottom }, u * 0.22, s.enemy ? 0xff8a6a : 0xffd27a, 200, 90, 0.7);
      playSfx('slash', 0.8);
    }
    switch (weapon) {
      case 'fist': {
        sfxAt('punch', 200);
        burst({ x: feet.x, y: feet.y - 2 }, 'dot', [0xcbb89a, 0xa39679], 10, 160 * k, 420, 1.1 * k, { angle: s.dir === 1 ? [200, 250] : [290, 340], gravity: -20 });
        ring({ x: feet.x, y: feet.y }, u * 0.8, 0xcbb89a, 320, { flat: true, alpha: 0.6 });
        // Speed lines along the charge, so a punch reads as an attack and not just a step forward.
        for (let i = 0; i < 3; i++) {
          const off = (i - 1) * u * 0.16;
          tracer({ x: from.x, y: from.y + off }, { x: main.x - dir * u * 0.2, y: main.y + off }, 150, 0xfff4d6, u * 0.9, 110 + i * 18, undefined, 2.4 * k);
        }
        wait(250, () => {
          pop(variant('blast'), main, u * 1.35, { grow: 70, hold: 50, fade: 200 });
          ring(main, u * 1.3, 0xfff4d6, 260, { from: 0.3 });
          sparksAt(main, u, 10);
        });
        return landing(280);
      }
      case 'blade': {
        sfxAt('slash', 170);
        const a = { x: main.x - dir * u * 0.55, y: main.y - u * 0.7 };
        const b = { x: main.x + dir * u * 0.3, y: main.y + u * 0.65 };
        const c = { x: main.x + dir * u * 0.65, y: main.y - u * 0.25 };
        arcSweep(a, c, b, u * 0.17, tint, 230, 150, 0.6);
        wait(235, () => sparksAt(main, u, 9, [0xffffff, 0xcfe8ff]));
        return landing(270);
      }
      case 'autocannon': {
        playSfx('shot-autocannon');
        for (let i = 0; i < 4; i++) {
          const at = i * 52;
          const aim = { x: main.x + rnd(-0.08, 0.08) * u, y: main.y + rnd(-0.14, 0.14) * u };
          wait(at, () => {
            muzzle(mz, u * 0.8, ang, 70);
            burst(mz, 'brick', 0xe0b04a, 1, 220 * k, 520, 1.1 * k, { angle: dir === 1 ? [205, 255] : [285, 335], gravity: 700, rotate: true });
          });
          tracer(mz, aim, 95, tint, u * 0.75, at, () => {
            sparksAt(aim, u, 5);
            pop(variant('blast'), aim, u * 0.45, { grow: 40, hold: 10, fade: 110 });
          }, 3.2 * k);
        }
        return landing(52 * 3 + 100);
      }
      case 'cannon': {
        playSfx('shot-cannon');
        muzzle(mz, u * 0.95, ang, 110);
        puff(mz, u * 0.55, { rise: u * 0.2, life: 500, alpha: 0.6 });
        wait(60, () => {
          if (!room(3)) return;
          const shell = scene.add.image(mz.x, mz.y, 'dot').setTint(0x2a211b).setScale(u * 0.02);
          const core = scene.add.image(mz.x, mz.y, 'glow').setTint(0xff9a3a).setBlendMode(ADD).setScale(u * 0.0075).setAlpha(0.8);
          let last = 0;
          scene.tweens.add({
            targets: [shell, core],
            x: main.x,
            y: main.y,
            duration: S(205),
            ease: 'Quad.easeIn',
            onUpdate: (tw) => {
              const now = tw.elapsed;
              if (now - last > 32) {
                last = now;
                puff({ x: shell.x, y: shell.y }, u * 0.22, { rise: u * 0.12, life: 380, alpha: 0.45 });
              }
            },
            onComplete: () => {
              shell.destroy();
              core.destroy();
            },
          });
        });
        wait(265, () => {
          ring(main, u * 1.4, 0xfff0cf, 330, { from: 0.2 });
          pop(variant('blast'), main, u * 1.1, { grow: 80, fade: 220 });
          puff(main, u * 0.6, { life: 600 });
        });
        return landing(270);
      }
      case 'missile': {
        playSfx('shot-missile');
        const aimsN = targets.length;
        const n = Math.max(3, aimsN);
        const timed = !!s.landAt;
        let lastEnd = 0;
        for (let i = 0; i < n; i++) {
          const to = targets[i % aimsN];
          // Timed: rocket i lands exactly when its damage is shown; extras land a little before the first.
          const land = timed ? (i < aimsN ? s.landAt![i] : rnd(90, Math.max(140, s.landAt![0] + 120))) : i * 45 + 200;
          const flight = timed ? Math.max(90, Math.min(210, land)) : 200;
          const delay = timed ? Math.max(0, land - flight) : i * 45;
          const end = { x: to.x + rnd(-0.12, 0.12) * u, y: to.y + rnd(-0.1, 0.1) * u };
          const ctl = { x: (mz.x + end.x) / 2 + rnd(-0.3, 0.3) * u, y: Math.min(mz.y, end.y) - u * rnd(0.9, 1.5) };
          lastEnd = Math.max(lastEnd, delay + flight);
          wait(delay, () => {
            if (!room(4)) return;
            puff(mz, u * 0.28, { rise: u * 0.15, life: 420, alpha: 0.55 });
            flare(mz, u * 0.5, 0xffb060, 120, 'glow');
            const body = scene.add.image(mz.x, mz.y, 'streak').setOrigin(0.8, 0.5).setTint(0xf3efe3).setScale(u * 0.0045, 1.2);
            const fire = scene.add.image(mz.x, mz.y, 'glow').setTint(0xff9a3a).setBlendMode(ADD).setScale(u * 0.0045).setAlpha(0.9);
            const proxy = { t: 0 };
            let last = 0;
            scene.tweens.add({
              targets: proxy,
              t: 1,
              duration: S(flight),
              ease: 'Quad.easeIn',
              onUpdate: (tw) => {
                const p = quad(mz, ctl, end, proxy.t);
                body.setPosition(p.x, p.y).setRotation(quadTan(mz, ctl, end, proxy.t));
                fire.setPosition(p.x, p.y);
                if (tw.elapsed - last > 30) {
                  last = tw.elapsed;
                  puff(p, u * 0.2, { rise: u * 0.08, life: 420, alpha: 0.5 });
                }
              },
              onComplete: () => {
                body.destroy();
                fire.destroy();
                pop(variant('boom'), end, u * 0.6, { grow: 90, fade: 240 });
                flare(end, u * 0.9, 0xffc070, 200, 'glow');
                sparksAt(end, u, 5);
                if (i === 0 || i === n - 1) playSfx('explosion-small', 0.6);
              },
            });
          });
        }
        return landing(timed ? 60 : lastEnd);
      }
      case 'rail': {
        playSfx('shot-rail');
        // Charge: converging ring and glint at the barrel.
        ring(mz, u * 0.7, tint, 140, { from: 1, alpha: 0.7 });
        flare(mz, u * 0.55, 0xdff2ff, 140);
        wait(130, () => {
          const g = scene.add.graphics();
          g.lineStyle(u * 0.1, tint, 0.35).lineBetween(mz.x, mz.y, main.x, main.y);
          g.lineStyle(u * 0.035, 0xffffff, 1).lineBetween(mz.x, mz.y, main.x, main.y);
          fadeOut(g, { alpha: 0 }, 250, 'Quad.easeIn');
          flare(main, u * 0.5, 0xffffff, 200);
          for (let i = 0; i < 5; i++) {
            const t = rnd(0.1, 0.95);
            burst({ x: lerp(mz.x, main.x, t), y: lerp(mz.y, main.y, t) }, 'dot', [0xffffff, tint], 2, 70 * k, 280, 0.6 * k, { gravity: -30 });
          }
        });
        return landing(170);
      }
      case 'lance': {
        playSfx('shot-lance');
        flare(mz, u * 0.7, 0xffc060, 90);
        wait(70, () => {
          const w = u * 0.2;
          animated(
            290,
            (g, t) => {
              const flick = 0.85 + Math.random() * 0.3;
              const e = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
              g.lineStyle(w * flick * 1.5, 0xff8a2a, 0.35 * e).lineBetween(mz.x, mz.y, main.x, main.y);
              g.lineStyle(w * flick, 0xffb050, 0.85 * e).lineBetween(mz.x, mz.y, main.x, main.y);
              g.lineStyle(w * 0.42 * flick, 0xfff6e0, e).lineBetween(mz.x, mz.y, main.x, main.y);
            },
            { blend: true },
          );
          if (room()) {
            const glow = scene.add.image(main.x, main.y, 'glow').setTint(0xff9a3a).setBlendMode(ADD).setScale((u * 1.7) / 64).setAlpha(0);
            scene.tweens.add({ targets: glow, alpha: 0.9, duration: S(80), yoyo: false });
            fadeOut(glow, { alpha: 0, scale: (u * 1.2) / 64 }, 330, 'Quad.easeIn', 120);
          }
          const embers = (): void => burst({ x: lerp(mz.x, main.x, rnd(0.2, 1)), y: main.y + rnd(-0.1, 0.1) * u }, 'dot', [0xffb050, 0xff7a2a, 0xfff0c0], 4, 120 * k, 560, 0.8 * k, { angle: [230, 310], gravity: -40 });
          embers();
          wait(100, embers);
          wait(200, embers);
        });
        return landing(150);
      }
      case 'flame': {
        playSfx('shot-flame');
        if (room(4)) {
          const len = Math.max(u * 1.3, dist * 0.98);
          const left = Math.cos(ang) < 0;
          const sp = scene.add.image(mz.x, mz.y, variant('flame')).setOrigin(left ? 0.98 : 0.02, 0.5).setAlpha(0);
          sp.setFlipX(left).setRotation(left ? ang - Math.PI : ang);
          const fy = (u * 0.95) / sp.height;
          const fx = len / sp.width;
          sp.setScale(fx * 0.1, fy * 0.6);
          scene.tweens.add({ targets: sp, scaleX: fx, scaleY: fy, alpha: 1, duration: S(110), ease: 'Cubic.easeOut' });
          scene.time.addEvent({
            delay: S(70),
            repeat: 3,
            callback: () => {
              if (!sp.active) return;
              sp.setTexture(variant('flame'));
              sp.setScale(fx * rnd(0.92, 1.04), fy * rnd(0.85, 1.12));
              sp.setAlpha(rnd(0.8, 1));
            },
          });
          fadeOut(sp, { alpha: 0, scaleY: fy * 0.5 }, 110, 'Quad.easeIn', 300);
        }
        const embers = (): void => burst({ x: lerp(mz.x, main.x, rnd(0.45, 1)), y: main.y }, 'dot', [0xffb050, 0xff7a2a, 0xffe08a], 5, 90 * k, 700, 0.8 * k, { angle: [240, 300], gravity: -90 });
        wait(90, embers);
        wait(210, embers);
        return landing(170);
      }
      case 'sonic': {
        playSfx('shot-sonic');
        let lastEnd = 0;
        for (let i = 0; i < 3; i++) {
          const delay = i * 55;
          lastEnd = delay + 210;
          wait(delay, () => {
            if (!room()) return;
            const r = scene.add.image(mz.x, mz.y, 'ring').setTint(0xa8eee3).setAlpha(0.95);
            const base = (u * 0.7) / 64;
            r.setScale(base * 0.5, base).setRotation(ang);
            scene.tweens.add({
              targets: r,
              x: main.x,
              y: main.y,
              scaleX: base * 1.4,
              scaleY: base * 2.4,
              alpha: 0.55,
              duration: S(210),
              ease: 'Quad.easeIn',
              onComplete: () => {
                r.destroy();
                ring(main, u * 0.6, 0xa8eee3, 200, { from: 0.4, alpha: 0.7 });
              },
            });
          });
        }
        return landing(lastEnd);
      }
      case 'drone': {
        sfxAt('drone', 0);
        tracer(mz, main, 80, tint, u * 0.5, 140, () => sparksAt(main, u, 6, 0xffffff), 2.6 * k);
        wait(190, () => pop(variant('blast'), main, u * 0.45, { grow: 60, fade: 140 }));
        return landing(220);
      }
    }
  };

  function sfxAt(id: Parameters<typeof playSfx>[0], ms: number): void {
    if (ms <= 0) playSfx(id);
    else wait(ms, () => playSfx(id));
  }

  const fx: Fx = {
    shoot,
    hit(at, o) {
      const k = o.u / 120;
      if (!o.heavy) {
        sparksAt(at, o.u, 7);
        return;
      }
      sparksAt(at, o.u, 16, [0xffd27a, 0xfff4d6, 0xff9a3a]);
      const chips = Math.min(8, 4 + Math.floor(o.amount / 2));
      burst(at, 'shard', o.chip, chips, 330 * k, 650, 1.1 * k, { angle: o.dir === 1 ? [170, 320] : [220, 370], gravity: 700, rotate: true });
      pop(variant('blast'), at, o.u * (0.75 + Math.min(0.5, o.amount * 0.04)), { grow: 70, fade: 190 });
    },
    ricochet(at, dir, u) {
      if (!room()) return;
      // It bounces back toward the side it came from, and up.
      const to = { x: at.x - dir * u * rnd(0.35, 0.8), y: at.y - u * rnd(0.2, 0.7) };
      const t = scene.add.image(at.x, at.y, 'streak').setOrigin(1, 0.5).setRotation(Math.atan2(to.y - at.y, to.x - at.x)).setTint(0xfff4d6).setBlendMode(ADD).setScale((u * 0.3) / 48, 0.8);
      scene.tweens.add({ targets: t, x: to.x, y: to.y, alpha: 0, duration: S(170), ease: 'Quad.easeOut', onComplete: () => t.destroy() });
      sparksAt(at, u, 4, [0xffffff, 0xcfd8e0]);
    },
    reflect(defender, attacker, u) {
      playSfx('shield', 0.8);
      ring(defender, u * 0.9, 0x9fdcff, 280, { from: 0.4 });
      flare(defender, u * 0.7, 0xdff2ff, 200, 'glow');
      const a = Math.atan2(attacker.y - defender.y, attacker.x - defender.x);
      const k = u / 120;
      burst(defender, 'shard', [0xffffff, 0x9fdcff], 7, 360 * k, 200, 1 * k, { angle: [deg(a) - 18, deg(a) + 18], gravity: 0, speedMin: 220 * k, rotate: true });
    },
    explode(at, o) {
      const u = o.u;
      const big = o.size === 'big';
      const k = u / 120;
      pop(variant('boom'), at, u * (big ? 1.9 : 0.9), { grow: big ? 170 : 110, hold: 40, fade: big ? 280 : 200 });
      if (big) {
        pop(variant('boom'), { x: at.x + rnd(-0.2, 0.2) * u, y: at.y - rnd(0, 0.3) * u }, u * 1.4, { grow: 150, delay: 80, fade: 260 });
        pop(variant('blast'), at, u * 2.2, { grow: 80, hold: 10, fade: 220, blend: true, alpha: 0.9 });
        flare(at, u * 2.4, 0xffe9b0, 220, 'glow');
      }
      ring(at, u * (big ? 3 : 1.5), 0xfff0cf, big ? 420 : 300, { from: 0.15 });
      if (big) ring({ x: at.x, y: at.y + u * 0.45 }, u * 3.6, 0xcbb89a, 520, { flat: true, from: 0.1, alpha: 0.7 });
      burst(at, 'shard', [0x2a211b, 0x8a7d6a, 0xff9a3a], big ? 18 : 8, 420 * k, 900, 1.2 * k, { angle: [190, 350], gravity: 650, rotate: true });
      burst(at, 'dot', [0xffb050, 0xff7a2a], big ? 14 : 6, 300 * k, 700, 0.9 * k, { gravity: 300 });
      for (let i = 0; i < (big ? 4 : 1); i++) puff({ x: at.x + rnd(-0.3, 0.3) * u, y: at.y + rnd(-0.1, 0.2) * u }, u * rnd(0.7, 1.1), { rise: u * 0.9, life: 1000, alpha: 0.55 });
    },
    smoke(at, u) {
      puff(at, u * 0.2, { rise: u * 0.12, life: 480, alpha: 0.4 });
    },
    dust(at, u) {
      ring(at, u * 1.1, 0xcbb89a, 380, { flat: true, from: 0.2, alpha: 0.65 });
      for (const s of [-1, 1]) puff({ x: at.x + s * u * 0.2, y: at.y }, u * 0.35, { rise: u * 0.12, life: 480, alpha: 0.4, tint: 0xcbb89a });
    },
    wound(at, u, sparks) {
      if (!room(4)) return;
      puff({ x: at.x + rnd(-0.1, 0.1) * u, y: at.y }, u * 0.38, { rise: u * 0.6, life: 1200, alpha: 0.55 });
      if (sparks) sparksAt({ x: at.x + rnd(-0.15, 0.15) * u, y: at.y + u * 0.05 }, u, 3, [0xffd27a, 0xff9a3a]);
    },
    weld(rect) {
      const cx = rect.left + rect.width / 2;
      animated(
        380,
        (g, t) => {
          const e = 1 - t;
          for (let i = 0; i < 3; i++) {
            const a = { x: cx + rnd(-0.32, 0.32) * rect.width, y: rect.top + rect.height * rnd(0.3, 0.9) };
            const b = { x: a.x + rnd(-0.3, 0.3) * rect.width, y: a.y + rnd(-0.3, 0.3) * rect.height };
            g.lineStyle(rect.height * 0.04, 0x7fc8ff, 0.5 * e);
            jag(g, a, b, rect.height * 0.06);
            g.lineStyle(rect.height * 0.014, 0xffffff, 0.95 * e);
            jag(g, a, b, rect.height * 0.05);
          }
        },
        { blend: true },
      );
      flare({ x: cx, y: rect.top + rect.height * 0.6 }, rect.height * 0.5, 0xbfe8ff, 360, 'glow');
      burst({ x: cx, y: rect.top + rect.height * 0.6 }, 'dot', [0xbfe8ff, 0xffffff], 8, 160 * (rect.height / 120), 420, 0.6 * (rect.height / 120));
    },
    rivets(rect) {
      const u = rect.height;
      for (let i = 0; i < 3; i++) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const p = Math.random() < 0.3 ? { x: rect.left + rect.width * rnd(0.3, 0.7), y: rect.top + u * 0.12 } : { x: rect.left + rect.width * (0.5 + side * 0.42), y: rect.top + u * rnd(0.35, 0.85) };
        wait(i * 80, () => {
          flare(p, u * 0.34, 0xfff0b0, 180);
          sparksAt(p, u, 5, [0xffe9a0, 0xffffff]);
        });
      }
    },
    aura(rect, color) {
      const c = { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.55 };
      if (!room(3)) return;
      const g = scene.add.image(c.x, c.y, 'glow').setTint(color).setBlendMode(ADD).setAlpha(0);
      const full = (rect.height * 1.9) / 64;
      g.setScale(full * 2.6);
      scene.tweens.add({ targets: g, scale: full, alpha: 1, duration: S(140), ease: 'Back.easeOut' });
      fadeOut(g, { alpha: 0, scale: full * 1.2 }, 520, 'Quad.easeIn', 200);
      const g2 = scene.add.image(c.x, c.y, 'glow').setTint(0xffffff).setBlendMode(ADD).setAlpha(0.7).setScale(full * 0.9);
      fadeOut(g2, { alpha: 0, scale: full * 0.5 }, 360, 'Quad.easeOut', 60);
      ring(c, rect.height * 1.8, color, 520, { from: 1.2, alpha: 1 });
      ring(c, rect.height * 1.2, 0xffffff, 420, { from: 1.6, alpha: 0.8, delay: 90 });
      burst({ x: c.x, y: rect.top + rect.height * 0.95 }, 'dot', [color, 0xffd27a, 0xffffff], 18, 170 * (rect.height / 120), 760, 1.1 * (rect.height / 120), { angle: [235, 305], gravity: -80 });
    },
    crackle(rect) {
      let n = 0;
      const mid = { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.5 };
      flare(mid, rect.height * 1.1, 0xff6a50, 420, 'glow');
      animated(520, (g) => {
        n++;
        if (n % 2 === 0) return;
        for (let i = 0; i < 14; i++) {
          const a = { x: rect.left + rect.width * rnd(0.15, 0.85), y: rect.top + rect.height * rnd(0.1, 0.95) };
          const b = { x: a.x + rnd(-0.3, 0.3) * rect.width, y: a.y + rnd(-0.14, 0.14) * rect.height };
          g.lineStyle(Math.max(3, rect.height * 0.05), 0xff5a3c, 0.5);
          jag(g, a, b, rect.height * 0.05, 4);
          g.lineStyle(Math.max(2, rect.height * 0.028), i % 2 ? 0xffffff : 0xffb0a0, 1);
          jag(g, a, b, rect.height * 0.04, 4);
        }
      }, { blend: true });
      sparksAt(mid, rect.height, 10, [0xff907b, 0xffffff]);
    },
    reticle(rect) {
      const c = { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.5 };
      const u = rect.height;
      animated(440, (g, t) => {
        const close = Math.min(1, t / 0.6);
        const r = lerp(u * 0.95, u * 0.38, 1 - (1 - close) * (1 - close));
        const a = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1;
        g.lineStyle(Math.max(2, u * 0.025), 0xffd27a, 0.95 * a).strokeCircle(c.x, c.y, r);
        const tick = u * 0.16;
        for (let i = 0; i < 4; i++) {
          const th = (Math.PI / 2) * i + close * 0.8;
          g.lineBetween(c.x + Math.cos(th) * (r - tick * 0.3), c.y + Math.sin(th) * (r - tick * 0.3), c.x + Math.cos(th) * (r + tick), c.y + Math.sin(th) * (r + tick));
        }
      });
    },
    heatFlash(rect) {
      const c = { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.5 };
      flare(c, rect.height * 1.5, 0xff7a2a, 300, 'glow');
      flare({ x: c.x, y: rect.top + rect.height * 0.2 }, rect.height * 0.9, 0xffd27a, 220, 'glow', 40);
    },
    hymn(box) {
      if (!room(4)) return;
      // A soft band of light, with a brighter core, travels from the outer edge toward the centre line.
      for (const [w, a, col] of [[0.5, 0.85, 0x4fd0c0], [0.26, 1, 0x9ff5e8], [0.1, 1, 0xffffff]] as const) {
        const band = scene.add.image(box.left - box.width * 0.1, box.top + box.height / 2, 'glow').setTint(col).setBlendMode(ADD).setAlpha(a);
        band.setScale((box.width * w) / 64, (box.height * 1.35) / 64);
        scene.tweens.add({ targets: band, x: box.right + box.width * 0.1, duration: S(900), ease: 'Sine.easeInOut', onComplete: () => band.destroy() });
      }
      const c = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      ring(c, box.width * 1.1, 0x7fe0d2, 900, { from: 0.1, alpha: 0.85 });
      ring(c, box.width * 0.7, 0xdffcf6, 700, { from: 0.1, alpha: 0.7, delay: 150 });
      for (let i = 0; i < 7; i++) {
        const x = lerp(box.left, box.right, (i + 0.5) / 7);
        wait(i * 90, () => {
          flare({ x, y: box.top + box.height * 0.55 }, 70, 0xbffcf2, 340);
          burst({ x, y: box.top + box.height * 0.8 }, 'dot', [0x7fe0d2, 0xdffcf6, 0xffffff], 8, 110, 1000, 1.1, { angle: [250, 290], gravity: -70 });
        });
      }
    },
    ventSweep(box, dir) {
      if (!room(4)) return;
      const x0 = dir === 1 ? box.left : box.right;
      const x1 = dir === 1 ? box.right : box.left;
      for (const [w, a] of [[0.4, 0.5], [0.2, 0.65]] as const) {
        const band = scene.add.image(x0, box.top + box.height / 2, 'glow').setTint(w > 0.3 ? 0xff5a1a : 0xffb050).setBlendMode(ADD).setAlpha(a);
        band.setScale((box.width * w) / 64, (box.height * 1.3) / 64);
        scene.tweens.add({ targets: band, x: x1, duration: S(520), ease: 'Quad.easeOut', onComplete: () => band.destroy() });
      }
      for (let i = 0; i < 5; i++) {
        const x = lerp(x0, x1, (i + 0.5) / 5);
        wait(i * 90, () => burst({ x, y: box.top + box.height * rnd(0.3, 0.75) }, 'dot', [0xffb36b, 0xd9472f, 0xf3efe3], 6, 150, 600, 1.1, { angle: [240, 300], gravity: -60 }));
      }
    },
    slow(factor, ms) {
      scene.tweens.timeScale = factor;
      scene.time.timeScale = factor;
      window.setTimeout(() => {
        if (gone) return;
        scene.tweens.timeScale = 1;
        scene.time.timeScale = 1;
      }, ms);
    },
    spark(at, color = 0xffd27a) {
      burst(at, 'dot', color, 12, 220, 320, 0.7);
    },
    vent(at) {
      if (!room(2)) return;
      const e = scene.add.particles(at.x, at.y, 'dot', {
        speed: { min: 50, max: 160 },
        angle: { min: 240, max: 300 },
        lifespan: S(700),
        scale: { start: 1.3, end: 0.1 },
        alpha: { start: 0.9, end: 0 },
        tint: [0xffb36b, 0xd9472f, 0xf3efe3],
        emitting: false,
        gravityY: -60,
      });
      e.explode(26);
      scene.time.delayedCall(S(700) + 100, () => e.destroy());
    },
    block(at) {
      burst(at, 'dot', 0xb9b0a4, 8, 150, 260, 0.5);
      ring(at, 60, 0xf3efe3, 260, { from: 0.15 });
    },
    load() {
      return scene.children.length;
    },
    destroy() {
      gone = true;
      for (const r of waiting) r();
      waiting.clear();
      gameRef?.destroy(true);
    },
  };

  // The canvas redraws every frame even when nothing is on it, and the browser has to blend it over the whole scene each
  // time. So the loop sleeps while the layer has been empty for a few seconds and wakes on any effect call.
  const loop = scene.game.loop;
  let lastCall = performance.now();
  let asleep = false;
  const wake = (): void => {
    lastCall = performance.now();
    if (asleep && !gone) {
      asleep = false;
      loop.wake();
    }
  };
  for (const key of Object.keys(fx) as (keyof Fx)[]) {
    const original = fx[key] as unknown as (...a: unknown[]) => unknown;
    if (typeof original !== 'function' || key === 'destroy' || key === 'load') continue;
    (fx as unknown as Record<string, unknown>)[key] = (...a: unknown[]): unknown => {
      wake();
      return original.apply(fx, a);
    };
  }
  const napper = window.setInterval(() => {
    if (gone) return window.clearInterval(napper);
    if (!asleep && performance.now() - lastCall > 3000 && scene.children.length === 0 && scene.tweens.getTweens().length === 0) {
      asleep = true;
      loop.sleep();
    }
  }, 700);
  const destroyFx = fx.destroy.bind(fx);
  fx.destroy = () => {
    window.clearInterval(napper);
    destroyFx();
  };

  return fx;
}
