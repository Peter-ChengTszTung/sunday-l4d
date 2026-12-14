// The chapter adversaries, in model metres. Articulation is driven by the
// existing chapter acts and attack cues. The wire protocol and the target
// volumes come from shared/bosses. An intact IV set is a detachable piece.
import type { Geo } from '../geo';
import { bagModels, bellyModel, clapperModel, BELL_H, type BossKind } from '../bossmodels';
import {
  Forge,
  M,
  tau,
  tint,
  clamp,
  ease,
  spow,
  mixPaint,
  mix,
  add,
  mul,
  mad,
  samplePath,
  unit,
  sub,
  cross,
  type V,
  type Point,
  type Paint,
} from './forge';
import { B, type Segment } from './skeleton';
import { letter } from './lettering';
import {
  leather,
  canvas,
  weave,
  steel,
  gunmetal,
  brass,
  rubber,
  tailor,
  seam,
  patch,
  pouch,
} from './garments';
import { casting, sampler, type Person } from './profile';
import { citizen } from './wardrobe';
import { hand } from './hands';
import type { ChibiLook } from '../cast';
import { Skull } from './portrait';
import { groom } from './groom';
import { cushion, blanket } from './linen';

const { sin, cos, min, max, exp, abs, sqrt, PI } = Math;
const stain = (x: number) => exp(-x * x);
const enamel: Paint = [0xa9b8b4, M.ceramic],
  rust: Paint = [0x793e22, M.rust],
  chrome = steel(0xc6c3b3);
const rubberBlack = rubber(0x2b2520);
const sides = [-1, 1];
const axisX: V = [-1, 0, 0],
  axisY: V = [0, 1, 0];
const skull = (p: Person) => groom(new Skull(p, true).make()).geo();
const vec = (x: number, y: number, z: number): V => [x, y, z];

function plus(f: Forge, p: V, r: number, c: Paint) {
  f.block(c, p, [r * 1.93, r * 0.62, r * 0.08]);
  f.block(c, add(p, [0, 0, -r * 0.022]), [r * 0.63, r * 1.94, r * 0.081]);
}

/** Model of a single removable bag, in the same units as its hit sphere. */
export function infusion(x: number, y: number, z: number, r: number, slot: number): Geo {
  const f = new Forge(),
    g = new Forge();
  const foil: Paint = [0xe3dbce, M.glass],
    ink: Paint = [0x6c3558, M.paper];
  const neck: Paint = [0x8a7395, M.ceramic];
  const at = tailor(
    f,
    [
      [-0.97, 0.335, 0.051],
      [-0.9, 0.528, 0.105],
      [-0.81, 0.567, 0.236],
      [-0.51, 0.567, 0.298],
      [-0.18, 0.554, 0.306],
      [0.387, 0.57, 0.268],
      [0.72, 0.574, 0.197],
      [0.87, 0.556, 0.063],
      [0.92, 0.408, 0.041],
      [0.97, 0.264, 0.043],
    ],
    true,
    28,
    (a, h) =>
      h > 0.68
        ? foil
        : [
            tint(
              h > 0.42 || abs(sin(a)) > 0.919 ? 0xc1afc8 : 0xbb6ebb,
              0.86 + 0.091 * sin(16 * h + slot) + 0.062 * cos(13 * a),
            ),
            h > 0.42 ? M.glass : M.lit,
          ],
    (a, h) => 0.014 * cos(8 * a - 6 * h),
    16,
  );
  patch(f, [0xe6dfc9, M.paper], at, -0.81, 0.757, -0.041, 0.598, 0.035, 14, 9);
  patch(f, ink, at, -0.769, 0.705, 0.398, 0.489, 0.053, 13, 2);
  for (let i = 0; i < 5; i++) {
    const h = 0.045 + i * 0.052;
    patch(
      f,
      i === 1 ? ink : steel(0x514d5c),
      at,
      -0.577,
      0.008 + (i % 3) * 0.15,
      h,
      h + 0.016,
      0.051,
      10,
      1,
    );
  }
  for (let i = 0; i < 6; i++)
    patch(
      f,
      foil,
      at,
      -1.11,
      i % 2 ? -0.88 : -0.76,
      -0.73 + i * 0.117,
      -0.707 + i * 0.117,
      0.02,
      4,
      1,
    );
  for (const s of sides) {
    seam(f, foil, (t) => at((s * PI) / 2, t * 1.77 - 0.88, 0.015), 23, 0.024);
    f.lathe(
      neck,
      [0.2 * s, -1, 0],
      1,
      [
        [-0.24, 0.071],
        [-0.16, 0.068],
        [-0.13, 0.086],
        [-0.065, 0.076],
        [0.082, 0.083],
      ],
      10,
    );
  }
  f.tube(
    foil,
    [
      [-0.24, 0.891, 0],
      [-0.104, 1.097, 0],
      [0.107, 1.097, 0],
      [0.252, 0.9, 0],
    ],
    0.048,
    8,
  );
  f.tube(
    [0xd7b8d7, M.glass],
    samplePath(
      [
        [0.2, -1.18, 0],
        [0.246, -1.608, 0.02],
        [0.416, -1.676, -0.019],
        [0.493, -1.98, -0.19],
        [0.34, -2.66, -0.17],
      ],
      13,
    ),
    0.027,
    6,
  );
  f.oval([0xaa76aa, M.wet], [0.34, -2.698, -0.17], [0.061, 0.098, 0.061]);
  g.place(f.g, (q) => add([x, y, z], mul(q, r)));
  return g.g;
}

