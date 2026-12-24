import { applyTitle, titleFor } from '../gametitle';
import { Screen, nav, state } from '../app';
import { button, h, plate } from '../dom';
import { loadSave } from '../../storage';
import { spireMural } from '../mural';
import { bandNames, place } from '../bands';
import { rosterPlate } from './title';

export function endScreen(): Screen {
  const run = state.run!;
  const won = run.status === 'won';
  const pilot = run.ace.pilot ?? run.ace.name;
  let body: HTMLElement;
  if (won) {
    applyTitle();
    const save = loadSave();
    const relieved = state.relieved ?? 'The last holder';
    body = h(
      'div',
      { class: 'end-col' },
      h('div', { class: 'kicker', text: `Watch relieved: ${titleFor(Math.max(0, save.reliefs.length - 1))} becomes ${titleFor(save.reliefs.length)}` }),
      h('h1', { class: 'title st st-big', text: `${pilot} takes the Watch` }),
      rosterPlate({ newHolder: pilot, relieved: [...save.reliefs].reverse(), climbNo: save.reliefs.length, note: `${run.ace.name}, with the squad that climbed with them. ${relieved} is relieved and goes home.` }),
      h('p', { class: 'end-text', text: `${relieved} is relieved and goes home. ${pilot} sits in the Cradle. Next climb, ${pilot} and the two strongest wingmates of this squad are waiting at the top.` }),
      button('Back to the roster', () => nav.title(), { cls: 'confirm-btn', color: 'var(--green)', wrapCls: 'end-btn' }),
    );
  } else {
    const at = place(run);
    const bands = [...bandNames(run.stops)];
    body = h(
      'div',
      { class: 'end-col' },
      h('div', { class: 'kicker', text: 'Climb ended' }),
      h('h1', { class: 'title st st-big lost', text: 'The climb ends here' }),
      plate(
        'panel',
        {},
        h('span', { class: 'lbl st', text: 'Where it ended' }),
        h('h2', { class: 'st', text: state.fallAt ?? at.band }),
        h('p', { text: `${at.band}, stop ${at.stop} of ${at.stops}.` }),
        h('p', { text: state.fall ? `${state.fall} relieved ${pilot} of the climb. ${run.ace.name} is down.` : `${run.ace.name} is down. ${pilot} is relieved of the climb.` }),
        h('p', { text: 'Another pilot will have to make the climb. Your Watch roster is unchanged.' }),
      ),
      button('Back to the roster', () => nav.title(), { cls: 'confirm-btn', color: 'var(--amber)', wrapCls: 'end-btn' }),
    );
    void bands;
  }
  const names = [...bandNames(run.stops)];
  const at = place(run);
  const el = h('div', { class: `screen end${won ? ' won' : ' lost'}` }, spireMural(names.map((n) => ({ label: n })), won ? names.length - 1 : at.bandIndex, { left: 'The Spire', right: won ? 'The Cradle is yours' : `Fell in ${at.band}` }, true, true), body);
  return { el };
}
