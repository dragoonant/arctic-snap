export type Kid = Node | string | null | undefined | false | Kid[];
type Props = {
  class?: string;
  text?: string;
  style?: string | Partial<CSSStyleDeclaration>;
  dataset?: Record<string, string | number | undefined>;
  [key: string]: unknown;
};

/** Tiny element builder: h('div', { class: 'x', onclick: fn }, child, 'text'). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') el.className = String(value);
    else if (key === 'text') el.textContent = String(value);
    else if (key === 'style') {
      if (typeof value === 'string') el.setAttribute('style', value);
      else Object.assign(el.style, value);
    } else if (key === 'dataset') {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) if (v !== undefined) el.dataset[k] = String(v);
    } else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value as EventListener);
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  append(el, kids);
  return el;
}

export function append(el: Element, kids: Kid[]): void {
  for (const kid of kids) {
    if (kid === null || kid === undefined || kid === false) continue;
    if (Array.isArray(kid)) append(el, kid);
    else el.append(typeof kid === 'string' ? document.createTextNode(kid) : kid);
  }
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** A DOM node from trusted SVG markup (our own constants only). */
export function svg(markup: string): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild as SVGSVGElement;
}

export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** The wall plate: a painted steel plate with clipped corners. Children go inside it. */
export function plate(cls: string, props: Props, ...kids: Kid[]): HTMLElement {
  const el = h('div', { ...props, class: `plate ${cls}` }, h('div', { class: 'paint' }), ...kids);
  return el;
}

/** A riveted button. */
export function button(label: Kid, onclick: (ev: MouseEvent) => void, opts: { cls?: string; color?: string; aria?: string; disabled?: boolean; wrapCls?: string } = {}): HTMLElement {
  const b = h('button', { class: `btn ${opts.cls ?? ''}`, type: 'button', onclick, 'aria-label': opts.aria, disabled: opts.disabled, style: opts.color ? `--b:${opts.color}` : undefined }, label);
  return h('div', { class: `btn-wrap ${opts.wrapCls ?? ''}` }, b);
}
