// The level keeps compact item look names. These pieces distinguish the
// actual objects requested by the mission, including when seen from above.
import { tau, type V } from './forge';
import {
  Supply,
  iron,
  graphite,
  chalk,
  ink,
  brass,
  paper,
  plastic,
  strip,
  rub,
  sides,
} from './supply';
import { oxide, machined } from './workshop';
import { canvas, rubber } from './garments';

const edge = machined(0xb6af99);
const { sin, cos } = Math;

// Boardwalk entrance pass. Brass raised rim, enamel tent, numbered moon
// ticket and a crimped fabric loop, laid on the salvage tin.
export function admission(f: Supply) {
  const n = f.near ? 32 : 12,
    x = -0.033,
    z = -0.007;
  const gold = machined(0xc59744);
  const sea = oxide(0x14616a);
  const rose = oxide(0xbd5545);
  f.lathe(
    brass,
    [x, 0, z],
    1,
    [
      [0, 0.078],
      [0.004, 0.087],
      [0.016, 0.087],
      [0.019, 0.084],
    ],
    n,
  );
  f.lathe(
    gold,
    [x, 0, z],
    1,
    [
      [0.0175, 0.085],
      [0.021, 0.084],
      [0.022, 0.081],
      [0.022, 0.071],
      [0.0175, 0.069],
    ],
    n,
    false,
    true,
  );
  f.lathe(
    sea,
    [x, 0, z],
    1,
    [
      [0.018, 0.071],
      [0.0205, 0.071],
    ],
    n,
  );
  for (const i of sides) f.stamp(gold, x + i * 0.03, 0.0211, z + 0.001, 0.007, 0.042, true);
  f.stamp(rose, x, 0.0213, z - 0.012, 0.073, 0.024, true);
  for (let j = -2; j <= 2; j++) {
    const c = j % 2 ? chalk : rose;
    const xp = x + j * 0.0145;
    if (j % 2) f.stamp(c, xp, 0.022, z - 0.012, 0.014, 0.024, true);
    f.lathe(
      c,
      [xp, 0, z],
      1,
      [
        [0.0206, 0.0072],
        [0.0227, 0.0072],
      ],
      8,
    );
  }
  f.stamp(gold, x, 0.02115, z + 0.023, 0.079, 0.007, true);
  if (f.near) {
    for (let j = 0; j < 24; j++) {
      const a = (tau * j) / 24;
      f.pin(edge, x + 0.077 * cos(a), 0.0221, z + 0.077 * sin(a), 0.0017, 1);
    }
    f.print(chalk, 'STAFF', x, 0.021, z + 0.042, 0.012, true);
    f.print(gold, 'PARK', x, 0.021, z - 0.043, 0.013, true);
  }
  const lace = canvas(0xb44f2c);
  f.cord(
    lace,
    [
      [0.058, 0.014, -0.016],
      [0.087, 0.012, -0.058],
      [0.136, 0.008, -0.065],
      [0.154, 0.008, -0.018],
      [0.137, 0.01, 0.036],
      [0.101, 0.012, 0.016],
      [0.065, 0.013, -0.001],
    ],
    0.005,
  );
  f.block(brass, [0.058, 0.013, -0.007], [0.035, 0.022, 0.034], 0.004);
  f.pin(gold, 0.057, 0.0243, -0.007, 0.006, 1);
  f.block(paper(0xc1a678), [0.119, 0.006, 0.056], [0.066, 0.012, 0.048], 0.005);
  f.stamp(rose, 0.119, 0.0125, 0.07, 0.059, 0.006, true);
  f.print(ink, '046', 0.119, 0.013, 0.05, 0.013, true);
  f.orient();
}

// Tanker 13. The return wheel, a threaded spindle, a packing gland and
// four cast spokes. The red hoop remains clear at the distant level.
export function shutoff(f: Supply) {
  const n = f.near ? 32 : 14,
    body = oxide(0x903126),
    rim = oxide(0xb5422e);
  f.lathe(
    brass,
    [0, 0, 0],
    1,
    [
      [0, 0.05],
      [0.005, 0.056],
      [0.023, 0.056],
      [0.027, 0.043],
      [0.06, 0.043],
      [0.066, 0.038],
    ],
    n,
  );
  f.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [0.039, 0.048],
      [0.044, 0.054],
      [0.065, 0.054],
      [0.069, 0.047],
    ],
    6,
  );
  f.lathe(
    rub,
    [0, 0, 0],
    1,
    [
      [0.068, 0.036],
      [0.076, 0.036],
    ],
    n,
  );
  f.lathe(
    edge,
    [0, 0, 0],
    1,
    [
      [0.071, 0.018],
      [0.154, 0.018],
    ],
    n,
  );
  if (f.near)
    for (let j = 0; j < 5; j++) {
      const y = 0.081 + j * 0.007;
      f.lathe(
        brass,
        [0, y, 0],
        1,
        [
          [0, 0.018],
          [0.002, 0.021],
          [0.005, 0.018],
        ],
        16,
      );
    }
  f.lathe(
    body,
    [0, 0, 0],
    1,
    [
      [0.11, 0.032],
      [0.116, 0.04],
      [0.146, 0.04],
      [0.151, 0.034],
    ],
    n,
  );
  f.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [0.15, 0.023],
      [0.162, 0.023],
      [0.165, 0.019],
    ],
    6,
  );
  f.pin(brass, 0, 0.166, 0, 0.012, 1);
  f.lathe(
    rim,
    [0, 0, 0],
    1,
    [
      [0.127, 0.107],
      [0.129, 0.118],
      [0.137, 0.123],
      [0.147, 0.12],
      [0.153, 0.113],
      [0.152, 0.104],
      [0.145, 0.097],
      [0.134, 0.098],
    ],
    n,
    false,
    true,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4 + 0.4;
    const at = (r: number, y: number): V => [cos(a) * r, y, sin(a) * r];
    f.tube(
      body,
      [at(0.03, 0.13), at(0.064, 0.132), at(0.107, 0.14)],
      [0.016, 0.011, 0.014],
      f.near ? 10 : 6,
    );
    if (f.near) {
      f.pin(brass, 0.108 * cos(a), 0.153, 0.108 * sin(a), 0.004, 1);
      f.pin(iron, 0.047 * cos(a), 0.025, 0.047 * sin(a), 0.004, 1);
    }
  }
  f.block(strip(0xd7a144), [0.148, 0.008, 0.059], [0.044, 0.016, 0.087], 0.004);
  f.cord(
    rubber(0x6b5135),
    [
      [0.033, 0.022, 0.029],
      [0.065, 0.013, 0.057],
      [0.105, 0.011, 0.042],
      [0.141, 0.013, 0.028],
    ],
    0.0034,
  );
  f.print(ink, '13', 0.148, 0.017, 0.063, 0.019, true);
  f.orient();
}

