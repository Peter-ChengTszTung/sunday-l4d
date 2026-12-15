import { hash2 } from '../../../shared/level';
import {
  spec,
  form,
  Construction,
  furnish,
  lit,
  glow,
  alloy,
  porcelain,
  type Placement,
} from './surfaces';
import { nickel, brushed } from './joinery';
import { M, tint, type Paint } from '../realism/forge';
import { sides } from '../realism/supply';

import { rubber, steel } from '../realism/garments';

const { round, PI } = Math;

import { along } from './surfaces';
import { industrial, blackIron } from './bogie';

const finish = industrial(0x555551),
  polished = alloy(0xcac5bc);
const dark = industrial(0x212729),
  slate = industrial(0x465e61);
const trimSteel = industrial(0x71807e);
const curb: Paint = [0x777368, M.stone];
const rubberFoot = rubber(0x28292a);
export const tankH = 3.526;
export const cellH = 2.519;
// Low edge, observation gallery and aquarium pressure window.
// A separate depth-tested sheet covers the daylight opening only.
export function partition(a: Placement) {
  if (a.p.type !== 'barrier' || a.p.look !== 'glass') return;
  const tank = a.chapter === 'ch6a' && a.len >= 60;
  const ward = a.chapter === 'ch2' && (a.p.lv ?? 0) === 2;
  const code = tank ? 2 : ward ? 1 : 0;
  const pitch = tank ? 4 : 2;
  const count = round(a.len / pitch);
  const dir = along(a);
  // Orient the pressure side into the tank. +Z points into the gallery.
  const yaw = tank
    ? a.p.w === 1
      ? a.p.x === 437
        ? PI * 0.5
        : -PI * 0.5
      : a.p.z === 46
        ? 0
        : PI
    : ward
      ? PI * 0.5
      : dir.yaw;
  return {
    code,
    count,
    yaw,
    width: a.len / count,
    bottom: tank ? 0.642 : ward ? 0.742 : 0.216,
    top: tank ? tankH : ward ? cellH : 1.126,
  };
}
function twice(f: Construction, fn: (b: Construction) => void) {
  const b = new Construction(f.near, {});
  fn(b);
  f.put(b.g, [0, 0, 0]);
  f.put(b.g, [0, 0, 0], PI);
}
function low(f: Construction) {
  f.block(curb, [0, 0.041, 0], [1.992, 0.082, 0.37], 0.01);
  f.block(finish, [0, 0.113, 0], [1.991, 0.093, 0.204], 0.006);
  f.block(brushed, [0, 0.191, 0], [1.997, 0.091, 0.169], 0.011);
  f.block(rubberFoot, [0, 1.124, 0], [1.996, 0.062, 0.061], 0.006);
  f.lathe(
    polished,
    [0, 1.169, 0],
    0,
    [
      [-0.998, 0.046],
      [0.998, 0.046],
    ],
    f.near ? 16 : 8,
  );
  for (const s of sides) {
    const x = s * 0.934;
    f.block(blackIron, [x, 0.65, 0], [0.063, 0.948, 0.073], 0.006);
    f.block(brushed, [x, 0.693, 0], [0.057, 0.861, 0.107], 0.007);
    f.lathe(
      nickel,
      [x, 1.17, 0],
      0,
      [
        [-0.029, 0.051],
        [0.029, 0.051],
      ],
      f.near ? 16 : 8,
    );
    for (const y of [0.322, 1.027]) {
      const u = s * 0.864;
      f.block(nickel, [u, y, 0], [0.132, 0.056, 0.078], f.near ? 0.008 : 0);
      if (f.near) {
        f.lathe(
          rubberFoot,
          [u, y, 0],
          2,
          [
            [-0.044, 0.021],
            [0.044, 0.021],
          ],
          12,
        );
        f.lathe(
          polished,
          [u, y, 0],
          2,
          [
            [-0.047, 0.014],
            [0.047, 0.014],
          ],
          7,
        );
      }
    }
    if (f.near && s > 0)
      for (const t of sides)
        for (const u of [-0.861, -0.387, 0.261, 0.839]) {
          f.lathe(
            steel(0x4c4c45),
            [u, 0.126, t * 0.104],
            2,
            [
              [-0.006, 0.011],
              [0.006, 0.011],
            ],
            7,
          );
        }
  }
}
function observation(f: Construction) {
  f.block(slate, [0, 0.363, 0], [1.998, 0.726, 0.32], 0.006);
  f.block(dark, [0, 0.072, 0], [1.997, 0.144, 0.399], 0.012);
  f.block(polished, [0, 0.696, 0], [1.995, 0.127, 0.454], 0.009);
  for (const s of sides) {
    f.block(blackIron, [s * 0.956, 1.623, 0], [0.087, 1.842, 0.134], 0.009);
    f.block(brushed, [s * 0.973, 1.627, 0], [0.048, 1.849, 0.159], 0.006);
    for (const x of [-0.746, -0.254, 0.254, 0.746]) {
      f.block(
        porcelain(0x64817a),
        [x, 0.394, 0.169 * s],
        [0.487, 0.481, 0.039],
        f.near ? 0.003 : 0,
      );
    }
  }
  f.block(dark, [0, cellH, 0], [1.995, 0.107, 0.162], 0.01);
  f.block(slate, [0, 3.372, 0], [1.999, 1.624, 0.293], 0.011);
  f.block(trimSteel, [0, 2.633, 0], [1.998, 0.197, 0.385], 0.007);
  f.block(blackIron, [0, 4.082, 0], [1.997, 0.177, 0.327], 0.009);
  twice(f, (a) => {
    a.block(finish, [0, 3.381, 0.14], [1.716, 0.587, 0.081], 0.008);
    a.block(dark, [0, 3.392, 0.18], [1.569, 0.51, 0.027], 0.011);
    const n = a.near ? 9 : 5;
    for (let i = 0; i < n; i++)
      a.block(
        trimSteel,
        [0, 3.171 + (0.473 * i) / n, 0.202],
        [1.527, 0.213 / n, 0.066],
        a.near ? 0.004 : 0,
      );
    if (a.near) {
      for (const s of sides)
        for (const t of sides) a.pin(nickel, 0.818 * s, 3.393 + t * 0.21, 0.19, 0.011);
    }
    a.block(dark, [0, 0.745, 0.033], [1.864, 0.069, 0.061], 0.006);
    for (const s of sides) a.block(dark, [0.913 * s, 1.644, 0.041], [0.018, 1.809, 0.037], 0.004);
    a.block(industrial(0xada38e), [0, 2.546, 0.089], [1.881, 0.01, 0.031]);
  });
}
function pressure(f: Construction) {
  const z = 0.227;
  f.block(curb, [0, 0.294, 0], [3.992, 0.588, 0.46], 0.021);
  f.block(slate, [0, 0.336, 0], [3.986, 0.636, 0.517], 0.021);
  f.block(dark, [0, 0.105, 0.231], [3.995, 0.18, 0.099], 0.009);
  f.block(blackIron, [0, 0.607, 0], [3.991, 0.136, 0.704], 0.021);
  f.block(brushed, [0, 0.658, 0.331], [3.997, 0.03, 0.036], 0.007);
  f.block(slate, [0, 3.846, 0], [3.997, 0.676, 0.512], 0.026);
  f.block(dark, [0, tankH, 0], [3.991, 0.121, 0.674], 0.019);
  f.block(brushed, [0, 3.539, 0.326], [3.992, 0.063, 0.049], 0.006);
  f.block(lit(0x56bcc1), [0, 3.464, -0.147], [3.848, 0.036, 0.087], 0.004);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.994;
    f.block(
      industrial(tint(0x294e59, 0.856 + 0.132 * hash2(i, 5))),
      [x, 0.362, 0.259],
      [0.989, 0.341, 0.036],
      f.near ? 0.004 : 0,
    );
    const t = i % 2 ? 1 : -1;
    f.block(trimSteel, [x + 0.456 * t, 0.349, 0.28], [0.011, 0.204, 0.008]);
    if (f.near)
      for (const j of sides)
        for (const s of sides) f.pin(nickel, x + s * 0.425, 0.36 + j * 0.121, 0.283, 0.009);
  }
  for (const s of sides) {
    const x = s * 1.928;
    f.block(blackIron, [x, 2.107, 0], [0.118, 3.037, 0.336], 0.009);
    f.block(industrial(0x43585c), [s * 1.963, 2.102, 0.124], [0.069, 2.941, 0.176], 0.012);
    f.block(rubberFoot, [s * 1.866, 2.051, 0.048], [0.031, 2.866, 0.09]);
    f.block(brushed, [x, 2.102, 0.166], [0.042, 2.921, 0.029], 0.003);
    f.block(blackIron, [s * 1.842, 0.418, 0.355], [0.065, 0.141, 0.211], 0.008);
    if (f.near) for (let j = 0; j < 8; j++) f.pin(brushed, x, 0.839 + 0.382 * j, 0.183, 0.014);
  }
  f.lathe(
    nickel,
    [0, 0.467, 0.433],
    0,
    [
      [-1.999, 0.039],
      [1.999, 0.039],
    ],
    f.near ? 18 : 8,
  );
  if (f.near)
    for (const s of sides) {
      const x = 1.841 * s;
      f.lathe(
        dark,
        [x, 0.468, 0.433],
        0,
        [
          [-0.048, 0.046],
          [0.048, 0.046],
        ],
        14,
      );
      f.block(brushed, [x, 0.371, 0.301], [0.171, 0.224, 0.066], 0.008);
    }
  for (const s of sides) {
    f.block(slate, [s * 1.352, 3.844, z], [1.051, 0.443, 0.117], 0.014);
    f.block(blackIron, [s * 1.352, 3.844, 0.289], [0.931, 0.362, 0.046], 0.006);
    for (let i = 0; i < 6; i++) {
      f.block(industrial(0x334440), [s * 1.352, 3.678 + i * 0.059, 0.328], [0.921, 0.021, 0.058]);
    }
  }
  f.block(blackIron, [0, 3.822, 0.279], [1.223, 0.228, 0.062], 0.014);
  f.block(glow(0x9fdce2), [0, 3.806, 0.315], [0.909, 0.073, 0.021], 0.013);
}
export const panes = [
  spec('glass-rail', ['barrier'], {}, 10, form('frame', [0, 0.6135, 0], [2, 1.227, 0.398], low)),
  spec(
    'glass-observation',
    ['barrier'],
    {},
    11,
    form('frame', [0, 2.092, 0], [2, 4.184, 0.47], observation),
  ),
  spec(
    'glass-tank',
    ['barrier'],
    {},
    12,
    form('frame', [0, 2.092, 0], [4, 4.184, 1.001], pressure),
  ),
];
export function separation(p: Placement) {
  const o = partition(p);
  if (!o) return false;
  for (let j = 0; j < o.count; j++) {
    const x = o.width * (j - (o.count - 1) * 0.5);
    furnish(
      { ...p, yaw: o.yaw },
      panes[o.code],
      0x557172,
      x,
      0,
      0,
      0,
      o.width / (o.code === 2 ? 4 : 2),
    );
  }
  return true;
}
