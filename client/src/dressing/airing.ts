// Washing strung along the wall. Warp follows the vertical weft under gravity.
// The parallel folds fan out from each sprung clip into the heavier, wet hem.
import { type V, type Paint, tint, tau } from '../realism/forge';
import { type Construction, timber } from '../blueprints/surfaces';
import { iron, sides, brass } from '../realism/supply';
import { steel, weave } from '../realism/garments';
const { abs, sin, cos, max, min, PI, sqrt } = Math;
const nickel = steel(0x94918a);

const depth = 0.203,
  height = 1.31;
const yAt = (x: number) => height - 0.119 * (1 - 1.164 * x * x);
const stain = (k: number, u: number, v: number) =>
  0.913 + 0.041 * cos(4 * k + u * 12 + v * 4) + 0.043 * sin(u * 13 - v * 14 + k) + 0.072 * v;
function peg(f: Construction, x: number, c: Paint) {
  const y = yAt(x);
  if (!f.near) return f.block(c, [x, y + 0.013, depth], [0.023, 0.082, 0.037], 0.004);
  for (const s of sides) {
    f.tube(
      c,
      [
        [x, y - 0.038, depth + s * 0.012],
        [x, y + 0.017, depth + s * 0.014],
        [x, y + 0.057, depth + s * 0.021],
      ],
      [0.012, 0.011, 0.009],
      4,
    );
  }
  f.lathe(
    iron,
    [x, y + 0.014, depth],
    0,
    [
      [-0.014, 0.011],
      [0.014, 0.011],
    ],
    7,
  );
}
function towel(
  f: Construction,
  x: number,
  w: number,
  drop: number,
  color: number,
  border: number,
  k: number,
) {
  const front = (u: number, v: number, d = 0): V => {
    const a = u - 0.5,
      t = 1 - v,
      l = abs(a) * 2;
    const abscissa = x + a * w * (0.925 + 0.075 * t * t) + 0.048 * t * sin(k + v * 2);
    const fold =
      tau * (u * 3.46 + sin(v * 2.69 + k) * 0.17 + 0.22 * a * t + 0.084 * sin(u * tau * 2 - k) + k);
    const y =
      yAt(x + a * w) +
      0.014 -
      drop * t -
      0.042 * (1 - l * l) * v +
      0.023 * sin(12 * u + k) * t +
      0.026 * a * t * sin(8 * u + k);
    const z =
      depth +
      d +
      t *
        (0.024 + min(w * 0.061, 0.031) * cos(fold) + min(w * 0.014, 0.013) * cos(fold * 1.9 + k)) +
      0.016 * (1 - l * l) * sin(17 * u + k) * v;
    return [abscissa, y, z];
  };
  // A short return over the braided line, a woven border on the long drop.
  const hem = (u: number, v: number) =>
    v < 0.041 || (v > 0.13 && v < 0.162) || (v > 0.181 && v < 0.201);
  const n = f.near ? 32 : 10,
    m = f.near ? 24 : 6;
  for (const s of sides) {
    f.surface(
      (u, v) => weave(tint(hem(u, v) ? border : color, stain(k, u, v) * (s > 0 ? 1 : 0.83))),
      n,
      m,
      (u, v) => front(u, v, s * 0.003),
      { reverse: s < 0 },
    );
  }
  if (f.near) {
    for (const u of [0, 1])
      f.tube(
        weave(tint(color, 0.86)),
        Array.from({ length: m + 1 }, (_, i) => front(u, i / m, 0.003)),
        0.004,
        4,
      );
    f.tube(
      weave(border),
      Array.from({ length: n + 1 }, (_, i) => front(i / n, 0)),
      min(0.005, 0.008 * w),
      5,
    );
    f.surface(
      weave(color),
      n,
      3,
      (u, v) => {
        const p = front(u, 1);
        return [p[0], p[1] - 0.123 * (1 - v), p[2] - 0.04 * sin((1 - v) * PI * 0.59) - 0.003];
      },
      { reverse: true },
    );
  }
  for (const s of sides) peg(f, x + s * w * 0.368, k > 1.5 ? timber(0xb79767) : steel(0x6b746b));
}
export function shirt(
  f: Construction,
  x: number,
  c: number,
  k: number,
  wireHeight = yAt(x),
  depth = 0.203,
  tucked = false,
) {
  const y = wireHeight - 0.174;
  const rod = steel(0x767676);
  f.cord(
    rod,
    [
      [x, y + 0.021, depth],
      [x - 0.007, y + 0.105, depth],
      [x + 0.036, y + 0.151, depth],
      [x + 0.011, y + 0.189, depth],
      [x - 0.024, y + 0.166, depth],
      [x - 0.021, y + 0.146, depth],
    ],
    0.005,
  );
  f.tube(
    timber(0x825f3f),
    [
      [x - 0.255, y - 0.08, depth],
      [x - 0.163, y - 0.007, depth],
      [x, y + 0.05, depth],
      [x + 0.161, y - 0.009, depth],
      [x + 0.248, y - 0.085, depth],
    ],
    0.014,
    7,
  );
  f.tube(
    rod,
    [
      [x - 0.246, y - 0.082, depth],
      [x + 0.241, y - 0.085, depth],
    ],
    0.005,
    7,
  );
  const n = f.near ? 36 : 12,
    m = f.near ? 23 : 6;
  const field =
    (s: number) =>
    (u: number, v: number): V => {
      const a = 2 * u - 1,
        r = abs(a),
        t = 1 - v;
      const collar = max(0, 1 - r * r * 11.6);
      const phase = tau * (u * 3.63 + 0.138 * sin(v * 3.51 + k) + 0.186 * t * a + k);
      const xx =
        x + a * (0.242 + 0.017 * v + 0.023 * cos(v * PI * 1.67)) + 0.027 * t * sin(4 * v + k);
      const yy =
        y -
        t * 0.819 +
        v * (0.022 - 0.127 * r * r - collar * (s < 0 ? 0.016 : 0.103)) +
        0.031 * t * sin(k + u * 7.23);
      const zz =
        (0.058 +
          0.017 * v +
          0.021 * sin(phase) +
          0.012 * sin(phase * 2.147 + k) +
          0.009 * sin(13 * v + u * 11)) *
        sqrt(1 - r * r);
      return [xx, yy, depth + t * 0.048 + 0.013 * sin(phase) + s * zz];
    };
  for (const s of sides) {
    const fn = field(s);
    f.surface((u, v) => weave(tint(c, stain(k, u, v) * (v < 0.051 ? 0.69 : 1))), n, m, fn, {
      reverse: s < 0,
    });
    const trim = weave(tint(c, 0.76));
    const edge = (v: number) => Array.from({ length: n + 1 }, (_, j) => fn(j / n, v));
    f.tube(trim, edge(1), 0.009, 5);
    if (f.near) f.tube(trim, edge(0), 0.006, 4);
    // Dolman sleeves. The underarm tucks into the side seam.
    const sleeve = (u: number, v: number): V => {
      const a = u * tau,
        t = 1 - v,
        r = 0.112 - 0.021 * t;
      const q = cos(a) * r * (1 + 0.09 * sin(4 * a + k));
      return [
        x +
          s *
            (tucked
              ? 0.181 + 0.054 * t + (0.72 + 0.06 * t) * q
              : 0.166 + 0.19 * t + (0.57 + 0.26 * t) * q),
        y - 0.122 - (tucked ? 0.312 : 0.227) * t + (tucked ? 0.156 : 0.54) * q,
        depth + 0.019 * t + (0.24 + 0.36 * t) * r * sin(a) + 0.012 * t * cos(t * 5 + a + k),
      ];
    };
    f.surface(
      (u, v) => weave(tint(c, (v < 0.072 ? 0.75 : 1) * stain(k, u, v))),
      f.near ? 16 : 8,
      f.near ? 11 : 3,
      sleeve,
      { loop: true, reverse: s > 0 },
    );
    f.surface(weave(tint(c, 0.31)), f.near ? 16 : 8, 2, (u, v) => sleeve(u, 0.31 * v), {
      loop: true,
      reverse: s < 0,
    });
  }
}
export function dryingLine(f: Construction, deliveries: boolean) {
  for (const s of sides) {
    const x = s * 0.928;
    f.block(iron, [x, height - 0.039, 0.016], [0.077, 0.188, 0.032], 0.005);
    f.tube(
      nickel,
      [
        [x, height, 0.023],
        [x, height, depth + 0.031],
      ],
      0.014,
      7,
    );
    f.tube(
      iron,
      [
        [x, height - 0.099, 0.026],
        [x, height, depth - 0.029],
      ],
      0.009,
      6,
    );
    if (f.near) for (const v of [-0.103, 0.028]) f.pin(brass, x, height + v, 0.034, 0.01);
  }
  f.tube(
    weave(0x887660),
    Array.from({ length: 17 }, (_, i): V => {
      const x = 0.928 * (i / 8 - 1);
      return [x, yAt(x), depth];
    }),
    0.007,
    6,
  );
  if (deliveries) {
    towel(f, -0.488, 0.791, 1.07, 0x86827c, 0x536264, 2.2);
    towel(f, 0.176, 0.39, 0.674, 0xb79e61, 0x6f4031, 0.51);
    towel(f, 0.649, 0.446, 0.899, 0x835048, 0x464347, 1.82);
  } else {
    shirt(f, -0.486, 0xb1ad98, 0.457);
    towel(f, 0.275, 0.468, 0.961, 0x475960, 0xb9ad92, 1.121);
    towel(f, 0.668, 0.264, 0.484, 0x906453, 0x802c24, 0.079);
  }
}
