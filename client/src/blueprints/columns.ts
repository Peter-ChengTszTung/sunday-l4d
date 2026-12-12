import { socle } from './landmarks';
import { hash2 } from '../../../shared/level';
import {
  spec,
  form,
  Construction,
  furnish,
  paintFor,
  coated,
  glass,
  lit,
  glow,
  alloy,
  porcelain,
  timber,
  type Placement,
} from './surfaces';
import { nickel, brushed } from './joinery';
import { M, tint, mixPaint, type Paint } from '../realism/forge';
import { ink, iron, brass, rub, paper, sides } from '../realism/supply';

import { rubber } from '../realism/garments';
import { imprint, inkplate } from '../realism/imprint';

const { sin, cos, abs, PI, pow } = Math;

import { letter } from '../realism/lettering';
import { lacquer } from './bedding';
import { medal } from './festival';
import { retro } from './roadworks';
import { chevrons } from '../realism/closures';

const bullion = alloy(0xae8851);
const flat = alloy(0x453226);
const cap = timber(0x312721);
const grout = alloy(0x655f55);
const cement = (n: number): Paint => [n, M.stone];
const black = alloy(0x1e2522);
function repeat(f: Construction, draw: (a: Construction) => void) {
  const a = new Construction(f.near, {});
  draw(a);
  for (let i = 0; i < 4; i++) f.put(a.g, [0, 0, 0], PI * i * 0.5);
}
function playhouse(f: Construction) {
  f.block(lacquer(0.795), [0, 2.092, 0], [1.214, 4.184, 1.214], 0.046);
  const layers: [number, number, number, Paint][] = [
    [0, 0.094, 1.401, black],
    [0.089, 0.204, 1.386, lacquer(0.568)],
    [0.288, 0.067, 1.339, flat],
    [0.355, 0.027, 1.31, bullion],
    [1.101, 0.075, 1.272, cap],
    [1.148, 0.011, 1.28, bullion],
    [3.562, 0.071, 1.274, cap],
    [3.59, 0.012, 1.28, bullion],
    [3.652, 0.144, 1.292, lacquer(0.736)],
    [3.774, 0.031, 1.337, bullion],
    [3.801, 0.207, 1.373, cap],
    [4.0, 0.184, 1.473, lacquer(0.694)],
  ];
  for (const [a, h, w, c] of layers) f.block(c, [0, a + h * 0.5, 0], [w, h, w], 0.008);
  repeat(f, (a) => {
    for (const s of sides) {
      const x = 0.517 * s;
      a.block(bullion, [x, 1.981, 0.604], [0.023, 3.284, 0.032], 0.006);
      a.block(lacquer(1.046), [0.477 * s, 1.963, 0.622], [0.038, 3.253, 0.049], 0.008);
    }
    a.block(cap, [0, 2.371, 0.602], [0.852, 2.262, 0.026], 0.009);
    a.block(lacquer(), [0, 2.371, 0.617], [0.793, 2.208, 0.019], 0.005);
    a.block(cap, [0, 0.751, 0.614], [0.834, 0.631, 0.024], 0.004);
    a.block(lacquer(0.913), [0, 0.751, 0.629], [0.768, 0.584, 0.024], 0.004);
    for (const s of sides) {
      for (let j = 0; j < 3; j++) {
        const x = s * (0.265 + 0.042 * j);
        a.block(bullion, [x, 2.386, 0.633], [0.011, 2.093 - 0.111 * j, 0.013], a.near ? 0.003 : 0);
      }
      if (a.near)
        for (let j = 0; j < 5; j++) a.pin(flat, 0.473 * s, 1.326 + j * 0.51, 0.647, 0.007);
    }
    // Backlit fluted glass sconce with little brass wings.
    for (const s of sides) {
      const y = 2.457 + s * 0.386;
      a.block(flat, [0, y, 0.661], [0.347, 0.049, 0.107], 0.013);
      a.block(bullion, [0, y, 0.709], [0.376, 0.021, 0.026], 0.005);
      if (s === 1)
        for (const t of sides)
          a.block(bullion, [t * 0.149, 2.455, 0.698], [0.021, 0.738, 0.08], 0.005);
      a.lathe(
        bullion,
        [0, y + s * 0.097, 0.626],
        2,
        [
          [-0.004, 0.081],
          [0.021, 0.076],
        ],
        a.near ? 16 : 8,
      );
      medal(a, [0, y + s * 0.097, 0.649], 0.062, flat);
    }
    a.block(lit(0xf4c486), [0, 2.458, 0.667], [0.269, 0.731, 0.061], 0.019);
    if (a.near)
      for (let i = -4; i <= 4; i++) {
        const x = i * 0.029;
        a.lathe(
          glow(0xe3b578),
          [x, 2.462, 0.698],
          1,
          [
            [-0.363, 0.011],
            [0.357, 0.011],
          ],
          7,
        );
      }
    for (const t of [-1, 0, 1]) a.block(flat, [t * 0.109, 2.458, 0.713], [0.008, 0.73, 0.013]);
    for (const [y, w] of [
      [1.098, 0.566],
      [3.729, 0.623],
    ]) {
      a.lathe(
        bullion,
        [0, y, 0.702],
        0,
        [
          [-w, 0.024],
          [w, 0.024],
        ],
        a.near ? 16 : 8,
      );
      for (const s of sides) {
        a.lathe(
          bullion,
          [s * (w - 0.076), y, 0],
          2,
          [
            [0.604, 0.032],
            [0.696, 0.031],
          ],
          a.near ? 12 : 6,
        );
        a.oval(flat, [s * w, y, 0.702], [0.031, 0.034, 0.034], a.near ? 12 : 6, a.near ? 6 : 4);
      }
    }
  });
}

