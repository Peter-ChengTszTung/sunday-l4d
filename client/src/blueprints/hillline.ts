import { spec, form, Construction, furnish, glass, lit, glow, type Placement } from './surfaces';
import { nickel, brushed, pitch } from './joinery';
import { M, mixPaint, clamp, add, mix, type Point, type Paint, type V } from '../realism/forge';
import { Supply, iron, graphite, brass, rub, chalk, sides } from '../realism/supply';
import { machined, oxide } from '../realism/workshop';
import { steel } from '../realism/garments';

const { sin, cos, abs, sqrt, round, min, PI } = Math;

import {
  livery as coated,
  industrial,
  railBase,
  rollingFrame,
  blackIron,
  ash,
  railYellow,
} from './bogie';

import { letter } from '../realism/lettering';
import { beam } from './cargo';
import { chevrons } from '../realism/closures';

export const shellCream: Paint = industrial(0xd4c5a1),
  goldLeaf = machined(0xd9ae6f),
  trainRed = 0x9b3233;
const navy = oxide(0x233339),
  shade: Paint = [0x364142, M.window],
  stale = industrial(0xbdaf95);

/** Continuous bent sheet with flat flanks and tangent quarter-rounds. The
 * independent belt heights let the cream dip into the pilot crest. */
function fairing(
  f: Supply,
  half: number,
  back: number,
  nose: number,
  r: number,
  bands: [number, number, Paint, number?][],
  cap: Paint,
) {
  const a = half - r,
    h = (nose - back) * 0.5 - r,
    b = (nose + back) * 0.5;
  const contour: [number, number, number, number][] = [];
  const steps = f.near ? 7 : 3;
  for (let i = 0; i < 4; i++) {
    const x = i < 2 ? a : -a,
      z = b + (i === 0 || i === 3 ? h : -h);
    for (let j = 0; j <= steps; j++) {
      const theta = ((i + j / steps) * PI) / 2;
      contour.push([x, z, sin(theta), cos(theta)]);
    }
    if (i === 3) for (let j = 1; j < 6; j++) contour.push([a * (j / 3 - 1), z, 0, 1]);
  }
  const boundary = (i: number, j: number): V => {
    const [x, z, nx, nz] = contour[i],
      [y, offset, , swoop = 0] = bands[j];
    return [
      x + nx * (r + offset),
      y - (z > b ? swoop * (1 - clamp(abs(x) / a)) ** 1.2 : 0),
      z + nz * (r + offset),
    ];
  };
  for (let j = 0; j < bands.length - 1; j++) {
    f.surface(bands[j][2], contour.length, 1, (u, v, i, k) => boundary(i, j + k), { loop: true });
  }
  for (let k of [0, bands.length - 1])
    for (let i = 0; i < contour.length; i++)
      f.face(
        k ? cap : blackIron,
        [[0, bands[k][0], b], boundary(i, k), boundary((i + 1) % contour.length, k)],
        [0, k ? 1 : -1, 0],
      );
}
/** Enamel sign bolted through an aged gunmetal frame, viewed along +Z. */
export function herald(f: Supply, text: string, p: Point, w: number, h: number, c: Paint = navy) {
  f.block(brass, p, [w, h, 0.036], f.near ? 0.015 : 0);
  f.block(c, add(p, [0, 0, 0.023]), [w - 0.037, h - 0.03, 0.018], f.near ? 0.008 : 0);
  if (!f.near) return;
  for (let s of sides) f.pin(brass, p[0] + s * (w * 0.5 - 0.044), p[1], p[2] + 0.036, 0.011);
  letter(
    f,
    chalk,
    text,
    add(p, [0, 0, 0.034]),
    [1, 0, 0],
    [0, 1, 0],
    min(h * 0.632, (w - 0.141) / (text.length * 0.93)),
    0.16,
  );
}
function emblem(f: Supply, hero: boolean, z: number) {
  const y = 1.544,
    n = f.near ? 30 : 10;
  for (let s of sides) {
    const g = new Supply(f.near);
    for (let i = 0; i < 3; i++) {
      const w = 0.498 - i * 0.099;
      const v = y + 0.059 - i * 0.059;
      g.face(
        goldLeaf,
        [
          [0.091, v - 0.027, z],
          [w + 0.158, v - 0.009, z],
          [w + 0.191, v + 0.027, z],
          [0.093, v + 0.017, z],
        ],
        [0, 0, 1],
      );
    }
    f.place(
      g.g,
      ([x, y, z]) => [s * x, y, z],
      ([x, y, z]) => [s * x, y, z],
      s < 0,
    );
  }
  f.lathe(
    brass,
    [0, y, z],
    2,
    [
      [-0.014, 0.183],
      [0.034, 0.183],
      [0.048, 0.159],
    ],
    n,
  );
  f.lathe(
    navy,
    [0, y, z],
    2,
    [
      [0.046, 0.149],
      [0.055, 0.149],
    ],
    n,
  );
  f.print(chalk, hero ? '9' : 'MBR', 0, y, z + 0.057, hero ? 0.186 : 0.089);
  if (!f.near) return;
  f.lathe(
    goldLeaf,
    [0, y, z],
    2,
    [
      [0.05, 0.133],
      [0.058, 0.133],
      [0.058, 0.127],
      [0.05, 0.127],
    ],
    n,
    false,
    true,
  );
  for (let i = 0; i < 4; i++)
    f.pin(
      iron,
      0.162 * cos(i * PI * 0.5 + 0.75),
      y + 0.162 * sin(i * PI * 0.5 + 0.75),
      z + 0.046,
      0.011,
    );
}
function faceLamp(f: Supply, z: number, on: boolean) {
  const p: V = [0, 2.226, z];
  f.block(navy, p, [0.719, 0.413, 0.153], 0.072);
  f.block(brass, add(p, [0, 0, 0.073]), [0.647, 0.372, 0.094], 0.046);
  for (let s of sides) {
    const m: V = [s * 0.15, 2.226, z + 0.118];
    f.lathe(
      iron,
      m,
      2,
      [
        [-0.03, 0.153],
        [0.053, 0.153],
        [0.077, 0.135],
      ],
      f.n,
    );
    f.lathe(
      on ? glow(0xffe3b3) : glass(0x948e77),
      m,
      2,
      [
        [0.069, 0.118],
        [0.088, 0.114],
        [0.099, 0.077],
      ],
      f.n,
    );
    f.lathe(
      blackIron,
      [0.711 * s, 1.982, z - 0.002],
      2,
      [
        [-0.05, 0.081],
        [0.04, 0.081],
      ],
      f.near ? 15 : 7,
    );
    f.lathe(
      on ? lit(0xf6c086) : glass(0x964934),
      [0.711 * s, 1.982, z + 0.04],
      2,
      [
        [0, 0.064],
        [0.013, 0.06],
      ],
      f.near ? 15 : 7,
    );
    if (f.near)
      for (let j = -2; j <= 2; j++)
        f.block(
          on ? lit(0xffeba1) : nickel,
          [m[0] + j * 0.031, m[1], m[2] + 0.098 - abs(j) * 0.002],
          [0.005, 0.168, 0.008],
        );
  }
}
/** Ladder handles with a short straight foot against the sheet at either end. */
export function staple(f: Supply, p: Point, q: Point, off: Point, c: Paint, r = 0.016) {
  const a = add(p, off),
    b = add(q, off);
  f.tube(
    c,
    [p, mix(p, a, 0.81), mix(a, b, 0.056), mix(a, b, 0.944), mix(q, b, 0.81), q],
    r,
    f.near ? 7 : 4,
  );
}
function endPlating(f: Supply, nose: number, hero: boolean, on: boolean) {
  faceLamp(f, nose, on);
  emblem(f, hero, nose + 0.024);
  f.block(coated(0.838), [0, 1.19, nose + 0.012], [2.884, 0.139, 0.089], 0.038);
  f.block(goldLeaf, [0, 1.25, nose + 0.065], [2.77, 0.018, 0.018]);
  if (f.near) chevrons(f, 0, 0.884, nose + 0.336, 2.411, 0.143, 0.163, railYellow);
  for (let s of sides) {
    const x = 1.029 * s;
    f.block(blackIron, [x, 0.616, nose + 0.219], [0.511, 0.092, 0.322], f.near ? 0.026 : 0);
    f.block(railYellow, [x, 0.616, nose + 0.382], [0.46, 0.032, 0.012]);
    const g = new Supply(f.near);
    g.block(coated(0.87), [0, 1.03, 0], [0.568, 0.118, 0.47], 0.024);
    for (let u of sides) g.block(ash, [0.233 * u, 0.824, 0.024], [0.054, 0.421, 0.21]);
    f.put(g.g, [x, 0, nose + 0.105]);
    f.tube(
      railYellow,
      [
        [s * 1.345, 1.091, nose - 0.092],
        [s * 1.345, 1.734, nose - 0.092],
        [s * 1.312, 1.849, nose - 0.036],
        [s * 1.225, 1.893, nose + 0.211],
        [s * 0.967, 1.893, nose + 0.244],
        [s * 0.894, 1.837, nose + 0.244],
        [s * 0.894, 1.08, nose + 0.244],
      ],
      0.028,
      f.near ? 9 : 5,
    );
    if (f.near) {
      for (let j = 0; j < 4; j++) f.pin(brushed, j * 0.196 * s, 1.161, nose + 0.061, 0.014);
      staple(f, [0.439 * s, 1.646, nose], [0.619 * s, 1.646, nose], [0, 0, 0.054], brass);
      for (let j = 0; j < 5; j++)
        f.block(ash, [x, 0.668, nose + 0.082 + 0.063 * j], [0.414, 0.008, 0.011]);
    }
  }
}

