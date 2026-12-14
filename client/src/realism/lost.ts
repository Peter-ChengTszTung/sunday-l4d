// Items that change hands during a campaign. Maintain the same anchor on
// a surface, in a display, or while being carried between objectives.
import { admission, power, shutoff } from './mission-supplies';
import { M, tau, tint, type Paint, type V } from './forge';
import {
  Supply,
  brass,
  iron,
  graphite,
  paper,
  chalk,
  plastic,
  ink,
  rub,
  strip,
  sides,
} from './supply';
import { oxide, machined, varnish } from './workshop';
import { canvas, steel, rubber, leather } from './garments';
const { cos, sin, PI } = Math;
const gilt = strip(0xe79b36);
export function vessel(f: Supply, jug: boolean) {
  const red = jug ? 0xdfd5b2 : 0xb83928;
  const body = jug ? plastic(red) : oxide(red);
  const trim = jug ? plastic(0x354963) : oxide(0x833025);
  f.loft(
    body,
    [
      [0, 0.121, 0.082, 0, 0, 0.397],
      [0.011, 0.131, 0.089, 0, 0, 0.401],
      [0.03, 0.133, 0.088, 0, 0, 0.38],
      [0.051, 0.127, 0.086, 0, 0, 0.344],
      [0.257, 0.13, 0.086, 0, 0, 0.376],
      [0.273, 0.129, 0.088, 0, 0, 0.392],
      [0.286, 0.126, 0.085, 0, 0, 0.433],
      [0.306, 0.111, 0.066, 0, 0, 0.477],
      [0.319, 0.078, 0.053, 0.019, 0, 0.5],
    ],
    f.near ? 32 : 14,
  );
  const c = jug ? 0x496972 : 0xc74c31;
  for (const s of sides) {
    if (jug) {
      f.block(paper(c), [0, 0.147, 0.087 * s], [0.171, 0.141, 0.003], 0.001);
      f.stamp(chalk, 0, 0.163, 0.089 * s, 0.159, 0.064);
      f.print(ink, 'AQUA', 0, 0.173, 0.0898 * s, 0.028, false, s);
      f.print(ink, 'RESERVE', 0, 0.144, 0.0898 * s, 0.013, false, s);
    } else {
      f.block(trim, [0, 0.151, 0.086 * s], [0.091, 0.082, 0.009], 0.004);
      for (const k of sides)
        for (const j of sides)
          f.tube(
            body,
            [
              [k * 0.024, 0.152 + j * 0.025, 0.086 * s],
              [k * 0.092, 0.155 + j * 0.096, 0.087 * s],
            ],
            0.009,
            f.near ? 10 : 5,
          );
      f.print(chalk, 'FUEL', 0, 0.154, 0.0913 * s, 0.018, false, s);
      f.print(chalk, '07', 0, 0.134, 0.0913 * s, 0.011, false, s);
    }
    f.block(gilt, [0, 0.241, 0.089 * s], [0.099, 0.017, 0.003], 0.001);
    f.block(trim, [0.131 * s, 0.118, 0], [0.005, 0.084, 0.094], 0.002);
  }
  for (const k of [-1, 0, 1]) {
    const z = k * 0.038;
    f.cord(
      body,
      [
        [-0.028, 0.312, z],
        [-0.034, 0.361, z],
        [-0.013, 0.383, z],
        [0.089, 0.382, z],
        [0.11, 0.358, z],
        [0.096, 0.298, z],
      ],
      0.0138,
    );
  }
  f.lathe(
    trim,
    [-0.082, 0.293, 0],
    1,
    [
      [0, 0.034],
      [0.027, 0.031],
      [0.032, 0.037],
      [0.052, 0.037],
      [0.056, 0.032],
    ],
    f.n,
  );
  if (f.near)
    for (let i = 0; i < 14; i++) {
      const a = (i * tau) / 14;
      f.block(
        graphite,
        [-0.082 + 0.035 * cos(a), 0.337, 0.035 * sin(a)],
        [0.008, 0.016, 0.008],
        0.002,
      );
    }
}
export function fuelDrum(f: Supply) {
  const body = oxide(0xb45528),
    band = oxide(0x3d4748);
  f.lathe(
    body,
    [0, 0, 0],
    1,
    [
      [0, 0.201],
      [0.003, 0.21],
      [0.017, 0.212],
      [0.026, 0.205],
      [0.472, 0.205],
      [0.487, 0.21],
      [0.495, 0.211],
      [0.502, 0.207],
    ],
    f.near ? 36 : 18,
  );
  for (const y of [0.006, 0.158, 0.341, 0.489])
    f.lathe(
      band,
      [0, 0, 0],
      1,
      [
        [y, 0.207],
        [y + 0.003, 0.215],
        [y + 0.009, 0.215],
        [y + 0.014, 0.207],
      ],
      f.near ? 36 : 18,
      false,
    );
  f.lathe(
    oxide(0xcebe94),
    [0, 0, 0],
    1,
    [
      [0.191, 0.2058],
      [0.323, 0.2058],
    ],
    f.near ? 36 : 18,
    false,
  );
  f.lathe(
    gilt,
    [0, 0, 0],
    1,
    [
      [0.306, 0.206],
      [0.322, 0.206],
    ],
    f.near ? 36 : 18,
    false,
  );
  f.lathe(
    band,
    [0.105, 0.5, 0.048],
    1,
    [
      [0, 0.038],
      [0.013, 0.037],
      [0.017, 0.029],
    ],
    14,
  );
  f.pin(brass, 0.105, 0.519, 0.048, 0.023, 1);
  for (const s of sides) {
    f.block(paper(0xd5c9a5), [0, 0.249, s * 0.204], [0.198, 0.093, 0.01], 0.004);
    f.print(ink, 'DIESEL', 0, 0.261, 0.2096 * s, 0.026, false, s);
    f.print(ink, 'TRANSIT  07', 0, 0.228, 0.2096 * s, 0.01, false, s);
    f.block(gilt, [0.205 * s, 0.261, 0], [0.005, 0.046, 0.091]);
  }
  f.print(chalk, 'DIESEL', 0, 0.503, 0, 0.033, true);
}
function keyring(f: Supply, card: boolean) {
  const x0 = card ? -0.068 : 0;
  f.lathe(
    steel(0x9d9690),
    [x0, 0.007, -0.062],
    1,
    [
      [-0.003, 0.025],
      [-0.002, 0.028],
      [0.002, 0.028],
      [0.003, 0.025],
      [0.002, 0.022],
      [-0.002, 0.022],
    ],
    f.n,
    false,
    true,
  );
  if (card) {
    f.block(plastic(0xd5d1bf), [0, 0.006, 0.016], [0.172, 0.008, 0.109], 0.003);
    f.block(plastic(0x306369), [0, 0.01, 0.059], [0.172, 0.002, 0.022]);
    f.block(paper(0x957b5c), [-0.049, 0.011, 0.009], [0.052, 0.002, 0.066]);
    f.oval(paper(0x433c34), [-0.049, 0.012, 0.004], [0.013, 0.002, 0.017], 12, 6);
    f.oval(paper(0x393935), [-0.049, 0.012, 0.025], [0.024, 0.002, 0.011], 10, 5);
    f.print(chalk, 'ACCESS', 0.014, 0.0113, 0.059, 0.014, true);
    f.print(ink, 'WARD 9', 0.024, 0.0114, -0.007, 0.012, true);
    f.print(ink, '4017', 0.023, 0.0114, 0.007, 0.0067, true);
    f.block(gilt, [0.031, 0.011, 0.026], [0.068, 0.002, 0.006], 0.0009);
    if (f.near)
      for (let i = 0; i < 33; i++)
        f.block(
          ink,
          [-0.004 + 0.0018 * i, 0.0113, 0.038],
          [0.001 + 0.00035 * cos(3 * i), 0.001, 0.01],
        );
  } else {
    for (const s of sides) {
      const k = new Supply(f.near);
      k.lathe(
        brass,
        [0, 0, 0],
        1,
        [
          [0, 0.024],
          [0.004, 0.026],
          [0.007, 0.026],
          [0.007, 0.008],
          [0.001, 0.008],
        ],
        18,
        false,
        true,
      );
      k.block(machined(0xa78f67), [0, 0.004, 0.058], [0.018, 0.007, 0.103], 0.002);
      for (let i = 0; i < 5; i++)
        k.block(
          brass,
          [0.009, 0.004, 0.046 + i * 0.011],
          [0.019 + 0.006 * cos(i * 3), 0.006, 0.007],
          0.0017,
        );
      k.block(iron, [-0.005, 0.008, 0.057], [0.002, 0.002, 0.066]);
      f.put(k.g, [0.009 * s, 0.002, -0.034], s * 0.446);
    }
    f.block(leather(0xac4331), [0, 0.017, -0.063], [0.054, 0.011, 0.124], 0.005);
    f.print(chalk, '09', 0, 0.023, -0.075, 0.019, true);
    f.stamp(gilt, 0, 0.023, -0.101, 0.041, 0.011, true);
    f.pin(brass, 0, 0.023, -0.029, 0.008, 1);
  }
  f.cord(
    canvas(0xb98243),
    [
      [x0, 0.008, -0.084],
      [-0.101, 0.008, -0.113],
      [-0.149, 0.008, -0.073],
      [-0.156, 0.008, 0.036],
      [-0.138, 0.008, 0.081],
      [-0.106, 0.008, 0.093],
      [-0.089, 0.008, 0.072],
      [-0.113, 0.008, 0.038],
      [-0.123, 0.008, -0.029],
      [-0.092, 0.008, -0.068],
      [x0, 0.008, -0.071],
    ],
    0.0063,
  );
}
// Heavy steel coupling pin for Tanker 13, with a worn yellow collar,
// two machine-finished bearing surfaces and a hinged retrieval eye.
// Axis Y, on its base at home. The eye end leads when shouldered.
function couplingPin(f: Supply) {
  const n = f.near ? 32 : 14,
    bright = machined(0xb0aea2),
    dark = oxide(0x4a4741),
    ochre = oxide(0xd2942d);
  f.lathe(
    dark,
    [0, 0, 0],
    1,
    [
      [0, 0.055],
      [0.013, 0.071],
      [0.054, 0.072],
      [0.067, 0.067],
      [0.292, 0.067],
      [0.295, 0.062],
      [0.3, 0.062],
      [0.306, 0.067],
      [0.459, 0.067],
      [0.471, 0.081],
      [0.477, 0.089],
      [0.535, 0.089],
      [0.541, 0.082],
      [0.545, 0.066],
    ],
    n,
  );
  for (const y of [0.082, 0.39]) {
    f.lathe(
      bright,
      [0, 0, 0],
      1,
      [
        [y, 0.066],
        [y + 0.004, 0.071],
        [y + 0.049, 0.071],
        [y + 0.055, 0.066],
      ],
      n,
      false,
    );
    if (f.near)
      for (const h of [0.012, 0.018, 0.038])
        f.lathe(
          machined(0x666059),
          [0, 0, 0],
          1,
          [
            [y + h, 0.0713],
            [y + h + 0.0021, 0.0713],
          ],
          n,
          false,
        );
  }
  f.lathe(
    ochre,
    [0, 0, 0],
    1,
    [
      [0.474, 0.089],
      [0.478, 0.096],
      [0.522, 0.096],
      [0.527, 0.09],
    ],
    n,
  );
  f.lathe(
    ochre,
    [0, 0, 0],
    1,
    [
      [0.02, 0.071],
      [0.026, 0.079],
      [0.044, 0.079],
      [0.051, 0.071],
    ],
    n,
    false,
  );
  f.lathe(
    bright,
    [0, 0.569, 0],
    0,
    [
      [-0.06, 0.017],
      [-0.048, 0.022],
      [0.049, 0.022],
      [0.061, 0.017],
    ],
    n,
  );
  for (const s of sides) {
    f.block(dark, [s * 0.043, 0.559, 0], [0.02, 0.073, 0.058], 0.009);
    f.lathe(
      iron,
      [0, 0.569, 0],
      0,
      [
        [s * 0.063 - 0.006, 0.021],
        [s * 0.063 + 0.006, 0.021],
      ],
      8,
    );
    f.pin(brass, s * 0.067, 0.569, 0, 0.009, 0);
    if (f.near) f.print(chalk, '13', 0, 0.503, s * 0.097, 0.023, false, s);
  }
  const path: V[] = [
    [-0.024, 0.567, 0],
    [-0.035, 0.614, 0],
    [-0.036, 0.642, 0],
    [-0.028, 0.661, 0],
    [0, 0.669, 0],
    [0.028, 0.661, 0],
    [0.036, 0.642, 0],
    [0.035, 0.614, 0],
    [0.024, 0.567, 0],
  ];
  f.cord(ochre, path, 0.013);
  // An old cloth sling lashed round the cold steel.
  for (let j = 0; j < 8; j++) {
    const a = j * 0.047;
    const at = (u: number, v: number): V => {
      const t = a + tau * u,
        r = 0.073 + 0.00089 * Math.sin(u * 17 + v * 2 + j);
      return [
        Math.sin(t) * r,
        0.148 + j * 0.016 + v * 0.0159 + 0.006 * Math.sin(t),
        Math.cos(t) * r,
      ];
    };
    f.surface(canvas(j === 1 || j === 6 ? 0x936331 : 0x504637), n, 1, at, { loop: true });
  }
  f.orient();
}

