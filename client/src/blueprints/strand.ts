import { hash2 } from '../../../shared/level';
import { ornament, settle, Construction, porcelain, timber } from './surfaces';

import {
  Forge,
  M,
  tint,
  mixPaint,
  add,
  mix,
  type Point,
  type Paint,
  type V,
} from '../realism/forge';
import { sides, plastic } from '../realism/supply';

import { leather } from '../realism/garments';
import { inkplate, printed } from '../realism/imprint';

import { sampler } from '../realism/profile';
const { sin, cos, abs, floor, min, PI } = Math;
// Driftwood, cut bark, shells and field fungi. All material coordinates
// are derived from the same sweep that produces the silhouette.
const tau = 2 * PI;
const bark = (c: number): Paint => [c, M.bark];
function boletus(f: Construction, p: Point, size: number, k: number) {
  const flesh = [0xd2b388, 0xdbc09b, 0xa58560];
  const g = new Forge(),
    n = f.near ? 30 : 8;
  const tilt = 0.016 * sin(k * 4);
  g.loft(
    (u, v) => porcelain(tint(0xdec295, 0.49 + 0.47 * sin(v * 3) + 0.053 * cos(u * tau * 6))),
    [
      [0, 0.021, 0.022],
      [0.014, 0.026, 0.026],
      [0.054, 0.021, 0.019, tilt * 0.64],
      [0.083, 0.014, 0.014, tilt],
      [0.098, 0.016, 0.016, tilt],
    ],
    f.near ? 14 : 6,
  );
  g.loft(
    (u, v, i, j) => {
      if (j < 2)
        return porcelain(tint(flesh[k % 3], (i % 2 && f.near ? 0.84 : 1) * (0.8 + 0.41 * v)));
      return plastic(
        tint(
          mixPaint(0xc0915d, k % 3 === 1 ? 0x57301c : 0x8e472c, v),
          0.89 +
            0.085 * sin(u * tau * 3 + v * 5) +
            0.053 * sin(u * tau * 7) +
            0.03 * cos(u * tau * 11 + k),
        ),
      );
    },
    [
      [0.085, 0.009, 0.011],
      [0.087, 0.048, 0.047],
      [0.089, 0.054, 0.052],
      [0.093, 0.055, 0.052],
      [0.111, 0.046, 0.045],
      [0.12, 0.033, 0.031],
      [0.124, 0.016, 0.015],
      [0.125, 0.004, 0.004],
    ],
    n,
    true,
    ([x, y, z], a, i, j) => [
      x + tilt,
      y + z * 0.125 + (0.0015 * sin(a * 5) + 0.0032 * cos(k + a * 3)) * (j < 5 ? 1 : 0.4),
      z,
    ],
  );
  if (f.near)
    for (let i = 0; i < 15; i++) {
      const a = (tau * i) / 15,
        b = tilt + 0.028 * sin(a),
        d = 0.029 * cos(a);
      g.oval(
        porcelain(0xb79969),
        [b, 0.119 + d * 0.13 + 0.001 * cos(8 * i), d],
        [0.0014, 0.0013, 0.0018],
        5,
        3,
      );
    }
  f.put(g.g, p, k * 4.512, 0, 0, size);
}