/** Bolted equipment access door with a pressed lip around the louvres. */
export function flank(f: Supply, x: number, w: number, k: number) {
  const c = coated(0.841 + sin(k * 8.11) * 0.056),
    l = w * 0.737;
  const h = 1.479;
  f.block(c, [x, h, -0.006], [w - 0.034, 0.649, 0.068], f.near ? 0.028 : 0);
  f.block(stale, [x, 2.202, -0.004], [w - 0.037, 0.512, 0.063], f.near ? 0.023 : 0);
  f.block(blackIron, [x, 2.224, 0.024], [l, 0.37, 0.036], f.near ? 0.014 : 0);
  const n = f.near ? 6 : 3;
  for (let i = 0; i < n; i++)
    f.block(
      iron,
      [x, 2.054 + ((i + 0.5) * 0.344) / n, 0.052],
      [l - 0.054, 0.097 / n + 0.007, 0.068],
    );
  if (!f.near) return;
  f.block(coated(0.952), [x, h - 0.033, 0.021], [w - 0.138, 0.463, 0.032], 0.014);
  for (let s of sides) {
    f.pin(iron, x + (w * 0.5 - 0.078) * s, 2.412, 0.03, 0.017);
    f.block(iron, [x - w * 0.5 + 0.041, h + s * 0.177, 0.037], [0.073, 0.093, 0.027], 0.009);
    f.lathe(
      graphite,
      [x - w * 0.5 + 0.019, h + s * 0.177, 0.051],
      1,
      [
        [-0.044, 0.014],
        [0.044, 0.014],
      ],
      8,
    );
  }
  f.block(blackIron, [x + w * 0.5 - 0.122, h + 0.045, 0.037], [0.087, 0.167, 0.014]);
  staple(
    f,
    [x + w * 0.5 - 0.124, h - 0.012, 0.044],
    [x + w * 0.5 - 0.124, h + 0.103, 0.044],
    [0, 0, 0.042],
    nickel,
    0.009,
  );
  if (k % 3 === 1) {
    f.block(railYellow, [x - 0.064, 1.634, 0.043], [0.179, 0.082, 0.009]);
    for (let j = 0; j < 3; j++)
      f.block(blackIron, [x - 0.069, 1.612 + j * 0.019, 0.049], [0.136, 0.006, 0.003]);
  }
}
function balcony(f: Supply, x0: number, x1: number, w: number) {
  const n = round((x1 - x0) / 1.517);
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    f.tube(
      railYellow,
      [
        [x, 1.017, w],
        [x, 1.921, w],
      ],
      0.023,
      f.near ? 8 : 4,
    );
    if (f.near) {
      f.block(ash, [x, 1.099, w], [0.086, 0.131, 0.087], 0.011);
      f.pin(iron, x, 1.092, w + 0.047, 0.017);
    }
  }
  f.tube(
    railYellow,
    [
      [x0, 1.899, w],
      [x0 + 0.037, 1.954, w],
      [x0 + 0.107, 1.962, w],
      [x1 - 0.112, 1.962, w],
      [x1 - 0.037, 1.947, w],
      [x1, 1.897, w],
    ],
    0.026,
    f.near ? 9 : 4,
  );
  if (f.near) {
    f.block(ash, [(x0 + x1) * 0.5, 1.473, w], [x1 - x0, 0.028, 0.037]);
    for (let k = 0; k < 3; k++)
      f.block(ash, [(x0 + x1) * 0.5, 1.091, w - 0.091 * (k + 1)], [x1 - x0, 0.012, 0.015]);
  }
}
function ventsOnTop(f: Supply, z: number, run: number) {
  const n = run > 7.09 ? 3 : 2;
  for (let j = 0; j < n; j++) {
    const x = z + 1.083 + j * 1.184;
    f.lathe(
      ash,
      [0, 2.544, x],
      1,
      [
        [0, 0.536],
        [0.124, 0.508],
        [0.141, 0.499],
      ],
      f.near ? 24 : 10,
    );
    f.lathe(
      blackIron,
      [0, 2.686, x],
      1,
      [
        [0, 0.461],
        [0.011, 0.461],
      ],
      f.near ? 22 : 10,
    );
    if (!f.near) continue;
    for (let k = -7; k <= 7; k++)
      f.block(
        iron,
        [0, 2.703, x + k * 0.058],
        [sqrt(0.466 ** 2 - (k * 0.058) ** 2) * 2, 0.019, 0.014],
      );
    for (let k = -2; k <= 2; k++)
      f.block(
        blackIron,
        [k * 0.179, 2.717, x],
        [0.012, 0.025, sqrt(0.483 ** 2 - (k * 0.179) ** 2) * 2],
      );
  }
  const center = z + run * 0.688;
  f.block(coated(0.767), [0, 2.557, center], [1.292, 0.184, 1.453], 0.074);
  for (let s of sides) {
    f.lathe(
      blackIron,
      [s * 0.229, 2.584, center],
      1,
      [
        [0, 0.212],
        [0.073, 0.211],
        [0.112, 0.139],
        [0.416, 0.16],
        [0.433, 0.179],
        [0.477, 0.18],
      ],
      f.n,
    );
    f.lathe(
      pitch,
      [s * 0.229, 3.062, center],
      1,
      [
        [0, 0.14],
        [0.004, 0.14],
      ],
      f.n,
    );
    if (f.near)
      f.lathe(
        ash,
        [s * 0.229, 2.782, center],
        1,
        [
          [0, 0.155],
          [0.048, 0.155],
        ],
        13,
      );
  }
}
export function frontGlass(f: Supply, x: number, y: number, z: number, w: number, h: number) {
  f.block(blackIron, [x, y, z], [w, h, 0.084], 0.04);
  f.block(shade, [x, y, z + 0.038], [w - 0.094, h - 0.081, 0.037], 0.016);
  if (!f.near) return;
  f.block(iron, [x, y + h * 0.5 + 0.029, z + 0.037], [w + 0.122, 0.032, 0.213], 0.013);
  f.lathe(
    rub,
    [x - 0.178, y - h * 0.5, z + 0.062],
    2,
    [
      [0, 0.047],
      [0.081, 0.042],
    ],
    13,
  );
  beam(
    f,
    ash,
    [x - 0.178, y - h * 0.5, z + 0.128],
    [x + 0.168, y + h * 0.17, z + 0.116],
    0.019,
    0.022,
  );
  beam(
    f,
    rub,
    [x + 0.272, y + h * 0.327, z + 0.083],
    [x - 0.138, y - h * 0.241, z + 0.083],
    0.023,
    0.034,
  );
}
function engineers(f: Supply, back: number, front: number, hero: boolean, code: string) {
  const l = front - back,
    center = (back + front) * 0.5,
    half = 1.383;
  fairing(
    f,
    half,
    back,
    front,
    0.137,
    [
      [0.983, -0.021, coated(0.78)],
      [1.108, 0, coated()],
      [1.815, 0, goldLeaf],
      [1.88, 0, shellCream],
      [3.048, 0, blackIron],
      [3.075, -0.004, ash],
    ],
    ash,
  );
  fairing(
    f,
    half + 0.082,
    back - 0.097,
    front + 0.116,
    0.173,
    [
      [3.061, 0, coated(0.75)],
      [3.123, 0, coated(0.833)],
      [3.226, -0.133, ash],
      [3.263, -0.413, ash],
    ],
    ash,
  );
  for (let s of sides) {
    frontGlass(f, 0.593 * s, 2.811, front, 0.976, 0.417);
    const rear = new Supply(f.near);
    frontGlass(rear, 0.624 * s, 2.576, 0, 1.017, 0.734);
    rear.lathe(
      glass(0x6f1c15),
      [s * 0.98, 1.697, 0.01],
      2,
      [
        [0, 0.114],
        [0.065, 0.106],
      ],
      f.n,
    );
    f.put(rear.g, [0, 0, back], PI);
    const g = new Supply(f.near);
    const sideLength = l - 0.426,
      x = -s * (sideLength * 0.5 - 0.483);
    g.block(ash, [x, 1.997, 0], [0.872, 1.889, 0.058], 0.027);
    g.block(coated(0.963), [x, 1.46, 0.034], [0.838, 0.733, 0.036], 0.013);
    g.block(shellCream, [x, 2.39, 0.021], [0.826, 1.054, 0.064], 0.029);
    g.block(blackIron, [x, 2.56, 0.049], [0.622, 0.558, 0.051], 0.018);
    g.block(shade, [x, 2.56, 0.072], [0.537, 0.495, 0.032], 0.013);
    g.block(goldLeaf, [x, 1.844, 0.052], [0.851, 0.061, 0.012]);
    g.block(blackIron, [x + 0.286 * s, 1.99, 0.06], [0.153, 0.055, 0.044], 0.019);
    for (let k of sides)
      staple(
        g,
        [x + 0.463 * k, 1.139, 0.012],
        [x + 0.463 * k, 2.161, 0.012],
        [0, 0, 0.082],
        railYellow,
        0.024,
      );
    for (let j = 1; j <= 3; j++)
      g.block(ash, [x, 1.134 - j * 0.235, 0.026], [0.703, 0.049, 0.221], f.near ? 0.018 : 0);
    const w = sideLength - 1.117,
      c = s * 0.493;
    g.block(blackIron, [c, 2.57, 0.011], [w, 0.817, 0.081], 0.039);
    for (let k of sides)
      g.block(shade, [c + k * w * 0.242, 2.572, 0.047], [w * 0.479 - 0.073, 0.716, 0.042], 0.02);
    g.block(iron, [c, 2.139, 0.071], [w + 0.035, 0.031, 0.091]);
    g.block(iron, [c, 2.998, 0.078], [w + 0.095, 0.038, 0.27], 0.014);
    herald(g, code, [c, 1.503, 0.016], w * 0.853, 0.343);
    if (f.near) {
      for (let j = 0; j < 10; j++)
        g.pin(ash, (sideLength * 0.5 - 0.043) * (j / 4.5 - 1), 1.943, 0.027, 0.013);
      g.tube(
        brushed,
        [
          [x + s * 0.308, 1.981, 0.092],
          [x + s * 0.391, 1.993, 0.118],
        ],
        0.014,
        7,
      );
      g.block(steel(0xd4b04c), [x, 0.384, 0.148], [0.611, 0.041, 0.032]);
      for (let k of sides) g.block(blackIron, [x + k * 0.317, 0.679, 0.071], [0.039, 0.621, 0.052]);
    }
    f.put(g.g, [s * half, 0, center], s * PI * 0.5);
    const p: V = [s * 0.451, 3.394, front - 0.331];
    f.block(blackIron, [p[0], 3.302, p[2]], [0.071, 0.122, 0.112]);
    f.lathe(
      brass,
      p,
      2,
      [
        [-0.193, 0.047],
        [-0.022, 0.091],
        [0.121, 0.048],
        [0.268, 0.074],
        [0.377, 0.131],
        [0.391, 0.14],
      ],
      f.n,
    );
    f.lathe(
      blackIron,
      p,
      2,
      [
        [0.384, 0.123],
        [0.396, 0.124],
      ],
      f.n,
    );
  }
  f.block(ash, [0, 3.266, center - 0.311], [1.396, 0.129, 0.926], 0.061);
  if (f.near) {
    for (let k = 0; k < 8; k++)
      f.block(iron, [0, 3.341, center - 0.663 + k * 0.092], [1.002, 0.024, 0.021]);
    const rear = new Supply(true);
    herald(rear, hero ? '9' : code, [0, 2.034, 0.01], 1, 0.291);
    f.put(rear.g, [0, 0, back], PI);
  }
}