export function salvage(f: Supply, key: string) {
  switch (key) {
    case 'fuel':
    case 'jug':
      return vessel(f, key === 'jug');
    case 'keycard':
    case 'key':
      return keyring(f, key === 'keycard');
    case 'tankerValve':
      return shutoff(f);
    case 'staffToken':
      return admission(f);
    case 'carBattery':
      return power(f, false);
    case 'powerCell':
      return power(f, true);
    case 'coupling':
      return couplingPin(f);
    case 'drum':
      return fuelDrum(f);
    case 'fuse': {
      f.block(rub, [0, 0.019, 0], [0.213, 0.038, 0.119], 0.008);
      f.lathe(
        [0xd5cfc1, M.ceramic],
        [0, 0.069, 0],
        0,
        [
          [-0.082, 0.035],
          [0.082, 0.035],
        ],
        f.n,
      );
      for (const s of sides) {
        f.block(iron, [0.077 * s, 0.05, 0], [0.043, 0.062, 0.073], 0.005);
        f.lathe(
          brass,
          [0.076 * s, 0.07, 0],
          0,
          [
            [-0.018, 0.039],
            [0.018, 0.039],
          ],
          f.n,
        );
        f.block(brass, [0.114 * s, 0.07, 0], [0.051, 0.01, 0.034], 0.003);
        f.pin(graphite, 0.123 * s, 0.0756, 0, 0.008, 1);
        f.lathe(
          iron,
          [s * 0.044, 0.069, 0],
          0,
          [
            [-0.004, 0.037],
            [0.004, 0.037],
          ],
          f.n,
        );
      }
      f.stamp(gilt, 0, 0.1048, 0, 0.06, 0.023, true);
      f.print(ink, 'HV', 0, 0.1053, 0, 0.012, true);
      break;
    }
    case 'tape': {
      f.block(plastic(0x302d2d), [0, 0.017, 0], [0.211, 0.034, 0.141], 0.007);
      f.block(chalk, [0, 0.0343, -0.012], [0.186, 0.002, 0.081], 0.001);
      for (const s of sides) {
        f.lathe(
          rub,
          [s * 0.052, 0.033, -0.012],
          1,
          [
            [0, 0.024],
            [0.004, 0.024],
          ],
          f.n,
        );
        f.lathe(
          iron,
          [s * 0.052, 0.036, -0.012],
          1,
          [
            [0, 0.017],
            [0.002, 0.017],
          ],
          f.n,
        );
        f.pin(rub, s * 0.052, 0.039, -0.012, 0.01, 1);
      }
      f.print(ink, '09 PM', 0, 0.0356, -0.014, 0.009, true);
      f.stamp(gilt, 0, 0.0355, 0.021, 0.148, 0.009, true);
      break;
    }
    default:
      throw new Error('No supply model for ' + key);
    case 'part': {
      f.lathe(
        graphite,
        [0, 0, 0],
        1,
        [
          [0, 0.114],
          [0.014, 0.124],
          [0.03, 0.118],
          [0.048, 0.101],
          [0.057, 0.118],
          [0.081, 0.117],
          [0.083, 0.103],
          [0.083, 0.072],
          [0.079, 0.067],
          [0.014, 0.066],
          [0, 0.066],
        ],
        f.n,
        false,
        true,
      );
      f.lathe(
        brass,
        [0, 0, 0],
        1,
        [
          [0, 0.049],
          [0.087, 0.054],
          [0.089, 0.033],
          [0.086, 0.031],
          [0, 0.031],
        ],
        f.n,
        false,
        true,
      );
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12;
        f.tube(
          oxide(0x91532c),
          [
            [0.044 * cos(a), 0.03, 0.044 * sin(a)],
            [0.09 * cos(a), 0.033, 0.09 * sin(a)],
          ],
          0.013,
          7,
        );
        f.pin(j === 1 ? gilt : iron, 0.09 * cos(a), 0.083, 0.09 * sin(a), 0.01, 1);
      }
      f.cord(
        rubber(0xa83223),
        [
          [0.109, 0.061, 0],
          [0.157, 0.056, 0.003],
          [0.148, 0.026, 0.074],
          [0.119, 0.011, 0.104],
        ],
        0.0062,
      );
      f.block(gilt, [0.119, 0.012, 0.098], [0.047, 0.024, 0.039], 0.004);
    }
  }
}
