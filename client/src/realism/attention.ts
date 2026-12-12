import type { Pose } from '../chibi';
import { clamp, ease } from './forge';

const { abs, min, max, sqrt, sin, exp, atan2, cos } = Math;
export interface FacePoint {
  id: number;
  x: number;
  y: number;
  z: number;
}

/** A view-space fixation, never a turn of the player transform. The eyes
 * land first. The head catches up and the eyes counter-rotate to maintain
 * contact. Nearby faces briefly draw attention between active tasks. */
export class Attention {
  speech = 0;
  fire = 0;
  wounded = 0;
  jaw = 0;
  brow = 0;
  squint = 0;
  yaw = 0;
  pitch = 0;
  roll = 0;
  x = 0;
  y = 0;
  pupil = 0.002;
  private feeling = 0;
  private syllable = 0;
  private startled = 0;
  private tired = 0;
  private fixation = 0;
  private targetX = 0;
  private targetY = 0;
  private rank = 0;
  private previous = -1;
  private chosen = -1;
  private duration = 0;
  private bearing = 0;

  reset() {
    this.speech = this.fire = this.wounded = this.jaw = this.brow = this.squint = 0;
    this.yaw = this.pitch = this.roll = this.x = this.y = 0;
    this.pupil = 0.002;
    this.feeling = this.syllable = this.startled = this.tired = this.fixation = 0;
    this.targetX = this.targetY = this.rank = this.duration = 0;
    this.previous = this.chosen = -1;
    this.bearing = 0;
  }

  begin() {
    this.previous = this.chosen;
    this.chosen = -1;
    this.rank = 0;
  }
  /** Only partners in the forward field, and only when unobstructed.
   * Hysteresis keeps two people crossing from swapping every frame. */
  partner(
    origin: FacePoint,
    height: number,
    heading: number,
    point: FacePoint,
    targetHeight: number,
    priority: number,
    sight: {
      clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
    } | null,
  ) {
    if (point.id === origin.id) return;
    const x = origin.x - point.x,
      z = origin.z - point.z;
    const d2 = x * x + z * z;
    const maxD = priority > 0 ? 5.62 : 2.48;
    if (d2 > maxD * maxD || d2 < 0.091) return;
    const y = point.y + targetHeight - (origin.y + height);
    if (abs(y) > 1.87) return;
    const d = sqrt(d2);
    const s = sin(heading),
      c = cos(heading);
    const front = x * s + z * c;
    if (front < (0.524 - priority * 0.091) * d) return;
    const rank = priority * 2.9 + (1 - d / maxD) + (this.previous === point.id ? 0.26 : 0);
    if (rank <= this.rank) return;
    if (
      sight &&
      !sight.clear(origin.x, origin.y + height, origin.z, point.x, point.y + targetHeight, point.z)
    )
      return;
    this.chosen = point.id;
    this.rank = rank;
    this.targetX = atan2(x * c - z * s, front);
    this.targetY = atan2(y, d);
  }

