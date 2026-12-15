import { bedside } from './bays';
// Ward and isolation beds. Dimensions in metres along +Z. Keep the space
// below a hospital trolley readable from the floor and the end panels
// below PROP_TOP. Above that line the medical poles and rails stay open.

import { spec, form, Construction, furnish, glass, timber, type Placement } from './surfaces';
import { nickel, brushed, oak, trim, castor, mug, documentPile, carton } from './joinery';
import { tint, mixPaint } from '../realism/forge';
import {
  Supply,
  ink,
  iron,
  graphite,
  brass,
  rub,
  paper,
  chalk,
  plastic,
  sides,
} from '../realism/supply';
import { oxide } from '../realism/workshop';
import { canvas } from '../realism/garments';
import { imprint, inkplate } from '../realism/imprint';
import { cushion } from '../realism/linen';
import { drink, bedroll } from './sundries';
const { sin, cos, floor, PI } = Math;

import { quilt, mattress } from './bedding';
import { screen } from './office';
const ABS = plastic(0xd1cebf),
  sage = plastic(0x688889),
  stove = oxide(0x98978a);
export function post(f: Construction, high: number, free = false) {
  // Suspension tree, sealed flexible bag and drip chamber
  const n = f.near ? 12 : 6;
  f.lathe(
    brushed,
    [0, 0, 0],
    1,
    [
      [0, 0.017],
      [high * 0.62, 0.017],
      [high * 0.62 + 0.026, 0.011],
      [high, 0.011],
    ],
    n,
  );
  f.lathe(
    graphite,
    [0, high * 0.62, 0],
    1,
    [
      [-0.057, 0.024],
      [0.008, 0.024],
      [0.021, 0.014],
    ],
    n,
  );
  f.oval(rub, [0, high, 0], [0.025, 0.023, 0.025], n, 5);
  for (const s of sides)
    f.tube(
      nickel,
      [
        [0, high - 0.014, 0],
        [0.136 * s, high - 0.014, 0],
        [0.163 * s, high - 0.036, 0],
        [0.149 * s, high - 0.066, 0],
        [0.124 * s, high - 0.065, 0],
        [0.121 * s, high - 0.041, 0],
      ],
      0.006,
      n,
    );
  const y = high - 0.314;
  f.loft(
    plastic(0xc2ccbd),
    [
      [y, 0.059, 0.009, 0.136, 0, 0.381],
      [y + 0.025, 0.064, 0.022, 0.136, 0, 0.577],
      [y + 0.157, 0.067, 0.023, 0.136, 0, 0.653],
      [y + 0.188, 0.056, 0.011, 0.136, 0, 0.361],
      [y + 0.207, 0.063, 0.004, 0.136, 0, 0.363],
    ],
    n,
  );
  f.block(ABS, [0.136, y + 0.108, 0], [0.143, 0.217, 0.004], 0.002);
  if (f.near) {
    f.tube(
      plastic(0xbabbb3),
      [
        [0.104, y + 0.212, 0],
        [0.116, y + 0.265, 0],
        [0.151, y + 0.265, 0],
        [0.164, y + 0.202, 0],
      ],
      0.005,
      6,
    );
    f.stamp(paper(0xced3c7), 0.136, y + 0.097, 0.024, 0.103, 0.136);
    f.stamp(sage, 0.136, y + 0.144, 0.0246, 0.096, 0.022);
    f.print(ink, '500 ML', 0.136, y + 0.089, 0.025, 0.014);
    for (let j = 0; j < 5; j++)
      f.stamp(ink, 0.128, y + 0.047 + 0.006 * j, 0.025, 0.062 + 0.017 * sin(j), 0.0023);
    f.cord(
      plastic(0xb5c1ba),
      [
        [0.136, y - 0.041, 0],
        [0.127, y - 0.203, 0.047],
        [0.082, y - 0.456, 0.079],
        [0.066, 0.311, 0.144],
        ...(free
          ? ([
              [0.105, 0.162, 0.101],
              [0.061, 0.127, -0.029],
              [0.017, 0.16, -0.041],
              [0.002, 0.163, -0.011],
            ] as [number, number, number][])
          : ([
              [0.17, 0.192, 0.232],
              [0.32, 0.169, 0.231],
            ] as [number, number, number][])),
      ],
      0.0031,
    );
  }
  f.lathe(
    glass(0xaabcbc),
    [0.136, y, 0],
    1,
    [
      [-0.071, 0.007],
      [-0.061, 0.014],
      [-0.021, 0.014],
      [-0.019, 0.008],
      [0.009, 0.009],
    ],
    n,
  );
}
function rails(f: Construction) {
  const n = f.near ? 12 : 6;
  // The lower fork is set back so the castors swivel inside its profile.
  f.block(stove, [0, 0.21, 0], [0.348, 0.082, 1.873], 0.027);
  for (const s of sides) {
    const z = s * 0.922;
    f.block(stove, [0, 0.184, z], [1.01, 0.095, 0.141], 0.029);
    for (const x of [-0.446, 0.446]) {
      if (f.near) castor(f, [x, 0, z], sin(3 * x + z) * 2.51, 1.09);
      else
        f.lathe(
          rub,
          [x, 0.071, z],
          0,
          [
            [-0.045, 0.071],
            [0.045, 0.071],
          ],
          8,
        );
    }
    f.lathe(
      stove,
      [0, 0.21, s * 0.652],
      1,
      [
        [0, 0.133],
        [0.107, 0.118],
        [0.12, 0.081],
        [0.207, 0.081],
      ],
      n,
    );
    f.lathe(
      nickel,
      [0, 0.313, s * 0.652],
      1,
      [
        [0, 0.081],
        [0.107, 0.081],
      ],
      n,
    );
    f.block(brushed, [0, 0.407, s * 0.652], [0.93, 0.063, 0.187], 0.031);
    f.block(iron, [s * 0.529, 0.438, 0], [0.072, 0.071, 2.413], 0.012);
    f.block(stove, [s * 0.54, 0.462, 0], [0.091, 0.037, 2.45], 0.01);
    const x = s * 0.618;
    // Lift rail at the head, with a pivot and a pair of scissor stops.
    f.tube(
      nickel,
      [
        [s * 0.547, 0.454, 0.054],
        [x, 0.493, 0.054],
        [x, 0.779, 0.054],
        [x, 0.841, 0.034],
        [x, 0.857, -0.041],
        [x, 0.857, -0.981],
        [x, 0.835, -1.047],
        [x, 0.783, -1.061],
        [x, 0.517, -1.061],
        [s * 0.543, 0.458, -1.061],
      ],
      0.019,
      n,
    );
    f.block(sage, [x, 0.858, -0.53], [0.056, 0.04, 0.694], 0.017);
    f.block(stove, [x, 0.608, -0.51], [0.031, 0.049, 1.1], 0.009);
    for (const i of [-0.281, -0.726])
      f.tube(
        iron,
        [
          [x, 0.608, i],
          [x, 0.86, i - 0.043],
        ],
        0.012,
        n,
      );
    if (f.near)
      for (const i of [-1.047, 0.054]) {
        f.block(graphite, [s * 0.598, 0.487, i], [0.102, 0.089, 0.082], 0.018);
        f.pin(nickel, s * 0.651, 0.482, i, 0.018, 0);
      }
    const end = s * 1.249;
    f.block(stove, [0, 0.442, end], [1.137, 0.073, 0.073], 0.013);
    for (const i of sides) {
      f.tube(
        brushed,
        [
          [i * 0.499, 0.433, end],
          [i * 0.499, 0.731, end],
        ],
        0.021,
        n,
      );
      f.oval(sage, [i * 0.547, 0.442, end], [0.073, 0.054, 0.066], n, 6);
    }
    f.block(ABS, [0, 0.654, end], [1.043, 0.257, 0.084], 0.033);
    f.block(sage, [0, 0.508, end], [1.036, 0.037, 0.059], 0.014);
    f.tube(
      brushed,
      [
        [-0.319, 0.759, end],
        [-0.322, 0.813, end],
        [-0.282, 0.839, end],
        [0.282, 0.839, end],
        [0.322, 0.813, end],
        [0.319, 0.749, end],
      ],
      0.014,
      n,
    );
    f.block(sage, [0, 0.665, end + s * 0.043], [0.773, 0.123, 0.019], 0.008);
    f.print(chalk, 'ISOLATION', 0, 0.666, end + s * 0.053, 0.049, false, s);
  }
  f.block(ABS, [0, 0.454, 0], [1.132, 0.071, 2.401], 0.021);
  if (f.near) {
    f.cord(
      rub,
      [
        [0, 0.361, 0.679],
        [0.19, 0.324, 0.891],
        [0.332, 0.331, 1.04],
        [0.42, 0.421, 1.19],
      ],
      0.012,
    );
    f.tube(
      graphite,
      [
        [0, 0.186, 0.632],
        [0.353, 0.193, 0.633],
        [0.456, 0.144, 0.629],
      ],
      0.014,
      7,
    );
    f.block(sage, [0.448, 0.142, 0.639], [0.113, 0.029, 0.078], 0.013);
  }
}

