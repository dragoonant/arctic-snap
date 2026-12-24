import { settings, stepMs } from './settings';
import { Pt } from './fx';

/** Motion for the figures on the board. All of it is cosmetic and is driven from the engine's events (rule 34). */
const rf = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
const live = (): boolean => !settings().reduceMotion && typeof Element.prototype.animate === 'function';
const bodyOf = (node: HTMLElement | undefined): HTMLElement | null => node?.querySelector<HTMLElement>('.fig-body') ?? null;
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

/** The figure winds up, lunges toward its target and returns. `ms` is the whole move. */
export function lunge(node: HTMLElement | undefined, from: Pt, to: Pt, ms: number, dart = false): void {
  const b = bodyOf(node);
  if (!b || !live()) return;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const r = rf();
  const reach = Math.min(44 * r, dist * 0.38);
  node?.classList.add('lunging');
  // A drone does not wind up: it darts most of the way out and straight back.
  const frames: Keyframe[] = dart
    ? [
        { transform: 'translate(0,0) scale(1,1)' },
        { transform: `translate(${ux * dist * 0.78}px,${uy * dist * 0.78}px) scale(1.1,.95)`, offset: 0.46, easing: 'ease-in' },
        { transform: `translate(${ux * dist * 0.82}px,${uy * dist * 0.82}px) scale(1.1,.95)`, offset: 0.54 },
        { transform: 'translate(0,0) scale(1,1)' },
      ]
    : [
        { transform: 'translate(0,0) scale(1,1)' },
        { transform: `translate(${-ux * 9 * r}px,${-uy * 3 * r}px) scale(.95,1.06)`, offset: 0.24 },
        { transform: `translate(${ux * reach}px,${uy * reach * 0.35}px) scale(1.07,.97)`, offset: 0.58 },
        { transform: 'translate(0,0) scale(1,1)' },
      ];
  const a = b.animate(frames, { duration: ms, easing: dart ? 'linear' : 'ease-in-out' });
  a.onfinish = () => node?.classList.remove('lunging');
}

/** A hit shoves the figure back, away from the centre line, and flashes it white. */
export function recoil(node: HTMLElement | undefined, side: 'player' | 'enemy', ms: number): void {
  node?.classList.add('flash');
  const b = bodyOf(node);
  if (!b || !live()) return;
  const dir = side === 'player' ? -1 : 1;
  const r = rf();
  b.animate(
    [
      { transform: 'translate(0,0) rotate(0)' },
      { transform: `translate(${dir * 13 * r}px,${-2 * r}px) rotate(${dir * 5}deg)`, offset: 0.25 },
      { transform: `translate(${dir * 5 * r}px,0) rotate(${dir * 1.5}deg)`, offset: 0.6 },
      { transform: 'translate(0,0) rotate(0)' },
    ],
    { duration: ms, easing: 'ease-out' },
  );
}

/** A blocked hit: a spark and a jolt of metal, no recoil. */
export function clank(node: HTMLElement | undefined, ms: number): void {
  node?.classList.add('clank');
  const b = bodyOf(node);
  if (!b || !live()) return;
  b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.035,.985)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: ms, easing: 'ease-out' });
}

function dust(host: HTMLElement, at: Pt, ms: number): void {
  const r = rf();
  for (const s of [-1, 1]) {
    const p = document.createElement('i');
    p.className = 'puff';
    p.style.left = `${at.x}px`;
    p.style.top = `${at.y}px`;
    host.append(p);
    const a = p.animate(
      [
        { transform: 'translate(0,0) scale(.4)', opacity: 0.9 },
        { transform: `translate(${s * 34 * r}px,${-4 * r}px) scale(1.5)`, opacity: 0 },
      ],
      { duration: ms, easing: 'ease-out' },
    );
    a.onfinish = () => p.remove();
  }
}

