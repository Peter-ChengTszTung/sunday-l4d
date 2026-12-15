// Storm wrack at the high-water line. The crest and the trapped ribbons
// share one height field. Only used on exposed natural floor cells.
import { hash2, F } from '../../../shared/level';
import { M, tint, mixPaint, type Paint, type V } from '../realism/forge';
import { sampler } from '../realism/profile';
import { ornament, type Construction } from './surfaces';
const { sin, cos, PI, max, min, exp, sqrt, abs } = Math;
const tau = 2 * PI;
function berm(f: Construction, k: number) {
  const r = sampler(63 + k * 311);
  const depth = k === 0 ? 0.108 : 0.069;
  const warp = (x: number) => 0.073 * sin(6 * x + k * 2.15) + 0.044 * cos(x * 13.7 + k);
  const relief = (x: number, z: number) => {
    const t = z - warp(x);
    const a = 0.638 * exp(-13.1 * t * t) + 0.385 * exp(-86.2 * (t - 0.091) ** 2);
    const lip = 0.95 + 0.103 * sin(x * 8.53 + k) + 0.071 * cos(z * 13.6 + x * 14.4);
    return max(0, depth * a * lip * min(1, 1.84 * (1.0 - (x / 1.06) ** 2)) - 0.0022);
  };
  const project = (u: number, v: number): V => {
    const x = (u - 0.5) * 2.174;
    const z = (0.5 - v) * 1.433;
    const y = relief(x, z);
    return [x, y, z];
  };
  const n = f.near ? 25 : 13;
  f.surface(
    (u, v) => {
      const [x, h, z] = project(u, v);
      const cut = exp(-48 * (z - warp(x)) ** 2);
      const base = mixPaint(0x968263, 0xd4c499, min(1, 0.181 + (0.57 * h) / depth + 0.21 * abs(x)));
      return [tint(base, 0.936 - 0.16 * cut + 0.064 * cos(x * 18.1 + z * 8)), F.DIRT];
    },
    n,
    f.near ? 18 : 8,
    project,
  );
  const count = k === 0 ? 23 : 41;
  for (let j = 0; j < count; j++) {
    const s = sin(2.41 * j);
    const x = (r() - 0.5) * 1.63;
    const z = warp(x) + 0.155 * s + 0.05 * r();
    const width = 0.008 + 0.019 * r();
    const length = 0.096 + 0.14 * r();
    const twist = r() * 2 * PI;
    const color = mixPaint(0x4c4620, 0x7b3915, r());
    if (!f.near && j % 3) continue;
    const strip = (u: number, t: number): V => {
      const a = 7.9 * t + twist;
      const e = sin(PI * t);
      const dx = (u - 0.5) * width * (0.177 + 1.64 * e) * (0.83 + 0.24 * sin(22 * t + j));
      const px = x + (t - 0.5) * length + 0.026 * cos(a * 1.38);
      const pz = z + 0.061 * sin(a) + dx * cos(a * 1.65);
      return [px, relief(px, pz) + 0.016 + 0.014 * e * sin(a) + dx * sin(a * 1.65), pz];
    };
    const tones = (u: number, t: number): Paint => [
      tint(color, 0.63 + 0.27 * sin(t * 10 + twist) + 0.26 * u),
      M.leaf,
    ];
    f.surface(tones, f.near ? 2 : 1, f.near ? 11 : 5, strip);
    f.surface(tones, f.near ? 2 : 1, f.near ? 11 : 5, strip, { reverse: true });
  }
  for (let i = 0; i < (f.near ? 54 : 12); i++) {
    const x = (r() - 0.5) * 1.739;
    const z = warp(x) - 0.041 + 0.185 * cos(i * 1.7);
    const w = 0.011 + 0.058 * (1 - sqrt(r()));
    const c = [0x534934, 0xa89073, 0x88764f, 0xc6b591, 0x5e5d59][i % 5];
    const h = w * (0.393 + 0.336 * r());
    f.oval(
      [c, M.stone],
      [x, relief(x, z) + 0.32 * h, z],
      [w, h, w * 0.763],
      f.near ? 8 : 5,
      f.near ? 4 : 3,
    );
  }
  if (k === 0) {
    for (let i = 0; i < 4; i++) {
      const p: V[] = [];
      for (let j = 0; j < 6; j++) {
        const x = -0.448 + i * 0.251 + j * 0.059;
        const z = warp(x) + 0.107 * cos(i * 3.18) - 0.144 + 0.012 * sin(j * 3.44);
        p.push([x, relief(x, z) + 0.017 + 0.006 * sin(i + j), z]);
      }
      f.tube([0x8a7550, M.bark], p, [0.012, 0.022, 0.019, 0.023, 0.018, 0.008], f.near ? 8 : 4);
    }
  }
  f.orient();
}
export const backshore = [0, 1].map((k) =>
  ornament('high-water-' + k, 2.21, 0.212, 1.48, 9, (f) => berm(f, k)),
);

// The dry ridge forms around the rocks. Wave-carried material collects
// below it in arcs a few metres inland, thinning out toward the surf.
export function margin(x: number, z: number, floorAt: (x: number, z: number) => number) {
  let dry = 10,
    wet = 10;
  for (const [a, b] of directions) {
    for (let i = 1; i < 7; i++) {
      const f = floorAt(x + a * i, z + b * i);
      if (f === F.DIRT) continue;
      if (f === F.WATER) wet = min(wet, i);
      else if (f === F.NONE) dry = min(dry, i);
      break;
    }
  }
  const patch =
    0.45 * sin(0.441 * x - 0.243 * z) +
    0.27 * sin(0.191 * z + 0.846 * x) +
    0.19 * cos(x * 0.79 + z * 0.84);
  const bank = patch + 0.56 * hash2(x * 3 + 41, z * 11 + 97);
  const salt = wet < dry;
  const grass =
    !salt && ((dry < 6 && bank > 0.211 * dry - 0.434) || (dry <= 1 && bank > -0.42) || bank > 1.13);
  const wrack =
    wet > 1 &&
    wet < 5 &&
    abs(wet - 3.17 - 1.681 * patch) < 0.71 &&
    hash2(x * 7, z * 5 + 19) > 0.092;
  return { wet, dry, grass, wrack, bank };
}
const directions = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
