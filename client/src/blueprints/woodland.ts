import { hash2 } from '../../../shared/level';
import {
  spec,
  form,
  Construction,
  furnish,
  type SurfaceBlueprint,
  type Placement,
} from './surfaces';

import {
  Forge,
  M,
  tint,
  add,
  mul,
  sub,
  mix,
  unit,
  cross,
  type Point,
  type Paint,
  type V,
  type Section,
} from '../realism/forge';
import { sides } from '../realism/supply';

const { sin, cos, abs, hypot, round, min, max, PI } = Math;

import { sampler } from '../realism/profile';

import { surfaceModel } from './surfaces';
import { mad } from '../realism/forge';

const bark: Paint = [0x765844, M.bark],
  sapwood: Paint = [0xb09976, M.bark];
const polar = (a: number, r: number, h = 0): V => [sin(a) * r, h, cos(a) * r];
const off = (o: Point, a: number, r: number, h = 0) => add(o, polar(a, r, h));
// A bough is a gently bowed ribbon. Twist rotates the spray around the
// continuous curved spine. Orient it by that spine, not by camera position.
export function spray(
  f: Forge,
  i: number,
  p: Point,
  q: Point,
  side: V,
  sag: V,
  light = 1,
  detail = 2,
  twist = 0,
) {
  const out = mul(unit(cross(sub(q, p), side)), twist * hypot(...side));
  f.surface(
    (u, v) => [
      (round(u * 255) << 16) +
        (round((1 - v) * 255) << 8) +
        min(255, round(light * (132 + 85 * v + 27 * abs(u - 0.5)))),
      M.spray + i,
    ],
    1,
    detail,
    (u, v) => {
      const a = mad(mix(p, q, v), sag, 4 * v * (1 - v));
      const pt = mad(mad(a, side, u - 0.5), out, (u - 0.5) * (2 * v - 1));
      pt[1] = max(0, pt[1]);
      return pt;
    },
  );
}
// Feathered root plates taper down to grade. A continuous noise field
// twists the trunk and leaves an open split where it divides into leaders.
function stem(f: Construction, h: number, r: number, rng: number, bent: boolean, rooted = true) {
  const k = (a: number, t: number) =>
    sin(a * 3 + t * 2 + rng) * 0.046 + sin(a * 7 + t * 3) * 0.069 + cos(a * 13 - rng) * 0.048;
  const shift = (t: number): V => [
    t * (sin(t * 3.7 + rng) * 0.13 + 0.17) * (bent ? 2 : 0.56),
    h * t,
    t * cos(t * 5 + rng) * (bent ? 0.47 : 0.096),
  ];
  const sections = (
    f.near
      ? [0, 0.013, 0.056, 0.133, 0.21, 0.29, 0.38, 0.45, 0.51, 0.65, 0.73, 0.85, 0.94, 1]
      : [0, 0.066, 0.26, 0.52, 0.83, 1]
  ).map((t): Section => {
    const [x, y, z] = shift(t);
    const rad = r * (1 - 0.94 * t + 0.57 * (1 - min(t * 15, 1)) ** 2);
    return [y, rad, rad * 0.96, x, z];
  });
  f.loft(bark, sections, f.near ? 24 : 8, true, ([x, y, z], a, ii, j) => {
    const t = y / h,
      m = t <= 0 || t >= 1 ? 1 : 1 + k(a, t),
      s = shift(t);
    return [s[0] + (x - s[0]) * m, y, s[2] + (z - s[2]) * m];
  });
  if (rooted && f.near) {
    const R = sampler(round(354 * rng));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + rng,
        d = (1.94 + 2.4 * R()) * r,
        s = r * (0.3 + R() * 0.23);
      const start = polar(a, r * 0.44, r * (1.77 + R() * 2.3));
      f.tube(
        bark,
        [
          start,
          polar(a, r * 1.14, r * 1.08),
          polar(a + 0.14, d * 0.68, s * 0.88),
          polar(a - 0.04, d, 0.014),
        ],
        [s * 0.93, s, s * 0.61, 0.011],
        8,
      );
    }
    for (let j = 0; j < 7; j++) {
      const a = R() * PI * 2;
      const t = 0.04 + 0.27 * R(),
        d = r * (1 - t) * (1.09 + 1.08 * R()),
        s = r * (0.08 + R() * 0.09);
      const p = shift(t),
        q = off(p, a, d, d * (0.36 + R() * 0.58));
      f.tube(bark, [p, off(p, a, d * 0.65, d * 0.4), q], [s * 1.72, s, s * 0.72], 7);
      f.tube(sapwood, [q, off(q, a, 0.002, 0.002)], [s * 0.58, s * 0.46], 7);
    }
  }
  return shift;
}

