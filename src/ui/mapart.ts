/**
 * Painted pictures for the climb map. Drop `wastes.jpg`, `cloud.jpg`, `docks.jpg`, `orbit.jpg` and `cradle.jpg` (16:9)
 * into assets/map, and `<event id>.jpg` (4:3) into assets/events, and they are picked up. Until a file exists the
 * screens use a gradient or a plain panel.
 */
const byName = (files: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.jpg$/g, ''), url]));

const BACKDROPS = byName(import.meta.glob<string>('../assets/map/*.jpg', { eager: true, import: 'default' }));
const EVENT_ART = byName(import.meta.glob<string>('../assets/events/*.jpg', { eager: true, import: 'default' }));

/** The file name a band's picture has, and the name the stylesheet's fallback gradient goes by. */
export function bandSlug(band: string): string {
  const b = band.toLowerCase();
  if (b.includes('cloud')) return 'cloud';
  if (b.includes('dock')) return 'docks';
  if (b.includes('orbit')) return 'orbit';
  if (b.includes('cradle')) return 'cradle';
  return 'wastes';
}

export const mapBackdrop = (band: string): string | undefined => BACKDROPS[bandSlug(band)];
export const eventArt = (id: string): string | undefined => EVENT_ART[id];

/** Fetches the band pictures early so a screen change does not show a blank. */
export function preloadMapArt(): void {
  for (const url of Object.values(BACKDROPS)) {
    const img = new Image();
    img.src = url;
  }
}
