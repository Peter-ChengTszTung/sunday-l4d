// Compiled to a single inline script. No file:// fetch, CDNs or WebGL
// are required to read the capture archive on another computer.
export interface Source {
  label: string;
  path: string;
}
export interface Track extends Source {
  duration: number;
  rate: number;
  integrated: number;
  truePeak: number;
  wave: number[][];
  cues: { label: string; time: number; l: number; r: number }[];
}
export interface Card {
  // Independent moments share a viewer, but don't align pixel for pixel.
  sequence?: boolean;
  audio?: Track[];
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
  if (card.video || card.audio || !stage.clientWidth || !stage.clientHeight) return;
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
function splittable() {
  return !card.sequence && !card.video && !card.audio && card.images.length > 1;
}
function show(modeIndex: number, move = false) {
  const reel = card.video;
  const options = card.audio ?? reel?.sources ?? card.images;
  if (!options[modeIndex] && !(modeIndex === -1 && splittable())) return;
  mode = modeIndex;
  for (const b of commands.querySelectorAll('button'))
    b.setAttribute('aria-pressed', String(Number(b.dataset.n) === mode));
  const compare = mode < 0;
  byId('compare').hidden = !compare;
  const source = options[compare ? to : mode];
  file.href = source.path;
  file.textContent = reel ? 'Open MP4 ↗' : 'Full size ↗';
  if (card.audio) {
    file.textContent = 'Open WAV ↗';
    playback(card.audio[mode], move);
    return;
  }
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
  stage.hidden = !!card.video || !!card.audio;
  byId('listening').hidden = !card.audio;
  clip.hidden = !card.video;
  const choices = card.audio ?? card.video?.sources ?? card.images;
  const signature =
    card.section +
    (card.video ? 'film' : card.sequence ? 'sequence' : 'image') +
    choices.map((s) => s.label).join('/');
  if (signature !== view) {
    view = signature;
    first.replaceChildren();
    second.replaceChildren();
    commands.replaceChildren();
    commands.hidden = choices.length === 1 && !card.audio;
    const canCompare = splittable();
    if (canCompare) mark({ label: 'Split', path: '' }, -1);
    choices.forEach(mark);
    mode = card.audio
      ? choices.length - 1
      : !canCompare || card.section === 'Interface'
        ? 0
        : card.section === 'Campaign'
          ? -1
          : choices.length - 1;
    from = 0;
    to = choices.length - 1;
  }
  const extra = byId('extra');
  extra.classList.toggle('cue-list', !!card.audio);
  extra.replaceChildren();
  show(mode);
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
  stopPlayback();
  if (clip.hasAttribute('src')) {
    clip.pause();
    clip.removeAttribute('src');
    clip.removeAttribute('poster');
    clip.load();
  }
  const key = location.hash.slice(1);
  const heading = key.startsWith('report-') ? document.getElementById(key) : null;
  const details = key === 'report' || (!!heading && report.contains(heading));
  byId('gallery').hidden = details;
  report.hidden = !details;
  if (details) {
    expand(false);
    setCurrent(nav.children, nav.lastElementChild!);
    document.title = 'Report · Project Realism';
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start' });
    } else report.scrollTop = 0;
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
  if (
    !report.hidden ||
    e.target instanceof HTMLSelectElement ||
    e.target === clip ||
    e.target === player
  )
    return;
  if (e.key.startsWith('Arrow') && e.target === range) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    change(e.key === 'ArrowRight' ? 1 : -1);
  }
  if (e.key.toLowerCase() === 's' && splittable()) show(mode < 0 ? to : -1);
  if (e.key.toLowerCase() === 'f') expand(!wide);
  if (/^[1-9]$/.test(e.key)) show(+e.key - 1, true);
});
const player = byId<HTMLAudioElement>('player');
const timeline = byId('scope');
const peaks = byId<HTMLCanvasElement>('peaks');
const cursor = byId('cursor');
const tray = byId('extra');
let track: Track | undefined,
  playingCue = -1,
  animation = 0;
