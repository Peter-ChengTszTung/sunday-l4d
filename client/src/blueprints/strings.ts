import { type Deco, hash2 } from '../../../shared/level';
import { trs } from '../geo';
import type { Stock } from '../realism/stock';
import type { GlowSpot } from '../atmo';
import { ornament, surfaceModel } from './surfaces';
import { industrial, blackIron } from './bogie';
import { M, mixPaint, tint, type V, type Paint } from '../realism/forge';
import { iron, rub, brass } from '../realism/supply';

const { sin, cos, PI, hypot, round, max, min, atan2 } = Math;
const bronze = industrial(0x80613c);
const steel = industrial(0x384040);
const pole = ornament('string-post', 0.24, 4.119, 0.24, 14, (f) => {
  f.lathe(
    steel,
    [0, 0, 0],
    1,
    [
      [0, 0.115],
      [0.058, 0.115],
      [0.066, 0.081],
      [0.733, 0.067],
      [0.781, 0.047],
      [3.977, 0.031],
      [4.059, 0.039],
      [4.092, 0.021],
    ],
    f.near ? 14 : 6,
  );
  if (f.near) {
    for (const y of [0.228, 0.721, 3.879, 3.988])
      f.lathe(
        bronze,
        [0, y, 0],
        1,
        [
          [0, y > 3 ? 0.044 : 0.076],
          [0.047, y > 3 ? 0.044 : 0.076],
        ],
        12,
      );
    f.tube(
      rub,
      [
        [0, 4.05, 0.024],
        [0, 3.881, 0.055],
        [0, 0.808, 0.061],
        [0, 0.679, 0.034],
      ],
      0.011,
      6,
    );
    f.block(blackIron, [0, 0.563, 0.064], [0.071, 0.154, 0.037], 0.011);
    f.pin(brass, 0, 0.614, 0.085, 0.008);
  }
});
const strand = ornament('string-pair', 3, 0.061, 0.062, 10, (f) => {
  f.lathe(
    rub,
    [0, 0.012, 0],
    0,
    [
      [-1.5, 0.012],
      [1.5, 0.012],
    ],
    f.near ? 8 : 4,
  );
  if (f.near)
    f.tube(
      steel,
      [
        [-1.5, 0.043, 0.01],
        [0, 0.034, 0.008],
        [1.5, 0.043, 0.01],
      ],
      0.005,
      5,
    );
});
const paper = [0xf69948, 0xe0552e, 0xffd084, 0xe98d6d];
// Warm paper over a wire former, silk tassel and crimped copper cap.
// The darker top and bottom crimps keep the centre from reading as a bulb.
function globe(i: number) {
  const c = paper[i];
  const r = (v: number) => 0.051 + 0.119 * Math.pow(max(0, sin(PI * v)), 0.69);
  return ornament('festival-' + i, 0.342, 0.552, 0.342, 9, (f) => {
    const n = f.near ? 22 : 9;
    const steps = f.near ? 22 : 8;
    f.surface(
      (_u, v, _i, j): Paint => {
        const a = Math.pow(sin(v * PI), 0.537),
          b = f.near && j % 2 === 0 ? 0.758 : 1;
        return [tint(mixPaint(c, 0xffcc88, a * 0.232), b * (0.371 + 0.629 * a)), M.opal];
      },
      n,
      steps,
      (u, v, k, j) => {
        const R = r(v) + (j % 2 === 0 ? -0.0025 : 0.0025);
        return [R * sin(u * PI * 2), 0.099 + v * 0.343, R * cos(u * PI * 2)];
      },
      { loop: true },
    );
    for (const h of [0.085, 0.431]) {
      f.lathe(
        bronze,
        [0, h, 0],
        1,
        [
          [0, 0.051],
          [0.011, 0.065],
          [0.022, 0.061],
        ],
        n,
      );
    }
    f.lathe(
      rub,
      [0, 0.451, 0],
      1,
      [
        [0, 0.034],
        [0.046, 0.024],
        [0.053, 0.015],
        [0.094, 0.013],
      ],
      n,
    );
    f.block(steel, [0, 0.536, 0], [0.059, 0.035, 0.042], 0.005);
    const cord = industrial(i % 2 ? 0x803825 : 0x945732);
    f.lathe(
      cord,
      [0, 0, 0],
      1,
      [
        [0, 0.021],
        [0.051, 0.009],
        [0.068, 0.011],
        [0.095, 0.006],
      ],
      f.near ? 9 : 4,
    );
    if (f.near) {
      for (let j = 0; j < 4; j++) {
        const v = 0.105 + (0.79 * j) / 3;
        f.lathe(
          industrial(0x743b21),
          [0, 0.099 + 0.343 * v, 0],
          1,
          [
            [-0.0028, r(v) + 0.0036],
            [0.0028, r(v) + 0.0036],
          ],
          n,
        );
      }
      for (let j = 0; j < 3; j++) {
        const a = j * 2.094;
        f.tube(
          iron,
          Array.from({ length: 12 }, (_, k): V => {
            const v = k / 11;
            return [(r(v) + 0.004) * sin(a), 0.099 + 0.343 * v, (r(v) + 0.004) * cos(a)];
          }),
          0.0018,
          4,
        );
      }
    }
  });
}
const lanterns = paper.map((_, k) => globe(k));
export const garlands = [pole, strand, ...lanterns];

