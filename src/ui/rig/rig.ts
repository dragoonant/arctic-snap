import { settings } from '../settings';
import { KITS, PartDef, Recipe, Slot, partSrc } from './kits';

/**
 * A figure built from separate pieces and moved at its joints (D23, D25).
 *
 * The pieces are flat siblings, placed each frame from a small set of pose numbers: where the hips are,
 * how far the body leans, the angle of each shoulder and elbow, where each foot stands. The legs are
 * solved backwards from the feet, so feet stay planted while the body moves. `turn` shifts head, chest,
 * back unit and far arm against each other, which reads as the body turning a little.
 *
 * All of it is cosmetic. Nothing here knows the rules.
 */

/** The stage is a square this many units on a side; the figure stands on GROUND, centred. */
const STAGE = 1000;
const GROUND = 965;
const FILL = 0.9;
const DEG = Math.PI / 180;

export type RigAction = 'fire' | 'strike' | 'hit' | 'march';

export interface Rig {
  el: HTMLElement;
  /** Plays one move over the idle motion. */
  play(action: RigAction): void;
  /** Turns the head and body toward a point on the page. */
  lookAt(clientX: number, clientY: number): void;
  /** The pieces fly apart and lie where they fall until `rebuild`. */
  breakApart(): void;
  rebuild(): void;
  destroy(): void;
  /** How many pieces the figure is made of. */
  readonly pieces: number;
}

interface Pose {
  shift: number;
  bob: number;
  lean: number;
  breath: number;
  turn: number;
  nod: number;
  shN: number;
  elN: number;
  shF: number;
  elF: number;
  /** Weapon angle against level, and how far it has kicked back along its barrel. */
  wpn: number;
  kick: number;
  /** How far the back unit has kicked. */
  backKick: number;
  footN: [number, number];
  footF: [number, number];
}

type Delta = Partial<Omit<Pose, 'footN' | 'footF'>> & { footN?: [number, number]; footF?: [number, number] };

interface Piece {
  key: string;
  def: PartDef;
  el: HTMLElement;
  /** Piece size on the stage. */
  w: number;
  h: number;
  far: boolean;
  // Where it is now: its pivot on the stage, the pivot inside the piece, and its angle.
  px: number;
  py: number;
  ox: number;
  oy: number;
  ang: number;
  // Loose-piece motion after a break-apart.
  vx: number;
  vy: number;
  va: number;
  rest: boolean;
}

const ease = (u: number): number => u * u * (3 - 2 * u);
/** Rises from 0 to 1 between a and b, 0 before and 1 after. */
const ramp = (u: number, a: number, b: number): number => (u <= a ? 0 : u >= b ? 1 : ease((u - a) / (b - a)));
/** 0, up to 1 at `peak`, back to 0 at `end`. */
const pulse = (u: number, start: number, peak: number, end: number): number => (u <= start || u >= end ? 0 : u < peak ? ease((u - start) / (peak - start)) : 1 - ease((u - peak) / (end - peak)));
/** A jolt at `at` that dies away. */
const jolt = (u: number, at: number, fall: number): number => (u < at ? 0 : Math.exp(-(u - at) / fall));

