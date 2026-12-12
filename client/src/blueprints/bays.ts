import { ornament, settle, Construction, timber } from './surfaces';
import { brushed } from './joinery';
import { type V } from '../realism/forge';
import { ink, iron, plastic, sides } from '../realism/supply';
import { machined } from '../realism/workshop';
import { weave } from '../realism/garments';

const { sin, cos, floor, PI, pow } = Math;

import { linen } from './bedding';
// High-impact vinyl guard with continuous hand grip and steel returns.
// End caps occur only at real openings, never at a render chunk boundary.
function guard(f: Construction, first: boolean, last: boolean) {
  const lo = first ? -0.878 : -1,
    hi = last ? 0.878 : 1,
    n = f.near ? 14 : 7;
  const len = hi - lo - 0.001,
    mid = (hi + lo) * 0.5;
  const olive = plastic(0x687364),
    edge = plastic(0x464d48);
  // Laminate, bumper skin and two narrow ribs.
  f.block(edge, [mid, 0.051, 0.047], [len, 0.096, 0.026], 0.006);
  f.block(olive, [mid, 0.048, 0.064], [len, 0.088, 0.026], 0.006);
  f.block(ink, [mid, 0.075, 0.078], [len, 0.006, 0.003]);
  f.block(ink, [mid, 0.016, 0.078], [len, 0.003, 0.004]);
  const timberGrip = timber(0x997559);
  f.lathe(
    timberGrip,
    [0, 0.14, 0.112],
    0,
    [
      [lo, 0.028],
      [hi, 0.028],
    ],
    n,
    false,
  );
  for (const s of sides) {
    const x = 0.593 * s;
    f.block(iron, [x, 0.057, 0.018], [0.081, 0.114, 0.036], 0.007);
    f.tube(
      brushed,
      [
        [x, 0.053, 0.078],
        [x, 0.053, 0.115],
        [x, 0.075, 0.115],
        [x, 0.126, 0.112],
      ],
      0.014,
      8,
    );
    if (f.near) {
      f.lathe(
        prong,
        [x, 0.14, 0.112],
        0,
        [
          [-0.023, 0.031],
          [0.023, 0.031],
        ],
        n,
        false,
      );
      f.pin(prong, x, 0.041, 0.081, 0.01);
    }
    if (!(s === -1 ? first : last)) continue;
    const xx = s * 0.878,
      h = f.near ? 8 : 4;
    f.block(edge, [xx + s * 0.019, 0.05, 0.045], [0.044, 0.094, 0.08], 0.016);
    f.lathe(
      prong,
      [xx, 0.14, 0.112],
      0,
      [
        [-0.025, 0.031],
        [0.025, 0.031],
      ],
      n,
      false,
    );
    f.tube(
      brushed,
      Array.from(
        { length: h + 1 },
        (_, i) =>
          [
            xx + s * 0.078 * sin((i * PI * 0.5) / h),
            0.14,
            0.034 + 0.078 * cos((i * PI * 0.5) / h),
          ] as V,
      ),
      0.028,
      n,
      false,
    );
    f.lathe(
      prong,
      [xx + s * 0.078, 0.14, 0],
      2,
      [
        [0, 0.042],
        [0.02, 0.042],
        [0.025, 0.033],
        [0.05, 0.032],
      ],
      n,
    );
  }
}
const prong = machined(0x7b7368);
export const handrails = [0, 1, 2, 3].map((i) =>
  ornament('corridor-' + i, 2, 0.184, 0.15, 8, (f) => guard(f, !!(i & 1), !!(i & 2))),
);

/** Gather the curtain by moving its outer folds inwards near the tie.
 * Sewn hems and piping follow the very same surface as the pleats. */
