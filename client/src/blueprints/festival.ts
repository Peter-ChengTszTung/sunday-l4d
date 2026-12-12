import { ornament, Construction, furnish, glass, glow, type Placement, timber } from './surfaces';
import { brushed, pitch } from './joinery';
import { Forge, add, tint, type Paint, type V, type Section } from '../realism/forge';
import { Supply, iron, brass, sides } from '../realism/supply';

const { sin, cos, sqrt, max, PI } = Math;

import { ash, industrial, blackIron, scaleRust } from './bogie';
import { axle, type AxleSink } from '../realism/axles';
import { wheel } from '../realism/motor';
import { staple, herald, frontGlass } from './hillline';

const plaster = industrial(0xd1c3a5),
  teal = industrial(0x436d70),
  claret = industrial(0x8d3842),
  dark = industrial(0x44333c),
  petal = industrial(0xc37f77),
  gold = industrial(0xc09242),
  mauve = industrial(0x857283);
export function medal(f: Supply, p: V, r: number, c: Paint, turn = 0) {
  const ring = (a: number, b: number) =>
    Array.from({ length: 10 }, (_, i): V => {
      const t = turn + (PI * i) / 5;
      const q = i % 2 ? 0.437 : 1;
      return add(p, [r * q * sin(t) * a, r * q * cos(t) * a, r * b]);
    });
  const outline = ring(1, 0),
    high = ring(0.871, 0.125);
  f.contour(c, outline, [0, 0, -1]);
  for (let j = 0; j < 10; j++) {
    const k = (j + 1) % 10;
    f.face(c, [outline[j], high[j], high[k], outline[k]]);
    f.face(c, [high[k], high[j], add(p, [0, 0, r * 0.255])], [0, 0, 1]);
  }
}
function eyelid(f: Construction, s: number) {
  const pts: V[] = [];
  for (let i = 0; i < 9; i++) {
    const t = i / 8,
      x = 0.081 + 0.223 * t,
      y = 0.031 - 0.049 * sin(t * PI) + 0.013 * t;
    pts.push([
      x * s,
      1.889 + y,
      0.114 + 0.366 * sqrt(max(0, 1 - (x / 0.442) ** 2 - (y / 0.479) ** 2)),
    ]);
  }
  f.tube(dark, pts, [0.005, 0.013, 0.016, 0.019, 0.019, 0.019, 0.016, 0.014, 0.006], 6);
  for (let k = 5; k <= 7; k += 2) {
    const p = pts[k];
    f.tube(dark, [p, add(p, [s * 0.037, 0.037, 0.002])], [0.01, 0.003], 5);
  }
}
/** Original park mascot cast in hollow fibreglass. The same mould can be
 * seen over the entrances and bolted down to the parade trailer. */
