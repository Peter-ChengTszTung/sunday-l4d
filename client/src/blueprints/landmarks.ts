import type { Stock } from '../realism/stock';
import type { LookKit } from '../look-kit';
import { trs } from '../geo';
import { hash2, type Deco } from '../../../shared/level';
import {
  spec,
  form,
  ornament,
  surfaceModel,
  Construction,
  glass,
  lit,
  glow,
  alloy,
  timber,
} from './surfaces';
import { nickel, brushed } from './joinery';
import { M, tint, mixPaint, mix, type Paint, type V } from '../realism/forge';
import { ink, iron, graphite, sides } from '../realism/supply';

import { steel } from '../realism/garments';
import { imprint, inkplate } from '../realism/imprint';

const { sin, cos, round, PI } = Math;

import { industrial, blackIron } from './bogie';
import { beam } from './cargo';

const stone = (c: number): Paint => [c, M.stone];
const bronze = alloy(0x80613c),
  dark = industrial(0x353639);
const sandstone = stone(0xa79780),
  salt = stone(0x786958),
  cream = stone(0xc0b5a2),
  glue = stone(0x675c4f);
const lead = industrial(0x334e4a),
  patina = industrial(0x536d5d),
  gold = alloy(0xc6974b);
const face = lit(0xf6d198);
function four(f: Construction, fn: (b: Construction) => void) {
  const b = new Construction(f.near, {});
  fn(b);
  for (let i = 0; i < 4; i++) f.put(b.g, [0, 0, 0], i * PI * 0.5);
}

function belt(f: Construction, c: Paint, y: number, h: number, d: number, r = 0.012) {
  f.block(c, [0, y + h * 0.5, 0], [d, h, d], f.near ? r : 0);
}
function arch(
  f: Construction,
  c: Paint,
  x: number,
  y: number,
  z: number,
  r: number,
  trim: number,
  n: number,
  depth: number,
) {
  const step = PI / n;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.016) * step,
      b = (i + 0.984) * step;
    const pt = (a: number, h: number, w: number): V => [x + h * cos(a), y + h * sin(a), z + w];
    const A = pt(a, r, 0),
      B = pt(a, r + trim, 0),
      C = pt(b, r + trim, 0),
      D = pt(b, r, 0);
    const dz = -depth;
    const E = pt(a, r, dz),
      F = pt(a, r + trim, dz),
      G = pt(b, r + trim, dz),
      H = pt(b, r, dz);
    f.face(c, [A, B, C, D]);
    f.face(c, [B, F, G, C]);
    f.face(c, [A, D, H, E]);
    if (f.near) {
      f.face(c, [A, E, F, B]);
      f.face(c, [D, C, G, H]);
    }
  }
}

