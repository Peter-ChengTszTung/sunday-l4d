// Workshop subassemblies in metres. Top-mounted objects consistently
// start at y=0. Skirt, shoes and braces are separate surfaces.
import { coated, alloy, glass, porcelain, timber, type Construction } from './surfaces';
import { tint, type Paint, type V, type Point } from '../realism/forge';
import { Supply, brass, ink, chalk, rub, iron, paper, sides } from '../realism/supply';
import { machined, oxide } from '../realism/workshop';

const { sin, min, abs } = Math;
export const nickel = alloy(0xa2a8a4);
export const brushed = machined(0x81857e);
export const pitch = oxide(0x262a29);
export const oak = timber(0x855f3b);
export const trim = timber(0x634831);
export const pale = porcelain(0xd5d1bf);
export const coffee = glass(0x322016);

/** Rectangular folding / trestle table with spring latches beneath
 * the top. A second leaf can be joined on the same frame for long tables. */
export function trestle(
  f: Construction,
  w: number,
  d: number,
  h: number,
  top: Paint = coated(),
  frame: Paint = iron,
) {
  const a = w / 2,
    b = d / 2,
    y = h - 0.092;
  f.block(pitch, [0, h - 0.051, 0], [w - 0.027, 0.068, d - 0.025], 0.019);
  f.block(top, [0, h - 0.024, 0], [w, 0.048, d], 0.016);
  if (f.near) f.block(timber(0x765436), [0, h - 0.053, 0], [w - 0.009, 0.014, d - 0.008], 0.004);
  for (const s of sides) {
    const x = (a - 0.174) * s;
    const half = b - 0.136;
    f.block(frame, [0, h - 0.094, s * (b - 0.081)], [w - 0.117, 0.041, 0.026], 0.006);
    f.tube(
      frame,
      [
        [x - s * 0.054, y, -half],
        [x - s * 0.054, y, half],
      ],
      0.026,
      f.near ? 14 : 6,
    );
    f.tube(
      frame,
      [
        [x - s * 0.022, 0.292, -half],
        [x - s * 0.022, 0.292, half],
      ],
      0.019,
      f.near ? 12 : 6,
    );
    for (const k of sides) {
      const z = k * half;
      f.tube(
        frame,
        [
          [x, 0.022, z],
          [x - s * 0.054, y, z],
        ],
        0.027,
        f.near ? 16 : 7,
      );
      f.lathe(
        rub,
        [x, 0, z],
        1,
        [
          [0, 0.034],
          [0.009, 0.037],
          [0.054, 0.033],
        ],
        f.near ? 12 : 6,
      );
      if (!f.near) continue;
      f.block(brushed, [x - s * 0.051, h - 0.12, k * (half + 0.033)], [0.089, 0.083, 0.016], 0.006);
      f.pin(nickel, x - s * 0.05, h - 0.13, k * (half + 0.041), 0.0137);
      const inner: V = [x - s * 0.297, h - 0.11, z - k * 0.084];
      f.tube(brushed, [[x - s * 0.033, h - 0.404, z], inner], 0.012, 9);
      f.block(iron, inner, [0.064, 0.065, 0.035], 0.003);
      f.tube(
        nickel,
        [
          [x - s * 0.031, h - 0.404, z],
          [x - s * 0.06, h - 0.37, z],
        ],
        0.016,
        9,
      );
      f.lathe(
        tint(0xffffff, 0.66),
        [x - s * 0.004, 0.068, z],
        1,
        [
          [-0.012, 0.03],
          [0.004, 0.029],
        ],
        10,
      );
      for (const off of [0.282, 0.076])
        f.pin(nickel, (a - off) * s, h - 0.094, k * (b - 0.067), 0.0063);
    }
  }
}

