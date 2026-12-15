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
import { mixPaint, samplePath, type V } from '../realism/forge';
import { ink, iron, brass, rub, chalk, sides } from '../realism/supply';

const { sin, cos, round, min, max, PI } = Math;
import { industrial, blackIron, ash } from './bogie';

import { staple } from './hillline';

const tau = 2 * PI;

import { chevrons } from '../realism/closures';
import { creamTape } from './roadworks';

import { push, dialFace } from './panel';
const handle = industrial(0xaf3824),
  ready = lit(0x47a881);
import { footing } from './switchgear';
import { rim } from './reservoirs';
const cap = industrial(0x714c39);

import { socket } from './piping';
const warm = industrial(0xd2ccad);

// A small roadside dispenser, or a roof array with an extra pair of
// receivers on each skid. All dimensions use the bell frame (+Y axis).
const angle = 0.763,
  throat: [number, number] = [0.865, 0.067],
  mouth = 0.566;
const exit = (x: number, z: number, u = mouth): V => [
  x,
  throat[0] + cos(angle) * u,
  z + throat[1] + sin(angle) * u,
];

const violet = lit(0xad94d6),
  umber = industrial(0x393432);
function bell(f: Construction) {
  const n = f.near ? 42 : 16;
  f.lathe(
    blackIron,
    [0, 0, 0],
    1,
    [
      [-0.208, 0.107],
      [0.064, 0.132],
      [0.121, 0.121],
      [0.264, 0.123],
    ],
    f.n,
  );
  socket(f, [0, 0.104, 0], 0.121, 1, coated(0.807));
  f.lathe(
    coated(1.098),
    [0, 0, 0],
    1,
    [
      [0.163, 0.14],
      [0.239, 0.144],
      [0.311, 0.155],
      [0.373, 0.176],
      [0.422, 0.205],
      [0.463, 0.237],
      [0.493, 0.261],
      [0.533, 0.262],
      [0.553, 0.247],
      [0.552, 0.231],
      [0.503, 0.228],
      [0.446, 0.186],
      [0.319, 0.123],
      [0.19, 0.12],
    ],
    n,
    false,
    true,
  );
  rim(f, brushed, [0, 0.537, 0], 0.257, 0.026, 0.016, n);
  f.lathe(
    blackIron,
    [0, 0, 0],
    1,
    [
      [0.362, 0.15],
      [0.389, 0.15],
      [0.467, 0.207],
    ],
    n,
  );
  f.lathe(
    glass(0x5c4760),
    [0, 0.474, 0],
    1,
    [
      [-0.018, 0.156],
      [0.01, 0.137],
    ],
    f.n,
  );
  rim(f, violet, [0, 0.481, 0], 0.158, 0.017, 0.015, n);
  f.lathe(
    ash,
    [0, 0.484, 0],
    1,
    [
      [0, 0.071],
      [0.041, 0.065],
      [0.061, 0.068],
    ],
    f.n,
  );
  f.lathe(
    rub,
    [0, 0.542, 0],
    1,
    [
      [0, 0.056],
      [0.009, 0.059],
    ],
    f.n,
  );
  f.lathe(
    violet,
    [0, 0.553, 0],
    1,
    [
      [-0.003, 0.034],
      [0.003, 0.033],
    ],
    f.n,
  );
  if (!f.near) return;
  for (let j = 0; j < 22; j++) {
    const u = (tau * j) / 22,
      x = 0.114 * sin(u),
      z = 0.114 * cos(u);
    f.lathe(
      j % 2 === 1 ? rub : violet,
      [x, 0.479, z],
      1,
      [
        [0, 0.011],
        [0.011, 0.011],
      ],
      8,
    );
  }
  for (let j = 0; j < 3; j++) {
    const t = (tau * j) / 3,
      u = sin(t),
      v = cos(t);
    f.tube(
      nickel,
      [
        [0.046 * u, 0.527, 0.046 * v],
        [0.119 * u, 0.513, 0.119 * v],
        [0.219 * u, 0.498, 0.219 * v],
      ],
      0.008,
      6,
    );
  }
}
function receiver(f: Construction, z: number, aux = false) {
  const h = aux ? 0.954 : 1.031,
    r = aux ? 0.304 : 0.227;
  f.lathe(
    warm,
    [0, h, z],
    0,
    [
      [-0.632, r * 0.611],
      [-0.58, r * 0.887],
      [-0.509, r * 0.972],
      [-0.411, r],
      [0.441, r],
      [0.516, r * 0.956],
      [0.579, r * 0.851],
      [0.621, r * 0.543],
    ],
    f.near ? 26 : 11,
  );
  for (let s of sides) {
    const x = 0.417 * s;
    f.block(blackIron, [x, h - r * 0.91, z], [0.16, 0.196, r * 1.772], 0.023);
    f.lathe(
      ash,
      [x, h, z],
      0,
      [
        [-0.063, r - 0.009],
        [-0.041, r + 0.014],
        [0.042, r + 0.014],
        [0.063, r - 0.009],
      ],
      f.n,
    );
    f.lathe(
      brushed,
      [x, h, z],
      0,
      [
        [-0.014, r + 0.006],
        [0.014, r + 0.023],
      ],
      f.n,
    );
    f.lathe(
      iron,
      [0.649 * s, h, z],
      0,
      [
        [-0.041, 0.118],
        [0.044, 0.118],
      ],
      f.n,
    );
    f.lathe(
      brass,
      [0.702 * s, h, z],
      0,
      [
        [-0.044, 0.078],
        [0.021, 0.078],
      ],
      8,
    );
    if (f.near)
      f.lathe(
        blackIron,
        [0.725 * s, h, z],
        0,
        [
          [-0.014, 0.047],
          [0.015, 0.047],
        ],
        f.n,
      );
  }
  if (aux) {
    f.lathe(
      coated(),
      [0, h + 0.291, z],
      1,
      [
        [-0.043, 0.074],
        [0.061, 0.069],
      ],
      f.n,
    );
    f.lathe(
      brass,
      [0, h + 0.349, z],
      1,
      [
        [-0.031, 0.053],
        [0.066, 0.055],
      ],
      8,
    );
    if (f.near) rim(f, handle, [0, h + 0.411, z], 0.091, 0.021, 0.013, f.n);
    f.lathe(
      coated(0.823),
      [0, h, z],
      0,
      [
        [-0.14, r + 0.003],
        [0.143, r + 0.003],
      ],
      f.n,
    );
  } else {
    f.block(blackIron, [0, h, z - 0.219], [0.388, 0.168, 0.047], 0.016);
    const p = new Construction(f.near, {});
    p.serial(0.032, 0.021, 0.011);
    p.print(chalk, 'SD - VII', -0.038, -0.052, 0.012, 0.042);
    f.put(p.g, [0, h, z - 0.248], PI);
  }
}
function dispenser(f: Construction, ext: boolean) {
  const dz = ext ? 0.961 : 0;
  const g = new Construction(f.near, {});
  footing(g, 1.47, 1.311, 0.113, blackIron);
  g.block(ash, [0, 0.158, 0], [1.293, 0.153, 1.166], 0.025);
  g.block(coated(0.856), [0, 0.492, 0], [1.339, 0.593, 1.149], 0.069);
  g.block(blackIron, [0, 0.757, 0], [1.368, 0.081, 1.201], 0.021);
  g.block(coated(), [0, 0.815, 0], [1.405, 0.064, 1.229], 0.019);
  g.block(ash, [0, 0.501, 0.578], [1.246, 0.52, 0.039], 0.018);
  g.block(coated(), [0, 0.498, 0.602], [1.209, 0.473, 0.029], 0.014);
  g.vents(-0.275, 0.451, 0.622, 0.479, 0.268, 7, iron);
  g.block(blackIron, [0.291, 0.496, 0.621], [0.494, 0.337, 0.035], 0.017);
  g.block(umber, [0.291, 0.496, 0.641], [0.461, 0.308, 0.025], 0.012);
  dialFace(g, [0.216, 0.498, 0.654], 0.124, 1.23, true);
  for (let i = 0; i < 3; i++) {
    push(g, [0.418, 0.577 - 0.084 * i, 0.654], i === 2 ? ready : i === 1 ? rub : handle, 0.03);
  }
  for (let s of sides) {
    const cover = new Construction(f.near, {});
    cover.vents(0, 0.498, 0.018, 0.728, 0.313, 8, coated(0.731));
    cover.block(coated(0.87), [0, 0.651, 0.044], [0.821, 0.045, 0.102], 0.012);
    g.put(cover.g, [0.662 * s, 0, 0], (s * PI) / 2);
    staple(g, [0.571 * s, 0.827, 0.104], [0.571 * s, 0.829, 0.393], [0, 0.123, 0], nickel, 0.019);
    if (f.near) {
      for (let t of sides) g.pin(brass, s * 0.569, 0.5 + t * 0.201, 0.619, 0.014);
    }
  }
  // Stencilled crescent, fleet code and adjoining safety barrier strip.
  g.block(blackIron, [-0.279, 0.666, 0.626], [0.485, 0.101, 0.017], 0.007);
  g.print(chalk, 'SD - 07', -0.235, 0.664, 0.638, 0.061);
  g.lathe(
    creamTape,
    [-0.466, 0.666, 0.636],
    2,
    [
      [-0.013, 0.038],
      [0.007, 0.037],
    ],
    12,
  );
  g.lathe(
    ink,
    [-0.451, 0.678, 0.641],
    2,
    [
      [0, 0.032],
      [0.007, 0.033],
    ],
    12,
  );
  if (f.near) {
    chevrons(g, 0, 0.165, 0.588, 0.882, 0.066, 0.102, creamTape, ash);
    const panel = new Construction(true, {});
    panel.vents(0, 0, 0, 0.651, 0.27, 7, coated(0.735));
    panel.serial(0.454, 0.163, 0.002);
    g.put(panel.g, [0, 0.498, -0.577], PI);
  }
  const nozzle = new Construction(f.near, {});
  bell(nozzle);
  g.put(nozzle.g, [0, ...throat], 0, angle);
  receiver(g, -0.339);
  // Hot side insulated hose to the throat and copper return line.
  for (let s of sides) {
    const path = samplePath(
      [
        [0.351 * s, 1.069, -0.313],
        [0.316 * s, 1.178, -0.106],
        [0.286 * s, 1.132, 0.064],
        [0.184 * s, 0.986, 0.126],
        [0.109 * s, 0.972, 0.128],
      ],
      f.near ? 5 : 2,
    );
    g.tube(s < 0 ? cap : rub, path, 0.028, f.near ? 11 : 6);
    g.lathe(
      brass,
      [0.16 * s, 0.973, 0.135],
      0,
      [
        [-0.046, 0.053],
        [0.04, 0.053],
      ],
      8,
    );
  }
  f.put(g.g, [0, 0, dz]);
  if (ext) {
    f.block(ash, [0, 0.078, -0.624], [1.46, 0.156, 2.084], 0.027);
    f.block(blackIron, [0, 0.35, -0.654], [1.304, 0.481, 1.786], 0.05);
    f.block(coated(), [0, 0.593, -0.646], [1.414, 0.148, 1.899], 0.039);
    receiver(f, -0.186, true);
    receiver(f, -1.036, true);
    f.tube(
      brass,
      [
        [0, 1.291, -0.121],
        [0, 1.29, -0.983],
        [0, 1.285, -1.051],
      ],
      0.028,
      f.n,
    );
    for (let s of sides) {
      const g = new Construction(f.near, {});
      g.vents(0, 0.327, 0.012, 1.512, 0.211, 5, ash);
      f.put(g.g, [0.651 * s, 0, -0.634], (s * PI) / 2);
    }
    f.block(brushed, [0, 0.411, -1.547], [0.928, 0.208, 0.071], 0.033);
    f.block(coated(0.765), [0, 0.418, -1.576], [0.877, 0.185, 0.041], 0.018);
    f.print(chalk, 'ALT - 02', 0, 0.423, -1.603, 0.095, false, -1);
  }
  f.orient();
  settle(f);
}
export const foggers = [false, true].map((ext, i) =>
  spec(
    'fogger-' + i,
    ['gen'],
    {},
    14,
    form('skid', [0, 0.739, 0], [1.527, 1.478, ext ? 3.379 : 1.601], (f) => dispenser(f, ext)),
  ),
);
export function aerosol(a: Placement) {
  const { p } = a;
  if (p.type !== 'gen' || p.look !== 'fogmachine') return false;
  const n = max(1, round((a.len - 0.5) / 1.6)),
    ext = a.wid > 2;
  a.yaw = (p.rot ?? (p.d > p.w ? PI / 2 : 0)) + PI;
  const spacing = ext ? min(1.61, (a.len - 0.401) / n) : 1.521;
  a.jets = [];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) * 0.5) * spacing,
      z = ext ? 0.961 : 0;
    furnish(a, foggers[+ext], mixPaint(p.color ?? 0x9688ae, 0x504f59, 0.581), x);
    a.jets.push([exit(x, z), exit(x, z, 1)]);
  }
  return true;
}
