import { spec, form, Construction, furnish, coated, lit, timber, type Placement } from './surfaces';
import { nickel, brushed } from './joinery';
import { M, mixPaint, samplePath, type Paint, type V } from '../realism/forge';
import { Supply, ink, iron, brass, rub, chalk, sides } from '../realism/supply';

import { canvas } from '../realism/garments';

const { sin, cos, floor, max, PI } = Math;
import { industrial, blackIron, ash } from './bogie';
import { beam } from './cargo';
import { staple } from './hillline';

const tau = 2 * PI;
const red = industrial(0xa43a2f),
  edge = industrial(0x555959);
import { mechanism, mount } from './articulate';
import { chevrons } from '../realism/closures';
import { retro, creamTape } from './roadworks';

import { push, dialFace } from './panel';
const warning = retro(0xd59a29),
  handle = industrial(0xaf3824),
  ready = lit(0x47a881);
import { footing, plate } from './switchgear';
import { rim } from './reservoirs';
const gasket = industrial(0x322e2a),
  cap = industrial(0x714c39);
import { profile } from './joinery';

const warm = industrial(0xd2ccad),
  rust = industrial(0x774735);

// The starter is approached from outside the shuttle or from the
// warehouse aisle. Keep the small key barrel recessed under the hood.
function startBoard(f: Construction) {
  footing(f, 0.985, 0.927, 0.121);
  f.block(coated(0.662), [0, 0.612, -0.033], [0.481, 1.074, 0.452], 0.037);
  f.block(ash, [0, 0.2, -0.033], [0.626, 0.218, 0.574], 0.027);
  f.block(blackIron, [0, 0.59, 0.188], [0.384, 0.681, 0.047], 0.023);
  f.block(coated(), [0, 0.588, 0.212], [0.36, 0.657, 0.037], 0.019);
  f.vents(0, 0.445, 0.234, 0.287, 0.212, 5);
  if (f.near) {
    f.serial(-0.015, 0.797, 0.237);
    for (let s of sides)
      for (let j of sides) f.pin(brushed, 0.153 * s, 0.58 + 0.283 * j, 0.237, 0.012);
    f.block(ash, [0, 0.621, -0.244], [0.36, 0.715, 0.05], 0.014);
  }
  f.lathe(
    nickel,
    [-0.238, 0.727, -0.015],
    0,
    [
      [-0.057, 0.07],
      [0.021, 0.079],
    ],
    8,
  );
  const cord = samplePath(
    [
      [-0.279, 0.727, -0.015],
      [-0.41, 0.402, -0.035],
      [-0.437, 0.155, -0.043],
      [-0.393, 0.145, -0.32],
      [-0.297, 0.145, -0.397],
      [-0.297, 0.075, -0.513],
      [-0.24, 0.043, -0.645],
      [0.019, 0.029, -0.732],
      [0.192, 0.034, -0.674],
      [0.284, 0.047, -0.449],
      [0.249, 0.133, -0.35],
      [0.116, 0.323, -0.299],
      [0.057, 0.797, -0.327],
      [0.047, 1.235, -0.359],
    ],
    f.near ? 4 : 1,
  );
  f.tube(rub, cord, 0.027, f.near ? 11 : 6);
  f.block(iron, [0, 1.017, -0.009], [0.883, 0.167, 0.534], 0.031);
  // Folded steel back and projecting rain visor.
  profile(f, ash, blackIron, 0, 1.021, [
    [0.987, -0.186],
    [1.081, -0.358],
    [1.671, -0.364],
    [1.775, -0.263],
    [1.783, 0.162],
    [1.039, 0.162],
  ]);
  f.block(coated(), [0, 1.428, -0.269], [0.988, 0.592, 0.253], 0.059);
  f.block(iron, [0, 1.392, 0.175], [1.014, 0.641, 0.089], 0.04);
  f.block(coated(), [0, 1.392, 0.214], [0.973, 0.619, 0.044], 0.021);
  for (let s of sides) {
    profile(f, coated(), coated(0.834), 0.511 * s, 0.047, [
      [1.046, -0.141],
      [1.057, 0.236],
      [1.608, 0.361],
      [1.814, 0.361],
      [1.814, -0.305],
      [1.241, -0.304],
    ]);
    f.block(ash, [0.499 * s, 1.778, 0.214], [0.101, 0.044, 0.309]);
    if (f.near) {
      for (let j of sides) f.pin(nickel, 0.446 * s, 1.381 + j * 0.266, 0.239, 0.013);
      for (let i = 0; i < 3; i++) f.pin(brass, 0.536 * s, 1.213 + 0.227 * i, -0.144, 0.019, 0);
    }
  }
  f.block(blackIron, [0, 1.786, -0.019], [1.101, 0.094, 0.783], 0.027);
  f.block(coated(), [0, 1.813, -0.012], [1.109, 0.056, 0.799], 0.017);
  f.block(lit(0xffce76), [0, 1.734, 0.297], [0.766, 0.014, 0.057], 0.006);
  f.block(ash, [0, 1.733, 0.355], [0.803, 0.045, 0.057], 0.008);
  f.block(blackIron, [0, 1.438, 0.25], [0.821, 0.391, 0.032], 0.013);
  f.block(edge, [0, 1.434, 0.266], [0.779, 0.374, 0.019], 0.007);
  dialFace(f, [-0.217, 1.444, 0.28], 0.152, 1.826, true);
  // Recessed ignition and an illuminated start button.
  f.lathe(
    brass,
    [0.063, 1.414, 0.259],
    2,
    [
      [0.002, 0.098],
      [0.039, 0.104],
      [0.062, 0.093],
      [0.07, 0.081],
    ],
    f.n,
  );
  f.lathe(
    rub,
    [0.063, 1.414, 0.332],
    2,
    [
      [-0.008, 0.067],
      [0.008, 0.065],
    ],
    f.n,
  );
  rim(f, nickel, [0.063, 1.414, 0.347], 0.063, 0.007, 0.012, f.n, 2);
  push(f, [0.273, 1.414, 0.281], ready, 0.073);
  f.block(ink, [0.16, 1.564, 0.287], [0.321, 0.076, 0.029], 0.012);
  for (let i = 0; i < 6; i++)
    f.block(i < 3 ? warning : rub, [0.043 + 0.047 * i, 1.564, 0.303], [0.034, 0.045, 0.013], 0.005);
  if (f.near) {
    f.print(chalk, '0', 0.063, 1.533, 0.28, 0.028);
    f.print(chalk, '1', 0.18, 1.441, 0.28, 0.022);
    f.print(chalk, '+', 0.284, 1.291, 0.28, 0.036);
  }
  plate(f, 'IGNITION', 0, 1.155, 0.254, 0.566, 0.098);

  if (f.near) {
    const panel = new Construction(true, {});
    panel.vents(0, 0, 0, 0.615, 0.147, 6);
    panel.serial(0.174, -0.171, 0.001);
    f.put(panel.g, [0, 1.506, -0.398], PI);
  }
  chevrons(f, 0, 0.948, 0.256, 0.826, 0.056, 0.119);
  f.orient();
}

