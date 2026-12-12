// One mechanical linkage per map object. Eased motion follows the
// replicated use flag or live split progress. The light and handle
// remain entirely cosmetic and do not feed back into quest logic.
import { clamp, ease } from './forge';

export interface Link {
  seconds: number;
  apply: (fraction: number) => void;
}
interface Travel extends Link {
  now: number;
  from: number;
  to: number;
  elapsed: number;
  interval: number;
}
export class Actuation {
  private readonly link = new Map<number, Travel>();
  private readonly moving = new Set<Travel>();
  attach(id: number, mechanism: Link) {
    this.link.set(id, { ...mechanism, now: 0, from: 0, to: 0, elapsed: 0, interval: 0 });
  }
  has(id: number) {
    return this.link.has(id);
  }
  set(id: number, value: number, instant = false) {
    const v = this.link.get(id);
    if (!v || !Number.isFinite(value)) return;
    const end = clamp(value);
    if (instant) {
      v.from = v.now = v.to = end;
      v.apply(end);
      this.moving.delete(v);
      return;
    }
    if (v.to === end) return;
    v.from = v.now;
    v.to = end;
    v.elapsed = 0;
    // Shorter travel for small corrections as hold packets arrive.
    v.interval = Math.max(0.073, v.seconds * Math.abs(end - v.now));
    this.moving.add(v);
  }
  update(dt: number) {
    if (dt <= 0 || !this.moving.size) return;
    for (const v of this.moving) {
      v.elapsed += dt;
      const t = clamp(v.elapsed / v.interval);
      v.now = t === 1 ? v.to : v.from + (v.to - v.from) * ease(t);
      v.apply(v.now);
      if (t === 1) this.moving.delete(v);
    }
  }
}
