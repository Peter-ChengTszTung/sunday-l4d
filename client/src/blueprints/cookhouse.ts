import {
  spec,
  form,
  Construction,
  furnish,
  coated,
  glass,
  lit,
  alloy,
  porcelain,
  type Placement,
} from './surfaces';
import { nickel, brushed, castor, mug } from './joinery';
import { M, samplePath, add, sub, type Paint, type V } from '../realism/forge';
import { iron, brass, rub, chalk, plastic, sides } from '../realism/supply';

import { drink } from './sundries';
import { sampler } from '../realism/profile';
const { sin, cos, sqrt, PI } = Math;
import { industrial, blackIron, ash } from './bogie';
import { beam } from './cargo';
import { staple } from './hillline';

const tau = 2 * PI;
const red = industrial(0xa43a2f);

const handle = industrial(0xaf3824);

import { rim } from './reservoirs';

const warm = industrial(0xd2ccad);

import { puddle, cutlery, dish } from './canteen';

const chrome = alloy(0xc8cbbc),
  oat = porcelain(0xe8debf),
  meat = plastic(0x8a3822);
const pans = industrial(0x445257);
const kitchenTop = 0.863;
// The aid station kitchen is still warm. Formed rims, casting rings
// and the separate pot insert keep the rim crisp at standing eye level.
function stockpot(f: Construction, big: boolean) {
  const n = f.near ? 49 : 14,
    c = big ? coated() : nickel;
  const r = big ? 0.439 : 0.296,
    h = big ? 0.545 : 0.326;
  f.lathe(
    blackIron,
    [0, 0, 0],
    1,
    [
      [0, r * 0.856],
      [0.017, 0.912 * r],
      [0.023, 0.93 * r],
    ],
    n,
  );
  f.lathe(
    c,
    [0, 0, 0],
    1,
    [
      [0.017, 0.882 * r],
      [0.032, 0.966 * r],
      [0.071, r],
      [h - 0.041, r],
      [h - 0.012, r + 0.016],
      [h + 0.007, r + 0.011],
      [h + 0.009, r - 0.007],
      [h - 0.023, r - 0.013],
      [0.061, r - 0.024],
      [0.05, r - 0.063],
    ],
    n,
    false,
    true,
  );
  rim(f, brushed, [0, h, 0], r + 0.008, 0.021, 0.014, n);
  rim(f, brushed, [0, 0.061, 0], r - 0.009, 0.024, 0.017, n);
  for (let s of sides) {
    f.block(nickel, [s * (r - 0.013), h * 0.696, 0], [0.053, 0.099, 0.223], 0.021);
    staple(
      f,
      [s * (r - 0.019), h * 0.684, -0.084],
      [s * (r - 0.019), h * 0.684, 0.084],
      [s * 0.156, 0.042, 0],
      ash,
      0.022,
    );
    if (f.near) for (let p of sides) f.pin(brass, s * (r + 0.014), h * 0.696, 0.074 * p, 0.014, 0);
  }
  // Lid, a rolled knob and two body rings.
  const l = new Construction(f.near, {});
  l.lathe(
    big ? warm : c,
    [0, 0, 0],
    1,
    [
      [0, r + 0.01],
      [0.039, r + 0.011],
      [0.05, 0.863 * r],
      [0.063, 0.441 * r],
      [0.084, 0.325 * r],
      [0.088, 0.079],
    ],
    n,
  );
  rim(l, ash, [0, 0.014, 0], r + 0.006, 0.018, 0.012, n);
  l.lathe(
    brass,
    [0, 0.087, 0],
    1,
    [
      [-0.031, 0.069],
      [0.063, 0.046],
    ],
    f.n,
  );
  l.lathe(
    rub,
    [0, 0.146, 0],
    1,
    [
      [-0.022, 0.041],
      [0.016, 0.086],
      [0.047, 0.089],
      [0.068, 0.068],
    ],
    f.n,
  );
  f.put(
    l.g,
    big ? [-0.102, h + 0.089, -0.244] : [0, h + 0.01, 0],
    0,
    big ? -0.314 : 0,
    big ? 0.063 : 0,
  );
  f.lathe(
    [0xb44f0e, M.oil],
    [0, h - 0.051, 0],
    1,
    [
      [-0.027, r - 0.01],
      [0.004, r - 0.015],
    ],
    n,
  );
  if (!big) return;
  // Backstops and rod hold the lid part open for the ladle.
  f.lathe(
    blackIron,
    [-0.062, h + 0.012, -0.454],
    0,
    [
      [-0.211, 0.022],
      [0.211, 0.022],
    ],
    f.n,
  );
  for (let x of [-0.206, 0.067]) {
    beam(f, brushed, [x, h - 0.112, -0.349], [x, h + 0.014, -0.455], 0.074, 0.037, 0.011);
    beam(f, nickel, [x, h - 0.009, -0.465], [x, h + 0.095, -0.388], 0.052, 0.028, 0.006);
    f.lathe(
      brass,
      [x, h + 0.012, -0.454],
      0,
      [
        [-0.043, 0.034],
        [0.043, 0.034],
      ],
      f.n,
    );
  }
  if (f.near) {
    const random = sampler(627);
    const garnish = [porcelain(0xd18d32), [0x859040, M.leaf] as Paint, matteBread, meat];
    for (let i = 0; i < 67; i++) {
      const a = random() * tau,
        d = 0.382 * sqrt(random()),
        k = 0.007 + random() * 0.028;
      f.oval(garnish[i % 4], [d * sin(a), h - 0.047, d * cos(a)], [k, 0.013, 0.769 * k], 8, 4);
    }
  }
  // Spoon leans out over the lip toward the serving trolley.
  f.oval(brushed, [0.108, h - 0.044, 0.324], [0.102, 0.043, 0.088], f.n, 9);
  f.tube(
    nickel,
    samplePath(
      [
        [0.161, h - 0.068, 0.347],
        [0.212, h + 0.108, 0.353],
        [0.314, h + 0.398, 0.478],
        [0.39, h + 0.461, 0.522],
        [0.435, h + 0.424, 0.565],
      ],
      f.near ? 5 : 2,
    ),
    0.018,
    f.near ? 12 : 7,
  );
  f.tube(
    rub,
    [
      [0.293, h + 0.34, 0.459],
      [0.35, h + 0.417, 0.502],
      [0.387, h + 0.452, 0.522],
    ],
    0.024,
    f.n,
  );
  if (f.near) f.pin(brass, 0.339, h + 0.409, 0.512, 0.01);
}
const matteBread: Paint = [0xe4b25e, M.canvas];

