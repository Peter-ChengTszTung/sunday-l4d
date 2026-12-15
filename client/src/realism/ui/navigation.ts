import { panels as life } from '../../panel-life';
// Native buttons, details, select and range remain keyboard-operable. Keep
// menu focus separate from mouse capture. A connected standard gamepad can
// move focus, operate rows and dismiss the top layer.
import { t } from '../../i18n';
import { el, button, node } from './symbols';
const interactive = 'button:enabled, summary, input:enabled, select:enabled';
function targets(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>(interactive)).filter(
    (e) =>
      !e.closest('[inert]') &&
      e.getClientRects().length > 0 &&
      getComputedStyle(e).visibility !== 'hidden',
  );
}
function move(list: HTMLElement[], i: number) {
  const next = list[(i + list.length) % list.length];
  if (!next) return;
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: 'nearest' });
}
export function navigateMenus() {
  const lobby = el('lobby'),
    pause = el('pause'),
    hud = el('hud');
  const dialog = () => lobby.querySelector<HTMLDialogElement>('dialog[open]');
  // A native select cannot be opened from a polled button. Commit on
  // activation only, so moving past a graphics row never changes a setting.
  const popup = node('dialog', 'drawer pad-choices');
  const dismiss = button('close', t('Close'), true);
  dismiss.onclick = () => popup.close();
  const rows = node('div');
  popup.append(dismiss, rows);
  document.body.append(popup);
  life.onClose(() => {
    popup.remove();
    document.documentElement.classList.remove('using-pad');
  });
  const active = () =>
    popup.open ? popup : !pause.hidden ? pause : lobby.hidden ? null : (dialog() ?? lobby);
  function choose(select: HTMLSelectElement) {
    const current = select.selectedIndex;
    const items = Array.from(select.options, (option, i) => {
      const b = node('button', 'btn', option.textContent ?? '');
      b.type = 'button';
      b.disabled = option.disabled;
      b.setAttribute('aria-pressed', String(i === current));
      b.onclick = () => {
        popup.close();
        if (i === current) return;
        select.selectedIndex = i;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      };
      return b;
    });
    rows.replaceChildren(...items);
    popup.setAttribute(
      'aria-label',
      select.getAttribute('aria-label') ??
        select.labels?.[0]?.firstChild?.textContent ??
        t('Settings'),
    );
    popup.showModal();
    items[current]?.focus();
  }
  popup.addEventListener('keydown', (e) => e.stopPropagation());
  popup.addEventListener('mousedown', (e) => e.stopPropagation());
  for (const parent of [pause, lobby]) {
    life
      .mutations(() => {
        if (parent.hidden && popup.open) popup.close();
      })
      .observe(parent, { attributes: true, attributeFilter: ['hidden'] });
  }
  // The touch layer pauses on pointerdown. On a narrow screen it gets
  // hidden under that finger and Chromium may retarget the completed click
  // to the new close/settings controls. A new press always owns its click.
  let openingTouch = false;
  document.addEventListener(
    'pointerdown',
    (e) => {
      openingTouch = e.pointerType === 'touch' && !!(e.target as Element).closest?.('#tpause');
    },
    { capture: true, signal: life.signal },
  );
  pause.addEventListener(
    'click',
    (e) => {
      if (!openingTouch || !e.detail) return;
      openingTouch = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    { capture: true, signal: life.signal },
  );
  pause.setAttribute('role', 'dialog');
  pause.setAttribute('aria-modal', 'true');
  pause.setAttribute('aria-labelledby', 'paused-title');
  life
    .mutations(() => {
      hud.inert = !pause.hidden;
      if (!pause.hidden) {
        pause.scrollTop = 0;
        el('resume').focus({ preventScroll: true });
      }
    })
    .observe(pause, { attributes: true, attributeFilter: ['hidden'] });
  pause.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') return;
    // Don't add keys used for menu navigation to the game's held keys.
    e.stopPropagation();
    if (e.key !== 'Tab') return;
    const list = targets(pause);
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (i < 0 || (e.shiftKey ? i === 0 : i === list.length - 1)) {
      e.preventDefault();
      move(list, e.shiftKey ? -1 : 0);
    }
  });
  // Replaced room rows should keep their focus across the periodic poll.
  let focusedRoom = '';
  document.addEventListener(
    'focusin',
    (e) => {
      focusedRoom =
        (e.target as Element).closest('#rooms li')?.querySelector('b')?.textContent ?? '';
    },
    { signal: life.signal },
  );
  const rooms = el('rooms');
  life
    .mutations(() => {
      if (!focusedRoom || !dialog() || document.activeElement !== document.body) return;
      const row = Array.from(rooms.querySelectorAll('li')).find(
        (e) => e.querySelector('b')?.textContent === focusedRoom,
      );
      const b =
        row?.querySelector<HTMLElement>('button:enabled') ??
        dialog()?.querySelector<HTMLElement>('header button');
      b?.focus({ preventScroll: true });
    })
    .observe(rooms, { childList: true });

  function input(code: number) {
    const root = active();
    if (!root) return;
    document.documentElement.classList.add('using-pad');
    const list = targets(root);
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (code === 1) {
      if (popup.open) popup.close();
      else if (dialog()) dialog()!.close();
      else if (root === pause) el('resume').click();
      return;
    }
    if (i < 0) {
      move(list, 0);
      return;
    }
    const target = list[i];
    if (code === 0) {
      if (target instanceof HTMLSelectElement) {
        choose(target);
        return;
      }
      target.click();
      return;
    }
    const side = code === 14 || code === 15;
    const step = code === 12 || code === 14 ? -1 : 1;
    if (side && target instanceof HTMLInputElement && target.type === 'range') {
      target.stepUp(5 * step);
      target.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    move(list, i + step);
  }
  let running = false,
    held = -1,
    repeat = 0;
  function tick(t: number) {
    const pad = Array.from(navigator.getGamepads?.() ?? []).find(
      (g) => g?.connected && g.mapping === 'standard',
    );
    if (!pad) {
      running = false;
      held = -1;
      return;
    }
    if (active() && document.hasFocus()) {
      const [x, y] = pad.axes;
      const code =
        [0, 1, 12, 13, 14, 15].find((i) => pad.buttons[i]?.pressed) ??
        (y < -0.68 ? 12 : y > 0.68 ? 13 : x < -0.68 ? 14 : x > 0.68 ? 15 : -1);
      if (code >= 0 && (code !== held || (code >= 12 && t >= repeat))) {
        input(code);
        repeat = t + (held === code ? 184 : 480);
      }
      held = code;
    }
    life.frame(tick);
  }
  window.addEventListener(
    'gamepadconnected',
    () => {
      if (!running) {
        running = true;
        life.frame(tick);
      }
    },
    { signal: life.signal },
  );
  document.addEventListener(
    'pointerdown',
    () => document.documentElement.classList.remove('using-pad'),
    { capture: true, signal: life.signal },
  );
}
