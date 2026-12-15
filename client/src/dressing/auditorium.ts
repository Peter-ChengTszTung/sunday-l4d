// Survey the wall edges directly, leaving the fire exit, plate and
// lobby crossings uncovered. The fabric is less than 12 cm deep.
import type { Ctx } from '../worldkit';
import { STOREY, TILE } from '../../../shared/constants';
import { trs } from '../geo';
import type { Stock } from '../realism/stock';
import { auditorium } from '../realism/picturehouse';
import { type Construction, ornament, surfaceModel, timber, lit } from '../blueprints/surfaces';
import { linen } from '../blueprints/bedding';
import { canvas, steel, weave } from '../realism/garments';
import { M, type Paint } from '../realism/forge';
import { rub, iron, sides } from '../realism/supply';
import { Source, type Luminaire } from '../realism/gridlights';
const { PI, atan2 } = Math;
const ebony = timber(0x322329),
  bronze = steel(0x9d7f50);
function batten(f: Construction, sconce = false) {
  const n = f.near;
  f.block(ebony, [0, 2.064, 0.023], [1.981, 4.128, 0.046], 0.006);
  f.block(timber(0x482e27), [0, 0.483, 0.048], [1.998, 0.964, 0.061], 0.004);
  f.block(rub, [0, 0.087, 0.07], [1.991, 0.174, 0.092], 0.005);
  f.block(ebony, [0, 0.976, 0.083], [1.997, 0.089, 0.093], 0.006);
  f.block(bronze, [0, 1.031, 0.086], [1.992, 0.022, 0.052], 0.004);
  if (n)
    for (let i = 0; i < 13; i++) {
      const x = (i - 6) * 0.149;
      f.block(ebony, [x, 0.543, 0.091], [0.039, 0.756, 0.039], 0.006);
    }
  for (const s of sides) {
    f.block(
      linen(s < 0 ? 0.828 : 0.864),
      [s * 0.494, 2.45, 0.052],
      [0.967, 2.812, 0.079],
      n ? 0.022 : 0,
    );
    if (n)
      for (let j = 0; j < 3; j++)
        f.block(bronze, [s * (0.024 + 0.009 * j), 2.453, 0.094], [0.004, 2.817, 0.007]);
  }
  f.block(ebony, [0, 3.948, 0.08], [1.996, 0.167, 0.144], 0.008);
  f.block(bronze, [0, 3.87, 0.153], [1.981, 0.023, 0.018], 0.004);
  if (!sconce) return;
  f.block(iron, [0, 2.437, 0.106], [0.274, 0.917, 0.118], 0.022);
  f.lathe(
    lit(0xffae52),
    [0, 2.457, 0.139],
    1,
    [
      [-0.341, 0.072],
      [0.278, 0.113],
      [0.391, 0.119],
    ],
    f.near ? 13 : 6,
  );
  for (let s of sides) {
    f.block(bronze, [0, 2.473 + s * 0.365, 0.175], [0.271, 0.078, 0.191], 0.012);
    f.block(iron, [s * 0.117, 2.47, 0.19], [0.018, 0.723, 0.076], 0.005);
  }
  for (let i = -1; i < 2; i++)
    f.block(bronze, [i * 0.063, 2.47, 0.254], [0.019, 0.704, 0.024], 0.004);
}
function dead(f: Construction) {
  f.block(rub, [0, 1.982, 0.039], [14.358, 3.964, 0.078]);
  f.block(canvas(0x767b7b), [0, 2.24, 0.091], [13.764, 2.912, 0.084], 0.016);
  for (let s of sides)
    for (let i = 0; i < 5; i++) {
      const x = s * (7.188 + i * 0.164);
      f.lathe(
        weave(i % 2 ? 0x62313b : 0x5f2d37),
        [x, 2.09, 0.127],
        1,
        [
          [-2.09, 0.109],
          [0.32, 0.091],
          [2.07, 0.107],
        ],
        f.near ? 13 : 7,
      );
    }
}
function booth(f: Construction) {
  f.block(canvas(0x393635), [0, 1.04, 0.079], [1.916, 2.08, 0.158], 0.03);
  f.block(iron, [0, 1.204, 0.172], [1.743, 0.707, 0.083], 0.008);
  f.block(steel(0x202127), [0, 1.204, 0.226], [1.642, 0.614, 0.037], 0.004);
  for (let i = -1; i <= 1; i++) {
    const lens: Paint = i === 0 ? [0x72b7ae, M.tube] : [0x304244, M.glass];
    f.lathe(
      iron,
      [i * 0.476, 1.212, 0.234],
      2,
      [
        [0, 0.148],
        [0.142, 0.176],
        [0.192, 0.171],
      ],
      f.n,
    );
    f.lathe(
      lens,
      [i * 0.476, 1.212, 0.425],
      2,
      [
        [0, 0.149],
        [0.018, 0.134],
      ],
      f.n,
    );
  }
  f.block(ebony, [0, 0.806, 0.211], [1.964, 0.067, 0.328], 0.009);
}
export const softwalls = [
  ornament('acoustic', 2, 4.13, 0.364, 11, (f) => batten(f)),
  ornament('torchere', 2, 4.13, 0.54, 14, (f) => batten(f, true)),
  ornament('sleeping-screen', 16, 4.16, 0.54, 17, dead),
  ornament('projectionist', 1.92, 2.08, 0.92, 12, booth),
];
export function fitTheatres(ctx: Ctx, stock: Stock, lights: Luminaire[]) {
  const { def, isWall } = ctx;
  if (def.id !== 'ch2') return;
  const lv = 2,
    y = STOREY * lv;
  const apply = softwalls.map((row) => surfaceModel(row));
  for (let z = 4; z <= 48; z++)
    for (let x = 167; x < 220; x++) {
      const house = auditorium(def.id, lv, x, z);
      if (!house || isWall(x, z, lv)) continue;
      for (let [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, -1],
        [0, 1],
      ]) {
        if (!isWall(x - dx, z - dz, lv)) continue;
        if (house === 2 && x === 219 && dx === -1 && ((z >= 8 && z <= 25) || z === 27)) continue;
        if (house === 1 && dx === 1 && z >= 37 && z <= 44) continue;
        const yaw = atan2(dx, dz);
        const wx = (x + 0.5 - dx * 0.5) * TILE,
          wz = (z + 0.5 - dz * 0.5) * TILE;
        const lamp = (dx ? z : x) % 5 === 2;
        const c = Math.floor((dx ? z : x) / 4) % 2 ? 0x5f3840 : 0x55343c;
        stock.place(apply[lamp ? 1 : 0], trs(wx, y, wz, 0, yaw, 0), c);
        if (lamp)
          lights.push({
            x: wx + 0.458 * dx,
            y,
            z: wz + 0.458 * dz,
            height: 2.397,
            power: 0.228,
            hue: Source.shop,
            axis: 0,
            pool: false,
          });
      }
    }
  stock.place(apply[2], trs(334, y, 82, 0, PI * 0.5, 0), 0x492931);
  stock.place(apply[3], trs(372.13, y + 1.87, 33, 0, PI * 0.5, 0), 0x3a3738);
  lights.push({
    x: 373.19,
    y,
    z: 33,
    height: 3.08,
    power: 0.353,
    hue: Source.aqua,
    axis: 0,
    pool: false,
  });
}
