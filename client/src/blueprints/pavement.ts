import { ornament, settle, Construction, timber } from './surfaces';
import { brushed } from './joinery';

import { ink, graphite, brass, rub, chalk, plastic, sides } from '../realism/supply';

import { imprint, inkplate } from '../realism/imprint';

const { sin, cos, PI } = Math;

// Street furniture small enough to sit on a pavement or against a
// storefront. Work in metres relative to the pavement below the feet.
export function easel(f: Construction, cell?: number) {
  const caution = cell === undefined;
  const body = caution ? plastic(0xc99a26) : timber(0x69432e);
  const line = caution ? ink : timber(0x996744);
  const w = caution ? 0.291 : 0.552,
    h = caution ? 0.628 : 0.961,
    k = sin(0.231);
  for (const s of sides) {
    const a = new Construction(f.near, {});
    for (const t of sides) {
      const x = t * (w * 0.5 - 0.023);
      a.block(body, [x, h * 0.5, 0], [0.046, h, 0.024], 0.007);
      a.block(rub, [x, 0.014, 0], [0.049, 0.028, 0.027], 0.005);
      if (a.near) {
        a.pin(brushed, x, h - 0.025, 0.014, 0.007);
        a.pin(brass, x, 0.099, 0.014, 0.006);
      }
    }
    a.block(body, [0, h - 0.029, 0], [w - 0.067, 0.047, 0.024], 0.011);
    a.block(body, [0, h * 0.462, 0], [w - 0.066, h * 0.741, 0.018], 0.005);
    for (const y of [h * 0.106, h * 0.821])
      a.block(body, [0, y, 0.012], [w - 0.07, 0.027, 0.014], 0.004);
    if (caution) {
      a.block(ink, [0, 0.429, 0.01], [0.208, 0.057, 0.002]);
      a.print(body, 'CAUTION', 0, 0.429, 0.012, 0.026);
      const z = 0.014;
      const c = ink;
      for (const u of [-1, 1])
        a.tube(
          c,
          [
            [0.115 * u, 0.173, z],
            [0, 0.379, z],
          ],
          0.006,
          5,
        );
      a.tube(
        c,
        [
          [-0.116, 0.173, z],
          [0.116, 0.173, z],
        ],
        0.006,
        5,
      );
      a.oval(c, [0.016, 0.306, z], [0.013, 0.013, 0.005], 10, 6);
      a.tube(
        c,
        [
          [0.037, 0.285, z],
          [0.024, 0.273, z],
          [0, 0.281, z],
          [-0.028, 0.278, z],
        ],
        0.006,
        6,
      );
      a.tube(
        c,
        [
          [0.018, 0.286, z],
          [-0.007, 0.239, z],
          [-0.034, 0.25, z],
          [-0.057, 0.221, z],
        ],
        0.009,
        6,
      );
      a.tube(
        c,
        [
          [-0.008, 0.243, z],
          [0.013, 0.214, z],
          [0.081, 0.209, z],
        ],
        0.008,
        6,
      );
      for (let j = 0; j < 3; j++)
        a.stamp(c, -0.026 + 0.009 * j, 0.188 + j * 0.008, 0.013, 0.099 - 0.026 * j, 0.004);
      a.print(ink, 'WET FLOOR', 0, 0.127, 0.014, 0.022);
    } else {
      a.block(graphite, [0, h * 0.461, 0.009], [w - 0.076, h * 0.682, 0.012], 0.004);
      imprint(a, cell, [0, h * 0.461, 0.016], w - 0.113, h * 0.646);
      a.print(chalk, 'OPEN', 0, h * 0.912, 0.013, 0.031);
    }
    f.put(a.g, [0, 0, (h * k + 0.013) * s], s === 1 ? 0 : PI, -0.231);
  }
  f.lathe(
    line,
    [0, h * cos(0.231), 0],
    0,
    [
      [-w * 0.5, 0.018],
      [w * 0.5, 0.018],
    ],
    12,
  );
  if (f.near) {
    for (const s of sides) {
      const x = (w / 2 - 0.018) * s;
      f.tube(
        brushed,
        [
          [x, 0.208, (h - 0.213) * k + 0.012],
          [x, 0.184, 0.027],
          [x, 0.216, -(h - 0.22) * k - 0.012],
        ],
        0.006,
        6,
      );
    }
  }
  settle(f);
}
export const boards = [
  undefined,
  inkplate.menu,
  inkplate.cafe,
  inkplate.recital,
  inkplate.pier,
].map((cell, i) =>
  ornament('placard-' + i, i ? 0.571 : 0.302, i ? 0.967 : 0.64, i ? 0.512 : 0.384, 8, (f) =>
    easel(f, cell),
  ),
);
