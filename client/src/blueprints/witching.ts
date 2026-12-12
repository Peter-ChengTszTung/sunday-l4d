import { ornament } from './surfaces';
import { M, tint, type Paint, type V } from '../realism/forge';
import { brass, iron, graphite } from '../realism/supply';
import { industrial, blackIron } from './bogie';
const { PI, cos, sin } = Math;
const gold = industrial(0xb98e4d),
  bronze = industrial(0x694f3c);
const hot: Paint = [0xffbc58, M.lit],
  lens: Paint = [0x8ba2ff, M.lit];
export const lantern = ornament('winter-lantern', 2.173, 1.628, 2.173, 21, (f) => {
  const n = f.near ? 20 : 9;
  f.lathe(
    bronze,
    [0, 0, 0],
    1,
    [
      [0, 0.029],
      [0.077, 0.124],
      [0.163, 0.113],
      [0.208, 0.052],
      [0.319, 0.197],
      [0.371, 0.184],
      [0.437, 0.091],
      [0.596, 0.046],
      [0.808, 0.079],
      [0.928, 0.044],
      [1.017, 0.152],
      [1.076, 0.062],
      [1.132, 0.038],
      [1.523, 0.038],
      [1.576, 0.167],
      [1.623, 0.167],
    ],
    n,
  );
  for (let j = 0; j < 8; j++) {
    const a = j * PI * 0.25;
    const p = (r: number, y: number, b = 0): V => [r * cos(a + b), y, r * sin(a + b)];
    f.cord(
      gold,
      [
        p(0.104, 0.379),
        p(0.269, 0.413),
        p(0.41, 0.291),
        p(0.731, 0.239),
        p(0.827, 0.417),
        p(0.713, 0.473),
        p(0.68, 0.427),
      ],
      0.023,
    );
    const at = p(0.829, 0.428);
    f.lathe(
      blackIron,
      at,
      1,
      [
        [-0.023, 0.021],
        [0.039, 0.043],
        [0.069, 0.118],
        [0.098, 0.128],
        [0.117, 0.071],
      ],
      n,
    );
    f.lathe(
      [0xcba47e, M.ceramic],
      at,
      1,
      [
        [0.103, 0.038],
        [0.401, 0.032],
      ],
      f.near ? 12 : 5,
    );
    if (j !== 4 && j !== 3) f.oval(hot, p(0.829, 0.885), [0.031, 0.093, 0.032], f.near ? 10 : 5, 4);
    if (f.near) {
      f.cord(brass, [p(0.156, 1.002), p(0.36, 0.592), p(0.542, 0.393), p(0.775, 0.344)], 0.011);
      f.cord(
        bronze,
        [
          p(0.829, 0.507),
          p(0.778, 0.387, 0.174),
          p(0.748, 0.349, 0.387),
          p(0.778, 0.387, 0.61),
          p(0.829, 0.507, 0.7854),
        ],
        0.009,
      );
      f.lathe(
        [0x88bab3, M.glass],
        p(0.748, 0.32, 0.387),
        1,
        [
          [-0.167, 0.011],
          [-0.054, 0.045],
          [0.018, 0.013],
        ],
        6,
      );
    }
  }
});
export const lamp = ornament('gobo', 1.189, 1.061, 1.189, 18, (f) => {
  const n = f.near ? 24 : 9;
  f.lathe(
    blackIron,
    [0, 0, 0],
    1,
    [
      [0.018, 0.127],
      [0.092, 0.141],
      [0.104, 0.232],
      [0.154, 0.261],
      [0.397, 0.256],
      [0.47, 0.218],
      [0.527, 0.122],
      [0.607, 0.081],
      [0.901, 0.045],
      [0.975, 0.236],
      [1.043, 0.244],
    ],
    n,
  );
  f.lathe(
    lens,
    [0, 0, 0],
    1,
    [
      [0, 0.065],
      [0.018, 0.112],
      [0.038, 0.124],
    ],
    n,
  );
  for (let i = 0; i < 4; i++)
    f.lathe(
      i === 3 ? gold : iron,
      [0, 0.132 + 0.056 * i, 0],
      1,
      [
        [0, 0.279],
        [0.026, 0.277],
      ],
      n,
    );
  f.block(graphite, [0, 0.899, 0], [1.171, 0.068, 0.193], 0.009);
  for (const s of [-1, 1]) {
    f.tube(
      bronze,
      [
        [s * 0.257, 0.273, 0],
        [s * 0.379, 0.276, 0],
        [s * 0.431, 0.838, 0],
      ],
      0.034,
      6,
    );
    f.pin(brass, s * 0.322, 0.284, 0, 0.043, 0);
  }
  if (f.near)
    f.cord(
      blackIron,
      [
        [0, 0.393, 0.186],
        [0.04, 0.542, 0.332],
        [0.286, 0.431, 0.392],
        [0.391, 0.369, 0.277],
        [0.514, 0.913, 0.029],
      ],
      0.017,
    );
});