export function gurney(mode: number) {
  const drip = mode !== 1;
  return spec(
    'gurney-' + mode,
    ['bed'],
    { body: 0x84938e },
    9,
    form('chassis', [0, 0.434, 0], [1.34, 0.868, 2.665], rails),
    quilt(false, true, 1 + 0.871 * mode),
    form('status', [0, 1, 0], [1.51, 2, 2.741], (f) => {
      if (drip) {
        const stick = new Construction(f.near, {});
        post(stick, 1.479);
        f.block(graphite, [-0.544, 0.489, -1.239], [0.081, 0.134, 0.102], 0.009);
        f.put(stick.g, [-0.544, 0.531, -1.239]);
      }
      if (mode === 2) {
        const s = new Construction(f.near, {});
        screen(s, inkplate.pulse, 0.494, 0.292, true);
        f.put(s.g, [-0.421, 1.294, -1.123], 0.588, -0.097);
        f.tube(
          brushed,
          [
            [-0.541, 1.253, -1.239],
            [-0.457, 1.253, -1.207],
            [-0.416, 1.302, -1.169],
          ],
          0.018,
          f.near ? 10 : 6,
        );
        f.cord(
          rub,
          [
            [-0.422, 1.204, -1.201],
            [-0.361, 1.016, -1.096],
            [-0.42, 0.932, -1.034],
            [-0.522, 0.751, -0.893],
            [-0.514, 0.69, -0.65],
          ],
          0.0061,
        );
      }
    }),
  );
}

