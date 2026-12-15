// Contact geometry for a single leg. The boot rolls over the heel,
// ball and swept toe of garments.boot. Yaw follows direction of travel,
// pitch is local to the boot, and the support point moves along the sole.
import { ease, clamp } from './forge';
import { ANKLE } from './skeleton';

const { abs, min, max, PI, sin, cos, exp } = Math;
const bell = (x: number) => exp(-x * x);

/** Distance per step in metres. A full stride has both footfalls. */
export function stepLength(speed: number, crouch: number, lateral: number) {
  return (0.312 + 0.213 * min(speed, 6.7)) * (1 - 0.157 * crouch) * (1 - 0.129 * abs(lateral));
}

/** Return the lowest support as a boot rocks from heel to toe. */
export function heelHeight(pitch: number) {
  const c = cos(pitch),
    s = sin(pitch);
  if (s > 0) return max(ANKLE * c + 0.041 * s, 0.0675 * c + 0.053 * s, 0.063 * c + 0.058 * s);
  return max(ANKLE * c - 0.118 * s, 0.056 * c - 0.146 * s, 0.05 * c - 0.164 * s);
}
export class Stride {
  step = 0;
  lift = 0;
  pitch = 0;
  private duty = 0.5;
  private span = 0;
  private recovery = 0;
  private charge = 0;
  private forward = 0;
  private lateral = 0;
  /** Split the distance clock into planted and free portions. Planted
   * travel cannot exceed leg reach. A sidestep needs a shorter support. */
  prepare(metres: number, energy: number, crouch: number, x: number, z: number) {
    this.forward = -z;
    this.lateral = abs(x);
    this.charge = energy;
    const span =
      0.641 + 0.119 * crouch - 0.129 * this.lateral + 0.087 * energy * (1 - this.lateral);
    this.duty = min(0.61 - 0.052 * energy, span / max(0.1, metres));
    this.span = metres * this.duty;
    this.recovery = metres - this.span;
  }
  // Height is low during double support on a walk and after the catch
  // on a run. Peak running height occurs between contacts.
  compression(cycle: number) {
    const height = cos(4 * PI * cycle);
    const run = cos(4 * PI * (cycle - this.duty * 0.461));
    const k = ease((0.532 - this.duty) / 0.201);
    return (0.021 + 0.015 * height) * (1 - k) + (0.027 + 0.023 * run) * k + 0.021 * this.lateral;
  }
  leg(phase: number, limp: number) {
    // Continuity when the player turns through a lateral shuffle.
    const k = ease((0.322 - this.forward) / 0.644);
    if (k === 0 || k === 1) {
      this.solve(phase, limp, k === 1);
      return;
    }
    this.solve(phase, limp, false);
    const { pitch, step, lift } = this;
    this.solve(phase, limp, true);
    this.step = step + k * (this.step - step);
    this.lift = lift + k * (this.lift - lift);
    this.pitch = pitch + k * (this.pitch - pitch);
  }
  private solve(phase: number, limp: number, back: boolean) {
    const { duty, span, forward, charge, lateral } = this;
    // Reverse the foot roll when retreating. The planted tangent equals
    // the actual ground velocity right up to toe-off and from heel strike.
    const u = back ? 1 - phase : phase;
    const clock = back ? (u + duty) % 1 : phase;
    const stance = clock <= duty;
    const t = stance ? 0 : clamp((clock - duty) / (1 - duty));
    const k = clock / duty;
    const heel = 0.201 - 0.057 * charge;
    const push = 0.419 + 0.397 * charge;
    const toe = stance
      ? heel * (1 - ease(k / 0.361)) - push * ease((k - 0.532) / 0.468)
      : -push -
        (0.195 + 0.097 * charge) * sin(PI * min(1, t / 0.458)) +
        (push + heel) * ease((t - 0.263) / 0.489);
    this.pitch = toe * abs(forward);
    const recovery = this.recovery;
    const rear = 0.142 - 0.076 * lateral;
    const front = 0.118 - 0.058 * lateral;
    const trail = recovery * ((1 - t) * bell((1 - t) / front) - t * bell(t / rear));
    const reach = 0.434 - 0.024 * charge + 0.066 * lateral;
    const step = stance ? span * (reach - k) : span * (ease(t) + reach - 1) + trail;
    this.step = back ? -step : step;
    const swing = sin(PI * t);
    this.lift =
      swing *
      (0.052 + 0.149 * charge) *
      (0.913 + 0.364 * cos(PI * t)) *
      (1 - 0.282 * lateral) *
      limp;
  }
  // Integral of the rolling support height gives the translation needed
  // at the ankle to keep the sole still in world space.
  get shift() {
    const a = this.pitch;
    return a > 0 ? ANKLE * sin(a) + 0.049 * (1 - cos(a)) : 0.064 * sin(a) - 0.147 * (1 - cos(a));
  }
}