// The end grain shares the split perimeter of the trunk. Vary checks,
// knots and growth rings around an eccentric pith.
function fallen(f: Construction, k: number) {
  const standing = k === 0,
    sea = k >= 2;
  const R = sampler(k * 15 + 3),
    tau = PI * 2;
  const n = f.near ? 80 : 14,
    r = standing ? 0.213 : sea ? 0.136 : 0.184,
    l = standing ? 0.343 : sea ? 1.548 : 1.38;
  const dark = standing ? 0x5e5340 : sea ? (k === 2 ? 0x928273 : 0xc9b89d) : 0x483422;
  const ends = sea ? 0xcfb991 : 0xb58b5c;
  const mid = (v: number): V =>
    standing
      ? [0.046 * v, l * v, 0.028 * sin(v * 2)]
      : [
          l * (v - 0.5),
          r + sin(v * PI) * 0.035,
          r * (0.27 * sin(5 * v + k) + 0.14 * cos(10 * v + 1)),
        ];
  function at(u: number, v: number, t = 1): V {
    const a = u * tau,
      b = a + 0.05 * sin(v * 4 + k);
    const swell =
      sin(5 * b + k) +
      0.61 * sin(8 * b + 3 * k) +
      0.34 * cos(15 * b + 0.37 * v) +
      0.21 * cos(32 * b);
    const q =
      1 +
      0.039 * swell +
      0.071 * sin(3 * a + 1.16 * k + v * 4) +
      0.018 * sin(9 * a - v * 8) * cos(5 * v + 7 * a) +
      (standing
        ? 0.42 * (1 - v) ** 4
        : 0.081 * sin(5 * v + k) + (sea ? 0.086 * cos(v * 7 + k) : 0.03 * cos(v * 11)));
    const fray = sea
      ? 0.013 * sin(20 * a) + 0.022 * cos(6 * a + 1) + 0.052 * sin(a * 3 + k)
      : 0.00086 * sin(11 * a) + 0.00112 * cos(32 * a) + 0.007 * cos(a + 1);
    const w = t * r * q;
    const y = fray * (2 * v - 1) ** 5 * t * (standing ? v : 1);
    // Horizontal cross section has Y tangent at -Z to face outward.
    return add(mid(v), standing ? [w * sin(a), y, w * cos(a)] : [y, w * sin(a), -w * cos(a)]);
  }
  const skin = (u: number, v: number) => {
    const a = tau * u + 0.054 * sin(v * 4 + k);
    const hi = sin(a * 13) + 0.6 * cos(a * 27) + 0.56 * sin(21 * a + v * 6);
    return bark(
      tint(
        dark,
        (1 +
          0.063 * hi +
          0.069 * sin(a * 4 + v * 3) +
          0.07 * cos(a * 7 + v * 6) * sin(v * 22 + a * 11)) *
          (standing ? 0.55 + v * 0.55 : 1),
      ),
    );
  };
  f.surface(skin, n, f.near ? 18 : 4, (u, v) => at(u, v), { loop: true });
  for (const end of standing ? [1] : [0, 1]) {
    const rows = f.near ? 42 : 4;
    const point = (u: number, t: number): V => {
      const p = at(u, end);
      const center = add(mid(end), standing ? [0.011, 0, 0.03] : [0, 0.021, -0.014]);
      return mix(center, p, t);
    };
    f.surface(
      (u, v) => {
        const scar = cos(tau * (u - 0.102 * k)) * cos(tau * 3 * u);
        const check = sin(tau * u * 4 + k) > 0.997 && v > 0.35;
        const ring = cos(v * PI * 24 + scar * 2);
        const c = v > 0.899 ? dark : v > 0.85 ? tint(ends, 1.143) : ends;
        return timber(tint(c, check ? 0.51 : 0.97 + 0.116 * ring + 0.044 * scar));
      },
      n,
      rows,
      (u, v) => point(u, 0.014 + v * 0.986),
      { loop: true, reverse: end === 1 },
    );
    f.face(
      timber(ends),
      Array.from({ length: n }, (_, i) => point(i / n, 0.014)),
      standing ? [0, 1, 0] : [end === 0 ? -1 : 1, 0, 0],
    );
    if (f.near)
      for (let j = 0; j < 6; j++) {
        const u = R(),
          t = 0.22 + 0.53 * R(),
          w = 0.17 + 0.22 * R();
        const a: V = standing ? [0, 0.001, 0] : [end === 0 ? -0.001 : 0.001, 0, 0];
        const line = [
          point(u, t),
          point(u + 0.011, t + w * 0.44),
          point(u + 0.005, min(0.96, t + w)),
        ];
        f.tube(
          bark(0x392c1e),
          line.map((q) => add(q, a)),
          [0.00028, 0.00165, 0.00037],
          4,
        );
      }
  }
  if (f.near)
    for (let i = 0; i < 197; i++) {
      const u = R(),
        v = 0.04 + 0.81 * R(),
        run = min(0.95 - v, 0.03 + (sea ? 0.39 : 0.22) * R()),
        amp = 0.024 + 0.054 * R();
      f.surface(
        bark(tint(dark, 0.58 + R() * 0.77)),
        3,
        6,
        (s, t) =>
          at(
            u + s * 0.026 + 0.004 * sin(t * 4.7 + v),
            v + t * run,
            1 + amp * sin(s * PI) * sin(t * PI) - 0.018,
          ),
        {},
      );
    }
  if (standing) {
    const R = sampler(3184);
    for (let j = 0; j < 7; j++) {
      const a = (tau * (j + 0.22 * R())) / 7;
      f.tube(
        bark(tint(dark, 0.658 + 0.26 * R())),
        [
          [0.15 * sin(a), 0.202, 0.15 * cos(a)],
          [0.236 * sin(a), 0.088, 0.249 * cos(a)],
          [0.351 * sin(a + 0.16), 0.038, 0.359 * cos(a + 0.16)],
          [0.45 * sin(a + 0.19), 0.008, 0.433 * cos(a + 0.19)],
        ],
        [0.041, 0.054 + R() * 0.022, 0.028 + R() * 0.019, 0.012],
        f.near ? 12 : 6,
      );
    }
    for (let j = 0; j < 3; j++)
      boletus(f, [0.331 + j * 0.043, 0, 0.145 - 0.074 * j], 1.13 - j * 0.183, j);
  } else {
    const sites = sea ? [0.26, 0.33, 0.79] : [0.22, 0.68];
    for (let j = 0; j < sites.length; j++) {
      const p = mid(sites[j]),
        s = j % 2 === 0 ? 1 : -1;
      const path: V[] = [
        p,
        add(p, [s * 0.061, r * 0.71, -s * 0.109]),
        add(p, [s * 0.114, r * 1.14, -s * 0.174]),
      ];
      if (sea) path.push(add(p, [s * 0.244, r * 1.26, -s * 0.239]));
      const ns = f.near ? 12 : 6;
      f.tube(
        bark(tint(dark, 0.918)),
        path,
        sea ? [0.062, 0.048, 0.021, 0.009] : [0.095, 0.061, 0.037],
        ns,
      );
      if (sea && j === 2)
        f.tube(
          bark(dark),
          [path[2], add(path[2], [0.051, 0.074, 0.028]), add(path[2], [0.067, 0.136, 0.024])],
          [0.013, 0.011, 0.003],
          ns,
        );
    }
    if (!sea)
      for (let j = 0; j < 3; j++)
        boletus(f, [0.052 * j - 0.062, 0.36, 0.01 + j * 0.059], 0.591 + j * 0.149, j + 4);
  }
  f.orient();
  settle(f);
}

