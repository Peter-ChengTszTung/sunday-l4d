import { hash2 } from '../../../shared/level';
import {
  ornament,
  settle,
  Construction,
  furnish,
  type SurfaceBlueprint,
  type Placement,
} from './surfaces';

import {
  M,
  tint,
  mixPaint,
  clamp,
  add,
  mul,
  mix,
  ease,
  type Paint,
  type V,
} from '../realism/forge';
import { sides } from '../realism/supply';

import { sampler } from '../realism/profile';
const { sin, cos, abs, sqrt, floor, round, max, PI, pow } = Math;

import { fracture } from './geology';
import { surfaceModel } from './surfaces';
import { partition } from './glazing';
import { trs } from '../geo';
type Rib = readonly [number, number, number, number]; // station, depth axis, height, beam
// +X is forward. The colour break follows the lower lateral line.
function fusiform(
  f: Construction,
  type: number,
  ribs: Rib[],
  n: number,
  back: number,
  flank: number,
  belly: number,
) {
  const at = (a: number, j: number): V => {
    const [x, b, h, w] = ribs[j];
    return [x, b + h * cos(a), w * sin(a)];
  };
  f.surface(
    (u, v, i, j) => {
      const y = cos(u * 2 * PI),
        x = ribs[j][0];
      const line = -0.342 + 0.086 * sin(x * 8) + 0.113 * x;
      const c = mixPaint(flank, back, clamp(0.165 + y * 0.927));
      const colour = mixPaint(c, belly, clamp(0.411 + 5.83 * (line - y)));
      return [colour, type];
    },
    n,
    ribs.length - 1,
    (u, v, i, j) => at(2 * PI * u, j),
    { loop: true },
  );
  for (const j of [0, ribs.length - 1])
    f.face(
      [flank, type],
      Array.from({ length: n }, (_, i) => at((i * PI * 2) / n, j)),
      [j ? 1 : -1, 0, 0],
    );
}
type Lobe = readonly [number, number, number, number, number]; // station, trailing X, leading X, camber offset, thickness
function fin(f: Construction, type: number, c: number, t: number, rows: Lobe[], dir = 0) {
  const n = f.near ? 14 : 6;
  const at = (a: number, j: number): V => {
    const [r, l, h, offset, w] = rows[j];
    const u = (cos(a) + 1) * 0.5;
    const x = l + (h - l) * u,
      y = offset + w * sin(a) * (0.691 + 0.489 * u);
    return dir === 0 ? [x, r, -y] : [x, y, dir * r];
  };
  // V travels out across the chord. The caudal lobe runs down.
  const reverse = rows.at(-1)![0] < rows[0][0] !== dir < 0;
  f.surface(
    (u, v) => [mixPaint(c, t, ease((v - 0.629) * 3.085)), type],
    n,
    rows.length - 1,
    (u, v, i, j) => at(PI * 2 * u, j),
    { loop: true, reverse },
  );
  for (const j of [0, rows.length - 1]) {
    const s = (j ? 1 : -1) * (rows.at(-1)![0] < rows[0][0] ? -1 : 1);
    f.face(
      [j ? t : c, type],
      Array.from({ length: n }, (_, i) => at((i * PI * 2) / n, j)),
      dir === 0 ? [0, s, 0] : [0, 0, dir * s],
    );
  }
}

