// Luminaires. The lamp, bracket and visible diffuser share one mesh per
// design. Electrical hardware remains readable even on an unpowered run.
import { M, tau, type Paint } from './forge';
import { Supply, iron, brass, rub, sides, plastic, ink, paper } from './supply';
import { oxide, grip, machined } from './workshop';

import type { Model } from './stock';
import { coated, porcelain, alloy, glow } from '../blueprints/surfaces';
const { sin, cos } = Math;
const nickel = alloy(0xa0aaa7);
const shade = oxide(0x636e69);
const dark = oxide(0x3a4342);
const ivory = porcelain(0xd9d3c4);
const amber: Paint = [0xffcc83, M.opal];
const off: Paint = porcelain(0x989989);
const filament: Paint = [0xffc777, M.tube];

export const lamps = [
  'shop',
  'recess',
  'fault',
  'dead',
  'dome',
  'shade',
  'quay',
  'arc',
  'bollard',
  'yard',
  'watch',
  'exit',
  'bulkhead',
] as const;
export type Lamp = (typeof lamps)[number];

/** Two fluorescent lamps, ballast housing and folded reflectors. Width
 * 1.78 m. Height .62 m suspended, .207 m on a low ceiling. */
function shop(f: Supply, key: Lamp) {
  const suspended = key !== 'recess';
  const h = suspended ? 0.62 : 0.207;
  const lit = key !== 'dead',
    fault = key === 'fault';
  const pale = coated();
  if (suspended) {
    for (const s of sides) {
      const x = 0.61 * s;
      f.lathe(
        iron,
        [x, 0, 0],
        1,
        [
          [0.153, 0.012],
          [h - 0.042, 0.012],
          [h - 0.035, 0.026],
          [h - 0.023, 0.03],
          [h - 0.021, 0.049],
          [h, 0.049],
        ],
        f.n / 2,
      );
      if (f.near) {
        f.lathe(
          nickel,
          [x, 0, 0],
          1,
          [
            [0.191, 0.022],
            [0.229, 0.023],
            [0.249, 0.016],
          ],
          8,
        );
        f.block(dark, [x, 0.181, 0], [0.118, 0.04, 0.162], 0.006);
        f.cord(
          iron,
          [
            [x - 0.056, 0.164, 0.069],
            [x - 0.049, 0.187, 0.068],
            [x + 0.058, 0.187, 0.068],
            [x + 0.061, 0.164, 0.069],
          ],
          0.007,
        );
      }
    }
    if (f.near) {
      f.lathe(
        dark,
        [0.783, h, -0.091],
        1,
        [
          [-0.024, 0.053],
          [0, 0.062],
        ],
        f.n,
      );
      f.cord(
        grip(0x353a36),
        [
          [0.773, h - 0.021, -0.096],
          [0.736, 0.439, -0.13],
          [0.657, 0.344, -0.154],
          [0.548, 0.252, -0.133],
          [0.453, 0.204, -0.066],
          [0.416, 0.154, 0.016],
        ],
        0.011,
      );
      f.cord(
        rub,
        [
          [0.791, h - 0.011, -0.071],
          [0.827, 0.374, -0.112],
          [0.773, 0.271, -0.156],
          [0.436, 0.151, -0.113],
        ],
        0.007,
      );
    }
  } else {
    f.block(iron, [0, 0.179, 0], [1.712, 0.056, 0.363], 0.011);
  }
  f.block(shade, [0, 0.126, 0], [1.692, 0.107, 0.39], 0.022);
  f.block(pale, [0, 0.15, 0], [1.661, 0.051, 0.411], 0.013);
  f.block(ivory, [0, 0.092, 0], [1.703, 0.018, 0.417], 0.006);
  f.block(pale, [0, 0.064, 0], [1.592, 0.051, 0.084], 0.013);
  for (const k of sides) {
    const side = new Supply(f.near);
    side.block(pale, [0, 0, 0], [1.714, 0.101, 0.016], 0.005);
    if (f.near) side.block(nickel, [0, -0.048, 0.004 * k], [1.715, 0.007, 0.023], 0.003);
    f.put(side.g, [0, 0.088, k * 0.231], 0, -k * 0.556);
    f.block(pale, [k * 0.83, 0.071, 0], [0.067, 0.142, 0.49], 0.013);
    if (f.near) {
      f.block(shade, [k * 0.844, 0.059, 0], [0.053, 0.115, 0.442], 0.013);
      f.block(iron, [k * 0.806, 0.032, 0], [0.104, 0.053, 0.473], 0.011);
      f.block(ivory, [k * 0.81, 0.068, 0], [0.076, 0.031, 0.445], 0.006);
      for (let i = 0; i < 12; i++)
        f.block(dark, [k * (0.244 + 0.038 * i), 0.149, 0.206 * k], [0.023, 0.017, 0.006], 0.003);
      for (const t of sides) f.pin(brass, k * 0.871, 0.067, t * 0.167, 0.012, 0);
    }
    const z = k * 0.128;
    const burn = lit && (!fault || k === 1);
    const bulb: Paint = burn
      ? [key === 'fault' ? 0xace8e5 : 0xd5eee5, key === 'fault' ? M.spent : M.tube]
      : off;
    f.lathe(
      bulb,
      [0, 0.044, z],
      0,
      [
        [-0.749, 0.025],
        [0.749, 0.025],
      ],
      f.near ? 16 : 7,
    );
    for (const s of sides) {
      f.block(ivory, [0.77 * s, 0.063, z], [0.083, 0.087, 0.089], 0.013);
      if (f.near) {
        const x = 0.723 * s;
        f.lathe(
          brushed(),
          [x, 0.044, z],
          0,
          [
            [-0.017, 0.029],
            [0.017, 0.029],
          ],
          12,
        );
        f.lathe(
          burn ? glow(0xaab4a3) : plastic(0x787e76),
          [s * 0.693, 0.044, z],
          0,
          [
            [-0.017, 0.02551],
            [0.017, 0.02551],
          ],
          16,
        );
        f.block(rub, [0.78 * s, 0.123, 0.228 * k], [0.058, 0.033, 0.012], 0.002);
      }
    }
  }
  if (f.near) {
    for (const x of [-0.533, 0, 0.533]) f.pin(nickel, x, 0.039, 0, 0.009, 1);
    f.block(paper(0xaaa18f), [0.278, 0.038, 0], [0.213, 0.002, 0.051]);
    f.print(ink, '24 W   AC', 0.277, 0.036, 0, 0.019, true, -1);
  }
}
const brushed = () => machined(0x797e7d);