function serviceCart(f: Construction) {
  const x = 0.781,
    z = 0.446;
  for (let j of sides) {
    for (let s of sides) {
      castor(f, [j * x, 0, s * z], j === s ? 0.31 : 1.12, 1.164);
      f.lathe(
        ash,
        [j * x, 0, s * z],
        1,
        [
          [0.153, 0.034],
          [0.896, 0.033],
          [0.932, 0.041],
        ],
        f.n,
      );
    }
    staple(f, [j * x, 0.904, z], [j * x, 0.904, -z], [0.104 * j, 0.202, 0], brushed, 0.024);
  }
  for (let y of [0.253, 0.871]) {
    f.block(iron, [0, y - 0.04, 0], [1.664, 0.09, 0.941], 0.027);
    f.block(nickel, [0, y, 0], [1.647, 0.036, 0.944], 0.01);
    for (let s of sides) {
      f.block(brushed, [0, y + 0.029, s * 0.463], [1.663, 0.087, 0.021], 0.006);
      f.block(chrome, [s * 0.818, y + 0.028, 0], [0.026, 0.084, 0.923], 0.007);
    }
  }
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * 0.353,
      y = 0.889,
      z = j % 2 ? 0.164 : 0.172;
    const n = j === 0 ? 6 : j === 1 ? 3 : j === 2 ? 4 : 1;
    if (!f.near) {
      const top = 0.139 + 0.054 * (n - 1);
      const stack: [number, number][] = [];
      for (let k = 0; k < n - 1; k++) {
        const rim = 0.139 + 0.054 * k;
        stack.push([rim, 0.144], [rim + 0.006, 0.111]);
      }
      f.lathe(
        oat,
        [x, y, z],
        1,
        [[0, 0.071], [0.105, 0.129], ...stack, [top, 0.14], [top, 0.121], [top - 0.095, 0.074]],
        9,
      );
      continue;
    }
    for (let i = 0; i < n; i++) {
      const c: V = [x + 0.009 * sin(i * 7.831 + j), y + i * 0.054, z + 0.008 * cos(i * 3.41)];
      f.lathe(
        oat,
        c,
        1,
        [
          [0, 0.074],
          [0.011, 0.079],
          [0.017, 0.079],
          [0.024, 0.09],
          [0.076, 0.129],
          [0.128, 0.141],
          [0.137, 0.141],
          [0.139, 0.132],
          [0.081, 0.116],
          [0.024, 0.067],
        ],
        20,
      );
      f.lathe(
        cold,
        c,
        1,
        [
          [0.117, 0.14],
          [0.124, 0.141],
        ],
        23,
        false,
      );
    }
  }
  if (f.near) {
    cutlery(f, [0.102, 0.889, -0.209], 1.493, true);
    cutlery(f, [0.323, 0.889, -0.299], 1.31);
    dish(f, [-0.252, 0.888, -0.151], 1.117, 0.466);
    mug(f, [-0.63, 0.889, -0.23], 0.437, 0x97795c);
    mug(f, [-0.459, 0.889, -0.25], 0.901, 0xb4c2ab);
    drink(f, [0.665, 0.889, -0.214], 1.81, 0x809b8f, 'glass');
    for (let i = 0; i < 4; i++) dish(f, [0.296, 0.27 + i * 0.041, 0], 1.729);
  }
  f.block(umber, [-0.376, 0.434, -0.087], [0.532, 0.321, 0.544], 0.028);
  f.block(ash, [-0.375, 0.593, -0.087], [0.567, 0.036, 0.562], 0.011);
  f.block(blackIron, [-0.376, 0.612, -0.087], [0.296, 0.05, 0.271], 0.014);
  f.orient();
}
const cold = porcelain(0x397678),
  umber = plastic(0x886643);

