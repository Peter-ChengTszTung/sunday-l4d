// Dreamwell. A pressed shell on a service plinth, with a ribbed acoustical
// canopy and a layered light seal. The bed itself is human scale on both
// footprints. The clinic version gets the full supply and control hardware.

import { spec, form, Construction, furnish, coated, type Placement } from './surfaces';
import { brushed } from './joinery';
import { M, mixPaint, type Paint, type V } from '../realism/forge';
import { iron, graphite, rub, chalk, plastic, sides } from '../realism/supply';

import { rubber } from '../realism/garments';
import { inkplate } from '../realism/imprint';
import { cushion } from '../realism/linen';

const { sin, cos, PI } = Math;

import { mattress, cover } from './bedding';
import { screen } from './office';
import { dialFace, push, cabinets } from './panel';
import { post } from './wards';
const bone = plastic(0xc3c7bc),
  inner = plastic(0x525d5d),
  dark = plastic(0x252e31),
  seal = plastic(0x6e8081);
const blue = [0x7df5d1, M.lit] as const;
type Curve = [z: number, w: number, r: number];
function canopy(f: Construction, on: boolean) {
  // Sections run from the back towards the opening. The inside surface is
  // traced back in reverse around the light seal for a continuous rim.
  const arch = (c: Paint, sections: Curve[], closed = false) => {
    const arc = (u: number, j: number): V => {
      const a = (u - 0.5) * PI;
      const [z, w, h] = sections[j];
      return [-w * sin(a), 0.406 + h * cos(a), z];
    };
    f.surface(c, f.near ? 36 : 14, sections.length - 1, (u, v, i, j) => arc(u, j));
    if (closed)
      f.face(
        c,
        Array.from({ length: 29 }, (_, i) => arc(i / 28, 0)),
        [0, 0, -1],
      );
  };
  arch(
    bone,
    [
      [-1.679, 0.498, 0.208],
      [-1.633, 0.592, 0.289],
      [-1.546, 0.687, 0.397],
      [-1.421, 0.716, 0.437],
      [-1.361, 0.716, 0.438],
    ],
    true,
  );
  arch(inner, [
    [-1.364, 0.716, 0.435],
    [-1.073, 0.716, 0.435],
  ]);
  arch(bone, [
    [-1.341, 0.722, 0.439],
    [-1.277, 0.722, 0.439],
    [-1.244, 0.709, 0.421],
  ]);
  arch(bone, [
    [-1.216, 0.708, 0.418],
    [-1.192, 0.721, 0.435],
    [-1.108, 0.721, 0.435],
  ]);
  arch(bone, [
    [-1.088, 0.72, 0.437],
    [-0.941, 0.72, 0.437],
    [-0.898, 0.708, 0.424],
    [-0.888, 0.681, 0.411],
  ]);
  arch(brushed, [
    [-0.888, 0.684, 0.409],
    [-0.851, 0.684, 0.409],
  ]);
  arch(on ? blue : seal, [
    [-0.851, 0.683, 0.41],
    [-0.819, 0.683, 0.41],
    [-0.809, 0.661, 0.397],
  ]);
  arch(dark, [
    [-0.809, 0.662, 0.397],
    [-0.804, 0.625, 0.359],
    [-0.826, 0.611, 0.354],
    [-1.41, 0.611, 0.354],
  ]);
  const shell: V[] = [];
  for (let j = 0; j <= 24; j++) {
    const a = (j / 24 - 0.5) * PI;
    shell.push([0.618 * sin(a), 0.406 + 0.365 * cos(a), -1.391]);
  }
  f.face(dark, shell, [0, 0, 1]);
  if (!f.near) return;
  for (let j = 0; j < 4; j++) {
    const z = -0.935 - j * 0.096;
    arch(seal, [
      [z, 0.614, 0.353],
      [z - 0.013, 0.597, 0.337],
      [z - 0.032, 0.597, 0.337],
      [z - 0.048, 0.614, 0.353],
    ]);
  }
  for (const s of sides) {
    const path: V[] = [];
    for (let i = 0; i < 18; i++) {
      const a = 0.225 + i * 0.037;
      path.push([s * 0.72 * sin(a), 0.406 + 0.437 * cos(a), -1.016]);
    }
    f.tube(inner, path, 0.008, 6);
    f.block(seal, [0.719 * s, 0.487, -1.11], [0.027, 0.194, 0.429], 0.012);
    f.block(bone, [0.736 * s, 0.487, -1.11], [0.016, 0.158, 0.387], 0.008);
    f.block(on ? blue : dark, [0.746 * s, 0.482, -1.11], [0.004, 0.019, 0.268], 0.002);
    for (const t of sides) f.pin(brushed, 0.744 * s, 0.486, -1.11 + t * 0.162, 0.012, 0);
  }
}

