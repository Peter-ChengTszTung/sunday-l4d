import { panels as life } from '../../panel-life';
// Project a type-sized label over the real head. Its lettering
// needs to stay legible at any pixel ratio, including
// when a teammate is behind cover. No per-player textures or materials.
import * as pc from 'playcanvas';
import { el, node } from './symbols';

const screen = new pc.Vec3();
const target = new pc.Vec3();

export class Nameplate {
  // Observe only geometry changes. A horde can move every frame without
  // causing a single synchronous layout read in the game loop.
  private static obstacles: DOMRect[] = [];
  private static resize?: ResizeObserver;
  private static labels?: ResizeObserver;
  private static readonly byElement = new WeakMap<Element, Nameplate>();
  private static briefing?: DOMRect;
  /** A marker behind the chapter card should not show through its margin.
   * Use the same cached layout as teammate labels, including in solo play. */
  static behindBriefing(x: number, y: number) {
    this.watch();
    const rect = this.briefing;
    return (
      !!rect &&
      x < rect.right + 56 &&
      x > rect.left - 44 &&
      y < rect.bottom + 25 &&
      y > rect.top - 45
    );
  }
  private static watch() {
    if (this.resize) return;
    const blocks = [
      ...document.querySelectorAll(
        '#intro,#top,#room,#feed,#prompt,#ring,#status,#team,#ammo,#radio,#spectate',
      ),
    ];
    const intro = el('intro');
    const measure = () => {
      this.obstacles.length = 0;
      this.briefing = undefined;
      for (const b of blocks) {
        if (b === intro && intro.classList.contains('leaving')) continue;
        const r = b.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          this.obstacles.push(r);
          if (b === intro) this.briefing = r;
        }
      }
    };
    life.onClose(() => {
      this.labels = this.resize = undefined;
      this.placed.length = this.queue.length = this.obstacles.length = 0;
      this.briefing = undefined;
    });
    this.resize = life.resize(measure);
    for (const block of [...blocks, el('hud')]) this.resize.observe(block);
    life
      .mutations(() => life.frame(measure))
      .observe(intro, {
        attributes: true,
        attributeFilter: ['class', 'hidden'],
      });
    this.labels = life.resize((entries) => {
      for (const e of entries) {
        const p = this.byElement.get(e.target),
          s = e.borderBoxSize?.[0];
        if (!p || !s?.inlineSize) continue;
        p.w = Math.ceil(s.inlineSize);
        p.h = Math.ceil(s.blockSize);
      }
    });
  }

  private static placed: Nameplate[] = [];
  private static queue: Nameplate[] = [];
  private static priority(a: Nameplate, b: Nameplate) {
    return Number(!!b.lastAction) - Number(!!a.lastAction) || a.depth - b.depth;
  }
  // Resolve the seven possible labels together, active interactions first.
  // A displaced tag stays directly above its own head. If a chapter
  // briefing would require detaching it, the squad roster still identifies
  // the player and the label returns when the briefing clears.
  static arrange() {
    if (!this.registry.size) return;
    this.placed.length = 0;
    const width = innerWidth,
      height = innerHeight;
    const queue = this.queue;
    queue.length = 0;
    for (const tag of this.registry.values()) {
      if (!tag.badge.hidden && !tag.replaced) queue.push(tag);
    }
    queue.sort(this.priority);
    for (const tag of queue) tag.place(width, height);
    this.placed.length = queue.length = 0;
  }
  private depth = 0;
  private left = 0;
  private right = 0;
  private top = 0;
  private bottom = 0;
  private w = 82;
  private h = 26;
  private blocked = false;
  private visibility() {
    this.badge.style.visibility = this.replaced || this.blocked ? 'hidden' : '';
  }
  private place(width: number, height: number) {
    const half = Math.ceil(this.w * 0.5);
    const x = Math.max(half + 6, Math.min(width - half - 6, Math.round(this.x)));
    const space = 9;
    this.left = x - half - 3;
    this.right = x + half + 3;
    const start = Math.min(height - 5, Math.max(this.h + space + 5, Math.round(this.y)));
    const lowest = Math.max(4, start - this.h - space - Math.max(64, this.h * 3 + 31));
    let bottom = start;
    let shown = false;
    for (let tryN = 0; tryN < 5; tryN++) {
      const top = bottom - this.h - space;
      if (top < lowest) break;
      let next = bottom;
      // Never put a name or operation over the aiming point.
      if (
        this.left < width * 0.5 + 26 &&
        this.right > width * 0.5 - 26 &&
        top < height * 0.5 + 24 &&
        bottom > height * 0.5 - 24
      )
        next = Math.floor(height * 0.5 - 24);
      for (const block of Nameplate.obstacles) {
        if (
          this.left < block.right + 3 &&
          this.right > block.left - 3 &&
          top < block.bottom + 3 &&
          bottom > block.top - 3
        )
          next = Math.min(next, Math.floor(block.top - 3));
      }
      for (const other of Nameplate.placed) {
        if (
          this.left < other.right &&
          this.right > other.left &&
          top < other.bottom &&
          bottom > other.top
        )
          next = Math.min(next, other.top);
      }
      if (next === bottom) {
        shown = true;
        this.top = top;
        this.bottom = bottom;
        Nameplate.placed.push(this);
        const style = `translate3d(${x}px,${bottom - space}px,0) translate(-50%,-100%)`;
        if (style !== this.lastStyle) this.badge.style.transform = this.lastStyle = style;
        break;
      }
      bottom = next;
    }
    if (this.blocked === shown) {
      this.blocked = !shown;
      this.visibility();
    }
  }
  private static registry = new Map<number, Nameplate>();
  private replaced = false;
  private x = 0;
  private y = 0;
  // Replace a plate with the matching rescue cue at this very same
  // head position. The edge pointer takes over outside the viewport.
  static rescue(victims: readonly { id: number }[]) {
    for (const [id, plate] of this.registry) {
      const replace = victims.some((v) => v.id === id);
      if (replace !== plate.replaced) {
        plate.replaced = replace;
        plate.visibility();
      }
    }
  }
  static anchor(id: number) {
    const plate = this.registry.get(id);
    if (
      !plate ||
      plate.badge.hidden ||
      plate.x < 61 ||
      plate.x > innerWidth - 61 ||
      plate.y < 88 ||
      plate.y > innerHeight - 15
    )
      return;
    return plate;
  }
  get pinX() {
    return this.x;
  }
  get pinY() {
    return this.y;
  }

  private readonly badge = node('div', 'nameplate');
  private readonly description = node('span', 'operation');
  private readonly progress = node('i');
  private lastAction = '';
  private lastProgress = -1;
  private lastStyle = '';
  private wasFar = false;
  constructor(id: number, name: string, color: string, group: pc.Entity) {
    const text = node('b', '', name);
    text.dir = 'auto';
    this.badge.style.setProperty('--mate', color);
    this.badge.append(text, this.description, this.progress);
    this.badge.hidden = true;
    this.badge.setAttribute('aria-hidden', 'true');
    el('hud').append(this.badge);
    Nameplate.watch();
    Nameplate.registry.set(id, this);
    Nameplate.byElement.set(this.badge, this);
    Nameplate.labels!.observe(this.badge);
    group.once('destroy', () => {
      if (Nameplate.registry.get(id) === this) Nameplate.registry.delete(id);
      Nameplate.labels!.unobserve(this.badge);
      this.badge.remove();
    });
  }
  hide() {
    if (!this.badge.hidden) this.badge.hidden = true;
  }
  update(
    camera: pc.Entity,
    root: pc.Entity,
    head: pc.GraphNode,
    action: string,
    progress: number,
    accent: string,
    down: boolean,
  ) {
    const from = camera.getPosition();
    // These joint transforms form the skin palette and are deliberately
    // outside the PlayCanvas scene hierarchy. Apply the pose root once.
    const p = root.getWorldTransform().transformPoint(head.getLocalPosition(), target);
    const f = camera.forward;
    const dx = p.x - from.x,
      dz = p.z - from.z,
      dy = p.y - from.y;
    const depth = f.x * dx + f.y * dy + f.z * dz;
    if (depth < 0.38) return this.hide();
    target.set(p.x, p.y + (down ? 0.26 : 0.228), p.z);
    camera.camera!.worldToScreen(target, screen);
    const { x, y } = screen;
    if (!(x >= 0 && x <= innerWidth && y > -innerHeight * 0.156 && y < innerHeight + 0.001))
      return this.hide();
    this.depth = depth;
    this.x = x;
    this.y = y;
    const far = depth > 22 && !action;
    if (far !== this.wasFar) {
      this.badge.classList.toggle('distant', far);
      this.wasFar = far;
    }
    if (this.lastAction !== action) {
      this.description.textContent = this.lastAction = action;
      this.badge.style.setProperty('--task', accent);
      this.lastProgress = -1;
    }
    if (action) {
      const k = Math.max(0, Math.min(100, Math.round(progress * 100)));
      if (k !== this.lastProgress) {
        this.progress.style.setProperty('--p', (this.lastProgress = k) + '%');
      }
    }
    if (this.badge.hidden) this.badge.hidden = false;
  }
}
