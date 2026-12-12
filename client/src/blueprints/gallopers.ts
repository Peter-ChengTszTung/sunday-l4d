// Snoozeland's carved gallopers. The drive has opposing cranks. Each
// bank of five horses is a single mesh on one translating yoke.
import { type Paint, M, tau, type V } from '../realism/forge';
import { Supply, iron, brass, rub, sides, graphite } from '../realism/supply';
import { letter } from '../realism/lettering';
import {
  type Construction,
  type Placement,
  ornament,
  furnish,
  timber,
  glass,
  glow,
} from './surfaces';
import { industrial, ash, blackIron } from './bogie';

const { sin, cos, PI } = Math;
const straw = industrial(0xd2ad63),
  cream = industrial(0xdacfad),
  red = industrial(0x9d4333),
  cypress = industrial(0x27675e),
  wine = industrial(0x562827);
const trim = timber(0x6f3826),
  warm = glow(0xffdb7c),
  lamps: Paint = [0xffe19f, M.lit];
const hide: Paint = [0x462b23, M.hide];
const forelock = timber(0x493020);

export function steed(variant: number) {
  const f = new Supply(true);
  const still = !!(variant % 2),
    coat = industrial([0xd5c7a6, 0x95503b, 0x58958b, 0x6a5243, 0xcd985c][variant % 5]),
    mane = variant % 3 ? forelock : straw;
  const blanket = variant % 3 === 1 ? cypress : red;
  // Barrel, flank and rump. The neck grows out of a strong chest up
  // into a poll, with a concave throat latch under the cheek.
  f.loft(
    coat,
    [
      [-0.196, 0.078, 0.361, 0, -0.041],
      [-0.141, 0.176, 0.548, 0, -0.035],
      [-0.022, 0.238, 0.627, 0, -0.031],
      [0.132, 0.234, 0.653, 0, -0.044],
      [0.225, 0.186, 0.593, 0, -0.042],
      [0.281, 0.088, 0.534, 0, -0.044],
    ],
    16,
    true,
    ([x, y, z]) => [x * (1 + 0.09 * Math.cos(12 * z)), y + 0.047 * Math.cos(z * 8 - PI), z],
  );
  f.loft(
    coat,
    [
      [0.008, 0.14, 0.213, 0, 0.369],
      [0.188, 0.204, 0.264, 0, 0.391],
      [0.332, 0.154, 0.258, 0, 0.426],
      [0.483, 0.128, 0.194, 0, 0.51],
      [0.646, 0.119, 0.173, 0, 0.583],
      [0.764, 0.095, 0.136, 0, 0.661],
      [0.832, 0.071, 0.096, 0, 0.718],
    ],
    14,
  );
  f.loft(
    coat,
    [
      [0.336, 0.051, 0.068, 0, 1.041],
      [0.369, 0.093, 0.083, 0, 1.038],
      [0.441, 0.106, 0.102, 0, 1.012],
      [0.49, 0.084, 0.101, 0, 0.972],
      [0.576, 0.098, 0.118, 0, 0.886],
      [0.626, 0.127, 0.166, 0, 0.814],
      [0.749, 0.121, 0.145, 0, 0.776],
      [0.816, 0.089, 0.101, 0, 0.737],
      [0.844, 0.048, 0.067, 0, 0.722],
    ],
    14,
  );
  // Dock and cut strands.
  for (let i = -1; i <= 1; i++) {
    const dx = i * 0.046;
    f.tube(
      mane,
      [
        [0, 0.226, -0.518],
        [dx, 0.183, -0.722],
        [dx * 1.6, 0.024, -0.849],
        [dx * 1.9, -0.131, -0.974],
        [dx * 1.8, -0.169 - i * 0.037, -1.1],
        [dx * 1.3, -0.227 - i * 0.061, -1.162],
      ],
      [0.047, 0.083, 0.071, 0.063, 0.04, 0.011],
      7,
    );
  }
  // Swept ridges in the mane and forelock.
  f.tube(
    mane,
    [
      [0, 0.21, 0.144],
      [0, 0.37, 0.157],
      [0, 0.64, 0.334],
      [0, 0.799, 0.53],
      [0, 0.846, 0.694],
      [0, 0.817, 0.811],
      [0, 0.721, 0.942],
    ],
    [0.069, 0.083, 0.098, 0.085, 0.069, 0.061, 0.015],
    9,
  );
  for (const s of sides) {
    for (let k = 0; k < 5; k++) {
      const y = 0.348 + 0.105 * k,
        z = 0.139 + 0.083 * k;
      f.tube(
        mane,
        [
          [s * 0.012, y, z + 0.107],
          [s * 0.098, y + 0.028, z + 0.052],
          [s * 0.137, y - 0.028, z],
          [s * 0.106, y - 0.109, z - 0.065],
        ],
        [0.034, 0.057, 0.051, 0.008],
        6,
      );
    }
    f.tube(
      coat,
      [
        [s * 0.052, 0.753, 0.693],
        [s * 0.091, 0.861, 0.658],
        [s * 0.112, 0.959, 0.642],
      ],
      [0.043, 0.048, 0.006],
      7,
    );
    f.oval(rub, [s * 0.112, 0.715, 0.851], [0.021, 0.031, 0.031], 8, 5);
    f.pin(brass, s * 0.131, 0.716, 0.859, 0.008, 0);
    f.oval(blackIron, [s * 0.09, 0.439, 1.053], [0.017, 0.024, 0.027], 7, 4);
    f.tube(
      hide,
      [
        [s * 0.072, 0.398, 1.089],
        [s * 0.097, 0.389, 1.024],
        [s * 0.08, 0.413, 0.948],
      ],
      0.008,
      6,
    );
    f.tube(
      blackIron,
      [
        [s * 0.082, 0.845, 0.689],
        [s * 0.132, 0.676, 0.78],
        [s * 0.117, 0.503, 0.95],
        [s * 0.108, 0.449, 1.104],
      ],
      0.022,
      7,
    );
    f.pin(brass, s * 0.133, 0.493, 0.957, 0.036, 0);
    f.tube(
      hide,
      [
        [s * 0.129, 0.494, 0.942],
        [s * 0.192, 0.284, 0.552],
        [s * 0.211, 0.256, 0.362],
        [s * 0.162, 0.364, 0.18],
      ],
      0.013,
      6,
    );

    // Stifle and hock on the trailing leg. The other bends forward
    // over a flexed fetlock. Dark ferrules protect the wooden toes.
    const high = s > 0 !== still,
      x = 0.124 * s;
    const hind: V = high ? [x, -0.487, -0.909] : [x, -0.661, -0.456];
    const front: V = high ? [x, -0.321, 0.787] : [x, -0.538, 0.384];
    f.tube(
      coat,
      [
        [x * 0.69, 0.187, -0.432],
        [x, 0.054, -0.52],
        [x, -0.11, -0.47],
        [x, -0.247, high ? -0.668 : -0.481],
        [x, -0.363, high ? -0.786 : -0.596],
        hind,
      ],
      [0.111, 0.152, 0.127, 0.081, 0.055, 0.037],
      10,
    );
    f.tube(
      coat,
      [
        [x * 0.62, 0.171, 0.382],
        [x, 0.045, 0.459],
        [x, -0.126, 0.394],
        [x, -0.228, 0.491],
        [x, -0.32, high ? 0.571 : 0.586],
        front,
      ],
      [0.127, 0.126, 0.092, 0.066, 0.052, 0.036],
      10,
    );
    for (const a of [hind, front]) {
      const [x, y, z] = a;
      f.lathe(
        iron,
        [x, y, z],
        1,
        [
          [-0.023, 0.052],
          [0.022, 0.052],
        ],
        8,
      );
      f.loft(
        blackIron,
        [
          [y - 0.119, 0.068, 0.097, x, z + 0.034, 0.653],
          [y - 0.084, 0.067, 0.089, x, z + 0.031, 0.662],
          [y - 0.015, 0.046, 0.054, x, z],
        ],
        9,
      );
    }
  }
  // Sewn edge of the saddle cloth and leather cantle.
  f.loft(
    blanket,
    [
      [-0.058, 0.268, 0.27, 0, -0.024, 0.56],
      [0.113, 0.269, 0.26, 0, -0.024, 0.56],
      [0.238, 0.212, 0.257, 0, -0.024, 0.625],
      [0.293, 0.142, 0.246, 0, -0.013, 0.624],
    ],
    14,
  );
  f.loft(
    straw,
    [
      [-0.06, 0.271, 0.273, 0, -0.024, 0.56],
      [-0.031, 0.271, 0.273, 0, -0.024, 0.56],
    ],
    14,
    false,
  );
  f.loft(
    hide,
    [
      [0.232, 0.222, 0.226, 0, -0.015],
      [0.271, 0.236, 0.245, 0, -0.015],
      [0.328, 0.196, 0.24, 0, -0.021],
    ],
    14,
    true,
    ([x, y, z]) => [x, y + z * z * 1.08, z],
  );
  for (const s of sides) {
    const x = 0.278 * s;
    f.tube(
      hide,
      [
        [s * 0.128, 0.311, 0],
        [x, 0.142, 0],
        [x, -0.161, 0.011],
      ],
      0.026,
      7,
    );
    f.pin(brass, s * 0.303, 0.127, 0, 0.049, 0);
    f.tube(
      brass,
      [
        [x, -0.153, 0.01],
        [x, -0.214, -0.089],
        [x, -0.264, -0.083],
        [x, -0.264, 0.092],
        [x, -0.214, 0.097],
        [x, -0.153, 0.01],
      ],
      0.015,
      6,
    );
  }
  return f.orient().g;
}
const R = 4.217;
const p = (angle: number, h: number, r: number): V => [r * sin(angle), h, r * cos(angle)];
export function yoke(side: number) {
  const f = new Supply(true);
  for (let i = side; i < 10; i += 2) {
    const a = (i * tau) / 10;
    f.put(steed(i), p(a, 0, R), a + PI / 2);
    for (const h of [-0.314, 0.47])
      f.lathe(
        brass,
        p(a, h, R),
        1,
        [
          [-0.069, 0.049],
          [0, 0.076],
          [0.022, 0.076],
          [0.099, 0.05],
        ],
        10,
      );
  }
  return f.orient().g;
}
export function spindles() {
  const f = new Supply(true);
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10;
    f.lathe(
      brass,
      p(a, 0, R),
      1,
      [
        [0.373, 0.04],
        [3.483, 0.04],
      ],
      10,
    );
    for (const y of [0.447, 3.284]) {
      const k = y < 1 ? 1 : -1;
      f.lathe(
        ash,
        p(a, y, R),
        1,
        [
          [-0.077, 0.079],
          [0.082, 0.079],
        ],
        10,
      );
      f.lathe(
        industrial(0x9b732b),
        p(a, y + k * 0.104, R),
        1,
        [
          [-0.142, 0.061],
          [0.131, 0.061],
        ],
        9,
      );
    }
    const strand: V[] = [];
    for (let j = 0; j <= 28; j++) {
      const [x, y, z] = p(a, 2.594 + j * 0.022, R);
      strand.push([x + 0.04 * sin(j), y, z + 0.04 * cos(j)]);
    }
    f.tube(straw, strand, 0.009, 4);
    // Each ridge bears two warm festoons.
    for (const r of [2.72, 4.9]) {
      f.tube(trim, [p(a, 3.351, r - 0.281), p(a, 3.351, r + 0.39)], 0.082, 7);
      f.oval(lamps, p(a, 3.277, r), [0.123, 0.064, 0.123], 8, 4);
    }
  }
  return f.orient().g;
}

