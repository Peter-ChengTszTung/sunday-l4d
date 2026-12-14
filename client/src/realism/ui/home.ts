import { panels as life } from '../../panel-life';
// Reuse every input and its change handlers from the common lobby. The
// account, public room list and chapter/checkpoint selection have one owner.
import { CHAPTERS } from '../../../../shared/chapters';
import { DIFFICULTIES } from '../../../../shared/constants';
import type { Sfx } from '../../audio';
import { t } from '../../i18n';
import { button, el, icon, node, type Icon } from './symbols';
import { training } from './training';
import { wordmark } from './brand';
import { navigateMenus } from './navigation';
import { configure, fold } from './settings';

function panel(name: string, caption: string, mark: Icon, content: HTMLElement) {
  const opener = button(mark, caption);
  opener.id = name;
  const modal = node('dialog', 'drawer');
  modal.id = name + 'box';
  const head = node('header');
  const close = button('close', t('Close'), true);
  close.autofocus = true;
  const h = node('h2', '', caption);
  h.id = name + 'heading';
  head.append(h, close);
  modal.append(head, content);
  modal.setAttribute('aria-labelledby', h.id);
  opener.setAttribute('aria-controls', modal.id);
  opener.setAttribute('aria-haspopup', 'dialog');
  opener.addEventListener('click', () => {
    modal.showModal();
    modal.scrollTop = 0;
    close.focus({ preventScroll: true });
  });
  close.addEventListener('click', () => modal.close());
  modal.addEventListener('pointerdown', (e) => {
    if (e.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom)
      modal.close();
  });
  return { opener, modal };
}
function action(id: string, mark: Icon) {
  const b = el<HTMLButtonElement>(id);
  const label = node('span', '', b.textContent!.trim());
  b.replaceChildren(icon(mark), label);
  return b;
}
function field(id: string, label: string, mark: Icon) {
  const row = node('label', 'row row-' + id);
  const input = el<HTMLInputElement | HTMLSelectElement>(id);
  input.setAttribute('aria-label', label);
  row.append(icon(mark), node('span', '', label));
  if (input instanceof HTMLSelectElement) {
    const selected = node('span', 'option');
    selected.setAttribute('aria-hidden', 'true');
    const update = () => {
      const option = input.selectedOptions[0];
      const value = option?.textContent ?? '';
      selected.textContent =
        id === 'difficulty' && option ? t(DIFFICULTIES[input.selectedIndex].label) : value;
      row.title = value;
    };
    row.append(selected, icon('down'));
    input.addEventListener('change', update);
    // Changing chapter rebuilds the drop-down with the safe rooms in it.
    if (id === 'startat') el('chapter').addEventListener('change', update);
    update();
  }
  row.append(input);
  return row;
}
function destination() {
  const select = el<HTMLSelectElement>('chapter');
  const picker = node('div', 'destination');
  const story = node('label', 'map-title');
  const eyebrow = node('span', 'eyebrow');
  const link = node('span', 'chapter-title');
  const name = node('span'),
    subtitle = node('span', 'location');
  select.setAttribute('aria-label', t('Chapter'));
  select.setAttribute('form', 'create');
  link.append(name, icon('down'));
  story.append(eyebrow, link, subtitle, select);
  const prev = button('left', t('Previous chapter'), true);
  const next = button('right', t('Next chapter'), true);
  const ticks = node('div', 'locator');
  ticks.setAttribute('aria-hidden', 'true');
  for (const c of CHAPTERS)
    ticks.append(
      node('i', c.index && c.campaign !== CHAPTERS[c.index - 1].campaign ? 'split' : ''),
    );
  function navigate(direction: number) {
    const n = select.options.length;
    select.selectedIndex = (select.selectedIndex + direction + n) % n;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function show() {
    const i = Number(select.value);
    const c = CHAPTERS[i] ?? CHAPTERS[0];
    const tag = t('Campaign {n}', { n: c.campaign });
    const chapter = t('Chapter {n}', { n: String(c.no).padStart(2, '0') }).replace(' ', '\u00a0');
    eyebrow.textContent =
      tag + '  /  ' + chapter + (c.part ? '  /  ' + t('Part {n}', { n: c.part }) : '');
    name.textContent = t(c.title);
    subtitle.textContent = t(c.subtitle);
    Array.from(ticks.children).forEach((tick, j) => tick.classList.toggle('here', i === j));
    picker.dataset.chapter = c.id;
  }
  prev.onclick = () => navigate(-1);
  next.onclick = () => navigate(1);
  select.addEventListener('change', show);
  picker.append(story, ticks, prev, next);
  show();
  return picker;
}

// The existing handlers delegate from #touch by data-code. Preserve
// button IDs, context switches, pointer capture and the floating joystick.
function contactPad() {
  const touch = el('touch');
  const controls = [...touch.childNodes];
  life.onClose(() => touch.replaceChildren(...controls));
  const pad = node('div', 'touch-pad');
  const quick = node('div', 'touch-top');
  const bindings: Record<string, Icon> = {
    tway: 'route',
    ttorch: 'torch',
    tpause: 'pause',
    tswap: 'swap',
    tthrow: 'toss',
    treload: 'retry',
    tuse: 'take',
    theal: 'rescue',
    tjump: 'jump',
    tshove: 'shove',
    tfire: 'cross',
    tscope: 'cross',
    tdrop: 'drop',
  };
  for (const [id, mark] of Object.entries(bindings)) {
    const b = el(id);
    const small = b.classList.contains('tsmall');
    const text = b.getAttribute('aria-label') ?? b.textContent!.trim();
    const normal = [...b.childNodes],
      label = b.getAttribute('aria-label');
    life.onClose(() => {
      b.replaceChildren(...normal);
      if (label === null) b.removeAttribute('aria-label');
      else b.setAttribute('aria-label', label);
    });
    b.setAttribute('aria-label', text);
    b.replaceChildren(icon(mark));
    if (!small) b.append(node('span', '', text));
    (small ? quick : pad).append(b);
  }
  el('touch').append(quick, pad);
}

export function home(sfx: Sfx) {
  contactPad();
  const lobby = el('lobby');
  const surface = node('main', 'home');
  const station = node('div', 'station');
  const commands = node('nav', 'commands');
  const lang = node('label', 'tool language');
  const native = el<HTMLSelectElement>('lang');
  lang.append(icon('language'), native, icon('down'));
  const guide = panel('guide', t('Controls'), 'keys', lobby.querySelector('.keys')!);
  const options = panel('options', t('Settings'), 'settings', el('lobbygfx'));
  const browser = panel('browse', t('Open rooms'), 'squad', el('rooms'));
  const rooms = el('roomcount');
  browser.opener.append(rooms);
  const head = wordmark();
  const create = el<HTMLFormElement>('create');
  const privacy = el<HTMLInputElement>('priv');
  const toggle = node('label', 'row privacy');
  const label = node('span', '', t('Private room'));
  const hint = node('small', '', t('Invite only'));
  toggle.append(icon('lock'), label, hint, privacy);
  const launch = action('play', 'next');
  const actions = node('div', 'online');
  actions.append(action('quick', 'quick'), browser.opener);
  const basics = node('div', 'choices');
  basics.append(
    field('startat', t('Start at'), 'pin'),
    field('difficulty', t('Difficulty'), 'difficulty'),
    toggle,
  );
  const chapter = destination();
  create.replaceChildren(basics, launch);
  const practice = node('div', 'practice');
  practice.append(action('range', 'cross'), action('testroom', 'lab'));
  const note = el('lobbymsg');
  note.setAttribute('role', 'status');
  station.append(
    head,
    el('invite'),
    field('name', t('Name'), 'user'),
    create,
    actions,
    practice,
    note,
  );
  commands.append(guide.opener, options.opener, lang);
  surface.append(station, chapter, commands);
  lobby.replaceChildren(surface, options.modal, guide.modal, browser.modal);
  const pause = el('pause');
  const close = el('pauseclose');
  close.classList.add('symbol');
  close.replaceChildren(icon('close'));
  action('resume', 'play');
  action('leaverange', 'quit');

  const card = pause.querySelector<HTMLElement>('.card')!;
  const info = node('div', 'pause-side');
  const tools = node('div', 'pause-tools');
  const title = card.querySelector('h2')!;
  title.id = 'paused-title';
  const invite = button('link', t('Copy invite link'));
  invite.id = 'pauseinvite';
  invite.hidden = true;
  const controls = el('pausekeys');
  controls.querySelector('summary')!.prepend(icon('keys'));
  info.append(close, title, card.querySelector('p')!, card.querySelector('.pausebtns')!, invite);
  const inventory = fold(t('Inventory'), 'pack');
  inventory.id = 'pauseinventory';
  const contents = node('ul', 'kit-list');
  contents.id = 'kit-list';
  const medical = node('ul', 'kit-list');
  medical.id = 'care-list';
  inventory.append(contents, medical);
  tools.append(inventory, el('briefing'), controls, el('pausegfx'));
  card.replaceChildren(info, tools);
  card.addEventListener('mousedown', (e) => e.stopPropagation());
  const gestures = node('div', 'gestures');
  gestures.append(
    node('p', '', t('Drag on the left to move. Drag on the right to look around.')),
    node('p', '', t('Hold and drag the fire button to aim as you shoot.')),
    node('p', '', t('Tap a medical item to select it. Hold Heal to use it.')),
  );
  guide.modal.querySelector('.keys')!.before(gestures);
  controls.querySelector('.keys')!.before(gestures.cloneNode(true));
  training();
  configure(sfx);
  for (const scope of ['pause', 'lobby']) {
    const host = el(scope + 'gfx');
    host.querySelector('details')!.open = true;
    for (const group of el(scope).querySelectorAll('details.gfxset'))
      group.setAttribute('name', scope + '-settings');
    el(scope).addEventListener('click', (e) => {
      const target = (e.target as Element).closest('button,summary');
      if (!target) return;
      const final = target.matches(
        '#play,#quick,#joininvite,#testroom,#resume,#range,#rooms button',
      );
      const back = target.matches('.xclose,.drawer header button,#leaverange');
      sfx.interfaceCue(final ? 'accept' : back ? 'back' : 'open');
    });
    el(scope).addEventListener('change', (e) => {
      if ((e.target as Element).matches('input,select')) sfx.interfaceCue('set');
    });
  }
  navigateMenus();
  const panels = [options.modal, guide.modal, browser.modal];
  // A joined room may finish connecting while the browser is still open.
  // A hidden ancestor alone doesn't remove a dialog from the top layer.
  life
    .mutations(() => {
      if (lobby.hidden) for (const box of panels) if (box.open) box.close();
    })
    .observe(lobby, { attributes: true, attributeFilter: ['hidden'] });
  // Keep dialogue errors visible even if a join fails inside the browser.
  const feedback = node('p', 'problem');
  feedback.setAttribute('role', 'status');
  browser.modal.prepend(feedback);
  life
    .mutations(() => {
      feedback.textContent = note.textContent;
    })
    .observe(note, { childList: true });
  // Never start a second graph. The first gesture in the lobby unlocks
  // the same Sfx instance as the regular join and offline practice paths.
  function unlock(e: Event) {
    if (!e.isTrusted) return;
    sfx.unlock();
    lobby.removeEventListener('pointerdown', unlock);
    lobby.removeEventListener('keydown', unlock);
  }
  lobby.addEventListener('pointerdown', unlock);
  lobby.addEventListener('keydown', unlock);
}
