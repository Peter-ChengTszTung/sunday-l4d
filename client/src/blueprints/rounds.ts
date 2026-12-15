import { ornament, settle, Construction, coated, glass, alloy, porcelain } from './surfaces';
import { nickel, brushed, castor, documentPile, carton } from './joinery';
import { tint, add, type Point, type Paint, type V, type Section } from '../realism/forge';
import { ink, iron, graphite, brass, rub, paper, chalk, plastic, sides } from '../realism/supply';
import { machined } from '../realism/workshop';
import { weave } from '../realism/garments';
import { imprint, inkplate } from '../realism/imprint';

const { sin, cos, floor, PI } = Math;

import { clipboard, screen } from './office';
import { post } from './wards';
import { bank } from './seating';
import { beam } from './cargo';
const putty = porcelain(0xd1cbb7),
  sage = plastic(0x597676),
  tape = plastic(0xa96f33),
  lead = alloy(0x66685e);
function rail(
  f: Construction,
  p: Point,
  q: Point,
  projection: Point,
  r: number,
  c: Paint = brushed,
) {
  f.tube(c, [p, add(p, projection), add(q, projection), q], r, f.near ? 10 : 5);
}
function label(f: Construction, x: number, y: number, z: number, text: string, w = 0.086) {
  f.block(nickel, [x, y, z], [w + 0.014, 0.031, 0.005], 0.002);
  f.stamp(chalk, x, y, z + 0.003, w, 0.023);
  f.print(ink, text, x, y, z + 0.0034, 0.012);
}
export function bottle(
  f: Construction,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  key: number,
) {
  const c = key === 0 ? glass(0x336360) : key === 1 ? glass(0x5e3824) : plastic(0xb7bdb0);
  f.lathe(
    c,
    [x, y, z],
    1,
    [
      [0, w * 0.816],
      [h * 0.057, w],
      [h * 0.77, w],
      [h * 0.841, w * 0.684],
      [h * 0.92, w * 0.644],
    ],
    f.n,
  );
  f.lathe(
    key === 2 ? sage : putty,
    [x, y, z],
    1,
    [
      [h * 0.876, w * 0.768],
      [h * 0.987, w * 0.768],
      [h, w * 0.688],
    ],
    f.n,
  );
  if (!f.near) return;
  for (const [yy, height, ink] of [
    [0.19, 0.317, paper(0xddcfab)],
    [0.508, 0.11, key ? plastic(0x975241) : sage],
  ] as const)
    f.lathe(
      ink,
      [x, y, z],
      1,
      [
        [h * yy, w + 0.0007],
        [h * (yy + height), w + 0.0007],
      ],
      16,
      false,
    );
  f.stamp(lead, x, y + h * 0.321, z + w + 0.002, 0.97 * w, h * 0.047);
}

