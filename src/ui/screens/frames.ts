import { Screen, nav } from '../app';
import { button, h } from '../dom';
import { figureArt } from '../art';
import { Rig, RigAction, createRig } from '../rig/rig';
import { KITS, Recipe, kitRecipe, randomRecipe } from '../rig/kits';

/**
 * The frame shop: the audition page for layered figures (D23 to D26). It is reached by adding #frames
 * to the address and changes nothing in the game. Each kit stands beside the picture it was cut from,
 * and a row of figures is put together from the kits' mixed parts.
 * Every mech in the game has a kit (D30).
 */
export function framesScreen(): Screen {
  const rigs: Rig[] = [];
  const cell = (caption: string, body: HTMLElement, cls = ''): HTMLElement => h('div', { class: `frame-cell ${cls}` }, body, h('span', { class: 'cap', text: caption }));
  const rigCell = (caption: string, recipe: Recipe, cls = ''): HTMLElement => {
    const rig = createRig(recipe);
    rigs.push(rig);
    return cell(caption, rig.el, cls);
  };

  const pairs = h(
    'div',
    { class: 'frames-row' },
    Object.values(KITS).map((kit) => [
      cell(`${kit.name}, approved`, h('img', { class: 'old', src: figureArt(kit.id) ?? '', alt: `${kit.name}, the approved picture` })),
      rigCell(`${kit.name}, layered`, kitRecipe(kit.id)),
    ]),
  );

  const mixRow = h('div', { class: 'frames-row mix' });
  let mixed: Rig[] = [];
  const FIXED: Recipe[] = [
    { base: 'homesick', head: 'tithe-gunner', paint: { hue: 205, sat: 0.85 } },
    { base: 'tithe-gunner', head: 'homesick', back: 'homesick', paint: { hue: 60, sat: 1.1 } },
    { base: 'homesick', arms: 'tithe-gunner', paint: { hue: 95, sat: 0.9 } },
    { base: 'tithe-gunner', legs: 'homesick', paint: { hue: 300, sat: 0.8 } },
  ];
  const roll = (first: boolean): void => {
    for (const r of mixed) {
      rigs.splice(rigs.indexOf(r), 1);
      r.destroy();
    }
    mixed = [];
    mixRow.replaceChildren();
    for (let i = 0; i < 6; i++) {
      const recipe = first && i < FIXED.length ? FIXED[i] : randomRecipe();
      const before = rigs.length;
      mixRow.append(rigCell(`Build ${i + 1}`, recipe, i % 2 ? 'right' : ''));
      mixed.push(rigs[before]);
    }
  };
  roll(true);

  const all = (action: RigAction): void => rigs.forEach((r, i) => setTimeout(() => r.play(action), i * 40));
  const controls = h(
    'div',
    { class: 'frames-ctl' },
    button('Fire', () => all('fire'), { cls: 'small' }),
    button('Strike', () => all('strike'), { cls: 'small' }),
    button('Take a hit', () => all('hit'), { cls: 'small' }),
    button('Walk', () => rigs.forEach((r) => r.play('march')), { cls: 'small' }),
    button('Break apart', () => rigs.forEach((r) => r.breakApart()), { cls: 'small' }),
    button('Rebuild', () => rigs.forEach((r) => r.rebuild()), { cls: 'small pale' }),
    button('Roll new builds', () => roll(false), { cls: 'small pale' }),
  );

  const body = h('div', { class: 'frames-body' }, controls, h('h2', { class: 'st' }, 'Kits', h('small', { text: `all ${Object.keys(KITS).length} mechs: the approved picture, then the same picture cut into moving layers` })), pairs, h('h2', { class: 'st' }, 'Builds', h('small', { text: 'one kit with parts hung on it from other kits, repainted; every second one faces right' })), mixRow);
  const onMove = (ev: PointerEvent): void => rigs.forEach((r) => r.lookAt(ev.clientX, ev.clientY));
  body.addEventListener('pointermove', onMove);
  const el = h(
    'div',
    { class: 'screen frames' },
    h('header', { class: 'bar' }, h('div', {}, h('h1', { class: 'st', text: 'Frame shop' }), h('p', { text: 'Layered figures on audition. Nothing here changes the game yet. Move the pointer, or drag a finger, to turn their heads.' })), button('Back', () => { history.replaceState(null, '', location.pathname + location.search); nav.title(); }, { cls: 'small pale' })),
    body,
  );
  return { el, destroy: () => rigs.forEach((r) => r.destroy()) };
}
