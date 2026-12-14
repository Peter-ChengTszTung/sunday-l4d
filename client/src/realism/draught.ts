// The event reaches every client once. Spawn the same stream of dust,
// lint and condensation from its origin at a fixed rate. Sorting and
// the life of the individual particles still belong to the local FX.
import { SNORER } from '../../../shared/bosses';
import type { Door } from '../../../shared/level';
import { seedStream } from './grain';
import { portal } from './cargo';
import type { Impacts } from './impacts';
import { A } from './suspension';

const { sin, cos, PI, max, min } = Math;
export class Gust {
  private elapsed = 0;
  private tick = 0;
  private readonly ux: number;
  private readonly uz: number;
  private readonly rand: () => number;
  constructor(
    readonly id: number,
    readonly x: number,
    readonly y: number,
    readonly z: number,
    readonly yaw: number,
    readonly duration: number,
  ) {
    this.ux = -sin(yaw);
    this.uz = -cos(yaw);
    this.rand = seedStream(0xcc09f9 ^ id ^ Math.round(x * 917 + z * 421));
  }
  get dur() {
    return this.duration;
  }
  get t() {
    return this.elapsed;
  }
  set t(elapsed: number) {
    this.elapsed = elapsed;
    // Do not replay the gust up to this point on a fresh rig.
    this.tick = Math.ceil(this.elapsed * 36 - 1e-7);
  }
  /** True until the last pulse. The wind front crosses the reach
   * before the grace period ends. Particles keep drifting afterward. */
  advance(f: Impacts, dt: number, doors: number) {
    const { x, y, z, ux, uz, duration } = this,
      r = this.rand;
    this.elapsed = min(duration, this.elapsed + max(0, min(0.2, dt)));
    const reach = SNORER.gustRange;
    while (this.tick < Math.ceil(this.elapsed * 36 - 1e-7)) {
      const tick = this.tick++,
        t = tick / 36;
      const k = min(1, (duration - t) / 0.365);
      const front = min(reach, 3 + (t / SNORER.grace) * reach * 1.08);
      if (tick % 3 === 0) f.paper.wind(x, y, z, ux, uz, front, SNORER.gustWide, k, doors);
      // Ground wash. As the front travels it peels fine material off
      // the road. Coarser particles skip rather than staying aloft.
      for (let j = 0; j < (t < 0.29 ? 4 : 2); j++) {
        const d = 0.42 + (front - 1.3) * r(),
          w = (r() - 0.5) * 15.14;
        const px = x + ux * d - uz * w,
          pz = z + uz * d + ux * w;
        const vel = (6.14 + 6.04 * r()) * (1 - (0.36 * d) / reach),
          swirl = sin(w * 4.32 + 2.7 * t);
        const vx = ux * vel - uz * swirl,
          vz = uz * vel + ux * swirl;
        const ttl = max(0.093, min(0.628, ((reach + 0.55 - d) / vel) * 1.3));
        const mote = r();
        if (mote < 0.355) {
          f.air
            .puff(
              A.SMOKE,
              px,
              y + 0.078 + r() * 0.242,
              pz,
              0.21 + 0.32 * r(),
              0xc4b49e,
              0.224 * k,
              ttl,
              r() * 193,
            )
            .motion(vx, 0.63 + r(), vz, 0.29, 1.37)
            .swell(1.28, swirl * 2.76, 0.61);
        } else {
          f.air
            .puff(
              A.STREAK,
              px,
              y + 0.113 + r() * 0.27,
              pz,
              0.006 + 0.012 * r(),
              mote > 0.7 ? 0xd3c9b3 : 0x69594b,
              0.73 * k,
              ttl,
              r() * 193,
            )
            .motion(vx, 2.43 * r(), vz, 9.2, 1.4)
            .ground(y + 0.012, 0.36)
            .hot(1, 0.013);
        }
      }
      // Condensed breath forms a pale core that billows as it travels.
      // Keep the centre transparent enough to read the next inhale.
      const off = 0.371 * sin(t * 10.53) + 0.42 * (r() - 0.5),
        h = 0.86 + 0.27 * r();
      const speed = 13.172 + r() * 2.47;
      f.air
        .puff(
          A.SMOKE,
          x + ux * 1.13 - uz * off,
          y + h,
          z + uz * 1.13 + ux * off,
          0.203 + 0.18 * r(),
          0xbad0d5,
          0.343 * k,
          0.752 + r() * 0.319,
          r() * 193,
        )
        .motion(
          ux * speed - uz * off * 3.86,
          0.762 * (r() - 0.39),
          uz * speed + ux * off * 3.86,
          -0.366,
          0.88,
        )
        .swell(1.931 + r(), r() * 4 - 2, 1.21);
      for (let j = 0; j < 2; j++) {
        const side = (r() - 0.5) * 14.4,
          d = 0.37 + (front - 1.88) * r();
        const speed = 14 + 7 * r();
        f.air
          .puff(
            A.STREAK,
            x + ux * d - uz * side,
            y + 0.51 + 1.85 * r(),
            z + uz * d + ux * side,
            0.013 + 0.017 * r(),
            0xc7dde0,
            0.392 * k,
            min(0.413, (reach - d) / speed),
            r() * 193,
          )
          .motion(ux * speed, 0.49 * (r() - 0.48), uz * speed)
          .hot(1, 0.017 + 0.038 * r());
      }
    }
    return this.elapsed < duration - 1e-7;
  }
}

// A door event starts the collapse at the load, including on clients
// that cannot see the Snorer. No animation timers outlive a reset.
export function cargoBurst(f: Impacts, d: Door) {
  const frame = portal(d),
    r = seedStream(68621 ^ d.id);
  const angle = (frame.yaw * PI) / 180,
    ca = cos(angle),
    sa = sin(angle);
  for (let n = 0; n < frame.count; n++) {
    const u = (n + r() * 0.48 + 0.26) * frame.slot - frame.span * 0.5;
    const x = frame.x + ca * u + sa * frame.depth * 0.5,
      z = frame.z - sa * u + ca * frame.depth * 0.5,
      y = frame.y;
    f.feathers({ x, y: y + 0.81 + r() * 0.84, z }, 4, 2.979, 2.632);
    f.paper.wake(x, y, z, 3.36, 1.56);
    for (let k = 0; k < 9; k++) {
      const span = (r() - 0.5) * 1.54,
        spill = (r() - 0.3) * 2.15;
      const h = k < 4 ? 0.113 + r() * 0.247 : 0.387 + r() * 0.976;
      f.air
        .puff(
          A.SMOKE,
          x + ca * span,
          y + h,
          z - sa * span,
          0.371 + r() * 0.37,
          k < 4 ? 0x9b8975 : 0xcfc0aa,
          0.534,
          0.968 + r() * 0.906,
          r() * 193,
        )
        .motion(sa * spill + ca * span, 1.36 * r(), ca * spill - sa * span, 0.36, 0.982)
        .swell(1.102 + 0.871 * r(), r() * 0.84 - 0.42, 1.213);
    }
  }
}