function starterKey(f: Construction) {
  f.lathe(
    nickel,
    [0, 0, 0],
    2,
    [
      [-0.022, 0.044],
      [0.011, 0.048],
      [0.022, 0.034],
      [0.106, 0.026],
    ],
    f.n,
  );
  f.block(brass, [0, 0.008, 0.103], [0.039, 0.096, 0.086], 0.014);
  f.block(coated(0.784), [0, 0.028, 0.131], [0.073, 0.212, 0.094], 0.026);
  f.block(handle, [0, 0.034, 0.164], [0.078, 0.165, 0.051], 0.018);
  f.pin(nickel, 0, 0.072, 0.193, 0.018);
  f.oval(brass, [0, 0.124, 0.164], [0.036, 0.029, 0.024], 8, 6);
  if (f.near) {
    f.block(chalk, [0, 0.021, 0.192], [0.007, 0.039, 0.005]);
    f.block(ink, [0, -0.051, 0.187], [0.053, 0.016, 0.014], 0.004);
  }
}
export const ignition = mechanism(
  'ignition',
  'terminal',
  [1.123, 1.864, 1.593],
  14,
  startBoard,
  starterKey,
  (t) => [0.063, 1.414, 0.347, 0, 0, -0.072 - t * 1.362],
  0.327,
  0.448,
);

