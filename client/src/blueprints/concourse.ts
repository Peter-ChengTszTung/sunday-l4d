import { drink, bedroll } from './sundries';
import { F } from '../../../shared/level';

import { spec, form, Construction, furnish, timber, type Placement } from './surfaces';
import { nickel, brushed, pitch, trim } from './joinery';
import {
  tint,
  mixPaint,
  samplePath,
  spow,
  clamp,
  add,
  type Point,
  type V,
  type Section,
} from '../realism/forge';
import { ink, iron, brass, rub, paper, plastic, sides } from '../realism/supply';

import { leather, steel, seam } from '../realism/garments';
import { imprint, inkplate } from '../realism/imprint';
import { cushion, drape } from '../realism/linen';

const { sin, cos, max, PI } = Math;

import { along } from './surfaces';
import { linen, lacquer } from './bedding';
import { beam } from './cargo';
const vinyl = leather(0x252a32),
  warm = timber(0x93653f);
const tau = PI * 2;
function wheelchair(f: Construction) {
  const r = 0.314,
    z = -0.131;
  for (let s of sides) {
    const x = s * 0.307,
      p: V = [x, r, z];
    const n = f.near ? 40 : 16;
    f.lathe(
      rub,
      p,
      0,
      [
        [-0.024, 0.294],
        [-0.017, 0.309],
        [0, r],
        [0.017, 0.309],
        [0.024, 0.294],
        [0.014, 0.28],
        [-0.014, 0.28],
      ],
      n,
      false,
      true,
    );
    f.lathe(
      brushed,
      p,
      0,
      [
        [-0.017, 0.292],
        [0.017, 0.292],
        [0.013, 0.274],
        [-0.013, 0.274],
      ],
      n,
      false,
      true,
    );
    f.lathe(
      pitch,
      p,
      0,
      [
        [-0.049, 0.043],
        [0.056, 0.039],
      ],
      f.near ? 14 : 7,
    );
    const rim = (t: number, R: number, d: number): V => [
      x + s * d,
      r + R * cos(t * tau),
      z + R * sin(t * tau),
    ];
    seam(f, nickel, (t) => rim(t, 0.251, 0.059), n, 0.012);
    for (let i = 0; i < 5; i++)
      f.tube(iron, [rim(i / 5, 0.274, 0), rim(i / 5, 0.251, 0.059)], 0.006, 6);
    const count = f.near ? 30 : 10;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      f.tube(
        nickel,
        [rim(t + 0.06, 0.035, i % 2 ? 0.026 : -0.026), rim(t, 0.278, 0)],
        f.near ? 0.0023 : 0.004,
        4,
        false,
      );
    }
    if (f.near) {
      f.pin(nickel, x + s * 0.052, r, z, 0.027, 0);
      for (let i = 0; i < 4; i++)
        f.pin(
          iron,
          x + s * 0.057,
          r + 0.031 * cos((i * PI) / 2),
          z + 0.031 * sin((i * PI) / 2),
          0.004,
          0,
        );
    }
    const side = s * 0.231;
    f.tube(
      brushed,
      [
        [side, 0.341, 0.352],
        [side, 0.396, 0.314],
        [side, 0.405, -0.198],
        [side, 0.45, -0.24],
        [side, 0.956, -0.293],
        [side, 0.991, -0.338],
        [side, 0.993, -0.466],
      ],
      0.021,
      f.near ? 11 : 6,
    );
    f.tube(
      rub,
      [
        [side, 0.992, -0.333],
        [side, 0.993, -0.477],
      ],
      0.029,
      8,
    );
    f.tube(
      brushed,
      [
        [side, 0.329, z],
        [side, 0.223, z],
        [side, 0.209, 0.249],
        [side, 0.123, 0.286],
      ],
      0.019,
      8,
    );
    f.tube(
      nickel,
      [
        [side, 0.437, 0.193],
        [side, 0.637, 0.173],
        [side, 0.668, 0.139],
        [side, 0.675, -0.171],
        [side, 0.644, -0.242],
      ],
      0.014,
      9,
    );
    f.block(vinyl, [side, 0.671, -0.047], [0.06, 0.052, 0.368], 0.014);
    const g = new Construction(f.near, {});
    g.tube(
      brushed,
      [
        [0, 0.102, 0.013],
        [0, 0.101, -0.053],
        [0, 0.201, -0.056],
        [0, 0.211, 0],
      ],
      0.019,
      7,
    );
    g.lathe(
      rub,
      [0, 0.085, 0.031],
      0,
      [
        [-0.021, 0.077],
        [-0.014, 0.085],
        [0.014, 0.085],
        [0.021, 0.077],
      ],
      f.near ? 20 : 12,
    );
    g.lathe(
      brushed,
      [0, 0.085, 0.031],
      0,
      [
        [-0.027, 0.041],
        [0.027, 0.041],
      ],
      f.near ? 12 : 7,
    );
    f.put(g.g, [side, 0, 0.258], s === 1 ? -0.387 : -0.874);
    f.tube(
      iron,
      [
        [side, 0.398, 0.243],
        [side, 0.404, 0.352],
        [side, 0.376, 0.386],
        [side, 0.117, 0.507],
      ],
      0.022,
      f.near ? 10 : 6,
    );
    beam(f, rub, [side, 0.144, 0.524], [side - s * 0.179, 0.148, 0.521], 0.036, 0.191);
    if (f.near) {
      for (let j = -3; j <= 3; j++)
        f.block(iron, [side - s * 0.09, 0.164, 0.523 + j * 0.021], [0.142, 0.005, 0.006]);
      f.tube(
        chrome,
        [
          [side, 0.123, 0.507],
          [side, 0.081, 0.441],
        ],
        0.011,
        6,
      );
    }
    // Folding cross links.
    f.tube(
      nickel,
      [
        [side, 0.224, 0.024 + s * 0.021],
        [-side, 0.42, 0.024 + s * 0.021],
      ],
      0.017,
      7,
    );
  }
  f.tube(
    pitch,
    [
      [-0.352, 0.314, z],
      [0.352, 0.314, z],
    ],
    0.026,
    9,
  );
  f.surface(linen(0.911), f.near ? 18 : 6, f.near ? 8 : 2, (u, v) => [
    (u - 0.5) * 0.46,
    0.409 - 0.032 * sin(PI * u) + 0.004 * sin(13 * u + 3 * v),
    0.288 - 0.496 * v,
  ]);
  const back = (u: number, v: number): V => [
    (u - 0.5) * 0.461,
    0.428 + 0.439 * v,
    -0.242 - 0.052 * v - 0.043 * sin(PI * u) + 0.012 * sin(13 * u + v * 5),
  ];
  for (const reverse of [false, true])
    f.surface(linen(), f.near ? 21 : 7, f.near ? 11 : 4, back, { reverse });
  for (let j of [0, 1]) seam(f, vinyl, (t) => back(t, j), f.near ? 17 : 6, 0.009);
  if (f.near) {
    f.surface(
      linen(0.813),
      17,
      7,
      (u, v) => add(back(0.17 + 0.66 * u, 0.228 + 0.417 * v), [0, 0, -0.032 * v - 0.011]),
      { reverse: true },
    );
    f.block(white, [0, 0.641, -0.369], [0.196, 0.108, 0.005], 0.003);
    f.cross(plastic(0xb74431), 0, 0.641, -0.372, 0.086);
  }
}
const chrome = brushed,
  white = plastic(0xdacebc);