export function snoozle(f: Construction) {
  const n = f.near ? 24 : 8;
  // Weathering inside the soft ridges of the flocked coat.
  const fleece = (rows: Section[], freq: number) => {
    f.loft(plaster, rows, f.near ? 44 : 11, true, ([x, y, z], a, i, j) => {
      const k =
        j === 0 || j === rows.length - 1
          ? 1
          : 1 + 0.031 * sin(freq * a + sin(21 * y)) + 0.025 * sin(19 * y - 3 * a);
      return [x * k, y, z * k];
    });
  };
  fleece(
    [
      [0.238, 0.18, 0.171],
      [0.266, 0.306, 0.312],
      [0.308, 0.386, 0.426],
      [0.384, 0.472, 0.493],
      [0.473, 0.517, 0.531],
      [0.556, 0.541, 0.55],
      [0.654, 0.579, 0.559],
      [0.726, 0.571, 0.54],
      [0.827, 0.559, 0.533],
      [0.942, 0.52, 0.503],
      [1.069, 0.495, 0.46],
      [1.139, 0.482, 0.456],
      [1.22, 0.444, 0.426],
      [1.326, 0.37, 0.356],
      [1.409, 0.261, 0.298],
      [1.533, 0.137, 0.126],
    ],
    9,
  );
  for (const s of sides) {
    f.oval(mauve, [s * 0.238, 0.318, 0.026], [0.134, 0.243, 0.158], n, 7);
    f.loft(
      dark,
      [
        [0.002, 0.126, 0.19, s * 0.242, 0.065],
        [0.033, 0.18, 0.247, s * 0.241, 0.063],
        [0.091, 0.194, 0.257, s * 0.233, 0.058],
        [0.191, 0.182, 0.214, s * 0.232, 0.049],
        [0.247, 0.111, 0.137, s * 0.239, 0.026],
      ],
      n,
    );
    if (f.near)
      f.tube(
        pitch,
        [
          [s * 0.237, 0.183, 0.257],
          [s * 0.237, 0.141, 0.298],
          [s * 0.237, 0.091, 0.314],
          [s * 0.237, 0.022, 0.29],
        ],
        0.009,
        6,
      );
  }
  f.oval(plaster, [0.114, 0.797, -0.534], [0.217, 0.22, 0.249], n, 7);
  // Outstretched paw, cast cuff and a bent arm around a relief star.
  f.tube(
    plaster,
    [
      [0.294, 1.113, 0.012],
      [0.498, 1.206, 0.021],
      [0.632, 1.314, 0.088],
      [0.693, 1.49, 0.161],
    ],
    [0.206, 0.178, 0.156, 0.142],
    n,
  );
  f.oval(dark, [0.724, 1.584, 0.189], [0.146, 0.191, 0.152], n, 8);
  f.oval(mauve, [0.688, 1.46, 0.151], [0.176, 0.103, 0.178], n, 6);
  f.tube(
    plaster,
    [
      [-0.29, 1.117, 0.014],
      [-0.534, 1.016, 0.164],
      [-0.603, 0.924, 0.353],
      [-0.423, 0.866, 0.541],
    ],
    [0.153, 0.178, 0.144, 0.106],
    n,
  );
  medal(f, [-0.286, 0.912, 0.512], 0.414, teal, 0.28);
  medal(f, [-0.281, 0.923, 0.606], 0.226, gold, 0.28);
  f.oval(dark, [-0.462, 0.868, 0.591], [0.166, 0.139, 0.129], n, 7);
  f.lathe(
    claret,
    [0, 1.362, 0],
    1,
    [
      [-0.108, 0.409],
      [-0.074, 0.449],
      [-0.029, 0.43],
      [0.018, 0.437],
      [0.139, 0.366],
    ],
    n,
  );
  f.oval(brass, [0.072, 1.291, 0.45], [0.089, 0.096, 0.066], n, 7);
  if (f.near) f.block(dark, [0.072, 1.252, 0.511], [0.107, 0.011, 0.012], 0.004);
  fleece(
    [
      [1.369, 0.211, 0.19],
      [1.411, 0.317, 0.309],
      [1.466, 0.43, 0.382],
      [1.564, 0.5, 0.444],
      [1.684, 0.55, 0.484],
      [1.796, 0.57, 0.477],
      [1.934, 0.564, 0.472],
      [2.014, 0.521, 0.414],
      [2.129, 0.483, 0.383],
      [2.234, 0.401, 0.303],
      [2.304, 0.281, 0.217],
      [2.319, 0.19, 0.162],
    ],
    8,
  );
  f.oval(mauve, [0, 1.889, 0.12], [0.444, 0.483, 0.369], f.near ? 32 : 12, f.near ? 16 : 8);
  f.oval(petal, [0, 1.68, 0.406], [0.254, 0.177, 0.151], n, 9);
  f.oval(dark, [0, 1.741, 0.551], [0.062, 0.031, 0.024], n, 5);
  for (const s of sides) {
    const ear = new Construction(f.near, {});
    ear.oval(mauve, [0, 0, 0], [0.25, 0.124, 0.112], n, 8);
    ear.oval(petal, [0.02 * s, 0, 0.062], [0.181, 0.079, 0.074], n, 7);
    f.put(ear.g, [s * 0.565, 1.806, 0.012], 0.036, 0, -0.344 * s);
    if (f.near) {
      eyelid(f, s);
      f.tube(
        dark,
        [
          [0, 1.732, 0.552],
          [0, 1.681, 0.557],
          [0.057 * s, 1.651, 0.554],
          [0.104 * s, 1.655, 0.543],
          [0.139 * s, 1.694, 0.532],
        ],
        0.009,
        6,
      );
    } else f.oval(dark, [s * 0.217, 1.889, 0.438], [0.104, 0.023, 0.027], 8, 4);
  }
  if (f.near)
    for (let i = 0; i < 6; i++) {
      const x = i * 0.136 - 0.34;
      f.oval(
        plaster,
        [x, 2.118 + 0.036 * sin(i * 3), 0.39 - 0.81 * x * x],
        [0.129, 0.131, 0.111],
        13,
        7,
      );
    }
  // Cap tilts and folds over the ears with an antique gilt tassel.
  f.loft(
    claret,
    [
      [2.064, 0.51, 0.431],
      [2.128, 0.524, 0.443],
      [2.233, 0.476, 0.429, 0.021],
      [2.322, 0.41, 0.38, 0.046],
      [2.446, 0.353, 0.311, 0.076],
      [2.531, 0.27, 0.216, 0.135],
      [2.592, 0.171, 0.136, 0.21],
      [2.62, 0.101, 0.081, 0.254],
    ],
    n,
  );
  f.lathe(
    gold,
    [0, 2.12, 0],
    1,
    [
      [-0.048, 0.48],
      [0.046, 0.47],
    ],
    n,
  );
  f.oval(gold, [0.302, 2.589, 0.011], [0.146, 0.142, 0.141], n, 8);
  medal(f, [0, 2.288, 0.411], 0.124, gold);
}
export const monument = ornament('snoozle', 1.794, 3.66, 1.671, 22, (f) => {
  f.loft(
    industrial(0x77746a),
    [
      [0, 0.792, 0.792, 0, 0, 0.21],
      [0.107, 0.792, 0.792, 0, 0, 0.21],
      [0.148, 0.739, 0.739, 0, 0, 0.21],
      [0.182, 0.721, 0.721, 0, 0, 0.21],
      [0.204, 0.682, 0.682, 0, 0, 0.21],
      [0.716, 0.66, 0.66, 0, 0, 0.21],
      [0.753, 0.713, 0.713, 0, 0, 0.21],
      [0.846, 0.713, 0.713, 0, 0, 0.21],
      [0.889, 0.67, 0.67, 0, 0, 0.21],
    ],
    f.near ? 32 : 12,
  );
  f.lathe(
    gold,
    [0, 0.913, 0],
    1,
    [
      [-0.037, 0.628],
      [0, 0.644],
      [0.024, 0.628],
    ],
    f.n,
  );
  for (const s of sides) {
    const a = new Construction(f.near, {});
    herald(a, 'SNOOZLE', [0, 0.488, 0], 0.938, 0.264, claret);
    f.put(a.g, [0, 0, s * 0.673], s < 0 ? PI : 0);
  }
  const a = new Construction(f.near, {});
  snoozle(a);
  f.put(a.g, [0, 0.934, 0]);
});
export function icon(p: Placement) {
  if (p.p.look !== 'snoozle') return false;
  furnish(p, monument, 0xab7e6b);
  return true;
}

