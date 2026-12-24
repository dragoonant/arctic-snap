import { figureArt } from '../art';
import { Rig, createRig } from './rig';
import { KITS, Recipe, kitRecipe, partSrc } from './kits';

/**
 * The figure a unit stands as on the fight board: the layered rig (D23 to D30) over the old cut-out.
 *
 * The cut-out is drawn at once and stays until every layer of the rig has loaded; if one fails to load the rig is dropped
 * and the cut-out stays, so a figure is never missing. Put together at rest the layers are the cut-out, so the swap cannot be seen.
 */
export interface BoardFigure {
  /** The `.sprite` box: put it in the figure's body. */
  sprite: HTMLElement;
  rig: Rig | null;
  /** True once the layers have replaced the cut-out. */
  readonly rigged: boolean;
  destroy(): void;
}

const baseId = (id: string): string => (id in KITS ? id : id.replace(/^watch-/, ''));
export const kitIdFor = (id: string): string | undefined => (baseId(id) in KITS ? baseId(id) : undefined);

export interface UnitLook {
  id: string;
  boss?: boolean;
  /** An elite: a mixed build and a repaint, so it reads as a different machine from its common kin. */
  elite?: boolean;
}

/**
 * Which build a unit is. A common unit is its kit as drawn. A boss is the same machine repainted deeper and darker
 * (the Watch-holder, cold and pale); an elite is the same machine with another kit's head and a repaint (D24).
 */
export function recipeFor(look: UnitLook, uid: number): Recipe | null {
  const id = kitIdFor(look.id);
  if (!id) return null;
  const r: Recipe = kitRecipe(id);
  if (look.id.startsWith('watch-')) r.paint = { hue: 165, sat: 0.7, light: 1.12 };
  else if (look.boss) r.paint = { hue: -14, sat: 1.28, light: 0.86 };
  else if (look.elite) {
    const kit = KITS[id];
    const donors = Object.values(KITS).filter((k) => k.id !== id && k.faces === kit.faces && Object.values(k.parts).some((p) => p.kind === 'head') && Object.values(k.parts).some((p) => p.kind === 'arm'));
    if (donors.length) r.head = donors[uid % donors.length].id;
    r.paint = { hue: 24, sat: 1.15, light: 0.94 };
  }
  return r;
}

/** Builds the figure for one unit. `flip` mirrors it so it faces the other side (your units face right, the enemy left). */
export function makeFigure(look: UnitLook, uid: number, flip: boolean, standIn: () => Element): BoardFigure {
  const sprite = document.createElement('div');
  sprite.className = `sprite${flip ? ' flip' : ''}`;
  const src = figureArt(look.id);
  if (src) {
    const img = document.createElement('img');
    img.className = 'cut';
    img.src = src;
    img.alt = '';
    img.draggable = false;
    img.addEventListener('error', () => {
      img.dataset.fails = String(Number(img.dataset.fails ?? 0) + 1);
      if (Number(img.dataset.fails) >= 2) img.replaceWith(standIn());
    });
    sprite.append(img);
  } else sprite.append(standIn());

  let rig: Rig | null = null;
  let rigged = false;
  let gone = false;
  const recipe = recipeFor(look, uid);
  const build = (r: Recipe): Rig | null => {
    try {
      return createRig(r);
    } catch {
      return null;
    }
  };
  if (recipe) {
    rig = build(recipe) ?? (recipe.head || recipe.paint ? build(kitRecipe(recipe.base)) : null);
    if (rig) {
      const r = rig;
      r.el.classList.add('hidden');
      sprite.append(r.el);
      const imgs = r.images();
      let waiting = imgs.filter((i) => !(i.complete && i.naturalWidth > 0)).length;
      const drop = (): void => {
        if (gone || !rig) return;
        rig.destroy();
        rig = null;
        sprite.classList.add('rig-failed');
      };
      const ready = (): void => {
        if (gone || !rig) return;
        rigged = true;
        r.el.classList.remove('hidden');
        sprite.classList.add('rigged');
      };
      if (imgs.some((i) => i.complete && i.naturalWidth === 0)) drop();
      else if (waiting === 0) ready();
      else
        for (const i of imgs)
          if (!(i.complete && i.naturalWidth > 0)) {
            i.addEventListener('load', () => {
              if (--waiting === 0) ready();
            }, { once: true });
            i.addEventListener('error', drop, { once: true });
          }
    }
  }
  return {
    sprite,
    get rig() {
      return rig;
    },
    get rigged() {
      return rigged;
    },
    destroy() {
      gone = true;
      rig?.destroy();
      rig = null;
    },
  };
}

/** Fetches the layers of the given units' kits so a figure is whole the moment it appears. Resolves when done or after `cap` ms. */
export function preloadKits(ids: string[], cap = 1500): Promise<void> {
  const urls = new Set<string>();
  for (const id of ids) {
    const k = kitIdFor(id);
    if (!k) continue;
    for (const name of Object.keys(KITS[k].parts)) {
      const u = partSrc(k, name);
      if (u) urls.add(u);
    }
  }
  return new Promise((resolve) => {
    let left = urls.size;
    if (!left) return resolve();
    const done = (): void => {
      if (--left <= 0) resolve();
    };
    setTimeout(resolve, cap);
    for (const u of urls) {
      const img = new Image();
      img.onload = img.onerror = done;
      img.src = u;
    }
  });
}

/** Every mech id a fight is likely to show: your ace and deck, and everything in the stop's waves. */
export function fightUnitIds(run: { ace: { id: string }; deck: { kind: string; unit?: { id: string } }[] }, stop: unknown): string[] {
  const ids = new Set<string>([run.ace.id]);
  for (const c of run.deck) if (c.kind === 'unit' && c.unit) ids.add(c.unit.id);
  const waves = (stop as { encounter?: { waves?: { units?: { id: string }[] }[] } } | null)?.encounter?.waves ?? [];
  for (const w of waves) for (const u of w.units ?? []) ids.add(u.id);
  return [...ids];
}