function spruce(f: Construction, kind: number) {
  const garden = kind === 0;
  const tall = kind === 2;
  const H = garden ? 4.85 : 7.6,
    R = sampler(39 + kind * 159);
  const s = stem(f, H * 0.966, garden ? 0.151 : 0.192, 3.71 + kind, false, !tall);
  const lower = garden ? 0.871 : tall ? 3.02 : 2.41;
  const w = garden ? 1.42 : tall ? 1.67 : 1.94;
  const n = garden ? 59 : tall ? 58 : 86;
  // Successive whorls avoid perfectly level rows of branches. All principal
  // sprays have the same profile and direction at both detail settings.
  for (let j = 0; j < n; j++) {
    const t = (j + R() * 0.85) / n;
    const y = lower + (H * 0.939 - lower) * t;
    const a = j * 2.4 + 0.312 * R() + 0.71 * kind;
    const level = t ** 1.36;
    const reach = (0.67 + R() * 0.43) * w * (1 - level * 0.87);
    const angle = 0.53 * t - 0.247 + 0.289 * R();
    const p = s(y / (H * 0.966)),
      q = off(p, a, reach, min(H - y, reach * angle));
    const side = polar(a + PI * 0.5, reach * 0.923, reach * (R() - 0.5) * 0.7);
    const sag = polar(a - 0.8, 0.028 * reach, -0.17 * reach);
    const light = 0.7 + R() * 0.27 + 0.2 * t;
    const twist = (R() - 0.5) * 0.61;
    const which = R() > 0.69 ? 1 : 0;
    const tilt = R();
    const start = mix(p, q, 0.014);
    if (!f.near && j % 4 === 1) continue;
    spray(f, which, start, q, side, sag, light, f.near ? 3 : 1, twist);
    // Downturned lateral sprays with a younger, raised leader.
    const edge: V = polar(a + PI * 0.5, reach * 0.28 * (tilt < 0.5 ? -1 : 1), reach * 0.612);
    spray(
      f,
      which,
      start,
      off(q, a, -reach * 0.079, 0.052),
      edge,
      sag,
      light * 0.958,
      f.near ? 2 : 1,
      twist * 0.5,
    );
    if (f.near) {
      const m = mad(mix(start, q, 0.49), sag, 0.94);
      const r = 0.009 + 0.017 * (1 - t);
      // Street pines are pruned below head height. Keep flexible outer sprays.
      const end = garden && q[1] < 2.12 ? mix(p, q, min(1, 0.842 / reach)) : q;
      f.tube(bark, [p, m, end], [r * 1.39, r * 0.83, 0.002], 5);
      for (const u of sides) {
        const b = a + u * (0.49 + 0.174 * sin(j));
        const v = off(m, b, reach * 0.55, reach * (0.14 * cos(j * 6.53) - 0.066));
        spray(
          f,
          which,
          m,
          v,
          polar(b + PI * 0.5, reach * 0.438, 0.11 * reach),
          [0, -0.04, 0],
          light * 1.09,
          2,
          0.12,
        );
      }
    }
  }
  const tip = s(0.889);
  for (let j = 0; j < 3; j++)
    spray(
      f,
      0,
      tip,
      off(s(1), j * 2.1, 0.103, H * 0.031),
      polar(j * 1.08, 0.46),
      [0, 0, 0],
      1.08,
      1,
    );
}
function maple(f: Construction, kind: number) {
  const R = sampler(711 + kind * 412);
  const s = stem(f, 3.81, 0.164, 8.13 + kind, true);
  const which = kind === 1 ? 3 : 2;
  for (let j = 0; j < 11; j++) {
    const a = j * 2.401 + R() * 0.45;
    const t = j / 10;
    const y = 1.412 + t * 1.533 + R() * 0.28;
    const d = (1.13 - 0.62 * t) * (0.96 + 0.23 * R());
    const p = s(y / 3.81),
      q = off(p, a, d, 0.89 + 0.38 * R());
    const m = off(p, a + 0.23, d * 0.53, 0.29 + 0.474 * R());
    const r = 0.081 * (1 - t * 0.51);
    f.tube(bark, [p, m, q], [r * 1.32, r * 0.9, r * 0.44], f.near ? 10 : 6);
    for (let i = 0; i < 5; i++) {
      const o = i === 0 ? m : mix(m, q, i === 1 ? 0.53 : 1);
      const b = a + R() * 3.9 - 1.95;
      const L = 0.26 + 0.49 * R();
      const tip = off(o, b, L, 0.22 + 0.425 * R());
      if (f.near || i < 3)
        f.tube(
          bark,
          [o, mad(mix(o, tip, 0.53), polar(b - 0.4, 0.063, -0.076), 1), tip],
          [r * 0.51, r * 0.281, 0.006],
          5,
        );
      const shade = 0.73 + 0.26 * R() + t * 0.136;
      for (let k = 0; k < 4; k++) {
        const aa = b + k * 1.58;
        const e = off(tip, aa, 0.36 + 0.433 * R(), 0.811 * R() - 0.34);
        const width = 0.677 + 0.47 * R(),
          l = R() - 0.5;
        if (k > 1 && !f.near) continue;
        const end: V = [e[0], min(4.86, e[1]), e[2]];
        spray(
          f,
          which,
          mix(o, tip, 0.57),
          end,
          polar(aa + 1.571, width * 1.013, l * width),
          [0, 0.079, 0],
          shade,
          f.near ? 2 : 1,
          l * 0.48,
        );
      }
    }
  }
}

