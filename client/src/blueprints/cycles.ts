import { ornament, settle, Construction, coated, glass, timber } from './surfaces';
import { brushed } from './joinery';
import { tint, samplePath, add, mix, ease, type Paint, type V } from '../realism/forge';
import { Supply, iron, sides } from '../realism/supply';
import { machined } from '../realism/workshop';
import { leather, rubber } from '../realism/garments';

const { sin, cos, PI } = Math;

import { beam } from './cargo';
import { industrial, blackIron } from './bogie';

const gum = rubber(0x262524),
  hub = machined(0x9e9b8d),
  bell = machined(0xa89661),
  seat = leather(0x503830);
const body = coated();
function tyre(f: Supply, p: V, r: number, w: number, spoked: boolean) {
  const near = f.near,
    n = near ? (spoked ? 40 : 24) : spoked ? 24 : 12;
  const h = 0.5 * w;
  const rx = r - w * 0.83;
  f.lathe(
    gum,
    p,
    2,
    near
      ? [
          [-h, rx + 0.005],
          [-h, r - 0.55 * w],
          [-0.84 * h, r - 0.233 * w],
          [-0.427 * h, r - 0.064 * w],
          [0, r],
          [h * 0.427, r - 0.064 * w],
          [0.84 * h, r - 0.233 * w],
          [h, r - 0.55 * w],
          [h, rx + 0.005],
          [0.52 * h, rx],
          [-0.54 * h, rx],
        ]
      : [
          [-h, rx],
          [-h, r - 0.006],
          [h, r],
          [h, rx],
        ],
    n,
    false,
    true,
  );
  if (!spoked) {
    f.lathe(
      body,
      p,
      2,
      [
        [-h, rx - 0.01],
        [-h * 0.8, rx + 0.007],
        [h * 0.8, rx + 0.007],
        [h, rx - 0.01],
      ],
      n,
    );
    f.lathe(
      ash,
      p,
      2,
      [
        [-h - 0.019, 0.013],
        [-h - 0.01, 0.027],
        [h + 0.01, 0.027],
        [h + 0.019, 0.013],
      ],
      n,
    );
    if (near)
      for (let s of sides)
        for (let i = 0; i < 5; i++) {
          const a = i * PI * 0.4;
          f.lathe(
            gum,
            add(p, [0.61 * rx * cos(a), 0.61 * rx * sin(a), s * h]),
            2,
            [
              [-0.002, rx * 0.163],
              [0.002, rx * 0.163],
            ],
            9,
          );
        }
    return;
  }
  const inner = rx - 0.012;
  f.lathe(
    hub,
    p,
    2,
    [
      [-h * 0.727, inner + 0.006],
      [-h * 0.73, rx + 0.004],
      [h * 0.73, rx + 0.004],
      [h * 0.73, inner + 0.006],
      [h * 0.343, inner - 0.004],
      [-h * 0.32, inner - 0.004],
    ],
    n,
    false,
    true,
  );
  f.lathe(
    hub,
    p,
    2,
    [
      [-0.082, 0.008],
      [-0.062, 0.014],
      [-0.052, 0.017],
      [-0.047, 0.026],
      [-0.043, 0.026],
      [-0.031, 0.013],
      [0.031, 0.013],
      [0.043, 0.026],
      [0.047, 0.026],
      [0.052, 0.017],
      [0.062, 0.014],
      [0.082, 0.008],
    ],
    near ? 14 : 7,
  );
  const m = near ? 28 : 10;
  for (let i = 0; i < m; i++) {
    const s = i % 2 ? 1 : -1,
      a = (PI * 2 * i) / m,
      b = a + (i % 4 > 1 ? 0.813 : -0.813);
    f.tube(
      brushed,
      [
        add(p, [cos(b) * 0.019, sin(b) * 0.019, s * 0.043]),
        add(p, [cos(a) * inner, sin(a) * inner, 0]),
      ],
      near ? 0.00146 : 0.00217,
      near ? 5 : 3,
      false,
    );
  }
  if (near)
    for (let s of sides) {
      const d = s * h;
      f.lathe(
        industrial(0x989070),
        p,
        2,
        [
          [d - 0.001, r - 0.021],
          [d + 0.001, r - 0.021],
          [d + 0.001, r - 0.026],
          [d - 0.001, r - 0.026],
        ],
        n,
        false,
        true,
      );
      const a = 1.017 + s * PI * 0.5;
      f.lathe(
        industrial(0xd57e3e),
        add(p, [0.216 * cos(a), 0.216 * sin(a), d * s * 0.07]),
        2,
        [
          [-0.006, 0.021],
          [0.006, 0.021],
        ],
        9,
      );
    }
}
const ash = machined(0x585756);
function handle(
  f: Supply,
  x: number,
  y: number,
  w: number,
  steer: number,
  c: Paint,
  grown = false,
) {
  const n = f.near ? 9 : 5;
  for (let s of sides) {
    const p = (dz: number, b: number, k: number): V => [x + steer * k, y + b, dz * s];
    f.tube(
      hub,
      [
        [x, y, 0],
        p(w * 0.31, 0, 0.23),
        p(w * 0.567, 0.036, 0.92),
        p(w * 0.692, 0.041, 1),
        p(w, 0.041, 1.12),
      ],
      grown ? 0.014 : 0.011,
      n,
    );
    f.lathe(
      c,
      p(0.829 * w, 0.041, 1.06),
      2,
      [
        [-w * 0.18, 0.017],
        [-w * 0.169, 0.024],
        [w * 0.157, 0.024],
        [w * 0.185, 0.018],
      ],
      n,
    );
    if (f.near && grown) {
      const q = p(w * 0.611, 0.04, 1);
      f.tube(
        hub,
        [
          q,
          add(q, [0.036, -0.014, 0.02 * s]),
          add(q, [0.057, -0.034, 0.083 * s]),
          add(q, [0.058, -0.032, 0.092 * s]),
        ],
        0.005,
        7,
      );
      f.oval(hub, add(q, [0.058, -0.032, 0.092 * s]), [0.009, 0.01, 0.009], 8, 4);
    }
  }
  f.lathe(
    iron,
    [x, y, 0],
    2,
    [
      [-0.028, 0.018],
      [0.028, 0.018],
    ],
    n,
  );
  if (f.near && grown) {
    f.oval(bell, [x + 0.006, y + 0.035, 0.082], [0.034, 0.031, 0.034], 14, 6);
    f.block(brushed, [x + 0.013, y + 0.012, 0.081], [0.041, 0.027, 0.014], 0.004);
  }
}
function crank(f: Supply, x: number, y: number, r: number, wide: number) {
  const n = f.near ? 9 : 5;
  f.lathe(
    ash,
    [x, y, 0],
    2,
    [
      [-wide, 0.017],
      [wide, 0.017],
    ],
    n,
  );
  for (let s of sides) {
    const a = 0.814;
    const p: V = [x, y, s * wide];
    const q: V = [x + s * cos(a) * r, y + s * sin(a) * r, p[2] + s * 0.031];
    beam(f, brushed, p, q, 0.024, 0.013);
    f.lathe(
      hub,
      q,
      2,
      [
        [-0.051, 0.009],
        [0.051, 0.009],
      ],
      n,
    );
    f.block(gum, add(q, [0, 0, s * 0.042]), [0.061, 0.029, 0.084], 0.006);
    if (f.near)
      for (let t of sides)
        f.block(industrial(0xb6813c), add(q, [t * 0.031, 0, s * 0.041]), [0.002, 0.011, 0.067]);
  }
}

