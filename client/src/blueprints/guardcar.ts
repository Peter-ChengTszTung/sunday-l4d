import { ornament, Construction, glass, lit } from './surfaces';
import { brushed } from './joinery';
import { M, type Paint } from '../realism/forge';
import { iron, graphite, brass, rub, chalk, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';

const { sin, cos, round, max, PI } = Math;

import { dialFace, push } from './panel';
import { beam } from './cargo';

import { shellCream, goldLeaf, frontGlass, staple, herald } from './hillline';
import { livery, ash, scaleRust, railYellow, blackIron, industrial, torsion } from './bogie';

/** Bertha's second half is a playable Guard command car. All stations are
 * relative to the faces of the existing 6 by 4 tile room, in metres.
 * The open bays are the side shutter and the gangway at the east end. */
const taupe = industrial(0x807357),
  tar = oxide(0x24292a),
  offwhite = industrial(0xc4b99c);
function band(g: Construction, w: number) {
  const run = w + 0.027;
  for (const [h0, h1, z, c] of [
    [0, 0.825, 0.046, tar],
    [0.809, 1.154, 0.086, ash],
    [1.141, 1.963, 0.053, livery()],
    [1.953, 2.023, 0.064, goldLeaf],
    [2.014, 3.4, 0.053, shellCream],
  ] as const)
    g.block(c, [0, (h1 + h0) * 0.5, 0.017], [run, h1 - h0, z * 2], 0.016);
  g.block(blackIron, [0, 0.865, 0.091], [w, 0.112, 0.064], 0.014);
  g.block(iron, [0, 1.149, 0.095], [w, 0.042, 0.121], 0.016);
  g.block(livery(0.726), [0, 3.346, 0.063], [w, 0.096, 0.086], 0.018);
  for (let s of sides) {
    const x = (w * 0.5 - 0.118) * s;
    g.block(ash, [x, 1.621, 0.081], [0.159, 3.234, 0.078], 0.021);
    g.block(taupe, [x, 1.705, 0.109], [0.046, 3.073, 0.034], 0.01);
    if (!g.near) continue;
    for (let k = 0; k < 9; k++) g.pin(blackIron, x, 1.278 + 0.236 * k, 0.127, 0.018);
  }
  if (!g.near) return;
  const n = round(w / 0.412);
  for (let k = 0; k < n; k++) g.pin(iron, ((k + 0.5) / n - 0.5) * (w - 0.187), 1.038, 0.117, 0.022);
}

/** Suspension visible against the deep shadow below each uninterrupted wall. */
function wheelArch(f: Construction, x: number) {
  const r = 0.393,
    y = 0.438;
  if (!f.near) {
    f.block(ash, [x, 0.592, 0.127], [2.378, 0.32, 0.152]);
    for (let s of sides)
      f.lathe(
        ash,
        [x + 0.882 * s, y, 0.021],
        2,
        [
          [0, r],
          [0.175, r],
        ],
        8,
      );
    return;
  }
  f.block(blackIron, [x, 0.723, 0.112], [2.854, 0.434, 0.171], 0.081);
  for (let s of sides) {
    const a = x + 0.882 * s;
    f.lathe(
      ash,
      [a, y, 0.092],
      2,
      [
        [0, r],
        [0.134, r],
        [0.158, r - 0.042],
      ],
      f.n,
    );
    f.lathe(
      blackIron,
      [a, y, 0.246],
      2,
      [
        [0, 0.316],
        [0.031, 0.293],
      ],
      f.n,
    );
    f.block(ash, [a, 0.497, 0.246], [0.313, 0.284, 0.157], 0.036);
    f.lathe(
      graphite,
      [a, y, 0.307],
      2,
      [
        [0, 0.141],
        [0.076, 0.133],
      ],
      f.n,
    );
    if (f.near) {
      f.lathe(
        iron,
        [a, y, 0.38],
        2,
        [
          [0, 0.096],
          [0.019, 0.096],
        ],
        12,
      );
      for (let j = 0; j < 4; j++)
        f.pin(ash, a + 0.061 * cos(j * PI * 0.5), y + 0.061 * sin(j * PI * 0.5), 0.402, 0.016);
      beam(f, ash, [x + s * 0.407, 0.26, 0.294], [a, 0.608, 0.264], 0.096, 0.12, 0.018);
      torsion(f, x + s * 0.148, 0.462, 0.283);
    }
  }
  f.block(ash, [x, 0.645, 0.268], [2.392, 0.131, 0.103], 0.024);
  f.block(ash, [x, 0.288, 0.263], [1.04, 0.086, 0.131], 0.027);
  f.block(graphite, [x, 0.466, 0.132], [1.13, 0.256, 0.178], 0.031);
}
function cabGlass(f: Construction, x: number, w: number, litWindow = false) {
  const c: Paint = litWindow ? lit(0xc3965a) : [0x405052, M.window];
  f.block(blackIron, [x, 2.669, 0.084], [w, 1.088, 0.091], 0.044);
  f.block(iron, [x, 2.669, 0.128], [w - 0.114, 0.981, 0.053], 0.025);
  const n = max(2, round(w / 1.166)),
    d = (w - 0.176) / n;
  for (let j = 0; j < n; j++) {
    const a = x + ((j + 0.5) / n - 0.5) * (w - 0.176);
    f.block(rub, [a, 2.669, 0.146], [d - 0.036, 0.904, 0.058], 0.027);
    f.block(c, [a, 2.673, 0.162], [d - 0.091, 0.832, 0.056], 0.024);
    if (f.near) {
      f.block(iron, [a, 2.958, 0.191], [d - 0.059, 0.029, 0.022]);
      if (litWindow)
        for (let k = 0; k < 6; k++)
          f.block(taupe, [a, 3.044 - k * 0.056, 0.193], [d - 0.081, 0.038, 0.021]);
    }
  }
  f.block(iron, [x, 2.102, 0.146], [w + 0.069, 0.033, 0.187]);
  f.block(livery(0.758), [x, 3.244, 0.184], [w + 0.079, 0.048, 0.317], 0.02);
}
function radiator(f: Construction, x: number, w: number) {
  const n = max(1, round(w / 1.342));
  f.block(offwhite, [x, 2.683, 0.089], [w, 1.119, 0.066], 0.024);
  for (let i = 0; i < n; i++) {
    const a = x + ((i + 0.5) / n - 0.5) * w;
    f.block(ash, [a, 2.681, 0.124], [w / n - 0.048, 0.984, 0.087], 0.043);
    f.vents(a, 2.681, 0.178, w / n - 0.171, 0.829, 12, iron);
    if (f.near)
      for (let k of sides) f.pin(iron, a + ((w / n) * 0.5 - 0.058) * k, 3.121, 0.171, 0.015);
  }
  staple(
    f,
    [x - w * 0.5 + 0.07, 1.914, 0.089],
    [x + w * 0.5 - 0.07, 1.914, 0.089],
    [0, 0, 0.119],
    railYellow,
    0.026,
  );
}
function hatch(f: Construction, x: number, w: number) {
  f.block(livery(0.856), [x, 1.521, 0.094], [w, 0.604, 0.057], 0.021);
  if (!f.near) return;
  f.block(livery(0.972), [x, 1.524, 0.127], [w - 0.104, 0.516, 0.017], 0.007);
  for (let s of sides)
    f.block(ash, [x - w * 0.5 + 0.027, 1.519 + s * 0.146, 0.127], [0.062, 0.104, 0.037]);
  staple(
    f,
    [x + w * 0.5 - 0.114, 1.446, 0.139],
    [x + w * 0.5 - 0.114, 1.611, 0.139],
    [0, 0, 0.047],
    brushed,
    0.011,
  );
}
function shutterHalf(f: Construction, right: boolean) {
  const s = right ? 1 : -1;
  const g = new Construction(f.near, {});
  band(g, 4);
  wheelArch(g, 0.174 * s);
  if (!right) {
    radiator(g, 0, 3.233);
    for (let k = -1; k <= 1; k++) hatch(g, k * 1.113, 1.056);
  } else {
    cabGlass(g, 0.253, 2.556, true);
    g.block(industrial(0x3f483b), [-0.269, 1.546, 0.108], [2.723, 0.716, 0.068], 0.033);
    for (let j of sides)
      for (let v of sides) g.pin(brass, -0.269 + j * 1.291, 1.546 + 0.291 * v, 0.149, 0.016);
    g.block(ash, [-1.821, 1.337, 0.174], [0.222, 0.529, 0.164], 0.044);
    g.lathe(
      brass,
      [-1.82, 1.415, 0.243],
      2,
      [
        [0, 0.076],
        [0.049, 0.076],
      ],
      14,
    );
    g.block(brass, [-1.825, 1.17, 0.218], [0.181, 0.146, 0.194], 0.019);
    g.pin(tar, -1.82, 1.166, 0.319, 0.027);
    staple(g, [-1.874, 1.211, 0.268], [-1.758, 1.211, 0.267], [0, 0.165, 0], brushed, 0.024);
  }
  for (let k of sides)
    staple(
      g,
      [1.849 * k, 1.251, 0.109],
      [1.849 * k, 2.522, 0.109],
      [0, 0, 0.167],
      railYellow,
      0.024,
    );
  f.put(g.g, [4 * s, 0, 4]);
}
function landward(f: Construction) {
  const g = new Construction(f.near, {});
  band(g, 12);
  for (let s of sides) wheelArch(g, s * 3.923);
  cabGlass(g, -4.171, 2.878);
  radiator(g, 1.571, 7.731);
  herald(g, 'MBR 9', [-4.209, 1.572, 0.134], 1.439, 0.396);
  herald(g, 'BERTHA', [1.688, 1.559, 0.114], 2.851, 0.467);
  for (let j = 0; j < 3; j++) for (let s of sides) hatch(g, 1.688 + s * (2.071 + j * 0.79), 0.735);
  f.put(g.g, [0, 0, -4], PI);
}
function ends(f: Construction) {
  const g = new Construction(f.near, {});
  band(g, 8);
  for (let s of sides) {
    frontGlass(g, s * 2.372, 2.713, 0.094, 1.963, 0.837);
    g.lathe(
      glass(0x93301e),
      [s * 3.498, 2.936, 0.101],
      2,
      [
        [0, 0.113],
        [0.081, 0.118],
      ],
      f.n,
    );
    hatch(g, s * 2.287, 1.313);
    if (f.near)
      for (let k = 0; k < 5; k++)
        staple(
          g,
          [s * 3.117, 0.591 + k * 0.331, 0.088],
          [s * 3.612, 0.591 + k * 0.331, 0.088],
          [0, 0, 0.139],
          iron,
          0.024,
        );
    const r = new Construction(f.near, {});
    band(r, 2);
    cabGlass(r, 0, 1.449);
    r.block(ash, [s * 0.747, 1.551, 0.167], [0.258, 3.093, 0.231], 0.038);
    staple(
      r,
      [s * 0.622, 0.77, 0.143],
      [s * 0.622, 2.041, 0.143],
      [0, 0, 0.214],
      railYellow,
      0.043,
    );
    f.put(r.g, [6, 0, 3 * s], PI * 0.5);
  }
  g.block(tar, [0, 1.437, 0.129], [2.441, 2.754, 0.196], 0.063);
  for (let j = 0; j < 5; j++)
    g.block(blackIron, [0, 1.537, 0.261 + j * 0.121], [2.47 - j * 0.053, 2.621, 0.081], 0.039);
  f.put(g.g, [-6, 0, 0], -PI * 0.5);
}

function crown(f: Construction) {
  f.block(blackIron, [0, 3.404, 0], [12.383, 0.186, 8.536], 0.077);
  f.block(livery(0.738), [0, 3.538, 0], [12.429, 0.233, 8.571], 0.107);
  f.block(livery(0.821), [0, 3.674, 0], [12.087, 0.166, 7.699], 0.071);
  for (let s of sides) {
    f.block(ash, [0, 3.769, 2.93 * s], [11.837, 0.067, 0.197], 0.023);
    f.block(tar, [-4.818, 3.827, 0.616 * s], [0.57, 0.26, 0.48], 0.087);
    f.lathe(
      brass,
      [-5.529, 3.971, 0.616 * s],
      0,
      [
        [-0.711, 0.189],
        [-0.681, 0.192],
        [-0.434, 0.124],
        [-0.209, 0.068],
        [0.506, 0.084],
        [0.671, 0.13],
        [0.801, 0.107],
      ],
      f.n,
    );
    f.lathe(
      blackIron,
      [-6.237, 3.971, 0.616 * s],
      0,
      [
        [-0.011, 0.172],
        [0.006, 0.169],
      ],
      f.n,
    );
    if (f.near)
      for (let j = -1; j <= 1; j++) {
        const x = j * 2.731 + 0.388,
          z = 1.537 * s;
        f.block(offwhite, [x, 3.802, z], [2.362, 0.124, 1.324], 0.044);
        f.block(ash, [x, 3.854, z], [2.177, 0.072, 1.19], 0.033);
        if (f.near)
          for (let i = -9; i <= 9; i++)
            f.block(blackIron, [x + i * 0.107, 3.898, z], [0.047, 0.039, 1.053]);
      }
    for (let j = 0; j < 3; j++)
      f.block(ash, [s * (2.127 + j * 0.051), 3.342, 4.013], [0.092, 0.323, 0.226], 0.028);
  }
  f.block(blackIron, [0, 3.262, 4.091], [4.056, 0.237, 0.137]);
}
export const carriage = ornament('guard-car', 13.672, 4.28, 8.908, 39, (f) => {
  shutterHalf(f, false);
  shutterHalf(f, true);
  landward(f);
  ends(f);
  crown(f);
});
/** An instrument wall in the original shallow alcove. The space in front is
 * intentionally unobstructed for players backing out of the finale. */
export const panelWall = ornament('instrument-wall', 4.038, 3.124, 0.714, 22, (f) => {
  const lacquer = industrial(0x3e554e),
    console = industrial(0x2d4240);
  f.block(tar, [0, 1.541, 0.012], [3.99, 3.082, 0.049]);
  for (let s of sides) {
    const x = 0.986 * s;
    f.block(lacquer, [x, 0.487, 0.074], [1.951, 0.974, 0.111], 0.029);
    f.block(console, [x, 0.478, 0.132], [1.792, 0.781, 0.047], 0.021);
    f.vents(x, 0.458, 0.171, 1.11, 0.394, 7, ash);
    f.block(lacquer, [x, 2.321, 0.044], [1.952, 1.404, 0.103], 0.045);
    f.block(tar, [x, 2.251, 0.104], [1.785, 1.108, 0.053], 0.021);
    f.block(industrial(0x4a5146), [x, 2.295, 0.129], [1.677, 0.896, 0.029], 0.011);
    if (f.near) {
      for (let j = 0; j < 9; j++)
        f.block(ash, [x, 1.938 + j * 0.091, 0.163], [1.667, 0.057, 0.047], 0.014);
      for (let k of sides)
        f.block(blackIron, [x + k * 0.734, 2.304, 0.174], [0.073, 0.911, 0.058], 0.011);
      for (let k of sides)
        staple(
          f,
          [x + k * 0.644, 0.724, 0.141],
          [x + k * 0.744, 0.724, 0.141],
          [0, 0, 0.077],
          brass,
          0.014,
        );
    }
  }
  f.block(lacquer, [0, 1.338, 0.086], [3.908, 0.703, 0.154], 0.056);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.93;
    f.block(tar, [x, 1.343, 0.159], [0.899, 0.561, 0.068], 0.026);
    f.block(ash, [x, 1.342, 0.186], [0.839, 0.523, 0.031], 0.014);
    dialFace(f, [x - 0.173, 1.382, 0.207], 0.177, i * 1.214 + 0.931, i === 1 || i === 2);
    for (let j = 0; j < 2; j++)
      dialFace(f, [x + 0.195, 1.242 + j * 0.219, 0.207], 0.094, 3.746 * i - 1.22 * j - 0.51);
    if (f.near) {
      for (let j of sides)
        for (let k of sides) f.pin(brushed, x + j * 0.382, 1.351 + k * 0.208, 0.204, 0.017);
      f.print(chalk, ['756', '2944', '147', '19'][i], x - 0.164, 1.146, 0.207, 0.029);
    }
  }
  f.block(iron, [0, 0.978, 0.169], [3.914, 0.078, 0.289], 0.032);
  if (f.near) {
    for (let j = -1; j <= 1; j++) {
      f.block(console, [j * 0.661, 0.992, 0.189], [0.589, 0.064, 0.193], 0.02);
      for (let i = 0; i < 5; i++)
        push(
          f,
          [j * 0.661 + (i - 2) * 0.101, 1.031, 0.239],
          i === 1 ? lit(0xcf7528) : i === 3 ? rub : brushed,
          0.027,
          1,
        );
    }
    f.tube(
      iron,
      [
        [-1.884, 0.941, 0.226],
        [-1.884, 0.89, 0.277],
        [-1.863, 0.881, 0.301],
        [1.864, 0.881, 0.301],
        [1.884, 0.89, 0.277],
        [1.884, 0.941, 0.224],
      ],
      0.02,
      8,
    );
    for (let s of sides) {
      const a = s * 1.79;
      for (let j = 0; j < 3; j++) {
        const x = a - j * 0.096 * s;
        f.cord(
          j === 0 ? scaleRust : rub,
          [
            [x, 2.903, 0.084],
            [x, 2.932, 0.173],
            [x, 2.881, 0.237 + j * 0.022],
            [x, 2.714, 0.247 + j * 0.022],
            [x, 1.899, 0.262 + j * 0.012],
            [x, 1.718, 0.221],
            [x, 1.662, 0.116],
          ],
          0.024,
        );
      }
    }
    herald(f, 'MBR 9', [0, 2.867, 0.162], 1.064, 0.267);
  }
});
