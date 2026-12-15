import { ornament, settle, Construction, coated, timber } from './surfaces';
import { brushed, pitch } from './joinery';
import { tint, unit, type V } from '../realism/forge';
import { iron, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';
import { canvas } from '../realism/garments';

const { sin, cos, PI, min } = Math;

import { commercial } from '../realism/haulage';
import { type AxleSink } from '../realism/axles';

import { ash, blackIron, industrial } from './bogie';
import { staple } from './hillline';
import { beam } from './cargo';
import { frames } from './wards';
import { surfaceModel } from './surfaces';
const ivory = industrial(0xe2d2a8);
const umber = industrial(0xae622b);
const oil = oxide(0x453a31);

export function cabBadge(f: Construction, len: number, name: string, colour = 0x414642) {
  for (const s of sides) {
    const a = new Construction(f.near, {});
    a.block(ivory, [0, 1.238, 0], [1.207, 0.343, 0.025], 0.012);
    a.block(industrial(colour), [0, 1.244, 0.017], [1.162, 0.292, 0.023], 0.011);
    a.print(ivory, name, 0, 1.241, 0.034, 0.124);
    if (f.near)
      for (const i of sides) {
        a.pin(iron, 0.557 * i, 1.244, 0.032, 0.009);
        a.block(brushed, [i * 0.93, 1.239, -0.002], [0.025, 0.412, 0.023], 0.003);
      }
    f.put(a.g, [s * 1.173, 0, len * 0.5 - 1.389], s * PI * 0.5);
  }
}
export function tractor(f: Construction, len: number, take?: AxleSink) {
  f.put(commercial('tractor', len, f.near, take), [0, 0, 0]);
  const cab = len * 0.5 - 2.542;
  cabBadge(f, len, 'MEADOW', 0x753228);
  // The ballast plates and socket, footboards, air tanks and stowed spirals
  // remain with the tractor when it pulls clear of the trailer.
  f.block(coated(0.877), [0, 1.679, cab - 0.339], [2.127, 1.609, 0.797], 0.107);
  f.block(coated(), [0, 2.49, cab - 0.196], [2.122, 0.172, 0.594], 0.071);
  const z = cab - 1.902;
  f.block(blackIron, [0, 1.071, z], [1.293, 0.073, 1.315], 0.025);
  f.lathe(
    oil,
    [0, 1.169, z - 0.116],
    1,
    [
      [-0.071, 0.466],
      [0.044, 0.467],
      [0.066, 0.427],
    ],
    f.near ? 24 : 10,
  );
  f.lathe(
    blackIron,
    [0, 1.235, z - 0.116],
    1,
    [
      [0, 0.16],
      [0.008, 0.144],
    ],
    12,
  );
  for (let s of sides) {
    const x = s * 0.944;
    for (let i = 0; i < 2; i++) {
      f.block(ash, [x, 1.034, cab - 1.01 - 0.329 * i], [0.536, 0.066, 0.316], 0.023);
      if (f.near)
        for (let j = 0; j < 5; j++)
          f.block(
            brushed,
            [x, 1.069, cab - 0.891 - 0.329 * i - j * 0.059],
            [0.495, 0.013, 0.018],
            0.004,
          );
    }
    f.lathe(
      brushed,
      [x, 0.576, cab - 0.671],
      2,
      [
        [-0.527, 0.199],
        [-0.492, 0.239],
        [0.333, 0.239],
        [0.364, 0.192],
      ],
      f.n,
    );
    for (const u of [-0.39, 0.188])
      f.lathe(
        blackIron,
        [x, 0.576, cab - 0.671 + u],
        2,
        [
          [-0.039, 0.246],
          [0.039, 0.246],
        ],
        f.n,
      );
    f.lathe(
      ash,
      [x, 1.789, cab - 0.838],
      1,
      [
        [-0.924, 0.109],
        [0.311, 0.116],
        [0.363, 0.083],
        [1.111, 0.083],
      ],
      f.n,
    );
    const tip: V = [x, 2.875, cab - 0.838];
    f.lathe(
      brushed,
      tip,
      1,
      [
        [-0.096, 0.091],
        [0.029, 0.091],
        [0.042, 0.075],
      ],
      f.n,
    );
    f.lathe(
      pitch,
      tip,
      1,
      [
        [0.041, 0.067],
        [0.043, 0.067],
      ],
      f.n,
    );
    if (!f.near) continue;
    for (const k of sides)
      staple(
        f,
        [x - 0.119, 1.576 + k * 0.396, cab - 0.672],
        [x + 0.119, 1.576 + k * 0.396, cab - 0.672],
        [0, 0, -0.29],
        brushed,
        0.019,
      );
    const pts: V[] = [
      [x * 0.33, 2.108, cab - 0.627],
      [x * 0.371, 2.185, cab - 0.932],
    ];
    for (let k = 0; k <= 81; k++) {
      const t = k / 81;
      const amp = 0.055 * (0.53 + 0.47 * sin(PI * t));
      pts.push([
        x * (0.372 - 0.202 * t) + amp * cos(18 * PI * t),
        2.151 - 0.934 * t,
        cab - 1.089 - 0.172 * sin(t * PI) ** 2 - amp * sin(t * PI * 18),
      ]);
    }
    pts.push([x * 0.147, 1.026, cab - 1.326]);
    f.tube(s < 0 ? industrial(0x9d4938) : industrial(0xd0a342), pts, 0.012, 6);
  }
}
export const prime = ornament('meadow-tractor', 2.6, 2.95, 6, 25, (f) => tractor(f, 6));

/** Flatbed overturned on the exit ramp. Its shipping manifest describes
 * the same flatpack beds as the loose stacks by the cut-off lane. */
export function capsized(f: Construction, len: number) {
  const a = new Construction(f.near, {});
  a.put(commercial('chassis', len, f.near), [0, 0, 0]);
  cabBadge(a, len, 'PINECONE', 0x3c574b);
  undercarriage(a, len);
  const h = len * 0.5 - 0.17;
  const span = len - 2.815;
  const z = span * 0.5 - h;
  for (let j = 0; j < 11; j++) {
    a.block(
      timber(tint(0x987a54, 0.76 + 0.22 * cos(j))),
      [(j - 5) * 0.203, 1.081, z],
      [0.199, 0.084, span - 0.021],
      f.near ? 0.008 : 0,
    );
  }
  for (let s of sides) {
    a.block(coated(0.867), [s * 1.137, 1.087, z], [0.186, 0.192, span], 0.011);
    for (let j = 0; j < 9; j++) {
      const end = z + (j - 4) * 0.568;
      a.block(j % 3 ? ivory : umber, [s * 1.235, 1.077, end], [0.264, 0.079, 0.014], 0.005);
      if (a.near)
        staple(
          a,
          [s * 1.204, 0.927, end - 0.09],
          [s * 1.204, 0.927, end + 0.09],
          [0, -0.136, 0],
          ash,
          0.022,
        );
    }
  }
  const wood = surfaceModel(frames()).build(f.near);
  for (const s of sides)
    for (let j = 0; j < 2; j++) {
      const u = -0.619 + 2.219 * j;
      if (f.near)
        a.put(wood, [s * 0.554, 1.123, z + u - 0.438], 0.021 * cos(1.24 * j + s), 0, 0, 0.956);
      else {
        for (const b of sides) {
          a.block(
            timber(0xa37f5a),
            [s * 0.554 + b * 0.457, 1.338, z + u - 0.438],
            [0.104, 0.423, 1.911],
          );
          a.block(
            timber(0xb4875c),
            [s * 0.554, 1.331, z + u - 0.438 + b * 0.904],
            [0.909, 0.408, 0.094],
          );
        }
        for (let i = 0; i < 9; i++)
          a.block(
            timber(i % 2 ? 0xa98963 : 0xb89163),
            [s * 0.554, 1.594, z + u - 0.438 + (i - 4) * 0.213],
            [0.977, 0.101, 0.177],
          );
      }
      // One damaged frame kicked up inside its bindings.
      const c = timber(0xa78258);
      if (!j) {
        a.block(c, [s * 0.954, 2.016, z + u - 0.463], [0.123, 0.13, 2.057], 0.015);
        a.block(c, [s * 0.54, 2.073, z + u - 1.372], [0.998, 0.141, 0.079], 0.009);
      }
    }
  // Slings under tension over the load with the loose ends on the asphalt.
  for (let k = 0; k < 3; k++) {
    const p = z + (k - 1) * 1.61 - 0.183;
    for (const s of sides) {
      const y = k === 0 ? 2.139 : 1.954;
      beam(a, canvas(0xc08537), [s * 1.214, 1.147, p], [s * 1.05, y, p], 0.066, 0.059, 0.003);
      a.block(ash, [s * 1.138, 1.526, p], [0.081, 0.172, 0.092], 0.013);
    }
    a.block(canvas(0xc08537), [0, k === 0 ? 2.139 : 1.954, p], [2.134, 0.046, 0.078], 0.009);
  }
  // Roll about long axis and fold the kerbside mirror flat. The plated
  // undercarriage occupies one narrow two-metre lane.
  f.place(
    a.g,
    ([x, y, z]) => [
      (1.364 - y) * 0.728,
      x < -1.191 ? (x + 1.282) * 0.125 : (x + 1.191) * 0.845 + 0.091 * 0.125,
      z,
    ],
    ([x, y, z]) => unit([-y / 0.728, x / 0.847, z]),
  );
  settle(f);
}
export const upset = ornament('pinecone', 1.996, 2.191, 8, 24, (f) => capsized(f, 8));

// Rolling the wreck exposes the roof and underside on opposite sides
// of the gate. Both need relief even at a grazing torch angle.
function undercarriage(f: Construction, len: number) {
  const t = len * 0.5,
    near = f.near;
  const x = 0.574,
    end = t - 0.172,
    front = end - 0.902,
    rear = -end + min(1.713, len * 0.191);
  for (const s of sides) {
    f.block(blackIron, [x * s, 0.306, 0], [0.151, 0.243, len - 0.674], near ? 0.016 : 0);
    f.block(oil, [x * s, 0.186, 0], [0.183, 0.036, len - 0.763], 0.007);
    if (near) {
      for (let j = 0; j < 12; j++)
        f.lathe(
          ash,
          [x * s, 0.173, (j / 11 - 0.5) * (len - 0.873)],
          1,
          [
            [-0.013, 0.032],
            [0.016, 0.032],
          ],
          7,
        );
      f.tube(
        ash,
        [
          [0.37 * s, 0.18, front + 0.17],
          [0.54 * s, 0.154, front],
          [0.54 * s, 0.133, rear - 0.158],
          [0.37 * s, 0.245, rear - 0.337],
        ],
        0.018,
        7,
      );
    }
  }
  for (const z of [front, rear, rear + 1.065]) {
    const g = near ? 14 : 7;
    f.lathe(
      ash,
      [0, 0.381, z],
      0,
      [
        [-1.118, 0.11],
        [1.118, 0.11],
      ],
      g,
    );
    f.oval(blackIron, [0, 0.342, z], [0.27, 0.201, 0.222], g, near ? 8 : 4);
    if (near)
      for (const s of sides) {
        f.lathe(
          oil,
          [0.812 * s, 0.385, z],
          0,
          [
            [-0.119, 0.159],
            [0.119, 0.159],
          ],
          12,
        );
        const a: V = [0.77 * s, 0.361, z + 0.384],
          b: V = [0.78 * s, 0.192, z];
        f.tube(oil, [a, b, [0.771 * s, 0.257, z - 0.437]], [0.081, 0.076, 0.046], 8);
        f.tube(brushed, [a, b], 0.034, 7);
      }
  }
  f.block(ash, [0, 0.224, front - 0.79], [0.763, 0.291, 0.816], 0.068);
  f.lathe(
    blackIron,
    [0, 0.259, 0],
    2,
    [
      [rear + 0.073, 0.082],
      [front - 0.845, 0.082],
    ],
    near ? 16 : 7,
  );
  f.lathe(
    ash,
    [0.301, 0.218, -0.605],
    2,
    [
      [-0.657, 0.099],
      [0.599, 0.114],
    ],
    near ? 16 : 7,
  );
  for (let j = 0; j < 4; j++) {
    const z = (j - 1.5) * 0.622 - 0.424;
    f.block(oil, [0, 0.347, z], [1.286, 0.127, 0.082], 0.012);
    if (near)
      for (const s of sides)
        f.block(ash, [s * 0.296, 0.079, front - 0.553 - 0.148 * j], [0.033, 0.053, 0.086], 0.009);
  }
  f.tube(
    oxide(0x584a3e),
    [
      [0.308, 0.26, front - 0.4],
      [0.291, 0.212, -0.25],
      [0.292, 0.223, -1.39],
      [0.293, 0.314, rear + 0.047],
      [0.328, 0.319, -end + 0.15],
      [0.363, 0.201, -end - 0.126],
    ],
    0.062,
    near ? 14 : 7,
  );
  if (near)
    for (let j = 0; j < 7; j++) {
      const x = (j - 3) * 0.267;
      f.block(coated(1.031), [x, 2.636, front - 0.36], [0.094, 0.032, 1.433], 0.014);
    }
  f.block(blackIron, [0, 2.663, front - 0.345], [0.935, 0.073, 0.737], 0.035);
  f.block(coated(0.833), [0, 2.691, front - 0.344], [0.836, 0.053, 0.631], 0.024);
  if (near)
    for (let j = 0; j < 12; j++)
      f.block(ash, [(j - 5.5) * 0.057, 2.717, front - 0.343], [0.027, 0.018, 0.451], 0.003);
}