// Direct-current selector in the hill station. Cream service doors,
// two pairs of capped terminals, heavy jumpers and a moving gold arm.
function morning(f: Construction) {
  const dark = industrial(0x343635);
  footing(f, 1.557, 1.134, 0.129);
  f.block(dark, [0, 0.181, 0], [1.451, 0.168, 1.02], 0.047);
  f.block(coated(), [0, 0.694, -0.04], [1.412, 1.038, 0.923], 0.061);
  f.block(blackIron, [0, 0.655, 0.427], [1.344, 0.871, 0.051], 0.023);
  f.block(coated(), [0, 0.657, 0.451], [1.292, 0.821, 0.023], 0.009);
  f.block(ash, [0, 0.765, 0.463], [1.188, 0.437, 0.046], 0.014);
  f.block(dark, [0, 0.765, 0.488], [1.134, 0.383, 0.028], 0.012);
  f.block(ink, [0, 0.774, 0.506], [1.095, 0.339, 0.016], 0.006);
  for (let i = 0; i < 4; i++) {
    const red = i % 2 === 0;
    const x = (i - 1.5) * 0.256 - 0.017 * (i < 2 ? 1 : -1);
    const c = red ? handle : rub;
    f.lathe(
      brushed,
      [x, 0.792, 0.496],
      2,
      [
        [0, 0.111],
        [0.029, 0.104],
        [0.069, 0.103],
      ],
      f.n,
    );
    f.lathe(
      c,
      [x, 0.792, 0.547],
      2,
      [
        [0, 0.084],
        [0.039, 0.092],
        [0.047, 0.093],
        [0.061, 0.063],
        [0.126, 0.064],
        [0.134, 0.053],
      ],
      f.n,
    );
    f.lathe(
      ash,
      [x, 0.792, 0.677],
      2,
      [
        [-0.023, 0.053],
        [0.015, 0.051],
      ],
      6,
    );
    f.lathe(
      brass,
      [x, 0.792, 0.689],
      2,
      [
        [0, 0.032],
        [0.026, 0.034],
      ],
      f.n,
    );
    if (f.near) {
      rim(f, brass, [x, 0.792, 0.648], 0.062, 0.007, 0.008, f.n, 2);
      f.print(chalk, red ? '+' : '-', x, 0.927, 0.516, 0.036);
    }
    // Hanging U of thick rubber cable with ferrules at both ends.
    const end = x + 0.061 * (red ? -1 : 1);
    f.tube(
      c,
      samplePath(
        [
          [x, 0.754, 0.643],
          [x + 0.014, 0.564, 0.747],
          [x + 0.028, 0.31, 0.776],
          [end, 0.247, 0.709],
          [end, 0.309, 0.532],
          [end, 0.391, 0.481],
        ],
        f.near ? 5 : 2,
      ),
      0.024,
      f.near ? 12 : 7,
    );
    f.lathe(
      nickel,
      [end, 0.403, 0.455],
      2,
      [
        [-0.021, 0.064],
        [0.041, 0.059],
        [0.062, 0.047],
      ],
      8,
    );
  }
  f.vents(0, 0.384, 0.468, 0.273, 0.165, 4);
  for (let s of sides) {
    for (let j of sides) f.pin(nickel, s * 0.603, 0.662 + 0.361 * j, 0.472, 0.019);
    const fan = new Construction(f.near, {});
    fan.vents(0, 0, 0, 0.42, 0.279, 7, dark);
    fan.serial(0.109, -0.235, 0.01);
    f.put(fan.g, [0.707 * s, 0.792, -0.013], (s * PI) / 2);
  }
  f.block(blackIron, [0, 1.159, 0], [1.502, 0.144, 1.008], 0.029);
  f.block(brushed, [0, 1.218, 0], [1.54, 0.065, 1.04], 0.017);
  const center = -0.162;
  f.block(coated(0.831), [center, 1.519, -0.196], [1.057, 0.581, 0.592], 0.071);
  f.block(brass, [center, 1.755, 0.016], [1.03, 0.043, 0.226], 0.017);
  f.block(rub, [center, 1.519, 0.086], [0.987, 0.446, 0.093], 0.02);
  f.block(dark, [center, 1.51, 0.128], [0.948, 0.421, 0.039], 0.014);
  dialFace(f, [-0.402, 1.524, 0.148], 0.184, 0.764, true);
  for (let i = 0; i < 3; i++) {
    const x = -0.113 + i * 0.132;
    push(f, [x, 1.587, 0.147], i === 1 ? warning : i === 2 ? ready : handle, 0.039);
    f.lathe(
      nickel,
      [x, 1.431, 0.147],
      2,
      [
        [0, 0.042],
        [0.024, 0.042],
        [0.037, 0.027],
      ],
      f.n,
    );
    const d = i === 0 ? -0.045 : 0.042;
    f.tube(
      brass,
      [
        [x, 1.431, 0.172],
        [x, 1.431 + d, 0.224],
      ],
      0.016,
      f.near ? 10 : 6,
    );
    f.oval(ink, [x, 1.431 + d, 0.224], [0.019, 0.019, 0.019], 9, 6);
  }
  f.block(blackIron, [-0.061, 1.799, -0.238], [0.334, 0.071, 0.279], 0.021);
  f.lathe(
    brass,
    [-0.061, 1.807, -0.238],
    1,
    [
      [0, 0.133],
      [0.06, 0.126],
      [0.093, 0.083],
      [0.097, 0.067],
    ],
    f.n,
  );
  f.pin(brushed, -0.061, 1.917, -0.238, 0.023, 1);
  plate(f, 'MORNING BELL', 0, 1.155, 0.558, 0.874, 0.113);
  f.block(blackIron, [0.526, 1.283, 0.021], [0.363, 0.15, 0.793], 0.037);
  for (let s of sides) {
    const x = 0.526 + s * 0.093;
    f.lathe(
      nickel,
      [x, 1.357, 0.031],
      0,
      [
        [-0.035, 0.118],
        [0.035, 0.118],
      ],
      f.n,
    );
    const arc = Array.from({ length: f.near ? 21 : 9 }, (_, i): V => {
      const a = (i / (f.near ? 20 : 8)) * 2.19 - 1.033;
      return [x, 1.357 + 0.242 * cos(a), 0.031 + 0.242 * sin(a)];
    });
    f.tube(brass, arc, 0.026, f.near ? 9 : 5);
    for (let p of [arc[0], arc.at(-1)!]) beam(f, brass, p, [x, 1.312, p[2]], 0.042, 0.044, 0.009);
    for (let j of sides) f.pin(iron, x, 1.358, 0.021 + 0.311 * j, 0.019, 1);
  }
  f.lathe(
    ash,
    [0.526, 1.357, 0.031],
    0,
    [
      [-0.154, 0.062],
      [0.154, 0.062],
    ],
    f.n,
  );
  if (f.near) {
    const back = new Construction(true, {});
    back.block(blackIron, [0, 0, 0], [1.203, 0.824, 0.024], 0.009);
    back.block(coated(0.89), [0, 0, 0.013], [1.171, 0.791, 0.02], 0.008);
    back.vents(-0.22, 0.156, 0.024, 0.444, 0.24, 7);
    back.serial(0.278, -0.221, 0.024);
    f.put(back.g, [0, 0.667, -0.503], PI);
  }
  f.orient();
}