function holly(f: Construction, k: number) {
  const R = sampler(413 + 522 * k);
  const n = 31;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399963;
    const t = i / n,
      h = 0.36 + t * 0.53 + 0.23 * R();
    const d = (0.963 - 0.83 * t * t) * (0.67 + 0.36 * R());
    const p = polar(a, 0.362 * R(), 0.015),
      q = polar(a, d, h);
    const mid = polar(a + 0.157, d * 0.56, h * 0.49);
    const w = 0.64 + R() * 0.35;
    const b = R() * 0.54 - 0.28;
    const shade = 0.74 + R() * 0.21 + 0.12 * t;
    if (f.near) f.tube(bark, [p, mid, q], [0.014, 0.009, 0.003], 5);
    if (f.near || i % 3 !== 0) {
      if (i < 13) {
        const o = polar(a, d * 0.583, 0.0);
        spray(
          f,
          i % 2 ? 8 : 4,
          o,
          off(o, a, 0.194 + 0.126 * b, h * 0.732),
          polar(a + 1.571, 0.487),
          [0, 0.04, 0],
          0.76,
          2,
        );
        const start = off(o, a, 0.034, 0.19);
        spray(
          f,
          4,
          start,
          off(start, a, 0.17 + 0.081 * b, h * 0.823),
          polar(a + 1.571, 0.49),
          [0, 0.027, 0],
          shade,
          2,
          b * 0.82,
        );
      }
      spray(
        f,
        k === 1 ? 3 : 4,
        p,
        q,
        polar(a + PI * 0.5, w),
        polar(a + 0.21, d * 0.071),
        shade,
        f.near ? 3 : 1,
        b,
      );
      spray(
        f,
        4,
        p,
        off(q, a, -0.1, 0.096),
        polar(a + 0.83, w * 0.78),
        polar(a, d * 0.114),
        shade,
        f.near ? 2 : 1,
        -b,
      );
    }
  }
}

