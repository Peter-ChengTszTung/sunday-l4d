import { ornament, surfaceModel } from './surfaces';
import { M, tint, type Paint } from '../realism/forge';
import { industrial, ash, blackIron, railYellow, scaleRust } from './bogie';
import { iron, graphite } from '../realism/supply';
import { hash2, type Deco } from '../../../shared/level';
import { trs } from '../geo';
import type { Stock } from '../realism/stock';

const red = industrial(0x883c32),
  old = industrial(0x543e35),
  grey = industrial(0x555e5c);
const gold = industrial(0xd99e3a);
const brass: Paint = [0xf7cd72, M.reflector],
  bulb: Paint = [0xffc783, M.lit];
const oak = (i: number, k = 1): Paint => [
  tint(0x8d7259, k * (0.743 + 0.337 * hash2(i, 17))),
  M.wood,
];

// The gameplay flatcar is a low-walled well. Its floor stays at track
// level. The toe rails and lamps stop short of the standing capsule.
export const sill = ornament('well-side', 2, 1.68, 2.414, 19, (f) => {
  const r = f.near ? 0.011 : 0;
  f.block(red, [0, 0.951, 1.017], [1.998, 0.472, 0.076], r);
  f.block(graphite, [0, 0.302, 1.023], [1.997, 0.604, 0.062], r);
  f.block(old, [0, 0.615, 1.034], [1.999, 0.259, 0.083], r);
  f.block(ash, [0, 0.718, 1.089], [2, 0.045, 0.04], r);
  for (const s of [-1, 1]) {
    f.block(s === 1 ? red : grey, [0, 1.155, s * 1.063], [2, 0.083, 0.096], r);

    f.block(ash, [s * 0.894, 0.512, -1.017], [0.133, 0.996, 0.117], r);
    f.block(railYellow, [s * 0.894, 0.754, -1.086], [0.125, 0.158, 0.018], r * 0.4);
    if (f.near) {
      for (const y of [0.268, 0.936, 1.152])
        f.lathe(
          iron,
          [s * 0.894, y, -1.084],
          2,
          [
            [-0.027, 0.022],
            [0.015, 0.022],
          ],
          6,
        );
      for (const y of [0.554, 0.689, 1.141])
        f.lathe(
          iron,
          [s * 0.874, y, 1.079],
          2,
          [
            [-0.031, 0.022],
            [0.015, 0.022],
          ],
          6,
        );
    }
  }
  f.block(grey, [0, 1.047, -1.025], [1.995, 0.143, 0.074], r);
  f.block(ash, [0, 0.071, -1.041], [2, 0.13, 0.087], r);
  f.block(old, [0, 0.562, -1.024], [1.973, 0.867, 0.044], r);
  for (let j = 0; j < 8; j++)
    f.block(oak(27 + j, 0.928), [(j - 3.5) * 0.25, 1.235, 0.003], [0.244, 0.068, 2.081], r);
  f.block(ash, [0, 1.217, 1.117], [0.136, 0.916, 0.109], r);
  f.block(blackIron, [0, 0.939, 1.121], [0.237, 0.374, 0.167], r);
  f.block(red, [0, 0.942, 1.193], [0.207, 0.325, 0.028], r * 0.6);
  for (const y of [0.821, 1.061]) f.block(brass, [0, y, 1.207], [0.183, 0.034, 0.006]);
  f.block(gold, [0, 1.618, 1.119], [0.149, 0.108, 0.118], r);
  f.block(red, [0, 0.624, -1.065], [1.981, 0.108, 0.026], r * 0.6);
  if (f.near) {
    f.cord(
      blackIron,
      [
        [-1, 0.37, -1.069],
        [-0.44, 0.333, -1.084],
        [0.53, 0.362, -1.096],
        [1, 0.37, -1.069],
      ],
      0.019,
    );
    f.block(iron, [0, 0.54, -1.113], [0.576, 0.078, 0.118], 0.015);
    for (const x of [-0.61, 0.64]) {
      f.block(blackIron, [x, 0.843, 1.053], [0.148, 0.126, 0.033], r);
      f.cord(
        scaleRust,
        [
          [x - 0.043, 0.869, 1.064],
          [x - 0.069, 0.911, 1.148],
          [x, 0.962, 1.174],
          [x + 0.069, 0.911, 1.148],
          [x + 0.043, 0.869, 1.064],
        ],
        0.019,
      );
    }
  }
});

// One protected step light and drip hood. Its bulb sits behind the guard bars.
export const lamp = ornament('well-lamp', 0.544, 0.25, 0.173, 15, (f) => {
  f.block(blackIron, [0, 0.124, -0.04], [0.539, 0.248, 0.073], 0.011);
  f.block(brass, [0, 0.131, -0.004], [0.409, 0.15, 0.049], 0.018);
  f.block(bulb, [0, 0.117, 0.031], [0.377, 0.091, 0.051], 0.017);
  f.block(grey, [0, 0.215, 0.013], [0.514, 0.061, 0.138], 0.013);
  for (let j = -2; j <= 2; j++) f.block(iron, [0.074 * j, 0.119, 0.066], [0.014, 0.17, 0.018]);
  f.block(iron, [0, 0.07, 0.065], [0.449, 0.013, 0.019]);
});

