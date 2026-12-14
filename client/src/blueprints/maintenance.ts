import { ornament, settle, Construction, coated, glass, alloy, porcelain } from './surfaces';
import { brushed } from './joinery';
import { spow, type Point, type V } from '../realism/forge';
import { ink, iron, graphite, rub, paper, chalk, plastic, sides } from '../realism/supply';
import { machined, oxide } from '../realism/workshop';

const { sin, cos, PI } = Math;

// Low service fittings. Every short horizontal run is bookended by a
// curved return and a bolted collar seated on the wall, even when stopped
// short by a doorway, wall sign or change of building material.
const oxidised = oxide(0x6c6554),
  pr = machined(0x756b57),
  fibre = plastic(0xe0ddd0);
function pipe(f: Construction, left: boolean, right: boolean) {
  const n = f.near ? 20 : 8,
    y = 0.093,
    z = 0.158;
  const surface = coated(0.9);
  const lead = left ? -1 : -0.714,
    tail = right ? 1 : 0.714;
  f.lathe(
    surface,
    [0, y, z],
    0,
    [
      [lead, 0.049],
      [tail, 0.049],
    ],
    n,
    false,
  );
  for (const s of sides) {
    const through = s < 0 ? left : right;
    if (!through) {
      const x = s * 0.817;
      f.lathe(
        oxidised,
        [x, y, 0],
        2,
        [
          [0, 0.093],
          [0.023, 0.093],
          [0.036, 0.081],
          [0.043, 0.067],
          [0.065, 0.063],
        ],
        n,
      );
      const m = f.near ? 8 : 4;
      const pts: V[] = Array.from({ length: m + 1 }, (_, i) => [
        s * (0.714 + 0.103 * cos((i * PI * 0.5) / m)),
        y,
        0.055 + 0.103 * sin((i * PI * 0.5) / m),
      ]);
      f.tube(surface, pts, 0.049, n, false);
      f.lathe(
        coated(0.726),
        [s * 0.714, y, z],
        0,
        [
          [-0.026, 0.052],
          [-0.019, 0.055],
          [0.019, 0.055],
          [0.026, 0.052],
        ],
        n,
        false,
      );
      if (f.near)
        for (let i = 0; i < 6; i++) {
          const a = (PI / 3) * i;
          f.pin(pr, x + 0.073 * cos(a), y + 0.073 * sin(a), 0.039, 0.009);
        }
    }
    const x = s * 0.586;
    f.block(graphite, [x, y, 0.027], [0.119, 0.186, 0.054], 0.014);
    f.block(pr, [x, y, 0.091], [0.079, 0.066, 0.099], 0.006);
    f.lathe(
      oxidised,
      [x, y, z],
      0,
      [
        [-0.059, 0.057],
        [-0.05, 0.063],
        [-0.033, 0.063],
        [-0.029, 0.059],
        [0.042, 0.059],
        [0.049, 0.063],
        [0.061, 0.063],
      ],
      n,
    );
    if (f.near) {
      for (const sign of sides) {
        f.pin(iron, x, y + sign * 0.063, 0.054, 0.013);
        const y1 = y + sign * 0.069;
        f.block(pr, [x, y1, z], [0.048, 0.017, 0.067], 0.003);
        f.lathe(
          graphite,
          [x, y1, z],
          2,
          [
            [0.019, 0.012],
            [0.044, 0.012],
          ],
          6,
        );
      }
    }
  }
  if (!left || !right)
    for (const x of [-0.173, 0.156])
      f.lathe(
        chalk,
        [x, y, z],
        0,
        [
          [-0.019, 0.0497],
          [0.019, 0.0497],
        ],
        n,
        false,
      );
  else if (f.near) {
    for (const x of [-0.041, 0.041])
      f.lathe(
        pr,
        [x, y, z],
        0,
        [
          [-0.031, 0.065],
          [-0.02, 0.081],
          [0.014, 0.081],
          [0.028, 0.054],
        ],
        n,
      );
    for (let j = 0; j < 9; j++) {
      const angle = (j * PI * 2) / 9;
      f.lathe(
        graphite,
        [0, y + 0.07 * sin(angle), z + 0.07 * cos(angle)],
        0,
        [
          [-0.092, 0.009],
          [0.085, 0.009],
        ],
        6,
      );
    }
  }
}
export const plumbing = [0, 1, 2, 3].map((key) =>
  ornament('utility-return-' + key, 2, 0.186, 0.245, 10, (f) => pipe(f, !!(key & 1), !!(key & 2))),
);
function drainpipe(f: Construction) {
  const c = coated(),
    n = f.near ? 20 : 7;
  f.lathe(
    c,
    [0, 0, 0.126],
    1,
    [
      [0, 0.078],
      [0.035, 0.078],
      [0.042, 0.053],
      [0.191, 0.053],
      [0.202, 0.045],
      [2.343, 0.045],
    ],
    n,
  );
  const k = f.near ? 8 : 3;
  f.tube(
    c,
    Array.from(
      { length: k + 1 },
      (_, i) =>
        [0, 2.343 + 0.105 * sin((i * PI * 0.5) / k), 0.021 + 0.105 * cos((i * PI * 0.5) / k)] as V,
    ),
    0.045,
    n,
    false,
  );
  f.lathe(
    graphite,
    [0, 2.448, 0],
    2,
    [
      [0, 0.091],
      [0.028, 0.091],
      [0.037, 0.078],
      [0.041, 0.058],
    ],
    n,
  );
  // Cast junction, rebated lid and four recessed screws around the conduit.
  f.block(oxidised, [0, 1.298, 0.089], [0.215, 0.238, 0.178], 0.012);
  f.block(c, [0, 1.298, 0.187], [0.212, 0.227, 0.023], 0.005);
  if (f.near)
    for (const x of [-0.083, 0.083]) for (const y of [1.212, 1.384]) f.pin(pr, x, y, 0.199, 0.009);
  for (const y of [0.296, 1.084, 1.802, 2.318]) {
    f.block(oxidised, [0, y, 0.026], [0.221, 0.057, 0.052], 0.007);
    f.block(iron, [0, y, 0.06], [0.057, 0.049, 0.095], 0.006);
    f.lathe(
      oxidised,
      [0, y, 0.126],
      1,
      [
        [-0.037, 0.058],
        [-0.031, 0.061],
        [0.032, 0.061],
        [0.037, 0.058],
      ],
      n,
    );
    if (f.near) for (const x of [-0.086, 0.086]) f.pin(pr, x, y, 0.054, 0.011);
  }
}
function grille(f: Construction) {
  const w = 0.733,
    h = 0.391;
  f.block(graphite, [0, h * 0.5, 0.015], [w - 0.073, h - 0.062, 0.03], 0.013);
  const frame = coated(),
    n = f.near ? 11 : 6;
  for (const s of sides) {
    f.block(frame, [s * (w * 0.5 - 0.022), h * 0.5, 0.028], [0.044, h, 0.056], 0.006);
    f.block(frame, [0, h * 0.5 + s * (h * 0.5 - 0.022), 0.026], [w - 0.083, 0.044, 0.052], 0.006);
    if (f.near)
      for (const t of [-1, 0, 1])
        f.pin(iron, s * (w * 0.5 - 0.023), h * 0.5 + t * 0.166, 0.058, 0.007);
  }
  f.block(iron, [0, h * 0.5, 0.037], [0.017, h - 0.077, 0.014], 0.002);
  const b = new Construction(f.near, {});
  b.block(coated(0.83), [0, 0, 0], [w - 0.085, 0.005, 0.343 / n], f.near ? 0.0012 : 0);
  for (let j = 0; j < n; j++) f.put(b.g, [0, 0.044 + ((j + 0.5) * 0.302) / n, 0.059], 0, 0.597);
}
const crimson = alloy(0x992922),
  saffron = plastic(0xaf8735);
