import { hash2 } from '../../../shared/level';
import {
  spec,
  form,
  settle,
  Construction,
  furnish,
  coated,
  timber,
  type Placement,
} from './surfaces';
import { nickel, brushed } from './joinery';
import { M, tint, mixPaint, add, mix, type Paint, type V } from '../realism/forge';
import { iron, sides } from '../realism/supply';

import { canvas } from '../realism/garments';

const { sin, cos, abs, floor, round, max, PI } = Math;

import { along } from './surfaces';
import { spray, stand } from './woodland';
const tau = 2 * PI;
// Cross-section in the YZ plane, cut against an irregular bark contour.
// The end-cap carries two bytes of UV and a phase offset per tree.
function log(f: Construction, seed: number, half: number, r: number, lean = 0, fallen = false) {
  const near = f.near,
    n = near ? 28 : 10,
    rows = near ? max(9, round(half * 2.33)) : 3;
  const r0 = hash2(seed + 2, 91),
    r1 = hash2(seed * 3, 42);
  const tree = mixPaint(0x69503a, 0x4b3f35, r0 * 0.931);
  const radius = (a: number, v: number) =>
    r *
    (1 -
      0.086 * v +
      0.032 * cos(a * 2 + seed * 12 + v * 2) +
      0.031 * sin(5 * a + seed) +
      0.014 * cos(11 * a + seed * 0.731 + v * 1.31));
  const fixed = (u: number, v: number): V => {
    const a = tau * u + seed * 12.21;
    const rr = radius(a, v);
    return [
      (v * 2 - 1) * half + 0.017 * cos(3 * a + v * 8) + 0.011 * sin(7 * a + v * 5),
      rr * cos(a) + (lean + 0.017 * sin(7 * v + seed)) * sin(v * PI) + v * r * 0.084,
      rr * sin(a) + 0.021 * cos(6 * v + seed) * sin(v * PI),
    ];
  };
  const coat = (u: number, v: number, i: number, j: number): Paint => {
    const patch = hash2(i + seed * 7, floor(j / 3) + 457);
    const barnacle = hash2(seed * 7 + i, 57);
    const grit = hash2(i * 3 + seed, j * 2 + 14);
    const raw = patch > 0.841 && barnacle > 0.481 ? mixPaint(tree, 0xd0a166, 0.684) : tree;
    return [tint(raw, 0.641 + 0.442 * barnacle + 0.266 * grit), M.trunk];
  };
  f.surface(coat, n, rows, fixed, { loop: true });
  for (const s of sides) {
    const end = s === 1 ? 1 : 0;
    const rim = (u: number, v: number): V => {
      const p = fixed(u, end);
      const radius = 1 - v * 0.104;
      return [p[0] + s * 0.009 * v, p[1] * radius, p[2] * radius];
    };
    const centre: V = [half * s + 0.006 * s, 0.033 * (r0 - 0.5), 0.034 * (r1 - 0.5)];
    f.surface((u, v) => [tint(tree, 0.867 + 0.461 * sin(u * 71.32)), M.bark], n, 1, rim, {
      loop: true,
      reverse: s === -1,
    });
    const disc = (u: number, v: number) => {
      const a = u * tau + 12.21 * seed;
      return mix(rim(u, 1), add(centre, [0, r * 0.083 * cos(a), r * 0.083 * sin(a)]), v);
    };
    const face = (u: number, v: number): Paint => {
      const a = u * tau + 12.21 * seed;
      const l = 121 * (1 - v * 0.917);
      return [
        round(127.5 + l * cos(a)) * 65536 + round(127.5 + l * sin(a)) * 256 + floor(254 * r0),
        M.sawn,
      ];
    };
    f.surface(face, n, near ? 3 : 1, disc, { loop: true, reverse: s === -1 });
    f.face(
      timber(0x866247),
      Array.from({ length: n }, (_, i) => disc(i / n, 1)),
      [s, 0, 0],
    );
  }
  if (fallen || f.near) {
    for (let i = 0; i < (fallen ? 9 : 4); i++) {
      const v = 0.151 + hash2(i + 19, seed + 221) * 0.69;
      const phi = hash2(seed, i) * 2.45 - 1.24;
      const x = (2 * v - 1) * half;
      const base: V = [x, r * cos(phi) * 0.89, r * sin(phi) * 0.89];
      const tip: V = [x + 0.099, r * cos(phi) * 1.167, r * sin(phi) * 1.108];
      f.tube([tree, M.trunk], [base, tip], [r * 0.157, r * 0.144], near ? 9 : 6);
      if (near)
        f.tube(timber(0xaf8758), [mix(base, tip, 0.975), mix(base, tip, 1.061)], r * 0.111, 7);
    }
  }
}

