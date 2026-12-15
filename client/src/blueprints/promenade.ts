// The rotating assembly and its fixed support share the hanger datum.
// The server track is the rider's reference point, below the suspension.
import { cabin } from '../wheel-clock';
import { sides, Supply, graphite, iron, rub, brass } from '../realism/supply';
import { M, tau, type V, type Paint } from '../realism/forge';
import { letter } from '../realism/lettering';
import { Construction, ornament, furnish, type Placement, glow } from './surfaces';
import { industrial, blackIron, ash, railYellow, scaleRust } from './bogie';
const { cos, sin, PI } = Math;
const pine = industrial(0x276359),
  mint = industrial(0x609383),
  cream = industrial(0xdbd3b9);
const seat: Paint = [0x45392e, M.hide],
  light = glow(0xffcb7d),
  inset: Paint = [0x5d6261, M.steel];
export const suspension = cabin.suspension,
  halfAxle = 1.231;
const axleHeight = 10.5 + suspension;

/** Numbered steel tubs with hollow returns. Handrails remain below a
 * seated eye. The open sides afford a complete view in a moving car. */
export function gondola(index: number) {
  const f = new Supply(true);
  const paint = industrial([0xa94e35, 0x3e7878, 0xc09341, 0x516366][index % 4]);
  const wall = (y: number, r: number): [number, number, number, number, number, number] => [
    y,
    0.927 * r,
    0.812 * r,
    0,
    0,
    0.61,
  ];
  f.loft(graphite, [wall(-0.447, 0.729), wall(-0.378, 0.853), wall(-0.328, 0.885)], 28);
  f.loft(
    paint,
    [
      wall(-0.365, 0.865),
      wall(-0.282, 0.932),
      wall(0.286, 1.004),
      wall(0.384, 0.998),
      wall(0.397, 0.962),
      wall(0.37, 0.946),
      wall(-0.271, 0.866),
      wall(-0.313, 0.792),
    ],
    32,
    false,
  );
  f.loft(cream, [wall(0.111, 0.982), wall(0.194, 0.997)], 32, false);
  f.loft(railYellow, [wall(-0.239, 0.948), wall(-0.211, 0.949)], 32, false);
  f.loft(
    ash,
    [wall(0.364, 1.022), wall(0.409, 1.018), wall(0.426, 0.954), wall(0.368, 0.941)],
    32,
    false,
  );
  // Canopy and fascia under a real suspension axle.
  f.loft(
    cream,
    [
      wall(cabin.roof, 1.009),
      wall(1.646, 1.077),
      wall(1.707, 1.092),
      wall(1.784, 0.984),
      wall(1.866, 0.697),
      wall(1.881, 0.44),
    ],
    32,
  );
  f.loft(paint, [wall(1.614, 1.084), wall(1.666, 1.1), wall(1.696, 1.091)], 32, false);
  f.loft(ash, [wall(1.583, 0.802), wall(1.634, 0.846)], 24);
  f.loft(cream, [wall(1.576, 0.786), wall(1.602, 0.803)], 24);
  f.block(graphite, [0, 1.551, 0], [0.319, 0.056, 0.166], 0.019);
  f.block(light, [0, 1.529, 0], [0.277, 0.024, 0.121], 0.011);
  f.lathe(
    ash,
    [0, suspension, 0],
    0,
    [
      [-1.393, 0.064],
      [1.393, 0.064],
    ],
    12,
  );
  for (const s of sides) {
    f.block(blackIron, [s * 0.614, 1.853, 0], [0.146, 0.188, 0.278], 0.029);
    f.lathe(
      iron,
      [s * 0.606, suspension, 0],
      0,
      [
        [-0.112, 0.128],
        [0.112, 0.128],
      ],
      14,
    );
    // Panel number and brass badge. One mark at either face.
    f.lathe(
      cream,
      [s * 0.886, 0.026, 0],
      0,
      [
        [-0.043, 0.201],
        [0.043, 0.201],
      ],
      18,
    );
    letter(
      f,
      graphite,
      String(index + 1).padStart(2, '0'),
      [s * 0.931, 0.024, 0],
      [0, 0, -s],
      [0, 1, 0],
      0.135,
    );
    f.block(seat, [s * 0.55, -0.063, 0], [0.4, 0.133, 0.982], 0.039);
    f.block(seat, [s * 0.742, 0.132, 0], [0.086, 0.417, 0.964], 0.039);
    f.block(ash, [s * 0.544, -0.196, 0], [0.354, 0.146, 0.743], 0.021);
    for (const j of sides) {
      const x = s * 0.716,
        z = j * 0.607;
      f.tube(
        ash,
        [
          [0.941 * x, -0.334, 0.911 * z],
          [x, 0.338, z],
          [x, 1.637, z],
        ],
        0.029,
        8,
      );
      f.lathe(
        brass,
        [x, 0, z],
        1,
        [
          [0.343, 0.043],
          [0.489, 0.043],
        ],
        10,
      );
      f.lathe(
        blackIron,
        [x, 0, z],
        1,
        [
          [1.516, 0.042],
          [1.649, 0.042],
        ],
        8,
      );
      f.tube(
        iron,
        [
          [x, 1.361, z],
          [s * 0.835, 1.632, j * 0.384],
        ],
        0.017,
        6,
      );
      f.tube(
        paint,
        [
          [x, 0.416, z],
          [x, 0.661, z],
        ],
        0.019,
        6,
      );
    }
    // Warm tube sits just under the rail inside the tub.
    f.tube(
      ash,
      [
        [-0.74, cabin.handrail, s * 0.61],
        [-0.486, 0.661, s * 0.731],
        [0.485, 0.661, s * 0.731],
        [0.74, cabin.handrail, s * 0.61],
      ],
      0.031,
      8,
    );
    f.tube(
      seat,
      [
        [-0.289, 0.662, s * 0.731],
        [0.283, 0.662, s * 0.731],
      ],
      0.037,
      9,
    );
    f.tube(
      cream,
      [
        [0.719, 0.664, s * 0.641],
        [0.877, 0.665, s * 0.32],
        [0.877, 0.664, -s * 0.008],
      ],
      0.029,
      7,
    );
    f.tube(
      cream,
      [
        [-0.719, 0.664, s * 0.641],
        [-0.877, 0.665, s * 0.32],
        [-0.877, 0.664, -s * 0.008],
      ],
      0.029,
      7,
    );
    for (let j = -1; j <= 1; j++) {
      f.tube(
        iron,
        [
          [j * 0.274, 0.392, s * 0.718],
          [j * 0.274, 0.631, s * 0.73],
        ],
        0.012,
        5,
      );
    }
  }
  f.block(inset, [0, -0.321, 0], [1.184, 0.043, 1.062], 0.02);
  for (let j = -3; j <= 3; j++) f.block(ash, [0, -0.297, j * 0.122], [0.717, 0.019, 0.021]);
  return f.orient().g;
}