function blacktip(f: Construction) {
  const kind = M.shark;
  const shadow = 0x223033,
    back = 0x455253,
    pearl = 0xd4d3b8;
  const ribs: Rib[] = [
    [-1.163, 0.036, 0.034, 0.027],
    [-1.036, 0.024, 0.069, 0.038],
    [-0.921, 0.007, 0.052, 0.046],
    [-0.776, 0.003, 0.056, 0.063],
    [-0.531, 0.004, 0.095, 0.082],
    [-0.344, 0.001, 0.134, 0.126],
    [-0.043, 0.009, 0.174, 0.173],
    [0.256, 0.003, 0.212, 0.198],
    [0.542, -0.004, 0.203, 0.185],
    [0.677, -0.002, 0.184, 0.163],
    [0.782, -0.006, 0.161, 0.154],
    [0.897, -0.004, 0.126, 0.137],
    [1.041, 0.007, 0.088, 0.098],
    [1.141, 0.014, 0.064, 0.084],
    [1.217, 0.022, 0.038, 0.048],
    [1.239, 0.032, 0.007, 0.009],
  ];
  fusiform(f, kind, ribs, f.near ? 28 : 14, back, 0x8f8981, pearl);
  fin(f, kind, back, shadow, [
    [0.128, -0.239, 0.182, 0, 0.033],
    [0.204, -0.167, 0.121, 0, 0.032],
    [0.338, -0.179, 0.007, 0, 0.021],
    [0.464, -0.227, -0.165, 0, 0.008],
    [0.488, -0.233, -0.217, 0, 0.002],
  ]);
  fin(f, kind, back, shadow, [
    [0.036, -0.855, -0.684, 0, 0.015],
    [0.113, -0.811, -0.768, 0, 0.009],
    [0.141, -0.833, -0.828, 0, 0.003],
  ]);
  fin(f, kind, 0x5c6970, 0x232930, [
    [0.01, -1.109, -0.961, 0, 0.047],
    [0.082, -1.24, -1.026, 0, 0.031],
    [0.221, -1.291, -1.147, 0, 0.02],
    [0.381, -1.444, -1.343, 0, 0.015],
    [0.447, -1.469, -1.432, 0, 0.007],
    [0.46, -1.472, -1.464, 0, 0.002],
  ]);
  fin(f, kind, 0x627373, shadow, [
    [0.032, -1.114, -0.972, 0, 0.039],
    [-0.041, -1.157, -1.036, 0, 0.027],
    [-0.193, -1.326, -1.242, 0, 0.013],
    [-0.218, -1.367, -1.334, 0, 0.009],
    [-0.234, -1.399, -1.391, 0, 0.002],
  ]);
  for (const s of sides) {
    fin(
      f,
      kind,
      0x596664,
      shadow,
      [
        [0.138, 0.184, 0.516, -0.066, 0.039],
        [0.235, 0.202, 0.424, -0.091, 0.034],
        [0.36, 0.118, 0.299, -0.142, 0.019],
        [0.517, -0.031, 0.087, -0.194, 0.01],
        [0.568, -0.086, -0.012, -0.218, 0.008],
        [0.581, -0.097, -0.088, -0.221, 0.002],
      ],
      s,
    );
    fin(
      f,
      kind,
      0x898d7d,
      0x293433,
      [
        [0.027, -0.593, -0.28, -0.089, 0.025],
        [0.123, -0.561, -0.454, -0.134, 0.012],
        [0.17, -0.588, -0.571, -0.145, 0.004],
      ],
      s,
    );
    const eye: V = [0.927, 0.029, s * 0.126];
    f.oval([0x303832, kind], eye, [0.035, 0.023, 0.011], f.near ? 16 : 7, f.near ? 8 : 4);
    f.oval(
      [0xb09251, kind],
      add(eye, [0, 0.002, s * 0.006]),
      [0.018, 0.018, 0.008],
      f.near ? 12 : 6,
      f.near ? 7 : 4,
    );
    f.oval(
      [0x0d1112, kind],
      add(eye, [0.001, 0.002, s * 0.01]),
      [0.014, 0.014, 0.008],
      f.near ? 12 : 6,
      f.near ? 7 : 4,
    );
    f.tube(
      [0x273539, kind],
      [
        [0.846, -0.067, s * 0.126],
        [0.901, -0.086, s * 0.109],
        [0.961, -0.079, s * 0.094],
        [1.005, -0.069, s * 0.086],
        [1.083, -0.049, s * 0.046],
        [1.099, -0.047, 0],
      ],
      0.0064,
      f.near ? 7 : 4,
    );
    if (f.near) {
      for (let k = 0; k < 5; k++) {
        const x = 0.507 + 0.034 * k,
          z = 0.192 - 0.005 * k;
        f.tube(
          [0x272f2e, kind],
          [
            [x, 0.076, s * (z - 0.014)],
            [x - 0.007, 0.03, s * z],
            [x - 0.004, -0.032, s * z],
            [x + 0.012, -0.088, s * (z - 0.021)],
          ],
          [0.002, 0.0034, 0.004, 0.002],
          7,
        );
      }
      f.oval([0xe8ebe3, kind], add(eye, [0.005, 0.009, s * 0.018]), [0.003, 0.003, 0.002], 6, 4);
      f.oval([0x263633, kind], [1.102, -0.022, s * 0.068], [0.014, 0.009, 0.014], 9, 6);
    }
  }
  settle(f);
}

