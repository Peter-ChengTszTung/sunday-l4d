// The supply crews used the same stamped pedestal for the outdoor
// installations. Woven bags overlap round the perimeter in offset courses.
import { Forge, M, tau, tint, type V } from './forge';
import { cushion } from './linen';
import { steel, rubber } from './garments';
import { oxide, machined } from './workshop';

export const PIVOT_Y = 1.032;
export function shelter() {
  const f = new Forge();
  for (let i = 0; i < 9; i++) {
    for (let row = 0; row < 2; row++) {
      const bend = -2.419 + (i + row * 0.51) * 0.555;
      const r = 1.152 + 0.021 * Math.cos(i * 4.4 + row);
      const seed = i * 7 + row * 9;
      const y = 0.134 + row * 0.223;
      const c = tint(row ? 0x918263 : 0x807155, 0.936 + 0.142 * Math.cos(seed));
      cushion(
        f,
        c,
        [Math.sin(bend) * r, y, -Math.cos(bend) * r],
        [0.724, 0.316, 0.463],
        -bend + 0.027 * Math.sin(seed * 0.64),
        0.056 * Math.cos(seed * 2.87),
        seed,
        1,
      );
    }
  }
  const paint = oxide(0x54564f),
    iron = steel(0x756959),
    dark = oxide(0x353a38);
  f.lathe(
    paint,
    [0, 0, 0],
    1,
    [
      [0, 0.362],
      [0.036, 0.362],
      [0.054, 0.347],
      [0.059, 0.22],
      [0.084, 0.192],
      [0.091, 0.126],
      [0.149, 0.117],
      [0.17, 0.114],
    ],
    32,
  );
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10;
    const pt: V = [0.286 * Math.sin(a), 0, 0.286 * Math.cos(a)];
    f.lathe(
      dark,
      pt,
      1,
      [
        [0.052, 0.032],
        [0.065, 0.032],
      ],
      13,
    );
    f.lathe(
      iron,
      pt,
      1,
      [
        [0.06, 0.022],
        [0.082, 0.022],
        [0.087, 0.018],
      ],
      6,
    );
    if (i % 2 === 0) {
      const rotate = ([x, y, z]: V): V => [
        x * Math.cos(a) + z * Math.sin(a),
        y,
        z * Math.cos(a) - x * Math.sin(a),
      ];
      const back = new Forge();
      const rim = (x: number): V[] => [
        [x, 0.088, 0.09],
        [x, 0.059, 0.22],
        [x, 0.126, 0.185],
        [x, 0.391, 0.061],
      ];
      const l = rim(-0.013),
        r = rim(0.013);
      back.contour(paint, l, [-1, 0, 0]);
      back.contour(paint, r, [1, 0, 0]);
      for (const j of [0, 1, 2, 3]) {
        const k = (j + 1) % 4;
        back.face(j === 2 ? iron : paint, [l[j], r[j], r[k], l[k]]);
      }
      f.place(back.g, rotate, rotate);
    }
  }
  f.lathe(
    dark,
    [0, 0, 0],
    1,
    [
      [0.116, 0.091],
      [0.21, 0.088],
      [0.24, 0.074],
      [0.89, 0.074],
      [0.93, 0.112],
      [1.005, 0.112],
      [1.014, 0.095],
    ],
    26,
  );
  for (const [a, b, c] of [
    [0.194, 0.235, 0.092],
    [0.626, 0.641, 0.078],
    [0.71, 0.754, 0.086],
    [0.835, 0.878, 0.084],
    [0.936, 0.964, 0.117],
  ]) {
    f.lathe(
      paint,
      [0, 0, 0],
      1,
      [
        [a, c - 0.003],
        [a + 0.003, c],
        [b - 0.003, c],
        [b, c - 0.003],
      ],
      24,
    );
  }
  f.lathe(
    machined(0x96887a),
    [0, 0, 0],
    1,
    [
      [0.76, 0.075],
      [0.86, 0.075],
    ],
    24,
  );
  for (let i = 0; i < 3; i++) {
    const a = (tau * i) / 3;
    f.tube(
      iron,
      [
        [0.225 * Math.sin(a), 0.068, 0.225 * Math.cos(a)],
        [0.089 * Math.sin(a), 0.566, 0.089 * Math.cos(a)],
        [0.074 * Math.sin(a), 0.599, 0.074 * Math.cos(a)],
      ],
      0.019,
      12,
    );
  }
  f.block(dark, [0, 0.463, 0.081], [0.134, 0.207, 0.067], 0.008);
  f.block([0xaf8b4d, M.tape], [0, 0.491, 0.116], [0.109, 0.062, 0.003]);
  for (const s of [-1, 1])
    f.tube(
      rubber(0x232928),
      [
        [s * 0.052, 0.411, 0.102],
        [s * 0.127, 0.389, 0.166],
        [s * 0.105, 0.179, 0.19],
        [s * 0.165, 0.072, 0.128],
      ],
      0.014,
      9,
    );
  return f.g;
}