function drift(f: Construction) {
  const wood = bark(0xb29b79),
    salt = bark(0xc6b595),
    n = f.near ? 13 : 5;
  const main: V[] = [
    [-0.324, 0.021, -0.019],
    [-0.261, 0.021, 0.037],
    [-0.196, 0.036, 0.046],
    [-0.052, 0.025, 0.014],
    [0.104, 0.031, 0.022],
    [0.171, 0.056, 0.046],
    [0.269, 0.048, 0.03],
    [0.322, 0.022, 0.009],
  ];
  f.tube(wood, main, [0.014, 0.013, 0.02, 0.03, 0.024, 0.018, 0.014, 0.011], n);
  f.tube(
    wood,
    [main[3], [-0.083, 0.025, -0.048], [-0.123, 0.019, -0.092], [-0.185, 0.012, -0.134]],
    [0.019, 0.014, 0.009, 0.005],
    n,
  );
  f.tube(wood, [main[2], [-0.145, 0.054, 0.087], [-0.113, 0.048, 0.107]], [0.013, 0.009, 0.007], n);
  f.tube(
    salt,
    [main[4], [0.113, 0.048, -0.017], [0.164, 0.078, -0.1], [0.223, 0.112, -0.13]],
    [0.021, 0.013, 0.009, 0.0032],
    n,
  );
  if (f.near)
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8;
      f.tube(
        i & 1 ? salt : bark(0x988368),
        main.map((p, j) =>
          add(p, [0, (j < 2 ? 0.013 : j < 5 ? 0.023 : 0.014) * sin(a), 0.015 * cos(a)]),
        ),
        0.0017,
        5,
      );
    }
  settle(f);
}