// Double-faced tabs above the old ghost train. The folded lower hem follows
// the sag of the web and feeds into the cord at each gathered end.
// The deep girders under the steel ceiling need .46 m of clearance.
export const batten = 1.97;
export const gather = 0.79;
export const tabs = ornament('ride-tabs', 8, batten, 0.395, 18, (f) => {
  for (const x of [-3.771, 0, 3.771]) {
    f.block(blackIron, [x, 1.631, 0], [0.069, 0.618, 0.069]);
    f.block(iron, [x, 1.939, 0], [0.21, 0.062, 0.149]);
    f.block(bronze, [x, 1.337, 0], [0.138, 0.093, 0.186], 0.008);
  }

  const n = f.near ? 22 : 10,
    m = f.near ? 14 : 5;
  f.block(graphite, [0, 1.281, 0], [8, 0.118, 0.176], 0.018);
  for (const x of [-2, 2]) {
    const field = (u: number, v: number): V => {
      const warp = 4 * u * (1 - u);
      const arc = (0.25 + 0.719 * warp) * v;
      const wave = Math.cos(v * 6 * PI + 1.43 * warp);
      return [
        x + (u - 0.5) * 4,
        1.267 - arc,
        0.049 * wave * (0.27 + 0.73 * warp) + 0.026 * sin(u * 35 + arc),
      ];
    };
    for (const s of [-1, 1]) {
      f.surface(
        (u, v) => {
          const w = 4 * u * (1 - u);
          const dye = 0.74 + 0.237 * cos(v * 6 * PI + 1.43 * w) + 0.087 * sin(u * 19 + v) + 0.1 * w;
          return [tint(x < 0 ? 0x9d2c45 : 0x882540, dye), M.cloth];
        },
        n,
        m,
        field,
        { reverse: s === 1 },
      );
    }
    f.tube(
      gold,
      Array.from({ length: n + 1 }, (_, j) => field(j / n, 1)),
      0.024,
      f.near ? 7 : 4,
    );
    if (f.near) {
      for (const s of [-1, 1]) {
        f.tube(
          brass,
          Array.from({ length: n + 1 }, (_, j) => {
            const p = field(j / n, 0.87);
            p[2] += s * 0.014;
            return p;
          }),
          0.009,
          4,
        );
      }
    }
  }
  f.lathe(
    gold,
    [0, 0, 0],
    1,
    [
      [0, 0.016],
      [0.134, 0.067],
      [0.194, 0.048],
      [0.216, 0.11],
      [0.243, 0.11],
      [0.252, 0.079],
      [0.398, 0.041],
      [0.791, 0.031],
      [0.863, 0.081],
      [1.071, 0.048],
      [1.23, 0.117],
    ],
    f.near ? 13 : 7,
  );
  const ember: Paint = [0xff9a6e, M.lit];
  for (const s of [-1, 1]) {
    const ridge: [number, number][] = [
      [0, 0.188],
      [s * 0.106, 0.181],
      [s * 0.162, 0.118],
    ];
    if (s < 0) ridge.reverse();
    f.lathe(bronze, [0, 1.03, 0], 2, ridge, f.near ? 18 : 9);
    f.oval(ember, [0, 1.03, s * 0.158], [0.083, 0.088, 0.039], f.near ? 12 : 6, f.near ? 6 : 3);
  }
  for (const x of [-3.55, -0.45, 0.45, 3.55]) {
    const u = (x + (x > 0 ? -2 : 2)) * 0.25 + 0.5;
    const y = 1.017 - 2.876 * u * (1 - u),
      z = 0.01;
    const len = Math.abs(x) > 2 ? 0.446 : 0.28;
    f.cord(
      gold,
      [
        [x, y + 0.119, 0],
        [x, y - len, z],
      ],
      0.012,
    );
    f.oval(ember, [x, y - len, z], [0.041, 0.068, 0.042], f.near ? 10 : 6, 4);
  }
});