function lower(f: Construction, on: boolean) {
  const n = f.near ? 60 : 20;
  f.loft(
    rub,
    [
      [0, 0.586, 1.572, 0, 0, 0.39],
      [0.104, 0.62, 1.614, 0, 0, 0.354],
      [0.126, 0.614, 1.616, 0, 0, 0.354],
    ],
    n,
  );
  f.loft(
    bone,
    [
      [0.084, 0.631, 1.617, 0, 0, 0.393],
      [0.124, 0.706, 1.672, 0, 0, 0.344],
      [0.248, 0.726, 1.717, 0, 0, 0.344],
      [0.381, 0.721, 1.699, 0, 0, 0.317],
      [0.415, 0.69, 1.658, 0, 0, 0.317],
    ],
    n,
  );
  f.loft(
    coated(0.868),
    [
      [0.183, 0.719, 1.701, 0, 0, 0.334],
      [0.231, 0.736, 1.727, 0, 0, 0.334],
      [0.268, 0.734, 1.726, 0, 0, 0.334],
    ],
    n,
  );
  f.loft(
    inner,
    [
      [0.389, 0.659, 1.556, 0, 0.008, 0.351],
      [0.423, 0.664, 1.561, 0, 0.008, 0.351],
      [0.437, 0.637, 1.535, 0, 0.008, 0.351],
    ],
    n,
  );
  for (const s of sides) {
    const x = s * 0.669;
    f.block(bone, [x, 0.434, -0.117], [0.122, 0.145, 2.072], 0.049);
    f.block(seal, [s * 0.729, 0.432, 0.058], [0.013, 0.075, 1.38], 0.006);
    f.block(on ? blue : dark, [s * 0.738, 0.432, 0.058], [0.006, 0.015, 1.274]);
    for (const l of [-0.58, 0.36])
      f.tube(
        brushed,
        [
          [x, 0.47, l],
          [x, 0.571, l],
          [x, 0.593, l + 0.037],
          [x, 0.593, l + 0.412],
          [x, 0.571, l + 0.448],
          [x, 0.47, l + 0.448],
        ],
        0.014,
        f.near ? 10 : 6,
      );
    const vent = new Construction(f.near, {});
    vent.vents(0, 0, 0, 0.429, 0.081, 5, seal);
    f.put(vent.g, [s * 0.724, 0.321, -0.202], s * PI * 0.5);
  }
  f.block(inner, [0, 0.221, 1.702], [0.59, 0.158, 0.047], 0.019);
  f.print(chalk, 'DREAMWELL', 0, 0.229, 1.727, 0.048);
  f.block(on ? blue : dark, [0, 0.182, 1.728], [0.478, 0.009, 0.006]);
  f.block(bone, [0, 0.372, 1.391], [0.926, 0.212, 0.373], 0.056);
  f.block(rub, [0, 0.471, 1.406], [0.639, 0.062, 0.211], 0.021);
  for (let i = 0; i < 4; i++)
    push(f, [-0.2 + 0.123 * i, 0.501, 1.407], i === 2 && on ? blue : inner, 0.033, 1);
  if (f.near) f.serial(0.216, 0.346, 1.581);
}
function liner(f: Construction, phase: number) {
  mattress(f, [0, 0.429, -0.041], 1.107, 2.604, 0.083, 0xb4b9ac, 0x636f6b);
  cushion(f, 0xd4d1c4, [0.039, 0.565, -0.934], [0.813, 0.193, 0.602], 0.11, 0, 0.72, +f.near);
  cover(f, [0, 0.51, 0.321], 1.082, 1.72, 0.113, phase, false);
}

export function capsule(wide: boolean, on: boolean) {
  const w = wide ? 3.739 : 1.799,
    d = wide ? 5.646 : 3.697;
  return spec(
    'pod-' + (wide ? 'clinic-' : 'show-') + (on ? 'on' : 'off'),
    ['bed'],
    {},
    8,
    form('installation', [0, 1, 0], [w, 2, d], (f) => kit(f, wide, on)),
    form('base', [0, 0.324, 0], [1.493, 0.648, 3.478], (f) => lower(f, on)),
    form('shell', [0, 0.425, 0], [1.512, 0.85, 3.446], (f) => canopy(f, on)),
    form('linen', [0, 0.381, 0], [1.344, 0.762, 2.824], (f) => liner(f, on ? 1.674 : 4.174)),
  );
}

