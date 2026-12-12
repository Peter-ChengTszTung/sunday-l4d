import { hash2 } from '../../../shared/level';
import { ornament, settle } from './surfaces';

import { M, tint, add, type Paint, type V } from '../realism/forge';
import { Supply, sides } from '../realism/supply';

import { sampler } from '../realism/profile';
const { sin, cos, sqrt, floor, round, PI } = Math;

import type { Deco } from '../../../shared/level';
import type { Stock } from '../realism/stock';
import { trs } from '../geo';
import { surfaceModel } from './surfaces';

type Bird = 'pigeon' | 'tern' | 'mallard' | 'hen';
const mantle = (c: number): Paint => [c, M.feather];
const off = 0xded7c2;
function nest(kind: Bird, tucked = false) {
  const duck = kind === 'mallard' || kind === 'hen',
    tern = kind === 'tern',
    dark = kind === 'mallard',
    hen = kind === 'hen';
  const breast = dark ? 0x80412e : hen ? 0x956e47 : tern ? off : 0x423b45;
  const wing = dark ? 0x958d79 : hen ? 0x78634b : tern ? 0x808891 : 0x596274;
  const hood = dark ? 0x17423b : hen ? 0x97774e : tern ? 0x26292c : 0x3c4d59;
  const toe = dark ? 0xb75c24 : tern ? 0xc73921 : 0x9a4c37;
  const vivid = dark ? 0xb99036 : hen ? 0x714f2e : tern ? 0xc74a26 : 0x4c4344;
  return ornament('bird-' + kind + (tucked ? '-sleep' : ''), 0.286, 0.467, 0.741, 8, (f) => {
    const n = f.near ? 18 : 9;
    const base = duck ? 0 : 0.07;
    f.loft(
      (_u, _v, i, j) => {
        const a = (i * 2 * PI) / n;
        if (j >= 7) {
          if (dark && j === 7) return mantle(off);
          if (tern) return mantle(off);
          return mantle(j < 8 ? breast : hood);
        }
        if (j < 2) return mantle(duck ? (hen ? 0xa28665 : 0xccc2a6) : tern ? 0xeee7d3 : 0x87818a);
        if (cos(a) < 0.014) return mantle(wing);
        return mantle(breast);
      },
      [
        [base, 0.067, 0.089, 0, -0.013],
        [base + 0.008, 0.087, 0.133, 0, -0.025],
        [base + 0.043, 0.106, 0.185, 0, -0.018],
        [base + 0.096, 0.118, 0.216, 0, -0.029],
        [base + 0.134, 0.107, 0.218, 0, -0.039],
        [base + 0.168, 0.097, 0.193, 0, -0.009],
        [base + 0.189, 0.081, 0.12, 0, 0.056],
        [base + 0.194, 0.076, 0.089, 0, 0.083],
        [base + 0.202, 0.069, 0.069, 0, 0.102],
        [base + 0.214, 0.061, 0.058, 0, 0.112],
        [base + 0.235, 0.055, 0.057, 0, 0.119],
        [base + 0.251, 0.039, 0.046, 0, 0.12],
      ],
      n,
    );
    const R = sampler(301);
    for (const s of sides) {
      // The primaries overlap a narrower tail fan. The blue speculum is
      // bounded by a narrow light bar on both sides.
      const vane = new Supply(f.near);
      vane.oval(mantle(wing), [0, 0, 0], [0.058, 0.079, 0.172], n, 7);
      if (f.near)
        for (let i = 0; i < 14; i++) {
          const t = i / 13;
          const main = t < 0.431;
          const color = main
            ? duck
              ? i === 0 || i === 5
                ? off
                : 0x263865
              : tern
                ? 0x2e343b
                : 0x394052
            : wing;
          const y = (t - 0.5) * 0.124,
            X = s * (0.012 + 0.041 * sqrt(1 - (t - 0.5) ** 2 * 3.81));
          const strip = new Supply(true);
          strip.oval(
            mantle(tint(color, 0.553 + R() * 0.437)),
            [0, 0, 0],
            [0.004, 0.013 + R() * 0.009, main ? 0.089 + 0.044 * R() : 0.046 + 0.051 * R()],
            9,
            5,
          );
          vane.put(strip.g, [X, y, -0.047 + 0.053 * t], -0.111 * s, 0.086 + 0.21 * t);
          if (!main && i % 2 === 0)
            vane.oval(
              mantle(tint(wing, 1.28)),
              [X + s * 0.003, y, 0.019],
              [0.005, 0.014, 0.046 + R() * 0.027],
              8,
              5,
            );
        }
      if (f.near)
        for (let j = 0; j < 5; j++) {
          for (let k = 0; k < 9; k++) {
            const a = (k + R() * 0.44 - 4) * 0.23;
            const b = 0.12 + j * 0.218 + R() * 0.137;
            const tip = new Supply(true);
            const hue = hen
              ? k % 3
                ? 0x745338
                : 0x594630
              : tern
                ? 0x98a09f
                : duck
                  ? 0x84776a
                  : 0x3e414c;
            tip.oval(
              mantle(tint(wing, 1.059 + R() * 0.41)),
              [0, 0, 0],
              [0.0039, 0.012, 0.021 + R() * 0.009],
              7,
              4,
            );
            tip.oval(
              mantle(tint(hue, 0.844 + 0.37 * R())),
              [s * 0.0019, 0, 0.007],
              [0.0035, 0.009, 0.02],
              7,
              4,
            );
            vane.put(
              tip.g,
              [0.058 * s * cos(a) * cos(b), 0.08 * sin(a), 0.171 * cos(a) * sin(b)],
              s * (b * 0.66),
              a * 0.25,
              s * a,
            );
          }
        }
      f.put(vane.g, [s * 0.073, base + 0.124, -0.067], s * 0.213, 0.169, -0.13 * s);
      for (let j = 0; j < (f.near ? 4 : 1); j++) {
        const feather = new Supply(f.near);
        feather.oval(
          mantle(j % 2 ? 0x463d34 : wing),
          [0, 0, 0],
          [0.026, 0.012, tern ? 0.138 : 0.092],
          f.near ? 9 : 5,
          4,
        );
        f.put(
          feather.g,
          [s * (0.013 + j * 0.014), base + 0.148, -0.24],
          s * (j * 0.09 + 0.044),
          0.22 + j * 0.017,
        );
      }
      if (!duck) {
        f.tube(
          toe,
          [
            [s * 0.058, 0.109, 0.033],
            [s * 0.047, 0.061, -0.014],
            [s * 0.049, 0.012, 0.012],
          ],
          0.009,
          6,
        );
        for (const i of [-1, 0, 1])
          f.tube(
            toe,
            [
              [s * 0.049, 0.01, 0.007],
              [s * 0.049 + i * 0.021, 0.006, 0.064 - i * i * 0.008],
            ],
            0.005,
            5,
          );
      }
    }

    const neck = base + 0.155;
    const head = new Supply(f.near);
    const cap = (color: number): Paint => [color, tucked ? M.feather : M.nape];
    const one = cap(hood);
    head.loft(
      (_u, _v, i, j) => (j > 5 || !tern ? one : cap(off)),
      [
        [-0.077, 0.02, 0.019],
        [-0.061, 0.049, 0.049],
        [-0.044, 0.06, 0.061, 0, 0.007],
        [-0.024, 0.067, 0.077, 0, 0.009],
        [-0.002, 0.07, 0.081, 0, 0.008],
        [0.017, 0.069, 0.078, 0, 0.006],
        [0.037, 0.063, 0.069],
        [0.062, 0.048, 0.053],
        [0.073, 0.026, 0.028],
        [0.076, 0.011, 0.012],
      ],
      n,
    );
    for (const s of sides) {
      if (hen) {
        head.oval(cap(0xb38754), [s * 0.056, 0.03, 0.005], [0.01, 0.006, 0.049], 9, 4);
        head.oval(cap(0x543928), [s * 0.061, 0.014, 0.016], [0.01, 0.004, 0.047], 9, 4);
      }
      const p: V = [s * 0.059, 0.013, 0.041];
      if (tucked)
        head.tube(
          cap(0x2a2724),
          [
            add(p, [s * 0.011, 0, -0.018]),
            add(p, [s * 0.004, -0.004, 0]),
            add(p, [-0.003 * s, 0.003, 0.016]),
          ],
          0.0026,
          5,
        );
      else {
        head.oval(
          cap(duck ? 0x715130 : tern ? 0x151516 : 0xd88724),
          p,
          [0.008, 0.011, 0.011],
          9,
          6,
        );
        head.oval(cap(0x151312), add(p, [s * 0.004, 0, 0.001]), [0.007, 0.008, 0.008], 9, 5);
        if (f.near)
          head.oval(cap(0xe0d6cb), add(p, [s * 0.01, 0.003, 0.001]), [0.002, 0.002, 0.002], 6, 3);
      }
    }
    const beak = new Supply(f.near);
    beak.loft(
      cap(vivid),
      duck
        ? [
            [0.05, 0.026, 0.025],
            [0.09, 0.028, 0.016, 0.0, 0.004],
            [0.129, 0.027, 0.011, 0, 0.012],
            [0.144, 0.019, 0.008, 0, 0.017],
            [0.149, 0.009, 0.005, 0, 0.021],
          ]
        : [
            [0.058, 0.018, 0.018],
            [0.094, 0.016, 0.014, 0, 0.001],
            [tern ? 0.206 : 0.127, 0.003, 0.003, 0, 0.008],
          ],
      n,
    );
    head.put(beak.g, [0, -0.018, 0], 0, PI / 2);
    if (f.near && duck)
      for (const s of sides) {
        head.oval(cap(0x392e25), [s * 0.014, -0.009, 0.094], [0.003, 0.002, 0.006], 7, 4);
        head.tube(
          cap(0x483122),
          [
            [s * 0.027, -0.028, 0.073],
            [s * 0.026, -0.036, 0.129],
            [s * 0.016, -0.039, 0.145],
          ],
          0.0014,
          5,
        );
      }
    f.put(
      head.g,
      [tucked ? 0.046 : 0, neck + (tucked ? 0.071 : 0.116), tucked ? 0.081 : 0.134],
      tucked ? 2.927 : 0.053,
      tucked ? 0.162 : 0.083,
    );
    settle(f);
  });
}
export const roosts = [
  nest('mallard'),
  nest('mallard', true),
  nest('hen'),
  nest('hen', true),
  nest('pigeon'),
  nest('tern'),
];

