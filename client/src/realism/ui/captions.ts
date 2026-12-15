import { panels as life } from '../../panel-life';
// Place captions among the stationary instruments. A short landscape phone
// and a desktop don't have the same free space. Partition a long line at
// word or CJK breaks if it will not fit at the player's chosen type size.
// Triggered by dialogue and layout changes, never by the moving reticle.
import { el } from './symbols';
type Box = { left: number; right: number; top: number; bottom: number };
type Plan = { middle: number; base: number; width: number; pages: string[] };
const { min, max, ceil, floor, abs, round } = Math;
function gaps(width: number, top: number, bottom: number, blocks: Box[]) {
  const spans = blocks
    .filter((b) => b.top < bottom && b.bottom > top)
    .sort((a, b) => a.left - b.left);
  const candidates = [];
  let x = 0;
  for (const box of spans) {
    if (box.left > x) candidates.push([x, box.left]);
    x = max(x, box.right);
  }
  if (x < width) candidates.push([x, width]);
  return candidates;
}
function tokens(text: string) {
  return (
    text.match(
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}][，：。！、？…；」]*\s*|[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\s]+\s*/gu,
    ) ?? [text]
  );
}
function divide(words: string[], costs: number[], speaker: number, width: number, rows: number) {
  const pages: string[] = [];
  let current = '',
    line = 1,
    used = speaker,
    depth = 1;
  for (const [index, word] of words.entries()) {
    const w = costs[index];
    if (w > width) return;
    if (used + w > width) {
      if (line === rows) {
        if (!current.trim() || (speaker + w > width && rows === 1)) return;
        pages.push(current.trim());
        current = '';
        line = 1;
        used = speaker;
        if (used + w > width) {
          line++;
          used = 0;
        }
      } else {
        line++;
        used = 0;
      }
    }
    depth = max(line, depth);
    used += w;
    current += word;
  }
  if (current.trim()) pages.push(current.trim());
  return { pages, depth };
}

export class Captions {
  private text = '';
  private pages: string[] = [];
  private duration = 0;
  private page = -1;
  private frame = 0;
  private t = 0;
  private ink = document.createElement('canvas').getContext('2d')!;
  private radio = el('radio');
  private body = el('radioline');
  private speaker = el('radiowho');

