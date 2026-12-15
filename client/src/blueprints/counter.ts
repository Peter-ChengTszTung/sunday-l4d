// The repeating 2 m bays keep a continuous work surface at 1.14 m.
// Items are separate modules so a different room can reuse a sink or
// coffee urn without copying the full counter.
import { hash2 } from '../../../shared/level';
import {
  spec,
  form,
  Construction,
  furnish,
  paintFor,
  coated,
  glass,
  lit,
  porcelain,
  type Placement,
} from './surfaces';
import { nickel, brushed, pitch, coffee, mug, documentPile, carton } from './joinery';
import { mixPaint, type Point, type V } from '../realism/forge';
import {
  Supply,
  ink,
  iron,
  graphite,
  brass,
  rub,
  paper,
  chalk,
  plastic,
  sides,
} from '../realism/supply';
import { oxide } from '../realism/workshop';
import { rubber } from '../realism/garments';
import { imprint, inkplate } from '../realism/imprint';

import { drink } from './sundries';
const { sin, cos, abs, floor, round, PI } = Math;

import { shade } from './awning';
import { stall } from './market';
import { along } from './surfaces';
import { lacquer } from './bedding';
import { deskLabel } from './outpatients';
import { bottle } from './rounds';
import { monitor, keyboard, screen, telephone, clipboard } from './office';
import { dish, cutlery, endOfMeal, condiments, takeaway, puddle } from './canteen';

export const fronts = ['bar', 'lobby', 'steel', 'market'] as const;
type Front = (typeof fronts)[number];
const ledge = porcelain(0xbcaf97),
  old = oxide(0x565959);