/** Two latticed rims. The primary spokes meet at the hanger bearings.
 * Lateral cables tie the hoops just inside the swept passenger volume. */
export function rim(radius: number) {
  const f = new Supply(true),
    gap = tau / 12,
    ring = radius - 2.941;
  const p = (x: number, a: number, r: number): V => [x, -cos(a) * r, -sin(a) * r];
  f.lathe(
    blackIron,
    [0, 0, 0],
    0,
    [
      [-2.11, 0.421],
      [2.11, 0.421],
    ],
    28,
  );
  for (const s of sides) {
    const x = s * halfAxle;
    f.lathe(
      pine,
      [x, 0, 0],
      0,
      [
        [-0.22, 0.886],
        [-0.12, 1.018],
        [0.12, 1.018],
        [0.22, 0.886],
      ],
      36,
    );
    f.lathe(
      cream,
      [x, 0, 0],
      0,
      [
        [-0.24, 0.741],
        [0.24, 0.741],
      ],
      32,
    );
    for (let k = 0; k < 12; k++) {
      const a = k * gap,
        b = a + gap,
        mid = (a + b) / 2;
      const rod = (c: Paint, ra: number, aa: number, rb: number, ab: number, d: number, n = 6) =>
        f.tube(c, [p(x, aa, ra), p(x, ab, rb)], d, n);
      rod(mint, 0.871, a, radius, a, 0.111, 8);
      rod(cream, 0.91, a + 0.161, radius - 0.4, a, 0.047);
      rod(cream, 0.91, a - 0.161, radius - 0.4, a, 0.047);
      rod(ash, ring, a, ring, b, 0.076);
      rod(cream, ring, mid, radius, a, 0.044);
      rod(cream, ring, mid, radius, b, 0.044);
      for (const angle of [a, mid]) {
        rod(pine, radius, angle, radius, angle + gap * 0.5, 0.147, 9);
        rod(mint, radius - 0.479, angle, radius - 0.479, angle + gap * 0.5, 0.072);
        rod(brass, radius - 0.48, angle, radius, angle + gap * 0.5, 0.034);
        rod(ash, radius, angle, radius - 0.48, angle + gap * 0.5, 0.034);
        for (let j = 0; j < 5; j++) {
          const theta = angle + (gap * 0.5 * j) / 5;
          const y = radius * (0.994 + 0.007 * cos(24 * theta));
          f.lathe(
            j % 2 ? light : glow(0xf37c3f),
            p(x + s * 0.145, theta, y),
            0,
            [
              [-0.048, 0.062],
              [0.048, 0.062],
            ],
            7,
          );
        }
      }
      f.lathe(
        industrial(0x86372e),
        p(x, a, radius),
        0,
        [
          [-0.166, 0.21],
          [0.166, 0.21],
        ],
        12,
      );
      f.lathe(
        railYellow,
        p(x + s * 0.175, a, radius),
        0,
        [
          [-0.041, 0.108],
          [0.041, 0.108],
        ],
        10,
      );
      f.tube(ash, [p(x, a, ring), p(0, a, ring)], 0.055, 7);
      f.tube(iron, [p(x, a, ring), p(-x, b, ring)], 0.029, 5);
    }
  }
  return f.orient().g;
}

