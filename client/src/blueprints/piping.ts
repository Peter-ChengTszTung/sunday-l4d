import { Construction, furnish, coated, glass, type Placement } from './surfaces';
import { nickel, brushed, pale } from './joinery';
import {
  M,
  mixPaint,
  samplePath,
  spow,
  mix,
  type Point,
  type Paint,
  type V,
} from '../realism/forge';
import { Supply, ink, iron, brass, rub, chalk, sides } from '../realism/supply';

const { sin, cos, round, max, PI, abs } = Math;
import { industrial, livery, blackIron, ash, scaleRust } from './bogie';
import { beam } from './cargo';

const tau = 2 * PI;
const red = industrial(0xa43a2f);
import { mechanism, mount } from './articulate';

import { retro, creamTape } from './roadworks';

import { push, dialFace } from './panel';
const signal = retro(0xb03220),
  handle = industrial(0xaf3824);
import { footing, plate } from './switchgear';
import { rim } from './reservoirs';
const flange = industrial(0x475152),
  raw = industrial(0x6a756a),
  gasket = industrial(0x322e2a),
  cap = industrial(0x714c39);
// Sweep the centreline of a pipe through a full quarter bend.
// The same central cast gland accepts vertical and horizontal flanges.
export function socket(
  f: Construction,
  p: Point,
  r: number,
  axis: 0 | 1 | 2,
  c: Paint = flange,
  leak = false,
) {
  const n = f.near ? 26 : 10;
  const d = r * 1.424;
  f.lathe(
    rub,
    p,
    axis,
    [
      [-0.017, d - 0.011],
      [0.017, d - 0.011],
    ],
    n,
  );
  for (let s of sides) {
    const q: V = [...p];
    q[axis] += 0.043 * s;
    f.lathe(
      c,
      q,
      axis,
      [
        [-0.031, r],
        [-0.029, d - 0.009],
        [-0.019, d],
        [0.021, d],
        [0.03, d - 0.014],
        [0.032, r],
      ],
      n,
    );
  }
  if (!f.near) return;
  const count = round(r * 32) + 4;
  for (let j = 0; j < count; j++) {
    const a = (tau * (j + 0.513)) / count;
    const v: V = [...p];
    v[(axis + 1) % 3] += r * 1.211 * sin(a);
    v[(axis + 2) % 3] += r * 1.211 * cos(a);
    if (leak && j === 1) continue;
    f.lathe(
      ash,
      v,
      axis,
      [
        [-0.099, 0.015],
        [0.099, 0.015],
      ],
      7,
    );
    for (let s of sides) {
      const q: V = [...v];
      q[axis] += s * 0.084;
      f.lathe(
        brushed,
        q,
        axis,
        [
          [-0.012, 0.024],
          [0.014, 0.024],
        ],
        6,
      );
    }
  }
}
export function turnwheel(f: Construction, r: number, c: Paint) {
  const n = f.near ? 42 : 15;
  // Rounded edge on a cast steel rim with scalloped finger purchase.
  const dr = r * 0.088;
  const thick = dr * 1.178;
  f.lathe(
    c,
    [0, 0, 0],
    1,
    [
      [-thick, r - 0.037],
      [-thick * 0.66, r + dr * 0.72],
      [-thick * 0.25, r + dr],
      [thick * 0.73, r + dr * 0.831],
      [thick, r],
      [thick * 0.71, r - dr * 0.882],
      [-thick * 0.54, r - dr],
    ],
    n,
    false,
    true,
  );
  const h = 0.172 * r;
  f.lathe(
    c,
    [0, 0, 0],
    1,
    [
      [-0.088, h],
      [-0.061, h * 1.36],
      [0.033, h * 1.298],
      [0.047, h],
    ],
    f.n,
  );
  f.lathe(
    brass,
    [0, 0.036, 0],
    1,
    [
      [0, h * 0.83],
      [0.024, h * 0.83],
    ],
    8,
  );
  f.lathe(
    nickel,
    [0, 0.055, 0],
    1,
    [
      [0, h * 0.61],
      [0.026, h * 0.61],
    ],
    f.n,
  );
  for (let j = 0; j < 6; j++) {
    const a = (tau * j) / 6;
    const path: V[] = [];
    const n0 = f.near ? 8 : 3;
    for (let i = 0; i <= n0; i++) {
      const u = i / n0,
        t = a + u * 0.406;
      path.push([(h + (r - h) * u) * sin(t), -0.012 - 0.032 * (1 - u), (h + (r - h) * u) * cos(t)]);
    }
    f.tube(c, path, 0.066 * r, f.near ? 10 : 5);
    if (f.near)
      for (let i = 0; i < 3; i++) {
        const t = a + (tau * i) / 18;
        f.oval(c, [(r - 0.019) * sin(t), 0.002, (r - 0.019) * cos(t)], [0.029, 0.037, 0.029], 7, 5);
      }
  }
  const x = r * 0.874;
  f.lathe(
    ash,
    [x, 0, 0],
    1,
    [
      [-0.042, 0.048],
      [0.035, 0.044],
      [0.051, 0.033],
      [0.146, 0.026],
    ],
    f.n,
  );
  f.lathe(
    rub,
    [x, 0.088, 0],
    1,
    [
      [-0.01, 0.036],
      [0.016, 0.044],
      [0.115, 0.037],
      [0.125, 0.028],
    ],
    f.n,
  );
  f.pin(brass, x, 0.214, 0, 0.023, 1);
  f.orient();
}
// A shallow meniscus thinning toward a jagged shoreline. Use two
// radial rings so the texture highlights catch on the outer bevel.
function runoff(f: Construction, fluid: Paint) {
  const count = f.near ? 97 : 37;
  const center = f.vertex([0.36, 0.015, 0.368], [0, 1, 0], fluid);
  const edge = (a: number) =>
    0.906 +
    0.144 * sin(3 * a + 0.545) +
    0.086 * cos(5 * a - 0.324) +
    0.085 * cos(a * 13 + 0.413) +
    0.038 * sin(a * 23) +
    0.028 * cos(a * 37 + 0.145);
  const point = (a: number, k: number, y: number): V => {
    const r = edge(a) * k;
    return [0.36 + 0.421 * r * sin(a), y, 0.368 + 0.377 * r * cos(a)];
  };
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count;
    f.vertex(point(a, 0.941, 0.014), [0, 1, 0], fluid);
    f.vertex(point(a, 1, 0.002), [0.524 * sin(a), 0.852, 0.524 * cos(a)], fluid);
    const j = center + 1 + i * 2,
      v = center + 1 + ((i + 1) % count) * 2;
    f.tri(center, j, v);
    f.quad(j, j + 1, v + 1, v);
  }
  if (f.near)
    for (let i = 0; i < 25; i++) {
      const a = i * 2.399;
      const r = 0.011 + 0.019 * abs(cos(i * 841.7));
      const p = point(a, 1.079 + 0.105 * abs(sin(i * 971)), r * 0.216);
      if (p[0] < 0.169 || p[0] > 0.882 || p[2] < 0.11 || p[2] > 0.901) continue;
      f.oval(fluid, p, [r, r * 0.188, 0.798 * r], 8, 5);
    }
}
function sluice(f: Construction, leak: boolean) {
  const dy = 0.544,
    r = 0.223;
  f.tube(
    coated(),
    [
      [0, dy, -0.54],
      [0, dy, 0.54],
    ],
    r,
    f.near ? 34 : 16,
    false,
  );
  for (let s of sides) {
    const z = 0.664 * s;
    const elbow: V[] = [];
    for (let i = 0; i <= (f.near ? 13 : 6); i++) {
      const a = (i * PI * 0.5) / (f.near ? 13 : 6);
      elbow.push([0, dy - 0.24 + 0.24 * cos(a), s * (0.453 + 0.24 * sin(a))]);
    }
    elbow.push([0, 0.053, s * 0.693]);
    f.tube(coated(0.947), elbow, r, f.near ? 22 : 10);
    const p: V = [0, 0.072, z + 0.031 * s];
    f.block(industrial(0x57595b), p, [0.686, 0.144, 0.557], 0.031);
    f.lathe(
      ash,
      p,
      1,
      [
        [0.052, 0.279],
        [0.103, 0.273],
        [0.118, 0.236],
      ],
      f.n,
    );
    for (let x of [-0.289, 0.289])
      for (let t of sides)
        f.lathe(
          iron,
          [x, 0.137, p[2] + 0.181 * t],
          1,
          [
            [0, 0.022],
            [0.041, 0.021],
          ],
          6,
        );
    socket(f, [0, dy, 0.403 * s], r, 2, flange, leak && s > 0);
    if (f.near) {
      for (let v of [-0.27, 0.27]) {
        const x = v * s;
        const path = samplePath(
          [
            [x, s > 0 ? 0.158 : 0.156, z],
            [x, 0.217, z - 0.221 * s],
            [x, 0.196, z - 0.369 * s],
            [x, 0.261, z - 0.61 * s],
          ],
          4,
        );
        f.tube(ash, path, 0.027, 7);
      }
    }
  }
  f.oval(coated(0.873), [0, 0.586, 0], [0.331, 0.329, 0.357], f.near ? 28 : 14, f.near ? 15 : 8);
  f.lathe(
    coated(),
    [0, 0, 0],
    1,
    [
      [0.665, 0.222],
      [0.737, 0.231],
      [0.846, 0.172],
      [0.924, 0.141],
      [0.979, 0.168],
      [1.056, 0.124],
    ],
    f.n,
  );
  socket(f, [0, 0.885, 0], 0.157, 1, raw);
  f.lathe(
    brass,
    [0, 1.053, 0],
    1,
    [
      [-0.052, 0.129],
      [0.014, 0.131],
      [0.063, 0.087],
      [0.079, 0.091],
    ],
    f.n,
  );
  f.lathe(
    brushed,
    [0, 1.093, 0],
    1,
    [
      [0, 0.038],
      [0.195, 0.038],
    ],
    f.n,
  );
  if (f.near) f.coil([0, 1.131, 0], [0, 1.262, 0], 0.038, 7, iron, 0.006);
  // Side-mounted pressure tap with isolation cock.
  f.tube(
    brass,
    [
      [-0.131, 0.632, 0],
      [-0.447, 0.654, 0],
      [-0.514, 0.719, 0],
      [-0.514, 0.932, 0],
    ],
    0.032,
    f.near ? 14 : 8,
  );
  f.lathe(
    ash,
    [-0.514, 0.89, 0],
    1,
    [
      [-0.059, 0.063],
      [0.067, 0.061],
    ],
    8,
  );
  f.block(retro(0xb4382b), [-0.514, 0.837, 0.059], [0.197, 0.054, 0.062], 0.018);
  f.lathe(
    blackIron,
    [-0.514, 1.06, 0],
    2,
    [
      [-0.086, 0.122],
      [-0.061, 0.144],
      [0.066, 0.144],
    ],
    f.n,
  );
  dialFace(f, [-0.514, 1.06, 0.073], 0.132, leak ? -0.466 : 2.141, true);
  f.block(blackIron, [-0.514, 1.137, -0.088], [0.132, 0.037, 0.012]);
  f.block(ash, [0.133, 0.592, 0.248], [0.13, 0.162, 0.113], 0.017);
  if (f.near) f.serial(0.135, 0.592, 0.309);
  if (leak) {
    const stain: Paint = [0x503a63, M.oil],
      drip: Paint = [0x996d98, M.oil];
    f.tube(
      stain,
      [
        [0.054, 0.813, 0.403],
        [0.21, 0.742, 0.408],
        [0.285, 0.596, 0.413],
        [0.287, 0.449, 0.407],
        [0.272, 0.361, 0.406],
        [0.282, 0.22, 0.406],
      ],
      [0.047, 0.038, 0.049, 0.034, 0.021, 0.012],
      f.near ? 11 : 6,
    );
    f.oval(drip, [0.282, 0.159, 0.404], [0.021, 0.039, 0.022], 9, 5);
    runoff(f, stain);
  }
  f.orient();
}
export const valves = [false, true].map((leak) =>
  mechanism(
    'valve-' + (leak ? 'leaking' : 'gate'),
    'valve',
    [1.726, 1.637, 1.987],
    14,
    (f) => sluice(f, leak),
    (f) => turnwheel(f, 0.387, handle),
    (t) => [0, 1.312 - 0.077 * t, 0, 0, -t * 8.761],
    0.493,
    1.018,
  ),
);

