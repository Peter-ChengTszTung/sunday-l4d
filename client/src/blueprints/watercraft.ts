import {
  spec,
  form,
  settle,
  Construction,
  furnish,
  along,
  coated,
  timber,
  type Placement,
} from './surfaces';
import { nickel, brushed, pitch } from './joinery';
import {
  M,
  tint,
  spow,
  add,
  ease,
  samplePath,
  mixPaint,
  type Paint,
  type V,
} from '../realism/forge';
import { ink, iron, graphite, brass, rub, plastic, sides } from '../realism/supply';

import { canvas, leather, rubber, seam } from '../realism/garments';

const { sin, cos, abs, sqrt, floor, max, PI, pow } = Math;

import { imprint, inkplate } from '../realism/imprint';
import { beam } from './cargo';
const tau = PI * 2,
  web = canvas(0x443e37);
// Laminate shell swept longitudinally. Two deck leaves meet at the
// stems, part around the coaming, then return down into the footwell.
function kayak(f: Construction, k: number) {
  const colour = [0xc6552a, 0xe4af3e, 0x487f81, 0x963729, 0xcaa135][k];
  const hull = (scale = 1): Paint => (k === 0 ? coated(scale) : [tint(colour, scale), M.dye]);
  const n = f.near ? 48 : 16;
  const half = 2.369;
  const width = (x: number) => 0.012 + 0.344 * pow(1 - x * x, 0.887) * (1 - 0.147 * x);
  const sheer = (x: number) => 0.235 + 0.176 * x ** 4 + 0.024 * x;
  const band = (x: number, phi: number): V => {
    const c = cos(phi),
      v = sin(phi),
      aft = 0.95 - 0.29 * x * x;
    const z = width(x) * v;
    const y = sheer(x) + (c > 0 ? 0.126 * c : -0.23 * pow(-c, 1.31)) * aft;
    return [half * x, y, z];
  };
  const seamAngle = PI / 2;
  const rocker = (u: number, v: number) => band(2 * v - 1, seamAngle + PI * u);
  f.surface(
    (u, v) => {
      const keel = pow(sin(u * PI), 7);
      const dirty = 0.071 + 0.292 * keel + 0.183 * keel * sin(8 * v + 4 * u + k * 7);
      return plastic(mixPaint(0xcec9b3, 0x614836, dirty));
    },
    f.near ? 12 : 5,
    n,
    rocker,
  );
  const open = (x: number) => asin(0.656 * sqrt(max(0, 1 - ((x + 0.077) / 0.224) ** 2)));
  for (let s of sides) {
    const deck = (u: number, v: number): V => {
      const x = 2 * v - 1;
      const a = open(x);
      return band(x, s * (a + (seamAngle - a) * u));
    };
    f.surface(hull(), f.near ? 9 : 3, n, deck, { reverse: s < 0 });
    const chine = (t: number) => band(t * 2 - 1, s * seamAngle);
    seam(f, graphite, chine, n, f.near ? 0.011 : 0.014);
    const x = s * 0.996;
    f.tube(rub, [band(x, PI), band(x, 0)], [0.027, 0.021], 6);
    if (f.near) {
      f.tube(
        tape,
        samplePath(
          [
            band(s * 0.927, 0),
            [s * 2.427, 0.497, 0.042],
            [s * 2.478, 0.393, 0.012],
            [s * 2.461, 0.307, -0.033],
            band(s * 0.947, -1.31),
          ],
          4,
        ),
        0.011,
        7,
      );
      for (const end of sides) {
        const path: V[] = [];
        for (let j = 0; j < 10; j++) {
          const t = (s > 0 ? 0.187 : 0.333) + j * (s > 0 ? 0.079 : 0.069);
          const p = band(t * s, end * 0.88);
          path.push(add(p, [0, 0.016, 0]));
          if (j % 3 === 0) f.oval(ink, p, [0.048, 0.029, 0.026], 9, 6);
        }
        f.tube(web, path, 0.008, 6);
      }
    }
  }
  const ring = (u: number, depth: number): V => {
    const a = u * tau;
    const x = cos(a) * 0.224 - 0.077;
    const p = band(x, asin(0.656 * sin(a)));
    return [p[0], p[1] - depth, p[2]];
  };
  seam(f, rub, (t) => ring(t, -0.009), n, 0.033);
  f.surface(rubber(0x303337), n, 2, (u, v) => ring(u, 0.178 * v), { loop: true, reverse: true });
  f.oval(rub, [-0.182, 0.141, 0], [0.568, 0.078, 0.258], f.near ? 16 : 9, f.near ? 8 : 5);
  f.block(graphite, [-0.536, 0.271, 0], [0.101, 0.214, 0.377], 0.034);
  if (!f.near) return;
  for (let s of sides) {
    f.lathe(
      rub,
      [s * 1.297, sheer(0.543) + 0.111, 0],
      1,
      [
        [-0.043, 0.148],
        [0.028, 0.131],
        [0.034, 0.109],
      ],
      20,
    );
    f.lathe(
      pitch,
      [s * 1.297, sheer(0.543) + 0.111, 0],
      1,
      [
        [0.032, 0.097],
        [0.044, 0.098],
      ],
      20,
    );
    for (let i = 0; i < 4; i++) {
      const x = s * (0.366 + i * 0.079);
      f.cord(
        tape,
        [band(x, s), add(band(x + s * 0.039, 0), [0, 0.041, 0]), band(x + s * 0.078, -s)],
        0.007,
      );
    }
  }
}
const { asin } = Math;
const tape = canvas(0x292725);