function burners(f: Construction) {
  for (let s of sides) {
    for (let q of sides) {
      f.lathe(
        iron,
        [s * 1.487, 0, q * 0.558],
        1,
        [
          [0, 0.077],
          [0.048, 0.077],
          [0.055, 0.041],
          [0.274, 0.044],
        ],
        f.n,
      );
      f.block(ash, [s * 1.466, 0.207, q * 0.541], [0.158, 0.126, 0.129], 0.013);
    }
    f.block(iron, [s * 0.896, 0.41, 0], [1.598, 0.577, 1.33], 0.027);
    f.block(alloy(0xa9aaa4), [s * 0.877, 0.411, 0], [1.573, 0.534, 1.376], 0.031);
    const x = s * 0.874;
    f.block(blackIron, [x, 0.378, 0.687], [1.394, 0.414, 0.044], 0.017);
    f.block(nickel, [x, 0.368, 0.708], [1.321, 0.368, 0.039], 0.018);
    f.block(rub, [x, 0.357, 0.723], [1.095, 0.186, 0.034], 0.011);
    f.block(glass(0x2e322f), [x, 0.354, 0.738], [1.049, 0.161, 0.014], 0.005);
    staple(f, [x + 0.47, 0.524, 0.718], [x - 0.47, 0.524, 0.718], [0, 0, 0.079], iron, 0.026);
    const g = new Construction(f.near, {});
    g.vents(0, 0.572, 0.01, 0.842, 0.096, 5, blackIron);
    g.vents(0, 0.396, 0.01, 0.841, 0.096, 5, ash);
    f.put(g.g, [s * 1.659, 0, 0], (s * PI) / 2);
  }
  f.block(ash, [0, 0.424, 0], [0.26, 0.574, 1.398], 0.021);
  f.block(brushed, [0, 0.69, 0], [3.386, 0.196, 1.424], 0.044);
  f.block(pans, [0, 0.692, 0.719], [3.211, 0.166, 0.076], 0.018);
  for (let s of sides) {
    for (let i = 0; i < 4; i++) {
      const x = 0.84 * s + (i - 1.5) * 0.311;
      f.lathe(
        rub,
        [x, 0.694, 0.749],
        2,
        [
          [-0.018, 0.068],
          [0.049, 0.066],
          [0.073, 0.055],
        ],
        f.n,
      );
      f.lathe(
        blackIron,
        [x, 0.694, 0.824],
        2,
        [
          [-0.014, 0.047],
          [0.013, 0.046],
        ],
        f.n,
      );
      const p: V = [x, 0.694, 0.838];
      const t = i < 3 ? 0 : 1.422;
      f.tube(
        i === 3 ? handle : chalk,
        [p, [x + 0.037 * sin(t), 0.694 + 0.037 * cos(t), 0.838]],
        0.009,
        6,
      );
      f.pin(i === 3 && s > 0 ? lit(0xf68b32) : red, x + 0.097, 0.727, 0.763, 0.011);
    }
    f.lathe(
      blackIron,
      [s * 0.792, 0.807, 0],
      1,
      [
        [-0.021, 0.506],
        [0.027, 0.506],
      ],
      f.near ? 41 : 16,
    );
    if (f.near && s > 0)
      for (let i = 0; i < 9; i++) {
        const a = (i * tau) / 9;
        const at = (d: number): V => [s * 0.792 + d * sin(a), 0.844, d * cos(a)];
        f.tube(lit(0xeda25b), [at(0.267), at(0.39)], 0.01, 7);
      }
    for (let i = 0; i < 4; i++) {
      const a = i * 0.785;
      const d: V = [0.476 * sin(a), 0, 0.476 * cos(a)],
        p: V = [s * 0.792, 0.841, 0];
      beam(f, blackIron, sub(p, d), add(p, d), 0.041, 0.038);
    }
  }
  f.block(ash, [0, 0.757, 0], [3.439, 0.073, 1.45], 0.027);
  f.block(iron, [0, 0.794, -0.703], [3.444, 0.096, 0.119], 0.021);
  f.block(chrome, [0, 0.913, -0.711], [3.407, 0.233, 0.056], 0.019);
  if (f.near) {
    f.serial(-0.011, 0.693, 0.759);
    f.vents(0, 0.411, 0.699, 0.204, 0.246, 7);
    puddle(f, [0x583017, M.oil], [0.687, 0.797, 0.546], 0.3, 0.253, 0.111, 4);
    mug(f, [1.433, 0.799, -0.234], -1.181, 0x576b6b);
  }
  for (let s of sides) {
    const pot = new Construction(f.near, {});
    stockpot(pot, s > 0);
    f.put(pot.g, [s * 0.792, kitchenTop, 0], s < 0 ? -0.304 : 0.06);
  }
  warmingLamp(f);
  f.orient();
}

