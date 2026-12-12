// Found objects from the boardwalk shops and old field. Expressions of the
// existing inventory silhouettes, with the same hand-local -Z convention.
import {
  M,
  tau,
  add,
  mix,
  mul,
  sub,
  mad,
  cross,
  unit,
  clamp,
  tint,
  mixPaint,
  samplePath,
  type V,
  type Paint,
} from './forge';
import {
  Shop,
  Project,
  machined,
  oxide,
  grip,
  light,
  varnish,
  black,
  dark,
  pale,
  edge,
  brass,
  lacquer,
  tire,
  mark,
  charcoal,
  sides,
  right,
  rear,
  up,
} from './workshop';
import { letter } from './lettering';
const { sin, cos, PI, abs, max, min } = Math;
const paper: Paint = [0xd6c492, M.paper],
  rust: Paint = [0x76361f, M.rust];
function wrap(f: Shop, z1: number, z2: number, r: number, c: Paint, turns: number) {
  f.pipe(c, z1, z2, 0, r);
  if (!f.near) return;
  const at = (t: number, v: number): V => {
    const a = tau * turns * t;
    const width = (0.813 * (z2 - z1)) / turns;
    return [
      (r + 0.47) * sin(a),
      (r + 0.47) * cos(a),
      z1 + width * 0.5 + t * (z2 - z1 - width) + (v - 0.5) * width,
    ];
  };
  f.surface(
    (u, v) => [tint(0x454038, 0.81 + 0.127 * sin(97 * u + v * 3)), M.hide],
    turns * 18,
    3,
    (u, v) => at(u, v),
    { reverse: true },
  );
}
export function salvaged(f: Project) {
  f.left = -24;
  f.sight = 36;
  if (f.id === 'bat') {
    f.front = [0, 0, -742];
    f.lathe(
      (u, v) => [tint(0x996546, 0.88 + 0.098 * cos(u * 7 + 23 * v)), M.wipe],
      [0, 0, 0],
      2,
      [
        [-736, 13],
        [-735, 24],
        [-731, 32.1],
        [-723, 34.6],
        [-640, 34.7],
        [-513, 33.8],
        [-398, 32],
        [-312, 28],
        [-245, 22],
        [-193, 17],
        [-110, 16],
        [65, 16.6],
        [72, 23.3],
        [77, 27.5],
        [88, 27.3],
        [93, 19],
      ],
      f.near ? 31 : 13,
    );
    wrap(f, -184, 69, 17.4, tire, 16);
    f.pipe(black, -198, -181, 0, 18.2);
    f.pipe(oxide(0x7d2f24), -687, -666, 0, 35.1);
    f.pipe(mark, -663, -659, 0, 35.2);
    f.pipe(mark, -655, -653, 0, 35.17);
    for (const s of sides) {
      f.label(s, 34.3, 0, -575, 'PORT NINE', 14, oxide(0x312720), 0.193);
      if (f.near) {
        f.oval(varnish(0x603c27), [s * 32.7, 0, -482], [1.91, 18, 26], 24, 12);
        f.label(s, 34.76, 0, -482, '76', 13.3, paper);
        for (let j = 0; j < 17; j++) {
          const z = -709 + j * 3.67;
          const point: V = [s * 33.41, 6 * sin(7 * j), z];
          f.oval([0x4c2318, M.scar], point, [1.51, 1.4 + 1.1 * cos(11 * j), 3 + sin(j) * 2], 7, 4);
        }
      }
    }
  } else {
    f.front = [0, 39, -532];
    // Broken tool with a long curved, irregular painted edge.
    const center = [
      [-528, 34],
      [-504, 21],
      [-482, 8],
      [-443, -9],
      [-384, -22],
      [-326, -28],
      [-248, -26],
      [-118, -20],
      [-68, -14],
    ];
    const spine = [
      [-526, 39],
      [-506, 42],
      [-483, 44],
      [-443, 44],
      [-384, 42],
      [-326, 37],
      [-248, 30],
      [-118, 22],
      [-68, 19],
    ];
    const n = spine.length - 1;
    const at = (s: number, j: number, v: number): V => {
      const t = clamp(v);
      const [z, y] = center[j],
        [a, b] = spine[j];
      return [s * min(3.9, 0.349 + 18 * t), y * (1 - t) + b * t, z * (1 - t) + a * t];
    };
    for (const s of sides) {
      for (const [a, b, c] of [
        [0, 0.181, 0xb4ac94],
        [0.181, 0.221, 0x7f7762],
        [0.221, 1, 0x555450],
      ]) {
        f.surface(
          (u, v, i, j) => machined(tint(c, 0.819 + 0.166 * sin(u * 4 + v * 13))),
          n,
          3,
          (u, v, i, j) => at(s, i, a + (b - a) * v),
          { reverse: s > 0 },
        );
      }
      f.label(s, 4, 3, -163, 'BAY  08', 9.22, mark);
      if (f.near) {
        for (let i = 0; i < 19; i++) {
          const y = i * 1.217 - 7,
            z = -441 + 8 * sin(9 * i);
          f.stripe(s, 4.01, y, z, 2, 23 + 21 * sin(i * 3.88), 0.51, [0x66301d, M.rust]);
        }
      }
    }
    for (let j = 0; j < n; j++)
      for (const k of [0, 1])
        f.face(
          k ? dark : pale,
          [at(-1, j, k), at(1, j, k), at(1, j + 1, k), at(-1, j + 1, k)],
          [0, k ? 1 : -1, 0],
        );
    f.slab(black, -81, 95, 18, 0, 26, 5);
    for (const s of sides) {
      f.flank(varnish(0x543225), s * 9, 6.8, [
        [-74, -23],
        [-65, 18],
        [49, 21],
        [86, 16],
        [91, -15],
        [83, -25],
        [61, -26],
        [14, -18],
      ]);
      for (let j = 0; j < 3; j++) f.rivet(16, j === 2 ? -2 : 0, j * 64 - 58, 5.32, s, brass);
    }
    f.slab(dark, -84, -69, 31, -9, 77, 5);
    f.cable(
      [0x433128, M.hide],
      [
        [9, 2, 89],
        [13, -28, 132],
        [8, -49, 142],
        [0, -58, 111],
        [-9, -29, 94],
        [-9, 2, 87],
      ],
      3.64,
    );
  }
}
function duck(f: Project) {
  const yellow: Paint = [0xddaf3d, M.ceramic],
    bill: Paint = [0xcf6027, M.rubber];
  const n = f.near ? 32 : 13;
  f.front = [0, 0, -166];
  f.oval(yellow, [0, 4, -35], [69, 99, 61], n, f.near ? 20 : 8);
  f.oval(yellow, [0, -47, -104], [55, 53, 53], n, f.near ? 20 : 8);
  f.oval([0x422616, M.rubber], [0, -110, -97], [35, 28, 6], n, 8);
  f.oval(bill, [0, -108, -103], [39, 35, 9], n, 8);
  f.oval(bill, [0, -106, -90], [37, 29, 7], n, 8);
  f.tube(
    yellow,
    [
      [0, 49, -39],
      [0, 87, -49],
      [0, 118, -81],
      [0, 124, -87],
    ],
    [49, 31, 11, 2.13],
    n,
  );
  f.pipe(black, -7, 18, 0, 54);
  for (const s of sides) {
    f.oval(charcoal, [s * 29, -88, -118], [9, 9, 11], n, 8);
    if (f.near) f.oval(mark, [s * 31, -96, -123], [3, 3, 3], 9, 6);
    f.oval(yellow, [s * 58, 9, -39], [18, 64, 35], n, 11);
    f.oval(bill, [s * 37, -41, 17], [26, 37, 7], n, 8);
    if (f.near)
      for (let i = 0; i < 3; i++)
        f.cable(
          oxide(0x985529),
          [
            [s * 73, -4, -58 + i * 13],
            [s * 74, 24, -55 + i * 13],
            [s * 67, 53, -48 + i * 13],
          ],
          1.29,
        );
  }
  f.piece('bob', [0, 74, -72], (g) => {
    g.lathe(
      brass,
      [0, 0, -53],
      1,
      [
        [78, 6],
        [99, 6],
        [104, 4],
        [134, 5],
      ],
      12,
    );
    for (const s of sides)
      g.lathe(
        brass,
        [s * 18, 137, -53],
        2,
        [
          [-4, 14],
          [-3, 19],
          [3, 19],
          [4, 14],
          [4, 10],
          [-4, 10],
        ],
        g.near ? 17 : 9,
        false,
        true,
      );
  });
}
export function trinket(f: Project) {
  f.left = -61;
  f.sight = 61;
  if (f.id === 'duck') {
    duck(f);
  } else if (f.id === 'firebomb') {
    // Sealed, wax-capped hot sauce from the local diner.
    f.front = [0, 0, -176];
    const ruby: Paint = [0x79251c, M.glass];
    f.lathe(
      ruby,
      [0, 0, 0],
      2,
      [
        [-162, 17],
        [-151, 19],
        [-98, 16],
        [-87, 19],
        [-71, 32],
        [-56, 39],
        [-43, 42],
        [62, 42],
        [72, 39],
        [79, 36],
      ],
      f.near ? 39 : 15,
    );
    f.pipe([0xb23523, M.plastic], -174, -147, 0, 21);
    f.flute(0, -168, -149, 21, 22, 3, oxide(0x993126));
    f.pipe(paper, -38, 51, 0, 42.72, 0, 56);
    f.pipe([0x8a271e, M.paper], -36, -27, 0, 43.16);
    f.pipe([0x8a271e, M.paper], 39, 48, 0, 43.16);
    for (const s of sides) {
      f.oval([0x8c2a20, M.paper], [s * 41.4, 0, 6], [3.61, 23, 28], f.near ? 24 : 9, 10);
      if (f.near) {
        letter(f, paper, 'BAY', [s * 45.3, 0, -4], [0, -s, 0], [0, 0, -1], 11, 0.188);
        letter(f, paper, 'HOT', [s * 45.3, 0, 12], [0, -s, 0], [0, 0, -1], 13, 0.176);
      }
    }
    f.piece('bob', [0, 0, -119], (g) => {
      g.lathe(
        [0xdb6632, M.scar],
        [0, 0, 0],
        2,
        [
          [-137, 18],
          [-114, 22],
          [-109, 21],
        ],
        19,
      );
      g.cable(
        [0xcb6431, M.canvas],
        [
          [9, 12, -121],
          [28, 14, -112],
          [51, 3, -121],
          [65, -13, -102],
        ],
        8.2,
      );
    });
  } else {
    f.front = [0, 0, -208];
    const shell: Paint = [0x862f32, M.ceramic];
    f.lathe(
      oxide(0xf2d087),
      [0, 0, 0],
      2,
      [
        [-102, 20],
        [-78, 23],
        [14, 17],
        [36, 23],
        [54, 26],
        [61, 18],
      ],
      f.near ? 26 : 11,
    );
    wrap(f, -71, 28, 22, grip(0x493124), 8);
    f.oval(shell, [0, 0, -139], [62, 62, 64], f.near ? 31 : 12, f.near ? 24 : 9);
    f.pipe(brass, -153, -126, 0, 63.5);
    f.pipe(black, -149, -131, 0, 64.7);
    for (const s of sides) f.rivet(65, 0, -140, 10, s, light(0xc7462f));
    f.lathe(
      pale,
      [0, 0, 0],
      2,
      [
        [-205, 10],
        [-203, 17],
        [-198, 27],
        [-188, 27],
      ],
      f.near ? 23 : 12,
    );
    for (let j = 0; j < 7; j++) {
      const a = (tau * j) / 7;
      f.pipe(charcoal, -204, -199, 12 * cos(a), 2.55, 12 * sin(a), 9);
    }
    if (f.near)
      for (let i = 0; i < 22; i++) {
        const a = (tau * i) / 22;
        f.oval(brass, [64 * sin(a), 64 * cos(a), -140], [2.21, 2.21, 2.21], 8, 5);
      }
  }
}
