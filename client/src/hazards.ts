// Reproduce server hazard lifetimes and warning footprints in one place.
// Snapshots hold numbers only. A new drawing never replays an ignition,
// splash, or sound, even when activated halfway through a fuse.
import type { Entity } from 'playcanvas';
import { DROOLER, FIRE } from '../../shared/constants';

/** Drooler goo in flight: a ballistic arc from (x0, y0, z0) to (x1, y1, z1) (y: floor heights; multi-storey maps). */
export interface Glob {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y0: number;
  y1: number;
  t: number;
  flight: number;
}
/** `y`: the floor height it lies on. */
export interface Puddle {
  id: number;
  x: number;
  y: number;
  z: number;
  r: number;
  age: number;
  life: number;
}
export interface Flame extends Puddle {
  snd: number;
}
/** A Rattle Bomb shaking on the floor until it goes off. */
export interface Rattle {
  x: number;
  y: number;
  z: number;
  t: number;
  snd: number;
}

interface HazardArt {
  shell(): Entity;
  dropShell(ent: Entity): void;
  openGlob?(s: Glob): void;
  openPuddle?(s: Puddle): void;
  openFlame(s: Flame, start: boolean): void;
  parkGlob?(s: Glob): void;
  parkPuddle?(s: Puddle): void;
  parkFlame?(s: Flame): void;
  drawGlob(g: Glob, x: number, y: number, z: number, dt: number): void;
  drawPuddle(p: Puddle, k: number, dt: number): void;
  drawFlame(f: Flame, k: number, dt: number): void;
  shake(r: Rattle): void;
  gooSplash(x: number, y: number, z: number): void;
}
export class Hazards {
  private globs: Glob[] = [];
  private puddles: Puddle[] = [];
  private flames: Flame[] = [];
  private rattles: (Rattle & { ent: Entity })[] = [];
  constructor(private readonly art: HazardArt) {}
  /** A burning patch wants its next crackle: returns seconds until the one after. */
  onCrackle: ((x: number, y: number, z: number) => number) | null = null;
  /** A Rattle Bomb shakes (several times a second until it blows). */
  onRattle: ((x: number, y: number, z: number) => void) | null = null;
  /** Called when a glob lands (for the splat sound). */
  onSplat: ((x: number, y: number, z: number) => void) | null = null;

  capture() {
    return {
      globs: this.globs.map((g) => ({ ...g })),
      puddles: this.puddles.map((p) => ({ ...p })),
      flames: this.flames.map((f) => ({ ...f })),
      rattles: this.rattles.map(({ ent, ...r }) => r),
    };
  }
  restore(state: ReturnType<Hazards['capture']>) {
    this.clear();
    for (const original of state.globs) {
      const g = { ...original };
      this.globs.push(g);
      this.art.openGlob?.(g);
    }
    for (const original of state.puddles) {
      const p = { ...original };
      this.puddles.push(p);
      this.art.openPuddle?.(p);
    }
    for (const original of state.flames) {
      const f = { ...original };
      this.flames.push(f);
      this.art.openFlame(f, false);
    }
    for (const r of state.rattles) this.rattles.push({ ...r, ent: this.art.shell() });
  }
  /** Drooler goo glob: flies the same arc the server simulates, from floor height y0 to y1. */
  glob(x0: number, z0: number, x1: number, z1: number, flight: number, y0 = 0, y1 = 0): void {
    const g = { x0, z0, x1, z1, flight, y0, y1, t: 0 };
    this.globs.push(g);
    this.art.openGlob?.(g);
  }
  /** A goo puddle on the floor at height y. */
  puddle(id: number, x: number, z: number, r: number, life: number, y = 0): void {
    // Same cap as the server, which drops its oldest puddle silently.
    while (this.puddles.length >= DROOLER.maxPuddles) {
      const old = this.puddles.shift()!;
      this.art.parkPuddle?.(old);
    }
    const p = { id, x, y, z, r, life, age: 0 };
    this.puddles.push(p);
    this.art.openPuddle?.(p);
  }
  /** Remove every glob, puddle, fire and rattle (chapter reset). */
  clear(): void {
    for (const g of this.globs) this.art.parkGlob?.(g);
    for (const p of this.puddles) this.art.parkPuddle?.(p);
    this.globs.length = 0;
    this.puddles.length = 0;
    for (const f of this.flames) this.art.parkFlame?.(f);
    this.flames.length = 0;
    for (const r of this.rattles) this.art.dropShell(r.ent);
    this.rattles.length = 0;
  }