function square(f: Construction, c: Paint, bottom: number, h: number, w: number, r = 0.008) {
  f.block(c, [0, bottom + h * 0.5, 0], [w, h, w], f.near ? r : 0);
}
function concrete(f: Construction, deck: number) {
  const road = deck < 0;
  const face = road ? 0x7d796c : 0x827f76;
  square(f, cement(0x605c51), 0, 0.185, 1.416, 0.029);
  square(f, cement(0x827c6d), 0.181, 0.073, 1.38, 0.012);
  square(f, cement(0x5d5c55), 0.246, 3.526, 1.178, 0.029);
  const d = 0.863;
  for (let i = 0; i < 4; i++)
    square(f, cement(tint(face, 1.013 - i * 0.013)), 0.247 + i * d, d - 0.005, 1.204, 0.027);
  square(f, cement(0x706f65), 3.682, 0.21, 1.283, 0.028);
  square(f, cement(0x848177), 3.871, 0.212, 1.476, 0.019);
  square(f, iron, 4.08, 0.104, 1.266, 0.012);
  if (road) {
    f.loft(
      cement(0x68655b),
      [
        [3.563, 0.604, 0.604, 0, 0, 0.136],
        [3.595, 0.624, 0.624, 0, 0, 0.127],
        [3.911, 0.728, 0.728, 0, 0, 0.102],
      ],
      20,
    );
  }
  const yellow = retro(0xe2a441);
  repeat(f, (a) => {
    // Steel formwork ties, expansion lines and drainage marks.
    for (const s of sides) {
      if (a.near)
        for (let j = 0; j < 7; j++) {
          const y = 0.452 + j * 0.47;
          a.lathe(
            cement(0x453e35),
            [s * 0.428, y, 0.6024],
            2,
            [
              [0, 0.022],
              [0.001, 0.018],
            ],
            10,
          );
          a.lathe(
            cement(0x5c544c),
            [s * 0.428, y, 0.604],
            2,
            [
              [0, 0.014],
              [0.001, 0.011],
            ],
            9,
          );
        }
      a.block(rub, [s * 0.544, 0.845, 0.634], [0.125, 1.074, 0.069], 0.012);
      a.block(black, [s * 0.591, 0.831, 0.622], [0.151, 1.072, 0.082], 0.008);
      for (let i = 0; i < 4; i++) {
        a.stamp(yellow, s * 0.561, 0.483 + i * 0.227, 0.671, 0.083, 0.112);
        if (a.near) a.pin(nickel, s * 0.575, 0.392 + i * 0.227, 0.671, 0.009);
      }
      a.block(black, [s * 0.555, 1.377, 0.635], [0.11, 0.076, 0.07], 0.008);
      a.block(nickel, [s * 0.553, 0.279, 0.635], [0.111, 0.052, 0.071], 0.005);
    }
    if (road) {
      chevrons(a, 0, 1.047, 0.607, 0.935, 0.23, 0.145, retro(0xb08a3e), rub);
      a.stamp(cement(0x686254), 0, 2.119, 0.603, 0.45, 0.21);
      if (a.near) {
        a.stamp(paper(0xbfb9a0), 0, 2.12, 0.605, 0.361, 0.132);
        imprint(a, inkplate.serial, [0, 2.122, 0.607], 0.327, 0.113);
      }
    } else {
      const y = 2.297;
      a.block(rub, [0, y, 0.617], [0.687, 0.821, 0.044], 0.025);
      a.block(alloy(0x9e9280), [0, y, 0.644], [0.655, 0.788, 0.013], 0.006);
      a.stamp(retro(0x284039), 0, y, 0.652, 0.618, 0.75);
      a.stamp(porcelain(0xd1ccb6), 0, y + 0.072, 0.653, 0.543, 0.512);
      letter(a, ink, String(deck + 1), [0, y + 0.089, 0.655], [1, 0, 0], [0, 1, 0], 0.321, 0.149);
      a.stamp(yellow, 0, y - 0.154, 0.657, 0.494, 0.026);
      if (a.near) {
        for (const s of sides)
          for (const t of sides) a.pin(brushed, 0.296 * s, y + t * 0.353, 0.657, 0.012);
        a.print(paper(0xdccdb0), 'P', -0.176, y - 0.28, 0.654, 0.081);
        a.stamp(bullion, 0.045, y - 0.281, 0.655, 0.303, 0.008);
      }
      chevrons(a, 0, 1.232, 0.607, 0.941, 0.137, 0.117, yellow, rub);
      a.block(iron, [0, 3.72, 0.646], [0.85, 0.057, 0.046], 0.003);
    }
  });
  if (f.near) {
    const conduit = alloy(0xb0a593);
    for (const i of [0, 1]) {
      const x = 0.271 + i * 0.073;
      f.lathe(
        conduit,
        [x, 0, -0.624],
        1,
        [
          [1.581, 0.018],
          [3.666, 0.018],
        ],
        12,
      );
      for (const y of [1.73, 2.58, 3.441])
        f.block(iron, [x, y, -0.628], [0.072, 0.042, 0.051], 0.004);
    }
    f.block(coated(0.768), [0.315, 1.576, -0.641], [0.212, 0.271, 0.154], 0.015);
    f.block(brushed, [0.315, 1.581, -0.72], [0.187, 0.242, 0.02], 0.006);
    imprint(f, inkplate.serial, [0.315, 1.537, -0.732], 0.126, 0.058, PI);
  }
}
function ward(f: Construction) {
  square(f, cement(0x474b48), 0, 0.112, 1.429);
  square(f, alloy(0x777c71), 0.107, 0.067, 1.366);
  square(f, grout, 0.164, 3.849, 1.185);
  square(f, nickel, 3.925, 0.082, 1.312);
  square(f, cement(0xaaa695), 4, 0.184, 1.448);
  repeat(f, (a) => {
    for (let i = 0; i < 7; i++)
      for (let j = -1; j <= 1; j++) {
        const base = i > 1 ? 0xb1b3a4 : 0x557776;
        a.block(
          porcelain(tint(base, 0.963 + 0.061 * hash2(j * 29 + 4, 73 * i + 33))),
          [j * 0.399, 0.439 + i * 0.538, 0.593],
          [0.397, 0.535, 0.021],
          a.near ? 0.003 : 0,
        );
      }
    for (const s of sides) {
      a.block(nickel, [s * 0.591, 2.052, 0.593], [0.028, 3.771, 0.027], 0.004);
      for (const y of [0.673, 1.531, 3.587]) if (a.near) a.pin(iron, s * 0.593, y, 0.608, 0.003);
      a.block(brushed, [s * 0.402, 0.919, 0.645], [0.036, 0.086, 0.119], 0.005);
    }
    a.lathe(
      rubber(0x334747),
      [0, 0.934, 0.698],
      0,
      [
        [-0.568, 0.026],
        [-0.561, 0.043],
        [0.56, 0.043],
        [0.57, 0.026],
      ],
      a.near ? 20 : 8,
    );
    for (const s of sides) {
      a.lathe(
        nickel,
        [0.55 * s, 0.934, 0.698],
        0,
        [
          [-0.006, 0.0435],
          [0.006, 0.0435],
        ],
        a.near ? 16 : 6,
      );
    }
    a.block(brushed, [0, 1.264, 0.611], [1.174, 0.034, 0.018], 0.002);
    if (a.near) {
      a.block(retro(0x345551), [0, 1.412, 0.606], [1.105, 0.077, 0.009]);
      a.stamp(porcelain(0xc8cbb5), 0, 1.409, 0.613, 0.925, 0.013);
    }
  });
}
function deepSea(f: Construction) {
  const body = coated(0.796),
    rubber = alloy(0x1e3133);
  square(f, rubber, 0, 0.13, 1.377);
  square(f, body, 0.129, 0.084, 1.328);
  square(f, rubber, 0.198, 3.674, 1.177);
  square(f, body, 3.806, 0.23, 1.309);
  square(f, rubber, 4.028, 0.156, 1.39);
  repeat(f, (a) => {
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.29;
      a.block(coated(0.972 + 0.065 * (j % 2)), [x, 2.022, 0.596], [0.285, 3.622, 0.038], 0.006);
    }
    for (const s of sides) {
      a.block(nickel, [0.552 * s, 2.019, 0.614], [0.049, 3.65, 0.07], 0.008);
      for (let j = 0; j < 10; j++) a.pin(iron, 0.552 * s, 0.352 + j * 0.373, 0.652, 0.008);
      a.block(iron, [0.467 * s, 2.038, 0.622], [0.022, 3.519, 0.02]);
    }
    const n = f.near ? 42 : 16;
    a.lathe(
      iron,
      [0, 1.98, 0.614],
      2,
      [
        [0, 0.395],
        [0.041, 0.39],
        [0.048, 0.364],
      ],
      n,
    );
    a.lathe(
      brushed,
      [0, 1.98, 0.642],
      2,
      [
        [0.008, 0.356],
        [0.032, 0.343],
        [0.037, 0.312],
      ],
      n,
    );
    a.lathe(
      glass(0x154d59),
      [0, 1.98, 0.675],
      2,
      [
        [0, 0.272],
        [0.011, 0.271],
        [0.042, 0.236],
        [0.083, 0.102],
      ],
      n,
    );
    a.lathe(
      glow(0x5ab3ae),
      [0, 1.98, 0.692],
      2,
      [
        [0, 0.287],
        [0.01, 0.281],
        [0.01, 0.275],
        [0, 0.273],
      ],
      n,
      false,
    );
    for (let i = 0; i < 12; i++) {
      const b = (i * PI) / 6;
      a.pin(brass, 0.31 * sin(b), 1.98 + 0.31 * cos(b), 0.68, 0.012);
    }
    for (const y of [0.49, 3.531]) {
      a.block(brushed, [0, y, 0.637], [0.74, 0.066, 0.059], 0.008);
      a.block(glow(0x51a3ad), [0, y, 0.665], [0.651, 0.031, 0.011], 0.003);
    }
  });
}

