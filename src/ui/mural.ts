import { h, svg } from './dom';
import { SPIRE_ART } from './art';

export interface MuralNode {
  label: string;
  sub?: string;
}

const PTS: [number, number][] = [
  [650, 706],
  [644, 560],
  [652, 410],
  [661, 250],
  [657, 108],
];

/** The Spire with a chalk line up it. Nodes below `here` are done, `here` is lit, the rest are dashed. */
export function spireMural(nodes: MuralNode[], here: number, caption: { left: string; right: string }, showYou: boolean, compact = false): HTMLElement {
  const pts = nodes.length === PTS.length ? PTS : PTS.slice(0, nodes.length);
  const seg = (i: number): string => {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    return `M${x0} ${y0} C${x0 - 24} ${y0 - 50} ${x1 + 26} ${y1 + 50} ${x1} ${y1}`;
  };
  const done = pts.slice(0, -1).map((_, i) => (i < here ? `<path d="${seg(i)}" stroke="#f3efe3" stroke-width="12" opacity=".95"/>` : `<path d="${seg(i)}" stroke="#f3efe3" stroke-width="11" stroke-dasharray="3 24" opacity=".8"/>`)).join('');
  const dots = pts
    .map(([x, y], i) => {
      const isHere = i === here && showYou;
      const fill = isHere ? '#f2a929' : i < here ? '#f3efe3' : '#2b221b';
      const r = isHere ? 30 : 18;
      const numFill = i < here && !isHere ? '#1b1511' : isHere ? '#1b1511' : '#f3efe3';
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${isHere ? '#f2a929' : '#f3efe3'}" stroke-width="10" opacity="${i > here ? 0.9 : 1}"/><text x="${x}" y="${y + 9}" font-size="${isHere ? 30 : 22}" text-anchor="middle" fill="${numFill}" font-family="Saira Stencil One,sans-serif">${i + 1}</text>`;
    })
    .join('');
  const labels = nodes
    .map((n, i) => {
      const [x, y] = pts[i];
      const words = n.label.replace(/^The /i, '').toUpperCase().split(' ');
      const lines = compact && words.length > 1 ? [words[0], words.slice(1).join(' ')] : [words.join(' ')];
      const fill = compact && i === here && showYou ? '#f2a929' : '#f3efe3';
      const size = compact ? 22 : 24;
      const text = lines.map((l, k) => `<text x="${x + 44}" y="${y + (k - (lines.length - 1) / 2) * 26 + 8}" font-size="${size}" fill="${fill}" letter-spacing="${compact ? 1 : 2}" font-family="Saira Stencil One,sans-serif">${l}</text>`).join('');
      return text + (n.sub ? `<text x="${x + 44}" y="${y + 38}" font-size="22" fill="#f2a929" font-weight="700" font-family="Barlow,sans-serif">${n.sub}</text>` : '');
    })
    .join('');
  const you = !compact && showYou && here >= 0 && here < pts.length ? `<g stroke="#f2a929" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M${pts[here][0] - 48} ${pts[here][1]} h-40 m16 -16 l-16 16 l16 16"/></g><text x="${pts[here][0] - 100}" y="${pts[here][1] - 30}" font-size="34" fill="#f2a929" text-anchor="end" font-family="Saira Stencil One,sans-serif">YOU</text>` : '';
  const art = svg(`<svg viewBox="0 0 1344 768" preserveAspectRatio="xMidYMid slice" role="img" aria-label="The Spire with a chalk line up it">
    <defs><filter id="ch" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="5" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="9"/></filter><filter id="tone"><feColorMatrix type="saturate" values=".75"/></filter></defs>
    <image href="${SPIRE_ART}" x="0" y="0" width="1344" height="768" filter="url(#tone)"/>
    <rect width="1344" height="768" fill="#1b1511" opacity=".18"/>
    <g filter="url(#ch)" fill="none" stroke-linecap="round">${done}<g stroke-width="1">${dots}</g>${you}</g>
    <g class="lbl">${labels}</g>
  </svg>`);
  return h(
    'aside',
    { class: 'mural plate' },
    h('div', { class: 'paint' }),
    h('i', { class: 'pl', style: 'left:6rem;top:6rem' }),
    h('i', { class: 'pl', style: 'right:6rem;top:6rem' }),
    h('div', { class: 'frame' }, art),
    h('div', { class: 'cap' }, h('b', { class: 'st', text: caption.left }), h('span', { text: caption.right })),
  );
}
