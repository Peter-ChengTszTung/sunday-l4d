import { spec, form, Construction, furnish, coated, glass, lit, type Placement } from './surfaces';
import { nickel, brushed, pitch } from './joinery';
import { M, mixPaint, samplePath, type V } from '../realism/forge';
import { Supply, ink, iron, graphite, brass, rub, chalk, plastic, sides } from '../realism/supply';

const { sin, cos, PI } = Math;
import { industrial, blackIron, ash, scaleRust } from './bogie';

import { staple } from './hillline';

const tau = 2 * PI;
const red = industrial(0xa43a2f);
import { mechanism, mount } from './articulate';
import { chevrons } from '../realism/closures';
import { retro, creamTape } from './roadworks';

import { push, dialFace } from './panel';
const warning = retro(0xd59a29),
  handle = industrial(0xaf3824),
  ready = lit(0x47a881);
import { footing } from './switchgear';
import { rim } from './reservoirs';

import { socket, turnwheel } from './piping';
const chalkwhite = plastic(0xc8c7b2),
  panel = plastic(0x222a29),
  cold = industrial(0x1f5660);

// Pairs of sealed accumulators rest on a drip tray. All posts line up
// with the plugs on their insulated leads, including the return run.
function bank(f: Construction) {
  footing(f, 1.687, 1.293, 0.111, [0x666761, M.stone]);
  f.block(blackIron, [0, 0.142, 0], [1.578, 0.121, 1.158], 0.021);
  for (let q of sides) {
    const x = q * 0.369;
    for (let s of sides) {
      const z = 0.273 * s - 0.031;
      f.block(rub, [x, 0.387, z], [0.667, 0.389, 0.507], 0.021);
      f.block(panel, [x, 0.425, z], [0.643, 0.379, 0.493], 0.019);
      f.block(ash, [x, 0.596, z], [0.667, 0.042, 0.525], 0.009);
      f.block(panel, [x, 0.635, z], [0.664, 0.071, 0.517], 0.015);
      f.block(ink, [x, 0.683, z], [0.518, 0.04, 0.144], 0.013);
      if (f.near) {
        for (let j = 0; j < 6; j++)
          f.lathe(
            chalkwhite,
            [x + (j - 2.5) * 0.081, 0.702, z],
            1,
            [
              [-0.011, 0.034],
              [0.01, 0.035],
            ],
            9,
          );
        for (let j = 0; j < 6; j++)
          f.block(
            blackIron,
            [x + (j - 2.5) * 0.101, 0.381, z + 0.255],
            [0.019, 0.293, 0.029],
            0.006,
          );
      }
      for (let p of sides) {
        const xx = x + p * 0.223;
        f.lathe(
          p < 0 ? red : pitch,
          [xx, 0.706, z + 0.159],
          1,
          [
            [-0.052, 0.056],
            [0.031, 0.059],
          ],
          f.n,
        );
        f.lathe(
          brushed,
          [xx, 0.738, z + 0.159],
          1,
          [
            [-0.006, 0.035],
            [0.039, 0.032],
          ],
          f.n,
        );
        f.lathe(
          brass,
          [xx, 0.773, z + 0.159],
          1,
          [
            [-0.016, 0.025],
            [0.016, 0.025],
          ],
          6,
        );
        if (f.near) f.print(chalk, p > 0 ? '-' : '+', xx + 0.082, 0.671, z + 0.158, 0.044, true);
      }
      f.block(red, [x, 0.505, z + 0.264], [0.491, 0.112, 0.016], 0.006);
      f.print(chalk, '12 V - 120', x, 0.507, z + 0.274, 0.05);
    }
    f.block(iron, [q * 0.756, 0.437, -0.367], [0.072, 0.524, 0.327], 0.014);
    f.block(coated(), [q * 0.767, 0.487, 0.097], [0.048, 0.637, 0.741], 0.014);
    f.block(ash, [q * 0.765, 0.78, 0.059], [0.091, 0.037, 1.017], 0.011);
    if (f.near) for (let z of [-0.303, 0.332]) f.pin(nickel, q * 0.763, 0.8, z, 0.022, 1);
    for (let p of sides) {
      const v = x + p * 0.223;
      const arc = p * q < 0 ? 0.06 : 0.11;
      f.tube(
        p < 0 ? handle : rub,
        samplePath(
          [
            [v, 0.751, 0.401],
            [v + 0.052 * p, 0.797, 0.311],
            [v + 0.045 * p, 0.79 + arc, 0.184],
            [v, 0.749, -0.146],
            [v - 0.051 * p, 0.799, -0.282],
            [v - 0.084 * p, 0.83 + arc, -0.386],
            [v - 0.111 * p, 0.858, -0.397],
            [v - 0.101 * p, 0.773, -0.5],
          ],
          f.near ? 5 : 2,
        ),
        0.023,
        f.near ? 10 : 6,
      );
    }
  }
  // Busbar, charging indicator and retaining latch.
  f.block(coated(0.816), [0, 0.831, -0.479], [1.508, 0.379, 0.269], 0.047);
  f.block(blackIron, [0, 0.909, -0.331], [0.756, 0.189, 0.042], 0.014);
  dialFace(f, [-0.206, 0.907, -0.311], 0.082, 0.83);
  dialFace(f, [-0.014, 0.907, -0.311], 0.082, -0.229);
  for (let i = 0; i < 3; i++)
    push(f, [0.116 + i * 0.079, 0.912, -0.31], i < 1 ? ready : i === 1 ? warning : rub, 0.028);
  f.block(ash, [0, 0.313, 0.544], [1.482, 0.337, 0.093], 0.024);
  f.block(coated(), [0, 0.347, 0.59], [1.389, 0.242, 0.044], 0.017);
  f.block(creamTape, [0, 0.348, 0.616], [0.589, 0.143, 0.015], 0.007);
  f.print(rub, '48 V', 0, 0.35, 0.629, 0.096);
  for (let s of sides) {
    staple(f, [s * 0.615, 0.347, 0.603], [s * 0.423, 0.347, 0.603], [0, 0, 0.061], nickel, 0.017);
    f.block(ash, [s * 0.724, 0.326, 0.517], [0.058, 0.343, 0.129], 0.008);
    f.pin(brass, s * 0.726, 0.438, 0.589, 0.023);
  }
  if (f.near) f.serial(0.537, 0.903, -0.339);
  f.orient();
}