function alive(
  id: string,
  w: number,
  h: number,
  d: number,
  detail: number,
  build: (f: Construction) => void,
  sweep: V,
): SurfaceBlueprint {
  return { ...ornament(id, w, h, d, detail, build), current: sweep };
}
export const shark = alive('blacktip', 3.041, 0.771, 1.198, 17, blacktip, [4.42, 0.28, 2.39]);

function manta(f: Construction) {
  const kind = M.ray;
  const back = 0x253035;
  const ribs: Rib[] = [
    [-0.633, -0.017, 0.023, 0.041],
    [-0.509, 0.014, 0.083, 0.136],
    [-0.3, 0.024, 0.122, 0.263],
    [0.011, 0.006, 0.182, 0.349],
    [0.327, 0.009, 0.184, 0.327],
    [0.521, 0.014, 0.14, 0.308],
    [0.672, 0.016, 0.073, 0.252],
    [0.739, 0.031, 0.009, 0.206],
  ];
  fusiform(f, kind, ribs, f.near ? 28 : 12, back, 0x344953, 0xc2c1b3);
  f.tube(
    [back, kind],
    [
      [-0.437, 0.013, 0],
      [-0.516, 0.031, 0],
      [-0.762, -0.019, 0],
      [-0.927, -0.073, 0],
      [-1.21, -0.162, 0],
      [-1.543, -0.215, 0.029],
    ],
    [0.051, 0.043, 0.021, 0.015, 0.011, 0.003],
    f.near ? 13 : 6,
  );
  fin(f, kind, back, 0x18232a, [
    [0.031, -0.543, -0.31, 0, 0.025],
    [0.102, -0.515, -0.417, 0, 0.019],
    [0.204, -0.545, -0.533, 0, 0.003],
  ]);
  f.oval(
    [0x16191b, kind],
    [0.714, 0.001, 0],
    [0.052, 0.042, 0.226],
    f.near ? 20 : 10,
    f.near ? 10 : 5,
  );
  for (const s of sides) {
    const chord: Lobe[] = [
      [0.098, -0.483, 0.426, 0.014, 0.079],
      [0.223, -0.571, 0.522, 0.011, 0.087],
      [0.38, -0.61, 0.451, -0.011, 0.078],
      [0.498, -0.625, 0.371, -0.042, 0.074],
      [0.678, -0.611, 0.263, -0.071, 0.065],
      [0.822, -0.616, 0.113, -0.086, 0.049],
      [1.027, -0.679, -0.113, -0.089, 0.031],
      [1.179, -0.733, -0.341, -0.083, 0.011],
      [1.283, -0.756, -0.541, -0.065, 0.009],
      [1.341, -0.769, -0.758, -0.041, 0.002],
    ];
    fin(f, kind, 0x384753, 0x1f2a30, chord, s);
    f.tube(
      [0xbac1bc, kind],
      [
        [0.464, -0.008, s * 0.227],
        [0.597, -0.017, s * 0.272],
        [0.708, -0.029, s * 0.289],
        [0.789, -0.019, s * 0.284],
        [0.887, 0.012, s * 0.237],
      ],
      [0.094, 0.083, 0.066, 0.055, 0.012],
      f.near ? 14 : 7,
    );
    f.oval(
      [back, kind],
      [0.493, 0.037, s * 0.323],
      [0.097, 0.058, 0.064],
      f.near ? 16 : 9,
      f.near ? 10 : 5,
    );
    f.oval(
      [0x121414, kind],
      [0.522, 0.051, s * 0.38],
      [0.029, 0.026, 0.017],
      f.near ? 14 : 7,
      f.near ? 9 : 5,
    );
    f.oval([0xdad8b3, kind], [0.53, 0.059, s * 0.392], [0.006, 0.005, 0.004], 7, 4);
    if (f.near) {
      for (let k = 0; k < 5; k++) {
        const x = 0.331 - 0.091 * k;
        f.tube(
          [back, kind],
          [
            [x, -0.179, s * 0.038],
            [x - 0.016, -0.163, s * 0.146],
            [x - 0.013, -0.141, s * 0.202],
          ],
          0.005,
          6,
        );
      }
    }
  }
  settle(f);
}
export const skate = alive('manta', 3.212, 0.633, 2.71, 17, manta, [4.937, 1.071, 1.915]);