// Fixed wheelhouse with paired ranks of pipes. The striped canvas is
// pulled taut at each rib, with a small catenary sag in between.
function pavilion(f: Construction) {
  const near = f.near,
    n = near ? 84 : 40,
    c: V = [0, 0, 0];
  f.lathe(
    ash,
    c,
    1,
    [
      [0, 5.588],
      [0.037, 5.693],
      [0.151, 5.703],
      [0.181, 5.642],
      [0.184, 5.36],
    ],
    n,
  );
  f.lathe(
    cypress,
    c,
    1,
    [
      [0.161, 5.409],
      [0.237, 5.414],
      [0.355, 5.391],
      [0.389, 5.283],
    ],
    n,
  );
  f.lathe(
    straw,
    c,
    1,
    [
      [0.279, 5.424],
      [0.31, 5.427],
    ],
    n,
    false,
  );
  const floor = timber(0x865635);
  f.lathe(
    floor,
    c,
    1,
    [
      [0.356, 5.371],
      [0.386, 5.404],
      [0.412, 5.322],
    ],
    n,
  );
  f.lathe(
    trim,
    c,
    1,
    [
      [0.396, 1.63],
      [0.464, 1.74],
      [0.754, 1.746],
      [0.849, 1.608],
      [0.931, 1.552],
      [3.217, 1.552],
      [3.274, 1.721],
      [3.436, 1.757],
    ],
    32,
  );
  f.lathe(
    straw,
    c,
    1,
    [
      [0.745, 1.764],
      [0.796, 1.709],
    ],
    n,
    false,
  );
  f.lathe(
    red,
    c,
    1,
    [
      [0.915, 1.597],
      [1.067, 1.61],
    ],
    32,
    false,
  );
  f.lathe(
    cream,
    c,
    1,
    [
      [3.104, 1.601],
      [3.206, 1.691],
    ],
    32,
    false,
  );
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16;
    if (near) {
      f.lathe(
        straw,
        p(a, 0, 1.547),
        1,
        [
          [0.86, 0.088],
          [1.039, 0.076],
          [1.087, 0.05],
          [2.981, 0.05],
          [3.055, 0.081],
          [3.298, 0.088],
        ],
        8,
      );
      for (const r of [0.912, 1.944, 2.646, 4.596]) {
        f.tube(ash, [p(a, 0.415, r), p(a, 0.415, r + 0.701)], 0.003, 4);
      }
    }
    const b = a + PI / 16;
    if (!near)
      f.lathe(
        straw,
        p(b, 0, 1.543),
        1,
        [
          [1.134, 0.286],
          [2.919, 0.286],
        ],
        6,
      );
    if (!near) continue;
    const panel = new Supply(true);
    panel.block(graphite, [0, 2.007, 0], [0.517, 1.884, 0.16], 0.065);
    const organ = i % 4 !== 1;
    if (organ) {
      for (let j = -3; j <= 3; j++) {
        const h = 2.149 + 0.228 * Math.abs(j) + 0.076 * cos(i);
        panel.lathe(
          j % 2 ? iron : brass,
          [j * 0.068, 0, 0.091],
          1,
          [
            [1.092, 0.011],
            [1.26, 0.031],
            [h - 0.06, 0.03],
            [h, 0.034],
          ],
          8,
        );
        panel.block(rub, [j * 0.068, 1.334, 0.121], [0.041, 0.029, 0.008]);
      }
    } else panel.block(glass(0x537371), [0, 2.005, 0.092], [0.487, 1.83, 0.024]);
    for (const y of [1.072, 2.941]) panel.block(straw, [0, y, 0.035], [0.526, 0.068, 0.254], 0.013);
    f.put(panel.g, p(b, 0, 1.758), b);
  }
  const valance = 5.562;
  f.lathe(
    trim,
    c,
    1,
    [
      [3.362, 5.245],
      [3.402, valance],
      [3.576, valance],
      [3.644, 5.514],
    ],
    n,
  );
  f.lathe(
    cream,
    c,
    1,
    [
      [3.328, valance + 0.022],
      [3.388, valance + 0.051],
      [3.417, valance + 0.029],
    ],
    n,
    false,
  );
  const count = 20,
    div = near ? 8 : 3;
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count,
      field = (u: number, v: number) => {
        const theta = a + (tau * u) / count;
        const sweep = sin(u * PI);
        const height = 3.613 + 0.793 * v + 0.628 * v * v - 0.112 * sweep * sin(v * PI);
        return p(theta, height, 5.593 - 5.432 * v);
      };
    f.surface(i % 2 ? cream : red, div, near ? 7 : 4, field);
    // Undulating valance and the turned trim along its lower edge.
    const edge = (u: number) => 3.089 + 0.238 * (2 * u - 1) ** 2;
    const hem = (u: number, v: number) =>
      p(a + (tau * u) / count, edge(u) + (3.617 - edge(u)) * v, 5.587 + 0.019 * sin(v * PI));
    f.surface(i % 2 ? wine : cypress, div, 2, hem);
    const side = (k: number) => p(a + (tau * k) / count, edge(k), 5.598);
    const scallop = Array.from({ length: div + 1 }, (_, j) => side(j / div));
    f.tube(straw, scallop, 0.038, near ? 7 : 4);
    f.lathe(
      wine,
      p(a, 0, 5.534),
      1,
      [
        [3.169, 0.038],
        [3.24, 0.11],
        [3.367, 0.056],
      ],
      near ? 9 : 5,
    );
    if (!near) continue;
    f.tube(
      cream,
      Array.from({ length: 11 }, (_, j) => field(0, j / 10)),
      0.023,
      6,
    );
    f.tube(
      straw,
      Array.from({ length: 9 }, (_, j) => p(a + (tau * j) / (8 * count), 3.593, 5.622)),
      0.046,
      7,
    );
    for (let j = 0; j < 8; j++) {
      const u = (j + 0.5) / 8;
      f.oval(
        j % 2 ? warm : lamps,
        p(a + (tau * u) / count, edge(u) + 0.089, 5.613),
        [0.041, 0.041, 0.041],
        6,
        4,
      );
    }
    const panel = new Supply(true);
    const angle = a + PI / count;
    if (i % 4 === 1) {
      panel.block(trim, [0, 0, 0], [1.113, 0.255, 0.088], 0.031);
      letter(panel, cream, 'SNOOZELAND', [0, 0, 0.048], [1, 0, 0], [0, 1, 0], 0.097);
    } else {
      for (const t of sides) {
        panel.tube(
          straw,
          [
            [0, -0.048, 0],
            [t * 0.161, 0.013, 0],
            [t * 0.319, 0.081, 0],
            [t * 0.48, 0.034, 0],
            [t * 0.524, -0.013, 0],
          ],
          0.027,
          6,
        );
        panel.oval(cream, [0.225 * t, 0.012, 0], [0.116, 0.036, 0.058], 8, 4);
      }
      panel.oval(brass, [0, 0, 0], [0.131, 0.15, 0.048], 10, 5);
      panel.oval(i % 2 ? red : cypress, [0, 0.008, 0.031], [0.106, 0.121, 0.048], 10, 4);
    }
    f.put(panel.g, p(angle, 3.411, 5.629), angle);
  }
  f.lathe(
    brass,
    c,
    1,
    [
      [4.916, 0.403],
      [5.021, 0.479],
      [5.082, 0.316],
      [5.107, 0.141],
      [5.235, 0.097],
      [5.44, 0.046],
    ],
    near ? 24 : 10,
  );
  f.oval(straw, [0, 5.376, 0], [0.14, 0.154, 0.14], near ? 14 : 7, near ? 7 : 4);
  f.orient();
}
export const calliope = ornament('fair-organ', 11.54, 5.546, 11.54, 36, pavilion);
export function carnival(p: Placement) {
  if (p.p.look !== 'carousel') return false;
  furnish(p, calliope, 0xffffff);
  return true;
}