/** Deploy: a player machine drops in from above and lands with a squash; an enemy marches in from the edge. */
export function arrive(node: HTMLElement | undefined, host: HTMLElement, hostRect: DOMRect, ms: number): void {
  const b = bodyOf(node);
  if (!b || !node || !live()) return;
  const r = rf();
  const side = node.dataset.side;
  if (side === 'enemy') {
    const nr = node.getBoundingClientRect();
    const dist = Math.max(120 * r, hostRect.right - nr.left + 20 * r);
    const frames: Keyframe[] = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const ease = 1 - (1 - t) * (1 - t);
      frames.push({ transform: `translate(${dist * (1 - ease)}px,${-Math.abs(Math.sin(t * Math.PI * 4)) * 7 * r * (1 - t)}px) rotate(${Math.sin(t * Math.PI * 8) * 1.5}deg)`, opacity: Math.min(1, t * 6), offset: t });
    }
    b.animate(frames, { duration: ms, easing: 'linear' });
    return;
  }
  b.animate(
    [
      { transform: `translateY(${-170 * r}px) scale(1,1)`, opacity: 0, offset: 0 },
      { opacity: 1, offset: 0.12 },
      { transform: 'translateY(0) scale(1,1)', offset: 0.55, easing: 'ease-in' },
      { transform: 'translateY(0) scale(1.16,.8)', offset: 0.68 },
      { transform: 'translateY(0) scale(.97,1.05)', offset: 0.84 },
      { transform: 'translateY(0) scale(1,1)', opacity: 1, offset: 1 },
    ],
    { duration: ms, easing: 'ease-out' },
  );
  const s = node.querySelector('.sprite')?.getBoundingClientRect();
  if (s) setTimeout(() => dust(host, { x: s.left + s.width / 2 - hostRect.left, y: s.bottom - hostRect.top - 4 * r }, stepMs(380)), ms * 0.55);
}

/** Wave arrival at the start of a fight: everyone walks in from their own edge. */
export function walkIn(node: HTMLElement, hostRect: DOMRect, ms: number, delay: number): void {
  const b = bodyOf(node);
  if (!b || !live()) return;
  const r = rf();
  const nr = node.getBoundingClientRect();
  const enemy = node.dataset.side === 'enemy';
  const dist = enemy ? hostRect.right - nr.left + 10 * r : -(nr.right - hostRect.left) - 10 * r;
  const frames: Keyframe[] = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const ease = 1 - (1 - t) * (1 - t);
    frames.push({ transform: `translate(${dist * (1 - ease)}px,${-Math.abs(Math.sin(t * Math.PI * 5)) * 6 * r * (1 - t)}px)`, offset: t });
  }
  b.animate(frames, { duration: ms, delay, easing: 'linear', fill: 'backwards' });
}

/** Slide a figure from where its bay was to where it is now (a move, or the line closing up). */
export function slide(node: HTMLElement, dx: number, dy: number, ms: number): void {
  if (!live()) return;
  node.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'translate(0,0)' }], { duration: ms, easing: 'ease-in-out' });
}

/** A short steam burst from the top of an overheating machine. */
export function steam(host: HTMLElement, at: Pt, ms: number): void {
  if (!live()) return;
  const r = rf();
  for (let i = 0; i < 4; i++) {
    const p = document.createElement('i');
    p.className = 'puff';
    p.style.left = `${at.x + rnd(-14, 14) * r}px`;
    p.style.top = `${at.y}px`;
    host.append(p);
    const a = p.animate(
      [
        { transform: 'translate(0,0) scale(.5)', opacity: 0.95 },
        { transform: `translate(${rnd(-18, 18) * r}px,${-rnd(40, 70) * r}px) scale(${rnd(1.6, 2.4)})`, opacity: 0 },
      ],
      { duration: ms, delay: i * ms * 0.08, easing: 'ease-out', fill: 'backwards' },
    );
    a.onfinish = () => p.remove();
  }
}

