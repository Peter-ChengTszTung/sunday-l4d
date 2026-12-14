import { panels as life } from '../../panel-life';
// The simulation continues to own both panels. Preserve their existing
// inputs, real-time statistics, hotkeys and reply handlers.
import { t } from '../../i18n';
import { button, el, icon, node } from './symbols';
import { fold } from './settings';

export function training() {
  const range = el('rangepanel');
  el('top').append(range);
  const stats = fold(t('Practice results'), 'cross');
  stats.hidden = true;
  stats.id = 'practice';
  const summary = node('div', 'range-stats');
  stats.append(summary);
  el('pauseinventory').before(stats);
  const readout = () => {
    stats.hidden = range.hidden;
    if (!range.hidden)
      summary.replaceChildren(...Array.from(range.children, (e) => e.cloneNode(true)));
  };
  const pause = el('pause');
  life
    .mutations(() => {
      if (!pause.hidden) readout();
    })
    .observe(pause, { attributes: true, attributeFilter: ['hidden'] });

  const panel = el('testpanel');
  const toggle = button('lab', t('Testing Room'));
  toggle.id = 'console-toggle';
  const dir = node('i');
  toggle.append(dir);
  const input = panel.querySelector('input')!;
  input.setAttribute('aria-label', input.placeholder);
  const output = panel.querySelector('.tlog')!;
  output.setAttribute('role', 'log');
  const heading = panel.querySelector('b')!;
  heading.replaceWith(toggle);
  life.onClose(() => {
    panel.classList.remove('minimized');
    toggle.replaceWith(heading);
  });
  function show(on: boolean) {
    panel.classList.toggle('minimized', !on);
    toggle.setAttribute('aria-expanded', String(on));
    dir.replaceChildren(icon(on ? 'up' : 'down'));
    if (on) {
      panel.scrollTop = 0;
      output.scrollTop = output.scrollHeight;
    }
  }
  show(false);
  toggle.addEventListener('click', () => show(panel.classList.contains('minimized')));
  input.addEventListener(
    'focus',
    () => {
      if (panel.classList.contains('minimized')) show(true);
      input.scrollIntoView({ block: 'nearest' });
    },
    { signal: life.signal },
  );
}
