import { hash2 } from '../../../shared/level';
import {
  ornament,
  settle,
  Construction,
  furnish,
  coated,
  timber,
  type Placement,
} from './surfaces';
import { nickel } from './joinery';
import { mixPaint, samplePath, spow, mix, type Paint, type V } from '../realism/forge';
import { ink, iron, brass, rub, chalk, plastic, sides } from '../realism/supply';
import { machined, oxide } from '../realism/workshop';
import { rubber, weave, steel } from '../realism/garments';

import { drape } from '../realism/linen';
import { drink } from './sundries';

const { sin, cos, PI } = Math;

import { linen } from './bedding';
import { F } from '../../../shared/level';
import { along } from './surfaces';
const tau = PI * 2;
const tube = machined(0x85867b),
  end = plastic(0x323433),
  oakStick = timber(0x865334),
  white = weave(0xe8dcc2);

export function folder(f: Construction) {
  // Two riveted U-frames with flat feet.
  const legs = f.near ? 11 : 6;
  for (const s of sides) {
    const x = 0.314 * s;
    const rear: V[] = [
      [x, 0.032, -0.363],
      [x, 0.07, -0.35],
      [x, 0.205, -0.132],
      [x, 0.365, 0.235],
      [x, 0.4, 0.314],
    ];
    const front: V[] = [
      [x + 0.032 * s, 0.033, 0.315],
      [x + 0.032 * s, 0.163, 0.163],
      [x + 0.032 * s, 0.384, -0.109],
      [x + 0.029 * s, 0.524, -0.237],
      [x, 0.869, -0.429],
      [x, 0.971, -0.489],
    ];
    for (const path of [front, rear]) {
      f.tube(tube, samplePath(path, f.near ? 4 : 1), 0.013, legs);
      const [cx, , cz] = path[0];
      f.block(end, [cx, 0.021, cz], [0.042, 0.042, 0.079], 0.008);
      f.tube(end, [path[0], mix(path[0], path[1], 0.81)], 0.0165, legs);
    }
    f.block(iron, [x + 0.014 * s, 0.257, 0.046], [0.052, 0.061, 0.041], 0.008);
    f.pin(brass, x + 0.043 * s, 0.257, 0.046, 0.011, 0);
    const arm: V[] = [
      [x + s * 0.03, 0.109, 0.248],
      [x + s * 0.03, 0.497, 0.198],
      [x + s * 0.03, 0.531, 0.174],
      [x + s * 0.03, 0.534, 0.12],
      [x + s * 0.03, 0.534, -0.246],
    ];
    f.tube(tube, arm, 0.012, legs);
    f.block(oakStick, [x + s * 0.033, 0.549, -0.014], [0.069, 0.031, 0.47], 0.011);
    if (f.near)
      for (const q of sides) f.pin(nickel, x + s * 0.033, 0.566, -0.014 + q * 0.175, 0.005, 1);
  }
  for (const [y, z] of [
    [0.041, -0.363],
    [0.045, 0.311],
    [0.398, 0.314],
    [0.967, -0.488],
  ])
    f.tube(
      tube,
      [
        [-0.348, y, z],
        [0.348, y, z],
      ],
      0.014,
      legs,
    );
  const arc = samplePath(
    [
      [0, 0.387, 0.328],
      [0, 0.411, 0.314],
      [0, 0.388, 0.251],
      [0, 0.319, 0.052],
      [0, 0.294, -0.116],
      [0, 0.334, -0.19],
      [0, 0.609, -0.308],
      [0, 0.878, -0.444],
      [0, 0.98, -0.489],
      [0, 0.966, -0.506],
    ],
    f.near ? 5 : 1,
  );
  const steps = arc.length - 1;
  function sling(x: number, j: number): V {
    const [, y, z] = arc[j],
      v = j / steps;
    const sag = sin(PI * v) * (1 - x * x);
    const crease = 0.0031 * sin(x * 14.23 + v * 2.109) + 0.0012 * cos(x * 43.4 - v * 4);
    return [x * 0.302, y - 0.036 * sag + crease, z - 0.019 * sag + crease * 0.59];
  }
  for (let i = 0; i < 11; i++) {
    const c = i % 2 === 0 ? linen(0.94) : white;
    const point = (u: number, v: number, t: number, j: number) => sling(((i + u) * 2) / 11 - 1, j);
    // A double face on the same positions is safe with backface culling.
    for (const reverse of [false, true]) f.surface(c, f.near ? 4 : 1, steps, point, { reverse });
  }
  if (f.near)
    for (const s of sides) {
      f.tube(
        linen(0.67),
        arc.map((_, i) => sling(s, i)),
        0.004,
        6,
      );
      f.tube(
        white,
        arc.map((_, i) => sling(s * 0.899, i)),
        0.0031,
        5,
      );
    }
}
export function chest(f: Construction) {
  const shell = coated(0.912),
    seal = rubber(0x484645),
    lid = plastic(0xd6d8c6);
  f.loft(
    shell,
    [
      [0, 0.254, 0.143],
      [0.021, 0.278, 0.151],
      [0.26, 0.308, 0.176],
      [0.276, 0.309, 0.176],
    ],
    f.near ? 30 : 12,
    true,
    ([x, y, z]) => [0.31 * spow(x / 0.31, 0.276), y, 0.177 * spow(z / 0.177, 0.272)],
  );
  f.block(darkStrip, [0, 0.271, 0], [0.637, 0.019, 0.364], 0.004);
  f.block(lid, [0, 0.308, 0], [0.642, 0.061, 0.371], 0.017);
  f.block(lid, [0, 0.337, 0], [0.604, 0.019, 0.32], 0.011);
  for (const s of sides) {
    f.block(seal, [s * 0.308, 0.227, 0], [0.028, 0.055, 0.185], 0.008);
    f.tube(
      lid,
      [
        [s * 0.31, 0.22, -0.06],
        [s * 0.34, 0.144, -0.086],
        [s * 0.34, 0.141, 0.086],
        [s * 0.31, 0.216, 0.06],
      ],
      0.009,
      6,
    );
    f.block(iron, [s * 0.225, 0.261, 0.179], [0.045, 0.131, 0.018], 0.004);
    f.block(silver, [s * 0.225, 0.258, 0.192], [0.036, 0.067, 0.017], 0.004);
    f.pin(brass, s * 0.225, 0.24, 0.204, 0.007);
    if (f.near) {
      const p: V = [s * 0.176, 0.346, 0];
      f.lathe(
        rub,
        p,
        1,
        [
          [0, 0.046],
          [0.003, 0.045],
        ],
        24,
      );
      f.lathe(
        lid,
        p,
        1,
        [
          [0, 0.049],
          [0.006, 0.047],
          [0.006, 0.044],
          [0, 0.042],
        ],
        24,
        false,
      );
    }
  }
  f.stamp(ink, 0, 0.194, 0.179, 0.121, 0.042);
  f.print(chalk, 'ICE', 0, 0.194, 0.181, 0.021);
}
const silver = machined(0xb6b6ae),
  darkStrip = oxide(0x333836);