function column(name: string, build: (f: Construction) => void) {
  return spec(
    'column-' + name,
    ['pillar'],
    {},
    11,
    form('pier', [0, 2.092, 0], [1.54, 4.184, 1.54], build),
  );
}

function civic(f: Construction) {
  const milk = cement(0xbdb3a2),
    oat = cement(0x978c7b),
    foot = cement(0x736b60);
  const n = f.near ? 72 : 24;
  square(f, foot, 0, 0.136, 1.469, 0.023);
  square(f, oat, 0.127, 0.294, 1.405, 0.031);
  square(f, milk, 0.389, 0.089, 1.467, 0.014);
  f.lathe(
    oat,
    [0, 0, 0],
    1,
    [
      [0.46, 0.662],
      [0.527, 0.668],
      [0.549, 0.614],
      [0.579, 0.612],
      [0.61, 0.649],
      [0.64, 0.59],
      [0.661, 0.54],
    ],
    n,
  );
  f.lathe(
    foot,
    [0, 0.54, 0],
    1,
    [
      [0.005, 0.614],
      [0.03, 0.618],
    ],
    n,
  );
  // A small entasis and twenty shallow concave flutes running out under the necking.
  const flutes = f.near ? 20 : 16;
  const rows: [number, number, number][] = [
    [0.636, 0.571, 0],
    [0.712, 0.551, 0.1],
    [0.762, 0.547, 1],
    [1.614, 0.534, 1],
    [2.382, 0.515, 1],
    [3.47, 0.479, 1],
    [3.517, 0.478, 0.22],
    [3.55, 0.483, 0],
  ];
  f.surface(
    milk,
    flutes * (f.near ? 8 : 4),
    rows.length - 1,
    (u, v, i, j) => {
      const a = u * 2 * PI,
        [y, r, amp] = rows[j];
      const a0 = abs(sin(a * flutes * 0.5));
      const d = r - 0.029 * amp * pow(a0, 0.77);
      return [d * sin(a), y, d * cos(a)];
    },
    { loop: true },
  );
  f.lathe(
    oat,
    [0, 0, 0],
    1,
    [
      [3.51, 0.489],
      [3.542, 0.523],
      [3.57, 0.527],
      [3.59, 0.504],
      [3.644, 0.505],
      [3.673, 0.532],
      [3.729, 0.539],
      [3.749, 0.569],
      [3.797, 0.624],
      [3.908, 0.687],
      [3.937, 0.693],
    ],
    n,
  );
  f.lathe(
    milk,
    [0, 3.668, 0],
    1,
    [
      [-0.01, 0.528],
      [0.012, 0.591],
      [0.043, 0.577],
      [0.057, 0.534],
    ],
    n,
  );
  const blocks = f.near ? 32 : 24;
  for (let i = 0; i < blocks; i++) {
    const a = (i * PI * 2) / blocks;
    const b = new Construction(f.near, {});
    b.block(milk, [0, 3.816, 0.613], [0.095, 0.153, 0.089], f.near ? 0.012 : 0);
    f.put(b.g, [sin(a) * 0.037, 0, cos(a) * 0.037], a, 0.0);
  }
  square(f, foot, 3.901, 0.041, 1.446);
  square(f, oat, 3.936, 0.124, 1.403);
  square(f, milk, 4.048, 0.136, 1.484, 0.014);
}
function masonry(f: Construction) {
  square(f, cement(0x645948), 0, 0.256, 1.383, 0.027);
  square(f, cement(0x887766), 0.248, 0.081, 1.335);
  square(f, cement(0x756a5a), 0.326, 3.476, 1.128);
  // Lay the quoins in alternating directions around the corner.
  const course = 0.124,
    n = 28;
  for (let k = 0; k < 4; k++) {
    const a = new Construction(f.near, {});
    for (let j = 0; j < n; j++) {
      const direction = (k + j) % 2;
      const hw = direction ? 0.548 : 0.59;
      const count = f.near ? (direction ? 4 : 5) : 2;
      for (let i = 0; i < count; i++) {
        const x = ((i + 0.5) * 2 * hw) / count - hw;
        const r = hash2(j * 53 + k, 17 * i);
        const c = cement(mixPaint(0x523527, j > n - 5 ? 0x513626 : 0xa16248, 0.367 + 0.622 * r));
        a.block(
          c,
          [x, 0.331 + course * (j + 0.5), 0.561 + 0.0039 * r],
          [(hw * 2) / count - 0.006, 0.115, 0.06],
          f.near ? 0.006 : 0,
        );
      }
    }
    f.put(a.g, [0, 0, 0], k * PI * 0.5);
  }
  square(f, iron, 3.74, 0.069, 1.22, 0.009);
  square(f, cement(0x7e7161), 3.8, 0.167, 1.317, 0.017);
  square(f, cement(0x84796a), 3.943, 0.107, 1.36, 0.012);
  square(f, iron, 4.041, 0.084, 1.424);
  square(f, alloy(0x66583e), 4.117, 0.067, 1.365);
  if (f.near) {
    for (const y of [0.671, 1.532, 2.736, 3.483]) {
      square(f, alloy(0x584439), y, 0.057, 1.214, 0.001);
      f.block(iron, [0.169, y + 0.022, 0.627], [0.104, 0.124, 0.044], 0.004);
      f.lathe(
        brass,
        [0.17, y + 0.022, 0.65],
        2,
        [
          [0, 0.027],
          [0.018, 0.021],
        ],
        6,
      );
    }
  }
}