export function pleats(f: Construction, cx: number, cz: number, w: number, h: number) {
  const folds = 6;
  const drape = (u: number, v: number, side: number): V => {
    const band = w > 1 ? 0 : Math.exp(-pow((v - 0.423) / 0.07, 2));
    const a = u * PI * 2 * folds + 0.47 * sin(7 * u + v * 5.7);
    const fold = cos(a) + 0.11 * cos(a * 2.2 + v * 4.71);
    const x = (u - 0.5) * w * (1 - 0.33 * band + (w > 1 ? 0.054 : 0.19) * pow(1 - v, 4));
    const y = v * h + 0.017 * (1 + cos(a)) * pow(1 - v, 5) + 0.005 * cos(27 * u) * sin(v * PI);
    const depth = (0.055 - 0.023 * band) * fold + 0.017 * cos(v * 5.6 + u * 2.8) * sin(v * PI);
    return [cx + x, y, cz + depth + side * 0.002];
  };
  const n = f.near ? 84 : 30,
    m = f.near ? 28 : 11;
  for (const s of sides) {
    const ink = (u: number, v: number, i: number, j: number) =>
      w > 1 &&
      Math.abs(v - 0.745) < 0.085 &&
      Math.abs(u - 0.5) < 0.101 &&
      (Math.abs(v - 0.745) < 0.034 || Math.abs(u - 0.5) < 0.033)
        ? weave(0xddceb2)
        : linen(
            (j === 0 || j === m || i === 0 || i === n ? 0.72 : 1) *
              (0.94 + 0.063 * cos(u * folds * PI * 2)),
          );
    f.surface(ink, n, m, (u, v) => drape(u, v, s), { reverse: s < 0 });
    if (f.near)
      for (const v of [0.036, 0.929, 0.972]) {
        const path = Array.from({ length: n + 1 }, (_, i) => drape(i / n, v, s));
        f.tube(linen(0.655), path, 0.0026, 4);
      }
    if (f.near)
      f.tube(
        linen(0.788),
        Array.from({ length: m + 1 }, (_, i) => drape((s + 1) * 0.5, i / m, 0)),
        0.0032,
        5,
      );
  }
  if (w <= 1) {
    for (const [y, xw, zw, depth] of [
      [0.389, 0.36, 0.035, 0.004],
      [0.396, 0.35, 0.038, 0.006],
      [0.452, 0.35, 0.038, 0.004],
      [0.459, 0.36, 0.035, 0.004],
    ]) {
      f.loft(
        weave(0x4d6258),
        [
          [h * y, xw * w, zw, cx, cz, 0.68],
          [h * y + depth, xw * w, zw, cx, cz, 0.68],
        ],
        f.near ? 26 : 12,
        false,
      );
    }
    f.loft(
      linen(0.803),
      [
        [h * 0.391, w * 0.385, 0.042, cx, cz, 0.66],
        [h * 0.421, 0.35 * w, 0.041, cx, cz, 0.67],
        [h * 0.458, 0.385 * w, 0.042, cx, cz, 0.66],
      ],
      f.n,
      false,
    );
  }
  for (let k = 0; k < folds; k++) {
    const x = cx + ((k + 0.5) / folds - 0.5) * w;
    f.lathe(
      prong,
      [x, h + 0.093, cz],
      0,
      [
        [-0.005, 0.029],
        [-0.005, 0.038],
        [0.005, 0.038],
        [0.005, 0.029],
      ],
      f.near ? 14 : 6,
      false,
      true,
    );
    f.tube(
      iron,
      [
        [x, h + 0.057, cz],
        [x, h + 0.023, cz - 0.042],
        [x, h - 0.013, cz - 0.046],
      ],
      0.0038,
      5,
    );
    f.pin(iron, x, h - 0.016, cz - 0.042, 0.008);
  }
}
function privacy(f: Construction, w: number, left: boolean) {
  const h = 2.077,
    x = (w * 0.5 - 0.299) * (left ? -1 : 1);
  f.lathe(
    brushed,
    [0, h + 0.093, 0],
    0,
    [
      [-w * 0.5, 0.016],
      [w * 0.5, 0.016],
    ],
    f.n,
  );
  for (const s of sides) {
    const a = (w * 0.5 - 0.019) * s;
    f.lathe(
      prong,
      [a, h + 0.093, 0],
      0,
      [
        [-0.015, 0.061],
        [0.015, 0.061],
      ],
      f.n,
    );
    f.lathe(
      iron,
      [a - 0.034 * s, h + 0.093, 0],
      0,
      [
        [-0.021, 0.029],
        [0.021, 0.029],
      ],
      f.n,
    );
  }
  pleats(f, x, 0, 0.367, h);
  settle(f);
}
export const curtains = Array.from({ length: 6 }, (_, i) => {
  const w = 2 + 2 * floor(i / 2);
  return ornament('privacy-' + i, w, 2.25, 0.176, 10, (f) => privacy(f, w, !!(i % 2)));
});

import { castor } from './joinery';
// Bed-side model. Weighted T feet keep every bit of the hanging inside
// the two-by-four metre bed footprint. The overhead bar clears the IV.
function frame(f: Construction, length: number, height: number, portable: boolean) {
  const h = height - 0.36,
    bar = h + 0.093 + 0.243,
    half = length * 0.5;
  for (const s of sides) {
    const x = s * (half - 0.072);
    const c = plastic(0xc5c3b2);
    if (portable) {
      for (const z of [-0.108, 0.108]) castor(f, [x, 0, z], s * 0.317, 0.563);
      f.block(iron, [x, 0.094, 0], [0.049, 0.033, 0.292], 0.013);
    } else {
      f.block(iron, [x, 0.021, 0], [0.317, 0.042, 0.245], 0.017);
      for (const t of sides) f.pin(prong, x + 0.117 * t, 0.042, 0.068, 0.017, 1);
    }
    f.lathe(
      brushed,
      [x, 0, 0],
      1,
      [
        [portable ? 0.078 : 0.025, 0.037],
        [0.155, 0.028],
        [0.171, 0.018],
        [bar, 0.018],
        [bar + 0.024, 0.014],
      ],
      f.near ? 14 : 7,
    );
    f.lathe(
      c,
      [x, bar, 0],
      1,
      [
        [-0.046, 0.021],
        [-0.012, 0.037],
        [0.021, 0.037],
        [0.036, 0.022],
      ],
      f.n,
    );
    f.lathe(
      c,
      [x, 1.065, 0],
      1,
      [
        [-0.041, 0.024],
        [0.071, 0.024],
      ],
      f.n,
    );
  }
  f.lathe(
    brushed,
    [0, bar, 0],
    0,
    [
      [-half, 0.016],
      [half, 0.016],
    ],
    f.near ? 12 : 6,
  );
}
export const bedside = [0, 1].map((i) =>
  ornament('gather-' + i, 3.517, 2.362, 0.26, 10, (f) => {
    const a = new Construction(f.near, {});
    frame(f, 3.339, 2.333, false);
    pleats(a, i === 0 ? 1.147 : -1.2, 0, i === 0 ? 0.616 : 0.467, 1.973);
    f.put(a.g, [0, 0.243, 0]);
  }),
);
export const portable = ornament('folding-screen', 1.724, 1.805, 0.311, 9, (f) => {
  const w = 1.72,
    h = 1.789;
  frame(f, w, h, true);
  const a = new Construction(f.near, {});
  pleats(a, 0, 0, 1.251, h - 0.36);

  f.put(a.g, [0, 0.243, 0]);
  settle(f);
});
