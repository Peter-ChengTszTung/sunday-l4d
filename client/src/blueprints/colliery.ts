import { spec, form, Construction, furnish, glass, type Placement } from './surfaces';
import { nickel, brushed } from './joinery';
import { mixPaint, samplePath, type V } from '../realism/forge';
import { iron, brass, sides } from '../realism/supply';

const { sin, cos, PI } = Math;
import {
  industrial,
  livery,
  railBase,
  blackIron,
  ash,
  scaleRust,
  coupling,
  wheelset,
} from './bogie';
import { beam } from './cargo';
import { herald, staple } from './hillline';
import { access, brakeWheel } from './wagons';

const tau = 2 * PI;
import { rim } from './reservoirs';
import { frontGlass } from './hillline';
const soot = industrial(0x2e302d),
  bronze = industrial(0xa08246),
  brick = industrial(0x843a27),
  coal = industrial(0x171c1d);
const drivers = [-2.194, -0.717, 0.76];
const rimR = 0.667,
  axleY = 0.041 + rimR,
  deckY = 1.462;
function driver(f: Construction, z: number) {
  const seg = f.near ? 32 : 14;
  f.lathe(
    ash,
    [0, axleY, z],
    0,
    [
      [-0.872, 0.132],
      [0.872, 0.132],
    ],
    f.near ? 16 : 7,
  );
  for (const s of sides) {
    const p: V = [0.721 * s, axleY, z];
    // Clear spaces between spokes show the chassis behind the drivers.
    if (!f.near) {
      f.lathe(
        brick,
        p,
        0,
        [
          [-0.078, 0.537],
          [-0.078, axleY],
          [0.081, axleY],
          [0.081, 0.537],
        ],
        14,
        false,
        true,
      );
      f.lathe(
        blackIron,
        p,
        0,
        [
          [-0.116, 0.186],
          [0.124, 0.186],
        ],
        8,
      );
    } else {
      f.lathe(
        brushed,
        p,
        0,
        [
          [-0.082, rimR - 0.092],
          [-0.079, rimR - 0.014],
          [-0.068, rimR],
          [0.072, rimR],
          [0.082, rimR - 0.027],
          [0.081, rimR - 0.086],
        ],
        seg,
        false,
        true,
      );
      f.lathe(
        blackIron,
        [0.641 * s, axleY, z],
        0,
        [
          [-0.023, rimR - 0.029],
          [-0.012, axleY],
          [0.012, axleY],
          [0.021, rimR - 0.033],
        ],
        seg,
        false,
        true,
      );
      f.lathe(
        brick,
        p,
        0,
        [
          [-0.041, 0.526],
          [-0.068, 0.591],
          [0.068, 0.591],
          [0.043, 0.526],
        ],
        seg,
        false,
        true,
      );
      f.lathe(
        brick,
        p,
        0,
        [
          [-0.103, 0.112],
          [-0.086, 0.163],
          [0.081, 0.162],
          [0.117, 0.123],
        ],
        f.n,
      );
      f.lathe(
        ash,
        [0.855 * s, axleY, z],
        0,
        [
          [-0.032, 0.106],
          [0.032, 0.106],
        ],
        f.n,
      );
    }
    const t = s === 1 ? -0.916 : 0.655;
    for (let i = 0; i < (f.near ? 17 : 9); i++) {
      const angle = (i * tau) / (f.near ? 17 : 9);
      const end: V = [p[0], axleY + 0.563 * sin(angle), z + 0.563 * cos(angle)];
      beam(f, brick, p, end, 0.083, 0.049, f.near ? 0.009 : 0);
    }
    // A counterweight on the opposite side of each crank pin.
    if (f.near) {
      const arc: V[] = [];
      for (let j = -4; j <= 4; j++) {
        const a = t + PI + j * 0.211;
        arc.push([s * 0.767, axleY + 0.489 * sin(a), z + 0.489 * cos(a)]);
      }
      f.tube(ash, arc, [0.049, 0.071, 0.11, 0.13, 0.135, 0.129, 0.112, 0.079, 0.036], 8);
    }
    const q: V = [s * 0.85, axleY + 0.313 * sin(t), z + 0.313 * cos(t)];
    beam(f, brick, p, q, 0.123, 0.169, 0.018);
    f.lathe(
      brushed,
      q,
      0,
      [
        [-0.176, 0.071],
        [0.176, 0.071],
      ],
      f.near ? 16 : 8,
    );
    f.pin(ash, 1.037 * s, q[1], q[2], 0.067, 0);
  }
}
function rods(f: Construction, s: number) {
  const t = s === 1 ? -0.916 : 0.655;
  const hub = (j: number, x = 0.953): V => [
    x * s,
    axleY + 0.313 * sin(t),
    drivers[j] + 0.313 * cos(t),
  ];
  const a = hub(0),
    b = hub(1, 1.074),
    c = hub(2);
  beam(f, iron, a, c, 0.073, 0.092, 0.014);
  const guide: V = [1.073 * s, 0.838, 2.411];
  beam(f, brushed, b, guide, 0.081, 0.119, 0.014);
  for (let p of [a, b, c, guide]) {
    f.lathe(
      iron,
      p,
      0,
      [
        [-0.047, 0.108],
        [0.047, 0.108],
      ],
      f.n,
    );
    if (f.near)
      f.lathe(
        blackIron,
        [p[0] + s * 0.049, p[1], p[2]],
        0,
        [
          [-0.012, 0.081],
          [0.017, 0.079],
        ],
        9,
      );
    f.pin(nickel, p[0] + s * 0.076, p[1], p[2], 0.038, 0);
  }
  f.block(iron, [1.018 * s, 0.991, 2.214], [0.115, 0.116, 1.676], 0.008);
  f.block(iron, [1.018 * s, 0.684, 2.217], [0.113, 0.12, 1.66], 0.012);
  f.block(ash, [1.033 * s, 0.827, 2.441], [0.119, 0.298, 0.281], 0.027);
  const body: V = [1.031 * s, 0.859, 3.644];
  f.lathe(
    livery(0.826),
    body,
    2,
    [
      [-0.691, 0.331],
      [-0.642, 0.386],
      [0.582, 0.387],
      [0.63, 0.322],
    ],
    f.n,
  );
  for (let k of sides) {
    const p: V = [body[0], body[1], body[2] + k * 0.619];
    f.lathe(
      blackIron,
      p,
      2,
      [
        [-0.074, 0.411],
        [0.074, 0.411],
      ],
      f.n,
    );
    f.lathe(
      ash,
      p,
      2,
      [
        [-0.141, 0.325],
        [0.141, 0.325],
      ],
      f.n,
    );
    if (f.near)
      for (let i = 0; i < 14; i++) {
        const a = (tau * i) / 14;
        f.pin(brushed, p[0] + sin(a) * 0.362, p[1] + cos(a) * 0.362, p[2] + k * 0.077, 0.019);
      }
  }
  f.lathe(
    nickel,
    [1.037 * s, 0.836, 2.737],
    2,
    [
      [-0.241, 0.071],
      [0.261, 0.071],
    ],
    f.n,
  );
  if (f.near) {
    const tip: V = [1.215 * s, 1.153, 2.977];
    f.lathe(
      ash,
      [1.172 * s, b[1], b[2]],
      0,
      [
        [-0.051, 0.064],
        [0.056, 0.062],
      ],
      f.n,
    );
    beam(f, scaleRust, [1.214 * s, b[1], b[2]], tip, 0.03, 0.047, 0.007);
    beam(f, ash, [1.224 * s, 0.842, 2.824], [1.228 * s, 1.273, 3.091], 0.034, 0.081);
    f.lathe(
      blackIron,
      tip,
      0,
      [
        [-0.063, 0.057],
        [0.062, 0.057],
      ],
      f.n,
    );
  }
}