export function drawer(
  f: Construction,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  c: Paint,
  id: string,
  open = 0,
) {
  if (open > 0) {
    const t = z + open * 0.5;
    f.block(brushed, [x, y - h * 0.421, t], [w - 0.022, 0.017, open]);
    for (const s of sides)
      f.block(brushed, [x + s * (w / 2 - 0.021), y, t], [0.018, h * 0.84, open + 0.028], 0.004);
    if (f.near)
      for (let j = 0; j < 6; j++) {
        const a = x + ((j - 2.5) * (w - 0.039)) / 6;
        f.block(
          paper([0x8b816f, 0xa49261, 0x63462f][j % 3]),
          [a, y, t],
          [0.065, h * 0.811, open - 0.02],
          0.001,
        );
        for (let k = 0; k < 4; k++)
          f.block(
            paper(0xc2baa3),
            [a, y + h * 0.397, t + (k - 1.5) * (open - 0.037) * 0.203],
            [0.053, 0.016, 0.003],
          );
      }
  }
  z += open;
  f.block(c, [x, y, z], [w, h, 0.026], 0.006);
  f.block(ink, [x, y + h * 0.143, z + 0.015], [w * 0.542, 0.029, 0.004], 0.002);
  rail(
    f,
    [x - w * 0.231, y + h * 0.123, z + 0.018],
    [x + w * 0.231, y + h * 0.123, z + 0.018],
    [0, 0, 0.026],
    0.0083,
  );
  if (f.near) {
    label(f, x - w * 0.29, y - h * 0.243, z + 0.016, id, 0.089);
    f.pin(brushed, x + w * 0.422, y, z + 0.014, 0.009);
  }
}
function records(f: Construction, k: number) {
  f.block(graphite, [0, 0.056, 0], [0.434, 0.112, 0.423], 0.012);
  f.block(coated(0.876), [0, 0.706, 0], [0.494, 1.262, 0.486], 0.015);
  f.block(iron, [0, 1.338, 0], [0.496, 0.024, 0.489], 0.005);
  f.block(graphite, [0, 0.705, 0.245], [0.463, 1.212, 0.011], 0.004);
  for (let j = 0; j < 4; j++)
    drawer(
      f,
      0,
      0.254 + 0.299 * j,
      0.259,
      0.446,
      0.291,
      coated(1 + 0.044 * sin(j)),
      ['A - D', 'E - L', 'M - S', 'T - Z'][j],
      k === 1 && j === 2 ? 0.138 : 0,
    );
  if (k === 0) carton(f, [0.011, 1.35, -0.009], 0.084, [0.397, 0.228, 0.302]);
  else if (f.near) documentPile(f, [-0.038, 1.35, 0.038], 0.203);
}
function wheels(f: Construction, w: number, d: number) {
  for (const x of sides)
    for (const z of sides) castor(f, [x * w, 0, z * d], 0.387 * x + 1.186 * z, 0.92);
}
function cart(f: Construction, k: number) {
  wheels(f, 0.248, 0.177);
  f.block(graphite, [0, 0.141, 0], [0.661, 0.049, 0.476], 0.021);
  f.block(coated(0.78), [0, 0.521, 0], [0.609, 0.734, 0.439], 0.016);
  f.block(rub, [0, 0.55, 0.22], [0.54, 0.662, 0.016], 0.005);
  for (const s of sides) {
    f.block(putty, [s * 0.283, 0.53, 0.209], [0.027, 0.698, 0.042], 0.008);
    f.block(coated(), [s * 0.302, 0.511, -0.144], [0.016, 0.693, 0.082], 0.007);
    rail(f, [0.299 * s, 0.814, -0.127], [0.299 * s, 0.814, 0.166], [0.071 * s, 0, 0], 0.014);
  }
  f.block(putty, [0, 0.913, 0], [0.665, 0.067, 0.467], 0.015);
  f.block(iron, [0, 0.947, 0], [0.601, 0.005, 0.391], 0.002);
  for (const [i, id] of ['RESERVE', 'LINEN', 'PADS', 'MEDS', 'A'].entries()) {
    const y = [0.299, 0.474, 0.618, 0.739, 0.833][i],
      h = [0.184, 0.152, 0.129, 0.106, 0.072][i];
    drawer(f, 0, y, 0.232, 0.509, h, coated(i === 4 ? 0.79 : 0.965 + 0.035 * sin(i)), id);
  }
  for (const s of sides) {
    f.block(putty, [s * 0.322, 0.963, 0], [0.02, 0.048, 0.455], 0.008);
    f.block(coated(0.83), [s * 0.302, 0.731, -0.034], [0.021, 0.065, 0.243], 0.008);
  }
  f.block(putty, [0, 0.966, -0.219], [0.645, 0.051, 0.024], 0.009);
  f.block(sage, [-0.012, 0.59, -0.218], [0.414, 0.257, 0.013], 0.003);
  if (f.near) {
    f.print(chalk, 'CLINIC', 0, 0.613, -0.228, 0.042, false, -1);
    f.print(chalk, '03', 0, 0.52, -0.228, 0.039, false, -1);
    f.pin(nickel, 0.212, 0.839, 0.253, 0.019);
  }
  if (k === 2) {
    const a = new Construction(f.near, {});
    screen(a, inkplate.pulse, 0.413, 0.264, true);
    f.put(a.g, [0.01, 1.352, -0.041], -0.151, -0.133);
    f.block(iron, [0, 1.127, -0.131], [0.067, 0.375, 0.051], 0.011);
    f.block(graphite, [0, 1.294, -0.091], [0.119, 0.058, 0.055], 0.011);
    f.block(sage, [0, 1.004, 0.044], [0.452, 0.108, 0.266], 0.016);
    f.vents(-0.079, 1.002, 0.182, 0.132, 0.073, 4);
    f.dial(0.116, 1.013, 0.183, 0.036, -0.716);
    for (let j = 0; j < 3; j++) f.pin(brass, 0.026 + 0.016 * j, 1.021, 0.187, 0.006);
    if (f.near)
      f.cord(
        ink,
        [
          [-0.096, 1.345, -0.102],
          [-0.259, 1.138, -0.148],
          [-0.35, 0.861, -0.122],
          [-0.347, 0.635, 0.174],
          [-0.334, 0.67, 0.258],
          [-0.344, 0.779, 0.066],
        ],
        0.005,
      );
  } else {
    clipboard(f, inkplate.file, [-0.125, 0.949, -0.004], 0.099);
    const x = 0.157;
    f.block(plastic(0xb3aa92), [x, 0.981, -0.047], [0.212, 0.067, 0.234], 0.008);
    f.block(rub, [x, 1.015, -0.047], [0.184, 0.008, 0.207], 0.004);
    for (let j = 0; j < 4; j++) {
      const w = 0.034,
        h = 0.119 + 0.033 * cos(j * 5.62);
      bottle(
        f,
        x + (j % 2 ? 1 : -1) * 0.047,
        1.018,
        (floor(j / 2) - 0.5) * 0.089 - 0.052,
        w,
        h,
        (j + k) % 3,
      );
    }
    for (let j = 0; j < 2; j++) {
      f.block(paper(0xe0dac7), [x, 0.972 + 0.046 * j, 0.137], [0.198, 0.045, 0.088], 0.003);
      f.stamp(j ? sage : tape, x, 0.971 + 0.046 * j, 0.182, 0.158, 0.021);
      f.print(ink, j ? 'COTTON' : 'STERILE', x, 0.972 + 0.046 * j, 0.183, 0.013);
    }
  }
  settle(f);
}
// A soft rectangular fold, with the return and bar tack facing +Z.
// Keep the broad faces in contact when a pile changes detail level.
export function folded(
  f: Construction,
  tone: number,
  p: Point,
  w: number,
  h: number,
  d: number,
  yaw: number,
  phase: number,
) {
  const a = new Construction(f.near, {});
  const r = w * 0.5,
    t = d * 0.5;
  const heave = (x: number) => 0.0043 * sin(phase * 2.79 + 25 * x) + 0.0018 * sin(55 * x + phase);
  const row = (y: number, rise: number): Section => [h * y, r + rise, t + rise, 0, 0, 0.197];
  const steps = f.near
    ? [
        row(0, -0.012),
        row(0.084, -0.006),
        row(0.255, 0.001),
        row(0.623, 0),
        row(0.865, -0.003),
        row(1, -0.012),
      ]
    : [row(0, -0.009), row(0.261, 0), row(0.803, -0.002), row(1, -0.008)];
  a.loft(weave(tone), steps, f.near ? 32 : 12, true, ([x, y, z], b) => [
    x + 0.0014 * sin(b * 12 + phase) * sin((y / h) * PI),
    y,
    z + heave(x) * sin((y / h) * PI),
  ]);
  if (f.near) {
    const seam = (u: number): V => {
      const x = (u - 0.5) * w * 0.846;
      return [x, h * (0.413 + 0.052 * sin(19 * x + phase)), t + heave(x)];
    };
    const path = Array.from({ length: 28 }, (_, i) => seam(i / 27));
    a.tube(weave(tint(tone, 0.637)), path, 0.0028, 4);
    a.tube(
      weave(tint(tone, 1.017)),
      path.map(([x, y, z]) => [x, y + 0.004, z + 0.001]),
      0.0032,
      4,
    );
    a.block(
      weave(0xa9aa92),
      [r * 0.66, h * 0.578, t + heave(r * 0.66) + 0.002],
      [0.032, h * 0.253, 0.004],
    );
  }
  f.put(a.g, p, yaw);
}
function linenTrolley(f: Construction) {
  wheels(f, 0.362, 0.182);
  for (const x of [-0.404, 0.404])
    for (const z of [-0.217, 0.217]) {
      f.lathe(
        brushed,
        [x, 0, z],
        1,
        [
          [0.117, 0.017],
          [1.28, 0.017],
          [1.307, 0.016],
        ],
        f.n,
      );
      f.oval(iron, [x, 1.307, z], [0.016, 0.012, 0.016], 10, 5);
      for (const y of [0.156, 0.538, 0.927, 1.253]) {
        f.lathe(
          graphite,
          [x, y, z],
          1,
          [
            [-0.025, 0.033],
            [0.022, 0.033],
          ],
          f.near ? 10 : 6,
        );
      }
    }
  for (let i = 0; i < 3; i++) {
    const y = [0.156, 0.538, 0.927][i];
    f.block(sage, [0, y, 0], [0.839, 0.035, 0.462], 0.009);
    const w = i === 2 ? 0.598 : 0.694;
    let ht = y + 0.016;
    for (let k = 0; k < (f.near ? 4 : 2); k++) {
      const high = f.near ? 0.077 : 0.146;
      folded(
        f,
        [0xc2c1ad, 0x899d92, 0x92a7a5, 0xd6cbb8][(k + i) % 4],
        [0.029 * sin(i * 1.3 + k), ht, 0.012 * cos(k * 4.27 + i)],
        w - 0.018 * cos(k * 4 + i),
        high,
        0.368,
        0.042 * sin(i * 13.78 + k * 3.111),
        k + i * 5,
      );
      ht += high - 0.003;
    }
  }
  rail(f, [-0.407, 1.23, -0.211], [-0.407, 1.23, 0.211], [-0.08, 0, 0], 0.017);
  f.tube(
    iron,
    [
      [-0.404, 1.253, 0.215],
      [-0.404, 1.253, -0.214],
      [0.404, 1.253, -0.214],
      [0.404, 1.253, 0.215],
    ],
    0.012,
    8,
  );
  settle(f);
}