function paddle(f: Construction) {
  f.lathe(
    brushed,
    [0, 0, 0],
    0,
    [
      [-0.826, 0.019],
      [-0.139, 0.019],
      [-0.121, 0.026],
      [0.121, 0.026],
      [0.137, 0.019],
      [0.821, 0.019],
    ],
    f.near ? 10 : 6,
  );
  for (let s of sides) {
    f.lathe(
      ink,
      [s * 0.692, 0, 0],
      0,
      [
        [-0.008, 0.061],
        [0.008, 0.062],
      ],
      f.near ? 12 : 6,
    );
    const blade = new Construction(f.near, {});
    blade.loft(
      coated(0.899),
      [
        [0.704, 0.026, 0.026],
        [0.812, 0.057, 0.024],
        [0.969, 0.111, 0.019, 0.017],
        [1.156, 0.112, 0.014, 0.031],
        [1.17, 0.094, 0.013, 0.032],
      ],
      f.near ? 13 : 8,
      true,
      ([x, y, z]) => [x, y, z + 0.048 * (y - 0.75) ** 2 - 0.711 * x * x],
    );
    f.put(blade.g, [0, 0, 0], 0, 0, -s * PI * 0.5);
  }
}
function rack(f: Construction, missing: boolean) {
  const stain = timber(0x785539);
  const heights = [0.247, 0.946, 1.645];
  for (let s of sides) {
    const x = s * 1.36;
    f.block(stain, [x, 0.085, 0], [0.223, 0.17, 1.931], 0.007);
    f.block(stain, [x, 1.249, 0], [0.109, 2.444, 0.121], 0.007);
    f.block(iron, [x, 0.191, 0], [0.136, 0.367, 0.144], 0.008);
    beam(f, stain, [x, 0.186, 0], [x - s * 0.851, 2.315, 0], 0.071, 0.052);
    for (const v of sides) {
      f.block(iron, [x, 0.092, 0.907 * v], [0.229, 0.184, 0.126], 0.004);
      for (const h of heights) {
        f.block(iron, [x, h - 0.016, v * 0.469], [0.103, 0.082, 0.934], 0.009);
        f.block(rub, [x, h + 0.028, v * 0.481], [0.116, 0.026, 0.659], 0.008);
        f.block(iron, [x, h + 0.064, v * 0.886], [0.09, 0.169, 0.096], 0.011);
        if (f.near) {
          f.pin(nickel, x, h + 0.061, v * 0.936, 0.019);
          beam(
            f,
            iron,
            [x, h - 0.038, v * 0.686],
            [x, max(0.069, h - 0.21), v * 0.1],
            0.031,
            0.039,
          );
        }
      }
    }
  }
  f.block(stain, [0, 2.333, 0], [2.911, 0.119, 0.117], 0.007);
  for (let i = 0; i < 5; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    if (missing && i === 3) continue;
    const g = new Construction(f.near, {});
    kayak(g, i);
    const z = side * 0.471,
      h = heights[floor(i / 2)];
    const flip = i === 1 || i === 4;
    f.put(g.g, [(i - 2) * 0.114, h + (flip ? 0.391 : -0.05), z], i % 3 ? 0 : PI, flip ? PI : 0, 0);
    for (let s of sides) {
      const x = s * 1.36;
      const y = h + 0.39;
      const strap: V[] = [
        [x, h + 0.021, z - 0.398],
        [x, h + 0.216, z - 0.334],
        [x, y - 0.028, z - 0.16],
        [x, y + 0.028, z],
        [x, y - 0.029, z + 0.17],
        [x, h + 0.206, z + 0.329],
        [x, h + 0.021, z + 0.396],
      ];
      for (let reverse of [false, true])
        f.surface(tape, 1, 6, (u, v, j, k) => add(strap[k], [(u - 0.5) * 0.044, 0, 0]), {
          reverse,
        });
      if (f.near) f.block(brass, [x, h + 0.229, z + side * 0.327], [0.062, 0.096, 0.024], 0.005);
    }
  }
  for (const s of sides) {
    const x = s * 0.638;
    f.block(iron, [x, 1.731, -0.437], [0.063, 0.065, 0.763], 0.004);
    f.block(iron, [x, 1.826, -0.806], [0.062, 0.198, 0.039], 0.004);
    f.block(iron, [x, 2.013, -0.103], [0.065, 0.637, 0.075], 0.004);
  }
  for (let i = 0; i < 3; i++) {
    const g = new Construction(f.near, {});
    paddle(g);
    f.put(
      g.g,
      [0.022, 1.781 + i * 0.002, -0.634 + i * 0.183],
      i * 0.017 - 0.019,
      1.163 + i * 0.143,
      0,
    );
  }
}
const boatspec = (id: string, len: number, build: (f: Construction) => void) =>
  spec(id, ['tank'], {}, 19, form('body', [0, 1.3, 0], [len, 2.6, 2], build));
