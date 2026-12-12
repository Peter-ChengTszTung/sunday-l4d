import { spec, form, Construction, furnish, type Placement } from './surfaces';
import { brushed } from './joinery';
import { M, mixPaint, type Point, type Paint, type V } from '../realism/forge';
import { Supply, iron, rub, sides } from '../realism/supply';

const { sin, cos, abs, round, min, max, PI, ceil } = Math;
import { industrial, livery, blackIron, ash, railYellow } from './bogie';
import { beam } from './cargo';
import { staple } from './hillline';
import { access, brakeWheel } from './wagons';
import { number } from './shipping';

const tau = 2 * PI;
const vin = industrial(0x725582),
  white = industrial(0xcac5b4),
  red = industrial(0xa43a2f),
  edge = industrial(0x555959);

// Industrial fittings share full-size rings, bolted flanges and
// lifting handles. Horizontal pipe axes look out of the local +Z face.
export function rim(
  f: Supply,
  c: Paint,
  p: Point,
  r: number,
  w: number,
  d: number,
  n: number,
  axis: 0 | 1 | 2 = 1,
) {
  f.lathe(
    c,
    p,
    axis,
    f.near
      ? [
          [-w / 2, r - 0.009],
          [-w * 0.43, r + d * 0.617],
          [-w * 0.247, r + d],
          [w * 0.247, r + d],
          [w * 0.43, r + d * 0.617],
          [w / 2, r - 0.009],
        ]
      : [
          [-w / 2, r + d],
          [w / 2, r + d],
        ],
    n,
    false,
  );
}
export function hatch(f: Construction, p: Point, r: number, c: Paint = edge, pipe = false) {
  const n = f.near ? 32 : 12;
  const [x, y, z] = p;
  f.lathe(
    ash,
    p,
    2,
    [
      [-r * 0.58, r * 0.87],
      [0, r * 0.899],
    ],
    n,
  );
  f.lathe(
    c,
    p,
    2,
    [
      [-r * 0.15, r * 0.94],
      [-r * 0.093, r],
      [0, r],
      [0.017, r * 0.941],
    ],
    n,
  );
  f.lathe(
    rub,
    p,
    2,
    [
      [0.013, r * 0.93],
      [0.04, r * 0.93],
    ],
    n,
  );
  f.lathe(
    c,
    p,
    2,
    [
      [0.031, r],
      [0.069, r],
      [0.084, r * 0.92],
    ],
    n,
  );
  if (!pipe) {
    f.lathe(
      c,
      p,
      2,
      [
        [0.081, r * 0.784],
        [0.121, r * 0.703],
        [0.164, r * 0.24],
      ],
      n,
    );
    if (f.near)
      for (const s of sides) {
        staple(
          f,
          [x + r * 0.322 * s, y - 0.265 * r, z + 0.126],
          [x + r * 0.322 * s, y + 0.265 * r, z + 0.126],
          [0, 0, 0.114],
          brushed,
          0.019,
        );
      }
  }
  if (!f.near) return;
  const count = r > 0.26 ? 16 : 8;
  for (let i = 0; i < count; i++) {
    const a = (tau * (i + 0.5)) / count;
    const q: V = [x + sin(a) * r * 0.839, y + cos(a) * r * 0.839, z + 0.082];
    f.lathe(
      brushed,
      q,
      2,
      [
        [-0.021, 0.021],
        [0.026, 0.02],
      ],
      6,
    );
    f.pin(blackIron, q[0], q[1], q[2] + 0.025, 0.012);
  }
}
const cageYaw = PI * 0.75;
function climb(f: Construction, r: number, H: number, cage: boolean) {
  const z = r + 0.159;
  const a = new Construction(f.near, {});
  access(a, 0, 0.237, z, 0.494, H - 0.124, blackIron);
  for (let x of [-0.242, 0.242]) {
    for (let y = 0.373; y < H - 0.08; y += 1.356) {
      a.block(ash, [x, y, z - 0.128], [0.043, 0.069, 0.248], 0.004);
      a.block(ash, [x, y, z - 0.171], [0.152, 0.136, 0.068]);
    }
    if (cage) {
      a.tube(
        railYellow,
        [
          [x, H - 0.121, z],
          [x, H + 0.636, z],
          [x, H + 0.814, z - 0.066],
          [x, H + 0.884, z - 0.204],
          [x, H + 0.884, z - 0.396],
        ],
        0.029,
        f.near ? 10 : 5,
      );
    }
  }
  if (cage) {
    const count = ceil((H - 1.62) / 0.898);
    const lo = 2.459,
      hi = H + 0.713;
    const arc = (a: number, y: number): V => [0.394 * sin(a), y, z + 0.306 + 0.407 * cos(a)];
    for (let j = 0; j <= count; j++) {
      const y = lo + ((hi - lo) * j) / count;
      a.surface(j === 0 || j === count ? railYellow : ash, f.near ? 21 : 11, 2, (u, v) => {
        const t = (u - 0.5) * 4.84;
        const p = arc(t, y + (v - 0.5) * 0.056);
        const d = [-0.019, 0.008, -0.019][round(v * 2)];
        return [p[0] + d * sin(t), p[1], p[2] + d * cos(t)];
      });
    }
    for (let j = -3; j <= 3; j++) {
      const p = arc(j * 0.792, lo),
        q = arc(j * 0.792, hi);
      beam(a, j % 2 === 0 ? ash : industrial(0x927c4c), p, q, 0.026, 0.027);
    }
  }
  f.put(a.g, [0, 0, 0], cage ? cageYaw : PI * 0.5);
}
function handrail(f: Supply, r: number, h: number, start = -PI / 2, span = PI * 2) {
  const s = ceil((r * abs(span)) / 1.381);
  const at = (a: number, y: number): V => [r * sin(a), h + y, r * cos(a)];
  for (let j = 0; j <= (span >= tau ? s - 1 : s); j++) {
    const a = start + (span * j) / s;
    f.tube(
      j === 0 || j === s ? railYellow : edge,
      [at(a, -0.041), at(a, 1.018)],
      0.03,
      f.near ? 9 : 5,
    );
    if (f.near) f.block(edge, at(a, 0.022), [0.12, 0.08, 0.13], 0.006);
  }
  const n = f.near ? max(16, s * 3) : max(10, s);
  for (let y of [0.532, 1.008]) {
    const path = Array.from({ length: n + 1 }, (_, j) => at(start + (span * j) / n, y));
    f.tube(y > 0.66 ? railYellow : edge, path, y > 0.66 ? 0.028 : 0.021, f.near ? 8 : 4, false);
  }
}
function roof(
  f: Construction,
  r: number,
  H: number,
  n: number,
  h: number,
  wine: boolean,
  cage: boolean,
) {
  // Rim plate and jointed walkway stop the smooth shell short of
  // the rain cap. A hatch and return manifold emerge above the dome.
  const lip = 0.071;
  const floor = H + 0.043;
  const band = wine ? vin : edge;
  const dn = f.near ? 11 : 5;
  const shape: [number, number][] = [
    [H - 0.113, r - 0.052],
    [H, r],
  ];
  for (let j = 1; j < dn; j++) {
    const a = (PI * 0.5 * j) / dn;
    shape.push([H + h * sin(a), r * cos(a)]);
  }
  shape.push([H + h, r * 0.079]);
  f.lathe(livery(0.92), [0, 0, 0], 1, shape, n);
  rim(f, band, [0, H, 0], r, 0.127, lip, n);
  if (cage) {
    f.lathe(
      ash,
      [0, floor, 0],
      1,
      [
        [-0.037, r - 0.312],
        [-0.041, r + 0.126],
        [0, r + 0.126],
        [0, r - 0.332],
      ],
      n,
      false,
      true,
    );
    const gap = 0.367 / r;
    handrail(f, r + 0.074, floor, cageYaw + gap, tau - gap * 2);
    if (f.near) {
      for (let i = 0; i < round(r * 3.3); i++) {
        const a = (i * tau) / round(r * 3.3);
        const path = Array.from({ length: dn }, (_, j): V => {
          const b = (PI * 0.5 * (j + 0.127)) / (dn + 0.451);
          return [r * cos(b) * sin(a), H + h * sin(b), r * cos(b) * cos(a)];
        });
        f.tube(livery(0.687), path, 0.018, 5);
      }
    }
  }
  const t = H + h;
  f.lathe(
    blackIron,
    [0, t, 0],
    1,
    [
      [-0.099, 0.228],
      [0.061, 0.228],
      [0.064, 0.262],
      [0.094, 0.274],
    ],
    f.n,
  );
  f.lathe(
    brushed,
    [0, t, 0],
    1,
    [
      [0.09, 0.223],
      [0.115, 0.211],
      [0.118, 0.069],
    ],
    f.n,
  );
  const x = -r * 0.792;
  const y = H + (cage ? 0.473 : 0.051);
  f.lathe(
    ash,
    [x, y, 0],
    1,
    [
      [-0.481, 0.156],
      [0.012, 0.156],
      [0.073, 0.191],
    ],
    f.n,
  );
  f.lathe(
    blackIron,
    [x, y, 0],
    1,
    [
      [0.043, 0.181],
      [0.087, 0.223],
      [0.146, 0.079],
    ],
    f.n,
  );
}
function service(f: Construction, r: number, H: number, wine: boolean) {
  const a = new Construction(f.near, {}),
    c = wine ? vin : ash;
  // Sight glass with isolation valves, a cabinet, supply elbow and dial.
  const z = r + 0.141;
  a.block(blackIron, [0, 0.151, z - 0.061], [0.399, 0.302, 0.329], 0.019);
  const h = H - 0.214;
  a.lathe(
    c,
    [0, 0, z],
    1,
    [
      [0.289, 0.105],
      [h, 0.105],
    ],
    a.n,
  );
  const elbow: V[] = Array.from({ length: f.near ? 8 : 4 }, (_, j) => {
    const t = ((j / (f.near ? 7 : 3)) * PI) / 2;
    return [0, h - 0.014 + 0.173 * sin(t), z - 0.173 * (1 - cos(t))];
  });
  a.tube(c, [...elbow, [0, h + 0.159, z - 0.317]], 0.104, f.n);
  for (let y of [0.344, 0.581, 1.148, h - 0.52, h - 0.172]) {
    a.lathe(
      iron,
      [0, y, z],
      1,
      [
        [-0.037, 0.134],
        [-0.028, 0.153],
        [0.03, 0.153],
        [0.036, 0.139],
      ],
      a.n,
    );
    a.block(ash, [0, y, z - 0.143], [0.097, 0.049, 0.263]);
  }
  const d = wine ? red : railYellow;
  a.lathe(
    iron,
    [0, 0.848, z],
    2,
    [
      [-0.064, 0.076],
      [0.092, 0.067],
      [0.125, 0.089],
      [0.156, 0.089],
      [0.159, 0.053],
      [0.23, 0.051],
    ],
    a.n,
  );
  brakeWheel(a, [0, 0.848, z + 0.24], 0.188, d);
  a.block(edge, [0.33, 1.27, z - 0.108], [0.324, 0.751, 0.212], a.near ? 0.022 : 0);
  a.block(industrial(0xb2ae9c), [0.33, 1.27, z + 0.014], [0.311, 0.727, 0.061], 0.006);
  if (a.near) {
    a.dial(0.333, 1.435, z + 0.046, 0.118, 0.673, true);
    a.serial(0.318, 1.138, z + 0.046);
    a.pin(red, 0.374, 1.011, z + 0.068, 0.026);
    a.pin(rub, 0.275, 1.011, z + 0.068, 0.026);
    a.cord(
      rub,
      [
        [0.373, 0.937, z],
        [0.33, 0.774, z - 0.01],
        [0.277, 0.631, z + 0.03],
        [0.24, 0.511, z - 0.042],
        [0.06, 0.394, z],
      ],
      0.016,
    );
  }
  const shaft = h - 1.173;
  a.block(ash, [-0.309, 1.08 + shaft * 0.5, z - 0.092], [0.19, shaft, 0.123]);
  a.block(white, [-0.309, 1.081 + shaft * 0.5, z - 0.014], [0.173, shaft - 0.048, 0.067]);
  a.block(d, [-0.325, 1.121 + shaft * 0.283, z + 0.027], [0.053, shaft * 0.556, 0.023]);
  if (a.near) {
    for (let j = 0; j < shaft * 12 - 1; j++) {
      a.block(
        blackIron,
        [-0.263, 1.163 + j / 12, z + 0.024],
        [j % 5 === 0 ? 0.067 : 0.037, 0.015, 0.026],
      );
    }
    for (let y of [1.123, h - 0.167])
      a.block(blackIron, [-0.307, y, z - 0.16], [0.203, 0.098, 0.183], 0.008);
  }
  // Placed on a diagonal where the corner of the footprint gives
  // room for a handwheel without sticking into adjacent walk lanes.
  f.put(a.g, [0, 0, 0], -PI * 0.24);
  const b = new Construction(f.near, {});
  hatch(b, [0, 1.088, r + 0.072], min(0.513, 0.184 * r), livery(0.697));
  if (b.near) {
    b.block(ash, [0, 1.92, r + 0.016], [0.784, 0.248, 0.083], 0.017);
    number(b, 0, 1.927, r + 0.065, 0.707);
  }
  f.put(b.g, [0, 0, 0], PI * 0.186);
}

