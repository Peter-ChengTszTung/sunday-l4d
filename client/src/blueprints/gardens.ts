import { settle } from './surfaces';
import { ornament, Construction, porcelain, timber } from './surfaces';
import { brushed, pitch, oak, trim } from './joinery';
import { M, tint, add, mix, type Point, type Paint, type V, type Section } from '../realism/forge';
import { iron, brass, sides } from '../realism/supply';

import { sampler } from '../realism/profile';
const { sin, cos, abs, hypot, PI } = Math;

import { industrial, ash } from './bogie';
import { stand, spray } from './woodland';

import { mad } from '../realism/forge';

const earth: Paint = [0x483628, M.rock],
  chalky: Paint = [0x948b77, M.rock];
function trough(f: Construction, k: number) {
  const n = f.near ? 32 : 12;
  const box = k < 2,
    cer = k === 2;
  const w = box ? 0.519 : cer ? 0.228 : 0.328,
    d = box ? 0.251 : w;
  const height = box ? 0.382 : cer ? 0.351 : 0.445;
  if (k === 0) {
    f.loft(
      chalky,
      [
        [0, w - 0.113, d - 0.043, 0, 0, 0.19],
        [0.083, w - 0.109, d - 0.043, 0, 0, 0.19],
        [0.107, w - 0.061, d - 0.027, 0, 0, 0.18],
        [0.39, w - 0.013, d - 0.007, 0, 0, 0.17],
        [0.411, w, d, 0, 0, 0.18],
        [0.447, w, d, 0, 0, 0.18],
        [0.451, w - 0.009, d - 0.009, 0, 0, 0.17],
        [0.451, w - 0.043, d - 0.043, 0, 0, 0.17],
        [0.44, w - 0.052, d - 0.052, 0, 0, 0.17],
        [0.362, w - 0.062, d - 0.061, 0, 0, 0.17],
      ],
      n,
    );
    for (const s of sides) {
      f.block(ash, [s * 0.421, 0.183, 0], [0.11, 0.264, 0.415], 0.016);
      f.lathe(
        iron,
        [s * 0.333, 0.175, 0.234],
        2,
        [
          [-0.019, 0.018],
          [0.007, 0.018],
        ],
        10,
      );
      f.lathe(
        pitch,
        [s * 0.333, 0.17, 0.243],
        2,
        [
          [-0.009, 0.016],
          [0.007, 0.016],
        ],
        10,
      );
    }
    if (f.near) {
      f.block(industrial(0x365350), [0, 0.249, 0.245], [0.356, 0.142, 0.014], 0.007);
      f.print(brass, 'PARKS', 0, 0.25, 0.254, 0.061);
      for (let s of sides) f.pin(brass, s * 0.147, 0.25, 0.254, 0.009);
    }
  } else if (k === 1) {
    for (let s of sides) {
      f.block(trim, [s * 0.332, 0.048, 0], [0.103, 0.096, 0.407], 0.014);
      for (let j = 0; j < 3; j++) {
        const y = 0.138 + j * 0.117;
        f.block(
          timber(tint(0x795237, 1 + 0.09 * sin(s * 3.4 + j))),
          [0, y, s * (d - 0.028)],
          [2 * w, 0.109, 0.054],
          f.near ? 0.006 : 0,
        );
        f.block(oak, [s * (w - 0.026), y, 0], [0.052, 0.11, 2 * d - 0.107], f.near ? 0.007 : 0);
      }
      f.block(ash, [0, 0.422, s * (d - 0.031)], [w * 2 + 0.012, 0.027, 0.069], 0.007);
      f.block(ash, [s * (w - 0.03), 0.423, 0], [0.069, 0.027, 2 * d - 0.119], 0.007);
      for (let t of sides) {
        const x = 0.436 * t;
        f.block(industrial(0x425449), [x, 0.246, s * d], [0.049, 0.346, 0.023], 0.008);
        if (f.near)
          for (let i = 0; i < 3; i++)
            f.lathe(
              brushed,
              [x, 0.133 + i * 0.118, s * (d + 0.011)],
              2,
              [
                [-0.006, 0.011],
                [0.006, 0.011],
              ],
              7,
            );
      }
    }
  } else if (cer) {
    f.lathe(
      porcelain(0xb4a180),
      [0, 0, 0],
      1,
      [
        [0, 0.181],
        [0.009, 0.208],
        [0.032, 0.211],
        [0.061, 0.208],
        [0.064, 0.151],
        [0.131, 0.159],
        [0.314, 0.201],
        [0.327, 0.223],
        [0.368, 0.229],
        [0.38, 0.216],
        [0.38, 0.193],
        [0.326, 0.181],
      ],
      n,
    );
    f.lathe(
      industrial(0x48736b),
      [0, 0.339, 0],
      1,
      [
        [-0.016, 0.219],
        [-0.004, 0.224],
        [0.013, 0.228],
        [0.019, 0.226],
      ],
      n,
      false,
    );
    f.lathe(
      industrial(0x925c44),
      [0, 0.22, 0],
      1,
      [
        [-0.023, 0.177],
        [0.036, 0.191],
      ],
      n,
      false,
    );
  } else {
    f.loft(
      brushed,
      [
        [0, 0.292, 0.292, 0, 0, 0.178],
        [0.067, 0.294, 0.294, 0, 0, 0.178],
        [0.084, 0.315, 0.315, 0, 0, 0.184],
        [0.463, 0.321, 0.321, 0, 0, 0.18],
        [0.495, 0.319, 0.319, 0, 0, 0.18],
        [0.505, 0.311, 0.311, 0, 0, 0.18],
        [0.503, 0.278, 0.278, 0, 0, 0.18],
        [0.436, 0.271, 0.271, 0, 0, 0.18],
      ],
      n,
    );
    for (let s of sides) {
      for (let j = 0; j < 11; j++) {
        const x = (j - 5) * 0.047;
        f.block(
          timber(tint(0x785239, 0.96 + 0.117 * cos(5 * j))),
          [x, 0.261, s * 0.319],
          [0.042, 0.336, 0.033],
          0.003,
        );
        f.block(
          timber(tint(0x79523b, 0.975 + 0.095 * sin(4 * j))),
          [s * 0.319, 0.263, x],
          [0.033, 0.338, 0.041],
          0.003,
        );
      }
    }
  }
  const hw = w - (cer ? 0.04 : 0.054),
    hd = d - (cer ? 0.04 : 0.054);
  f.loft(
    earth,
    [
      [height - 0.059, hw, hd, 0, 0, cer ? 1 : 0.184],
      [height, hw, hd, 0, 0, cer ? 1 : 0.187],
    ],
    n,
  );
  if (!f.near) return;
  const R = sampler(4128 + k * 193);
  for (let j = 0; j < (box ? 62 : 28); j++) {
    const x = (R() - 0.5) * 1.78 * hw,
      z = (R() - 0.5) * 1.764 * hd;
    if (cer && hypot(x, z) > hw - 0.018) continue;
    const a = 0.012 + R() * 0.027;
    f.oval(
      [tint(R() < 0.25 ? 0x988671 : 0x685242, 0.69 + 0.45 * R()), M.rock],
      [x, height, z],
      [a, a * 0.586, a * 0.817],
      7,
      4,
    );
  }
}
export const vessels = [0, 1, 2, 3].map((i) =>
  ornament(
    ['precast', 'batten', 'saucer', 'arboretum'][i],
    i < 2 ? 1.071 : 0.691,
    0.532,
    i < 2 ? 0.557 : 0.691,
    7,
    (f) => trough(f, i),
  ),
);