type Pattern = 'promenade' | 'park' | 'pew' | 'locker';
function slats(f: Construction, id: Pattern, w: number) {
  const prayer = id === 'pew',
    picnic = id === 'locker',
    park = id === 'park',
    n = f.near;
  const a = w * 0.5;
  const frame = prayer ? timber(0x6a412d) : steel(0x39423e);
  const lacquered = id === 'promenade';
  const plank = (l: number) =>
    lacquered ? lacquer(l) : timber(tint(prayer ? 0x846045 : picnic ? 0xaa8261 : 0x996340, l));
  const runs = prayer ? 3 : 6;
  const gap = 0.53 / runs;
  for (let j = 0; j < runs; j++) {
    const z = (j + 0.5) * gap - 0.265;
    const y = 0.439 + 0.23 * z * z;
    f.block(plank(0.952 + 0.045 * cos(j * 392)), [0, y, z], [w, 0.053, gap - 0.006], n ? 0.007 : 0);
    if (n) for (let i of sides) f.pin(iron, i * (a - 0.183), y + 0.028, z, 0.007, 1);
  }
  const supports = w > 2.69 ? [-1, 0, 1] : sides;
  for (let s of supports) {
    const x = (a - 0.182) * s;
    f.block(frame, [x, 0.396, 0.004], [0.074, 0.066, 0.592], n ? 0.009 : 0);
    if (prayer) {
      f.block(frame, [x, 0.232, -0.002], [0.126, 0.464, 0.524], n ? 0.026 : 0);
      f.block(frame, [x, 0.065, -0.03], [0.159, 0.13, 0.686], 0.009);
      f.block(frame, [x, 0.552, -0.026], [0.11, 0.168, 0.522], 0.021);
      f.block(plank(1), [x, 0.665, -0.051], [0.151, 0.078, 0.529], 0.028);
      if (n)
        for (const v of sides) {
          f.block(plank(0.81), [x + 0.063 * v, 0.464, -0.05], [0.036, 0.41, 0.341], 0.014);
        }
      beam(f, frame, [x, 0.509, -0.149], [x, 1.066, -0.361], 0.133, 0.127, 0.017);
    } else {
      const c = park ? frame : iron;
      for (let v of sides) {
        const z = 0.247 * v;
        f.block(c, [x, 0.021, z], [0.143, 0.042, 0.168], n ? 0.006 : 0);
        if (n) for (let m of sides) f.pin(brass, x + 0.054 * m, 0.043, z, 0.009, 1);
        f.tube(
          c,
          [
            [x, 0.024, z],
            [x, 0.132, z - 0.069 * v],
            [x, 0.249, z * 0.391],
            [x, 0.367, z * 0.932],
          ],
          0.042,
          n ? 10 : 5,
        );
        if (!picnic && n)
          beam(f, frame, [x, 0.263, z * 0.517], [x - s * 0.393, 0.385, z * 0.31], 0.029, 0.033);
      }
      if (!picnic) {
        f.tube(
          c,
          [
            [x, 0.331, -0.206],
            [x, 0.434, -0.271],
            [x, 0.611, -0.291],
            [x, 0.984, -0.38],
          ],
          0.038,
          n ? 12 : 6,
        );
        if (s || park) {
          const path: V[] = [
            [x, 0.352, 0.226],
            [x, 0.553, 0.226],
            [x, 0.66, 0.176],
            [x, 0.69, 0.068],
            [x, 0.696, -0.171],
            [x, 0.641, -0.296],
          ];
          f.tube(c, n ? samplePath(path, 4) : path, 0.026, n ? 10 : 6);
          f.block(park ? frame : warm, [x, 0.698, -0.043], [0.073, 0.047, 0.276], 0.018);
          if (n) f.pin(brass, x, 0.365, 0.228, 0.024, 0);
        }
      }
    }
  }
  f.block(frame, [0, 0.342, -0.123], [w - 0.32, 0.079, 0.07], n ? 0.009 : 0);
  if (picnic) return;
  for (let j = 0; j < 5; j++) {
    const y = 0.549 + 0.11 * j,
      z = -0.211 - 0.212 * (y - 0.549);
    const g = new Construction(n, {});
    g.block(plank(0.923 + 0.071 * sin(j * 65.41)), [0, 0, 0], [w, 0.102, 0.05], n ? 0.007 : 0);
    if (n) for (let s of sides) g.pin(chrome, s * (a - 0.181), 0, 0.028, 0.009);
    f.put(g.g, [0, y, z], 0, -0.208);
  }
  if (prayer) {
    f.block(trim, [0, 0.989, -0.32], [w + 0.013, 0.076, 0.097], 0.011);
    f.block(frame, [0, 0.507, -0.361], [w - 0.517, 0.052, 0.229], 0.003);
    f.block(frame, [0, 0.567, -0.47], [w - 0.491, 0.139, 0.027], 0.004);
    for (let j = 0; j < 6; j++) {
      const x = (j - 2.5) * 0.385;
      const g = new Construction(n, {});
      g.block(leather(j % 2 ? 0x3c3932 : 0x782c2e), [0, 0.126, 0], [0.166, 0.244, 0.046], 0.007);
      g.block(paper(0xa99a78), [-0.011, 0.123, 0], [0.154, 0.233, 0.033], 0.006);
      if (n) {
        g.stamp(brass, 0, 0.152, -0.024, 0.052, 0.006);
        g.stamp(brass, 0, 0.138, -0.025, 0.006, 0.082);
      }
      f.put(g.g, [x, 0.534, -0.404], 0, 0.117, 0.101 * sin(j * 7.37));
    }
  } else if (n) {
    const x = w * 0.123;
    f.block(brass, [x, 0.88, -0.249], [0.328, 0.076, 0.024], 0.005);
    for (let i of sides) f.pin(iron, x + 0.134 * i, 0.88, -0.236, 0.007);
    f.print(ink, '1927  1996', x, 0.88, -0.234, 0.022);
  }
}