function trolley(): Geo {
  const f = new Forge();
  const bar: Paint = steel(0x8f9990);
  const z = -0.63;
  for (const s of sides) {
    for (const j of sides) {
      const x = s * 0.236,
        k = z + j * 0.179;
      f.lathe(
        rubberBlack,
        [x, 0.064, k],
        0,
        [
          [-0.022, 0.049],
          [-0.018, 0.059],
          [-0.013, 0.062],
          [0.013, 0.062],
          [0.018, 0.059],
          [0.022, 0.049],
        ],
        20,
      );
      f.lathe(
        bar,
        [x, 0.064, k],
        0,
        [
          [-0.024, 0.035],
          [-0.022, 0.041],
          [0.022, 0.041],
          [0.024, 0.035],
        ],
        16,
      );
      f.lathe(
        gunmetal,
        [x, 0.064, k],
        0,
        [
          [-0.034, 0.014],
          [0.034, 0.014],
        ],
        8,
      );
      f.tube(
        bar,
        [
          [x - s * 0.027, 0.063, k],
          [x - s * 0.027, 0.139, k - 0.016],
          [x, 0.148, k - 0.016],
          [x, 0.734, k],
        ],
        0.012,
        8,
      );
      f.tube(
        enamel,
        [
          [x, 0.192, k - 0.014],
          [x, 0.643, k - 0.002],
        ],
        0.016,
        10,
      );
      f.lathe(
        rust,
        [x, 0.346, k - 0.01],
        1,
        [
          [-0.023, 0.0168],
          [0.004, 0.017],
          [0.032, 0.0167],
        ],
        7,
      );
    }
    f.tube(
      chrome,
      [
        [0.24 * s, 0.674, z + 0.17],
        [0.24 * s, 0.772, z + 0.236],
        [0.211 * s, 0.811, z + 0.236],
        [0.193 * s, 0.811, z + 0.236],
      ],
      0.012,
      10,
    );
  }
  f.tube(
    rubber(0x783e3c),
    [
      [-0.203, 0.811, z + 0.236],
      [0.203, 0.811, z + 0.236],
    ],
    0.019,
    12,
  );
  for (const h of [0.157, 0.407, 0.684]) {
    f.block(bar, [0, h, z], [0.51, 0.026, 0.408], 0.005);
    for (const s of sides) {
      f.block(chrome, [s * 0.246, h + 0.025, z], [0.012, 0.04, 0.391], 0.002);
      f.block(enamel, [0, h + 0.024, z + s * 0.194], [0.478, 0.037, 0.012], 0.002);
    }
  }
  // Folded sheets slumped into the shelves.
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 4; j++) {
      const y = 0.208 + i * 0.251 + j * 0.047;
      const c = [0x9c8572, 0xd6c8a7, 0xb7b7a0, 0x8b9492][(i * 3 + j) % 4];
      f.loft(
        canvas(c),
        [
          [-0.023, 0.184, 0.131],
          [-0.015, 0.205, 0.164],
          [0.018, 0.213, 0.168],
          [0.031, 0.192, 0.156],
        ].map(([h, w, d]) => [h + y, w, d, -0.014 * cos(j), z, 0.244] as const),
        28,
        true,
        (q, a) => {
          q[1] += 0.007 * cos(4 * a + j * 4) + 0.009 * sin(3 * a + 2 * j);
          return q;
        },
      );
    }
  }
  // Hanging IV standard. The hooks follow all three authored target positions.
  const points = bagModels();
  const apex = max(...points.map((b) => b.y + b.r * 1.18));
  f.lathe(
    bar,
    [0.227, 0, -0.507],
    1,
    [
      [0.196, 0.012],
      [0.73, 0.014],
      [0.752, 0.024],
      [0.795, 0.021],
      [0.797, 0.011],
      [apex + 0.06, 0.009],
    ],
    10,
  );
  f.tube(
    chrome,
    [
      [0.227, apex + 0.025, -0.509],
      [0.206, apex + 0.025, -0.619],
      [-0.206, apex + 0.025, -0.619],
    ],
    0.008,
  );
  for (const b of points) {
    const { x, y, z, r } = b;
    f.tube(
      chrome,
      samplePath(
        [
          [x, apex + 0.026, z],
          [x, y + r * 1.105, z + 0.025],
          [x, y + r, z],
          [x, y + r * 1.04, z - 0.018],
          [x, y + r * 1.12, z - 0.018],
        ],
        11,
      ),
      0.004,
      7,
    );
  }
  blanket(f, 0xe0d1bc, [-0.048, 0.754, -0.51], 0.344, 0.365, 0.383, 0.9);
  f.block(enamel, [0.012, 0.531, -0.915], [0.195, 0.105, 0.008], 0.002);
  plus(f, [0.061, 0.531, -0.921], 0.03, [0x7e2723, M.plastic]);
  letter(f, gunmetal, 'WARD', [-0.027, 0.531, -0.92], axisX, axisY, 0.024);
  for (let i = 0; i < 3; i++) {
    const x = 0.164 - i * 0.094;
    f.lathe(
      i ? [0x554021, M.glass] : [0x938679, M.plastic],
      [x, 0.703, z - 0.083],
      1,
      [
        [0.004, 0.029],
        [0.01, 0.036],
        [0.078, 0.035],
        [0.096, 0.024],
        [0.099, 0.017],
        [0.117, 0.017],
      ],
      14,
    );
    f.lathe(
      [0xc4c3af, M.paper],
      [x, 0.739, z - 0.083],
      1,
      [
        [-0.012, 0.037],
        [0.031, 0.037],
      ],
      14,
    );
    f.lathe(
      i ? rubberBlack : rust,
      [x, 0.817, z - 0.083],
      1,
      [
        [-0.009, 0.022],
        [0.012, 0.022],
      ],
      10,
    );
  }
  return f.g;
}
function nurse(look: ChibiLook): Segment[] {
  const parts = citizen(look);
  const head = new Forge(),
    body = new Forge(),
    sheet = new Forge();
  // Starched cap, folded fan and ruby insignia.
  head.loft(
    canvas(0xcdc6ad),
    [
      [0.11, 0.089, 0.087, 0, 0.01],
      [0.14, 0.104, 0.098, 0, 0.017, 0.728],
      [0.18, 0.113, 0.097, 0, 0.026, 0.693],
      [0.195, 0.083, 0.075, 0, 0.034, 0.63],
    ],
    24,
  );
  const at = tailor(
    head,
    [
      [0.108, 0.085, 0.099],
      [0.136, 0.098, 0.101, 0, 0, 0.68],
      [0.184, 0.117, 0.107, 0, 0.004, 0.566],
    ],
    true,
    24,
    () => canvas(0xd9d1b8),
    (a, y) => 0.002 * cos(8 * a + 23 * y),
    51,
    (q, a) => {
      q[1] += 0.021 * (1 - cos(a));
      return q;
    },
  );
  patch(head, weave(0x952b2d), at, -PI, PI, 0.123, 0.133, 0.004, 26);
  plus(head, [0, 0.159, -0.106], 0.0172, [0x8a2922, M.canvas]);
  // Starched bib. Capillaries and fluid stain creep up from the lower edge.
  const apron = tailor(
    body,
    [
      [-0.199, 0.229, 0.193, 0, -0.011],
      [-0.112, 0.202, 0.164, 0, -0.014],
      [-0.021, 0.154, 0.128, 0, -0.008],
      [0.079, 0.143, 0.119, 0, -0.007],
      [0.145, 0.133, 0.102],
      [0.245, 0.143, 0.125, 0, -0.004],
      [0.32, 0.15, 0.14, 0, -0.015],
      [0.394, 0.165, 0.115, 0, -0.002],
      [0.436, 0.102, 0.073, 0, -0.019],
    ],
    true,
    46,
    (a, y, r) => {
      const blood = 0.86 * stain((a - 0.45 + sin(y * 11) * 0.13) * 1.92) * stain((y + 0.121) * 6.8);
      return weave(
        tint(mixPaint(abs(a) < 1.24 ? 0x849d9a : 0xc3c4b8, 0x54271f, blood), 0.86 + 18 * r),
      );
    },
    (a, y) => 0.0045 * sin(a * 12 + 3 * sin(y * 6)) + 0.002 * cos(a * 14 - 62 * y),
    66,
    (q, a, y) => {
      if (y < -0.11) q[1] += 0.017 * sin(3 * a);
      return q;
    },
  );
  patch(body, canvas(0xc9d1bf), apron, -PI, PI, 0.082, 0.116, 0.006, 41, 3);
  for (const s of sides)
    seam(
      body,
      weave(0xb8b89e),
      (u) => apron(s * (1.27 - 0.405 * u), -0.18 + 0.609 * u, 0.007),
      36,
      0.005,
    );
  pouch(body, 0x829288, apron, -1.039, -0.296, -0.099, 0.048, 0.017, true);
  plus(body, apron(-0.3, 0.324, 0.01), 0.024, [0x842526, M.canvas]);
  blanket(sheet, 0xc1c0b0, [0.007, -0.079, 0.073], 0.128, 0.134, 0.195, 0.42);
  return [...parts, [head.g, B.head], [body.g, B.spine], [sheet.g, B.handL], [trolley(), B.loose]];
}