// Battery lid, terminal boots, retention ribs, recessed hinged handle,
// and a charge indicator. The clinic's smaller power packs use a keyed
// socket and vents in place of individual cell caps.
export function power(f: Supply, portable: boolean) {
  const skin = plastic(portable ? 0x445858 : 0x303231),
    lid = plastic(0x252726);
  const bar = strip(portable ? 0x65a690 : 0xd79a36);
  const w = portable ? 0.228 : 0.299,
    h = portable ? 0.163 : 0.192,
    d = portable ? 0.132 : 0.171;
  f.block(lid, [0, 0.01, 0], [w + 0.01, 0.02, d + 0.011], 0.005);
  f.block(skin, [0, h * 0.5, 0], [w, h, d], 0.008);
  f.block(lid, [0, h, 0], [w + 0.005, 0.03, d + 0.005], 0.005);
  for (const s of sides) {
    for (let j = -2; j <= 2; j++) {
      if (!f.near && j !== 0) continue;
      f.block(skin, [(s * w) / 2, h * 0.5, j * d * 0.163], [0.009, h - 0.034, 0.006], 0.002);
    }
    f.block(
      paper(0xcecab0),
      [0, h * 0.56, s * (d / 2 + 0.0009)],
      [w * 0.808, h * 0.526, 0.002],
      0.0007,
    );
    f.stamp(bar, 0, h * 0.718, s * (d / 2 + 0.0026), w * 0.803, h * 0.191);
    f.print(
      ink,
      portable ? 'CELL  04' : '12 V  65 AH',
      0,
      h * 0.51,
      s * (d / 2 + 0.0027),
      0.019,
      false,
      s,
    );
    f.stamp(ink, 0, h * 0.35, s * (d / 2 + 0.0025), w * 0.624, 0.004);
    const x = s * (w / 2 - 0.041),
      z = d * 0.263;
    if (portable) {
      f.block(lid, [x, h + 0.022, z], [0.051, 0.018, 0.034], 0.004);
      for (const b of sides)
        f.block(brass, [x + b * 0.01, h + 0.033, z], [0.012, 0.005, 0.019], 0.001);
    } else {
      const boot = s > 0 ? plastic(0xa13326) : rub;
      f.lathe(
        boot,
        [x, h, z],
        1,
        [
          [0.012, 0.026],
          [0.022, 0.026],
          [0.027, 0.018],
        ],
        f.n,
      );
      f.lathe(
        edge,
        [x, h, z],
        1,
        [
          [0.025, 0.014],
          [0.043, 0.012],
        ],
        f.n,
      );
      f.stamp(chalk, x, h + 0.044, z, 0.014, 0.003, true);
      if (s > 0) f.stamp(chalk, x, h + 0.0442, z, 0.003, 0.014, true);
    }
  }
  const a = w * 0.323;
  f.tube(
    graphite,
    [
      [-a, h + 0.011, 0],
      [-a, h + 0.05, -0.022],
      [-a + 0.013, h + 0.058, -0.024],
      [a - 0.013, h + 0.058, -0.024],
      [a, h + 0.05, -0.022],
      [a, h + 0.011, 0],
    ],
    0.007,
    8,
  );
  f.lathe(
    rub,
    [0, h + 0.058, -0.024],
    0,
    [
      [-0.052, 0.011],
      [0.052, 0.011],
    ],
    f.n,
  );
  for (let j = 0; j < 6; j++) {
    const x = (j - 2.5) * w * 0.13;
    if (portable) f.block(graphite, [x, h + 0.016, -0.043], [0.013, 0.004, 0.028], 0.001);
    else
      f.lathe(
        plastic(0x625640),
        [x, h, -0.047],
        1,
        [
          [0.012, 0.014],
          [0.022, 0.014],
        ],
        f.near ? 12 : 6,
      );
  }
  f.pin(bar, 0, h + 0.016, d * 0.246, 0.014, 1);
  f.orient();
}
