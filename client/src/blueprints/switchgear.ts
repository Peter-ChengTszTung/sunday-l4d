import { switchBase } from './busbar';
import { Construction, coated, glass, lit, timber, type Placement } from './surfaces';
import { nickel, brushed, pitch } from './joinery';
import { M, mixPaint, type Paint, type V } from '../realism/forge';
import { ink, iron, brass, rub, sides } from '../realism/supply';

import { inkplate, printed } from '../realism/imprint';

const { sin, cos, PI } = Math;
import { industrial, blackIron, ash, railYellow } from './bogie';

const tau = 2 * PI;
const edge = industrial(0x555959);
import { mechanism, mount } from './articulate';
import { chevrons } from '../realism/closures';
import { retro, creamTape } from './roadworks';
import { operations } from '../realism/imprint';
import { push, dialFace } from './panel';
const signal = retro(0xb03220),
  warning = retro(0xd59a29),
  handle = industrial(0xaf3824),
  ready = lit(0x47a881);

// Status plaques are all on one translated paint sheet. Each face
// samples only its own padded row, including at the edge of the mip.
export function plate(
  f: Construction,
  text: (typeof operations)[number],
  x: number,
  y: number,
  z: number,
  w: number,
  h = w * 0.161,
) {
  const i = operations.indexOf(text);
  f.block(blackIron, [x, y, z - 0.006], [w + 0.023, h + 0.023, 0.023], 0.006);
  const v = (u: number, k: number) =>
    f.vertex(
      [x + w * (u - 0.5), y + h * (0.5 - k), z + 0.007],
      [0, 0, 1],
      printed(inkplate.operation, u, (i + 0.053 + 0.894 * k) / operations.length),
    );
  f.quad(v(0, 1), v(1, 1), v(1, 0), v(0, 0));
}
export function footing(f: Construction, w: number, d: number, h = 0.108, c: Paint = ash) {
  f.block(rub, [0, 0.013, 0], [w - 0.026, 0.026, d - 0.037], 0.009);
  f.block(c, [0, (h + 0.017) * 0.5, 0], [w, h - 0.017, d], 0.026);
  for (let s of sides)
    for (let a of sides) {
      const p: V = [s * (w / 2 - 0.049), h, a * (d / 2 - 0.048)];
      f.lathe(
        nickel,
        p,
        1,
        [
          [-0.014, 0.029],
          [0.007, 0.029],
        ],
        f.near ? 11 : 6,
      );
      f.lathe(
        blackIron,
        p,
        1,
        [
          [0.006, 0.018],
          [0.029, 0.018],
        ],
        6,
      );
    }
}
function jacket(f: Construction, k: number) {
  const antique = k === 5,
    compact = k === 6;
  const w = compact ? 0.306 : k === 2 ? 0.72 : 0.879,
    d = compact ? 0.276 : k === 2 ? 0.544 : 0.617;
  const a = w / 2,
    b = d / 2;
  footing(f, w + 0.227, d + 0.193);
  const h = compact ? 1.054 : 1.118;
  const leg = compact ? 0.142 : w - 0.081;
  f.block(coated(0.787), [0, 0.169, 0], [leg + 0.048, 0.143, d - 0.004], 0.016);
  f.block(coated(), [0, (h + 0.167) * 0.5, 0], [leg, h - 0.167, d - 0.06], compact ? 0.022 : 0.046);
  f.block(blackIron, [0, h - 0.046, 0], [w - 0.061, 0.052, d - 0.041], 0.011);
  if (k === 6) {
    f.block(ash, [0, 0.944, 0], [w, 0.381, d], 0.019);
    chevrons(f, 0, 0.853, b + 0.007, w - 0.016, 0.119, 0.059, warning);
    return;
  }
  for (let s of sides) {
    const p = new Construction(f.near, {});
    p.block(coated(0.839), [0, 0.637, b - 0.021], [w - 0.177, 0.782, 0.048], 0.016);
    p.block(coated(1.074), [0, 0.637, b + 0.007], [w - 0.211, 0.741, 0.027], 0.019);
    p.block(blackIron, [a - 0.175, 0.673, b + 0.021], [0.057, 0.182, 0.023], 0.009);
    p.block(antique ? brass : brushed, [a - 0.175, 0.701, b + 0.043], [0.03, 0.118, 0.031], 0.006);
    for (let j = 0; j < 2; j++) {
      p.lathe(
        ash,
        [-a + 0.11, 0.398 + 0.486 * j, b + 0.026],
        1,
        [
          [-0.061, 0.017],
          [0.061, 0.017],
        ],
        9,
      );
      if (!j) p.pin(nickel, a - 0.176, 0.632, b + 0.036, 0.016);
    }
    if (k === 2) plate(p, 'HANDBRAKE', 0, 0.871, b + 0.027, w - 0.265);
    else if (k === 4) plate(p, 'LOWER BRIDGE', 0, 0.803, b + 0.027, 0.586);
    else if (k === 5) plate(p, 'INTERLOCK', 0, 0.864, b + 0.028, 0.496);
    else plate(p, k === 1 ? 'MAIN SWITCH' : 'DOOR RELEASE', 0, 0.857, b + 0.027, 0.574);
    if (p.near) {
      p.serial(-a + 0.233, 0.623, b + 0.027);
      p.block(iron, [-a + 0.237, 0.537, b + 0.026], [0.13, 0.062, 0.014], 0.007);
      p.print(ink, '221B', -a + 0.237, 0.537, b + 0.034, 0.026);
      for (let i = 0; i < 5; i++) {
        const y = 0.311 + i * 0.039;
        p.block(blackIron, [0, y, b + 0.026], [w - 0.329, 0.023, 0.014], 0.005);
        p.block(coated(0.853), [0, y + 0.013, b + 0.034], [w - 0.316, 0.018, 0.032], 0.007);
      }
    }
    f.put(p.g, [0, 0, 0], s === 1 ? 0 : PI);
  }
  for (const s of sides) {
    const x = (a - 0.027) * s;
    f.lathe(
      brushed,
      [x, 0.486, -b + 0.114],
      1,
      [
        [-0.393, 0.037],
        [0.431, 0.037],
      ],
      f.n,
    );
    for (let y of [0.191, 0.777, 0.896])
      f.lathe(
        ash,
        [x, y, -b + 0.114],
        1,
        [
          [-0.024, 0.047],
          [0.024, 0.047],
        ],
        f.n,
      );
    f.block(ash, [x, 0.928, -b + 0.114], [0.106, 0.108, 0.124], 0.022);
    if (f.near)
      for (let j = 0; j < 6; j++)
        f.pin(iron, (a - 0.038) * s, 0.272 + j * 0.129, b - 0.107, 0.015, 0);
  }
  if (k === 5) {
    for (let y of [0.218, 1.057]) f.block(brass, [0, y, 0], [w + 0.004, 0.029, d + 0.024], 0.009);
  }
}
function handleGrip(f: Construction, side: boolean, antique = false, small = false) {
  const h = small ? 0.377 : side ? 0.612 : 0.49;
  const r = small ? 0.031 : 0.041;
  const col = antique ? brass : handle;
  f.lathe(
    brushed,
    [0, 0, 0],
    1,
    [
      [0, r * 1.074],
      [0.118, r],
      [h - 0.067, r * 0.618],
    ],
    f.n,
  );
  f.lathe(
    col,
    [0, 0, 0],
    1,
    [
      [0.104, r * 1.142],
      [0.137, r * 1.123],
      [h - 0.107, r * 0.954],
      [h - 0.085, r * 0.891],
    ],
    f.n,
  );
  f.lathe(
    blackIron,
    [0, 0, 0],
    0,
    [
      [-0.081, 0.066],
      [-0.051, 0.086],
      [0.052, 0.086],
      [0.081, 0.064],
    ],
    f.n,
  );
  for (let s of sides) f.pin(nickel, 0.086 * s, 0, 0, 0.037, 0);
  if (side) {
    f.lathe(
      brushed,
      [0, h, 0],
      0,
      [
        [-0.204, 0.044],
        [-0.181, 0.048],
        [0.169, 0.048],
        [0.206, 0.041],
      ],
      f.n,
    );
    for (let s of sides) {
      const a = 0.141 * s;
      f.lathe(
        rub,
        [a, h, 0],
        0,
        [
          [-0.123, 0.046],
          [-0.108, 0.058],
          [0.103, 0.058],
          [0.121, 0.049],
        ],
        f.n,
      );
      f.lathe(
        handle,
        [a, h, 0],
        0,
        [
          [-0.058, 0.059],
          [0.05, 0.059],
        ],
        f.n,
      );
      if (f.near)
        for (let j of [-1, 1])
          for (let i = 0; i < 3; i++) {
            const x = a + j * (0.068 + i * 0.016);
            f.lathe(
              blackIron,
              [x, h, 0],
              0,
              [
                [-0.004, 0.061],
                [0.004, 0.061],
              ],
              f.n,
              false,
            );
          }
    }
    f.lathe(
      railYellow,
      [0, h, 0],
      1,
      [
        [-0.194, r * 1.221],
        [0.023, r * 1.229],
      ],
      f.n,
    );
    return;
  }
  const radius = small ? 0.063 : 0.088;
  const top = antique ? industrial(0x6f291c) : signal;
  f.lathe(
    ash,
    [0, h - 0.077, 0],
    1,
    [
      [-0.051, r * 0.918],
      [-0.024, r * 1.521],
      [0.036, r * 1.433],
    ],
    f.n,
  );
  f.oval(top, [0, h, 0], [radius, radius * 1.232, radius], f.near ? 22 : 9, f.near ? 14 : 5);
  f.lathe(
    antique ? brass : rub,
    [0, h - 0.024, 0],
    1,
    [
      [-0.011, radius * 0.988],
      [0, radius + 0.003],
      [0.014, radius * 1.019],
    ],
    f.n,
    false,
  );
  f.pin(brass, 0, h + radius * 1.223, 0, 0.019, 1);
}