/** The closed-door and moving views share a +Z nose, deck and sockets.
 * The two electrical circuits chase each other during the holdout. */
export function festoons(len: number, visit: (p: V, bank: number) => void) {
  for (let s of sides)
    for (let j = 0; j < 25; j++) {
      const z = (j / 24 - 0.5) * (len - 0.703);
      visit([1.727 * s, 0.976, z], j & 1);
    }
  for (let j = 0; j <= 16; j++) {
    const a = (j * PI) / 16;
    const p: V = [1.57 * cos(a), 2.367 + sin(a) * 1.378, -2.037];
    for (const t of sides) visit(add(p, [0, 0, 0.08 * t]), j & 1);
  }
}
export function bulbs(f: Supply, len: number, bank: number) {
  festoons(len, (p, k) => {
    if (bank === k) f.oval(0xffffff, p, [0.054, 0.054, 0.054], 7, 4);
  });
}
function drapery(f: Construction, len: number, s: number) {
  const a = new Construction(f.near, {});
  const count = 8;
  const width = (len - 0.27) / count;
  a.block(petal, [0, 0.718, 0], [len - 0.198, 0.621, 0.085], 0.025);
  for (const [y, h] of [
    [0.393, 0.094],
    [0.956, 0.108],
    [1.064, 0.067],
  ])
    a.block(y > 0.99 ? plaster : gold, [0, y, 0.041], [len - 0.134, h, 0.138], 0.019);
  for (let i = 0; i < count; i++) {
    const bx = (i + 0.5 - count * 0.5) * width;
    const edge = (u: number, v: number): V => {
      const w = (u - 0.5) * width;
      const drape = 0.091 + 0.416 * (1 - (2 * u - 1) ** 2);
      const ripple = sin(27 * v + u * 5) * 0.019 * sqrt(drape);
      return [bx + w, 0.916 - v * drape, 0.043 + v * 0.039 + ripple + 0.019 * sin(PI * u)];
    };
    const n = a.near ? 10 : 5;
    a.surface(
      (u, v) => (v > 0.91 ? gold : i % 2 ? industrial(0xa75552) : claret),
      n,
      a.near ? 11 : 3,
      edge,
      { reverse: true },
    );
    if (a.near) {
      a.tube(
        gold,
        Array.from({ length: n + 1 }, (_, j) => edge(j / n, 1)),
        0.021,
        6,
      );
      const x = bx - width * 0.5;
      a.lathe(
        gold,
        [x, 0.796, 0.134],
        2,
        [
          [-0.092, 0.053],
          [-0.023, 0.09],
          [0.007, 0.073],
          [0.032, 0.031],
        ],
        10,
      );
      a.lathe(
        claret,
        [x, 0.608, 0.126],
        1,
        [
          [-0.097, 0.047],
          [0.027, 0.031],
          [0.067, 0.016],
          [0.089, 0.043],
          [0.139, 0.025],
        ],
        9,
      );
    }
  }
  f.put(a.g, [s * 1.612, 0, 0], PI * 0.5 * s);
}
export function procession(f: Construction, len: number, take?: AxleSink) {
  const end = len * 0.5;
  electrics(f, end);
  const n = f.near ? 18 : 6;
  f.block(blackIron, [0, 0.621, 0], [2.607, 0.376, len - 0.446], 0.061);
  for (let i of [-1, 0, 1]) {
    const z = i * (end - 1.474),
      r = 0.366;
    const pair = take ? new Forge() : f;
    for (let s of sides) wheel(pair, s, 1.468, z, r, 0.24, f.near, true);
    if (take) axle(pair, r, z, r, take);
  }
  f.block(teal, [0, 0.939, 0], [3.272, 0.316, len - 0.268], 0.06);
  f.block(industrial(0x847254), [0, 1.083, 0], [3.297, 0.069, len - 0.123], 0.022);
  for (const s of sides) drapery(f, len, s);
  for (let s of sides) {
    const a = new Construction(f.near, {});
    a.block(claret, [0, 0.719, 0], [3.308, 0.711, 0.117], 0.057);
    a.block(gold, [0, 0.391, 0.036], [3.363, 0.081, 0.082], 0.018);
    herald(a, s < 0 ? 'GOOD NIGHT' : 'MALLOW BAY', [0, 0.732, 0.064], 1.724, 0.463, teal);
    for (let t of sides) {
      a.block(blackIron, [1.201 * t, 0.724, 0.059], [0.614, 0.361, 0.064], 0.027);
      for (let k = 0; k < 2; k++) {
        const p: V = [(1.081 + k * 0.247) * t, 0.724, 0.106];
        a.lathe(
          brushed,
          p,
          2,
          [
            [-0.024, 0.12],
            [0.037, 0.12],
          ],
          n,
        );
        a.lathe(
          s > 0 ? glow(0xffcf92) : industrial(0x8e3225),
          p,
          2,
          [
            [0.03, 0.097],
            [0.058, 0.088],
          ],
          n,
        );
      }
    }
    f.put(a.g, [0, 0, s * (end - 0.206)], s > 0 ? 0 : PI);
  }
  // Driver compartment and paired public address horns.
  const z = end - 1.22;
  f.loft(
    teal,
    [
      [1.117, 1.08, 0.921, 0, z, 0.17],
      [1.36, 1.083, 0.922, 0, z, 0.17],
      [1.621, 1.012, 0.811, 0, z, 0.17],
      [2.438, 0.974, 0.791, 0, z, 0.17],
      [2.503, 0.876, 0.723, 0, z, 0.17],
    ],
    f.near ? 32 : 14,
  );
  f.block(plaster, [0, 2.506, z], [2.173, 0.144, 1.823], 0.063);
  for (let s of sides) {
    frontGlass(f, s * 0.457, 2.026, z + 0.799, 0.822, 0.756);
    f.block(blackIron, [s * 0.997, 2.011, z], [0.089, 0.794, 1.252], 0.039);
    f.block(glass(0x283538), [s * 1.036, 2.011, z], [0.041, 0.707, 1.176], 0.02);
    f.block(iron, [s * 1.061, 2.013, z + 0.22], [0.023, 0.717, 0.044]);
    if (f.near) {
      staple(
        f,
        [s * 1.058, 1.453, z - 0.344],
        [s * 1.058, 1.453, z - 0.533],
        [s * 0.097, 0, 0],
        brushed,
      );
    }
    f.block(blackIron, [s * 0.484, 2.71, z], [0.064, 0.339, 0.09], 0.018);
    const p: V = [s * 0.484, 2.863, z];
    f.lathe(
      ash,
      p,
      2,
      [
        [-0.33, 0.136],
        [-0.103, 0.116],
        [0.009, 0.08],
      ],
      n,
    );
    f.lathe(
      plaster,
      p,
      2,
      [
        [-0.036, 0.089],
        [0.185, 0.146],
        [0.356, 0.256],
        [0.375, 0.281],
        [0.413, 0.281],
        [0.42, 0.247],
        [0.318, 0.202],
        [0.194, 0.118],
        [-0.031, 0.064],
      ],
      n,
      false,
      true,
    );
    f.lathe(
      blackIron,
      p,
      2,
      [
        [-0.024, 0.067],
        [0.02, 0.066],
      ],
      n,
    );
    f.lathe(
      ash,
      p,
      2,
      [
        [-0.012, 0.041],
        [0.281, 0.036],
        [0.314, 0.023],
      ],
      n,
    );
  }
  f.block(gold, [0, 2.612, z], [1.76, 0.084, 0.362], 0.019);
  f.print(plaster, 'SLEEP TIGHT', 0, 1.39, z + 0.939, 0.162);
  // Matching neon arch and poles behind the sculpture.
  for (const s of sides) {
    f.lathe(
      gold,
      [1.57 * s, 1.908, -2.037],
      1,
      [
        [-0.81, 0.103],
        [-0.411, 0.081],
        [-0.366, 0.071],
        [0.46, 0.069],
      ],
      n,
    );
    f.lathe(
      claret,
      [1.57 * s, 1.309, -2.037],
      1,
      [
        [-0.199, 0.162],
        [0.062, 0.159],
        [0.168, 0.107],
      ],
      n,
    );
  }
  f.tube(
    claret,
    Array.from({ length: 21 }, (_, j): V => [
      1.57 * cos((j * PI) / 20),
      2.367 + sin((j * PI) / 20) * 1.378,
      -2.037,
    ]),
    0.078,
    f.near ? 12 : 7,
  );
  if (f.near) {
    festoons(len, (p) => f.oval(gold, [p[0] * 0.997, p[1], p[2]], [0.046, 0.046, 0.031], 7, 4));
  }
  const ram = new Construction(f.near, {});
  snoozle(ram);
  f.lathe(
    teal,
    [0, 1.149, 0.042],
    1,
    [
      [-0.034, 1.177],
      [0.036, 1.196],
      [0.108, 1.063],
      [0.178, 1.031],
    ],
    n,
  );
  f.lathe(
    gold,
    [0, 1.329, 0.042],
    1,
    [
      [0, 1.096],
      [0.038, 1.096],
    ],
    n,
  );
  f.put(ram.g, [0, 1.366, 0.042], -0.414);
  for (let s of sides) {
    const a = new Construction(f.near, {});
    a.block(teal, [0, 1.491, 0], [3.977, 0.761, 0.119], 0.059);
    a.block(gold, [0, 1.482, 0.061], [3.827, 0.637, 0.035], 0.017);
    a.block(claret, [0, 1.481, 0.083], [3.734, 0.54, 0.025], 0.012);
    a.print(plaster, 'SNOOZLE', 0, 1.486, 0.099, 0.372);
    for (let j of sides) medal(a, [1.536 * j, 1.482, 0.097], 0.219, gold, 0.09);
    f.put(a.g, [s * 1.512, 0, 0.394], s * PI * 0.5);
  }
  // Rear bench, starter cabinet, bolted horns and gilt stars on stems.
  f.block(teal, [0, 1.547, -end + 1.13], [2.914, 0.871, 1.714], 0.123);
  f.block(plaster, [0, 2.035, -end + 1.134], [2.871, 0.163, 1.663], 0.08);
  for (let j = -1; j <= 1; j++) {
    const h = 2.517 + (j ? 0 : 0.527);
    f.block(ash, [j * 0.866, (h + 2.08) * 0.5, -end + 1.073], [0.08, h - 2.08, 0.091]);
    const a = new Construction(f.near, {});
    medal(a, [0, 0, 0.032], j ? 0.396 : 0.591, gold, j * 0.319);
    medal(a, [0, 0, 0.156], j ? 0.283 : 0.391, teal, j * 0.319);
    f.put(a.g, [j * 0.866, h, -end + 1.073], PI);
  }
  f.block(brushed, [0, 1.524, -end + 0.178], [1.293, 0.726, 0.296], 0.065);
  f.block(blackIron, [0, 1.535, -end + 0.034], [1.134, 0.578, 0.043], 0.017);
  f.print(plaster, 'POWER', 0, 1.714, -end + 0.01, 0.081, false, -1);
  for (let j = -2; j <= 2; j++)
    f.lathe(
      j ? gold : claret,
      [0.18 * j, 1.472, -end + 0.015],
      2,
      [
        [-0.014, 0.06],
        [0.033, 0.059],
      ],
      n,
    );
}
export const floatArt = ornament('procession', 3.6, 4.11, 12, 28, (f) => procession(f, 12));

