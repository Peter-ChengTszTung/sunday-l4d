// Tin wind-up decoy. Millimetres, Y up, beak along -Z. Shared tool
// for the hand-held object, the case, and the walking mechanism.
import { Forge, M, add, mul, mixPaint, tint, tau, samplePath, type V, type Paint } from './forge';
import { type Project, brass, machined, oxide, black, dark, sides } from './workshop';
import { seedStream } from './grain';
const { sin, cos, abs, sqrt } = Math;
const ochre = 0xdba446,
  orange = 0xaf4b24;
const seam = oxide(0x684226),
  coin = machined(0xcca163),
  ink: Paint = [0x201d18, M.rubber];
const enamel = (c: number): Paint => [c, M.enamel];
const collar: Paint = [0x57665e, M.enamel];
const red: Paint = enamel(0x902c21);
const socket: V = [0, 106, 52];
export const feetAt: V[] = [
  [-31, 24, -1],
  [31, 24, -1],
];

function body(near: boolean) {
  const f = new Forge(),
    n = near ? 38 : 18;
  const r = seedStream(9291);
  const shell = (u: number, v: number): Paint => {
    const wear = Math.max(0, 0.133 - v) * 2.47 + 0.057 * sin(23 * u + 3 * v);
    return enamel(tint(mixPaint(ochre, 0x6d472e, wear), 0.953 + 0.044 * cos(tau * 3 * u)));
  };
  // The base is a pressed motor housing. Below it the two shoulder
  // screws and rubber rollers stand clear of the casing.
  f.loft(
    black,
    [
      [16, 42, 54, 0, 4, 0.734],
      [20, 51, 68, 0, 6, 0.759],
      [36, 56, 69, 0, 5, 0.801],
    ],
    n,
  );
  f.loft(
    seam,
    [
      [22.4, 52, 66, 0, 4],
      [25, 57, 71, 0, 4],
      [26, 57, 71, 0, 4],
    ],
    n,
  );
  f.loft(
    shell,
    [
      [24, 53, 69, 0, 5, 0.866],
      [27, 57, 74, 0, 6, 0.896],
      [36, 62, 83, 0, 7],
      [46, 65, 88, 0, 8],
      [62, 66, 94, 0, 10],
      [72, 64, 96, 0, 11],
      [85, 60, 96, 0, 15],
      [94, 53, 88, 0, 14],
      [102, 44, 72, 0, 8],
      [107, 31, 52, 0, 1],
      [108, 19, 35],
    ],
    n,
  );
  // Rolled joint around the two stamped halves.
  const band = [
    [58, 66.1, 93, 0, 10],
    [59, 67.1, 95, 0, 10],
    [62, 67.4, 95, 0, 10],
    [63, 66.6, 94, 0, 10],
  ] as const;
  f.loft(seam, band, n, false);
  f.loft(
    coin,
    [
      [59.4, 67.42, 95.31, 0, 10],
      [60.81, 67.66, 95.41, 0, 10],
    ],
    n,
    false,
  );
  // Swept tail, neck bearing and paint bands.
  f.loft(
    shell,
    [
      [64, 28, 18, 0, 83],
      [72, 35, 24, 0, 84],
      [87, 32, 23, 0, 97],
      [96, 29, 19, 0, 104],
      [109, 21, 13, 0, 114],
      [123, 8, 6, 0, 124],
      [126, 2, 2, 0, 127],
    ],
    n,
  );
  f.lathe(
    dark,
    [0, 94, -47],
    1,
    [
      [-13, 34],
      [5, 39],
      [9, 35],
    ],
    n,
  );
  f.lathe(
    collar,
    [0, 102, -47],
    1,
    [
      [-4, 39],
      [-3, 41],
      [6, 42],
      [8, 37],
    ],
    n,
  );
  f.lathe(
    brass,
    [0, 102, -47],
    1,
    [
      [4, 42.42],
      [6, 42.11],
    ],
    n,
    false,
  );
  f.loft(
    shell,
    [
      [103, 27, 29, 0, -46],
      [109, 36, 42, 0, -46],
      [118, 43, 49, 0, -47],
      [131, 48, 52, 0, -48],
      [143, 47, 49, 0, -49],
      [155, 42, 45, 0, -48],
      [166, 34, 37, 0, -47],
      [173, 24, 27, 0, -47],
      [177, 13, 16, 0, -46],
      [178, 4, 6, 0, -46],
    ],
    n,
  );
  // Upper and lower bill close either side of a dark slot.
  f.loft(
    enamel(orange),
    [
      [105, 12, 12, 0, -107],
      [108, 22, 19, 0, -107],
      [113, 29, 26, 0, -107, 0.82],
      [115, 31, 26, 0, -107, 0.87],
    ],
    n,
  );
  f.loft(
    ink,
    [
      [115, 31.7, 26, 0, -107, 0.87],
      [117, 31.2, 26, 0, -107, 0.88],
    ],
    n,
  );
  f.loft(
    enamel(0xd06a30),
    [
      [117, 32, 30, 0, -106, 0.841],
      [120, 33, 31, 0, -106, 0.879],
      [124, 31, 28, 0, -105],
      [128, 27, 23, 0, -103],
      [133, 21, 13, 0, -100],
      [135, 12, 9, 0, -97],
    ],
    n,
  );
  for (const s of sides) {
    f.oval(ink, [s * 11, 131.8, -111], [2.87, 1.8, 4], near ? 12 : 6, near ? 6 : 4);
    const eye: V = [s * 34.9, 143.4, -81.65];
    const axis: V = [s * 0.652, 0.167, -0.739];
    const seat = (d: number) => add(eye, mul(axis, d));
    f.tube(seam, [seat(-5), seat(0), seat(2.1)], [12, 12.4, 11], near ? 21 : 12);
    if (near) f.tube(coin, [seat(1.56), seat(2.81)], [11, 10.7], 21);
    f.oval([0x211f1b, M.glass], seat(2), [8.79, 9.26, 8.79], near ? 24 : 9, near ? 14 : 6);
    f.oval(enamel(0xdad8c3), add(seat(9), [0, 3, -0.8]), [1.46, 1.46, 1.41], near ? 10 : 6, 5);
    // A separate stamped wing with raised flutes and a single slotted
    // pivot. Upper and lower halves meet along a tarnished edge.
    const wing = (a: number, v: number, d = 0): V => {
      const z = 9 + v * 69 * cos(a);
      const y = 64 + v * (30 - 8 * cos(a)) * sin(a) + 0.127 * z;
      return [s * (74 - 19 * v * v + 0.032 * z + d), y, z];
    };
    const len = near ? 36 : 16;
    f.surface(
      (u, v) => enamel(tint(0xb57a31, 1.093 - v * 0.13)),
      len,
      near ? 10 : 4,
      (u, v) => wing(tau * u, 0.026 + 0.974 * v),
      { loop: true, reverse: s < 0 },
    );
    const rim = Array.from({ length: len + 1 }, (_, i) => wing((tau * i) / len, 0.841));
    f.tube(seam, rim, 1.88, near ? 9 : 5, false);
    for (let j = 0; j < 3; j++) {
      const path = Array.from({ length: near ? 14 : 7 }, (_, i): V => {
        const t = i / (near ? 13 : 6),
          z = -2 + 63 * t - abs(j - 1) * 6;
        const h = (j - 1) * (11 - 6 * t);
        const v = sqrt(((z - 9) / 69) ** 2 + (h / 29) ** 2);
        return [s * (74 - 19 * v * v + 0.032 * z), 64 + h + 0.127 * z, z];
      });
      f.tube(j === 1 ? coin : brass, path, near ? 1.47 : 1.67, near ? 7 : 5);
    }
    f.lathe(
      dark,
      [s * 72, 62, -14],
      0,
      [
        [-2.6, 10],
        [2.6, 10],
      ],
      near ? 20 : 10,
    );
    f.lathe(
      brass,
      [s * 75, 62, -14],
      0,
      [
        [-1.5, 7.81],
        [1.5, 7.81],
      ],
      near ? 24 : 12,
    );
    f.block(ink, [s * 76.51, 62, -14], [0.435, 1.78, 9.7], 0.102);
    if (near) {
      // Chips on the folded rim and around the neck.
      for (let j = 0; j < 18; j++) {
        const a = 2.95 + r() * 3.34,
          v = 0.812 + 0.067 * r();
        const p = wing(a, v, 1.54);
        const e = 0.44 + 1.28 * r();
        f.oval(j % 2 ? oxide(0x3c3026) : coin, p, [0.577 * e, e, 0.69 * e], 6, 4);
      }
      f.tube(
        red,
        samplePath(
          [
            [-2 * s, 167, -81],
            [6 * s, 157, -90],
            [16 * s, 149, -94],
          ],
          3,
        ),
        1.47,
        6,
      );
    }
  }
  // Bearing for the detachable key and its brass end stop.
  f.lathe(
    dark,
    socket,
    1,
    [
      [-13, 17],
      [-3, 15],
      [2, 14],
    ],
    near ? 28 : 13,
  );
  f.lathe(
    brass,
    socket,
    1,
    [
      [2, 13.47],
      [6, 13.47],
      [8, 9],
    ],
    near ? 24 : 12,
  );
  f.lathe(
    ink,
    socket,
    1,
    [
      [7, 8],
      [10, 8],
    ],
    near ? 18 : 10,
  );
  return f.orient().g;
}
function key(near: boolean) {
  const f = new Forge(),
    n = near ? 32 : 14;
  f.lathe(
    brass,
    [0, 0, 0],
    1,
    [
      [4, 5.36],
      [18, 5.36],
      [21, 7],
      [26, 7],
      [26.8, 5.97],
      [35, 5.98],
    ],
    near ? 18 : 8,
  );
  for (let s of sides) {
    f.lathe(
      brass,
      [s * 14.24, 43, 0],
      2,
      [
        [-3.48, 11],
        [-2.76, 14.69],
        [2.76, 14.69],
        [3.48, 11],
        [3.48, 8.62],
        [-3.48, 8.62],
      ],
      n,
      false,
      true,
    );
  }
  f.block(coin, [0, 35, 0], [11, 19, 6.11], 1.37);
  f.lathe(
    seam,
    [0, 37, 0],
    2,
    [
      [-3.72, 3.16],
      [3.72, 3.16],
    ],
    near ? 14 : 7,
  );
  return f.orient().g;
}
function foot(s: number, near: boolean) {
  const f = new Forge(),
    n = near ? 21 : 10;
  // Heel axles turn a single-crank webbed foot.
  const shoe = enamel(0xb94f28);
  f.tube(
    brass,
    [
      [0, 5, 0],
      [0, -8, 0],
      [0, -14, -8],
    ],
    [7, 6, 7],
    near ? 12 : 7,
  );
  f.lathe(
    black,
    [0, -12, -6],
    0,
    [
      [-5, 11.8],
      [5, 11.8],
    ],
    n,
  );
  f.loft(
    shoe,
    [
      [-23.93, 17, 23, 0, -17, 0.744],
      [-20, 21, 26, 0, -17, 0.785],
      [-14, 20, 25, 0, -17, 0.841],
      [-11, 14, 16, 0, -7],
    ],
    n,
  );
  for (let i = -1; i <= 1; i++)
    f.oval(shoe, [i * 13, -18, -36 - i * s * 2], [9, 5, 13], near ? 12 : 6, near ? 7 : 4);
  f.lathe(
    brass,
    [0, -12, -6],
    0,
    [
      [-8, 3.8],
      [8, 3.8],
    ],
    8,
  );
  return f.orient().g;
}
// The grip's local -Z points up when placed on a case or carried.
export function heldDecoy(f: Project) {
  const near = f.near;
  const rotate = ([x, y, z]: V): V => [x, z, -y];
  const mount = ([x, y, z]: V): V => [x, z, 24 - y];
  f.front = [0, 0, -155];
  f.place(body(near), mount, rotate);
  for (let i = 0; i < 2; i++)
    f.place(foot(sides[i], near), (p) => mount(add(p, feetAt[i])), rotate);
  f.piece('bob', mount(socket), (g) => g.place(key(near), (p) => mount(add(p, socket)), rotate));
}
// The larger world rendition preserves the silhouette corresponding
// to the original quarter-metre collision radius.
export function runningDecoy() {
  const scale = (v: V) => mul(v, 0.002224);
  const mesh = (g: ReturnType<typeof body>) => {
    const f = new Forge();
    f.place(g, scale);
    return f.g;
  };
  return {
    shell: mesh(body(true)),
    key: mesh(key(true)),
    feet: [mesh(foot(-1, true)), mesh(foot(1, true))],
    pivots: feetAt.map(scale),
    spindle: scale(socket),
  };
}
