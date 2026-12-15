// Civil defence. All stations share a visual language and an amber
// identification lamp. Positions and interactions belong to the level.
import {
  form,
  spec,
  coated,
  glass,
  glow,
  timber,
  Construction,
  type Placement,
  furnish,
} from './surfaces';
import { type Point } from '../realism/forge';
import { Supply, iron, rub, plastic, chalk, paper, sides } from '../realism/supply';
import { oxide, grip, light } from '../realism/workshop';

import { drape } from '../realism/linen';
import { trestle, carton, mug, documentPile, nickel, brushed, pitch } from './joinery';

const { PI } = Math;
const phosphor = light(0xc7ecad);
const amber = light(0xffac46);
const hazard = oxide(0xbc7638);

export function aerial(f: Supply, p: Point, len: number, a: number, scale = 1) {
  const f1 = new Supply(f.near);
  f1.lathe(
    brushed,
    [0, 0, 0],
    1,
    [
      [0, 0.023],
      [0.021, 0.024],
      [0.029, 0.013],
      [0.051, 0.012],
    ],
    f.near ? 16 : 8,
  );
  f1.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [0.04, 0.009],
      [len * 0.6, 0.007],
      [len * 0.601, 0.004],
      [len, 0.003],
    ],
    f.near ? 10 : 6,
  );
  if (f.near)
    for (let j = 0; j < 6; j++)
      f1.lathe(
        pitch,
        [0, 0.05 + j * 0.008, 0],
        1,
        [
          [0, 0.014],
          [0.004, 0.015],
          [0.006, 0.014],
        ],
        12,
      );
  f1.lathe(
    rub,
    [0, len, 0],
    1,
    [
      [-0.013, 0.008],
      [0.031, 0.007],
      [0.036, 0.005],
    ],
    f.near ? 12 : 6,
  );
  f.put(f1.g, p, 0, -0.027, a, scale);
}
function receiver(f: Construction) {
  const face = oxide(0x434945);
  const cabinet = coated();
  // Rubber shock absorbers and corner caps over a field case.
  for (const s of sides)
    for (const k of sides) {
      f.lathe(
        rub,
        [s * 0.296, 0, k * 0.166],
        1,
        [
          [0, 0.034],
          [0.052, 0.033],
        ],
        10,
      );
      f.block(face, [s * 0.354, 0.225, k * 0.183], [0.063, 0.414, 0.071], 0.018);
      for (const y of [0.057, 0.415])
        f.block(grip(0x343632), [s * 0.32, y, k * 0.172], [0.138, 0.063, 0.118], 0.019);
      f.pin(brushed, 0.357 * s, 0.101, 0.218 * k, 0.008);
      f.pin(brushed, 0.357 * s, 0.351, 0.218 * k, 0.008);
    }
  f.block(cabinet, [0, 0.228, 0], [0.744, 0.383, 0.438], 0.027);
  for (const s of sides) {
    f.block(face, [0, 0.229, 0.219 * s], [0.667, 0.337, 0.031], 0.012);
    f.block(pitch, [0, 0.23, 0.235 * s], [0.649, 0.315, 0.013], 0.006);
    const front = s === 1;
    const z = s * 0.247;
    if (!front) {
      f.vents(0, 0.244, -0.245, 0.327, 0.171, 11, face);
      for (let j = 0; j < (f.near ? 18 : 6); j++)
        f.block(brushed, [0, 0.193 + 0.01 * j, -0.249], [0.521, 0.004, 0.008]);
      continue;
    }
    f.block(oxide(0x323938), [0, 0.232, z], [0.629, 0.298, 0.013], 0.004);
    f.block(rub, [-0.165, 0.275, 0.261], [0.272, 0.131, 0.022], 0.007);
    f.block(glass(0x32453a), [-0.165, 0.277, 0.274], [0.253, 0.104, 0.005]);
    f.block(glow(0x94b67c), [-0.165, 0.314, 0.277], [0.224, 0.003, 0.001]);
    f.print(phosphor, '09    128', -0.166, 0.284, 0.2777, 0.036);
    if (!f.near) f.block(phosphor, [-0.162, 0.283, 0.278], [0.148, 0.021, 0.005]);
    f.print(chalk, 'MARINE', -0.21, 0.36, 0.255, 0.016);
    f.print(hazard, 'CB 46', 0.132, 0.359, 0.255, 0.017);
    f.vents(0.145, 0.274, 0.259, 0.285, 0.122, 8, oxide(0x4d554f));
    f.dial(-0.251, 0.146, 0.248, 0.036, 1.75, true);
    f.dial(0.151, 0.147, 0.254, 0.044, 0.921);
    f.dial(0.262, 0.147, 0.25, 0.033, 2.316);
    f.block(rub, [-0.077, 0.141, 0.26], [0.212, 0.077, 0.022], 0.009);
    for (let j = 0; j < 6; j++) {
      const x = -0.155 + 0.031 * j;
      f.block(j === 0 ? hazard : iron, [x, 0.133, 0.277], [0.026, 0.041, 0.019], 0.004);
      f.pin(j < 3 ? amber : rub, x, 0.169, 0.274, 0.004);
    }
    if (f.near) {
      for (let j = 0; j < 19; j++) {
        const x = -0.275 + j * 0.0121;
        f.block(
          j < 11 ? phosphor : glow(0x466757),
          [x, 0.238, 0.279],
          [0.007, j % 5 ? 0.008 : 0.016, 0.0013],
        );
      }
      f.print(chalk, 'VOL', -0.252, 0.093, 0.256, 0.009);
      f.print(chalk, 'CHANNEL', 0.15, 0.084, 0.256, 0.009);
      for (const k of sides)
        for (const j of [0.101, 0.368]) f.pin(brushed, k * 0.301, j, 0.257, 0.005);
    }
  }
  for (const k of sides) {
    // Long rails and grilled access slots at the sides.
    f.cord(
      brushed,
      [
        [k * 0.338, 0.079, 0.212],
        [k * 0.338, 0.082, 0.316],
        [k * 0.338, 0.114, 0.337],
        [k * 0.338, 0.339, 0.337],
        [k * 0.338, 0.364, 0.31],
        [k * 0.338, 0.362, 0.212],
      ],
      0.014,
    );
    f.block(face, [k * 0.374, 0.227, -0.011], [0.021, 0.234, 0.257], 0.008);
    if (f.near) {
      for (let j = 0; j < 9; j++)
        f.block(pitch, [0.385 * k, 0.224, -0.108 + 0.024 * j], [0.003, 0.167, 0.012], 0.001);
      for (const z of [-0.118, 0.091])
        for (const y of [0.124, 0.331]) f.pin(nickel, 0.386 * k, y, z, 0.004, 0);
    }
    f.block(iron, [0.141 * k, 0.428, 0.011], [0.063, 0.024, 0.08], 0.006);
    if (f.near) {
      for (let j = 0; j < 11; j++)
        f.block(pitch, [0.254 * k, 0.421, -0.126 + j * 0.025], [0.102, 0.004, 0.009], 0.0017);
    }
  }
  f.cord(
    rub,
    [
      [-0.137, 0.429, 0],
      [-0.129, 0.474, 0],
      [-0.092, 0.48, 0],
      [0.111, 0.479, 0],
      [0.14, 0.467, 0],
      [0.144, 0.427, 0],
    ],
    0.019,
  );
  aerial(f, [-0.318, 0.419, -0.142], 0.721, 0.179);
  f.block(plastic(0xb05731), [0.087, 0.43, 0.143], [0.108, 0.027, 0.068], 0.006);
  f.print(chalk, 'DISTRESS', 0.083, 0.444, 0.143, 0.012, true);
  f.block(amber, [0.268, 0.366, 0.255], [0.037, 0.013, 0.009], 0.004);
}
/** Handset and self-coiling lead, trailing over the table edge. */
function handset(f: Construction) {
  f.block(iron, [-0.481, 0.267, 0.143], [0.148, 0.056, 0.174], 0.008);
  f.block(iron, [-0.469, 0.287, 0.228], [0.091, 0.097, 0.026], 0.006);
  const switchPlate = new Construction(f.near, {});
  switchPlate.loft(
    grip(0x252927),
    [
      [0, 0.067, 0.037, 0, 0, 0.55],
      [0.019, 0.081, 0.049, 0, 0, 0.55],
      [0.086, 0.072, 0.047, 0, 0, 0.516],
      [0.162, 0.084, 0.056, 0, 0, 0.547],
      [0.194, 0.078, 0.046, 0, 0, 0.637],
      [0.21, 0.061, 0.042, 0, 0, 0.72],
    ],
    f.n,
  );
  for (let i = 0; i < 6; i++)
    switchPlate.block(iron, [0, 0.121 + 0.011 * i, 0.055], [0.114, 0.006, 0.01], 0.002);
  switchPlate.block(hazard, [-0.077, 0.068, 0.004], [0.019, 0.071, 0.034], 0.005);
  switchPlate.print(chalk, 'CALL', 0, 0.059, 0.049, 0.019);
  switchPlate.lathe(
    iron,
    [0, -0.009, 0],
    1,
    [
      [-0.026, 0.019],
      [0.014, 0.021],
    ],
    12,
  );
  f.put(switchPlate.g, [-0.486, 0.152, 0.293], -0.14, -0.16, -0.212);
  f.cord(
    rub,
    [
      [-0.489, 0.133, 0.294],
      [-0.57, 0.073, 0.364],
      [-0.613, 0.031, 0.589],
      [-0.591, -0.102, 0.648],
    ],
    0.009,
  );
  f.coil([-0.591, -0.099, 0.648], [-0.557, -0.474, 0.676], 0.024, 16, rub, 0.0056);
  f.cord(
    rub,
    [
      [-0.556, -0.472, 0.676],
      [-0.499, -0.521, 0.687],
      [-0.424, -0.474, 0.686],
    ],
    0.009,
  );
  f.coil([-0.43, -0.476, 0.683], [-0.374, -0.086, 0.624], 0.023, 15, rub, 0.0057);
  f.cord(
    rub,
    [
      [-0.387, -0.092, 0.624],
      [-0.371, 0.027, 0.582],
      [-0.284, 0.054, 0.46],
      [-0.139, 0.048, 0.358],
      [-0.152, 0.139, 0.269],
    ],
    0.008,
  );
}
function desk(f: Construction) {
  trestle(f, 1.755, 1.163, 0.936, timber(0x87684a), oxide(0x585951));
  // Trough and steel flight cases. Gaffer tape on the cartons.
  const rack = new Supply(f.near);
  rack.case(0.594, 0.388, 0.559, 0x555b51, 0xd0a447, 'RELAY', 'steel');
  f.put(rack.g, [-0.238, 0, -0.096], -0.253);
  carton(f, [0.334, 0, 0.108], 0.114, [0.507, 0.341, 0.551], 0x947957);
  carton(f, [0.316, 0.342, 0.121], -0.312, [0.385, 0.254, 0.376], 0x806843, true);
  for (const s of sides) {
    f.block(iron, [s * 0.157, 0.897, -0.533], [0.211, 0.021, 0.068]);
    f.cord(
      rub,
      [
        [s * 0.184, 1.178, -0.312],
        [s * 0.215, 1.055, -0.64],
        [0.086 + s * 0.107, 0.753, -0.633],
        [s * 0.096, 0.462, -0.553],
        [-0.122, 0.341, -0.298],
      ],
      0.014,
    );
  }
}
function deskItems(f: Construction) {
  const power = new Supply(f.near);
  power.case(0.313, 0.183, 0.473, 0x474d4d, 0xbb9657, 'CELL', 'steel');
  f.put(power.g, [0.587, 0, -0.263], 0.178);
  if (!f.near) return;
  documentPile(f, [0.553, 0, 0.275], 0.422, 0.022);
  mug(f, [0.709, 0, 0.125], 0.47, 0xa1734b, true);
  mug(f, [-0.743, 0, -0.011], -0.746, 0xc6bda3, false);
  const cl = new Supply(true);
  drape(cl, 0x535949, [0.018, 0.014, -0.212], 0.459, 0.369, 0.327, 2.94);
  f.put(cl.g, [0.199, 0, 0], PI);
  f.block(paper(0xd2b471), [-0.163, -0.033, 0.584], [0.285, 0.117, 0.006], 0.002);
  f.print(paper(0x703d2c), 'CH 09', -0.163, -0.028, 0.589, 0.042);
}
export function radio() {
  return spec(
    'field-radio',
    ['radio'],
    {},
    13,
    form('trestle', [0, 0.601, 0], [1.77, 1.202, 1.32], desk),
    form('transceiver', [-0.074, 1.553, -0.044], [0.89, 1.234, 0.739], receiver),
    form('handset', [0, 1.173, 0], [1.63, 0.474, 1.434], handset),
    form('register', [0, 1.093, 0], [1.62, 0.314, 1.21], deskItems),
  );
}

export function dispatch(p: Placement) {
  if (p.p.type === 'radio') {
    furnish(p, radio(), 0x737b67, 0, 0, 0, p.area === 'laundry' ? -0.243 : 0);
    return true;
  }
  return false;
}