function bait(f: Construction) {
  const type = M.shoal;
  const R = sampler(3348553);
  for (let k = 0; k < 15; k++) {
    const j = k % 5,
      i = floor(k / 5);
    const p: V = [
      (j - 2) * 0.443 + 0.156 * R() - 0.038 * i,
      (i - 1) * 0.191 + 0.159 * R(),
      0.912 * (R() - 0.5),
    ];
    const r = R(),
      size = 0.66 + 0.417 * R(),
      pitch = 0.23 * R() - 0.115,
      yaw = 0.12 * R() - 0.051;
    const g = new Construction(f.near, {});
    fusiform(
      g,
      type,
      [
        [-0.162, 0, 0.008, 0.006],
        [-0.113, 0.002, 0.021, 0.017],
        [-0.064, 0, 0.047, 0.026],
        [0.041, 0, 0.063, 0.036],
        [0.107, 0.005, 0.038, 0.029],
        [0.16, -0.003, 0.006, 0.009],
      ],
      f.near ? 12 : 6,
      0x496664,
      r > 0.58 ? 0xdcc179 : 0xc2c4b9,
      0xe6e4d9,
    );
    const finC: Paint = [r > 0.58 ? 0xd5a457 : 0x8c9c99, type];
    for (const s of sides) {
      g.face(
        finC,
        [
          [-0.147, 0.006 * s, 0],
          [-0.216, 0.052 * s, 0],
          [-0.199, 0, 0.001],
          [-0.147, 0, 0],
        ],
        [0, 0, s],
      );
      if (g.near) {
        g.oval([0x17181b, type], [0.104, 0.011, s * 0.029], [0.009, 0.009, 0.006], 7, 4);
        g.face(
          [0x637268, type],
          [
            [0.037, -0.006, 0.027 * s],
            [-0.074, -0.027, 0.072 * s],
            [-0.018, -0.011, 0.034 * s],
          ],
        );
        g.tube(
          [0x999794, type],
          [
            [-0.126, 0.006, 0.015 * s],
            [-0.024, 0.009, 0.034 * s],
            [0.074, 0.014, 0.035 * s],
          ],
          0.0024,
          5,
        );
      }
    }
    g.face(
      [0x546866, type],
      [
        [-0.093, 0.021, 0],
        [-0.03, 0.085, 0],
        [0.047, 0.041, 0],
      ],
    );
    f.put(g.g, p, yaw, pitch, 0.127 * (r - 0.419), size);
  }
  settle(f);
}
export const school = alive('school', 2.7, 0.814, 1.217, 10, bait, [3.793, 0.451, 1.998]);