function strike(f: Construction) {
  f.lathe(
    brass,
    [0, 0, 0],
    0,
    [
      [-0.056, 0.093],
      [0.056, 0.093],
    ],
    f.n,
  );
  f.lathe(
    brass,
    [0, 0, 0],
    1,
    [
      [0.067, 0.057],
      [0.128, 0.046],
      [0.361, 0.032],
      [0.438, 0.046],
      [0.462, 0.041],
    ],
    f.n,
  );
  for (let i = 0; i < 3; i++) rim(f, nickel, [0, 0.198 + i * 0.038, 0], 0.039, 0.007, 0.008, f.n);
  f.lathe(
    blackIron,
    [0, 0.403, 0],
    1,
    [
      [0, 0.046],
      [0.016, 0.056],
      [0.062, 0.057],
    ],
    f.n,
  );
  f.oval(handle, [0, 0.487, 0], [0.084, 0.101, 0.084], f.n, f.near ? 14 : 7);
  f.pin(creamTape, 0, 0.582, 0, 0.022, 1);
}
export const morningBell = mechanism(
  'morning-bell',
  'terminal',
  [1.583, 1.949, 1.631],
  15,
  morning,
  strike,
  (t) => [0.526, 1.357, 0.031, -0.706 + t * 1.733],
  0.654,
  0.421,
);

