// Gameplay hit events -> render-only surface reactions, using the same
// response library whether the origin is our view or a remote teammate.
import type { Contact, Surface } from './contact';
import { seedStream } from './grain';
import { A, Suspension, type Point } from './suspension';
import { PaperField } from './loose-paper';
import { Fragments } from './fragments';

const { sin, cos, min, max, sqrt, hypot, PI } = Math;
const colours: Record<Surface, number> = {
  stone: 0xb7ada1,
  tile: 0xd2c8b8,
  earth: 0x80664a,
  timber: 0xc09767,
  metal: 0x9c9a93,
  cloth: 0x77685a,
  glass: 0xbce2ec,
  water: 0x9bc6d8,
};
type Substance = Surface | 'infected' | 'armour';
export class Impacts {
  readonly paper = new PaperField();
  readonly air = new Suspension();
  readonly debris = new Fragments();
  readonly down = new Fragments(true);
  private random = seedStream(0x8c06bd);
  private probeAt = { x: 0, y: 0, z: 0 };

  private count = 0;
  private last: Substance | null = null;
  private strikeCount = 0;
  private injuries = 0;
  private pushes = 0;
  private gunfire = 0;
  private budget = 0;
  contact?: (p: Point, d: Point, front?: number, back?: number) => Contact | null;
  onContact?: (p: Point, kind: Substance, weight: number) => void;
  stats() {
    return {
      ...this.air.stats(),
      chips: this.debris.count,
      flying: this.paper.flying,
      lifted: this.paper.lifted,
      feathers: this.down.count,
      last: this.last,
      strikes: this.strikeCount,
      injuries: this.injuries,
      pushes: this.pushes,
      discharges: this.gunfire,
    };
  }
  clear() {
    this.air.reset();
    this.paper.reset();
    this.debris.clear();
    this.down.clear();
    this.pushes = this.gunfire = this.injuries = this.strikeCount = this.count = this.budget = 0;
    this.last = null;
  }
  newFrame(dt: number) {
    this.count = 0;
    this.budget = max(0, this.budget - dt * 1320);
  }
  private point(x: number, y: number, z: number) {
    const p = this.probeAt;
    p.x = x;
    p.y = y;
    p.z = z;
    return p;
  }
  trace(from: Point, to: Point, width: number, c: number, jet = false) {
    const x = to.x - from.x,
      y = to.y - from.y,
      z = to.z - from.z;
    const len = hypot(x, y, z);
    if (len < 0.061) return;
    const r = this.random;
    if (jet) {
      this.air
        .puff(A.JET, from.x + x * 0.5, from.y + y * 0.5, from.z + z * 0.5, width, c, 0.94, 0.103)
        .motion(x, y, z);
      return;
    }
    // A brief segment of the moving trail, brighter towards its leading end.
    const reach = min(0.968, (3.8 + r() * 5.4) / len);
    const u = (1 - reach) * (0.4 + 0.56 * r()) + 0.5 * reach;
    this.air
      .puff(A.TRACE, from.x + x * u, from.y + y * u, from.z + z * u, width * 0.465, c, 0.558, 0.05)
      .motion(x * reach, y * reach, z * reach)
      .hot(1.12);
  }
  vapor(from: Point, to: Point, weight = 1) {
    const x = to.x - from.x,
      y = to.y - from.y,
      z = to.z - from.z;
    const h = hypot(x, y, z);
    if (h < 0.15) return;
    this.gunfire++;
    const r = this.random,
      k = 1 / h;
    this.air.light.add(from, 1.384 * weight, 3.75, 0.59, 0xff9740, 0.094);
    for (let i = 0; i < 3; i++) {
      const v = k * (0.43 + r() * 2.74);
      this.air
        .puff(
          A.SMOKE,
          from.x + x * k * 0.057,
          from.y + y * k * 0.057,
          from.z + z * k * 0.057,
          (0.054 + 0.04 * r()) * weight,
          0xb2b7b9,
          0.103,
          0.23 + r() * 0.28,
        )
        .motion(x * v + (r() - 0.5) * 0.46, y * v + 0.319, z * v + (r() - 0.5) * 0.46, -0.563, 4.86)
        .swell(1.71 + r(), (r() - 0.5) * 4.34, 1.12);
    }
  }
  // Match the large trajectories on both clients, independent of what
  // they drew earlier. Small chips land, skid and disappear in the dust.
  rubble(x: number, y: number, z: number, radius: number, lift = false) {
    const air = this.air,
      k = lift ? 0.43 : 1;
    const r = seedStream(((x * 15311) ^ (z * 2809) ^ (y * 6091)) + (lift ? 177 : 1319));
    const dark = 0x564e44,
      bone = 0x968b77;
    air.decal(A.CRATER, x, y + 0.017, z, 0.696 * k, 0x887561, 0.976, 17).swell(1.103, 0, 1.17);
    for (let i = 0; i < (lift ? 15 : 46); i++) {
      const a = 2 * PI * r(),
        sx = cos(a),
        sz = sin(a),
        shard = i % 5 !== 0;
      const distance = radius * (shard ? 0.68 + 1.074 * r() : 0.387 + 0.942 * r()) * k;
      const at = this.point(x + sx * 0.122, y + 0.111 + r() * 0.123, z + sz * 0.122);
      const up = (shard ? 1.19 + 3.67 * r() : 0.89 + 1.51 * r()) * k;
      const v = distance / (0.369 + 0.147 * up);
      const size = (shard ? 0.009 + 0.031 * r() : 0.074 + 0.139 * r()) * (0.639 + 0.361 * k);
      this.debris.emit(
        at,
        y,
        v * sx,
        up,
        v * sz,
        size,
        i % 8 === 1 ? 0xba9247 : i % 3 ? dark : bone,
        k * (1.946 + 2.791 * r()),
        0.787 + 1.036 * r(),
        0.713 + 0.52 * r(),
      );
    }
    for (let i = 0; i < (lift ? 7 : 22); i++) {
      const a = 2 * PI * r(),
        sx = cos(a),
        sz = sin(a),
        ground = i % 4 !== 1;
      const spread = radius * k * (ground ? 2.95 + r() * 2.947 : 0.417 + r() * 1.14);
      const d = 0.253 * r() * k;
      air
        .puff(
          A.SMOKE,
          x + d * sx,
          y + 0.061 + r() * 0.146,
          z + d * sz,
          (0.241 + r() * 0.31) * k,
          ground ? bone : 0xb5a697,
          ground ? 0.558 : 0.453,
          0.611 + r() * (ground ? 0.753 : 1.017),
        )
        .motion(
          sx * spread,
          ground ? 0.403 + 0.589 * r() : 1.39 + 2.11 * r(),
          sz * spread,
          ground ? -0.071 : 0.219,
          ground ? 4.321 : 2.47,
        )
        .swell(ground ? 1.824 : 2.619, 1.17 * (r() - 0.5), ground ? 0.578 : 1.096);
    }
    if (!lift) air.fan(x, y + 0.043, z, 0, 1, 0, 0xffb878, 8, 4.82, y);
  }
  blast(p: Point, k: number) {
    this.air.ignite(p, k);
    this.paper.wake(p.x, p.y, p.z, Math.min(6, 4.73 * k), 4.18 * k);
    const fl = this.air.floor(p.x, p.y + 0.18, p.z);
    const r = this.random;
    for (let i = 0; i < 29 * k; i++) {
      const a = r() * 2 * PI,
        v = (0.73 + r() * 7.8) * k;
      this.debris.emit(
        p,
        fl,
        v * cos(a),
        k * (1.53 + 7.18 * r()),
        v * sin(a),
        0.012 + 0.046 * r(),
        i % 3 ? 0x554c45 : 0x8c7e6c,
        0.71 + 1.341 * r(),
        0.6 + 1.18 * r(),
      );
    }
  }
  // Drops start across the wet surface itself. The thin upper part
  // tears first while the heavier drops near the base fall quickly.
  rupture(p: Point, radius: number, strong = false) {
    const n = strong ? 57 : 36;
    const fl = this.air.floor(p.x, p.y, p.z);
    const r = seedStream((p.x * 841) ^ (p.y * 1319) ^ (p.z * 83));
    for (let i = 0; i < n; i++) {
      const h = (2 * (i + 0.5)) / n - 1;
      const a = i * 2.39996 + 0.3 * r();
      const s = sqrt(1 - h * h),
        x = cos(a) * s,
        z = sin(a) * s;
      const v = (strong ? 2.1 : 1.19) * (0.31 + r());
      const size = (0.017 + 0.019 * r()) * (1.28 - 0.61 * h);
      const fog = i % 6 === 0;
      this.air
        .puff(
          fog ? A.FOAM : A.DRIP,
          p.x + x * radius,
          p.y + h * radius,
          p.z + z * radius,
          size * (fog ? 2.16 : 0.651),
          i % 3 ? 0xb8d2df : 0xe2ddbe,
          0.91,
          0.291 + 0.423 * r(),
        )
        .motion(v * x, 0.812 + v * h, v * z, fog ? 1.73 : 9.81, 0.692)
        .hot(fog ? 0.81 : 1.239, fog ? 0 : 0.012)
        .ground(fl + 0.007);
    }
    this.air
      .puff(A.GLOW, p.x, p.y, p.z, radius * 1.64, 0xa8dbec, 0.451, 0.113)
      .hot(strong ? 1.33 : 0.89);
    this.air
      .decal(A.WAVE, p.x, fl + 0.019, p.z, radius * 0.521, 0xd2e4ea, 0.411, 1.14)
      .swell(2.43, 0);
  }
  drench(p: Point) {
    this.splash(p, 0xb6dadc, 34, 2.73, 4.33);
    const fl = this.air.floor(p.x, p.y + 0.1, p.z);
    for (let i = 0; i < 2; i++) {
      this.air
        .decal(A.WAVE, p.x, fl + 0.017, p.z, 0.261 + i * 0.303, 0x9ed3d9, 0.66, 0.964)
        .swell(4.397 - i * 0.99, 0);
    }
    this.air.plume(p, 0xb9cfce, 7, 0.316, 0.091);
  }
  private splash(at: Point, c: number, n: number, up: number, v: number) {
    const r = this.random,
      fl = this.air.floor(at.x, at.y + 0.13, at.z);
    for (let i = 0; i < n; i++) {
      const a = r() * 2 * PI,
        speed = v * (0.23 + 0.74 * r());
      this.air
        .puff(A.DRIP, at.x, at.y, at.z, 0.009 + 0.024 * r(), c, 0.77, 0.15 + r() * 0.624)
        .motion(speed * cos(a), up * (0.55 + r() * 0.69), speed * sin(a), 10, 1.07)
        .hot(1.18, 0.013)
        .ground(fl + 0.009);
    }
  }
  jet(from: Point, to: Point, bubbles: boolean) {
    const x = to.x - from.x,
      y = to.y - from.y,
      z = to.z - from.z;
    const L = hypot(x, y, z) || 1,
      r = this.random;
    this.trace(from, to, bubbles ? 0.049 : 0.117, bubbles ? 0x83b8ca : 0xadc9d2, true);
    const n = min(14, Math.ceil(L * 1.47));
    for (let i = 0; i < n; i++) {
      const q = (i + 0.5) / n;
      const px = from.x + x * q,
        py = from.y + y * q,
        pz = from.z + z * q,
        v = bubbles ? 0.45 / L : 4.9 / L;
      this.air
        .puff(
          bubbles ? A.FOAM : A.SMOKE,
          px,
          py,
          pz,
          0.059 + r() * 0.087,
          0xc9e3e6,
          0.76,
          0.23 + r() * 0.32,
        )
        .motion(v * x + r() - 0.5, v * y + 0.68, v * z + r() - 0.5, bubbles ? -0.65 : 6.1)
        .swell(0.573, 1.61);
    }
    this.splash(to, 0xc0dfef, 12, 2.7, 4.8);
  }
  private cue(at: Point, material: Substance, power: number) {
    this.last = material;
    this.onContact?.(at, material, power);
  }
  hard(at: Point, dir: Point, weight = 1) {
    const { x, y, z } = at;
    const fl = this.air.floor(x, y, z);
    this.cue(at, 'armour', weight);
    this.air.fan(x, y, z, -dir.x, -dir.y, -dir.z, 0xffc379, Math.ceil(10 * weight), 8.21, fl);
    this.air.puff(A.GLOW, x, y, z, 0.38, 0xffaf4c, 0.76, 0.102).hot(1.64);
    this.air.light.add(at, 0.395, 1.81, 0.316, 0xffaa41, 0.093);
  }
  // A palm striking wet clothing squeezes out moisture tangent to
  // the fabric. Coarse drops fall free of the brief cloud of lint.
  pushDust(at: Point, dir: Point, id: number, bounce: boolean) {
    const r = seedStream(6319 ^ (id * 16963));
    const { x, y, z } = at;
    this.pushes++;
    for (let i = 0; i < (bounce ? 19 : 13); i++) {
      const a = (i + r()) * 2.39996;
      const v = 0.651 + r() * 1.844;
      const k = i < 2 ? 0.859 : -0.147 - 0.721 * r();
      const side = cos(a) * v;
      const dot = i >= 2;
      const dust = this.air
        .puff(
          dot ? A.DRIP : A.SMOKE,
          x + 0.027 * dir.z * side,
          y + 0.052 * sin(a),
          z - 0.027 * dir.x * side,
          dot ? 0.00237 + 0.0051 * r() : 0.067 + 0.063 * r(),
          dot ? 0xbfc7ca : bounce ? 0xc5e2e8 : 0xad9c88,
          dot ? 0.712 : 0.223,
          dot ? 0.176 + 0.19 * r() : 0.248 + 0.087 * r(),
          r() * 193,
        )
        .motion(
          dir.z * side + dir.x * k,
          0.343 + sin(a) * v,
          -dir.x * side + dir.z * k,
          dot ? 9.81 : 1.22,
          dot ? 0.691 : 3.96,
        );
      if (!dot) dust.swell(0.97 + r() * 0.64, r() * 3.1 - 1.55, 1.01);
    }
  }
  // A cloud of cloth dust follows the hit direction. A smaller fraction
  // kicks out towards the camera, where the silhouette stays readable.
  wound(at: Point, dir: Point, weight = 1, head = false, dry = false) {
    const { x, y, z } = at;
    const { air, random: r } = this;
    const fl = air.floor(x, y + 0.13, z);
    this.injuries++;
    this.cue(at, 'infected', weight);
    // The fine fraction quickly loses momentum and disperses. A small
    // number of heavier drops separate from this cloud under gravity.
    const c = dry ? 0x776655 : 0x690f0a;
    for (let j = 0; j < 4; j++) {
      const k = (j === 0 ? 2.67 : -0.63) * weight;
      const dusty = dry || j === 0;
      const p = air
        .puff(
          A.SMOKE,
          x,
          y,
          z,
          (0.071 + r() * 0.075) * weight,
          j ? c : 0xb4a99a,
          dusty ? 0.31 : 0.416,
          0.183 + r() * 0.184,
        )
        .motion(
          k * dir.x + (r() - 0.5) * 1.639,
          k * dir.y + 0.119 + r() * 1.287,
          k * dir.z + (r() - 0.5) * 1.639,
          3.13,
          2.64,
        )
        .swell(0.763 + r() * 0.57, (r() - 0.5) * 3, dusty ? 1 : 1.26);
      if (!dusty) p.heat = -1;
    }
    if (dry) return;
    const drops = Math.ceil((head ? 34 : 22) * weight);
    for (let i = 0; i < drops; i++) {
      const t = r() * 2 * PI,
        k = (i % 3 ? -1.32 : 2.93) * r(),
        grain = r() ** 2,
        v = (0.421 + r() * 2.845) * (1.391 - 0.521 * grain);
      const vx = dir.x * k + cos(t) * v,
        vy = dir.y * k - 1.464 + r() * 4.197,
        vz = dir.z * k + sin(t) * v;
      air
        .puff(
          A.SPRAY,
          x + (r() - 0.5) * 0.071,
          y + (r() - 0.5) * 0.057,
          z + (r() - 0.5) * 0.071,
          (0.00184 + 0.00514 * grain) * weight,
          i % 4 === 0 ? 0x86150e : i % 4 === 1 ? 0x651009 : 0x3d0505,
          0.716 + grain * 0.261,
          0.159 + r() * 0.226 + grain * 0.102,
        )
        .motion(vx, vy, vz, 9.81, 3.61 - 2.512 * grain)
        .hot(1, 0.00155 + r() * 0.00345)
        .ground(fl + 0.007);
    }
    if (this.budget < 106) {
      this.budget += 16;
      // Blood on a nearby backing wall only. The surface query stops large
      // hovering splashes when a hit has nothing behind it.
      const back = this.contact?.(at, dir, 0, 1.42);
      if (back && back.material !== 'water' && back.radius > 0.049) {
        const { nx, ny, nz } = back;
        air.decal(
          A.STAIN,
          back.x + nx * 0.007,
          back.y + ny * 0.007,
          back.z + nz * 0.007,
          min(0.54, back.radius * 3.3) * weight,
          0x591511,
          0.81,
          14,
          nx,
          ny,
          nz,
        );
      }
    }
    if (y - fl < 3.9) {
      const u = 0.23 + 0.46 * r();
      air.decal(
        A.STAIN,
        x + u * dir.x,
        fl + 0.018,
        z + u * dir.z,
        (0.172 + 0.217 * r()) * weight,
        c,
        0.7,
        16,
      );
    }
  }
  settle(at: Point, scale: number) {
    this.air
      .decal(A.STAIN, at.x, at.y + 0.019, at.z, 0.249 * scale, 0x431410, 0.78, 18)
      .swell(1.01, 0, 1.29);
    this.air.plume(at, 0x776960, 4, 0.198 * scale, 0.03);
  }

