// Compiled to a single inline script. No file:// fetch, CDNs or WebGL
// are required to read the capture archive on another computer.
export interface Source {
  label: string;
  path: string;
}
export interface Card {
  key: string;
  section: string;
  group: string;
  number: string;
  title: string;
  note: string;
  images: Source[];
  width: number;
  height: number;
  evidence: Source[];
  caption: string;
  video?: { sources: Source[]; moments: { time: number; label: string; link: string }[] };
}

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const cards: Card[] = JSON.parse(byId('archive').textContent!);
const image = (id: string) => byId<HTMLImageElement>(id);
const link = (label: string, where: string) => {
  const a = document.createElement('a');
  a.href = where;
  a.textContent = label;
  if (!where.startsWith('#')) {
    a.target = '_blank';
    a.rel = 'noopener';
  }
  return a;
};
function button(label: string, fn: () => void) {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', fn);
  return b;
}
const nav = document.querySelector('nav')!;
const dialog = document.querySelector('dialog')!;
const stage = byId('stage'),
  frame = byId('frame'),
  catalog = byId('catalog'),
  commands = byId('pair');
const clip = byId<HTMLVideoElement>('clip'),
  file = byId<HTMLAnchorElement>('source');
const select = (id: string) => byId<HTMLSelectElement>(id);
const group = select('group'),
  first = select('left'),
  second = select('right');
const range = byId<HTMLInputElement>('split');
const report = byId('report');
const byKey = new Map(cards.map((c) => [c.key, c]));
const sections = [...new Set(cards.map((c) => c.section))];
const setCurrent = (elements: HTMLCollection, active: Element) => {
  for (const el of elements) {
    if (el === active) el.setAttribute('aria-current', 'true');
    else el.removeAttribute('aria-current');
  }
};
for (const name of sections) {
  const c = cards.find((c) => c.section === name)!;
  nav.append(link(name, '#' + c.key));
}
nav.append(link('Report', '#report'));
let card = cards[0],
  list: Card[] = [],
  index = 0,
  mode = -1;
let from = 0,
  to = 2,
  lastSet = '',
  view = '',
  wide = false;