const polar = (a: number, r: number, h = 0): V => [cos(a) * r, h, sin(a) * r];
const blade = (c: number): Paint => [c, M.culm];
function ribbon(
  f: Construction,
  p: Point,
  a: number,
  span: number,
  h: number,
  droop: number,
  w: number,
  c: number,
  tilt = 0,
) {
  const side = polar(a + 1.571, 1, tilt);
  const at = (v: number) => add(p, polar(a, span * v, h * v + droop * v * (1 - v) * 4));
  const face = (u: number, v: number) => {
    const rib = 2 * u - 1,
      b = 0.072 + 0.928 * sin(PI * v) ** 0.786;
    const q = mad(at(v), side, rib * w * b);
    q[1] += w * (abs(rib) * 0.274 + 0.098 * sin(v * 8 + 3 * a)) * b;
    return q;
  };
  f.surface(
    (u, v) => blade(tint(c, 0.561 + 0.558 * v + (u === 0.5 ? 0.136 : 0))),
    f.near ? 2 : 1,
    f.near ? 6 : 3,
    face,
  );
}
function flowering(f: Construction, dry: boolean) {
  const R = sampler(dry ? 337 : 234);
  const hue = dry ? 0x9c8346 : 0x65813e;
  for (let j = 0; j < 7; j++) {
    const p: V = [(j - 3) * 0.118, 0, 0.214 * (R() - 0.5)];
    const a = R() * 6.283;
    const H = (dry ? 0.174 : 0.216) + 0.121 * R();
    for (let v = 0; v < 7; v++) {
      const b = a + v * 2.394;
      const h = H * (0.58 + 0.71 * R());
      const span = 0.094 + 0.19 * R();
      const side = polar(b + 1.57, 0.218 + R() * 0.096, 0.078 * R());
      const leaf = add(p, polar(b, span, h));
      const shade = 0.683 + 0.477 * R();
      if (f.near || v % 2 === 0)
        spray(
          f,
          dry ? 9 : v % 2 === 0 ? 7 : 5,
          p,
          leaf,
          side,
          [0, 0.076, 0],
          shade,
          f.near ? 3 : 2,
          0.38 * sin(b * 5),
        );
      if (f.near && v % 2) ribbon(f, p, b, 0.235, h * 0.852, 0.117, 0.019, hue);
    }
    if (dry) continue;
    for (let q = 0; q < 4; q++) {
      const turn = a + q * 1.732;
      const t = H + 0.051 + 0.109 * R();
      const tip = add(p, polar(turn, 0.076 + 0.127 * R(), t));
      const pivot = add(mix(p, tip, 0.57), polar(turn + 0.718, 0.036, 0.018));
      const size = 0.022 + 0.023 * R();
      const col = j % 3 === 1 ? 0xe4d7a1 : q ? 0xb55b46 : 0xdb993e;
      f.tube(blade(0x6b7937), [p, pivot, tip], [0.003, 0.0027, 0.0019], 4, false);
      if (f.near) {
        for (let k = 0; k < 6; k++) {
          const b = turn + k * 1.047;
          const petal = add(tip, polar(b, 0.58 * size, 0.182 * size));
          f.oval(
            blade(tint(col, 0.79 + 0.217 * abs(sin(b)))),
            petal,
            [size * 0.516, 0.012, size * 0.47],
            6,
            3,
          );
        }
        f.oval(blade(0xde9c3c), add(tip, [0, 0.013, 0]), [0.011, 0.009, 0.011], 8, 4);
      } else f.oval(blade(col), tip, [size, 0.019, size], 6, 3);
    }
  }
  settle(f);
}