const stone = (color: number): Paint => [color, M.reef];
const branch = (color: number): Paint => [color, M.polyp];
function kelp(f: Construction, p: V, h: number, w: number, seed: number) {
  const R = sampler(seed);
  const n = f.near ? 14 : 6;
  for (let i = 0; i < n; i++) {
    const u = R();
    const theta = i * 2.391;
    const radius = w * (0.19 + 0.713 * R());
    const width = (0.033 + 0.069 * R()) * sqrt(w / 0.483);
    const lift = h * (0.287 + 0.851 * u) * (0.91 + 0.191 * sin(theta));
    const a = 0.829 + 2 * R(),
      k = R();
    const base = mixPaint(0x625733, 0x213f39, R());
    const tip = mixPaint(0xc7ac44, 0x76a544, k);
    f.surface(
      (u, v) => [mixPaint(base, tip, v * 0.867), M.weed],
      f.near ? 4 : 2,
      f.near ? 20 : 8,
      (u, v) => {
        const edge = abs(2 * u - 1);
        const wave = 0.121 * sin(a * 5 + v * 16);
        const turn = theta + 5 * k * v + cos(v * 5 + theta) * 0.534;
        const side = (2 * u - 1) * width * (0.1 + pow(max(0.001, sin(v * PI)), 0.55)) * (1 + wave);
        const bend = radius * (v * v + sin(v * PI) * 0.237);
        const q = turn + 0.351 * wave;
        const sag = 0.027 * sin(v * 6 * PI + theta) * v + 0.14 * v * v;
        return [
          p[0] + bend * sin(theta) + side * cos(q) + sag - 0.037 * edge * edge * v * sin(q),
          p[1] + lift * v - 0.059 * edge * edge * v + 0.019 * sin(v * 6.4 + theta),
          p[2] +
            bend * cos(theta) -
            side * sin(q) +
            0.063 * v * cos(v * 8.45) +
            0.033 * v * edge * cos(q),
        ];
      },
    );
  }
}
function antler(f: Construction, p: V, c: number, h: number, id: number) {
  const R = sampler(id);
  const n = f.near ? 7 : 4;
  const root = branch(tint(c, 0.642)),
    col = branch(c),
    tip = branch(mixPaint(c, 0xffdbad, 0.57));
  f.tube(
    root,
    [add(p, [0, -0.177, 0]), p, add(p, [0.011, 0.046, 0.017])],
    [0.152, 0.077, 0.041],
    n,
  );
  for (let k = 0; k < (f.near ? 11 : 6); k++) {
    const a = k * 2.389;
    const t = h * (0.46 + 0.59 * R());
    const d = (0.19 + 0.349 * R()) * h;
    const q: V = [p[0] + d * sin(a), p[1] + t * 0.57, p[2] + d * cos(a)];
    const r: V = [q[0] + 0.041 * cos(a), p[1] + t, q[2] - 0.043 * sin(a)];
    f.tube(root, [p, mix(p, q, 0.451), q], [h * 0.087, h * 0.055, h * 0.04], n);
    f.tube(col, [q, r], [h * 0.049, h * 0.024], n);
    f.oval(tip, r, [0.033 * h, 0.041 * h, 0.033 * h], n, 4);
    if (f.near)
      for (let j = 0; j < 3; j++) {
        const start = mix(q, r, 0.154 + j * 0.237);
        const end = add(start, mul([sin(a + j * 3.9), 0.719, cos(a + j * 3.9)], 0.118 * h));
        const dest = add(end, [0, h * 0.119, 0.012]);
        f.tube(col, [start, end, dest], [0.021, 0.017, 0.012], 6);
        f.oval(tip, dest, [0.014, 0.017, 0.014], 6, 4);
      }
  }
}
function cup(f: Construction, p: V, c: number, r: number, id: number) {
  const R = sampler(id);
  f.oval(
    stone(tint(c, 0.561)),
    add(p, [0, -0.084, 0]),
    [r * 0.784, 0.156, r * 0.88],
    f.near ? 11 : 7,
    5,
  );
  for (let j = 0; j < 6; j++) {
    const a = j * 2.39;
    const x = p[0] + r * 0.54 * sin(a),
      z = p[2] + r * 0.61 * cos(a);
    const h = r * (0.37 + 0.76 * R());
    const w = r * (0.136 + 0.136 * R());
    const dr = h * 0.36;
    f.loft(
      (u, v) => [v > 0.884 ? 0x492633 : mixPaint(c, 0xffd5a5, v > 0.743 ? 0.551 : 0.169), M.polyp],
      [
        [p[1] - 0.142, w * 0.811, w * 0.707, x - 0.073 * sin(a), z - 0.095 * cos(a)],
        [p[1] + h * 0.5, w * 0.696, w * 0.689, x + dr * 0.53 * sin(a), z + dr * 0.45 * cos(a)],
        [p[1] + h, w, w, x + dr * sin(a), z + dr * cos(a)],
        [p[1] + h * 0.964, 0.67 * w, 0.67 * w, x + dr * sin(a), z + dr * cos(a)],
        [p[1] + h * 0.576, 0.483 * w, 0.442 * w, x + dr * 0.58 * sin(a), z + dr * 0.58 * cos(a)],
      ],
      f.near ? 11 : 6,
      false,
    );
  }
}
function reef(f: Construction, k: number) {
  const r = sampler(37137 + k * 819);
  const c = stone(0x76594c);
  fracture(f, c, [0, 0, 0], [1.77, 0.72, 1.62], 25534 + k, f.near ? 13 : 4, 0.121);
  const stem = stone(0x5d5440);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.427;
    const h = 0.35 + r() * 0.62;
    const y = 0.172 + r() * 0.149;
    const x = 0.532 * sin(a),
      z = 0.571 * cos(a);
    const c = [0xdd583e, 0xc57766, 0xf0af58, 0xc56588, 0xd9893a][(i + 2 * k) % 5];
    fracture(f, stem, [x, y, z], [0.673, h, 0.716], 6136 + k * 24 + i, f.near ? 6 : 3, 0.153);
    if (i % 2 === 0) {
      if (i === 2) cup(f, [x, y + h - 0.147, z], c, 0.35, k * 45 + 5);
      else antler(f, [x, y + h - 0.163, z], c, 0.441 + i * 0.023, k * 111 + i * 19);
    }
  }
  kelp(f, [0.034, 0.566, -0.041], k % 2 ? 1.068 : 1.56, 0.491, k * 133 + 8113);
  f.orient();
}
export const outcrops = [0, 1, 2, 3].map((k) => ({
  ...alive('coral-' + k, 2, 2.884, 2, 13, (f) => reef(f, k), [0.207, 0.021, 0.156]),
  types: ['rock' as const],
}));