function jazz(f: Construction) {
  const c = coated(0.831),
    ball = porcelain(0xc7bca8);
  const n = f.near ? 64 : 24;
  f.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [0, 0.688],
      [0.074, 0.691],
      [0.133, 0.674],
      [0.211, 0.651],
      [0.244, 0.655],
    ],
    n,
  );
  f.lathe(
    c,
    [0, 0, 0],
    1,
    [
      [0.152, 0.629],
      [0.24, 0.651],
      [0.293, 0.629],
      [0.309, 0.606],
      [0.492, 0.591],
      [1.226, 0.575],
    ],
    n,
  );
  f.lathe(
    ball,
    [0, 0, 0],
    1,
    [
      [1.169, 0.579],
      [1.209, 0.584],
      [2.857, 0.59],
      [3.57, 0.603],
      [3.813, 0.622],
      [3.839, 0.641],
    ],
    n,
  );
  for (const y of [0.141, 0.252, 1.212, 1.304, 3.679, 3.752, 3.882]) {
    const r = y < 0.4 ? 0.666 : y > 2 ? 0.646 : 0.607;
    f.lathe(
      nickel,
      [0, y, 0],
      1,
      [
        [-0.029, r - 0.036],
        [-0.027, r - 0.004],
        [-0.019, r],
        [0.024, r],
        [0.031, r - 0.037],
      ],
      n,
    );
  }
  f.lathe(
    c,
    [0, 0, 0],
    1,
    [
      [1.229, 0.596],
      [1.281, 0.599],
    ],
    n,
  );
  f.lathe(
    c,
    [0, 0, 0],
    1,
    [
      [3.673, 0.631],
      [3.821, 0.65],
      [3.887, 0.677],
      [3.919, 0.697],
      [4.046, 0.729],
      [4.184, 0.736],
    ],
    n,
  );
  f.lathe(
    lit(0xe3b389),
    [0, 3.792, 0],
    1,
    [
      [0, 0.655],
      [0.043, 0.657],
    ],
    n,
  );
  // Strips of corrugated stainless steel with coloured enamel infill.
  for (let j = 0; j < (f.near ? 48 : 16); j++) {
    const a = (j * PI * 2) / (f.near ? 48 : 16);
    f.lathe(
      j % 4 ? brushed : nickel,
      [0.605 * sin(a), 0.346, 0.605 * cos(a)],
      1,
      [
        [0, 0.016],
        [0.829, 0.016],
      ],
      f.near ? 9 : 5,
    );
    if (j % 4 === 0)
      f.lathe(
        brushed,
        [0.589 * sin(a), 1.315, 0.589 * cos(a)],
        1,
        [
          [0, 0.008],
          [2.363, 0.011],
        ],
        f.near ? 8 : 5,
      );
  }
}