export const socle = spec(
  'clock-foundation',
  ['pillar'],
  {},
  17,
  form('masonry', [0, 2.096, 0], [3.836, 4.192, 3.836], (f) => {
    belt(f, stone(0x514941), 0, 0.241, 3.799, 0.031);
    belt(f, salt, 0.222, 0.263, 3.725, 0.034);
    belt(f, glue, 0.474, 3.424, 3.037);
    belt(f, sandstone, 0.412, 0.139, 3.579, 0.029);
    belt(f, salt, 3.792, 0.105, 3.457);
    belt(f, cream, 3.874, 0.213, 3.611, 0.024);
    belt(f, salt, 4.049, 0.143, 3.469);
    four(f, (a) => {
      for (let j = 0; j < 9; j++) {
        const y = 0.719 + j * 0.363;
        for (const s of sides) {
          const d = j % 2 ? 0.548 : 0.417;
          const c = stone(mixPaint(0xb8a488, 0x7e6954, hash2(j * 9 + 2, s * 39) * 0.689));
          a.block(c, [(1.721 - d * 0.5) * s, y, 1.569], [d, 0.356, 0.311], a.near ? 0.021 : 0);
          for (let i = 0; i < (a.near ? 2 : 1); i++) {
            const w = (1.721 - d) / (a.near ? 2 : 1);
            const stoneTint = stone(mixPaint(0xbaa68e, 0x817461, 0.83 * hash2(i * 17 + j, s * 29)));
            a.block(
              stoneTint,
              [s * (i + 0.5) * w, y, 1.517],
              [w - 0.009, 0.355, 0.128],
              a.near ? 0.008 : 0,
            );
          }
        }
      }
      const depth = 1.741;
      a.block(lead, [0, 1.38, 1.581], [1.402, 1.718, 0.091], 0.014);
      a.lathe(
        lead,
        [0, 2.221, 1.591],
        2,
        [
          [-0.044, 0.704],
          [0.036, 0.701],
        ],
        a.near ? 32 : 18,
      );
      arch(a, cream, 0, 2.219, depth, 0.679, 0.224, 13, 0.181);
      arch(a, bronze, 0, 2.218, depth - 0.057, 0.615, 0.074, 15, 0.09);
      a.block(dark, [0, 2.211, 1.653], [1.399, 0.062, 0.067]);
      // Cast-iron grille, splayed fanlight and voussoirs.
      for (const s of sides) {
        a.block(bronze, [s * 0.647, 1.394, 1.659], [0.068, 1.634, 0.067], a.near ? 0.006 : 0);
        a.block(sandstone, [s * 0.794, 1.41, 1.652], [0.219, 1.701, 0.18], a.near ? 0.012 : 0);
        a.block(cream, [s * 0.785, 2.223, 1.664], [0.341, 0.092, 0.239], a.near ? 0.008 : 0);
        a.block(salt, [s * 0.789, 0.657, 1.701], [0.317, 0.242, 0.215], a.near ? 0.008 : 0);
      }
      a.block(cream, [0, 2.994, 1.721], [0.201, 0.319, 0.144], a.near ? 0.018 : 0);
      const n = a.near ? 9 : 6;
      for (let i = 1; i < n; i++) {
        const x = 0.622 * cos((PI * i) / n),
          y = 0.622 * sin((PI * i) / n);
        beam(a, bronze, [0, 2.216, 1.641], [x, 2.216 + y, 1.641], 0.026, 0.031, 0);
      }
      for (let i = -4; i <= 4; i++) {
        a.block(bronze, [i * 0.134, 1.39, 1.633], [0.026, 1.59, 0.046], a.near ? 0.004 : 0);
      }
      for (const y of [0.609, 1.183, 1.833, 2.018]) {
        a.block(bronze, [0, y, 1.642], [1.249, 0.034, 0.044], a.near ? 0.004 : 0);
      }
      if (a.near) {
        for (const s of sides)
          for (const y of [0.718, 2.18, 3.65]) {
            a.lathe(
              steel(0x695536),
              [s * 1.481, y, 1.728],
              2,
              [
                [-0.021, 0.054],
                [0.016, 0.052],
                [0.038, 0.025],
              ],
              12,
            );
          }
        a.block(blackIron, [0, 3.449, 1.631], [1.598, 0.397, 0.132], 0.014);
        a.block(bronze, [0, 3.45, 1.702], [1.556, 0.361, 0.025], 0.006);
        a.block(dark, [0, 3.449, 1.715], [1.511, 0.309, 0.005]);
        a.print(gold, 'MCMVIII', 0, 3.451, 1.721, 0.168);
        for (const s of sides) a.pin(gold, s * 0.699, 3.45, 1.725, 0.023);
      }
    });
    // A stopped clock, the square doubling as a neighbourhood notice board.
    for (let k = 0; k < 4; k++) {
      const b = new Construction(f.near, {});
      const x = k === 2 ? 0.334 : -0.176;
      b.block(blackIron, [0, 1.49, 1.689], [1.113, 0.794, 0.073], 0.019);
      b.block(timber(0x735035), [0, 1.49, 1.725], [1.056, 0.748, 0.024], 0.005);
      imprint(b, inkplate.notice, [x, 1.527, 1.74], 0.371, 0.514, 0, 0, k * 0.034 - 0.051);
      imprint(
        b,
        [inkplate.file, inkplate.mountain, inkplate.postcard, inkplate.ferry][k],
        [k === 2 ? -0.174 : 0.247, 1.371 + k * 0.065, 1.742],
        0.301,
        0.352,
        0,
        0,
        0.21 - k * 0.114,
      );
      if (b.near) {
        b.pin(nickel, x, 1.749, 1.744, 0.009);
        b.pin(nickel, k === 2 ? -0.174 : 0.247, 1.532 + k * 0.065, 1.748, 0.008);
      }
      f.put(b.g, [0, 0, 0], PI * 0.5 * k);
    }
  }),
);