// Gravity feed on the preserved locomotive. The lid hangs by its hinge
// chain. The hand crank has a free-spinning knurled grip.
function funnel(f: Construction) {
  footing(f, 0.85, 0.855, 0.118, blackIron);
  const r = 0.136;
  f.lathe(
    scaleRust,
    [0, 0, 0],
    1,
    [
      [0.104, 0.292],
      [0.161, 0.264],
      [0.223, r],
      [1.137, r],
    ],
    f.n,
  );
  socket(f, [0, 0.29, 0], r, 1, raw);
  f.lathe(
    coated(),
    [0, 0, 0],
    1,
    [
      [0.535, r],
      [0.571, 0.189],
      [0.633, 0.197],
      [0.777, 0.197],
      [0.873, 0.177],
      [0.892, r],
    ],
    f.n,
  );
  f.lathe(
    cap,
    [0, 0.7, 0.0],
    2,
    [
      [0.101, 0.143],
      [0.171, 0.163],
      [0.204, 0.163],
      [0.221, 0.136],
      [0.326, 0.116],
    ],
    f.n,
  );
  socket(f, [0, 0.702, 0.236], 0.108, 2, coated(0.68));
  f.lathe(
    nickel,
    [0, 0.7, 0.305],
    2,
    [
      [0, 0.041],
      [0.128, 0.041],
    ],
    f.n,
  );
  const head = new Construction(f.near, {});
  head.lathe(
    coated(),
    [0, 0, 0],
    1,
    [
      [-0.139, 0.136],
      [0.041, 0.158],
      [0.286, 0.331],
      [0.364, 0.33],
      [0.373, 0.305],
      [0.302, 0.296],
      [0.067, 0.13],
      [-0.116, 0.118],
    ],
    f.near ? 42 : 16,
    false,
    true,
  );
  head.lathe(
    rub,
    [0, 0.102, 0],
    1,
    [
      [-0.037, 0.148],
      [0.008, 0.163],
    ],
    f.n,
  );
  rim(head, nickel, [0, 0.367, 0], 0.322, 0.017, 0.012, f.near ? 36 : 14);
  head.lathe(
    blackIron,
    [0, 0, 0],
    1,
    [
      [-0.111, 0.14],
      [0.127, 0.138],
      [0.14, 0.148],
    ],
    f.n,
  );
  rim(head, brass, [0, 0.316, 0], 0.296, 0.009, 0.012, f.n);
  f.put(head.g, [0, 1.066, 0], 0, 0.363);
  socket(f, [0, 0.985, 0], r, 1);
  // Alternating chain links drape to a stowed brass cap.
  const a: V = [-0.109, 1.108, 0.033],
    b: V = [-0.276, 0.775, 0.096];
  if (f.near) {
    for (let i = 0; i < 10; i++) {
      const c = mix(a, b, i / 10);
      c[0] -= 0.046 * sin(i * 0.3142);
      const loop: V[] = [];
      for (let j = 0; j <= 16; j++) {
        const u = (tau * j) / 16,
          d = 0.0138 * sin(u),
          h = 0.026 * spow(cos(u), 0.512);
        loop.push([
          c[0] + (i % 2 ? 0 : d) + h * 0.417,
          c[1] + h,
          c[2] + (i % 2 ? d : 0) - h * 0.16,
        ]);
      }
      f.tube(brushed, loop, 0.0046, 6, false);
    }
  } else f.tube(ash, [a, b], 0.009, 6);
  const capPiece = new Supply(f.near);
  capPiece.lathe(
    brass,
    [0, 0, 0],
    2,
    [
      [-0.037, 0.121],
      [-0.021, 0.137],
      [0.037, 0.137],
      [0.046, 0.108],
      [0.048, 0.055],
      [0.068, 0.055],
    ],
    f.n,
  );
  capPiece.block(ash, [0, 0, 0.079], [0.144, 0.036, 0.046], 0.011);
  capPiece.block(blackIron, [0, 0.136, 0.013], [0.04, 0.052, 0.044], 0.008);
  if (f.near)
    for (let i = 0; i < 17; i++) {
      const a = (tau * i) / 17;
      capPiece.lathe(
        ash,
        [0.136 * sin(a), 0.136 * cos(a), 0],
        2,
        [
          [-0.019, 0.009],
          [0.031, 0.009],
        ],
        6,
      );
    }
  f.put(capPiece.g, [-0.303, 0.622, 0.106], -0.37, 0.234, 0.119);
  f.lathe(
    brass,
    [0.1, 0.435, -0.036],
    0,
    [
      [0, 0.083],
      [0.077, 0.119],
      [0.137, 0.104],
      [0.159, 0.071],
    ],
    f.n,
  );
  f.tube(
    rub,
    samplePath(
      [
        [0.245, 0.435, -0.036],
        [0.471, 0.428, -0.041],
        [0.646, 0.305, -0.031],
        [0.681, 0.113, 0.117],
        [0.618, 0.055, 0.368],
        [0.53, 0.069, 0.512],
        [0.362, 0.078, 0.654],
        [0.171, 0.084, 0.661],
      ],
      f.near ? 5 : 2,
    ),
    0.054,
    f.near ? 13 : 6,
  );
  f.lathe(
    brass,
    [0.133, 0.084, 0.661],
    0,
    [
      [-0.084, 0.063],
      [-0.056, 0.083],
      [-0.043, 0.077],
      [0.021, 0.077],
      [0.052, 0.059],
      [0.098, 0.061],
    ],
    f.n,
  );
  f.lathe(
    rub,
    [0.02, 0.084, 0.661],
    0,
    [
      [0.016, 0.042],
      [0.036, 0.042],
    ],
    f.n,
  );
  if (f.near) {
    f.block(blackIron, [0, 0.456, 0.144], [0.243, 0.094, 0.039], 0.01);
    f.print(chalk, 'D-88', 0, 0.456, 0.165, 0.042);
    for (let s of sides)
      for (let x of sides) f.pin(nickel, 0.084 * x, 0.456 + 0.031 * s, 0.166, 0.005);
  }
  f.orient();
}
function rotary(f: Construction) {
  f.lathe(
    coated(),
    [0, 0, 0],
    2,
    [
      [-0.038, 0.092],
      [0.028, 0.084],
      [0.067, 0.053],
    ],
    f.n,
  );
  f.lathe(
    brass,
    [0, 0, 0.063],
    2,
    [
      [-0.006, 0.038],
      [0.026, 0.038],
    ],
    6,
  );
  beam(f, coated(), [0, 0, 0], [0.241, 0.168, 0.017], 0.065, 0.049, 0.011);
  f.lathe(
    coated(),
    [0.241, 0.168, 0],
    2,
    [
      [-0.016, 0.052],
      [0.068, 0.052],
    ],
    f.n,
  );
  f.lathe(
    nickel,
    [0.241, 0.168, 0.043],
    2,
    [
      [0, 0.02],
      [0.209, 0.02],
    ],
    f.n,
  );
  f.lathe(
    rub,
    [0.241, 0.168, 0.097],
    2,
    [
      [-0.019, 0.043],
      [0.004, 0.048],
      [0.056, 0.036],
      [0.161, 0.037],
      [0.187, 0.044],
      [0.202, 0.032],
    ],
    f.n,
  );
  if (f.near)
    for (let i = 0; i < 8; i++)
      rim(f, gasket, [0.241, 0.168, 0.159 + i * 0.014], 0.036, 0.003, 0.005, 16, 2);
}
export const loader = mechanism(
  'valve-loader',
  'valve',
  [1.551, 1.569, 1.586],
  14,
  funnel,
  rotary,
  (t) => [0, 0.701, 0.39, 0, 0, -t * 9.668],
  0.468,
  0.922,
);