export function roost(stock: Stock, d: Deco, chapter: string) {
  const pigeon = d.text === 'pigeon',
    hx = round(d.x * 4),
    hz = round(d.z * 4),
    n = 3 + floor(hash2(hx * 3 + 1, hz * 7 + 5) * 3);
  for (let i = 0; i < n; i++) {
    const k = hash2(hx + i * 13, hz * 3 + i * 7),
      m = hash2(hx * 5 + i * 3, hz + i * 11);
    const duck = i % 3 === 1 ? 0 : 1,
      model = pigeon ? (chapter === 'ch5b' ? 5 : 4) : duck + ((i + (hx % 3)) % 3 === 1 ? 0 : 2);
    // The pigeon loft has a standing seam running lengthwise along Z.
    const a = (d.rot ?? 0) + (pigeon && chapter === 'ch1' ? PI * 0.5 : 0);
    const X = pigeon
      ? (i - (n - 1) / 2) * 0.42 + (k - 0.5) * 0.106
      : cos(i * 2.4) * (0.356 + k * 0.469);
    const Z = pigeon ? (m - 0.5) * 0.06 : sin(i * 2.4) * (0.357 + m * 0.443);
    const size = (pigeon ? 0.664 : 0.993) * (0.926 + 0.122 * m);
    stock.place(
      surfaceModel(roosts[model]),
      trs(
        d.x + X * cos(a) + Z * sin(a),
        d.y,
        d.z - X * sin(a) + Z * cos(a),
        0,
        a + (pigeon ? (m < 0.3 ? PI : 0) + k - 0.5 : k * PI * 2),
        0,
        size,
        size,
        size,
      ),
    );
  }
}
