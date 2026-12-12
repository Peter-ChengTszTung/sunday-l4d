import {
  spec,
  form,
  settle,
  Construction,
  furnish,
  coated,
  glass,
  lit,
  type Placement,
} from './surfaces';
import { nickel, brushed } from './joinery';
import { M, samplePath, type Point, type Paint, type V } from '../realism/forge';
import { Supply, ink, iron, brass, rub, sides } from '../realism/supply';

import { rubber } from '../realism/garments';

const { sin, cos, PI } = Math;
import { industrial, blackIron, ash } from './bogie';
import { beam } from './cargo';
import { staple } from './hillline';

const tau = 2 * PI;
const white = industrial(0xcac5b4);

import { retro, creamTape } from './roadworks';

const signal = retro(0xb03220),
  handle = industrial(0xaf3824);

import { rim } from './reservoirs';
const gasket = industrial(0x322e2a);
import { profile } from './joinery';

import { civicPaint, type RoadLabel } from '../realism/ledger';

const concrete: Paint = [0x8a8273, M.stone];
const galvanised = industrial(0x747975),
  char = industrial(0x363837),
  ochre = industrial(0xd19538);
const yellow = retro(0xe5b346);

// Keep the face and rolled edges in register on the octagon and the
// pedestrian diamond. Backplate, gussets and bolts are real geometry.
export function enamel(
  f: Supply,
  key: RoadLabel,
  p: Point,
  w: number,
  h: number,
  shape: 'stop' | 'crosswalk' | 'rect' = 'rect',
) {
  const [x, y, z] = p;
  const corners =
    shape === 'rect'
      ? [
          [0, 0],
          [0, 1],
          [1, 1],
          [1, 0],
        ]
      : shape === 'stop'
        ? [
            [0.293, 0],
            [0, 0.293],
            [0, 0.707],
            [0.293, 1],
            [0.707, 1],
            [1, 0.707],
            [1, 0.293],
            [0.707, 0],
          ]
        : [
            [0.5, 0],
            [0, 0.5],
            [0.5, 1],
            [1, 0.5],
          ];
  const at = (u: number, v: number, d: number): V => [x + (u - 0.5) * w, y + (0.5 - v) * h, z + d];
  const j = corners.map(([u, v]) => f.vertex(at(u, v, 0), [0, 0, 1], civicPaint(key, u, v)));
  for (let i = 1; i < j.length - 1; i++) f.tri(j[0], j[i], j[i + 1]);
  const back = corners.map(([u, v]) => at(u, v, -0.026));
  f.face(galvanised, back, [0, 0, -1]);
  for (let i = 0; i < j.length; i++) {
    const a = (i + 1) % j.length;
    f.face(brushed, [f.get(j[i]), back[i], back[a], f.get(j[a])]);
  }
}
export function foundation(f: Construction, width: number, h: number, rad: number) {
  const r = width * 0.5;
  f.loft(
    concrete,
    [
      [0, r, r, 0, 0, 0.277],
      [h - 0.044, r, r, 0, 0, 0.277],
      [h, r - 0.029, r - 0.029, 0, 0, 0.251],
    ],
    f.near ? 28 : 10,
  );
  f.block(blackIron, [0, h + 0.013, 0], [width * 0.747, 0.027, width * 0.747], 0.011);
  f.block(galvanised, [0, h + 0.043, 0], [width * 0.714, 0.042, width * 0.713], 0.017);
  const n = f.near ? 18 : 8;
  f.lathe(
    ash,
    [0, h, 0],
    1,
    [
      [0.053, rad * 1.81],
      [0.091, rad * 1.833],
      [0.099, rad * 1.468],
      [0.16, rad * 1.372],
      [0.191, rad],
    ],
    n,
  );
  for (let s of sides)
    for (let q of sides) {
      const p: V = [0.272 * s * width, h + 0.064, 0.272 * q * width];
      f.lathe(
        iron,
        p,
        1,
        [
          [-0.013, 0.028],
          [0.024, 0.027],
        ],
        6,
      );
      if (f.near)
        f.lathe(
          brushed,
          p,
          1,
          [
            [0.017, 0.016],
            [0.04, 0.014],
          ],
          9,
        );
    }
}
function backPost(f: Construction, traffic: boolean) {
  const r = traffic ? 0.079 : 0.049;
  foundation(f, traffic ? 0.712 : 0.547, traffic ? 0.336 : 0.243, r);
  // Telescoping mast, clamping collar, connector box and raised toe.
  f.lathe(
    traffic ? coated() : brushed,
    [0, 0, 0],
    1,
    [
      [0.296, r * 1.256],
      [0.874, r * 1.202],
      [0.926, r],
      [2.014, r],
      [2.116, r * 0.881],
      [traffic ? 3.21 : 2.873, r * 0.881],
    ],
    f.n,
  );
  for (let h of [0.598, 0.782]) {
    f.lathe(
      traffic ? yellow : creamTape,
      [0, h, 0],
      1,
      [
        [-0.041, r * 1.261],
        [0.044, r * 1.25],
      ],
      f.n,
    );
  }
  f.lathe(
    blackIron,
    [0, 0.929, 0],
    1,
    [
      [-0.023, r * 1.313],
      [0.051, r * 1.231],
    ],
    f.n,
  );
  f.lathe(
    ash,
    [0, 1.975, 0],
    1,
    [
      [-0.056, r * 1.159],
      [0.016, r * 1.159],
    ],
    f.n,
  );
  if (traffic) {
    f.block(ash, [0.112, 1.196, 0], [0.17, 0.391, 0.233], 0.017);
    f.block(coated(), [0.122, 1.186, 0.123], [0.151, 0.349, 0.049], 0.015);
    enamel(f, 'supply', [0.122, 1.228, 0.174], 0.124, 0.167);
    f.lathe(
      iron,
      [0.112, 1.021, 0],
      1,
      [
        [-0.059, 0.033],
        [0, 0.033],
      ],
      f.n,
    );
    f.tube(
      rub,
      samplePath(
        [
          [0.112, 1.014, 0],
          [0.116, 0.902, -0.099],
          [0.084, 0.64, -0.167],
          [0.004, 0.343, -0.161],
        ],
        f.near ? 7 : 3,
      ),
      0.012,
      f.near ? 9 : 6,
    );
    f.pin(brass, 0.122, 1.093, 0.149, 0.019);
  } else if (f.near) {
    for (let i = 0; i < 9; i++) f.pin(iron, 0, 1.879 - i * 0.094, r, 0.007);
  }
}
export const roadTypes = ['stop', 'crosswalk', 'speed', 'traffic_light'] as const;
function streetMark(f: Construction, kind: number) {
  const id = roadTypes[kind];
  backPost(f, kind === 3);
  if (id !== 'traffic_light') {
    for (let s of sides) {
      f.block(ash, [0, 2.566 + 0.232 * s, 0.073], [0.327, 0.067, 0.063], 0.009);
      f.lathe(
        galvanised,
        [0, 2.566 + 0.232 * s, 0.01],
        1,
        [
          [-0.026, 0.064],
          [0.027, 0.064],
        ],
        f.n,
      );
      if (f.near) {
        f.pin(nickel, 0, 2.566 + 0.232 * s, 0.14, 0.017);
        for (let k of sides) f.pin(ash, 0.124 * k, 2.566 + 0.232 * s, 0.046, 0.013);
      }
    }
    const w = id === 'stop' ? 0.924 : id === 'speed' ? 0.773 : 1.111;
    enamel(f, id, [0, 2.566, 0.128], w, id === 'speed' ? 0.947 : w, id === 'speed' ? 'rect' : id);
    return;
  }
  const y = 2.796;
  f.block(gasket, [0, y, 0.099], [0.514, 1.234, 0.093], 0.047);
  f.block(blackIron, [0, y, 0.156], [0.46, 1.198, 0.052], 0.021);
  f.block(ochre, [0, y, 0.174], [0.421, 1.128, 0.033], 0.014);
  for (let s of sides) {
    f.block(ash, [s * 0.189, y, 0.042], [0.041, 1.104, 0.075], 0.013);
    f.block(ash, [0, y + s * 0.442, 0.044], [0.364, 0.062, 0.123], 0.016);
    f.pin(brass, 0.199 * s, y + 0.541, 0.192, 0.012);
  }
  for (let j = 0; j < 3; j++) {
    const h = y + (1 - j) * 0.355;
    const r = 0.137;
    f.block(char, [0, h, 0.246], [0.364, 0.351, 0.144], 0.041);
    f.lathe(
      ash,
      [0, h, 0.319],
      2,
      [
        [-0.03, 0.156],
        [0.011, 0.161],
        [0.031, 0.161],
        [0.049, 0.131],
      ],
      f.n,
    );
    const color: Paint = j === 0 ? [0xf7391a, M.blinker] : glass(j === 1 ? 0x633b10 : 0x0f4628);
    f.lathe(
      color,
      [0, h, 0.36],
      2,
      [
        [-0.011, r],
        [0.008, r * 0.926],
        [0.024, r * 0.816],
        [0.031, r * 0.59],
        [0.033, 0.033],
      ],
      f.n,
    );
    rim(f, blackIron, [0, h, 0.366], r, 0.029, 0.011, f.n, 2);
    // Rolled sun hood receding toward the lower quadrants.
    const hood = (u: number, v: number, d: number): V => {
      const a = (u - 0.5) * 3.88;
      return [sin(a) * d, h + d * cos(a), 0.332 + v * (0.186 + 0.064 * cos(a))];
    };
    const m = f.near ? 22 : 9;
    f.surface(blackIron, m, 1, (u, v) => hood(u, v, 0.164), { reverse: true });
    f.surface(ink, m, 1, (u, v) => hood(u, v, 0.154));
    f.surface(ash, m, 1, (u, v) => hood(u, 1, 0.154 + 0.01 * v));
    for (let u of [0, 1]) {
      f.surface(gasket, 1, 1, (a, b) => hood(u, a, 0.154 + 0.01 * b), { reverse: u === 0 });
    }
    if (f.near)
      for (let u of sides)
        for (let v of sides) f.pin(nickel, 0.146 * u, h + 0.137 * v, 0.319, 0.008);
  }
  f.orient();
}
export const wayPosts = roadTypes.map((id, i) =>
  spec(
    'sign-' + id,
    ['beacon'],
    {},
    16,
    form('mast', [0, 1.776, 0], [1.154, 3.552, 1.243], (f) => streetMark(f, i)),
  ),
);

