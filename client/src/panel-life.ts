import { t } from './i18n';
// A presentation owns its panels, observers and window handlers. The canvas,
// networking, gameplay input, touch controller and Testing Room console live
// for the session. Replacing panels must never install another input loop.
class PanelLife {
  private readonly controller = new AbortController();
  readonly signal = this.controller.signal;
  private readonly cleanup: (() => void)[] = [];
  private readonly pending = new Set<number>();

  onClose(fn: () => void) {
    this.cleanup.push(fn);
  }
  mutations(fn: MutationCallback) {
    const observer = new MutationObserver(fn);
    this.onClose(() => observer.disconnect());
    return observer;
  }
  resize(fn: ResizeObserverCallback) {
    const observer = new ResizeObserver(fn);
    this.onClose(() => observer.disconnect());
    return observer;
  }
  frame(fn: FrameRequestCallback) {
    const id = requestAnimationFrame((t) => {
      this.pending.delete(id);
      if (!this.signal.aborted) fn(t);
    });
    this.pending.add(id);
    return id;
  }
  close() {
    this.controller.abort();
    for (const id of this.pending) cancelAnimationFrame(id);
    this.pending.clear();
    for (const fn of this.cleanup.reverse()) fn();
    this.cleanup.length = 0;
  }
}
export let panels = new PanelLife();

/** Take the translated template before either presentation moves any
 * controls. Keep the actual console input (including history and replies). */
export function panelTemplate() {
  const originals = ['hud', 'lobby', 'pause', 'end'].map(
    (id) => document.getElementById(id)!.cloneNode(true) as HTMLElement,
  );
  const icon = document.querySelector<HTMLLinkElement>('link[rel=icon]');
  const href = icon?.href;
  return () => {
    panels.close();
    panels = new PanelLife();
    const consolePanel = document.getElementById('testpanel')!;
    for (const root of originals)
      document.getElementById(root.id)!.replaceWith(root.cloneNode(true));
    document.getElementById('testpanel')!.replaceWith(consolePanel);
    if (icon && href) icon.href = href;
  };
}

/** Keep pointer lock and keyboard focus with the game. A native dialog
 * in the top layer must contain the cover while it is open. */
export function showTransition() {
  const status = document.createElement('div');
  status.setAttribute('role', 'status');
  status.textContent = t('Updating graphics…');
  status.style.cssText =
    'position:fixed;inset:0;display:grid;place-items:center;z-index:2147483647;background:rgba(10,15,21,.91);color:#fff;font:600 18px system-ui;cursor:progress';
  (document.querySelector('dialog[open]') ?? document.body).append(status);
  const painted = new Promise<void>((resolve) => {
    const timeout = setTimeout(resolve, 80);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        clearTimeout(timeout);
        resolve();
      }),
    );
  });
  return {
    painted,
    close() {
      status.remove();
    },
  };
}
