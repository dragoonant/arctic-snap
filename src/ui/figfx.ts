import { settings, stepMs } from './settings';
import { Pt } from './fx';

/** Motion for the figures on the board. All of it is cosmetic and is driven from the engine's events (rule 34). */
const rf = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
const live = (): boolean => !settings().reduceMotion && typeof Element.prototype.animate === 'function';
const bodyOf = (node: HTMLElement | undefined): HTMLElement | null => node?.querySelector<HTMLElement>('.fig-body') ?? null;
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

/** The figure winds up, lunges toward its target and returns. `ms` is the whole move. */
export function lunge(node: HTMLElement | undefined, from: Pt, to: Pt, ms: number): void {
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
  const a = b.animate(
    [
      { transform: 'translate(0,0) scale(1,1)' },
      { transform: `translate(${-ux * 9 * r}px,${-uy * 3 * r}px) scale(.95,1.06)`, offset: 0.24 },
      { transform: `translate(${ux * reach}px,${uy * reach * 0.35}px) scale(1.07,.97)`, offset: 0.58 },
      { transform: 'translate(0,0) scale(1,1)' },
    ],
    { duration: ms, easing: 'ease-in-out' },
  );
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

/** Triangles that tile a unit square, jittered, as CSS polygon strings. */
function pieces(): { poly: string; cx: number; cy: number }[] {
  const cols = 3;
  const rows = 3;
  const pt: [number, number][][] = [];
  for (let y = 0; y <= rows; y++) {
    pt[y] = [];
    for (let x = 0; x <= cols; x++) pt[y][x] = [(x / cols) * 100 + (x > 0 && x < cols ? rnd(-9, 9) : 0), (y / rows) * 100 + (y > 0 && y < rows ? rnd(-9, 9) : 0)];
  }
  const out: { poly: string; cx: number; cy: number }[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const a = pt[y][x];
      const b = pt[y][x + 1];
      const c = pt[y + 1][x + 1];
      const d = pt[y + 1][x];
      const tris = Math.random() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      for (const t of tris) {
        const f = (p: [number, number]): string => `${p[0].toFixed(1)}% ${p[1].toFixed(1)}%`;
        out.push({ poly: `polygon(${f(t[0] as [number, number])},${f(t[1] as [number, number])},${f(t[2] as [number, number])})`, cx: (t[0][0] + t[1][0] + t[2][0]) / 3, cy: (t[0][1] + t[1][1] + t[2][1]) / 3 });
      }
    }
  }
  return out;
}

/**
 * The destroyed machine breaks into shards cut from its own picture, which fall apart and fade.
 * `rect` is where the figure stood, relative to `host`.
 */
export function shatterFigure(host: HTMLElement, rect: DOMRect, src: string | undefined, flip: boolean, ms: number): void {
  if (!live() || !src) return;
  const r = rf();
  const box = document.createElement('div');
  box.className = 'shards';
  box.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`;
  host.append(box);
  let left = 0;
  const done = (): void => {
    if (++left >= parts.length) box.remove();
  };
  const parts = pieces();
  for (const p of parts) {
    const s = document.createElement('div');
    s.className = 'shard';
    s.style.cssText = `inset:0;clip-path:${p.poly}`;
    const pic = document.createElement('div');
    pic.style.cssText = `position:absolute;inset:0;background:url(${src}) 50% 100%/contain no-repeat;${flip ? 'transform:scaleX(-1)' : ''}`;
    s.append(pic);
    box.append(s);
    const ox = (flip ? 100 - p.cx : p.cx) - 50;
    const oy = p.cy - 60;
    const dist = rnd(0.35, 0.8);
    const a = s.animate(
      [
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${ox * dist * 0.7 * r}px,${(oy * dist * 0.4 - 6) * r}px) rotate(${rnd(-25, 25)}deg)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${ox * dist * 1.1 * r}px,${(oy * dist * 0.4 + rnd(50, 95)) * r}px) rotate(${rnd(-110, 110)}deg)`, opacity: 0 },
      ],
      { duration: ms, delay: rnd(0, ms * 0.12), easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' },
    );
    a.onfinish = done;
  }
  dust(host, { x: rect.left + rect.width / 2, y: rect.bottom - 6 * r }, ms * 0.6);
}