export function roadside(a: Placement) {
  const { p } = a;
  if (p.type !== 'beacon') return false;
  if (p.look === 'telescope') {
    // Follow the bend of the beach on the eastern end of the promenade.
    a.yaw = (p.rot ?? 0) - (a.chapter === 'ch6a' && p.x === 246 && p.z === 31 ? 0.417 : 0);
    furnish(a, viewers, p.color ?? 0x366c65);
    return true;
  }
  if (!p.look) {
    const i =
      a.chapter === 'ch1'
        ? 0
        : a.chapter === 'ch2'
          ? 1
          : a.chapter === 'ch3'
            ? p.lv
              ? 6
              : p.z < 64
                ? 2
                : 4
            : a.chapter === 'ch4'
              ? 3
              : 5;
    if (i === 1) a.fixtures = [[[0, 2.938, 0], 0.918, 0xff4834]];
    if (i === 2 || i === 5) a.yaw = 0;
    furnish(a, supports[i], i === 4 ? 0x435449 : 0x4c5252);
    return true;
  }
  if (p.look === 'traffic_sign_kit') {
    const index = roadTypes.findIndex((k) => k === p.skin);
    if (index < 0) return false;
    a.yaw = p.rot ?? 0;
    if (index === 3) a.fixtures = [[[0, 3.151, 0.422], 0.952, 0xff361d]];
    furnish(a, wayPosts[index], 0x405953);
    return true;
  }
  return false;
}

