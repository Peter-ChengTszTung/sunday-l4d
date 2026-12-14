import type { Deco } from '../../../shared/level';
import { trs } from '../geo';
import type { Stock } from '../realism/stock';
import { coated, ornament, surfaceModel, timber } from './surfaces';
import { beam } from './cargo';
import { samplePath } from '../realism/forge';
import { iron, rub, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';

/** One repeatable bay. The chords run end to end, with each web springing
 * from a riveted joint. Marine timber braces lap past one another in depth. */
function bay(name: string, h: number) {
  const wood = name === 'trestle',
    bridge = name === 'viaduct',
    power = name === 'signals';
  const deep = bridge || wood,
    c = wood ? timber(0x866348) : coated(0.98),
    v = wood ? timber(0x694c33) : coated(0.81),
    shoe = wood ? oxide(0x584733) : coated(0.71);
  return ornament('girder-' + name, 3, h, 0.238, deep ? 17 : 13, (f) => {
    const chord = deep ? 0.145 : 0.087,
      offset = chord * 0.5,
      span = h - offset;
    for (const y of [offset, span]) {
      if (!f.near || wood) {
        f.block(c, [0, y, 0], [3, chord, deep ? 0.205 : 0.158], 0);
        continue;
      }
      // Rolled channel with a splice plate under each joint.
      f.block(v, [0, y, 0], [3, chord - 0.011, 0.043]);
      for (const s of sides)
        f.block(c, [0, y + s * (offset - 0.009), 0], [3, 0.018, deep ? 0.196 : 0.154]);
    }
    const t = deep ? 0.093 : 0.054;
    if (wood) {
      for (const s of sides)
        beam(
          f,
          v,
          [-1.43 * s, 0.072, s * 0.048],
          [1.43 * s, h - 0.072, s * 0.048],
          0.148,
          0.096,
          0.007,
        );
    } else {
      for (const s of sides) beam(f, v, [0, span, 0], [1.46 * s, offset, 0], t, t + 0.009);
      if (bridge) {
        beam(f, c, [0, chord, 0], [0, h - chord, 0], 0.059, 0.051);
        if (f.near)
          for (const s of sides)
            beam(f, c, [s * 0.741, h * 0.5, 0], [s * 0.741, h - chord, 0], 0.036, 0.054);
      }
    }
    if (bridge) {
      // The waist rail and crest tie into the portal shoes.
      f.block(c, [0, 1.05, 0], [3, 0.077, 0.092], f.near ? 0.008 : 0);
      f.block(shoe, [0, h - 0.035, 0], [3, 0.083, 0.202], f.near ? 0.008 : 0);
    }
    if (power) {
      f.block(iron, [0, h - 0.112, -0.09], [3, 0.045, 0.052]);
      if (f.near) {
        f.cord(
          rub,
          samplePath(
            [
              [-1.5, h - 0.118, -0.106],
              [-0.153, h - 0.206, -0.108],
              [1.5, h - 0.118, -0.106],
            ],
            6,
          ),
          0.021,
        );
        f.block(iron, [0.023, h - 0.054, -0.08], [0.081, 0.102, 0.059]);
      }
    }
    for (const s of sides) {
      f.block(v, [s * 1.473, h * 0.5, 0], [0.054, h - 0.052, deep ? 0.133 : 0.101]);
      if (!f.near) continue;
      for (const p of sides) {
        const z = p * (deep ? 0.107 : 0.082);
        for (const y of [offset, span]) {
          const side = y > h * 0.5 ? -1 : 1;
          f.block(
            shoe,
            [s * 1.402, y + side * 0.059, z],
            [0.196, deep ? 0.248 : 0.197, 0.013],
            0.002,
          );
          for (const i of [0, 1])
            f.pin(iron, s * (1.459 - i * 0.114), y + side * i * 0.093, z + p * 0.008, 0.023);
        }
        if (wood) f.pin(iron, 0, h * 0.5, p * 0.097, 0.031);
      }
      if (!wood) {
        f.block(
          shoe,
          [0, span - 0.057, s * (deep ? 0.103 : 0.082)],
          [0.326, deep ? 0.243 : 0.197, 0.016],
          0.005,
        );
        for (const i of [-1, 0, 1])
          f.pin(iron, 0.105 * i, span - (i ? 0.084 : 0), s * (deep ? 0.113 : 0.093), 0.021);
      }
    }
  });
}
const spans = [
  ['viaduct', 2.3],
  ['signals', 0.9],
  ['trestle', 1.56],
  ['underpass', 0.537],
  ['conservatory', 0.735],
  ['platform', 0.428],
] as const;
export const girderSet = spans.map(([name, h]) => bay(name, h));
export function webSpan(stock: Stock, d: Deco, chapter: string) {
  const dx = (d.x1 ?? d.x) - d.x,
    dz = (d.z1 ?? d.z) - d.z,
    len = Math.hypot(dx, dz);
  if (len < 0.001) return;
  // The station soffit and conservatory glazing both sit inside the deco's
  // nominal metre of headroom. Cap the frame just inside the roof skin.
  const key =
    chapter === 'ch1'
      ? (d.h ?? 1) > 1.5
        ? 0
        : 1
      : chapter === 'ch3'
        ? 1
        : chapter === 'ch6a'
          ? d.y < 3
            ? 2
            : 3
          : d.y > 15
            ? 4
            : 5;
  const g = surfaceModel(girderSet[key]),
    n = Math.max(1, Math.round(len / 3));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    stock.place(
      g,
      trs(
        d.x + u * dx,
        d.y,
        d.z + u * dz,
        0,
        Math.atan2(-dz, dx),
        0,
        len / (n * 3),
        chapter === 'ch1' ? (d.h ?? 1) / spans[key][1] : 1,
        1,
      ),
      d.color ?? (key === 0 ? 0x765942 : 0x855643),
    );
  }
}

