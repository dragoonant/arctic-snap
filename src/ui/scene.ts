import { settings, stepMs } from './settings';

/**
 * The place a fight happens in (D34): a painted backdrop per band with slow drift and a little parallax,
 * one or two code-drawn mid layers (weather, lamps, debris), coloured light thrown by shots and blasts,
 * and a vignette. Everything here is cosmetic, takes no pointer input, and moves with transforms and opacity only.
 *
 * Paintings are optional: drop `wastes.jpg`, `cloud.jpg`, `docks.jpg`, `orbit.jpg` or `cradle.jpg` into
 * assets/backdrops and it is used; until then a gradient scene drawn in CSS stands in.
 */
export type Band = 'wastes' | 'cloud' | 'docks' | 'orbit' | 'cradle';

export const BANDS: Band[] = ['wastes', 'cloud', 'docks', 'orbit', 'cradle'];

const files = import.meta.glob<string>('../assets/backdrops/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' });
const PAINTINGS: Record<string, string> = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.[a-z]+$/g, ''), url]));

/** The band of a stop, from its name (the same reading as the music uses). `?scene=docks` previews another one. */
export function bandKey(stop: { band?: string; cradle?: boolean } | null | undefined): Band {
  let forced = '';
  try {
    forced = new URLSearchParams(location.search).get('scene') ?? '';
  } catch {
    // No address bar to read.
  }
  if ((BANDS as string[]).includes(forced)) return forced as Band;
  if (stop?.cradle) return 'cradle';
  const name = (stop?.band ?? '').toLowerCase();
  if (name.includes('cloud')) return 'cloud';
  if (name.includes('dock')) return 'docks';
  if (name.includes('orbit')) return 'orbit';
  if (name.includes('cradle')) return 'cradle';
  return 'wastes';
}

/** Colour of the light a shot or blast throws across the scene. */
export const LIGHT = {
  fist: '#ffe6b0',
  blade: '#cfe8ff',
  autocannon: '#ffcf6a',
  cannon: '#ff9a3a',
  missile: '#ff7a3a',
  rail: '#a8d8ff',
  lance: '#ff9a3a',
  flame: '#ff6a2a',
  sonic: '#7fe8d8',
  drone: '#ffe08a',
  blast: '#ffb060',
  vent: '#ff5a2a',
  hymn: '#7fe0d2',
  shield: '#9fdcff',
  heal: '#9fe8b0',
  stance: '#ff7a5a',
  jam: '#ff907b',
} as const;
export type LightKind = keyof typeof LIGHT;

