import { Screen, nav, state } from '../app';
import { button, h, plate } from '../dom';
import { PILOTS, PilotInfo } from '../../data/content';
import { autosave, newRun } from '../../session';
import { clearRun, loadSave } from '../../storage';
import { cardFace, groupCards, hex, unitFace } from '../plates';
import { inspectCard, inspectDef } from '../inspect';
import { keywordLines } from '../keywords';
import { artEl } from '../plates';
import { problemLine } from './common';
import { describeBonus } from '../../core/pilot';

const HOUSE_COLOUR: Record<string, string> = { Rustwrights: '#e2b21f', 'The Choir': '#2fa79a', Emberlance: '#c8402c' };

export function pilotScreen(): Screen {
  const save = loadSave();
  const holderId = save.watch?.ace.id;
  const holderName = save.watch ? `${save.watch.ace.pilot} in ${save.watch.ace.name}` : null;
  let picked: PilotInfo | null = null;

  const detail = h('section', { class: 'detail' });
  const confirmWrap = h('div', { class: 'confirm' });

  const cards = new Map<PilotInfo, HTMLElement>();
  const houses = [...new Set(PILOTS.map((p) => p.house))];

  const pick = (p: PilotInfo): void => {
    picked = p;
    for (const [info, el] of cards) {
      el.classList.toggle('picked', info === p);
      el.setAttribute('aria-pressed', String(info === p));
    }
    renderDetail();
  };

  function renderDetail(): void {
    const p = picked;
    if (!p) {
      detail.replaceChildren(plate('panel hint', {}, h('h2', { class: 'st', text: 'Pick a pilot' }), h('p', { text: 'Each pilot flies one mech and starts with their house deck. Tap a plate to see the mech, the deck and what they become if they ever hold the Watch.' })));
      confirmWrap.replaceChildren(button('Pick a pilot', () => {}, { disabled: true, cls: 'confirm-btn' }));
      return;
    }
    const mech = unitFace(p.ace, { ace: true });
    mech.classList.add('big');
    mech.addEventListener('click', () => inspectDef(mech, p.ace, { ace: true }));
    const grouped = groupCards(p.deck);
    const kws = keywordLines(p.ace.keywords);
    detail.replaceChildren(
      plate(
        'panel',
        {},
        h(
          'div',
          { class: 'detail-head' },
          mech,
          h(
            'div',
            { class: 'detail-text' },
            h('span', { class: 'lbl st', text: p.house }),
            h('h2', { class: 'st', text: `${p.ace.pilot} in ${p.ace.name}` }),
            h('p', { text: p.blurb }),
            p.ace.bonus ? h('p', { class: 'pilot-bonus' }, h('b', { text: `${p.ace.pilot}'s bonus: ` }), describeBonus(p.ace.bonus)) : null,
            p.ace.skill ? h('p', { class: 'pilot-skill' }, h('b', { text: `Skill, ${p.ace.skill.name} (every ${p.ace.skill.cooldown} turns): ` }), p.ace.skill.text) : null,
            kws.length ? h('p', { class: 'kwline' }, kws.map((k) => h('em', { text: k.chip }))) : null,
            h('p', { class: 'form' }, h('b', { text: 'As Watch-holder: ' }), p.formText),
          ),
        ),
        h('h3', { class: 'st sub', text: `Starting deck (${p.deck.length} cards)` }),
        h(
          'div',
          { class: 'deck-row' },
          grouped.map(({ card, count }) => {
            const face = cardFace(card, { count });
            const hang = h('button', { class: 'tile', type: 'button', 'aria-label': `${card.name}${count > 1 ? `, ${count} copies` : ''}. Inspect.`, onclick: () => inspectCard(face, card) }, face);
            return hang;
          }),
        ),
      ),
    );
    const name = p.ace.pilot ?? p.ace.name;
    confirmWrap.replaceChildren(button(`Climb as ${name}`, () => begin(p), { cls: 'confirm-btn', color: 'var(--green)', aria: `Climb as ${name}` }));
  }

  const column = (house: string): HTMLElement =>
    h(
      'div',
      { class: 'house' },
      h('h2', { class: 'st house-name', style: `--house:${HOUSE_COLOUR[house] ?? '#9c4b2b'}` }, house),
      PILOTS.filter((p) => p.house === house).map((p) => {
        const locked = p.ace.id === holderId;
        const card = h(
          'button',
          {
            class: `plate pilotcard${locked ? ' locked' : ''}`,
            type: 'button',
            disabled: locked,
            'aria-pressed': 'false',
            style: `--house:${hex(p.ace.color)}`,
            onclick: () => pick(p),
          },
          h('div', { class: 'paint' }, h('i', { class: 'stripe' })),
          artEl(p.ace),
          h('div', { class: 'pc-text' }, h('b', { class: 'st', text: p.ace.pilot ?? '' }), h('span', { text: p.ace.name }), locked ? h('em', { class: 'lock', text: 'In the Cradle' }) : h('span', { class: 'nums', text: `Hull ${p.ace.hull} · Power ${p.ace.power} · Cycle ${p.ace.cycle}` })),
          locked ? h('p', { class: 'why', text: `${p.ace.pilot} holds the Watch and cannot fly until someone relieves them.` }) : null,
        );
        cards.set(p, card);
        return card;
      }),
    );

  const el = h(
    'div',
    { class: 'screen pilots' },
    h(
      'header',
      { class: 'bar' },
      h('div', {}, h('h1', { class: 'st', text: 'Choose your pilot' }), h('p', { text: holderName ? `${holderName} holds the Watch. Someone has to climb up and relieve them.` : 'Watch Zero, the Founder, has held the Watch since the fall. Someone has to climb up and relieve them.' })),
      button('Back', () => nav.title(), { cls: 'small pale' }),
    ),
    problemLine(),
    h('div', { class: 'pilot-body' }, h('div', { class: 'houses' }, houses.map(column)), detail),
    confirmWrap,
  );
  renderDetail();
  return { el };
}

function begin(pilot: PilotInfo): void {
  const run = newRun(pilot);
  clearRun();
  state.run = run;
  state.pilot = pilot;
  state.battle = null;
  autosave(run, null);
  nav.map();
}