import { hash2 } from '../../../shared/level';
import type { glazing } from '../realism/partitions';

const purlin = ornament('purlin', 4, 0.205, 0.183, 15, (f) => {
  if (f.near) {
    f.block(coated(0.7), [0, 0.103, 0], [4, 0.171, 0.054]);
    for (let y of [0.012, 0.103 + 0.09]) f.block(coated(), [0, y, 0], [4, 0.024, 0.182]);
    for (const i of [-1, 0, 1]) f.block(coated(0.83), [1.83 * i, 0.104, 0], [0.051, 0.16, 0.14]);
  } else f.block(coated(), [0, 0.1025, 0], [4, 0.205, 0.157]);
});
const cassette = ornament('sash', 4, 0.077, 4, 12, (f) => {
  f.block(coated(0.674), [0, 0.038, 0], [0.044, 0.076, 3.89]);
  for (const s of sides) f.block(coated(0.72), [s * 0.995, 0.041, 0], [1.955, 0.063, 0.045]);
  if (f.near) f.block(rub, [0, 0.065, 0], [0.067, 0.012, 3.864]);
});
const support = ornament('skylight-pier', 0.251, 4, 0.252, 18, (f) => {
  f.block(coated(), [0, 2, 0], [0.164, 3.94, 0.189], f.near ? 0.013 : 0);
  for (const y of [0.051, 3.949])
    f.block(coated(0.73), [0, y, 0], [0.249, 0.102, 0.248], f.near ? 0.008 : 0);
  if (f.near) {
    for (const s of sides) {
      f.block(coated(0.64), [s * 0.081, 2, 0], [0.02, 3.821, 0.086]);
      f.block(iron, [0, 0.072, s * 0.118], [0.198, 0.016, 0.023]);
    }
  }
});
export const roofKit = [purlin, cassette, support];

export function skylight(
  stock: Stock,
  glass: ReturnType<typeof glazing>,
  d: Deco,
  chapter: string,
) {
  const x = d.x,
    z = d.z,
    w = (d.x1 ?? x) - x,
    dp = (d.z1 ?? z) - z,
    y = d.y + (d.h ?? 1);
  if (w <= 0 || dp <= 0) return;
  const nx = Math.max(1, Math.round(w / 4)),
    nz = Math.max(1, Math.round(dp / 4)),
    dx = w / nx,
    dz = dp / nz;
  const frame = surfaceModel(purlin),
    cas = surfaceModel(cassette),
    leg = surfaceModel(support);
  const nap = chapter === 'ch6b',
    food = chapter === 'ch2';
  const paint = nap ? 0x786458 : food ? 0x777368 : 0x536572;
  const base = nap ? 12.565 : 8.367;
  for (let i = 0; i <= nx; i++) {
    const X = x + i * dx;
    for (let j = 0; j <= nz; j++) {
      const Z = z + j * dz;
      // Channel 3's helicopter displaced two panes and the intermediate
      // beam. The hanging ends and remaining shards live with the wreck.
      const crash = food && i === 3;
      if (i < nx && !(crash && j === 3))
        stock.place(frame, trs(X + 0.5 * dx, y - 0.096, Z, 0, 0, 0, dx / 4, 1, 1), paint);
      if (j < nz)
        stock.place(
          frame,
          trs(X, y - 0.087, Z + 0.5 * dz, 0, Math.PI / 2, 0, dz / 4, 1, 0.953),
          paint,
        );
      if (i < nx && j < nz && !(crash && (j === 2 || j === 3))) {
        stock.place(
          cas,
          trs(X + 0.5 * dx, y - 0.006, Z + 0.5 * dz, 0, 0, 0, dx / 4, 1, dz / 4),
          paint,
        );
        for (let u = 0; u < 2; u++)
          for (let v = 0; v < 2; v++) {
            const id = hash2(2 * i + u, 2 * j + v);
            const hole = food
              ? Math.hypot(i + u * 0.5 - nx * 0.44, j + v * 0.5 - nz * 0.57) < 2.21
                ? 0.896
                : 0.132
              : 0.019;
            if (id > hole * 0.34)
              glass.roof(
                X + u * 0.5 * dx,
                y + 0.042,
                Z + v * 0.5 * dz,
                0.5 * dx,
                0.5 * dz,
                id < hole ? id : 0,
              );
          }
      }
      const edge = i === 0 || i === nx,
        cap = j === 0 || j === nz;
      if (!food && (edge || cap)) {
        stock.place(leg, trs(X, base, Z, 0, 0, 0, 1, (y - base) / 4, 1), paint);
        if (nap) {
          // Vertical lights fill only the unoccupied band above the mezzanine roof.
          if (edge && j < nz) glass.clerestory(X, base, Z, 0, dz, y - base);
          if (cap && i < nx) glass.clerestory(X, base, Z, dx, 0, y - base);
        }
      }
    }
  }
}