const make = (id: string, w: number, h: number, d: number, b: (f: Construction) => void) =>
  spec(id, ['bench'], {}, 11, form('fitting', [0, h * 0.5, 0], [w, h, d], b));
export const chairs = [
  make('wheelchair', 0.88, 1.046, 1.37, wheelchair),
  make('hymnal', 3.97, 1.174, 1.113, (f) => slats(f, 'pew', 3.85)),
  make('lockers', 1.966, 0.583, 0.727, (f) => slats(f, 'locker', 1.83)),
  make('park', 2.493, 1.092, 0.897, (f) => slats(f, 'park', 2.389)),
  make('promenade', 2.475, 1.082, 0.871, (f) => slats(f, 'promenade', 2.301)),
];

// Broad box cushions retain a rounded cord even at the worn corners.
// Local Y is normal to the cover, so seats and backs share the tailoring.
function bolster(
  f: Construction,
  p: Point,
  w: number,
  d: number,
  h: number,
  angle: number,
  k: number,
  shade: number,
) {
  const g = new Construction(f.near, {});
  const a = w * 0.5,
    b = d * 0.5,
    c = h * 0.5;
  const n = f.near ? 44 : 16;
  const slump = k === 1 ? 0.057 : 0.014;
  const panel = (x: number, z: number, s: number): V => {
    const u = x / a,
      v = z / b;
    const edge = sin(u * 9.31 + 1.02 * k) * 0.006 + sin(v * 6.91 + 0.48 * k) * 0.006;
    return [
      x + 0.002 * sin(z * 9 + k),
      s +
        0.06 * edge -
        (0.19 + 0.81 * clamp(s / c)) * slump * max(0, 1 - u * u) * max(0, 1 - v * v) +
        edge,
      z + 0.001 * sin(x * 9 - k),
    ];
  };
  const arc: Section[] = [
    [-c, a - 0.061, b - 0.05, 0, 0, 0.381],
    [-c + 0.024, a - 0.013, b - 0.013, 0, 0, 0.264],
    [0, a, b, 0, 0, 0.196],
    [c * 0.574, a - 0.008, b - 0.008, 0, 0, 0.196],
    [c * 0.847, a - 0.022, b - 0.022, 0, 0, 0.21],
    [c, a - 0.068, b - 0.052, 0, 0, 0.243],
    [c * 1.05, a * 0.671, b * 0.716, 0, 0, 0.398],
    [c * 1.14, a * 0.273, b * 0.34, 0, 0, 0.439],
  ];
  if (f.near)
    g.loft(
      (u, v) => linen((0.773 + 0.222 * v + 0.027 * sin(u * tau * 13 + k)) * shade),
      arc,
      n,
      true,
      ([x, y, z]) => panel(x, z, y),
    );
  else g.block(linen(shade), [0, 0, 0], [w, h, d], 0.055);
  if (f.near) {
    for (let j of [1, 4]) {
      const [height, xr, zr, , , curve] = arc[j];
      seam(
        g,
        linen(0.773 * shade),
        (t) =>
          panel(
            (xr + 0.003) * spow(sin(t * tau), curve!),
            (zr + 0.003) * spow(cos(t * tau), curve!),
            height,
          ),
        44,
        0.005,
      );
    }
  }
  f.put(g.g, p, 0, angle);
}
function settee(f: Construction, diner: boolean, wear = 0) {
  const w = diner ? 2.547 : 2.571,
    d = 0.922,
    edge = diner ? 0.066 : 0.215;
  const a = w * 0.5,
    b = d * 0.5;
  for (let s of sides)
    for (let v of sides) {
      f.lathe(
        trim,
        [(a - 0.146) * s, 0, v * (b - 0.113)],
        1,
        [
          [0, 0.037],
          [0.079, 0.072],
          [0.116, 0.074],
        ],
        f.near ? 13 : 7,
      );
      f.block(brass, [(a - 0.146) * s, 0.088, v * (b - 0.113)], [0.131, 0.041, 0.123], 0.012);
    }
  f.block(timber(0x513621), [0, 0.121, 0], [w - 0.09, 0.071, d - 0.097], f.near ? 0.018 : 0);
  f.block(linen(0.721), [0, 0.226, 0], [w, 0.197, d], f.near ? 0.047 : 0.021);
  f.block(linen(0.787), [0, 0.612, -0.378], [w - 0.035, 0.767, 0.183], f.near ? 0.054 : 0.037);
  for (let s of sides) {
    const x = s * (a - edge * 0.5);
    f.block(linen(0.831), [x, 0.437, 0.041], [edge, 0.427, 0.772], 0.027);
    if (!diner) {
      f.lathe(
        linen(0.912),
        [x, 0.633, 0.022],
        2,
        [
          [-0.398, 0.112],
          [0.358, 0.122],
          [0.413, 0.125],
          [0.438, 0.097],
        ],
        f.near ? 20 : 9,
      );
      if (f.near) {
        f.lathe(
          linen(0.677),
          [x, 0.633, 0.429],
          2,
          [
            [-0.007, 0.126],
            [0.008, 0.121],
          ],
          17,
        );
        f.pin(brass, x, 0.637, 0.462, 0.023);
      }
    }
  }
  const parts = 3,
    m = (w - edge * 2) / parts;
  for (let i = 0; i < 3; i++) {
    const center = (i - 1) * m;
    bolster(f, [center, 0.397, 0.106], m - 0.009, 0.747, 0.184, -0.046, i, diner ? 0.895 : 0.987);
    bolster(
      f,
      [center, 0.716, -0.213],
      m - 0.006,
      0.579,
      0.204,
      1.389,
      i + 8,
      diner ? 0.92 : 0.962,
    );
  }
  if (!diner) {
    if (f.near) {
      for (let j = 0; j < 39; j++) f.pin(brass, (j - 19) * 0.062, 0.181, 0.462, 0.006);
      if (!wear) {
        const sign = new Construction(f.near, {});
        sign.block(paper(0xe3dec9), [0, 0, 0], [0.389, 0.237, 0.003]);
        imprint(sign, inkplate.rule, [0, 0, 0.003], 0.384, 0.233);
        for (let s of sides) {
          const x = 0.131 * s,
            tape = paper(0xcfb579);
          sign.block(tape, [x, 0.103, 0.006], [0.024, 0.041, 0.002]);
          sign.face(tape, [
            [x - 0.012, 0.122, 0.006],
            [x + 0.012, 0.122, 0.006],
            [x + 0.01, 0.156, -0.036],
            [x - 0.014, 0.156, -0.036],
          ]);
        }
        f.put(sign.g, [0.677, 0.74, -0.093], 0, -0.181, -0.074);
        drape(f, 0x496572, [-0.737, 0.503, 0.282], 0.52, 0.221, 0.356, 2);
      } else if (wear === 1) {
        drink(f, [0.747, 0.489, 0.227], 0.816, 0x747e8c, 'tin', 0.29, true);
        drink(f, [0.579, 0.488, 0.168], -0.367, 0x747e8c, 'tin');
      } else if (wear === 2) {
        drape(f, 0x89574e, [0.183, 0.481, 0.284], 0.736, 0.196, 0.368, 8);
      }
    }
    if (wear === 2) {
      bedroll(f, [-0.63, 0.481, 0.122], 0.412, 0x5a5443, 0.163, 0.772);
      return;
    }
    if (wear > 0) return;
    const g = new Construction(f.near, {});
    cushion(g, 0x9d91b7, [0, 0, 0], [0.507, 0.226, 0.487], 0, 0.117, 4, f.near ? 1 : 0, true);
    f.put(g.g, [-0.783, 0.685, 0.091], 0.423, 1.064, -0.329);
  }
}
export const seats = [
  make('drivers', 2.645, 1.13, 1.09, (f) => settee(f, false)),
  make('banquette', 2.671, 1.088, 1.09, (f) => settee(f, true)),
  ...[1, 2, 3].map((w) => make('drivers-' + w, 2.645, 1.13, 1.09, (f) => settee(f, false, w))),
];