function habitat(f: Construction, k: number) {
  const R = sampler(117634 + k * 6729);
  const w = 8.014,
    z = 6.749;
  const cliff = stone(0x473e39);
  // Seal the rear wall, bottom and underside of the water plane so
  // aquarium bays cannot borrow brickwork or waves from the outside.
  f.face(
    [0x124456, M.deep],
    [
      [-w / 2, 0, -z],
      [w / 2, 0, -z],
      [w / 2, 3.917, -z],
      [-w / 2, 3.917, -z],
    ],
  );
  f.face(
    [0x497981, M.surface],
    [
      [-w / 2, 3.563, 0],
      [-w / 2, 3.563, -z],
      [w / 2, 3.563, -z],
      [w / 2, 3.563, 0],
    ],
  );
  f.surface([0x998862, M.seabed], f.near ? 43 : 14, f.near ? 29 : 7, (u, v) => {
    const x = (u - 0.5) * w;
    return [
      x,
      0.231 +
        0.061 * sin(v * 6.41) +
        0.135 * pow(sin(u * PI * 2), 2) * cos(v * 5.141 + x * 0.417) +
        0.026 * hash2(u * 51 + k, v * 67) * sin(PI * u),
      -v * z,
    ];
  });
  for (let j = 0; j < 6; j++) {
    const x = (j - 2.5) * 1.22;
    const height = 0.86 + 2.918 * pow(R(), 3);
    fracture(
      f,
      cliff,
      [x, 0.104, -6.091 + 0.218 * R()],
      [1.599, height, 1.154],
      k * 442 + j + 4,
      f.near ? 7 : 3,
    );
    if (j % 2 === 0 || R() > 0.648)
      kelp(f, [x, 0.282, -5.281], 1.46 + R() * 1.659, 0.637, 331 * k + 8243 + j);
  }
  for (let j = 0; j < 5; j++) {
    const x = (j - 2) * 1.497 + 0.663 * (hash2(j + 52, k) - 0.5);
    const d = 0.706 + 0.991 * R();
    const h = 0.328 + 0.719 * R();
    const z0 = -0.724 - R() * 0.819;
    fracture(
      f,
      stone(j % 2 ? 0x66514a : 0x605b50),
      [x, 0.151, z0],
      [d, h, 0.861],
      45 * k + 21 + j,
      f.near ? 7 : 3,
      0.157,
    );
    if (j === 1 || j === 3 || (k === 0 && j === 4))
      kelp(f, [x, 0.204, z0 - 0.324], 0.711 + R() * 1.316, 0.417, k * 491 + 61 * j);
    const spread = hash2(j + 724, k);
    const size = 0.79 + 0.54 * hash2(j, k + 8);
    if (spread < 0.157) continue;
    if (spread < 0.604) {
      const c = [0xd99747, 0xb45135, 0xe7b272, 0xd7736b][(j + k) % 4];
      cup(f, [x, 0.042 + h, z0], c, 0.283 * size, 12 * j + 5 * k);
    } else antler(f, [x, 0.047 + h, z0], k % 2 ? 0xdb8855 : 0xbd4933, 0.462 * size, k + 7 * j);
  }
  if (f.near) {
    for (let i = 0; i < 55; i++) {
      const x = (R() - 0.5) * 7.614,
        d = -0.616 - R() * 4.916;
      const r = 0.051 + 0.17 * R();
      f.oval(
        stone(tint(0x82745a, 0.662 + 0.467 * R())),
        [x, 0.269, d],
        [r, 0.69 * r, 0.856 * r],
        8,
        4,
      );
    }
  }
  for (let i = 0; i < (f.near ? 21 : 5); i++) {
    const x = 1.216 * sign(k) + (R() - 0.5) * 0.489;
    const offset = (i + 0.83 * R()) / (f.near ? 21 : 5),
      c = round(offset * 243);
    const r = 0.009 + 0.027 * R();
    f.oval([c << 16, M.bubble], [x, r, -3.77 + 0.35 * R()], [r, r * 0.81, r], f.near ? 8 : 5, 4);
  }
  // Sparse particulate in suspension. The red channel carries phase
  // and the green controls the strength of scattering.
  if (f.near)
    for (let i = 0; i < 328; i++) {
      const x = (R() - 0.5) * 7.561;
      const y = 0.393 + R() * 3.018;
      const z = -0.414 - 5.9 * R();
      const r = 0.00172 + 0.0061 * R() ** 2;
      f.oval(
        [(floor(R() * 256) << 16) | (floor(R() * 256) << 8), M.plankton],
        [x, y, z],
        [r, r * 0.92, r],
        4,
        2,
      );
    }
  f.orient();
}
const sign = (i: number) => (i % 2 === 0 ? 1 : -1);
export const environments = [0, 1, 2, 3].map((k) =>
  alive('reef-' + k, 8.032, 3.924, 13.51, 14, (f) => habitat(f, k), [0.42, 0.37, 0.358]),
);
export function branching(p: Placement) {
  if (p.p.type !== 'rock' || p.p.look !== 'tankreef') return false;
  const a = p.p;
  const index = [0x4fd4f0, 0xff8fa3, 0x2bb3c2, 0xffd43b].indexOf(a.color ?? 0);
  const bp = outcrops[max(0, index)];
  const yaw = a.x === 435 ? PI * 0.5 : a.x === 448 ? -PI * 0.5 : a.z === 44 ? 0 : PI;
  furnish({ ...p, yaw }, bp, 0x113992, 0, 0, 0, 0, 0.954, 1, 0.954);
  return true;
}

