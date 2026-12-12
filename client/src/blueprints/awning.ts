// Strips of outdoor canvas sewn over a tubular frame. The street stalls
// have ridge poles. Shops have projecting folding arms bolted to a wall.

import { spec, form, Construction, glass, glow } from './surfaces';
import { nickel, brushed } from './joinery';
import { type V } from '../realism/forge';
import { iron, rub, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';
import { canvas } from '../realism/garments';

const { sin, cos, abs, PI } = Math;

import { linen } from './bedding';
const shell = canvas(0xb9ae90);
export const shades = ['apron', 'stall', 'quay'] as const;
type Shade = (typeof shades)[number];
const rim = oxide(0x3b3832);
function canopy(f: Construction, type: Shade, w: number, d: number) {
  const shop = type === 'apron',
    wet = type === 'quay';
  const n = shop ? 5 : 13;
  const h = shop ? 0.84 : 2.69,
    reach = shop ? d : d * 0.5,
    drop = shop ? 0.386 : 0.302;
  const edge = h - drop;
  const seg = f.near ? 7 : 3;
  const r = w * 0.5;
  // Paired piped seams sit proud of the alternating panels. Catenary
  // ripples run down slope. Every third scallop has a small kink.
  for (const s of shop ? [1] : sides) {
    const white = wet ? canvas(0x9d9d8b) : shell;
    const down = (u: number, v: number): V => {
      const t = u * n;
      const x = (u - 0.5) * w;
      const loss = 0.094 * sin(PI * v) * (0.741 - 0.42 * abs(sin((x * PI) / (shop ? 2 : 3))));
      const seam = 0.021 * sin(PI * t) ** 2;
      return [
        x,
        h - v * drop - loss - seam * (0.62 + 0.38 * v) + 0.006 * sin(31 * x + 4 * v) * v,
        reach * v * s,
      ];
    };
    const lip = (u: number, v: number): V => {
      const [x, y, z] = down(u, 1);
      return [
        x,
        y - v * (0.119 + 0.076 * abs(sin(u * n * PI)) ** 0.583 + 0.004 * sin(53 * u)),
        z + s * v * (0.012 + 0.016 * cos(16 * x + 3 * v)),
      ];
    };
    // The back face has its own darker dye to account for the lining.
    for (const side of sides) {
      const ext = s === side;
      const face = (q: V): V => [
        q[0],
        q[1] + (ext ? 0.004 : -0.004),
        q[2] + (ext ? 0.004 : -0.004) * s,
      ];
      for (let j = 0; j < n; j++) {
        const col = j % 2 === 0 ? linen(ext ? 0.977 : 0.691) : ext ? white : canvas(0x847963);
        f.surface(col, seg, f.near ? 8 : 3, (u, v) => face(down((j + u) / n, v)), {
          reverse: side > 0,
        });
        f.surface(col, seg, f.near ? 4 : 1, (u, v) => face(lip((j + u) / n, v)), {
          reverse: side > 0,
        });
      }
    }
    if (f.near)
      for (let j = 0; j < n; j++) {
        const pts = Array.from({ length: seg + 1 }, (_, i) => lip((j + i / seg) / n, 1));
        f.tube(j % 2 ? shell : linen(0.871), pts, 0.006, 6);
        if (j !== 0)
          f.tube(
            shell,
            Array.from({ length: 10 }, (_, i) => down(j / n, i / 9)),
            0.006,
            5,
          );
      }
    const z = s * (reach - 0.081);
    f.tube(
      rim,
      [
        [-r, edge - 0.054, z],
        [r, edge - 0.054, z],
      ],
      0.038,
      f.near ? 11 : 6,
    );
    for (const i of sides) {
      const x = (r - 0.081) * i;
      const root: V = [x, h - 0.069, 0];
      f.tube(rim, [root, [x, edge - 0.064, z]], 0.025, 8);
      if (shop) {
        f.block(brushed, [x, 0.494, 0.011], [0.073, 0.816, 0.087], 0.008);
        f.tube(
          rim,
          [
            [x, 0.116, 0.039],
            [x, 0.461, 0.823],
            [x, 0.413, z],
          ],
          [0.024, 0.031, 0.023],
          8,
        );
        f.tube(
          iron,
          [
            [x, 0.493, 0.04],
            [x, 0.441, 1.22],
          ],
          0.019,
          7,
        );
        f.block(iron, [x, 0.04, 0.041], [0.082, 0.08, 0.083], 0.012);
        f.lathe(
          nickel,
          [x, 0.429, 1.14],
          0,
          [
            [-0.043, 0.039],
            [0.043, 0.039],
          ],
          8,
        );
      } else {
        const pole: V = [(r - 0.25) * i, edge - 0.054, 0.671 * s];
        const other: V = [pole[0], h - 0.05, 0];
        f.tube(iron, [other, [pole[0], edge - 0.06, z]], 0.02, 7);
        f.tube(
          brushed,
          [
            [pole[0], 0, pole[2]],
            [pole[0], h - 0.207, pole[2]],
          ],
          0.028,
          9,
        );
        f.tube(
          rim,
          [
            [pole[0], 1.754, pole[2]],
            [pole[0], edge - 0.067, z],
          ],
          0.016,
          7,
        );
        f.tube(
          old,
          [
            [pole[0], 1.906, pole[2]],
            [pole[0] - i * 0.532, edge - 0.054, z],
          ],
          0.014,
          6,
        );
        f.block(old, [pole[0], 1.158, pole[2]], [0.091, 0.036, 0.083], 0.006);
        f.block(old, [pole[0], edge - 0.05, z], [0.109, 0.091, 0.087], 0.012);
        if (f.near)
          for (let k = 0; k < 2; k++)
            f.lathe(
              old,
              [pole[0], 1.724 + k * 0.19, pole[2]],
              1,
              [
                [0, 0.037],
                [0.036, 0.037],
              ],
              10,
            );
      }
    }
    if (!shop && !wet) {
      const m = 5;
      const point = (t: number): V => [
        t * (w - 0.42),
        edge - 0.042 - 0.197 * (1 - 4 * t * t),
        z - s * 0.068,
      ];
      const steps = f.near ? 24 : 10;
      f.tube(
        rub,
        Array.from({ length: steps + 1 }, (_, i) => point(i / steps - 0.5)),
        0.006,
        6,
      );
      for (let j = 0; j < m; j++) {
        const [bx, by, bz] = point((j + 0.5) / m - 0.5);
        const q: V = [bx, by, bz];
        f.lathe(
          rub,
          q,
          1,
          [
            [-0.078, 0.021],
            [-0.06, 0.026],
            [-0.016, 0.024],
            [0, 0.013],
          ],
          f.near ? 9 : 5,
        );
        f.lathe(
          j === 2 && s === 1 ? glass(0x968d78) : glow(0xffd588),
          q,
          1,
          [
            [-0.163, 0.009],
            [-0.158, 0.029],
            [-0.128, 0.041],
            [-0.111, 0.039],
            [-0.086, 0.021],
            [-0.072, 0.017],
          ],
          f.near ? 12 : 7,
        );
      }
    }
  }
  f.tube(
    old,
    [
      [-r, h - 0.038, 0],
      [r, h - 0.038, 0],
    ],
    0.031,
    f.near ? 11 : 6,
  );
}
const old = oxide(0x575044);
export function shade(type: Shade) {
  const shop = type === 'apron',
    w = shop ? 2 : 6,
    d = shop ? 2.8 : 3.41,
    h = shop ? 0.91 : 2.71;
  return spec(
    'shade-' + type,
    ['counter'],
    {},
    16,
    form('canopy', [0, h / 2, 0], [w, h, d], (f) => canopy(f, type, w, d)),
  );
}