// A single thick cast shell with continuous interior and exterior profiles.
// Gold trim follows the section ridges. Oxidation collects under the lip.
function bell(look: ChibiLook): Segment[] {
  const parts = citizen(look),
    f = new Forge(),
    cowl = new Forge(),
    hood = new Forge();
  const bronze = steel(0x86552a),
    trim = steel(0xc6995b);
  const origin: V = [0, 0, 0];
  const profile: [number, number][] = [
    [-0.568, 0.334],
    [-0.566, 0.352],
    [-0.556, 0.357],
    [-0.534, 0.354],
    [-0.519, 0.338],
    [-0.509, 0.312],
    [-0.482, 0.279],
    [-0.432, 0.24],
    [-0.361, 0.218],
    [-0.319, 0.211],
    [-0.213, 0.19],
    [-0.134, 0.178],
    [-0.109, 0.173],
    [-0.082, 0.157],
    [-0.058, 0.13],
    [-0.048, 0.094],
    [-0.044, 0.051],
    [-0.043, 0.018],
    [-0.073, 0.018],
    [-0.08, 0.104],
    [-0.104, 0.134],
    [-0.134, 0.145],
    [-0.241, 0.154],
    [-0.35, 0.18],
    [-0.442, 0.197],
    [-0.505, 0.239],
    [-0.563, 0.301],
    [-0.569, 0.314],
  ];
  f.lathe(
    (u, v, i, j) => {
      const patina = clamp(
        0.094 +
          0.24 * sin(u * 54 + v * 5) * cos(7 * v) +
          0.234 * cos(154 * u + v * 2) +
          0.32 * stain((v - 0.283) * 5),
      );
      return steel(
        tint(
          mixPaint(0x916037, 0x436959, patina),
          j > 16 ? 0.53 : 0.86 + 0.25 * cos(v * 31) + 0.16 * sin(6 * u),
        ),
      );
    },
    origin,
    1,
    profile,
    72,
    false,
    true,
  );
  for (const [y, r, w] of [
    [-0.531, 0.354, 0.008],
    [-0.482, 0.278, 0.006],
    [-0.402, 0.233, 0.006],
    [-0.39, 0.23, 0.008],
    [-0.187, 0.187, 0.006],
    [-0.151, 0.181, 0.008],
    [-0.128, 0.177, 0.006],
  ]) {
    f.lathe(
      trim,
      [0, y, 0],
      1,
      [
        [-w, r - 0.004],
        [-w * 0.64, r + 0.002],
        [0.002, r + 0.004],
        [w, r],
        [w, r - 0.009],
        [-w, r - 0.011],
      ],
      56,
      false,
      true,
    );
  }
  f.lathe(
    gunmetal,
    origin,
    1,
    [
      [-0.6, 0.015],
      [-0.321, 0.017],
      [-0.244, 0.012],
      [-0.16, 0.011],
      [-0.14, 0.026],
      [-0.013, 0.024],
    ],
    24,
  );
  const r = clapperModel().r;
  f.oval(steel(0x443126), [0, -BELL_H, 0], [0.86 * r, 0.89 * r, 0.86 * r], 26, 16);
  f.lathe(
    [0xe6a044, M.lit],
    [0, -BELL_H, 0],
    1,
    [
      [-0.05, 0.129],
      [-0.027, 0.139],
      [0.016, 0.141],
      [0.045, 0.135],
    ],
    32,
    false,
  );
  f.lathe(
    trim,
    [0, -BELL_H - 0.128, 0],
    1,
    [
      [-0.033, 0.026],
      [-0.024, 0.038],
      [0.01, 0.059],
    ],
    20,
  );
  // Scalloped relief, suspension, weathered yoke and side grips.
  for (let i = 0; i < 17; i++) {
    const a = (tau * i) / 17;
    const x = sin(a),
      z = cos(a);
    seam(
      f,
      brass,
      (t) => {
        const r = 0.19 + t * 0.021 + 0.012 * sin(PI * t),
          b = a + 0.094 * sin(PI * t);
        return [r * sin(b), -0.209 - t * 0.124, r * cos(b)];
      },
      8,
      0.004,
    );
    f.oval(bronze, [x * 0.219, -0.35, z * 0.219], [0.019, 0.024, 0.019], 9, 6);
    f.oval(trim, [x * 0.235, -0.35, z * 0.235], [0.007, 0.01, 0.007], 7, 4);
  }
  f.block([0x593721, M.wood], [0, 0.006, 0], [0.582, 0.071, 0.105], 0.01);
  for (const s of sides) {
    f.tube(
      gunmetal,
      samplePath(
        [
          [s * 0.026, -0.048, 0],
          [s * 0.054, 0.075, 0],
          [s * 0.138, 0.062, 0],
          [s * 0.195, 0.013, 0],
        ],
        12,
      ),
      0.018,
      9,
    );
    f.tube(
      gunmetal,
      samplePath(
        [
          [s * 0.243, 0.057, 0],
          [s * 0.244, -0.071, 0],
          [s * 0.258, -0.179, 0],
          [s * 0.258, -0.307, 0],
          [s * 0.201, -0.327, 0],
        ],
        14,
      ),
      0.014,
      9,
    );
    for (let i = 0; i < 10; i++) {
      const h = -0.146 - i * 0.015;
      f.lathe(
        leather(i % 3 ? 0x4b3223 : 0x684a35),
        [s * 0.258, h, 0],
        1,
        [
          [-0.0074, 0.019],
          [-0.004, 0.021],
          [0.006, 0.02],
          [0.008, 0.017],
        ],
        9,
      );
    }
    f.block(gunmetal, [s * 0.16, 0.004, 0], [0.028, 0.086, 0.114], 0.004);
    for (const j of sides) f.oval(trim, [s * 0.16, 0.009, 0.06 * j], [0.009, 0.009, 0.004], 8, 5);
  }
  const mantle = tailor(
    cowl,
    [
      [-0.229, 0.25, 0.164],
      [-0.146, 0.227, 0.152],
      [0.025, 0.196, 0.144],
      [0.152, 0.192, 0.14],
      [0.25, 0.212, 0.142],
      [0.347, 0.226, 0.15],
      [0.409, 0.243, 0.148],
      [0.439, 0.226, 0.135],
      [0.464, 0.158, 0.113],
      [0.485, 0.124, 0.108],
    ],
    true,
    43,
    (a, y, d) =>
      weave(tint(abs(a) < 0.187 ? 0x7d5637 : 0x473827, 0.89 + 16 * d + 0.12 * sin(a * 13 + 4 * y))),
    (a, y) => 0.007 * sin(13 * a - 19 * y) + 0.004 * cos(7 * a + 52 * y),
    62,
    (q, a, y) => {
      if (y < -0.06) q[1] -= ease((-0.06 - y) * 6) * (0.04 * cos(a * 3) + 0.033 * sin(a * 9));
      return q;
    },
  );
  for (const s of sides) {
    seam(cowl, canvas(0x977c51), (t) => mantle(s * 0.212, -0.215 + t * 0.662, 0.005), 35, 0.004);
    seam(
      cowl,
      leather(0x34261a),
      (t) => mantle(s * (0.37 + 0.763 * t), 0.057 + 0.39 * t, 0.01),
      20,
      0.023,
    );
    for (const d of [0, 0.028]) {
      const x = s * (0.17 - d);
      const line = new Forge();
      line.tube(
        canvas(d ? 0x8a714e : 0x63543a),
        samplePath(
          [
            [s * (0.105 - 0.52 * d), 0.264, -0.146],
            [x, 0.438, -0.106],
            [x, 0.47, 0.012],
            [x, 0.436, 0.126],
            [x, 0.407, 0.181],
            [x, 0.381, 0.292],
            [x, 0.392, 0.399],
            [x, 0.402, 0.49],
          ],
          34,
        ),
        d ? 0.011 : 0.015,
        8,
      );
      parts.push([
        line.g,
        B.spine,
        (_x, y, z) => {
          const weight = ease((z - 0.137) / 0.327);
          return weight ? [B.loose, weight, 0, -0.395, -0.491] : null;
        },
      ]);
    }
  }
  // The weight of the bell is transferred to the harness. Two aged
  // buckles capture the ends rather than letting them float over the chest.
  for (const s of sides) {
    cowl.tube(
      leather(0x352823),
      [
        [s * 0.11, 0.088, -0.149],
        [s * 0.079, 0.159, -0.17],
        [s * 0.096, 0.282, -0.151],
      ],
      0.026,
      9,
    );
    const x = s * 0.083;
    cowl.block(trim, [x, 0.26, -0.177], [0.061, 0.058, 0.024], 0.005);
    cowl.block(leather(0x3b281e), [x, 0.26, -0.192], [0.034, 0.047, 0.006], 0.002);
    cowl.oval(brass, [x, 0.249, -0.199], [0.005, 0.005, 0.004], 7, 5);
  }
  patch(cowl, leather(0x2f221c), mantle, -PI, PI, 0.047, 0.101, 0.008, 42, 5);
  cowl.block(brass, [0.002, 0.08, -0.157], [0.071, 0.05, 0.011], 0.003);
  // Oiled executioner's hood. The opening is cut away down to the nose.
  const cap = tailor(
    hood,
    [
      [-0.099, 0.13, 0.111, 0, 0.054],
      [-0.039, 0.103, 0.094, 0, 0.03],
      [0.037, 0.106, 0.087, 0, 0.024],
      [0.079, 0.099, 0.094, 0, 0.013],
      [0.101, 0.103, 0.121],
      [0.168, 0.081, 0.102, 0, 0.018],
      [0.192, 0.053, 0.062, 0, 0.017],
      [0.201, 0.026, 0.034, 0, 0.012],
    ],
    true,
    31,
    (a, y, d) => canvas(tint(0x473830, 0.83 + 14 * d)),
    (a, y) => 0.007 * sin(a * 8 + 19 * y),
    80,
    (q, a, h) => {
      q[2] += 0.069 * stain(a * 1.2) * (1 - ease((h - 0.044) * 24));
      return q;
    },
  );
  seam(hood, canvas(0x96714c), (t) => cap(t * tau, 0.098, 0.004), 31, 0.005);
  for (let i = 0; i < 13; i++)
    hood.oval(steel(0x98653a), cap(i * 0.209 - 1.254, 0.108, 0.005), [0.0046, 0.005, 0.007], 7, 4);
  return [...parts, [f.g, B.loose], [cowl.g, B.spine], [hood.g, B.head]];
}