export function beachBall(f: Construction) {
  const palette: Paint[] = [
    coated(1),
    plastic(0xede0c7),
    plastic(0xd9a132),
    plastic(0xeee5c9),
    plastic(0x447779),
    plastic(0xe1d5bc),
  ];
  const g = new Construction(f.near, {});
  const n = f.near ? 14 : 4;
  for (let k = 0; k < 6; k++) {
    function at(u: number, v: number): V {
      const a = ((k + u) * PI) / 3;
      const b = (v - 0.5) * 2.753;
      const r = 0.177 - 0.011 * (1 - sin(u * PI)) ** 3;
      return [r * sin(a) * cos(b), 0.177 * sin(b), r * cos(a) * cos(b)];
    }
    g.surface(palette[k], n, n * 2, at);
    if (f.near)
      g.tube(
        white,
        Array.from({ length: 27 }, (_, i) => at(0.006, i / 26)),
        0.0011,
        4,
      );
  }
  for (const s of sides) {
    g.oval(plastic(0xe8ddbb), [0, s * 0.171, 0], [0.038, 0.009, 0.038], n * 2, 6);
  }
  if (f.near) g.pin(ink, 0, 0.181, 0, 0.0051, 1);
  f.put(g.g, [0, 0.174, 0], 0.27, 0.54, 0.833);
  settle(f);
}