// Bakelite and painted steel petrol counters. Rollers are independently
// recessed so the digits catch the worklight while the slots stay dark.
const ivory = industrial(0xdad6bd);
function register(f: Construction, deck: number, serial: number, front: boolean) {
  const y = deck - 0.332;
  f.block(ash, [0, y, 0.297], [0.84, 0.488, 0.038], 0.014);
  f.block(nickel, [0, y, 0.313], [0.79, 0.446, 0.035], 0.015);
  f.block(blackIron, [0, y, 0.327], [0.766, 0.417, 0.027], 0.009);
  f.block(rub, [-0.119, y, 0.341], [0.486, 0.36, 0.027], 0.009);
  for (let j = 0; j < 2; j++) {
    const q = y + 0.112 - j * 0.154;
    const litres = [5628, 1435, 8162][serial],
      cents = serial === 1 ? 99 : 198;
    const msg = String(j ? litres : round((litres * cents) / 100)).padStart(5, '0');
    f.block(brushed, [-0.115, q - 0.011, 0.356], [0.458, 0.124, 0.014], 0.006);
    f.block(ink, [-0.115, q - 0.011, 0.367], [0.45, 0.104, 0.018], 0.002);
    for (let i = 0; i < 5; i++) {
      const v = i > 2 ? chalk : glass(0x2d3131);
      const x = -0.287 + i * 0.083 + (i > 2 ? 0.012 : 0);
      if (f.near) {
        f.block(v, [x, q - 0.011, 0.375], [0.072, 0.095, 0.012], 0.003);
        f.print(i > 2 ? gasket : pale, msg[i], x, q - 0.014, 0.383, 0.065);
      } else f.block(i > 2 ? v : brushed, [x, q - 0.011, 0.375], [0.062, 0.085, 0.012]);
    }
    f.oval(signal, [-0.081, q - 0.045, 0.383], [0.009, 0.011, 0.006], 7, 5);
  }
  f.block(ash, [0.243, y + 0.076, 0.359], [0.207, 0.177, 0.046], 0.01);
  f.block(glass(0x9d9953), [0.243, y + 0.082, 0.383], [0.18, 0.125, 0.011], 0.005);
  f.print(ink, serial === 1 ? '0.99' : '1.98', 0.243, y + 0.08, 0.391, 0.037);
  f.block(brass, [0.239, y - 0.098, 0.355], [0.186, 0.066, 0.011]);
  f.print(ink, serial === 2 ? '04' : 'D', 0.24, y - 0.096, 0.362, 0.038);
  if (f.near) {
    for (let s of sides)
      for (let d of sides) f.pin(brushed, 0.359 * s, y + 0.189 * d, 0.342, 0.012);
    f.stamp(creamTape, 0.242, y + 0.161, 0.383, 0.117, 0.009);
    f.stamp(brass, 0.24, y - 0.161, 0.349, 0.16, 0.008);
  }
  const d = deck - 0.945;
  f.block(ash, [0, (d + 0.288) * 0.5, 0.271], [0.883, d - 0.197, 0.038], 0.019);
  f.block(coated(0.874), [0, (d + 0.288) * 0.5, 0.291], [0.844, d - 0.205, 0.031], 0.013);
  f.block(ivory, [0, d + 0.161, 0.297], [0.868, 0.197, 0.026], 0.008);
  f.block(blackIron, [0.269, d + 0.16, 0.324], [0.227, 0.146, 0.031], 0.014);
  f.lathe(
    nickel,
    [0.269, d + 0.16, 0.339],
    2,
    [
      [-0.003, 0.065],
      [0.022, 0.064],
    ],
    f.n,
  );
  f.lathe(
    rub,
    [0.269, d + 0.16, 0.357],
    2,
    [
      [0, 0.048],
      [0.009, 0.051],
    ],
    f.n,
  );
  if (!front) push(f, [0.269, d + 0.16, 0.366], red, 0.047);
  const x = -0.117;
  if (serial === 2) plate(f, 'PUMP 4', x, d + 0.16, 0.326, 0.429, 0.081);
  else {
    f.block(livery(), [x, d + 0.16, 0.312], [0.461, 0.126, 0.014], 0.007);
    if (f.near) {
      for (let i = 0; i < 3; i++)
        f.stamp(ivory, x - 0.173 + i * 0.044, d + 0.16, 0.322, 0.023, 0.088);
      f.print(chalk, 'F-81', x + 0.074, d + 0.16, 0.322, 0.062);
    } else f.stamp(ivory, x, d + 0.16, 0.322, 0.323, 0.066);
  }
  if (f.near) {
    f.vents(-0.194, d - 0.069, 0.31, 0.29, 0.096, 4, brushed);
    f.serial(0.156, d - 0.065, 0.314);
    f.lathe(
      gasket,
      [0.344, d - 0.016, 0.31],
      2,
      [
        [0, 0.026],
        [0.019, 0.022],
      ],
      f.n,
    );
    if (deck > 1.6) {
      f.block(ivory, [0, 0.553, 0.319], [0.631, 0.336, 0.017], 0.008);
      f.stamp(ash, 0, 0.551, 0.329, 0.586, 0.289);
      f.stamp(coated(), 0, 0.551, 0.33, 0.55, 0.252);
      f.print(ivory, serial === 2 ? '04' : serial === 1 ? '91' : '98', 0, 0.547, 0.331, 0.196);
    }
  }
}