const strap = canvas(0xa85126),
  creosote = timber(0x564637);
function stockade(f: Construction, len: number, damp: boolean) {
  const h = len * 0.5;
  const radius = 0.274,
    pitch = 0.535;
  for (let i = 0; i < 4; i++) {
    const count = i % 2 ? 2 : 3;
    for (let j = 0; j < count; j++) {
      const k = i * 17 + j * 7 + (len + 7) * 3.5;
      const g = new Construction(f.near, {});
      log(
        g,
        k,
        h - 0.211 - 0.104 * sin(k * 7.53),
        radius * (1 + 0.037 * cos(k * 12.96)),
        0.009 * sin(k),
      );
      const z = (j - (count - 1) * 0.5) * pitch;
      f.put(g.g, [sin(k * 12.4) * 0.052, 0.428 + i * 0.446, z], 0, 0, 0);
    }
  }
  for (let s of sides) {
    const x = (h - 0.841) * s;
    f.block(creosote, [x, 0.092, 0], [0.33, 0.184, 1.943], 0.008);
    for (let v of sides) {
      const z = v * 0.893;
      f.block(iron, [x, 1.224, z], [0.132, 2.412, 0.137], 0.009);
      f.block(damp ? brushed : coated(0.877), [x, 1.331, z], [0.158, 2.031, 0.151], 0.006);
      f.block(pitch, [x, 0.216, z], [0.241, 0.417, 0.197], 0.015);
      if (f.near) {
        f.block(iron, [x, 1.28, z + v * 0.076], [0.086, 1.713, 0.016], 0.004);
        for (let j = 0; j < 16; j++)
          f.block(pitch, [x, 0.63 + 0.096 * j, z + v * 0.082], [0.047, 0.041, 0.017], 0.004);
        for (let i of sides) f.pin(nickel, x + i * 0.064, 0.278, z + 0.097 * v, 0.027);
      }
    }
    // Tensioning web, following the rounded outer courses.
    const u = x - 0.309 * s;
    const path: V[] = [
      [u, 0.041, -0.816],
      [u, 1.282, -0.816],
      [u, 1.475, -0.746],
      [u, 1.921, -0.503],
      [u, 2.034, -0.369],
      [u, 2.062, -0.267],
      [u, 2.067, 0.261],
      [u, 2.021, 0.401],
      [u, 1.871, 0.546],
      [u, 1.437, 0.796],
      [u, 1.29, 0.828],
      [u, 0.044, 0.831],
    ];
    for (let reverse of [false, true])
      f.surface(
        damp ? basin : strap,
        1,
        path.length - 1,
        (t, v, i, j) => add(path[j], [(t - 0.5) * 0.086, 0, 0]),
        { reverse },
      );
    f.block(iron, [u, 0.798, 0.846], [0.137, 0.203, 0.071], 0.011);
    f.block(brushed, [u, 0.801, 0.889], [0.078, 0.159, 0.041], 0.004);
    for (let side of sides)
      f.tube(
        nickel,
        [
          [u - 0.055, 0.798 + side * 0.071, 0.916],
          [u + 0.055, 0.798 + side * 0.071, 0.916],
        ],
        0.011,
        7,
      );
    if (f.near)
      f.cord(
        strap,
        [
          [u, 0.717, 0.899],
          [u - 0.021, 0.542, 0.923],
          [u + 0.064, 0.472, 0.891],
          [u + 0.051, 0.139, 0.883],
        ],
        0.018,
      );
  }
}
const basin = canvas(0x49483c);