const ACTIONS: Record<RigAction, { ms: number; pose: (u: number, armed: boolean) => Delta }> = {
  fire: {
    ms: 900,
    pose: (u, armed) => {
      const brace = pulse(u, 0, 0.2, 0.9);
      const j = jolt(u, 0.25, 0.09);
      const bang = u >= 0.25 ? j : 0;
      return armed
        ? { lean: -3 * DEG * brace + 6 * DEG * bang, bob: 10 * brace, shN: 8 * DEG * brace - 10 * DEG * bang, elN: 6 * DEG * brace, kick: 34 * bang, wpn: 5 * DEG * bang, shift: 14 * bang, nod: -4 * DEG * bang }
        : { lean: -7 * DEG * brace + 9 * DEG * bang, bob: 16 * brace, backKick: 30 * bang, shift: 18 * bang, shN: -12 * DEG * brace, shF: -12 * DEG * brace, nod: 5 * DEG * brace - 6 * DEG * bang };
    },
  },
  strike: {
    ms: 820,
    pose: (u) => {
      const wind = pulse(u, 0, 0.3, 0.46);
      const swing = pulse(u, 0.34, 0.52, 1);
      return { lean: 8 * DEG * wind - 13 * DEG * swing, shift: 26 * wind - 70 * swing, bob: 12 * wind + 8 * swing, shN: -55 * DEG * wind + 80 * DEG * swing, elN: 35 * DEG * wind - 25 * DEG * swing, shF: 20 * DEG * wind - 30 * DEG * swing, turn: -0.5 * swing, footN: [-30 * swing, 0], nod: 4 * DEG * swing };
    },
  },
  hit: {
    ms: 620,
    pose: (u) => {
      const j = jolt(u, 0, 0.22) * (1 - ramp(u, 0.7, 1));
      const wob = Math.sin(u * 22) * j;
      return { lean: 11 * DEG * j + 1.5 * DEG * wob, shift: 34 * j, bob: 12 * j, nod: -9 * DEG * j, shN: -28 * DEG * j, shF: -22 * DEG * j, elN: 18 * DEG * j, elF: 14 * DEG * j, turn: 0.6 * j, wpn: -8 * DEG * j };
    },
  },
  march: {
    ms: 1800,
    pose: (u) => {
      const env = pulse(u, 0, 0.12, 1) > 0 ? Math.min(1, ramp(u, 0, 0.1), 1 - ramp(u, 0.9, 1)) : 0;
      const ph = u * 6 * Math.PI;
      const lift = (p: number): number => Math.max(0, Math.sin(p)) * 46 * env;
      const stride = (p: number): number => Math.cos(p) * 22 * env;
      return { bob: -Math.abs(Math.sin(ph)) * 10 * env + 8 * env, lean: -2 * DEG * env + Math.sin(ph) * 1.5 * DEG * env, shift: Math.sin(ph) * 6 * env, footN: [stride(ph), -lift(ph)], footF: [stride(ph + Math.PI), -lift(ph + Math.PI)], shN: Math.sin(ph + Math.PI) * 14 * DEG * env, shF: Math.sin(ph) * 14 * DEG * env };
    },
  },
};

// One clock for every figure on the page.
const live = new Set<{ tick: (now: number) => void }>();
let raf = 0;
function loop(now: number): void {
  for (const r of live) r.tick(now);
  raf = live.size ? requestAnimationFrame(loop) : 0;
}