const handle = (f: Supply, x: number, y: number, z: number, s = 1, w = 0.156) => {
  const path: V[] = [[x - w * 0.5, y, z]];
  for (const side of sides)
    for (let j = 0; j <= 4; j++) {
      const a = (PI / 8) * (side < 0 ? j : 4 - j);
      path.push([
        x + side * (w * 0.5 - 0.019 + 0.019 * cos(a)),
        y,
        z + s * (0.023 + 0.019 * sin(a)),
      ]);
    }
  path.push([x + w * 0.5, y, z]);
  f.tube(nickel, path, 0.0087, 10);
  if (f.near)
    for (const k of sides)
      f.lathe(
        brushed,
        [x + (k * w) / 2, y, z],
        2,
        [
          [-0.007, 0.014],
          [0.007, 0.014],
        ],
        10,
      );
};
export function counter(id: Front) {
  const bar = id === 'bar',
    lobby = id === 'lobby',
    wet = id === 'market',
    width = 1.996;
  return spec(
    'counter-' + id,
    ['counter'],
    {},
    14,
    form('case', [0, 0.54, 0], [width, 1.08, 1.376], (f) => {
      const material = lobby ? lacquer() : coated();
      f.block(pitch, [0, 0.078, 0], [1.974, 0.156, 1.181], 0.018);
      f.block(brushed, [0, 0.106, 0.594], [1.978, 0.067, 0.02], 0.004);
      f.block(
        wet ? old : bar ? coated(0.715) : graphite,
        [0, 0.597, 0],
        [1.969, 0.96, 1.263],
        0.013,
      );
      for (const s of sides) {
        f.block(
          lobby ? lacquer(0.928) : coated(0.867),
          [s * 0.983, 0.602, 0],
          [0.029, 0.941, 1.344],
          0.008,
        );
        if (f.near) {
          for (let j = 0; j < 2; j++)
            for (const t of sides) f.pin(iron, s * 0.9978, 0.171 + j * 0.865, t * 0.584, 0.0064, 0);
        }
      }
      if (bar) {
        f.block(material, [0, 0.59, 0.637], [1.943, 0.902, 0.043], 0.013);
        if (f.near)
          for (let k = 0; k < 32; k++) {
            const x = (k - 15.5) * 0.06034;
            f.block(
              coated(k % 5 === 2 ? 0.937 : 1),
              [x, 0.393, 0.66],
              [0.045, 0.483, 0.014],
              0.0066,
            );
          }
        f.block(lit(0xd29358), [0, 1.056, 0.641], [1.915, 0.017, 0.058], 0.005);
        for (const y of [0.169, 0.674, 0.851]) {
          f.block(nickel, [0, y, 0.667], [1.993, 0.033, 0.032], 0.0115);
          if (f.near)
            for (const t of sides)
              f.block(brushed, [0, y + 0.0069 * t, 0.684], [1.972, 0.004, 0.003]);
        }
        f.block(oxide(0x772b24), [0, 0.763, 0.66], [1.979, 0.157, 0.014], 0.006);
      } else if (lobby) {
        for (let k = 0; k < (f.near ? 20 : 4); k++) {
          const w = 1.925 / (f.near ? 20 : 4),
            x = -0.9625 + (k + 0.5) * w;
          f.block(
            lacquer(1 - 0.121 * hash2(53 * k, 8)),
            [x, 0.585, 0.631],
            [w - 0.006, 0.884, 0.059],
            0.005,
          );
        }
        f.block(brass, [0, 0.156, 0.666], [1.971, 0.049, 0.029], 0.006);
        f.block(lacquer(0.68), [0, 0.961, 0.665], [1.975, 0.132, 0.053], 0.006);
        f.block(brass, [0, 0.914, 0.696], [1.967, 0.013, 0.014], 0.005);
      } else {
        for (const s of sides) {
          f.block(coated(0.939), [s * 0.482, 0.578, 0.639], [0.957, 0.894, 0.049], 0.013);
          f.block(coated(0.895), [s * 0.482, 0.552, 0.661], [0.847, 0.691, 0.009], 0.004);
          if (wet || s === 1) f.vents(0.482 * s, 0.412, 0.672, 0.642, 0.268, 12, brushed);
          if (f.near)
            for (let j = 0; j < 2; j++)
              for (const t of sides)
                f.pin(brushed, 0.482 * s + 0.446 * t, 0.162 + 0.82 * j, 0.6638, 0.008);
        }
        if (!wet) f.serial(-0.654, 0.806, 0.669);
      }
      // Attendant side. The cabinet doors, drawer seams and fixings are
      // present even on an island in the middle of a hall.
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 0.481;
        f.block(material, [x, 0.491, -0.637], [0.474, 0.696, 0.053], 0.007);
        f.block(wet ? brushed : material, [x, 0.944, -0.642], [0.474, 0.179, 0.052], 0.008);
        if (f.near) {
          handle(f, x, 0.949, -0.669, -1);
          handle(f, x + (i % 2 ? -1 : 1) * 0.12, 0.781, -0.664, -1, 0.12);
          for (const y of [0.226, 0.754])
            f.block(nickel, [x + (i % 2 ? 1 : -1) * 0.232, y, -0.66], [0.014, 0.054, 0.018], 0.004);
        }
      }
    }),
    form('worktop', [0, 1.093, 0], [width, 0.094, 1.511], (f) => {
      const edge = lobby ? brass : brushed;
      f.block(edge, [0, 0.028, 0], [1.998, 0.056, 1.483], 0.019);
      f.block(
        wet || id === 'steel' ? nickel : bar ? ledge : porcelain(0x5c5348),
        [0, 0.072, 0],
        [1.998, 0.044, 1.488],
        0.009,
      );
      for (const s of sides) {
        f.block(edge, [0, 0.049, 0.745 * s], [1.993, 0.078, 0.014], 0.006);
        if (f.near)
          for (let j = 0; j < 4; j++)
            f.block(nickel, [0, 0.025 + j * 0.016, 0.752 * s], [1.994, 0.006, 0.006], 0.002);
      }
    }),
  );
}
export function cashRegister(f: Construction, on = true) {
  f.block(rub, [0, 0.007, 0], [0.404, 0.014, 0.389], 0.005);
  f.block(graphite, [0, 0.061, 0], [0.423, 0.107, 0.413], 0.012);
  f.block(plastic(0x60615d), [0, 0.062, 0.207], [0.399, 0.083, 0.014], 0.004);
  f.block(rub, [0, 0.081, 0.214], [0.287, 0.009, 0.006], 0.002);
  f.lathe(
    nickel,
    [0, 0.043, 0.213],
    2,
    [
      [0, 0.013],
      [0.007, 0.012],
    ],
    12,
  );
  f.block(rub, [0, 0.043, 0.221], [0.002, 0.012, 0.002]);
  const node = new Construction(f.near, {});
  screen(node, on ? inkplate.till : -1, 0.341, 0.212);
  f.block(graphite, [0, 0.214, -0.105], [0.103, 0.206, 0.081], 0.012);
  f.put(node.g, [0, 0.302, -0.005], 0, -0.493);
  f.block(iron, [0.166, 0.172, 0.101], [0.069, 0.117, 0.073], 0.012);
  const card = new Construction(f.near, {});
  card.block(plastic(0x292d2b), [0, 0, 0], [0.098, 0.17, 0.047], 0.012);
  card.block(glass(0x485b54), [0, 0.043, 0.024], [0.079, 0.057, 0.006], 0.003);
  if (f.near) {
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 3; k++)
        card.block(
          plastic(j === 3 ? [0xa53c31, 0xb79a45, 0x558b6c][k] : 0xb9b6a7),
          [(k - 1) * 0.025, -0.003 - 0.019 * j, 0.025],
          [0.021, 0.013, 0.009],
          0.004,
        );
    card.cord(
      rub,
      [
        [0.033, -0.055, 0],
        [0.07, -0.101, -0.044],
        [0.077, -0.11, -0.093],
        [0.037, -0.083, -0.149],
        [-0.04, -0.065, -0.161],
      ],
      0.0037,
    );
  }
  f.put(card.g, [0.179, 0.186, 0.164], -0.181, -0.791);
  // Thermal printer and receipt, curling back towards the customer.
  f.block(plastic(0x41453e), [-0.126, 0.168, 0.105], [0.131, 0.107, 0.14], 0.017);
  f.block(rub, [-0.126, 0.211, 0.14], [0.097, 0.022, 0.011], 0.004);
  if (f.near) {
    const at = (u: number, v: number, eps: number): V => [
      -0.126 + 0.077 * (u - 0.5) + 0.009 * v * v,
      0.216 + 0.108 * v - 0.029 * v * v + eps,
      0.138 + 0.131 * v * v - 0.017 * v + 0.0021 * sin(8 * u + v * 4),
    ];
    for (const s of sides)
      f.surface(chalk, 7, 9, (u, v) => at(u, v, 0.00035 * s), { reverse: s > 0 });
    for (let j = 0; j < 9; j++) {
      const v = 0.225 + j * 0.079;
      f.surface(
        ink,
        4,
        1,
        (u, k) => at(0.07 + (0.38 + 0.533 * abs(cos(j * 2))) * u, v + k * 0.019, 0.00167),
        { reverse: true },
      );
    }
    f.pin(on ? lit(0x96d671) : rub, -0.176, 0.197, 0.175, 0.0038);
    f.cord(
      rub,
      [
        [-0.057, 0.303, -0.079],
        [-0.084, 0.215, -0.089],
        [-0.115, 0.13, -0.096],
        [-0.021, 0.123, -0.155],
      ],
      0.005,
    );
    const mark = new Construction(true, {});
    mark.serial(0, 0, 0);
    f.put(mark.g, [0.083, 0.052, -0.207], PI);
  }
}
export function bell(f: Supply, p: Point) {
  f.lathe(
    rub,
    p,
    1,
    [
      [0, 0.061],
      [0.009, 0.064],
      [0.016, 0.059],
      [0.019, 0.05],
    ],
    f.n,
  );
  f.lathe(
    nickel,
    p,
    1,
    [
      [0.021, 0.048],
      [0.027, 0.05],
      [0.041, 0.046],
      [0.055, 0.036],
      [0.063, 0.024],
      [0.065, 0.009],
    ],
    f.n,
  );
  f.lathe(
    brass,
    p,
    1,
    [
      [0.064, 0.006],
      [0.077, 0.005],
      [0.081, 0.013],
      [0.084, 0.012],
    ],
    f.n,
  );
}

