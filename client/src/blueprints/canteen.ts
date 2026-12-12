// Remains of a late meal. Every plate, napkin and bottle can be placed
// at a counter, in a café booth or on a balcony table in world units.
import { hash2 } from '../../../shared/level';
import { spec, form, furnish, coated, glass, porcelain, timber, type Placement } from './surfaces';
import { nickel, brushed, pitch, trim, mug, documentPile } from './joinery';
import { tint, mixPaint, samplePath, add, type Point, type Paint, type V } from '../realism/forge';
import { Supply, iron, brass, rub, paper, chalk, plastic, sides } from '../realism/supply';

import { leather } from '../realism/garments';
import { imprint, inkplate } from '../realism/imprint';

import { drink } from './sundries';
const { sin, cos, abs, sqrt, round, PI } = Math;

import { along } from './surfaces';
import { lacquer } from './bedding';
const bone = porcelain(0xd1c6a8),
  cafe = plastic(0x415954);
const caramel = glass(0x522d18);
export function puddle(f: Supply, c: Paint, p: Point, yaw: number, len: number, w: number, k = 0) {
  if (!f.near) return;
  const n = 33;
  const edge: V[] = [];
  for (let j = 0; j < n; j++) {
    const a = (j * 2 * PI) / n;
    const r = 1 + 0.14 * sin(5 * a + k * 13) + 0.12 * sin(3 * a + 21 * k) + 0.044 * sin(11 * a);
    const x = sin(a) * r * len,
      z = cos(a) * w * r;
    edge.push([
      p[0] + x * cos(yaw) + z * sin(yaw),
      p[1] + 0.0011,
      p[2] - x * sin(yaw) + z * cos(yaw),
    ]);
  }
  const mid = f.vertex([p[0], p[1] + 0.00195, p[2]], [0, 1, 0], c);
  const vs = edge.map((q) => f.vertex(q, [0, 1, 0], c));
  for (let j = 0; j < n; j++) f.tri(mid, vs[j], vs[(j + 1) % n]);
  for (let j = 0; j < 11; j++) {
    const a = j * 53.42 + k * 0.847,
      r = 1.154 + 0.46 * abs(sin(j * 4.98 + k));
    const x = sin(a) * len * r,
      z = cos(a) * w * r,
      s = 0.007 + 0.0049 * sin(j + 1.81);
    f.oval(
      c,
      [p[0] + x * cos(yaw) + z * sin(yaw), p[1] + 0.001, p[2] - x * sin(yaw) + z * cos(yaw)],
      [s, 0.00079, s * (1 + 0.39 * sin(j))],
      7,
      3,
    );
  }
}
export function cutlery(f: Supply, p: Point, yaw: number, spoon = false) {
  if (!f.near) return;
  const g = new Supply(true);
  g.tube(
    brushed,
    [
      [0, 0.0039, 0.104],
      [0, 0.0037, 0.086],
      [0, 0.0028, -0.007],
      [0, 0.008, -0.044],
      [0, 0.006, -0.063],
    ],
    [0.0048, 0.0053, 0.0037, 0.0032, 0.0039],
    9,
  );
  if (spoon) {
    for (const s of sides)
      g.surface(
        brushed,
        11,
        4,
        (u, v) => {
          const a = 2 * PI * u,
            r = v * 0.893 + 0.107;
          return [
            0.019 * sin(a) * r,
            0.001 + 0.009 * r * r + s * 0.0006,
            -0.084 + 0.024 * cos(a) * r,
          ];
        },
        { loop: true, reverse: s > 0 },
      );
  } else {
    g.block(brushed, [0, 0.0064, -0.065], [0.023, 0.003, 0.013], 0.001);
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.006;
      g.tube(
        nickel,
        [
          [x, 0.006, -0.069],
          [x, 0.0061, -0.086],
          [x, 0.012, -0.108],
        ],
        [0.00176, 0.00149, 0.000627],
        6,
      );
    }
  }
  f.put(g.g, add(p, [0, 0.00174, 0]), yaw);
}
export function dish(f: Supply, p: Point, w = 1, stain = 0, turned = 0.417) {
  const m = f.near ? 36 : 12;
  const a = new Supply(f.near);
  a.lathe(
    bone,
    [0, 0, 0],
    1,
    f.near
      ? [
          [0.002, 0.069],
          [0, 0.073],
          [0.0009, 0.076],
          [0.005, 0.078],
          [0.007, 0.102],
          [0.021, 0.137],
          [0.024, 0.142],
          [0.027, 0.141],
          [0.028, 0.137],
          [0.013, 0.104],
          [0.011, 0.09],
        ]
      : [
          [0, 0.073],
          [0.022, 0.141],
          [0.028, 0.141],
          [0.011, 0.093],
        ],
    m,
  );
  if (f.near) {
    a.lathe(
      cafe,
      [0, 0, 0],
      1,
      [
        [0.0267, 0.135],
        [0.0256, 0.131],
      ],
      m,
      false,
    );
    if (stain) {
      puddle(
        a,
        stain === 1 ? glass(0x87351e) : caramel,
        [-0.008, 0.0116, 0.009],
        0.327,
        0.053,
        0.031,
        stain,
      );
      for (let j = 0; j < 21; j++) {
        const t = hash2(j, stain),
          r = 0.085 * sqrt(hash2(7 * j + 9, 46)),
          u = j * 2.4;
        a.oval(
          t > 0.4 ? paper(0xa06733) : paper(0xd5b074),
          [r * cos(u), 0.014, r * sin(u)],
          [0.006 * t + 0.002, 0.003, 0.0089 * t + 0.0019],
          6,
          4,
        );
      }
    }
  }
  f.put(a.g, p, turned, 0, 0, w);
}
export function condiments(f: Supply, p: Point, yaw: number, holder = true) {
  const a = new Supply(f.near);
  for (const s of sides) {
    const x = 0.045 * s,
      y = s === 1 ? 0.201 : 0.174,
      c = s === 1 ? 0x902d20 : 0xc08a27;
    a.lathe(
      plastic(c),
      [x, 0, 0],
      1,
      [
        [0, 0.036],
        [0.005, 0.04],
        [y - 0.069, 0.041],
        [y - 0.054, 0.036],
        [y - 0.049, 0.024],
        [y - 0.04, 0.021],
      ],
      a.n,
    );
    a.lathe(
      plastic(tint(c, 0.77)),
      [x, y - 0.047, 0],
      1,
      [
        [0, 0.024],
        [0.013, 0.024],
        [0.016, 0.01],
        [0.052, 0.0035],
      ],
      a.n,
    );
    if (a.near) {
      a.lathe(
        bone,
        [x, 0.034, 0],
        1,
        [
          [0, 0.0416],
          [0.021, 0.0417],
        ],
        a.n,
        false,
      );
      for (let j = 0; j < 2; j++)
        a.lathe(
          plastic(tint(c, 1.2)),
          [x, y - 0.085 + j * 0.006, 0],
          1,
          [
            [0, 0.0414],
            [0.003, 0.0417],
          ],
          a.n,
          false,
        );
    }
    const z = holder ? 0.11 : -0.072;
    a.lathe(
      s === 1 ? porcelain(0xcfc8ba) : glass(0x4c3c30),
      [x * 0.64, 0, z],
      1,
      [
        [0, 0.02],
        [0.004, 0.023],
        [0.062, 0.019],
        [0.072, 0.016],
      ],
      a.n,
    );
    a.lathe(
      nickel,
      [x * 0.64, 0, z],
      1,
      [
        [0.068, 0.019],
        [0.084, 0.018],
        [0.091, 0.011],
      ],
      a.n,
    );
    if (a.near)
      for (let j = 0; j < 5; j++)
        a.pin(rub, x * 0.64 + 0.008 * sin(j * 1.256), 0.091, z + 0.008 * cos(j * 1.256), 0.0013, 1);
  }
  if (holder) {
    a.block(brushed, [0, 0.071, -0.121], [0.172, 0.142, 0.118], 0.009);
    a.block(rub, [0, 0.071, -0.061], [0.128, 0.102, 0.009], 0.003);
    for (const s of sides)
      a.block(nickel, [0, 0.071 + s * 0.031, -0.058], [0.138, 0.052, 0.011], 0.004);
    a.block(chalk, [0, 0.071, -0.051], [0.114, 0.011, 0.021], 0.003);
    if (f.near)
      a.surface(
        chalk,
        8,
        4,
        (u, v) => [
          (u - 0.5) * 0.11,
          0.071 - 0.046 * v - 0.009 * sin(3 * v) * cos(7 * u),
          -0.039 + 0.023 * v + 0.005 * sin(3 * u + 2 * v),
        ],
        { reverse: true },
      );
  }
  f.put(a.g, p, yaw);
}
export function takeaway(f: Supply, p: Point, yaw: number, c = 0x615243, fallen = false) {
  const a = new Supply(f.near);
  a.lathe(
    chalk,
    [0, 0, 0],
    1,
    [
      [0, 0.027],
      [0.003, 0.031],
      [0.123, 0.046],
      [0.128, 0.047],
    ],
    a.n,
  );
  a.lathe(
    paper(c),
    [0, 0, 0],
    1,
    [
      [0.024, 0.0346],
      [0.098, 0.0435],
    ],
    a.n,
    false,
  );
  a.lathe(
    plastic(0x363230),
    [0, 0, 0],
    1,
    [
      [0.122, 0.047],
      [0.129, 0.049],
      [0.134, 0.048],
      [0.143, 0.042],
      [0.144, 0.034],
      [0.138, 0.031],
    ],
    a.n,
  );
  if (a.near) {
    a.print(chalk, 'R', 0, 0.063, 0.0403, 0.021);
    a.block(rub, [0, 0.144, 0.036], [0.012, 0.002, 0.004]);
  }
  f.put(a.g, add(p, [0, fallen ? 0.03313 : 0, 0]), yaw, fallen ? PI * 0.5 - 0.135 : 0);
}