// A coin-operated shore viewer. Positive Z looks to sea. The binocular
// casting tips about the horizontal axle with the eye cups facing inland.
function seaward(f: Construction) {
  foundation(f, 1.185, 0.341, 0.114);
  f.block(blackIron, [0, 0.162, -0.592], [0.671, 0.248, 0.037], 0.014);
  const plaque = new Construction(f.near, {});
  enamel(plaque, 'pillow', [0, 0, 0.013], 0.631, 0.212);
  f.put(plaque.g, [0, 0.169, -0.623], PI);
  f.lathe(
    coated(0.755),
    [0, 0, 0],
    1,
    [
      [0.404, 0.316],
      [0.443, 0.324],
      [0.46, 0.281],
      [0.537, 0.245],
      [0.671, 0.146],
      [1.124, 0.122],
      [1.172, 0.155],
      [1.244, 0.158],
    ],
    f.n,
  );
  rim(f, nickel, [0, 0.452, 0], 0.306, 0.036, 0.016, f.n);
  rim(f, brass, [0, 1.114, 0], 0.139, 0.044, 0.016, f.n);
  const pay = new Construction(f.near, {});
  pay.block(ash, [0, 0.914, 0.102], [0.297, 0.404, 0.211], 0.021);
  pay.block(coated(), [0, 0.915, 0.217], [0.286, 0.384, 0.08], 0.025);
  pay.block(iron, [0, 0.968, 0.262], [0.246, 0.208, 0.037], 0.015);
  enamel(pay, 'coin', [-0.031, 0.968, 0.312], 0.141, 0.146);
  pay.block(nickel, [0.078, 0.975, 0.291], [0.046, 0.146, 0.041], 0.008);
  pay.block(rub, [0.078, 0.976, 0.315], [0.011, 0.109, 0.016], 0.004);
  pay.lathe(
    brass,
    [0.072, 0.806, 0.239],
    2,
    [
      [0, 0.031],
      [0.039, 0.031],
    ],
    f.n,
  );
  pay.block(ink, [0.073, 0.806, 0.28], [0.011, 0.037, 0.012]);
  pay.block(blackIron, [-0.047, 0.806, 0.258], [0.113, 0.047, 0.021], 0.009);
  pay.block(brushed, [-0.047, 0.834, 0.273], [0.112, 0.018, 0.051], 0.005);
  f.put(pay.g, [0, 0, 0], PI);
  // Heavy cradle with cast trunnions.
  f.block(ash, [0, 1.214, 0], [0.517, 0.111, 0.222], 0.036);
  for (let s of sides) {
    f.tube(
      coated(),
      samplePath(
        [
          [0.12 * s, 1.225, 0],
          [0.241 * s, 1.273, 0],
          [0.27 * s, 1.355, 0],
          [0.27 * s, 1.567, 0],
        ],
        f.near ? 4 : 2,
      ),
      0.051,
      f.near ? 14 : 7,
    );
    f.lathe(
      ash,
      [s * 0.267, 1.553, 0],
      0,
      [
        [-0.081, 0.119],
        [0.081, 0.119],
      ],
      f.n,
    );
    f.lathe(
      brass,
      [s * 0.344, 1.553, 0],
      0,
      [
        [-0.023, 0.059],
        [0.026, 0.059],
      ],
      8,
    );
  }
  const g = new Construction(f.near, {});
  g.block(coated(), [0, 0, 0.021], [0.427, 0.248, 0.471], 0.061);
  g.block(blackIron, [0, -0.012, -0.215], [0.42, 0.183, 0.056], 0.027);
  const steelShell = industrial(0xb4b7aa);
  for (let i of sides) {
    const x = 0.118 * i;
    g.lathe(
      steelShell,
      [x, 0, 0.035],
      2,
      [
        [-0.272, 0.09],
        [-0.221, 0.129],
        [-0.112, 0.14],
        [0.16, 0.139],
        [0.257, 0.133],
        [0.336, 0.126],
        [0.354, 0.113],
      ],
      f.near ? 32 : 13,
    );
    g.lathe(
      coated(),
      [x, 0, 0.254],
      2,
      [
        [-0.051, 0.127],
        [-0.017, 0.141],
        [0.072, 0.14],
        [0.099, 0.129],
      ],
      f.n,
    );
    g.lathe(
      rub,
      [x, 0, 0.37],
      2,
      [
        [-0.049, 0.127],
        [0, 0.132],
        [0.044, 0.128],
        [0.052, 0.112],
        [0.052, 0.103],
        [-0.024, 0.094],
      ],
      f.near ? 33 : 13,
      false,
      true,
    );
    g.lathe(
      glass(0x204754),
      [x, 0, 0.377],
      2,
      [
        [-0.011, 0.109],
        [0.021, 0.094],
        [0.026, 0.061],
        [0.028, 0.041],
      ],
      f.n,
    );
    rim(g, brushed, [x, 0, 0.408], 0.117, 0.017, 0.009, f.n, 2);
    const q = i * 0.086;
    g.lathe(
      ash,
      [q, 0, -0.272],
      2,
      [
        [-0.086, 0.071],
        [-0.027, 0.074],
        [0.017, 0.084],
        [0.069, 0.08],
      ],
      f.n,
    );
    g.lathe(
      rubber(0x181e1f),
      [q, 0, -0.351],
      2,
      [
        [-0.063, 0.072],
        [-0.049, 0.087],
        [-0.014, 0.071],
        [0.028, 0.079],
        [0.034, 0.049],
        [-0.046, 0.054],
      ],
      f.n,
      false,
      true,
    );
    g.lathe(
      glass(0x335055),
      [q, 0, -0.374],
      2,
      [
        [-0.021, 0.061],
        [-0.018, 0.08],
        [0.034, 0.06],
      ],
      f.n,
    );
    const grip = samplePath(
      [
        [0.18 * i, 0.034, -0.073],
        [0.344 * i, 0.041, -0.171],
        [0.393 * i, -0.061, -0.192],
        [0.379 * i, -0.241, -0.18],
        [0.265 * i, -0.263, -0.084],
      ],
      f.near ? 4 : 2,
    );
    g.tube(ash, grip, 0.022, f.near ? 10 : 6);
    g.tube(blackIron, grip.slice(f.near ? 7 : 3, f.near ? 13 : 7), 0.032, f.near ? 13 : 7);
    if (f.near) {
      g.oval(glass(0x748e98), [x + 0.039, 0.042, 0.403], [0.019, 0.009, 0.004], 11, 6);
      g.pin(brass, 0.181 * i, 0.123, -0.064, 0.014, 1);
    }
  }
  g.lathe(
    brass,
    [0, 0.155, -0.053],
    1,
    [
      [-0.039, 0.042],
      [0.047, 0.043],
    ],
    f.n,
  );
  g.lathe(
    ash,
    [0, 0.206, -0.053],
    1,
    [
      [-0.021, 0.071],
      [0.023, 0.073],
    ],
    f.n,
  );
  f.put(g.g, [0, 1.558, 0], 0, -0.172);
  f.orient();
}
export const viewers = spec(
  'shore-binoculars',
  ['beacon'],
  {},
  12,
  form('view', [0, 0.94, 0], [1.198, 1.88, 1.289], seaward),
);

