// Powered high-level ventilation at the road portal. The road and the
// gallery above it keep their original sightlines. The blades revolve
// inside the same envelope in the colour, shadow and reflection passes.
import type { Model } from './stock';
import { Forge, M, tau, type Paint, type V } from './forge';

const housing: Paint = [0x93958a, M.enamel],
  iron: Paint = [0x5d5d59, M.steel],
  inner: Paint = [0x242422, M.steel],
  line: Paint = [0x342e2a, M.rubber];
const { sin, cos } = Math;
export const extractor: Model = {
  key: 'portal/extractor',
  radius: 1.84,
  detail: 29,
  build(near) {
    const g = new Forge(),
      n = near ? 32 : 14;
    // rolled sheet casing with two bell mouths and a blackened throat
    g.lathe(
      housing,
      [0, 0, 0],
      2,
      [
        [-1.34, 0.381],
        [-1.31, 0.395],
        [-1.26, 0.371],
        [-1.05, 0.352],
        [1.044, 0.352],
        [1.244, 0.373],
        [1.326, 0.397],
        [1.357, 0.385],
        [1.34, 0.359],
        [1.16, 0.331],
        [0.913, 0.327],
        [-1.13, 0.328],
        [-1.33, 0.358],
      ],
      n,
      false,
      true,
    );
    g.lathe(
      inner,
      [0, 0, 0],
      2,
      [
        [-0.94, 0.332],
        [0.89, 0.332],
      ],
      n,
    );
    g.lathe(
      iron,
      [0, 0, 0],
      2,
      [
        [0.886, 0.117],
        [1.102, 0.121],
        [1.17, 0.091],
        [1.211, 0.035],
      ],
      n,
    );
    for (const side of [-1, 1]) {
      const z = 0.86 * side;
      g.lathe(
        iron,
        [0, 0, z],
        2,
        [
          [-0.061, 0.349],
          [-0.057, 0.366],
          [0.058, 0.366],
          [0.061, 0.349],
        ],
        n,
      );
      for (const x of [-0.26, 0.26]) {
        g.block(iron, [x, 0.336, z], [0.058, 0.418, 0.079], 0.006);
        g.block(inner, [x, 0.535, z], [0.212, 0.042, 0.174], 0.006);
      }
      if (near)
        g.lathe(
          [0xb65c28, M.enamel],
          [0, 0, side * 1.16],
          2,
          [
            [-0.039, 0.381],
            [0.039, 0.381],
          ],
          n,
        );
    }
    // Each blade twists across its chord. Back it with a dark grille.
    if (near) {
      for (let i = 0; i < 8; i++) {
        const at = (u: number, v: number): V => {
          const a = (i * tau) / 8 + 0.128 * u + (v - 0.5) * (0.88 - 0.55 * u);
          const r = 0.105 + 0.216 * u;
          return [r * cos(a), r * sin(a), 1.011 + 0.144 * (v - 0.5) * (0.86 - 0.39 * u)];
        };
        for (const reverse of [false, true])
          g.surface([reverse ? 0x3f4544 : 0x83847b, M.fan], 4, 3, at, { reverse });
      }
      for (let i = -7; i <= 7; i++) {
        const y = i * 0.044,
          x = Math.sqrt(0.348 ** 2 - y * y);
        g.tube(
          inner,
          [
            [-x, y, 1.244],
            [x, y, 1.244],
          ],
          0.005,
          5,
        );
      }
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.116,
          y = Math.sqrt(0.35 ** 2 - x * x);
        g.tube(
          iron,
          [
            [x, -y, 1.256],
            [x, y, 1.256],
          ],
          0.006,
          5,
        );
      }
      g.tube(
        line,
        [
          [0.33, 0, 0.162],
          [0.435, 0.094, 0.081],
          [0.46, 0.399, -0.15],
          [0.628, 0.456, -0.29],
          [0.712, 0.567, -0.27],
        ],
        0.027,
        7,
      );
    }
    // The shader's rotation plane is XZ. Put the shaft on Y in
    // model space, then hang the entire assembly horizontally.
    const out = new Forge();
    const upright = ([x, y, z]: V): V => [x, z, -y];
    out.place(g.g, upright, upright);
    return out.orient().g;
  },
};
export const girder: Model = {
  key: 'portal/hangers',
  radius: 3.42,
  detail: 27,
  build(near) {
    const f = new Forge();
    for (const y of [-0.029, -0.187]) f.block(iron, [0, y, 0], [5.97, 0.042, 0.206], 0.008);
    f.block([0x62554c, M.rust], [0, -0.101, 0], [5.964, 0.149, 0.046]);
    f.block(iron, [0, -0.115, 1.102], [0.134, 0.137, 3.98], 0.009);
    for (const x of [-0.145, 0.147]) {
      f.lathe(
        x > 0 ? line : [0x814839, M.rust],
        [x, -0.241, 1.09],
        2,
        [
          [-2.001, 0.038],
          [2, 0.038],
        ],
        near ? 10 : 5,
      );
    }
    for (const z of [-0.034, 1.952]) {
      f.block(iron, [0, -0.291, z], [0.52, 0.027, 0.068], 0.004);
      for (const x of [-0.222, 0.222]) {
        f.block(iron, [x, -0.136, z], [0.028, 0.287, 0.053], 0.002);
        if (near) f.block(inner, [x, -0.308, z], [0.04, 0.023, 0.043], 0.002);
      }
    }
    if (near) {
      for (let i = -2; i <= 2; i++)
        for (const z of [-0.052, 0.052])
          f.block(iron, [i * 1.32, -0.103, z], [0.033, 0.133, 0.068]);
      f.tube(
        line,
        [
          [-2.97, -0.164, 0],
          [-1.64, -0.26, 0.05],
          [-0.259, -0.205, 0.05],
          [0.062, -0.277, 0.08],
          [1.52, -0.383, 0.071],
          [2.96, -0.151, 0],
        ],
        0.014,
        6,
      );
    }
    return f.orient().g;
  },
};
