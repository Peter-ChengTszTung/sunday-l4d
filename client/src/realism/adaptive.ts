import { ASPECT_MANUAL, type Application, type Entity } from 'playcanvas';
import { displayOption, saveDisplayOption, temporaryDisplay } from '../preferences';
import { query } from '../gfxsettings';
import { WorldScale } from './world-scale';

const key = 'chibi.realism.adaptive';

/** One opt-in controller per play camera. The studio and review viewers keep
 * fixed framebuffers even when the game has an adaptive preference. */
export class AdaptiveWorld {
  private readonly scale = new WorldScale();
  private apply?: () => void;
  private active = (query('adaptive') ?? displayOption(key)) === '60';
  private width = 0;
  private height = 0;
  onResize?: () => void;

  get available() {
    return !!this.apply;
  }
  get enabled() {
    return this.available && this.active;
  }
  get temporary() {
    return temporaryDisplay(key);
  }
  stats() {
    return {
      target: this.enabled ? 60 : 0,
      world: [this.width, this.height],
      changes: this.scale.changes,
    };
  }
  select(on: boolean) {
    const pref = on ? '60' : '0';
    saveDisplayOption(key, pref);
    if (displayOption(key) !== pref) return false;
    this.active = on;
    this.apply?.();
    return true;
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
      if (this.scale.advance(elapsed)) update();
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
    device.on('resizecanvas', reset);
    this.apply();
    entity.once('destroy', () => {
      app.off('prerender', advance);
      device.off('resizecanvas', reset);
      this.apply = undefined;
      this.onResize = undefined;
    });
  }
}