  advance(
    pose: Pose,
    t: number,
    dt: number,
    energy: number,
    ill: boolean,
    hit: number,
    effort: number,
    reload: number,
    braced: boolean,
  ) {
    const pulse = 1 - exp(-29 * dt);
    const fast = 1 - exp(-16 * dt);
    this.syllable += (this.speech - this.syllable) * pulse;
    this.feeling = max(this.syllable, this.feeling * exp(-3.87 * dt));
    this.startled = max(hit, 0.614 * this.fire, this.startled * exp(-5.2 * dt));
    this.tired += (energy - this.tired) * (1 - exp(-dt * (energy > this.tired ? 2.17 : 0.521)));
    const tense = max(
      this.startled,
      effort,
      braced ? 0.74 : 0,
      this.wounded * 0.72,
      pose === 'rooted' ? 0.789 : 0,
    );
    const active = pose === 'aim' || pose === 'run' || pose === 'ride' || pose === 'idle' || braced;
    const fixed = braced || this.rank > 2;
    if (this.previous !== this.chosen || abs(this.targetX - this.bearing) > 0.39) {
      this.duration = 0;
      this.bearing = this.targetX;
    } else this.duration += dt;
    // A quick check for the ordinary case, long enough to read a reply
    // or to follow the teammate walking over to help when incapacitated.
    const window = fixed
      ? 1
      : 1 -
        ease((this.duration - 0.473) / 0.317) +
        ease((sin(t * 1.43) + 0.16 * cos(t * 2.39) - 0.84) * 6) *
          ease((this.duration - 2.33) / 0.817);
    const engaged =
      active && this.chosen >= 0
        ? window * (1 - ease(this.startled * 2.39)) * (1 - 0.81 * energy)
        : 0;
    this.fixation += (engaged - this.fixation) * fast;
    // Sparse ballistic saccades with separate dwells instead of an
    // eyeball continuously swinging like a pendulum.
    const cycle = t * 1.39 + 0.236 * sin(t * 2.37);
    const i = Math.floor(cycle);
    const ramp = ease((cycle - i) * 14);
    const jitter = sin(21.32 * i) * (1 - ramp) + sin(21.32 * (i + 1)) * ramp;
    const searching = pose === 'idle' || pose === 'shuffle';
    const scan = ill
      ? 0.041
      : (searching ? 0.139 : 0.043) * (1 - 0.81 * this.fixation) * (1 - tense);
    const task =
      pose === 'reload'
        ? sin(Math.PI * clamp(reload))
        : pose === 'heal'
          ? 0.887
          : pose === 'revive'
            ? 0.619
            : 0;
    const signal = this.fixation * this.targetX;
    const lift = this.fixation * this.targetY;
    const look = signal * 0.683 + scan * jitter - 0.061 * task;
    this.yaw += (look - this.yaw) * (1 - exp(-8.73 * dt));
    const nod = (0.028 * sin(9.1 * t) + 0.043 * this.feeling - 0.09 * this.syllable) * this.feeling;
    this.pitch +=
      (lift * 0.596 + 0.021 * scan * sin(i * 1.316) - 0.159 * task + nod - this.pitch) *
      (1 - exp(-11.7 * dt));
    this.roll += (-0.082 * signal - 0.043 * this.feeling + 0.027 * task - this.roll) * fast;
    this.brow +=
      (0.0021 * this.syllable +
        0.00176 * this.feeling +
        0.001 * abs(signal) -
        0.00363 * tense -
        0.0013 * task -
        0.00056 * this.wounded -
        this.brow) *
      fast;
    this.squint +=
      (clamp(
        0.59 * this.startled +
          0.105 * task +
          0.13 * tense -
          0.18 * this.feeling +
          (pose === 'scope' ? 0.247 : 0),
        -0.126,
        0.87,
      ) -
        this.squint) *
      pulse;
    const breath = 1 + sin(t * (ill ? 3.74 : 2.09) + this.tired * 0.82);
    const gasp = ill
      ? 0.032 * breath + 0.101 * effort + 0.033 * this.startled
      : 0.002 +
        0.004 * breath +
        (0.013 + 0.014 * breath) * this.tired +
        0.103 * this.syllable +
        0.035 * tense +
        0.02 * this.wounded;
    this.jaw += (min(0.192, gasp) - this.jaw) * pulse;
    this.pupil +=
      ((ill ? 0.00162 : 0.00236 + 0.00053 * tense + 0.00012 * this.tired) - this.pupil) *
      (1 - exp(-2.07 * dt));
    this.x = signal + scan * jitter - 0.113 * task;
    this.y = lift - 0.327 * task + 0.031 * jitter;
  }
  /** Residual rotation in the head frame after nod, roll and body sway.
   * Positive yaw turns the face toward minus X. Displacements in metres. */
  horizontal(headYaw: number) {
    return -0.0121 * clamp(this.x - headYaw, -0.367, 0.367);
  }
  vertical(aim: number, headPitch: number) {
    return 0.0117 * clamp(aim + this.y - headPitch, -0.219, 0.221);
  }
}
