// Free-fly camera for the level viewer (level.ts): input and pose only, no engine types. level.ts puts the pose on
// the camera entity each frame. Angles are the game's: yaw 0 looks down -z, positive yaw turns left (towards -x),
// positive pitch looks up; both in radians.

const PITCH_MAX = (89 * Math.PI) / 180;
const SENS = 0.0022;
const MOVE_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyE',
  'KeyQ',
  'KeyC',
  'Space',
  'ShiftLeft',
  'ShiftRight',
]);

export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

/** Angle into (-PI, PI]. */
export function wrap(a: number): number {
  a %= Math.PI * 2;
  return a > Math.PI ? a - Math.PI * 2 : a <= -Math.PI ? a + Math.PI * 2 : a;
}

/** Is the event's target a field you type in? (Keys are left to it.) */
export function typing(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return (
    !!el &&
    (el.tagName === 'INPUT' ||
      el.tagName === 'TEXTAREA' ||
      el.tagName === 'SELECT' ||
      el.isContentEditable)
  );
}

export class FlyCam implements Pose {
  x = 0;
  y = 2;
  z = 0;
  yaw = 0;
  pitch = 0;
  /** Metres per second (the wheel changes it; Shift is x4 on top). */
  speed = 12;
  /** A left click while the pointer is held (pick at the crosshair). */
  onLockedClick: (() => void) | null = null;
  /** Pointer lock taken or released. */
  onLockChange: ((locked: boolean) => void) | null = null;
  private keys = new Set<string>();
  /** A flight in progress (`goto` with `fly`): from → to over `dur` seconds. */
  private flight: { from: Pose; to: Pose; t: number; dur: number } | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    // A left click takes the pointer; while it is held, a click picks at the crosshair instead.
    canvas.addEventListener('click', () => {
      if (this.locked) this.onLockedClick?.();
      else {
        // The browser refuses (a rejected promise) e.g. just after Esc released it: the next click tries again.
        const p = canvas.requestPointerLock() as Promise<void> | undefined;
        p?.catch(() => {});
      }
    });
    document.addEventListener('pointerlockchange', () => {
      if (!this.locked) this.keys.clear();
      this.onLockChange?.(this.locked);
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.flight = null;
      this.yaw = wrap(this.yaw - e.movementX * SENS);
      this.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, this.pitch - e.movementY * SENS));
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.speed = Math.max(1, Math.min(120, this.speed * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
      },
      { passive: false },
    );
    // Keys work whether or not the pointer is held, but never while typing in a field.
    window.addEventListener('keydown', (e) => {
      if (!MOVE_KEYS.has(e.code) || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      this.keys.add(e.code);
      if (e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }
  /** Unit vector the camera looks along. */
  forward(): [number, number, number] {
    const cp = Math.cos(this.pitch);
    return [-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp];
  }
  pose(): Pose {
    return { x: this.x, y: this.y, z: this.z, yaw: this.yaw, pitch: this.pitch };
  }

  /** Jump to a pose. `fly`: glide there over about half a second instead. */
  goto(to: Pose, fly = false): void {
    const p = { ...to, pitch: Math.max(-PITCH_MAX, Math.min(PITCH_MAX, to.pitch)) };
    if (fly) {
      const from = this.pose();
      from.yaw = p.yaw + wrap(from.yaw - p.yaw); // turn the short way round
      const dist = Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z);
      this.flight = { from, to: p, t: 0, dur: Math.max(0.35, Math.min(1.1, dist / 90)) };
      return;
    }
    this.flight = null;
    this.set(p);
  }

  private set(p: Pose): void {
    this.x = p.x;
    this.y = p.y;
    this.z = p.z;
    this.yaw = wrap(p.yaw);
    this.pitch = p.pitch;
  }

  update(dt: number): void {
    dt = Math.min(dt, 0.1);
    const k = this.keys;
    const f = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0),
      r = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0),
      u = (k.has('Space') || k.has('KeyE') ? 1 : 0) - (k.has('KeyC') || k.has('KeyQ') ? 1 : 0);
    if (f || r || u) this.flight = null;
    const fl = this.flight;
    if (fl) {
      fl.t = Math.min(1, fl.t + dt / fl.dur);
      const s = fl.t * fl.t * (3 - 2 * fl.t),
        mix = (a: number, b: number) => a + (b - a) * s;
      this.set({
        x: mix(fl.from.x, fl.to.x),
        y: mix(fl.from.y, fl.to.y),
        z: mix(fl.from.z, fl.to.z),
        yaw: mix(fl.from.yaw, fl.to.yaw),
        pitch: mix(fl.from.pitch, fl.to.pitch),
      });
      if (fl.t >= 1) this.flight = null;
      return;
    }
    if (!(f || r || u)) return;
    const v = this.speed * (k.has('ShiftLeft') || k.has('ShiftRight') ? 4 : 1) * dt,
      fw = this.forward();
    // Right of a -z-forward, y-up, right-handed view: (cos yaw, 0, -sin yaw).
    this.x += (fw[0] * f + Math.cos(this.yaw) * r) * v;
    this.y += (fw[1] * f + u) * v;
    this.z += (fw[2] * f - Math.sin(this.yaw) * r) * v;
  }
}