function fallen(f: Construction, needles: boolean) {
  const r = 0.353;
  if (!needles) {
    const g = new Construction(f.near, {});
    log(g, 17, 2.297, r, -0.041, true);
    f.put(g.g, [-0.124, 0.371, 0]);
    const c: Paint = [0x4c392a, M.trunk],
      earth: Paint = [0x45372b, M.stone];
    f.oval(earth, [2.157, 0.592, 0], [0.39, 0.54, 0.451], f.near ? 20 : 10, f.near ? 11 : 6);
    for (let i = 0; i < 15; i++) {
      const t = (i * tau) / 15,
        u = cos(t),
        v = sin(t);
      const pick = hash2(i + 373, 79);
      const pt = (a: number): V => [
        1.834 + 0.613 * a + 0.074 * pick * sin(5 * a + t),
        max(0.071, 0.567 + a * (0.633 * abs(u) + 0.193 * pick) * u),
        v * (0.276 + 0.274 * a),
      ];
      const walk = Array.from({ length: f.near ? 10 : 5 }, (_, i) => pt(i / (f.near ? 9 : 4)));
      f.tube(
        c,
        walk,
        walk.map((p, k) => 0.118 - (0.071 * k) / walk.length),
        f.near ? 9 : 6,
      );
      const q = add(pt(1), [0.111, 0.093 * abs(u), 0.031 * v]);
      f.tube(timber(0xb18c59), [pt(0.986), q], [0.048, 0.016], 6);
      if (f.near)
        for (let j = 0; j < 4; j++) {
          const a = 0.5 + 0.136 * j;
          const k = pt(a);
          f.tube(
            c,
            [
              k,
              add(k, [0.129, 0.086 * abs(u) + 0.032 * cos(t * 2), 0.022]),
              add(k, [0.246, 0.191 * abs(u), 0.036 * Math.sign(v)]),
            ],
            [0.033, 0.021, 0.006],
            6,
          );
        }
    }
  }
  const c: Paint = [0x504536, M.bark];
  for (let i = 0; i < 17; i++) {
    const phi = hash2(i * 62 + 17, 1) * 2.677 - 1.337;
    const d = hash2(i * 4, 3);
    const x = -0.39 - 1.726 * d;
    const p: V = [x, 0.448, 0],
      end: V = [x - 0.521, 0.34 + 0.844 * cos(phi), 0.541 * sin(phi)];
    if (needles) {
      const n = f.near ? 6 : 3;
      for (let j = 0; j < n; j++) {
        const t = j / n;
        const q = mix(p, end, 0.37 + t * 0.614);
        spray(
          f,
          j % 2,
          q,
          add(q, [-0.27, 0.146 + 0.114 * d, 0.049 * sin(phi)]),
          [0.031, 0.189 * sin(j), 0.28 * cos(j)],
          [0, 0.061, 0],
          0.811 + 0.094 * d,
          3,
          0.22,
        );
      }
    } else f.tube(c, [p, mix(p, end, 0.65), end], [0.06, 0.048, 0.009], f.near ? 9 : 5);
  }
  settle(f);
}

export const logs = [
  ...[6, 10, 12].map((len) =>
    spec(
      'lumber-' + len,
      ['tank'],
      {},
      17,
      form('saw', [0, 1.3, 0], [len, 2.6, 2], (f) => stockade(f, len, len === 6)),
    ),
  ),
  spec(
    'fallen',
    ['tank'],
    {},
    21,
    form('root', [0, 1.3, 0], [6, 2.6, 2], (f) => fallen(f, false)),
  ),
  stand('lowbough', 6, 1.68, 2, 13, (f) => fallen(f, true)),
];

export function yardwood(raw: Placement) {
  const { chapter, p, len } = raw;
  if (p.type !== 'tank' || p.look !== 'logs') return false;
  const fallen = p.rot !== undefined && len <= 6;
  const a = fallen ? { ...raw, yaw: PI * 0.5 + 0.145 } : along(raw);
  if (len < 6 || (chapter === 'ch6a' && p.color === 0x9b7b56)) return false;
  const col = p.color ?? 0x654633;
  if (fallen) {
    furnish(a, logs[3], col);
    furnish(a, logs[4], col, 0, 0, 0.438);
  } else furnish(a, logs[len === 12 ? 2 : len === 10 ? 1 : 0], col);
  return true;
}