export function wards(a: Placement) {
  const { p, chapter, seed, wid } = a;
  if (p.type !== 'bed' || (p.look && !['mattress', 'bedframes'].includes(p.look))) return false;
  const spot = { ...a, yaw: p.rot ?? (p.w > p.d ? PI / 2 : 0) };
  const k = seed < 0.5 ? 1 : 0;
  const army =
    chapter === 'ch1' ||
    chapter === 'ch3' ||
    (chapter === 'ch4' && (p.color === 0x8a9a5b || p.color === 0x5f6b3f));
  const ward = chapter === 'ch2' && wid <= 2;
  const base = ward
    ? [0x677d76, 0x6d838c, 0xb1a387][floor(3 * seed)]
    : army
      ? 0x64644e
      : k
        ? 0x845953
        : 0x7a725b;
  const colour = mixPaint(base, p.color ?? base, ward ? 0.218 : 0.377);
  if (p.look === 'bedframes') {
    for (const s of sides) furnish(spot, frames(), colour, 0, s * 0.987, 0, 0, 1, 1, 0.934);
  } else if (p.look === 'mattress') furnish(spot, bolster(), colour);
  else {
    furnish(spot, ward ? gurney(floor(seed * 13) % 3) : army ? cot(k) : home(wid >= 4, k), colour);
    if (ward && p.w === 1 && p.d === 2 && (a.dressing === 'hospital' || p.color === 0xfff1f0)) {
      furnish(
        spot,
        bedside[k],
        seed < 0.32 ? 0x657d7b : seed < 0.74 ? 0x8ca098 : 0x638486,
        0.852,
        0,
        0,
        PI * 0.5,
      );
    }
  }
  return true;
}

/** Timber sleeping quarters and canvas cots, including the small cases
 * and personal effects stored under and beside them. */
