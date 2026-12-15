import {
  spec,
  form,
  ornament,
  Construction,
  furnish,
  alloy,
  porcelain,
  timber,
  type Placement,
} from './surfaces';
import { brushed } from './joinery';
import { M, mixPaint, type V, type Section } from '../realism/forge';
import { iron, brass, paper, sides } from '../realism/supply';

import { weave, seam } from '../realism/garments';

const { sin, cos, abs, max, PI } = Math;

import { tailor, patch, type Ellipse } from '../realism/garments';
import { hand } from '../realism/hands';
import { linen } from './bedding';
// A pair of clothing displays. Both rigging blocks are fixed to the stand.
// This prop never enters actor picking, hit tests or the horde stream.
const wax = porcelain(0xc9c1ac),
  rim = alloy(0x675643),
  piping = weave(0xcac0a9);
function fitting(f: Construction) {
  const n = f.near ? 26 : 11;
  f.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [0, 0.184],
      [0.013, 0.188],
      [0.02, 0.182],
      [0.04, 0.132],
      [0.055, 0.081],
      [0.067, 0.048],
      [0.074, 0.043],
    ],
    n,
  );
  f.lathe(
    brass,
    [0, 0, 0],
    1,
    [
      [0.042, 0.048],
      [0.114, 0.043],
      [0.129, 0.025],
    ],
    n,
  );
  f.lathe(
    brushed,
    [0, 0, 0],
    1,
    [
      [0.115, 0.018],
      [0.636, 0.018],
      [0.639, 0.023],
      [0.672, 0.023],
      [0.674, 0.014],
      [0.887, 0.014],
    ],
    n,
  );
  f.lathe(
    timber(0x774a2b),
    [0, 0, 0],
    1,
    [
      [0.748, 0.036],
      [0.773, 0.036],
      [0.79, 0.022],
      [0.839, 0.063],
      [0.843, 0.076],
    ],
    n,
  );
  const rows: Section[] = [
    [0.837, 0.162, 0.117],
    [0.857, 0.178, 0.121],
    [0.931, 0.174, 0.128, 0, 0.009],
    [1.012, 0.14, 0.101, 0, 0.005],
    [1.084, 0.123, 0.093],
    [1.183, 0.151, 0.107, 0, -0.005],
    [1.23, 0.168, 0.116, 0, -0.006],
    [1.278, 0.166, 0.106],
    [1.353, 0.166, 0.088],
    [1.374, 0.151, 0.082],
    [1.408, 0.068, 0.053],
    [1.449, 0.055, 0.049],
  ];
  const at = tailor(f, rows, f.near, 36, () => linen());
  for (const y of [0.846, 1.084, 1.396]) {
    patch(f, linen(0.684), at, -PI, PI, y, y + 0.008, 0.003, n, 1);
  }
  for (const s of sides) {
    f.lathe(
      brass,
      [s * 0.161, 1.316, 0.007],
      0,
      [
        [-0.017, 0.046],
        [-0.002, 0.054],
        [0.011, 0.047],
      ],
      n,
    );
    f.lathe(
      timber(0x674427),
      [s * 0.164, 1.316, 0.007],
      0,
      [
        [-0.016, 0.038],
        [0.016, 0.038],
      ],
      n,
    );
    if (f.near) {
      for (const a of [0.635, 1.643, 2.592])
        seam(f, linen(0.74), (t) => at(s * a, 0.852 + t * 0.527, 0.0016), 32, 0.0017);
    }
  }
  f.lathe(
    timber(0x503422),
    [0, 0, 0],
    1,
    [
      [1.429, 0.057],
      [1.446, 0.061],
      [1.452, 0.06],
      [1.463, 0.036],
      [1.466, 0.021],
      [1.478, 0.019],
    ],
    n,
  );
  f.oval(brass, [0, 1.484, 0], [0.021, 0.016, 0.021], n, 8);
  f.orient();
}
// The model faces -Z in the same frame as living bodies. An oval join at
// the shoulder and a resin neck give its identity away in dim lighting.
function blank(f: Construction, tip: number) {
  const n = f.near ? 36 : 14;
  f.loft(
    wax,
    [
      [1.323, 0.083, 0.071],
      [1.403, 0.063, 0.058],
      [1.472, 0.051, 0.048, 0, -0.017],
      [1.516, 0.057, 0.056, 0, -0.009],
    ],
    n,
  );
  f.lathe(
    rim,
    [0, 1.466, -0.011],
    1,
    [
      [0, 0.055],
      [0.003, 0.055],
    ],
    n,
  );
  const head = new Construction(f.near, {});
  const profile: Section[] = [
    [0, 0.015, 0.026, 0, -0.055],
    [0.007, 0.029, 0.042, 0, -0.045],
    [0.023, 0.049, 0.059, 0, -0.031],
    [0.048, 0.064, 0.076, 0, -0.016],
    [0.082, 0.074, 0.086, 0, -0.005],
    [0.111, 0.078, 0.09, 0, 0.001],
    [0.128, 0.077, 0.094, 0, 0.004],
    [0.149, 0.078, 0.095, 0, 0.006],
    [0.18, 0.075, 0.09, 0, 0.008],
    [0.204, 0.064, 0.079, 0, 0.011],
    [0.223, 0.048, 0.057, 0, 0.009],
    [0.232, 0.032, 0.04, 0, 0.009],
    [0.237, 0.011, 0.015, 0, 0.008],
  ];
  const bell = (x: number) => Math.exp(-x * x);
  head.loft(wax, profile, n, true, ([x, y, z], a) => {
    const t = max(-cos(a), 0) ** 2;
    const bridge = bell(x / 0.013) * bell((y - 0.074) / 0.037);
    const orbit = bell((abs(x) - 0.036) / 0.021) * bell((y - 0.105) / 0.019);
    return [x, y, z + t * (0.004 * orbit - 0.008 * bridge)];
  });
  const cuffRing = tailor(
    head,
    [
      [0.14, 0.082, 0.099, 0, 0.007],
      [0.149, 0.085, 0.102, 0, 0.007],
      [0.174, 0.085, 0.101, 0, 0.007],
      [0.179, 0.083, 0.1, 0, 0.007],
    ],
    f.near,
    32,
    () => piping,
  );
  head.loft(
    linen(0.91),
    [
      [0.165, 0.08, 0.093, 0, 0.007],
      [0.188, 0.079, 0.094, 0, 0.007],
      [0.226, 0.067, 0.076, tip * 0.012, 0.012],
      [0.251, 0.05, 0.063, tip * 0.037, 0.018],
      [0.255, 0.039, 0.051, tip * 0.063, 0.017],
      [0.264, 0.026, 0.025, tip * 0.089, 0.016],
    ],
    n,
  );
  head.tube(
    linen(0.934),
    [
      [tip * 0.068, 0.245, 0.017],
      [tip * 0.097, 0.251, 0.017],
      [tip * 0.129, 0.219, 0.009],
      [tip * 0.128, 0.167, -0.002],
    ],
    [0.034, 0.028, 0.022, 0.009],
    f.near ? 12 : 6,
  );
  head.oval(piping, [tip * 0.128, 0.153, -0.004], [0.032, 0.033, 0.034], n, 8);
  if (f.near)
    for (const y of [0.145, 0.173])
      patch(head, linen(0.67), cuffRing, -PI, PI, y, y + 0.003, 0.002, 32, 1);
  f.put(head.g, [0, 1.471, -0.037], -0.235 * tip, 0.036, tip * 0.021);
}