function guard(f: Supply, p: V, r: number, w: number, start: number, stop: number) {
  const q = (u: number, v: number): V => {
    const a = start + (stop - start) * u,
      b = PI * v;
    const d = r + 0.015 * sin(b);
    return add(p, [cos(a) * d, sin(a) * d, -w * cos(b)]);
  };
  f.surface(coated(0.86), f.near ? 21 : 14, f.near ? 5 : 2, q);
  f.surface(ash, f.near ? 21 : 14, f.near ? 5 : 2, (u, v) => mix(q(u, v), p, 0.0087), {
    reverse: true,
  });
  if (f.near)
    for (const v of [0, 1])
      f.tube(
        hub,
        Array.from({ length: 20 }, (_, i) => q(i / 19, v)),
        0.0031,
        5,
      );
}
function quilt(f: Supply, p: V, c: Paint, small = false) {
  const a = new Supply(f.near);
  a.loft(
    c,
    [
      [-0.036, 0.082, 0.055, -0.041],
      [-0.017, 0.131, 0.091, 0, 0, 0.866],
      [0.018, 0.145, 0.093, 0.004, 0, 0.866],
      [0.034, 0.136, 0.085, 0.001, 0, 0.867],
      [0.044, 0.097, 0.059, -0.031],
    ],
    f.near ? 20 : 9,
    true,
    ([x, y, z]) => [x, y - 0.021 * ease(x * 9), z * (1 - 0.59 * ease((x + 0.079) / 0.177))],
  );
  f.put(a.g, p, 0, 0, 0, small ? 0.68 : 1);
}
function roadster(f: Construction) {
  const r = 0.333,
    x = 0.514,
    n = f.near ? 11 : 6;
  const a: V = [-x, r, 0],
    b: V = [x, r, 0];
  const post: V = [-0.224, 0.804, 0],
    cr: V = [-0.102, 0.289, 0],
    fork: V = [0.382, 0.821, 0];
  tyre(f, a, r, 0.041, true);
  tyre(f, b, r, 0.041, true);
  guard(f, a, r + 0.015, 0.032, 0.494, 3.459);
  guard(f, b, r + 0.015, 0.032, 1.092, 2.967);
  for (let s of sides) {
    const u: V = [-x, r, 0.064 * s];
    f.tube(body, [post, [-0.264, 0.699, 0.025 * s], u], [0.017, 0.013, 0.011], n);
    f.tube(
      body,
      [u, [-0.354, 0.326, 0.068 * s], [-0.186, 0.291, 0.045 * s], cr],
      [0.013, 0.014, 0.016, 0.019],
      n,
    );
    f.tube(
      body,
      [[x, r, 0.063 * s], [0.469, 0.417, 0.065 * s], [0.406, 0.684, 0.025 * s], fork],
      [0.011, 0.014, 0.016, 0.021],
      n,
    );
    if (f.near) {
      f.tube(brushed, [u, [-0.788, 0.559, 0.038 * s]], 0.005, 6);
    }
    f.tube(ash, [u, [-0.669, 0.706, 0.076 * s]], 0.007, 6);
    f.tube(
      brushed,
      [
        [-0.755, 0.703, 0.074 * s],
        [-0.382, 0.703, 0.074 * s],
        [-0.212, 0.752, 0.012 * s],
      ],
      0.007,
      6,
    );
  }
  if (!f.near) f.block(timber(0x916c43), [-0.566, 0.714, 0], [0.382, 0.016, 0.171], 0.004);
  f.tube(body, [cr, [-0.142, 0.456, 0], [-0.193, 0.674, 0], post], 0.023, n);
  f.tube(body, [cr, [0.166, 0.503, 0], [0.391, 0.713, 0]], 0.022, n);
  f.tube(
    body,
    [
      [0.378, 0.788, 0],
      [0.239, 0.762, 0],
      [-0.205, 0.74, 0],
    ],
    0.018,
    n,
  );
  f.tube(
    body,
    [
      [0.403, 0.673, 0],
      [0.369, 0.824, 0],
    ],
    0.029,
    n,
  );
  f.tube(
    hub,
    [
      [0.376, 0.789, 0],
      [0.339, 0.938, 0],
      [0.372, 0.982, 0],
    ],
    0.016,
    n,
  );
  f.tube(hub, [post, [-0.249, 0.902, 0]], 0.017, n);
  handle(f, 0.372, 0.982, 0.288, -0.064, seat, true);
  quilt(f, [-0.223, 0.939, 0], seat);
  crank(f, cr[0], cr[1], 0.166, 0.077);
  f.lathe(
    ash,
    cr,
    2,
    [
      [0.056, 0.097],
      [0.062, 0.097],
      [0.062, 0.068],
      [0.056, 0.068],
    ],
    f.near ? 24 : 12,
    false,
    true,
  );
  if (f.near) {
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * PI) / 5;
      f.tube(
        ash,
        [add(cr, [0, 0, 0.056]), add(cr, [cos(a) * 0.091, sin(a) * 0.091, 0.056])],
        0.011,
        5,
      );
    }
    f.lathe(
      blackIron,
      [-x, r, 0.055],
      2,
      [
        [-0.004, 0.048],
        [0.006, 0.048],
      ],
      15,
    );
    for (let s of sides) {
      f.tube(
        blackIron,
        [
          [-x, r + 0.048 * s, 0.061],
          [cr[0], cr[1] + s * 0.098, 0.061],
        ],
        0.006,
        6,
      );
      f.tube(
        gum,
        samplePath(
          [
            [0.326, 1.018, 0.172 * s],
            [0.528, 0.934, 0.149 * s],
            [0.511, 0.813, 0.081 * s],
            [0.338, 0.704, 0.061 * s],
            s > 0 ? [0.469, 0.421, 0.061] : [-0.211, 0.754, -0.015],
          ],
          5,
        ),
        0.004,
        6,
      );
    }
    for (let j = 0; j < 5; j++)
      f.block(
        timber(tint(0x956e47, 0.74 + 0.13 * j)),
        [-0.722 + j * 0.078, 0.714, 0],
        [0.067, 0.014, 0.171],
        0.005,
      );
    f.block(industrial(0xbb4132), [-0.752, 0.692, 0], [0.022, 0.047, 0.087], 0.008);
    f.lathe(
      ash,
      [0.448, 0.801, 0],
      0,
      [
        [-0.056, 0.018],
        [0.004, 0.053],
        [0.039, 0.048],
      ],
      14,
    );
    f.lathe(
      glass(0xd1c592),
      [0.492, 0.801, 0],
      0,
      [
        [-0.011, 0.045],
        [0.009, 0.036],
      ],
      12,
    );
  }
  f.tube(
    blackIron,
    [
      [-0.38, 0.343, 0.031],
      [-0.447, 0.296, 0.089],
      [-0.536, 0.008, 0.228],
    ],
    0.008,
    7,
  );
  f.block(gum, [-0.532, 0.009, 0.226], [0.037, 0.018, 0.027], 0.005);
  settle(f);
}