// A radial rib on a folded valve grows wider away from the hinge.
function shell(f: Construction, k: number) {
  const c = [0xedc7b1, 0xd5a18a, 0xefdcc2, 0xc7bda8, 0xa77253][k % 5];
  const n = f.near ? 56 : 10,
    m = f.near ? 15 : 4,
    fan = k % 2 === 1 ? 1.239 : 1.081;
  const at = (u: number, t: number): V => {
    const a = (u * 2 - 1) * fan;
    const cut = sin(u * tau * 13 + 0.29 * t);
    const r = 0.005 + t * (0.098 + 0.007 * sin(u * PI) + 0.0023 * cut);
    return [
      r * sin(a) * 0.81,
      0.001 +
        sin((0.02 + 0.96 * t) * PI) * (0.036 - 0.016 * a * a + 0.0027 * cut) +
        0.0022 * t * cut,
      r * cos(a) - 0.044,
    ];
  };
  f.surface(
    (u, v) =>
      porcelain(
        tint(
          mixPaint(c, 0xf4e4ce, 0.11 + 0.41 * v),
          0.911 + 0.11 * sin(u * tau * 13 + 0.29 * v) + 0.061 * cos(v * PI * 10),
        ),
      ),
    n,
    m,
    at,
    { reverse: true },
  );
  if (f.near) {
    f.surface(porcelain(0xb99f83), n, 1, (u, v) => [
      at(u, 1)[0],
      at(u, 1)[1] + 0.001 - 0.004 * v,
      at(u, 1)[2],
    ]);
    for (const s of sides)
      f.surface(
        porcelain(tint(c, 0.75)),
        1,
        m,
        (u, t) => {
          const [x, y, z] = at(s > 0 ? 1 : 0, t);
          return [x + u * 0.001 * s, y * (1 - u), z];
        },
        { reverse: s < 0 },
      );
  }
  for (const s of sides)
    f.oval(porcelain(tint(c, 0.957)), [s * 0.009, 0.006, -0.043], [0.009, 0.005, 0.008], n / 2, 4);
}

function shellbed(f: Construction, k: number) {
  const R = sampler(717 + k);
  for (let i = 0; i < 4; i++) {
    const g = new Construction(f.near, {});
    shell(g, i + k);
    settle(g);
    const a = (i * 0.851 + R() * 0.15) * PI;
    const r = 0.13 + 0.209 * R();
    f.put(g.g, [sin(a) * r, 0, cos(a) * r], a + R() * 3, 0, 0, 0.657 + R() * 0.553);
  }
  if (f.near)
    for (let i = 0; i < 14; i++) {
      const w = R() * 0.016 + 0.004;
      f.oval(
        timber(i & 1 ? 0xdad2c0 : 0x98816a),
        [R() * 0.63 - 0.32, 0.5 * w, 0.64 * R() - 0.32],
        [w, w * 0.5, w * 0.72],
        7,
        4,
      );
    }
}
export const woodlandFloor = [
  ornament('stump', 0.98, 0.48, 0.98, 8, (f) => fallen(f, 0)),
  ornament('windthrow', 1.56, 0.61, 0.66, 10, (f) => fallen(f, 1)),
  ornament('flotsam', 1.88, 0.58, 0.73, 10, (f) => fallen(f, 2)),
  ornament('jetsam', 1.88, 0.58, 0.73, 10, (f) => fallen(f, 3)),
  ornament('field-cap', 0.68, 0.241, 0.52, 5.5, (f) => {
    for (let i = 0; i < 7; i++)
      boletus(
        f,
        [0.132 * sin(i * 2.78) + 0.027 * i - 0.082, 0, 0.149 * cos(i * 2.36)],
        i ? 0.51 + 0.67 * hash2(i, 4) : 1.52,
        i,
      );
  }),
  ornament('twig', 0.74, 0.16, 0.31, 4, drift),
  ornament('scallop', 0.94, 0.09, 0.94, 4, (f) => shellbed(f, 1)),
  ornament('cockle', 0.94, 0.09, 0.94, 4, (f) => shellbed(f, 7)),
];

