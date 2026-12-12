import type { AxleSink } from '../realism/axles';
import { hash2 } from '../../../shared/level';
import { spec, form, Construction, furnish, glass, timber, type Placement } from './surfaces';
import { nickel, pitch } from './joinery';
import { mixPaint, clamp, type Point, type Paint } from '../realism/forge';
import { Supply, iron, brass, chalk, sides } from '../realism/supply';

import { imprint, inkplate } from '../realism/imprint';

const { sin, cos, round, min, max, PI } = Math;

import { beam } from './cargo';
import { staple } from './hillline';
import {
  ash,
  blackIron,
  scaleRust,
  railBase,
  industrial,
  livery,
  railYellow,
  rollingFrame,
} from './bogie';
import { corrugation, number } from './shipping';
import { chevrons } from '../realism/closures';
import { tau } from '../realism/forge';

/** Freight has a fixed gameplay ceiling. Compress the body above the
 * sill and leave the running gear to track scale. Local Z runs lengthwise. */
const shell = 0.871,
  top = 2.36,
  tan = industrial(0xac894b),
  dirty = industrial(0xc8c4b4);

export function brakeWheel(f: Supply, p: Point, r: number, c: Paint = scaleRust) {
  const [x, y, z] = p;
  f.lathe(
    ash,
    [x, y, z - 0.072],
    2,
    [
      [-0.05, r * 0.224],
      [0.116, r * 0.217],
    ],
    f.near ? 14 : 6,
  );
  const q = f.near ? 18 : 9;
  f.lathe(
    c,
    p,
    2,
    [
      [-0.018, r - 0.017],
      [-0.013, r + 0.009],
      [0.008, r + 0.011],
      [0.013, r - 0.012],
    ],
    q,
    false,
    true,
  );
  for (let j = 0; j < 5; j++) {
    const a = (tau * j) / 5;
    beam(f, c, p, [x + cos(a) * r * 0.981, y + sin(a) * r * 0.981, z], r * 0.104, 0.024, 0.003);
  }
  f.pin(iron, x, y, z + 0.045, 0.029);
}
export function access(
  f: Supply,
  x: number,
  y: number,
  z: number,
  w = 0.413,
  h = 1.913,
  c: Paint = iron,
) {
  for (let s of sides) {
    f.block(c, [x + s * w * 0.5, y + h * 0.5, z], [0.046, h, 0.041], f.near ? 0.008 : 0);
    if (f.near)
      for (let j of [0.083, 0.61, 0.917])
        f.block(ash, [x + s * w * 0.5, y + j * h, z - 0.045], [0.05, 0.063, 0.117], 0.007);
  }
  const k = max(2, round(h / 0.294));
  for (let i = 0; i < k; i++) {
    const a = y + ((i + 0.5) * h) / k;
    f.lathe(
      c,
      [x, a, z + 0.012],
      0,
      [
        [-w * 0.5 - 0.018, 0.019],
        [w * 0.5 + 0.018, 0.019],
      ],
      f.near ? 8 : 4,
    );
  }
}
function panel(f: Construction, x: number, span: number, id: number) {
  f.block(livery(0.881), [x, 1.606, -0.006], [span, 1.474, 0.079], f.near ? 0.029 : 0);
  const n = max(1, round(span / 0.782));
  for (let k = 0; k <= n; k++) {
    const a = x + (k / n - 0.5) * (span - 0.071);
    f.block(livery(0.822), [a, 1.627, 0.058], [0.087, 1.451, 0.092], f.near ? 0.017 : 0);
    if (!f.near) continue;
    for (let j = 0; j < 6; j++) f.pin(blackIron, a, 1.023 + j * 0.229, 0.11, 0.014);
  }
  if (!f.near) return;
  if (id === 0) {
    number(f, x, 2.133, 0.131, min(span - 0.114, 1.081));
    f.block(blackIron, [x, 1.801, 0.142], [0.428, 0.204, 0.031], 0.013);
    f.print(chalk, 'MBR', x, 1.802, 0.159, 0.112);
  } else if (span > 1.22) {
    f.block(livery(0.942), [x, 1.784, 0.092], [0.777, 0.563, 0.066], 0.023);
    imprint(f, inkplate.freight, [x - 0.014, 1.802, 0.13], 0.526, 0.423);
  }
}
function slide(f: Construction, w: number, open: boolean) {
  const x = open ? w * 0.344 : 0;
  f.block(pitch, [0, 1.591, -0.186], [w, 1.354, 0.124]);
  for (let s of sides) {
    f.block(blackIron, [s * (w * 0.5 - 0.035), 1.61, -0.036], [0.068, 1.38, 0.211]);
    f.block(ash, [0, 1.61 + 0.677 * s, -0.068], [w, 0.078, 0.281]);
  }
  if (open && f.near) {
    for (let j = 0; j < 3; j++) {
      const u = (j * 0.326 - 0.334) * w * 0.273;
      f.block(
        timber(j !== 0 ? 0x5d4832 : 0x513d28),
        [u - 0.323 * w, 1.183, -0.068],
        [w * 0.086, 0.436, 0.15],
        0.011,
      );
    }
  }
  f.block(livery(0.627), [x, 1.606, 0.102], [w - 0.026, 1.349, 0.079], 0.036);
  const folded = new Supply(f.near);
  corrugation(folded, w - 0.109, 1.176, 0.141, 1.6, livery(), false, 0.229, 0.034);
  f.put(folded.g, [x, 0, 0]);
  for (let s of sides) {
    const y = 1.601 + s * 0.661;
    f.block(livery(0.842), [x, y, 0.166], [w, 0.076, 0.076], 0.014);
    f.block(ash, [w * 0.181, y + 0.037 * s, 0.188], [w * 1.472, 0.038, 0.083], 0.012);
    const a = x + s * (w * 0.5 - 0.052);
    f.block(blackIron, [a, 1.608, 0.142], [0.083, 1.314, 0.084]);
    f.block(livery(0.764), [a, 1.623, 0.167], [0.061, 1.307, 0.046]);
    f.block(ash, [x + s * w * 0.278, 2.279, 0.191], [0.171, 0.096, 0.088], 0.015);
    if (!f.near) continue;
    for (let j = 0; j < 7; j++) f.pin(iron, a, 1.083 + j * 0.17, 0.196, 0.013);
    staple(f, [a, 1.342, 0.174], [a, 1.643, 0.174], [0, 0, 0.106], nickel, 0.021);
    f.pin(iron, a, 1.492, 0.209, 0.04);
    f.block(tan, [x + s * 0.171, 0.936, 0.205], [0.231, 0.061, 0.022]);
  }
  if (f.near) {
    f.block(ash, [x, 1.683, 0.173], [0.503, 0.366, 0.044], 0.017);
    imprint(f, inkplate.fragile, [x, 1.689, 0.197], 0.362, 0.311);
  }
}