function heavyArm(p: Person, s: number) {
  const f = new Forge(),
    c = p.skin;
  const vein = leather(0x623132);
  const stain = (a: number, y: number) =>
    0.16 + 0.155 * sin(6.3 * a + 22 * y) * cos(y * 48 - 6 * a);
  const at = tailor(
    f,
    [
      [-0.526, 0.049, 0.047, -s * 0.047, -0.104],
      [-0.488, 0.056, 0.056, -s * 0.039, -0.096],
      [-0.397, 0.08, 0.086, -s * 0.027, -0.061],
      [-0.323, 0.087, 0.089, -s * 0.003, -0.012],
      [-0.261, 0.071, 0.08, s * 0.013, 0.004],
      [-0.236, 0.089, 0.093, s * 0.018, 0.017],
      [-0.142, 0.101, 0.109, s * 0.016, 0.003],
      [-0.08, 0.107, 0.117],
      [0.004, 0.119, 0.132, -s * 0.034],
      [0.067, 0.089, 0.097, -s * 0.044],
      [0.094, 0.028, 0.043, -s * 0.062],
    ],
    true,
    26,
    (a, y, d) =>
      y < -0.126
        ? [tint(mixPaint(c, 0x642525, stain(a, y)), 0.93 + 9 * d), M.infected]
        : weave(tint(0xb1a18d, 0.9 + 18 * d)),
    (a, y) => 0.0041 * sin(5 * a + y * 41) + 0.0036 * cos(a * 8 + y * 29),
    57,
  );
  patch(f, canvas(0x503330), at, -PI, PI, -0.15, -0.125, 0.005, 26, 3);
  for (let i = 0; i < 5; i++)
    seam(
      f,
      vein,
      (t) => at(i * 1.32 + 0.21 * sin(t * 8 + i), -0.496 + t * 0.306, 0.002),
      19,
      0.0027,
    );
  f.place(hand({ skin: p.skin, s, near: true, ill: true, grip: 'closed', scale: 1.58 }), (q) =>
    add(q, [-s * 0.045, -0.504, -0.106]),
  );
  return f;
}