export function concourse(raw: Placement) {
  const { p, len, seed, dressing, area, chapter } = raw;
  if (p.type !== 'bench') return false;
  if (p.look === 'sofa') {
    const a = { ...raw, yaw: p.w > p.d ? PI : PI * 0.5 };
    for (let s of sides)
      furnish(
        a,
        seats[p.w > p.d ? (s === 1 ? 0 : 2) : s === 1 ? 3 : 4],
        mixPaint(p.color ?? 0xbf933d, 0x644d2f, p.w > p.d ? 0.333 : 0.527),
        s * 1.442,
        s * 0.036,
        0,
        0.039 * s,
      );
    return true;
  }
  if (p.look) return false;
  if (chapter === 'ch2' && p.color === 0x54506e && len === 2) {
    const a = along(raw);
    furnish(a, chairs[0], 0x3a4462, 0.034, 0.094, 0, 0.851 * seed - 0.311);
    return true;
  }
  if (chapter === 'ch2' && raw.floor === F.WOOD && (p.lv ?? 0) === 0 && len >= 3.9) {
    furnish({ ...raw, yaw: PI }, chairs[1], 0x9e7e54);
    return true;
  }
  let a = along(raw);
  const booth = dressing === 'diner' || area === 'diner' || area === 'pizzeria';
  const changing =
    dressing === 'retail' ||
    area === 'retail' ||
    area === 'wardrobe' ||
    p.color === 0xb5894f ||
    (p.d === 1 && p.z === 27 && chapter === 'ch6a');
  const marine =
    dressing === 'boardwalk' || chapter === 'ch6b' || chapter === 'ch6a' || chapter === 'ch5b';
  let c = marine
    ? mixPaint(p.color ?? 0x6a8a8a, 0x5f513b, 0.426)
    : booth
      ? mixPaint(p.color ?? 0x853e30, 0x70392f, 0.67)
      : 0x94764b;
  if (booth && !changing) {
    furnish(a, seats[1], c, 0, 0, 0, 0, (len - 0.214) / 2.603);
    return true;
  }
  const n = len > 3.31 ? 2 : 1,
    run = len / n;
  const stock = changing ? chairs[2] : marine ? chairs[4] : chairs[3];
  const scale = (run - 0.157) / (changing ? 1.848 : marine ? 2.302 : 2.389);
  for (let j = 0; j < n; j++) furnish(a, stock, c, (j + 0.5 - n * 0.5) * run, 0, 0, 0, scale);
  return true;
}