export const rentals = [
  boatspec('kayak', 6, (f) => rack(f, false)),
  boatspec('paddock', 6, (f) => rack(f, true)),
];

function flume(f: Construction) {
  const n = f.near ? 64 : 24;
  const a = 1.893,
    b = 0.847;
  const gel = plastic(0x765338);
  // Closed flared gunwales, ribbed mould and a second wall down
  // into the passenger well. Front and rear sections rise above it.
  const sections = [
    [0.189, 0.73, 0.71],
    [0.311, 0.882, 0.839],
    [0.477, 0.966, 0.93],
    [0.611, 1, 0.977],
    [0.852, 0.993, 1],
    [1.055, 0.984, 0.97],
    [1.159, 0.976, 0.935],
    [1.186, 0.97, 0.927],
    [1.2, 0.934, 0.871],
    [1.154, 0.876, 0.774],
    [0.671, 0.846, 0.693],
    [0.504, 0.799, 0.562],
    [0.474, 0.734, 0.461],
  ];
  const shell = (t: number, j: number): V => {
    const [h, sx, sz] = sections[j];
    const x = spow(sin(t * tau), 0.443);
    const z = spow(cos(t * tau), 0.443);
    const swell = sin(t * tau * 5 + h * 14) * 0.012 + 0.008 * sin(13 * x + h * 7);
    const lip = (0.15 + 0.064 * x) * x ** 6 * smooth(h);
    return [x * sx * a, h + lip, z * (sz * b + (j > 0 && j < 6 ? swell : 0))];
  };
  const mold = (u: number, v: number, i: number, j: number): Paint => {
    if (j < 2) return rubber(0x30312f);
    if (j > 8) return plastic(0x715034);
    if (j > 6) return plastic(0x9f7348);
    return [
      tint(
        mixPaint(0x8a6042, 0x363c30, 0.77 * (1 - ease((j - 2) * 0.46))),
        0.91 + 0.132 * cos(tau * u * 17 + j * 3) + 0.109 * sin(tau * u * 7 - j * 1.286),
      ),
      M.trunk,
    ];
  };
  f.surface(mold, n, sections.length - 1, (u, v, i, j) => shell(u, j), { loop: true });
  for (let j of [0, sections.length - 1])
    f.face(
      j ? gel : ink,
      Array.from({ length: n }, (_, i) => shell(i / n, j)),
      [0, j ? 1 : -1, 0],
    );
  seam(f, rub, (t) => shell(t, 7), n, 0.045);
  seam(f, rub, (t) => shell(t, 2), n, 0.071);
  for (let s of sides) {
    // Side rollers, grab ropes and embossed faux timber ridges.
    for (let m of sides) {
      const x = s * 1.202;
      const z = 0.503 * m;
      f.lathe(
        rub,
        [x, 0.191, z],
        2,
        [
          [-0.096, 0.176],
          [-0.069, 0.191],
          [0.069, 0.191],
          [0.096, 0.176],
        ],
        f.near ? 22 : 10,
      );
      f.lathe(
        iron,
        [x, 0.19, z],
        2,
        [
          [-0.111, 0.108],
          [0.111, 0.108],
        ],
        f.near ? 12 : 7,
      );
      f.block(iron, [x, 0.319, z], [0.311, 0.278, 0.25], 0.027);
      f.lathe(
        rub,
        [s * 1.58, 0.511, m * 0.609],
        1,
        [
          [-0.102, 0.272],
          [-0.081, 0.298],
          [0.079, 0.298],
          [0.101, 0.272],
        ],
        f.n,
      );
      f.lathe(
        brushed,
        [s * 1.58, 0.613, m * 0.609],
        1,
        [
          [-0.034, 0.155],
          [0.054, 0.154],
        ],
        f.n,
      );
    }
    const side = (x: number, y: number): V => [
      x,
      y,
      s * (0.837 * pow(1 - pow(abs(x) / 1.884, 4.514), 0.222) - 0.214 * (y - 0.826) ** 2),
    ];
    if (f.near)
      for (let k = 0; k < 7; k++) {
        const path: V[] = [];
        for (let j = 0; j <= 31; j++) {
          const x = (j / 31 - 0.5) * (3.404 - 0.081 * k);
          path.push(
            side(
              x,
              0.606 + k * 0.078 + 0.028 * sin(7 * x + k * 1.354) + 0.014 * cos(4 * x - 0.783 * k),
            ),
          );
        }
        f.tube(timber(tint(0x775237, 1 + 0.186 * sin(k * 483))), path, 0.023, 6);
      }
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.769;
      f.block(iron, [x, 1.081, side(x, 1.081)[2]], [0.123, 0.116, 0.096], 0.015);
      f.pin(brass, x, 1.083, side(x, 1.081)[2] + 0.051 * s, 0.029);
      if (j === 3) continue;
      f.cord(
        canvas(0xc59d61),
        Array.from({ length: 12 }, (_, i) => {
          const u = i / 11;
          return add(side(x + u * 0.769, 1.064 - 0.128 * sin(u * PI)), [0, 0, s * 0.047]);
        }),
        0.021,
      );
    }
    f.block(brass, [0, 0.783, 0.874 * s], [0.372, 0.211, 0.032], 0.014);
    imprint(f, inkplate.address, [0, 0.783, 0.892 * s], 0.336, 0.173, s === 1 ? 0 : PI);
    // Painted cut face on the flume's ends.
    f.lathe(
      timber(0xb48954),
      [s * 1.846, 0.953, 0],
      0,
      [
        [-0.057, 0.345],
        [0.079, 0.319],
      ],
      n,
    );
    for (let j = 1; j <= 4; j++) {
      f.lathe(
        timber(tint(0x5a3c26, 1 + 0.113 * j)),
        [s * 1.846, 0.953, 0],
        0,
        [
          [s * 0.036, j * 0.07 + 0.006],
          [s * 0.085, j * 0.07 + 0.006],
          [s * 0.085, j * 0.07 - 0.006],
          [s * 0.032, j * 0.07 - 0.006],
        ],
        f.near ? 26 : 9,
        false,
        true,
      );
    }
  }
  // Moulded seats, ridged backrests, stainless handrails.
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.984;
    f.block(plastic(0x573e2c), [x, 0.629, 0], [0.636, 0.31, 1.039], 0.057);
    f.block(coated(0.817), [x, 0.819, 0], [0.672, 0.144, 1.076], 0.055);
    const back = new Construction(f.near, {});
    const h = i < 0 ? 1.169 : 0.827;
    back.block(coated(), [0, h * 0.5, 0], [0.149, h, 1.107], 0.061);
    for (let s of sides) {
      back.block(
        leather(0x443d31),
        [0.067, h * 0.481, s * 0.268],
        [0.117, h * 0.809, 0.496],
        0.054,
      );
      if (f.near)
        for (let j = -1; j <= 1; j++)
          back.block(
            leather(0x5c5240),
            [0.118, h * 0.481, s * 0.268 + j * 0.128],
            [0.032, h * 0.728, 0.061],
            0.014,
          );
    }
    if (i < 0 && f.near)
      for (const s of sides) {
        back.block(nickel, [-0.083, 0.864, s * 0.391], [0.026, 0.191, 0.202], 0.009);
        back.pin(iron, -0.096, 0.839, s * 0.392, 0.024, 0);
        back.pin(iron, -0.096, 0.928, s * 0.392, 0.012, 0);
      }
    f.put(back.g, [x - 0.291, 0.731, 0], 0, 0, 0.151);
    f.tube(
      brushed,
      [
        [x + 0.389, 0.938, -0.538],
        [x + 0.389, 1.273, -0.528],
        [x + 0.389, 1.338, -0.475],
        [x + 0.389, 1.338, 0.475],
        [x + 0.389, 1.273, 0.528],
        [x + 0.389, 0.938, 0.538],
      ],
      0.036,
      f.near ? 12 : 6,
    );
    f.lathe(
      tape,
      [x + 0.389, 1.338, 0],
      2,
      [
        [-0.311, 0.049],
        [0.311, 0.049],
      ],
      f.near ? 14 : 7,
    );
  }
  settle(f);
}
const smooth = (y: number) => ease((y - 0.51) / 0.58);
export const boatRide = boatspec('flume', 4, flume);
export function marina(a: Placement) {
  const { p, chapter, len } = a;
  if (p.type !== 'tank' || p.look !== 'logs') return false;
  const spot = along(a);
  if (chapter === 'ch6b' && len === 4) furnish(spot, boatRide, 0x8e492f);
  else if (chapter === 'ch6a' && len === 6 && p.color === 0x9b7b56)
    furnish(
      spot,
      rentals[a.seed > 0.469 ? 1 : 0],
      [0x41798b, 0xaa512c, 0xdda33e][floor(a.seed * 2.99)],
    );
  else return false;
  return true;
}