function hanging(f: Supply, glassShade: boolean) {
  const n = f.near ? 32 : 12;
  f.lathe(
    rub,
    [0, 0, 0],
    1,
    [
      [0.418, 0.017],
      [1.078, 0.013],
      [1.091, 0.082],
      [1.14, 0.096],
    ],
    n / 2,
  );
  f.lathe(
    brass,
    [0, 0, 0],
    1,
    [
      [0.261, 0.063],
      [0.278, 0.079],
      [0.454, 0.07],
      [0.466, 0.097],
      [0.491, 0.093],
      [0.498, 0.063],
      [0.542, 0.044],
    ],
    n,
  );
  if (glassShade) {
    f.loft(
      amber,
      [
        [0.007, 0.184, 0.184],
        [0.071, 0.313, 0.313],
        [0.147, 0.388, 0.388],
        [0.369, 0.364, 0.364],
        [0.396, 0.298, 0.298],
        [0.422, 0.192, 0.192],
      ],
      n,
    );
    f.lathe(
      coated(),
      [0, 0.404, 0],
      1,
      [
        [-0.037, 0.376],
        [-0.02, 0.38],
        [0.018, 0.318],
        [0.057, 0.169],
      ],
      n,
    );
    f.lathe(
      iron,
      [0, 0, 0],
      1,
      [
        [0, 0.228],
        [0.028, 0.224],
        [0.034, 0.204],
      ],
      n,
    );
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      f.tube(
        iron,
        [
          [0.22 * cos(a), 0.012, 0.22 * sin(a)],
          [0.408 * cos(a), 0.149, 0.408 * sin(a)],
          [0.367 * cos(a), 0.384, 0.367 * sin(a)],
        ],
        0.009,
        6,
      );
    }
    return;
  }
  f.lathe(
    filament,
    [0, 0, 0],
    1,
    [
      [0, 0.048],
      [0.019, 0.091],
      [0.072, 0.119],
      [0.147, 0.109],
      [0.233, 0.051],
      [0.277, 0.046],
    ],
    n,
  );
  f.lathe(
    coated(),
    [0, 0, 0],
    1,
    [
      [0.113, 0.431],
      [0.193, 0.401],
      [0.351, 0.205],
      [0.437, 0.139],
      [0.462, 0.108],
    ],
    n,
    false,
  );
  f.lathe(
    porcelain(0xf3e3c3),
    [0, 0, 0],
    1,
    [
      [0.421, 0.126],
      [0.341, 0.195],
      [0.185, 0.39],
      [0.112, 0.422],
    ],
    n,
    false,
  );
  f.lathe(
    dark,
    [0, 0, 0],
    1,
    [
      [0.088, 0.421],
      [0.096, 0.439],
      [0.119, 0.439],
      [0.124, 0.422],
      [0.119, 0.412],
      [0.097, 0.412],
    ],
    n,
    false,
    true,
  );
  if (f.near) {
    for (let i = 0; i < 16; i++) {
      const a = (tau * i) / 16;
      f.tube(
        iron,
        [
          [0.115 * cos(a), 0.443, 0.115 * sin(a)],
          [0.203 * cos(a), 0.352, 0.203 * sin(a)],
        ],
        0.005,
        6,
      );
    }
    f.cord(
      rub,
      [
        [0, 1.12, 0],
        [0.066, 0.73, 0.013],
        [0.141, 0.648, 0.031],
        [0.026, 0.473, 0.021],
      ],
      0.008,
    );
  }
}
function standard(f: Supply, high: boolean) {
  const top = high ? 3.51 : 3.067;
  f.lathe(
    coated(0.79),
    [0, 0, 0],
    1,
    [
      [0, 0.229],
      [0.073, 0.225],
      [0.093, 0.201],
      [0.114, 0.181],
      [0.186, 0.169],
      [0.259, 0.141],
      [0.612, 0.131],
      [0.729, 0.083],
      [top, 0.058],
    ],
    f.near ? 20 : 9,
  );
  for (const y of [0.111, 0.319, 0.619, top - 0.09])
    f.lathe(
      iron,
      [0, y, 0],
      1,
      [
        [-0.024, y > 1 ? 0.069 : y > 0.24 ? 0.152 : 0.191],
        [0.015, y > 1 ? 0.069 : y > 0.24 ? 0.149 : 0.183],
      ],
      f.near ? 16 : 8,
    );
  f.block(pitch(), [0, 0.464, 0.131], [0.119, 0.237, 0.029], 0.014);
  if (f.near) {
    f.block(iron, [0, 0.464, 0.154], [0.103, 0.212, 0.018], 0.009);
    for (const y of [0.414, 0.496]) f.pin(brass, 0, y, 0.164, 0.0084);
    for (const s of sides)
      for (const t of sides)
        f.lathe(
          nickel,
          [s * 0.146, 0, t * 0.14],
          1,
          [
            [0, 0.022],
            [0.084, 0.022],
            [0.113, 0.016],
          ],
          6,
        );
    f.block(paper(0xb1a889), [0, 1.412, 0.081], [0.111, 0.197, 0.007], 0.003);
    f.print(ink, 'S 17', 0, 1.45, 0.086, 0.023);
    f.print(ink, '041', 0, 1.392, 0.086, 0.016);
    for (let i = 0; i < 3; i++)
      f.lathe(
        i === 1 ? oxide(0x9e602c) : grip(0x3b3636),
        [0, 1.273 + i * 0.026, 0],
        1,
        [
          [0, 0.087],
          [0.026, 0.086],
        ],
        16,
        false,
      );
  }
}
const pitch = () => grip(0x303331);
function quay(f: Supply) {
  standard(f, false);
  const n = f.near ? 24 : 10;
  f.lathe(
    coated(),
    [0, 0, 0],
    1,
    [
      [2.938, 0.101],
      [3.019, 0.107],
      [3.157, 0.178],
      [3.189, 0.264],
      [3.242, 0.274],
    ],
    n,
  );
  f.lathe(
    amber,
    [0, 0, 0],
    1,
    [
      [3.192, 0.193],
      [3.283, 0.248],
      [3.649, 0.296],
      [3.71, 0.302],
    ],
    n,
  );
  f.lathe(
    coated(0.916),
    [0, 0, 0],
    1,
    [
      [3.676, 0.349],
      [3.706, 0.361],
      [3.741, 0.342],
      [3.877, 0.116],
      [3.892, 0.049],
    ],
    n,
  );
  f.lathe(
    dark,
    [0, 0, 0],
    1,
    [
      [3.864, 0.072],
      [3.892, 0.081],
      [3.921, 0.051],
      [3.984, 0.026],
    ],
    n,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6;
    f.tube(
      iron,
      [
        [0.238 * cos(a), 3.21, 0.238 * sin(a)],
        [0.27 * cos(a), 3.292, 0.27 * sin(a)],
        [0.314 * cos(a), 3.71, 0.314 * sin(a)],
      ],
      0.016,
      6,
    );
    if (f.near)
      f.tube(
        dark,
        [
          [0.337 * cos(a), 3.725, 0.337 * sin(a)],
          [0.102 * cos(a), 3.886, 0.102 * sin(a)],
        ],
        0.014,
        6,
      );
  }
  if (f.near)
    f.lathe(
      brushed(),
      [0, 3.41, 0],
      1,
      [
        [-0.013, 0.286],
        [0.014, 0.288],
        [0.014, 0.276],
        [-0.013, 0.273],
      ],
      n,
      false,
      true,
    );
}
function arc(f: Supply) {
  standard(f, true);
  f.cord(
    coated(),
    [
      [0, 3.433, 0],
      [0, 3.834, 0.021],
      [0, 4.021, 0.136],
      [0, 4.139, 0.463],
      [0, 4.192, 1.154],
    ],
    0.048,
  );
  f.cord(
    iron,
    [
      [0, 3.48, 0.026],
      [0, 3.598, 0.215],
      [0, 3.998, 0.711],
      [0, 4.171, 0.902],
    ],
    0.021,
  );
  f.lathe(
    shade,
    [0, 4.167, 1.059],
    2,
    [
      [-0.134, 0.067],
      [0.087, 0.071],
    ],
    f.near ? 14 : 6,
  );
  f.loft(
    coated(),
    [
      [4.081, 0.201, 0.391, 0, 1.361, 0.637],
      [4.103, 0.236, 0.434, 0, 1.341, 0.647],
      [4.208, 0.223, 0.456, 0, 1.342, 0.709],
      [4.262, 0.158, 0.351, 0, 1.381, 0.735],
      [4.274, 0.112, 0.217, 0, 1.298, 0.817],
    ],
    f.near ? 22 : 10,
  );
  f.loft(
    amber,
    [
      [3.963, 0.081, 0.209, 0, 1.422],
      [3.991, 0.166, 0.293, 0, 1.42, 0.821],
      [4.087, 0.201, 0.352, 0, 1.417, 0.657],
    ],
    f.near ? 22 : 10,
  );
  if (f.near) {
    f.lathe(
      brass,
      [0, 4.272, 1.308],
      1,
      [
        [-0.011, 0.052],
        [0.039, 0.049],
      ],
      12,
    );
    f.block(rub, [0, 4.311, 1.308], [0.074, 0.026, 0.062], 0.008);
    for (const s of sides)
      for (let i = 0; i < 4; i++) f.pin(dark, 0.224 * s, 4.141, 1.202 + 0.118 * i, 0.013, 0);
    for (let i = 0; i < 8; i++)
      f.block(shade, [0, 4.235, 1.038 + i * 0.062], [0.272, 0.022, 0.013], 0.004);
  }
}