const pad = (n: number) => String(n).padStart(2, '0');
function fit() {
  if (card.video || !stage.clientWidth || !stage.clientHeight) return;
  const aspect = card.width / card.height;
  const w = Math.min(stage.clientWidth, stage.clientHeight * aspect);
  frame.style.width = w + 'px';
  frame.style.height = w / aspect + 'px';
}
new ResizeObserver(fit).observe(stage);
function wipe() {
  const x = Number(range.value);
  frame.style.setProperty('--pos', x + '%');
  byId('before').hidden = mode !== -1 || x < 18;
  byId('after').hidden = mode !== -1 || x > 82;
}
range.oninput = wipe;
function seek(t: number) {
  if (clip.readyState >= 1) clip.currentTime = Math.min(t, clip.duration || t);
  else
    clip.addEventListener(
      'loadedmetadata',
      () => {
        clip.currentTime = t;
      },
      { once: true },
    );
}
function show(modeIndex: number, move = false) {
  const reel = card.video;
  const options = reel?.sources ?? card.images;
  if (!options[modeIndex] && !(modeIndex === -1 && !reel && options.length > 1)) return;
  mode = modeIndex;
  for (const b of commands.querySelectorAll('button'))
    b.setAttribute('aria-pressed', String(Number(b.dataset.n) === mode));
  const compare = mode < 0;
  byId('compare').hidden = !compare;
  const source = options[compare ? to : mode];
  file.href = source.path;
  file.textContent = reel ? 'Open MP4 ↗' : 'Full size ↗';
  if (reel) {
    const time = move ? clip.currentTime : 0,
      play = move && !clip.paused;
    clip.src = source.path;
    clip.poster = card.images[0].path;
    if (time > 0) seek(time);
    if (play) void clip.play().catch(() => {});
    return;
  }
  for (const el of [image('over'), range, byId('line')]) el.hidden = !compare;
  const assign = (element: HTMLImageElement, s: Source) => {
    element.alt = card.title + ' · ' + s.label;
    if (element.getAttribute('src') !== s.path) element.src = s.path;
  };
  assign(image('base'), source);
  if (compare) {
    assign(image('over'), options[from]);
    byId('before').textContent = options[from].label;
    byId('after').textContent = source.label;
    first.value = String(from);
    second.value = String(to);
    range.setAttribute(
      'aria-label',
      options[from].label + ' on left, ' + source.label + ' on right. Adjust split',
    );
  }
  wipe();
  fit();
}
first.onchange = () => {
  if (+first.value === to) to = from;
  from = +first.value;
  show(-1);
};
second.onchange = () => {
  if (+second.value === from) from = to;
  to = +second.value;
  show(-1);
};
function mark(source: Source, idx: number) {
  const b = button(source.label, () => show(idx, true));
  b.dataset.n = String(idx);
  commands.append(b);
  if (idx >= 0) {
    for (const select of [first, second]) select.append(new Option(source.label, String(idx)));
  }
}
function controls() {
  stage.hidden = !!card.video;
  clip.hidden = !card.video;
  const choices = card.video?.sources ?? card.images;
  const signature =
    card.section + (card.video ? 'film' : 'image') + choices.map((s) => s.label).join('/');
  if (signature !== view) {
    view = signature;
    first.replaceChildren();
    second.replaceChildren();
    commands.replaceChildren();
    commands.hidden = choices.length === 1;
    const canCompare = !card.video && choices.length > 1;
    if (canCompare) mark({ label: 'Split', path: '' }, -1);
    choices.forEach(mark);
    mode =
      !canCompare || card.section === 'Interface'
        ? 0
        : card.section === 'Campaign'
          ? -1
          : choices.length - 1;
    from = 0;
    to = choices.length - 1;
  }
  show(mode);
  const extra = byId('extra');
  extra.replaceChildren();
  const reel = card.video;
  if (!reel) return;
  for (const { time, label, link: href } of reel.moments) {
    const b = button(label, () => seek(time));
    const code = document.createElement('span');
    code.textContent = pad(Math.floor(time / 60)) + ':' + pad(Math.floor(time % 60));
    b.prepend(code);
    extra.append(b);
    if (href) b.title = 'Jump to ' + label;
  }
}
function row(c: Card) {
  const b = button('', () => {
    location.hash = c.key;
  });
  const img = new Image();
  img.loading = 'lazy';
  img.decoding = 'async';
  img.alt = '';
  img.src = c.images.at(-1)!.path;
  if (c.height > c.width) img.className = 'portrait';
  const text = document.createElement('span'),
    small = document.createElement('small'),
    title = document.createElement('strong');
  small.textContent = c.number;
  title.textContent = c.title;
  text.append(small, title);
  b.append(img, text);
  return b;
}
function expand(on: boolean) {
  document.body.classList.toggle('expand', on);
  wide = on;
  byId('wide').textContent = wide ? 'Restore' : 'Expand';
  byId('wide').setAttribute('aria-pressed', String(wide));
}
function draw() {
  if (clip.hasAttribute('src')) {
    clip.pause();
    clip.removeAttribute('src');
    clip.removeAttribute('poster');
    clip.load();
  }
  const key = location.hash.slice(1);
  const details = key === 'report';
  byId('gallery').hidden = details;
  report.hidden = !details;
  if (details) {
    expand(false);
    setCurrent(nav.children, nav.lastElementChild!);
    document.title = 'Report · Project Realism';
    return;
  }
  card = byKey.get(key) ?? cards[0];
  document.title = card.title + ' · Project Realism';
  const all = cards.filter((c) => c.section === card.section);
  const selected = nav.children[sections.indexOf(card.section)];
  selected.setAttribute('href', '#' + card.key);
  setCurrent(nav.children, selected);
  const dataset = card.section + ' / ' + card.group;
  if (dataset !== lastSet) {
    byId('collection').textContent = card.section + ' · ' + all.length;
    group.replaceChildren();
    for (const g of new Set(all.map((c) => c.group))) {
      const members = all.filter((c) => c.group === g);
      group.append(
        new Option(g + ' (' + members.length + ')', members[0].key, false, g === card.group),
      );
    }
    group.disabled = group.length < 2;
    list = all.filter((c) => c.group === card.group);
    catalog.replaceChildren(...list.map(row));
    lastSet = dataset;
  }
  index = list.indexOf(card);
  const active = catalog.children[index];
  setCurrent(catalog.children, active);
  active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  byId('counter').textContent = pad(index + 1) + ' / ' + pad(list.length);
  byId('title').textContent = card.title;
  byId('strap').textContent = card.group + '   /   ' + card.number;
  byId('copy').textContent = card.note;
  const data = byId('data');
  data.replaceChildren(
    card.caption,
    document.createElement('br'),
    ...card.evidence.map((s) => link(s.label + ' ↗', s.path)),
  );
  controls();
}
function change(dir: number) {
  const all = cards.filter((c) => c.section === card.section);
  location.hash = all[(all.indexOf(card) + dir + all.length) % all.length].key;
}
byId('prev').onclick = () => change(-1);
byId('next').onclick = () => change(1);
group.onchange = () => {
  location.hash = group.value;
};
byId('keys').onclick = () => dialog.showModal();
byId('wide').onclick = () => expand(!wide);
addEventListener('hashchange', draw);
addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || dialog.open) return;
  if (e.key === '?') {
    dialog.showModal();
    return;
  }
  if (e.key === 'Escape' && wide) {
    expand(false);
    return;
  }
  if (!report.hidden || e.target instanceof HTMLSelectElement || e.target === clip) return;
  if (e.key.startsWith('Arrow') && e.target === range) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    change(e.key === 'ArrowRight' ? 1 : -1);
  }
  if (e.key.toLowerCase() === 's' && !card.video && card.images.length > 1)
    show(mode < 0 ? to : -1);
  if (e.key.toLowerCase() === 'f') expand(!wide);
  if (/^[123]$/.test(e.key)) show(+e.key - 1, true);
});
draw();
