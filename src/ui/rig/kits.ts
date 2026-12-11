/**
 * Layered figures (D23, as corrected by D27). A kit is one approved figure cut into layers where its
 * parts already are (tools/art/layers.py): put back together untouched, the layers are that picture.
 * Every part records its joint, measured from the picture, so a part from another kit can be hung on
 * the same joint: that is how a figure is built from mixed parts.
 *
 * All numbers are pixels of the kit's square figure (`size` on a side, feet at the bottom edge).
 */
export type PartKind = 'head' | 'chest' | 'hips' | 'torso' | 'arm' | 'thigh' | 'shin' | 'back' | 'weapon';

export interface PartDef {
  kind: PartKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Paint order: higher is nearer the viewer. */
  z: number;
  /** The joint the part turns on. */
  pivot: [number, number];
  /** For an arm, thigh or shin: the middle of its far end (hand, knee end, foot). */
  end?: [number, number];
  side?: 'L' | 'R';
  parent?: string;
}

export interface Kit {
  id: string;
  name: string;
  size: number;
  /** Which way the figure was drawn facing. */
  faces: 'left' | 'right';
  parts: Record<string, PartDef>;
}

const data = import.meta.glob<Kit>('../../assets/art/kits/*/kit.json', { eager: true, import: 'default' });
const files = import.meta.glob<string>('../../assets/art/kits/*/*.webp', { eager: true, import: 'default' });
const SRC: Record<string, string> = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace(/^.*kits\//, '').replace(/\.webp$/, ''), url]));

export const KITS: Record<string, Kit> = Object.fromEntries(Object.values(data).map((kit) => [kit.id, kit]));
export const partSrc = (kit: string, part: string): string | undefined => SRC[`${kit}/${part}`];

/**
 * A figure: one kit as drawn, with any of its groups of parts taken from other kits instead.
 * Arms come as a set, with the weapon they hold if they hold one.
 */
export interface Recipe {
  base: string;
  head?: string;
  arms?: string;
  legs?: string;
  /** Another kit's back unit, or null to leave the base's off. */
  back?: string | null;
  /** Repaint: degrees of hue turn, and saturation and brightness as multipliers. */
  paint?: { hue?: number; sat?: number; light?: number };
}

export const kitRecipe = (id: string): Recipe => ({ base: id });

/** A figure assembled at random from every kit there is. `rnd` returns 0 to 1. */
export function randomRecipe(rnd: () => number = Math.random): Recipe {
  const ids = Object.keys(KITS);
  const pick = (): string => ids[Math.floor(rnd() * ids.length)];
  const base = pick();
  const other = (): string | undefined => {
    const id = pick();
    return id === base ? undefined : id;
  };
  const backs = ids.filter((id) => Object.values(KITS[id].parts).some((p) => p.kind === 'back'));
  const r: Recipe = { base, head: other(), arms: other(), legs: other(), paint: { hue: Math.round(rnd() * 360), sat: 0.75 + rnd() * 0.4, light: 0.9 + rnd() * 0.2 } };
  if (rnd() < 0.5) r.back = backs.length && rnd() < 0.7 ? backs[Math.floor(rnd() * backs.length)] : null;
  // A build with nothing swapped is just the kit again: swap at least the head.
  if (!r.head && !r.arms && !r.legs) r.head = ids.find((id) => id !== base);
  return r;
}
