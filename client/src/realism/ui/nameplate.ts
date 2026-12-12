// Project a type-sized label over the real head. Its lettering
// needs to stay legible at any pixel ratio, including
// when a teammate is behind cover. No per-player textures or materials.
import * as pc from 'playcanvas';
import { el, node } from './symbols';

const screen = new pc.Vec3();
const target = new pc.Vec3();

export class Nameplate {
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
        plate.badge.style.visibility = replace ? 'hidden' : '';
        plate.replaced = replace;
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
    Nameplate.registry.set(id, this);
    group.once('destroy', () => {
      if (Nameplate.registry.get(id) === this) Nameplate.registry.delete(id);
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
    this.x = x;
    this.y = y;
    const far = depth > 22 && !action;
    if (far !== this.wasFar) {
      this.badge.classList.toggle('distant', far);
      this.wasFar = far;
    }
    const ay = Math.max(action ? 76 : 42, y);
    const ax = Math.min(innerWidth - 54, Math.max(x, 54));
    const style = `translate3d(${Math.round(ax)}px,${Math.round(ay)}px,0) translate(-50%,-100%)`;
    if (style !== this.lastStyle) {
      this.lastStyle = style;
      this.badge.style.transform = style;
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
