import type { V } from '../realism/forge';
import { ornament, settle, Construction, furnish, timber, type Placement } from './surfaces';
import { brushed } from './joinery';

import { sides } from '../realism/supply';

const { sin, cos, abs, round, min, PI } = Math;

import { ash, blackIron, railYellow, industrial, scaleRust } from './bogie';
import { TILE } from '../../../shared/constants';
import type { Crossing } from '../realism/routes';
import { chevrons } from '../realism/closures';

export function platform(id: Crossing, w: number, d: number) {
  const track = id === 'wagon';
  const curb = id === 'tanker' || id === 'hoist' || id === 'float';
  return ornament('bay-' + id + '-' + w + '-' + d, w, 0.45, d, 16, (f) => {
    const a = w * 0.5;
    if (!track) {
      f.block(ash, [0, 0.016, 0], [w - 0.019, 0.032, d - 0.029], 0.006);
      const n = round(d / 0.478);
      const c = d / n;
      const width = w - 0.057;
      for (let j = 0; j < n; j++) {
        const z = (j + 0.5 - n * 0.5) * c;
        f.block(
          industrial(j % 3 === 2 ? 0x554b3f : 0x595650),
          [0, 0.037, z],
          [width, 0.015, c - 0.016],
          f.near ? 0.005 : 0,
        );
        if (f.near) {
          for (let s of sides) {
            f.lathe(
              brushed,
              [s * (a - 0.124), 0.046, z],
              1,
              [
                [-0.002, 0.026],
                [0.009, 0.024],
              ],
              7,
            );
            for (let i = 0; i < 5; i++)
              f.block(
                blackIron,
                [s * (a - 0.334) + 0.042 * i, 0.046, z],
                [0.019, 0.005, c * 0.593],
                0.002,
              );
          }
        }
        if (j % 2 === 0)
          f.block(railYellow, [0, 0.046, z], [min(0.344, w * 0.234), 0.004, c - 0.027]);
      }
    }
    const n = round(d / 1.86),
      seg = d / n;
    for (let s of id === 'hoist' || id === 'tanker' ? [1] : sides) {
      for (let i = 0; i < n; i++) {
        const z = (i + 0.5 - n * 0.5) * seg;
        if (track) {
          const c = timber(i % 2 ? 0x47382a : 0x674b35);
          for (let k of [0, 1])
            f.block(c, [s * (a - 0.139), 0.106 + k * 0.172, z], [0.217, 0.188, seg - 0.037], 0.019);
          if (f.near)
            for (let t of sides) {
              f.block(
                blackIron,
                [s * (a - 0.14), 0.201, z + t * 0.63],
                [0.251, 0.399, 0.071],
                0.011,
              );
              f.lathe(
                scaleRust,
                [s * (a - 0.14), 0.419, z + t * 0.63],
                1,
                [
                  [-0.021, 0.038],
                  [0.019, 0.036],
                ],
                7,
              );
            }
        } else if (curb) {
          const x = s * (a - 0.112);
          f.block(blackIron, [x, 0.114, z], [0.208, 0.184, seg - 0.034], 0.029);
          f.block(industrial(0xb9a995), [x, 0.243, z], [0.156, 0.167, seg - 0.079], 0.033);
          const mask = new Construction(f.near, {});
          if (f.near) chevrons(mask, 0, 0.244, 0.079, seg - 0.214, 0.091, 0.176, railYellow);
          else mask.block(railYellow, [0, 0.244, 0.078], [seg - 0.137, 0.092, 0.009]);
          f.put(mask.g, [x, 0, z], s * PI * 0.5);
        }
      }
    }
    settle(f);
  });
}
export const plates = [
  platform('tanker', 2, 6),
  platform('hoist', 2, 8),
  platform('flatbed', 2, 8),
  platform('float', 4, 2),
  platform('wagon', 4, 4),
];
export function receiving(p: Placement) {
  const r = p.berth;
  if (!r) return false;
  // Two mirrored halves on either side of the cab and shipping container.
  const dim = abs(r.dx) > 0;
  const w = (dim ? p.p.d : p.p.w) * TILE,
    d = (dim ? p.p.w : p.p.d) * TILE;
  const x = (p.x - r.x) * cos(r.yaw) - (p.z - r.z) * sin(r.yaw);
  const yaw = x < -0.5 ? r.yaw + PI : r.yaw;
  furnish({ ...p, yaw }, platform(r.id, w, d), 0x837563);
  return true;
}

/** Travelling bridge below the on-ramp. Long axis +Z. Leave the
 * 3.60 m underside of the deck's edge beams clear for the hangers. */
export function runway(len: number, load: Construction) {
  const fixed = new Construction(true, {}),
    crab = new Construction(true, {}),
    rope = new Construction(true, {});
  const a = len * 0.5;
  for (const s of sides) {
    const x = 1.386 * s;
    for (let [y, w, h] of [
      [3.32, 0.254, 0.032],
      [3.439, 0.036, 0.226],
      [3.526, 0.239, 0.042],
    ]) {
      fixed.block(industrial(0xa46f39), [x, y, a], [w, h, len * 2.02], 0.009);
    }
    for (let j = 0; j <= 8; j++) {
      const z = (j / 8 - 0.25) * len * 1.956;
      fixed.block(blackIron, [x, 3.712, z], [0.34, 0.388, 0.174], 0.017);
      for (let i of sides)
        fixed.block(ash, [x + 0.089 * i, 3.593, z], [0.041, 0.149, 0.319], 0.013);
    }
    for (let t of sides) {
      const z = (a - 0.384) * t;
      const clamp: V = [x, 2.662, z];
      load.block(railYellow, clamp, [0.491, 0.127, 0.531], 0.029);
      load.block(ash, [x, 2.587, z], [0.388, 0.131, 0.412], 0.037);
      for (let u of sides) {
        crab.block(blackIron, [x + 0.174 * u, 3.275, z], [0.062, 0.277, 0.529], 0.023);
        for (let b of sides)
          crab.lathe(
            ash,
            [x + 0.098 * u, 3.404, z + 0.156 * b],
            0,
            [
              [-0.057, 0.066],
              [0.061, 0.066],
            ],
            13,
          );
        rope.lathe(
          ash,
          [x + 0.037 * u, 0.5, z],
          1,
          [
            [-0.5, 0.016],
            [0.5, 0.016],
          ],
          8,
        );
      }
      crab.block(railYellow, [x, 3.134, z], [0.439, 0.167, 0.718], 0.026);
      crab.lathe(
        blackIron,
        [x, 3.183, z],
        0,
        [
          [-0.28, 0.119],
          [0.28, 0.119],
        ],
        16,
      );
      crab.lathe(
        industrial(0x954933),
        [x, 3.183, z],
        0,
        [
          [-0.302, 0.084],
          [0.302, 0.084],
        ],
        14,
      );
      const q = new Construction(true, {});
      chevrons(q, 0, 2.662, 0.249, 0.462, 0.098, 0.109, railYellow);
      load.put(q.g, [x, 0, z], s * PI * 0.5);
    }
    load.block(industrial(0x815832), [x, 2.626, 0], [0.128, 0.083, len - 0.893], 0.014);
  }
  for (let t of sides) {
    fixed.block(ash, [0, 3.432, a + t * (len + 0.121)], [3.28, 0.225, 0.144], 0.017);
    crab.block(industrial(0xc38b38), [0, 3.152, (a - 0.384) * t], [2.699, 0.169, 0.209], 0.021);
  }
  return { fixed: fixed.g, crab: crab.g, rope: rope.g };
}