export function parasol(f: Construction, beach = false) {
  const g = new Construction(f.near, {}),
    r = beach ? 0.612 : 0.479;
  const n = beach ? 10 : 8;
  const core = darkStrip;
  g.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [-0.411, 0.009],
      [0.264, 0.009],
      [0.267, 0.017],
      [0.321, 0.013],
    ],
    f.n,
  );
  g.lathe(
    core,
    [0, 0, 0],
    1,
    [
      [0.293, 0.019],
      [0.32, 0.013],
      [0.341, 0.009],
    ],
    f.n,
  );

  for (let k = 0; k < n; k++) {
    const a = ((k + 1) * tau) / n,
      b = (k * tau) / n;
    const end = (v: number, phi: number): V => {
      const y = 0.301 - 0.202 * v * v - 0.067 * v + 0.019 * sin(phi * 2) * v;
      return [r * v * sin(phi), y, r * v * cos(phi)];
    };
    const p = end(1, b);
    const line = (u: number, v: number): V => {
      const t = 0.014 + 0.986 * v;
      const [x, y, z] = mix(end(t, b), end(t, a), u);
      const flap = 0.011 * cos(26 * u + v * 7 + k) * v ** 6 + 0.044 * sin(v * 5 + k);
      return [x, y + sin(u * PI) * (0.059 + flap) * t, z];
    };
    const dye = k % 2 && beach ? white : linen(k % 2 === 0 ? 0.964 : 0.84);
    for (const reverse of [true, false])
      g.surface(dye, f.near ? 10 : 3, f.near ? 11 : 3, line, { reverse });
    if (f.near) {
      g.tube(
        white,
        Array.from({ length: 17 }, (_, i) => line(i / 16, 1)),
        0.0029,
        5,
      );
      g.oval(steel(0x434740), p, [0.009, 0.011, 0.009], 7, 4);
    }
    g.tube(
      core,
      Array.from({ length: f.near ? 11 : 4 }, (_, i) => end(i / (f.near ? 10 : 3), b)),
      0.0037,
      5,
    );
    g.tube(core, [[0, 0.026, 0], end(0.521, b)], 0.0029, 5);
  }
  if (!beach) {
    const handle = Array.from({ length: 21 }, (_, i): V => [
      -0.052 + 0.052 * cos((i * PI) / 20),
      -0.413 - 0.052 * sin((i * PI) / 20),
      0,
    ]);
    g.tube(oakStick, handle, 0.0145, 8);
  } else
    g.lathe(
      brass,
      [0, -0.414, 0],
      1,
      [
        [-0.08, 0.017],
        [0.19, 0.015],
      ],
      8,
    );
  f.put(g.g, [0, 0, 0], -0.29, 0, beach ? 0.713 : 0.765);
  settle(f);
}
function flipFlop(f: Construction, s: number) {
  const sole = plastic(0x36342f);
  const g = new Construction(f.near, {});
  g.loft(
    sole,
    [
      [0, 0.047, 0.132],
      [0.009, 0.054, 0.142],
      [0.018, 0.052, 0.141],
    ],
    24,
    true,
    ([x, y, z]) => [x * (0.897 + z * 0.84) + s * z * 0.027, y + 0.016 * (z / 0.14) ** 4, z],
  );
  for (const q of sides)
    g.cord(
      coated(1.1),
      [
        [q * 0.032, 0.017, -0.046],
        [q * 0.039, 0.049, -0.018],
        [q * 0.03, 0.058, 0.024],
        [0.012 * s, 0.051, 0.081],
        [0.012 * s, 0.023, 0.086],
      ],
      0.0058,
    );
  f.put(g.g, [s * 0.086, 0, 0.056 * s], s * 0.293 + 0.23, 0, 0, 1);
}
function packing(f: Construction) {
  chest(f);
  if (f.near) {
    const g = new Construction(f.near, {});
    drape(g, 0xb56d50, [0, 0.351, 0.081], 0.319, 0.274, 0.252, 7);
    f.put(g.g, [-0.119, 0, 0], PI);
  }
  drink(f, [0.196, 0.351, 0.049], -0.852, 0x378f87, 'water', 0, false, 0.61);
}
export const seafront = [
  ornament('sling', 0.8, 1.016, 1.053, 8, folder),
  ornament('icebox', 0.72, 0.374, 0.42, 7, chest),
  ornament('volley', 0.389, 0.389, 0.389, 6, beachBall),
  ornament('brolly', 1.54, 1.05, 1.39, 8, (f) => parasol(f)),
  ornament('parasol', 1.73, 1.46, 1.49, 9, (f) => parasol(f, true)),
  ornament('sandals', 0.46, 0.09, 0.53, 4, (f) => {
    for (const s of sides) flipFlop(f, s);
    settle(f);
  }),
  ornament('packing', 0.75, 0.658, 0.585, 9, packing),
];

export function holiday(raw: Placement) {
  const { p } = raw;
  if (
    (raw.chapter !== 'ch6a' && raw.chapter !== 'ch5b') ||
    p.type !== 'bench' ||
    p.look ||
    raw.floor !== F.DIRT ||
    raw.len !== 4
  )
    return false;
  let a = along(raw);
  // The long axis stays aligned with cover. The seat front faces the water.
  if (p.w > p.d && cos(a.yaw) < 0) a = { ...a, yaw: a.yaw + PI };
  if (p.w < p.d && sin(a.yaw) > 0) a = { ...a, yaw: a.yaw + PI };
  const [chair, box, ball, brolly, umbrella, sandals, basket] = seafront;
  const dye = mixPaint(p.color ?? 0x4f8b8e, 0x826544, 0.293);
  const k = hash2(p.x * 9 + 4, p.z * 19);
  for (const s of sides) {
    const u = k > 0.44 ? 1.383 : 0.756;
    furnish(a, chair, dye, u * s, 0.021, 0.0, -s * (0.059 + 0.236 * k));
    if (k < 0.44 && s === -1) furnish(a, chair, 0x43565f, -1.596, -0.088, 0, 0.026);
    if (s === 1 && k > 0.343) furnish(a, sandals, dye, u, 0.643, 0, -0.68);
  }
  furnish(
    a,
    k > 0.279 ? basket : box,
    k > 0.34 ? 0x497778 : 0xa34925,
    k > 0.536 ? 0.197 : -0.044,
    k > 0.536 ? 0.304 : 0.088,
    0,
    -0.14 + k * 0.27,
  );
  if (k > 0.536) furnish(a, umbrella, 0x466365, -0.391, -0.352, 0, 0.071);
  else furnish(a, ball, 0xba4534, 0.407, 0.622, 0, 0.83);
  if (k < 0.431) furnish(a, brolly, dye, 1.576, -0.094, 0, 0.124);
  return true;
}