function coffeeStation(f: Construction) {
  const black = plastic(0x2d302c),
    paint = oxide(0x64493c);
  f.block(rub, [0, 0.019, 0], [0.401, 0.038, 0.43], 0.017);
  f.block(brushed, [0, 0.047, 0], [0.409, 0.041, 0.443], 0.012);
  f.block(paint, [0, 0.289, -0.147], [0.409, 0.476, 0.166], 0.018);
  f.block(nickel, [0, 0.437, 0.01], [0.414, 0.17, 0.445], 0.018);
  f.block(black, [0, 0.519, 0.01], [0.424, 0.022, 0.45], 0.009);
  f.block(black, [0, 0.428, 0.233], [0.38, 0.114, 0.018], 0.009);
  for (const s of sides) {
    const x = 0.097 * s;
    f.lathe(
      black,
      [x, 0, 0.073],
      1,
      [
        [0.063, 0.092],
        [0.072, 0.088],
        [0.079, 0.075],
      ],
      f.n,
    );
    f.lathe(
      black,
      [x, 0, 0.073],
      1,
      [
        [0.245, 0.054],
        [0.322, 0.082],
        [0.341, 0.091],
        [0.352, 0.085],
      ],
      f.n,
    );
    f.tube(
      black,
      [
        [x, 0.299, 0.123],
        [x, 0.307, 0.244],
        [x, 0.322, 0.327],
      ],
      [0.024, 0.019, 0.017],
      f.near ? 11 : 6,
    );
    f.block(plastic(s < 0 ? 0xbc542d : 0x485342), [x, 0.42, 0.246], [0.026, 0.039, 0.013], 0.003);
    f.pin(lit(s < 0 ? 0xb6461a : 0x6ba652), x + 0.032, 0.427, 0.243, 0.005);
  }
  f.lathe(
    glass(0x4f3422),
    [-0.097, 0.079, 0.073],
    1,
    [
      [0, 0.058],
      [0.014, 0.069],
      [0.045, 0.081],
      [0.084, 0.082],
      [0.117, 0.057],
      [0.128, 0.043],
    ],
    f.n,
  );
  f.lathe(
    black,
    [-0.097, 0.079, 0.073],
    1,
    [
      [0.102, 0.071],
      [0.127, 0.054],
      [0.131, 0.056],
      [0.147, 0.048],
    ],
    f.n,
  );
  f.cord(
    black,
    [
      [-0.153, 0.201, 0.073],
      [-0.218, 0.201, 0.073],
      [-0.236, 0.174, 0.073],
      [-0.234, 0.117, 0.073],
      [-0.216, 0.101, 0.073],
    ],
    0.012,
  );
  imprint(f, inkplate.cafe, [0, 0.431, 0.243], 0.106, 0.094);
  imprint(f, inkplate.cafe, [0, 0.364, -0.2361], 0.247, 0.25, PI);
  f.block(paint, [0, 0.364, -0.223], [0.286, 0.286, 0.024], 0.006);
  if (f.near) {
    f.vents(0, 0.235, -0.064, 0.289, 0.078, 7);
    f.cord(
      rub,
      [
        [0.116, 0.073, -0.193],
        [0.155, 0.061, -0.281],
        [0.223, 0.019, -0.303],
        [0.432, 0.009, -0.288],
        [0.461, 0.012, -0.237],
        [0.393, 0.014, -0.174],
        [0.307, 0.007, -0.146],
        [0.286, 0.007, -0.107],
      ],
      0.0052,
    );
    f.block(black, [0.277, 0.016, -0.093], [0.032, 0.029, 0.041], 0.007);
    for (const s of sides) f.block(brass, [0.277 + 0.008 * s, 0.016, -0.066], [0.004, 0.01, 0.021]);
  }
}
export function piebox(f: Supply, p: Point, yaw: number, size = 1) {
  const a = new Supply(f.near);
  const pulp = paper(0xab8052);
  a.block(pulp, [0, 0.027, 0], [0.403, 0.054, 0.406], 0.004);
  a.block(paper(0xb48958), [0, 0.056, 0], [0.409, 0.006, 0.412], 0.002);
  imprint(a, inkplate.box, [0, 0.0599, 0], 0.4, 0.4, 0, -PI * 0.5);
  if (a.near) {
    for (const s of sides) {
      a.block(paper(0x6f462b), [0, 0.051, 0.204 * s], [0.391, 0.002, 0.003]);
      a.block(paper(0xb78d5a), [0, 0.033, 0.206 * s], [0.384, 0.039, 0.002]);
      a.print(paper(0x813421), 'R O M A', 0, 0.031, 0.208, 0.017, false, s);
      for (let j = 0; j < 3; j++)
        a.pin(paper(0x5b3a28), 0.204 * s, 0.022, (j - 1) * 0.133, 0.005, 0);
    }
  }
  f.put(a.g, p, yaw, 0, 0, size);
}
function iceCream(a: Construction) {
  const f = new Supply(a.near);
  f.block(iron, [0, 0.034, 0], [0.457, 0.068, 0.341], 0.013);
  f.block(coated(), [0, 0.289, -0.118], [0.45, 0.491, 0.131], 0.017);
  f.block(brushed, [0, 0.471, 0.008], [0.446, 0.129, 0.351], 0.013);
  for (let j = -1; j <= 1; j++) {
    f.lathe(
      brushed,
      [j * 0.128, 0.527, 0],
      1,
      [
        [0, 0.075],
        [0.094, 0.064],
        [0.111, 0.046],
      ],
      f.n,
    );
    f.lathe(
      j === -1 ? plastic(0x843e39) : j === 0 ? plastic(0xe4d2a2) : plastic(0x574137),
      [j * 0.128, 0.46, 0.174],
      2,
      [
        [0, 0.043],
        [0.019, 0.039],
      ],
      f.n,
    );
    f.block(blackRubber, [j * 0.128, 0.369, 0.13], [0.076, 0.079, 0.098], 0.012);
    f.lathe(
      nickel,
      [j * 0.128, 0.328, 0.13],
      1,
      [
        [-0.048, 0.018],
        [-0.022, 0.018],
        [0.005, 0.032],
      ],
      f.n,
    );
    f.tube(
      brushed,
      [
        [j * 0.128, 0.38, 0.16],
        [j * 0.128, 0.391, 0.202],
        [j * 0.128, 0.52, 0.213],
      ],
      0.009,
      7,
    );
    f.block(blackRubber, [j * 0.128, 0.535, 0.214], [0.034, 0.079, 0.031], 0.011);
  }
  if (f.near)
    for (let j = -9; j <= 9; j++)
      f.block(brushed, [j * 0.022, 0.07, 0.08], [0.015, 0.008, 0.146], 0.003);
  a.put(f.g, [0, 0, 0]);
}
const blackRubber = rubber(0x2c2e2e);
export const tasks = [
  'till',
  'coffee',
  'pies',
  'dishes',
  'meal',
  'cold',
  'records',
  'phone',
  'delivery',
  'closed',
  'break',
  'office',
  'intake',
  'monitoring',
  'dosette',
  'filing',
] as const;
type Task = (typeof tasks)[number];
export function atCounter(id: Task) {
  return spec(
    'service-' + id,
    ['counter'],
    {},
    10,
    form('station', [0, 0.34, 0], [1.937, 0.68, 1.43], (f) => {
      switch (id) {
        case 'till': {
          const a = new Construction(f.near, {});
          cashRegister(a);
          f.put(a.g, [-0.186, 0, -0.048], 0.201);
          bell(f, [0.277, 0, -0.336]);
          if (f.near) {
            for (let i = 0; i < 8; i++) {
              const x = 0.271 + 0.102 * sin(i * 51),
                z = 0.126 + 0.095 * cos(i * 3);
              f.lathe(
                i % 3 ? brass : brushed,
                [x, 0, z],
                1,
                [
                  [0, 0.013],
                  [0.0027, 0.013],
                ],
                10,
              );
            }
            for (const s of sides) {
              const g = new Supply(true);
              g.block(paper(0x8e8d66), [0, 0.00097, 0], [0.152, 0.00184, 0.079]);
              imprint(g, inkplate.numbers, [0, 0.00257, 0], 0.144, 0.076, 0, -PI / 2);
              f.put(g.g, [-0.508, 0.001 + s * 0.0005, -0.113 + s * 0.101], 0.126 + s * 0.633);
            }
          }
          break;
        }
        case 'coffee': {
          const a = new Construction(f.near, {});
          coffeeStation(a);
          f.put(a.g, [-0.164, 0, 0.061], -0.142);
          mug(f, [0.159, 0, 0.057], -0.624, 0x74928a, false);
          mug(f, [0.247, 0, -0.062], 0.023);
          takeaway(f, [-0.517, 0, 0.114], 0.347);
          takeaway(f, [-0.594, 0, 0.273], 1.226);
          condiments(f, [0.584, 0, -0.226], 2.903);
          break;
        }
        case 'cold': {
          const t = new Construction(f.near, {});
          iceCream(t);
          f.put(t.g, [-0.192, 0, -0.029], 0.042);
          for (let j = 0; j < 3; j++)
            takeaway(f, [0.149 + 0.148 * j, 0, 0.063 - 0.017 * j], 1.176, 0x7f4a3f);
          carton(f, [0.658, 0, -0.193], 0.171, [0.324, 0.211, 0.318], 0xa57b50, true);
          break;
        }
        case 'pies': {
          for (let i = 0; i < 4; i++)
            piebox(f, [-0.359 + 0.014 * sin(2 * i), i * 0.059, 0], 0.055 + 0.039 * sin(4 * i));
          piebox(f, [0.189, 0, 0.326], -0.143, 0.943);
          condiments(f, [0.577, 0, 0.123], 0.131);
          clipboard(f, inkplate.menu, [0.183, 0, -0.204], -0.315);
          break;
        }
        case 'dishes': {
          for (let i = 0; i < 2; i++) {
            const m = i ? 4 : 7;
            if (!f.near)
              f.lathe(
                ledge,
                [i * 0.315 - 0.471, 0, -0.051],
                1,
                [
                  [0, 0.108],
                  [m * 0.018, 0.145],
                ],
                11,
              );
            else for (let j = 0; j < m; j++) dish(f, [i * 0.315 - 0.471, j * 0.018, -0.051]);
          }
          for (let j = 0; j < 4; j++)
            cutlery(f, [0.133 + j * 0.039, 0, -0.053], 0.159, j % 2 === 0);
          condiments(f, [0.426, 0, 0.114], 0.347);
          dish(f, [0.138, 0, 0.298], 0.881, 1);
          break;
        }
        case 'meal': {
          endOfMeal(f, [0.221, 0, 0.209], -0.116, 0);
          takeaway(f, [-0.422, 0, -0.01], 0.427, 0x304f4b, true);
          puddle(f, coffee, [-0.334, 0, 0.167], -0.393, 0.116, 0.073, 5);
          break;
        }
        case 'closed': {
          f.block(iron, [0, 0.012, 0], [0.332, 0.024, 0.12], 0.009);
          f.block(graphite, [0, 0.134, 0], [0.323, 0.24, 0.011], 0.005);
          for (const s of sides)
            imprint(f, inkplate.closed, [0, 0.136, 0.0067 * s], 0.311, 0.226, s === 1 ? 0 : PI);
          break;
        }
        case 'monitoring':
        case 'intake': {
          const watch = id === 'monitoring';
          const a = new Construction(f.near, {});
          monitor(a, watch ? inkplate.pulse : inkplate.roster, watch);
          const b = new Supply(f.near);
          keyboard(b, watch);
          a.put(b.g, [-0.041, 0, 0.372], watch ? 0.109 : -0.034);
          f.put(a.g, [-0.148, 0, -0.149], watch ? 0.216 : -0.087);
          if (watch) {
            const c = new Construction(f.near, {});
            monitor(c, inkplate.roster, true);
            f.put(c.g, [0.483, 0, -0.051], -0.54);
            clipboard(f, inkplate.file, [0.335, 0, 0.322], -0.15);
          } else {
            bell(f, [-0.596, 0, 0.239]);
            const c = new Construction(f.near, {});
            telephone(c);
            f.put(c.g, [0.407, 0, -0.131], -0.33);
            documentPile(f, [0.263, 0, 0.239], -0.122, 0.051, 1);
          }
          break;
        }
        case 'filing': {
          const rack = coated(0x536961),
            manila = paper(0xbca67d);
          const t = new Construction(f.near, {});
          t.block(rack, [0, 0.011, 0], [0.583, 0.022, 0.325], 0.005);
          for (let j = 0; j < 9; j++) {
            const x = (j - 4) * 0.062,
              h = 0.324 + 0.034 * sin(j * 19);
            if (j % 4 === 0) {
              t.block(rack, [x, 0.14, 0], [0.009, 0.267, 0.317], 0.003);
              continue;
            }
            const cover = j === 2 ? paper(0x874438) : j < 5 ? manila : paper(0x46716f);
            t.block(paper(0xc3beab), [x, h * 0.5 + 0.022, 0], [0.046, h, 0.251]);
            for (const s of sides)
              t.block(cover, [x + 0.024 * s, h * 0.5 + 0.022, 0], [0.003, h, 0.257]);
            t.block(cover, [x, h * 0.5 + 0.022, 0.13], [0.051, h, 0.005]);
            t.stamp(chalk, x, h - 0.052, 0.13271, 0.037, 0.11);
            if (f.near) {
              for (let i = 0; i < 6; i++)
                t.stamp(
                  ink,
                  x,
                  h - 0.016 - i * 0.012,
                  0.13298,
                  i === 0 ? 0.025 : 0.019,
                  i === 0 ? 0.004 : 0.0013,
                );
              t.print(chalk, String(j), x, h * 0.37, 0.133, 0.024);
            }
          }
          f.put(t.g, [0.156, 0, -0.11], -0.15);
          documentPile(f, [-0.361, 0, 0.108], 0.187, 0.174, 1);
          clipboard(f, inkplate.file, [0.16, 0, 0.286], 1.91);
          break;
        }
        case 'dosette': {
          const tray = new Construction(f.near, {});
          tray.block(brushed, [0, 0.006, 0], [0.618, 0.012, 0.353], 0.005);
          for (const s of sides) {
            tray.block(nickel, [s * 0.305, 0.031, 0], [0.008, 0.057, 0.354], 0.003);
            tray.block(nickel, [0, 0.031, s * 0.173], [0.603, 0.057, 0.008], 0.003);
          }
          for (let j = 0; j < 3; j++)
            for (let i = 0; i < 5; i++) {
              if ((i === 3 || i === 0) && j === 2) continue;
              bottle(
                tray,
                (i - 2) * 0.11 + 0.006 * sin(18 * i + 7 * j),
                0.012,
                (j - 1) * 0.109,
                0.046 - 0.005 * j,
                0.268 - j * 0.045 + 0.016 * sin(i * 3.14 + j),
                (i + j * 2) % 3,
              );
            }
          f.put(tray.g, [-0.194, 0, 0.121], 0.12);
          carton(f, [0.365, 0, -0.095], -0.17, [0.351, 0.231, 0.253], 0xbcac84);
          carton(f, [0.379, 0.231, -0.088], 0.029, [0.304, 0.158, 0.214], 0x92a5a0);
          bottle(f, 0.317, 0, 0.181, 0.049, 0.203, 1);
          bottle(f, 0.481, 0, 0.218, 0.041, 0.182, 2);
          break;
        }
        case 'records': {
          documentPile(f, [0.134, 0, -0.086], 0.46, 0.067, 1);
          clipboard(f, inkplate.file, [-0.257, 0, 0.146], 0.216);
          drink(f, [0.471, 0, 0.199], 0.183, 0x4f726c, 'water');
          break;
        }
        case 'phone': {
          const a = new Construction(f.near, {});
          telephone(a);
          f.put(a.g, [0.278, 0, -0.067], -0.341);
          clipboard(f, inkplate.manifest, [-0.163, 0, 0.117], -0.157);
          break;
        }
        case 'office': {
          endOfMeal(f, [-0.167, 0, -0.16], PI + 0.421, 3);
          bell(f, [0.433, 0, 0.164]);
          break;
        }
        case 'delivery': {
          carton(f, [0.238, 0, 0.167], -0.215, [0.51, 0.344, 0.537], 0x98794e, true);
          carton(f, [-0.387, 0, -0.142], 0.137, [0.444, 0.225, 0.311], 0xad825a);
          carton(f, [-0.397, 0.225, -0.148], -0.034, [0.318, 0.167, 0.256], 0x946547);
          break;
        }
        case 'break': {
          endOfMeal(f, [-0.347, 0, 0.059], 0.189, 1);
          drink(f, [0.229, 0, -0.134], 1.7, 0x845048, 'tin', 0.331, true);
          break;
        }
      }
    }),
  );
}