/** The shooter is shoved back by its own weapon: `px` design pixels. */
export function kick(node: HTMLElement | undefined, dir: 1 | -1, px: number, ms: number): void {
  const b = bodyOf(node);
  if (!b || !live()) return;
  const r = rf();
  b.animate(
    [
      { transform: 'translate(0,0) rotate(0)' },
      { transform: `translate(${-dir * px * r}px,${-px * 0.1 * r}px) rotate(${-dir * px * 0.28}deg)`, offset: 0.2 },
      { transform: 'translate(0,0) rotate(0)' },
    ],
    { duration: ms, easing: 'ease-out' },
  );
}

/** A short white flash of the picture itself (a heavy hit). */
export function flashWhite(node: HTMLElement | undefined, ms: number): void {
  const img = node?.querySelector<HTMLElement>('.sprite .figrig:not(.hidden), .sprite>img.cut, .sprite .fig-standin');
  if (!img || !live()) return;
  img.animate([{ filter: 'brightness(6) saturate(0) drop-shadow(0 0 8px #fff)' }, { filter: 'brightness(2) saturate(.3)', offset: 0.5 }, { filter: 'brightness(1) saturate(1) drop-shadow(0 2rem 1rem rgba(0,0,0,.45))' }], { duration: ms, easing: 'ease-out' });
}

/** The machine rings like a struck bell (a sonic hit). */
export function wobble(node: HTMLElement | undefined, ms: number): void {
  const b = bodyOf(node);
  if (!b || !live()) return;
  const frames: Keyframe[] = [];
  const n = 8;
  for (let i = 0; i <= n; i++) frames.push({ transform: `translateX(${Math.sin(i * 2.1) * (1 - i / n) * 5 * rf()}px) rotate(${Math.sin(i * 2.1) * (1 - i / n) * 3}deg)`, offset: i / n });
  b.animate(frames, { duration: ms, easing: 'linear' });
}

/** Shakes a whole element (the board). `px` is in design pixels and `ms` the whole shake. */
export function shake(node: HTMLElement | null | undefined, px: number, ms: number): void {
  if (!node || !live() || px <= 0) return;
  const r = rf();
  const frames: Keyframe[] = [];
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const k = 1 - i / n;
    frames.push({ transform: i === n ? 'translate(0,0)' : `translate(${rnd(-1, 1) * px * r * k}px,${rnd(-1, 1) * px * r * k * 0.7}px)`, offset: i / n });
  }
  node.animate(frames, { duration: ms, easing: 'linear' });
}

/** Normalised box of the opaque part of a cut-out (fractions of the square figure box it is drawn in), cached by picture. */
const bounds = new Map<string, { x0: number; y0: number; x1: number; y1: number }>();
const FALLBACK = { x0: 0.12, y0: 0.04, x1: 0.88, y1: 1 };

/** Looks at a picture once so a later break-apart can cut along the machine and not the empty margin around it. */
export function primeBounds(src: string | undefined): void {
  if (!src || bounds.has(src)) return;
  bounds.set(src, FALLBACK);
  const img = new Image();
  img.onload = () => {
    try {
      const w = 64;
      const hh = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = hh;
      const g = c.getContext('2d');
      if (!g) return;
      g.drawImage(img, 0, 0, w, hh);
      const d = g.getImageData(0, 0, w, hh).data;
      let x0 = w;
      let x1 = 0;
      let y0 = hh;
      let y1 = 0;
      for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
      if (x1 <= x0 || y1 <= y0) return;
      // The picture is contained in the square box, bottom-centred.
      const aspect = img.naturalWidth / img.naturalHeight;
      const iw = aspect >= 1 ? 1 : aspect;
      const ih = aspect >= 1 ? 1 / aspect : 1;
      const ox = (1 - iw) / 2;
      const oy = 1 - ih;
      bounds.set(src, { x0: ox + (x0 / w) * iw, x1: ox + ((x1 + 1) / w) * iw, y0: oy + (y0 / hh) * ih, y1: oy + ((y1 + 1) / hh) * ih });
    } catch {
      // Keep the fallback box.
    }
  };
  img.src = src;
}