export function nightstand(f: Construction, k: number) {
  f.block(trim, [0, 0.277, 0], [0.479, 0.477, 0.414], 0.013);
  f.block(timber(0x94734c), [0, 0.529, 0], [0.508, 0.039, 0.464], 0.012);
  for (const s of sides)
    for (const t of sides)
      f.block(trim, [0.189 * s, 0.047, 0.166 * t], [0.065, 0.094, 0.065], 0.008);
  for (let i = 0; i < 2; i++) {
    const y = 0.173 + 0.213 * i;
    const z = k === 1 && i ? 0.324 : 0.219;
    if (z > 0.3) f.block(timber(0x6a5137), [0, y, 0.266], [0.406, 0.136, 0.133], 0.007);
    f.block(oak, [0, y, z], [0.44, 0.201, 0.027], 0.011);
    f.lathe(
      brass,
      [0, y, z],
      2,
      [
        [0, 0.014],
        [0.036, 0.013],
        [0.043, 0.023],
        [0.051, 0.02],
      ],
      f.near ? 14 : 6,
    );
  }
  if (k === 0) {
    documentPile(f, [-0.04, 0.549, 0.004], 0.097, 0.032);
    mug(f, [0.162, 0.549, -0.092], 0.46, 0xbbaa8e);
  } else {
    drink(f, [0.12, 0.549, 0.009], 0.467, 0x295565, 'water');
    f.block(paper(0x6f3031), [-0.069, 0.561, 0.043], [0.174, 0.023, 0.238], 0.003);
    f.block(paper(0xcbc2a6), [-0.069, 0.574, 0.043], [0.17, 0.019, 0.237], 0.002);
    f.block(paper(0x88403b), [-0.069, 0.584, 0.043], [0.174, 0.004, 0.238]);
    imprint(f, inkplate.postcard, [-0.069, 0.587, 0.043], 0.135, 0.187, 0.067, -PI * 0.5);
  }
}
export function home(wide: boolean, k: number) {
  const w = wide ? 1.95 : 1.13,
    d = wide ? 2.513 : 2.377,
    r = w * 0.5,
    e = d * 0.5;
  const brassware = !wide && k === 1;
  return spec(
    'bed-' + (wide ? 'double-' : 'single-') + k,
    ['bed'],
    {},
    9,
    quilt(wide, false, k * 1.829 + 0.6),
    form('base', [0, 0.425, 0], [w + 0.161, 0.85, d + 0.272], (f) => {
      for (const s of sides) {
        f.block(
          brassware ? graphite : trim,
          [s * (r - 0.049), 0.428, 0],
          [0.074, 0.138, d + 0.012],
          0.012,
        );
        for (const t of sides) {
          const x = s * (r - 0.016),
            z = t * (e + 0.071);
          if (brassware) {
            f.lathe(
              graphite,
              [x, 0, z],
              1,
              [
                [0, 0.036],
                [0.079, 0.032],
                [0.121, 0.028],
                [0.712, 0.028],
                [0.734, 0.04],
                [0.75, 0.021],
              ],
              f.n,
            );
            f.oval(brass, [x, 0.779, z], [0.042, 0.042, 0.042], f.n, f.near ? 8 : 4);
          } else {
            f.block(trim, [x, 0.366, z], [0.111, 0.732, 0.118], 0.019);
            f.block(oak, [x, 0.074, z], [0.118, 0.043, 0.123], 0.009);
            f.block(oak, [x, 0.737, z], [0.114, 0.048, 0.118], 0.009);
          }
        }
        const z = s * (e + 0.07);
        f.block(brassware ? iron : oak, [0, 0.417, z], [w - 0.06, 0.096, 0.074], 0.009);
        if (brassware) {
          for (let i = -3; i <= 3; i++)
            f.tube(
              brushed,
              [
                [i * 0.14, 0.425, z],
                [i * 0.14, 0.689, z],
              ],
              0.013,
              8,
            );
          f.lathe(
            graphite,
            [0, 0.689, z],
            0,
            [
              [-r, 0.028],
              [r, 0.028],
            ],
            f.n,
          );
        } else {
          f.block(trim, [0, 0.527, z], [w - 0.07, 0.318, 0.052], 0.006);
          f.block(oak, [0, 0.682, z], [w - 0.07, 0.064, 0.079], 0.011);
          for (let j = 0; j < (wide ? 5 : 3); j++) {
            const space = (w - 0.186) / (wide ? 5 : 3);
            f.block(
              timber(0x815839),
              [(j - (wide ? 2 : 1)) * space, 0.548, z],
              [space - 0.039, 0.151, 0.081],
              0.014,
            );
          }
        }
      }
      for (let i = 0; i < (f.near ? 13 : 7); i++) {
        f.block(
          oak,
          [0, 0.465, d * ((i + 0.5) / (f.near ? 13 : 7) - 0.5)],
          [w - 0.014, 0.037, f.near ? 0.127 : 0.197],
          0.006,
        );
      }
      if (f.near) carton(f, [0.211, 0, 0.624], 0.16, [0.474, 0.266, 0.438], 0x977856);
    }),
    form(
      'case',
      [wide ? 1.449 : 0.66, 0.422, wide ? -0.916 : -1.604],
      [0.67, 0.844, 0.614],
      (f) => nightstand(f, k),
      [0, -7, 0],
    ),
    form('trunk', [-0.627, 0.21, -1.506], [0.552, 0.42, 0.395], (f) => {
      if (wide) {
        const trunk = new Construction(f.near, {});
        nightstand(trunk, 1 - k);
        f.put(trunk.g, [-0.827, 0, 0.614], 0.25);
      } else {
        f.case(0.517, 0.218, 0.349, 0x514039, 0x614932, 'LUIS', 'resin');
        bedroll(f, [0.031, 0.21, 0.01], 0.11, 0x66635a, 0.099, 0.461);
      }
    }),
  );
}
export function cot(k: number) {
  const w = 1.131;
  return spec(
    'bed-cot-' + k,
    ['bed'],
    {},
    8,
    quilt(false, false, 3.61 + k),
    form('legs', [0, 0.285, 0], [w + 0.069, 0.57, 2.43], (f) => {
      const paint = oxide(0x48534c);
      f.block(canvas(0x575e49), [0, 0.456, 0], [1.116, 0.057, 2.32], 0.018);
      for (const s of sides) {
        f.lathe(
          paint,
          [s * 0.549, 0.477, 0],
          2,
          [
            [-1.207, 0.027],
            [1.207, 0.027],
          ],
          f.near ? 12 : 6,
        );
        f.tube(
          brushed,
          [
            [s * 0.461, 0.468, -1.178],
            [s * 0.461, 0.609, -1.178],
            [s * 0.422, 0.66, -1.178],
            [0, 0.66, -1.178],
          ],
          0.016,
          9,
        );
      }
      for (const v of [-0.971, 0, 0.971]) {
        for (const s of sides) {
          const z = v + 0.028 * s;
          f.tube(
            paint,
            [
              [s * 0.548, 0.467, z],
              [s * 0.397, 0.429, z],
              [-s * 0.421, 0.021, z],
            ],
            0.021,
            f.near ? 12 : 6,
          );
          f.block(rub, [-s * 0.412, 0.017, z], [0.117, 0.034, 0.087], 0.009);
        }
        f.lathe(
          nickel,
          [0, 0.224, v],
          2,
          [
            [-0.059, 0.017],
            [0.059, 0.017],
          ],
          9,
        );
      }
    }),
    form(
      'personal',
      [0.252, 0.249, 1.49],
      [0.963, 0.498, 0.572],
      (f) => {
        f.case(0.647, 0.243, 0.446, 0x4b5244, 0x625944, 'RESERVE', 'steel');
        bedroll(f, [0, 0.242, -0.007], 0.136, k ? 0x75634c : 0x4d6258, 0.123, 0.557);
        drink(f, [-0.471, 0, -0.134], 0.744, 0x49626d, 'water');
      },
      [0, -6, 0],
    ),
  );
}

