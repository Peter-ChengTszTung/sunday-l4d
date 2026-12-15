import { ornament, settle, Construction, alloy, timber } from './surfaces';
import { brushed, castor } from './joinery';
import { samplePath, type Point, type Paint, type V } from '../realism/forge';
import { ink, iron, graphite, brass, rub, paper, plastic, sides } from '../realism/supply';

import { weave, seam } from '../realism/garments';

import { sampler } from '../realism/profile';
const { sin, cos, abs, sqrt, PI } = Math;

import { linen, lacquer } from './bedding';
import { volume, faceBooks } from './stacks';
import { shirt } from '../dressing/airing';
import { piebox } from './counter';
import { medal } from './festival';
// Narrow wall fittings use the same inventory as the double-sided runs.
// Because these are placed on walkable tiles, stay inside the allocated depth.
const red = paper(0xa73428);
export function paperbacks(f: Construction, seed: number) {
  const r = sampler(319 * seed + 54917);
  const count = seed ? 7 : 5;
  let y = 0;
  for (let j = 0; j < count; j++) {
    const h = 0.031 + r() * 0.039;
    const a = new Construction(f.near, {});
    const w = 0.228 + r() * 0.062;
    volume(a, [0, -w * 0.5, 0.108], h, w, 0.211, j * 5 + seed);
    f.put(a.g, [r() * 0.038 - 0.019, y + h * 0.5, 0.009], (r() - 0.5) * 0.62, 0, PI * 0.5);
    y += h + 0.0013;
  }
  const last = new Construction(f.near, {});
  volume(last, [0, 0, 0.102], 0.045, 0.269, 0.207, 42 + seed, 0.189);
  f.put(last.g, [-0.209, 0, 0.016], -0.076);
}
function upstand(
  f: Construction,
  w: number,
  h: number,
  depth: number,
  count: number,
  woodwork = false,
) {
  const paint = woodwork ? lacquer() : brushed;
  const top = woodwork ? timber(0x735035) : alloy(0x9e9789);
  const bottom = woodwork ? timber(0x36251b) : graphite;
  for (const s of sides) {
    const x = s * (w * 0.5 - 0.028);
    if (woodwork) {
      f.block(paint, [x, h * 0.5, 0], [0.056, h, depth], 0.006);
      f.block(top, [x, h * 0.504, depth * 0.5], [0.063, h * 0.946, 0.027], 0.004);
    } else
      for (const t of sides) {
        const z = t * (depth * 0.5 - 0.024);
        f.block(paint, [x, h * 0.5, z], [0.044, h, 0.041], 0.005);
        f.block(bottom, [x, 0.017, z], [0.051, 0.034, 0.05], 0.004);
        if (f.near)
          for (let j = 0.121; j < h - 0.04; j += 0.056)
            f.stamp(iron, x, j, z + 0.0214, 0.009, 0.017);
      }
  }
  if (woodwork) {
    f.block(bottom, [0, h * 0.503, -depth * 0.5 + 0.021], [w - 0.082, h * 0.971, 0.038], 0.005);
    f.block(bottom, [0, 0.058, 0], [w - 0.012, 0.116, depth - 0.042], 0.005);
  } else {
    for (const s of sides) {
      f.tube(
        iron,
        [
          [s * (w * 0.5 - 0.038), 0.199, -depth * 0.5 + 0.018],
          [-s * (w * 0.5 - 0.038), h - 0.112, -depth * 0.5 + 0.018],
        ],
        0.009,
        6,
      );
    }
  }
  const base = 0.134;
  const interval = (h - base - 0.027) / (count - 1);
  const shelves = [];
  for (let i = 0; i < count; i++) {
    const y = base + interval * i;
    shelves.push(y);
    f.block(top, [0, y - 0.019, 0], [w - 0.069, 0.038, depth - 0.022], 0.004);
    f.block(paint, [0, y - 0.017, depth * 0.5 - 0.013], [w - 0.088, 0.033, 0.031], 0.003);
    if (f.near)
      for (const s of sides) {
        f.pin(brushed, s * (w * 0.5 - 0.072), y - 0.014, depth * 0.5 + 0.003, 0.005);
        if (!woodwork && i < count - 1)
          f.stamp(paper(0xdacaa9), s * w * 0.3, y - 0.016, depth * 0.5 + 0.003, 0.078, 0.021);
      }
  }
  return shelves;
}
function volumes(f: Construction, seed: number) {
  const heights = upstand(f, 1.612, 2.263, 0.398, 7, true),
    r = sampler(21387 + seed * 34993);
  for (const [i, y] of heights.slice(0, -1).entries()) {
    faceBooks(f, y, 0.157, -0.733, i === 3 && seed === 0 ? 0.223 : 0.734, r);
  }
}

