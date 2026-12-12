// Bind a wrapping nail, half-moon and flexion folds to each posed finger.
// The two components of the radial direction survive interpolation across
// the seam. Axial distance is piecewise arc length, measured from the tip
// with the last joint at a fixed station on every digit.
import {
  M,
  Forge,
  clamp,
  cross,
  dot,
  ease,
  mad,
  sub,
  tau,
  unit,
  type Paint,
  type V,
} from './forge';

const { cos, sin, exp } = Math;
const bell = (x: number) => exp(-x * x);

export function fingertip(
  f: Forge,
  line: V[],
  start: number,
  steps: number,
  r: number,
  thumb: boolean,
  s: number,
  support: boolean,
) {
  const last = line.length - 1;
  const joint = last - steps;
  const u = unit(sub(line[last], line[joint]));
  const back: V = support ? [0.43 * s, 1, -0.29] : [-s * 0.779, 0.437, -0.95];
  let up = thumb ? unit(mad(back, u, -dot(back, u))) : unit(cross(u, [1, 0, 0]));
  const frames: { axis: V; face: V; across: V; arc: number }[] = [];
  let arc = 0;
  for (let i = last; i >= start; --i) {
    if (i < last) arc += Math.hypot(...sub(line[i], line[i + 1])) / r;
    const axis = unit(sub(line[Math.min(last, i + 1)], line[i - 1]));
    up = unit(mad(up, axis, -dot(up, axis)));
    frames[i] = { axis, face: up, across: cross(axis, up), arc };
  }
  const segments = 22,
    end = last - start;
  const at = (j: number) => j + start;
  const coords = (u: number, _v: number, _i: number, j: number): Paint => {
    const l = frames[at(j)].arc,
      pivot = frames[joint].arc;
    const t = l < pivot ? l / pivot : 1 + (l - pivot) / (arc - pivot);
    const pack = (x: number) => Math.round(255 * clamp(x));
    return [
      (pack(0.5 + 0.5 * cos(u * tau)) << 16) | (pack(0.5 + 0.5 * sin(u * tau)) << 8) | pack(t / 2),
      M.digit,
    ];
  };
  const base = f.surface(
    coords,
    segments,
    end,
    (u, _v, _i, j) => {
      const i = at(j);
      const { face, across, arc: l } = frames[i];
      const d = l - frames[joint].arc;
      const x = sin(tau * u),
        z = cos(tau * u);
      // Broad fingertip, flatter dorsal plane, pinched sides under the
      // joint and a full pad. Round off in anatomical units, independent
      // of the spacing of the last two knots.
      const tip = Math.sqrt(1 - (0.997 * clamp(1 - l / 0.819)) ** 2);
      const cap = bell((l - 0.86) / 0.728);
      const bone = bell(d / 0.47);
      const track = ease((d - 0.46) * 0.59);
      const breadth = 0.826 + 0.082 * cap + 0.145 * bone + 0.13 * track;
      const inset = 0.168 * cap * ease(z * 2);
      const depth = 0.754 + 0.14 * bone + 0.145 * track + 0.085 * cap;
      const pad = 0.087 * cap + 0.047 * track;
      const a = r * tip * x * (breadth + s * 0.028 * x + 0.03 * z);
      const b = r * tip * (z * depth * (1 + inset * (1 - z * z)) - pad + 0.036 * bone * x);
      return mad(mad(line[i], face, b), across, a);
    },
    { loop: true },
  );
  const p = base + end * segments;
  f.face(
    coords(0, 1, 0, end),
    Array.from({ length: segments }, (_, i) => f.get(p + i)),
    frames[last].axis,
  );
}
