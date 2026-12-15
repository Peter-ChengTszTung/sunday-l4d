import { panels as life } from '../../panel-life';
// One set of DOM nodes feeds both presentations. Only the enhanced
// entry point arranges them like this. No simulation or extra frame loop.
import { t } from '../../i18n';
import { el, node, icon, type Icon } from './symbols';
import { fold } from './settings';

export function mountMission() {
  const hud = el('hud');
  const brief = node('section', 'brief');
  const signature = node('div', 'chapter-signature');
  signature.append(icon('goal'), node('span', '', t('Objective')));
  const find = el('wayhint');
  find.querySelector('kbd')!.classList.add('binding');
  find.querySelector('i')!.remove();
  brief.append(signature, el('objective'), find);
  const top = el('top');
  top.prepend(brief);
  top.setAttribute('role', 'region');
  top.setAttribute('aria-label', t('Objective'));
  const upper = node('div', 'upper');
  upper.append(el('room'), el('feed'));
  hud.append(upper);
  const subs = node('div', 'subtitles');
  subs.append(el('spectate'), el('radio'));
  hud.append(subs);
  el('radio').prepend(icon('radio'));
  el('carry').querySelector('i')!.replaceChildren(icon('drum'));
  el('carrykey').querySelector('kbd')!.classList.add('binding');
  el('rooted').querySelector('i')!.replaceChildren(icon('warning'));
  el('waypoint').querySelector('i')!.replaceChildren(icon('goal'));
  for (const id of [
    'objective',
    'banner',
    'radio',
    'prompt',
    'feed',
    'spectate',
    'roottitle',
    'endtitle',
  ]) {
    const text = el(id);
    text.setAttribute('role', id === 'feed' ? 'log' : 'status');
    text.setAttribute('aria-live', id === 'roottitle' ? 'assertive' : 'polite');
    if (id !== 'feed') text.setAttribute('aria-atomic', 'true');
  }
  const article = el('notecard').querySelector('.card')!;
  article.prepend(icon('page'));
  article.setAttribute('role', 'article');
  article.setAttribute('aria-labelledby', 'notetitle');
  const ring = el('ring');
  ring.setAttribute('role', 'progressbar');
  ring.setAttribute('aria-labelledby', 'ringlabel');
  el('intro').append(node('p', 'brief-hint', t('Pause to read the full briefing.')));
  const chapter = fold(t('Briefing'), 'page');
  chapter.id = 'briefing';
  chapter.hidden = true;
  chapter.append(node('h3'), node('p'));
  el('pause').append(chapter);
  // Track changing text/roster footprint only on layout changes. CSS
  // variables avoid synchronous layout queries in the simulation loop.
  const measure = life.resize((entries) => {
    for (const entry of entries) {
      const box = entry.borderBoxSize?.[0];
      const x = Math.ceil(box?.inlineSize ?? entry.contentRect.width);
      const y = Math.ceil(box?.blockSize ?? entry.contentRect.height);
      const id = entry.target.id;
      // Status width constrains a sibling (the equipment belt). Apply
      // that constraint on the next frame, outside ResizeObserver delivery.
      if (id === 'status') life.frame(() => hud.style.setProperty('--status-w', x + 'px'));
      else hud.style.setProperty('--' + id + '-w', x + 'px');
      hud.style.setProperty('--' + id + '-h', y + 'px');
    }
  });
  for (const key of ['top', 'status', 'team', 'ammo', 'room', 'radio', 'prompt', 'ring'])
    measure.observe(el(key));
  // The summary remains accessible in pause if play starts before
  // the chapter text finishes. A touch on the menu isn't gameplay.
  const release = () => {
    const intro = el('intro');
    if (!hud.hidden && !intro.hidden && el('pause').hidden) intro.classList.add('leaving');
  };
  document.addEventListener(
    'pointerdown',
    (e) => {
      if ((e.target as Element).closest?.('#touch,#game')) release();
    },
    { signal: life.signal },
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'Space', 'Tab'].includes(e.code)) release();
    },
    { signal: life.signal },
  );
}

export function chapterBrief(title: string, summary: string, tag: string) {
  const briefing = el('briefing');
  briefing.hidden = false;
  briefing.querySelector('h3')!.textContent = tag + ' / ' + title;
  briefing.querySelector('p')!.textContent = summary;
  const intro = el('intro');
  intro.classList.remove('leaving');
  const current = el('top').querySelector('.chapter-signature span')!;
  current.textContent = title;
}

export function instructions(html: string) {
  const host = el('prompt');
  const key = /^<kbd>([^<]*)<\/kbd>\s*/.exec(html);
  const label = key?.[1] ?? '';
  const text = html.slice(key?.[0].length ?? 0);
  const nodes: HTMLElement[] = [];
  if (key) {
    const control = node('kbd', 'binding', label);
    const touch = node('span', 'touch-label', label === t('Hold E') ? t('Hold Use') : t('USE'));
    nodes.push(control, touch);
  }
  // Player names are always plain text, including in rescue prompts.
  host.replaceChildren(...nodes, node('span', 'prompt-label', text));
  host.classList.toggle('passive', !key);
}

export function cue(mark: Icon | null, slot: HTMLElement) {
  slot.hidden = mark === null;
  if (slot.dataset.mark === (mark ?? '')) return;
  slot.dataset.mark = mark ?? '';
  slot.replaceChildren(...(mark ? [icon(mark)] : []));
}
export function bearing(x: number, y: number) {
  return Math.atan2(y - innerHeight * 0.5, x - innerWidth * 0.5) + Math.PI / 2;
}