export function castor(f: Supply, origin: Point, yaw = 0, size = 1) {
  const t = new Supply(f.near),
    n = t.near ? 16 : 8;
  t.block(brushed, [0, 0.136, 0], [0.091, 0.017, 0.071], 0.006);
  t.lathe(
    rub,
    [-0.027, 0.061, 0],
    2,
    [
      [-0.022, 0.045],
      [-0.018, 0.061],
      [0.018, 0.061],
      [0.022, 0.045],
    ],
    n,
  );
  t.lathe(
    nickel,
    [-0.027, 0.061, 0],
    2,
    [
      [-0.024, 0.032],
      [0.024, 0.032],
    ],
    n,
  );
  for (const s of sides) {
    const arm = new Supply(f.near);
    arm.block(brushed, [0, 0, 0], [0.044, 0.097, 0.008], 0.003);
    t.put(arm.g, [-0.013, 0.087, s * 0.027], 0, 0, -0.37);
    t.pin(iron, -0.027, 0.061, 0.032 * s, 0.009);
  }
  f.put(t.g, origin, yaw, 0, 0, size);
}

export function mug(f: Supply, p: Point, a: number, c = 0xc8c4b3, stain = true) {
  const t = new Supply(f.near),
    china = porcelain(c),
    n = t.n;
  t.lathe(
    china,
    [0, 0, 0],
    1,
    [
      [0, 0.031],
      [0.007, 0.039],
      [0.028, 0.043],
      [0.102, 0.044],
      [0.105, 0.042],
      [0.102, 0.038],
      [0.02, 0.036],
      [0.009, 0.027],
    ],
    n,
  );
  if (stain)
    t.lathe(
      coffee,
      [0, 0.078, 0],
      1,
      [
        [-0.002, 0.0385],
        [0, 0.0385],
      ],
      n,
    );
  t.cord(
    china,
    [
      [0.038, 0.091, 0],
      [0.061, 0.093, 0],
      [0.074, 0.082, 0],
      [0.074, 0.057, 0],
      [0.058, 0.036, 0],
      [0.039, 0.031, 0],
    ],
    0.0062,
  );
  if (t.near) {
    t.lathe(
      oxide(0x475657),
      [0, 0.085, 0],
      1,
      [
        [-0.004, 0.0443],
        [0.004, 0.0445],
      ],
      n,
      false,
    );
    t.print(ink, 'EAST', 0, 0.067, 0.0444, 0.012);
  }
  f.put(t.g, p, a);
}

export function documentPile(f: Supply, p: Point, a: number, height = 0.012, mode = 0) {
  const t = new Supply(f.near);
  const w = 0.215,
    d = 0.304;
  const cover = paper([0x857252, 0x688087, 0xb09e74][mode % 3]);
  t.block(cover, [0, 0.002, 0], [w + 0.022, 0.004, d + 0.018]);
  t.block(paper(0xc9c1a7), [0, height * 0.5 + 0.003, 0], [w, height, d], 0.002);
  if (t.near) {
    const page = new Supply(true);
    page.block(paper(0xddd4bc), [0, 0, 0], [w, 0.001, d]);
    page.stamp(ink, -0.011, 0.00058, -0.109, 0.147, 0.002, true);
    page.print(ink, mode ? 'ORDER' : 'NORTH', -0.043, 0.00067, -0.126, 0.014, true);
    for (let j = 0; j < 23; j++) {
      const l = 0.09 + 0.087 * abs(sin(j * 9.42 + 0.11 * j * j));
      if (j === 8 || j === 16) continue;
      page.stamp(
        paper(j % 8 ? 0x898570 : 0x514b40),
        -0.088 + 0.5 * l,
        0.0007,
        -0.094 + j * 0.0093,
        l,
        j % 8 ? 0.0011 : 0.0023,
        true,
      );
    }
    page.block(paper(0xc7b169), [0.071, 0.0011, 0.109], [0.086, 0.001, 0.081]);
    page.print(paper(0x703a2e), '10 45', 0.073, 0.0017, 0.108, 0.011, true);
    t.put(page.g, [0.009, height + 0.0034, 0.006], -0.08);
    t.lathe(
      oxide(0x4a565d),
      [-0.13, height + 0.007, 0.01],
      2,
      [
        [-0.079, 0.001],
        [-0.064, 0.006],
        [0.039, 0.006],
        [0.041, 0.006],
        [0.073, 0.005],
      ],
      8,
    );
    t.block(brass, [-0.129, height + 0.012, 0.049], [0.004, 0.003, 0.049], 0.0013);
  }
  f.put(t.g, p, a);
}

