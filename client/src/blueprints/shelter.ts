// Emergency shelter stock. A modular sheet joins adjacent supply stations,
// with the original interaction points retained in its flat central strip.
import { type V, type Paint, tint, tau, ease } from '../realism/forge';
import { Supply, ink, brass, iron, plastic, paper, sides } from '../realism/supply';
import { canvas } from '../realism/garments';
import { timber, glow, spec, form } from './surfaces';
import { pitch, nickel, carton, documentPile } from './joinery';
import { drink, bedroll, sack } from './sundries';
import { oxide } from '../realism/workshop';
const { abs, sin, cos, min, max, PI, pow } = Math;
const print = paper(0xb0ac95),
  seal = paper(0xae452d);
export const matRise = 0.016;
export function tarpaulin(n: number, aid: boolean) {
  const len = n * 2 - 0.366,
    d = 1.083;
  return spec(
    'groundcloth-' + (aid ? 'aid-' : 'field-') + n,
    [],
    {},
    9 + n,
    form('fold', [0, 0.037, 0], [len + 0.062, 0.074, d + 0.061], (f) => {
      const k = n * (aid ? 1 : -1);
      const color = aid ? 0x7b8272 : 0x465554;
      const seam = aid ? 0x8d482f : 0x948364;
      const w = f.near ? 36 * n : 8 * n;
      const h = f.near ? 21 : 8;
      function surface(u: number, v: number, offset = 0): V {
        const x = len * (u - 0.5),
          z = d * (0.5 - v);
        const a = abs(x) - len * 0.5 + 0.294,
          b = abs(z) - d * 0.5 + 0.234;
        const edge = ease(max(a / 0.294, b / 0.234));
        const ripples =
          0.36 * cos(16 * x + sin(z * 13 + k)) +
          0.38 * cos(27 * x + 22 * z + k) +
          0.24 * sin(x * 7.46 + 23 * z + sin(x * 9));
        const main = 0.36 + 0.67 * ripples * abs(ripples) + 0.21 * sin(k + x * 7 + z * 6);
        const y = matRise + edge * max(-0.006, 0.035 * main);
        return [
          x + edge * 0.027 * sin(7 * z + 1.5 * k + x * 4),
          y + offset,
          z + edge * (0.013 * sin(10 * x + k) + 0.017 * cos(4 * x)),
        ];
      }
      const colorAt = (u: number, v: number, i: number, j: number): Paint => {
        const r = min(u * len, (1 - u) * len, v * d, (1 - v) * d);
        const edge = ease(1 - r / 0.21);
        const fold = pow(max(0, sin(len * PI * (u - 0.5) + PI * 0.5)), 137);
        return canvas(
          tint(
            r < 0.032 ? seam : color,
            0.974 +
              0.069 * sin(45 * v + k + u * 56) +
              0.047 * sin(u * len * 27 - 13 * v) -
              0.18 * fold -
              0.033 * edge,
          ),
        );
      };
      f.surface(colorAt, w, h, (u, v) => surface(u, v));
      // A returned skirt avoids glowing gaps around curled edges.
      for (const s of [0, 1]) {
        for (const along of [true, false]) {
          const at = (u: number) => (along ? surface(u, s) : surface(s, u));
          const steps = along ? w : h;
          f.surface(
            canvas(tint(color, 0.715)),
            steps,
            1,
            (u, v) => {
              const [x, y, z] = at(u);
              return [x, y * v, z];
            },
            { reverse: along ? s === 1 : s === 0 },
          );
          if (f.near)
            f.tube(
              canvas(tint(color, 0.811)),
              Array.from({ length: steps + 1 }, (_, i) => at(i / steps)),
              0.0047,
              4,
              false,
            );
        }
      }
      if (f.near) {
        for (const s of [0, 1]) {
          for (let i = 0; i <= n * 2; i++) {
            const [x, y, z] = surface(
              0.061 / len + (i * (1 - 0.122 / len)) / (n * 2),
              0.052 + 0.896 * s,
              0.006,
            );
            f.lathe(
              brass,
              [x, y, z],
              1,
              [
                [0, 0.019],
                [0.004, 0.019],
                [0.005, 0.012],
                [0, 0.012],
              ],
              9,
              false,
              true,
            );
            f.lathe(
              ink,
              [x, y, z],
              1,
              [
                [-0.002, 0.012],
                [0.002, 0.012],
              ],
              8,
            );
          }
        }
        for (const s of sides) {
          const x = s * (len * 0.5 - 0.218);
          f.stamp(canvas(tint(color, 0.83)), x, 0.021, 0, 0.149, 0.288, true);
          if (aid) f.cross(print, x, 0.022, 0, 0.119, true);
          else
            for (let j = 0; j < 4; j++)
              f.stamp(j < 3 ? print : seal, x, 0.022, 0.093 - 0.063 * j, 0.097, 0.029, true);
        }
      }
    }),
  );
}

