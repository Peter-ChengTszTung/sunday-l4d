import { spec, form, Construction, furnish, type Placement } from './surfaces';
import { brushed } from './joinery';
import { mixPaint } from '../realism/forge';
import { ink, iron, rub, chalk, sides } from '../realism/supply';

const { sin, cos, min, PI, ceil } = Math;
import { industrial, livery, railBase, rollingFrame, blackIron, ash, railYellow } from './bogie';
import { beam } from './cargo';
import { staple } from './hillline';
import { access, brakeWheel } from './wagons';
import { number } from './shipping';
import { letter } from '../realism/lettering';
import { wheel } from '../realism/motor';
const vin = industrial(0x725582),
  white = industrial(0xcac5b4),
  red = industrial(0xa43a2f),
  edge = industrial(0x555959);
import { rim, hatch } from './reservoirs';
import { retro } from './roadworks';
type Fleet = 'depot' | 'hush' | 'thirteen' | 'meadow';
type Spec = readonly [Fleet, number];
export const lines: readonly Spec[] = [
  ['depot', 12],
  ['depot', 14],
  ['depot', 16],
  ['hush', 8],
  ['hush', 12],
  ['thirteen', 12],
  ['meadow', 14],
];
const milk = industrial(0xc5bda8);
function trailer(f: Construction, len: number) {
  const half = len * 0.5;
  // The tractor is a separate animated road gate. A landing gear pair
  // carries the disconnected front of the trailer in both quest states.
  for (let s of sides) {
    const x = 0.874 * s;
    f.block(ash, [x, 0.967, 0], [0.172, 0.214, len - 0.339], 0.018);
    f.block(blackIron, [x, 0.877, 0], [0.214, 0.043, len - 0.417], 0.019);
    f.block(ash, [x, 1.078, 0], [0.23, 0.035, len - 0.356], 0.007);
    const z = -half + 0.926;
    f.block(industrial(0x343837), [x, 0.666, z], [0.211, 0.644, 0.229], 0.029);
    f.block(brushed, [x, 0.316, z], [0.145, 0.584, 0.168], 0.023);
    f.block(blackIron, [x, 0.047, z], [0.306, 0.094, 0.389], 0.021);
    beam(f, ash, [x, 0.384, z], [x, 0.885, z + 1.316], 0.071, 0.117, 0.007);
    beam(f, ash, [x, 0.555, z], [0.139 * s, 0.928, z], 0.059, 0.098);
    if (f.near)
      for (let i = 0; i < 5; i++) f.pin(blackIron, x + s * 0.077, 0.143 + i * 0.057, z, 0.013, 0);
    for (let n = 0; n < 3; n++) {
      const zz = half - 1.083 - 1.073 * n;
      wheel(f, s, 1.396, zz, 0.474, 0.342, f.near, true);
      if (f.near) wheel(f, s, 1.028, zz, 0.474, 0.334, false, true);
      if (s > 0)
        f.lathe(
          blackIron,
          [0, 0.476, zz],
          0,
          [
            [-1.163, 0.115],
            [1.163, 0.115],
          ],
          f.n,
        );
      f.block(blackIron, [s * 0.867, 0.631, zz], [0.286, 0.449, 0.367], 0.062);
    }
    // Roll-formed guards and mud flaps
    f.block(ash, [1.164 * s, 1.019, half - 2.18], [0.649, 0.064, 3.515], 0.022);
    for (let a of [-1, 1]) {
      f.block(rub, [1.131 * s, 0.597, half - 2.18 + a * 1.712], [0.622, 0.811, 0.058], 0.021);
    }
    for (let y of [0.412, 0.581])
      f.block(brushed, [1.149 * s, y, -0.473], [0.079, 0.121, 6.398], 0.017);
    for (let i = 0; i < 3; i++) {
      f.block(ash, [1.099 * s, 0.707, -3.37 + i * 2.922], [0.089, 0.65, 0.147], 0.008);
    }
    f.block(ash, [1.18 * s, 0.883, -0.456], [0.107, 0.211, 6.542], 0.012);
    for (let i = 0; i < 16; i++)
      f.block(
        retro(i % 2 === 0 ? 0x9f3024 : 0xe6d9c8),
        [1.241 * s, 0.878, -3.536 + i * 0.407],
        [0.017, 0.122, 0.401],
      );
    f.block(ash, [0.913 * s, 0.655, half - 0.288], [0.147, 0.667, 0.16], 0.014);
    f.block(milk, [1.033 * s, 0.861, half - 0.19], [0.671, 0.258, 0.243], 0.04);
    f.block(blackIron, [1.033 * s, 0.864, half - 0.064], [0.599, 0.209, 0.033], 0.013);
    for (let j = 0; j < 3; j++) {
      const xx = (1.033 + (j - 1) * 0.166) * s;
      f.lathe(
        retro(j === 2 ? 0xe99525 : 0xa51b13),
        [xx, 0.867, half - 0.049],
        2,
        [
          [0, 0.079],
          [0.021, 0.074],
          [0.031, 0.055],
        ],
        f.near ? 18 : 8,
      );
    }
  }
  for (let i = 0; i < 10; i += f.near ? 1 : 3)
    f.block(blackIron, [0, 0.968, -half + 0.76 + 1.356 * i], [1.968, 0.179, 0.119], 0.014);
  f.block(ash, [0, 0.941, -half + 0.817], [2.078, 0.166, 1.502], 0.022);
  f.lathe(
    blackIron,
    [0, 0.854, -half + 0.841],
    1,
    [
      [-0.112, 0.054],
      [-0.064, 0.049],
      [0.022, 0.089],
    ],
    f.n,
  );
  f.block(brushed, [0, 0.344, half - 0.171], [2.739, 0.178, 0.159], 0.016);
  for (let i = 0; i < 9; i++)
    f.block(
      retro(i % 2 === 0 ? 0x9f3024 : 0xe6d9c8),
      [(i - 4) * 0.297, 0.341, half - 0.082],
      [0.292, 0.087, 0.019],
    );
  f.block(blackIron, [0, 0.782, half - 0.226], [0.864, 0.413, 0.316], 0.015);
  f.block(white, [0, 0.855, half - 0.061], [0.639, 0.211, 0.029], 0.009);
  f.print(ink, 'DP 7619', 0, 0.854, half - 0.043, 0.116);
}
function flank(f: Construction, b: number, r: number, y: number, k: Fleet) {
  const road = k === 'meadow',
    hero = k === 'thirteen',
    hush = k === 'hush';
  const col = road ? railYellow : hero ? retro(0xf0cb67) : hush ? vin : industrial(0x446377);
  // Paint the horizontal stripe around the curved flanks. A dark key
  // line separates it from the underside of the cylindrical jacket.
  for (let [offset, h, c] of [
    [-0.364, 0.217, col],
    [-0.543, 0.059, edge],
  ] as const) {
    f.surface(c, 5, f.near ? 4 : 2, (u, v) => {
      const a = Math.asin((offset + h * (v - 0.5)) / r);
      return [(u - 0.5) * b * 1.929, y + (r + 0.015) * sin(a), (r + 0.015) * cos(a)];
    });
  }
  const x = b - 0.94;
  // Fitted plinths line up with the chapter's nameplates.
  if (hero) {
    f.block(blackIron, [0, y + 0.132, r + 0.05], [1.896, 0.678, 0.145], 0.036);
    f.block(retro(0xe2c370), [0, y + 0.132, r + 0.135], [1.793, 0.573, 0.045], 0.024);
    letter(f, ink, 'NO. 13', [0, y + 0.132, r + 0.163], [1, 0, 0], [0, 1, 0], 0.293, 0.213);
    f.block(blackIron, [0, y + 0.132, r - 0.083], [1.498, 0.706, 0.168]);
  } else if (hush || road) {
    const w = hush ? 0.92 : 2.123;
    const sy = hush ? 2 - railBase : 2.05;
    f.block(blackIron, [0, sy, 1.224], [w, 0.589, 0.178], 0.041);
    // Brand both sides even where there is no mapped text board.
    // Keep the translated plates farther out on the exhibit side.
    f.block(hush ? white : railYellow, [0, sy, 1.311], [w - 0.052, 0.526, 0.017]);
    letter(
      f,
      hush ? vin : ink,
      hush ? 'HX-9' : 'MEADOW FUELS',
      [0, sy, 1.323],
      [1, 0, 0],
      [0, 1, 0],
      hush ? 0.196 : 0.162,
      0.164,
    );
    for (let s of sides) f.block(ash, [s * w * 0.421, sy, 1.149], [0.057, 0.718, 0.273], 0.009);
  } else {
    f.block(blackIron, [0, y + 0.087, r + 0.019], [1.557, 0.581, 0.121], 0.039);
    number(f, 0, y + 0.187, r + 0.084, 1.398);
    f.print(milk, 'MBR', -0.414, y - 0.028, r + 0.087, 0.139);
    if (f.near)
      for (let i = 0; i < 3; i++)
        f.block(
          milk,
          [0.229, y - 0.078 + i * 0.051, r + 0.086],
          [0.681 - 0.22 * (i % 2), 0.026, 0.007],
        );
  }
  const plate = hero ? 0x634979 : road ? 0xa13121 : 0x924131;
  for (let a of sides) {
    const p = x * a;
    f.block(blackIron, [p, y - 0.04, r + 0.014], [0.729, 0.753, 0.145], 0.029);
    const d = new Construction(f.near, {});
    d.block(retro(0xd7cdb3), [0, 0, 0], [0.461, 0.461, 0.039], 0.004);
    d.block(retro(plate), [0, 0, 0.021], [0.413, 0.413, 0.014]);
    f.put(d.g, [p, y - 0.01, r + 0.099], 0, 0, 0.25 * PI);
    f.print(chalk, hero || hush ? 'HX-9' : road ? 'F-4' : 'R9', p, y - 0.008, r + 0.131, 0.108);
    const y0 = road ? 1.021 : 1.033;
    if (!road) {
      f.block(ash, [p, y0, r - 0.094], [0.882, 0.266, 0.099], 0.012);
      number(f, p, y0, r - 0.037, 0.823);
    }
  }
  const ladder = road ? b - 0.19 : -min(1.693, b * 0.43);
  access(
    f,
    ladder,
    road ? 1.09 : 0.67,
    r + 0.193,
    0.478,
    road ? y + r - 0.929 : y + r - 0.621,
    blackIron,
  );
  const top = y + r + 0.029;
  const begin = road ? -b + 0.213 : ladder - 0.283;
  const end = road ? ladder + 0.229 : 1.073;
  const span = end - begin;
  const cx = 0.5 * (begin + end);

  f.block(ash, [cx, top, r + 0.111], [span, 0.073, 0.383], 0.022);
  f.block(ash, [cx, top, 0.316], [span, 0.071, 0.236], 0.012);
  for (let u of [begin + 0.07, end - 0.07]) {
    f.block(blackIron, [u, top - 0.036, (r + 0.297) * 0.5], [0.084, 0.084, r + 0.164]);
    beam(f, ash, [u, y + 0.167, r - 0.113], [u, top - 0.039, r + 0.187], 0.059, 0.063, 0.004);
  }
  for (let s of sides) {
    const z = ladder + 0.232 * s;
    staple(
      f,
      [z, top - 0.14, r + 0.18],
      [z, top, 0.793],
      [0, road ? 0.219 : hero ? 0.26 : 0.347, 0],
      railYellow,
      0.026,
    );
  }
  const fence = road ? 0.229 : hero ? 0.307 : 0.571;
  // Leave an opening at the top of the ladder.
  const from = road ? begin : ladder + 0.299;
  const to = road ? ladder - 0.303 : end;
  const count = ceil((to - from) / 1.261);
  for (let i = 0; i <= count; i++) {
    const X = from + ((to - from) * i) / count;
    f.tube(
      ash,
      [
        [X, top, r + 0.207],
        [X, top + fence, r + 0.207],
      ],
      0.021,
      f.near ? 9 : 4,
    );
  }
  f.tube(
    railYellow,
    [
      [from, top + fence, r + 0.207],
      [to, top + fence, r + 0.207],
    ],
    0.023,
    f.near ? 9 : 4,
  );
  if (!road) {
    for (let s of sides)
      for (let i = 0; i < 4; i++) {
        const j = b * (0.192 + 0.233 * i) * s;
        f.block(
          retro(i % 2 ? 0xe7d280 : 0xbd7534),
          [j, 0.801, 1.466],
          [0.419, 0.092, 0.031],
          f.near ? 0.007 : 0,
        );
      }
  }
  if (f.near) {
    if (!road && !hero)
      f.tube(
        ash,
        [
          [from, top + 0.289, r + 0.207],
          [to, top + 0.289, r + 0.207],
        ],
        0.014,
        7,
      );
    for (let xx = begin + 0.098; xx < end - 0.06; xx += 0.149) {
      f.block(iron, [xx, top + 0.046, r + 0.12], [0.039, 0.022, 0.342], 0.005);
      f.block(brushed, [xx, top, 0.743], [0.029, 0.041, 0.706]);
    }
    // Through braces at the foot and waist tie the side walk into
    // the mounting plate. This also conceals the grab iron returns.
    for (let dx of [-0.24, 0.24])
      for (let yy of [1.186, y + 0.362, top - 0.046]) {
        f.block(ash, [ladder + dx, yy, r - 0.164], [0.051, 0.097, 0.756], 0.013);
      }
    if (!road) {
      f.tube(
        iron,
        [
          [-b + 0.011, 1.004, r + 0.145],
          [b - 0.011, 1.004, r + 0.145],
        ],
        0.041,
        10,
      );
    }
  }
}
function barrel(f: Construction, k: Fleet, len: number) {
  const road = k === 'meadow',
    hero = k === 'thirteen';
  const y = road ? 2.263 : 2.074;
  const r = 1.207;
  const h = road ? 0.431 : 0.396,
    b = len * 0.5 - (road ? 0.321 : 0.637) - h;
  const n = f.near ? 48 : road ? 16 : 22;
  if (road) trailer(f, len);
  else rollingFrame(f, len, 2.907);
  const m = f.near ? 9 : 4;
  const stations: [number, number][] = [];
  for (let i = -m + 1; i < m; i++) {
    const a = (PI * 0.5 * i) / m;
    if (!i) stations.push([-b, r], [b, r]);
    else stations.push([Math.sign(i) * b + sin(a) * h, r * cos(a)]);
  }
  f.lathe(livery(), [0, y, 0], 2, stations, n);
  const u = road ? 4 : 3,
    width = road ? 0.073 : 0.124;
  const belt = hero ? industrial(0x493852) : road ? brushed : livery(0.867);
  for (let j = 0; j <= u; j++) {
    const t = (j / u) * 2 - 1;
    const p = b * t;
    rim(f, belt, [0, y, p], r, width, 0.022, n, 2);
    if (f.near && j && j < u) rim(f, livery(0.841), [0, y, p + 0.098], r, 0.026, 0.008, n, 2);
  }
  const step = road ? 1.101 : 0.914;
  for (const s of sides) {
    const a = new Construction(f.near, {});
    flank(a, b, r, y, k);
    f.put(a.g, [0, 0, 0], (s * PI) / 2);
    const z = b * s * 0.733;
    f.block(ash, [0, step + 0.068, z], [2.524, 0.174, 0.566], 0.036);
    for (const side of sides) {
      f.block(belt, [side * 0.816, step + 0.21, z], [0.418, 0.444, 0.539], 0.047);
      beam(
        f,
        ash,
        [side * 1.156, step + 0.069, z],
        [side * 0.996, y - 0.441, z],
        0.208,
        0.392,
        0.017,
      );
    }
    if (!road) {
      const g = new Construction(f.near, {});
      g.block(ash, [0, 0.913, b + 0.14], [2.807, 0.091, 0.467], 0.013);
      for (let x of [-1.238, 1.238]) {
        g.block(blackIron, [x, 1.326, b + 0.298], [0.046, 0.926, 0.053], 0.006);
        g.block(blackIron, [x * 0.88, 1.323, b + 0.16], [0.31, 0.069, 0.719], 0.005);
      }
      for (let h of [1.418, 1.772])
        g.tube(
          h > 1.45 ? railYellow : ash,
          [
            [-1.284, h, b + 0.299],
            [1.284, h, b + 0.299],
          ],
          0.023,
          g.near ? 9 : 4,
        );
      g.block(ash, [0.936, 1.181, b + 0.31], [0.352, 0.29, 0.236], 0.032);
      brakeWheel(g, [0.936, 1.177, b + 0.456], 0.212, red);
      if (g.near) {
        g.block(ash, [0, 2.329, b + 0.361], [1.064, 0.239, 0.106], 0.017);
        number(g, 0, 2.329, b + 0.418, 0.942);
        g.cord(
          blackIron,
          [
            [0.906, 1.16, b + 0.366],
            [0.839, 0.902, b + 0.406],
            [0.653, 0.437, b + 0.387],
            [0.303, 0.511, b + 0.432],
          ],
          0.021,
        );
      }
      f.put(g.g, [0, 0, 0], s === 1 ? 0 : PI);
    }
  }
  f.block(ash, [0, y + r + 0.026, 0], [0.461, 0.071, 2 * b - 0.229], 0.013);
  const count = road ? 4 : 1;
  for (let j = 0; j < count; j++) {
    const z = (j - (count - 1) * 0.5) * 2.441;
    f.lathe(
      blackIron,
      [0, y + r, z],
      1,
      [
        [-0.114, 0.324],
        [0.154, 0.324],
        [0.168, 0.367],
        [0.236, 0.364],
        [0.25, 0.266],
      ],
      n,
    );
    f.lathe(
      belt,
      [0, y + r + 0.237, z],
      1,
      [
        [0.0, 0.369],
        [0.037, 0.374],
        [0.06, 0.313],
      ],
      n,
    );
    if (f.near) {
      staple(f, [-0.128, y + r + 0.291, z], [0.128, y + r + 0.291, z], [0, 0.072, 0], iron);
      for (let i = 0; i < 12; i++) {
        const a = (i * PI) / 6;
        f.pin(iron, 0.344 * sin(a), y + r + 0.277, z + 0.344 * cos(a), 0.023, 1);
      }
    }
  }
  if (road) hatch(f, [0, y, b + h - 0.044], 0.387, brushed);
  f.orient();
}
export const cisterns = lines.map(([k, len]) =>
  spec(
    'cistern-' + k + '-' + len,
    ['tank'],
    {},
    26,
    form('body', [0, 2, 0], [3.269, 4, len], (f) => barrel(f, k, len)),
  ),
);
export function liquids(a: Placement) {
  const { p, len, chapter } = a;
  if (p.type !== 'tank' || p.w === p.d || (p.look && p.look !== 'tanker13')) return false;
  const kind: Fleet | undefined =
    p.look === 'tanker13'
      ? 'thirteen'
      : chapter === 'ch1'
        ? 'depot'
        : chapter === 'ch3' && p.color === 0xe8e0f4
          ? 'hush'
          : chapter === 'ch5a'
            ? 'meadow'
            : undefined;
  const i = lines.findIndex(([k, d]) => k === kind && d === len);
  if (i < 0) return false;
  const yaw = p.w > p.d ? PI * 0.5 : 0;
  const dye = mixPaint(
    p.color ?? 0xbab9b1,
    kind === 'thirteen' ? 0x766281 : 0x99968e,
    0.227 + a.seed * 0.192,
  );
  furnish({ ...a, yaw }, cisterns[i], dye, 0, 0, kind === 'meadow' ? 0 : railBase);
  return true;
}