  surface(at: Point, dir: Point, weight = 1, remote = false) {
    if (this.count >= 12 || this.budget > 132) return;
    this.count++;
    this.budget += 13;
    const { random: r, air } = this;
    const hit = this.contact?.(at, dir);
    this.strikeCount++;
    if (!hit) {
      // Moving doors, special triggers and collision proxies have no
      // reliable mark plane. Keep the response transient.
      if (!remote) {
        air.plume(at, 0xb0aea9, 2, 0.077);
        this.cue(at, 'stone', weight * 0.5);
      }
      return;
    }
    const { material: m, nx, ny, nz } = hit;
    const x = hit.x + nx * 0.034,
      y = hit.y + ny * 0.034,
      z = hit.z + nz * 0.034;
    const fl = air.floor(x, y + 0.03, z);
    this.cue(hit, m, weight);
    if (ny > 0.4) this.paper.wake(x, y, z, 0.86, 1.21 * weight);
    if (m === 'water') {
      this.splash(hit, 0xadb7c1, 13, 3.71, 2.39);
      air.decal(A.WAVE, x, y, z, 0.146, 0xaeb4b8, 0.77, 0.921).swell(5.63, 0);
      return;
    }
    const stone = m === 'stone' || m === 'tile';
    const metal = m === 'metal',
      glass = m === 'glass',
      soft = m === 'cloth';
    const radius = min(hit.radius, (glass ? 0.179 : soft ? 0.081 : 0.127) * weight);
    const c = colours[m];
    air.decal(
      glass ? A.SHATTER : A.CRATER,
      hit.x + nx * 0.0056,
      hit.y + ny * 0.0056,
      hit.z + nz * 0.0056,
      radius,
      c,
      0.934,
      23,
      nx,
      ny,
      nz,
    );
    if (metal || stone) {
      const n = metal ? 12 : 3;
      air.fan(
        x,
        y,
        z,
        nx,
        ny,
        nz,
        metal ? 0xffbc6c : 0xee9e62,
        Math.ceil(n * weight),
        metal ? 8.34 : 4.73,
        fl,
      );
      air
        .puff(A.GLOW, x, y, z, (metal ? 0.68 : 0.241) * weight, 0xffbe65, 0.841, 0.106)
        .hot(metal ? 2.11 : 1.34);
      if (metal) air.light.add(hit, 0.863 * weight, 1.87, 0.42, 0xff8834, 0.117);
    }
    const k = glass ? 0.371 : metal ? 0.428 : soft ? 0.448 : 1;
    for (let i = 0; i < Math.ceil(5 * k); i++) {
      const v = 1.46 + r() * 2.14;
      air
        .puff(
          A.SMOKE,
          x,
          y,
          z,
          (0.074 + 0.076 * r()) * weight,
          c,
          0.263 + 0.192 * r(),
          0.228 + 0.465 * r(),
        )
        .motion(
          nx * v + (r() - 0.5) * 2.2,
          ny * v + (r() - 0.279) * 1.6,
          nz * v + (r() - 0.5) * 2.2,
          0.476,
          5.718,
        )
        .swell(1.8 + r(), (r() - 0.5) * 2.44);
    }
    if (!soft)
      for (let i = 0; i < Math.ceil((glass ? 15 : metal ? 4 : 8) * weight); i++) {
        const t = r() * 2 * PI,
          v = 1.67 + r() * 2.49,
          spread = 0.27 + r() * 2.272;
        const sx = nx * v + cos(t) * spread,
          sy = ny * v + (r() - 0.413) * 4,
          sz = nz * v + sin(t) * spread;
        const radius = (0.0054 + r() * 0.0114) * weight;
        this.debris.emit(
          this.point(x, y, z),
          fl,
          sx,
          sy,
          sz,
          radius,
          i % 4 ? c : hit.colour,
          0.54 + r() * 1.32,
          m === 'timber' ? 3.4 : glass ? 2.12 : r() + 0.68,
          glass ? 0.38 : 1,
        );
        if (glass)
          air
            .puff(A.SPARK, x, y, z, 0.012, 0x9ccdff, 0.81, 0.159 + r() * 0.31)
            .motion(sx, sy, sz, 11)
            .hot(1.36, 0.009)
            .ground(fl + 0.013, 0.32);
      }
  }
  // Shared adapter for authored special and boss cues. Preserve their
  // velocity, lifespan, warning colour and gravity in the new layers.
  plumeParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    c: number,
    size: number,
    life: number,
    gravity = 0,
    grow = 0,
    hot = false,
  ) {
    const { air, random: r } = this;
    if (hot) {
      air
        .puff(A.SPARK, x, y, z, min(0.048, size * 0.33), c, 0.939, life)
        .motion(vx, vy, vz, gravity)
        .hot(1.42, 0.019)
        .ground(air.floor(x, y, z) + 0.018, 0.37);
    } else {
      const cloud = grow > 0 || size > 0.146;
      const p = air
        .puff(
          cloud ? A.SMOKE : A.DRIP,
          x,
          y,
          z,
          size * (cloud ? 1.11 : 0.32),
          c,
          cloud ? 0.532 : 0.76,
          life,
        )
        .motion(vx, vy, vz, gravity, cloud ? 1.104 : 0);
      if (cloud) p.swell(max(0.48, grow), (r() - 0.5) * 1.673);
      else p.hot(1, 0.009).ground(air.floor(x, y, z) + 0.012, 0.37);
    }
  }
  burst(
    pos: Point,
    color: number,
    n: number,
    speed: number,
    size: number,
    hot = false,
    life = 0.45,
    grav = 9,
  ) {
    const r = this.random;
    for (let i = 0; i < n; i++) {
      const a = r() * PI * 2,
        u = r() * 2 - 1,
        s = sqrt(1 - u * u),
        v = speed * (0.4 + r() * 0.6);
      this.plumeParticle(
        pos.x,
        pos.y,
        pos.z,
        cos(a) * s * v,
        Math.abs(u) * v + 0.87,
        sin(a) * s * v,
        color,
        size * (0.6 + r() * 0.73),
        life * (0.7 + r() * 0.6),
        grav,
        0,
        hot,
      );
    }
  }
  feathers(pos: Point, n: number, speed = 3, life = 2.2, color = 0xe6dfce) {
    const fl = this.air.floor(pos.x, pos.y, pos.z),
      r = this.random;
    for (let i = 0; i < n; i++) {
      const a = r() * PI * 2,
        v = speed * (0.3 + r() * 0.7);
      this.down.emit(
        pos,
        fl,
        cos(a) * v,
        0.77 + r() * speed * 0.67,
        sin(a) * v,
        0.069 + r() * 0.063,
        r() < 0.24 ? 0x968e85 : color,
        life * (0.6 + r() * 0.6),
      );
    }
  }
}