export function stand(
  id: string,
  w: number,
  h: number,
  d: number,
  detail: number,
  build: (f: Construction) => void,
): SurfaceBlueprint {
  return {
    ...spec(id, [], {}, detail, form('stand', [0, h * 0.5, 0], [w, h, d], build)),
    foliage: true,
  };
}
export const copse = [
  stand('pine', 3.3, 4.92, 3.3, 12, (f) => spruce(f, 0)),
  stand('fir', 4.41, 7.74, 4.41, 6, (f) => spruce(f, 1)),
  stand('fir-slender', 3.91, 7.74, 3.91, 6, (f) => spruce(f, 2)),
  stand('sycamore', 5.31, 5.29, 5.31, 14, (f) => maple(f, 0)),
  stand('sycamore-gold', 5.31, 5.29, 5.31, 14, (f) => maple(f, 1)),
  stand('holly', 2.13, 1.26, 2.13, 9, (f) => holly(f, 0)),
  stand('hazel', 2.13, 1.26, 2.13, 9, (f) => holly(f, 1)),
];

export const crowns = copse.map((b) => surfaceModel(b));
export function thicket(a: Placement) {
  const id = a.p.type;
  if (id !== 'pine' && id !== 'bush' && id !== 'tree') return false;
  const s = a.seed,
    k = id === 'pine' ? 0 : (id === 'tree' ? 3 : 5) + (s > 0.74 ? 1 : 0);
  const t = 0.86 + 0.14 * hash2(a.p.x + 7, a.p.z * 3),
    r = 0.881 + 0.16 * s;
  furnish(a, copse[k], tint(0xfff9ed, t), 0, 0, 0, s * 6.283, r, 1, r);
  return true;
}

