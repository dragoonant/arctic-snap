import { settings } from '../settings';
import { KITS, PartDef, Recipe, partSrc } from './kits';

/**
 * A figure made of layers cut from its approved picture and moved a little at its joints (D25, D28).
 *
 * At rest every layer sits exactly where it was drawn, so the figure is the approved picture. Motion is
 * small and heavy: the upper body rocks on the waist, the head, arms, back unit and weapon ride on it with
 * a few degrees of their own, and the legs stay planted until the figure walks. Each leg is a thigh that
 * turns at the hip and a shin that turns at the knee. A move is a short push that dies away.
 *
 * All of it is cosmetic. Nothing here knows the rules.
 */
const DEG = Math.PI / 180;

export type RigAction = 'fire' | 'strike' | 'hit' | 'march' | 'flinch';
/** A point on the figure that effects leave from or arrive at. */
export type RigAnchor = 'muzzle' | 'fist' | 'top' | 'chest';

export interface Rig {
  el: HTMLElement;
  /** Plays one move over the idle motion. `ms` overrides how long it takes. */
  play(action: RigAction, ms?: number): void;
  /** How badly hurt the figure looks, 0 to 1: it slumps, the arms droop, the head hangs. */
  setSlump(amount: number): void;
  /** Where an effect should leave from, in page coordinates (null once the figure has been broken up). */
  anchor(name: RigAnchor): { x: number; y: number } | null;
  /** The layer pictures, so a caller can wait for them. */
  images(): HTMLImageElement[];
  /** Idle motion only runs at this many frames a second (default 24); a move in progress always runs every frame. */
  idleFps: number;
  /** Turns the head a little toward a point on the page. */
  lookAt(clientX: number, clientY: number): void;
  /** The parts fly apart and lie where they fall until `rebuild`. */
  breakApart(): void;
  rebuild(): void;
  destroy(): void;
  /** How many layers the figure is made of. */
  readonly pieces: number;
}

/** A shift and a turn about the part's joint. */
interface Move {
  dx: number;
  dy: number;
  rot: number;
}
type Role = 'fig' | 'body' | 'hips' | 'head' | 'lead' | 'rear' | 'back' | 'weapon' | 'thighLead' | 'shinLead' | 'thighRear' | 'shinRear';
type Pose = Record<Role, Move>;
/** x' = a x + c y + e, y' = b x + d y + f. */
type Mat = [number, number, number, number, number, number];

interface Piece {
  kit: string;
  name: string;
  def: PartDef;
  el: HTMLElement;
  role: Role | null;
  parent: Piece | null;
  // Where the layer's corner and joint are on the stage once any swap has moved it.
  x: number;
  y: number;
  px: number;
  py: number;
  world: Mat;
  // Loose-part motion after a break-apart: centre, angle and speeds.
  cx: number;
  cy: number;
  ang: number;
  vx: number;
  vy: number;
  va: number;
  rest: boolean;
}

const ID: Mat = [1, 0, 0, 1, 0, 0];
const mul = (m: Mat, n: Mat): Mat => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
/** Turn by `rot` about (px, py), then shift. */
const about = (px: number, py: number, mv: Move): Mat => {
  const c = Math.cos(mv.rot);
  const s = Math.sin(mv.rot);
  return [c, s, -s, c, px - c * px + s * py + mv.dx, py - s * px - c * py + mv.dy];
};

const ease = (u: number): number => u * u * (3 - 2 * u);
const ramp = (u: number, a: number, b: number): number => (u <= a ? 0 : u >= b ? 1 : ease((u - a) / (b - a)));
/** A push at `at` that dies away over about `fall`. */
const push = (u: number, at: number, fall: number): number => (u < at ? 0 : Math.exp(-(u - at) / fall));
/** The same push, ringing as it dies. */
const ring = (u: number, at: number, fall: number, beats: number): number => (u < at ? 0 : Math.exp(-(u - at) / fall) * Math.cos((u - at) * beats * 2 * Math.PI));

const ROLES: Role[] = ['fig', 'body', 'hips', 'head', 'lead', 'rear', 'back', 'weapon', 'thighLead', 'shinLead', 'thighRear', 'shinRear'];
const zero = (): Pose => Object.fromEntries(ROLES.map((r) => [r, { dx: 0, dy: 0, rot: 0 }])) as Pose;