/** Wooden skids and tightly strapped cases on a wall strip. */
export function skid(f: Supply, w: number, d: number, h = 0.109) {
  const a = h * 0.155,
    b = h - 2 * a;
  for (const i of [-1, 0, 1]) {
    f.block(
      timber(i === 0 ? 0x75583f : 0x674632),
      [w * 0.404 * i, a * 0.5, 0],
      [w * 0.171, a, d],
      0.004,
    );
    for (const s of [-1, 1])
      f.block(
        timber(0x785034),
        [w * 0.404 * i, a + b * 0.5, d * 0.331 * s],
        [w * 0.17, b, d * 0.264],
        0.008,
      );
  }
  const n = Math.round(w / 0.162);
  const gap = w / n;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) * 0.5) * gap;
    f.block(
      timber(tint(0x966e49, 0.917 + 0.119 * sin(i * 7))),
      [x, h - a * 0.5, 0],
      [gap - 0.013, a, d],
      0.003,
    );
    if (f.near) for (const s of sides) f.pin(pitch, x, h, d * 0.334 * s, 0.006, 1);
  }
}

export function lamp(f: Supply, x: number, y: number, z: number) {
  const c = oxide(0x5c665d);
  const p: V = [x, y, z];
  const n = f.near ? 16 : 8;
  f.lathe(
    c,
    p,
    1,
    [
      [0, 0.084],
      [0.022, 0.089],
      [0.067, 0.082],
      [0.085, 0.065],
    ],
    n,
  );
  f.lathe(
    glow(0xffca82),
    p,
    1,
    [
      [0.083, 0.067],
      [0.099, 0.071],
      [0.231, 0.068],
      [0.251, 0.06],
    ],
    n,
  );
  f.lathe(
    c,
    p,
    1,
    [
      [0.248, 0.078],
      [0.26, 0.084],
      [0.313, 0.038],
      [0.334, 0.038],
    ],
    n,
  );
  for (let j = 0; j < 5; j++) {
    const a = (tau * j) / 5;
    const b = x + sin(a) * 0.073,
      d = z + cos(a) * 0.073;
    f.tube(
      pitch,
      [
        [b, y + 0.076, d],
        [b, y + 0.259, d],
      ],
      0.004,
      6,
    );
  }
  if (f.near) {
    for (const h of [0.102, 0.216])
      f.lathe(
        pitch,
        p,
        1,
        [
          [h, 0.073],
          [h + 0.004, 0.073],
          [h + 0.004, 0.069],
          [h, 0.069],
        ],
        n,
        false,
        true,
      );
    f.cord(
      nickel,
      [
        [x - 0.049, y + 0.278, z],
        [x - 0.08, y + 0.354, z],
        [x - 0.033, y + 0.411, z],
        [x + 0.041, y + 0.405, z],
        [x + 0.074, y + 0.352, z],
        [x + 0.045, y + 0.274, z],
      ],
      0.004,
    );
  }
}
export const bundles = ['clinic', 'stores', 'camp', 'lamp', 'surplus', 'return'] as const;
export type Bundle = (typeof bundles)[number];
export function stores(k: Bundle) {
  return spec(
    'stores-' + k,
    [],
    {},
    8.5,
    form('stores', [0, 0.52, 0], [1.72, 1.04, 0.48], (f) => {
      if (k === 'camp') {
        bedroll(f, [-0.095, 0, 0], -0.026, 0x82704e, 0.197, 0.86);
        bedroll(f, [0.498, 0, 0.061], 0.127, 0x53503e, 0.132, 0.297);
        drink(f, [-0.657, 0, 0.084], 0.164, 0x365265, 'glass');
        drink(f, [-0.708, 0, -0.056], -0.864, 0x7b3d28, 'tin');
        drink(f, [0.691, 0, -0.036], 0.57, 0x7b3d28, 'meal', 0.297, true);
        return;
      }
      if (k === 'return') {
        sack(f, [0.034, 0, 0], [0.517, 0.671, 0.385], 0x313536, 2.81);
        sack(f, [-0.422, 0, 0.041], [0.421, 0.412, 0.312], 0x545245, 0.27);
        carton(f, [0.481, 0, 0.033], 0.179, [0.378, 0.211, 0.231], 0x9e7b56, true);
        drink(f, [-0.701, 0, 0.062], 0.093, 0x933c28, 'tin', 0.56, true);
        return;
      }
      if (k === 'lamp') {
        const q = new Supply(f.near);
        q.case(0.692, 0.283, 0.399, 0x474933, 0xa6894f, 'RELIEF');
        f.put(q.g, [0, 0, 0], -0.045);
        lamp(f, 0.181, 0.283, 0);
        documentPile(f, [-0.102, 0.283, -0.023], -0.304, 0.026, 1);
        drink(f, [-0.469, 0, 0.073], 0.152, 0x335966, 'water');
        drink(f, [-0.589, 0, 0.007], -0.391, 0x335966, 'water');
        bedroll(f, [0.551, 0, 0.007], 0.137, 0x52625c, 0.138, 0.38);
        return;
      }
      skid(f, 1.463, 0.397);
      if (k === 'surplus') {
        for (let i = 0; i < 3; i++) {
          const x = (i - 1) * 0.442,
            h = i === 1 ? 0.231 : 0.384;
          carton(
            f,
            [x, 0.109, 0],
            i === 0 ? 0.015 : 0,
            [0.426, h, 0.372],
            tint(0x92744a, 1 + 0.072 * i),
          );
          if (i === 0) carton(f, [x, 0.109 + h, 0], -0.046, [0.34, 0.189, 0.279], 0x81613d);
          if (i === 1) bedroll(f, [x, 0.109 + h, 0], 0.071, 0x55594e, 0.143, 0.404);
          if (i === 2)
            for (const s of sides)
              drink(
                f,
                [x + s * 0.081, 0.109 + h, 0.019],
                -0.298 * s,
                s < 0 ? 0x51767b : 0x855138,
                'meal',
              );
        }
        return;
      }
      if (k === 'clinic') {
        const c = plastic(0xa69f90),
          rim = plastic(0x6e8278);
        for (let i = 0; i < 2; i++) {
          const x = -0.291 - i * 0.031,
            y = 0.109 + i * 0.346;
          f.block(c, [x, y + 0.158, 0], [0.711, 0.316, 0.333], 0.023);
          for (const s of sides)
            f.block(rim, [x + 0.308 * s, y + 0.153, 0.163], [0.02, 0.276, 0.025], 0.005);
          f.block(rim, [x, y + 0.312, 0], [0.742, 0.067, 0.381], 0.014);
          f.cross(seal, x - 0.176, y + 0.159, 0.17, 0.143);
          f.print(ink, 'LINEN', x + 0.095, y + 0.135, 0.169, 0.055);
          f.stamp(ink, x + 0.067, y + 0.186, 0.169, 0.233, 0.011);
          f.block(pitch, [x, y + 0.299, 0.191], [0.147, 0.065, 0.035], 0.008);
        }
        carton(f, [0.377, 0.109, 0], 0.046, [0.534, 0.362, 0.326], 0x997449);
        carton(f, [0.43, 0.474, 0.013], -0.094, [0.417, 0.189, 0.284], 0xb29569);
        bedroll(f, [-0.336, 0.802, -0.008], 0.013, 0x8b7a66, 0.167, 0.58);
        return;
      }
      for (const s of sides) {
        const t = new Supply(f.near);
        t.case(0.615, 0.327, 0.366, s < 0 ? 0x535547 : 0x655739, 0x92825a, 'CARGO');
        f.put(t.g, [0.326 * s, 0.109, 0]);
        if (s < 0) f.put(t.g, [0.325 * s, 0.438, 0.018], -0.072);
      }
      carton(f, [0.311, 0.436, 0], 0.024, [0.542, 0.337, 0.293]);
      for (const x of [-0.48, -0.148, 0.451]) {
        const y = x < 0 ? 0.77 : 0.779;
        for (const s of sides)
          f.block(canvas(0x6f563d), [x, y * 0.5, s * 0.206], [0.035, y, 0.008], 0.003);
        f.block(canvas(0x72563c), [x, y, 0], [0.036, 0.007, 0.417], 0.003);
        f.block(iron, [x, 0.29, 0.21], [0.041, 0.071, 0.014], 0.004);
      }
    }),
  );
}
