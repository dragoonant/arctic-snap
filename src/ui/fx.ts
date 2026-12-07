import type PhaserNS from 'phaser';
import { stepMs } from './settings';

export interface Pt {
  x: number;
  y: number;
}

/** Effects layer over the fight board: a transparent Phaser canvas that never takes pointer input. */
export interface Fx {
  strike(from: Pt, to: Pt, color?: number, blocked?: boolean): Promise<void>;
  spark(at: Pt, color?: number): void;
  shatter(at: Pt, color?: number): void;
  vent(at: Pt): void;
  block(at: Pt): void;
  destroy(): void;
}

/** Lazy: Phaser is a large chunk, so the title screen does not wait for it. */
export async function createFx(host: HTMLElement): Promise<Fx> {
  const Phaser = (await import('phaser')).default as typeof PhaserNS;
  let scene!: PhaserNS.Scene;
  let gameRef: PhaserNS.Game | undefined;
  const ready = new Promise<void>((resolve) => {
    class FxScene extends Phaser.Scene {
      constructor() {
        super('fx');
      }
      create(): void {
        scene = this;
        const g = this.make.graphics({ x: 0, y: 0 }, false);
        g.fillStyle(0xffffff).fillCircle(5, 5, 5);
        g.generateTexture('dot', 10, 10);
        g.clear().fillStyle(0xffffff).fillTriangle(0, 10, 6, 0, 12, 10);
        g.generateTexture('shard', 12, 10);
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

  const burst = (at: Pt, tex: string, color: number, count: number, speed: number, life: number, scale: number): void => {
    const e = scene.add.particles(at.x, at.y, tex, {
      speed: { min: speed * 0.4, max: speed },
      angle: { min: 0, max: 360 },
      lifespan: stepMs(life),
      scale: { start: scale, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: color,
      emitting: false,
      gravityY: 160,
    });
    e.explode(count);
    scene.time.delayedCall(stepMs(life) + 100, () => e.destroy());
  };

  return {
    strike(from, to, color = 0xf2a929, blocked = false) {
      return new Promise<void>((resolve) => {
        const g = scene.add.graphics();
        const proxy = { t: 0 };
        const end = blocked ? 0.86 : 1;
        scene.tweens.add({
          targets: proxy,
          t: 1,
          duration: stepMs(230),
          ease: 'Cubic.easeIn',
          onUpdate: () => {
            const a = Math.max(0, proxy.t - 0.3) * end;
            const b = proxy.t * end;
            g.clear();
            g.lineStyle(9, color, 0.35).lineBetween(from.x + (to.x - from.x) * a, from.y + (to.y - from.y) * a, from.x + (to.x - from.x) * b, from.y + (to.y - from.y) * b);
            g.lineStyle(4, 0xfff4d6, 1).lineBetween(from.x + (to.x - from.x) * a, from.y + (to.y - from.y) * a, from.x + (to.x - from.x) * b, from.y + (to.y - from.y) * b);
          },
          onComplete: () => {
            g.destroy();
            resolve();
          },
        });
      });
    },
    spark(at, color = 0xffd27a) {
      burst(at, 'dot', color, 12, 220, 320, 0.7);
    },
    shatter(at, color = 0xcfc3a4) {
      burst(at, 'shard', color, 26, 340, 620, 1.1);
      burst(at, 'dot', 0x2a211b, 10, 200, 520, 0.8);
    },
    vent(at) {
      const e = scene.add.particles(at.x, at.y, 'dot', {
        speed: { min: 50, max: 160 },
        angle: { min: 240, max: 300 },
        lifespan: stepMs(700),
        scale: { start: 1.3, end: 0.1 },
        alpha: { start: 0.9, end: 0 },
        tint: [0xffb36b, 0xd9472f, 0xf3efe3],
        emitting: false,
        gravityY: -60,
      });
      e.explode(26);
      scene.time.delayedCall(stepMs(700) + 100, () => e.destroy());
    },
    block(at) {
      burst(at, 'dot', 0xb9b0a4, 8, 150, 260, 0.5);
      const ring = scene.add.circle(at.x, at.y, 8).setStrokeStyle(4, 0xf3efe3, 0.9);
      scene.tweens.add({ targets: ring, scale: 4, alpha: 0, duration: stepMs(260), onComplete: () => ring.destroy() });
    },
    destroy() {
      gameRef?.destroy(true);
    },
  };
}