// Bias-cut striped sleepwear. Ripples accumulate over the cuff and sole.
// Keep pattern phase on each panel so it cannot slide as the camera moves.
function cut(f: Construction, rows: Section[], n: number, seed: number, pale = false) {
  const bell = (x: number) => Math.exp(-x * x);
  const hem = rows[0][0];
  return tailor(
    f,
    rows,
    f.near,
    n,
    (a, y, w) =>
      linen(
        (pale ? 0.954 : 0.821) +
          0.062 * cos(a * n * 0.5) +
          w * 9.5 +
          0.047 * sin(y * 27 + seed + a * 2),
      ),
    (a, y) =>
      Math.min(1, Math.max(0, (y - hem - 0.019) * 26)) *
      (0.0031 * sin(7 * a + 3.5 * y + seed) +
        0.0025 * cos(11 * a - 4.5 * y) +
        0.0032 * sin(y * 37 + 2 * a + seed) +
        0.0047 * bell((y - hem - 0.044) / 0.051) * sin(93 * y + 3 * a + seed)),
    36,
  );
}
function hemBands(f: Construction, at: Ellipse, y: number, n = 24) {
  patch(f, linen(0.621), at, -PI, PI, y, y + 0.018, 0.003, f.near ? n : Math.floor(n * 0.38));
  if (f.near) {
    patch(f, piping, at, -PI, PI, y + 0.013, y + 0.017, 0.0044, n);
    seam(f, linen(0.639), (t) => at((t - 0.5) * 2 * PI, y + 0.027, 0.0014), n, 0.0017);
  }
}
function pajamas(f: Construction, tip: number) {
  const n = f.near ? 24 : 11;
  const coat = cut(
    f,
    [
      [0.813, 0.177, 0.127, 0, 0.008, 0.86],
      [0.838, 0.182, 0.126, 0, 0.011, 0.89],
      [0.925, 0.169, 0.122, 0, 0.012, 0.883],
      [1.036, 0.147, 0.107, 0, 0.013],
      [1.098, 0.145, 0.112, 0, 0.009],
      [1.183, 0.164, 0.12, 0, 0.004],
      [1.236, 0.177, 0.121],
      [1.296, 0.177, 0.112],
      [1.354, 0.182, 0.095],
      [1.389, 0.145, 0.074],
      [1.422, 0.083, 0.072],
    ],
    36,
    2.47,
    true,
  );
  hemBands(f, coat, 0.816, 36);
  const panel = (y: number) => 0.15 * sin(13 * y + 0.36) * 0.183;
  f.surface(
    linen(0.78),
    3,
    f.near ? 28 : 7,
    (u, v) => {
      const y = 0.822 + v * 0.559;
      return coat(panel(y) + (u - 0.5) * 0.195, y, 0.0035);
    },
    { reverse: true },
  );
  for (let j = 0; j < 5; j++) {
    const y = 0.886 + j * 0.098;
    const p = coat(panel(y), y, 0.005);
    f.lathe(
      piping,
      p,
      2,
      [
        [-0.005, 0.01],
        [-0.003, 0.011],
        [0.002, 0.011],
      ],
      n,
    );
    if (f.near)
      for (const s of sides) f.pin(linen(0.542), p[0] + s * 0.0026, y, p[2] - 0.005, 0.0015, 2);
  }
  for (const s of sides) {
    const lapel = (u: number, v: number): V => {
      const y = 1.239 + 0.166 * v + 0.039 * u * (1 - v);
      const a = v * v * 0.881 + (0.096 + 0.528 * v) * u;
      const d = 0.008 + 0.009 * sin(v * PI) + 0.006 * u;
      return coat(a * s, y, d);
    };
    f.surface(linen(0.723), 6, 9, lapel, { reverse: s > 0 });
    if (f.near) seam(f, piping, (t) => lapel(1, t), 17, 0.0025);
  }
  patch(f, linen(0.718), coat, -0.919, -0.31, 1.112, 1.21, 0.0058, 11, 12);
  patch(f, piping, coat, -0.936, -0.292, 1.196, 1.203, 0.008, 8);
  if (f.near)
    for (const a of [-0.907, -0.322])
      seam(f, linen(0.711), (t) => coat(a, 1.112 + 0.09 * t, 0.0074), 12, 0.0012);
  for (const s of sides) {
    const out = s * tip > 0;
    const offset = out ? -0.082 : 0.048;
    const x = 0.106 * s;
    const leg = cut(
      f,
      [
        [0.092, 0.069, 0.071, x, offset],
        [0.134, 0.071, 0.073, x, offset],
        [0.21, 0.063, 0.064, x * 0.98, offset],
        [0.356, 0.072, 0.079, x * 0.922, offset * 0.837],
        [0.489, 0.071, 0.074, x * 0.882, offset * 0.731 - 0.031],
        [0.546, 0.073, 0.077, x * 0.871, offset * 0.73 - 0.021],
        [0.684, 0.083, 0.092, x * 0.856, offset * 0.251],
        [0.775, 0.085, 0.112, x * 0.838, 0.016],
        [0.893, 0.086, 0.11, x * 0.681, 0.006],
      ],
      24,
      1.53 * s,
    );
    hemBands(f, leg, 0.098);
    const shoe = new Construction(f.near, {});
    shoe.loft(
      wax,
      [
        [0, 0.04, 0.101, 0, -0.049, 0.7],
        [0.013, 0.05, 0.119, 0, -0.052, 0.731],
        [0.041, 0.051, 0.118, 0, -0.052, 0.784],
        [0.056, 0.047, 0.093, 0, -0.031],
        [0.085, 0.038, 0.052],
        [0.132, 0.035, 0.042],
      ],
      n,
    );
    if (f.near)
      shoe.lathe(
        rim,
        [0, 0.079, 0],
        1,
        [
          [0, 0.039],
          [0.002, 0.041],
        ],
        n,
      );
    f.put(shoe.g, [x, 0, offset], -0.1 * s);
    const reach = out ? -0.169 : -0.026;
    const wrist = s * (out ? 0.245 : 0.226);
    const sleeve = cut(
      f,
      [
        [0.866, 0.045, 0.049, wrist, reach],
        [0.921, 0.049, 0.051, wrist, reach * 0.86],
        [1.017, 0.055, 0.055, 0.244 * s, reach * 0.317],
        [1.095, 0.057, 0.059, 0.241 * s, 0.018],
        [1.186, 0.059, 0.066, 0.226 * s, 0.007],
        [1.285, 0.061, 0.071, 0.199 * s, 0.003],
        [1.333, 0.055, 0.067, 0.186 * s, 0.002],
        [1.366, 0.039, 0.054, 0.176 * s],
        [1.383, 0.02, 0.033, 0.156 * s],
      ],
      24,
      4.19 * s,
      true,
    );
    hemBands(f, sleeve, 0.871);
    const palm = hand({ s, near: f.near, skin: 0xc8c0ab, grip: 'slack' });
    palm.finish?.fill(M.ceramic);
    f.lathe(
      wax,
      [wrist, 0.824, reach],
      1,
      [
        [0, 0.028],
        [0.043, 0.03],
        [0.045, 0.032],
        [0.076, 0.032],
      ],
      n,
    );
    f.lathe(
      rim,
      [wrist, 0.841, reach],
      1,
      [
        [0, 0.031],
        [0.004, 0.031],
      ],
      n,
    );
    f.put(palm, [wrist, 0.84, reach], s * 0.946, out ? 0.104 : -0.063, 0.045 * s);
  }
  f.orient();
}
function podium(f: Construction) {
  const n = f.near ? 48 : 18;
  f.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [0, 0.462],
      [0.029, 0.464],
      [0.037, 0.436],
      [0.177, 0.435],
    ],
    n,
  );
  f.lathe(
    timber(0x82603e),
    [0, 0, 0],
    1,
    [
      [0.028, 0.454],
      [0.034, 0.462],
      [0.174, 0.462],
      [0.186, 0.457],
    ],
    n,
  );
  f.lathe(
    brass,
    [0, 0, 0],
    1,
    [
      [0.151, 0.465],
      [0.162, 0.466],
      [0.17, 0.465],
    ],
    n,
  );
  f.lathe(
    porcelain(0xbeb6a6),
    [0, 0, 0],
    1,
    [
      [0.178, 0.472],
      [0.195, 0.473],
      [0.204, 0.462],
    ],
    n,
  );
  f.block(paper(0xb6ad9a), [0, 0.101, 0.465], [0.217, 0.073, 0.011], 0.005);
  f.block(paper(0x592621), [0, 0.101, 0.471], [0.208, 0.061, 0.002]);
  f.print(paper(0xe5d7ae), '39.95', 0, 0.099, 0.473, 0.037);
}
export const displays = [-1, 1].map((tip, i) =>
  spec(
    'display-model-' + i,
    ['terminal'],
    {},
    9,
    form('plinth', [0, 1.011, 0], [0.956, 2.022, 0.968], (f) => {
      const a = new Construction(f.near, {});
      blank(a, tip);
      pajamas(a, tip);
      podium(f);
      f.put(a.g, [0, 0.204, 0.02], PI + tip * 0.095);
    }),
  ),
);
export const tailors = ornament('dress-form', 0.405, 1.506, 0.403, 6, fitting);
export function windowModel(a: Placement) {
  if (a.p.look !== 'mannequin' || a.p.type !== 'terminal') return false;
  const k = (a.p.x + a.p.z) % 2;
  const tint = mixPaint(a.p.color ?? 0x9db7aa, 0x544d43, 0.376);
  furnish(a, displays[k], tint, 0, 0, 0, (a.seed - 0.5) * 0.677);
  return true;
}