// A swivelling pass lamp clamped to the front of the cooker. The same
// local position supplies the source in the room's clustered light grid.
export const lampCentre: V = [0.427, 2.154, -0.326];
function warmingLamp(f: Construction) {
  const [x, y, Z] = lampCentre,
    z = Z - rangeZ;
  const arm: V[] = [
    [1.527, 0.74, 0.583],
    [1.527, 1.338, 0.583],
    [1.527, 2.08, 0.583],
    [1.483, 2.354, 0.588],
    [1.28, 2.489, 0.604],
    [0.94, 2.501, 0.623],
    [0.584, 2.489, z],
    [x, 2.449, z],
    [x, 2.344, z],
  ];
  f.tube(ash, samplePath(arm, f.near ? 5 : 2), 0.027, f.near ? 12 : 7);
  f.block(blackIron, [1.529, 0.818, 0.58], [0.153, 0.119, 0.159], 0.012);
  f.lathe(
    brass,
    [1.527, 1.502, 0.583],
    1,
    [
      [-0.132, 0.037],
      [0.091, 0.037],
      [0.107, 0.047],
      [0.146, 0.046],
    ],
    f.n,
  );
  f.lathe(
    iron,
    [1.527, 1.62, 0.583],
    2,
    [
      [0.031, 0.016],
      [0.096, 0.017],
    ],
    7,
  );
  f.lathe(
    brushed,
    [x, y, z],
    1,
    [
      [0.148, 0.052],
      [0.264, 0.061],
      [0.299, 0.042],
    ],
    f.n,
  );
  f.lathe(
    pans,
    [x, y, z],
    1,
    [
      [0, 0.254],
      [0.023, 0.262],
      [0.076, 0.218],
      [0.145, 0.172],
      [0.162, 0.127],
      [0.211, 0.108],
      [0.217, 0.086],
      [0.173, 0.079],
      [0.132, 0.101],
      [0.112, 0.146],
      [0.058, 0.183],
      [0.019, 0.232],
      [0.003, 0.241],
    ],
    f.near ? 29 : 12,
    false,
    true,
  );
  f.lathe(
    lit(0xffd58a),
    [x, y, z],
    1,
    [
      [0.012, 0.233],
      [0.129, 0.143],
    ],
    f.n,
  );
  f.oval(lit(0xffea9f), [x, y + 0.012, z], [0.069, 0.054, 0.069], f.n, 7);
  rim(f, brass, [x, y + 0.015, z], 0.245, 0.027, 0.009, f.n);
  if (f.near) {
    f.tube(
      rub,
      samplePath(
        [
          [1.559, 0.806, 0.581],
          [1.623, 0.692, 0.622],
          [1.693, 0.529, 0.574],
          [1.726, 0.358, 0.419],
          [1.719, 0.217, 0.128],
          [1.628, 0.201, -0.027],
        ],
        5,
      ),
      0.018,
      8,
    );
    for (let i = 0; i < 4; i++)
      rim(f, ash, [x, y + 0.169 + i * 0.014, z], 0.106, 0.009, 0.009, f.n);
  }
}