  /** A firebomb burst: a flash of flame, then a patch that burns for `life` seconds on the floor at height y. */
  fire(id: number, x: number, z: number, r: number, life: number, y = 0): void {
    while (this.flames.length >= FIRE.max) {
      const old = this.flames.shift()!;
      this.art.parkFlame?.(old);
    }
    const f = { id, x, y, z, r, life, age: 0, snd: 0 };
    this.flames.push(f);
    this.art.openFlame(f, true);
  }
  removePuddle(id: number): { x: number; y: number; z: number } | null {
    const i = this.puddles.findIndex((p) => p.id === id);
    if (i < 0) return null;
    const p = this.puddles[i];
    const at = { x: p.x, y: p.y, z: p.z };
    this.art.parkPuddle?.(p);
    this.puddles.splice(i, 1);
    return at;
  }
  removeFire(id: number): { x: number; y: number; z: number } | null {
    const i = this.flames.findIndex((f) => f.id === id);
    if (i < 0) return null;
    const f = this.flames[i];
    const at = { x: f.x, y: f.y, z: f.z };
    this.art.parkFlame?.(f);
    this.flames.splice(i, 1);
    return at;
  }
  /** True if (x, z) on the floor at height y is inside a burning patch. */
  inFire(x: number, z: number, y = 0): boolean {
    for (const f of this.flames)
      if (f.age > 0.2 && Math.abs(y - f.y) < 1.5 && Math.hypot(x - f.x, z - f.z) < f.r) return true;
    return false;
  }

  /** A Rattle Bomb at (x, z) on the floor at height y, shaking for `secs` seconds (the boom comes from the server's 'blast'). */
  lure(x: number, z: number, secs: number, y = 0): void {
    const ent = this.art.shell();
    this.rattles.push({ ent, x, y, z, t: secs, snd: 0 });
  }

  update(dt: number) {
    for (let i = this.globs.length - 1; i >= 0; i--) {
      const g = this.globs[i];
      g.t += dt;
      const s = Math.min(1, g.t / g.flight),
        h = 1.2 + g.flight * 1.6;
      const x = g.x0 + (g.x1 - g.x0) * s,
        z = g.z0 + (g.z1 - g.z0) * s,
        y = g.y0 + 1.3 + (g.y1 + 0.1 - g.y0 - 1.3) * s + 4 * h * s * (1 - s);
      this.art.drawGlob(g, x, y, z, dt);
      if (s >= 1) {
        this.art.parkGlob?.(g);
        this.globs.splice(i, 1);
        this.art.gooSplash(x, g.y1 + 0.2, z);
        this.onSplat?.(x, g.y1, z);
      }
    }
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const p = this.puddles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.art.parkPuddle?.(p);
        this.puddles.splice(i, 1);
        continue;
      }
      // Spread out quickly, slosh a little, shrink away at the end.
      const k = Math.min(1, p.age / 0.4) * Math.min(1, (p.life - p.age) / 0.8);
      this.art.drawPuddle(p, k, dt);
    }
    this.updateFire(dt);
  }
  /** True if (x, z) on the floor at height y is inside a live puddle (client-side hint for HUD warnings). */
  inGoo(x: number, z: number, y = 0): boolean {
    for (const p of this.puddles)
      if (p.age > 0.3 && Math.abs(y - p.y) < 1.5 && Math.hypot(x - p.x, z - p.z) < p.r) return true;
    return false;
  }

  private updateFire(dt: number): void {
    for (let i = this.flames.length - 1; i >= 0; i--) {
      const f = this.flames[i];
      f.age += dt;
      if (f.age >= f.life) {
        this.art.parkFlame?.(f);
        this.flames.splice(i, 1);
        continue;
      }
      const k = Math.min(1, f.age / 0.3) * Math.min(1, (f.life - f.age) / 1.2);
      this.art.drawFlame(f, k, dt);
      if ((f.snd -= dt) <= 0) f.snd = this.onCrackle?.(f.x, f.y, f.z) ?? 1;
    }
    for (let i = this.rattles.length - 1; i >= 0; i--) {
      const r = this.rattles[i];
      r.t -= dt;
      if (r.t <= 0) {
        this.art.dropShell(r.ent);
        this.rattles.splice(i, 1);
        continue;
      }
      // Hops and spins faster as the fuse runs down.
      const rate = 9 + (1 - Math.min(1, r.t / 5)) * 14;
      r.ent.setPosition(r.x, r.y + 0.14 + Math.abs(Math.sin(r.t * rate)) * 0.22, r.z);
      r.ent.setLocalEulerAngles(Math.sin(r.t * rate * 1.3) * 50, r.t * 400, 0);
      if ((r.snd -= dt) <= 0) {
        r.snd = 0.2;
        this.onRattle?.(r.x, r.y, r.z);
        this.art.shake(r);
      }
    }
  }
}
