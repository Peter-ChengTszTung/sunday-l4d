// Municipal collection, recycling and delivery clutter. Contact patches
// and pivot heights are shared by colliding bins and small street kits.
import { hash2 } from '../../../shared/level';
import {
  spec,
  form,
  Construction,
  furnish,
  coated,
  glass,
  timber,
  type Placement,
} from './surfaces';
import { nickel, brushed, pitch, castor, carton } from './joinery';
import { tint, mixPaint, type Point, type Paint } from '../realism/forge';
import { Supply, iron, graphite, rub, paper, plastic, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';
import { rubber, steel } from '../realism/garments';
import { imprint, inkplate } from '../realism/imprint';

import { drink, sack } from './sundries';
const { sin, abs, PI } = Math;

import { profile } from './joinery';

import { beam } from './cargo';
const mould = rubber(0x292d2b),
  coal = plastic(0x171915),
  lid = plastic(0x363a36);
export function binWall(
  f: Supply,
  w: number,
  d: number,
  b: number,
  h: number,
  bottom: number,
  paint: Paint,
) {
  const n = f.near ? 48 : 16;
  const q = w / 2,
    r = d / 2;
  f.loft(
    paint,
    [
      [b, q * bottom - 0.008, r * bottom - 0.008, 0, 0, 0.22],
      [b + 0.016, q * bottom, r * bottom, 0, 0, 0.204],
      [h - 0.088, q - 0.008, r - 0.006, 0, 0, 0.201],
      [h - 0.068, q + 0.009, r + 0.014, 0, 0, 0.191],
      [h - 0.056, q + 0.014, r + 0.015, 0, 0, 0.196],
      [h - 0.037, q + 0.006, r + 0.006, 0, 0, 0.19],
      [h - 0.005, q - 0.008, r - 0.013, 0, 0, 0.218],
      [h, q - 0.026, r - 0.027, 0, 0, 0.212],
      [h - 0.064, q - 0.034, r - 0.046, 0, 0, 0.213],
      [h - 0.291, q - 0.062, r - 0.054, 0, 0, 0.229],
    ],
    n,
  );
  f.block(coal, [0, h - 0.171, 0], [w * 0.856, 0.058, d * 0.843], 0.026);
}
function municipal(f: Construction, open: boolean) {
  const c = coated(),
    h = 1.615;
  // Welded foot channel and swivel tyres.
  for (const s of sides) {
    for (const k of sides) castor(f, [s * 0.638, 0, k * 0.455], s * 0.717 + k * 0.276, 1.734);
    f.block(pitch, [s * 0.638, 0.278, 0], [0.224, 0.064, 1.157], 0.012);
  }
  binWall(f, 1.738, 1.486, 0.283, h, 0.833, c);
  // Vertical reinforcing ribs follow the taper, with fork pockets over
  // the cross rails at the sides.
  for (const s of sides) {
    for (const i of [-2, -1, 1, 2]) {
      const x = i * 0.326;
      beam(
        f,
        coated(0.818),
        [x * 0.867, 0.321, 0.618 * s],
        [x, 1.537, 0.741 * s],
        0.051,
        0.069,
        0.014,
      );
    }
    f.block(coated(0.801), [0, 1.586, s * 0.747], [1.792, 0.09, 0.058], 0.009);
    f.block(coated(1.09), [0, 0.329, 0.629 * s], [1.381, 0.065, 0.069], 0.006);
    f.block(coated(0.692), [s * 0.832, 1.583, 0], [0.079, 0.109, 1.516], 0.012);
    f.block(coated(0.8), [s * 0.848, 1.14, 0.042], [0.138, 0.199, 1.23], 0.009);
    for (const k of sides) {
      f.block(iron, [s * 0.854, 1.144, k * 0.619 + 0.041], [0.141, 0.207, 0.021], 0.006);
      f.block(mould, [s * 0.853, 1.135, k * 0.629 + 0.041], [0.106, 0.142, 0.024], 0.003);
      f.block(coated(0.639), [s * 0.804, 0.913, k * 0.476], [0.048, 0.789, 0.069], 0.006);
    }
    const sign = new Supply(f.near);
    sign.block(paper(0xb3b2a0), [0, 0, 0], [0.451, 0.248, 0.012], 0.005);
    imprint(sign, inkplate.collection, [0, 0, 0.0068], 0.436, 0.236);
    f.put(sign.g, [0, 1.116, 0.701 * s], s === 1 ? 0 : PI, 0.091);
    if (f.near) {
      for (let j = 0; j < 3; j++) {
        const g = new Supply(true);
        g.block(paper(j === 1 ? 0xb74925 : 0xc2ae79), [0, 0, 0], [0.084, 0.064, 0.004]);
        f.put(
          g.g,
          [0.464, 0.951 + j * 0.084, s * (0.699 + 0.008 * j)],
          s === 1 ? 0 : PI,
          -0.096,
          0.114,
        );
      }
      for (const t of sides)
        for (let k = 0; k < 5; k++)
          f.pin(steel(0x686762), s * 0.921, 1.206, 0.042 + k * 0.194 * t, 0.008, 0);
    }
  }
  f.lathe(
    pitch,
    [0, h + 0.028, -0.734],
    0,
    [
      [-0.921, 0.029],
      [0.921, 0.029],
    ],
    f.n,
  );
  for (const s of sides) {
    const cover = new Supply(f.near);
    cover.block(lid, [0, 0.011, 0.758], [0.89, 0.076, 1.548], 0.022);
    cover.block(rub, [0, 0.052, 0.769], [0.808, 0.022, 1.244], 0.008);
    if (!open)
      profile(cover, lid, mould, 0, 0.826, [
        [0.037, 0.064],
        [0.09, 0.078],
        [0.212, 0.314],
        [0.257, 0.552],
        [0.254, 0.934],
        [0.212, 1.201],
        [0.046, 1.439],
      ]);
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.132;
      profile(cover, lid, mould, x, 0.108, [
        [0.046, 0.183],
        [open ? 0.102 : 0.248, 0.266],
        [open ? 0.112 : 0.298, 0.534],
        [open ? 0.112 : 0.301, 0.944],
        [open ? 0.108 : 0.23, 1.24],
        [0.05, 1.366],
        [0.039, 1.339],
        [0.039, 0.203],
      ]);
    }
    for (const k of sides) {
      cover.lathe(
        iron,
        [k * 0.347, 0, 0],
        0,
        [
          [-0.064, 0.056],
          [0.064, 0.056],
        ],
        cover.n,
      );
      cover.block(pitch, [k * 0.347, 0.06, 0.084], [0.109, 0.019, 0.213], 0.006);
      if (f.near) {
        cover.pin(iron, k * 0.347, 0.073, 0.117, 0.012, 1);
        cover.pin(iron, k * 0.347, 0.073, 0.157, 0.012, 1);
      }
    }
    cover.cord(
      mould,
      [
        [-0.156, 0.008, 1.499],
        [-0.156, 0.018, 1.607],
        [-0.134, 0.019, 1.631],
        [0.129, 0.019, 1.631],
        [0.154, 0.017, 1.603],
        [0.154, 0.012, 1.483],
      ],
      0.018,
    );
    f.put(cover.g, [s * 0.453, h + 0.028, -0.734], 0, open && s > 0 ? -0.144 : -0.017);
  }
  if (open) {
    sack(f, [0.414, 1.306, 0.27], [0.626, 0.463, 0.615], 0x242325, 6);
    sack(f, [0.454, 1.243, -0.217], [0.633, 0.463, 0.638], 0x424035, 8);
  } else {
    // Small relief pins and a number plate over the lid seam.
    if (f.near) f.serial(-0.423, 1.583, 0.777);
  }
}
function mobile(f: Construction, lift: boolean) {
  for (const s of sides) {
    f.lathe(
      mould,
      [s * 0.217, 0.112, -0.218],
      0,
      [
        [-0.039, 0.094],
        [-0.028, 0.112],
        [0.026, 0.112],
        [0.034, 0.094],
      ],
      f.near ? 24 : 8,
    );
    f.lathe(
      graphite,
      [s * 0.217, 0.112, -0.218],
      0,
      [
        [-0.041, 0.068],
        [0.041, 0.068],
      ],
      f.n,
    );
    f.block(pitch, [s * 0.16, 0.079, 0.157], [0.071, 0.158, 0.079], 0.009);
  }
  binWall(f, 0.542, 0.547, 0.083, 0.971, 0.761, coated());
  f.lathe(
    rub,
    [0, 0.991, -0.321],
    0,
    [
      [-0.261, 0.018],
      [0.261, 0.018],
    ],
    12,
  );
  for (const s of sides) {
    f.block(lid, [s * 0.19, 0.951, -0.281], [0.046, 0.095, 0.131], 0.014);
    f.block(coated(0.917), [s * 0.217, 0.877, 0.247], [0.026, 0.121, 0.041], 0.007);
  }
  const top = new Supply(f.near);
  top.block(coated(0.917), [0, 0, 0.321], [0.606, 0.047, 0.625], 0.013);
  for (const s of sides)
    top.block(coated(0.771), [s * 0.177, 0.026, 0.313], [0.069, 0.043, 0.51], 0.018);
  top.block(mould, [0, -0.012, 0.637], [0.154, 0.029, 0.064], 0.014);
  f.put(top.g, [0, 0.991, -0.321], 0, lift ? -0.217 : -0.021);
  if (lift) {
    sack(f, [-0.014, 0.84, 0.076], [0.381, 0.253, 0.327], 0x312f2c, 9);
  }
  imprint(f, inkplate.collection, [0, 0.649, 0.2515], 0.297, 0.18, 0, 0.0758);
}
function waste(f: Construction, outside: boolean) {
  const n = f.near ? 32 : 12;
  if (outside) {
    f.lathe(
      mould,
      [0, 0, 0],
      1,
      [
        [0, 0.218],
        [0.043, 0.228],
        [0.061, 0.215],
        [0.686, 0.244],
        [0.734, 0.232],
        [0.777, 0.211],
      ],
      n,
    );
    for (let j = 0; j < (f.near ? 22 : 12); j++) {
      const a = (2 * PI * j) / (f.near ? 22 : 12),
        wall = new Supply(f.near);
      const r = sin(51 * j);
      wall.block(
        timber(tint(0x73533a, 0.963 + 0.103 * r)),
        [0, 0.378, 0.245],
        [f.near ? 0.061 : 0.112, 0.661, 0.031],
        f.near ? 0.006 : 0,
      );
      if (f.near) for (const y of [0.103, 0.653]) wall.pin(iron, 0, y, 0.261, 0.006);
      f.put(wall.g, [0, 0, 0], a);
    }
    for (const y of [0.08, 0.693])
      f.lathe(
        coated(),
        [0, y, 0],
        1,
        [
          [0, 0.261],
          [0.039, 0.265],
        ],
        n,
        false,
      );
    f.lathe(
      iron,
      [0, 0.707, 0],
      1,
      [
        [0, 0.257],
        [0.018, 0.27],
        [0.051, 0.271],
        [0.172, 0.207],
        [0.189, 0.176],
        [0.187, 0.137],
        [0.17, 0.129],
        [0, 0.136],
      ],
      n,
      false,
      true,
    );
    f.lathe(
      coal,
      [0, 0.712, 0],
      1,
      [
        [0, 0.152],
        [0.032, 0.151],
      ],
      n,
    );
    if (f.near) drink(f, [0.057, 0.751, 0.023], 0.215, 0x783834, 'tin', 0.56, true);
  } else {
    f.block(mould, [0, 0.054, 0], [0.402, 0.108, 0.366], 0.024);
    f.block(coated(), [0, 0.41, 0], [0.411, 0.692, 0.379], 0.029);
    f.block(iron, [0, 0.771, 0], [0.419, 0.111, 0.387], 0.033);
    for (const s of sides) {
      f.block(black, [0, 0.661, 0.19 * s], [0.317, 0.146, 0.017], 0.008);
      f.block(brushed, [0, 0.683, 0.198 * s], [0.288, 0.088, 0.012], 0.005);
    }
    f.block(mould, [0, 0.828, 0], [0.353, 0.01, 0.326], 0.004);
    f.lathe(
      pitch,
      [0, 0.831, 0],
      1,
      [
        [0, 0.134],
        [0.008, 0.136],
      ],
      n,
    );
    f.lathe(
      nickel,
      [0, 0.84, 0],
      1,
      [
        [0, 0.139],
        [0.017, 0.141],
        [0.024, 0.129],
        [0.009, 0.118],
      ],
      n,
      false,
      true,
    );
  }
}
const black = plastic(0x181818);