function kit(f: Construction, wide: boolean, on: boolean) {
  const x = wide ? 0.902 : 0.612;
  const z = wide ? -1.772 : -1.477;
  const pole = new Construction(f.near, {});
  post(pole, 1.568);
  f.block(graphite, [-x, 0.218, z], [0.129, 0.422, 0.113], 0.017);
  f.put(pole.g, [-x, 0.405, z]);
  const monitor = new Construction(f.near, {});
  screen(monitor, on ? inkplate.pulse : -1, 0.464, 0.263, true);
  const dx = 0.177;
  f.tube(
    iron,
    [
      [-x, 1.314, z],
      [-x + 0.088, 1.314, z + 0.041],
      [-x + dx, 1.314, z + 0.132],
    ],
    0.021,
    9,
  );
  f.put(monitor.g, [-x + dx, 1.322, z + 0.167], 0.433, -0.179);
  if (f.near) {
    f.cord(
      rub,
      [
        [-x + 0.113, 1.287, z + 0.137],
        [-x - 0.021, 1.227, z],
        [-x - 0.027, 0.849, z + 0.051],
        [-x + 0.033, 0.721, z + 0.037],
        [-x, 0.404, z],
      ],
      0.009,
    );
    for (let j = 0; j < 3; j++)
      f.lathe(
        brushed,
        [-x, 1.237 - 0.12 * j, z],
        1,
        [
          [-0.016, 0.037],
          [0.016, 0.037],
        ],
        10,
      );
  }
  if (!wide) return;
  // Patterned isolation mat, skids beneath the compressor and a flexible umbilical.
  f.block(rub, [0, 0.009, 0], [3.732, 0.018, 5.602], 0.007);
  f.block(rubber(0x344444), [0, 0.021, 0], [3.68, 0.009, 5.551], 0.004);
  for (const s of sides) {
    f.block(seal, [1.727 * s, 0.027, 0], [0.036, 0.004, 5.32]);
    f.block(seal, [0, 0.027, 2.634 * s], [3.412, 0.004, 0.039]);
    for (const t of sides) {
      const rack = new Construction(f.near, {});
      rack.vents(0, 0, 0, 0.47, 0.118, 9, brushed);
      f.put(rack.g, [1.577 * s, 0.032, t * 2.319], PI / 2, -PI / 2);
    }
  }
  const cart = new Construction(f.near, {});
  cabinets(cart, 0.714, 0.621, 0.657, false);
  cart.block(bone, [0, 0.662, 0], [0.751, 0.088, 0.631], 0.031);
  cart.block(dark, [0, 0.684, 0.031], [0.648, 0.092, 0.42], 0.023);
  for (let i = 0; i < 4; i++)
    push(cart, [0.183, 0.731, -0.11 + i * 0.094], i === 0 && on ? blue : inner, 0.033, 1);
  const panel = new Construction(f.near, {});
  for (const s of sides) dialFace(panel, [s * 0.094, 0, 0], 0.082, s * 1.117);
  cart.put(panel.g, [-0.093, 0.731, 0.03], 0, -PI / 2);
  f.put(cart.g, [1.213, 0.028, -1.609], -0.222);
  for (let i = 0; i < 3; i++) {
    const t = i * 0.114;
    f.cord(
      i ? rub : brushed,
      [
        [1.133 + t, 0.22, -1.861],
        [1.109 + t, 0.201, -2.194],
        [0.737 + t, 0.106, -2.286],
        [0.091 + t, 0.057, -2.28 + t * 0.5],
        [-0.39 + t, 0.058, -2.04],
        [-0.345 + t, 0.147, -1.61],
      ],
      i ? 0.019 : 0.028,
    );
  }
  for (const s of sides) f.block(iron, [s * 0.621, 0.046, 0], [0.071, 0.038, 3.91], 0.008);
  f.block(seal, [0, 0.112, 2.129], [1.817, 0.162, 0.573], 0.023);
  f.block(rubber(0x323435), [0, 0.204, 2.122], [1.837, 0.05, 0.601], 0.019);
  for (let j = 0; j < 4; j++) f.block(iron, [0, 0.231, 1.99 + 0.089 * j], [1.723, 0.006, 0.017]);
  for (const s of sides) f.block(brushed, [s * 0.818, 0.172, 1.821], [0.108, 0.247, 0.341], 0.011);
  if (f.near) {
    for (let i = 0; i < 2; i++) {
      const k = i * 0.081;
      f.cord(
        seal,
        [
          [-0.73, 0.312, 0.37 + k],
          [-0.878, 0.26, 0.511 + k],
          [-0.951, 0.078, 0.641 + k],
          [-1.087, 0.046, 0.089 + k],
          [-1.091, 0.048, -0.722 + k],
          [-0.923, 0.137, -1.094 + k],
          [-0.699, 0.236, -1.055 + k],
        ],
        0.016,
      );
    }
  }
}
export function pods(a: Placement) {
  const { p, wid, seed } = a;
  if (p.look !== 'pod') return false;
  const yaw = p.rot ?? (p.w > p.d ? PI / 2 : 0);
  const c = mixPaint(0x496570, p.color ?? 0xbcaabf, 0.327);
  furnish({ ...a, yaw }, capsule(wid > 2, seed > 0.267), c);
  return true;
}