/** Long windows look into seven metre recesses already in the level.
 * Only the labelled reef rocks occupy collision tiles. Fish, sand and
 * backing stay behind the glass, where the map already excludes players. */
export function habitatFor(p: Placement) {
  const o = partition(p);
  if (!o || o.code !== 2) return;
  const { yaw } = o;
  const place = (
    bp: SurfaceBlueprint,
    x: number,
    y: number,
    depth: number,
    size: number,
    sx = size,
  ) => {
    const phase = floor(247 * hash2(57 + x, p.x + 35 * p.z));
    const speed = floor(255 * hash2(3 * x + 5, 11 * p.z + p.x));
    p.stock.place(
      surfaceModel(bp),
      trs(
        p.x + x * cos(yaw) - depth * sin(yaw),
        p.y + y,
        p.z - x * sin(yaw) - depth * cos(yaw),
        0,
        yaw,
        0,
        sx,
        size,
        size,
      ),
      (phase << 16) | (speed << 8) | round((depth / 7) * 255),
    );
  };
  const count = Math.round(p.len / 8),
    step = p.len / count;
  for (let i = 0; i < count; i++) {
    const x = step * (i - (count - 1) * 0.5);
    const k = (i + floor(hash2(i + 27 * p.x, p.z) * 4)) % 4;
    place(environments[k], x, 0, 0, 1, step / 8);
    if (hash2(i * 17 + p.x, p.z) > 0.191) {
      const r = hash2(i * 24, p.z);
      place(school, x, 1.234 + 1.185 * r, 1.96 + 1.276 * r, 0.747 + 0.343 * hash2(p.z, i));
    }
  }
  const n = floor(p.len / 16);
  for (let i = 0; i < n; i++) {
    const x = ((i - (n - 1) * 0.5) * p.len) / n;
    const k = hash2(i * 12 + p.z, p.x);
    const ray = (i + floor(p.seed * 5)) % 3 === 2;
    place(
      ray ? skate : shark,
      x + 0.854 * k,
      1.584 + 0.601 * k,
      3.15 + 0.68 * k,
      0.821 + 0.274 * hash2(i * 51 + p.x, p.z),
    );
  }
}