// Forest verges sit astride the blocking plane. Short sprays cover its foot,
// partial boles and hanging runners in front, a separate row of crowns above.
function verge(f: Construction, k: number) {
  const R = sampler(5561 + 795 * k);
  const s = k === 1 ? 1 : -1;
  for (let i = 0; i < 2; i++) {
    const x = s * (i ? 0.641 : -0.553),
      r = i ? 0.156 : 0.068;
    if (i === 1 && k === 0) continue;
    const p = [x, 0, -0.018] as V;
    const d = s * 0.091;
    f.loft(
      bark,
      [
        [0, r * 1.54, r * 1.61, x, -0.017],
        [0.324, r * 1.081, r * 1.21, x, 0.021],
        [1.263, r, r, x + d, 0.01],
        [3.1, r * 0.83, r * 0.89, x + d, 0.013],
        [4.7, r * 0.71, r * 0.71, x + d * 2, -0.047],
        [5.83, r * 0.46, r * 0.49, x + d * 1.9, -0.19],
      ],
      f.near ? 15 : 6,
    );
    for (let j = 0; j < 7; j++) {
      if (f.near) {
        const a = j * 2.48;
        const r = 0.216 + 0.167 * sin(j * 0.317);
        f.tube(
          bark,
          [
            [x, 0.49, -0.04],
            off(p, a, 0.181, 0.147),
            off(p, a, r * 1.41, 0.093),
            off(p, a + 0.37, r * 2, 0.013),
          ],
          [0.103, 0.092, 0.06, 0.012],
          6,
        );
      }
      const y = 0.74 + 0.621 * j;
      const o: V = [x + d, y, 0.01];
      const tip: V = [x + d + sin(j * 4.35) * 0.51, y + 0.213, 0.177 + 0.071 * cos(j * 1.24)];
      f.tube(bark, [o, tip], [r * 0.31, 0.008], f.near ? 6 : 3);
      if (j >= 1)
        spray(
          f,
          j % 3 === 0 ? 1 : 0,
          o,
          tip,
          [0.112, 0.51, 0.17],
          [0.052, -0.12, 0.006],
          0.73,
          f.near ? 2 : 1,
        );
    }
  }
  // A low impenetrable understorey on the edge of the path. Keep eye height
  // clear and the stems themselves within the blocker's collision margin.
  for (let i = 0; i < 13; i++) {
    const x = -0.946 + i * 0.152;
    const y = 0.431 + R() ** 2 * 0.98;
    const z = R() * 0.241;
    const a = R() * PI - 1.57;
    const n = R() < 0.54 ? 4 : 2;
    const b = 0.81 + R() * 0.41;
    const h = 0.43 + R() * 0.68;
    if (!f.near && i % 2) continue;
    spray(
      f,
      n,
      [x, 0, z],
      [x + 0.32 * sin(a), y, z + 0.013],
      polar(a * 0.49, b),
      [0, 0.014, 0.152],
      0.83,
      f.near ? 2 : 1,
      0.19 * sin(i),
    );
    spray(
      f,
      5,
      [x, 0, 0.063 + z * 0.48],
      [x + sin(a) * 0.32, h * 0.53, 0.31 + cos(a) * 0.31],
      polar(a, h * 0.51),
      [0, 0.249, 0.128],
      0.87,
      3,
      0.07,
    );
    if (f.near)
      spray(
        f,
        i % 3 === 2 ? 11 : 8,
        [x, 0, 0.139 + z],
        [x + 0.091, 0.21 + 0.253 * h, z + 0.224],
        polar(0.1, 0.399),
        [0, 0, 0.003],
        0.79,
        1,
      );
  }
  for (let j = 0; j < 6; j++) {
    const x = R() * 1.72 - 0.867,
      y = 1.49 + R() * 3.4;
    const p: V = [x, y, -0.04];
    const l = 0.84 + 0.59 * R();
    const shade = 0.68 + 0.31 * R();
    const q: V = [x + 0.79 * (R() - 0.5), y + 0.39 * (R() - 0.5), 0.57 + R() * 0.69];
    if (y > 2.18) {
      spray(f, j % 2, p, q, [l, 0.116, 0.04], [0.04, -0.163, 0.051], shade, f.near ? 3 : 2, 0.17);
      spray(
        f,
        (j + 1) % 2,
        p,
        q,
        [0.26, l * 0.64, 0.071],
        [0, -0.176, 0.01],
        shade,
        f.near ? 2 : 1,
        0.127,
      );
      if (j % 3 === 0)
        spray(
          f,
          6,
          q,
          [q[0] + 0.1, y - 0.91, q[2] * 0.41],
          [0.71, 0.172, 0.14],
          [0, 0, 0.018],
          0.71,
          f.near ? 3 : 2,
        );
    }
    const a = R() * 2 - 1;
    const base: V = [p[0] - 0.164 * a, Math.max(0.07, y - 0.451), -0.024];
    f.tube(bark, [base, p, q], [0.038, 0.021, 0.003], 5);
    spray(
      f,
      4,
      base,
      [x + 0.21 * a, y + 0.61, 0.24],
      [0.78, 0.04, 0.096],
      [0, 0.02, 0.113],
      shade,
      f.near ? 2 : 1,
      0.12,
    );
  }
  for (let i = 0; i < 4; i++) {
    const p: V = [-0.94 + 0.64 * i, 0, 0.141],
      h = 1.031 + R() * 1.283;
    const a = (R() - 0.5) * 2.4;
    spray(
      f,
      12 + (i % 2),
      p,
      [p[0] + a * 0.19, h, 0.192],
      polar(a, 1.71),
      [0, 0.031, 0.11],
      0.87,
      f.near ? 2 : 1,
      0.09,
    );
    spray(
      f,
      4,
      p,
      [p[0] + a * 0.29, h * 0.64, 0.32],
      polar(a + 0.71, 0.96),
      [0, 0.167, 0.18],
      0.94,
      2,
      0.12,
    );
  }
}