function cabinet(f: Construction, serial: number) {
  const top = serial === 0 ? 1.4 : 1.93;
  // The diesel marquee sits clear of the boundary wall. Pick it up
  // from the cabinet with two gusseted rear irons.
  if (serial === 2) {
    for (let s of sides) {
      const x = s * 0.319;
      f.block(ash, [x, 1.817, -0.312], [0.176, 0.196, 0.069], 0.012);
      f.block(blackIron, [x, 2.546, -0.653], [0.346, 0.12, 0.226], 0.013);
      f.tube(
        brushed,
        [
          [x, 1.751, -0.322],
          [x, 1.899, -0.364],
          [x, 2.257, -0.624],
          [x, 2.552, -0.624],
        ],
        0.046,
        f.near ? 12 : 7,
      );
      beam(f, ash, [x, 2.212, -0.599], [x * 1.339, 2.519, -0.646], 0.042, 0.045, 0.007);
      if (f.near) for (let u of sides) f.pin(brass, x + 0.057 * u, 1.784, -0.354, 0.014);
    }
    f.block(blackIron, [0, 2.499, -0.605], [1.344, 0.072, 0.079], 0.017);
  }
  footing(f, 1.699, 1.125, 0.136, [0x8e8c83, M.stone]);
  f.block(gasket, [0, 0.197, 0], [1.029, 0.155, 0.651], 0.036);
  f.block(coated(0.67), [0, 0.24, 0], [1.046, 0.083, 0.663], 0.023);
  f.block(coated(), [0, (top + 0.236) * 0.5, 0], [0.989, top - 0.294, 0.567], 0.073);
  f.block(rub, [0, top - 0.634, 0], [0.996, 0.087, 0.578], 0.023);
  f.block(ivory, [0, top - 0.327, 0], [1.013, 0.583, 0.59], 0.072);
  // Broad rolled shoulders above the register.
  f.loft(
    livery(),
    [
      [top - 0.102, 0.513, 0.307, 0, 0, 0.21],
      [top - 0.032, 0.506, 0.304, 0, 0, 0.205],
      [top - 0.014, 0.472, 0.261, 0, 0, 0.218],
      [top, 0.431, 0.231, 0, 0, 0.24],
    ],
    f.near ? 40 : 16,
  );
  for (let s of sides) {
    const g = new Construction(f.near, {});
    register(g, top, serial, s === 1);
    f.put(g.g, [0, 0, 0], s === 1 ? 0 : PI);
    f.block(nickel, [0, top - 0.083, s * 0.304], [0.841, 0.027, 0.02], 0.009);
    if (f.near) {
      const vents = new Construction(true, {});
      vents.vents(0, 0, 0, 0.273, 0.136, 6, brushed);
      f.put(vents.g, [s * 0.491, 0.384, -0.012], (s * PI) / 2);
      f.block(brushed, [-0.427, 0.271, s * 0.293], [0.054, 0.073, 0.045], 0.009);
    }
  }
  // A cast-symbol terminal on the opposite return side
  f.block(ash, [-0.5, top - 0.82, 0.056], [0.05, 0.287, 0.184], 0.014);
  f.lathe(
    nickel,
    [-0.52, top - 0.746, 0.071],
    0,
    [
      [-0.067, 0.061],
      [0.01, 0.059],
    ],
    f.n,
  );
  f.lathe(
    gasket,
    [-0.574, top - 0.746, 0.071],
    0,
    [
      [-0.028, 0.018],
      [0.006, 0.021],
    ],
    8,
  );
  // Lead hose wound clear of the walking lane.
  const path = samplePath(
    [
      [0.467, top - 0.226, -0.138],
      [0.651, top - 0.234, -0.143],
      [0.785, top - 0.409, -0.189],
      [0.796, 0.494, -0.295],
      [0.757, 0.312, -0.194],
      [0.681, 0.242, 0.064],
      [0.566, 0.318, 0.287],
      [0.603, 0.417, 0.389],
      [0.76, top - 0.89, 0.26],
      [0.719, top - 0.714, 0.158],
      [0.692, top - 0.622, 0.127],
    ],
    f.near ? 6 : 2,
  );
  f.tube(rub, path, 0.032, f.near ? 12 : 7);
  f.lathe(
    brass,
    [0.514, top - 0.226, -0.138],
    0,
    [
      [-0.036, 0.083],
      [0.024, 0.076],
      [0.038, 0.041],
      [0.068, 0.041],
    ],
    8,
  );
  f.block(brushed, [0.518, top - 0.394, 0.117], [0.073, 0.371, 0.179], 0.017);
  f.block(rub, [0.555, top - 0.394, 0.117], [0.067, 0.328, 0.123], 0.013);
  f.tube(
    nickel,
    samplePath(
      [
        [0.54, top - 0.286, 0.118],
        [0.611, top - 0.258, 0.121],
        [0.642, top - 0.297, 0.118],
        [0.651, top - 0.344, 0.121],
      ],
      3,
    ),
    0.026,
    f.n,
  );
  f.tube(
    coated(0.79),
    [
      [0.643, top - 0.321, 0.122],
      [0.651, top - 0.34, 0.121],
      [0.685, top - 0.563, 0.129],
      [0.692, top - 0.612, 0.127],
    ],
    [0.043, 0.062, 0.044, 0.058],
    f.n,
  );
  f.tube(
    brushed,
    [
      [0.633, top - 0.397, 0.118],
      [0.566, top - 0.478, 0.121],
      [0.577, top - 0.552, 0.124],
      [0.686, top - 0.573, 0.126],
    ],
    0.016,
    f.near ? 9 : 5,
  );
  f.lathe(
    ash,
    [0.692, top - 0.615, 0.127],
    1,
    [
      [-0.022, 0.047],
      [0.039, 0.044],
    ],
    f.n,
  );
  if (f.near)
    for (let i = 0; i < 9; i++) {
      const n = path.length - i - 2;
      f.tube(ash, [path[n], mix(path[n], path[n + 1], 0.351)], 0.036, 10);
    }
  f.orient();
}
function discharge(f: Construction) {
  f.lathe(
    signal,
    [0, 0, 0],
    2,
    [
      [-0.051, 0.033],
      [0.024, 0.037],
      [0.028, 0.051],
      [0.053, 0.054],
      [0.069, 0.047],
      [0.077, 0.024],
    ],
    f.n,
  );
  rim(f, red, [0, 0, 0.055], 0.046, 0.006, 0.008, f.n, 2);
}
export const counters = ['gas', 'forecourt', 'diesel'].map((key, i) =>
  mechanism(
    'pump-' + key,
    i ? 'terminal' : 'gen',
    [1.728, i === 2 ? 2.606 : i ? 1.93 : 1.4, i === 2 ? 1.552 : 1.134],
    13,
    (f) => cabinet(f, i),
    discharge,
    (t) => [0.269, (i ? 1.93 : 1.4) - 0.785, 0.363 - 0.047 * t],
    0.122,
    0.265,
  ),
);

