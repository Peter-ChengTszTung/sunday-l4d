import type { FixturePlan } from '../fixtures';
import { beam } from './cargo';
import { hash2 } from '../../../shared/level';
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
// The wall is on the +X side. A diagonal stay carries the cable
// tension into the lower pair of masonry anchors.
const bracket = ornament('string-bracket', 1.12, 0.642, 0.189, 12, (f) => {
  f.block(steel, [0.476, 0.309, 0], [0.044, 0.618, 0.157], 0.007);
  beam(f, steel, [-0.482, 0.384, 0], [0.483, 0.524, 0], 0.054, 0.047);
  beam(f, steel, [-0.354, 0.397, 0], [0.481, 0.083, 0], 0.038, 0.042);
  f.block(bronze, [-0.471, 0.384, 0], [0.094, 0.115, 0.062], 0.014);
  if (f.near) {
    for (const y of [0.046, 0.586])
      for (const s of [-1, 1]) f.block(bronze, [0.45, y, 0.042 * s], [0.026, 0.031, 0.027], 0.005);
    f.tube(
      steel,
      Array.from(
        { length: 17 },
        (_, k) => [-0.214 + 0.079 * cos((PI * k) / 8), 0.371 + 0.079 * sin((PI * k) / 8), 0] as V,
      ),
      0.011,
      6,
    );
  }
});
const drop = ornament('string-tie', 0.15, 1, 0.15, 10, (f) => {
  f.lathe(
    steel,
    [0, 0, 0],
    1,
    [
      [0, 0.032],
      [0.041, 0.032],
      [0.056, 0.015],
      [0.936, 0.015],
      [0.941, 0.064],
      [1, 0.064],
    ],
    f.near ? 10 : 5,
  );
  if (f.near)
    for (const s of [-1, 1]) f.block(bronze, [s * 0.043, 0.94, 0], [0.014, 0.036, 0.017], 0.003);
});
export const garlands = [pole, strand, ...lanterns, bracket, drop];

export function festivalLights(
  stock: Stock,
  { from, to, base, top }: ReturnType<FixturePlan['garland']>,
  chapter: string,
  glow: GlowSpot[],
  night: number,
) {
  const carnival = chapter === 'ch6b';
  const h = top - base;
  const a: V = [from.x, top, from.z],
    b: V = [to.x, top, to.z];
  for (const anchor of [from, to]) {
    const { x, z } = anchor;
    if (anchor.kind === 'wall') {
      const { dx, dz, distance, cap } = anchor;
      if (distance < 0.14) {
        const low = Math.min(top - 0.24, cap - 0.18);
        stock.place(surfaceModel(drop), trs(x, top, z, Math.PI, 0, 0, 1.35, top - low, 1.35));
      } else {
        const span = distance / 0.98;
        stock.place(
          surfaceModel(bracket),
          trs(
            x + dx * 0.482 * span,
            top - 0.384,
            z + dz * 0.482 * span,
            0,
            atan2(-dz, dx),
            0,
            span,
            1,
            1,
          ),
        );
      }
    } else if (anchor.kind === 'ceiling') {
      if (anchor.y > top)
        stock.place(surfaceModel(drop), trs(x, top, z, 0, 0, 0, 1, anchor.y - top, 1));
    } else
      stock.place(surfaceModel(pole), trs(x, anchor.y, z, 0, 0, 0, 1, (top - anchor.y) / 4, 1));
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