export const backup = spec(
  'reserve',
  ['battery'],
  {},
  12,
  form('cells', [0, 0.531, 0], [1.695, 1.062, 1.42], bank),
);

function rail(f: Construction) {
  // Welded transport cradle with recessed fork slots.
  for (let s of sides) {
    const p = new Construction(f.near, {});
    for (let y of [0.018, 0.201]) p.block(ash, [0, y, 0], [1.826, 0.036, 0.189], 0.008);
    p.block(blackIron, [0, 0.106, 0], [1.729, 0.175, 0.112], 0.013);
    for (let i of sides) {
      p.block(ash, [0.447 * i, 0.115, 0.054], [0.346, 0.198, 0.105], 0.022);
      p.block(rub, [0.447 * i, 0.115, 0.11], [0.271, 0.111, 0.023], 0.009);
      if (i === 1 && f.near)
        for (let x of [-0.756, -0.667, 0.667, 0.756]) p.pin(nickel, x, 0.115, 0.056, 0.023);
    }
    f.put(p.g, [0, 0, s * 0.487], s < 0 ? PI : 0);
    f.block(iron, [s * 0.738, 0.124, 0], [0.229, 0.171, 1.024], 0.021);
    f.block(blackIron, [0, 0.19, s * 0.278], [1.512, 0.052, 0.41]);
  }
}
function controlPanel(f: Construction) {
  f.block(ash, [0, 0, 0], [0.653, 0.511, 0.113], 0.029);
  f.block(ink, [0, 0.039, 0.067], [0.581, 0.381, 0.037], 0.013);
  f.block(graphite, [0, 0.046, 0.087], [0.539, 0.343, 0.018], 0.007);
  dialFace(f, [-0.117, 0.097, 0.097], 0.105, 0.696, true);
  f.block(iron, [0.109, 0.142, 0.114], [0.218, 0.089, 0.051], 0.007);
  f.block(glass(0x698161), [0.109, 0.142, 0.143], [0.192, 0.063, 0.016], 0.005);
  f.print(chalk, '0230', 0.11, 0.141, 0.155, 0.041);
  push(f, [0.056, 0.013, 0.113], ready, 0.043);
  push(f, [0.174, 0.013, 0.113], warning, 0.04);
  for (let i = 0; i < 6; i++)
    f.block(
      i === 1 || i === 4 ? brass : rub,
      [-0.196 + i * 0.078, -0.081, 0.117],
      [0.045, 0.035, 0.047],
      0.006,
    );
  if (f.near) {
    f.serial(-0.184, -0.193, 0.059);
    f.stamp(brass, 0.137, -0.193, 0.059, 0.191, 0.067);
    f.print(ink, '32 A', 0.136, -0.192, 0.063, 0.043);
    for (let s of sides) for (let d of sides) f.pin(brushed, 0.288 * s, 0.213 * d, 0.059, 0.014);
  }
}