export interface BreakHooks {
  /** Called along each flying piece so the effects layer can leave smoke behind it. */
  trail?: (at: Pt) => void;
}

/**
 * The destroyed machine comes apart: its own picture is cut into head, torso, two arms and two legs,
 * and each piece is thrown with its own speed and spin, falls under gravity, bounces once on the deck and fades.
 * `rect` is where the figure stood, relative to `host`.
 */
export function breakApart(host: HTMLElement, rect: DOMRect, src: string | undefined, flip: boolean, ms: number, hooks: BreakHooks = {}): void {
  if (!live() || !src) return;
  primeBounds(src);
  const bb0 = bounds.get(src) ?? FALLBACK;
  const bb = flip ? { x0: 1 - bb0.x1, x1: 1 - bb0.x0, y0: bb0.y0, y1: bb0.y1 } : bb0;
  const W = bb.x1 - bb.x0;
  const H = bb.y1 - bb.y0;
  const k = rect.height / 120;
  const jit = (): number => rnd(-0.035, 0.035);
  const xs = [0, 0.3, 0.5, 0.7, 1];
  const ys = [0, 0.24, 0.6, 1];
  const G = xs.map((x, xi) => ys.map((y, yi) => ({ x: x + (xi > 0 && xi < 4 ? jit() : 0), y: y + (yi > 0 && yi < 3 ? jit() : 0) })));
  const parts: [number, number][][] = [
    [[1, 0], [3, 0], [3, 1], [1, 1]],
    [[1, 1], [3, 1], [3, 2], [2, 2], [1, 2]],
    [[0, 0], [1, 0], [1, 1], [1, 2], [0, 2]],
    [[3, 0], [4, 0], [4, 2], [3, 2], [3, 1]],
    [[0, 2], [1, 2], [2, 2], [2, 3], [0, 3]],
    [[2, 2], [3, 2], [4, 2], [4, 3], [2, 3]],
  ];
  const box = document.createElement('div');
  box.className = 'shards';
  box.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`;
  host.append(box);
  let left = parts.length;
  const T = ms / 1000;
  const g = 1500 * k;
  const N = 26;
  const floor = rect.height * 0.985;
  for (const poly of parts) {
    const pts = poly.map(([xi, yi]) => G[xi][yi]);
    const cx = pts.reduce((n, p) => n + p.x, 0) / pts.length;
    const cy = pts.reduce((n, p) => n + p.y, 0) / pts.length;
    const bottom = (bb.y0 + Math.max(...pts.map((p) => p.y)) * H) * rect.height;
    const clip = pts.map((p) => `${((bb.x0 + p.x * W) * 100).toFixed(1)}% ${((bb.y0 + p.y * H) * 100).toFixed(1)}%`).join(',');
    const s = document.createElement('div');
    s.className = 'shard';
    s.style.cssText = `inset:0;clip-path:polygon(${clip});transform-origin:${((bb.x0 + cx * W) * 100).toFixed(1)}% ${((bb.y0 + cy * H) * 100).toFixed(1)}%`;
    const pic = document.createElement('div');
    pic.style.cssText = `position:absolute;inset:0;background:url(${src}) 50% 100%/contain no-repeat;${flip ? 'transform:scaleX(-1)' : ''}`;
    s.append(pic);
    box.append(s);
    // Fling from the middle of the body: heads and arms fly furthest, legs stay low.
    let vx = (cx - 0.5) * rnd(500, 820) * k + rnd(-70, 70) * k;
    let vy = -rnd(220, 400) * k * (cy < 0.3 ? 1.25 : cy > 0.7 ? 0.55 : 0.9);
    let spin = rnd(-520, 520) * (cy > 0.7 ? 0.4 : 1);
    let x = 0;
    let y = 0;
    let rot = 0;
    let bounced = false;
    const frames: Keyframe[] = [];
    const room = floor - bottom;
    for (let i = 0; i <= N; i++) {
      const t = (T * i) / N;
      frames.push({ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`, opacity: i / N < 0.72 ? 1 : 1 - (i / N - 0.72) / 0.28, offset: i / N });
      if (i >= 2 && i <= 14 && i % 3 === 0 && hooks.trail) {
        const pt = { x: rect.left + (bb.x0 + cx * W) * rect.width + x, y: rect.top + (bb.y0 + cy * H) * rect.height + y };
        setTimeout(() => hooks.trail?.(pt), t * 1000);
      }
      const dt = T / N;
      vy += g * dt;
      x += vx * dt;
      y += vy * dt;
      rot += spin * dt;
      if (y > room) {
        y = room;
        if (!bounced && vy > 40) {
          bounced = true;
          vy = -vy * 0.34;
          vx *= 0.6;
          spin *= 0.5;
        } else {
          vy = 0;
          vx *= 0.7;
          spin *= 0.5;
        }
      }
    }
    const a = s.animate(frames, { duration: ms, delay: rnd(0, ms * 0.04), easing: 'linear', fill: 'both' });
    a.onfinish = () => {
      s.remove();
      if (--left <= 0) box.remove();
    };
  }
}

