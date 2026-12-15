// Frosted steel catch trays and locally packed slatted fruit boxes.
// The same fruit and fish generators work outside a stall as dropped goods.
import { hash2 } from '../../../shared/level';
import { spec, form, Construction, glass, alloy, porcelain, timber } from './surfaces';
import { nickel, brushed, pitch, oak, trim, pale } from './joinery';
import { M, tint, mixPaint, clamp, add, type Point, type V, type Section } from '../realism/forge';
import { Supply, ink, iron, rub, paper, plastic, sides } from '../realism/supply';
import { machined, oxide } from '../realism/workshop';

const { sin, cos, abs, floor, PI } = Math;

const snow = glass(0xb6cbcb),
  foil = machined(0x899a9b);
export function fish(f: Supply, p: Point, yaw: number, k: number, length = 0.419) {
  const g = new Supply(f.near);
  // Caudal trunk and tapering silver belly. Local Y runs from tail to
  // snout. The spine bows across the tray. Roll follows the flank.
  const tone = (v: number) =>
    mixPaint(k > 0.5 ? 0x345158 : 0x28333d, k > 0.5 ? 0xc4be9d : 0xa4b1ae, v);
  const seg = f.near ? 16 : 8;
  const rows: Section[] = [
    [0.067, 0.006, 0.01],
    [0.084, 0.013, 0.014],
    [0.135, 0.034, 0.024],
    [0.213, 0.057, 0.032],
    [0.273, 0.063, 0.037],
    [0.318, 0.061, 0.034],
    [0.367, 0.046, 0.029],
    [0.404, 0.021, 0.016],
    [0.418, 0.008, 0.005],
  ];
  const bend = (y: number) => 0.021 * sin(12 * y + k);
  g.loft(
    (u, v, i, j) => [
      tone(clamp(0.54 + sin(2 * PI * u) * 0.57 + 0.087 * sin(7 * j + 128 * u + k))),
      M.alloy,
    ],
    rows,
    seg,
    true,
    (q) => [q[0] + bend(q[1]), q[1], q[2]],
  );
  const fin = plastic(k > 0.5 ? 0x685745 : 0x51585a);
  function vane(outline: Array<[number, number]>, h = 0.001) {
    for (const s of sides)
      g.contour(
        fin,
        outline.map(([x, y]) => [x + bend(y), y, h * s] as V),
        [0, 0, s],
      );
  }
  vane([
    [-0.006, 0.104],
    [-0.026, 0.061],
    [-0.056, 0.002],
    [-0.006, 0.021],
    [0.046, 0.005],
    [0.024, 0.063],
    [0.008, 0.093],
  ]);
  vane([
    [-0.051, 0.327],
    [-0.091, 0.292],
    [-0.06, 0.274],
    [-0.064, 0.247],
    [-0.057, 0.227],
    [-0.062, 0.187],
    [-0.038, 0.181],
    [-0.039, 0.311],
  ]);
  vane([
    [0.043, 0.175],
    [0.073, 0.145],
    [0.052, 0.211],
    [0.032, 0.213],
  ]);
  for (const s of sides) {
    const x = bend(0.365) - 0.019;
    g.oval(pale, [x, 0.364, 0.028 * s], [0.0134, 0.0136, 0.0067], f.near ? 10 : 6, 5);
    g.oval(glass(0x121217), [x, 0.365, 0.033 * s], [0.0083, 0.0087, 0.0037], f.near ? 9 : 5, 4);
    if (f.near) {
      g.tube(
        oxide(0x754831),
        [
          [bend(0.34) - 0.021, 0.34, 0.033 * s],
          [bend(0.33) + 0.003, 0.327, 0.034 * s],
          [bend(0.345) + 0.039, 0.342, 0.023 * s],
        ],
        [0.0012, 0.0029, 0.001],
        6,
      );
      g.tube(
        pitch,
        [
          [bend(0.413) + 0.008, 0.414, 0.009 * s],
          [bend(0.394) + 0.021, 0.391, 0.017 * s],
        ],
        0.0012,
        5,
      );
      g.tube(
        fin,
        [
          [bend(0.316) + 0.014, 0.316, 0.032 * s],
          [bend(0.25) + 0.044, 0.251, 0.024 * s],
          [bend(0.231) + 0.065, 0.218, 0.019 * s],
        ],
        [0.013, 0.008, 0.0011],
        6,
      );
      for (let j = 0; j < 7; j++) {
        const t = 0.148 + j * 0.025;
        g.oval(
          oxide(0x35403d),
          [bend(t) - 0.027, t, s * (0.019 + 0.013 * sin(11 * (t - 0.134)))],
          [0.004, 0.005, 0.0025],
          6,
          3,
        );
      }
    }
  }
  f.put(g.g, p, yaw, -PI * 0.5, 0, length / 0.418);
}
function onIce(f: Construction, k: number) {
  const w = 0.77,
    d = 0.517;
  f.block(rub, [0, 0.019, 0], [w * 2 - 0.029, 0.038, d * 2 - 0.029], 0.012);
  f.block(foil, [0, 0.043, 0], [w * 2, 0.043, d * 2], 0.018);
  for (const s of sides) {
    f.block(brushed, [s * w, 0.096, 0], [0.021, 0.127, 2 * d], 0.006);
    f.block(brushed, [0, 0.095, s * d], [2 * w, 0.125, 0.021], 0.007);
    f.block(nickel, [0, 0.152, s * d], [2 * w + 0.033, 0.015, 0.029], 0.007);
    f.block(nickel, [s * w, 0.152, 0], [0.033, 0.015, 2 * d - 0.021], 0.007);
  }
  const r = (i: number, j: number) => hash2(i * 37 + 41 * k, j * 23 + 73 * k);
  f.surface(
    (u, v, i, j) => porcelain(mixPaint(0x879eaa, 0xecf2da, r(i, j))),
    f.near ? 49 : 11,
    f.near ? 34 : 7,
    (u, v, i, j) => [(u - 0.5) * w * 2, 0.104 + 0.045 * r(i * 3 + 1, j), (0.5 - v) * 2 * d],
  );
  if (f.near)
    for (let j = 0; j < 423; j++) {
      const g = new Supply(true);
      g.block(
        r(j, 9) < 0.67 ? snow : porcelain(0xa7bbbb),
        [0, 0, 0],
        [0.012 + r(j, 1) * 0.04, 0.021 + 0.026 * r(j, 3), 0.017 + r(j, 8) * 0.044],
        0.004,
      );
      f.put(
        g.g,
        [(r(j, 1) - 0.5) * 1.46, 0.119 + 0.025 * r(j, 4), (r(j, 3) - 0.5) * 0.96],
        j * 1.462,
        j * 17.218,
        j * 5.314,
      );
    }
  for (const s of sides)
    for (let i = 0; i < 7; i++) {
      const a = r(i + 17, s);
      if (a < 0.08 && i > 1) continue;
      fish(
        f,
        [(i - 3) * 0.192 + 0.03 * a, 0.161, s * (0.455 - 0.058 * r(i, 3 + s))],
        s === 1 ? -0.143 - 0.103 * r(i, 18) : PI + 0.082 + 0.192 * a,
        r(5 * i, 31 + s),
        0.302 + 0.137 * r(i, 8 + s),
      );
    }
  price(f, [-0.476, 0.116, 0.453], k === 1 ? '4.90' : '3.25');
}
function price(f: Supply, p: Point, tag: string) {
  const [x, y, z] = p;
  f.block(nickel, [x, y + 0.101, z], [0.008, 0.202, 0.009]);
  f.block(pitch, [x, y + 0.217, z], [0.23, 0.143, 0.019], 0.009);
  f.block(paper(0xcbbb93), [x, y + 0.217, z + 0.011], [0.206, 0.119, 0.005], 0.002);
  f.print(ink, tag, x, y + 0.224, z + 0.0144, 0.051);
}
export function fruit(f: Supply, p: Point, c: number, r: number, k: number, kind: number) {
  const g = new Supply(f.near);
  const n = f.near ? 12 : 7,
    h = kind === 2 ? 1.48 : 1;
  g.loft(
    (u, v) => plastic(tint(c, 0.83 + 0.21 * v + 0.17 * sin(16 * u + 8 * k))),
    [
      [-0.884 * h, 0.34, 0.34],
      [-0.75 * h, 0.724, 0.702],
      [-0.276 * h, 0.954, 0.954],
      [0.253 * h, 0.946, 0.936],
      [0.624 * h, kind === 2 ? 0.585 : 0.845, kind === 2 ? 0.576 : 0.83],
      [0.813 * h, 0.46, 0.42],
      [0.721 * h, 0.167, 0.174],
    ],
    n,
    true,
    ([x, y, z], a) => [
      x * (1 + 0.034 * sin(5 * a + 7 * k)) + 0.06 * y,
      y + 0.036 * sin(5 * a + k),
      z * (1 + 0.046 * sin(4 * a + k)),
    ],
  );
  if (f.near) {
    g.tube(
      trim,
      [
        [0, 0.71 * h, 0],
        [0.047, 0.879 * h, 0.02],
        [0.153, 1.013 * h, 0.062],
      ],
      [0.069, 0.058, 0.042],
      5,
    );
    if (k > 0.462)
      for (const s of sides)
        g.surface(
          [0x44612d, M.leaf],
          3,
          5,
          (u, v) => [
            0.107 + v * 0.727,
            0.927 * h + 0.196 * sin(v * 3.6) + 0.066 * abs(u - 0.5),
            0.043 + (0.02 + sin(PI * v)) * (u - 0.5) * 0.471,
          ],
          { reverse: s === -1 },
        );
  }
  f.put(g.g, p, k * 41, k * 0.71, 0, r);
}
export function produce(f: Supply, p: Point, yaw: number, kind: number, k: number) {
  const g = new Supply(f.near),
    c = kind === 0 ? 0xa4381c : kind === 1 ? 0xd48927 : 0x8d9a4c;
  g.block(trim, [0, 0.019, 0], [0.587, 0.038, 0.481], 0.006);
  for (const s of sides) {
    for (const t of sides)
      g.block(oak, [s * 0.264, 0.106, t * 0.212], [0.043, 0.212, 0.039], 0.006);
    for (let i = 0; i < 3; i++) {
      g.block(
        i % 2 ? timber(0xa37d52) : timber(0x926943),
        [s * 0.291, 0.043 + i * 0.065, 0],
        [0.018, 0.057, 0.461],
        0.004,
      );
      g.block(timber(0xae8659), [0, 0.041 + i * 0.065, s * 0.239], [0.596, 0.056, 0.019], 0.003);
      if (g.near) for (const t of sides) g.pin(iron, t * 0.263, 0.042 + i * 0.065, s * 0.25, 0.004);
    }
  }
  if (g.near) {
    g.print(ink, 'FARM', 0, 0.169, 0.25, 0.036);
    g.print(ink, '076', 0, 0.106, 0.25, 0.034);
  } else g.block(plastic(tint(c, 0.58)), [0, 0.081, 0], [0.535, 0.142, 0.406]);
  for (let j = 0; j < (g.near ? 3 : 2); j++) {
    const nx = j % 2 ? 4 : 5,
      nz = j % 2 ? 3 : 4;
    if (!g.near && j === 0) continue;
    for (let i = 0; i < nx * nz; i++) {
      const t = hash2(i + 17 * k, j + 37 * k);
      if (j === 2 && t < 0.366) continue;
      const q: V = [
        ((i % nx) - (nx - 1) * 0.5) * 0.1 + 0.017 * (t - 0.5),
        0.088 + 0.077 * j + 0.021 * (kind === 2 ? 1 : 0),
        (floor(i / nx) - (nz - 1) * 0.5) * 0.098 + 0.011 * cos(i * 13),
      ];
      if (g.near) fruit(g, q, mixPaint(c, 0x72842c, 0.321 * t), 0.047 + 0.007 * t, t, kind);
      else g.oval(plastic(c), add(q, [0, 0.038, 0]), [0.066, 0.076, 0.065], 6, 4);
    }
  }
  f.put(g.g, p, yaw);
}
export function stall(kind: number) {
  return spec(
    'stand-' + kind,
    ['counter'],
    {},
    9,
    form('display', [0, 0.27, 0], [1.94, 0.54, 1.387], (f) => {
      if (kind < 2) onIce(f, kind);
      else {
        const full = kind === 2;
        produce(f, [-0.389, 0, 0.17], 0.162, (kind + 1) % 3, kind * 7);
        produce(f, [0.321, 0, 0.031], -0.076, kind % 3, kind * 13);
        if (full) produce(f, [-0.128, 0, -0.42], 0.117, (kind + 2) % 3, kind);
        if (kind === 3) price(f, [0.31, 0.099, 0.24], '1.75');
      }
    }),
  );
}
