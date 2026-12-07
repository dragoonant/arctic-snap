import spire from '../assets/art/spire.jpg';

/**
 * Pictures by unit id: drop `<unit id>.jpg` into assets/art/mechs (or pilots, keyed by the
 * ace's unit id) and it is picked up. Screens fall back to the drawn stand-in when an id is missing.
 */
const byId = (files: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.jpg$/g, ''), url]));

export const MECH_ART = byId(import.meta.glob<string>('../assets/art/mechs/*.jpg', { eager: true, import: 'default' }));
export const PILOT_ART = byId(import.meta.glob<string>('../assets/art/pilots/*.jpg', { eager: true, import: 'default' }));

/** Transparent cut-outs of the same mechs (tools/art/cutout.py), keyed by unit id. They stand on the fight board. */
export const FIGURE_ART: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/art/figures/*.webp', { eager: true, import: 'default' })).map(([path, url]) => [path.replace(/^.*\/|\.webp$/g, ''), url]),
);

/** The few pictures whose mech is drawn turned to the viewer's right; every other one is turned to the left. */
const FACES_RIGHT = new Set(['warden-scope']);

export const SPIRE_ART = spire;

/** The Watch-holder boss is the ace's frame with a `watch-` id. */
const base = (id: string): string => (id in MECH_ART ? id : id.replace(/^watch-/, ''));

export const mechArt = (id: string): string | undefined => MECH_ART[base(id)];
export const pilotArt = (id: string): string | undefined => PILOT_ART[base(id)];

export const figureArt = (id: string): string | undefined => FIGURE_ART[base(id)];
/** True when the cut-out must be mirrored so that the unit faces the given way (player right, enemy left). */
export const figureFlip = (id: string, side: 'player' | 'enemy'): boolean => (side === 'player') !== FACES_RIGHT.has(base(id));

/**
 * Fetches every picture once at start-up. A hosted page fetched figures only when a unit first
 * appeared, and a late fetch that failed left a broken image on the board.
 */
export function preloadArt(): void {
  const urls = [...Object.values(FIGURE_ART), ...Object.values(MECH_ART), ...Object.values(PILOT_ART), SPIRE_ART];
  let i = 0;
  const next = (): void => {
    const url = urls[i++];
    if (!url) return;
    const img = new Image();
    img.onload = img.onerror = next;
    img.src = url;
  };
  // A few at a time so the title screen's own pictures are not starved.
  for (let n = 0; n < 4; n++) next();
}