export function festivalLights(
  stock: Stock,
  d: Deco,
  chapter: string,
  glow: GlowSpot[],
  night: number,
) {
  const carnival = chapter === 'ch6b',
    water = chapter === 'ch1' && d.z === 24.16;
  const start = d.y - (carnival ? (d.z > 280 ? 4.1 : 3.9) : 0);
  const h = carnival ? d.y - start : (d.h ?? 4.4);
  const a: V = [d.x, start + h, d.z];
  const b: V = [d.x1 ?? d.x, a[1], d.z1 ?? d.z];
  if (carnival && b[0] === 192) b[0] -= 0.235;
  for (const [x, , z] of [a, b]) {
    const y = start - (water ? 0.423 : 0);
    stock.place(surfaceModel(pole), trs(x, y, z, 0, 0, 0, 1, (a[1] - y) / 4, 1));
  }
  const dx = b[0] - a[0],
    dz = b[2] - a[2];
  const D = hypot(dx, dz);
  if (D < 0.001) return;
  const n = max(2, round(D / (carnival ? 2.938 : 2.538)));
  const sag = min(h - 2.71, 0.436 + D * 0.0112);
  const point = (u: number): V => [a[0] + u * dx, a[1] - sag * 4 * u * (1 - u), a[2] + dz * u];
  const lead = surfaceModel(strand);
  for (let i = 0; i < n * 2; i++) {
    const p = point(i / (n * 2)),
      q = point((i + 1) / (n * 2));
    const dy = q[1] - p[1],
      dr = D / (n * 2);
    stock.place(
      lead,
      trs(
        (p[0] + q[0]) / 2,
        (p[1] + q[1]) / 2 - 0.01,
        (p[2] + q[2]) / 2,
        0,
        atan2(-dz, dx),
        atan2(dy, dr),
        hypot(dr, dy) / 3,
        1,
        1,
      ),
    );
    if (i % 2 === 0) continue;
    const r = hash2(round(a[0] * 9) + i, round(a[2] * 17));
    const code = ((i - 1) / 2 + round(a[0])) % 4;
    const k = (0.893 + 0.151 * r) * (h < 3.4 ? 0.813 : 1);
    stock.place(
      surfaceModel(lanterns[code]),
      trs(p[0], p[1] - 0.536 * k, p[2], 0, 6.28 * r, 0, k, k, k),
    );
    if (i % 4 === 1)
      glow.push({
        x: p[0],
        y: p[1] - 0.267 * k,
        z: p[2],
        color: paper[code],
        size: 1.035 * k,
        k: 0.226 * (0.209 + 0.791 * night),
      });
  }
}