function guard(f: Supply, k: Lamp) {
  const watch = k === 'watch',
    emergency = k === 'exit';
  const lit: Paint = [watch ? 0xffcb76 : emergency ? 0xff683b : 0xd2f6f0, M.opal];
  const n = f.near ? 28 : 12;
  const cover = coated(0.874);
  f.lathe(
    dark,
    [0, 0.167, 0],
    2,
    [
      [0, 0.167],
      [0.034, 0.167],
      [0.061, 0.147],
    ],
    n,
  );
  f.lathe(
    cover,
    [0, 0.167, 0],
    2,
    [
      [0.051, 0.157],
      [0.081, 0.149],
      [0.092, 0.117],
    ],
    n,
  );
  f.lathe(
    lit,
    [0, 0.167, 0],
    2,
    [
      [0.079, 0.127],
      [0.133, 0.117],
      [0.168, 0.087],
      [0.189, 0.022],
    ],
    n,
  );
  for (const s of sides) {
    f.block(cover, [0.164 * s, 0.165, 0.034], [0.084, 0.071, 0.036], 0.009);
    f.pin(nickel, 0.183 * s, 0.164, 0.056, 0.014);
  }
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.053;
    const r = Math.sqrt(0.132 ** 2 - a * a);
    f.cord(
      iron,
      [
        [-r, 0.167 + a, 0.071],
        [-r * 0.79, 0.167 + a, 0.087 + 0.86 * r],
        [0, 0.167 + a, 0.087 + 0.883 * r],
        [r * 0.79, 0.167 + a, 0.087 + 0.86 * r],
        [r, 0.167 + a, 0.071],
      ],
      0.007,
    );
  }
  f.cord(
    iron,
    [
      [0, 0.039, 0.078],
      [0, 0.066, 0.181],
      [0, 0.166, 0.206],
      [0, 0.287, 0.166],
      [0, 0.304, 0.071],
    ],
    0.009,
  );
}