function displayRail(f: Construction) {
  const n = f.near ? 12 : 6;
  for (const s of sides) {
    const x = 0.681 * s;
    for (const t of sides) castor(f, [x, 0, 0.161 * t], 1.18 * t, 0.642);
    f.block(iron, [x, 0.112, 0], [0.042, 0.046, 0.442], 0.004);
    f.lathe(
      brushed,
      [x, 0, 0],
      1,
      [
        [0.112, 0.022],
        [1.097, 0.022],
        [1.103, 0.0175],
        [1.438, 0.0175],
      ],
      n,
    );
    f.lathe(
      rub,
      [x, 0, 0],
      1,
      [
        [1.054, 0.024],
        [1.093, 0.024],
        [1.105, 0.021],
      ],
      n,
    );
    f.block(iron, [x, 1.431, 0], [0.04, 0.034, 0.036], 0.007);
  }
  f.lathe(
    brushed,
    [0, 1.433, 0],
    0,
    [
      [-0.707, 0.013],
      [0.707, 0.013],
    ],
    n,
  );
  f.block(brushed, [0, 0.233, 0], [1.379, 0.037, 0.037], 0.005);
  const palette = [0x38464d, 0x9b8b76, 0x764241, 0x4e5f5f, 0x958776, 0x4f5651];
  for (const [j, x] of [-0.501, -0.315, -0.136, 0.207, 0.397, 0.542].entries()) {
    const a = new Construction(f.near, {});
    shirt(a, 0, palette[j], 4.2 + j * 3.914, 1.439, 0, true);
    const b = new Construction(f.near, {});
    b.place(
      a.g,
      ([u, v, w]) => [u * 0.732, v, w * 0.913],
      ([u, v, w]) => [u / 0.732, v, w / 0.913],
    );
    f.put(b.g, [x, 0, 0], 1.519 + 0.08 * sin(j * 5.71));
  }
  f.orient();
}
const string = weave(0xc7af85);
function toy(f: Construction, small = false) {
  const close = f.near && !small;
  const n = close ? 20 : f.near ? 12 : 7,
    rows = close ? 12 : f.near ? 8 : 5;
  const felt = weave(0xb68673),
    paws = weave(0xceae90),
    thread = weave(0x46312c);
  const cloth = small ? weave(0xb5a68e) : linen();
  const sphere = (c: Paint, p: Point, rx: number, ry: number, rz: number) =>
    f.oval(c, p, [rx, ry, rz], n, rows);
  sphere(cloth, [0, 0.18, -0.035], 0.153, 0.185, 0.131);
  sphere(paws, [0, 0.162, 0.065], 0.092, 0.111, 0.036);
  if (close)
    for (let j = 0; j < 25; j++) {
      const a = (j * PI * 2) / 25;
      const at = (t: number): V => [0.081 * sin(t), 0.162 + 0.099 * cos(t), 0.082];
      f.tube(thread, [at(a), at(a + 0.142)], 0.0018, 4, false);
    }
  const face = new Construction(f.near, {});
  const cream = weave(0xd3bda2);
  face.oval(cloth, [0, 0, 0], [0.157, 0.145, 0.137], n, rows);
  for (const s of sides) {
    const foot = new Construction(f.near, {});
    foot.oval(cloth, [0, 0.076, 0.043], [0.07, 0.073, 0.112], n, rows);
    foot.oval(paws, [0, 0.082, 0.141], [0.054, 0.052, 0.019], n, rows);
    if (close)
      for (let j = -1; j <= 1; j++)
        foot.oval(weave(0x967260), [j * 0.021, 0.1, 0.157], [0.005, 0.011, 0.004], 8, 4);
    f.put(foot.g, [0.125 * s, 0.005, 0.056], 0.127 * s);
    const path = samplePath(
      [
        [s * 0.094, 0.269, -0.033],
        [s * 0.168, 0.246, 0.029],
        [s * 0.194, 0.192, 0.039],
        [s * 0.197, 0.146, 0.064],
      ],
      close ? 4 : 1,
    );
    f.tube(
      cloth,
      path,
      path.map((_, i) => 0.04 + 0.022 * sin((PI * (i + 0.2)) / (path.length - 0.6))),
      n,
    );
    sphere(cloth, [s * 0.197, 0.146, 0.064], 0.048, 0.049, 0.052);
    const ear = new Construction(f.near, {});
    ear.loft(
      cloth,
      [
        [0.061, 0.023, 0.024],
        [0.124, 0.037, 0.031],
        [0.199, 0.054, 0.038],
        [0.263, 0.051, 0.031],
        [0.303, 0.037, 0.026],
        [0.319, 0.018, 0.015],
        [0.322, 0.009, 0.007],
      ],
      n,
    );
    ear.oval(felt, [0, 0.219, 0.023], [0.032, 0.083, 0.018], n, rows);
    if (close)
      seam(
        ear,
        thread,
        (t) => [0.035 * sin(t * PI * 2), 0.211 + 0.089 * cos(t * PI * 2), 0.024],
        26,
        0.0016,
      );
    face.put(
      ear.g,
      [s * 0.056, 0.002, -0.026],
      0,
      s > 0 ? -0.11 : 0.065,
      s < 0 ? 0.139 : -0.308,
      s < 0 ? 0.987 : 1,
    );
    // Embroidered drooping eyelids on a separate piece of cloth.
    const lid = small ? 3 : 7;
    const point = (t: number): V => [
      s * (0.036 + 0.055 * t),
      0.012 - 0.013 * sin(t * PI),
      0.137 - 0.026 * t,
    ];
    seam(face, thread, point, lid, 0.0051);
    if (close)
      for (let j = 0; j < 3; j++) {
        const p = point(0.62 + 0.131 * j);
        face.tube(thread, [p, [p[0] + 0.007 * s, p[1] - 0.009, p[2]]], 0.0019, 4);
      }
    face.oval(cream, [0.023 * s, -0.038, 0.123], [0.044, 0.038, 0.025], n, rows);
  }
  face.oval(weave(0x775355), [0, -0.017, 0.145], [0.018, 0.011, 0.009], n, rows);
  face.tube(
    thread,
    [
      [0, -0.017, 0.143],
      [0, -0.061, 0.144],
    ],
    0.0028,
    5,
  );
  if (close) {
    // An old repair across the crown.
    const at = (t: number): V => [0.017 * sin(3 * t), 0.1453 * cos(t), 0.1377 * sin(t)];
    seam(face, linen(0.671), (t) => at(t * 2.89 - 1.8), 42, 0.0026);
    for (let i = 0; i < 18; i++) {
      const p = at(i * 0.119 - 0.92);
      face.tube(
        thread,
        [
          [p[0] - 0.007, p[1], p[2]],
          [p[0] + 0.007, p[1], p[2]],
        ],
        0.0014,
        4,
        false,
      );
    }
  }
  f.put(face.g, [0.004, 0.391, 0.007], 0.079, 0.039, -0.049);
  const bow = weave(0x653739);
  for (const s of sides) {
    const a = new Construction(f.near, {});
    a.loft(
      bow,
      [
        [0, 0.013, 0.008],
        [0.024, 0.019, 0.011],
        [0.063, 0.042, 0.015],
        [0.075, 0.035, 0.009],
      ],
      n,
    );
    f.put(a.g, [0, 0.283, 0.097], 0, 0, s * 1.481);
  }
  f.oval(bow, [0, 0.286, 0.107], [0.019, 0.021, 0.015], n, 5);
  f.orient();
  settle(f);
}