function electrics(f: Construction, end: number) {
  if (!f.near) return;
  for (let i = 0; i < 16; i++) {
    const x = (i - 7.5) * 0.196;
    f.block(
      timber(tint(0x967f5b, 0.81 + 0.17 * sin(i * 13))),
      [x, 1.116, 0],
      [0.192, 0.018, 2 * end - 0.19],
      0.006,
    );
  }
  for (const s of sides) {
    const x = 1.482 * s;
    for (const z of [-3.747, 2.573]) {
      const w = z < 0 ? 1.21 : 1.58;
      staple(f, [x, 1.107, z], [x, 1.107, z + w], [0, 0.814, 0], brushed, 0.03);
      f.block(ash, [x, 1.103, z], [0.172, 0.101, 0.182], 0.03);
      f.block(ash, [x, 1.103, z + w], [0.172, 0.101, 0.182], 0.03);
      f.block(claret, [x, 1.579, z + w * 0.5], [0.04, 0.052, w], 0.017);
      for (let j = 1; j < 8; j++)
        f.block(ash, [x, 1.53, z + (j * w) / 8], [0.027, 0.793, 0.034], 0.009);
    }
    f.block(teal, [x, 1.137, -0.613], [0.19, 0.083, 7.42], 0.032);
    for (let j = 0; j < 5; j++) {
      f.block(ash, [x * 0.931, 1.481, 1.966 - j * 0.814], [0.072, 0.727, 0.091], 0.019);
      f.block(blackIron, [x * 0.872, 1.163, 1.966 - j * 0.814], [0.21, 0.084, 0.127], 0.019);
    }
    f.tube(
      blackIron,
      [
        [1.32 * s, 1.583, -end + 0.79],
        [1.415 * s, 1.536, -end + 1.854],
        [1.29 * s, 1.172, -end + 2.17],
        [1.281 * s, 1.154, -2.197],
        [1.29 * s, 1.154, 1.234],
        [1.341 * s, 1.158, 2.425],
        [1.15 * s, 1.236, 3.596],
        [0.98 * s, 1.521, 3.936],
      ],
      0.028,
      7,
    );
    for (let j = 0; j < 2; j++) {
      const z = -end + 0.66 + j * 0.81;
      f.block(ash, [s * 1.469, 1.589, z], [0.089, 0.584, 0.689], 0.022);
      for (let i = 0; i < 8; i++)
        f.block(blackIron, [s * 1.52, 1.425 + 0.051 * i, z], [0.047, 0.033, 0.556], 0.011);
    }
    staple(f, [s * 1.311, 1.278, 2.677], [s * 1.311, 1.28, 3.047], [0, 0.244, 0], gold, 0.025);
  }
  f.block(teal, [0, 1.31, 2.81], [2.642, 0.414, 0.72], 0.055);
  f.block(scaleRust, [0, 1.549, 2.807], [2.648, 0.116, 0.761], 0.053);
  f.block(pitch, [0, 1.836, end - 2.003], [0.939, 1.408, 0.076], 0.035);
  f.block(teal, [0, 1.839, end - 2.059], [0.811, 1.318, 0.059], 0.028);
  f.block(glass(0x263736), [0, 2.119, end - 2.106], [0.674, 0.601, 0.064], 0.021);
  staple(f, [0.14, 1.696, end - 2.078], [0.34, 1.696, end - 2.078], [0, 0, -0.075], brushed, 0.016);
}