export const care = [
  ornament('treatment', 0.796, 1.178, 0.596, 10, (f) => cart(f, 0)),
  ornament('intake', 0.517, 1.58, 0.629, 9, (f) => records(f, 0)),
  ornament('records', 0.517, 1.376, 0.806, 9, (f) => records(f, 1)),
  ornament('scanner', 0.796, 1.517, 0.596, 10, (f) => cart(f, 2)),
  ornament('linen-trolley', 0.992, 1.325, 0.554, 9, linenTrolley),
  ornament('clinic-bench', 1.945, 0.966, 0.65, 9, (f) => bank(f, 'clinic', 3, 0)),
];

function drip(f: Construction) {
  const b = new Construction(f.near, {});
  post(b, 1.581, true);
  f.put(b.g, [0, 0.142, 0]);
  f.lathe(
    graphite,
    [0, 0, 0],
    1,
    [
      [0.079, 0.061],
      [0.137, 0.065],
      [0.174, 0.036],
      [0.244, 0.026],
    ],
    f.n,
  );
  for (let j = 0; j < 5; j++) {
    const a = (PI * 2 * j) / 5;
    const u = sin(a) * 0.185,
      v = cos(a) * 0.185;
    beam(f, brushed, [0, 0.128, 0], [u, 0.079, v], 0.031, 0.036, 0.006);
    castor(f, [u, 0, v], a + 0.63, 0.523);
  }
  settle(f);
}
function cylinder(f: Construction) {
  const c = coated();
  const n = f.near ? 28 : 10;
  f.lathe(
    graphite,
    [0, 0, 0],
    1,
    [
      [0, 0.122],
      [0.019, 0.128],
      [0.082, 0.125],
      [0.104, 0.096],
    ],
    n,
  );
  f.lathe(
    c,
    [0, 0, 0],
    1,
    [
      [0.067, 0.108],
      [0.092, 0.112],
      [0.858, 0.112],
      [0.88, 0.109],
    ],
    n,
  );
  f.lathe(
    porcelain(0xcac7b0),
    [0, 0, 0],
    1,
    [
      [0.831, 0.114],
      [0.872, 0.114],
      [0.92, 0.101],
      [0.968, 0.052],
      [0.987, 0.032],
    ],
    n,
  );
  f.lathe(
    brass,
    [0, 0, 0],
    1,
    [
      [0.969, 0.041],
      [1.012, 0.041],
      [1.017, 0.022],
      [1.057, 0.022],
    ],
    f.near ? 12 : 6,
  );
  f.block(prValve, [0, 1.065, 0], [0.078, 0.066, 0.047], 0.009);
  f.dial(0.003, 1.078, 0.026, 0.042, -0.437, true);
  f.lathe(
    brass,
    [0.034, 1.065, 0],
    0,
    [
      [0, 0.022],
      [0.038, 0.022],
      [0.045, 0.017],
      [0.091, 0.017],
    ],
    n,
  );
  f.lathe(
    graphite,
    [-0.031, 1.065, 0],
    0,
    [
      [-0.069, 0.036],
      [-0.045, 0.036],
      [-0.035, 0.019],
      [0.006, 0.019],
    ],
    n,
  );
  for (const s of sides) {
    f.tube(
      c,
      [
        [0.115 * s, 0.826, -0.011],
        [0.133 * s, 1.041, -0.025],
        [0.114 * s, 1.167, -0.028],
        [0.07 * s, 1.191, -0.023],
        [0, 1.191, -0.023],
      ],
      0.012,
      f.near ? 12 : 5,
      false,
    );
  }
  f.lathe(
    chalk,
    [0, 0, 0],
    1,
    [
      [0.467, 0.114],
      [0.628, 0.114],
    ],
    n,
    false,
  );
  if (f.near) {
    f.block(sage, [0, 0.557, 0.113], [0.081, 0.086, 0.011], 0.005);
    f.print(chalk, 'O2', 0, 0.557, 0.12, 0.04);
    for (let j = 0; j < 3; j++) f.block(lead, [0, 0.507 - 0.009 * j, 0.115], [0.08, 0.004, 0.002]);
    f.cord(
      rub,
      [
        [0.122, 1.064, 0],
        [0.157, 0.994, -0.011],
        [0.159, 0.751, -0.016],
        [0.135, 0.666, -0.024],
        [0.12, 0.622, -0.033],
        [0.095, 0.684, -0.064],
      ],
      0.006,
    );
  }
}
const prValve = machined(0x957549);
function disposal(f: Construction, k: number) {
  const n = f.near ? 20 : 8;
  const e = k ? 0.254 : 0.636,
    x = k ? 0.189 : 0.174,
    c = coated();
  f.loft(
    graphite,
    [
      [0, x - 0.018, 0.151, 0, 0, e],
      [0.037, x, 0.171, 0, 0, e],
      [0.051, x - 0.015, 0.165, 0, 0, e],
    ],
    n,
  );
  f.loft(
    c,
    [
      [0.034, x - 0.021, 0.152, 0, 0, e],
      [0.053, x - 0.011, 0.158, 0, 0, e],
      [0.61, x, 0.18, 0, 0, e],
      [0.647, x - 0.009, 0.169, 0, 0, e],
    ],
    n,
  );
  f.loft(
    rub,
    [
      [0.601, x + 0.008, 0.184, 0, 0, e],
      [0.621, x + 0.007, 0.184, 0, 0, e],
      [0.651, x, 0.179, 0, 0, e],
    ],
    n,
  );
  const cap = k ? graphite : plastic(0x922f22);
  f.loft(
    cap,
    [
      [0.637, x + 0.017, 0.199, 0, 0, e],
      [0.683, x + 0.017, 0.198, 0, 0, e],
      [0.711, x, 0.182, 0, 0, e],
      [0.738, x - 0.044, 0.133, 0, 0, e],
    ],
    n,
  );
  f.block(ink, [0, 0.65, -0.181], [0.132, 0.104, 0.062], 0.012);
  f.block(graphite, [0, 0.035, 0.19], [0.134, 0.039, 0.12], 0.017);
  f.block(iron, [0, 0.057, 0.199], [0.11, 0.012, 0.09], 0.005);
  if (f.near) {
    for (let j = 0; j < 5; j++) f.block(rub, [0, 0.063, 0.185 + 0.011 * j], [0.101, 0.004, 0.004]);
    f.block(paper(0xd5b864), [0, 0.397, 0.18], [0.161, 0.184, 0.006]);
    f.print(ink, 'CLINIC', 0, 0.327, 0.184, 0.017);
    const a = new Construction(true, {});
    a.block(ink, [0, 0, 0], [0.092, 0.092, 0.003]);
    a.cross(chalk, 0, 0, 0.003, 0.053);
    f.put(a.g, [0, 0.41, 0.184], 0, 0, 0.785);
  }
}
care.push(
  ornament('infusion', 0.491, 1.765, 0.482, 8, drip),
  ornament('respiratory', 0.352, 1.209, 0.259, 9, cylinder),
  ornament('isolation', 0.406, 0.741, 0.485, 8, (f) => disposal(f, 0)),
  ornament('waste-clinic', 0.421, 0.741, 0.485, 8, (f) => disposal(f, 1)),
);

