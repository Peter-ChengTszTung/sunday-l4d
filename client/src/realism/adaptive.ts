import { ASPECT_MANUAL, type Application, type Entity } from 'playcanvas';
import type { DisplayProfile } from '../render-options';
import { WorldScale } from './world-scale';

/** One opt-in controller per play camera. The studio and review viewers keep
 * fixed framebuffers even when the game has an adaptive preference. */
export class AdaptiveWorld {
  private readonly scale = new WorldScale();
  private apply?: () => void;
  constructor(private readonly profile: DisplayProfile) {}
  private width = 0;
  private height = 0;
  onResize?: () => void;

  get available() {
    return !!this.apply;
  }
  get enabled() {
    return this.available && this.profile.value.adaptive;
  }
  stats() {
    return {
      target: this.enabled ? this.profile.value.target : 0,
      world: [this.width, this.height],
      changes: this.scale.changes,
    };
  }
  bind(app: Application, entity: Entity, resize: (w: number, h: number) => void) {
    const camera = entity.camera!,
      device = app.graphicsDevice;
    const mode = camera.aspectRatioMode;
    let previous = 0;
    const update = () => {
      const w = device.width,
        h = device.height;
      const [x, y] = this.enabled ? this.scale.size(w, h) : [w, h];
      // Rounding to a whole physical pixel must not change the projection,
      // screen-space aim or placement of DOM tags on a non-16:9 window.
      if (this.enabled) camera.aspectRatio = (w * camera.rect.z) / (Math.max(1, h) * camera.rect.w);
      if (this.width === x && this.height === y) return;
      this.width = x;
      this.height = y;
      resize(x, y);
      this.onResize?.();
    };
    const advance = () => {
      const now = performance.now();
      const active = !document.hidden && entity.enabled && camera.enabled;
      const elapsed = active && previous ? now - previous : 0;
      previous = active ? now : 0;
      if (this.scale.advance(elapsed, this.profile.value.target)) update();
    };
    const reset = () => {
      previous = 0;
      this.scale.reset();
      update();
    };
    this.apply = () => {
      app.off('prerender', advance);
      camera.aspectRatioMode = this.enabled ? ASPECT_MANUAL : mode;
      if (this.enabled) app.on('prerender', advance);
      reset();
    };
    const stop = this.profile.onChange((q, prev) => {
      if (q.adaptive !== prev.adaptive || q.target !== prev.target) this.apply?.();
    });
    device.on('resizecanvas', reset);
    this.apply();
    entity.once('destroy', () => {
      stop();
      this.width = this.height = 0;
      app.off('prerender', advance);
      device.off('resizecanvas', reset);
      this.apply = undefined;
      this.onResize = undefined;
    });
  }
}
