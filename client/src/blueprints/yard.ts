// The loose objects made here are also part of the colliding loads.
// Construction uses the floor as the local datum. No pickups are
// represented by these decorative containers.
import { hash2 } from '../../../shared/level';
import {
  spec,
  form,
  Construction,
  furnish,
  coated,
  glass,
  timber,
  type Placement,
} from './surfaces';
import { brushed, pitch, trim, carton } from './joinery';
import { M, mixPaint, samplePath, add, type Point, type Paint, type V } from '../realism/forge';
import { Supply, iron, brass, rub, paper, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';
import { rubber } from '../realism/garments';
import { imprint, inkplate, printed } from '../realism/imprint';

const { sin, cos, sqrt, floor, round, PI } = Math;

import { skid } from './shelter';
import { puddle } from './canteen';

import { dialFace } from './panel';
const rust: Paint = [0x805136, M.rust],
  seamMetal = oxide(0x746d61);
export function hose(f: Supply) {
  const path: V[] = [];
  const n = f.near ? 39 : 18;
  const l = round(6.75 * n);
  // Successive turns ride up over the one below, then fall to a
  // flattened section where the brass collar has come to rest.
  for (let j = 0; j <= l; j++) {
    const t = j / l,
      a = 2 * PI * 6.75 * t;
    const r = 0.213 + 0.074 * t + 0.019 * sin(2 * a + 0.592) + 0.011 * sin(4 * a + t * 3);
    path.push([0.017 * sin(a * 0.3) + r * sin(a), 0.0162 + 0.201 * t, r * cos(a)]);
  }
  const p = path[l];
  const exit = samplePath(
    [
      p,
      [-0.273, 0.198, 0.154],
      [-0.087, 0.169, 0.324],
      [0.125, 0.126, 0.342],
      [0.329, 0.061, 0.261],
      [0.36, 0.026, 0.149],
      [0.355, 0.029, 0.051],
    ],
    f.near ? 6 : 2,
  );
  f.tube(coated(), [...path, ...exit.slice(1)], 0.0162, f.near ? 9 : 6);
  f.lathe(
    iron,
    [0, 0.019, 0.211],
    0,
    [
      [-0.061, 0.019],
      [0.046, 0.019],
    ],
    9,
  );
  f.lathe(
    brass,
    [0.355, 0.029, 0.051],
    2,
    [
      [-0.157, 0.021],
      [-0.144, 0.021],
      [-0.122, 0.017],
      [-0.083, 0.018],
      [-0.071, 0.023],
      [-0.061, 0.024],
      [-0.049, 0.019],
      [0.021, 0.019],
    ],
    f.n,
  );
  f.lathe(
    rub,
    [0.355, 0.029, 0.051],
    2,
    [
      [-0.145, 0.029],
      [-0.109, 0.027],
      [-0.099, 0.029],
      [-0.082, 0.023],
    ],
    f.n,
  );
  f.lathe(
    pitch,
    [0.355, 0.029, 0.051],
    2,
    [
      [-0.158, 0.014],
      [-0.156, 0.014],
    ],
    f.n,
  );
  if (f.near)
    for (let j = 0; j < 5; j++)
      f.lathe(
        brass,
        [0.355, 0.029, 0.051],
        2,
        [
          [-0.046 + j * 0.011, 0.019],
          [-0.041 + j * 0.011, 0.021],
          [-0.039 + j * 0.011, 0.019],
        ],
        12,
        false,
      );
}
export function solvent(f: Supply, p: Point, a: number, first = true) {
  const g = new Construction(f.near, {});
  const body = first ? coated() : oxide(0x6b7255);
  g.loft(
    body,
    [
      [0, 0.142, 0.081, 0, 0, 0.281],
      [0.013, 0.158, 0.088, 0, 0, 0.262],
      [0.035, 0.154, 0.081, 0, 0, 0.261],
      [0.314, 0.154, 0.081, 0, 0, 0.252],
      [0.337, 0.15, 0.079, 0, 0, 0.26],
      [0.366, 0.126, 0.072, 0.017, 0, 0.257],
      [0.377, 0.051, 0.066, 0.083, 0, 0.412],
    ],
    f.near ? 36 : 12,
  );
  for (const s of sides) {
    for (let i = 0; i < 4; i++)
      g.block(body, [0.036, 0.094 + i * 0.063, 0.08 * s], [0.192, 0.016, 0.016], 0.007);
    g.block(body, [-0.094, 0.178, 0.081 * s], [0.039, 0.235, 0.017], 0.008);
    if (f.near) {
      const side = new Supply(true);
      imprint(side, inkplate.numbers, [0, 0, 0], 0.077, 0.092);
      g.block(paper(0x93846e), [0.036, 0.161, 0.089 * s], [0.095, 0.107, 0.004]);
      g.put(side.g, [0.036, 0.161, 0.092 * s], s === 1 ? 0 : PI, 0, 0.065);
    }
    g.cord(
      body,
      [
        [-0.113, 0.341, 0.033 * s],
        [-0.096, 0.414, 0.033 * s],
        [-0.068, 0.437, 0.033 * s],
        [0.034, 0.437, 0.033 * s],
        [0.054, 0.414, 0.033 * s],
        [0.056, 0.358, 0.033 * s],
      ],
      0.016,
    );
  }
  g.lathe(
    rub,
    [0.103, 0.363, 0],
    1,
    [
      [0, 0.043],
      [0.019, 0.042],
      [0.022, 0.047],
      [0.051, 0.046],
      [0.054, 0.041],
    ],
    f.near ? 18 : 8,
  );
  if (f.near)
    for (let i = 0; i < 21; i++)
      g.block(
        pitch,
        [0.103 + 0.046 * cos((i * PI * 2) / 21), 0.402, 0.046 * sin((i * PI * 2) / 21)],
        [0.005, 0.023, 0.005],
      );
  f.put(g.g, p, a);
}
function cylinders(f: Construction) {
  for (const s of sides) {
    const x = s * 0.145,
      c = s === 1 ? oxide(0x626e72) : coated();
    f.lathe(
      c,
      [x, 0, 0],
      1,
      [
        [0, 0.118],
        [0.018, 0.126],
        [0.043, 0.121],
        [0.962, 0.12],
        [0.995, 0.113],
        [1.024, 0.097],
        [1.052, 0.063],
        [1.06, 0.041],
        [1.079, 0.041],
      ],
      f.near ? 24 : 10,
    );
    f.lathe(
      rub,
      [x, 0, 0],
      1,
      [
        [0.003, 0.124],
        [0.019, 0.128],
        [0.031, 0.124],
      ],
      f.near ? 24 : 10,
    );
    f.lathe(
      oxide(0xb0a98b),
      [x, 0, 0],
      1,
      [
        [0.832, 0.1211],
        [0.882, 0.1211],
      ],
      f.near ? 24 : 10,
      false,
    );
    f.lathe(
      brass,
      [x, 0, 0],
      1,
      [
        [1.069, 0.023],
        [1.141, 0.021],
        [1.161, 0.011],
      ],
      9,
    );
    f.lathe(
      brass,
      [x, 1.113, 0],
      2,
      [
        [-0.042, 0.018],
        [0.054, 0.019],
      ],
      8,
    );
    f.lathe(
      oxide(0x55322c),
      [x, 0, 0],
      1,
      [
        [1.157, 0.057],
        [1.176, 0.057],
        [1.183, 0.047],
        [1.154, 0.04],
      ],
      f.n,
    );
    if (f.near) {
      for (const t of sides)
        f.cord(
          c,
          [
            [x + 0.081 * t, 1.028, 0],
            [x + 0.083 * t, 1.193, 0],
            [x + 0.066 * t, 1.227, 0],
            [x, 1.23, 0],
          ],
          0.012,
        );
      f.serial(x, 0.709, 0.122);
      dialFace(f, [x, 1.114, 0.049], 0.039, 1.841 + s * 0.642);
    }
  }
  for (const y of [0.215, 0.813]) {
    f.loft(
      iron,
      [
        [y, 0.286, 0.141, 0, 0, 0.453],
        [y + 0.034, 0.286, 0.141, 0, 0, 0.453],
      ],
      f.n,
      false,
    );
    f.block(iron, [0, y + 0.018, 0.116], [0.117, 0.048, 0.022], 0.007);
    if (f.near) for (const s of sides) f.pin(brass, s * 0.037, y + 0.018, 0.128, 0.009);
  }
}
function rubberStack(f: Supply) {
  for (let i = 0; i < 3; i++) {
    const x = 0.048 * cos(i * 2.8),
      z = 0.042 * sin(i * 2.671),
      y = i * 0.211;
    const n = f.near ? 36 : 14;
    const profile: [number, number][] = [
      [0.014, 0.198],
      [0, 0.251],
      [0.002, 0.289],
      [0.022, 0.315],
      [0.044, 0.323],
      [0.161, 0.323],
      [0.194, 0.313],
      [0.209, 0.286],
      [0.211, 0.237],
      [0.19, 0.198],
      [0.167, 0.197],
      [0.164, 0.255],
      [0.027, 0.255],
      [0.026, 0.199],
    ];
    const base: V = [x, y, z];
    f.lathe(
      rubber(0x302d2a),
      base,
      1,
      f.near
        ? profile
        : [
            [0, 0.194],
            [0.001, 0.284],
            [0.039, 0.324],
            [0.161, 0.324],
            [0.207, 0.286],
            [0.211, 0.198],
          ],
      n,
      false,
      true,
    );
    if (f.near) {
      for (let j = 0; j < 3; j++)
        f.lathe(
          pitch,
          base,
          1,
          [
            [0.057 + j * 0.037, 0.323],
            [0.066 + j * 0.037, 0.324],
          ],
          n,
          false,
        );
      for (let j = 0; j < 42; j++) {
        const a = (j * 2 * PI) / 42 + i * 0.733;
        for (const s of sides) {
          const t = new Supply(true);
          t.block(rub, [0, 0, 0], [0.024, 0.043, 0.009], 0.002);
          f.put(
            t.g,
            [x + 0.322 * sin(a), y + 0.105 + s * 0.069, z + 0.322 * cos(a)],
            a,
            -0.145 * s,
            -0.267 * s,
          );
        }
      }
      f.lathe(
        rub,
        base,
        1,
        [
          [0.209, 0.26],
          [0.213, 0.264],
          [0.21, 0.268],
        ],
        n,
        false,
      );
    }
  }
}
function piping(f: Supply) {
  for (const [z, y] of [
    [-0.114, 0.112],
    [0.114, 0.112],
    [0, 0.303],
  ]) {
    const p: V = [0, y, z],
      r = f.near ? 22 : 8;
    f.lathe(
      rust,
      p,
      0,
      [
        [-0.751, 0.097],
        [-0.749, 0.11],
        [0.747, 0.11],
        [0.751, 0.101],
        [0.747, 0.088],
        [-0.747, 0.088],
      ],
      r,
      false,
      true,
    );
    f.lathe(
      pitch,
      p,
      0,
      [
        [-0.486, 0.091],
        [0.511, 0.091],
      ],
      r,
    );
    for (const s of sides)
      f.lathe(
        iron,
        p,
        0,
        [
          [0.41 * s - 0.016, 0.11],
          [0.41 * s + 0.016, 0.112],
        ],
        r,
        false,
      );
  }
}
function cableReel(f: Supply) {
  const n = f.near ? 30 : 12;
  for (const s of sides) {
    f.lathe(
      timber(0x936e45),
      [0, 0.475, 0],
      2,
      [
        [s * 0.309 - 0.026, 0.466],
        [s * 0.309 + 0.026, 0.466],
      ],
      n,
    );
    f.lathe(
      iron,
      [0, 0.475, s * 0.331],
      2,
      [
        [-0.011, 0.102],
        [0.011, 0.102],
      ],
      f.n,
    );
    f.lathe(
      pitch,
      [0, 0.475, s * 0.331],
      2,
      [
        [-0.012, 0.048],
        [0.012, 0.048],
      ],
      f.n,
    );
    if (!f.near) continue;
    for (let j = 0; j < 9; j++)
      f.pin(
        iron,
        0.184 * sin((j * PI * 2) / 9),
        0.475 + 0.184 * cos((j * PI * 2) / 9),
        s * 0.337,
        0.017,
      );
    for (let j = -4; j <= 4; j++)
      f.block(
        trim,
        [0, 0.475 + 0.096 * j, 0.336 * s],
        [sqrt(0.464 ** 2 - (j * 0.096) ** 2) * 2, 0.004, 0.002],
      );
  }
  f.lathe(
    pitch,
    [0, 0.475, 0],
    2,
    [
      [-0.297, 0.341],
      [0.297, 0.341],
    ],
    n,
  );
  if (f.near) {
    const path: V[] = [];
    for (let j = 0; j <= 518; j++) {
      const t = j / 518,
        a = t * PI * 2 * 19.486;
      path.push([sin(a) * 0.349, 0.475 + cos(a) * 0.349, (t - 0.5) * 0.553]);
    }
    f.tube(coated(), path, 0.014, 7);
    const end = path[path.length - 1];
    f.cord(
      coated(),
      [
        end,
        [-0.061, 0.076, 0.257],
        [-0.373, 0.019, 0.134],
        [-0.646, 0.016, 0.015],
        [-0.793, 0.015, 0.145],
      ],
      0.014,
    );
  }
  for (const x of [-0.234, 0.237]) f.block(trim, [x, 0.032, 0.001], [0.129, 0.064, 0.747], 0.004);
}

/** Cold-rolled drum with a crimped lid, two rolling beads, and an ink
 * label following the curvature of the shell. */
export function drum(
  f: Supply,
  p: Point,
  a: number,
  c?: Paint,
  turned = false,
  k = 1,
  paleBand = false,
) {
  const body = c ?? coated(),
    barrel = new Supply(f.near);
  const n = f.near ? 44 : 14;
  const ring: [number, number][] = [
    [0, 0.286],
    [0.009, 0.297],
    [0.022, 0.297],
    [0.029, 0.29],
    [0.065, 0.286],
    [0.249, 0.288],
    [0.269, 0.291],
    [0.276, 0.302],
    [0.284, 0.306],
    [0.298, 0.303],
    [0.306, 0.291],
    [0.326, 0.286],
    [0.587, 0.286],
    [0.603, 0.289],
    [0.615, 0.304],
    [0.63, 0.306],
    [0.639, 0.298],
    [0.643, 0.291],
    [0.676, 0.288],
    [0.856, 0.287],
    [0.876, 0.291],
    [0.882, 0.298],
    [0.899, 0.299],
    [0.904, 0.293],
    [0.905, 0.283],
    [0.896, 0.277],
    [0.883, 0.276],
    [0.881, 0.269],
  ];
  const far = ring.filter((v, i) => [0, 2, 4, 5, 8, 11, 12, 15, 18, 19, 22, 25, 27].includes(i));
  barrel.lathe(body, [0, 0, 0], 1, f.near ? ring : far, n);
  for (const y of [0.009, 0.889])
    barrel.lathe(
      seamMetal,
      [0, y, 0],
      1,
      [
        [-0.009, 0.297],
        [0, 0.301],
        [0.011, 0.298],
      ],
      n,
      false,
    );
  if (f.near) {
    for (const y of [0.289, 0.626])
      barrel.lathe(
        iron,
        [0, y, 0],
        1,
        [
          [-0.006, 0.304],
          [0, 0.3064],
          [0.004, 0.305],
        ],
        n,
        false,
      );
    // Painted grade band and two different capped bungs under the lip.
    if (paleBand)
      barrel.lathe(
        oxide(0xb9af96),
        [0, 0.396, 0],
        1,
        [
          [0, 0.2866],
          [0.121, 0.2868],
        ],
        n,
        false,
      );
    for (const s of sides) {
      const x = s * 0.189,
        r = s === 1 ? 0.046 : 0.027;
      barrel.lathe(
        brushed,
        [x, 0.881, 0.028],
        1,
        [
          [-0.004, r],
          [0.009, r],
          [0.013, r * 0.85],
        ],
        14,
      );
      barrel.lathe(
        brass,
        [x, 0.892, 0.028],
        1,
        [
          [0, r * 0.8],
          [0.009, r * 0.76],
        ],
        7,
      );
      barrel.block(pitch, [x, 0.901, 0.028], [r, 0.0017, 0.013], 0.0007);
    }
    const paper = inkplate.numbers;
    const label = (u: number, v: number): V => {
      const phi = (u - 0.5) * 0.694;
      return [0.2882 * sin(phi), 0.376 + 0.162 * v, 0.2882 * cos(phi)];
    };
    barrel.surface((u, v) => printed(paper, u, 1 - v), 17, 1, label);
    barrel.lathe(
      pitch,
      [0, 0.106, 0],
      1,
      [
        [0, 0.2874],
        [0.012, 0.2876],
      ],
      n,
      false,
    );
    for (const y of [0.661, 0.708])
      barrel.lathe(
        brushed,
        [0, y, 0],
        1,
        [
          [0, 0.289],
          [0.005, 0.289],
        ],
        n,
        false,
      );
  }
  f.put(barrel.g, add(p, [0, turned ? 0.306 * k : 0, 0]), a, turned ? PI / 2 : 0, 0, k);
}
function toolchest(f: Construction) {
  f.block(pitch, [0, 0.018, 0], [0.543, 0.036, 0.273], 0.011);
  f.block(coated(), [0, 0.097, 0], [0.561, 0.169, 0.286], 0.019);
  f.block(pitch, [0, 0.172, 0], [0.569, 0.023, 0.293], 0.007);
  f.block(coated(0.867), [0, 0.214, 0], [0.568, 0.071, 0.291], 0.014);
  for (const s of sides) {
    f.block(iron, [0.159 * s, 0.173, 0.156], [0.054, 0.096, 0.024], 0.007);
    f.block(brushed, [0.159 * s, 0.165, 0.173], [0.038, 0.054, 0.015], 0.003);
    f.pin(pitch, 0.159 * s, 0.159, 0.182, 0.006);
    f.block(pitch, [s * 0.237, 0.251, 0], [0.041, 0.009, 0.228], 0.003);
    f.lathe(
      brushed,
      [s * 0.169, 0.181, -0.147],
      0,
      [
        [-0.041, 0.013],
        [0.041, 0.013],
      ],
      9,
    );
  }
  f.cord(
    pitch,
    [
      [-0.116, 0.242, 0],
      [-0.109, 0.304, 0],
      [-0.086, 0.319, 0],
      [0.086, 0.319, 0],
      [0.109, 0.304, 0],
      [0.116, 0.242, 0],
    ],
    0.014,
  );
  f.lathe(
    rub,
    [0, 0.319, 0],
    0,
    [
      [-0.074, 0.017],
      [0.074, 0.017],
    ],
    10,
  );
  if (f.near) {
    f.serial(0, 0.086, 0.146);
    f.block(pitch, [0.401, 0.011, 0.017], [0.021, 0.019, 0.192], 0.006);
    f.block(brass, [0.393, 0.012, 0.094], [0.132, 0.022, 0.023], 0.006);
  }
}
export const workshop = [
  'hose',
  'cans',
  'bottles',
  'rubber',
  'spool',
  'pipe',
  'tools',
  'upright',
  'side',
] as const;
type Item = (typeof workshop)[number];
const draw: Record<Item, (f: Construction) => void> = {
  hose,
  cans: (f) => {
    solvent(f, [-0.164, 0, 0], -0.124);
    solvent(f, [0.191, 0, 0.067], 0.472, false);
  },
  bottles: cylinders,
  rubber: rubberStack,
  spool: cableReel,
  pipe: piping,
  tools: toolchest,
  upright: (f) => drum(f, [0, 0, 0], -0.161),
  side: (f) => drum(f, [0, 0, -0.452], 0, undefined, true),
};
const spans: Record<Item, Point> = {
  hose: [0.948, 0.311, 0.938],
  cans: [0.882, 0.51, 0.51],
  bottles: [0.672, 1.32, 0.338],
  rubber: [0.812, 0.711, 0.886],
  spool: [1.641, 0.982, 0.783],
  pipe: [1.57, 0.461, 0.5],
  tools: [1.007, 0.366, 0.417],
  upright: [0.68, 0.938, 0.683],
  side: [0.659, 0.65, 0.946],
};
export function bay(id: Item) {
  const size = spans[id];
  return spec(
    'bay-' + id,
    ['barrel'],
    {},
    id === 'spool' ? 9 : 14,
    form(id, [0, size[1] / 2, 0], size, (f) => draw[id](f)),
  );
}
export function barrels(id: number) {
  return spec(
    'drums-' + id,
    ['barrel'],
    {},
    16,
    form('load', [0, 0.625, 0], [1.98, 1.25, 1.98], (f) => {
      if (id === 0) {
        skid(f, 1.754, 1.68, 0.135);
        for (const s of sides)
          for (const t of sides)
            drum(
              f,
              [0.421 * s, 0.135, 0.422 * t],
              0.933 * s + t * 1.312,
              s === t ? undefined : oxide(0x595b57),
              false,
              1.211,
              s < 0,
            );
      } else if (id === 1) {
        drum(f, [-0.42, 0, -0.277], 0.217, undefined, false, 1.309, true);
        drum(f, [0.42, 0, -0.094], 2.17, oxide(0x794234), false, 1.281);
        drum(f, [-0.563, 0, 0.55], 1.67, oxide(0x55574f), true, 1.21);
        puddle(f, glass(0x35291c), [0.616, 0, 0.533], -0.532, 0.219, 0.122, 7);
      } else {
        drum(f, [-0.432, 0, 0.423], -1.816, undefined, false, 1.372, true);
        drum(f, [0.437, 0, -0.025], 0.073, oxide(0x555653), false, 1.317);
        solvent(f, [0.28, 0, 0.57], 0.037, false);
        if (id === 3) {
          carton(f, [-0.411, 0, -0.493], 0.147, [0.712, 0.517, 0.716], 0x94674a);
          carton(f, [-0.454, 0.517, -0.461], -0.117, [0.608, 0.465, 0.611], 0xa0774f, true);
        } else drum(f, [-0.416, 0, -0.461], -0.517, undefined, false, 1.271);
      }
    }),
  );
}
export function barrelsAt(a: Placement) {
  if (a.p.type !== 'barrel' || a.p.look) return false;
  const id = floor(a.seed * 4),
    tint = a.p.color;
  const base = [0x74432c, 0x365763, 0x787040, 0x3e5558][id];
  const k = hash2(a.p.x * 17 + 3, a.p.z * 61 + 1);
  furnish(a, barrels(id), mixPaint(base, tint ?? 0x72594e, 0.286), 0, 0, 0, (k - 0.5) * 0.137);
  return true;
}
