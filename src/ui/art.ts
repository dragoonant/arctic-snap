import potluck from '../assets/art/potluck.jpg';
import lastword from '../assets/art/lastword.jpg';
import cantor from '../assets/art/cantor.jpg';
import collector from '../assets/art/collector.jpg';
import raider from '../assets/art/raider.jpg';
import mako from '../assets/art/mako.jpg';
import kestrel from '../assets/art/kestrel.jpg';
import spire from '../assets/art/spire.jpg';

/**
 * Pictures by unit id. To add a picture later, import it and add one line here;
 * every screen asks this file and falls back to the drawn stand-in when an id is missing.
 */
export const MECH_ART: Record<string, string> = {
  potluck,
  'last-word': lastword,
  cantor,
  'tithe-collector': collector,
  'tithe-raider': raider,
  // Watch Zero reuses the heavy dark frame until it has its own picture.
  'watch-zero': collector,
};

/** Pilot portraits, keyed by the ace's unit id. */
export const PILOT_ART: Record<string, string> = {
  potluck: mako,
  'last-word': kestrel,
};

export const SPIRE_ART = spire;

/** The Watch-holder boss is the ace's frame with a `watch-` id. */
const base = (id: string): string => (id in MECH_ART ? id : id.replace(/^watch-/, ''));

export const mechArt = (id: string): string | undefined => MECH_ART[base(id)];
export const pilotArt = (id: string): string | undefined => PILOT_ART[base(id)];