  watch() {
    const observer = life.resize(() => this.schedule());
    for (const block of document.querySelectorAll(
      '#hud,#status,#top,#ammo,#spectate,#ring,#prompt,#intro,#rooted,.touch-pad,.touch-top',
    ))
      observer.observe(block);
    // Buttons are reparented once the menu is installed. Their exact
    // positions are read only during a layout.

    life
      .mutations(() => this.schedule())
      .observe(el('intro'), {
        attributes: true,
        attributeFilter: ['class', 'hidden'],
      });
  }
  private schedule() {
    if (!this.frame && !this.radio.hidden)
      this.frame = life.frame(() => {
        this.frame = 0;
        if (!this.radio.hidden) this.layout();
      });
  }
  open(who: string, line: string, duration: number) {
    this.t = 0;
    this.text = line;
    this.pages = [line];
    this.page = -1;
    this.duration = duration;
    this.speaker.textContent = who;
    this.radio.setAttribute('aria-label', who + ' ' + line);
    this.body.textContent = line;
    this.schedule();
  }
  update(left: number) {
    if (!this.duration || this.radio.hidden) return;
    this.t = min(1, max(0, 1 - left / this.duration));
    this.select();
  }
  private select() {
    const index = min(this.pages.length - 1, floor(this.pages.length * this.t));
    if (index === this.page) return;
    this.page = index;
    const text = this.pages[index] ?? this.text;
    if (this.body.textContent !== text) this.body.textContent = text;
  }
  private layout() {
    const W = innerWidth,
      H = innerHeight;
    const css = getComputedStyle(this.radio);
    const hud = getComputedStyle(el('hud'));
    const px = (v: string) => parseFloat(v) || 0;
    const margin = max(5, W * 0.007);
    const left = max(margin, px(hud.getPropertyValue('--safe-left')));
    const right = max(margin, px(hud.getPropertyValue('--safe-right')));
    const top = max(margin, px(hud.getPropertyValue('--safe-top')));
    const bottom = max(margin, px(hud.getPropertyValue('--safe-bottom')));
    const nearEye = max(16, min(35, H * 0.047));
    const blocks: Box[] = [
      {
        left: W * 0.5 - 40,
        right: W * 0.5 + 40,
        top: H * 0.5 - nearEye,
        bottom: H * 0.5 + nearEye,
      },
    ];
    for (const e of document.querySelectorAll(
      '#top,#status,.pouch,#throwable,#ammo,#room,#prompt,#spectate,#ringlabel,#rooted,#intro:not(.leaving),.touch-pad,.touch-top',
    )) {
      const b = e.getBoundingClientRect();
      if (b.width && b.height)
        blocks.push({
          left: b.left - margin,
          right: b.right + margin,
          top: b.top - 4,
          bottom: b.bottom + 4,
        });
    }
    const font = px(css.fontSize);
    const lead = px(css.lineHeight);
    const padding = ceil(px(css.paddingTop) + px(css.paddingBottom)) + 2;
    const inset = ceil(px(css.paddingLeft) + px(css.paddingRight)) + 3;
    const words = tokens(this.text);
    this.ink.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    const widths = words.map((w) => this.ink.measureText(w).width + 0.23);
    this.ink.font = `700 ${css.fontSize} ${css.fontFamily}`;
    const speaker =
      this.ink.measureText(this.speaker.textContent ?? '').width +
      font * (this.radio.querySelector('.mark')!.getClientRects().length ? 2.32 : 0.63);
    const low = H - bottom;
    const target = H * (H > W ? 0.656 : H < 540 ? 0.759 : 0.806);
    const edges = [low, ...blocks.map((b) => b.top)];
    let cost = Infinity,
      choice: Plan | undefined;
    const seen = new Set<string>();
    // Try short strips first. The best vertical position of a strip is
    // either the natural reading line or immediately beside an obstacle.
    for (let rows = 1; rows <= 4; rows++) {
      const needed = ceil(rows * lead + padding);
      const candidates = [target, ...edges, ...blocks.map((b) => b.bottom + needed)];
      for (const y of candidates) {
        if (y > low || y - needed < top) continue;
        for (let [a, b] of gaps(W, y - needed, y, blocks)) {
          a = max(a, left);
          b = min(b, W - right);
          const w = floor(min(b - a, 44 * font));
          if (w < max(7 * font, 104)) continue;
          const signature = [rows, round(y), round(a), w].join('/');
          if (seen.has(signature)) continue;
          seen.add(signature);
          const fit = divide(words, widths, speaker, w - inset, rows);
          if (!fit || !fit.pages.length) continue;
          const middle = max(a + w * 0.5, min(b - w * 0.5, W * 0.5));
          const score =
            (fit.pages.length - 1) * 0.42 +
            abs(target - y) / H +
            (abs(middle - W * 0.5) / W) * 0.8 +
            (fit.depth - 1) * 0.033 +
            rows * 0.005 +
            (y <= H * 0.5 ? 0.069 : 0);
          if (score >= cost) continue;
          cost = score;
          choice = { middle, base: y, width: w, pages: fit.pages };
        }
      }
    }
    // In a heavily occluded window the full line still takes priority.
    const { middle, base, width, pages } = choice ?? {
      middle: W * 0.5,
      base: H * 0.373,
      width: W - left - right,
      pages: [this.text],
    };
    Object.assign(this.radio.style, {
      left: round(middle) + 'px',
      top: floor(base) + 'px',
      maxWidth: floor(width) + 'px',
    });
    this.pages = pages;
    this.page = -1;
    this.select();
  }
}
