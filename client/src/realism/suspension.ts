import { comfort } from './comfort';
import { seedStream } from './grain';
import { LightBank } from './ignition';

// Ascending groups share the same projection. The batch is sorted before
// upload, including additive particles, so smoke can actually occlude fire.
export const A = {
  SMOKE: 0,
  DETONATION: 1,
  GLOW: 2,
  FLAME: 3,
  FOAM: 4,
  GLOB: 5,
  SPARK: 6,
  DRIP: 7,
  SPRAY: 8,
  STREAK: 9,
  TRACE: 10,
  JET: 11,
  ACID: 12,
  CINDERS: 13,
  CRATER: 14,
  STAIN: 15,
  CHAR: 16,
  WAVE: 17,
  EMBER: 18,
  SHATTER: 19,
  TREAD: 20,
} as const;
export type Effect = (typeof A)[keyof typeof A];

export interface Point {
  x: number;
  y: number;
  z: number;
}
const { abs, max, min, sin, cos, sqrt, exp } = Math;
const TAU = Math.PI * 2;
const transient = 512,
  marks = 128,
  prints = 64,
  trackStart = transient + marks,
  continuous = 282;
export const AIR_LIMIT = trackStart + prints + continuous;
const byDepth = (a: Parcel, b: Parcel) => b.order - a.order;
class Parcel {
  kind: Effect = A.SMOKE;
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  size = 0;
  stretch = 1;
  gravity = 0;
  drag = 0;
  bounce = 0;
  floor = -100;
  colour = 0;
  alpha = 1;
  seed = 0;
  time = 0;
  life = 0;
  angle = 0;
  spin = 0;
  heat = 0;
  gain = 1;
  shutter = 0;
  growth = 0;
  order = 0;
  begin(
    kind: Effect,
    x: number,
    y: number,
    z: number,
    r: number,
    c: number,
    alpha: number,
    life: number,
    seed: number,
  ) {
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.z = z;
    this.size = r;
    this.colour = c;
    this.alpha = alpha;
    this.time = 0;
    this.life = life;
    this.seed = seed;
    this.angle = seed;
    this.heat = this.growth = this.spin = this.shutter = 0;
    this.vx = this.vy = this.vz = this.gravity = this.drag = this.bounce = 0;
    this.gain = this.stretch = 1;
    this.floor = -100;
    return this;
  }
  motion(vx: number, vy: number, vz: number, gravity = 0, drag = 0) {
    this.vx = vx;
    this.vy = vy;
    this.vz = vz;
    this.gravity = gravity;
    this.drag = drag;
    return this;
  }
  ground(y: number, bounce = 0) {
    this.floor = y;
    this.bounce = bounce;
    return this;
  }
  swell(growth: number, spin: number, stretch = 1) {
    this.growth = growth;
    this.spin = spin;
    this.stretch = stretch;
    return this;
  }
  hot(intensity: number, shutter = 0) {
    this.gain = intensity;
    this.shutter = shutter;
    return this;
  }
  move(dt: number) {
    if (this.kind >= A.TRACE) return;
    const { drag, gravity } = this;
    if (drag) {
      const fall = exp(-dt * drag);
      const travel = (1 - fall) / drag;
      this.x += this.vx * travel;
      this.y += this.vy * travel - (gravity * (dt - travel)) / drag;
      this.z += this.vz * travel;
      this.vx *= fall;
      this.vy = this.vy * fall - gravity * travel;
      this.vz *= fall;
    } else {
      this.x += this.vx * dt;
      this.y += (this.vy - gravity * 0.5 * dt) * dt;
      this.z += this.vz * dt;
      this.vy -= gravity * dt;
    }
    if (this.y < this.floor) {
      this.y = this.floor;
      if (this.bounce <= 0) {
        this.life = 0;
        return;
      }
      this.vx *= 0.65;
      this.vz *= 0.65;
      this.vy = -this.vy * this.bounce;
      this.bounce *= 0.51;
      if (this.vy < 0.26) {
        this.vx = this.vy = this.vz = this.gravity = 0;
      }
    }
  }
  encode(data: Float32Array, off: number, reduction: number) {
    const t = this.time;
    const u = this.life > 0 ? min(1, t / this.life) : 0;
    const cloud = this.kind <= A.DETONATION;
    const fade =
      this.kind === A.TREAD
        ? 0.57
        : this.kind >= A.ACID
          ? 0.12
          : cloud
            ? 0.78
            : this.kind === A.TRACE
              ? 1
              : 0.51;
    const a = this.alpha * min(1, (1 - u) / fade);
    const r = this.size * (1 + this.growth * (cloud ? 1 - (1 - u) ** 3 : u));
    data[off] = r;
    data[off + 1] = r * this.stretch;
    data[off + 2] = this.angle + t * this.spin;
    data[off + 3] = this.kind;
    data[off + 4] = this.vx;
    data[off + 5] = this.vy;
    data[off + 6] = this.vz;
    data[off + 7] = this.seed;
    data[off + 8] = t;
    data[off + 9] = u;
    data[off + 10] = this.kind === A.DETONATION ? 0.894 - u * 1.35 : this.heat;
    data[off + 11] =
      this.gain *
      (this.kind === A.DETONATION || this.kind === A.GLOW || this.kind === A.TRACE ? reduction : 1);
    data[off + 12] = this.x;
    data[off + 13] = this.y;
    data[off + 14] = this.z;
    data[off + 15] = this.shutter;
    data[off + 16] = (this.colour >> 16) / 255;
    data[off + 17] = ((this.colour >> 8) & 255) / 255;
    data[off + 18] = (this.colour & 255) / 255;
    data[off + 19] = a;
  }
}
/** Bounded storage. Areas and marks are independent of the short-lived
 * effects so a crowded fight can never erase the indication of live hazards. */
