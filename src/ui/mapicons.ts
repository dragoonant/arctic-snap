import { svg } from './dom';

/**
 * Node icons for the climb map, drawn as inline SVG in a 48 x 48 box with the current text colour, so one stylesheet
 * colours them all. Each is a plain picture: no words inside.
 */
const PATHS: Record<string, string> = {
  // two crossed blades
  fight: '<path d="M10 38 L34 14 M34 14 L38 10 M30 10 L38 10 L38 18" /><path d="M38 38 L14 14 M14 14 L10 10 M18 10 L10 10 L10 18" /><path d="M8 40 L13 35 M40 40 L35 35"/>',
  // a five-point star in a badge ring
  elite: '<circle cx="24" cy="24" r="17"/><path d="M24 11 L27.5 20.5 L37.5 21 L29.7 27.3 L32.3 37 L24 31.5 L15.7 37 L18.3 27.3 L10.5 21 L20.5 20.5 Z" fill="currentColor" stroke-width="1.5"/>',
  // a gate: two posts and a lintel, with a bar across
  boss: '<path d="M9 40 V16 L24 7 L39 16 V40"/><path d="M17 40 V24 H31 V40"/><path d="M24 24 V40 M9 16 H39"/>',
  // a campfire: logs and a flame
  holdfast: '<path d="M24 8 C30 15 33 19 31 26 C30 30 27 31 24 31 C20 31 17 28 18 24 C19 20 22 20 22 15 C22 12 23 10 24 8 Z" fill="currentColor" fill-opacity=".35"/><path d="M12 38 L36 30 M12 30 L36 38"/>',
  // a crate with straps
  salvage: '<path d="M8 17 L24 9 L40 17 V34 L24 42 L8 34 Z"/><path d="M8 17 L24 25 L40 17 M24 25 V42"/><path d="M16 13 L32 21"/>',
  // a spanner
  workshop: '<path d="M30 8 A9 9 0 1 0 40 18 L33 21 L27 15 L30 8 Z"/><path d="M27 20 L10 38 C9 40 11 42 13 41 L31 24"/>',
  // balance scales
  trader: '<path d="M24 8 V38 M14 38 H34 M10 14 H38"/><path d="M10 14 L5 26 H15 Z M38 14 L33 26 H43 Z"/><circle cx="24" cy="10" r="2.5" fill="currentColor"/>',
  // a gear with a centre hole
  tuneup: '<circle cx="24" cy="24" r="7"/><path d="M24 7 V12 M24 36 V41 M7 24 H12 M36 24 H41 M12 12 L15.5 15.5 M32.5 32.5 L36 36 M36 12 L32.5 15.5 M15.5 32.5 L12 36"/><circle cx="24" cy="24" r="13"/>',
  // a flare: a bright burst over a post
  rescue: '<path d="M24 6 V16 M24 32 V42 M8 24 H18 M30 24 H40 M13 13 L19 19 M29 29 L35 35 M35 13 L29 19 M19 29 L13 35"/><circle cx="24" cy="24" r="4" fill="currentColor"/>',
  // a question mark in a lozenge
  event: '<path d="M24 5 L43 24 L24 43 L5 24 Z"/><path d="M18.5 19 C18.5 14.5 29.5 14.5 29.5 20 C29.5 24 24 24.5 24 29"/><circle cx="24" cy="34" r="1.8" fill="currentColor"/>',
  // the squad's starting gate: an arch and a path
  gate: '<path d="M10 40 V22 A14 14 0 0 1 38 22 V40"/><path d="M24 40 V26"/>',
};

export type IconName = keyof typeof PATHS;

export const ICON_NAMES = Object.keys(PATHS);

/** An icon element. `label` is read out by screen readers; leave it empty for a decoration. */
export function nodeIcon(name: string, label = ''): SVGSVGElement {
  const body = PATHS[name] ?? PATHS.event;
  const el = svg(`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${body}</svg>`);
  return el;
}