function leaves(f: Construction, k: number) {
  const R = sampler(213 + k);
  for (let i = 0; i < 8; i++) {
    const a = R() * 6.28,
      r = 0.096 + R() * 0.458;
    const s = 0.69 + R() * 0.413;
    const c = [0xa7621d, 0x815c32, 0x8b5921, 0x982e18, 0xa38336, 0x59552a][floor(R() * 6)];
    const width = 0.027 + R() * 0.016,
      h = 0.011 + R() * 0.01;
    const point = (u: number, v: number): V => {
      const t = (2 * u - 1) * (0.071 + 0.929 * sin(PI * v) ** 0.6);
      const q = t * width * (1 + 0.11 * sin(v * tau * 5.3 + a));
      return [
        q + 0.009 * sin(v * PI),
        0.002 + 0.006 * abs(t) + h * (v - 0.18) ** 2 + 0.007 * sin(v * PI) * t,
        0.147 * (v - 0.5),
      ];
    };
    const g = new Forge();
    g.surface(
      (u, v) => leather(tint(c, 0.67 + 0.43 * v + 0.07 * sin(6.28 * u))),
      f.near ? 6 : 2,
      f.near ? 21 : 3,
      point,
      { reverse: true },
    );
    if (f.near) {
      const mid = (v: number) => add(point(0.5, v), [0, 0.00057, 0]);
      g.tube(
        timber(tint(c, 1.371)),
        [[-0.004, 0.001, -0.097], mid(0), mid(0.25), mid(0.42), mid(0.62), mid(0.88)],
        [0.0009, 0.0011, 0.00088, 0.00068, 0.00048, 0.00023],
        5,
      );
      for (let j = 0; j < 5; j++)
        for (const t of [0.09, 0.91]) {
          const y = 0.108 + j * 0.138;
          g.tube(
            timber(tint(c, 1.16)),
            [
              mid(y),
              add(point(0.5 + (t - 0.5) * 0.5, y + 0.063), [0, 0.0008, 0]),
              add(point(t, y + 0.122), [0, 0.00065, 0]),
            ],
            0.00033,
            4,
          );
        }
    }
    f.put(g.g, [sin(a) * r, 0, cos(a) * r], a + R() * 5, 0, 0, s);
  }
  settle(f);
}
function cones(f: Construction) {
  for (let j = 0; j < 3; j++) {
    const g = new Construction(f.near, {});
    g.loft(
      bark(0x493122),
      [
        [0, 0.023, 0.022],
        [0.014, 0.031, 0.03],
        [0.04, 0.034, 0.034],
        [0.083, 0.031, 0.031],
        [0.116, 0.016, 0.017],
        [0.131, 0.004, 0.005],
      ],
      f.near ? 15 : 6,
    );
    if (f.near)
      for (let i = 0; i < 74; i++) {
        const a = i * 2.4;
        const s = (i + 0.35) / 74;
        const w = 0.65 + 0.36 * sin(0.5 + s * PI);
        const r = 0.034 * w;
        const span = (u: number, t: number): V => {
          const b = a + (u - 0.5) * 0.49;
          const dist = r * (0.862 + 0.476 * t);
          return [sin(b) * dist, s * 0.119 + t * 0.021 * w - 0.049 * (u - 0.5) ** 2, cos(b) * dist];
        };
        const end = [0x815035, 0x96603b, 0xa57146][i % 3];
        g.surface((u, t) => bark(tint(end, 0.41 + 0.67 * t)), 2, 2, span);
        g.surface(bark(0x67422c), 2, 1, (u, v) =>
          add(span(u, 1), [-v * 0.009 * sin(a), 0.001 * v, -v * 0.009 * cos(a)]),
        );
      }
    f.put(
      g.g,
      [cos(j * 2.5) * 0.225, 0.033, sin(j * 2.5) * 0.18],
      j * 0.89 + 1.6,
      1.71,
      0,
      0.78 + 0.1 * j,
    );
  }
  settle(f);
}

function stubs(f: Construction) {
  for (let i = 0; i < 2; i++) {
    const g = new Construction(f.near, {});
    g.surface(
      (u, v) => printed(i ? inkplate.postcard : inkplate.route, u, v),
      f.near ? 14 : 2,
      f.near ? 9 : 1,
      (u, v) => [
        (u - 0.5) * 0.156,
        0.003 + 0.009 * v ** 4 + 0.003 * sin(u * 6.28) * v,
        0.102 * (v - 0.5),
      ],
      { reverse: true },
    );
    f.put(g.g, [0.26 * i - 0.13, 0.001, 0.11 * i - 0.04], 0.34 + i * 2.93);
  }
  settle(f, 0.00063);
}
export const floorLitter = [
  ornament('leaves', 1.41, 0.084, 1.41, 3.4, (f) => leaves(f, 0)),
  ornament('underbrush', 1.41, 0.084, 1.41, 3.4, (f) => leaves(f, 1)),
  ornament('cones', 0.83, 0.17, 0.83, 5, cones),
  ornament('admission', 0.46, 0.03, 0.36, 5, stubs),
];