export function cafeChair(f: Supply, finish: Paint = trim) {
  const n = f.near ? 10 : 6;
  for (const s of sides) {
    const foot = (z: number, x: number) =>
      f.lathe(
        rub,
        [x, 0, z],
        1,
        [
          [0, 0.0177],
          [0.016, 0.019],
        ],
        n,
      );
    foot(-0.253, s * 0.194);
    foot(0.218, s * 0.196);
    f.tube(
      finish,
      [
        [s * 0.196, 0.008, 0.218],
        [s * 0.171, 0.372, 0.163],
        [s * 0.17, 0.44, 0.161],
      ],
      [0.0146, 0.019, 0.019],
      n,
    );
    f.tube(
      finish,
      samplePath(
        [
          [s * 0.194, 0.008, -0.253],
          [s * 0.176, 0.241, -0.191],
          [s * 0.16, 0.45, -0.162],
          [s * 0.164, 0.62, -0.194],
          [s * 0.183, 0.794, -0.22],
        ],
        f.near ? 4 : 1,
      ),
      0.0202,
      n,
    );
  }
  f.lathe(
    finish,
    [0, 0.371, 0],
    1,
    [
      [0, 0.188],
      [0.008, 0.193],
      [0.054, 0.194],
    ],
    f.near ? 38 : 12,
  );
  f.lathe(
    timber(0xa16d43),
    [0, 0.42, 0],
    1,
    [
      [0, 0.2],
      [0.006, 0.215],
      [0.02, 0.219],
      [0.028, 0.212],
      [0.031, 0.182],
      [0.027, 0.136],
    ],
    f.near ? 38 : 12,
  );
  const line = (u: number, y: number, e = 0, r = 1): V => {
    const a = (u - 0.5) * 1.855;
    return [(0.307 + e) * sin(a) * r, y, -(0.307 + e) * cos(a) + 0.015];
  };
  if (f.near) {
    f.lathe(
      brass,
      [0, 0.148, 0],
      1,
      [
        [0, 0.2],
        [0.008, 0.205],
        [0.016, 0.199],
        [0.008, 0.193],
      ],
      36,
      false,
      true,
    );
    for (const s of sides)
      for (const k of sides)
        f.tube(
          finish,
          [
            [0.128 * s, 0.154, k * 0.149],
            [s * 0.18, 0.154, k * 0.182],
          ],
          0.0124,
          8,
        );
    for (let j = -1; j <= 1; j++) {
      const x = j * 0.081;
      f.tube(
        finish,
        samplePath(
          [
            [x * 0.841, 0.436, -0.185],
            [x, 0.612, -0.237],
            [x * 1.32, 0.742, -0.26],
          ],
          6,
        ),
        0.0112,
        8,
      );
    }
  }
  const back = new Supply(f.near);
  for (const s of sides) {
    back.surface(
      finish,
      f.near ? 16 : 6,
      2,
      (u, v) => {
        const q = line(u, 0.699 + 0.125 * v - 0.042 * (u - 0.5) ** 2, 0.012 * s);
        q[2] += 0.029 * (1 - v);
        return q;
      },
      { reverse: s > 0 },
    );
    back.tube(
      finish,
      Array.from({ length: f.near ? 19 : 7 }, (_, i) => {
        const u = i / (f.near ? 18 : 6),
          q = line(u, 0.7625 + 0.0625 * s - 0.042 * (u - 0.5) ** 2);
        if (s < 0) q[2] += 0.029;
        return q;
      }),
      0.0136,
      n,
    );
    const q = line(0.5 + s * 0.499, 0.698 - 0.011);
    q[2] += 0.029;
    back.tube(finish, [q, line(0.5 + s * 0.499, 0.814)], 0.0134, n);
    f.tube(
      finish,
      [
        [s * 0.183, 0.787, -0.215],
        [s * 0.181, 0.793, -0.243],
      ],
      0.017,
      n,
    );
    if (f.near) back.pin(brass, s * 0.18, 0.79, -0.221, 0.006);
  }
  f.put(back.g, [0, 0, 0]);
}
export function stool(f: Supply, col: number, lift = 0) {
  const n = f.near ? 32 : 10;
  f.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [0, 0.188],
      [0.017, 0.192],
      [0.029, 0.174],
      [0.049, 0.069],
      [0.063, 0.041],
      [lift + 0.357, 0.04],
      [lift + 0.394, 0.111],
      [lift + 0.412, 0.172],
    ],
    n,
  );
  if (f.near) {
    for (const s of sides)
      f.tube(
        nickel,
        [
          [0, 0.186 + lift * 0.51, 0.03 * s],
          [0, 0.186 + lift * 0.51, 0.176 * s],
        ],
        0.009,
        8,
      );
    f.lathe(
      nickel,
      [0, 0.186 + lift * 0.51, 0],
      1,
      [
        [0, 0.168],
        [0.01, 0.177],
        [0, 0.187],
        [-0.01, 0.177],
      ],
      n,
      false,
      true,
    );
  }
  f.lathe(
    nickel,
    [0, lift + 0.393, 0],
    1,
    [
      [0, 0.175],
      [0.013, 0.184],
      [0.027, 0.181],
    ],
    n,
  );
  f.lathe(
    leather(col),
    [0, lift + 0.413, 0],
    1,
    [
      [0, 0.18],
      [0.012, 0.189],
      [0.047, 0.188],
      [0.063, 0.175],
      [0.068, 0.145],
      [0.066, 0.116],
    ],
    n,
  );
  if (f.near)
    f.lathe(
      bone,
      [0, lift + 0.439, 0],
      1,
      [
        [0, 0.188],
        [0.004, 0.191],
        [0.008, 0.188],
      ],
      n,
      false,
    );
}
export function endOfMeal(a: Supply, p: Point, yaw: number, id: number) {
  const f = new Supply(a.near);
  if (id === 0) {
    dish(f, [0, 0, 0.027], 1, 1);
    cutlery(f, [0.163, 0.003, 0.019], 0.058);
    cutlery(f, [-0.154, 0.002, 0.059], -0.122, true);
    mug(f, [-0.154, 0, -0.133], -0.722);
    condiments(f, [0.063, 0, -0.211], -0.119, false);
  } else if (id === 1) {
    takeaway(f, [0.154, 0, 0.063], 1.29, 0x4c3f3a);
    takeaway(f, [-0.166, 0, -0.2], 0.66, 0x714735, true);
    puddle(f, caramel, [-0.078, 0, 0.017], 1.16, 0.131, 0.074, 3);
    if (f.near) {
      f.block(paper(0x988579), [0.097, 0.001, -0.221], [0.156, 0.002, 0.191]);
      imprint(f, inkplate.menu, [0.097, 0.00265, -0.221], 0.154, 0.189, 0, -PI * 0.5);
    }
  } else if (id === 2) {
    const a = new Supply(f.near);
    a.block(cafe, [0, 0.006, 0], [0.398, 0.012, 0.269], 0.0057);
    for (const s of sides) {
      a.block(cafe, [0.198 * s, 0.013, 0], [0.008, 0.015, 0.265], 0.003);
      a.block(cafe, [0, 0.013, 0.131 * s], [0.391, 0.015, 0.008], 0.003);
    }
    a.block(chalk, [0, 0.01254, 0], [0.363, 0.00088, 0.233]);
    f.put(a.g, [0, 0, 0.064], -0.161);
    drink(f, [0.115, 0.013, 0.066], 1.49, 0x973d37, 'tin', 0.37);
    dish(f, [-0.061, 0.013, 0.044], 0.758, 2);
    cutlery(f, [0.061, 0.0135, 0.087], -0.09);
    drink(f, [-0.073, 0, -0.151], 0.347, 0x427275, 'water', 0.037);
  } else if (id === 3) {
    documentPile(f, [0, 0, -0.038], -0.83, 0.018);
    mug(f, [0.224, 0, 0.103], -1.014, 0x7c9b92);
    const s = new Supply(f.near);
    s.block(leather(0x503629), [0, 0.011, 0], [0.111, 0.022, 0.084], 0.007);
    s.block(paper(0x8a8a72), [0, 0.011, 0.019], [0.097, 0.009, 0.064], 0.003);
    f.put(s.g, [-0.217, 0, 0.113], 0.463);
  }
  a.put(f.g, p, yaw);
}
/** Small two-seat tables with a twin-foot central column and laminate edge. */
export function smallTable(id: number) {
  const bar = id === 2 || id === 0;
  return spec(
    'cafe-' + id,
    ['desk'],
    {},
    12,
    form('setting', [0, 0.523, 0], [1.979, 1.046, 1.979], (f) => {
      const n = f.near ? 40 : 12;
      f.lathe(
        pitch,
        [0, 0, 0],
        1,
        [
          [0, 0.312],
          [0.02, 0.314],
          [0.037, 0.286],
          [0.055, 0.112],
          [0.111, 0.062],
          [0.692, 0.059],
          [0.722, 0.182],
          [0.746, 0.204],
        ],
        n,
      );
      if (f.near)
        for (const y of [0.079, 0.664])
          f.lathe(
            nickel,
            [0, y, 0],
            1,
            [
              [0, 0.071],
              [0.012, 0.073],
              [0.02, 0.063],
            ],
            n,
          );
      f.lathe(
        bar ? nickel : trim,
        [0, 0.736, 0],
        1,
        [
          [0, 0.474],
          [0.013, 0.491],
          [0.044, 0.494],
          [0.055, 0.484],
        ],
        n,
      );
      f.lathe(
        bar ? coated() : lacquer(),
        [0, 0.784, 0],
        1,
        [
          [0, 0.481],
          [0.009, 0.489],
          [0.015, 0.484],
          [0.016, 0.48],
        ],
        n,
      );
      if (bar && f.near)
        for (let i = 0; i < 3; i++)
          f.lathe(
            brushed,
            [0, 0.755 + 0.009 * i, 0],
            1,
            [
              [0, 0.493],
              [0.002, 0.495],
              [0.004, 0.4935],
            ],
            n,
            false,
          );
      const count = id === 4 || id === 0 ? 3 : 2;
      const a = new Supply(f.near);
      if (bar) stool(a, 0x983a30);
      else cafeChair(a, id === 4 ? timber(0x704226) : timber(0x4a382e));
      for (let j = 0; j < count; j++) {
        if (id === 1 && j === 1) continue;
        const t = (j * PI * 2) / count + 0.074 * sin(id * 5 + j),
          r = bar ? 0.734 : j === 0 && id === 3 ? 0.671 : 0.648;
        f.put(a.g, [-r * sin(t), 0, -r * cos(t)], t + 0.137 * cos(2.8 * j + id));
      }
      endOfMeal(f, [0, 0.8, 0], id * 0.832, id);
    }),
  );
}
export function dining(place: Placement) {
  const { p, len, seed } = place;
  if (p.look !== 'table' && !(p.type === 'desk' && !p.look && place.dressing === 'diner'))
    return false;
  const a = along(place);
  const n = round(len / 2);
  let previous = -1;
  for (let j = 0; j < n; j++) {
    const code = hash2(11 * p.x + 5 + j, 73 * p.z + 1);
    const bar = a.area === 'diner' || a.dressing === 'diner' || a.area === 'pizzeria';
    let id = bar
      ? code < 0.41
        ? 0
        : code < 0.71
          ? 2
          : 4
      : code < 0.37
        ? 1
        : code < 0.66
          ? 3
          : code < 0.78
            ? 2
            : 4;
    if (id === previous) id = bar ? (id === 0 ? 2 : 0) : id === 3 ? 1 : 3;
    previous = id;
    furnish(
      a,
      smallTable(id),
      mixPaint(bar ? 0xae9270 : 0x8d623d, p.color ?? 0xe9d8b9, bar ? 0.482 : 0.189),
      j * 2 + 1 - n,
      0,
      0,
      (seed + 0.741 * j) * PI,
    );
  }
  return true;
}

export function barSeat() {
  return spec(
    'bar-seat',
    ['bench'],
    {},
    12,
    form('steel', [0, 0.369, 0], [0.433, 0.738, 0.433], (f) => {
      stool(f, 0x8e352e, 0.257);
    }),
  );
}