export function gel(f: Construction) {
  const ivory = porcelain(0xc2beb2),
    mask = graphite;
  f.block(mask, [0, 0.21, 0.029], [0.218, 0.383, 0.058], 0.024);
  f.loft(
    ivory,
    [
      [0.072, 0.06, 0.049, 0, 0.089, 0.54],
      [0.106, 0.106, 0.077, 0, 0.085, 0.48],
      [0.362, 0.111, 0.081, 0, 0.084, 0.44],
      [0.414, 0.077, 0.061, 0, 0.073, 0.67],
    ],
    f.n,
  );
  f.block(graphite, [0, 0.218, 0.157], [0.068, 0.207, 0.024], 0.011);
  f.block(glass(0x31685d), [0, 0.223, 0.17], [0.053, 0.172, 0.018], 0.009);
  f.block(alloy(0x25594b), [0, 0.178, 0.177], [0.047, 0.082, 0.006], 0.003);
  f.block(fibre, [0, 0.068, 0.134], [0.108, 0.05, 0.099], 0.022);
  f.block(ink, [0, 0.03, 0.135], [0.049, 0.031, 0.048], 0.008);
  f.block(fibre, [0, 0.018, 0.185], [0.148, 0.036, 0.163], 0.016);
  if (f.near) {
    f.print(ink, 'GEL', 0, 0.351, 0.168, 0.022);
    f.pin(rub, 0.064, 0.104, 0.163, 0.0044);
    for (let i = 0; i < 6; i++)
      f.block(chalk, [0.018, 0.276 - 0.023 * i, 0.179], [0.012, 0.002, 0.002]);
  }
}
export function emergencyBottle(f: Construction, p: Point, red = crimson) {
  const a = new Construction(f.near, {}),
    n = f.near ? 26 : 10;
  a.lathe(
    rub,
    [0, 0, 0],
    1,
    [
      [0, 0.084],
      [0.024, 0.088],
      [0.048, 0.085],
    ],
    n,
  );
  a.lathe(
    red,
    [0, 0, 0],
    1,
    [
      [0.016, 0.071],
      [0.023, 0.087],
      [0.039, 0.09],
      [0.45, 0.09],
      [0.483, 0.082],
      [0.506, 0.067],
      [0.519, 0.039],
      [0.533, 0.03],
    ],
    n,
  );
  a.lathe(
    pr,
    [0, 0.531, 0],
    1,
    [
      [-0.008, 0.033],
      [0.006, 0.038],
      [0.029, 0.038],
      [0.041, 0.024],
    ],
    n,
  );
  a.block(pr, [0, 0.573, 0], [0.066, 0.059, 0.049], 0.013);
  a.block(red, [-0.058, 0.604, 0], [0.195, 0.021, 0.053], 0.01);
  const b = new Construction(a.near, {});
  b.block(rub, [0, 0, 0], [0.169, 0.017, 0.039], 0.007);
  a.put(b.g, [-0.056, 0.559, 0], 0, 0, 0.216);
  a.block(rub, [0.064, 0.578, 0], [0.071, 0.039, 0.044], 0.009);
  a.tube(
    graphite,
    [
      [0.082, 0.575, 0],
      [0.12, 0.564, 0],
      [0.139, 0.537, 0],
      [0.137, 0.479, 0.026],
      [0.12, 0.319, 0.054],
      [0.126, 0.224, 0.02],
    ],
    0.013,
    n - 2,
  );
  a.lathe(
    rub,
    [0.126, 0.201, 0.02],
    1,
    [
      [-0.062, 0.026],
      [-0.014, 0.022],
      [0.041, 0.016],
    ],
    n,
  );
  a.surface(paper(0xd0c8ad), a.near ? 13 : 5, 1, (u, v) => {
    const b = (u - 0.5) * 2.48;
    return [0.091 * sin(b), 0.159 + v * 0.223, 0.091 * cos(b)];
  });
  if (f.near) {
    a.dial(0.013, 0.547, 0.043, 0.024, 0.23, true);
    for (let j = 0; j < 8; j++) {
      const r = 0.12 + 0.148 * sin(j * 3.36);
      a.surface(j === 0 ? crimson : ink, 9, 1, (u, v) => {
        const b = (u - 0.5) * (j === 0 ? 1.78 : 1.45 + r);
        return [0.092 * sin(b), 0.352 - 0.022 * j + v * (j === 0 ? 0.019 : 0.006), 0.092 * cos(b)];
      });
    }
    a.block(ink, [0, 0.439, 0.093], [0.114, 0.036, 0.014], 0.004);
    a.print(chalk, '06', 0, 0.439, 0.102, 0.021);
  }
  f.put(a.g, p);
}
function extinguisher(f: Construction, box: boolean) {
  const h = box ? 0.827 : 0.733;
  f.block(
    box ? porcelain(0xc7b9a4) : iron,
    [0, h / 2, 0.009],
    [box ? 0.474 : 0.182, h, 0.018],
    0.008,
  );
  if (box)
    for (const s of sides) {
      f.block(crimson, [s * 0.226, h / 2, 0.132], [0.027, h, 0.264], 0.008);
      f.block(crimson, [0, h / 2 + s * 0.397, 0.129], [0.428, 0.031, 0.258], 0.004);
      f.block(crimson, [0, h / 2 + s * 0.373, 0.243], [0.437, 0.063, 0.034], 0.004);
      if (f.near)
        f.block(brushed, [-0.226, h * 0.5 + s * 0.277, 0.268], [0.021, 0.075, 0.022], 0.008);
    }
  else {
    for (const y of [0.142, 0.416]) {
      f.block(oxidised, [0, y, 0.037], [0.221, 0.034, 0.036], 0.009);
      f.lathe(
        oxidised,
        [0, y, 0.127],
        1,
        [
          [-0.018, 0.094],
          [0.018, 0.094],
        ],
        f.n,
        false,
      );
    }
  }
  f.block(iron, [0, 0.036, box ? 0.109 : 0.089], [0.164, 0.017, 0.174], 0.006);
  emergencyBottle(f, [box ? -0.026 : 0, 0.045, box ? 0.129 : 0.127]);
  if (box) {
    f.block(iron, [0.187, h * 0.5, 0.24], [0.055, h - 0.067, 0.033], 0.006);
    f.block(pr, [0.189, h * 0.5, 0.272], [0.016, 0.144, 0.049], 0.005);
    f.print(chalk, 'FIRE', 0, 0.783, 0.262, 0.042);
  }
}