function snacker(look: ChibiLook): Segment[] {
  const p = casting(look),
    parts: Segment[] = [[skull(p), B.head]],
    f = new Forge();
  const belly = bellyModel(),
    r = belly.r;
  for (const s of sides)
    f.oval(weave(0xb1a18d), [s * 0.25, 0.306, -0.014], [0.149, 0.133, 0.153], 19, 12);
  const ribs = tailor(
    f,
    [
      [-0.352, 0.193, 0.169, 0, -0.068],
      [-0.308, 0.284, 0.259, 0, -0.072],
      [-0.246, 0.316, 0.292, 0, -0.094],
      [-0.15, 0.362, 0.321, 0, -0.083],
      [-0.011, 0.38, 0.357, 0, -0.068],
      [0.106, 0.359, 0.32, 0, -0.073],
      [0.199, 0.334, 0.296, 0, -0.071],
      [0.27, 0.326, 0.227, 0, -0.029],
      [0.343, 0.299, 0.185, 0, -0.015],
      [0.398, 0.225, 0.147],
      [0.436, 0.145, 0.12, 0, -0.022],
      [0.49, 0.115, 0.104, 0, -0.045],
      [0.524, 0.088, 0.08, 0, -0.05],
    ],
    true,
    62,
    (a, h, d) => {
      const bib = abs(a) < 0.55 && h > 0.239;
      const tear =
        abs(a) < 0.947 + 0.076 * sin(h * 57) &&
        h < 0.194 + 0.028 * sin(a * 28) &&
        h > -0.263 + 0.033 * cos(a * 9.1);
      const gore =
        0.33 * stain((a - 0.21 + sin(h * 12) * 0.2) * 1.31) +
        0.37 * stain((a + sin(h * 19) * 0.17) * 1.76) +
        0.16 * sin(a * 21 + h * 27);
      return tear
        ? [tint(mixPaint(p.skin, 0x591d16, clamp(gore)), 0.88 + 9 * d), M.infected]
        : canvas(
            tint(mixPaint(bib ? 0x9d996f : 0xb8b09d, 0x572016, clamp(gore * 0.92)), 0.93 + 12 * d),
          );
    },
    (a, h) => 0.0064 * sin(13 * a + 21 * h) * cos(35 * h) + 0.0056 * sin(5 * a + 42 * h),
    64,
    (q, a, y) => {
      const cleft = stain(a * 1.57) * stain((y + 0.016) * 7.6);
      q[2] += 0.104 * cleft;
      return q;
    },
  );
  // The belly's split is recessed between two parted folds, encircled
  // by dragged-out threads. Place the enamel just inside the lip.
  const radius = r * 0.616;
  const mouth = (a: number, h: number, d = 0): V => [
    belly.x + radius * sin(a) * h,
    belly.y - 0.5 + r * (0.299 * cos(a) + 0.036 * sin(5 * a) + 0.013 * cos(9 * a)) * h,
    belly.z - 0.126 + 0.088 * sin(a) ** 2 * h * h - 0.024 * cos(a) + 0.006 * sin(3 * a + h) + d,
  ];
  f.surface(
    (u, v) => [mixPaint(0x180a0e, 0x66211e, v * v), M.wet],
    56,
    10,
    (u, v) => mouth(tau * u, 0.004 + v, 0.057 * (1 - v) ** 2 - 0.051),
    { loop: true, reverse: true },
  );
  for (const [d, h, w, col] of [
    [-0.045, 0.914, 0.021, 0x7b2622],
    [-0.041, 1.113, 0.025, 0x9c4a38],
    [-0.014, 1.246, 0.024, 0x805042],
  ]) {
    seam(f, [col, M.scar], (u) => mouth(tau * u, h, d), 53, w);
  }
  for (const s of sides) {
    for (let i = -8; i <= 8; i++) {
      const a = i * 0.152 + (s > 0 ? 0 : PI),
        e = mouth(a, 0.95, -0.043);
      const l = 0.039 + 0.021 * cos(4.5 * i + 0.473 * s);
      f.tube(
        [tint(0xd6b986, 0.9 + 0.097 * sin(i * 3)), M.tooth],
        [e, mad(e, [-sin(a) * 0.3, -s * 0.526, -0.2], l), mad(e, [-sin(a) * 0.59, -s, 0.02], l)],
        [0.018, 0.015, 0.0034],
        8,
      );
    }
    seam(
      f,
      canvas(0x77504a),
      (t) => ribs(s * (1.04 + 0.082 * sin(t * 16.5)), -0.294 + t * 0.528, 0.008),
      28,
      0.006,
    );
    for (let i = 0; i < 9; i++) {
      const q = ribs(s * 0.966, -0.217 + i * 0.048, 0.003);
      f.tube(
        weave(0xbfb39d),
        [
          q,
          add(q, [-s * 0.021, -0.029, -0.014]),
          add(q, [s * 0.006, -0.043 - 0.016 * cos(i), -0.012]),
        ],
        [0.006, 0.003, 0.0014],
        4,
      );
    }
  }
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.166;
    seam(
      f,
      [0x8e6156, M.wet],
      (u) => mix(mouth(a, 0.676, -0.061), mouth(PI - a, 0.76, -0.058), u),
      5,
      0.0025 + 0.0015 * cos(i * 4.2),
    );
  }
  f.oval([0x7b3020, M.wet], [0, -0.065, -0.439], [0.103, 0.049, 0.029], 22, 11);
  for (let i = -2; i <= 2; i++)
    f.oval(
      [0x914429, M.lit],
      [i * 0.023, -0.059 + 0.006 * sin(i * 3), -0.464 + 0.004 * abs(i)],
      [0.017, 0.023 - 0.004 * abs(i), 0.009],
      12,
      6,
    );
  // Stretched collar, seam ribbons and the old bib clasp.
  patch(f, canvas(0x837150), ribs, -PI, PI, 0.432, 0.474, 0.008, 53, 4);
  for (const s of sides) {
    seam(
      f,
      weave(0x713b28),
      (t) => ribs(s * (0.69 - 0.24 * t), 0.206 + t * 0.232, 0.011),
      27,
      0.008,
    );
    seam(
      f,
      canvas(0xcdbaa1),
      (t) => ribs(s * (0.745 - 0.237 * t), 0.213 + t * 0.226, 0.011),
      31,
      0.004,
    );
    for (let i = 0; i < 4; i++)
      f.oval(
        steel(0x776042),
        ribs(0.684 * s, 0.256 + i * 0.038, 0.009),
        [0.009, 0.009, 0.008],
        8,
        5,
      );
  }
  seam(
    f,
    weave(0x6d3525),
    (t) => ribs((t - 0.5) * 1.47, 0.207 - 0.028 * sin(t * PI), 0.01),
    31,
    0.006,
  );
  for (let i = 0; i < 5; i++)
    f.oval(
      [0x592c24, M.scar],
      ribs(-0.46 + 0.18 * i, 0.222 + 0.024 * sin(i * 9), 0.012),
      [0.016, 0.048 - 0.025 * cos(i * 2), 0.012],
      10,
      5,
    );
  patch(f, canvas(0x493027), ribs, -PI, PI, -0.278, -0.257, 0.005, 62, 2);
  parts.push([f.g, B.spine]);
  for (const s of sides) {
    const arm = heavyArm(p, s);
    if (s < 0) {
      // Salvaged fridge door, cream powder coat, seals and rusted corners.
      const door = new Forge();
      door.block(enamel, [-0.145, -0.489, -0.16], [0.082, 0.83, 0.489], 0.028);
      door.block([0xb9af95, M.ceramic], [-0.184, -0.494, -0.161], [0.024, 0.816, 0.478], 0.011);
      for (const j of sides) {
        door.block(rubberBlack, [-0.096, -0.485, -0.163 + j * 0.201], [0.029, 0.756, 0.017], 0.005);
        door.block(gunmetal, [-0.087, -0.485 + j * 0.384, -0.156], [0.029, 0.024, 0.425], 0.006);
      }
      door.block(enamel, [-0.096, -0.486, -0.167], [0.031, 0.729, 0.385], 0.013);
      for (const y of [-0.791, -0.329]) {
        door.block([0x817a68, M.plastic], [-0.051, y, -0.179], [0.111, 0.027, 0.368], 0.007);
        door.tube(
          chrome,
          [
            [-0.083, y + 0.079, -0.34],
            [0.002, y + 0.075, -0.327],
            [0.002, y + 0.075, -0.012],
            [-0.075, y + 0.079, -0.008],
          ],
          0.009,
        );
      }
      door.tube(
        chrome,
        [
          [-0.153, -0.661, -0.159],
          [0.023, -0.674, -0.158],
          [0.023, -0.462, -0.158],
          [-0.161, -0.453, -0.157],
        ],
        0.018,
      );
      for (let i = 0; i < 11; i++) {
        const y = -0.11 - i * 0.069;
        door.oval(rust, [-0.18, y, -0.385], [0.014, 0.007 + 0.007 * abs(sin(3 * i)), 0.012], 8, 4);
      }
      letter(door, gunmetal, 'FROST', [-0.198, -0.181, -0.033], [0, 0, 1], axisY, 0.033);
      const rot = ([x, y, z]: V): V => [x * 0.866025 - z * 0.5, y, x * 0.5 + z * 0.866025];
      arm.place(door.g, ([x, y, z]) => rot([x, y * 0.855 - 0.015, z]), rot);
    } else {
      arm.tube(
        [0xd9c5a2, M.tooth],
        [
          [-0.05, -0.649, -0.078],
          [-0.054, -0.537, -0.177],
          [-0.05, -0.452, -0.322],
        ],
        [0.027, 0.019, 0.025],
        13,
      );
      arm.tube(
        (u, v) => [tint(0x924326, 0.66 + 0.19 * sin(19 * u + 11 * v) + 0.17 * cos(8 * v)), M.wet],
        [
          [-0.049, -0.479, -0.254],
          [-0.05, -0.436, -0.317],
          [-0.058, -0.385, -0.394],
          [-0.067, -0.327, -0.459],
          [-0.063, -0.301, -0.492],
          [-0.058, -0.294, -0.511],
          [-0.054, -0.291, -0.516],
        ],
        [0.03, 0.061, 0.098, 0.092, 0.056, 0.026, 0.006],
        17,
      );
    }
    const leg = new Forge();
    const pants = tailor(
      leg,
      [
        [-0.344, 0.081, 0.082, 0, 0.009],
        [-0.306, 0.103, 0.102, 0, 0.013],
        [-0.214, 0.119, 0.119, 0, -0.033],
        [-0.162, 0.124, 0.126, 0, -0.03],
        [-0.07, 0.137, 0.146, -0.022 * s, 0],
        [0.093, 0.136, 0.142, -0.028 * s, 0.013],
      ],
      true,
      26,
      (a, y, d) => weave(tint(cos(23 * a) > 0.33 ? 0x4e5551 : 0x586071, 0.85 + 16 * d)),
      (a, y) => 0.005 * sin(91 * y + sin(a * 2) * 2) + 0.005 * cos(7 * a + 13 * y),
      61,
    );
    patch(leg, canvas(0x353737), pants, -PI, PI, -0.32, -0.291, 0.006, 25, 3);
    leg.loft(
      rubberBlack,
      [
        [-0.428, 0.096, 0.169, 0, -0.074, 0.648],
        [-0.403, 0.107, 0.176, 0, -0.078, 0.68],
        [-0.385, 0.107, 0.175, 0, -0.079, 0.66],
        [-0.362, 0.096, 0.166, 0, -0.073, 0.69],
      ],
      19,
    );
    leg.loft(
      leather(0x594135),
      [
        [-0.388, 0.097, 0.159, 0, -0.077, 0.67],
        [-0.33, 0.089, 0.149, 0, -0.071, 0.691],
        [-0.311, 0.081, 0.125, 0, -0.051, 0.75],
        [-0.284, 0.079, 0.083, 0, -0.014],
      ],
      19,
    );
    parts.push([arm.g, s > 0 ? B.armR : B.armL], [leg.g, s > 0 ? B.legR : B.legL]);
  }
  return parts;
}

export function signature(k: BossKind, look: ChibiLook): Segment[] {
  switch (k) {
    case 'nurse':
      return nurse(look);
    case 'bell':
      return bell(look);
    case 'snacker':
      return snacker(look);
    case 'snorer':
      return snorer(look);
    case 'pillow':
      return pillow(look);
    case 'sheep':
      return sheep();
  }
}