export const shopping = [
  ornament('hanger', 1.484, 1.502, 0.502, 8, displayRail),
  ornament('doll', 0.497, 0.726, 0.46, 7, (f) => toy(f)),
  ...[0, 1].map((k) =>
    ornament('loose-books-' + k, 0.622, 0.562, 0.406, 6, (f) => paperbacks(f, k)),
  ),
  ...[0, 1].map((k) => ornament('book-wall-' + k, 1.642, 2.277, 0.426, 8, (f) => volumes(f, k))),
];

function fruitJar(f: Construction, x: number, y: number, z: number, yaw: number) {
  const a = new Construction(f.near, {});
  const n = a.near ? 16 : 7;
  const amber = plastic(0xb76528);
  a.lathe(
    amber,
    [0, 0, 0],
    1,
    [
      [0.001, 0.058],
      [0.008, 0.067],
      [0.17, 0.067],
      [0.184, 0.062],
      [0.19, 0.048],
      [0.206, 0.048],
    ],
    n,
  );
  a.lathe(
    brass,
    [0, 0, 0],
    1,
    [
      [0.197, 0.056],
      [0.211, 0.056],
      [0.216, 0.053],
    ],
    n,
  );
  a.surface(
    paper(0xbfa672),
    n,
    1,
    (u, v) => [sin(2 * PI * u) * 0.0677, 0.029 + v * 0.126, cos(2 * PI * u) * 0.0677],
    { loop: true },
  );
  if (a.near) {
    a.lathe(
      brass,
      [0, 0, 0],
      1,
      [
        [0.201, 0.056],
        [0.204, 0.057],
      ],
      n,
    );
    const line = paper(0x7d422d);
    for (const y of [0.036, 0.147])
      a.lathe(
        line,
        [0, y, 0],
        1,
        [
          [0, 0.068],
          [0.003, 0.068],
        ],
        n,
        false,
      );
    a.oval(paper(0xdc8d39), [-0.006, 0.086, 0.064], [0.03, 0.03, 0.007], 12, 6);
    a.oval(paper(0xcb5a23), [0.011, 0.083, 0.064], [0.022, 0.028, 0.008], 10, 5);
    a.oval(paper(0x4e5a31), [0.014, 0.114, 0.064], [0.017, 0.007, 0.005], 9, 4);
    a.stamp(line, 0, 0.053, 0.068, 0.048, 0.004);
    a.stamp(line, 0, 0.132, 0.068, 0.062, 0.006);
  }
  f.put(a.g, [x, y, z], yaw);
}
function conserves(f: Construction) {
  const r = sampler(93071);
  const levels = upstand(f, 1.546, 1.92, 0.481, 5);
  for (const y of levels.slice(0, -1)) {
    for (let j = -3; j <= 3; j++) {
      if (r() < 0.27) continue;
      fruitJar(f, j * 0.181, y, -0.083, r() * 0.241 - 0.15);
      if (r() > 0.296) fruitJar(f, j * 0.181 + (r() - 0.5) * 0.02, y, 0.099, (r() - 0.5) * 0.64);
    }
  }
}
function pastry(f: Construction, x: number, y: number, z: number, seed: number) {
  const n = f.near ? 42 : 10,
    r = 0.156;
  const a = new Construction(f.near, {});
  const crust = paper(0xcd8a42);
  a.lathe(
    brushed,
    [0, 0, 0],
    1,
    [
      [0, 0.133],
      [0.005, 0.137],
      [0.037, r],
      [0.038, r + 0.007],
      [0.043, r + 0.007],
    ],
    n,
  );
  a.lathe(
    plastic([0x722d28, 0x9f4d28, 0x672c30][seed % 3]),
    [0, 0, 0],
    1,
    [
      [0.044, r],
      [0.047, r * 0.972],
      [0.053, r * 0.724],
    ],
    n,
  );
  a.loft(
    crust,
    [
      [0.039, r - 0.013, r - 0.013],
      [0.044, r + 0.004, r + 0.004],
      [0.056, r - 0.002, r - 0.002],
      [0.061, r - 0.014, r - 0.014],
      [0.048, r - 0.021, r - 0.021],
    ],
    n,
    false,
    ([x, y, z], theta) => [x, y + 0.0054 * sin(18 * theta + 1.18), z],
  );
  for (const t of sides) {
    const b = new Construction(a.near, {});
    for (let j = -2; j <= 2; j++) {
      const len = 2 * sqrt((r - 0.011) ** 2 - (j * 0.049) ** 2);
      b.block(crust, [0.049 * j, 0.054 + 0.003 * t, 0], [0.021, 0.008, len], a.near ? 0.002 : 0);
    }
    a.put(b.g, [0, 0, 0], t * PI * 0.25);
  }
  f.put(a.g, [x, y, z], 0.67 * seed);
}
function pies(f: Construction) {
  const heights = upstand(f, 0.904, 1.723, 0.476, 5);
  for (const [j, y] of heights.slice(0, -1).entries()) {
    if (j < 3) pastry(f, -0.191, y, 0.01, j);
    if (j !== 1) pastry(f, 0.211, y, 0.008, j + 7);
    if (j === 3) piebox(f, [-0.195, y, -0.003], 0.083, 0.832);
  }
}
function toys(f: Construction) {
  const levels = upstand(f, 1.562, 1.887, 0.46, 4, true);
  for (const [i, y] of levels.slice(0, -1).entries()) {
    for (const j of [-1, 0, 1]) {
      const x = j * 0.438;
      const a = new Construction(f.near, {});
      const k = (j + 1 + 2 * i) % 3;
      if (k === 0) {
        toy(a, true);
        f.put(a.g, [x, y, 0.017], j * 0.391, 0, 0, 0.644);
      } else if (k === 1) {
        const colour = plastic([0x396862, 0xa55232, 0xae883c][i]);
        a.block(timber(0x885126), [0, 0.072, 0], [0.364, 0.07, 0.166], 0.012);
        a.lathe(
          colour,
          [-0.047, 0.168, 0],
          0,
          [
            [-0.114, 0.073],
            [-0.108, 0.088],
            [0.116, 0.088],
          ],
          12,
        );
        a.block(colour, [0.103, 0.202, 0], [0.146, 0.232, 0.168], 0.012);
        a.block(timber(0x6b3b23), [0.103, 0.313, 0], [0.175, 0.036, 0.196], 0.009);
        a.lathe(
          timber(0xab7631),
          [-0.109, 0.231, 0],
          1,
          [
            [0, 0.032],
            [0.061, 0.041],
            [0.073, 0.056],
            [0.081, 0.056],
          ],
          11,
        );
        for (const s of sides) {
          a.block(ink, [0.099, 0.241, 0.083 * s], [0.087, 0.071, 0.006], 0.002);
          for (const t of sides) {
            a.lathe(
              brass,
              [t * 0.12, 0.061, 0.088 * s],
              2,
              [
                [-0.017, 0.058],
                [0.017, 0.058],
              ],
              11,
            );
            a.lathe(
              rub,
              [t * 0.12, 0.061, 0.088 * s],
              2,
              [
                [-0.019, 0.039],
                [0.019, 0.039],
              ],
              11,
            );
          }
        }
        f.put(a.g, [x, y, 0.016], j * 0.14);
      } else {
        for (let t = 0; t < 3; t++) {
          const c = [0x574b70, 0xb77035, 0x3f7163][(i + t) % 3];
          const p: Point = [
            x + (t === 0 ? -0.081 : t === 1 ? 0.081 : 0),
            y + (t === 2 ? 0.231 : 0.077),
            0.04,
          ];
          f.block(timber(c), p, [0.153, 0.153, 0.153], 0.012);
          f.block(timber(0xd5b47e), [p[0], p[1], p[2] + 0.077], [0.123, 0.123, 0.002]);
          f.print(timber(c), String(1 + t + i), p[0], p[1], p[2] + 0.079, 0.088);
        }
      }
    }
  }
}
function festivalBalloons(f: Construction) {
  f.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [0, 0.081],
      [0.031, 0.081],
      [0.056, 0.053],
      [0.106, 0.033],
    ],
    f.n,
  );
  for (let j = -1; j <= 1; j++) {
    const a = new Construction(f.near, {});
    const c = plastic([0xae4036, 0xd8a246, 0x315c71][j + 1]);
    const x = j * 0.281,
      y = 1.316 + (1 - abs(j)) * 0.246,
      z = j * 0.052;
    f.tube(
      string,
      [
        [0, 0.089, 0],
        [x * 0.311, 0.527, z * 0.43],
        [x * 0.719, 1.006, z * 0.846],
        [x, y, z],
      ],
      0.0018,
      4,
    );
    a.lathe(
      c,
      [0, 0, 0],
      1,
      [
        [-0.021, 0.018],
        [-0.004, 0.003],
        [0.003, 0.006],
        [0.019, 0.016],
        [0.047, 0.034],
        [0.127, 0.098],
        [0.184, 0.126],
        [0.237, 0.136],
        [0.286, 0.129],
        [0.338, 0.1],
        [0.367, 0.061],
        [0.378, 0.019],
      ],
      f.near ? 24 : 10,
    );
    a.lathe(
      string,
      [0, 0, 0],
      1,
      [
        [-0.006, 0.006],
        [0.006, 0.006],
      ],
      7,
    );
    if (a.near) {
      medal(a, [0, 0.236, 0.134], 0.047, paper(0xdfd1a1));
      f.cord(
        red,
        [
          [x, y, z],
          [x + 0.028, y - 0.086, z + 0.029],
          [x - 0.002, y - 0.15, z + 0.041],
          [x + 0.053, y - 0.205, z + 0.023],
        ],
        0.0026,
      );
    }
    f.put(a.g, [x, y, z], j * 0.117, 0, -j * 0.182);
  }
}
shopping.push(
  ornament('preserves', 1.55, 1.923, 0.491, 6, conserves),
  ornament('pies', 0.92, 1.75, 0.49, 6, pies),
  ornament('toy-shelf', 1.63, 1.9, 0.5, 7, toys),
  ornament('balloons', 0.993, 2, 0.436, 7, festivalBalloons),
);