/**
 * One leg's step, 0 to 1: the knee comes up and forward, holds, and the foot is driven down.
 * Returns how far the thigh is raised (0 to 1) and how hard the foot has just landed (1 dying to 0).
 */
function stepCurve(v: number): { up: number; land: number } {
  if (v <= 0 || v >= 1) return { up: 0, land: 0 };
  const up = v < 0.3 ? ease(v / 0.3) : v < 0.5 ? 1 : v < 0.64 ? 1 - ((v - 0.5) / 0.14) ** 2 : 0;
  return { up, land: v < 0.64 ? 0 : Math.exp(-(v - 0.64) / 0.09) };
}

/**
 * Moves are written for a figure that faces left: +x is backward, and a positive turn tips a standing part
 * backward and swings a hanging one forward. A figure drawn facing right has them mirrored.
 */
const ACTIONS: Record<RigAction, { ms: number; pose: (u: number, q: Pose, armed: boolean) => void }> = {
  fire: {
    ms: 750,
    pose: (u, q, armed) => {
      const brace = ramp(u, 0, 0.1) * (1 - ramp(u, 0.1, 0.16));
      const bang = push(u, 0.12, 0.11);
      const rock = ring(u, 0.12, 0.2, 2.2);
      q.fig.dx += 2.5 * bang;
      q.body.rot += (-1 * brace + 1.6 * bang + 0.8 * rock) * DEG;
      q.head.rot += (1.6 * push(u, 0.16, 0.14) - 1 * brace) * DEG;
      if (armed) {
        // The rifle and the hands on it jump back together and the muzzle climbs.
        for (const r of ['weapon', 'lead', 'rear'] as const) {
          q[r].dx += 6 * bang;
          q[r].dy += -1.5 * bang;
        }
        q.weapon.rot += 2.2 * bang * DEG;
      } else {
        q.back.dx += 6 * bang;
        q.back.dy += 2 * bang;
        q.back.rot += 1.5 * bang * DEG;
        q.lead.rot += -2.5 * bang * DEG;
        q.rear.rot += -2.5 * bang * DEG;
      }
    },
  },
  strike: {
    ms: 780,
    pose: (u, q) => {
      const wind = ramp(u, 0, 0.3) * (1 - ramp(u, 0.3, 0.4));
      const blow = ramp(u, 0.32, 0.42) * (1 - ramp(u, 0.5, 1));
      const settle = ring(u, 0.5, 0.16, 1.6) * 0.25;
      q.fig.dx += 4 * wind - 18 * blow;
      q.fig.dy += 1.5 * blow;
      q.body.rot += (3 * wind - 6.5 * blow + 2 * settle) * DEG;
      q.head.rot += (1.5 * wind - 3 * blow) * DEG;
      q.lead.rot += (-12 * wind + 26 * blow) * DEG;
      q.lead.dx += -4 * blow;
      q.rear.rot += (4 * wind - 9 * blow) * DEG;
      q.weapon.rot += (-3 * wind + 6 * blow) * DEG;
      q.back.rot += -1.5 * blow * DEG;
      // The leading leg steps into the blow: knee forward, shin back under it so the foot stays flat.
      q.thighLead.rot += 7 * blow * DEG;
      q.shinLead.rot += -7 * blow * DEG;
    },
  },
  hit: {
    ms: 620,
    pose: (u, q) => {
      const j = push(u, 0, 0.16);
      const rock = ring(u, 0, 0.22, 2.6);
      q.fig.dx += 8 * j;
      q.body.rot += (4 * j + 1.6 * rock) * DEG;
      q.head.rot += (4.5 * push(u, 0.05, 0.16) - 1.5 * rock) * DEG;
      q.head.dx += 1.5 * j;
      q.lead.rot += -7 * j * DEG;
      q.rear.rot += -5 * j * DEG;
      q.back.dy += 2 * j;
      q.back.rot += 2 * rock * DEG;
      q.weapon.rot += -3 * j * DEG;
      q.weapon.dy += 1.5 * j;
    },
  },
  flinch: {
    ms: 460,
    pose: (u, q) => {
      // A neighbour has just gone up: a quick shrink away and a glance toward it.
      const j = push(u, 0, 0.12);
      q.fig.dx += 2.5 * j;
      q.body.rot += 1.8 * j * DEG;
      q.head.rot += 3.2 * push(u, 0.04, 0.16) * DEG;
      q.lead.rot += -3 * j * DEG;
      q.rear.rot += -2 * j * DEG;
      q.back.dy += 1 * j;
    },
  },
  march: {
    ms: 2400,
    pose: (u, q) => {
      // Four steps, leading leg first. Each is a piston move: lift, hold, stamp. No sway between them.
      const STEPS = 4;
      const at = u * STEPS;
      const n = Math.min(STEPS - 1, Math.floor(at));
      const s = stepCurve(at - n);
      const lead = n % 2 === 0;
      const thigh = lead ? q.thighLead : q.thighRear;
      const shin = lead ? q.shinLead : q.shinRear;
      // Knee up and forward; the shin folds back under it, so the foot rises nearly straight and stays level.
      thigh.rot += 34 * s.up * DEG;
      shin.rot += -52 * s.up * DEG;
      // The body is carried over the standing leg while the other is in the air, and drops with the stamp.
      const drop = 2.6 * s.land;
      q.hips.dy += -1.6 * s.up + drop;
      q.body.dy += -2.2 * s.up + drop * 1.3;
      q.body.rot += (lead ? -1 : 1) * 0.8 * s.up * DEG + 0.7 * s.land * DEG;
      q.head.rot += -1.4 * s.land * DEG;
      q.head.dy += 1.2 * s.land;
      q.back.dy += 2.2 * s.land;
      const swing = (lead ? -1 : 1) * 4 * s.up * DEG;
      q.lead.rot += swing;
      q.rear.rot += -swing;
      q.lead.dy += 1.5 * s.land;
      q.rear.dy += 1.5 * s.land;
      q.weapon.dy += 1.5 * s.land;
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
  const base = KITS[recipe.base];
  const S = base.size;
  const stage = document.createElement('div');
  stage.className = 'rig-stage';
  stage.style.width = stage.style.height = `${S}px`;
  const shadow = document.createElement('i');
  shadow.className = 'rig-shadow';
  stage.append(shadow);
  const el = document.createElement('div');
  el.className = 'figrig';
  el.append(stage);

  const paint = recipe.paint ?? {};
  const tint = [paint.hue ? `hue-rotate(${paint.hue}deg)` : '', paint.sat !== undefined && paint.sat !== 1 ? `saturate(${paint.sat})` : '', paint.light !== undefined && paint.light !== 1 ? `brightness(${paint.light})` : ''].filter(Boolean).join(' ');

  // Which kit supplies each of the base kit's joints, and where a part from elsewhere has to move to sit on it.
  const of = (kitId: string, kind: string, side?: string): [string, PartDef] | undefined => Object.entries(KITS[kitId].parts).find(([, p]) => p.kind === kind && (!side || p.side === side));
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const flipX = (kitId: string): boolean => KITS[kitId].faces !== base.faces;
  if (flipX(recipe.head ?? base.id) || flipX(recipe.arms ?? base.id) || flipX(recipe.legs ?? base.id) || flipX(recipe.back ?? base.id)) throw new Error('kits that face different ways cannot be mixed yet');
  const baseHead = of(base.id, 'head');

  const pieces: Piece[] = [];
  const add = (kitId: string, name: string, dx: number, dy: number, z?: number): Piece | null => {
    const def = KITS[kitId].parts[name];
    const src = partSrc(kitId, name);
    if (!def || !src) return null;
    const node = document.createElement('div');
    node.className = 'rig-part';
    node.dataset.part = name;
    node.style.zIndex = String(Math.round((z ?? def.z) * 10));
    node.style.width = `${def.w}px`;
    node.style.height = `${def.h}px`;
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.draggable = false;
    // A repaint is for armour: weapons keep their own colours.
    if (tint && def.kind !== 'weapon') img.style.filter = tint;
    node.append(img);
    stage.append(node);
    const p: Piece = { kit: kitId, name, def, el: node, role: null, parent: null, x: def.x + dx, y: def.y + dy, px: def.pivot[0] + dx, py: def.pivot[1] + dy, world: ID, cx: 0, cy: 0, ang: 0, vx: 0, vy: 0, va: 0, rest: false };
    pieces.push(p);
    return p;
  };

  const count = (kitId: string, kind: string): number => Object.values(KITS[kitId].parts).filter((p) => p.kind === kind).length;
  // A kit with no head, arms or legs to give (a drone, an oil drum) gives none: the base keeps its own.
  const headKit = recipe.head && count(recipe.head, 'head') ? recipe.head : base.id;
  const armsKit = recipe.arms && count(recipe.arms, 'arm') >= 2 ? recipe.arms : base.id;
  const legsKit = recipe.legs && count(recipe.legs, 'thigh') >= 2 && count(recipe.legs, 'shin') >= 2 ? recipe.legs : base.id;
  /** Gear fixed to a part comes with it, shifted as it was and kept just behind or in front of it as drawn. */
  const gearOf = (kitId: string, parent: string, dx: number, dy: number, z?: number): void => {
    for (const [name, def] of Object.entries(KITS[kitId].parts)) if (def.kind === 'gear' && def.parent === parent) add(kitId, name, dx, dy, z === undefined ? undefined : z + def.z - KITS[kitId].parts[parent].z);
  };
  const withGear = (kitId: string, name: string, dx: number, dy: number, z?: number): void => {
    add(kitId, name, dx, dy, z);
    gearOf(kitId, name, dx, dy, z);
  };
  const backKit = recipe.back === undefined ? base.id : recipe.back;
  let lift = 0;
  for (const [name, def] of Object.entries(base.parts)) {
    if (def.kind !== 'chest' && def.kind !== 'hips' && def.kind !== 'torso') continue;
    withGear(base.id, name, 0, 0);
  }
  // Head: neck on neck.
  {
    const h = of(headKit, 'head');
    if (h && baseHead) withGear(headKit, h[0], baseHead[1].pivot[0] - h[1].pivot[0], baseHead[1].pivot[1] - h[1].pivot[1], baseHead[1].z);
  }
  // Arms. A set that holds a weapon moves as one block so the hands stay on it; otherwise each arm hangs from its own shoulder.
  {
    const L = of(armsKit, 'arm', 'L');
    const R = of(armsKit, 'arm', 'R');
    const bL = of(base.id, 'arm', 'L');
    const bR = of(base.id, 'arm', 'R');
    const gun = of(armsKit, 'weapon');
    if (L && R && bL && bR) {
      if (armsKit === base.id) {
        withGear(base.id, L[0], 0, 0);
        withGear(base.id, R[0], 0, 0);
        if (gun) add(base.id, gun[0], 0, 0);
      } else if (gun) {
        const from = mid(L[1].pivot, R[1].pivot);
        const to = mid(bL[1].pivot, bR[1].pivot);
        const top = Math.max(bL[1].z, bR[1].z);
        withGear(armsKit, L[0], to[0] - from[0], to[1] - from[1], top - 0.2);
        add(armsKit, gun[0], to[0] - from[0], to[1] - from[1], top - 0.1);
        withGear(armsKit, R[0], to[0] - from[0], to[1] - from[1], top);
      } else {
        withGear(armsKit, L[0], bL[1].pivot[0] - L[1].pivot[0], bL[1].pivot[1] - L[1].pivot[1], bL[1].z);
        withGear(armsKit, R[0], bR[1].pivot[0] - R[1].pivot[0], bR[1].pivot[1] - R[1].pivot[1], bR[1].z);
      }
    }
  }
  // Legs: hip on hip, and each shin stays on its own thigh. If the new legs are longer or shorter the body
  // rides higher or lower on them.
  {
    const drops: number[] = [];
    for (const side of ['L', 'R'] as const) {
      const thigh = of(legsKit, 'thigh', side);
      const shin = of(legsKit, 'shin', side);
      const b = of(base.id, 'thigh', side);
      const bs = of(base.id, 'shin', side);
      if (!thigh || !shin || !b || !bs) continue;
      const dx = b[1].pivot[0] - thigh[1].pivot[0];
      const dy = b[1].pivot[1] - thigh[1].pivot[1];
      add(legsKit, thigh[0], dx, dy, b[1].z);
      add(legsKit, shin[0], dx, dy, bs[1].z);
      drops.push(shin[1].y + shin[1].h - thigh[1].pivot[1] - (bs[1].y + bs[1].h - b[1].pivot[1]));
    }
    lift = drops.length ? -Math.max(...drops) : 0;
  }
  // Back unit: on the base's own mount if it has one, else placed against the head as it was on its own kit.
  if (backKit) {
    const b = of(backKit, 'back');
    const own = of(base.id, 'back');
    const hd = of(backKit, 'head');
    if (b) {
      if (backKit === base.id) add(base.id, b[0], 0, 0);
      else if (own) add(backKit, b[0], own[1].pivot[0] - b[1].pivot[0], own[1].pivot[1] - b[1].pivot[1], own[1].z);
      else if (hd && baseHead) add(backKit, b[0], baseHead[1].pivot[0] - hd[1].pivot[0], baseHead[1].pivot[1] - hd[1].pivot[1], -1);
    }
  }

  // Roles. The arm on the side the figure faces leads a strike; the leg on that side leads a march.
  const faceLeft = base.faces === 'left';
  const leadSide = faceLeft ? 'L' : 'R';
  const body = pieces.find((p) => p.def.kind === 'chest' || p.def.kind === 'torso')!;
  for (const p of pieces) {
    const k = p.def.kind;
    const leads = p.def.side === leadSide;
    p.role = k === 'chest' || k === 'torso' ? 'body' : k === 'hips' ? 'hips' : k === 'head' ? 'head' : k === 'back' ? 'back' : k === 'weapon' ? 'weapon' : k === 'arm' ? (leads ? 'lead' : 'rear') : k === 'thigh' ? (leads ? 'thighLead' : 'thighRear') : k === 'shin' ? (leads ? 'shinLead' : 'shinRear') : null;
    // Everything above the waist rides on the body, a shin on its thigh; hips and thighs stand on the ground.
    p.parent = k === 'gear' ? (pieces.find((o) => o.kit === p.kit && o.name === p.def.parent) ?? body) : k === 'head' || k === 'arm' || k === 'back' || k === 'weapon' ? body : k === 'shin' ? (pieces.find((o) => o.def.kind === 'thigh' && o.def.side === p.def.side) ?? null) : null;
  }
  const armed = pieces.some((p) => p.def.kind === 'weapon');

  // The body rides on the legs it was given.
  for (const p of pieces) {
    if (p.def.kind === 'thigh' || p.def.kind === 'shin') continue;
    p.y += lift;
    p.py += lift;
  }
  // Fit: a build with longer legs or a taller head must still stand inside the square, feet on the bottom edge.
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of pieces) {
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x + p.def.w);
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y + p.def.h);
  }
  const fit = Math.min(1, (S * 0.98) / (y1 - y0), (S * 0.98) / (x1 - x0));
  const ground = S - 2;
  const frame: Mat = [fit, 0, 0, fit, S / 2 - ((x0 + x1) / 2) * fit, ground - y1 * fit];
  shadow.style.width = `${(x1 - x0) * fit * 0.8}px`;
  shadow.style.left = `${S / 2}px`;
  shadow.style.top = `${ground - 4}px`;

  const flip = faceLeft ? 1 : -1;
  const solve = (q: Pose): void => {
    // The whole figure shifts and tips about the middle of its feet.
    const fig = mul(frame, about((x0 + x1) / 2, y1, { dx: q.fig.dx * flip, dy: q.fig.dy, rot: q.fig.rot * flip }));
    const local = (p: Piece): Mat => {
      const mv = p.role ? q[p.role] : null;
      return mv ? about(p.px, p.py, { dx: mv.dx * flip, dy: mv.dy, rot: mv.rot * flip }) : ID;
    };
    body.world = mul(fig, local(body));
    // Parents first: a shin needs its thigh placed.
    for (const p of pieces) if (p !== body && p.def.kind !== 'shin' && p.def.kind !== 'gear') p.world = mul(p.parent ? p.parent.world : fig, local(p));
    for (const p of pieces) if (p.def.kind === 'shin') p.world = mul(p.parent ? p.parent.world : fig, local(p));
    for (const p of pieces) if (p.def.kind === 'gear') p.world = p.parent ? p.parent.world : fig;
  };
  const draw = (): void => {
    for (const p of pieces) {
      const m = p.world;
      p.el.style.transform = `matrix(${m[0].toFixed(5)},${m[1].toFixed(5)},${m[2].toFixed(5)},${m[3].toFixed(5)},${(m[0] * p.x + m[2] * p.y + m[4]).toFixed(2)},${(m[1] * p.x + m[3] * p.y + m[5]).toFixed(2)})`;
    }
  };
  solve(zero());
  draw();
  /** With reduced motion a hurt figure is simply drawn slumped once. */
  const solveStill = (): void => {
    const q = zero();
    q.body.dy = 3.2 * slumpNow;
    q.body.rot = 2.6 * slumpNow * DEG;
    q.head.rot = 4.5 * slumpNow * DEG;
    q.lead.rot = 7 * slumpNow * DEG;
    q.rear.rot = 5 * slumpNow * DEG;
    solve(q);
    draw();
  };

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => (stage.style.transform = `scale(${el.clientWidth / S})`)) : null;
  ro?.observe(el);

  let action: { def: (typeof ACTIONS)[RigAction]; start: number; ms: number } | null = null;
  let slump = 0;
  let slumpNow = 0;
  let idleFps = 24;
  let lastDraw = 0;
  const marker = document.createElement('i');
  marker.className = 'rig-anchor';
  stage.append(marker);
  let look = 0;
  let lookNow = 0;
  let broken = false;
  let last = 0;
  // Each figure breathes on its own beat.
  const phase = Math.random() * 10;

  const drawLoose = (): void => {
    for (const p of pieces) {
      const c = Math.cos(p.ang) * fit;
      const s = Math.sin(p.ang) * fit;
      const hw = p.def.w / 2;
      const hh = p.def.h / 2;
      p.el.style.transform = `matrix(${c.toFixed(5)},${s.toFixed(5)},${(-s).toFixed(5)},${c.toFixed(5)},${(p.cx - c * hw + s * hh).toFixed(2)},${(p.cy - s * hw - c * hh).toFixed(2)})`;
    }
  };

  // A figure that is off the screen does not move: a page can hold the whole cast.
  let seen = true;
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => {
    seen = es[es.length - 1].isIntersecting;
    el.classList.toggle('offscreen', !seen);
  }, { rootMargin: '80px' }) : null;
  io?.observe(el);

  const tick = (now: number): void => {
    if (!seen && !broken) {
      last = 0;
      return;
    }
    // Idle motion is slow and a pixel or two wide: it does not need every frame. A move in progress does.
    if (!action && !broken && lastDraw && now - lastDraw < 1000 / idleFps - 2 && Math.abs(slump - slumpNow) < 0.001) return;
    lastDraw = now;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (broken) {
      let moving = false;
      for (const p of pieces) {
        if (p.rest) continue;
        moving = true;
        p.vy += 1500 * dt;
        p.cx += p.vx * dt;
        p.cy += p.vy * dt;
        p.ang += p.va * dt;
        const floor = ground - Math.min(p.def.w, p.def.h) * fit * 0.35;
        if (p.cy > floor) {
          p.cy = floor;
          if (Math.abs(p.vy) < 150) p.rest = true;
          else {
            p.vy *= -0.3;
            p.vx *= 0.55;
            p.va *= 0.4;
          }
        }
      }
      drawLoose();
      if (!moving) live.delete(self);
      return;
    }
    const t = now / 1000 + phase;
    const q = zero();
    // Idle: slow breath in the upper body, everything on it a beat behind.
    const breath = Math.sin(t * 1.8);
    const late = Math.sin(t * 1.8 - 0.7);
    lookNow += (look - lookNow) * Math.min(1, dt * 5);
    slumpNow += (slump - slumpNow) * Math.min(1, dt * 2.5);
    q.body.dy = -1.1 * (breath * 0.5 + 0.5);
    q.body.rot = Math.sin(t * 0.55) * 0.35 * DEG;
    q.head.dy = -0.5 * (late * 0.5 + 0.5);
    q.head.dx = lookNow * 2.2 * flip;
    q.head.rot = (Math.sin(t * 0.4 + 1) * 0.7 + lookNow * 1.2 * flip) * DEG;
    q.lead.rot = late * 0.8 * DEG;
    q.rear.rot = -late * 0.6 * DEG;
    q.lead.dy = q.rear.dy = 0.5 * (late * 0.5 + 0.5);
    q.back.dy = 0.7 * (late * 0.5 + 0.5);
    q.weapon.dy = 0.5 * (late * 0.5 + 0.5);
    q.weapon.rot = late * 0.4 * DEG;
    if (slumpNow > 0.002) {
      // Badly hurt: the body sags forward onto the hips, the head hangs and the arms drop.
      const sag = slumpNow;
      q.body.dy += 3.2 * sag;
      q.body.rot += 2.6 * sag * DEG;
      q.head.rot += 4.5 * sag * DEG;
      q.head.dy += 2 * sag;
      q.lead.rot += 7 * sag * DEG;
      q.rear.rot += 5 * sag * DEG;
      q.back.rot += -1.5 * sag * DEG;
      q.weapon.rot += 4 * sag * DEG;
      q.weapon.dy += 2 * sag;
    }
    if (action) {
      const u = (now - action.start) / action.ms;
      if (u >= 1) action = null;
      else action.def.pose(u, q, armed);
    }
    if (armed) {
      // Hands that hold the rifle do not swing away from it.
      q.lead.rot = q.rear.rot = q.weapon.rot;
      q.lead.dy = q.rear.dy = q.weapon.dy;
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
    play(name, ms) {
      if (broken || still()) return;
      action = { def: ACTIONS[name], start: performance.now(), ms: ms ?? ACTIONS[name].ms };
      if (!live.has(self)) run();
    },
    setSlump(amount) {
      slump = Math.max(0, Math.min(1, amount));
      if (still()) {
        slumpNow = slump;
        solveStill();
      } else if (!broken && !live.has(self)) run();
    },
    get idleFps() {
      return idleFps;
    },
    set idleFps(v: number) {
      idleFps = Math.max(1, v);
    },
    images() {
      return pieces.map((p) => p.el.firstChild as HTMLImageElement);
    },
    anchor(name) {
      if (broken) return null;
      let k: [number, number] | null = null;
      const arm = pieces.find((p) => p.role === 'lead');
      const gun = pieces.find((p) => p.def.kind === 'weapon') ?? pieces.find((p) => p.def.kind === 'gear' && /gun|rifle|cannon|launch/i.test(p.name));
      const at = (p: Piece, fx: number, fy: number): [number, number] => [p.x + p.def.w * fx, p.y + p.def.h * fy];
      const fl = faceLeft ? 1 : 0;
      let owner: Piece | undefined;
      if (name === 'muzzle') {
        if (gun) {
          owner = gun;
          k = gun.def.kind === 'weapon' ? at(gun, fl ? 0.03 : 0.97, 0.08) : at(gun, 0.5, 0.03);
        } else if (arm) {
          // The weapon arm: from a point a little way down it toward the front edge.
          owner = arm;
          k = at(arm, fl ? 0.25 : 0.75, 0.62);
        }
      } else if (name === 'fist' && arm) {
        owner = arm;
        const e = arm.def.end;
        k = e ? [e[0] + (arm.x - arm.def.x), e[1] + (arm.y - arm.def.y)] : at(arm, 0.5, 0.95);
      } else if (name === 'top') {
        owner = body;
        k = at(body, 0.5, 0.05);
      } else if (name === 'chest') {
        owner = body;
        k = at(body, 0.5, 0.5);
      }
      if (!k || !owner) return null;
      const m = owner.world;
      marker.style.transform = `translate(${(m[0] * k[0] + m[2] * k[1] + m[4]).toFixed(1)}px,${(m[1] * k[0] + m[3] * k[1] + m[5]).toFixed(1)}px)`;
      const r = marker.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    },
    lookAt(x) {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      look = Math.max(-1, Math.min(1, ((x - (r.left + r.width / 2)) / r.width) * 0.8));
    },
    breakApart() {
      if (broken) return;
      broken = true;
      el.classList.add('broken');
      const mx = S / 2;
      for (const p of pieces) {
        // Every part leaves from where it is, thrown outward from the middle of the figure.
        const m = p.world;
        const lx = p.x + p.def.w / 2;
        const ly = p.y + p.def.h / 2;
        p.cx = m[0] * lx + m[2] * ly + m[4];
        p.cy = m[1] * lx + m[3] * ly + m[5];
        p.ang = Math.atan2(m[1], m[0]);
        p.vx = (p.cx - mx) * 2.6 + (Math.random() - 0.5) * 220;
        p.vy = -340 - Math.random() * 360;
        p.va = (Math.random() - 0.5) * 12;
        p.rest = false;
      }
      if (still()) {
        // No motion wanted: the parts are simply set down in a heap.
        for (const p of pieces) {
          p.cy = ground - Math.min(p.def.w, p.def.h) * fit * 0.35;
          p.ang = p.va;
          p.rest = true;
        }
        drawLoose();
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
      solve(zero());
      draw();
      run();
    },
    destroy() {
      live.delete(self);
      ro?.disconnect();
      io?.disconnect();
      el.remove();
    },
  };
}