export function createRig(recipe: Recipe): Rig {
  const part = (kit: string | null | undefined, slot: Slot): PartDef | null => (kit ? (KITS[kit]?.parts[slot] ?? null) : null);
  const stage = document.createElement('div');
  stage.className = 'rig-stage';
  const shadow = document.createElement('i');
  shadow.className = 'rig-shadow';
  stage.append(shadow);
  const el = document.createElement('div');
  el.className = 'rig';
  el.append(stage);

  const paint = recipe.paint ?? {};
  const tint = `${paint.hue ? `hue-rotate(${paint.hue}deg) ` : ''}${paint.sat !== undefined && paint.sat !== 1 ? `saturate(${paint.sat}) ` : ''}`;
  const pieces: Piece[] = [];
  let fit = 1;
  const make = (key: string, kit: string | null | undefined, slot: Slot, z: number, far = false): Piece | null => {
    const def = part(kit, slot);
    const src = kit ? partSrc(kit, slot) : undefined;
    if (!def || !src) return null;
    const node = document.createElement('div');
    node.className = 'rig-part';
    node.dataset.part = key;
    node.style.zIndex = String(z);
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.draggable = false;
    if (def.flip) img.style.transform = 'scaleX(-1)';
    const light = (paint.light ?? 1) * (far ? 0.66 : 1);
    // Weapons keep their own colours: a repaint is for armour.
    img.style.filter = `${slot === 'weapon' ? '' : tint}${light !== 1 ? `brightness(${light})` : ''}`.trim();
    node.append(img);
    stage.append(node);
    const p: Piece = { key, def, el: node, w: 0, h: 0, far, px: 0, py: 0, ox: 0, oy: 0, ang: 0, vx: 0, vy: 0, va: 0, rest: false };
    pieces.push(p);
    return p;
  };

  // Back to front.
  const back = make('back', recipe.back, 'back', 1);
  const upF = make('upperarm-far', recipe.arms, 'upperarm', 2, true);
  const foF = make('forearm-far', recipe.arms, 'forearm', 3, true);
  const thF = make('thigh-far', recipe.legs, 'thigh', 4, true);
  const shinF = make('shin-far', recipe.legs, 'shin', 5, true);
  const hips = make('hips', recipe.hips, 'hips', 6)!;
  const thN = make('thigh-near', recipe.legs, 'thigh', 7);
  const shinN = make('shin-near', recipe.legs, 'shin', 8);
  const chest = make('chest', recipe.chest, 'chest', 9)!;
  const head = make('head', recipe.head, 'head', 10);
  const weapon = make('weapon', recipe.weapon, 'weapon', 11);
  const upN = make('upperarm-near', recipe.arms, 'upperarm', 12);
  const foN = make('forearm-near', recipe.arms, 'forearm', 13);
  const armed = !!weapon;

  /** A joint's place inside its piece, in stage units. */
  const local = (p: Piece, name: string): [number, number] => {
    const a = p.def.at[name] ?? [0.5, 0.5];
    return [(p.def.flip ? 1 - a[0] : a[0]) * p.w, a[1] * p.h];
  };
  /** Puts a piece's joint `pivot` at (x, y), turned by `ang`. */
  const put = (p: Piece, pivot: string, x: number, y: number, ang: number): void => {
    const [ox, oy] = local(p, pivot);
    p.px = x;
    p.py = y;
    p.ox = ox;
    p.oy = oy;
    p.ang = ang;
  };
  /** Where a placed piece's joint is on the stage. */
  const joint = (p: Piece, name: string): [number, number] => {
    const [lx, ly] = local(p, name);
    const dx = lx - p.ox;
    const dy = ly - p.oy;
    const c = Math.cos(p.ang);
    const s = Math.sin(p.ang);
    return [p.px + dx * c - dy * s, p.py + dx * s + dy * c];
  };
  /** The run from one joint of a piece to another, as drawn: length and direction. */
  const span = (p: Piece, from: string, to: string): { len: number; dir: number } => {
    const a = local(p, from);
    const b = local(p, to);
    return { len: Math.hypot(b[0] - a[0], b[1] - a[1]), dir: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  };

  const size = (): void => {
    for (const p of pieces) {
      const s = p.def.s;
      p.w = p.def.w * (typeof s === 'number' ? s : s[0]) * fit;
      p.h = p.def.h * (typeof s === 'number' ? s : s[1]) * fit;
      p.el.style.width = `${p.w}px`;
      p.el.style.height = `${p.h}px`;
    }
  };

  // Stance, measured once the pieces have a size: the thigh a little forward, the shin as drawn so the
  // foot is flat. `stride` is how far the foot then stands from the hip joint, `hipDrop` how far below it.
  const KNEE = 8 * DEG;
  let hipDrop = 0;
  let stride = 0;
  const measure = (): void => {
    if (!thN || !shinN) return;
    const t = span(thN, 'top', 'end');
    const s = span(shinN, 'top', 'sole');
    stride = t.len * Math.cos(t.dir + KNEE) + s.len * Math.cos(s.dir);
    hipDrop = t.len * Math.sin(t.dir + KNEE) + s.len * Math.sin(s.dir);
  };

  const restPose = (): Pose => ({
    shift: 0,
    bob: 0,
    lean: 0,
    breath: 0,
    turn: 0,
    nod: 0,
    shN: (armed ? 18 : -6) * DEG,
    elN: (armed ? 72 : 14) * DEG,
    shF: (armed ? 30 : 8) * DEG,
    elF: (armed ? 52 : 16) * DEG,
    wpn: 0,
    kick: 0,
    backKick: 0,
    footN: [0, 0],
    footF: [0, 0],
  });

  /** Solves one leg from its hip joint down to where the foot stands. */
  const leg = (thigh: Piece | null, shin: Piece | null, hip: [number, number], foot: [number, number]): void => {
    if (!thigh || !shin) return;
    const a = span(thigh, 'top', 'end');
    const b = span(shin, 'top', 'sole');
    let dx = foot[0] - hip[0];
    let dy = foot[1] - hip[1];
    let d = Math.hypot(dx, dy) || 1;
    const reach = Math.min(Math.max(d, Math.abs(a.len - b.len) + 1), a.len + b.len - 0.5);
    dx *= reach / d;
    dy *= reach / d;
    d = reach;
    const base = Math.atan2(dy, dx);
    const open = Math.acos(Math.min(1, Math.max(-1, (a.len * a.len + d * d - b.len * b.len) / (2 * a.len * d))));
    // Of the two ways the knee can bend, take the one that points it the way the machine faces (left).
    const dir = Math.cos(base + open) < Math.cos(base - open) ? base + open : base - open;
    put(thigh, 'top', hip[0], hip[1], dir - a.dir);
    const knee = joint(thigh, 'end');
    put(shin, 'top', knee[0], knee[1], Math.atan2(hip[1] + dy - knee[1], hip[0] + dx - knee[0]) - b.dir);
  };

  const arm = (upper: Piece | null, fore: Piece | null, socket: [number, number], sh: number, elbow: number, lean: number): void => {
    if (!upper) return;
    put(upper, 'top', socket[0], socket[1], lean + sh);
    if (!fore) return;
    const e = joint(upper, 'end');
    put(fore, 'top', e[0], e[1], lean + sh + elbow);
  };

  const solve = (q: Pose): void => {
    const cx = STAGE / 2 + q.shift;
    const hipsLean = q.lean * 0.3;
    // Hips: found so that the near hip joint sits `hipDrop` above the ground.
    put(hips, 'waist', cx, 0, hipsLean);
    const probe = joint(hips, 'legN');
    put(hips, 'waist', cx, GROUND - hipDrop - probe[1] + q.bob, hipsLean);
    const hipN = joint(hips, 'legN');
    const hipF = joint(hips, 'legF');
    const homeN = STAGE / 2 + (hipN[0] - cx) + stride;
    const homeF = STAGE / 2 + (hipF[0] - cx) + stride;
    leg(thN, shinN, hipN, [homeN + q.footN[0], GROUND + q.footN[1]]);
    // The far foot stands as far above the near one as its hip joint does, so both legs keep the same bend.
    leg(thF, shinF, hipF, [homeF + q.footF[0], GROUND + (hipF[1] - hipN[1]) + q.footF[1]]);
    const waist = joint(hips, 'waist');
    put(chest, 'waist', waist[0] + q.turn * 5 * fit, waist[1] - q.breath * 5 * fit, q.lean);
    if (head) {
      const n = joint(chest, 'neck');
      put(head, 'neck', n[0] + q.turn * 13 * fit, n[1] - q.breath * 3 * fit, q.lean * 0.7 + q.nod + q.turn * 1.5 * DEG);
    }
    if (back) {
      const m = joint(chest, 'back');
      put(back, 'mount', m[0] - q.turn * 16 * fit + q.backKick * fit * Math.cos(q.lean), m[1] - q.breath * 2 * fit, q.lean - q.backKick * 0.004);
    }
    const sN = joint(chest, 'armN');
    const sF = joint(chest, 'armF');
    arm(upN, foN, [sN[0] + q.turn * 7 * fit, sN[1] + q.breath * 2 * fit], q.shN, q.elN, q.lean);
    arm(upF, foF, [sF[0] - q.turn * 10 * fit, sF[1] + q.breath * 2 * fit], q.shF, q.elF, q.lean);
    if (weapon && foN) {
      const g = joint(foN, 'grip');
      const a = q.lean * 0.5 + q.wpn;
      put(weapon, 'grip', g[0] + q.kick * fit * Math.cos(a), g[1] + q.kick * fit * Math.sin(a), a);
    }
  };

  const draw = (): void => {
    for (const p of pieces) {
      p.el.style.transformOrigin = `${p.ox}px ${p.oy}px`;
      p.el.style.transform = `translate(${(p.px - p.ox).toFixed(2)}px,${(p.py - p.oy).toFixed(2)}px) rotate(${p.ang.toFixed(4)}rad)`;
    }
  };

  /** The box the placed pieces fill on the stage. */
  const bounds = (): { x0: number; y0: number; x1: number; y1: number } => {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const p of pieces) {
      const c = Math.cos(p.ang);
      const s = Math.sin(p.ang);
      for (const [lx, ly] of [[0, 0], [p.w, 0], [0, p.h], [p.w, p.h]]) {
        const dx = lx - p.ox;
        const dy = ly - p.oy;
        const x = p.px + dx * c - dy * s;
        const y = p.py + dx * s + dy * c;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
    return { x0, y0, x1, y1 };
  };

  // Size the figure so that, standing at rest, it fills the stage whatever it is built from.
  size();
  measure();
  solve(restPose());
  const b0 = bounds();
  fit = Math.min((STAGE * FILL) / (GROUND - b0.y0), (STAGE * 0.98) / (b0.x1 - b0.x0));
  size();
  measure();
  solve(restPose());
  const b1 = bounds();
  shadow.style.width = `${(b1.x1 - b1.x0) * 0.8}px`;
  shadow.style.left = `${STAGE / 2}px`;
  shadow.style.top = `${GROUND}px`;
  draw();

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => (stage.style.transform = `scale(${el.clientWidth / STAGE})`)) : null;
  ro?.observe(el);

  let action: { def: (typeof ACTIONS)[RigAction]; start: number } | null = null;
  let look = 0;
  let lookNow = 0;
  let broken = false;
  let last = 0;
  // Each figure breathes on its own beat.
  const phase = Math.random() * 10;

  const tick = (now: number): void => {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (broken) {
      let moving = false;
      for (const p of pieces) {
        if (p.rest) continue;
        moving = true;
        p.vy += 2600 * dt;
        p.px += p.vx * dt;
        p.py += p.vy * dt;
        p.ang += p.va * dt;
        const floor = GROUND - Math.min(p.w, p.h) * 0.3;
        if (p.py > floor) {
          p.py = floor;
          if (Math.abs(p.vy) < 260) {
            p.rest = true;
          } else {
            p.vy *= -0.32;
            p.vx *= 0.55;
            p.va *= 0.4;
          }
        }
      }
      draw();
      if (!moving) live.delete(self);
      return;
    }
    const t = now / 1000 + phase;
    const q = restPose();
    const breath = Math.sin(t * 1.9);
    lookNow += (look - lookNow) * Math.min(1, dt * 6);
    q.breath = breath;
    q.bob = 3 + breath * 3;
    q.lean = Math.sin(t * 0.7) * 0.8 * DEG;
    q.turn = lookNow + Math.sin(t * 0.43) * 0.25;
    q.nod = Math.sin(t * 0.9 + 1) * 1.2 * DEG;
    q.shN += Math.sin(t * 1.9 - 0.6) * 1.6 * DEG;
    q.shF += Math.sin(t * 1.9 - 0.9) * 1.6 * DEG;
    q.elN += Math.sin(t * 1.9 - 1.2) * 2 * DEG;
    q.elF += Math.sin(t * 1.9 - 1.4) * 2 * DEG;
    q.wpn = Math.sin(t * 1.9 - 1) * 0.8 * DEG;
    if (action) {
      const u = (now - action.start) / action.def.ms;
      if (u >= 1) action = null;
      else {
        const d = action.def.pose(u, armed);
        for (const key of Object.keys(d) as (keyof Delta)[]) {
          const v = d[key];
          if (v === undefined) continue;
          if (key === 'footN' || key === 'footF') {
            const f = v as [number, number];
            q[key] = [q[key][0] + f[0] * fit, q[key][1] + f[1] * fit];
          } else if (key === 'shift' || key === 'bob') q[key] += (v as number) * fit;
          else q[key] += v as number;
        }
      }
    }
    solve(q);
    draw();
  };
  const self = { tick };
  const still = (): boolean => settings().reduceMotion;
  const run = (): void => {
    if (still()) return;
    live.add(self);
    if (!raf) raf = requestAnimationFrame(loop);
  };
  run();

  return {
    el,
    pieces: pieces.length,
    play(name) {
      if (broken || still()) return;
      action = { def: ACTIONS[name], start: performance.now() };
    },
    lookAt(x, y) {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const dx = (x - (r.left + r.width / 2)) / r.width;
      void y;
      look = Math.max(-1, Math.min(1, dx * 0.9));
    },
    breakApart() {
      if (broken) return;
      broken = true;
      el.classList.add('broken');
      const b = bounds();
      const mx = (b.x0 + b.x1) / 2;
      for (const p of pieces) {
        // Every piece leaves from where it is, thrown outward from the middle of the figure.
        const c = Math.cos(p.ang);
        const s = Math.sin(p.ang);
        const dx = p.w / 2 - p.ox;
        const dy = p.h / 2 - p.oy;
        const cxp = p.px + dx * c - dy * s;
        const cyp = p.py + dx * s + dy * c;
        p.px = cxp;
        p.py = cyp;
        p.ox = p.w / 2;
        p.oy = p.h / 2;
        p.vx = (cxp - mx) * 3.2 + (Math.random() - 0.5) * 500;
        p.vy = -700 - Math.random() * 700;
        p.va = (Math.random() - 0.5) * 14;
        p.rest = false;
      }
      if (still()) {
        // No motion wanted: the pieces are simply set down in a heap.
        for (const p of pieces) {
          p.py = GROUND - Math.min(p.w, p.h) * 0.3;
          p.ang = p.va;
          p.rest = true;
        }
        draw();
        return;
      }
      last = 0;
      live.add(self);
      if (!raf) raf = requestAnimationFrame(loop);
    },
    rebuild() {
      broken = false;
      el.classList.remove('broken');
      action = null;
      last = 0;
      solve(restPose());
      draw();
      run();
    },
    destroy() {
      live.delete(self);
      ro?.disconnect();
      el.remove();
    },
  };
}