// A side-sleeper, with a stationary bed under a rolling set of five pivots.
// Plaid is cut on the torso before turning the garment onto the mattress.
function snorer(look: ChibiLook): Segment[] {
  const p = casting(look);
  const bed = new Forge(),
    chest = new Forge(),
    body = new Forge(),
    arm = new Forge(),
    legs = new Forge();
  const mattress = tailor(
    bed,
    [
      [0.011, 1.016, 0.59, 0.34, 0, 0.233],
      [0.028, 1.059, 0.609, 0.34, 0, 0.224],
      [0.124, 1.066, 0.618, 0.34, 0, 0.241],
      [0.153, 1.046, 0.607, 0.34, 0, 0.238],
      [0.169, 1.008, 0.573, 0.34, 0, 0.244],
    ],
    true,
    56,
    (a, y, d) => canvas(tint(cos(53 * a) > 0.516 ? 0xc5ab91 : 0x938775, 0.86 + 15 * d)),
    (a, y) => 0.004 * cos(17 * a + 32 * y),
    62,
  );
  for (const h of [0.032, 0.138])
    seam(bed, weave(0x645644), (t) => mattress(tau * t, h, 0.006), 60, 0.0067);
  for (let i = -5; i <= 5; i++) {
    for (const s of sides)
      bed.oval(leather(0x5e4c38), [i * 0.165 + 0.34, 0.17, s * 0.281], [0.014, 0.006, 0.014], 7, 4);
  }
  cushion(
    bed,
    0xd5cebe,
    [-0.033, 0.259, -0.098],
    [0.706, 0.266, 0.658],
    -0.141,
    -0.069,
    2,
    1,
    true,
  );
  blanket(bed, 0x615d55, [0.406, 0.214, -0.295], 0.686, 0.369, 0.122, 1.93);
  const plaid = (u: number, v: number, w: number): Paint => {
    const a = sin(31 * u),
      b = sin(72 * v);
    const line = cos(31 * u) > 0.927 || cos(72 * v) > 0.917;
    return weave(
      tint(
        line ? 0xaa8265 : a * b > 0.03 ? 0x7c302a : 0x492223,
        0.844 + min(1, 0.7 * a + 0.48 * b) * 0.11 + w * 11,
      ),
    );
  };
  const coat = tailor(
    chest,
    [
      [-0.381, 0.18, 0.182, 0, 0.015],
      [-0.323, 0.231, 0.208, 0, 0.026],
      [-0.278, 0.237, 0.232, 0, 0.015],
      [-0.211, 0.258, 0.246, 0, -0.008],
      [-0.122, 0.285, 0.274, 0, -0.034],
      [-0.048, 0.294, 0.274, 0, -0.051],
      [0.028, 0.279, 0.266, 0, -0.048],
      [0.116, 0.266, 0.228, 0, -0.033],
      [0.18, 0.27, 0.197, 0, -0.022],
      [0.247, 0.264, 0.165, 0, -0.019],
      [0.301, 0.161, 0.149, 0, -0.037],
      [0.328, 0.105, 0.112, 0, -0.066],
      [0.383, 0.083, 0.088, 0, -0.085],
    ],
    true,
    83,
    plaid,
    (a, h) => 0.006 * sin(6 * a + 81 * h + sin(8 * a) * 1.6) + 0.006 * cos(10 * a - 27 * h),
    95,
  );
  patch(chest, weave(0x913f33), coat, -0.106, 0.092, -0.296, 0.306, 0.009, 7, 49);
  for (let i = 0; i < 8; i++)
    chest.oval(
      [0xb29a84, M.plastic],
      coat(0.007, 0.286 - i * 0.073, 0.016),
      [0.011, 0.01, 0.006],
      9,
      6,
    );
  patch(chest, leather(0x392a21), coat, -PI, PI, -0.335, -0.279, 0.011, 56, 4);
  chest.block(steel(0xb49677), coat(0, -0.309, 0.016), [0.084, 0.062, 0.029], 0.006);
  for (const s of sides) {
    seam(
      chest,
      canvas(0x8e4232),
      (t) => coat(s * (0.069 + 0.78 * t), 0.17 + 0.132 * t, 0.018),
      16,
      0.019,
    );
    pouch(chest, 0x71302b, coat, s * 0.269, s * 1.02, 0.056, 0.19, 0.024, true);
  }
  const turn = ([x, y, z]: V): V => [-y, x, z];
  body.place(chest.g, turn, turn);
  body.oval([p.skin, M.infected], [-0.341, 0.024, -0.089], [0.13, 0.103, 0.111], 14, 9);
  const shirt = tailor(
    arm,
    [
      [-0.385, 0.053, 0.064, 0.106, -0.052],
      [-0.291, 0.073, 0.073, 0.096, -0.033],
      [-0.203, 0.098, 0.092, 0.076, -0.022],
      [-0.17, 0.092, 0.094, 0.067, -0.017],
      [-0.072, 0.103, 0.11, 0.018, 0],
      [0.042, 0.118, 0.112],
      [0.084, 0.057, 0.072, -0.006, 0.037],
    ],
    true,
    41,
    plaid,
    (a, h) => 0.006 * sin(h * 83 + 3 * cos(a * 4)),
    86,
  );
  patch(arm, weave(0x531d18), shirt, -PI, PI, -0.372, -0.318, 0.006, 39, 5);
  arm.place(hand({ skin: p.skin, near: true, ill: true, s: 1, grip: 'slack', scale: 1.39 }), (q) =>
    add(q, [0.109, -0.362, -0.058]),
  );
  // Both knees are bent towards the near edge. Trouser legs turn back up
  // the bed past the ankle instead of intersecting the bed side.
  for (const s of sides) {
    const h = s > 0 ? 0.079 : -0.097;
    const path = samplePath(
      [
        [-0.107, h, 0.024],
        [0.061, h, -0.036],
        [0.173, h + 0.011, -0.206],
        [0.223, h + 0.009, -0.309],
        [0.288, h, -0.325],
        [0.373, h + 0.017, -0.225],
        [0.473, h + 0.023, -0.063],
        [0.547, h + 0.004, 0.011],
      ],
      33,
    );
    legs.tube(
      (u, v) =>
        canvas(
          tint(
            0x374454,
            0.772 + 0.182 * cos(75 * v + 2.32 * sin(11 * u)) + 0.12 * sin(u * 17 + v * 7),
          ),
        ),
      path,
      path.map((_, i) => 0.123 - (i / path.length) * 0.059 + 0.009 * sin(i * 2.54)),
      19,
    );
    legs.tube(
      leather(0x3a3026),
      [
        [0.519, h, 0.001],
        [0.581, h, 0.047],
        [0.615, h, 0.127],
        [0.58, h, 0.221],
        [0.529, h, 0.299],
        [0.502, h, 0.309],
      ],
      [0.081, 0.084, 0.076, 0.081, 0.06, 0.016],
      16,
    );
    legs.tube(
      rubberBlack,
      [
        [0.623, h, -0.031],
        [0.67, h, 0.048],
        [0.66, h, 0.12],
        [0.612, h, 0.237],
        [0.55, h, 0.311],
      ],
      [0.034, 0.055, 0.051, 0.052, 0.036],
      13,
    );
    seam(
      legs,
      canvas(0xa69871),
      (t) => [0.121 + 0.422 * t, h + 0.078, -0.191 - 0.14 * sin(4.81 * t)],
      20,
      0.003,
    );
  }
  return [
    [body.g, B.spine],
    [skull(p), B.head],
    [legs.g, B.legL],
    [arm.g, B.armL],
    [bed.g, B.armR],
  ];
}