export function boxWagon(f: Construction, len: number, open: boolean, take?: AxleSink) {
  const a = 1.567,
    b = len * 0.5 - 0.426,
    d = b * 2,
    ah = 1.627;
  rollingFrame(f, len, a * 2, false, take);
  const track = top + 0.024;
  f.block(blackIron, [0, 1.562, 0], [a * 2 - 0.37, 1.459, d - 0.079], 0.055);
  f.block(livery(0.754), [0, 2.334, 0], [a * 2 + 0.136, 0.079, d + 0.129], f.near ? 0.028 : 0);
  const door = min(2.272, len * 0.237);
  for (let s of sides) {
    const g = new Construction(f.near, {});
    const span = (d - door) * 0.5;
    for (let k of sides) panel(g, k * (door + span) * 0.5, span, k === -1 ? 0 : 1);
    slide(g, door, open);
    g.block(blackIron, [0, 0.865, 0.018], [d + 0.085, 0.102, 0.151], 0.026);
    for (let j of sides) {
      g.block(
        livery(0.914),
        [j * (b - 0.048), ah, 0.059],
        [0.157, 1.445, 0.139],
        f.near ? 0.023 : 0,
      );
      g.block(railYellow, [j * (b - 0.312), 0.861, 0.099], [0.318, 0.054, 0.016]);
      if (f.near) {
        g.block(tan, [j * b * 0.511, 0.857, 0.098], [0.175, 0.049, 0.014]);
        staple(
          g,
          [j * (b - 0.267), 0.617, 0.044],
          [j * (b - 0.731), 0.617, 0.044],
          [0, 0.071, 0.111],
          iron,
          0.026,
        );
        for (let r of [0.267, 0.731])
          g.block(ash, [j * (b - r), 0.741, 0.061], [0.041, 0.301, 0.072]);
      }
    }
    f.put(g.g, [s * a, 0, 0], s * PI * 0.5);
    const h = new Supply(f.near);
    h.block(livery(0.813), [0, ah, 0], [a * 2, 1.424, 0.147], 0.055);
    for (let k = 0; k < 6; k++)
      h.block(
        livery(0.77),
        [0, 1.016 + k * 0.224, 0.084],
        [2 * a - 0.218, 0.113, 0.083],
        f.near ? 0.025 : 0,
      );
    for (let k of sides) h.block(ash, [k * (a - 0.325), 1.581, 0.138], [0.072, 1.403, 0.062]);
    if (s === 1) {
      access(h, -a + 0.448, 0.483, 0.217, 0.462, 1.941);
      brakeWheel(h, [a - 0.691, 1.786, 0.224], 0.207);
      if (f.near) {
        h.block(blackIron, [a - 0.691, 1.741, 0.151], [0.229, 0.611, 0.145], 0.02);
        h.tube(
          iron,
          [
            [a - 0.691, 1.347, 0.179],
            [a - 0.691, 0.832, 0.179],
          ],
          0.022,
          7,
        );
        h.lathe(
          brass,
          [a - 0.691, 1.39, 0.177],
          1,
          [
            [0, 0.051],
            [0.144, 0.051],
          ],
          12,
        );
      }
      number(h, 0, 2.106, 0.137, 0.659);
    } else {
      if (f.near) chevrons(h, 0, 1.039, 0.152, 2.193, 0.149, 0.131, railYellow);
      for (let k of sides)
        h.lathe(
          glass(0x8c3932),
          [k * 1.076, 1.975, 0.144],
          2,
          [
            [0, 0.092],
            [0.076, 0.091],
          ],
          f.n,
        );
    }
    f.put(h.g, [0, 0, s * b], s < 0 ? PI : 0);
  }
  // Running board on braces above the crown seam.
  if (f.near) {
    const count = round(d / 0.51);
    for (let j = 0; j < count; j++)
      f.block(
        livery(0.972),
        [0, track, ((j + 0.5) / count - 0.5) * d],
        [a * 2 + 0.062, 0.034, 0.093],
      );
    for (let i = -1; i <= 1; i++)
      f.block(timber(0x6a5647), [i * 0.172, track + 0.028, 0], [0.16, 0.044, d + 0.237], 0.012);
  } else f.block(timber(0x685747), [0, track + 0.02, 0], [0.554, 0.032, d + 0.146]);
}
export const freightCars = [6, 8, 10, 12].flatMap((len) =>
  [false, true].map((open) =>
    spec(
      'wagon-' + len + (open ? '-open' : ''),
      ['container'],
      {},
      24,
      form('car', [0, 1.235, 0], [3.779, 2.47, len], (f) => boxWagon(f, len, open)),
    ),
  ),
);
export function wagons(a: Placement) {
  const { p, seed, len } = a;
  if (p.type !== 'container' || p.look !== 'boxcar') return false;
  const open = hash2(p.x * 3 + 7, p.z * 5 + 1) < 0.34;
  const color = mixPaint(p.color ?? 0xad4736, 0x423e32, 0.198 + seed * 0.12);
  const angle = (p.w > p.d ? PI * 0.5 : 0) + (seed > 0.5 ? PI : 0);
  const i = clamp(round(len) - 6, 0, 6) + (open ? 1 : 0);
  furnish({ ...a, yaw: angle }, freightCars[i], color, 0, 0, railBase);
  return true;
}
