import spire from '../assets/art/spire.jpg';

/**
 * Pictures by unit id: drop `<unit id>.jpg` into assets/art/mechs (or pilots, keyed by the
 * ace's unit id) and it is picked up. Screens fall back to the drawn stand-in when an id is missing.
 */
const byId = (files: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.jpg$/g, ''), url]));

export const MECH_ART = byId(import.meta.glob<string>('../assets/art/mechs/*.jpg', { eager: true, import: 'default' }));
export const PILOT_ART = byId(import.meta.glob<string>('../assets/art/pilots/*.jpg', { eager: true, import: 'default' }));

export const SPIRE_ART = spire;

/** The Watch-holder boss is the ace's frame with a `watch-` id. */
const base = (id: string): string => (id in MECH_ART ? id : id.replace(/^watch-/, ''));

export const mechArt = (id: string): string | undefined => MECH_ART[base(id)];
export const pilotArt = (id: string): string | undefined => PILOT_ART[base(id)];