function stopPlayback() {
  track = undefined;
  playingCue = -1;
  cancelAnimationFrame(animation);
  if (player.hasAttribute('src')) {
    player.pause();
    player.removeAttribute('src');
    player.load();
  }
}
function drawStereo(t: Track) {
  const g = peaks.getContext('2d')!;
  g.clearRect(0, 0, 1200, 312);
  for (let ch = 0; ch < 2; ch++) {
    const y = ch * 156 + 78;
    g.fillStyle = '#dce9e922';
    g.fillRect(0, y, 1200, 1);
    g.fillStyle = ch === 0 ? '#ffb653' : '#9bd3cb';
    t.wave[ch].forEach((v, i) => {
      if (v) g.fillRect(i, y - v * 0.7, 1, v * 1.4);
    });
  }
  g.fillStyle = '#fff4';
  t.cues.forEach((c) => g.fillRect((1200 * c.time) / t.duration, 0, 1.4, 312));
}
function cueAt(t: Track, now: number) {
  for (let k = t.cues.length - 1; k > 0; k--) if (t.cues[k].time <= now + 0.002) return k;
  return 0;
}
function advance() {
  cancelAnimationFrame(animation);
  if (!track) return;
  const t = track;
  const n = cueAt(t, player.currentTime);
  cursor.style.left = 100 * Math.min(1, player.currentTime / t.duration) + '%';
  if (n !== playingCue) {
    const active = tray.children[n];
    setCurrent(tray.children, active);
    const q = t.cues[n];
    byId('passage').textContent = q.label;
    byId('levels').textContent = 'L  ' + q.l + '   /   R  ' + q.r + ' dBFS RMS';
    if (!player.paused) {
      const r = active.getBoundingClientRect(),
        p = tray.getBoundingClientRect();
      if (r.bottom > p.bottom + 1 || r.top < p.top - 1) tray.scrollTop += r.top - p.top;
    }
    playingCue = n;
  }
  if (!player.paused && !player.ended) animation = requestAnimationFrame(advance);
}
function playSound() {
  void player.play().catch((e) => {
    if (e.name !== 'AbortError')
      byId('passage').textContent = 'Use the audio controls or open the WAV file.';
  });
}
function playback(t: Track, move: boolean) {
  // The clocks belong to two live mixers. Align by cue and local
  // fraction within that cue instead of assuming identical sample offsets.
  if (t === track) return;
  const active = move && !player.paused;
  let start = 0;
  if (move && track) {
    const n = cueAt(track, player.currentTime);
    const span = (v: Track) => (v.cues[n + 1]?.time ?? v.duration) - v.cues[n].time;
    const f = Math.max(0, Math.min(1, (player.currentTime - track.cues[n].time) / span(track)));
    start = t.cues[n].time + f * span(t);
  }
  stopPlayback();
  track = t;
  image('still').src = card.images[0].path;
  byId('track').textContent =
    t.label +
    '   /   ' +
    t.integrated.toFixed(1) +
    ' LUFS   /   ' +
    t.truePeak.toFixed(1) +
    ' dBTP';
  drawStereo(t);
  tray.replaceChildren(
    ...t.cues.map((q) => {
      const b = button(q.label, () => {
        player.currentTime = q.time;
        advance();
        playSound();
      });
      const code = document.createElement('span');
      code.textContent = pad(Math.floor(q.time / 60)) + ':' + pad(Math.floor(q.time % 60));
      b.prepend(code);
      b.title = 'Play from ' + q.label;
      return b;
    }),
  );
  player.src = t.path;
  player.setAttribute('aria-label', card.title + ' · ' + t.label);
  if (start > 0) player.currentTime = start;
  advance();
  if (active) playSound();
}
for (const ev of ['loadedmetadata', 'playing', 'pause', 'seeked', 'timeupdate', 'ended'])
  player.addEventListener(ev, advance);
timeline.addEventListener('click', (event) => {
  if (!track) return;
  const r = timeline.getBoundingClientRect();
  player.currentTime =
    track.duration * Math.max(0, Math.min(1, (event.clientX - r.left) / r.width));
  advance();
});

const trialCase = byId<HTMLSelectElement>('trial-case');
if (trialCase) {
  const tables = document.querySelectorAll<HTMLElement>('#trial-results [data-trial]');
  const compareTrials = () => {
    for (const t of tables) t.hidden = t.dataset.trial !== trialCase.value;
  };
  trialCase.addEventListener('change', compareTrials);
  compareTrials();
}

draw();
