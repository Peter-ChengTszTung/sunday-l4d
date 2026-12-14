import { axle, type AxleSink } from '../realism/axles';
import { brushed, pitch } from './joinery';
import { M, tint, type Paint, type V } from '../realism/forge';
import { Supply, iron, graphite, rub, sides } from '../realism/supply';
import { machined, oxide } from '../realism/workshop';
import { steel } from '../realism/garments';

const { sin, cos, min, PI } = Math;

import { profile } from './joinery';
import { beam } from './cargo';

import { tau } from '../realism/forge';

/** Tread centres over the two rail heads. The flange drops below the .188 m rail,
 * inside the gauge. The same base works on the flared tubs and the road switchers. */
export const livery = (tone = 1): Paint => [tint(0xffffff, tone), M.rail];
export const industrial = (color: number): Paint => [color, M.marine];
export const seagoing = (tone = 1): Paint => [tint(0xffffff, tone), M.bulk];
export const railBase = 0.147;
export const scaleRust: Paint = [0x695241, M.rust],
  blackIron = oxide(0x303130),
  ash = steel(0x4e4a45),
  railYellow = steel(0xc99b43);
export function wheelset(f: Supply, z: number, r = 0.402, axleHalfLength = 1.126) {
  const n = f.near ? 24 : 10;
  const t = r + 0.041;
  for (let s of sides) {
    const p: V = [0.72 * s, t, z];
    f.lathe(
      ash,
      p,
      0,
      f.near
        ? [
            [-0.088, r - 0.027],
            [-0.073, r],
            [0.073, r],
            [0.088, r - 0.027],
          ]
        : [
            [-0.084, r],
            [0.084, r],
          ],
      n,
    );
    if (!f.near) {
      f.lathe(
        blackIron,
        [0.639 * s, t, z],
        0,
        [
          [-0.018, t],
          [0.018, t],
        ],
        10,
      );
      continue;
    }
    f.lathe(
      machined(0x9b958a),
      p,
      0,
      [
        [-0.056, r + 0.002],
        [0.056, r + 0.002],
      ],
      n,
      false,
    );
    f.lathe(
      blackIron,
      [0.644 * s, t, z],
      0,
      [
        [-0.021, t - 0.027],
        [-0.006, t],
        [0.006, t],
        [0.021, t - 0.027],
      ],
      n,
    );
    f.lathe(
      blackIron,
      [0.81 * s, t, z],
      0,
      [
        [-0.014, r * 0.787],
        [0.014, r * 0.787],
      ],
      n,
    );
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6;
      f.lathe(
        pitch,
        [0.824 * s, t + sin(a) * r * 0.528, z + cos(a) * r * 0.528],
        0,
        [
          [-0.004, 0.043],
          [0.004, 0.043],
        ],
        8,
      );
    }
  }
  if (f.near)
    f.lathe(
      blackIron,
      [0, t, z],
      0,
      [
        [-axleHalfLength, 0.107],
        [axleHalfLength, 0.107],
      ],
      12,
    );
}
export function torsion(f: Supply, x: number, y: number, z: number) {
  if (!f.near) return;
  const nest: V[] = [];
  for (let j = 0; j <= 26; j++) {
    const a = (j * tau) / 6.624;
    nest.push([x + 0.084 * sin(a), y - 0.133 + j * 0.01021, z + 0.084 * cos(a)]);
  }
  f.tube(ash, nest, 0.023, 5);
  f.lathe(
    pitch,
    [x, y, z],
    1,
    [
      [-0.166, 0.061],
      [0.166, 0.061],
    ],
    9,
  );
}
/** One of two identical trucks, measured from the flange at the rail. */
export function bogie(f: Supply, z: number, gap = 1.77, r = 0.402, take?: AxleSink) {
  const t = r + 0.041,
    a = gap * 0.5,
    b = a + 0.277,
    h = t + 0.257;
  f.block(blackIron, [0, h - 0.068, z], [1.394, 0.217, a * 1.644], f.near ? 0.046 : 0);
  for (let s of sides) {
    const x = s * 1.015;
    if (take) {
      const pair = new Supply(f.near);
      wheelset(pair, z + s * a, r);
      axle(pair, t, z + s * a, r, take);
    } else wheelset(f, z + s * a, r);
    const short = a < 0.64;
    if (!f.near) {
      f.block(ash, [x, t + 0.098, z], [0.184, 0.291, b * 2]);
      continue;
    }
    const o: [number, number][] = [
      [t - 0.068, z - b],
      [t - 0.064, z - a + 0.171],
      [t - 0.226, z - a + 0.35],
      [t - 0.226, z + a - 0.35],
      [t - 0.064, z + a - 0.171],
      [t - 0.068, z + b],
      [h - 0.128, z + b],
      [h, z + b - 0.11],
      [h, z - b + 0.11],
      [h - 0.128, z - b],
    ];
    profile(f, blackIron, ash, x, 0.137, o);
    f.block(ash, [x, t - 0.204, z], [0.357, 0.077, gap * 0.797], 0.018);
    f.block(ash, [x, t + 0.176, z], [0.319, 0.114, gap + 0.387], 0.023);
    f.block(scaleRust, [x, t + 0.244, z], [0.256, 0.037, gap + 0.019], 0.012);
    if (!short) for (let k = -1; k <= 1; k++) torsion(f, x + s * 0.088, t - 0.032, z + k * 0.224);
    for (let k of sides) {
      const ax = z + k * a;
      f.block(ash, [x, t, ax], [0.265, 0.268, 0.327], 0.047);
      f.lathe(
        blackIron,
        [s * 1.15, t, ax],
        0,
        [
          [-0.046, 0.106],
          [0.046, 0.106],
        ],
        13,
      );
      f.lathe(
        iron,
        [s * 1.194, t, ax],
        0,
        [
          [-0.017, 0.066],
          [0.017, 0.066],
        ],
        12,
      );
      for (let i = 0; i < 3; i++)
        f.pin(
          brushed,
          s * 1.211,
          t + 0.039 * sin((i * tau) / 3),
          ax + 0.039 * cos((i * tau) / 3),
          0.015,
          0,
        );
      f.tube(
        iron,
        [
          [x, t + 0.071, ax],
          [x * 0.916, 0.182, z + k * (a + 0.304)],
        ],
        0.044,
        6,
      );
      if (!short)
        beam(
          f,
          ash,
          [x * 1.12, t - 0.178, z + k * 0.319],
          [x * 1.12, t + 0.137, z + k * (a - 0.117)],
          0.092,
          0.108,
          0.016,
        );
    }
  }
}
export function coupling(f: Supply, p: V, s: number, w: number, pilot = false) {
  const [x, y, z] = p;
  const g = new Supply(f.near);
  g.block(blackIron, [0, -0.011, 0], [w, 0.337, 0.241], f.near ? 0.028 : 0);
  g.block(scaleRust, [0, -0.057, 0.216], [0.282, 0.217, 0.447], f.near ? 0.029 : 0);
  g.block(blackIron, [0.041, -0.066, 0.443], [0.362, 0.217, 0.147], f.near ? 0.034 : 0);
  if (f.near) {
    g.block(scaleRust, [0.179, -0.066, 0.516], [0.098, 0.206, 0.111], 0.026);
    g.block(graphite, [-0.106, -0.073, 0.383], [0.117, 0.289, 0.081], 0.011);
    for (let j of sides) {
      const a = w * 0.296 * j;
      g.block(ash, [a, 0, 0.124], [0.367, 0.284, 0.053], 0.021);
      g.lathe(
        blackIron,
        [a, 0, 0.153],
        2,
        [
          [0, 0.127],
          [0.077, 0.12],
          [0.086, 0.087],
          [0.211, 0.089],
          [0.217, 0.173],
          [0.246, 0.184],
          [0.26, 0.169],
        ],
        16,
      );
      g.lathe(
        iron,
        [a, 0, 0.413],
        2,
        [
          [0, 0.137],
          [0.009, 0.141],
        ],
        15,
      );
      g.block(
        steel(j < 0 ? 0x873a2a : 0xc9a75a),
        [a * 0.476, -0.061, 0.116],
        [0.09, 0.092, 0.072],
        0.012,
      );
      g.cord(
        rub,
        [
          [a * 0.476, -0.061, 0.133],
          [a * 0.54, -0.097, 0.227],
          [a * 0.563, -0.287, 0.263],
          [a * 0.429, -0.37, 0.209],
          [a * 0.296, -0.267, 0.11],
        ],
        0.027,
      );
      for (let k of sides) for (let l of sides) g.pin(iron, a + k * 0.141, l * 0.103, 0.154, 0.019);
      g.block(railYellow, [a * 1.445, 0.057, 0.13], [0.137, 0.129, 0.019], 0.008);
    }
  }
  if (pilot) {
    const width = w - 0.199;
    for (let j of sides) {
      g.face(
        ash,
        [
          [0, -0.181, 0.206],
          [width * 0.5 * j, -0.179, 0.072],
          [width * 0.455 * j, -0.606, 0.211],
          [0, -0.606, 0.412],
        ],
        [j * 0.13, 0.34, 1],
      );
      g.face(
        blackIron,
        [
          [width * 0.5 * j, -0.18, 0.072],
          [width * 0.455 * j, -0.61, 0.211],
          [width * 0.455 * j, -0.61, -0.093],
          [width * 0.5 * j, -0.18, -0.114],
        ],
        [j, 0, 0],
      );
      beam(
        g,
        blackIron,
        [0, -0.612, 0.418],
        [width * 0.457 * j, -0.612, 0.211],
        0.059,
        0.076,
        0.008,
      );
      if (f.near)
        for (let i = 0; i <= 4; i++) {
          const a = i * 0.217 + 0.063;
          beam(
            g,
            blackIron,
            [a * j * width * 0.5, -0.19, 0.237 - 0.13 * a],
            [a * j * width * 0.455, -0.612, 0.427 - 0.193 * a],
            0.031,
            0.037,
            0.002,
          );
        }
    }
  }
  f.put(g.g, [x, y, z], s < 0 ? PI : 0);
}
export function rollingFrame(
  f: Supply,
  len: number,
  width: number,
  power = false,
  take?: AxleSink,
) {
  const a = len * 0.5,
    d = a - 0.61;
  const gap = min(power ? 2.21 : 1.665, (len - 2.32) * 0.267);
  const b = min(d - 0.486 - gap * 0.5, len * 0.31);
  const r = power ? 0.394 : min(0.321, gap * 0.31);
  const y = power ? 0.869 : 0.758;
  const twoAxle = gap < 0.825;
  if (twoAxle) bogie(f, 0, min(len - 1.574, 1.914), 0.308, take);
  for (let s of sides) {
    if (!twoAxle) bogie(f, s * b, gap, r, take);
    coupling(f, [0, y - 0.082, s * d], s, width * 0.938, power && s === 1);
    f.block(
      ash,
      [s * (width * 0.5 - 0.063), y + 0.047, 0],
      [0.099, 0.224, len - 1.162],
      f.near ? 0.014 : 0,
    );
    if (f.near) {
      f.block(iron, [s * (width * 0.5 - 0.016), y - 0.077, 0], [0.058, 0.036, len - 1.164]);
      for (let i = 0; i < 19; i++)
        f.pin(
          blackIron,
          s * (width * 0.5 - 0.009),
          y - 0.018,
          ((i - 9) * (len - 1.464)) / 18,
          0.017,
          0,
        );
    }
  }
  f.block(blackIron, [0, y, 0], [width - 0.173, 0.239, len - 1.261], f.near ? 0.046 : 0);
  const bay = b * 2 - gap - 1.137;
  if (power && bay > 1.12) {
    f.lathe(
      ash,
      [0, 0.486, 0],
      2,
      [
        [-bay * 0.5, 0.291],
        [-bay * 0.49, 0.348],
        [bay * 0.49, 0.348],
        [bay * 0.5, 0.291],
      ],
      f.near ? 20 : 9,
    );
    f.block(blackIron, [0, 0.511, 0], [2.021, 0.607, bay - 0.17], 0.139);
    for (let s of sides) {
      f.lathe(
        ash,
        [0.973 * s, 0.615, 0],
        2,
        [
          [-bay * 0.37, 0.163],
          [-bay * 0.34, 0.201],
          [bay * 0.34, 0.201],
          [bay * 0.37, 0.163],
        ],
        f.near ? 16 : 7,
      );
      if (!f.near) continue;
      for (let k of sides)
        f.lathe(
          iron,
          [0.973 * s, 0.615, bay * 0.227 * k],
          2,
          [
            [-0.028, 0.208],
            [0.028, 0.208],
          ],
          14,
        );
      f.tube(
        scaleRust,
        [
          [1.053 * s, 0.378, -0.309 * bay],
          [1.073 * s, 0.378, 0.233 * bay],
          [1.102 * s, 0.544, 0.441 * bay],
          [1.102 * s, 0.741, 0.446 * bay],
        ],
        0.025,
        7,
      );
      f.tube(
        ash,
        [
          [0.907 * s, 0.279, -0.246 * bay],
          [0.907 * s, 0.292, 0.287 * bay],
        ],
        0.021,
        7,
      );
    }
  }
}