import { binWall } from './waste';
function wringer(f: Construction) {
  const gold = plastic(0xb7842b),
    deep = plastic(0x776042),
    smoke = plastic(0x39392e);
  for (const s of sides)
    for (const t of sides) castor(f, [s * 0.194, 0, t * 0.123], s * 1.6 + 0.043 * t, 0.673);
  f.block(smoke, [0, 0.112, 0], [0.477, 0.041, 0.311], 0.014);
  binWall(f, 0.492, 0.337, 0.118, 0.431, 0.931, gold);
  f.block(glass(0x47483b), [0, 0.348, 0], [0.391, 0.013, 0.256], 0.005);
  f.block(smoke, [-0.136, 0.461, 0], [0.162, 0.113, 0.274], 0.011);
  for (const z of [-0.13, 0.13]) {
    f.block(deep, [-0.149, 0.517, z], [0.213, 0.196, 0.031], 0.008);
    for (let k = 0; k < 5; k++) {
      f.block(ink, [-0.217 + 0.033 * k, 0.537, z * 1.132], [0.018, 0.088, 0.004], 0.002);
    }
  }
  for (let j = 0; j < 2; j++) {
    const p: V = [-0.187 + j * 0.083, 0.552, 0];
    f.lathe(
      lead,
      p,
      2,
      [
        [-0.148, 0.027],
        [0.148, 0.027],
      ],
      f.near ? 16 : 7,
    );
  }
  f.tube(
    brushed,
    [
      [-0.116, 0.541, -0.146],
      [-0.176, 0.711, -0.147],
      [-0.253, 0.801, -0.146],
    ],
    0.011,
    8,
  );
  f.tube(
    ink,
    [
      [-0.197, 0.736, -0.146],
      [-0.279, 0.853, -0.146],
    ],
    0.019,
    8,
  );
  const start: V = [0.096, 0.407, 0.016];
  f.tube(iron, [start, [0.274, 1.418, 0.119]], 0.014, f.near ? 14 : 7);
  f.tube(
    sage,
    [
      [0.253, 1.309, 0.109],
      [0.279, 1.45, 0.123],
    ],
    0.019,
    10,
  );
  f.oval(putty, [0.093, 0.401, 0.016], [0.087, 0.053, 0.077], 14, 6);
  const n = f.near ? 38 : 10;
  for (let j = 0; j < n; j++) {
    const a = (j * 2 * PI) / n,
      b = sin(a),
      c = cos(a),
      v = 0.108 + 0.027 * cos(j * 15.763);
    let path: V[] = [
      [0.096, 0.437, 0.016],
      [0.116 + 0.074 * b, 0.444, 0.018 + 0.064 * c],
      [0.113 + 0.112 * b, 0.402, 0.013 + 0.109 * c],
      [0.098 + v * b, 0.327 + 0.07 * sin(j * 81.312), 0.011 + v * c],
    ];
    if (c > 0.63) {
      const x = 0.111 + 0.106 * b;
      path = [
        [0.096, 0.437, 0.016],
        [x, 0.456, 0.126],
        [x + 0.014, 0.432, 0.189],
        [x, 0.392, 0.196],
        [x - 0.021, 0.212 + 0.054 * cos(j * 3.44), 0.193],
      ];
    }
    f.tube(
      weave([0xb6ac8d, 0x85867a, 0xb7ad97][j % 3]),
      path,
      f.near ? 0.009 : 0.014,
      f.near ? 5 : 4,
    );
  }
  f.block(rub, [-0.093, 0.26, 0.164], [0.108, 0.083, 0.007], 0.003);
  f.print(chalk, '08', -0.093, 0.267, 0.17, 0.031);
  settle(f);
}
function cooler(f: Construction) {
  const body = plastic(0xb9b9ac),
    shade = plastic(0x626561);
  f.block(ink, [0, 0.034, 0], [0.326, 0.068, 0.313], 0.013);
  f.block(body, [0, 0.326, -0.007], [0.348, 0.548, 0.333], 0.023);
  f.block(shade, [0, 0.694, -0.102], [0.338, 0.323, 0.143], 0.019);
  for (const s of sides) f.block(body, [0.154 * s, 0.71, 0.013], [0.048, 0.253, 0.297], 0.022);
  f.block(ink, [0, 0.583, 0.093], [0.244, 0.027, 0.148], 0.012);
  f.block(iron, [0, 0.597, 0.079], [0.216, 0.009, 0.117], 0.003);
  for (let j = 0; j < 9; j++) f.block(rub, [(j - 4) * 0.021, 0.603, 0.078], [0.011, 0.003, 0.097]);
  f.vents(0, 0.207, 0.161, 0.258, 0.139, 9, shade);
  f.block(body, [0, 0.842, 0], [0.366, 0.115, 0.341], 0.027);
  for (const s of sides) {
    const x = s * 0.063;
    f.lathe(
      shade,
      [x, 0.78, 0.079],
      1,
      [
        [-0.047, 0.017],
        [-0.033, 0.022],
        [0.017, 0.02],
      ],
      f.n,
    );
    f.block(s < 0 ? plastic(0x9b4437) : sage, [x, 0.788, 0.113], [0.059, 0.037, 0.11], 0.009);
    f.pin(ink, x, 0.856, 0.171, 0.011);
  }
  f.print(ink, 'SPRING', 0, 0.479, 0.162, 0.028);
  const n = f.near ? 32 : 12;
  f.lathe(
    ink,
    [0, 0.898, 0],
    1,
    [
      [0, 0.116],
      [0.017, 0.113],
      [0.026, 0.094],
    ],
    n,
  );
  const water = glass(0x47838f);
  f.lathe(
    water,
    [0, 0, 0],
    1,
    [
      [0.906, 0.058],
      [0.962, 0.057],
      [1.017, 0.128],
      [1.046, 0.147],
      [1.306, 0.147],
      [1.334, 0.131],
      [1.34, 0.106],
    ],
    n,
  );
  for (const y of [1.064, 1.097, 1.219, 1.249, 1.287]) {
    f.lathe(
      glass(0x63989e),
      [0, y, 0],
      1,
      [
        [-0.013, 0.146],
        [-0.006, 0.154],
        [0.008, 0.154],
        [0.013, 0.146],
      ],
      n,
      false,
    );
  }
  f.lathe(
    chalk,
    [0, 1.162, 0],
    1,
    [
      [-0.044, 0.148],
      [0.041, 0.148],
    ],
    n,
    false,
  );
  f.block(sage, [0, 1.163, 0.148], [0.123, 0.072, 0.013], 0.005);
  f.print(chalk, '12L', 0, 1.164, 0.156, 0.026);
}
function packages(f: Construction) {
  for (let j = 0; j < 3; j++) {
    const a = new Construction(f.near, {}),
      d = j === 2 ? 0.397 : 0.462,
      w = j ? 0.421 : 0.552,
      h = j ? 0.273 : 0.353,
      t = j === 1 ? -0.216 : j === 2 ? 0.231 : 0.04;
    const p: V = j === 2 ? [-0.213, 0.365, 0.009] : j === 1 ? [0.333, 0, 0] : [-0.214, 0, 0];
    const c = j === 2 ? plastic(0x964337) : sage;
    a.block(paper(0xafa48c), [0, h / 2, 0], [w, h, d], 0.005);
    a.block(paper(0xc9c1a6), [0, h - 0.029, 0], [w + 0.009, 0.074, d + 0.009], 0.004);
    a.block(c, [0, h - 0.058, 0], [w + 0.012, 0.035, d + 0.012], 0.003);
    a.block(paper(0xa4926f), [0, h + 0.01, 0], [0.054, 0.005, d + 0.016]);
    a.cross(c, -w * 0.31, h * 0.427, d * 0.5 + 0.001, 0.103);
    imprint(
      a,
      [inkplate.manifest, inkplate.fragile, inkplate.file][j],
      [w * 0.196, h * 0.411, d * 0.5 + 0.001],
      w * 0.431,
      h * 0.514,
    );
    if (j === 2) a.cross(c, -w * 0.261, h + 0.01, 0, 0.124, true);
    if (f.near)
      for (const s of sides)
        a.block(ink, [s * (w * 0.5 + 0.001), h * 0.5, 0], [0.003, 0.026, 0.106], 0.001);
    f.put(a.g, p, t);
  }
}
care.push(
  ornament('wringer', 0.624, 1.462, 0.465, 9, wringer),
  ornament('drinks', 0.381, 1.34, 0.387, 10, cooler),
  ornament('sterile', 1.244, 0.669, 0.613, 8, packages),
);
