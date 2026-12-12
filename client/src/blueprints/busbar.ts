import { trs } from '../geo';
import { M, type V, type Paint, samplePath } from '../realism/forge';
import { iron, brass, rub, sides } from '../realism/supply';
import { industrial, blackIron } from './bogie';
import { ornament, surfaceModel, type Placement } from './surfaces';

const oxide = industrial(0x765442);
const rail: Paint = [0xd4a044, M.marking];
const lead: Paint = [0x342f27, M.rubber];
const cover = industrial(0x424f4d);
const { sin, cos, PI } = Math;
// Service surround, with counter-sunk access panels and rubber
// expansion joints. The top stays flush with the existing iron base.
export const access = ornament('switch-plinth', 1.996, 0.099, 1.988, 11, (f) => {
  f.block(blackIron, [0, 0.008, 0], [1.456, 0.016, 1.384], 0.006);
  for (const s of sides) {
    for (const t of sides) {
      f.block(cover, [s * 0.356, 0.021, t * 0.335], [0.702, 0.016, 0.659], 0.005);
      f.block(oxide, [s * 0.598, 0.026, t * 0.538], [0.084, 0.047, 0.086], 0.011);
      f.lathe(
        iron,
        [s * 0.598, 0.042, t * 0.538],
        1,
        [
          [0, 0.036],
          [0.023, 0.032],
        ],
        6,
      );
      if (f.near) {
        f.lathe(
          brass,
          [s * 0.598, 0.065, t * 0.538],
          1,
          [
            [0, 0.017],
            [0.016, 0.016],
          ],
          8,
        );
        f.pin(iron, s * 0.679, 0.031, t * 0.617, 0.011, 1);
        f.pin(iron, s * 0.679, 0.031, t * 0.114, 0.011, 1);
      }
    }
    f.block(rub, [s * 0.554, 0.037, 0], [0.056, 0.026, 0.837], 0.008);
    if (f.near) {
      for (let j = 0; j < 8; j++)
        f.block(blackIron, [s * 0.635, 0.029, j * 0.097 - 0.343], [0.091, 0.004, 0.051]);
      for (let j = 0; j < 11; j++)
        f.block(blackIron, [j * 0.089 - 0.444, 0.029, s * 0.59], [0.05, 0.004, 0.082]);
    }
  }
  // Paint on the ground, clipped to the occupied tile. All four
  // corners use one mitre so adjoining pieces cannot fight for depth.
  for (let k = 0; k < 4; k++) {
    const a = (k * PI) / 2,
      point = (x: number, z: number): V => [
        x * cos(a) + z * sin(a),
        0.007,
        z * cos(a) - x * sin(a),
      ];
    for (let i = 0; i < 9; i++) {
      const x = -0.874 + i * 0.193;
      f.face(
        rail,
        [point(x, 0.946), point(x + 0.107, 0.946), point(x + 0.19, 0.807), point(x + 0.08, 0.807)],
        [0, 1, 0],
      );
    }
    f.face(
      rail,
      [point(-0.978, 0.983), point(0.978, 0.983), point(0.956, 0.953), point(-0.956, 0.953)],
      [0, 1, 0],
    );
  }
});
// Curves relative to the switch centres, over flat uninterrupted floor.
// Each ends under the drive, in the wall or at a guarded floor socket.
const runs: [number, number, number, number, number[][]][] = [
  [
    313,
    181,
    10.1,
    8.21,
    [
      [-0.33, -0.29],
      [-0.91, -0.668],
      [-1.517, -1.104],
      [-2.16, -1.846],
      [-2.874, -2.38],
      [-3.737, -2.561],
      [-4.361, -3.183],
      [-5.006, -3.936],
    ],
  ],
  [
    467,
    129,
    6.786,
    16.545,
    [
      [0.386, -0.247],
      [1.103, -0.714],
      [1.716, -1.521],
      [1.31, -2.507],
      [1.11, -3.94],
      [1.748, -4.593],
      [2.443, -5.276],
      [2.471, -6.774],
      [2.83, -7.621],
    ],
  ],
  [
    365,
    37,
    8.088,
    6.84,
    [
      [-0.356, 0.296],
      [-0.93, 0.633],
      [-1.943, 0.744],
      [-2.404, 0.413],
      [-2.48, -0.367],
      [-1.977, -0.641],
      [-1.471, -0.229],
      [-1.561, 0.354],
      [-2.002, 1.442],
      [-3.183, 1.997],
      [-3.421, 2.934],
    ],
  ],
  [
    441,
    69,
    7.379,
    8.588,
    [
      [0.172, -0.3],
      [0.621, -1.288],
      [0.656, -2.492],
      [0.401, -3.146],
      [-0.211, -3.856],
      [-1.278, -3.61],
      [-2.052, -3.213],
      [-3.102, -3.565],
    ],
  ],
];
export const looms = runs.map(([, , w, d, list], i) =>
  ornament('floor-feed-' + i, w, 0.131, d, 21, (f) => {
    const points = samplePath(
      list.map(([a, b], index): V => [
        a,
        index === 0 ? 0.081 : 0.031 + (i === 2 && index === 8 ? 0.067 : 0),
        b,
      ]),
      f.near ? 6 : 2,
    );
    const count = points.length;
    for (const p of points) {
      const r = Math.max(Math.abs(p[0]), Math.abs(p[2]));
      if (r < 0.982) p[1] = Math.max(p[1], 0.031 + 0.04 * Math.min(1, (0.982 - r) / 0.24));
    }
    f.tube(rub, points, 0.031, f.near ? 9 : 5);
    const paired = points.map(([x, y, z], k): V => [
      x + (0.104 * cos((k / count) * 12.3) + 0.131) * Math.min(1, 0.042 + (4 * k) / count),
      y - 0.007,
      z + 0.067 * sin((k / count) * 19),
    ]);
    f.tube(lead, paired, 0.019, f.near ? 8 : 4);
    if (f.near) {
      for (let k = 9; k < count - 2; k += 12) {
        f.tube(oxide, points.slice(k, k + 2), 0.04, 9);
        f.tube(rail, paired.slice(k, k + 2), 0.026, 9);
      }
    }
    // Compress the underside of the insulation and tape against
    // the paving, including the landing after the loose coil.
    for (let j = 1; j < f.g.pos.length; j += 3) f.g.pos[j] = Math.max(0, f.g.pos[j]);
    if (i >= 2) {
      const [dx, dz] = list[list.length - 1];
      f.block(blackIron, [dx, 0.029, dz], [0.563, 0.058, 0.532], 0.027);
      f.block(cover, [dx, 0.063, dz], [0.521, 0.02, 0.474], 0.007);
      f.block(rail, [dx, 0.074, dz], [0.413, 0.003, 0.068]);
      for (const s of sides)
        for (const t of sides) f.pin(brass, dx + 0.207 * s, 0.072, dz + 0.179 * t, 0.016, 1);
    }
  }),
);
export function switchBase(p: Placement) {
  const { x, y, z, stock } = p;
  stock.place(surfaceModel(access), trs(x, y, z));
  if (p.chapter !== 'ch6b') return;
  const j = runs.findIndex(([u, v]) => x === u && z === v);
  if (j >= 0) stock.place(surfaceModel(looms[j]), trs(x, y, z));
}