export const poleTypes = [
  'marker',
  'pad',
  'gantry',
  'ground',
  'tower',
  'weather',
  'breather',
] as const;
function pole(f: Construction, j: number) {
  const h = j === 2 ? 3.145 : j === 1 ? 2.788 : j === 4 ? 2.756 : 3.051;
  const foot = j === 2 ? 0.969 : 1.117;
  foundation(f, foot, 0.497, 0.144);
  const coating = j === 1 ? white : coated();
  f.lathe(
    coating,
    [0, 0, 0],
    1,
    [
      [0.557, 0.206],
      [0.812, 0.176],
      [0.979, 0.15],
      [1.12, 0.124],
      [1.296, 0.122],
      [h - 0.127, 0.094],
      [h, 0.101],
    ],
    f.n,
  );
  for (let y of [0.822, 1.241, 2.321]) {
    const r = y < 1 ? 0.189 : y < 2 ? 0.138 : 0.119;
    f.lathe(
      ash,
      [0, y, 0],
      1,
      [
        [-0.036, r],
        [0.036, r],
      ],
      f.n,
    );
    if (f.near) rim(f, brushed, [0, y + 0.021, 0], r, 0.024, 0.012, f.n);
  }
  if (j === 1)
    for (let y of [1.564, 2.098])
      f.lathe(
        handle,
        [0, y, 0],
        1,
        [
          [-0.116, 0.127],
          [0.117, 0.122],
        ],
        f.n,
      );
  for (let s of sides) {
    const g = new Construction(f.near, {});
    g.block(ash, [0, 0.967, 0.136], [0.197, 0.261, 0.063], 0.013);
    g.block(coated(0.784), [0, 0.967, 0.171], [0.161, 0.236, 0.031], 0.009);
    if (f.near) {
      for (let i of [-0.091, 0.091]) g.pin(nickel, 0, 0.967 + i, 0.187, 0.012);
      g.serial(0, 0.917, 0.189);
    }
    f.put(g.g, [0, 0, 0], (s * PI) / 2);
  }
  // Four triangular hold-downs. Base centres are left free of the
  // fasteners holding the steel to the concrete pad.
  for (let i = 0; i < 4; i++) {
    const g = new Construction(f.near, {});
    profile(g, ash, ash, 0, 0.039, [
      [0.561, 0.121],
      [0.561, 0.314],
      [0.594, 0.311],
      [0.762, 0.151],
    ]);
    f.put(g.g, [0, 0, 0], (i * PI) / 2);
  }
  if (j === 1 || j === 4) {
    // Perimeter markers and work-light towers.
    if (j === 1) {
      f.lathe(
        gasket,
        [0, h, 0],
        1,
        [
          [-0.037, 0.121],
          [0.059, 0.164],
          [0.096, 0.165],
        ],
        f.n,
      );
      f.lathe(
        [0xff4133, M.blinker],
        [0, h, 0],
        1,
        [
          [0.082, 0.108],
          [0.229, 0.111],
          [0.279, 0.091],
          [0.296, 0.047],
        ],
        f.n,
      );
      rim(f, ash, [0, h + 0.242, 0], 0.133, 0.022, 0.014, f.n);
      for (let k = 0; k < 5; k++) {
        const a = (tau * k) / 5;
        f.lathe(
          ash,
          [0.138 * sin(a), h, 0.138 * cos(a)],
          1,
          [
            [0.069, 0.012],
            [0.254, 0.012],
          ],
          6,
        );
      }
      f.lathe(
        ash,
        [0, h + 0.292, 0],
        1,
        [
          [-0.012, 0.067],
          [0.021, 0.068],
        ],
        f.n,
      );
    } else {
      f.block(coated(0.737), [0, h, 0], [0.965, 0.079, 0.099], 0.014);
      for (let s of sides) {
        const g = new Construction(f.near, {});
        g.block(ash, [0, 0, 0], [0.382, 0.266, 0.223], 0.046);
        g.block(blackIron, [0, 0, 0.098], [0.402, 0.279, 0.094], 0.021);
        g.block(lit(0xffd690), [0, 0, 0.139], [0.359, 0.234, 0.031], 0.013);
        if (f.near) {
          g.vents(0, 0, -0.119, 0.245, 0.179, 4, iron);
          for (let q of [-0.077, 0, 0.077]) g.block(ash, [q, 0, 0.161], [0.009, 0.235, 0.011]);
        }
        f.put(g.g, [s * 0.248, h + 0.106, 0.062], 0.336 * s, 0.471);
        f.tube(
          rub,
          [
            [0.281 * s, h + 0.02, -0.081],
            [0.28 * s, h - 0.19, -0.071],
            [0.109 * s, h - 0.342, -0.048],
          ],
          0.023,
          f.n,
        );
      }
    }
    f.block(ash, [0, 1.32, 0.137], [0.273, 0.504, 0.187], 0.024);
    enamel(f, 'supply', [0, 1.324, 0.256], 0.212, 0.288);
    f.tube(
      rub,
      [
        [0, 1.209, 0.136],
        [0, 0.67, 0.226],
        [0, 0.447, 0.442],
      ],
      0.023,
      f.n,
    );
  } else if (j === 2) {
    f.block(ash, [0, h, 0], [0.58, 0.134, 0.356], 0.018);
    for (let s of sides) {
      beam(f, coated(), [0, h - 0.436, 0], [s * 0.256, h - 0.044, 0], 0.087, 0.092);
      f.pin(brass, s * 0.181, h + 0.064, 0.109, 0.026, 1);
      f.pin(brass, s * 0.181, h + 0.064, -0.109, 0.026, 1);
    }
    for (let y of [1.727, 1.901, 2.076])
      f.lathe(
        yellow,
        [0, y, 0],
        1,
        [
          [-0.039, 0.127],
          [0.043, 0.127],
        ],
        f.n,
      );
  } else if (j === 3) {
    // Heavy eyes for the radio tower guy wires.
    f.lathe(
      blackIron,
      [0, h, 0],
      1,
      [
        [-0.131, 0.141],
        [0.021, 0.139],
        [0.059, 0.111],
      ],
      f.n,
    );
    rim(f, nickel, [0, h + 0.166, 0], 0.159, 0.064, 0.041, f.n, 2);
    f.lathe(
      signal,
      [0, h - 0.411, 0],
      1,
      [
        [-0.09, 0.126],
        [0.089, 0.121],
      ],
      f.n,
    );
    staple(f, [0, 1.388, 0], [0, 2.15, 0], [0, 0, 0.294], brushed, 0.025);
  } else if (j === 5) {
    // A rotating three-cup anemometer shares the axial fan clock.
    f.lathe(
      brushed,
      [0, h, 0],
      1,
      [
        [-0.134, 0.065],
        [0.361, 0.051],
      ],
      f.n,
    );
    f.lathe(
      blackIron,
      [0, h, 0],
      1,
      [
        [0.285, 0.088],
        [0.447, 0.082],
      ],
      f.n,
    );
    const rotor: Paint = [0xe0e2d4, M.fan];
    for (let n = 0; n < 3; n++) {
      const g = new Construction(f.near, {});
      g.tube(
        rotor,
        [
          [0.066, 0, 0],
          [0.494, 0, 0],
        ],
        0.013,
        7,
      );
      g.lathe(
        rotor,
        [0.477, 0, 0],
        2,
        [
          [-0.116, 0.039],
          [-0.088, 0.079],
          [-0.049, 0.106],
          [0.033, 0.124],
          [0.034, 0.108],
          [-0.017, 0.098],
          [-0.069, 0.069],
          [-0.091, 0.038],
        ],
        f.n,
        false,
        true,
      );
      f.put(g.g, [0, h + 0.364, 0], (n * tau) / 3);
    }
    f.block(white, [0, 1.912, 0.114], [0.451, 0.529, 0.361], 0.014);
    f.vents(0, 1.915, 0.296, 0.399, 0.446, 9, white);
    f.tube(
      rub,
      [
        [0, 1.831, 0.186],
        [0, 1.32, 0.291],
        [0.127, 0.886, 0.207],
        [0.164, 0.474, 0.237],
      ],
      0.036,
      f.n,
    );
  } else if (j === 6) {
    // Breather cap on the elevated reservoir.
    f.lathe(
      coated(0.748),
      [0, h, 0],
      1,
      [
        [-0.219, 0.102],
        [-0.168, 0.159],
        [0.054, 0.156],
        [0.062, 0.081],
      ],
      f.n,
    );
    for (let i = 0; i < 6; i++)
      rim(f, ash, [0, h - 0.154 + i * 0.041, 0], 0.189, 0.023, 0.021, f.n);
    f.lathe(
      iron,
      [0, h + 0.066, 0],
      1,
      [
        [-0.013, 0.228],
        [0.047, 0.226],
        [0.096, 0.064],
      ],
      f.n,
    );
  } else {
    for (let y of [2.295, 2.677]) {
      f.block(blackIron, [0, y, 0.052], [0.472, 0.079, 0.179], 0.014);
      f.lathe(
        brass,
        [0, y, 0],
        1,
        [
          [-0.072, 0.114],
          [0.072, 0.114],
        ],
        f.n,
      );
    }
    f.lathe(
      galvanised,
      [0, h, 0],
      1,
      [
        [-0.052, 0.125],
        [0.079, 0.117],
        [0.104, 0.042],
      ],
      f.n,
    );
  }
  f.orient();
  settle(f);
}
export const supports = poleTypes.map((id, k) =>
  spec(
    'pole-' + id,
    ['beacon'],
    {},
    14,
    form('staff', [0, 1.795, 0], [1.243, 3.59, 1.243], (f) => pole(f, k)),
  ),
);
