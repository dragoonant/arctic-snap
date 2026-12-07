export type Rng = () => number;

/** Anything that carries an RNG state as a plain integer, so it can be saved as JSON. */
export interface RngHolder {
  rng: number;
}

/** Advances the integer state held in `h` (mulberry32) and returns a number in [0, 1). */
export function nextRand(h: RngHolder): number {
  h.rng = (h.rng + 0x6d2b79f5) >>> 0;
  let t = h.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function mulberry32(seed: number): Rng {
  const h: RngHolder = { rng: seed >>> 0 };
  return () => nextRand(h);
}

export function shuffle<T>(list: T[], rng: Rng): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