function small(f: Construction) {
  const p: V = [0.282, 0.158, 0];
  tyre(f, p, 0.158, 0.045, false);
  guard(f, p, 0.171, 0.041, 0.996, 2.526);
  f.lathe(
    hub,
    [-0.206, 0.097, 0],
    2,
    [
      [-0.212, 0.015],
      [0.212, 0.015],
    ],
    10,
  );
  for (let s of sides) {
    tyre(f, [-0.206, 0.097, 0.185 * s], 0.097, 0.044, false);
    f.tube(
      body,
      [
        [0.282, 0.158, 0.042 * s],
        [0.247, 0.281, 0.046 * s],
        [0.211, 0.397, 0.019 * s],
      ],
      0.019,
      8,
    );
    f.tube(
      body,
      [
        [-0.206, 0.101, s * 0.124],
        [-0.164, 0.234, s * 0.074],
        [-0.097, 0.269, 0],
      ],
      0.016,
      8,
    );
  }
  f.tube(
    body,
    [
      [-0.179, 0.261, 0],
      [-0.022, 0.231, 0],
      [0.091, 0.291, 0],
      [0.217, 0.418, 0],
    ],
    0.031,
    9,
  );
  f.tube(
    brushed,
    [
      [0.211, 0.379, 0],
      [0.169, 0.561, 0],
    ],
    0.017,
    8,
  );
  f.tube(
    body,
    [
      [0.231, 0.363, 0],
      [0.189, 0.504, 0],
    ],
    0.028,
    9,
  );
  handle(f, 0.172, 0.557, 0.201, -0.05, gum);
  f.block(coated(0.64), [-0.241, 0.162, 0], [0.163, 0.044, 0.303], 0.019);
  f.tube(
    hub,
    [
      [-0.14, 0.241, 0],
      [-0.14, 0.329, 0],
    ],
    0.022,
    9,
  );
  quilt(f, [-0.141, 0.332, 0], leather(0xb9a280), true);
  crank(f, p[0], p[1], 0.078, 0.044);
  if (f.near) {
    f.block(industrial(0x9d3031), [-0.317, 0.174, 0], [0.027, 0.049, 0.081], 0.009);
    f.block(ash, [-0.031, 0.268, 0], [0.061, 0.037, 0.049], 0.017);
    f.oval(bell, [0.188, 0.595, 0.081], [0.036, 0.031, 0.031], 10, 6);
  }
  settle(f);
}
function scooter(f: Construction) {
  const r = 0.087;
  tyre(f, [-0.372, r, 0], r, 0.038, false);
  tyre(f, [0.398, r, 0], r, 0.038, false);
  guard(f, [-0.372, r, 0], r + 0.007, 0.027, 0.41, 2.561);
  f.block(body, [-0.017, 0.097, 0], [0.621, 0.061, 0.173], 0.026);
  f.block(gum, [-0.013, 0.126, 0], [0.572, 0.016, 0.151], 0.007);
  for (let s of sides) {
    f.tube(
      brushed,
      [
        [-0.371, r, 0.034 * s],
        [-0.277, 0.099, 0.044 * s],
      ],
      0.016,
      8,
    );
    f.tube(
      body,
      [
        [0.398, r, 0.037 * s],
        [0.377, 0.216, 0.034 * s],
        [0.366, 0.252, 0.019 * s],
      ],
      0.016,
      9,
    );
  }
  f.tube(
    ash,
    [
      [0.398, r, 0],
      [0.261, 1.004, 0],
    ],
    0.019,
    10,
  );
  f.tube(
    body,
    [
      [0.203, 0.093, 0],
      [0.292, 0.153, 0],
      [0.372, 0.293, 0],
    ],
    0.039,
    10,
  );
  f.tube(
    body,
    [
      [0.372, 0.222, 0],
      [0.281, 0.838, 0],
    ],
    0.024,
    10,
  );
  f.tube(
    blackIron,
    [
      [0.289, 0.776, 0],
      [0.279, 0.848, 0],
    ],
    0.031,
    8,
  );
  handle(f, 0.261, 0.996, 0.237, 0, gum);
  f.block(ash, [0.384, 0.351, 0], [0.067, 0.117, 0.091], 0.029);
  f.lathe(
    glass(0xc8bc96),
    [0.409, 0.371, 0],
    0,
    [
      [0.009, 0.032],
      [0.029, 0.027],
    ],
    10,
  );
  f.tube(
    iron,
    [
      [-0.133, 0.116, 0.038],
      [-0.187, 0.008, 0.152],
    ],
    0.008,
    6,
  );
  if (f.near) {
    for (let j = 0; j < 12; j++)
      f.block(iron, [-0.258 + 0.043 * j, 0.135, 0], [0.022, 0.003, 0.104], 0.001);
    f.tube(
      rubber(0x252a29),
      samplePath(
        [
          [0.267, 1.022, 0.142],
          [0.397, 0.991, 0.096],
          [0.419, 0.857, 0.027],
          [0.339, 0.636, 0.023],
          [0.39, 0.269, 0.011],
        ],
        4,
      ),
      0.005,
      6,
    );
  }
  settle(f);
}
export const cycles = [
  ornament('roadster', 1.793, 1.081, 0.634, 12, roadster),
  ornament('trike', 0.937, 0.652, 0.467, 10, small),
  ornament('kick', 1.056, 1.124, 0.518, 11, scooter),
];
