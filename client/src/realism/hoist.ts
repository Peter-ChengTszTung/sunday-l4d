// A shared curve for the Brute's body and the chunk of road it lifts.
// Coordinates are in actor-local metres. Follow the event clock even if
// the horde is skipping bone updates for an offscreen actor.
import { ease } from './forge';
const { min, max, sin } = Math;
// phase, hips Y/Z, bend, paired wrist Y/Z, finger rotation, slab tilt (deg)
// First grip, transfer from legs into shoulders, pass outside the face,
// catch overhead, load back, cast and follow through.
const keys = [
  [0, 0.694, 0, 0.262, 0.645, -0.264, 0.876, 0],
  [0.125, 0.54, 0.092, 0.633, 0.455, -0.399, 0.344, 0],
  [0.192, 0.496, 0.161, 0.719, 0.342, -0.382, 0.21, 0],
  [0.266, 0.496, 0.157, 0.72, 0.344, -0.388, 0.25, 0],
  [0.379, 0.584, 0.093, 0.66, 0.651, -0.603, 1.1, 37],
  [0.488, 0.682, 0.046, 0.296, 1.117, -0.567, 1.55, 64],
  [0.592, 0.709, 0.023, -0.073, 1.477, -0.307, 2.294, 39],
  [0.689, 0.704, 0.014, -0.217, 1.606, -0.027, 2.84, 14],
  [0.821, 0.673, 0.047, -0.292, 1.554, 0.191, 3.25, -17],
  [0.89, 0.69, 0.03, -0.23, 1.602, 0.103, 3, -8],
  [0.955, 0.712, 0.017, -0.013, 1.578, -0.229, 2.79, 18],
  [1, 0.694, -0.02, 0.207, 1.408, -0.48, 2.18, 47],
  [1.108, 0.611, 0.081, 0.527, 0.759, -0.651, 1.31, 95],
  [1.27, 0.68, 0, 0.363, 0.634, -0.395, 0.704, 105],
];
const slopes = keys.map((row, i) =>
  row.map((value, j) => {
    const a = keys[i - 1],
      b = keys[i + 1];
    if (!a || !b) return 0;
    const l = (value - a[j]) / (row[0] - a[0]),
      r = (b[j] - value) / (b[0] - row[0]);
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
  }),
);
function hermite(i: number, phase: number, j: number) {
  const a = keys[i],
    b = keys[i + 1],
    dt = b[0] - a[0],
    t = (phase - a[0]) / dt;
  const turn = t * t * (3 - 2 * t);
  return (
    a[j] + turn * (b[j] - a[j]) + t * (1 - t) * dt * ((1 - t) * slopes[i][j] - t * slopes[i + 1][j])
  );
}
export class Hoist {
  duration = 0;
  private age = 0;
  private released = false;
  weight = 0;
  time = 0;
  hips = 0;
  offset = 0;
  bend = 0;
  y = 0;
  z = 0;
  pitch = 0;
  tilt = 0;
  side = 0;
  under = 0;
  tremor = 0;
  reset() {
    this.duration = this.age = this.weight = this.time = 0;
    this.released = false;
  }
  begin(seconds: number) {
    this.reset();
    this.duration = max(0.2, seconds);
    this.sample(0);
  }
  release() {
    if (!this.duration) return;
    this.released = true;
    this.age = max(this.duration, this.age);
  }
  update(dt: number) {
    if (!this.duration) return;
    this.age += dt;
    if (!this.released) this.age = min(this.age, this.duration);
    if (this.age > this.duration * 1.27) this.reset();
    else this.sample(this.age / this.duration);
  }
  private sample(t: number) {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    this.time = t;
    this.weight = ease(t / 0.103) * (1 - ease((t - 1.082) / 0.188));
    this.hips = hermite(i, t, 1);
    this.offset = hermite(i, t, 2);
    this.bend = hermite(i, t, 3);
    this.y = hermite(i, t, 4);
    this.z = hermite(i, t, 5);
    this.pitch = hermite(i, t, 6);
    this.tilt = hermite(i, t, 7);
    // At the floor the fingertips curl over the edge from above.
    // As the road breaks free it rolls back into the palms.
    this.under = 0.159 * (1 - ease((t - 0.248) / 0.181));
    this.side = 0.223 + 0.018 * ease((t - 0.247) / 0.156) - 0.036 * ease((t - 0.554) / 0.101);
    this.tremor = sin(49.1 * this.age) * 0.008 * ease((t - 0.295) / 0.2);
  }
}