function tower(f: Construction) {
  const near = f.near,
    H = axleHeight,
    n = near ? 16 : 7,
    base: Paint = [0x8d887c, M.stone];
  // Slightly raised service apron and the boarding stair.
  f.block(base, [0, 0.211, 0], [7.338, 0.422, 11.468], 0.094);
  f.block(blackIron, [0, 0.517, 0], [6.176, 0.232, 10.83], 0.043);
  for (let j = 0; j < 8; j++) {
    const x = 3.641 - 0.216 * j,
      h = 0.505 + j * 0.156;
    f.block(ash, [x, (h + 0.38) * 0.5, 0], [0.229, h - 0.38, 2.059], 0.013);
    f.block(railYellow, [x + 0.076, h, 0.0], [0.078, 0.019, 2.067]);
  }
  for (const s of sides) {
    const x = s * 2.352;
    const apex: V = [s * 1.881, H, 0];
    // Keep a path into the car from the steps.
    f.block(ash, [s * 1.83, 1.497, 0], [0.684, 0.123, 6.813], 0.034);
    f.block(cream, [s * 1.554, 1.562, 0], [0.078, 0.015, 6.754]);
    for (const j of sides) {
      const foot: V = [s * 2.65, 0.621, j * 4.782];
      const at = (v: number): V => [
        foot[0] * (1 - v) + apex[0] * v,
        0.71 + (H - 0.71) * v,
        foot[2] * (1 - v),
      ];
      f.block(base, [foot[0], 0.783, foot[2]], [1.324, 0.744, 1.379], 0.032);
      f.block(blackIron, [foot[0], 1.191, foot[2]], [1.138, 0.132, 1.251], 0.032);
      f.tube(pine, [at(0.038), at(0.113), at(0.859), at(1)], [0.431, 0.353, 0.263, 0.342], n);
      for (const k of [0.071, 0.31, 0.588, 0.859]) {
        const width = 0.416 - 0.137 * k;
        f.tube(cream, [at(k), at(k + 0.012)], width, n);
        if (near) f.tube(scaleRust, [at(k + 0.011), at(k + 0.021)], width + 0.021, n);
      }
      if (near) {
        for (let k = 0; k < 6; k++) {
          const h = (k * tau) / 6;
          f.lathe(
            iron,
            [foot[0] + cos(h) * 0.531, 1.249, foot[2] + sin(h) * 0.531],
            1,
            [
              [0, 0.063],
              [0.076, 0.063],
            ],
            6,
          );
        }
        for (let k = 0; k < 32; k++) {
          const p = at(0.164 + k * 0.023);
          f.block(iron, [p[0] + s * 0.34, p[1], p[2]], [0.091, 0.041, 0.577]);
        }
        for (const a of sides) {
          const rail = (v: number): V => {
            const p = at(v);
            return [p[0] + s * 0.34, p[1], p[2] + a * 0.271];
          };
          f.tube(ash, [rail(0.149), rail(0.916)], 0.033, 8);
        }
      }
      if (s === 1)
        f.tube(
          railYellow,
          [
            [3.63, 1.271, j * 0.996],
            [2.17, 2.324, j * 0.996],
            [1.551, 2.324, j * 0.996],
          ],
          0.038,
          8,
        );
      for (let i = 0; i <= 8; i += 2)
        if (s === 1)
          f.tube(
            ash,
            [
              [3.633 - 0.213 * i, 0.463 + 0.147 * i, j * 0.997],
              [3.633 - 0.213 * i, 1.27 + 0.147 * i, j * 0.997],
            ],
            0.023,
            6,
          );
      // Short section of rail alongside the gates.
      for (let i = 0; i <= 3; i++) {
        const z = j * (1.124 + 0.719 * i);
        f.tube(
          ash,
          [
            [s * 1.679, 1.463, z],
            [s * 1.679, 2.445, z],
          ],
          0.033,
          7,
        );
        if (i % 2 === 0) f.block(ash, [s * 1.857, 1, z], [0.154, 0.938, 0.164]);
      }
      for (const y of [1.978, 2.43])
        f.tube(
          cream,
          [
            [s * 1.679, y, j * 1.121],
            [s * 1.679, y, j * 3.283],
          ],
          0.031,
          7,
        );
      f.tube(
        iron,
        [
          [s * 2.263, 4.371, j * 3.286],
          [s * 2.146, 7.661, -j * 1.934],
        ],
        0.062,
        6,
      );
    }
    for (const h of [0.289, 0.572, 0.813]) {
      const z = 4.782 * (1 - h);
      f.tube(
        mint,
        [
          [s * (2.65 - 0.769 * h), 0.71 + (H - 0.71) * h, -z],
          [s * (2.65 - 0.769 * h), 0.71 + (H - 0.71) * h, z],
        ],
        0.087,
        8,
      );
    }
    // Ornamental cast hub, rivet ring and bearing.
    f.lathe(
      blackIron,
      [s * 1.966, H, 0],
      0,
      [
        [-0.32, 0.596],
        [0.32, 0.596],
      ],
      n,
    );
    f.lathe(
      cream,
      [x, H, 0],
      0,
      [
        [-0.16, 1.156],
        [0.16, 1.156],
      ],
      n * 2,
    );
    f.lathe(
      pine,
      [x, H, 0],
      0,
      [
        [-0.185, 1.071],
        [0.185, 1.071],
      ],
      n * 2,
    );
    f.lathe(
      railYellow,
      [x, H, 0],
      0,
      [
        [-0.249, 0.467],
        [0.249, 0.467],
      ],
      n,
    );
    for (let j = 0; j < 10; j++) {
      const a = (tau * j) / 10;
      f.tube(
        cream,
        [
          [x + s * 0.195, H + 0.47 * cos(a), 0.47 * sin(a)],
          [x + s * 0.195, H + 0.904 * cos(a), 0.904 * sin(a)],
        ],
        [0.079, 0.027],
        6,
      );
      if (near)
        f.lathe(
          light,
          [x + s * 0.209, H + 0.965 * cos(a), 0.965 * sin(a)],
          0,
          [
            [-0.046, 0.064],
            [0.046, 0.064],
          ],
          7,
        );
    }
  }
  // Wheel pit and guarded approach. Low machinery sits below passing tubs.
  for (let i = 0; i < 4; i++)
    f.block(ash, [0, 0.712, 2.782 - i * 1.824], [3.68, 0.119, 0.139], 0.032);
  if (near) {
    for (const s of sides) {
      f.block(pine, [s * 1.318, 0.856, 0], [0.398, 0.598, 4.941], 0.058);
      for (let i = 0; i < 9; i++)
        f.lathe(
          rub,
          [s * 1.28, 1.17, 0.536 * (i - 4)],
          0,
          [
            [-0.125, 0.265],
            [0.125, 0.265],
          ],
          13,
        );
    }
  }
  f.orient();
}
export const towers = ornament('skyride', 8, 13.598, 12, 32, tower);
export function midway(p: Placement) {
  if (p.p.look !== 'ferris') return false;
  furnish({ ...p, yaw: -PI * 0.5 }, towers, 0x357366);
  return true;
}