/** One checkout per run with supplies either side. Two-tile deep island
 * counters have attendants facing in opposite directions. */
export function serve(place: Placement) {
  const { p, area, dressing, len, wid, seed } = place;
  if (p.type !== 'counter' || (p.look && p.look !== 'counter_kit')) return false;
  const fish = area === 'fish market',
    fruit = dressing === 'market',
    kiosk = dressing === 'kiosk',
    pie = area === 'pizzeria',
    food = kiosk || pie || area === 'diner' || dressing === 'diner' || p.skin === 'diner';
  const ward = place.chapter === 'ch2' ? deskLabel(p) : undefined;
  const hospital =
    !!ward || dressing === 'clinic' || dressing === 'hospital' || area === 'sleep clinic';
  const admin = hospital || area === 'office' || dressing === 'office' || dressing === 'library';
  const industrial = dressing === 'industrial' || dressing === 'garage' || p.skin === 'industrial';
  const outdoor = dressing === 'boardwalk' || area === 'cineplex';
  const kind: Front = fish
    ? 'market'
    : fruit
      ? 'lobby'
      : food
        ? 'bar'
        : industrial || hospital
          ? 'steel'
          : 'lobby';
  const c = paintFor(p);
  const dye = fish
    ? 0x488583
    : fruit
      ? 0x795432
      : food
        ? pie
          ? 0x823932
          : 0x527f7c
        : hospital
          ? 0x798d89
          : industrial
            ? 0x656a68
            : 0x765242;
  const colour = mixPaint(dye, c ?? 0xada998, fruit ? 0.151 : 0.171);
  const a = along(place);
  const n = round(len / 2),
    m = round(wid / 2);
  if (fish && m === 2 && len >= 8 && seed < 0.428)
    furnish(a, shade('quay'), 0x416568, 0, 0, 0, 0, (len - 0.321) / 6, 1, 1.63);
  const list: (Task | undefined)[] = ward
    ? ward === 'PHARMACY' || ward === 'PATH LAB'
      ? ['dosette', 'filing', 'intake', 'records', 'dosette', 'delivery']
      : ward === 'BREAK ROOM' || ward === 'DAY ROOM'
        ? ['coffee', 'meal', 'dishes', 'phone', 'break', 'records']
        : ward === 'INFORMATION' || ward === 'MAIN LOBBY' || ward === 'Patient waiting area'
          ? ['intake', 'filing', 'records', 'phone', 'intake', 'delivery', 'office']
          : ['monitoring', 'intake', 'filing', 'records', 'monitoring', 'dosette', 'phone']
    : food
      ? pie
        ? ['pies', 'meal', 'dishes', 'coffee', 'pies', 'closed']
        : ['coffee', 'meal', 'dishes', 'break', 'cold', undefined]
      : admin
        ? ['records', 'phone', undefined, 'delivery', 'office']
        : industrial
          ? ['records', 'delivery', undefined, 'break']
          : outdoor
            ? ['delivery', 'cold', 'break', 'records', 'closed', undefined]
            : ['records', undefined, 'break', 'phone', undefined, 'delivery'];
  for (let j = 0; j < m; j++) {
    const center = round((n - 1) * (0.236 + 0.522 * seed)),
      index = floor(hash2(59 * p.x, 73 * p.z + 17 * j) * list.length);
    const z = 1.503 * (j - 0.5 * (m - 1)),
      yaw = j === 0 && m > 1 ? PI : 0;
    for (let i = 0; i < n; i++) {
      const x = 2 * i + 1 - n,
        random = hash2(737 * p.x + 11 * i, p.z * 13 + 17 * j);
      furnish(a, counter(kind), colour, x, z, 0, yaw);
      const pay =
        i === center &&
        (fish
          ? seed < 0.6 && j === 0
          : fruit
            ? seed < 0.217
            : !admin && !industrial && seed < 0.87);
      if (fish && !pay) {
        const filled = random < 0.835;
        if (filled || random < 0.943)
          furnish(
            a,
            filled ? stall((i + j + index) % 2) : atCounter('delivery'),
            colour,
            x,
            z,
            1.14,
            yaw + (random - 0.5) * 0.064,
          );
      } else if (fruit && !pay) {
        furnish(
          a,
          random < 0.881 ? stall(2 + ((i + index) % 3)) : atCounter('break'),
          colour,
          x,
          z,
          1.14,
          yaw + (random - 0.5) * 0.085,
        );
      } else {
        const task: Task | undefined = kiosk
          ? i === 1
            ? 'cold'
            : 'till'
          : pay
            ? 'till'
            : list[(i + index) % list.length];
        if (!task) continue;
        const turn =
          ward && (task === 'intake' || task === 'filing' || task === 'monitoring')
            ? ward === 'INFORMATION' || (ward !== 'MAIN LOBBY' && task === 'intake')
              ? PI
              : 0
            : task === 'till' || task === 'coffee' || task === 'phone'
              ? PI
              : 0;
        furnish(
          a,
          atCounter(task),
          colour,
          x + (task === 'cold' ? 0.144 : 0.198) * sin(41 * random),
          z + 0.108 * cos(random * 31),
          1.14,
          yaw + turn + 0.18 * (random - 0.5),
        );
      }
    }
  }
  return true;
}