export function signalBox(a: Placement) {
  const { p } = a;
  if (p.look === 'leverframe' && (p.type === 'counter' || p.type === 'shelf')) {
    const count = max(p.w, p.d);
    for (let i = 0; i < count; i++)
      furnish(
        a,
        leverFrames[i % leverFrames.length],
        mixPaint(p.color ?? 0x627473, 0x3b514f, 0.67),
        2 * i - count + 1,
        0,
      );
    return true;
  }
  if (p.look === 'shipbell' && p.type === 'beacon') {
    a.yaw = p.rot ?? 0;
    furnish(a, bells, 0x3a5857);
    return true;
  }
  if (p.type === 'terminal' && (p.look === 'ignition' || p.look === 'bell')) {
    const start = p.look === 'ignition';
    if (start && a.chapter === 'ch1') a.yaw = PI / 2;
    a.lamp = start ? [-0.683, -0.112] : [0.803, -0.332];
    mount(a, start ? ignition : morningBell, start ? 0x446465 : 0xccc2a1);
    return true;
  }
  return false;
}

// A two-metre section is an independently numbered bank. The
// signalman's desk then grows in either direction along the room.
const shafts = [
  industrial(0x8f3127),
  industrial(0x22343d),
  industrial(0xb0863c),
  industrial(0x305575),
  industrial(0x952f20),
];
function selector(f: Construction, k: number) {
  const c = shafts[(k + floor(k / 5)) % 5];
  f.lathe(
    ash,
    [0, 0, 0],
    0,
    [
      [-0.071, 0.093],
      [0.071, 0.093],
    ],
    f.n,
  );
  profile(f, c, c, 0, 0.083, [
    [0.009, -0.068],
    [0.721, -0.033],
    [0.814, -0.047],
    [0.835, 0.043],
    [0.743, 0.035],
    [0, 0.068],
  ]);
  f.lathe(
    brushed,
    [0, 0.81, 0],
    1,
    [
      [-0.048, 0.036],
      [0.027, 0.058],
      [0.061, 0.044],
      [0.242, 0.033],
      [0.279, 0.049],
      [0.308, 0.037],
    ],
    f.n,
  );
  if (!f.near) return;
  f.lathe(
    brass,
    [0, 0.876, 0],
    1,
    [
      [-0.022, 0.059],
      [0.004, 0.059],
    ],
    f.n,
  );
  f.block(iron, [0, 0.654, 0.066], [0.127, 0.146, 0.052], 0.014);
  f.block(warm, [0, 0.653, 0.095], [0.103, 0.127, 0.014], 0.007);
  const num = String(1 + k);
  f.print(ink, num, 0, 0.656, 0.104, num.length > 1 ? 0.046 : 0.069);
  f.pin(brass, 0, 0.705, 0.104, 0.007);
  f.tube(
    ash,
    [
      [0.044, 0.102, -0.032],
      [0.057, 0.309, -0.049],
      [0.052, 0.79, -0.071],
      [0.039, 0.866, -0.128],
      [0.033, 1.021, -0.097],
    ],
    0.014,
    7,
  );
  f.tube(
    brushed,
    [
      [0.041, 0.817, -0.008],
      [0.068, 0.803, -0.076],
      [0.053, 0.829, -0.088],
    ],
    0.017,
    8,
  );
  f.lathe(
    nickel,
    [0, 0.516, 0],
    0,
    [
      [-0.046, 0.014],
      [0.064, 0.014],
    ],
    7,
  );
}
function blockShelf(f: Construction, k: number) {
  f.block(blackIron, [0, 0.077, 0], [1.991, 0.154, 1.591], 0.027);
  f.block(ash, [0, 0.418, 0.011], [1.917, 0.626, 1.454], 0.041);
  const face = timber(0x604029);
  f.block(coated(0.72), [0, 0.437, 0.742], [1.903, 0.492, 0.042], 0.019);
  for (let sign of sides) {
    const x = sign * 0.458;
    f.block(blackIron, [x, 0.434, 0.765], [0.816, 0.403, 0.018], 0.009);
    f.block(coated(0.832), [x, 0.435, 0.774], [0.791, 0.381, 0.015], 0.006);
    if (f.near) {
      f.vents(x, 0.373, 0.787, 0.604, 0.131, 4, ash);
      staple(f, [x - 0.147, 0.542, 0.78], [x + 0.147, 0.542, 0.78], [0, 0, 0.051], brushed, 0.013);
      for (let s of sides)
        for (let h of sides) f.pin(nickel, x + s * 0.352, 0.427 + h * 0.144, 0.784, 0.011);
    }
    f.block(blackIron, [0.946 * sign, 0.448, -0.519], [0.087, 0.673, 0.383], 0.017);
  }
  f.block(ash, [0, 0.765, 0.064], [1.99, 0.118, 1.433], 0.027);
  f.block(edge, [0, 0.737, 0.783], [1.98, 0.061, 0.029], 0.006);
  // Upright block shelf and brass instruments.
  f.block(face, [0, 0.984, -0.527], [1.995, 0.445, 0.503], 0.036);
  f.block(blackIron, [0, 0.979, -0.274], [1.923, 0.391, 0.038], 0.018);
  f.block(timber(0x795435), [0, 0.981, -0.258], [1.872, 0.34, 0.041], 0.015);
  f.block(timber(0x946036), [0, 1.184, -0.503], [1.998, 0.079, 0.546], 0.017);
  const numberPlate = (i: number) => String(i + 1).padStart(2, '0');
  for (let j = 0; j < 5; j++) {
    const x = (j - 2) * 0.362,
      n = k * 5 + j;
    // Split quadrant. The catches travel inside the slot.
    f.block(rub, [x, 0.831, 0.248], [0.278, 0.037, 0.819], 0.018);
    f.block(gasket, [x, 0.861, 0.268], [0.121, 0.024, 0.741]);
    for (let s of sides) {
      const ax = x + s * 0.102;
      const g = new Supply(f.near);
      g.lathe(
        nickel,
        [0, 0, 0],
        0,
        [
          [-0.014, 0.035],
          [0.022, 0.045],
        ],
        8,
      );
      f.put(g.g, [ax, 0.939, 0.239], s === 1 ? 0 : PI);
      f.block(ash, [ax, 0.9, 0.233], [0.067, 0.147, 0.664], 0.013);
      profile(f, brushed, brushed, ax, 0.068, [
        [0.889, -0.104],
        [0.926, -0.103],
        [1.021, 0.063],
        [1.053, 0.198],
        [1.035, 0.361],
        [0.93, 0.547],
        [0.883, 0.572],
      ]);
      if (f.near) {
        f.pin(iron, ax, 0.857, 0.619, 0.017, 1);
        f.pin(iron, ax, 0.857, -0.121, 0.017, 1);
      }
    }
    const h = new Construction(f.near, {});
    selector(h, n);
    f.put(h.g, [x, 0.891, 0.232], 0, [0.371, -0.305, -0.295, 0.491, -0.299, 0.029, -0.315][n % 7]);
    if ((n + 2) % 3 === 0) {
      f.lathe(
        brass,
        [x, 1.026, -0.232],
        2,
        [
          [-0.044, 0.122],
          [0.009, 0.123],
        ],
        f.n,
      );
      dialFace(f, [x, 1.026, -0.216], 0.111, 1.991 - (n % 8) * 0.431, n % 2 === 0);
    } else {
      f.block(brass, [x, 0.966, -0.232], [0.259, 0.171, 0.029], 0.014);
      f.block(ink, [x, 0.982, -0.213], [0.213, 0.108, 0.012]);
      f.print(chalk, numberPlate(n), x, 0.979, -0.205, 0.082);
      for (let s of sides)
        push(f, [x + s * 0.042, 1.121, -0.223], s < 0 !== !!(n % 2) ? handle : ready, 0.023);
    }
  }
  f.block(ink, [0, 0.848, 0.719], [1.846, 0.044, 0.111], 0.016);
  if (f.near)
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.362;
      f.stamp(brass, x, 0.872, 0.714, 0.216, 0.071, true);
      f.print(iron, numberPlate(k * 5 + i), x, 0.874, 0.715, 0.042, true);
    }
  f.orient();
}
export const leverFrames = Array.from({ length: 6 }, (_, k) =>
  spec(
    'interlocking-' + k,
    ['counter', 'shelf'],
    {},
    17,
    form('bank', [0, 1.025, 0], [2, 2.05, 1.807], (f) => blockShelf(f, k)),
  ),
);