function pillow(look: ChibiLook): Segment[] {
  const size = look.size ?? 0;
  const hill = new Forge(),
    top = new Forge();
  const feet = [new Forge(), new Forge(), new Forge(), new Forge()];
  const rng = sampler(1792 + size);
  const violet = [0x716777, 0x575e63, 0x686566][size];
  const cover = tailor(
    hill,
    [
      [0.148, 0.48, 0.489],
      [0.206, 0.507, 0.5],
      [0.261, 0.488, 0.479],
      [0.352, 0.482, 0.431, 0.01, 0.009, 0.73],
      [0.426, 0.416, 0.43, 0.019, 0.026, 0.8],
      [0.53, 0.406, 0.412, 0.013, 0.015, 0.75],
      [0.627, 0.415, 0.381, 0.032, 0.016, 0.79],
      [0.716, 0.365, 0.348, 0.022, 0.032, 0.691],
      [0.806, 0.304, 0.32, -0.011, 0.023, 0.781],
      [0.896, 0.27, 0.256, 0.016, 0.021],
      [0.949, 0.168, 0.219, 0.004, 0.02],
      [0.996, 0.117, 0.114, -0.016, 0.014],
    ],
    true,
    89,
    (a, y, d) => {
      const band = cos(49 * y - 4 * a) > 0.775;
      const c = band ? 0x9b8c7c : violet;
      const blood = stain((a + 0.23 + sin(y * 11) * 0.12) * 1.99) * stain((y - 0.46) * 3.3);
      return weave(tint(mixPaint(c, 0x4a201b, blood), 0.72 + 8 * d + 0.143 * cos(a * 12 + 2 * y)));
    },
    (a, y) =>
      0.019 * cos(46 * y + 4 * sin(a * 2) - 2 * a) +
      0.012 * sin(a * 15 + sin(y * 8)) +
      0.019 * cos(a * 9 - 8 * y),
    73,
    (q, a, y) => {
      q[1] += 0.028 * cos(7 * a + 2.2 * y) + 0.053 * sin(3 * a - 6 * y);
      return q;
    },
  );
  // Tufts and crossed quilting stitches. The bottom hem is reinforced.
  for (const s of sides) {
    for (let i = 0; i < 13; i++)
      seam(
        hill,
        weave(s > 0 ? 0x8e7c60 : 0x4f433a),
        (t) => cover((i * tau) / 13 + s * 1.394 * t, 0.186 + 0.713 * t, 0.005),
        41,
        0.0022,
      );
  }
  patch(hill, canvas(0x6e5144), cover, -PI, PI, 0.157, 0.198, 0.011, 91, 7);
  for (const h of [0.161, 0.201, 0.385, 0.729]) {
    seam(hill, canvas(0x463531), (u) => cover(tau * u, h, 0.013), 93, 0.005);
  }
  for (const h of [0.339, 0.624]) {
    patch(hill, leather(0x3a3028), cover, -PI, PI, h, h + 0.056, 0.023, 91, 6);
    for (const a of [-0.138, 2.291]) {
      hill.block(steel(0x827b6d), cover(a, h + 0.028, 0.036), [0.092, 0.062, 0.018], 0.004);
      hill.block(leather(0x483327), cover(a, h + 0.027, 0.06), [0.053, 0.033, 0.016], 0.003);
    }
  }
  const linen = [0xcac4b3, 0x8e9384, 0xc1a792, 0xe2dac4, 0x999794];
  const count = 5 - size;
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count + 0.346;
    cushion(
      hill,
      linen[i],
      cover(a, 0.589 + 0.176 * cos(3 * a), 0.004),
      [0.474, 0.244, 0.248],
      -a,
      0.297 + 0.25 * sin(4 * a),
      i,
      1,
      i % 2 === 0,
    );
    if (i % 2 === size % 2) {
      const at = cover(a, 0.32, 0.005);
      const vec: V = [sin(a), 0, -cos(a)];
      hill.tube(
        [0x8a7662, M.infected],
        [mad(at, vec, -0.082), mad(at, vec, 0.036), mad(at, vec, 0.123)],
        [0.062, 0.048, 0.034],
        12,
      );
      const rot = ([x, y, z]: V): V => [x * cos(a) - z * sin(a), y, z * cos(a) + x * sin(a)];
      hill.place(
        hand({ s: i % 2 ? -1 : 1, near: true, skin: 0xa5967c, ill: true, grip: 'slack' }),
        (p) => add(rot(p), mad(at, vec, 0.114)),
        rot,
      );
    }
  }
  for (let i = 0; i < 5 - size * 2; i++) {
    const k = i / (4 - size * 2 || 1),
      s = i % 2 ? -1 : 1;
    const x = s * (0.139 - 0.092 * k),
      z = 0.091 * cos(i * 3.57);
    cushion(
      top,
      linen[i],
      [x, -0.069 + 0.071 * i, z],
      [0.678 - 0.054 * k, 0.216, 0.477],
      0.25 + i * 1.425,
      0.46 * x + 0.239 * sin(i * 3.1),
      i + 2,
    );
  }
  if (size === 2)
    cushion(top, linen[4], [-0.092, 0.047, 0.065], [0.48, 0.197, 0.411], 1.96, -0.217, 3);
  // Four alternating stance groups remain independent during the splits.
  for (let i = 0; i < 12 - size * 2; i++) {
    const a = (tau * i) / (12 - size * 2);
    const sock = new Forge(),
      c = [0x8b4a3f, 0xb3a28b, 0x526779, 0x998c62][i % 4];
    const length = 0.104 + rng() * 0.04;
    sock.loft(
      weave(0xb3ada0),
      [
        [0.053, 0.049, 0.053],
        [0.085, 0.039, 0.042],
        [0.127, 0.04, 0.051],
        [0.21, 0.067, 0.062, 0, 0.029],
        [0.263, 0.058, 0.061, 0, 0.048],
      ],
      11,
    );
    sock.loft(
      rubberBlack,
      [
        [0.004, 0.064, length, 0, -0.043, 0.7],
        [0.019, 0.067, length + 0.003, 0, -0.042, 0.707],
        [0.026, 0.064, length, 0, -0.043, 0.75],
      ],
      15,
    );
    sock.loft(
      weave(c),
      [
        [0.022, 0.066, length * 0.721, 0, -0.076, 0.663],
        [0.061, 0.069, length * 0.742, 0, -0.077, 0.65],
        [0.091, 0.054, length * 0.519, 0, -0.066],
        [0.1, 0.039, length * 0.328, 0, -0.061],
      ],
      15,
    );
    sock.oval(canvas(tint(c, 1.33)), [0, 0.092, -0.092], [0.02, 0.025, 0.022], 7, 5);
    const rot = ([x, y, z]: V): V => [x * cos(a) - z * sin(a), y, z * cos(a) + x * sin(a)];
    feet[i % 4].place(sock.g, (p) => add(rot(p), [0.4 * sin(a), 0, -0.387 * cos(a)]), rot);
  }
  return [
    [hill.g, B.spine],
    [top.g, B.head],
    ...feet.map((f, i): Segment => [f.g, i + 2]),
  ] as Segment[];
}