export const runner = ornament('well-deck', 4, 0.057, 2, 12, (f) => {
  // Build along X so the shader samples wood grain along the boards.
  for (let j = 0; j < 8; j++) {
    const z = (j - 3.5) * 0.25;
    f.block(oak(j, j === 2 ? 1.18 : 1), [0, 0.013, z], [3.953, 0.026, 0.244], f.near ? 0.005 : 0);
    for (const s of [-1, 1]) {
      f.block(gold, [s * 1.714, 0.028, z], [0.102, 0.006, 0.227]);
      if (f.near)
        for (const x of [0.973, 1.833])
          f.lathe(
            ash,
            [s * x, 0.026, z],
            1,
            [
              [-0.002, 0.017],
              [0.004, 0.017],
            ],
            6,
          );
    }
  }
  for (const s of [-1, 1]) {
    f.block(old, [s * 1.555, 0.033, 0], [0.139, 0.027, 2], 0.006);
    f.block(iron, [s * 1.553, 0.045, 0], [0.071, 0.02, 2], 0.005);
    if (f.near)
      for (const z of [-0.885, 0.882])
        f.block(blackIron, [s * 1.557, 0.038, z], [0.197, 0.023, 0.061], 0.005);
  }
});

export const trucks = ornament('well-trucks', 3.657, 1.261, 0.548, 24, (f) => {
  f.block(blackIron, [0, 0.593, -0.175], [3.583, 0.473, 0.087], 0.041);
  const n = f.near ? 24 : 12;
  for (const s of [-1, 1]) {
    const x = s * 0.976;
    f.lathe(
      ash,
      [x, 0.433, -0.004],
      2,
      [
        [-0.149, 0.433],
        [-0.044, 0.433],
        [-0.026, 0.391],
        [-0.019, 0.356],
        [0.027, 0.318],
      ],
      n,
    );
    f.lathe(
      graphite,
      [x, 0.436, 0.053],
      2,
      [
        [-0.043, 0.285],
        [0.012, 0.241],
        [0.079, 0.101],
      ],
      n,
    );
    f.block(ash, [x, 0.452, 0.145], [0.386, 0.315, 0.129], 0.029);
    f.lathe(
      scaleRust,
      [x, 0.436, 0.185],
      2,
      [
        [0, 0.119],
        [0.048, 0.115],
        [0.066, 0.097],
      ],
      n,
    );
    f.block(blackIron, [x, 0.745, 0.113], [0.506, 0.284, 0.17], 0.024);
    if (f.near)
      for (const k of [-1, 1])
        f.lathe(
          iron,
          [x + k * 0.131, 0.436, 0.213],
          2,
          [
            [-0.01, 0.029],
            [0.023, 0.029],
          ],
          6,
        );
  }
  f.block(ash, [0, 0.709, 0.111], [2.602, 0.124, 0.168], 0.027);
  f.block(grey, [0, 0.344, 0.113], [1.464, 0.136, 0.134], 0.013);
  if (f.near)
    for (let k = -5; k <= 5; k++) {
      f.block(k % 2 ? ash : graphite, [0, 0.46 + 0.0157 * k, 0.142], [0.933, 0.013, 0.101]);
    }
});

export function wagon(stock: Stock, d: Deco, light: (x: number, y: number, z: number) => void) {
  const end = d.x1!,
    cap = d.z1!,
    thick = d.w!;
  const wall = surfaceModel(sill),
    wheels = surfaceModel(trucks),
    floor = surfaceModel(runner),
    bulb = surfaceModel(lamp);
  const mid = (cap + d.z) / 2;
  for (const s of [-1, 1]) {
    const z = s > 0 ? cap : d.z;
    const a = s > 0 ? 0 : Math.PI;
    for (let x = d.x + 1; x < end; x += 2) {
      stock.place(wall, trs(x, d.y, z - s * thick * 0.5, 0, a));
      const j = (x - d.x - 1) / 2;
      if (j % 4 === (s > 0 ? 1 : 3) && x < end - thick) {
        stock.place(bulb, trs(x, d.y + 0.673, z - s * (thick + 0.127), 0, a + Math.PI));
        light(x, d.y, z - s * (thick + 0.285));
      }
    }
    for (const x of [d.x + 3.23, end - 3.36]) stock.place(wheels, trs(x, d.y, z + s * 0.241, 0, a));
  }
  for (let x = d.x + 1; x < end - thick; x += 2) {
    const flip = hash2(x, 11) < 0.5 ? 1 : -1;
    stock.place(floor, trs(x, d.y + 0.006, mid, 0, (flip * Math.PI) / 2));
  }
  for (const z of [mid - 1, mid + 1]) stock.place(wall, trs(end - 1, d.y, z, 0, Math.PI / 2));
}