/** Pressed carton, exposed corrugation around the lip and overlapping tape. */
export function carton(f: Supply, p: Point, a: number, size: Point, c = 0x987350, open = false) {
  const [w, h, d] = size;
  const t = new Supply(f.near),
    v = w / 2,
    r = d / 2;
  const board = paper(c),
    inner = paper(tint(c, 0.672)),
    edge = paper(tint(c, 1.19));
  if (open) {
    t.block(inner, [0, 0.015, 0], [w, 0.03, d], 0.003);
    for (const s of sides) {
      t.block(board, [s * (v - 0.006), h / 2, 0], [0.011, h, d - 0.024], 0.003);
      t.block(board, [0, h / 2, s * (r - 0.005)], [w, h, 0.01], 0.002);
      const flap = new Supply(f.near);
      const angle = s * (s > 0 ? -0.87 : 0.34);
      flap.block(edge, [0, d * 0.23, 0], [w - 0.011, d * 0.46, 0.006], 0.002);
      t.put(flap.g, [0, h - 0.003, s * (r - 0.005)], 0, angle);
    }
  } else {
    t.block(board, [0, h * 0.5, 0], [w, h, d], 0.007);
    for (const s of sides)
      t.block(
        paper(tint(c, 0.929 + s * 0.041)),
        [s * (v * 0.5 + 0.002), h - 0.001, 0],
        [v - 0.006, 0.007, d - 0.006],
        0.003,
      );
    t.block(paper(tint(c, 1.16)), [0, h + 0.003, 0], [0.053, 0.0017, d]);
    for (const s of sides)
      t.block(paper(tint(c, 1.137)), [0, h * 0.887, s * r], [0.053, h * 0.226, 0.002]);
  }
  if (t.near) {
    const b = min(0.14, w * 0.381);
    for (const s of sides) {
      t.block(
        chalk,
        [-v + b * 0.71, h * 0.579, s * (r + 0.00076)],
        [b, min(0.098, 0.411 * h), 0.001],
      );
      for (let i = 0; i < 16; i++)
        t.block(
          ink,
          [-v + b * (0.311 + 0.046 * i), h * 0.636, s * (r + 0.0017)],
          [0.0018 + 0.004 * abs(sin(i * 6.52)), min(0.026, h * 0.128), 0.001],
        );
      t.print(ink, 'M 240', -v + b * 0.68, h * 0.57 - 0.011, s * (r + 0.0018), b * 0.093, false, s);
      if (w > 0.34 && h > 0.225)
        t.print(ink, 'UP', v - 0.059, 0.086, s * (r + 0.001), 0.041, false, s);
    }
  }
  f.put(t.g, p, a);
}

// Extrusion across X of a laser-cut YZ outline. Either winding is valid.
// Body and cut edges can carry distinct finishes.
export function profile(
  f: Supply,
  c: Paint,
  edge: Paint,
  x: number,
  width: number,
  outline: readonly (readonly [number, number])[],
) {
  const points = (s: number) => outline.map(([y, z]): V => [x + s * width * 0.5, y, z]);
  const front = points(1),
    back = points(-1);
  f.contour(c, front, [1, 0, 0]);
  f.contour(c, back, [-1, 0, 0]);
  const sign = Math.sign(
    outline.reduce((n, [y, z], i) => {
      const [v, w] = outline[(i + 1) % outline.length];
      return n + y * w - z * v;
    }, 0),
  );
  for (let i = 0; i < front.length; i++) {
    const j = (i + 1) % front.length;
    const [y, z] = outline[i],
      [v, w] = outline[j];
    f.face(edge, [front[i], back[i], back[j], front[j]], [0, sign * (w - z), sign * (y - v)]);
  }
}