export function frames() {
  return spec(
    'bed-flatpack',
    ['bed'],
    {},
    8,
    form('stack', [0, 0.419, 0], [1.397, 0.838, 2.069], (f) => {
      for (const s of sides) f.block(trim, [0, 0.061, s * 0.687], [1.24, 0.122, 0.127], 0.01);
      for (let i = 0; i < 3; i++) {
        const q = new Construction(f.near, {});
        const c = timber([0x997754, 0xb69168, 0xa07d57][i]);
        for (const s of sides) {
          q.block(c, [s * 0.478, 0.047, 0], [0.076, 0.094, 1.971], 0.009);
          q.block(c, [0, 0.051, s * 0.951], [0.937, 0.103, 0.069], 0.006);
          q.block(brushed, [s * 0.471, 0.055, 0.983], [0.068, 0.073, 0.023], 0.004);
          q.pin(iron, s * 0.474, 0.064, 0.996, 0.009);
        }
        for (let j = 0; j < 12; j++) {
          const z = (j - 5.5) * 0.152;
          q.block(
            timber(tint(0xb69972, 0.932 + 0.076 * cos(j))),
            [0, 0.108, z],
            [0.996, 0.042, 0.117],
            f.near ? 0.006 : 0,
          );
          if (f.near) for (const s of sides) q.pin(brushed, s * 0.469, 0.131, z, 0.009, 1);
        }
        f.put(
          q.g,
          [i === 1 ? 0.061 : 0, 0.121 + i * 0.13 + (i === 2 ? 0.054 : 0), 0.021 * cos(i)],
          0.058 * sin(i),
          i === 2 ? 0.056 : 0,
        );
      }
      const n = f.near ? 16 : 6;
      f.tube(
        brushed,
        [
          [-0.456, 0.412, -0.978],
          [-0.456, 0.739, -0.978],
          [-0.431, 0.801, -0.978],
          [-0.38, 0.822, -0.978],
          [0.38, 0.822, -0.978],
          [0.431, 0.801, -0.978],
          [0.456, 0.739, -0.978],
          [0.456, 0.431, -0.978],
        ],
        0.021,
        n,
      );
      for (const s of sides) {
        const z = 0.52 * s,
          top = 0.578 - 0.056 * z;
        f.block(canvas(0x425549), [0, top, z], [1.114, 0.007, 0.059]);
        for (const i of sides)
          f.block(canvas(0x425549), [i * 0.555, 0.5 * (top + 0.1), z], [0.006, top - 0.099, 0.059]);
        f.block(nickel, [0.551 * s, 0.411, z], [0.022, 0.127, 0.066], 0.006);
      }
      const label = new Supply(true);
      label.block(paper(0xb9b0c3), [0, 0, 0], [0.136, 0.211, 0.004]);
      imprint(label, inkplate.manifest, [0, 0, 0.0022], 0.128, 0.19);
      f.put(label.g, [0.563, 0.193, 0.562], PI / 2, 0, 0.113);
    }),
  );
}
export function bolster() {
  return spec(
    'bed-lou',
    ['bed'],
    {},
    9,
    form('ticking', [0, 0.425, 0], [2.974, 0.85, 5.274], (f) => {
      // Lou's abnormally large, mismatched load of bedding.
      for (const s of sides)
        f.block(canvas(0x6e6147), [s * 1.12, 0.024, 0], [0.138, 0.048, 4.841], 0.009);
      mattress(f, [0, 0.042, 0], 2.656, 5.133, 0.327, 0xbcb6a3, 0x897797, true);
      const b = new Construction(f.near, {});
      mattress(b, [0, 0, 0], 2.446, 4.798, 0.303, 0xc7c0ad, 0x608491, true);
      for (const s of sides) {
        b.block(canvas(0x595577), [1.216 * s, 0.148, 0.843], [0.016, 0.282, 0.091], 0.005);
        b.block(canvas(0x595577), [1.216 * s, 0.148, -0.782], [0.016, 0.282, 0.091], 0.005);
        b.block(
          canvas(0x595577),
          [0, 0.327, s === 1 ? 0.843 : -0.782],
          [2.413, 0.011, 0.091],
          0.003,
        );
      }
      cushion(
        b,
        0xbebaa9,
        [0.166, 0.375, -1.583],
        [1.631, 0.171, 0.965],
        -0.092,
        0.018,
        1,
        +f.near,
      );
      f.put(b.g, [0.116, 0.371, 0.065], 0.064);
    }),
  );
}