export function rubbish(f: Supply, kind: number) {
  const q = kind > 0;
  sack(f, [-0.19, 0, 0], [0.536, 0.496, 0.523], 0x2d3031, q ? 7 : 3);
  sack(f, [0.217, 0, 0.056], [0.467, 0.426, 0.439], q ? 0x3b3834 : 0x313337, q ? 8 : 5);
  if (q) sack(f, [0.041, 0, -0.226], [0.538, 0.571, 0.371], 0x504c41, 4);
  if (f.near) {
    drink(f, [-0.118, 0, 0.317], 0.756, 0x844332, 'tin', 0.491, true);
    drink(f, [0.269, 0, 0.361], 0.963, 0x586757, 'water', 0.62, true);
  }
}
export function cardboard(f: Supply, k: number) {
  const g = new Supply(f.near);
  const fiber = paper(0x98754a);
  g.block(fiber, [0, 0.008, 0], [0.638, 0.016, 0.444], 0.004);
  for (const s of sides) {
    const flap = new Supply(f.near);
    flap.block(fiber, [0, 0, 0.094], [0.632, 0.008, 0.19], 0.002);
    flap.block(paper(0xb6965d), [0, 0.005, 0.096], [0.058, 0.003, 0.179]);
    g.put(flap.g, [0, 0.013, s * 0.221], s === 1 ? 0 : PI, -0.1 * abs(sin(k + 3.3 * s)));
    g.block(paper(0xb89968), [0.282 * s, 0.022, 0], [0.096, 0.012, 0.427], 0.003);
  }
  f.put(g.g, [0, 0, 0], 0.417 * k);
  const t = new Supply(f.near);
  t.block(paper(0x795c43), [0, 0, 0], [0.517, 0.013, 0.348], 0.004);
  imprint(t, inkplate.freight + k, [0.039, 0.0079, -0.031], 0.167, 0.128, 0, -PI / 2, 0.063);
  t.block(paper(0xae8551), [0, 0.009, 0.103], [0.516, 0.003, 0.058]);
  f.put(t.g, [0.06, 0.032, -0.037], 1.241 * k);
}
function rack(f: Supply) {
  f.block(coated(), [0, 0.026, 0], [0.571, 0.052, 0.377], 0.012);
  for (const s of sides) {
    f.block(coated(0.867), [0, 0.186, 0.19 * s], [0.587, 0.048, 0.028], 0.007);
    f.block(coated(0.833), [0.283 * s, 0.188, 0], [0.028, 0.051, 0.377], 0.007);
    for (let j = -5; j <= 5; j++)
      f.block(coated(), [0.053 * j, 0.104, 0.19 * s], [0.028, 0.147, 0.022], 0.004);
    for (let j = -3; j <= 3; j++)
      f.block(coated(), [0.283 * s, 0.107, 0.055 * j], [0.022, 0.139, 0.03], 0.004);
    f.block(coated(), [0, 0.113, 0.195 * s], [0.582, 0.032, 0.026], 0.004);
  }
  for (let i = -2; i <= 2; i++)
    for (let j = -1; j <= 1; j++) {
      const r = hash2(i * 3 + 5, j * 71 + 1);
      if (r < 0.247) continue;
      if (f.near)
        drink(
          f,
          [0.104 * i, 0.05, 0.106 * j],
          r * 17,
          r < 0.612 ? 0x814536 : 0x356959,
          'glass',
          0,
          false,
          1.16,
        );
      else
        f.lathe(
          glass(0x3c4837),
          [0.104 * i, 0.05, 0.106 * j],
          1,
          [
            [0, 0.046],
            [0.181, 0.046],
            [0.213, 0.021],
            [0.307, 0.021],
          ],
          7,
        );
    }
}
export function bag(f: Supply, p: Point, yaw: number, kind: number) {
  const a = new Supply(f.near);
  const board = paper([0xa68159, 0x8a5546, 0x526665][kind]);
  const h = [0.337, 0.301, 0.414][kind];
  a.block(board, [0, 0.037, 0], [0.283, 0.074, 0.151], 0.004);
  for (const s of sides) {
    a.block(board, [0, h / 2, s * 0.077], [0.286, h, 0.004], 0.001);
    for (const k of sides) {
      beam(a, board, [0.137 * s, h / 2, k * 0.078], [0.119 * s, h / 2, 0], h, 0.004, 0.001);
    }
    const cord = paper(0x98786a);
    a.cord(
      cord,
      [
        [-0.063, h - 0.047, s * 0.082],
        [-0.053, h + 0.033, s * 0.083],
        [-0.023, h + 0.064, s * 0.082],
        [0.029, h + 0.069, s * 0.091],
        [0.06, h + 0.041, s * 0.083],
        [0.066, h - 0.04, s * 0.082],
      ],
      0.0032,
    );
    if (f.near) {
      a.print(
        paper(0xd7c99c),
        kind === 2 ? 'VITA' : kind === 1 ? 'AVA' : 'PARCEL',
        0,
        h * 0.57,
        s * 0.0796,
        0.033,
        false,
        s,
      );
      a.stamp(paper(0xc9af8f), 0, h * 0.456, s * 0.08, 0.15, 0.0036);
    }
  }
  f.put(a.g, p, yaw);
}
export const discards = [
  'skip',
  'overflow',
  'wheelie',
  'overfull',
  'liner',
  'pair',
  'public',
  'mall',
  'drinks',
  'paper',
  'paper2',
  'shopping',
  'stack',
  'stack2',
] as const;
type Discard = (typeof discards)[number];
export function collected(k: Discard) {
  const big = k === 'skip' || k === 'overflow';
  const span = big ? 1.966 : 1.337;
  return spec(
    'waste-' + k,
    ['dumpster'],
    {},
    big ? 21 : 10,
    form('collection', [0, span / 2, 0], [span, span, span], (f) => {
      if (k === 'skip' || k === 'overflow') municipal(f, k === 'overflow');
      if (k === 'wheelie' || k === 'overfull') mobile(f, k === 'overfull');
      if (k === 'liner' || k === 'pair') rubbish(f, k === 'liner' ? 1 : 0);
      if (k === 'public' || k === 'mall') waste(f, k === 'public');
      if (k === 'drinks') rack(f);
      if (k === 'paper' || k === 'paper2') cardboard(f, k === 'paper' ? 1 : 2);
      if (k === 'shopping') {
        bag(f, [-0.206, 0, 0.059], -0.272, 1);
        bag(f, [0.141, 0, 0.011], 0.144, 2);
        bag(f, [0.243, 0, 0.264], -0.29, 0);
      }
      if (k === 'stack' || k === 'stack2') {
        carton(f, [-0.23, 0, 0.02], 0.037, [0.556, 0.437, 0.495]);
        carton(f, [0.351, 0, 0.093], -0.426, [0.388, 0.366, 0.363], 0x93714c, k === 'stack2');
        if (k === 'stack')
          carton(f, [-0.162, 0.441, 0.058], -0.119, [0.413, 0.349, 0.311], 0x9e8356);
      }
    }),
  );
}
export function refuse(a: Placement) {
  if (a.p.type !== 'dumpster' || a.p.look) return false;
  furnish(
    a,
    collected(a.seed > 0.514 ? 'skip' : 'overflow'),
    mixPaint(a.p.color ?? 0x435952, a.seed > 0.491 ? 0x335a51 : 0x46616a, 0.687),
    0,
    0,
    0,
    0,
  );
  return true;
}