export function pipelines(a: Placement) {
  const { p } = a;
  if (p.type === 'valve') {
    const leak = p.look === 'leak',
      fill = p.look === 'filler';
    if (leak)
      a.exhaust = [
        [0.162, 0.803, 0.401],
        [0.436, 1.73, 0.734],
      ];
    a.lamp = [0.518, -0.389];
    const rgb = fill ? 0x9e3823 : mixPaint(p.color ?? (leak ? 0x786383 : 0x42615e), 0x69706b, 0.43);
    mount(a, fill ? loader : valves[+leak], rgb);
    return true;
  }
  if (p.look === 'pump' && (p.type === 'terminal' || p.type === 'gen')) {
    const n = max(p.w, p.d);
    if (n > 1) {
      a.yaw = p.w > p.d ? 0 : PI / 2;
      for (let i = 0; i < n; i++) {
        furnish(
          a,
          counters[1].complete,
          mixPaint(p.color ?? 0xdd9933, 0x7e5539, 0.59),
          i * 2 - n + 1,
        );
      }
    } else {
      a.lamp = [-0.658, -0.127];
      mount(a, counters[p.type === 'gen' ? 0 : a.chapter === 'ch5a' ? 2 : 1], 0x9c3926);
    }
    return true;
  }
  return false;
}