function inside(f: Construction, tall: boolean) {
  const R = sampler(tall ? 373 : 892);
  if (!tall) {
    for (let j = 0; j < 31; j++) {
      const t = j / 30;
      const a = j * 2.42;
      const p = polar(a, (1 - t) * 0.123);
      const d = 0.061 + (0.248 + R() * 0.13) * (1 - t);
      const h = t * 0.53 + R() * 0.13 + 0.108;
      const color = tint(j % 5 === 1 ? 0x8b924c : 0x4a793e, 0.82 + 0.379 * R());
      ribbon(
        f,
        p,
        a,
        d,
        h,
        0.041 + 0.092 * (1 - t),
        0.018 + R() * 0.042,
        color,
        0.14 * sin(j * 4.5),
      );
    }
    settle(f);
    return;
  }
  const bark: Paint = [0x766041, M.bark];
  const q = (t: number): V => [0.097 * sin(t * 2.1), 0.771 * t, 0.042 * sin(t * 3.18)];
  const rings: Section[] = [];
  const segments = f.near ? 16 : 4;
  for (let j = 0; j <= segments; j++) {
    const t = j / segments;
    const p = q(t);
    const r = 0.064 - 0.023 * t;
    rings.push([p[1], r, r, p[0], p[2]]);
    if (f.near && j > 0 && j < segments) {
      rings.push([p[1] + 0.016, r + 0.012, r + 0.014, p[0], p[2]]);
      rings.push([p[1] + 0.023, r + 0.008, r + 0.012, p[0], p[2]]);
    }
  }
  f.loft(bark, rings, f.near ? 14 : 8);

  for (let j = 0; j < 18; j++) {
    const t = j / 17,
      a = j * 2.39996;
    const h = -0.321 + 0.794 * t + 0.104 * R(),
      r = 0.647 - 0.331 * t;
    const base = q(0.904 + 0.096 * t);
    const shade = tint(t < 0.14 ? 0x8e833a : 0x537339, 0.756 + 0.517 * R());
    const arc = (v: number) => add(base, polar(a, r * v, h * v + 0.293 * 4 * v * (1 - v)));
    const n = f.near ? 12 : 5;
    if (f.near)
      f.tube(
        blade(shade),
        Array.from({ length: 10 }, (_, i) => arc(i / 9)),
        Array.from({ length: 10 }, (_, i) => 0.014 - i * 0.00134),
        6,
      );
    else spray(f, 5, base, arc(1), polar(a + 1.57, 0.443, 0.052), [0, 0.271, 0], 1, 4, 0.163);
    if (f.near) {
      for (let k = 1; k < n; k++) {
        const v = k / n,
          p = arc(v),
          b = a + sin(k * 2 + j) * 0.027;
        for (const s of sides) {
          const d = 0.055 + (0.061 + 0.199 * (1 - t * 0.43)) * sin(v * PI);
          const turn = b + s * (1.14 - 0.38 * v);
          const slope = (h + 1.16 * (1 - 2 * v)) * 0.107;
          ribbon(
            f,
            p,
            turn,
            d,
            slope - 0.174 * (1 - 0.44 * t),
            0.033,
            0.018 + 0.021 * (1 - v),
            tint(shade, 1 + 0.107 * sin(k * 5)),
            s * 0.44,
          );
        }
      }
    }
  }
}
export const shoots = [
  stand('yarrow', 1.607, 0.56, 0.932, 8, (f) => flowering(f, false)),
  stand('thatch', 1.64, 0.49, 0.9, 7, (f) => flowering(f, true)),
  stand('aspidistra', 1.087, 0.85, 1.17, 9, (f) => inside(f, false)),
  stand('palm', 1.783, 1.65, 1.745, 10, (f) => inside(f, true)),
];
