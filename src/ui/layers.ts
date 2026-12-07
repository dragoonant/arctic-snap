import { h, Kid, button } from './dom';

/** Open overlays, top last. Escape closes the top one. */
const stack: { close: () => void; el: HTMLElement }[] = [];

export const layerRoot = (): HTMLElement => document.getElementById('layers')!;

export function pushLayer(el: HTMLElement, close: () => void): () => void {
  layerRoot().append(el);
  const entry = { close, el };
  stack.push(entry);
  return () => {
    const i = stack.indexOf(entry);
    if (i >= 0) stack.splice(i, 1);
    el.remove();
  };
}

/** Closes the top overlay. Returns false if there was none. */
export function closeTop(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

export const hasLayer = (): boolean => stack.length > 0;

export interface SlateButton {
  label: Kid;
  onClick?: () => void;
  color?: string;
  /** Keep the slate open after the click. */
  keep?: boolean;
  aria?: string;
}

export interface SlateOpts {
  title: string;
  body?: Kid;
  buttons?: SlateButton[];
  cls?: string;
  /** Called when the slate is closed by Escape or a tap outside. */
  onCancel?: () => void;
  /** Tapping outside or Escape closes it. Default true. */
  dismissible?: boolean;
}

export interface SlateHandle {
  close: () => void;
  el: HTMLElement;
}

/** A chalkboard slate over the screen. Replaces alert, confirm and prompt (rule 8). */
export function openSlate(o: SlateOpts): SlateHandle {
  const dismissible = o.dismissible !== false;
  let release = (): void => {};
  const close = (): void => release();
  const cancel = (): void => {
    close();
    o.onCancel?.();
  };
  const body = h('div', { class: 'slate-body' }, o.body);
  const buttons = (o.buttons ?? []).map((b) =>
    button(
      b.label,
      () => {
        if (!b.keep) close();
        b.onClick?.();
      },
      { color: b.color, aria: b.aria, cls: 'small' },
    ),
  );
  const panel = h('div', { class: `slate panel ${o.cls ?? ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title }, h('h2', { class: 'st slate-title', text: o.title }), body, buttons.length ? h('div', { class: 'slate-actions' }, buttons) : null);
  const wrap = h('div', { class: 'slate-wrap', onpointerdown: (ev: Event) => { if (ev.target === wrap && dismissible) cancel(); } }, panel);
  release = pushLayer(wrap, dismissible ? cancel : () => {});
  requestAnimationFrame(() => (wrap.querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true }));
  return { close, el: panel };
}

/** A short message that fades by itself. */
export function toast(text: string, kind: 'warn' | 'info' = 'warn'): void {
  const el = h('div', { class: `toast ${kind}`, role: 'status', text });
  layerRoot().append(el);
  setTimeout(() => el.classList.add('out'), 2600);
  setTimeout(() => el.remove(), 3100);
}