function screen(f: Construction, short: boolean) {
  for (let j = 0; j < 7; j++) {
    const x = j * 0.314 - 1.0,
      d = 0.12 * sin(28 * j);
    const y = 0.98 + 0.079 * sin(j * 2.37);
    spray(
      f,
      j % 3 === 2 ? 2 : 4,
      [x, 0, 0.061],
      [x + 0.093, y, 0.041],
      [0.841, 0.151, 0.114],
      [0, 0, 0.107],
      0.83,
      f.near ? 2 : 1,
      0.158,
    );
    spray(
      f,
      4,
      [x, short ? 0.033 : 0.48, 0.086],
      [x + d, y + 0.036, 0.127],
      [0.723, 0.013, 0.081],
      [0.042, 0, 0.151],
      0.91,
      1,
      0.071,
    );
    if (f.near)
      spray(
        f,
        6,
        [x, y, -0.016],
        [x + d, 0.119, 0.16],
        [0.476, 0, 0.126],
        [0, 0.016, 0.1],
        0.73,
        2,
      );
    spray(
      f,
      4,
      [x, 0.981, -0.631],
      [x + d, y + 0.035, 0.192],
      [0.848, 0.142, 0.061],
      [0.137, 0.147, 0.022],
      0.87,
      f.near ? 2 : 1,
      0.13,
    );
  }
}
function distant(f: Construction, k: number) {
  // A top for clusters completely behind the playable boundary. Shallow
  // curved sails reduce distant overdraw compared to full branch geometry.
  const p: V = [0, 0, 0],
    q: V = [0.018, 5.46, 0.014];
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4;
    const d = polar(a, 2.99 + 0.24 * cos(a));
    spray(
      f,
      k === 0 ? 12 + (i % 2) : 14,
      p,
      q,
      d,
      polar(a + PI * 0.5, 0.29),
      0.76 + 0.13 * cos(i * 1.31),
      f.near ? 3 : 1,
      0.14,
    );
  }
}
function lip(f: Construction) {
  const R = sampler(361);
  for (let j = 0; j < 8; j++) {
    const x = -0.94 + j * 0.262;
    const a = R() * 1.4 - 0.7,
      h = 0.43 + R() * 1.26;
    const p: V = [x, h, 0.023];
    const q: V = [x + 0.416 * a, h + 0.27, 0.6 + R() * 0.759];
    spray(f, j % 2, p, q, [1.17, 0.27, 0.17], [0, -0.184, 0.031], 0.94, 2, a * 0.173);
    spray(f, j % 2, p, q, [0.06, 1.19, 0.223], [0, -0.22, 0.049], 0.82, 2, -0.1);
    spray(
      f,
      j % 2 ? 4 : 1,
      p,
      [x + 0.31 * a, 2.36 + R() * 0.8, 0.143],
      [1.05, 0.13, 0.075],
      [0.084, 0.17, 0.31],
      0.87,
      2,
      0.27,
    );
    if (j % 2)
      spray(
        f,
        6,
        [x, h + 0.283, 0.184],
        [x - 0.197, 0.103, 0.154],
        [0.83, 0.046, 0.041],
        [0, 0.07, 0.36],
        0.71,
        2,
        0.18,
      );
  }
}
export const patches = [
  stand('verge', 3.6, 6.3, 2.16, 6, (f) => verge(f, 0)),
  stand('verge-twin', 3.6, 6.3, 2.16, 6, (f) => verge(f, 1)),
  stand('hedge', 3.18, 1.34, 2.14, 5, (f) => screen(f, false)),
  stand('uncut-hedge', 3.18, 1.34, 2.14, 5, (f) => screen(f, true)),
  stand('canopy', 3.6, 5.77, 3.6, 3, (f) => distant(f, 0)),
  stand('canopy-leaf', 3.6, 5.77, 3.6, 3, (f) => distant(f, 1)),
  stand('crown-rim', 3.8, 3.4, 3.2, 6, lip),
];
export const patchModels = patches.map((x) => surfaceModel(x));