function sharps(f: Construction) {
  f.block(oxidised, [0, 0.209, 0.017], [0.286, 0.355, 0.034], 0.01);
  f.loft(
    saffron,
    [
      [0, 0.106, 0.073, 0, 0.137, 0.42],
      [0.019, 0.126, 0.082, 0, 0.137, 0.45],
      [0.36, 0.145, 0.095, 0, 0.137, 0.427],
    ],
    f.near ? 24 : 8,
  );
  f.block(crimson, [0, 0.358, 0.141], [0.309, 0.052, 0.215], 0.017);
  f.block(ink, [0, 0.391, 0.141], [0.181, 0.022, 0.103], 0.011);
  f.block(crimson, [0, 0.41, 0.112], [0.193, 0.028, 0.064], 0.012);
  f.block(paper(0xd5bf79), [0, 0.212, 0.233], [0.159, 0.132, 0.01], 0.003);
  f.print(ink, 'SHARPS', 0, 0.227, 0.24, 0.024);
  for (let j = 0; j < 4; j++) f.block(ink, [0, 0.19 - j * 0.009, 0.239], [0.114, 0.004, 0.002]);
}
export const fittings = [
  ornament('drainpipe', 0.22, 2.54, 0.205, 10, drainpipe),
  ornament('wall-vent', 0.734, 0.391, 0.096, 8, grille),
  ornament('dispensary', 0.222, 0.416, 0.271, 7, gel),
  ornament('recess', 0.481, 0.827, 0.302, 11, (f) => extinguisher(f, true)),
  ornament('fire-bottle', 0.326, 0.733, 0.246, 9, (f) => extinguisher(f, false)),
  ornament('sharps', 0.311, 0.426, 0.256, 8, sharps),
];