/** Flanged cast bollard and the taller yard fitting share a weatherproof
 * cable hatch. The emitters sit at the surveyed 1.18 and 3.98 m centres. */
function yardLight(f: Supply, tall: boolean) {
  const metal = coated(0.82),
    seg = f.near ? 16 : 8;
  f.lathe(
    metal,
    [0, 0, 0],
    1,
    [
      [0, 0.158],
      [0.027, 0.158],
      [0.043, 0.128],
      [0.209, 0.124],
      [0.236, 0.091],
      [tall ? 0.49 : 0.31, 0.073],
      [tall ? 4.024 : 1.045, tall ? 0.052 : 0.072],
    ],
    seg,
  );
  if (f.near) {
    for (const sx of sides)
      for (const sz of sides) {
        f.lathe(
          nickel,
          [sx * 0.097, 0.027, sz * 0.097],
          1,
          [
            [0, 0.013],
            [0.014, 0.012],
          ],
          6,
        );
      }
    f.block(dark, [0, 0.134, 0.118], [0.105, 0.134, 0.022], 0.009);
    for (const y of [0.084, 0.182]) f.block(nickel, [0, y, 0.133], [0.015, 0.007, 0.005], 0.002);
  }
  if (!tall) {
    f.lathe(
      amber,
      [0, 0, 0],
      1,
      [
        [1.039, 0.082],
        [1.067, 0.107],
        [1.273, 0.107],
        [1.293, 0.089],
      ],
      seg,
    );
    for (const y of [1.033, 1.278])
      f.lathe(
        dark,
        [0, y, 0],
        1,
        [
          [0, 0.122],
          [0.02, 0.126],
          [0.038, 0.119],
        ],
        seg,
      );
    f.lathe(
      metal,
      [0, 1.316, 0],
      1,
      [
        [0, 0.128],
        [0.024, 0.13],
        [0.052, 0.065],
      ],
      seg,
    );
    if (f.near)
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6;
        f.block(iron, [sin(a) * 0.107, 1.166, cos(a) * 0.107], [0.014, 0.239, 0.014], 0.002);
      }
    return;
  }
  f.lathe(
    iron,
    [0, 3.852, 0],
    1,
    [
      [0, 0.064],
      [0.059, 0.089],
      [0.124, 0.09],
    ],
    seg,
  );
  f.block(dark, [0, 4.04, 0], [0.724, 0.114, 0.432], 0.022);
  for (const s of sides) {
    f.block(amber, [s * 0.189, 3.976, 0], [0.293, 0.033, 0.342], 0.012);
    if (!f.near) continue;
    for (let i = -2; i <= 2; i++) {
      f.block(filament, [s * 0.189, 3.958, i * 0.061], [0.241, 0.008, 0.021], 0.003);
      f.block(metal, [s * 0.184, 4.115, i * 0.073], [0.305, 0.039, 0.023], 0.005);
    }
    f.tube(
      iron,
      [
        [0, 3.74, 0],
        [s * 0.17, 3.902, 0],
        [s * 0.317, 3.998, 0],
      ],
      0.017,
    );
  }
}

export function luminaire(k: Lamp): Model {
  const street = k === 'arc' || k === 'quay' || k === 'yard';
  return {
    key: 'light/' + k,
    detail: street ? 17 : 10,
    radius: street ? 4.89 : 1.41,
    build(near) {
      const f = new Supply(near);
      switch (k) {
        case 'shade':
        case 'dome':
          hanging(f, k === 'shade');
          break;
        case 'quay':
          quay(f);
          break;
        case 'bollard':
        case 'yard':
          yardLight(f, k === 'yard');
          break;
        case 'arc':
          arc(f);
          break;
        case 'watch':
        case 'exit':
        case 'bulkhead':
          guard(f, k);
          break;
        default:
          shop(f, k);
      }
      return f.g;
    },
  };
}