const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
function horology(f: Construction) {
  const n = f.near ? 64 : 24;
  f.lathe(
    lead,
    [0, 0, 0],
    2,
    [
      [-0.123, 1.216],
      [0.014, 1.246],
      [0.061, 1.199],
      [0.111, 1.188],
    ],
    n,
  );
  f.lathe(
    blackIron,
    [0, 0, 0],
    2,
    [
      [0.093, 1.195],
      [0.172, 1.192],
    ],
    n,
  );
  f.lathe(
    bronze,
    [0, 0, 0],
    2,
    [
      [0.149, 1.187],
      [0.186, 1.193],
      [0.207, 1.173],
      [0.207, 1.089],
      [0.181, 1.062],
    ],
    n,
    false,
  );
  f.lathe(
    face,
    [0, 0, 0],
    2,
    [
      [0.163, 1.09],
      [0.179, 1.089],
    ],
    n,
  );
  f.lathe(
    blackIron,
    [0, 0, 0],
    2,
    [
      [0.182, 0.68],
      [0.182, 0.654],
    ],
    n,
    false,
  );
  if (f.near) {
    f.lathe(
      blackIron,
      [0, 0, 0],
      2,
      [
        [0.182, 0.917],
        [0.182, 0.904],
      ],
      n,
      false,
    );
    f.lathe(
      bronze,
      [0, 0, 0],
      2,
      [
        [0.185, 0.191],
        [0.185, 0.169],
      ],
      n,
      false,
    );
  }
  const count = f.near ? 60 : 12;
  for (let i = 0; i < count; i++) {
    const a = (i * PI * 2) / count,
      s = sin(a),
      c = cos(a);
    const h = f.near && i % 5 !== 0;
    const d = h ? 0.982 : 0.939;
    const v = (t: number, y: number): V => [t * c + y * s, y * c - t * s, 0.184];
    const w = h ? 0.008 : 0.025;
    f.face(blackIron, [v(-w, d), v(w, d), v(w, 1.039), v(-w, 1.039)]);
    if (!h) {
      const k = round((i * 12) / count);
      const numerals = romans[k];
      if (f.near) {
        // A narrow, serifed Roman face. Local coordinates run along
        // the tangent to the dial and out along its radius.
        const line = (x0: number, y0: number, x1: number, y1: number, weight: number) => {
          const a = v(x0 - weight, y0),
            b = v(x0 + weight, y0),
            d = v(x1 - weight, y1),
            e = v(x1 + weight, y1);
          f.face(ink, [a, b, e, d], [0, 0, 1]);
        };
        for (let j = 0; j < numerals.length; j++) {
          const x = (j - (numerals.length - 1) * 0.5) * 0.082;
          const lo = 0.706,
            hi = 0.879;
          const rx = numerals[j] === 'I' ? 0 : 0.034;
          line(x - rx, hi, x + rx * (numerals[j] === 'V' ? 0 : 1), lo, 0.014);
          if (rx) line(x + rx, hi, x - rx * (numerals[j] === 'V' ? 0 : 1), lo, 0.009);
          for (const y of [lo, hi]) line(x, y - 0.005, x, y + 0.005, rx ? 0.04 : 0.026);
        }
      } else {
        f.face(ink, [v(-0.039, 0.717), v(0.039, 0.717), v(0.039, 0.903), v(-0.039, 0.903)]);
      }
    }
  }
  const hand = (minute: boolean) => {
    const z = minute ? 0.244 : 0.217;
    const y = minute ? 0.928 : 0.64;
    const pt = (t: number, l: number): V => (minute ? [0.702 * t, l * y, z] : [l * y, -t, z]);
    const line: [[number, number], [number, number]][] = [
      [
        [-0.036, -0.227],
        [0.036, -0.227],
      ],
      [
        [-0.029, 0.431],
        [0.029, 0.431],
      ],
      [
        [-0.06, 0.656],
        [0.06, 0.656],
      ],
      [
        [-0.029, 0.828],
        [0.029, 0.828],
      ],
      [
        [-0.004, 1],
        [0.004, 1],
      ],
    ];
    for (let j = 1; j < line.length; j++) {
      const [a, b] = line[j - 1],
        [c, d] = line[j];
      f.face(ink, [pt(...a), pt(...b), pt(...d), pt(...c)]);
    }
    if (f.near)
      f.lathe(
        gold,
        pt(0, 0.657),
        2,
        [
          [0.001, 0.015],
          [0.006, 0.014],
        ],
        12,
      );
  };
  hand(false);
  hand(true);
  f.lathe(
    blackIron,
    [0, 0, 0],
    2,
    [
      [0.18, 0.095],
      [0.253, 0.092],
    ],
    f.near ? 24 : 8,
  );
  f.lathe(
    bronze,
    [0, 0, 0],
    2,
    [
      [0.242, 0.069],
      [0.268, 0.065],
      [0.291, 0.019],
    ],
    f.near ? 24 : 8,
  );
  if (f.near) {
    f.print(ink, '1908', 0, -0.291, 0.187, 0.058);
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) * PI) / 6;
      f.lathe(
        gold,
        [1.132 * sin(a), 1.132 * cos(a), 0.209],
        2,
        [
          [-0.004, 0.018],
          [0.011, 0.017],
        ],
        7,
      );
    }
  }
}
function roof(f: Construction, edge: number, base: number) {
  const z = edge * 0.5;
  const levels = [
    [base - 0.023, z],
    [base + 0.125, z * 0.924],
    [base + 0.364, z * 0.749],
    [base + 1.573, z * 0.425],
    [base + 1.945, z * 0.056],
  ];
  four(f, (a) => {
    const at = (i: number, t: number): V => [levels[i][1] * t, levels[i][0], levels[i][1]];
    for (let j = 1; j < levels.length; j++) {
      const n = a.near ? 9 : 3;
      for (let i = 0; i < n; i++) {
        const l = (2 * i) / n - 1,
          r = l + 2 / n;
        a.face(industrial(tint(0x344d48, 0.804 + 0.338 * hash2(i, j))), [
          at(j - 1, l),
          at(j - 1, r),
          at(j, r),
          at(j, l),
        ]);
      }
    }
    const n = a.near ? 8 : 1;
    for (let i = 0; i < n; i++) {
      const t = (2 * i) / n - 1;
      a.tube(
        i === 0 ? bronze : patina,
        levels.map((_, j) => at(j, t)),
        i === 0 ? 0.036 : 0.011,
        a.near ? 7 : 4,
      );
    }
  });
  f.lathe(
    lead,
    [0, base, 0],
    1,
    [
      [1.83, 0.224],
      [1.968, 0.201],
      [2.085, 0.099],
      [2.167, 0.089],
      [2.696, 0.027],
    ],
    f.near ? 18 : 8,
  );
  f.oval(gold, [0, base + 2.256, 0], [0.159, 0.177, 0.159], f.near ? 18 : 8, f.near ? 8 : 5);
  if (f.near)
    f.lathe(
      gold,
      [0, base, 0],
      1,
      [
        [2.643, 0.044],
        [2.671, 0.041],
        [2.811, 0.003],
      ],
      10,
    );
}
function turret(f: Construction, market: boolean) {
  const w = market ? 2.383 : 3.131,
    z = w * 0.5;
  const h = market ? 5 : 7.844;
  const base = h - 4.168;
  belt(f, stone(0x635444), 0, h - 0.163, w - 0.128);
  const top = h - 0.355;
  belt(f, salt, 0, 0.191, w + 0.179);
  belt(f, cream, 0.162, 0.077, w + 0.311);
  if (!market) {
    four(f, (a) => {
      for (let j = 0; j < (a.near ? 18 : 6); j++) {
        const n = a.near ? 5 : 1;
        const step = (base - 0.302) / (a.near ? 18 : 6);
        const width = (w - 0.79) / n;
        for (let k = 0; k < n; k++) {
          const x = (k - (n - 1) * 0.5) * width;
          a.block(
            stone(mixPaint(0x553832, 0x985542, hash2(k * 7, j + 2))),
            [x, 0.239 + step * (j + 0.5), z - 0.074],
            [width - 0.008, step - 0.007, 0.122],
            a.near ? 0.008 : 0,
          );
        }
      }
      for (const s of sides) {
        for (let j = 0; j < 8; j++) {
          a.block(
            sandstone,
            [s * (z - 0.201), 0.453 + j * 0.423, z - 0.094],
            [j % 2 ? 0.551 : 0.479, 0.418, 0.345],
            a.near ? 0.017 : 0,
          );
        }
        a.block(glue, [s * 0.627, 1.937, z], [0.187, 2.287, 0.249], a.near ? 0.017 : 0);
      }
      a.block(blackIron, [0, 1.941, z - 0.018], [1.148, 2.22, 0.089]);
      for (const y of [0.816, 3.035])
        a.block(sandstone, [0, y, z + 0.071], [1.601, 0.181, 0.276], a.near ? 0.009 : 0);
      const slats = a.near ? 16 : 6;
      for (let k = 0; k < slats; k++) {
        const y = 0.875 + (2.02 * (k + 0.5)) / slats;
        a.face(lead, [
          [-0.58, y - 1 / slats, z + 0.117],
          [0.58, y - 1 / slats, z + 0.117],
          [0.58, y + 1 / slats, z + 0.016],
          [-0.58, y + 1 / slats, z + 0.016],
        ]);
      }
      a.block(patina, [0, 1.977, z + 0.111], [0.054, 2.064, 0.063]);
    });
  }
  belt(f, glue, base - 0.054, 0.207, w + 0.17);
  belt(f, sandstone, base + 0.149, 0.186, w + 0.337);
  belt(f, cream, base + 0.298, 0.085, w + 0.491);
  belt(f, stone(0x4a453e), base + 0.334, 3.51, w + 0.016);
  belt(f, lead, base + 0.381, 3.307, w + 0.039);
  four(f, (a) => {
    for (const s of sides) {
      const x = s * (z - 0.105);
      a.block(patina, [x, base + 2.049, z + 0.039], [0.179, 3.198, 0.142], a.near ? 0.027 : 0);
      a.block(bronze, [x, base + 2.056, z + 0.114], [0.028, 3.167, 0.022], a.near ? 0.006 : 0);
      for (const y of [base + 0.536, top - 0.126]) {
        a.block(sandstone, [x, y, z + 0.073], [0.27, 0.207, 0.215], a.near ? 0.019 : 0);
        if (a.near) a.pin(gold, x, y, z + 0.182, 0.041);
      }
    }
    const b = new Construction(a.near, {});
    horology(b);
    a.put(b.g, [0, h - 2.213, z + 0.076], 0, 0, 0, market ? 0.856 : 1.061);
    if (a.near) {
      for (let k = -4; k <= 4; k++)
        a.block(salt, [0.195 * k, top - 0.139, z + 0.148], [0.102, 0.19, 0.158], 0.009);
    }
  });
  belt(f, salt, h - 0.46, 0.154, w + 0.288);
  belt(f, cream, h - 0.359, 0.23, w + 0.531);
  belt(f, lead, h - 0.14, 0.14, w + 0.718);
  roof(f, w + 0.704, h);
}
export const clock = ornament('clock-spire', 3.923, 10.661, 3.923, 22, (f) => turret(f, false));
export const fish = ornament('clock-market', 3.137, 7.84, 3.137, 21, (f) => turret(f, true));