function vertical(f: Construction, w: number, inside: boolean) {
  const r = w * 0.5 - 0.241,
    H = inside ? 3.237 : min(8.891, w + 1.364);
  const n = f.near ? round(46 + r * 10) : round(15 + r * 3);
  const wine = w === 12 || (inside && w === 8);
  const stripe = wine ? vin : industrial(0x35515e);
  const line = wine ? industrial(0xa2889d) : industrial(0xc2964e);
  // Reinforced foundation, grouted baseplate and toe clips.
  f.lathe(
    [0x766e60, M.stone],
    [0, 0, 0],
    1,
    [
      [0, r + 0.154],
      [0.226, r + 0.154],
      [0.273, r + 0.104],
    ],
    n,
  );
  f.lathe(
    ash,
    [0, 0, 0],
    1,
    [
      [0.251, r + 0.031],
      [0.271, r + 0.092],
      [0.323, r + 0.092],
      [0.346, r + 0.051],
    ],
    n,
  );
  f.lathe(
    livery(),
    [0, 0, 0],
    1,
    [
      [0.315, r - 0.022],
      [0.371, r],
      [H - 0.013, r],
    ],
    n,
  );
  f.lathe(
    stripe,
    [0, 0, 0],
    1,
    [
      [0.332, r + 0.018],
      [0.539, r + 0.018],
    ],
    n,
    false,
  );
  const clipN = round(r * 6.443);
  if (f.near)
    for (let j = 0; j < clipN; j++) {
      const a = (j * tau) / clipN;
      const x = sin(a) * (r + 0.059),
        z = cos(a) * (r + 0.059);
      f.lathe(
        blackIron,
        [x, 0.323, z],
        1,
        [
          [-0.013, 0.033],
          [0.037, 0.033],
          [0.041, 0.016],
          [0.061, 0.016],
        ],
        6,
      );
    }
  const courses = inside ? 2 : round(H / 1.693);
  for (let i = 1; i < courses; i++) {
    const y = 0.372 + ((H - 0.372) * i) / courses;
    rim(f, livery(0.822), [0, y, 0], r, 0.073, 0.024, n);
  }
  const h = inside ? 0.273 : 0.526;
  f.lathe(
    stripe,
    [0, H, 0],
    1,
    [
      [-h - 0.293, r + 0.013],
      [-0.293, r + 0.013],
    ],
    n,
    false,
  );
  f.lathe(
    line,
    [0, H, 0],
    1,
    [
      [-h - 0.427, r + 0.016],
      [-h - 0.356, r + 0.016],
    ],
    n,
    false,
  );
  if (f.near) {
    for (let i = 0; i < courses; i++) {
      const m = round(r * 2.019);
      for (let j = 0; j < m; j++) {
        const a = (tau * (j + (i % 2) * 0.537)) / m;
        const x = r * sin(a),
          z = r * cos(a);
        const y = 0.378 + ((H - 0.372) * i) / courses;
        const top = min(H - h - 0.42, y + (H - 0.372) / courses);
        if (top > y + 0.1)
          f.tube(
            livery(0.824),
            [
              [x, y, z],
              [x, top, z],
            ],
            0.015,
            5,
            false,
          );
      }
    }
  }
  if (w === 12) {
    // Seat the chapter's original SNOOZLE/HUSH plates onto brackets
    // at the survey coordinates shared with the sign painter in world.ts.
    for (const x of [-0.964, 0.964])
      for (const y of [4.881, 5.684]) {
        f.block(ash, [x, y, r - 0.043], [0.091, 0.061, 0.291], 0.008);
      }
    for (const x of [-1.155, 1.155])
      f.block(industrial(0x463e4c), [x, 5.25, r + 0.015], [0.041, 1.318, 0.126]);
  }
  climb(f, r, H, !inside);
  service(f, r, H, wine);
  roof(f, r, H, n, inside ? 0.423 : min(1.213, r * 0.265), wine, !inside);
  f.orient();
}
export const diameters = [
  [4, false],
  [4, true],
  [6, false],
  [8, true],
  [8, false],
  [12, false],
] as const;
export const silos = diameters.map(([d, inside]) => {
  const h = inside ? 3.88 : min(10.334, d + 2.681);
  return spec(
    'silo-' + d + (inside ? '-low' : ''),
    ['tank'],
    {},
    d > 6 ? 29 : 18,
    form('vessel', [0, h * 0.5, 0], [d, h, d], (f) => vertical(f, d, inside)),
  );
});
export function storage(a: Placement) {
  const { p, len } = a;
  if (p.type !== 'tank' || p.look || p.w !== p.d) return false;
  const low = a.height !== undefined && a.height < 5;
  const i = diameters.findIndex(([d, capped]) => d === len && low === capped);
  if (i < 0) return false;
  const base = mixPaint(
    p.color ?? 0x9d9991,
    len === 12 || (len === 8 && low) ? 0xb7b3a9 : 0x837b70,
    0.489 + a.seed * 0.124,
  );
  furnish({ ...a, yaw: 0 }, silos[i], base);
  return true;
}