// Louvered cover, maintenance panels, exhaust and sheathed connectors.
function enclosure(f: Construction) {
  rail(f);
  f.block(iron, [0, 0.263, 0], [1.708, 0.148, 1.091], 0.034);
  f.block(coated(0.82), [0, 0.762, 0], [1.686, 0.938, 1.044], 0.064);
  for (let s of sides) {
    const x = s * 0.417;
    for (let k of sides) {
      const z = 0.532 * k;
      f.block(ash, [x, 0.729, z], [0.736, 0.771, 0.041], 0.02);
      f.block(coated(), [x, 0.729, z + 0.021 * k], [0.701, 0.727, 0.034], 0.016);
      if (f.near) {
        for (let d of sides) {
          f.block(
            blackIron,
            [x + s * 0.345, 0.712 + d * 0.213, z + 0.019 * k],
            [0.065, 0.108, 0.058],
            0.012,
          );
          f.lathe(
            brushed,
            [x + s * 0.341, 0.712 + d * 0.213, z + 0.05 * k],
            1,
            [
              [-0.056, 0.018],
              [0.056, 0.018],
            ],
            10,
          );
          f.pin(ash, x + s * 0.286, 0.712 + d * 0.299, z + 0.049 * k, 0.014);
        }
      }
    }
    const g = new Construction(f.near, {});
    g.vents(0, 0.818, 0, 0.761, 0.489, 11, coated(0.783));
    g.vents(0, 0.417, 0, 0.475, 0.117, 3, ash);
    g.block(coated(), [0, 1.07, 0.031], [0.794, 0.059, 0.11], 0.013);
    if (f.near) {
      for (let t of sides) {
        g.block(brass, [t * 0.333, 0.422, 0.019], [0.089, 0.115, 0.042], 0.012);
        g.pin(ink, t * 0.333, 0.421, 0.041, 0.021);
      }
    }
    f.put(g.g, [s * 0.846, 0, 0], (s * PI) / 2);
    if (f.near) {
      const rear = new Construction(true, {});
      rear.vents(0, 0.173, 0.021, 0.487, 0.236, 7, coated(0.746));
      rear.block(blackIron, [0, -0.127, 0.043], [0.149, 0.159, 0.056], 0.009);
      rear.lathe(
        nickel,
        [0, -0.126, 0.069],
        2,
        [
          [0, 0.055],
          [0.039, 0.055],
        ],
        rear.n,
      );
      rear.block(iron, [0.036, -0.123, 0.107], [0.113, 0.039, 0.032], 0.012);
      f.put(rear.g, [x, 0.711, -0.548], PI);
    }
  }
  f.block(blackIron, [0, 1.203, 0], [1.767, 0.084, 1.144], 0.032);
  f.block(coated(), [0, 1.253, 0], [1.788, 0.096, 1.17], 0.037);
  for (let x of [-0.666, -0.531, -0.392, -0.261, -0.129]) {
    f.block(coated(1.06), [x, 1.295, -0.017], [0.049, 0.045, 0.89], 0.017);
  }
  f.vents(-0.403, 0.849, 0.574, 0.526, 0.335, 8, coated(0.879));
  f.block(blackIron, [-0.411, 0.537, 0.572], [0.544, 0.119, 0.02], 0.006);
  f.print(chalk, 'G - 14', -0.41, 0.54, 0.586, 0.068);
  const screen = new Construction(f.near, {});
  controlPanel(screen);
  f.put(screen.g, [0.422, 0.841, 0.61]);
  // A bent upward exhaust is kept narrow above the gameplay cover height.
  f.lathe(
    ash,
    [0.582, 1.302, -0.251],
    1,
    [
      [-0.031, 0.152],
      [0.031, 0.154],
      [0.034, 0.099],
      [0.071, 0.098],
    ],
    f.n,
  );
  f.lathe(
    blackIron,
    [0.582, 1.365, -0.251],
    1,
    [
      [0, 0.067],
      [0.279, 0.063],
      [0.287, 0.053],
      [0.291, 0.052],
      [0.278, 0.045],
      [0.032, 0.046],
    ],
    f.n,
    false,
    true,
  );
  f.lathe(
    ink,
    [0.582, 1.341, -0.251],
    1,
    [
      [0.066, 0.057],
      [0.189, 0.057],
    ],
    f.n,
  );
  const lid = new Supply(f.near);
  lid.lathe(
    scaleRust,
    [0, 0, 0],
    1,
    [
      [-0.009, 0.09],
      [0.012, 0.09],
    ],
    f.n,
  );
  f.put(lid.g, [0.639, 1.733, -0.251], 0, 0, -1.26);
  f.block(ash, [0.653, 1.662, -0.25], [0.044, 0.067, 0.079], 0.01);
  f.lathe(
    brass,
    [0.664, 1.671, -0.25],
    2,
    [
      [-0.053, 0.012],
      [0.053, 0.012],
    ],
    8,
  );
  for (let x of [-0.748, 0.723])
    staple(f, [x, 1.275, -0.124], [x, 1.275, 0.122], [0, 0.125, 0], brushed, 0.02);
  f.lathe(
    coated(0.74),
    [0.314, 1.301, 0.226],
    1,
    [
      [-0.027, 0.194],
      [0.042, 0.186],
      [0.064, 0.108],
    ],
    f.n,
  );
  f.lathe(
    nickel,
    [0.314, 1.357, 0.226],
    1,
    [
      [-0.015, 0.083],
      [0.034, 0.084],
    ],
    12,
  );
  // Socket rail with one jumper left plugged into the side panel.
  for (let i = 0; i < 3; i++) {
    const x = 0.183 + i * 0.224;
    f.lathe(
      i === 0 ? handle : ash,
      [x, 0.498, 0.574],
      2,
      [
        [-0.04, 0.087],
        [0.038, 0.084],
        [0.067, 0.079],
      ],
      f.n,
    );
    f.lathe(
      ink,
      [x, 0.498, 0.637],
      2,
      [
        [0, 0.048],
        [0.009, 0.048],
      ],
      f.n,
    );
    if (i > 0 && f.near)
      for (let j = 0; j < 3; j++) {
        const a = (tau * j) / 3;
        f.lathe(
          brass,
          [x + 0.026 * sin(a), 0.498 + 0.026 * cos(a), 0.644],
          2,
          [
            [0, 0.007],
            [0.007, 0.007],
          ],
          7,
        );
      }
  }
  f.lathe(
    ash,
    [0.183, 0.498, 0.645],
    2,
    [
      [-0.008, 0.058],
      [0.049, 0.058],
      [0.072, 0.046],
    ],
    f.n,
  );
  const path = samplePath(
    [
      [0.183, 0.498, 0.699],
      [0.167, 0.462, 0.788],
      [0.105, 0.247, 0.799],
      [-0.175, 0.142, 0.778],
      [-0.38, 0.093, 0.803],
      [-0.582, 0.073, 0.772],
      [-0.681, 0.156, 0.702],
      [-0.644, 0.367, 0.622],
      [-0.593, 0.418, 0.587],
    ],
    f.near ? 5 : 2,
  );
  f.tube(rub, path, 0.029, f.near ? 11 : 6);
  f.lathe(
    brass,
    [-0.577, 0.42, 0.574],
    2,
    [
      [-0.013, 0.046],
      [0.049, 0.041],
    ],
    8,
  );
  f.lathe(
    red,
    [-0.577, 0.42, 0.604],
    2,
    [
      [0, 0.037],
      [0.036, 0.037],
    ],
    f.n,
  );
  if (f.near) {
    chevrons(f, 0, 0.273, 0.563, 0.971, 0.07, 0.136, warning, blackIron);
    for (let x of [-0.698, 0.692]) f.pin(nickel, x, 0.262, 0.546, 0.02);
    f.serial(-0.261, 0.436, 0.574);
  }
  f.orient();
}
function twist(f: Construction) {
  f.lathe(
    blackIron,
    [0, 0, 0],
    1,
    [
      [-0.048, 0.064],
      [0.018, 0.071],
      [0.031, 0.093],
      [0.059, 0.094],
      [0.067, 0.082],
    ],
    f.n,
  );
  f.block(handle, [0, 0.077, 0], [0.181, 0.056, 0.051], 0.011);
  if (f.near) {
    f.pin(brass, 0, 0.108, 0, 0.018, 1);
    for (let j = 0; j < 19; j++) {
      const t = (tau * j) / 19;
      f.lathe(
        rub,
        [0.093 * sin(t), 0.047, 0.093 * cos(t)],
        1,
        [
          [-0.013, 0.007],
          [0.014, 0.007],
        ],
        6,
      );
    }
  }
}
export const powerSet = mechanism(
  'standby',
  'gen',
  [1.884, 1.852, 1.732],
  14,
  enclosure,
  twist,
  (t) => [0.314, 1.381 - 0.009 * t, 0.226, 0, -t * 7.836],
  0.175,
  0.561,
);