export class Suspension {
  readonly light = new LightBank();
  private pools = Array.from({ length: AIR_LIMIT }, () => new Parcel());
  private draw: Parcel[] = [];
  private next = 0;
  private mark = transient;
  private steady = trackStart + prints;
  private sole = 0;
  private tracks = 0;
  private rand = seedStream(0xda14a3);
  private pressure = 0;
  private spawned = 0;
  private activeMarks = 0;
  private active = 0;
  groundAt: ((x: number, y: number, z: number) => number) | null = null;
  reset() {
    this.light.reset();
    for (const p of this.pools) p.life = 0;
    this.steady = trackStart + prints;
    this.sole = this.tracks = 0;
    this.next = this.pressure = this.active = this.spawned = this.activeMarks = 0;
    this.mark = transient;
    this.draw.length = 0;
  }
  stats() {
    return {
      sprites: this.active,
      marks: this.activeMarks,
      tracks: this.tracks,
      lights: this.light.count,
      created: this.spawned,
      recycled: this.pressure,
    };
  }
  floor(x: number, y: number, z: number) {
    return this.groundAt?.(x, y, z) ?? 0;
  }
  /** Use a rotating free search. If saturated, recycle the nearest expiry
   * from sixteen candidates. No list splice or unbounded allocation. */
  puff(
    kind: Effect,
    x: number,
    y: number,
    z: number,
    r: number,
    c: number,
    alpha: number,
    life: number,
    seed = this.rand() * 193,
  ) {
    let pick = this.next,
      left = Infinity;
    for (let n = 0; n < 16; n++) {
      const i = this.next;
      this.next = (i + 1) % transient;
      const p = this.pools[i];
      if (!p.life) {
        pick = i;
        left = 0;
        break;
      }
      if (p.life - p.time < left) {
        left = p.life - p.time;
        pick = i;
      }
    }
    if (left > 0) this.pressure++;
    this.spawned++;
    return this.pools[pick].begin(kind, x, y, z, r, c, alpha, life, seed);
  }
  decal(
    kind: Effect,
    x: number,
    y: number,
    z: number,
    r: number,
    c: number,
    alpha: number,
    life: number,
    nx = 0,
    ny = 1,
    nz = 0,
  ) {
    const p = this.pools[this.mark++];
    if (this.mark === transient + marks) this.mark = transient;
    return p.begin(kind, x, y, z, r, c, alpha, life, this.rand() * 193).motion(nx, ny, nz);
  }
  /** Separate fixed ring so a running horde cannot evict combat marks. */
  impression(
    x: number,
    y: number,
    z: number,
    size: number,
    colour: number,
    opacity: number,
    life: number,
    yaw: number,
    side: number,
    seed: number,
  ) {
    const p = this.pools[trackStart + this.sole];
    this.sole = (this.sole + 1) % prints;
    p.begin(A.TREAD, x, y, z, size, colour, opacity, life, seed).motion(0, 1, 0).swell(0, 0, 1.883);
    p.heat = side;
    p.angle = yaw;
  }
  private patch(
    kind: Effect,
    x: number,
    y: number,
    z: number,
    r: number,
    opacity: number,
    id: number,
    age: number,
  ) {
    const p = this.pools[min(this.steady++, AIR_LIMIT - 1)];
    p.begin(kind, x, y, z, r, 0xffffff, opacity, -1, id);
    p.vy = 1;
    p.time = age;
    p.angle = 0;
    return p;
  }
  frame(dt: number, eye: Point, out: Float32Array) {
    const { draw, pools } = this;
    const flashGain = comfort.flash;
    this.light.pick(dt, eye, flashGain);
    this.tracks = this.activeMarks = 0;
    draw.length = 0;
    const end = min(AIR_LIMIT, this.steady);
    for (let i = 0; i < end; i++) {
      const p = pools[i];
      if (!p.life) continue;
      if (p.life > 0) {
        // The first sample of short flashes must survive a dropped frame.
        if (p.time >= p.life) {
          p.life = 0;
          continue;
        }
        const step = p.time ? dt : min(dt, p.life * 0.185);
        p.time += step;
        if (p.time >= p.life) {
          p.life = 0;
          continue;
        }
        p.move(step);
        if (!p.life) continue;
      }
      const d2 = (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2;
      const onWall = p.kind >= A.ACID;
      if (p.kind === A.TREAD) {
        this.tracks++;
        if (d2 > 225) continue;
      }
      if (i >= transient && i < transient + marks) this.activeMarks++;
      if (
        (p.kind === A.DRIP || p.kind === A.SPRAY || p.kind === A.STAIN || p.kind === A.CRATER) &&
        d2 > 2025
      )
        continue;
      p.order = d2 + (onWall ? (p.kind === A.EMBER ? 5e5 : 1e6) : 0);
      draw.push(p);
    }
    draw.sort(byDepth);
    for (let i = 0; i < draw.length; i++) draw[i].encode(out, i * 20, flashGain);
    this.steady = trackStart + prints;
    return (this.active = draw.length);
  }

  plume(p: Point, c: number, n = 7, size = 0.32, dy = 0) {
    const r = this.rand;
    for (let i = 0; i < n; i++) {
      const a = ((i + r()) * TAU) / n;
      this.puff(
        A.SMOKE,
        p.x + cos(a) * 0.15,
        p.y + dy + r() * 0.33,
        p.z + sin(a) * 0.15,
        size * (0.45 + 0.6 * r()),
        c,
        0.24 + 0.31 * r(),
        0.61 + r() * 0.74,
      )
        .motion(cos(a) * 1.6, 0.6 + r() * 1.2, sin(a) * 1.6, -0.42, 1.8)
        .swell(1.57 + r(), r() - 0.5);
    }
  }
  ignite(p: Point, k: number, soft = false) {
    const { x, y, z } = p;
    const r = this.rand;
    const fl = this.floor(x, y + 0.17, z);
    const h = soft ? 0.56 : 1;
    this.light.add(p, 116 * k * h, 11 * k, 1.61, 0xff7729, 0.342, 0.31);
    this.light.add(p, 27 * k * h, 7 * k, 1.84, 0xff470a, 0.914, 0.7);
    this.puff(A.GLOW, x, y + 0.24, z, 4.06 * k, 0xff9b48, 0.88, 0.199 * h).hot(1.63);
    this.puff(A.GLOW, x, y + 0.21, z, 1.96 * k, 0xffdf9c, 0.83, 0.121 * h).hot(2.81);
    this.decal(A.CHAR, x, fl + 0.034, z, k * 3.1, 0x261d18, 0.88, 36);
    if (!soft) {
      // Radial wall of dirt flows along the floor well outside the hot gas.
      for (let i = 0; i < 18 * k; i++) {
        const theta = i * 2.4;
        const v = (16 + 7 * r()) * k;
        this.puff(A.SMOKE, x, fl + 0.13, z, 0.24 + 0.44 * r(), 0xa89885, 0.41, 0.716 + r() * 0.634)
          .motion(cos(theta) * v, 0.3 + 0.7 * r(), sin(theta) * v, -0.7, 4.72)
          .swell(1.85, (r() - 0.5) * 1.46, 0.43).angle = (r() - 0.5) * 0.34;
      }
    }
    for (let i = 0; i < 14 * k * h; i++) {
      const a = (i + r() * 0.64) * 2.4;
      const h0 = r(),
        v = (1.26 + 10.41 * (1 - h0)) * k;
      const radius = (0.366 + r() * 0.68) * k;
      const vx = cos(a) * v,
        vy = (2 + 11 * h0) * k,
        vz = sin(a) * v;
      this.puff(
        A.DETONATION,
        x + cos(a) * 0.18,
        y + h0 * 0.16,
        z + sin(a) * 0.18,
        radius,
        0x4a4038,
        1,
        (0.436 + 0.394 * r()) * h,
      )
        .motion(vx, vy, vz, -1.62, 6.68)
        .swell(1.04 + r(), (r() - 0.5) * 2.9);
      this.puff(
        A.SMOKE,
        x + cos(a) * 0.225,
        y + h0 * 0.22,
        z + sin(a) * 0.225,
        radius * 0.641,
        0x61574f,
        0.81,
        (1.6 + 1.53 * r()) * h,
      )
        .motion(vx * 0.77, vy * 0.66, vz * 0.87, -1.83, 4.12)
        .swell(2.68, (r() - 0.5) * 1.7);
    }
    this.fan(x, y + 0.23, z, 0, 1, 0, 0xff8c38, Math.round(62 * k * h), 18 * k, fl);
  }
  fan(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    c: number,
    n: number,
    v: number,
    fl: number,
  ) {
    const r = this.rand;
    for (let i = 0; i < n; i++) {
      const a = r() * TAU,
        u = r() * 2 - 1,
        s = sqrt(1 - u * u);
      const speed = v * (0.27 + r() * 0.823);
      const reach = 0.25 + r() * 0.5;
      const radius = 0.007 + r() * 0.015;
      this.puff(A.SPARK, x, y, z, radius, c, 0.994, 0.122 + r() * 0.057 * v)
        .motion(
          (cos(a) * s + nx * reach) * speed,
          (u + ny * reach) * speed,
          (sin(a) * s + nz * reach) * speed,
          10.5,
          1.11 + r() * 2.32,
        )
        .hot(1 + r(), 0.005 + r() * 0.021)
        .ground(fl + 0.018, 0.21 + r() * 0.46);
    }
  }
  // Fibonacci disc with a golden-angle offset. Anchor several scales of
  // flame under a convecting plume. Re-use source IDs to keep the same
  // footprint at 30 Hz and 120 Hz, even after other effects are spawned.
  burn(p: Point, id: number, age: number, k: number, radius: number, dt: number) {
    const { x, y, z } = p;
    const size = max(0.001, k * radius),
      r = this.rand;
    const flicker =
      0.917 +
      0.125 * sin(age * 9.41 + id) +
      0.117 * cos(19.16 * age) +
      0.061 * sin(age * 34.65 + id);
    this.patch(A.CINDERS, x, y + 0.038, z, size * 1.11, min(1, k * 2), id + 26.6, age);
    this.light.add(
      p,
      15.6 * size * flicker,
      3.6 + size * 1.7,
      0.95 + 0.356 * size,
      0xff4a0d,
      -1,
      0.54 + 0.34 * k,
    );
    const count = min(36, Math.ceil(radius * 6.4 + 12));
    const width = min(0.94, 0.32 + radius * 0.212);
    for (let i = 0; i < count; i++) {
      const seed = i * 13.313 + id * 0.214;
      const t = age + seed * 0.252;
      const angle = i * 2.399963 + id * 0.154;
      const envelope = sqrt(i / count);
      const d = envelope * size * 0.889;
      const a = x + cos(angle) * d,
        b = z + sin(angle) * d;
      const force = 0.78 + 0.197 * sin(t * 9.7) + 0.168 * cos(3.691 * t) + 0.081 * cos(t * 16.9);
      const h = max(0.062, k * width * force * (1.812 - 0.99 * envelope));
      const jet = this.patch(
        A.FLAME,
        a,
        y + 0.005 * k,
        b,
        width * (0.83 - 0.33 * envelope) * k,
        min(1, 2 * k),
        seed,
        age,
      );
      jet.stretch = h / max(0.002, jet.size);
      this.patch(
        A.EMBER,
        a,
        y + 0.041,
        b,
        jet.size * 1.46,
        min(1, k * 1.26) * min(1, 0.45 + force * 0.72),
        seed,
        age,
      );
      if (i < 4)
        this.patch(A.GLOW, a, y + h * 0.552, b, h * 1.67, 0.36 * k, seed, age).colour = 0xff7b23;
    }
    for (let i = 0, n = Math.floor(dt * k * 22 + r()); i < n; i++) {
      const a = r() * TAU,
        d = sqrt(r()) * size * 0.88,
        h = r();
      const px = x + cos(a) * d,
        pz = z + sin(a) * d;
      if (h < 0.37) {
        this.puff(
          A.SMOKE,
          px,
          y + 0.54 + r() * 0.46,
          pz,
          0.243 + r() * 0.47,
          0x4e4b49,
          0.61,
          1.47 + r() * 1.17,
        )
          .motion(0.178 + 0.87 * r(), 0.8 + r() * 0.85, 0.11 + r() * 0.612, -0.11, 0.228)
          .swell(1.39, (r() - 0.5) * 1.2, 1.34);
      } else {
        this.puff(A.SPARK, px, y + 0.36, pz, 0.011 + r() * 0.019, 0xff9a32, 0.95, 0.38 + r() * 0.98)
          .motion((r() - 0.24) * 1.22, 1.23 + r() * 2.3, (r() - 0.38) * 1.13, 0.1, 0.78)
          .hot(1.7, 0.006 + r() * 0.011);
      }
    }
  }
  glob(x: number, y: number, z: number, t: number, dt: number) {
    const g = this.patch(A.GLOB, x, y, z, 0.384 + 0.021 * cos(t * 21.7), 1, 12.21, t);
    g.stretch = 0.956 + 0.093 * sin(t * 23.54);
    g.colour = 0xa9bc41;
    g.angle = t * 2.1;
    this.patch(A.GLOW, x, y, z, 0.536, 0.488, 42, t).colour = 0x94ad2a;
    this.light.add({ x, y, z }, 1.15, 2.11, 0.61, 0x9cd415, -1);
    if (this.rand() < dt * 36)
      this.puff(A.DRIP, x, y, z, 0.042, 0xc3d065, 0.864, 0.436)
        .motion(0.23, 0.13, 0.18, 2.4)
        .hot(1, 0.016);
  }
  spill(p: Point, id: number, age: number, k: number, radius: number, dt: number) {
    const { x, y, z } = p;
    const size = max(0.001, k * radius);
    const r = this.rand;
    this.patch(A.ACID, x, y + 0.041, z, size * 1.091, min(1, k * 2), id + 28.467, age);
    this.light.add(p, 0.904 * size, 1.92 + size, 0.48 * size + 0.31, 0xb7ff24, -1, 0.29);
    for (let i = 0, n = Math.floor(dt * k * 14 + r()); i < n; i++) {
      const a = r() * TAU,
        d = sqrt(r()) * size * 0.87;
      const px = x + cos(a) * d,
        pz = z + sin(a) * d;
      if (r() < 0.537) {
        this.puff(
          A.SMOKE,
          px,
          y + 0.065,
          pz,
          0.126 + 0.14 * r(),
          0xc6dc74,
          0.325,
          0.68 + r() * 0.54,
        )
          .motion(0.264, 0.26 + r() * 0.42, 0.078, -0.04, 0.46)
          .swell(1.62, r() - 0.5, 1.27);
      } else
        this.puff(A.FOAM, px, y + 0.047, pz, 0.028 + r() * 0.049, 0xa4b64c, 0.84, 0.15 + r() * 0.46)
          .motion(0.08, 0.241 + r() * 0.17, 0.016, 0.68)
          .swell(0.34, r() * 0.56);
    }
  }
}