// Tiles drawn in code, as CSS image values.
const uri = (svg: string): string => `url('data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}')`;
const dots = (n: number, w: number, h: number, colours: string[], rMin: number, rMax: number, seed: number): string => {
  let s = seed;
  const r = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">`;
  for (let i = 0; i < n; i++) out += `<circle cx="${(r() * w).toFixed(1)}" cy="${(r() * h).toFixed(1)}" r="${(rMin + r() * (rMax - rMin)).toFixed(2)}" fill="${colours[Math.floor(r() * colours.length)]}"/>`;
  return `${out}</svg>`;
};
const TILES = {
  grit: uri(dots(70, 600, 300, ['#f3c98a', '#e9b070', '#fff0d0'], 0.6, 1.8, 7)),
  sparks: uri(dots(26, 600, 400, ['#ffb050', '#ff8a2a', '#ffe0a0'], 1, 2.4, 11)),
  stars: uri(dots(140, 700, 420, ['#ffffff', '#cfe4ff', '#ffe9c8'], 0.4, 1.5, 3)),
  starsBig: uri(dots(18, 700, 420, ['#ffffff', '#bcd8ff'], 1.4, 2.6, 5)),
  motes: uri(dots(34, 600, 400, ['#c9fff3', '#8ff0e0', '#ffffff'], 1, 2.8, 13)),
  wisp: uri(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="160"><defs><radialGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><ellipse cx="170" cy="80" rx="170" ry="34" fill="url(#g)"/><ellipse cx="520" cy="96" rx="230" ry="30" fill="url(#g)"/><ellipse cx="800" cy="70" rx="140" ry="26" fill="url(#g)"/></svg>`),
  haze: uri(`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="220"><defs><radialGradient id="g"><stop offset="0" stop-color="#e8b070" stop-opacity=".55"/><stop offset="1" stop-color="#e8b070" stop-opacity="0"/></radialGradient></defs><ellipse cx="250" cy="110" rx="260" ry="70" fill="url(#g)"/><ellipse cx="760" cy="120" rx="300" ry="60" fill="url(#g)"/></svg>`),
};

/** Silhouettes drawn in code for the gradient scenes (a full-screen picture, stretched). */
const sil = (body: string): string => uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="none">${body}</svg>`);
const SIL: Record<Band, string> = {
  wastes: sil('<path d="M770 0h22l12 560h-46z" fill="#3a2316" opacity=".5"/><path d="M752 140h58M756 260h50M760 380h42M762 480h38" stroke="#3a2316" stroke-width="5" opacity=".5"/><path d="M0 900V610Q220 540 430 600T850 570T1250 610T1600 560V900Z" fill="#2b1a10" opacity=".85"/><path d="M0 900V700Q300 640 620 690T1120 680T1600 710V900Z" fill="#1a0f09"/><path d="M180 700l30-60 26 48 40-34 20 46z M1220 690l34-70 30 52 44-30 22 48z" fill="#120a06"/>'),
  cloud: sil('<path d="M820 0h16l6 520h-30z" fill="#eaf3fa" opacity=".5"/><ellipse cx="260" cy="700" rx="420" ry="120" fill="#ffffff" opacity=".7"/><ellipse cx="1180" cy="720" rx="520" ry="140" fill="#f4f9ff" opacity=".8"/><ellipse cx="720" cy="820" rx="760" ry="130" fill="#dbe9f6"/><ellipse cx="1500" cy="560" rx="240" ry="60" fill="#ffffff" opacity=".5"/><ellipse cx="140" cy="520" rx="260" ry="50" fill="#ffffff" opacity=".45"/>'),
  docks: sil('<path d="M180 900V260h18V900z M90 260h360v16H90z M430 276v110h-14V276z M120 276l60-70 60 70z" fill="#06171a"/><path d="M1180 900V200h22V900z M1060 200h440v18H1060z M1480 218v150h-16V218z M1100 218l80-80 80 80z" fill="#06171a"/><path d="M0 900V760H260V690H420V760H640V720H760V760H1000V700H1160V760H1600V900Z" fill="#0a2124"/><path d="M0 900V820H1600V900Z" fill="#051113"/><path d="M300 690h40v-30h60v30" fill="#0e2d30"/>'),
  orbit: sil('<path d="M0 120L260 0H340L90 150z" fill="#0b1226"/><path d="M1600 80L1300 0H1220L1500 130z" fill="#0b1226"/><rect x="40" y="160" width="220" height="60" fill="#10204a" opacity=".8" transform="rotate(-8 150 190)"/><rect x="1340" y="140" width="220" height="60" fill="#10204a" opacity=".8" transform="rotate(7 1450 170)"/><path d="M0 900V820Q400 780 800 800T1600 790V900Z" fill="#050a18"/>'),
  cradle: sil('<path d="M300 900V160Q300 40 420 40H1180Q1300 40 1300 160V900H1250V170Q1250 90 1170 90H430Q350 90 350 170V900Z" fill="#04201f" opacity=".85"/><rect x="760" y="0" width="80" height="320" fill="#0a3b38"/><rect x="780" y="0" width="40" height="320" fill="#6ff0dc" opacity=".35"/><path d="M0 900V780H1600V900Z" fill="#031615"/>'),
};

/** What a scene is made of, as markup: layers that move only by transform and opacity. */
function layersFor(band: Band): string {
  switch (band) {
    case 'wastes':
      return `<i class="sc-sun"></i><i class="sc-belt a" style="background-image:${TILES.haze}"></i><i class="sc-belt b" style="background-image:${TILES.haze}"></i><i class="sc-belt grit" style="background-image:${TILES.grit}"></i><i class="sc-belt grit g2" style="background-image:${TILES.grit}"></i>`;
    case 'cloud':
      return `<i class="sc-glare"></i><i class="sc-belt a" style="background-image:${TILES.wisp}"></i><i class="sc-belt b" style="background-image:${TILES.wisp}"></i><i class="sc-belt c" style="background-image:${TILES.wisp}"></i>`;
    case 'docks':
      return `<i class="sc-cable c1"></i><i class="sc-cable c2"></i><i class="sc-cable c3"></i><i class="sc-lamp l1"></i><i class="sc-lamp l2"></i><i class="sc-rise" style="background-image:${TILES.sparks}"></i><i class="sc-rise r2" style="background-image:${TILES.sparks}"></i>`;
    case 'orbit':
      return `<i class="sc-stars" style="background-image:${TILES.stars}"></i><i class="sc-stars big" style="background-image:${TILES.starsBig}"></i><i class="sc-limb"></i><i class="sc-junk j1"></i><i class="sc-junk j2"></i><i class="sc-junk j3"></i><i class="sc-junk j4"></i>`;
    case 'cradle':
      return `<i class="sc-core"></i><i class="sc-pulse p1"></i><i class="sc-pulse p2"></i><i class="sc-pulse p3"></i><i class="sc-rise motes" style="background-image:${TILES.motes}"></i><i class="sc-rise motes r2" style="background-image:${TILES.motes}"></i>`;
  }
}

export interface SceneLight {
  /** Throws a coloured glow across the scene from a point (pixels from the top left of the screen). */
  flash(at: { x: number; y: number }, kind: LightKind, strength?: number, ms?: number): void;
  /** One sweep of light across the deck (a turn banner, a wave). */
  sweep(kind?: LightKind): void;
}

export interface Scene extends SceneLight {
  /** Goes behind everything on the screen. */
  back: HTMLElement;
  /** Goes over the deck and under the hand: flashes and the vignette. */
  front: HTMLElement;
  band: Band;
  /** Stops the weather and drift while the tab is hidden. */
  pause(on: boolean): void;
  destroy(): void;
}

export function createScene(band: Band, boss: boolean): Scene {
  const still = (): boolean => settings().reduceMotion;
  const back = document.createElement('div');
  back.className = `scene sc-${band}${boss ? ' sc-boss' : ''}`;
  back.setAttribute('aria-hidden', 'true');
  const paint = PAINTINGS[band];
  back.innerHTML = `<div class="sc-par p1"><div class="sc-drift"><i class="sc-gradient" style="--sil:${SIL[band]}"></i>${paint ? `<img class="sc-paint" alt="" draggable="false" src="${paint}">` : ''}</div></div><div class="sc-par p2"><div class="sc-mid">${layersFor(band)}</div></div><i class="sc-dim"></i>`;
  const img = back.querySelector<HTMLImageElement>('.sc-paint');
  if (img) {
    img.addEventListener('load', () => img.classList.add('on'));
    img.addEventListener('error', () => img.remove());
    if (img.complete && img.naturalWidth) img.classList.add('on');
  }

  const front = document.createElement('div');
  front.className = `sc-front sc-${band}`;
  front.setAttribute('aria-hidden', 'true');
  front.innerHTML = '<i class="sc-vignette"></i>';

  // Parallax: the layers shift a little against the pointer (or the tilt of the device).
  let raf = 0;
  let px = 0;
  let py = 0;
  const apply = (): void => {
    raf = 0;
    back.style.setProperty('--px', px.toFixed(3));
    back.style.setProperty('--py', py.toFixed(3));
  };
  const queue = (x: number, y: number): void => {
    px = x;
    py = y;
    if (!raf) raf = requestAnimationFrame(apply);
  };
  const onMove = (ev: PointerEvent): void => {
    if (still() || ev.pointerType === 'touch') return;
    queue((ev.clientX / innerWidth) * 2 - 1, (ev.clientY / innerHeight) * 2 - 1);
  };
  const onTilt = (ev: DeviceOrientationEvent): void => {
    if (still() || ev.gamma === null || ev.beta === null) return;
    queue(Math.max(-1, Math.min(1, ev.gamma / 25)), Math.max(-1, Math.min(1, (ev.beta - 50) / 25)));
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('deviceorientation', onTilt, { passive: true });

  let live = 0;
  const flash: SceneLight['flash'] = (at, kind, strength = 0.6, ms = 260) => {
    if (still() || live >= 4 || typeof front.animate !== 'function') return;
    live++;
    const f = document.createElement('i');
    f.className = 'sc-flash';
    const c = LIGHT[kind];
    f.style.background = `radial-gradient(ellipse 46% 60% at ${at.x}px ${at.y}px, ${c} 0%, ${c}99 22%, ${c}00 70%)`;
    front.append(f);
    const a = f.animate([{ opacity: 0 }, { opacity: Math.min(1, strength), offset: 0.18 }, { opacity: 0 }], { duration: stepMs(ms), easing: 'ease-out' });
    a.onfinish = a.oncancel = () => {
      live--;
      f.remove();
    };
  };
  const sweep: SceneLight['sweep'] = (kind = 'fist') => {
    if (still() || typeof front.animate !== 'function') return;
    const s = document.createElement('i');
    s.className = 'sc-sweep';
    s.style.setProperty('--c', LIGHT[kind]);
    front.append(s);
    const a = s.animate([{ transform: 'translateX(-60%) skewX(-18deg)', opacity: 0 }, { opacity: 0.8, offset: 0.25 }, { opacity: 0.8, offset: 0.7 }, { transform: 'translateX(160%) skewX(-18deg)', opacity: 0 }], { duration: stepMs(900), easing: 'ease-in-out' });
    a.onfinish = a.oncancel = () => s.remove();
  };

  return {
    back,
    front,
    band,
    flash,
    sweep,
    pause(on) {
      back.classList.toggle('paused', on);
    },
    destroy() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('deviceorientation', onTilt);
      if (raf) cancelAnimationFrame(raf);
      back.remove();
      front.remove();
    },
  };
}