// The park mascot is a wool suit with a cracked leather face. A ram's horn
// grows along a logarithmic spiral and the growth rings follow its tangent.
function sheep(): Segment[] {
  const body = new Forge(),
    head = new Forge();
  const wool = (a: number, y: number, w: number) =>
    weave(
      tint(
        0xbbad98,
        0.93 +
          w * 9 +
          0.072 * sin(18 * a + 23 * y) -
          0.37 * stain((a + 0.72 + sin(y * 13) * 0.132) * 2.18) * stain((y + 0.041) * 4),
      ),
    );
  const lock = (a: number, y: number) =>
    0.012 * sin(13 * a + 6 * cos(y * 9)) +
    0.011 * cos(a * 23 + 19 * y) * sin(y * 84 + 2.4 * sin(7 * a));
  const fur = tailor(
    body,
    [
      [-0.325, 0.134, 0.127],
      [-0.283, 0.212, 0.208],
      [-0.22, 0.269, 0.23],
      [-0.14, 0.288, 0.252],
      [-0.054, 0.276, 0.26],
      [0.056, 0.259, 0.243],
      [0.142, 0.253, 0.234],
      [0.204, 0.252, 0.202],
      [0.247, 0.246, 0.187],
      [0.279, 0.194, 0.148],
      [0.34, 0.144, 0.127],
      [0.394, 0.105, 0.107],
    ],
    true,
    67,
    wool,
    lock,
    96,
  );
  const jersey = tailor(
    body,
    [
      [-0.037, 0.306, 0.284],
      [0.018, 0.309, 0.286],
      [0.153, 0.294, 0.271],
      [0.211, 0.285, 0.244],
      [0.257, 0.274, 0.231],
      [0.306, 0.183, 0.184],
      [0.33, 0.157, 0.142],
    ],
    true,
    49,
    (a, y, d) => weave(tint(abs(a) > 1.11 && abs(a) < 2.12 ? 0x7e2824 : 0x374449, 0.89 + 12 * d)),
    (a, y) => lock(a, y) * 0.42,
    67,
  );
  for (const y of [-0.032, 0.257])
    patch(body, canvas(0xc0b89c), jersey, -PI, PI, y, y + 0.027, 0.006, 47, 5);
  for (const s of sides) {
    body.lathe(
      leather(0x3b241b),
      [0, 0.108, s * 0.258],
      2,
      [
        [-0.05, 0.121],
        [-0.042, 0.135],
        [0.043, 0.134],
        [0.05, 0.124],
      ],
      33,
    );
    body.lathe(
      steel(0xa38048),
      [0, 0.108, s * 0.289],
      2,
      [
        [-0.02, 0.128],
        [-0.017, 0.137],
        [0.014, 0.137],
        [0.02, 0.128],
        [0.022, 0.117],
        [-0.021, 0.116],
      ],
      32,
      false,
      true,
    );
    for (let i = 0; i < 8; i++)
      body.oval(
        gunmetal,
        [0.129 * sin((i * PI) / 4), 0.108 + 0.129 * cos((i * PI) / 4), s * 0.309],
        [0.005, 0.005, 0.004],
        6,
        4,
      );
  }
  seam(body, leather(0x52372e), (u) => fur(PI, u * 0.257 - 0.299, 0.018), 21, 0.007);
  body.oval(weave(0x827567), [0, -0.197, 0.246], [0.079, 0.102, 0.071], 12, 8);
  const face = tailor(
    head,
    [
      [-0.23, 0.084, 0.08, 0, 0.031],
      [-0.176, 0.136, 0.119, 0, 0.041],
      [-0.11, 0.15, 0.174, 0, 0.012],
      [-0.014, 0.171, 0.178, 0, 0.002],
      [0.076, 0.188, 0.17],
      [0.139, 0.177, 0.153],
      [0.179, 0.136, 0.121],
      [0.216, 0.037, 0.051],
    ],
    true,
    58,
    wool,
    lock,
    93,
  );
  const muzzle = tailor(
    head,
    [
      [-0.154, 0.059, 0.074, 0, -0.209, 0.68],
      [-0.127, 0.086, 0.117, 0, -0.19, 0.738],
      [-0.088, 0.098, 0.139, 0, -0.167, 0.74],
      [-0.032, 0.122, 0.134, 0, -0.145],
      [0.019, 0.142, 0.121, 0, -0.129],
      [0.083, 0.149, 0.101, 0, -0.105],
      [0.122, 0.107, 0.075, 0, -0.088],
    ],
    true,
    42,
    (a, y, d) => leather(tint(0x574338, 0.79 + 24 * d + 0.213 * abs(sin(2 * a)))),
    (a, y) => 0.0026 * sin(17 * a + 58 * y),
    104,
  );
  head.oval([0x241b17, M.wet], [0, -0.077, -0.301], [0.069, 0.044, 0.036], 19, 10);
  seam(
    head,
    leather(0x18110e),
    (t) => muzzle((t - 0.5) * 2.17, -0.128 + 0.014 * cos(t * 6.28), 0.006),
    24,
    0.006,
  );
  // Individual wisps break up the sheared fleece silhouette.
  const random = sampler(92426);
  for (let i = 0; i < 388; i++) {
    const a = random() * tau,
      y = random() * 0.384 - 0.19;
    if (cos(a) > 0.42 && y < 0.099) continue;
    const point = face(a, y, -0.004),
      tip = face(a + 0.054, y + 0.021, 0.013 + random() * 0.011);
    if (abs(y) < 0.018 && sin(a) < -0.76) {
      random();
      continue;
    }
    head.tube(
      weave(tint(0xb6a68e, 0.76 + 0.42 * random())),
      [point, face(a - 0.024, y + 0.013, 0.009), tip],
      [0.014, 0.009, 0.002],
      5,
    );
  }
  for (const s of sides) {
    const x = s * 0.116;
    head.oval([0x19100e, M.wet], [s * 0.027, -0.067, -0.331], [0.013, 0.011, 0.008], 9, 6);
    head.oval(leather(0x3c2b20), [x, 0.041, -0.164], [0.054, 0.046, 0.05], 18, 11);
    head.oval([0x1b110f, M.eye], [x, 0.043, -0.185], [0.038, 0.029, 0.037], 19, 10);
    head.oval([0xb47832, M.iris], [x, 0.044, -0.215], [0.016, 0.014, 0.009], 17, 9);
    head.oval(leather(0x251814), [x, 0.045, -0.224], [0.014, 0.003, 0.004], 11, 4);
    head.oval([0xffe3ab, M.lit], [x - 0.007, 0.053, -0.221], [0.002, 0.002, 0.002], 7, 4);
    seam(
      head,
      canvas(0x30251d),
      (u) => [s * (0.064 + u * 0.105), 0.057 + 0.016 * sin(PI * u) + u * 0.014, -0.214 + 0.04 * u],
      11,
      0.009,
    );
    const path: V[] = [],
      radius: number[] = [];
    for (let i = 0; i <= 83; i++) {
      const t = i / 83,
        a = t * 5.127 - 0.72;
      const r = 0.215 * (1 - 0.612 * t);
      path.push([
        s * (0.101 + 0.242 * t + 0.056 * sin(t * 2 * PI)),
        0.052 + r * cos(a) - 0.112 * (1 - ease(t * 6.3)),
        0.047 + r * sin(a) + 0.055 * (1 - ease(t * 6.3)),
      ]);
      radius.push((0.074 - 0.071 * t) * (1 + 0.061 * cos(125 * t)));
    }
    head.tube(
      (u, v, i, j) => [
        tint(0x745a38, 0.838 + 0.189 * sin(125 * v) + 0.108 * sin(24 * u + 13 * v)),
        M.tooth,
      ],
      path,
      radius,
      16,
    );
    head.tube(
      weave(0x9e8a6f),
      [
        [s * 0.138, 0.039, -0.066],
        [s * 0.227, -0.021, -0.081],
        [s * 0.281, -0.073, -0.084],
        [s * 0.291, -0.096, -0.076],
      ],
      [0.043, 0.054, 0.033, 0.011],
      13,
    );
    head.oval(leather(0x6f4335), [s * 0.238, -0.038, -0.114], [0.039, 0.038, 0.017], 9, 6);
    seam(
      head,
      leather(0x936a47),
      (u) => face(s * (1.084 + 0.35 * u), -0.177 + u * 0.272, 0.011),
      17,
      0.004,
    );
  }
  const parts: Segment[] = [
    [body.g, B.spine],
    [head.g, B.head],
  ];
  for (const s of sides) {
    for (const leg of [true, false]) {
      const f = new Forge();
      const h = leg ? -0.392 : -0.517;
      const thick = leg ? 1.06 : 0.862;
      const at = tailor(
        f,
        [
          [h + 0.078, 0.058, 0.06],
          [h + 0.126, 0.079, 0.075],
          [h + 0.192, 0.081, 0.088, 0, leg ? 0.043 : 0],
          [h + 0.245, 0.092, 0.092],
          [h + 0.27, 0.102, 0.113],
          [0.016, 0.115 * thick, 0.108, -s * 0.023],
          [0.071, 0.082, 0.074, -s * 0.031],
          [0.092, 0.048, 0.049, -s * 0.044],
        ],
        true,
        27,
        wool,
        lock,
        59,
      );
      patch(f, leather(0x49342a), at, -PI, PI, h + 0.106, h + 0.14, 0.023, 26, 4);
      for (const t of sides)
        f.loft(
          leather(0x372a23),
          [
            [h, 0.046, 0.102, 0.046 * t, -0.038, 0.69],
            [h + 0.022, 0.051, 0.104, 0.043 * t, -0.041, 0.66],
            [h + 0.057, 0.042, 0.088, 0.037 * t, -0.031, 0.72],
            [h + 0.102, 0.039, 0.067, 0.028 * t, 0],
            [h + 0.129, 0.031, 0.05, 0.021 * t, 0],
          ],
          14,
        );
      parts.push([f.g, leg ? (s > 0 ? B.legR : B.legL) : s > 0 ? B.armR : B.armL]);
    }
  }
  return parts;
}