const white = industrial(0xc3c0ac),
  stripe = industrial(0xaa382a),
  silver = industrial(0x847e71);
function deckRing(f: Construction, y: number, r: number) {
  const n = f.near ? 48 : 16;
  f.lathe(
    silver,
    [0, y, 0],
    1,
    [
      [-0.183, r - 0.031],
      [-0.15, r],
      [0, r],
    ],
    n,
  );
  f.lathe(
    stripe,
    [0, y, 0],
    1,
    [
      [-0.094, r + 0.011],
      [-0.054, r + 0.011],
    ],
    n,
  );
  const m = f.near ? 24 : 12;
  for (let i = 0; i < m; i++) {
    const a = (i * 2 * PI) / m;
    f.lathe(
      white,
      [(r - 0.085) * sin(a), y, (r - 0.085) * cos(a)],
      1,
      [
        [-0.015, 0.031],
        [0.981, 0.032],
      ],
      f.near ? 9 : 4,
    );
  }
  for (const h of f.near ? [0.421, 0.972] : [0.96]) {
    f.lathe(
      white,
      [0, y + h, 0],
      1,
      [
        [-0.028, r - 0.115],
        [-0.024, r - 0.059],
        [0.024, r - 0.059],
        [0.028, r - 0.115],
      ],
      n,
      false,
      true,
    );
  }
}