// Single-burner variant for the diner and noodle stalls. Keep the stockpot
// and its handles round, and the lamp in the same local light-grid socket.
function singleRange(f: Construction) {
  for (const x of [-0.64, 0.64])
    for (const z of [-0.54, 0.54])
      f.lathe(
        iron,
        [x, 0, z],
        1,
        [
          [0, 0.065],
          [0.038, 0.065],
          [0.046, 0.041],
          [0.21, 0.041],
        ],
        f.n,
      );
  f.block(brushed, [0, 0.46, 0], [1.51, 0.61, 1.32], 0.038);
  f.block(blackIron, [0, 0.41, 0.664], [1.33, 0.414, 0.05], 0.02);
  f.block(nickel, [0, 0.4, 0.687], [1.27, 0.363, 0.032], 0.012);
  f.block(glass(0x272e2c), [0, 0.38, 0.709], [1.03, 0.18, 0.016], 0.005);
  staple(f, [0.42, 0.544, 0.7], [-0.42, 0.544, 0.7], [0, 0, 0.09], iron, 0.025);
  f.block(pans, [0, 0.69, 0.63], [1.492, 0.17, 0.132], 0.022);
  for (const x of [-0.53, -0.26, 0.01]) {
    f.lathe(
      rub,
      [x, 0.69, 0.703],
      2,
      [
        [-0.01, 0.063],
        [0.048, 0.063],
        [0.059, 0.05],
      ],
      f.n,
    );
    f.pin(x > 0 ? lit(0xff9c42) : red, x + 0.088, 0.718, 0.699, 0.011);
  }
  if (f.near) f.serial(0.43, 0.69, 0.701);
  f.block(chrome, [0, 0.757, 0], [1.574, 0.071, 1.37], 0.02);
  f.lathe(
    blackIron,
    [0, 0.807, 0],
    1,
    [
      [-0.021, 0.511],
      [0.027, 0.511],
    ],
    f.near ? 36 : 14,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 4,
      d: V = [0.48 * sin(a), 0, 0.48 * cos(a)],
      p: V = [0, 0.841, 0];
    beam(f, blackIron, sub(p, d), add(p, d), 0.041, 0.038);
  }
  const pot = new Construction(f.near, {});
  stockpot(pot, true);
  f.put(pot.g, [0, kitchenTop, 0], 0.07);
  const [u, h, v] = lampCentre;
  f.tube(
    iron,
    [
      [0.69, 0.76, -0.59],
      [0.69, h + 0.14, -0.59],
      [u, h + 0.14, v],
      [u, h, v],
    ],
    0.027,
    f.n,
  );
  f.lathe(
    brass,
    lampCentre,
    1,
    [
      [0, 0.15],
      [0.094, 0.073],
      [0.113, 0.058],
    ],
    f.n,
  );
  f.oval(lit(0xffe7a1), lampCentre, [0.076, 0.043, 0.076], f.n, 6);
  f.orient();
}
export const smallKitchen = spec(
  'single-range',
  ['gen'],
  {},
  16,
  form('stove', [0, 1.167, 0], [1.61, 2.334, 1.69], singleRange),
);

const rangeZ = -0.96;
export const fieldKitchen = spec(
  'cookhouse',
  ['gen'],
  {},
  16,
  form('iron', [0, 1.29, rangeZ], [3.51, 2.58, 1.912], burners),
  form('serving', [-0.613, 0.667, 1.024], [1.903, 1.334, 1.086], serviceCart, [0, 8, 0]),
);
export function cookhouse(a: Placement) {
  if (a.p.type !== 'gen' || a.p.look !== 'souppot') return false;
  const compact = a.wid < 4;
  furnish(a, compact ? smallKitchen : fieldKitchen, 0xbb732c);
  a.fixtures = [[lampCentre, 1.78, 0xf9be71, 0.331]];
  a.jets = compact
    ? [[[0.06, 1.397, 0.269], [0.07, 2.26, 0.317], 0.944, true]]
    : [[[0.85, 1.397, rangeZ + 0.269], [0.86, 2.26, rangeZ + 0.317], 0.944, true]];
  return true;
}
