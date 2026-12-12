import { ornament, settle, Construction, coated } from './surfaces';
import { brushed, pitch } from './joinery';
import { M, samplePath, add, mix, type Paint, type V } from '../realism/forge';
import { plastic, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';
import { rubber } from '../realism/garments';

const { sin, cos, PI } = Math;

import { industrial, ash, blackIron } from './bogie';
import { chevrons } from '../realism/closures';
import { beam } from './cargo';

export const retro = (c: number): Paint => [c, M.reflector];
export const creamTape = retro(0xe4debd),
  yellowTape = retro(0xeeab31),
  orangeTape = retro(0xc9461b);
const base = rubber(0x2b2a26),
  plasticOrange = plastic(0xc85324),
  cast = industrial(0x494947);
export function cone(f: Construction, tip = false) {
  const a = new Construction(f.near, {});
  const n = f.near ? 20 : 8;
  a.loft(
    base,
    [
      [0, 0.167, 0.167, 0, 0, 0.26],
      [0.009, 0.186, 0.186, 0, 0, 0.26],
      [0.036, 0.186, 0.186, 0, 0, 0.26],
      [0.048, 0.174, 0.174, 0, 0, 0.26],
    ],
    f.near ? 24 : 8,
  );
  if (f.near)
    for (let s of sides)
      for (let t of sides) {
        a.block(rubber(0x393934), [s * 0.123, 0.049, t * 0.123], [0.056, 0.008, 0.062], 0.004);
        a.lathe(
          pitch,
          [s * 0.122, 0.054, t * 0.121],
          1,
          [
            [-0.003, 0.013],
            [0.002, 0.014],
          ],
          10,
        );
      }
  const c = plasticOrange;
  const p: V = [0, 0, 0];
  a.lathe(
    c,
    p,
    1,
    [
      [0.043, 0.166],
      [0.064, 0.146],
      [0.083, 0.137],
      [0.496, 0.039],
      [0.518, 0.034],
      [0.551, 0.034],
      [0.554, 0.031],
      [0.553, 0.025],
      [0.513, 0.024],
      [0.073, 0.129],
      [0.043, 0.134],
    ],
    n,
    false,
    true,
  );
  a.lathe(
    rubber(0x311f18),
    p,
    1,
    [
      [0.486, 0.032],
      [0.505, 0.029],
    ],
    n,
  );
  const line = (y: number) => (0.496 - y) * 0.2373 + 0.0405;
  for (let [l, u] of [
    [0.217, 0.298],
    [0.359, 0.416],
  ]) {
    a.lathe(
      creamTape,
      p,
      1,
      [
        [l, line(l)],
        [u, line(u)],
      ],
      n,
      false,
    );
  }
  if (f.near) {
    a.lathe(
      rubber(0x89361f),
      p,
      1,
      [
        [0.067, 0.147],
        [0.075, 0.143],
      ],
      n,
      false,
    );
    a.lathe(
      industrial(0xc54c24),
      p,
      1,
      [
        [0.522, 0.036],
        [0.543, 0.036],
      ],
      n,
      false,
    );
    a.print(creamTape, 'MV', 0, 0.152, 0.124, 0.022);
  }
  f.put(a.g, [tip ? -0.189 : 0, 0, 0], tip ? -0.224 : 0, 0, tip ? -PI * 0.5 - 0.291 : 0);
  settle(f);
}
export function post(f: Construction) {
  const p: V = [0, 0, 0];
  const n = f.n;
  f.lathe(
    blackIron,
    p,
    1,
    [
      [0, 0.144],
      [0.028, 0.144],
      [0.046, 0.134],
      [0.052, 0.093],
      [0.081, 0.091],
      [0.088, 0.079],
    ],
    n,
  );
  f.lathe(
    cast,
    p,
    1,
    [
      [0.067, 0.071],
      [0.093, 0.071],
      [0.125, 0.063],
      [0.788, 0.068],
      [0.806, 0.081],
      [0.833, 0.079],
      [0.872, 0.058],
      [0.899, 0.017],
    ],
    n,
  );
  f.lathe(
    yellowTape,
    p,
    1,
    [
      [0.613, 0.07],
      [0.727, 0.07],
    ],
    n,
    false,
  );
  if (f.near) {
    f.lathe(
      industrial(0x323336),
      p,
      1,
      [
        [0.649, 0.071],
        [0.673, 0.071],
      ],
      n,
      false,
    );
    for (let s of sides)
      for (let t of sides)
        f.lathe(
          ash,
          [s * 0.077, 0.047, t * 0.077],
          1,
          [
            [-0.009, 0.014],
            [0.014, 0.014],
          ],
          6,
        );
    for (let k = 0; k < 7; k++) {
      const a = (k * PI * 2) / 7;
      f.lathe(
        ash,
        [0.064 * cos(a), 0.137, 0.064 * sin(a)],
        1,
        [
          [0, 0.006],
          [0.206, 0.009],
          [0.333, 0.006],
        ],
        6,
      );
    }
  }
}

export function roadGate(f: Construction, w: number, light = true) {
  const a = w * 0.5 - 0.18;
  for (let s of sides) {
    for (let t of sides) {
      const z = t * 0.164,
        x = (a + 0.021) * s;
      f.block(blackIron, [x, 0.022, z], [0.249, 0.044, 0.071], 0.009);
      beam(f, brushed, [x, 0.017, z], [s * a, 0.705, 0.007 * t], 0.051, 0.037);
      beam(f, ash, [x, 0.04, z], [s * a, 0.673, 0.007 * t], 0.026, 0.042);
      f.block(base, [x, 0.119, z * 0.896], [0.071, 0.169, 0.056], 0.009);
    }
    f.block(brushed, [s * a, 0.221, 0], [0.049, 0.032, 0.299], 0.006);
    f.lathe(
      ash,
      [a * s, 0.655, 0],
      0,
      [
        [-0.063, 0.022],
        [0.063, 0.022],
      ],
      8,
    );
    f.block(ash, [s * a, 0.687, 0], [0.063, 0.148, 0.089], 0.012);
  }
  f.block(industrial(0xc3bd9e), [0, 0.573, 0], [w, 0.227, 0.083], 0.012);
  f.block(ash, [0, 0.335, 0], [w - 0.281, 0.087, 0.066], 0.011);
  for (let s of sides) {
    chevrons(f, 0, 0.573, 0.044 * s, w - 0.056, 0.189, 0.158, orangeTape, creamTape, s);
    if (f.near) {
      chevrons(f, 0, 0.335, 0.034 * s, w - 0.326, 0.059, 0.117, creamTape, industrial(0x974128), s);
      for (let t of sides) {
        for (let y of [0.516, 0.635])
          f.lathe(
            ash,
            [t * a, y, s * 0.053],
            2,
            [
              [-0.009, 0.011],
              [0.01, 0.012],
            ],
            7,
          );
        const x = (w * 0.5 - 0.043) * t;
        f.lathe(
          brushed,
          [x, 0.572, s * 0.055],
          2,
          [
            [-0.009, 0.012],
            [0.01, 0.012],
          ],
          7,
        );
      }
    }
  }
  if (!light) return;
  const p: V = [-a, 0.833, 0];
  f.lathe(
    industrial(0xca842f),
    p,
    2,
    [
      [-0.064, 0.086],
      [-0.049, 0.113],
      [0.046, 0.112],
      [0.066, 0.092],
    ],
    f.near ? 18 : 9,
  );
  for (let s of sides) {
    f.lathe(
      retro(0xf09724),
      add(p, [0, 0, s * 0.066]),
      2,
      [
        [-0.014, 0.084],
        [0.014, 0.084],
      ],
      f.near ? 18 : 9,
    );
    if (f.near)
      for (let j = 0; j < 3; j++) {
        const r = 0.021 + 0.023 * j;
        f.lathe(
          industrial(0xee7d22),
          add(p, [0, 0, s * 0.079]),
          2,
          [
            [-0.003, r - 0.004],
            [-0.003, r],
            [0.003, r],
            [0.003, r - 0.004],
          ],
          16,
          false,
          true,
        );
      }
  }
}
function hydrant(f: Construction) {
  const p: V = [0, 0, 0],
    n = f.n;
  const c = coated();
  f.lathe(
    coated(0.64),
    p,
    1,
    [
      [0, 0.163],
      [0.056, 0.162],
      [0.066, 0.127],
      [0.159, 0.127],
      [0.169, 0.151],
      [0.183, 0.154],
    ],
    n,
  );
  f.lathe(
    c,
    p,
    1,
    [
      [0.181, 0.157],
      [0.201, 0.156],
      [0.222, 0.118],
      [0.518, 0.116],
      [0.557, 0.124],
      [0.566, 0.154],
      [0.598, 0.151],
      [0.613, 0.137],
      [0.641, 0.118],
      [0.676, 0.082],
      [0.691, 0.042],
    ],
    n,
  );
  f.lathe(
    blackIron,
    p,
    1,
    [
      [0.576, 0.155],
      [0.583, 0.156],
      [0.585, 0.149],
    ],
    n,
    false,
  );
  f.lathe(
    creamTape,
    p,
    1,
    [
      [0.456, 0.119],
      [0.481, 0.121],
    ],
    n,
    false,
  );
  f.lathe(
    blackIron,
    p,
    1,
    [
      [0.675, 0.041],
      [0.753, 0.039],
    ],
    6,
  );
  for (let i = 0; i < 3; i++) {
    const a = new Construction(f.near, {});
    const r = i === 1 ? 0.087 : 0.067;
    const u: V = [0, 0.334, 0];
    a.lathe(
      c,
      u,
      2,
      [
        [0.072, r * 1.37],
        [0.137, r * 1.28],
        [0.151, r],
        [0.179, r],
      ],
      n,
    );
    a.lathe(
      ash,
      u,
      2,
      [
        [0.153, r * 1.044],
        [0.174, r * 1.036],
      ],
      n,
    );
    a.lathe(
      coated(0.87),
      u,
      2,
      [
        [0.17, r * 1.193],
        [0.216, r * 1.17],
        [0.226, r * 0.722],
      ],
      f.near ? 12 : 8,
    );
    a.lathe(
      ash,
      u,
      2,
      [
        [0.214, r * 0.41],
        [0.253, r * 0.383],
      ],
      6,
    );
    if (f.near) {
      const chain = samplePath(
        [
          [0, 0.351, 0.214],
          [0.021, 0.243, 0.231],
          [0.034, 0.167, 0.193],
          [0.075, 0.169, 0.141],
          [0.106, 0.254, 0.051],
        ],
        5,
      );
      a.tube(blackIron, chain, 0.004, 5);
      for (let j = 1; j < chain.length; j++) {
        const p = mix(chain[j - 1], chain[j], 0.5);
        a.lathe(
          oxide(0x826b4b),
          p,
          j % 2 ? 0 : 2,
          [
            [-0.004, 0.013],
            [0.003, 0.013],
            [0.003, 0.008],
            [-0.004, 0.008],
          ],
          8,
          false,
          true,
        );
      }
    }
    f.put(a.g, [0, 0, 0], (i - 1) * PI * 0.5);
  }
  if (!f.near) return;
  for (let i = 0; i < 8; i++) {
    const a = (PI * (i + 0.5)) / 4;
    for (let [y, r] of [
      [0.043, 0.142],
      [0.201, 0.139],
      [0.604, 0.128],
    ])
      f.lathe(
        ash,
        [r * cos(a), y, r * sin(a)],
        1,
        [
          [-0.016, 0.014],
          [0.017, 0.014],
        ],
        6,
      );
    f.tube(
      coated(0.83),
      [
        [0.093 * cos(a), 0.674, 0.093 * sin(a)],
        [0.127 * cos(a), 0.638, 0.127 * sin(a)],
        [0.133 * cos(a), 0.606, 0.133 * sin(a)],
      ],
      0.009,
      6,
    );
  }
  f.print(creamTape, '09', 0, 0.513, 0.121, 0.037);
}
export const sitework = [
  ornament('cone', 0.392, 0.556, 0.392, 8, (f) => cone(f)),
  ornament('knocked', 0.691, 0.395, 0.527, 8, (f) => cone(f, true)),
  ornament('road-gate', 1.439, 1.141, 0.487, 12, (f) => roadGate(f, 1.429)),
  ornament('hydrant', 0.521, 0.754, 0.526, 9, hydrant),
  ornament('bollard', 0.296, 0.911, 0.296, 9, post),
];