function hitch(f: Construction) {
  const h = 1.022;
  f.block(oxidised, [0, h, 0.021], [0.158, 0.177, 0.042], 0.012);
  f.block(ink, [0, h, 0.059], [0.063, 0.064, 0.08], 0.013);
  f.lathe(
    pr,
    [0, h, 0.091],
    2,
    [
      [-0.031, 0.036],
      [0.026, 0.029],
      [0.028, 0.044],
      [0.044, 0.044],
    ],
    f.n,
  );
  for (const s of sides) for (const t of sides) f.pin(pr, s * 0.054, h + t * 0.068, 0.042, 0.009);
  for (let i = 0; i < 13; i++) {
    if (!f.near && i % 2) {
      f.block(oxidised, [0, h + 0.012 - i * 0.081, 0.095], [0.018, 0.114, 0.068], 0.009);
      continue;
    }
    const n = f.near ? 18 : 10,
      angle = i * 1.49;
    const path: V[] = Array.from({ length: n + 1 }, (_, j) => {
      const b = (j * 2 * PI) / n;
      const x = 0.031 * cos(b) + 0.004 * sin(i * 2.77);
      return [
        x * cos(angle),
        h + 0.012 - i * 0.081 + 0.055 * spow(sin(b), 0.727),
        0.095 + x * sin(angle),
      ];
    });
    f.tube(i % 3 ? oxidised : pr, path, 0.009, f.near ? 7 : 4, false);
  }
  settle(f);
}
function junction(f: Construction) {
  f.block(oxidised, [0, 0.357, 0.027], [0.383, 0.448, 0.054], 0.008);
  f.block(coated(0.81), [0, 0.369, 0.085], [0.449, 0.554, 0.141], 0.019);
  f.block(graphite, [0, 0.361, 0.157], [0.42, 0.52, 0.013], 0.005);
  f.block(coated(), [0, 0.361, 0.169], [0.405, 0.511, 0.025], 0.006);
  f.vents(0, 0.178, 0.185, 0.241, 0.064, 6, coated(0.85));
  f.vents(0, 0.55, 0.185, 0.241, 0.056, 5, coated(0.85));
  f.block(paper(0xdabc4a), [-0.019, 0.374, 0.183], [0.143, 0.116, 0.004], 0.002);
  f.face(
    ink,
    [
      [-0.076, 0.333, 0.187],
      [0.037, 0.333, 0.187],
      [-0.019, 0.418, 0.187],
    ],
    [0, 0, 1],
  );
  f.face(
    paper(0xdbc451),
    [
      [-0.063, 0.341, 0.188],
      [0.024, 0.341, 0.188],
      [-0.019, 0.406, 0.188],
    ],
    [0, 0, 1],
  );
  f.contour(
    ink,
    [
      [-0.031, 0.39, 0.189],
      [-0.004, 0.391, 0.189],
      [-0.02, 0.371, 0.189],
      [-0.007, 0.371, 0.189],
      [-0.026, 0.347, 0.189],
      [-0.023, 0.365, 0.189],
      [-0.037, 0.365, 0.189],
    ],
    [0, 0, 1],
  );
  f.block(graphite, [0.147, 0.357, 0.191], [0.047, 0.129, 0.019], 0.009);
  f.lathe(
    pr,
    [0.147, 0.369, 0.191],
    2,
    [
      [0, 0.018],
      [0.033, 0.018],
    ],
    f.n,
  );
  f.block(pr, [0.147, 0.335, 0.216], [0.02, 0.081, 0.023], 0.006);
  for (const y of [0.168, 0.566]) {
    f.lathe(
      pr,
      [-0.211, y, 0.161],
      1,
      [
        [-0.043, 0.014],
        [0.044, 0.014],
      ],
      f.n,
    );
    f.pin(iron, -0.159, y, 0.183, 0.007);
  }
  for (let i = 0; i < 4; i++) {
    const x = -0.134 + 0.086 * i,
      y = 0.708 + 0.057 * i;
    f.lathe(
      pr,
      [x, 0.654, 0.077],
      1,
      [
        [-0.019, 0.027],
        [0.021, 0.027],
      ],
      f.near ? 9 : 6,
    );
    f.tube(
      i === 0 ? oxidised : graphite,
      [
        [x, 0.658, 0.077],
        [x, y, 0.077],
        [x, y + 0.025, 0.069],
        [x, y + 0.04, 0.038],
        [x, y + 0.04, 0.012],
      ],
      0.018,
      f.n,
    );
    f.lathe(
      iron,
      [x, y + 0.04, 0],
      2,
      [
        [0, 0.043],
        [0.017, 0.043],
        [0.025, 0.029],
      ],
      f.n,
    );
  }
  f.lathe(
    pr,
    [-0.064, 0.056, 0.076],
    1,
    [
      [-0.031, 0.043],
      [0.031, 0.043],
      [0.045, 0.05],
    ],
    12,
  );
  f.block(ink, [-0.064, 0.035, 0.042], [0.06, 0.069, 0.084], 0.011);
  settle(f);
}
fittings.push(
  ornament('hitch-chain', 0.166, 1.132, 0.16, 9, hitch),
  ornament('junction-box', 0.461, 0.958, 0.238, 10, junction),
);