function pile(f: Construction) {
  const n = f.near ? 40 : 16;
  const tie = alloy(0x664536),
    strap = alloy(0x48342b);
  f.lathe(
    cement(0x685f4d),
    [0, 0, 0],
    1,
    [
      [0, 0.721],
      [0.129, 0.725],
      [0.258, 0.694],
      [0.27, 0.604],
    ],
    n,
  );
  f.lathe(
    cement(0x807760),
    [0, 0, 0],
    1,
    [
      [0.25, 0.607],
      [0.287, 0.6],
      [0.336, 0.531],
    ],
    n,
  );
  const p = [0.263, 0.397, 0.645, 0.883, 1.642, 2.1, 2.71, 3.4, 3.59, 3.89, 3.953];
  f.surface(
    (u, v, i, j) => [
      tint(
        j < 3 ? 0x382b20 : 0x543c29,
        (0.713 + 0.323 * hash2(i, 453)) * (0.91 + 0.115 * hash2(i, j)),
      ),
      M.trunk,
    ],
    n,
    p.length - 1,
    (u, v, i, j) => {
      const a = u * PI * 2;
      const g = 0.369 + 0.035 * hash2(i, 17) + 0.029 * (1 - v) + 0.019 * cos(a * 5) * v;
      return [g * sin(a), p[j], g * cos(a)];
    },
    { loop: true },
  );
  for (const y of [0.381, 0.639, 1.341, 3.437, 3.604]) {
    const d = 0.437 - 0.006 * y;
    f.lathe(
      strap,
      [0, y, 0],
      1,
      [
        [-0.048, d - 0.068],
        [-0.05, d - 0.008],
        [-0.048, d],
        [0.044, d],
        [0.045, d - 0.06],
      ],
      n,
    );
    if (f.near) {
      for (let j = 0; j < 9; j++) {
        const a = (j * PI * 2) / 9;
        f.oval(tie, [d * sin(a), y, d * cos(a)], [0.017, 0.017, 0.017], 7, 4);
      }
    }
  }
  // Galvanized pile cap and bolted split yoke.
  for (const s of sides) {
    f.block(timber(0x564333), [s * 0.456, 3.769, 0], [0.185, 0.362, 1.447], 0.024);
    f.block(tie, [s * 0.547, 3.667, 0], [0.041, 0.163, 0.363], 0.009);
    for (const t of sides)
      f.lathe(
        nickel,
        [s * 0.571, 3.671, t * 0.109],
        0,
        [
          [-0.057, 0.031],
          [0.057, 0.031],
        ],
        6,
      );
    f.block(timber(0x6e5239), [0, 4.035, s * 0.301], [1.481, 0.298, 0.361], 0.017);
  }
}
function frame(f: Construction, gothic = false) {
  const c = lacquer(0.789),
    base = timber(0x30251f);
  square(f, cement(0x726a5c), 0, 0.131, 1.399, 0.026);
  square(f, base, 0.126, 0.18, 1.362, 0.018);
  square(f, flat, 0.301, 0.041, 1.371);
  square(f, base, 0.329, 3.571, 1.107, 0.031);
  square(f, c, 3.785, 0.219, 1.339, 0.044);
  square(f, flat, 3.986, 0.049, 1.393);
  square(f, base, 4.031, 0.153, 1.451);
  repeat(f, (a) => {
    for (let i = -2; i <= 2; i++) {
      a.block(
        lacquer(1.015 - 0.128 * hash2(i + 2, 2)),
        [i * 0.209, 2.069, 0.543],
        [0.206, 3.499, 0.082],
        a.near ? 0.009 : 0,
      );
    }
    for (const s of sides) {
      const x = 0.499 * s;
      a.block(c, [x, 2.075, 0.575], [0.118, 3.486, 0.12], 0.013);
      if (!gothic) for (const y of [0.49, 1.075, 1.91, 3.694]) a.pin(iron, x, y, 0.642, 0.01);
    }
    for (const y of [0.41, 1.216, 3.593, 3.731]) {
      a.block(c, [0, y, 0.618], [1.236, 0.094, 0.083], 0.009);
      a.block(
        gothic ? flat : iron,
        [0, y + 0.032, 0.656],
        [1.32, 0.036, 0.018],
        a.near ? 0.004 : 0,
      );
    }
    if (gothic) {
      for (let i = -1; i <= 1; i++) {
        const x = i * 0.274;
        for (const s of sides) {
          a.block(base, [x + s * 0.125, 2.187, 0.587], [0.031, 1.845, 0.076], 0.004);
          const ra = 0.114 * s;
          a.tube(
            bullion,
            [
              [x + ra, 1.337, 0.613],
              [x + ra, 3.057, 0.613],
              [x + ra * 0.883, 3.204, 0.613],
              [x + ra * 0.75, 3.263, 0.613],
              [x, 3.41, 0.613],
            ],
            0.017,
            a.near ? 10 : 5,
          );
        }
        a.oval(flat, [x, 2.695, 0.585], [0.095, 0.219, 0.071], a.near ? 16 : 7, a.near ? 8 : 4);
        a.oval(brass, [x, 2.689, 0.646], [0.045, 0.119, 0.028], a.near ? 10 : 6, a.near ? 7 : 4);
      }
    } else {
      for (const y of [0.374, 3.559]) {
        for (const s of sides) {
          a.block(iron, [s * 0.447, y + 0.077, 0.651], [0.142, 0.234, 0.034], 0.006);
          for (const t of sides) a.pin(brushed, s * 0.447, y + 0.077 + t * 0.066, 0.669, 0.016);
        }
      }
    }
  });
}

