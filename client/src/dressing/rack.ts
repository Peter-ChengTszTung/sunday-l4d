// All lengths in metres, local origin at the track's top. Share the
// couplings between adjacent 2 m sections so the seams don't flicker.
import { Construction, coated, timber } from '../blueprints/surfaces';
import { brushed, nickel, pitch } from '../blueprints/joinery';
import { M, type Paint, type V, tau } from '../realism/forge';
import { brass, graphite, iron, rub, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';
import type { Model } from '../realism/stock';
import type { Span } from './service-plan';
const { sin, cos } = Math;
const oxidised = oxide(0x874526),
  sienna = oxide(0x81422d),
  steel = oxide(0x5f6663);
function bridge(f: Construction, wide: number, h: number, x = 0.65) {
  const bevel = f.near ? 0.006 : 0;
  f.block(steel, [x, -h, 0], [0.076, 0.051, 2 * wide + 0.105], bevel);
  for (const k of sides) {
    const z = k * wide;
    f.block(iron, [x, -h * 0.5, z], [0.026, h, 0.026]);
    f.block(steel, [x, -0.036, z], [0.186, 0.072, 0.138], bevel);
    if (f.near) {
      f.lathe(
        nickel,
        [x, -h, z],
        1,
        [
          [-0.052, 0.024],
          [0.052, 0.024],
        ],
        8,
      );
      for (const j of sides) f.pin(brushed, x + j * 0.059, -0.071, z, 0.012, 1);
    }
  }
}
function catenary(
  f: Construction,
  x: number,
  width: number,
  z: number,
  h: number,
  drop: number,
  col: Paint,
  r = 0.018,
) {
  const n = f.near ? 13 : 6;
  f.tube(
    col,
    Array.from({ length: n + 1 }, (_, i): V => {
      const u = (i / n) * 2 - 1;
      return [x + width * u, h - drop * (1 - u * u), z + 0.047 * sin(u * 3.14159265)];
    }),
    r,
    f.near ? 8 : 4,
  );
}
function main(f: Construction, loose: boolean) {
  bridge(f, 0.476, 0.976);
  for (let j = 0; j < 3; j++) {
    const r = [0.163, 0.096, 0.052][j],
      z = [-0.244, 0.081, 0.32][j],
      c = [coated(), iron, oxidised][j],
      y = -0.94 + r;
    f.lathe(
      c,
      [0, y, z],
      0,
      [
        [-1, r],
        [1, r],
      ],
      f.near ? 18 : 8,
      false,
    );
    const w = r * 0.176 + 0.013;
    f.lathe(
      j === 1 ? pitch : steel,
      [0, y, z],
      0,
      [
        [-0.955, r + 0.022],
        [-0.891, r + 0.022],
      ],
      f.near ? 16 : 8,
    );
    f.lathe(
      j === 1 ? brushed : graphite,
      [0, y, z],
      0,
      [
        [0.65 - w, r + 0.015],
        [0.65 + w, r + 0.015],
      ],
      f.near ? 16 : 8,
    );
    if (f.near) {
      f.lathe(
        nickel,
        [0, y, z],
        0,
        [
          [-0.956, r + 0.024],
          [-0.949, r + 0.024],
        ],
        18,
      );
      f.lathe(
        iron,
        [0, y, z],
        0,
        [
          [-0.914, r + 0.039],
          [-0.875, r + 0.039],
        ],
        18,
      );
      if (j === 0) {
        for (let i = 0; i < 10; i++) {
          const a = (tau * i) / 10;
          f.pin(nickel, -0.871, y + (r + 0.027) * cos(a), z + (r + 0.027) * sin(a), 0.009, 0);
        }
        for (const x of [-0.414, -0.236])
          f.lathe(
            rub,
            [x, y, z],
            0,
            [
              [-0.035, r + 0.007],
              [0.035, r + 0.007],
            ],
            24,
          );
      }
    }
  }
  if (loose) {
    catenary(f, -0.067, 0.702, 0.283, -0.887, 0.572, rub);
    catenary(f, -0.067, 0.702, 0.336, -0.907, 0.406, sienna, 0.014);
  }
}
function air(f: Construction, grate: boolean) {
  bridge(f, 0.446, 0.896, -0.601);
  const m = f.near ? 0.021 : 0;
  f.block(coated(0.85), [0, -0.627, 0], [1.991, 0.461, 0.772], m);
  for (const x of [-0.939, 0.94]) {
    f.block(iron, [x, -0.628, 0], [0.089, 0.496, 0.821], m);
    if (f.near) {
      f.block(brushed, [x, -0.626, 0], [0.056, 0.504, 0.842], 0.012);
      for (const k of sides)
        for (const s of sides) f.pin(steel, x, -0.629 + 0.195 * k, 0.426 * s, 0.009);
    }
  }
  for (const k of sides) {
    if (!f.near) continue;
    for (const j of sides) {
      const x = 0.847 * j;
      f.tube(
        steel,
        [
          [x, -0.611 + k * 0.19, 0.388],
          [0, -0.607, 0.41],
        ],
        0.0037,
        4,
      );
      f.tube(
        steel,
        [
          [x, -0.857, 0.358 * k],
          [0, -0.874, 0],
        ],
        0.0034,
        4,
      );
    }
    f.block(brushed, [0, -0.858, 0.371 * k], [1.987, 0.027, 0.044], 0.008);
  }
  if (grate) {
    f.block(graphite, [0.151, -0.871, 0], [1.113, 0.093, 0.647], m);
    f.block(pitch, [0.152, -0.93, 0], [1.037, 0.026, 0.556], m);
    for (let i = 0; i < (f.near ? 12 : 6); i++) {
      const z = -0.259 + ((i + 0.5) * 0.518) / (f.near ? 12 : 6);
      f.block(
        brushed,
        [0.151, -0.958, z],
        [0.992, 0.048, f.near ? 0.019 : 0.036],
        f.near ? 0.005 : 0,
      );
    }
    for (const t of sides) f.block(brushed, [0.151 + 0.338 * t, -0.981, 0], [0.024, 0.029, 0.612]);
  }
}
function crown(f: Construction, inset: boolean) {
  const q = timber(0x553428),
    edge = timber(0x76563a);
  f.block(edge, [0, -0.241, 0], [2, 0.478, 0.49]);
  f.block(q, [0, -0.436, 0], [2, 0.054, 0.562]);
  f.block(iron, [0, -0.513, 0], [2, 0.109, 0.296]);
  f.block(q, [0, -0.627, 0], [2, 0.139, 0.491]);
  f.block(edge, [0, -0.633, 0], [2, 0.034, 0.508]);
  f.block(brass, [0, -0.525, 0], [2, 0.037, 0.319]);
  for (const s of sides) {
    if (!f.near) continue;
    f.block(q, [0, -0.1, s * 0.264], [1.994, 0.191, 0.084], 0.018);
    f.block(brass, [0, -0.253, s * 0.244], [1.793, 0.019, 0.012]);
    f.block(q, [s * 0.887, -0.319, 0], [0.145, 0.584, 0.583], 0.022);
    for (const k of sides)
      for (const j of [-0.508, -0.135]) f.pin(brass, s * 0.887, j, k * 0.294, 0.018);
  }
  if (inset) {
    f.block(graphite, [0, -0.711, 0], [0.537, 0.073, 0.388], f.near ? 0.018 : 0);
    f.lathe(
      brass,
      [0, -0.747, 0],
      1,
      [
        [-0.075, 0.117],
        [-0.051, 0.164],
        [0, 0.154],
      ],
      f.near ? 21 : 9,
    );
    f.lathe(
      [0xffcb86, M.tube],
      [0, -0.746, 0],
      1,
      [
        [-0.088, 0.092],
        [-0.066, 0.113],
      ],
      f.near ? 20 : 9,
    );
  }
}
function line(f: Construction, torn: boolean) {
  bridge(f, 0.111, 0.651, 0.688);
  for (const k of sides) {
    f.lathe(
      k === 1 ? iron : oxidised,
      [0, -0.573, 0.047 * k],
      0,
      [
        [-1, 0.04],
        [1, 0.04],
      ],
      f.near ? 12 : 6,
      false,
    );
    if (f.near)
      f.lathe(
        brushed,
        [0, -0.573, 0.047 * k],
        0,
        [
          [-0.71, 0.058],
          [-0.646, 0.058],
        ],
        10,
      );
  }
  f.block(rub, [-0.687, -0.597, 0], [0.043, 0.124, 0.194]);
  if (!torn) return;
  catenary(f, 0, 0.69, 0.04, -0.597, 0.562, rub, 0.022);
  catenary(f, 0, 0.67, -0.049, -0.612, 0.294, brass, 0.013);
}
export const spans: Span[] = ['main', 'trunk', 'crown', 'hook'];
export function rack(key: Span, accent: boolean): Model {
  return {
    key: 'rack/' + key + (accent ? '-bay' : ''),
    detail: 7.8,
    radius: 1.944,
    build(near) {
      const f = new Construction(near, {});
      switch (key) {
        case 'main':
          main(f, accent);
          break;
        case 'trunk':
          air(f, accent);
          break;
        case 'crown':
          crown(f, accent);
          break;
        case 'hook':
          line(f, accent);
          break;
      }
      return f.g;
    },
  };
}

/** Return connections. A common elbow goes behind the last half metre
 * of each run, with a removable steel end plate across the three pipes. */
export function riser(duct: boolean): Model {
  return {
    key: 'rack/' + (duct ? 'plenum' : 'junction'),
    detail: 9,
    radius: 1.41,
    build(near) {
      const f = new Construction(near, {});
      if (duct) {
        f.block(coated(0.78), [0, -0.212, 0], [0.633, 0.43, 0.718], near ? 0.021 : 0);
        f.block(iron, [0, -0.049, 0], [0.717, 0.097, 0.813], near ? 0.016 : 0);
        f.block(steel, [0, -0.373, 0], [0.674, 0.061, 0.751], near ? 0.017 : 0);
        if (near)
          for (const k of sides)
            for (const u of sides) {
              f.block(brushed, [k * 0.299, -0.174, u * 0.351], [0.047, 0.192, 0.037], 0.006);
            }
      } else {
        const a = near ? 0.032 : 0;
        f.block(steel, [0, -0.711, 0], [0.379, 0.577, 0.912], a);
        f.block(graphite, [0, -0.736, 0], [0.408, 0.466, 0.809], a);
        f.block(coated(), [0, -0.719, 0], [0.431, 0.401, 0.753], a);
        for (const k of sides) {
          f.lathe(
            k === 1 ? iron : coated(),
            [0, 0, k * 0.233],
            1,
            [
              [-0.531, 0.157],
              [0, 0.157],
            ],
            near ? 16 : 7,
          );
          for (const h of [-0.077, -0.382])
            f.lathe(
              rub,
              [0, h, k * 0.233],
              1,
              [
                [-0.044, 0.179],
                [0.034, 0.179],
              ],
              near ? 16 : 7,
            );
          if (near) {
            for (const j of sides)
              for (const s of sides)
                f.pin(nickel, k * 0.218, -0.702 + j * 0.149, 0.313 * s, 0.018, 0);
            f.block(leadPaint, [k * 0.221, -0.694, 0], [0.016, 0.112, 0.296], 0.004);
          }
        }
      }
      return f.g;
    },
  };
}
const leadPaint = oxide(0x363632);