// Cast bronze ship's bell on a mortised oak yoke. The rope is three
// separate strands twisting about the same slightly bent centreline.
function watch(f: Construction) {
  const c = timber(0x73482b);
  footing(f, 1.323, 1.302, 0.096, blackIron);
  f.block(coated(0.779), [0, 0.294, 0], [1.161, 0.436, 1.073], 0.053);
  f.block(ash, [0, 0.557, 0], [1.236, 0.087, 1.126], 0.024);
  f.block(blackIron, [0, 0.316, 0.539], [0.912, 0.258, 0.042], 0.015);
  f.block(coated(), [0, 0.317, 0.566], [0.867, 0.219, 0.034], 0.016);
  f.block(brass, [0, 0.317, 0.587], [0.602, 0.147, 0.014], 0.006);
  f.print(ink, '1897', 0, 0.319, 0.597, 0.079);
  const w = timber(0x996545);
  for (let s of sides) {
    const x = s * 0.463;
    f.block(c, [x, 1.339, 0], [0.157, 1.538, 0.178], 0.02);
    f.block(ash, [x, 0.667, 0], [0.205, 0.184, 0.458], 0.015);
    for (let d of sides) {
      beam(f, iron, [x, 0.605, 0.433 * d], [x, 1.104, d * 0.057], 0.078, 0.066, 0.014);
      f.pin(nickel, x, 0.772, 0.164 * d, 0.032, 1);
      f.block(ash, [x, 1.061, 0.099 * d], [0.153, 0.093, 0.041], 0.009);
      f.lathe(
        brass,
        [x, 1.061, 0.117 * d],
        2,
        [
          [-0.021, 0.029],
          [0.023, 0.031],
        ],
        f.n,
      );
    }
    f.block(w, [x, 1.849, 0], [0.173, 0.211, 0.182], 0.009);
    beam(f, w, [0.184 * s, 1.955, 0], [x, 1.659, 0], 0.071, 0.098, 0.016);
    for (let y of [1.664, 1.796, 1.957]) {
      f.lathe(
        blackIron,
        [x, y, 0],
        2,
        [
          [-0.143, 0.022],
          [0.116, 0.028],
        ],
        8,
      );
      f.lathe(
        brass,
        [x, y, 0.123],
        2,
        [
          [-0.014, 0.031],
          [0.007, 0.031],
        ],
        6,
      );
    }
    f.block(ash, [x, 2.058, 0], [0.19, 0.059, 0.192], 0.014);
  }
  f.block(c, [0, 1.961, 0], [1.197, 0.166, 0.182], 0.016);
  f.block(brass, [0, 1.869, 0], [0.259, 0.041, 0.196], 0.009);
  f.lathe(
    ash,
    [0, 1.829, 0],
    1,
    [
      [-0.121, 0.047],
      [0.219, 0.031],
    ],
    f.n,
  );
  f.lathe(
    blackIron,
    [0, 2.033, 0],
    1,
    [
      [0, 0.054],
      [0.063, 0.054],
    ],
    6,
  );
  f.lathe(
    brass,
    [0, 1.23, 0],
    1,
    [
      [0, 0.313],
      [0.016, 0.32],
      [0.037, 0.317],
      [0.049, 0.301],
      [0.078, 0.281],
      [0.124, 0.25],
      [0.211, 0.214],
      [0.307, 0.192],
      [0.397, 0.188],
      [0.436, 0.169],
      [0.479, 0.092],
      [0.512, 0.077],
      [0.519, 0.071],
      [0.52, 0.011],
      [0.408, 0.012],
      [0.391, 0.138],
      [0.207, 0.164],
      [0.078, 0.236],
      [0.033, 0.266],
      [0.003, 0.281],
    ],
    f.near ? 54 : 19,
    false,
    true,
  );
  for (let [y, r] of [
    [1.256, 0.319],
    [1.317, 0.275],
    [1.343, 0.259],
    [1.526, 0.191],
    [1.632, 0.185],
  ])
    rim(f, brass, [0, y, 0], r, 0.006, 0.009, f.near ? 44 : 14);
  f.lathe(
    rust,
    [0, 1.43, 0],
    1,
    [
      [-0.262, 0.026],
      [0.291, 0.031],
    ],
    f.n,
  );
  f.oval(cap, [0, 1.18, 0], [0.068, 0.087, 0.067], f.n, f.near ? 12 : 6);
  const strand: Paint = [0xab936a, M.canvas];
  const path = samplePath(
    [
      [0, 1.133, 0],
      [0.013, 1.047, 0.018],
      [-0.015, 0.91, 0.022],
      [-0.046, 0.763, 0.009],
    ],
    f.near ? 25 : 3,
  );
  if (f.near)
    for (let i = 0; i < 3; i++) {
      f.tube(
        i === 1 ? canvas(0xa67b4c) : strand,
        path.map(([x, y, z], j): V => [
          x + 0.012 * cos(j * 0.513 + (tau * i) / 3),
          y,
          z + 0.012 * sin(j * 0.513 + (tau * i) / 3),
        ]),
        0.0123,
        7,
      );
    }
  else f.tube(strand, path, 0.024, 7);
  f.lathe(
    strand,
    [-0.041, 0.774, 0.013],
    1,
    [
      [-0.047, 0.045],
      [-0.022, 0.058],
      [0.024, 0.058],
      [0.049, 0.031],
    ],
    f.n,
  );
  // Pictogram on the instruction board behind the hammer.
  const board = new Construction(f.near, {});
  board.block(blackIron, [0, 0, 0], [0.383, 0.325, 0.046], 0.013);
  board.block(warm, [0, 0, 0.026], [0.366, 0.313, 0.022], 0.007);
  const icon: V[] = [
    [-0.068, -0.046, 0.041],
    [-0.046, -0.017, 0.041],
    [-0.036, 0.039, 0.041],
    [-0.012, 0.055, 0.041],
    [0.012, 0.055, 0.041],
    [0.036, 0.039, 0.041],
    [0.046, -0.017, 0.041],
    [0.068, -0.046, 0.041],
  ];
  board.contour(ink, icon, [0, 0, 1]);
  board.oval(blackIron, [0, -0.063, 0.043], [0.018, 0.018, 0.009], 11, 5);
  rim(board, red, [0, 0, 0.049], 0.107, 0.014, 0.011, f.near ? 32 : 16, 2);
  beam(board, red, [-0.073, 0.074, 0.053], [0.073, -0.074, 0.053], 0.021, 0.019);
  for (let s of sides) for (let d of sides) board.pin(iron, 0.164 * s, 0.13 * d, 0.04, 0.009);
  f.put(board.g, [-0.464, 1.419, 0.127], -0.114, 0.02, -0.081);
  f.orient();
}
export const bells = spec(
  'deck-bell',
  ['beacon'],
  {},
  14,
  form('ship', [0, 1.078, 0], [1.346, 2.156, 1.321], watch),
);
