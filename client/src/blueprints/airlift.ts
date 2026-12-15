import { ornament, furnish, coated, glass, type Placement } from './surfaces';
import { nickel } from './joinery';
import { M, spow, clamp, add, type Point, type Paint, type V } from '../realism/forge';
import { Supply, iron, rub, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';

import { imprint, inkplate } from '../realism/imprint';

import { sampler } from '../realism/profile';
const { sin, cos, floor, PI } = Math;

import { profile } from './joinery';
import { beam } from './cargo';
import { industrial, blackIron } from './bogie';
import { letter } from '../realism/lettering';

const flare: Paint = [0xff2d19, M.blinker],
  red = coated(),
  ivory = industrial(0xc5c4af),
  amber = oxide(0xe69b24),
  frame = industrial(0x495153),
  edge = industrial(0x858c8b);
const cant = -0.929,
  roll = -0.132,
  start: V = [-0.48, 3.846, -0.497];
const flash: V = [0, 1.71, -0.324];
function tip([x, y, z]: Point): V {
  const v = x * sin(roll) + y * cos(roll);
  return add(start, [
    x * cos(roll) - y * sin(roll),
    v * cos(cant) - z * sin(cant),
    z * cos(cant) + v * sin(cant),
  ]);
}

// Section stations down the dorsal line of the Channel 3 news helicopter.
// Local +Z is the nose, Y rises toward the rotor, X is across the seats.
const stations = [
  [4.23, 0.302, 0.292, 0.046],
  [4.69, 0.434, 0.53, 0.016],
  [5.02, 0.684, 0.818, 0.023],
  [5.36, 0.928, 1.028, 0.095],
  [5.816, 1.053, 1.146, 0.135],
  [6.566, 1.076, 1.182, 0.139],
  [7.188, 1.069, 1.186, 0.151],
  [7.793, 1.032, 1.157, 0.165],
  [8.174, 0.953, 1.085, 0.14],
  [8.548, 0.82, 0.968, 0.087],
  [8.932, 0.579, 0.744, 0.017],
  [9.157, 0.349, 0.482, -0.029],
  [9.234, 0.155, 0.297, -0.041],
  [9.273, 0.048, 0.142, -0.05],
];
function hull(z: number, a: number, h = 0): V {
  let j = 1;
  while (j < stations.length - 1 && z > stations[j][0]) j++;
  const l = stations[j - 1],
    r = stations[j],
    u = clamp((z - l[0]) / (r[0] - l[0]));
  const mix = (k: number) => l[k] + (r[k] - l[k]) * u;
  return [spow(sin(a), 0.867) * (mix(1) + h), spow(cos(a), 0.867) * (mix(2) + h) + mix(3), z];
}
function cabin(f: Supply) {
  const n = f.near ? 40 : 18;
  const ribs = stations.length - 1;
  const shell = (i: number, j: number) => hull(stations[j][0], (2 * PI * i) / n);
  f.surface(
    (_u, v, i, j) => (cos((2 * PI * i) / n) < -0.396 ? ivory : red),
    n,
    ribs,
    (_u, _v, i, j) => shell(i, j),
    { loop: true, reverse: true },
  );
  for (const j of [0, ribs])
    f.face(
      red,
      Array.from({ length: n }, (_, i) => shell(i, j)),
      [0, 0, j ? 1 : -1],
    );
  for (const s of sides) {
    // Array of inlaid windows laid against the same curved fuselage. Vary
    // the angular cut as the screen wraps around the sloping nose.
    const pane = (lo: number, hi: number, a: number, b: number, front: boolean) => {
      const at = (u: number, v: number, h = 0.021) => {
        const t = front ? 0.046 + 0.19 * (1 - v) : a;
        const e = front ? 1.756 + 0.206 * v : b;
        const A = s * (t + (e - t) * u);
        const z = lo + (hi - lo) * v - 0.086 * sin(u * PI) + 0.016 * u;
        return hull(z, A, h);
      };
      f.surface(
        glass(front ? 0x34535a : 0x2e4950),
        f.near ? 14 : 5,
        f.near ? 9 : 3,
        (u, v) => at(u, v),
        { reverse: s > 0 },
      );
      if (!f.near) return;
      for (const v of [0, 1])
        f.tube(
          blackIron,
          Array.from({ length: 14 }, (_, i) => at(i / 13, v, 0.028)),
          0.028,
          6,
        );
      for (const u of [0, 1])
        f.tube(
          blackIron,
          Array.from({ length: 12 }, (_, i) => at(u, i / 11, 0.028)),
          0.026,
          6,
        );
    };
    pane(5.76, 6.618, 0.829, 1.615, false);
    pane(6.839, 7.683, 0.792, 1.787, false);
    pane(7.814, 9.176, 0.313, 1.74, true);
    for (const [theta, width, c] of [
      [1.927, 0.102, ivory],
      [2.041, 0.028, amber],
    ] as const)
      f.surface(c, 2, ribs, (u, v, i, j) => hull(stations[j][0], s * (theta + width * u), 0.02), {
        reverse: s > 0,
      });
    if (f.near) {
      for (const z of [5.624, 6.741, 7.774]) {
        f.tube(
          rub,
          Array.from({ length: 15 }, (_, i) => hull(z, s * (0.667 + 0.129 * i), 0.011)),
          0.011,
          5,
        );
        f.block(nickel, hull(z + 0.136, s * 1.854, 0.021), [0.037, 0.039, 0.202], 0.006);
      }
      f.tube(
        iron,
        Array.from({ length: 19 }, (_, i) => hull(5.625 + i * 0.116, s * 2.495, 0.003)),
        0.019,
        6,
      );
      for (const z of [5.48, 7.923])
        for (let k = 0; k < 17; k++) {
          const v = s * (0.79 + 0.125 * k);
          f.pin(edge, ...hull(z, v, 0.012), 0.015, 0);
        }
      f.block(blackIron, [s * 1.097, -0.094, 6.62], [0.048, 0.078, 0.257], 0.012);
      f.block(nickel, [s * 1.127, -0.079, 6.62], [0.028, 0.042, 0.209], 0.012);
      // Windshield wiper and scuff lines.
      beam(f, iron, hull(7.99, s * 1.672, 0.069), hull(8.737, s * 0.882, 0.133), 0.029, 0.023);
      f.tube(
        rub,
        Array.from({ length: 8 }, (_, i) => hull(8.445 + 0.081 * i, s * 0.925, 0.087)),
        0.026,
        6,
      );
      f.oval(iron, [s * 0.331, -0.859, 8.47], [0.195, 0.104, 0.195], 14, 6);
      f.oval(glass(0xaecdd0), [s * 0.331, -0.895, 8.515], [0.156, 0.09, 0.177], 14, 6);
    }
  }
  // Intake cowls, central gearbox, weather sensor and lift camera.
  for (const s of sides) {
    f.oval(coated(0.883), [s * 0.341, 1.069, 6.055], [0.441, 0.456, 1.058], n, f.near ? 11 : 5);
    f.lathe(
      oxide(0x625d57),
      [s * 0.405, 1.192, 5.451],
      2,
      [
        [-0.538, 0.167],
        [-0.509, 0.19],
        [0, 0.207],
      ],
      f.near ? 16 : 7,
    );
    f.lathe(
      rub,
      [s * 0.405, 1.192, 4.903],
      2,
      [
        [-0.001, 0.147],
        [0.012, 0.148],
      ],
      f.near ? 16 : 7,
    );
    if (f.near) {
      f.block(iron, [s * 0.674, 1.224, 6.148], [0.105, 0.31, 0.574], 0.046);
      for (let k = -3; k <= 3; k++)
        beam(
          f,
          edge,
          [s * 0.736, 1.092, 6.084 + k * 0.071],
          [s * 0.731, 1.36, 6.161 + k * 0.071],
          0.015,
          0.025,
        );
    }
  }
  f.oval(blackIron, [0, -0.923, 7.89], [0.237, 0.174, 0.296], n, 6);
  f.oval(frame, [0, -1.145, 7.914], [0.211, 0.22, 0.218], n, 8);
  if (f.near) {
    f.lathe(
      iron,
      [0, -1.141, 8.102],
      2,
      [
        [0, 0.139],
        [0.074, 0.134],
        [0.086, 0.12],
      ],
      16,
    );
    f.lathe(
      glass(0x466778),
      [0, -1.141, 8.186],
      2,
      [
        [0, 0.11],
        [0.006, 0.108],
      ],
      16,
    );
  }
}

function airframe(f: Supply) {
  const n = f.near ? 20 : 9;
  // Tapered boom, trimming, antennae, beacon and tail group.
  f.lathe(
    red,
    [0, 0, 0],
    2,
    [
      [-0.297, 0.088],
      [-0.215, 0.142],
      [0.22, 0.177],
      [0.823, 0.163],
      [3.307, 0.268],
      [4.493, 0.347],
      [4.865, 0.419],
      [5.53, 0.568],
    ],
    n,
  );
  for (const z of [1.619, 1.884, 2.676]) {
    const r = 0.163 + 0.043 * (z - 0.823);
    f.lathe(
      ivory,
      [0, 0, z],
      2,
      [
        [0, r + 0.005],
        [z === 1.884 ? 0.704 : 0.133, r + (z === 1.884 ? 0.033 : 0.012)],
      ],
      n,
    );
  }
  profile(f, red, red, 0, 0.158, [
    [-0.241, -0.236],
    [1.627, -0.464],
    [1.67, 0.104],
    [0.334, 0.726],
    [0.083, 1.051],
    [-0.074, 0.843],
    [-0.469, 0.12],
    [-0.436, -0.208],
  ]);
  f.block(ivory, [0, 1.514, -0.134], [1.692, 0.086, 0.529], f.near ? 0.028 : 0);
  f.oval(flare, flash, [0.087, 0.101, 0.092], n, 6);
  for (const s of sides) {
    const tail = new Supply(f.near);
    tail.block(ivory, [0.58, 0, 0], [1.286, 0.073, 0.428], f.near ? 0.021 : 0);
    tail.block(red, [1.171, 0.011, -0.042], [0.077, 0.312, 0.478], f.near ? 0.035 : 0);
    f.put(tail.g, [0, 0.041, 1.215], s < 0 ? PI : 0, 0, 0.073);
    if (f.near) {
      profile(f, ivory, ivory, s * 0.081, 0.006, [
        [0.795, -0.339],
        [1.35, -0.427],
        [1.35, 0.265],
        [0.795, 0.527],
      ]);
      letter(f, red, '3', [s * 0.094, 1.113, 0.003], [0, 0, -s], [0, 1, 0], 0.391, 0.192);
      f.tube(
        edge,
        [
          [s * 0.222, 0.066, 2.671],
          [s * 0.283, 0.085, 3.787],
          [s * 0.358, 0.157, 4.463],
        ],
        0.015,
        5,
      );
      f.tube(
        iron,
        [
          [s * 0.285, -0.071, 3.554],
          [s * 0.335, -0.637, 3.227],
        ],
        0.016,
        5,
      );
    }
  }
  f.lathe(
    frame,
    [0, 0.422, 0.127],
    0,
    [
      [-0.164, 0.086],
      [0.13, 0.174],
      [0.218, 0.113],
      [0.288, 0.111],
      [0.333, 0.047],
    ],
    n,
  );
  for (let i = 0; i < 4; i++) {
    const blade = new Supply(f.near);
    blade.block(blackIron, [0, 0.43, 0], [0.026, 0.706, 0.105], f.near ? 0.008 : 0);
    blade.block(amber, [0, 0.739, 0], [0.029, 0.044, 0.107]);
    f.put(blade.g, [0.261, 0.422, 0.127], 0, 0.719 + i * PI * 0.5);
  }
  // Drooping blades with one snapped off at the glazing.
  f.lathe(
    frame,
    [0, 0, 7],
    1,
    [
      [1.137, 0.374],
      [1.402, 0.333],
      [1.513, 0.197],
      [1.608, 0.134],
      [1.664, 0.237],
      [1.719, 0.241],
      [1.743, 0.076],
      [1.95, 0.081],
      [1.963, 0.215],
      [2.066, 0.235],
      [2.137, 0.093],
    ],
    n,
  );
  for (let i = 0; i < 4; i++) {
    const blade = new Supply(f.near),
      L = [4.116, 2.117, 3.926, 4.173][i];
    blade.lathe(
      edge,
      [0, 0, 0],
      0,
      [
        [0.07, 0.051],
        [0.267, 0.09],
        [0.396, 0.056],
        [0.656, 0.084],
      ],
      n,
    );
    const bend = (u: number) => (i === 1 ? 0.26 * u * u : -0.291 * u * u);
    for (let j = 0, m = f.near ? 6 : 2; j < m; j++) {
      const a = 0.533 + ((L - 0.533) * j) / m,
        b = 0.533 + ((L - 0.533) * (j + 1)) / m;
      beam(blade, blackIron, [a, bend(j / m), 0], [b, bend((j + 1) / m), 0], 0.042, 0.225);
    }
    if (i !== 1) blade.block(amber, [L, bend(1), 0], [0.096, 0.043, 0.226]);
    f.put(blade.g, [0, 2.016, 7], (i * PI) / 2 + 0.16);
  }
  // Left landing tube tore away with one attachment still on the belly.
  for (const s of sides) {
    const a = s * 0.824;
    if (s > 0)
      f.cord(
        iron,
        [
          [a, -1.414, 5.87],
          [a, -1.466, 6.262],
          [a, -1.466, 8.427],
          [a, -1.365, 8.816],
          [a, -1.16, 8.952],
        ],
        0.064,
      );
    for (const z of [6.335, 7.959]) {
      const v: V = [a, -1.439, z];
      f.tube(
        frame,
        [[0, -0.925, z], [s * 0.61, -1.012, z], s > 0 ? v : [s * 0.78, -1.323, z - 0.162]],
        0.057,
        n,
      );
      if (s > 0) f.block(edge, v, [0.137, 0.118, 0.187], 0.022);
    }
  }
  if (f.near) {
    f.cord(
      rub,
      [
        [0.153, -0.606, 4.986],
        [0.063, -0.619, 4.325],
        [0, -0.418, 4.488],
        [0.142, -0.436, 4.07],
      ],
      0.011,
    );
    f.tube(
      blackIron,
      [
        [0, 1.272, 7.771],
        [0.027, 1.771, 7.51],
      ],
      0.014,
      6,
    );
  }
}

function fall(f: Supply) {
  const R = sampler(731);
  // A folded bank of glazing on the floor, braced against a fallen air
  // handler. Only this debris occupies the original six blocked tiles.
  const long = new Supply(f.near);
  long.block(frame, [0, 0, 0], [2.704, 1.196, 1.857], 0.048);
  long.block(industrial(0x656667), [0, 0.028, 0.867], [2.672, 1.129, 0.212], 0.021);
  long.block(blackIron, [0.451, 0, 0.985], [1.613, 0.883, 0.035]);
  for (let j = -3; j <= 3; j++) long.block(edge, [0.451, j * 0.118, 1.014], [1.557, 0.029, 0.086]);
  long.block(amber, [-0.771, 0.18, 0.979], [0.438, 0.203, 0.021]);
  if (f.near) {
    long.print(blackIron, 'AH 04', -0.773, 0.184, 1.002, 0.061);
    for (const s of sides) {
      long.block(blackIron, [s * 1.354, 0.054, -0.23], [0.018, 0.89, 1.113]);
      for (let i = -4; i <= 4; i++)
        long.block(edge, [s * 1.38, 0.056, i * 0.109 - 0.226], [0.111, 0.862, 0.029]);
    }
    imprint(long, inkplate.serial, [-0.796, -0.126, 0.987], 0.379, 0.177);
  }
  f.put(long.g, [0.061, 0.619, 0.967], -0.121, 0, -0.009);
  // Sleeper and broken roof frame.
  for (const s of sides) {
    f.block(iron, [s * 0.919, 0.047, 1.085], [0.141, 0.094, 2.273]);
    beam(f, frame, [s * 1.312, 0.075, 1.731], [s * 1.374, 2.435, -0.349], 0.132, 0.107);
    beam(f, edge, [s * 1.374, 2.425, -0.356], [s * 1.493, 0.097, -2.434], 0.126, 0.121);
  }
  for (const [h, z, x] of [
    [2.397, -0.379, 1.796],
    [1.28, -1.366, 1.596],
    [0.105, -2.413, 1.793],
  ])
    beam(f, frame, [-x, h, z], [x, h - 0.04, z - 0.046], 0.112, 0.136);
  const sheet = glass(0x678684);
  for (let i = 0; i < 3; i++) {
    let x = -1.51 + i * 1.004;
    const p = (u: number, v: number): V => [
      x + u,
      2.397 - v * 2.292 + 0.012 * (u - 0.5),
      -0.423 - v * 2.037,
    ];
    beam(f, blackIron, p(0, 0), p(0, 1), 0.106, 0.092);
    for (let j = 0; j < 4; j++) {
      const u = j % 2,
        v = floor(j / 2),
        part = 0.44 + R() * 0.556;
      const a = p(u, v),
        b = p(u + (1 - u * 2) * part, v),
        c = p(u + (1 - u * 2) * 0.117, v + (1 - 2 * v) * (0.123 + part * 0.406));
      f.face(sheet, [a, b, c], [0, 1, -1]);
      f.face(sheet, [a, b, c], [0, -1, 1]);
      if (f.near) f.tube(edge, [b, c], 0.008, 4);
    }
  }
  // Torn door and skid lying at the toe of the collapsed span.
  // A stretch of buckled ducting crushed flat against the broken panel.
  const crease = (u: number, v: number): V => {
    const a = v * 2.08;
    return [
      -1.339 + u * 2.57,
      0.396 + a * 0.917 + 0.062 * sin(31 * u + 5 * v) + 0.159 * cos(7 * u - 3 * v),
      1.863 - a - 0.21 * sin(9 * u + v) + 0.064 * cos(17 * v + u),
    ];
  };
  f.surface(edge, f.near ? 31 : 10, f.near ? 11 : 5, crease);
  if (f.near) {
    for (let k = 0; k < 4; k++)
      f.tube(
        frame,
        Array.from({ length: 27 }, (_, i) => crease(i / 26, k * 0.333)),
        0.025,
        6,
      );
    f.cord(
      amber,
      [
        [-1.289, 1.789, 0.428],
        [-1.471, 1.365, 0.628],
        [-1.493, 0.43, 0.161],
        [-1.472, 0.05, -0.523],
      ],
      0.014,
    );
    f.cord(
      rub,
      [
        [-1.351, 1.743, 0.401],
        [-1.594, 1.197, 0.508],
        [-1.572, 0.714, -0.134],
        [-1.547, 0.083, -0.377],
      ],
      0.026,
    );
  }
  const torn = new Supply(f.near);
  torn.block(red, [0, 0.41, 0], [1.297, 0.845, 0.097], 0.038);
  torn.block(ivory, [0, 0.186, 0.051], [1.293, 0.155, 0.016]);
  for (const s of sides) torn.block(red, [s * 0.612, 1.087, 0], [0.076, 0.659, 0.09]);
  torn.block(coated(0.819), [0, 1.433, 0], [1.301, 0.121, 0.129], 0.036);
  torn.block(blackIron, [0.385, 0.667, 0.066], [0.24, 0.047, 0.074], 0.015);
  torn.block(glass(0x32555a), [0, 1.094, 0], [1.237, 0.613, 0.031]);
  torn.print(ivory, 'BAY   3', 0, 0.478, 0.052, 0.157);
  f.put(torn.g, [-0.552, 0.089, 2.353], 0.066, -0.355, -0.043);
  f.cord(
    iron,
    [
      [-1.77, 0.174, -1.81],
      [-1.635, 0.079, -1.584],
      [-1.618, 0.09, 0.077],
      [-1.562, 0.126, 1.995],
      [-1.123, 0.265, 2.437],
    ],
    0.068,
  );
  if (f.near) {
    f.cord(
      rub,
      [
        [1.382, 1.346, -1.45],
        [1.616, 0.617, -1.133],
        [1.823, 0.109, -1.492],
        [1.477, 0.048, -1.612],
        [1.445, 0.072, -0.744],
      ],
      0.019,
    );
    for (let j = 0; j < 45; j++) {
      const x = (R() - 0.5) * 3.41,
        z = R() * 5.32 - 2.61;
      const w = 0.056 + R() * 0.243,
        h = R() * 0.122 + 0.031;
      if (j % 3)
        f.face(
          j % 4 ? sheet : ivory,
          [
            [x, 0.016, z],
            [x + w, 0.011, z + 0.03],
            [x + 0.025, 0.011 + R() * 0.057, z + h],
          ],
          [0, 1, 0],
        );
      else
        f.oval(
          industrial(j % 2 ? 0x8d847a : 0x58554b),
          [x, h * 0.501, z],
          [w * 0.67, h * 0.5, 0.103],
          5,
          3,
        );
    }
  }
}

function breach(f: Supply) {
  const R = sampler(295);
  // This purlin folded around the remaining skid and the engine bay.
  const twisted: V[] = [
    [-2.46, 8.466, 4.5],
    [-1.589, 8.102, 4.191],
    [-0.629, 7.989, 4.203],
    [0.183, 7.915, 4.484],
    [1.383, 8.394, 4.5],
  ];
  const other: V[] = [
    [-2.46, 8.47, 2.438],
    [-1.321, 8.492, 2.391],
    [-0.33, 8.819, 1.694],
    [0.46, 8.534, 2.351],
    [1.381, 8.484, 2.469],
  ];
  for (const bar of [twisted, other]) {
    for (let k = 1; k < bar.length; k++) beam(f, frame, bar[k - 1], bar[k], 0.139, 0.157);
    if (f.near)
      f.cord(
        edge,
        bar.map((v) => add(v, [0, -0.062, 0.083])),
        0.019,
      );
  }
  // The aperture spans one by two bays of the mall's roof. The split
  // purlins and wire retainers still meet the unbroken crossing members.
  for (const s of sides) {
    const x = -0.53846 + s * 1.92308;
    const tube: V = [x - s * 0.536, 7.836, 4.209 + s * 0.22],
      stub: V = add(tube, [-s * 0.21, -0.94, 0.54]);
    beam(f, frame, [x, 8.487, 4.5], tube, 0.178, 0.149);
    beam(f, edge, tube, stub, 0.108, 0.097);
    if (f.near)
      f.cord(
        rub,
        [
          stub,
          add(stub, [0.139, -0.67, 0.044]),
          add(stub, [-0.013, -1.15, 0.083]),
          add(stub, [-0.064, -1.42, 0.21]),
        ],
        0.013,
      );
    const z = 4.5 + s * 3.8333;
    const a: V = [-2.46, 8.484, z - s * 1.669],
      b: V = [-0.538, 8.249, z - s * 1.52],
      c: V = [1.3846, 8.396, z - s * 1.479];
    beam(f, edge, a, b, 0.073, 0.071);
    beam(f, edge, b, c, 0.068, 0.068);
    beam(f, frame, [-0.538, 8.508, z], b, 0.088, 0.106);
    for (const k of sides) {
      const x = -0.538 + k * 1.924;
      beam(f, edge, [x, 8.484, z - s * 1.657], [x - k * 0.422, 8.174, z - s * 2.491], 0.071, 0.061);
      for (let i = 0; i < 4; i++) {
        const v: V = [x, 8.482, z - s * i * 0.81],
          u = add(v, [0, 0.003, -s * (0.8 + R() * 0.04)]);
        const q = add(v, [
          -k * (0.253 + R() * (i < 2 ? 0.836 : 0.316)),
          -0.089 - R() * 0.3,
          -s * R(),
        ]);
        for (const side of sides) f.face(glass(0x619198), [v, u, q], [0, side, 0]);
        if (f.near) f.tube(edge, [v, q], 0.013, 5);
      }
    }
  }
}
export const airlift = ornament('airlift', 9.6, 13.83, 17, 32, (f) => {
  const craft = new Supply(f.near);
  cabin(craft);
  airframe(craft);
  f.put(craft.g, start, 0, cant, roll);
  breach(f);
  fall(f);
});
export function crash(a: Placement) {
  if (a.p.look !== 'chopper' || a.p.type !== 'container') return false;
  a.yaw = 0;
  furnish(a, airlift, 0xb43e28);
  a.fixtures = [[tip(flash), 1.645, 0xff4121]];
  return true;
}
