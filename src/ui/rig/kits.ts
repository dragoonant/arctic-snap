/**
 * Parts kits for the layered figures (D23). A kit is one machine drawn as separate pieces
 * (tools/art/kit.py cuts them from a parts sheet). Every piece names its joints, so a piece from
 * any kit fits a piece from any other: that is what lets a figure be built from mixed parts.
 *
 * Joints are fractions of the piece's own picture (x from its left edge, y from its top).
 * All pieces are drawn with the machine's front turned to the viewer's left.
 */
export type Slot = 'head' | 'chest' | 'hips' | 'upperarm' | 'forearm' | 'thigh' | 'shin' | 'back' | 'weapon';
export type Pt2 = readonly [number, number];

export interface PartDef {
  /** Picture size in pixels as stored. */
  w: number;
  h: number;
  /**
   * Size against the kit's own chest, as one number or as [width, height]. Pieces from different sheets are
   * not drawn to one scale, and a sheet draws limbs longer than the standing machine has them.
   */
  s: number | Pt2;
  /** The piece was drawn turned the other way and is mirrored when shown. */
  flip?: boolean;
  at: Record<string, Pt2>;
}

export interface Kit {
  id: string;
  name: string;
  parts: Partial<Record<Slot, PartDef>>;
}

const files = import.meta.glob<string>('../../assets/art/kits/*/*.webp', { eager: true, import: 'default' });
const SRC: Record<string, string> = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace(/^.*kits\//, '').replace(/\.webp$/, ''), url]));
export const partSrc = (kit: string, slot: Slot): string | undefined => SRC[`${kit}/${slot}`];
export const allPartUrls = (): string[] => Object.values(SRC);

export const KITS: Record<string, Kit> = {
  homesick: {
    id: 'homesick',
    name: 'Homesick',
    parts: {
      head: { w: 380, h: 353, s: 1.12, at: { neck: [0.6, 0.8] } },
      chest: { w: 370, h: 386, s: 1, at: { neck: [0.4, 0.14], armN: [0.84, 0.34], armF: [0.1, 0.4], waist: [0.52, 0.62], back: [0.42, 0.12] } },
      hips: { w: 394, h: 287, s: [1.15, 0.92], at: { waist: [0.5, 0.12], legN: [0.8, 0.72], legF: [0.2, 0.7] } },
      upperarm: { w: 197, h: 334, s: [1.15, 0.72], at: { top: [0.5, 0.3], end: [0.5, 0.86] } },
      forearm: { w: 180, h: 358, s: [1.25, 0.78], at: { top: [0.47, 0.16], grip: [0.42, 0.8] } },
      thigh: { w: 158, h: 314, s: [1.45, 0.62], at: { top: [0.58, 0.18], end: [0.45, 0.86] } },
      shin: { w: 210, h: 321, s: [1.35, 0.8], flip: true, at: { top: [0.22, 0.2], sole: [0.34, 0.97] } },
      back: { w: 283, h: 133, s: 2.3, at: { mount: [0.5, 0.5] } },
    },
  },
  'tithe-gunner': {
    id: 'tithe-gunner',
    name: 'Tithe Gunner',
    parts: {
      head: { w: 370, h: 364, s: 1.12, at: { neck: [0.58, 0.82] } },
      chest: { w: 406, h: 357, s: 1, at: { neck: [0.42, 0.14], armN: [0.86, 0.42], armF: [0.09, 0.42], waist: [0.42, 0.72], back: [0.5, 0.25] } },
      hips: { w: 422, h: 266, s: [1.1, 0.9], at: { waist: [0.48, 0.14], legN: [0.86, 0.74], legF: [0.08, 0.7] } },
      upperarm: { w: 229, h: 349, s: [1.05, 0.7], at: { top: [0.5, 0.3], end: [0.48, 0.86] } },
      forearm: { w: 156, h: 378, s: [1.3, 0.72], at: { top: [0.32, 0.13], grip: [0.5, 0.82] } },
      thigh: { w: 172, h: 290, s: [1.3, 0.66], at: { top: [0.3, 0.24], end: [0.42, 0.84] } },
      shin: { w: 220, h: 376, s: [1.25, 0.64], flip: true, at: { top: [0.22, 0.12], sole: [0.4, 0.97] } },
      weapon: { w: 575, h: 230, s: 1.25, at: { grip: [0.62, 0.62], muzzle: [0.01, 0.3] } },
    },
  },
};

/** Which kit each group of pieces comes from. Arms and legs are taken as pairs of halves. */
export interface Recipe {
  head: string;
  chest: string;
  hips: string;
  arms: string;
  legs: string;
  back?: string | null;
  weapon?: string | null;
  /** Repaint: degrees of hue turn, and saturation and brightness as multipliers. */
  paint?: { hue?: number; sat?: number; light?: number };
}

export const kitRecipe = (id: string): Recipe => ({ head: id, chest: id, hips: id, arms: id, legs: id, back: KITS[id].parts.back ? id : null, weapon: KITS[id].parts.weapon ? id : null });

/** A figure assembled at random from every kit there is. `rnd` returns 0 to 1. */
export function randomRecipe(rnd: () => number = Math.random): Recipe {
  const ids = Object.keys(KITS);
  const pick = (): string => ids[Math.floor(rnd() * ids.length)];
  const having = (slot: Slot): string | null => {
    const pool = ids.filter((id) => KITS[id].parts[slot]);
    return pool.length && rnd() < 0.7 ? pool[Math.floor(rnd() * pool.length)] : null;
  };
  return { head: pick(), chest: pick(), hips: pick(), arms: pick(), legs: pick(), back: having('back'), weapon: having('weapon'), paint: { hue: Math.round(rnd() * 360), sat: 0.7 + rnd() * 0.5, light: 0.85 + rnd() * 0.3 } };
}
