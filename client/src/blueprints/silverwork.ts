import { hash2 } from '../../../shared/level';
import {
  spec,
  form,
  Construction,
  furnish,
  glass,
  lit,
  glow,
  alloy,
  timber,
  type Placement,
} from './surfaces';

import { iron, plastic, sides } from '../realism/supply';

const { sin, cos, floor, round, PI } = Math;

import { lacquer } from './bedding';
import { along } from './surfaces';
import { medal } from './festival';
// Salvaged amusement-park frames. The silver leaf and a rainproof back
// meet in the groove under a narrow roll of brass. The reflection pass
// takes its physical aperture from the same measurements.
export const silver = { z: 0.909, y: 0.243, top: 2.316, half: 0.917 };
const bronze = alloy(0x9d7344),
  gold = alloy(0xd1a460),
  dark = alloy(0x392e20);
const wood = timber(0x2d211f),
  casing = timber(0x49372d);
function lamp(f: Construction, x: number, y: number, z: number, side: number, thin = false) {
  const radius = thin ? 0.022 : 0.032;
  const r = radius,
    n = f.near ? 14 : 6;
  if (f.near)
    f.lathe(
      bronze,
      [x, y, z],
      2,
      [
        [-0.012, r * 0.938],
        [0.006, r * 0.93],
        [0.011, r * 0.851],
      ],
      n,
    );
  const bulb = side === 0 ? plastic(0x624c3d) : side === 1 ? lit(0xfdcd83) : glow(0xf6bc6c);
  f.oval(bulb, [x, y, z + r * 0.637], [r, r, r * 0.878], n, f.near ? 7 : 3);
}
function medallion(f: Construction, y: number, z: number, r: number) {
  const n = f.near ? 28 : 10;
  f.lathe(
    bronze,
    [0, y, z],
    2,
    [
      [-0.012, r * 0.97],
      [-0.005, r],
      [0.004, r * 0.96],
      [0.012, r * 0.89],
    ],
    n,
  );
  if (!f.near) return;
  f.lathe(
    dark,
    [0, y, z],
    2,
    [
      [0.0121, r * 0.821],
      [0.016, r * 0.773],
    ],
    n,
  );
  medal(f, [0, y, z + 0.017], r * 0.712, gold);
  if (f.near) {
    f.lathe(
      gold,
      [0, y, z],
      2,
      [
        [0.004, r * 0.965],
        [0.009, r * 0.951],
        [0.009, r * 0.885],
        [0.005, r * 0.876],
      ],
      32,
      false,
    );
    for (let i = 0; i < 10; i++) {
      const a = (PI * i) / 5;
      f.pin(gold, r * 0.643 * sin(a), y - r * 0.643 * cos(a), z + 0.016, 0.006);
    }
  }
}
function face(f: Construction, seed: number) {
  const w = 1.969;
  // A dark backing remains visible through damaged silver and to other panes.
  f.block(glass(0x314044), [0, 1.28, 0.891], [1.938, 2.178, 0.032], f.near ? 0.006 : 0);
  f.block(lacquer(), [0, 0.128, 0.895], [w, 0.233, 0.067], f.near ? 0.008 : 0);
  f.block(wood, [0, 0.047, 0.923], [1.988, 0.08, 0.041], f.near ? 0.008 : 0);
  f.block(bronze, [0, 0.201, 0.932], [1.993, 0.046, 0.04], f.near ? 0.004 : 0);
  f.block(lacquer(0.904), [0, 2.443, 0.889], [w, 0.253, 0.098], f.near ? 0.009 : 0);
  f.block(casing, [0, 2.547, 0.888], [1.994, 0.044, 0.134], f.near ? 0.005 : 0);
  for (const s of sides) {
    f.block(bronze, [s * 0.955, 1.272, 0.922], [0.083, 2.173, 0.071], f.near ? 0.006 : 0);
    f.block(lacquer(0.892), [s * 0.963, 1.276, 0.948], [0.067, 2.143, 0.045], f.near ? 0.007 : 0);
    f.block(dark, [s * 0.921, 1.279, 0.928], [0.022, 2.109, 0.038], f.near ? 0.004 : 0);
    if (f.near) {
      f.lathe(
        gold,
        [s * 0.939, 0, 0.972],
        1,
        [
          [0.229, 0.006],
          [2.344, 0.006],
        ],
        8,
      );
      for (let j = 0; j < 4; j++) f.pin(iron, s * 0.972, 0.294 + j * 0.661, 0.972, 0.007);
    }
  }
  for (const y of [silver.top, silver.y]) {
    f.block(dark, [0, y, 0.915], [1.886, 0.029, 0.031], f.near ? 0.004 : 0);
    if (f.near)
      f.lathe(
        gold,
        [0, y, 0.934],
        0,
        [
          [-0.914, 0.006],
          [0.914, 0.006],
        ],
        8,
      );
  }
  for (const s of sides) {
    for (const t of sides) {
      // Fluted corner pieces with an inset shell.
      const x = s * 0.916,
        y = t > 0 ? 0.23 : 2.33;
      f.face(
        bronze,
        [
          [x, y, 0.949],
          [x - s * 0.106, y, 0.949],
          [x, y + t * 0.106, 0.949],
        ],
        [0, 0, 1],
      );
      if (f.near) f.pin(gold, x - s * 0.029, y + t * 0.029, 0.951, 0.014);
    }
  }
  for (const y of [2.368, 2.511, 0.076]) {
    f.block(gold, [0, y, 0.941], [1.986, 0.012, 0.013], f.near ? 0.003 : 0);
  }
  for (let j = -4; j <= 4; j++) {
    if (j === 0) continue;
    const r = hash2(17 + seed, j * 13);
    lamp(f, j * 0.221, 2.438, 0.94, r < 0.293 ? 0 : r < 0.412 ? 1 : 2);
  }
  medallion(f, 2.447, 0.935, 0.117);
  if (f.near) {
    for (let j = -3; j <= 3; j++) f.pin(bronze, 0.24 * j, 0.13, 0.931, 0.007);
  }
}
export function glassCase(k: number) {
  return spec(
    'glass-house-' + k,
    ['shelf'],
    {},
    10,
    form('case', [0, 1.294, 0], [2, 2.588, 1.998], (f) => {
      f.block(wood, [0, 1.277, 0], [1.974, 2.514, 1.774], f.near ? 0.023 : 0);
      f.block(dark, [0, 0.051, 0], [1.982, 0.102, 1.873], f.near ? 0.012 : 0);
      f.block(bronze, [0, 2.557, 0], [1.986, 0.06, 1.855], f.near ? 0.014 : 0);
      for (const s of sides) {
        const a = new Construction(f.near, {});
        face(a, k + s * 3);
        f.put(a.g, [0, 0, 0], s > 0 ? 0 : PI);
        f.block(lacquer(0.732), [s * 0.99, 1.256, 0], [0.016, 2.479, 1.688], f.near ? 0.006 : 0);
        for (const t of sides) {
          f.block(bronze, [s * 0.994, 1.269, 0.725 * t], [0.009, 2.37, 0.016]);
          f.block(dark, [s * 0.996, 1.265, 0.68 * t], [0.006, 2.293, 0.013]);
        }
        for (const y of [0.126, 0.192, 2.349, 2.428]) {
          f.block(bronze, [s * 0.995, y, 0], [0.008, 0.025, 1.532]);
        }
      }
    }),
  );
}
export function lookingGlass(p: Placement) {
  if (p.p.look !== 'mirror' || p.p.type !== 'shelf') return false;
  const a = along(p);
  const n = round(a.len * 0.5),
    tone = a.p.color === 0x9cd8e4 ? 0x244441 : a.p.color === 0xfff3b0 ? 0x795336 : 0x663330;
  for (let j = 0; j < n; j++)
    furnish(a, glassCase((j + floor(317 * a.seed)) % 3), tone, j * 2 + 1 - n);
  return true;
}