export interface CutIn {
  /** The portrait picture, when the pilot has one. */
  pic?: string;
  /** Pilot name, used on the plate when there is no picture. */
  pilot: string;
  skill: string;
  enemy: boolean;
  ms: number;
}

/** A pilot cut-in: a diagonal band slides across with the pilot's portrait, speed lines and the skill's name. */
export function cutIn(host: HTMLElement, o: CutIn): void {
  const el = document.createElement('div');
  el.className = `cutin${o.enemy ? ' foe' : ''}`;
  el.setAttribute('aria-hidden', 'true');
  const band = document.createElement('i');
  band.className = 'ci-band';
  const lines = document.createElement('i');
  lines.className = 'ci-lines';
  const pic = document.createElement('div');
  pic.className = 'ci-pic';
  if (o.pic) {
    const img = document.createElement('img');
    img.src = o.pic;
    img.alt = '';
    img.draggable = false;
    pic.append(img);
  } else {
    const plate = document.createElement('b');
    plate.className = 'ci-plate';
    plate.textContent = o.pilot;
    pic.append(plate);
  }
  const text = document.createElement('div');
  text.className = 'ci-text';
  const who = document.createElement('span');
  who.textContent = o.pilot;
  const name = document.createElement('b');
  name.textContent = o.skill;
  text.append(who, name);
  el.append(band, lines, pic, text);
  host.append(el);
  const done = (): void => el.remove();
  if (settings().reduceMotion || !el.animate) {
    // No sliding: it fades in and out.
    if (!el.animate) return void setTimeout(done, o.ms);
    el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: o.ms }).onfinish = done;
    return;
  }
  const from = o.enemy ? 110 : -110;
  el.animate(
    [
      { transform: `translateX(${from}%)`, offset: 0, easing: 'cubic-bezier(.1,.8,.2,1)' },
      { transform: 'translateX(0)', offset: 0.28 },
      { transform: `translateX(${-from * 0.04}%)`, offset: 0.78, easing: 'ease-in' },
      { transform: `translateX(${-from}%)`, offset: 1 },
    ],
    { duration: o.ms, fill: 'both' },
  ).onfinish = done;
  pic.animate([{ transform: `translateX(${from * 0.6}%)` }, { transform: 'translateX(0)', offset: 0.3 }, { transform: 'translateX(0)' }], { duration: o.ms, easing: 'ease-out' });
  text.animate([{ transform: `translateX(${-from * 0.8}%)`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1, offset: 0.34 }, { transform: 'translateX(0)', opacity: 1 }], { duration: o.ms, easing: 'ease-out' });
  lines.animate([{ backgroundPositionX: '0px' }, { backgroundPositionX: `${from > 0 ? -400 : 400}px` }], { duration: o.ms, easing: 'linear' });
}