function quadrant(f: Construction, k: number) {
  jacket(f, k);
  const compact = k === 6,
    lever = k === 2;
  const w = compact ? 0.32 : lever ? 0.766 : 0.909;
  const d = compact ? 0.334 : lever ? 0.664 : 0.707;
  const H = compact ? 1.081 : 1.114;
  const y = H + 0.138,
    side = compact ? 0.103 : 0.123;
  // Shrouded quadrant. Leave daylight for the handle and its stop.
  f.block(ash, [0, H, 0], [w, 0.096, d], 0.022);
  if (k !== 5)
    for (let s of sides)
      chevrons(f, 0, H, 0.5 * d * s + 0.003 * s, w - 0.04, 0.072, 0.063, warning, pitch, s);
  const R = compact ? 0.127 : 0.204;
  for (let s of sides) {
    const x = s * side;
    const path = Array.from({ length: f.near ? 28 : 10 }, (_, i): V => {
      const a = (i / (f.near ? 27 : 9) - 0.5) * 2.623;
      return [x, H + 0.056 + R * cos(a), R * sin(a)];
    });
    f.block(coated(0.667), [x, y - 0.044, 0], [0.061, 0.149, 2 * R], 0.021);
    if (!compact)
      f.lathe(
        ash,
        [x, H + 0.088, 0],
        0,
        [
          [-0.03, 0.177],
          [-0.026, 0.197],
          [0.027, 0.197],
          [0.033, 0.176],
        ],
        f.n,
      );
    f.tube(k === 5 ? brass : nickel, path, compact ? 0.021 : 0.034, f.near ? 11 : 5);
    f.lathe(
      k === 5 ? brass : ash,
      [s * 0.083, y, 0],
      0,
      [
        [-0.089, 0.052],
        [0.092, 0.052],
      ],
      f.n,
    );
    f.pin(brushed, s * 0.174, y, 0, 0.039, 0);
    if (compact) continue;
    const a = (w * 0.5 - 0.112) * s;
    f.block(blackIron, [a, H + 0.057, 0], [0.171, 0.032, d - 0.106], 0.009);
    for (let j = 0; j < 4; j++)
      f.pin(
        iron,
        a + ((j % 2) - 0.5) * 0.124,
        H + 0.078,
        (j < 2 ? -1 : 1) * (d * 0.5 - 0.083),
        0.011,
        1,
      );
    push(f, [a, H + 0.074, 0.197], s === 1 ? ready : signal, 0.047, 1);
    if (k === 5) {
      f.lathe(
        brass,
        [a, H + 0.107, -0.114],
        1,
        [
          [-0.037, 0.063],
          [0.06, 0.065],
          [0.118, 0.028],
        ],
        f.n,
      );
      f.oval(brass, [a, H + 0.226, -0.114], [0.036, 0.057, 0.036], 13, 8);
    } else if (s < 0) {
      f.block(edge, [a, H + 0.098, -0.034], [0.133, 0.047, 0.221], 0.009);
      f.block(creamTape, [a, H + 0.129, -0.034], [0.073, 0.048, 0.167], 0.014);
    }
    for (let z of [-0.257, 0.248]) f.pin(iron, s * 0.061, H + 0.057, z, 0.017, 1);
  }
  if (!compact && !lever) {
    // Standing meter behind the slot on the left. The opposite
    // back corner holds the caged quest lamp.
    f.block(coated(0.851), [-0.301, H + 0.194, -0.188], [0.247, 0.298, 0.193], 0.043);
    dialFace(f, [-0.301, H + 0.219, -0.081], 0.104, 1.191, true);
    f.lathe(
      ash,
      [0.308, H + 0.091, -0.194],
      1,
      [
        [-0.047, 0.069],
        [0.067, 0.065],
        [0.073, 0.039],
      ],
      f.n,
    );
  }
  if (lever) {
    // A sector with detents and a lever pawl replaces the generic post.
    for (let i = 0; i < 13; i++) {
      const a = i * 0.181 - 1.086;
      const p: V = [-0.163, H + 0.056 + 0.213 * cos(a), 0.213 * sin(a)];
      f.tube(iron, [p, [p[0], p[1] + 0.033 * cos(a), p[2] + 0.033 * sin(a)]], 0.017, 6);
    }
    for (let s of sides) {
      f.cord(
        rub,
        [
          [s * 0.213, 0.714, -0.319],
          [s * 0.29, 0.459, -0.379],
          [s * 0.335, 0.093, -0.517],
          [s * 0.437, 0.028, -0.57],
          [s * 0.79, 0.024, -0.551],
        ],
        0.022,
      );
    }
  }
}
function mushroom(f: Construction) {
  jacket(f, 4);
  f.block(blackIron, [0, 1.096, 0], [0.941, 0.138, 0.677], 0.031);
  f.block(railYellow, [0, 1.176, 0], [0.968, 0.058, 0.706], 0.016);
  for (let s of sides) {
    chevrons(f, 0, 1.113, 0.342 * s, 0.887, 0.086, 0.084, warning, blackIron, s);
    for (let k of sides) f.pin(iron, s * 0.436, 1.208, k * 0.289, 0.022, 1);
    push(f, [s * 0.369, 1.214, 0.169], s < 0 ? ready : signal, 0.048, 1);
  }
  f.lathe(
    blackIron,
    [0, 1.205, 0.049],
    1,
    [
      [0, 0.258],
      [0.033, 0.259],
      [0.052, 0.224],
      [0.054, 0.169],
      [0.006, 0.168],
    ],
    f.near ? 32 : 14,
    false,
  );
  f.lathe(
    brushed,
    [0, 1.205, 0.049],
    1,
    [
      [0.032, 0.242],
      [0.069, 0.222],
      [0.073, 0.172],
      [0.026, 0.162],
    ],
    f.near ? 34 : 14,
    false,
  );
  // Metal rim and tinted raised guard. The large dome remains exposed.
  for (let s of sides) {
    f.block(ash, [s * 0.256, 1.246, -0.227], [0.067, 0.104, 0.123], 0.011);
    f.pin(nickel, s * 0.289, 1.251, -0.239, 0.037, 0);
    f.block(nickel, [s * 0.231, 1.489, -0.233], [0.026, 0.511, 0.042], 0.009);
  }
  f.block(glass(0x89a7a8), [0, 1.481, -0.232], [0.452, 0.473, 0.019], 0.009);
  f.block(nickel, [0, 1.727, -0.232], [0.485, 0.039, 0.04], 0.008);
  f.lathe(
    ash,
    [0, 1.245, -0.228],
    0,
    [
      [-0.296, 0.033],
      [0.296, 0.033],
    ],
    f.n,
  );
}
function redCap(f: Construction) {
  f.lathe(
    ash,
    [0, 0, 0],
    1,
    [
      [-0.079, 0.093],
      [0.09, 0.123],
    ],
    f.n,
  );
  f.lathe(
    [0xd32c1e, M.enamel],
    [0, 0, 0],
    1,
    [
      [0.052, 0.138],
      [0.071, 0.166],
      [0.113, 0.169],
      [0.134, 0.159],
      [0.156, 0.113],
      [0.173, 0.049],
    ],
    f.near ? 32 : 12,
  );
  f.lathe(
    signal,
    [0, 0, 0],
    1,
    [
      [0.079, 0.169],
      [0.092, 0.171],
      [0.107, 0.169],
    ],
    f.n,
    false,
  );
}