function house(f: Construction, code: string) {
  const x = 1.338,
    z = -3.879,
    d = 2.841;
  // Sheet metal with rolled corners under a bowed roof.
  f.block(livery(), [0, 2.124, z], [x * 2, 2.341, d], 0.128);
  f.block(soot, [0, 3.257, z], [x * 2 + 0.053, 0.126, d + 0.057], 0.034);
  const r = x + 0.166;
  const spans = f.near ? 26 : 10;
  f.surface(soot, spans, 1, (u, v) => {
    const a = (u - 0.5) * 2;
    return [a * r, 3.548 - 0.346 * a * a, z + (0.5 - v) * (d + 0.393)];
  });
  // Close the underside of the rolled sheet and the two tympana.
  f.face(
    blackIron,
    [
      [-r, 3.202, z - 0.5 * (d + 0.393)],
      [r, 3.202, z - 0.5 * (d + 0.393)],
      [r, 3.202, z + 0.5 * (d + 0.393)],
      [-r, 3.202, z + 0.5 * (d + 0.393)],
    ],
    [0, -1, 0],
  );
  const arch = (v: number): V[] =>
    Array.from({ length: spans + 1 }, (_, i): V => {
      const x = (i / spans) * 2 - 1;
      return [x * r, 3.548 - 0.346 * x * x, z + v];
    });
  for (let s of sides) {
    const a = arch(s * (d + 0.393) * 0.5);
    f.face(soot, a, [0, 0, s]);
    if (f.near) {
      f.tube(ash, a, 0.019, 8);
      f.block(blackIron, [0, 3.203, z + s * (d + 0.396) * 0.5], [2 * r, 0.057, 0.041], 0.008);
      for (let i = 0; i < 3; i++)
        f.block(
          ash,
          [0, 3.307 + i * 0.067, z + s * (d + 0.428) * 0.5],
          [0.91 - 0.157 * i, 0.031, 0.071],
          0.009,
        );
    }
    const end = new Construction(f.near, {});
    for (let side of sides) {
      if (s < 0) {
        if (!f.near) {
          end.block(glass(), [side * 0.557, 2.653, 0.052], [0.912, 0.824, 0.052]);
          continue;
        }
        frontGlass(end, side * 0.557, 2.653, 0.013, 0.912, 0.824);
        end.block(bronze, [side * 0.557, 2.653, 0.075], [0.036, 0.814, 0.041]);
      } else {
        end.lathe(
          brass,
          [side * 0.893, 2.794, 0.036],
          2,
          [
            [0, 0.277],
            [0.093, 0.267],
          ],
          f.n,
        );
        end.lathe(
          glass(0x182123),
          [side * 0.893, 2.794, 0.127],
          2,
          [
            [0, 0.231],
            [0.017, 0.214],
          ],
          f.n,
        );
      }
    }
    end.block(industrial(0xa68343), [0, 2.034, 0.023], [2.517, 0.067, 0.028]);
    f.put(end.g, [0, 0, z + s * d * 0.5], s > 0 ? 0 : PI);
    const g = new Construction(f.near, {});
    g.block(soot, [0, 2.657, 0.029], [2.191, 0.852, 0.086], 0.044);
    g.block(blackIron, [0, 2.657, 0.074], [2.078, 0.748, 0.025], 0.011);
    for (let m of sides) {
      g.block(glass(0x1b2627), [m * 0.488, 2.672, 0.094], [0.903, 0.662, 0.023], 0.046);
      g.block(bronze, [m * 0.489, 2.679, 0.109], [0.026, 0.651, 0.018]);
    }
    g.block(industrial(0xb7853f), [0, 2.086, 0.033], [d - 0.216, 0.061, 0.045], 0.008);
    g.block(ash, [0, 2.232, 0.069], [2.399, 0.086, 0.169], 0.016);
    g.block(ash, [0, 3.104, 0.084], [2.455, 0.052, 0.209], 0.017);
    g.block(ash, [0, 3.218, 0.102], [d + 0.407, 0.074, 0.145], 0.011);
    herald(g, 'MBR ' + code, [s * 0.108, 1.75, 0.021], 1.349, 0.351, brick);
    for (let a of sides) {
      staple(g, [a * 1.157, 1.418, 0.016], [a * 1.157, 2.478, 0.016], [0, 0, 0.126], iron, 0.019);
      if (f.near)
        for (let i = 0; i < 8; i++) g.pin(iron, a * 1.253, 1.294 + i * 0.223, 0.022, 0.017);
    }
    access(g, -s * 0.839, 0.338, 0.075, 0.503, 0.993, ash);
    for (let i = 0; i < 3; i++)
      g.block(ash, [-s * 0.839, 0.409 + i * 0.296, 0.131], [0.566, 0.046, 0.216], 0.012);
    g.block(blackIron, [0, 1.26, 0.015], [d - 0.142, 0.067, 0.122], 0.009);
    f.put(g.g, [x * s, 0, z], s * 0.5 * PI);
  }
  f.block(blackIron, [0, 3.536, z], [0.966, 0.073, 1.203], 0.018);
  f.block(ash, [0, 3.586, z], [1.084, 0.063, 1.313], 0.019);
}
function funnel(f: Construction) {
  const n = f.near ? 32 : 9;
  const p: V = [0, 2.93, 3.505];
  f.lathe(
    soot,
    p,
    1,
    [
      [-0.136, 0.457],
      [-0.023, 0.448],
      [0.069, 0.381],
      [0.118, 0.351],
      [0.447, 0.343],
      [0.564, 0.391],
      [0.63, 0.442],
      [0.685, 0.442],
      [0.708, 0.351],
      [0.65, 0.297],
      [0.037, 0.287],
    ],
    n,
    false,
  );
  rim(f, bronze, [0, p[1] + 0.594, p[2]], 0.418, 0.061, 0.023, n);
  f.lathe(
    coal,
    p,
    1,
    [
      [0.053, 0.31],
      [0.087, 0.297],
    ],
    n,
  );
  for (let i = 0; i < 2; i++) {
    const z = 0.658 - 2.107 * i,
      r = i === 0 ? 0.461 : 0.314;
    f.lathe(
      i === 0 ? livery() : bronze,
      [0, 2.813, z],
      1,
      [
        [-0.091, r + 0.079],
        [0.048, r + 0.077],
        [0.147, r],
        [0.439, r],
        [0.518, r - 0.042],
        [0.574, r - 0.112],
        [0.59, r - 0.231],
      ],
      n,
    );
    rim(f, i === 0 ? ash : blackIron, [0, 3.212, z], r, 0.061, 0.017, n);
  }
  // Cast bell suspended in a yoke.
  f.tube(
    blackIron,
    [
      [-0.235, 2.884, 2.109],
      [-0.235, 3.362, 2.109],
      [0, 3.403, 2.109],
      [0.235, 3.362, 2.109],
      [0.235, 2.884, 2.109],
    ],
    0.031,
    f.near ? 8 : 5,
  );
  f.lathe(
    brass,
    [0, 3.076, 2.109],
    1,
    [
      [0, 0.196],
      [0.064, 0.161],
      [0.206, 0.105],
      [0.246, 0.016],
      [0.345, 0.039],
    ],
    f.n,
  );
}
function face(f: Construction, code: string) {
  const n = f.near ? 40 : 13;
  const y = 2.149,
    z = 4.457;
  f.lathe(
    soot,
    [0, y, z],
    2,
    [
      [-2.328, 0.814],
      [-2.163, 0.841],
      [-0.047, 0.841],
      [0.026, 0.822],
    ],
    n,
  );
  rim(f, ash, [0, y, z - 0.071], 0.843, 0.108, 0.04, n, 2);
  f.lathe(
    blackIron,
    [0, y, z],
    2,
    [
      [0.013, 0.736],
      [0.094, 0.727],
      [0.14, 0.629],
      [0.186, 0.359],
      [0.204, 0.127],
    ],
    n,
  );
  f.lathe(
    soot,
    [0, y, z],
    2,
    [
      [0.122, 0.524],
      [0.182, 0.372],
      [0.204, 0.206],
    ],
    n,
  );
  for (let t of [-1, 1]) {
    const yy = y + t * 0.246;
    f.block(ash, [-0.197, yy, z + 0.139], [0.947, 0.082, 0.109], 0.018);
    f.block(iron, [-0.653, yy, z + 0.112], [0.134, 0.17, 0.168], 0.024);
    if (f.near)
      f.lathe(
        blackIron,
        [-0.609, yy, z + 0.19],
        1,
        [
          [-0.109, 0.046],
          [0.113, 0.046],
        ],
        10,
      );
  }
  for (let i = 0; i < (f.near ? 17 : 10); i++) {
    const a = (tau * i) / (f.near ? 17 : 10);
    const x = 0.703 * sin(a),
      b = y + 0.703 * cos(a);
    beam(
      f,
      iron,
      [x * 1.097, y + (b - y) * 1.097, z + 0.072],
      [x * 0.878, y + (b - y) * 0.878, z + 0.137],
      0.057,
      0.074,
      0.007,
    );
    if (f.near) f.pin(brushed, x, b, z + 0.143, 0.034);
  }
  brakeWheel(f, [0, y, z + 0.254], 0.165, bronze);
  f.block(ash, [0, 3.022, z - 0.146], [0.341, 0.352, 0.22], 0.019);
  f.lathe(
    blackIron,
    [0, 3.189, z],
    2,
    [
      [-0.368, 0.133],
      [-0.336, 0.214],
      [0.101, 0.214],
      [0.143, 0.219],
    ],
    f.n,
  );
  f.lathe(
    iron,
    [0, 3.189, z + 0.131],
    2,
    [
      [0, 0.219],
      [0.061, 0.206],
      [0.076, 0.169],
    ],
    f.n,
  );
  f.lathe(
    glass(0x645e4c),
    [0, 3.189, z + 0.203],
    2,
    [
      [0, 0.163],
      [0.024, 0.149],
      [0.044, 0.073],
    ],
    f.n,
  );
  f.block(soot, [0, 2.89, z + 0.059], [0.681, 0.243, 0.178], 0.014);
  herald(f, code, [0, 2.888, z + 0.159], 0.637, 0.243, brick);
  if (f.near)
    for (let s of sides)
      staple(
        f,
        [s * 0.759, 1.733, z - 0.086],
        [s * 0.759, 2.499, z - 0.086],
        [s * 0.159, 0, 0.243],
        iron,
      );
}
function retired(f: Construction, code: string) {
  const n = f.near ? 42 : 18;
  for (let s of sides) {
    coupling(f, [0, 0.764, 5.385 * s], s, 2.675, s > 0);
    f.block(brick, [0, 0.826, s * 5.514], [2.646, 0.252, 0.049], 0.019);
    f.block(blackIron, [s * 0.367, 0.883, 0], [0.141, 0.657, 10.656], 0.033);
    f.block(blackIron, [s * 0.515, 1.156, 0], [0.081, 0.316, 10.636], 0.014);
  }
  for (let z of drivers) driver(f, z);
  for (let z of [-4.19, 2.699, 4.169]) {
    wheelset(f, z, 0.347);
    f.block(ash, [0, 0.592, z], [1.261, 0.74, 0.354], 0.023);
    for (let s of sides) {
      f.block(blackIron, [s * 0.944, 0.499, z], [0.164, 0.51, 0.406], 0.017);
      f.pin(ash, 1.035 * s, 0.389, z, 0.096, 0);
    }
  }
  f.block(ash, [0, deckY - 0.223, 0], [1.032, 0.29, 10.738], 0.022);
  f.block(ash, [0, deckY, -0.204], [2.861, 0.136, 10.279], 0.024);
  f.block(coal, [0, deckY - 0.151, 4.738], [2.778, 0.319, 0.694], 0.041);
  f.lathe(
    livery(),
    [0, 2.149, 0],
    2,
    [
      [-2.559, 0.773],
      [2.272, 0.773],
    ],
    n,
  );
  for (let i = 0; i < 4; i++)
    rim(f, industrial(0x9d804e), [0, 2.149, -2.242 + i * 1.449], 0.773, 0.073, 0.026, n, 2);
  for (let s of sides) {
    rods(f, s);
    const a = new Construction(f.near, {});
    a.block(soot, [0, 1.386, -0.051], [7.538, 0.151, 0.107], 0.014);
    a.block(bronze, [0, 1.426, 0.016], [7.553, 0.029, 0.043], 0.004);
    f.put(a.g, [s * 1.409, 0, 1.149], (s * PI) / 2);
    const p = (x: number, y: number, z: number): V => [x * s, y, z];
    if (f.near)
      for (let i = 0; i < 6; i++) {
        const z = -2.183 + i * 1.062;
        f.tube(blackIron, [p(0.693, 2.337, z), p(0.972, 2.391, z)], 0.037, f.near ? 10 : 4);
        if (f.near) f.oval(iron, p(0.971, 2.393, z), [0.049, 0.045, 0.048], f.near ? 10 : 5, 4);
      }
    f.tube(iron, [p(0.967, 2.39, -2.521), p(0.967, 2.39, 4.33)], 0.027, f.near ? 9 : 5);
    f.tube(
      soot,
      samplePath(
        [
          p(0.669, 2.343, 3.289),
          p(0.976, 2.265, 3.289),
          p(1.148, 1.992, 3.289),
          p(1.156, 1.103, 3.289),
        ],
        f.near ? 6 : 2,
      ),
      0.124,
      f.near ? 13 : 6,
    );
    f.lathe(
      blackIron,
      p(1.149, 1.734, 3.289),
      1,
      [
        [-0.057, 0.164],
        [0.052, 0.164],
      ],
      f.n,
    );
    if (f.near) {
      for (let j = 0; j < 2; j++) {
        const x = 1.161 + j * 0.076,
          y = 1.74 + j * 0.116;
        f.tube(
          j === 0 ? scaleRust : iron,
          samplePath(
            [
              p(x, y, -2.564),
              p(x, y, -2.076),
              p(x, 1.606, -1.767),
              p(x, 1.613, 1.621),
              p(0.923, 1.681, 2.315),
              p(0.736, 2.014, 2.41),
            ],
            3,
          ),
          0.032,
          f.n * 0.5,
        );
      }
      for (let j = 0; j < 4; j++) {
        const z = -2.358 + j * 1.294;
        f.lathe(
          ash,
          p(0.855, 1.759, z),
          0,
          [
            [-0.366, 0.148],
            [0.366, 0.148],
          ],
          f.n,
        );
        f.pin(iron, s * 1.217, 1.759, z, 0.109, 0);
      }
      for (let j = 0; j < 39; j++)
        f.pin(iron, 1.432 * s, deckY + 0.003, -2.439 + j * 0.192, 0.013, 0);
    }
  }
  funnel(f);
  house(f, code);
  face(f, code);
  f.orient();
}
const fleet = [
  [30, 202, '728'],
  [37, 202, '731'],
  [51, 202, '732'],
  [28, 240, '705'],
] as const;
export const engines = fleet.map(([, , code]) =>
  spec(
    'steam-' + code,
    ['tank'],
    {},
    25,
    form('main', [0, 1.867, 0], [3.179, 3.734, 12], (f) => retired(f, code)),
  ),
);
export function roundhouse(a: Placement) {
  const { p, chapter } = a;
  if (chapter !== 'ch3' || p.type !== 'tank' || p.look || a.len !== 12) return false;
  const j = fleet.findIndex(([x, z]) => p.x === x && p.z === z);
  if (j < 0) return false;
  furnish(
    { ...a, yaw: p.w > p.d ? -PI * 0.5 : 0 },
    engines[j],
    mixPaint(p.color ?? 0x434943, 0x292f2d, 0.4),
    0,
    0,
    railBase,
  );
  return true;
}