export const signalTower = ornament('dispatch', 7.54, 18.93, 7.54, 34, (f) => {
  const n = f.near ? 64 : 20;
  belt(f, stone(0x514842), 0, 0.551, 4.931, 0.061);
  belt(f, stone(0x817465), 0.523, 0.319, 4.747, 0.026);
  f.lathe(
    salt,
    [0, 0, 0],
    1,
    [
      [0.817, 2.188],
      [1.13, 2.154],
      [1.33, 2.02],
    ],
    n,
  );
  const r = (y: number) => 2.045 - 0.0313 * y;
  const steps = [1.201, 2.317, 3.773, 4.842, 5.985, 7.042, 8.08, 9.142, 10.421, 12.931];
  for (let i = 0; i < steps.length - 1; i++) {
    const y = steps[i],
      hi = steps[i + 1];
    const colour = i === 2 || i === 5 ? stripe : stone(tint(0xb0a99a, 0.887 + hash2(i, 4) * 0.117));
    f.lathe(
      colour,
      [0, 0, 0],
      1,
      [
        [y, r(y) - 0.016],
        [y + 0.019, r(y)],
        [hi - 0.013, r(hi)],
        [hi, r(hi) - 0.021],
      ],
      n,
    );
  }
  four(f, (a) => {
    for (const y of [2.42, 5.458, 8.612]) {
      const z = r(y);
      a.block(dark, [0, y, z], [0.47, 0.93, 0.134], a.near ? 0.019 : 0);
      a.block(bronze, [0, y, z + 0.069], [0.398, 0.811, 0.024]);
      a.block(y > 6 ? lit(0xcc9e60) : glass(0x243435), [0, y, z + 0.088], [0.351, 0.744, 0.021]);
      if (a.near)
        for (const h of [-0.228, 0.039, 0.284])
          a.block(iron, [0, y + h, z + 0.107], [0.387, 0.021, 0.02]);
    }
  });
  if (f.near) {
    for (const t of sides) {
      const x = 0.448 + t * 0.19;
      beam(f, graphite, [x, 1.174, -2.029], [x, 10.674, -1.811], 0.064, 0.064, 0.011);
      for (let k = 0; k < 8; k++)
        f.block(iron, [x, 1.438 + k * 1.216, -1.94 + 0.022 * k], [0.097, 0.061, 0.292]);
    }
    for (let k = 0; k < 26; k++) {
      const y = 1.357 + k * 0.349;
      f.lathe(
        silver,
        [0.448, y, -2.044 + 0.008 * k],
        0,
        [
          [-0.212, 0.023],
          [0.212, 0.023],
        ],
        8,
      );
    }
  }
  deckRing(f, 10.021, 3.627);
  for (let i = 0; i < (f.near ? 12 : 6); i++) {
    const a = (i * PI * 2) / (f.near ? 12 : 6);
    beam(
      f,
      industrial(0x777569),
      [1.605 * sin(a), 8.822, 1.605 * cos(a)],
      [3.341 * sin(a), 9.889, 3.341 * cos(a)],
      0.123,
      0.195,
      0,
    );
  }
  belt(f, dark, 11.017, 1.652, 4.421, 0.055);
  belt(f, white, 11.074, 0.112, 4.526);
  belt(f, stripe, 12.517, 0.161, 4.539);
  four(f, (a) => {
    a.block(bronze, [0, 11.848, 2.227], [4.215, 1.237, 0.116], 0.019);
    imprint(a, inkplate.dispatch, [0, 11.848, 2.291], 4.137, 1.178);
  });
  f.lathe(
    white,
    [0, 0, 0],
    1,
    [
      [12.565, 1.922],
      [12.645, 2.128],
      [13.192, 2.893],
      [13.321, 2.993],
      [13.471, 2.998],
    ],
    n,
  );
  deckRing(f, 13.575, 3.709);
  f.lathe(
    white,
    [0, 0, 0],
    1,
    [
      [13.514, 2.536],
      [14.095, 2.576],
      [14.144, 2.641],
    ],
    n,
  );
  f.lathe(
    stripe,
    [0, 0, 0],
    1,
    [
      [13.737, 2.575],
      [13.908, 2.591],
    ],
    n,
  );
  f.lathe(
    dark,
    [0, 0, 0],
    1,
    [
      [14.112, 2.677],
      [14.226, 2.684],
    ],
    n,
  );
  // Faceted control room glazing inclines outward under the rain lip.
  const count = 16;
  const at = (i: number, r: number, y: number): V => [
    r * sin((i * 2 * PI) / count),
    y,
    r * cos((i * 2 * PI) / count),
  ];
  for (let j = 0; j < count; j++) {
    const u = at(j, 2.611, 14.216),
      v = at(j, 2.847, 15.687);
    beam(f, blackIron, u, v, 0.112, 0.107, f.near ? 0.011 : 0);
    const c = hash2(j, 16);
    f.face(c < 0.172 ? glass(0x383d38) : lit(tint(0xffdda6, 0.719 + 0.281 * c)), [
      u,
      at(j + 1, 2.611, 14.216),
      at(j + 1, 2.847, 15.687),
      v,
    ]);
    if (f.near) {
      const row = mix(u, v, 0.744);
      beam(
        f,
        blackIron,
        row,
        mix(at(j + 1, 2.611, 14.216), at(j + 1, 2.847, 15.687), 0.744),
        0.046,
        0.058,
      );
      if (j % 4 === 0) {
        const a = at(j + 0.5, 3.589, 14.894);
        f.oval(white, a, [0.208, 0.208, 0.208], 14, 8);
        f.lathe(
          silver,
          a,
          1,
          [
            [-1.343, 0.043],
            [0, 0.043],
          ],
          10,
        );
      }
    }
  }
  f.lathe(
    stripe,
    [0, 0, 0],
    1,
    [
      [15.551, 2.914],
      [15.628, 3.143],
      [15.781, 3.317],
      [15.947, 3.32],
    ],
    n,
  );
  f.lathe(
    industrial(0x605d52),
    [0, 0, 0],
    1,
    [
      [15.923, 3.394],
      [16.034, 3.404],
      [16.363, 1.463],
      [16.517, 0.515],
    ],
    n,
  );
  f.lathe(
    white,
    [0, 0, 0],
    1,
    [
      [16.432, 0.198],
      [16.63, 0.141],
      [18.602, 0.083],
    ],
    f.near ? 18 : 8,
  );
  f.lathe(
    dark,
    [0, 0, 0],
    1,
    [
      [18.506, 0.244],
      [18.611, 0.243],
    ],
    f.near ? 20 : 8,
  );
  f.lathe(
    glow(0xe5321a),
    [0, 18.627, 0],
    1,
    [
      [-0.021, 0.119],
      [0.172, 0.118],
      [0.216, 0.083],
    ],
    f.near ? 18 : 8,
  );
  for (const s of sides) {
    beam(f, white, [0, 17.283, 0], [1.114 * s, 17.283, 0], 0.046, 0.051, 0);
    f.lathe(
      brushed,
      [1.108 * s, 17.263, 0],
      1,
      [
        [-0.19, 0.021],
        [0.82, 0.023],
      ],
      f.near ? 8 : 4,
    );
    if (f.near) {
      f.tube(
        iron,
        [
          [s * 1.921, 16.226, 0],
          [0, 17.839, 0],
          [0, 16.196, 1.823 * s],
        ],
        0.011,
        5,
      );
      const a = -0.711 * s;
      f.lathe(
        brushed,
        [a, 17, -1.23],
        1,
        [
          [-0.776, 0.037],
          [0.902, 0.034],
        ],
        9,
      );
      for (const m of [0, 1, 2, 3])
        f.lathe(
          silver,
          [a, 17.301 + m * 0.134, -1.23],
          0,
          [
            [-0.421, 0.016],
            [0.418, 0.016],
          ],
          7,
        );
    }
  }
});