export const upper = [
  column('ornament', playhouse),
  column('ward', ward),
  column('aquarium', deepSea),
  ...[-1, 0, 1, 2, 3].map((i) => column(i < 0 ? 'flyover' : 'parking-' + i, (f) => concrete(f, i))),
  column('civic', civic),
  column('kiln', masonry),
  column('diner', jazz),
  column('pier', pile),
  column('mill', (f) => frame(f)),
  column('gothic', (f) => frame(f, true)),
];
export const bases = [
  0x75422d, 0x657d78, 0x356471, 0x8a847a, 0x777269, 0x777269, 0x777269, 0x777269, 0xb8a996,
  0x854734, 0x993334, 0x6a4731, 0x795239, 0x482e27,
];
export function support(a: Placement) {
  const { p, area, dressing, chapter } = a;
  if (p.type !== 'pillar' || (p.look && p.look !== 'stilt')) return false;
  if (chapter === 'ch1' && p.w === 2 && p.d === 2 && p.color === 0xd8c8a8) {
    furnish(a, socle, 0xa6927b);
    return true;
  }
  let i = 3;
  switch (p.color) {
    case 0x6f6a5a:
      i = 11;
      break;
    case 0xffd6e3:
    case 0xd6cde0:
    case 0xffe0b0:
      i = 8;
      break;
    case 0x8a4a5a:
    case 0xc9a8ff:
      i = 9;
      break;
    case 0xc8324b:
      i = 10;
      break;
    case 0xe8f4f0:
      i = 1;
      break;
    default:
      if (p.look === 'stilt') i = 11;
      else if (area === 'garage' || dressing === 'garage') i = 4 + (p.lv ?? 0);
      else if (area === 'mirrorhouse') i = 0;
      else if (dressing === 'hospital') i = 1;
      else if (area === 'aquarium') i = 2;
      else if (area === 'haunted') i = 13;
      else if (dressing === 'diner' || p.color === 0xffd0e0) i = 10;
      else if (chapter === 'ch4') i = 12;
      break;
  }
  const base = bases[i];
  furnish(
    a,
    upper[i],
    mixPaint(base, paintFor(p) ?? base, 0.133),
    0,
    0,
    0,
    0,
    p.w,
    (a.height ?? 4.184) / 4.184,
    p.d,
  );
  return true;
}