const stock = [
  ['bertha', 16, 'MBR 9'],
  ['pilot', 10, 'MBR 9'],
  ['freighter', 12, '4471'],
  ['yard-diesel', 16, '7750'],
] as const;
function diesel(f: Construction, k: number) {
  const [, len, code] = stock[k],
    hero = k < 2,
    on = k === 1;
  const nose = 0.5 * len - 0.852,
    back = -len * 0.5 + 0.634,
    end = on ? back - 0.479 : back + 3.482;
  rollingFrame(f, len, 2.884, true);
  f.block(coated(0.851), [0, 1.029, 0], [2.893, 0.126, len - 1.127], 0.029);
  if (!on) engineers(f, back, end, hero, code);
  fairing(
    f,
    1.041,
    end - 0.074,
    nose,
    0.32,
    [
      [1, -0.045, coated(0.827)],
      [1.123, 0, coated(0.953)],
      [1.814, 0, goldLeaf, 0.155],
      [1.873, 0.005, shellCream, 0.155],
      [2.398, 0, shellCream],
      [2.533, -0.098, stale],
      [2.579, -0.232, stale],
    ],
    stale,
  );
  endPlating(f, nose, hero, on);
  ventsOnTop(f, end, nose - end);
  for (let s of sides) {
    const g = new Supply(f.near);
    const a = end + 0.366,
      b = nose - 0.419,
      d = b - a,
      n = round(d / 1.232);
    const center = (a + b) * 0.5;
    for (let j = 0; j < n; j++) flank(g, ((j + 0.5) / n - 0.5) * d, d / n, j);
    balcony(g, -d * 0.5 - 0.063, d * 0.5 + 0.042, 0.323);
    // Fit the original 4471 plate to the hood, directly under the vents.

    herald(g, hero ? 'BERTHA' : 'MBR ' + code, [s * (0.167 * d), 1.675, 0.11], 1.704, 0.328);
    f.put(g.g, [s * 1.041, 0, center], s * PI * 0.5);
  }
}
export const switchers = stock.map(([id, d], i) =>
  spec(
    id,
    ['bus'],
    {},
    36,
    form('locomotive', [0, 1.81, 0], [3.156, 3.62, d], (f) => diesel(f, i)),
  ),
);
export function locomotive(a: Placement) {
  const { chapter, p } = a;
  if (p.look !== 'loco' || p.type !== 'bus') return false;
  const hollow = chapter === 'ch4';
  const k = hollow ? 0 : p.w > p.d ? 1 : p.d === 6 ? 2 : 3;
  furnish(
    { ...a, yaw: hollow ? PI * 0.5 : k === 1 ? -PI * 0.5 : PI },
    switchers[k],
    k < 2 ? trainRed : mixPaint(p.color ?? 0x474c4c, 0x524638, 0.261),
    0,
    0,
    railBase,
  );
  return true;
}