// The support belongs to the landmark. Requiring a square pillar with a
// certain colour at its centre left the upper storey suspended in Last Stop.
export function landmark(stock: Stock, d: Deco, kit: LookKit) {
  const { x, y, z } = d;
  const w = d.w ?? 2,
    h = d.h ?? 1;
  const origin = trs(x, y, z, 0, d.rot ?? 0, 0);
  const dispatch = d.kind === 'dispatch_tower' || !!d.text;
  const market = !dispatch && h < 7;
  const yaw = d.rot ?? 0;
  if (dispatch) {
    const sx = w / 4.8,
      sy = (h + 2.95) / 18.71;
    stock.place(
      surfaceModel(signalTower),
      origin.clone().mul(trs(0, 0, 0, 0, 0, 0, sx, sy, sx)),
      d.color ?? 0xe3ddc4,
    );
    kit.blink(x, y + h + 2.95, z, 3.8, 0xff3344);
    for (let i = 0; i < 4; i++) {
      const angle = i * PI * 0.5;
      const a = angle + yaw;
      kit.halo?.(
        x + 2.796 * sx * sin(a),
        y + 11.848 * sy,
        z + 2.796 * sx * cos(a),
        2.074,
        0xee4021,
        0.312,
      );
      kit.halo?.(
        x + 3.102 * sx * sin(a + 0.28),
        y + 14.827 * sy,
        z + 3.102 * sx * cos(a + 0.28),
        2.87,
        0xffce7e,
        0.237,
      );
      // The standard enamel collar is lettered in the generator itself.
      if (d.text && d.text !== 'DISPATCH')
        kit.sign(
          d.text,
          origin
            .clone()
            .mul(trs(2.302 * sx * sin(angle), 11.848 * sy, 2.302 * sx * cos(angle), 0, angle, 0)),
          4.159 * sx,
          1.187 * sy,
          0xffffff,
          d.color2 ?? 0xe03131,
          true,
        );
    }
    return;
  }
  const height = market ? 5 : 7.844;
  const foot = Math.max(0, h - height);
  if (foot > 0)
    stock.place(
      surfaceModel(socle),
      origin.clone().mul(trs(0, 0, 0, 0, 0, 0, 1, (foot + 0.036) / 4.192, 1)),
      0xa6927b,
    );
  const sy = (h - foot) / height;
  stock.place(
    surfaceModel(market ? fish : clock),
    origin.clone().mul(trs(0, foot, 0, 0, 0, 0, 1, sy, 1)),
  );
  for (let i = 0; i < 4; i++) {
    const a = i * PI * 0.5 + yaw;
    kit.halo?.(
      x + (w * 0.5 + 0.414) * sin(a),
      y + h - 2.213 * sy,
      z + (w * 0.5 + 0.414) * cos(a),
      market ? 2.04 : 2.64,
      0xffcf81,
      0.231,
    );
  }
}