// Flood plant, separate cast volute and air-cooled drive. The
// discharge line leaves tangentially from the top of the spiral.
function bilge(f: Construction) {
  footing(f, 1.841, 1.647, 0.139);
  const x = 0.283,
    z = -0.124,
    h = 0.611;
  for (let q of sides) {
    f.block(blackIron, [q * 0.543, 0.185, -0.061], [0.594, 0.133, 0.992], 0.027);
    f.block(coated(0.685), [q * 0.418, 0.291, z], [0.542, 0.157, 0.495], 0.033);
    for (let p of sides) f.pin(brass, q * 0.669, 0.264, z + p * 0.311, 0.029, 1);
  }
  chevrons(f, 0, 0.084, 0.833, 1.712, 0.091, 0.177);
  // Finned induction motor and terminal housing.
  f.lathe(
    coated(0.823),
    [-0.347, h, z],
    0,
    [
      [-0.49, 0.253],
      [-0.411, 0.289],
      [0.247, 0.289],
      [0.356, 0.217],
      [0.44, 0.097],
    ],
    f.n,
  );
  f.lathe(
    iron,
    [-0.303, h, z],
    0,
    [
      [-0.064, 0.123],
      [0.426, 0.123],
    ],
    f.n,
  );
  f.lathe(
    brushed,
    [-0.694, h, z],
    0,
    [
      [-0.027, 0.294],
      [0.012, 0.312],
      [0.042, 0.313],
    ],
    f.n,
  );
  const n = f.near ? 25 : 12;
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n;
    const g = new Supply(f.near);
    g.block(coated(0.898), [0, 0.308, 0], [0.465, 0.081, 0.024], f.near ? 0.011 : 0);
    f.put(g.g, [-0.386, h, z], 0, a);
  }
  const fan = new Construction(f.near, {});
  fan.vents(0, 0, 0, 0.329, 0.284, 7, coated(0.826));
  f.put(fan.g, [-0.838, h, z], -PI / 2);
  f.block(ash, [-0.414, 0.934, -0.124], [0.441, 0.183, 0.411], 0.025);
  f.block(coated(), [-0.414, 1.045, -0.124], [0.462, 0.071, 0.453], 0.025);
  f.block(brass, [-0.409, 0.942, 0.087], [0.251, 0.095, 0.013], 0.006);
  f.print(ink, 'B-03', -0.406, 0.941, 0.097, 0.046);
  f.tube(
    rub,
    samplePath(
      [
        [-0.606, 0.957, -0.136],
        [-0.817, 0.889, -0.395],
        [-0.861, 0.547, -0.46],
        [-0.811, 0.221, -0.497],
        [-0.677, 0.154, -0.597],
        [-0.423, 0.154, -0.634],
        [-0.247, 0.179, -0.657],
        [-0.178, 0.081, -0.769],
      ],
      f.near ? 6 : 2,
    ),
    0.03,
    f.near ? 12 : 7,
  );
  // The spiral starts at the throat and swells to meet the upper elbow.
  f.lathe(
    coated(),
    [x, h, z],
    0,
    [
      [-0.258, 0.168],
      [-0.207, 0.298],
      [-0.178, 0.361],
      [0.152, 0.361],
      [0.193, 0.279],
      [0.217, 0.178],
    ],
    f.near ? 33 : 14,
  );
  const path: V[] = [],
    taper: number[] = [];
  for (let i = 0, c = f.near ? 39 : 17; i <= c; i++) {
    const t = i / c,
      a = tau * (t - 1) + 0.056,
      r = 0.176 + 0.173 * t;
    path.push([x, h + cos(a) * r, z + sin(a) * r]);
    taper.push(0.091 + 0.058 * t);
  }
  path.push([x, 0.964, 0.097], [x, 0.945, 0.253]);
  taper.push(0.149, 0.149);
  f.tube(coated(), path, taper, f.near ? 15 : 7);
  for (let s of sides) {
    rim(f, coated(0.775), [x + 0.146 * s, h, z], 0.334, 0.074, 0.044, f.near ? 32 : 15, 0);
    if (f.near)
      for (let i = 0; i < 12; i++) {
        const a = (tau * i) / 12;
        f.lathe(
          brushed,
          [x + s * 0.184, h + 0.35 * cos(a), z + 0.35 * sin(a)],
          0,
          [
            [-0.024, 0.024],
            [0.023, 0.024],
          ],
          6,
        );
      }
  }
  f.tube(
    cold,
    samplePath(
      [
        [x + 0.168, h, z],
        [0.672, h, z],
        [0.761, 0.502, z],
        [0.766, 0.244, z],
        [0.764, 0.112, z],
      ],
      f.near ? 6 : 3,
    ),
    0.135,
    f.n,
  );
  socket(f, [0.59, h, z], 0.135, 0, coated(0.85));
  f.lathe(
    cold,
    [0.762, 0.187, z],
    1,
    [
      [-0.045, 0.179],
      [0.041, 0.172],
    ],
    f.n,
  );
  socket(f, [x, 0.946, 0.246], 0.142, 2, coated());
  f.tube(
    cold,
    samplePath(
      [
        [x, 0.945, 0.231],
        [x, 0.944, 0.432],
        [x, 0.887, 0.579],
        [x, 0.611, 0.659],
        [x, 0.127, 0.657],
      ],
      f.near ? 5 : 2,
    ),
    0.138,
    f.near ? 17 : 9,
  );
  socket(f, [x, 0.278, 0.657], 0.135, 1);
  f.lathe(
    ash,
    [x, 0.964, 0.441],
    1,
    [
      [-0.128, 0.167],
      [0.074, 0.159],
      [0.116, 0.121],
      [0.146, 0.104],
    ],
    f.n,
  );
  f.lathe(
    brass,
    [x, 1.081, 0.441],
    1,
    [
      [0, 0.063],
      [0.127, 0.056],
    ],
    f.n,
  );
  f.lathe(
    nickel,
    [x, 1.17, 0.441],
    1,
    [
      [-0.014, 0.028],
      [0.126, 0.031],
    ],
    f.n,
  );
  // The gauge is clear of the handwheel at full travel.
  f.lathe(
    brass,
    [-0.442, 0.789, 0.286],
    1,
    [
      [-0.649, 0.067],
      [0.197, 0.062],
    ],
    f.n,
  );
  f.lathe(
    coated(),
    [-0.44, 0.248, 0.284],
    1,
    [
      [-0.113, 0.132],
      [0.12, 0.124],
    ],
    f.n,
  );
  f.lathe(
    ash,
    [-0.442, 1.111, 0.283],
    2,
    [
      [-0.087, 0.168],
      [0.095, 0.169],
    ],
    f.n,
  );
  dialFace(f, [-0.442, 1.111, 0.371], 0.164, 1.113, true);

  f.block(coated(), [-0.441, 0.586, 0.374], [0.337, 0.283, 0.171], 0.022);
  f.block(blackIron, [-0.441, 0.586, 0.469], [0.309, 0.239, 0.042], 0.014);
  f.block(graphite, [-0.441, 0.627, 0.501], [0.259, 0.097, 0.027], 0.007);
  f.print(ready, '0047', -0.438, 0.626, 0.518, 0.054);
  push(f, [-0.505, 0.519, 0.491], handle, 0.042);
  push(f, [-0.366, 0.519, 0.491], ready, 0.042);
  if (f.near) {
    staple(f, [0.643, 0.151, -0.692], [0.374, 0.155, -0.728], [0, 0.105, 0], brushed, 0.019);
  }
  // Amber beacon on the motor's terminal box.
  const [bx, by, bz] = beacon;
  f.lathe(
    blackIron,
    beacon,
    1,
    [
      [-0.197, 0.098],
      [-0.131, 0.101],
      [-0.098, 0.089],
    ],
    f.n,
  );
  f.lathe(
    lit(0xdc742a),
    beacon,
    1,
    [
      [-0.097, 0.079],
      [0.039, 0.078],
      [0.083, 0.052],
      [0.088, 0.027],
    ],
    f.n,
  );
  for (let j = 0; j < 4; j++) {
    const a = (j * PI) / 2;
    f.lathe(
      brushed,
      [bx + 0.081 * cos(a), by, bz + 0.081 * sin(a)],
      1,
      [
        [-0.124, 0.008],
        [0.077, 0.008],
      ],
      6,
    );
  }
  rim(f, ash, [bx, by + 0.074, bz], 0.082, 0.014, 0.009, f.n);
  f.orient();
}
const beacon: V = [-0.413, 1.255, -0.124];
export const sump = mechanism(
  'bilge',
  'gen',
  [1.949, 1.568, 1.842],
  15,
  bilge,
  (f) => turnwheel(f, 0.26, handle),
  (t) => [0.283, 1.267 - 0.025 * t, 0.441, 0, -tau * 1.41 * t],
  0.42,
  0.929,
);
export function standby(a: Placement) {
  const { p } = a;
  if (p.type === 'battery') {
    furnish(a, backup, 0x535c66);
    return true;
  }
  if (p.type !== 'gen' || (p.look && p.look !== 'bilgepump')) return false;
  const drain = p.look === 'bilgepump';
  if (drain) a.fixtures = [[beacon, 1.4, 0xffa94d]];
  a.lamp = drain ? [-0.737, -0.593] : [-0.737, -0.673];
  mount(
    a,
    drain ? sump : powerSet,
    drain ? 0x2d6e73 : mixPaint(p.color ?? 0xe29b33, 0x71583e, 0.372),
  );
  return true;
}