function turnout(f: Construction) {
  // Cast stand on twin timbers. The gate paddle is fixed, with a
  // swinging arm above the graduated sector on the operating side.
  for (let x of [-0.284, 0.284]) {
    f.block(timber(0x544337), [x, 0.101, 0], [0.236, 0.202, 1.421], 0.022);
    for (let z of [-0.57, 0.57]) {
      f.block(ash, [x, 0.206, z], [0.253, 0.021, 0.173], 0.013);
      for (let s of sides)
        f.lathe(
          blackIron,
          [x + s * 0.068, 0.211, z],
          1,
          [
            [-0.012, 0.023],
            [0.043, 0.023],
          ],
          6,
        );
    }
  }
  f.block(blackIron, [0, 0.238, 0], [0.892, 0.094, 1.007], 0.022);
  const r = 0.363;
  f.loft(
    industrial(0x48443a),
    [
      [0.281, 0.409, 0.399, 0, 0, 0.49],
      [0.349, 0.366, 0.366, 0, 0, 0.47],
      [0.679, 0.259, 0.26, 0, 0, 0.66],
      [0.769, 0.236, 0.238, 0, 0, 0.72],
    ],
    f.n,
  );
  f.lathe(
    ash,
    [0, 0.724, 0],
    1,
    [
      [-0.027, r],
      [0.052, r],
      [0.084, 0.271],
      [0.117, 0.196],
    ],
    f.n,
  );
  for (let j = 0; j < 13; j++)
    f.lathe(
      iron,
      [sin((j * tau) / 13) * 0.308, 0.777, cos((j * tau) / 13) * 0.308],
      1,
      [
        [-0.017, 0.022],
        [0.022, 0.022],
      ],
      6,
    );
  for (let s of sides) {
    f.lathe(
      blackIron,
      [0.099 * s, 0.967, 0],
      0,
      [
        [-0.069, 0.17],
        [0.069, 0.17],
      ],
      f.n,
    );
    f.block(ash, [0.119 * s, 0.906, 0], [0.079, 0.28, 0.364], 0.037);
    f.pin(brass, 0.171 * s, 0.972, 0, 0.057, 0);
    const a = new Construction(f.near, {});
    plate(a, 'INTERLOCK', 0, 0.753, 0.365, 0.493);
    f.put(a.g, [0, 0, 0], s > 0 ? 0 : PI);
  }
  const x = -0.313;
  f.lathe(
    blackIron,
    [x, 0.382, 0],
    1,
    [
      [-0.118, 0.059],
      [1.039, 0.052],
      [1.117, 0.037],
    ],
    f.n,
  );
  f.lathe(
    railYellow,
    [x, 1.354, 0],
    1,
    [
      [-0.049, 0.077],
      [0.047, 0.065],
    ],
    f.n,
  );
  f.block(blackIron, [x, 1.596, 0], [0.312, 0.471, 0.241], 0.056);
  for (let s of sides) {
    f.lathe(
      brushed,
      [x, 1.612, 0.121 * s],
      2,
      [
        [-0.041, 0.132],
        [0.041, 0.132],
      ],
      f.n,
    );
    f.lathe(
      retro(s < 0 ? 0x9c3528 : 0xe5a92f),
      [x, 1.612, 0.163 * s],
      2,
      [
        [-0.012, 0.109],
        [0.012, 0.109],
      ],
      f.n,
    );
  }
  f.lathe(
    ash,
    [x, 1.824, 0],
    1,
    [
      [0, 0.188],
      [0.047, 0.199],
      [0.137, 0.076],
      [0.161, 0.077],
    ],
    f.n,
  );
  f.cord(
    rub,
    [
      [0.167, 0.477, -0.258],
      [0.271, 0.366, -0.444],
      [0.197, 0.078, -0.541],
      [0.073, 0.051, -0.776],
    ],
    0.037,
  );
}
function pointsHandle(f: Construction) {
  f.lathe(
    brushed,
    [0, 0, 0],
    1,
    [
      [0, 0.037],
      [0.713, 0.023],
    ],
    f.n,
  );
  f.lathe(
    blackIron,
    [0, 0.389, 0],
    1,
    [
      [-0.211, 0.039],
      [0.134, 0.037],
    ],
    f.n,
  );
  f.lathe(
    handle,
    [0, 0.517, 0],
    1,
    [
      [-0.08, 0.041],
      [0.037, 0.083],
      [0.091, 0.081],
      [0.138, 0.037],
    ],
    f.n,
  );
  f.lathe(
    blackIron,
    [0, 0.694, 0],
    1,
    [
      [-0.021, 0.039],
      [0.061, 0.051],
      [0.071, 0.041],
    ],
    f.n,
  );
  f.oval(signal, [0, 0.746, 0], [0.079, 0.093, 0.079], f.near ? 22 : 10, f.near ? 12 : 6);
}
export const relayNames = [
  'release',
  'circuit',
  'handbrake',
  'turnout',
  'bridge',
  'return',
  'compact',
] as const;
export const switches = relayNames.map((id, i) => {
  if (i === 4)
    return mechanism(
      'switch-' + id,
      'lever',
      [1.131, 1.777, 0.834],
      13,
      mushroom,
      redCap,
      (t) => [0, 1.219 - 0.082 * t, 0.049],
      0.29,
      0.18,
    );
  if (i === 3)
    return mechanism(
      'switch-' + id,
      'lever',
      [1.11, 2, 1.714],
      16,
      turnout,
      pointsHandle,
      (t) => [0, 0.967, 0, -0.904 + 1.79 * t],
      0.889,
      0.641,
    );
  const w = i === 6 ? 0.557 : i === 2 ? 1.673 : 1.164;
  const d = i === 6 ? 1.016 : i === 2 ? 1.571 : 1.114;
  return mechanism(
    'switch-' + id,
    'lever',
    [w, 1.991, d],
    13,
    (f) => quadrant(f, i),
    (f) => handleGrip(f, i === 2 || i === 1, i === 5, i === 6),
    (t) => [
      0,
      (i === 6 ? 1.081 : 1.114) + 0.138,
      0,
      (i === 2 ? -0.882 : -0.671) + (i === 2 ? 1.89 : 1.499) * t,
    ],
    i === 6 ? 0.532 : 0.824,
    i === 2 ? 0.484 : 0.318,
  );
});
export const switchPaint = [0x5a716e, 0x475e65, 0x955130, 0x53493b, 0x565d60, 0x704238, 0x665841];
export function interlocks(a: Placement) {
  const { p, chapter } = a;
  if (
    p.type === 'terminal' &&
    !p.look &&
    ((chapter === 'ch5a' && p.x === 109 && p.z === 10) ||
      (chapter === 'ch5b' && p.x === 164 && p.z === 103))
  ) {
    // Individual cabinet beside a split machine. The handle and
    // feet both stay inside the footprint even at full throw.
    mount(a, switches[6], switchPaint[6], 0.714, 0.518);
    a.lamp = [0.414, -0.293];
    return false;
  }
  if (p.type !== 'lever') return false;
  const k =
    p.look === 'redbutton'
      ? 4
      : chapter === 'ch5a' && p.x === 35
        ? 2
        : (chapter === 'ch3' && p.x === 71) ||
            (chapter === 'ch5b' && p.x === 206) ||
            (chapter === 'ch1' && p.x === 152)
          ? 3
          : chapter === 'ch6b'
            ? 5
            : (chapter === 'ch2' && p.x === 142) ||
                (chapter === 'ch1' && p.x === 107) ||
                (chapter === 'ch6a' && p.x === 346) ||
                (chapter === 'ch5a' && p.x === 94)
              ? 1
              : 0;
  if (k !== 3) switchBase(a);
  if (p.rot != null) a.yaw = p.rot + PI;
  if (k === 2) a.yaw = PI * 0.5;
  a.lamp = k === 3 ? [0.253, -0.056] : k === 4 ? [0.354, -0.22] : [0.308, -0.194];
  mount(a, switches[k], mixPaint(p.color ?? switchPaint[k], 0x605a51, a.seed * 0.193));
  return true;
}
