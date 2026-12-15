import { hash2 } from '../../../shared/level';
import {
  spec,
  form,
  settle,
  Construction,
  furnish,
  paintFor,
  coated,
  alloy,
  timber,
  type SurfaceBlueprint,
  type Placement,
} from './surfaces';
import { nickel, brushed } from './joinery';
import { M, tint, mixPaint, spow, type Paint, type V } from '../realism/forge';
import { iron, brass, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';
import { rubber } from '../realism/garments';
import { imprint, inkplate } from '../realism/imprint';

const { sin, cos, abs, floor, max, PI, pow, ceil } = Math;

import { cycles } from './cycles';
import { profile } from './joinery';
import { along } from './surfaces';
import { industrial, seagoing, blackIron, scaleRust, ash } from './bogie';
import { retro, creamTape, yellowTape, orangeTape } from './roadworks';
import { beam } from './cargo';
import { linen } from './bedding';
import { chevrons } from '../realism/closures';
const civil = (c: number): Paint => [c, M.stone];
const paleSteel = industrial(0xc2c5b8);
const boot = industrial(0x343632);
const ironRed = industrial(0x8a3927);
const scarlet = retro(0xb42c1a);
const pallid = retro(0xc7bc97);
const tar = civil(0x48443b);
export function lengthwise(
  a: Placement,
  bp: SurfaceBlueprint,
  run: number,
  color: number,
  flip = true,
) {
  // Use a tile-aligned pitch. Components on different sides of a
  // junction retain their own inherited orientation.
  a = along(a);
  const n = max(1, ceil(a.len / run)),
    pitch = a.len / n;
  for (let j = 0; j < n; j++) {
    const r = hash2(a.p.x + j * 773, a.p.z * 5 + 11);
    furnish(
      a,
      bp,
      tint(color, 0.894 + r * 0.106),
      (j - (n - 1) * 0.5) * pitch,
      0,
      0,
      flip && r > 0.463 ? PI : 0,
      pitch / run,
      1,
      a.wid * 0.5,
    );
  }
}
const slabEdge: [number, number][] = [
  [0, 0.532],
  [0.086, 0.532],
  [0.125, 0.501],
  [0.157, 0.459],
  [0.207, 0.411],
  [0.366, 0.275],
  [0.412, 0.257],
  [0.816, 0.257],
  [0.863, 0.239],
  [0.902, 0.194],
];
function jersey(f: Construction, style: 'concrete' | 'wire' | 'diversion') {
  const w = 3.948,
    r = w * 0.5;
  const yellow = style === 'diversion';
  const e = slabEdge.concat([...slabEdge].reverse().map(([y, z]): [number, number] => [y, -z]));
  const m = e.length;
  const rings = [-r, -r + 0.022, -r + 0.126, -0.856, 0.439, 1.432, r - 0.133, r - 0.029, r];
  const c = yellow ? 0xc58b32 : 0x928e82;
  const section = (j: number, i: number): V => {
    const [y, z] = e[i];
    const edge = j === 0 || j === rings.length - 1;
    const h = hash2(i * 97, j * 23 + 5);
    const chip = edge
      ? 0.024 + 0.022 * h
      : j === 1 || j === rings.length - 2
        ? 0.012 * hash2(i, j)
        : 0.001;
    return [rings[j], y === 0 ? 0 : y - (y > 0.83 ? chip : 0.018 * chip), z - Math.sign(z) * chip];
  };
  // Irregular mould seams, damaged corners, dark cast foot.
  const shade = (i: number, j: number) =>
    civil(
      tint(
        i === m - 1 ? 0x534f44 : i < 2 || i >= m - 3 ? 0x6e6557 : c,
        (0.933 + 0.088 * hash2(i + 19, j * 5)) * (j === 0 || j === rings.length - 2 ? 0.814 : 1),
      ),
    );
  for (let i = 0; i < m; i++) {
    const k = (i + 1) % m;
    for (let j = 0; j < rings.length - 1; j++) {
      f.face(shade(i, j), [section(j, i), section(j + 1, i), section(j + 1, k), section(j, k)]);
    }
  }
  for (const s of sides) {
    f.contour(
      civil(0x716c61),
      e.map((_, i) => section(s === 1 ? rings.length - 1 : 0, i)),
      [s, 0, 0],
    );
    f.block(boot, [s * 1.964, 0.452, 0], [0.027, 0.301, 0.089], 0.008);
    for (const t of sides) {
      const z = s * 0.259;
      for (const x of [0.589, 1.713])
        if (f.near) {
          f.lathe(
            civil(0x443f34),
            [x * t, 0.484, z],
            2,
            [
              [-0.002, 0.034],
              [0.002, 0.034],
            ],
            10,
          );
          f.lathe(
            civil(0x756f5d),
            [x * t, 0.484, z + s * 0.003],
            2,
            [
              [-0.001, 0.021],
              [0.001, 0.021],
            ],
            10,
          );
        }
      if (f.near) {
        const x = t * 0.965;
        const d = 0.536 * s;
        f.face(
          tar,
          [
            [x - 0.215, 0, d],
            [x + 0.212, 0, d],
            [x + 0.18, 0.084, d],
            [x - 0.17, 0.084, d],
          ],
          [0, 0, s],
        );
        f.block(ash, [x, 0.089, d], [0.418, 0.018, 0.027], 0.004);
      }
    }
    const a = new Construction(f.near, {});
    if (!yellow) {
      // Three separately riveted stripes. Short and long reflector tapes
      // share a weathered backing but cast independent highlights.
      for (let i = -1; i <= 1; i++) {
        const x = i * 1.184;
        a.block(industrial(0x796b57), [x, 0.677, 0.262], [1.091, 0.196, 0.014], a.near ? 0.006 : 0);
        a.stamp(creamTape, x, 0.677, 0.271, 1.056, 0.165);
        for (let j = 0; j < 2; j++) {
          const u = x + 0.331 * (j * 2 - 1);
          const lo = 0.594,
            hi = 0.759;
          a.face(i === 0 ? orangeTape : scarlet, [
            [u - 0.197, lo, 0.273],
            [u + 0.095, lo, 0.273],
            [u + 0.198, hi, 0.273],
            [u - 0.094, hi, 0.273],
          ]);
        }
        if (a.near)
          for (const t of sides) {
            a.pin(brushed, x + t * 0.502, 0.683, 0.274, 0.011);
          }
      }
    } else {
      chevrons(a, 0, 0.655, 0.261, 3.381, 0.245, 0.238, blackIron, yellowTape);
      for (const t of sides) {
        a.stamp(creamTape, t * 1.774, 0.653, 0.263, 0.093, 0.267);
      }
    }
    if (f.near) {
      for (const x of [-1.671, 1.663]) {
        a.stamp(civil(0x797466), x, 0.511, 0.259, 0.153, 0.049);
        a.print(tar, 'P 31', x, 0.508, 0.261, 0.039);
      }
      const x = 1.612;
      a.block(civil(0x524f43), [x, 0.902, 0], [0.349, 0.011, 0.152], 0.009);
      a.tube(
        scaleRust,
        [
          [x - 0.086, 0.892, 0],
          [x - 0.086, 0.924, 0],
          [x - 0.046, 0.966, 0],
          [x + 0.046, 0.966, 0],
          [x + 0.086, 0.924, 0],
          [x + 0.086, 0.892, 0],
        ],
        0.013,
        8,
      );
    }
    f.put(a.g, [0, 0, 0], s > 0 ? 0 : PI);
  }
  if (style === 'wire') strands(f);
}
function strands(f: Construction) {
  for (const x of [-1.881, 0, 1.881]) {
    f.block(ash, [x, 0.916, 0], [0.115, 0.06, 0.321], 0.007);
    for (const s of sides) {
      beam(f, boot, [x, 0.937, 0.021 * s], [x, 1.326, 0.249 * s], 0.046, 0.047, 0.005);
      if (f.near) {
        f.lathe(
          brushed,
          [x, 0.957, 0.114 * s],
          1,
          [
            [-0.024, 0.021],
            [0.018, 0.021],
          ],
          6,
        );
        f.lathe(
          iron,
          [x, 1.288, 0.227 * s],
          0,
          [
            [-0.037, 0.022],
            [0.037, 0.022],
          ],
          8,
        );
      }
    }
  }
  for (const s of sides) {
    for (let k = 0; k < 3; k++) {
      const z = s * (0.132 + k * 0.061),
        y = 1.065 + k * 0.127;
      const wires: V[] = [];
      for (let i = 0; i <= 16; i++) {
        const x = (i / 8 - 1) * 1.988;
        wires.push([x, y - 0.019 * abs(sin((x * PI) / 1.885)), z + 0.006 * sin(x * 12 + s)]);
      }
      f.tube(s === 1 ? iron : oxide(0x695542), wires, 0.012, f.near ? 6 : 4);
      if (f.near) {
        for (const x of [-1.6, -0.832, 0.669, 1.177]) {
          const t = x + 0.12 * sin(x * k * 11);
          f.lathe(
            ash,
            [t, y - 0.018, z],
            0,
            [
              [-0.03, 0.022],
              [0.026, 0.021],
            ],
            6,
          );
          for (const j of sides) {
            const q = 0.053 * j;
            f.tube(
              iron,
              [
                [t - q, y + 0.014, z - 0.021],
                [t, y - 0.018, z],
                [t + q, y - 0.054, z + 0.02],
              ],
              0.008,
              5,
            );
          }
        }
      }
    }
  }
}

function section(
  id: string,
  w: number,
  h: number,
  d: number,
  build: (f: Construction) => void,
  detail = 11,
) {
  return spec(
    'edge-' + id,
    ['barrier'],
    {},
    detail,
    form('assembly', [0, h * 0.5, 0], [w, h, d], build),
  );
}
export const precast = (['concrete', 'wire', 'diversion'] as const).map((id) =>
  section(id, 3.983, id === 'wire' ? 1.412 : 0.981, 1.113, (f) => jersey(f, id)),
);

// A seam-to-seam cotton sack. The broad sides sit flat under the stack
// and bunch near the pinched mouth. Each course displaces the next.
function sackRow(f: Construction, style: number) {
  const n = f.near ? 20 : 10,
    m = f.near ? 14 : 6;
  const rnd = (i: number, j: number) => hash2(style * 43 + i * 83, 61 * j + 31);
  for (let j = 0; j < 4; j++) {
    const odd = j % 2 === 1;
    for (let i = 0; i < (odd ? 4 : 3); i++) {
      const half = odd && (i === 0 || i === 3);
      const k = rnd(i, j);
      const h = 0.127 - 0.013 * k;
      const w = half ? 0.168 : 0.336;
      const d = 0.427 - j * 0.014 + 0.028 * rnd(j + 7, i);
      const a = new Construction(f.near, {});
      const tint = 0.731 + k * 0.248 + j * 0.013;
      const shape = (phi: number, v: number): V => {
        const x = 2 * v - 1;
        const y = spow(cos(phi), 0.658);
        const z = spow(sin(phi), 0.591);
        const lip = pow(abs(x), 5);
        const squash = 1 - 0.039 * x - 0.456 * lip;
        const crimp = sin(32 * v + k * 4 + 4 * y + z) + 0.54 * sin(7 * x - 8 * y + 11 * z);
        const curl = (0.004 + 0.015 * lip) * crimp;
        return [
          w * x + 0.016 * z * y + 0.011 * z * (k - 0.5),
          h * y * squash + 0.011 * x + 0.008 * lip * sin(z * 5) + curl * 0.41,
          d * z * (1 - 0.145 * lip - 0.041 * cos(x * 4 + z * 3 - k)) + 0.011 * sin(x * 7) + curl,
        ];
      };
      a.surface(linen(tint), n, m, (u, v) => shape(PI * 2 * u, v), { loop: true });
      for (const s of sides) {
        a.face(
          linen(tint * 0.763),
          Array.from({ length: n }, (_, j) => shape((j * PI * 2) / n, (s + 1) * 0.5)),
          [s, 0, 0],
        );
        if (a.near) {
          const edge = Array.from({ length: m + 1 }, (_, j): V => {
            const q = shape(s * PI * 0.516, j / m);
            return [q[0], q[1], q[2] + s * 0.004];
          });
          a.tube(linen(tint * 0.59), edge, 0.006, 5);
          const close = Array.from({ length: 13 }, (_, j) =>
            shape(((j - 6) * PI) / 12, (s + 1) * 0.5),
          );
          a.tube(linen(tint * 0.825), close, 0.008, 6);
        }
      }
      const x = odd ? (i === 0 ? -0.811 : i === 3 ? 0.811 : (i - 1.5) * 0.649) : (i - 1) * 0.649;
      const dz = 0.063 * (2 * rnd(i * 5, j + 3) - 1);
      f.put(
        a.g,
        [x, 0.124 + 0.202 * j + 0.016 * k, dz],
        (0.104 * k - 0.05) * (half ? 0.641 : 1),
        0.042 * (k - 0.461),
        0.071 * (rnd(i, j * 27) - 0.5),
      );
    }
  }
  for (let i = 0; i < f.g.pos.length; i += 3) {
    f.g.pos[i + 1] *= 1.041;
    const x = f.g.pos[i];
    if (abs(x) > 0.921) f.g.pos[i] = Math.sign(x) * (0.921 + 0.678 * (abs(x) - 0.921));
  }
  f.orient();
  settle(f);
}
export const bundled = [0, 1, 2].map((k) =>
  section('fill-' + k, 1.992, 0.959, 1.184, (f) => sackRow(f, k), 8),
);

function handrail(f: Construction, style: 'line' | 'queue' | 'rink' | 'plant') {
  const safety = style === 'plant',
    simple = style === 'line',
    school = style === 'rink';
  const c = safety ? seagoing() : school ? paleSteel : coated();
  const n = f.near ? 14 : 7;
  const w = 1.946;
  const a = new Construction(f.near, {});
  const y = safety ? 0.884 : 0.892;
  const k = style === 'queue' ? 0.039 : 0.048;
  for (const s of sides) {
    const x = s * 1.696;
    if (safety)
      f.block(civil(0x695d48), [0, 0.057, s * 0.159], [3.973, 0.114, 0.316], f.near ? 0.011 : 0);
    f.block(blackIron, [x, 0.036, 0], [0.373, 0.072, 0.377], 0.013);
    f.block(nickel, [x, 0.078, 0], [0.281, 0.035, 0.34], 0.006);
    if (f.near) {
      for (const i of sides)
        for (const t of sides) {
          f.lathe(
            iron,
            [x + i * 0.101, 0.105, t * 0.131],
            1,
            [
              [-0.016, 0.018],
              [0.009, 0.018],
            ],
            6,
          );
        }
    }
    f.lathe(
      c,
      [x, 0, 0],
      1,
      [
        [0.082, k * 1.19],
        [0.191, k * 1.21],
        [0.195, k],
        [y, k],
      ],
      n,
    );
    f.lathe(
      brushed,
      [x, y, 0],
      0,
      [
        [-0.084, k * 1.21],
        [0.084, k * 1.21],
      ],
      n,
    );
    f.lathe(
      safety ? yellowTape : brushed,
      [x, 0.232, 0],
      1,
      [
        [-0.043, k * 1.028],
        [0.043, k * 1.028],
      ],
      n,
    );
    f.lathe(
      c,
      [s * w, y, 0],
      0,
      [
        [-0.051, 0.041],
        [0.051, 0.041],
      ],
      n,
    );
  }
  for (const b of [0, 0.357]) {
    const r = b === 0 ? k : k * 0.717;
    f.lathe(
      b ? c : safety ? seagoing(0.815) : nickel,
      [0, y - b, 0],
      0,
      [
        [-w, r],
        [w, r],
      ],
      n,
    );
  }
  if (safety) {
    f.block(c, [0, 0.163, 0], [3.963, 0.121, 0.112], 0.012);
    f.lathe(
      c,
      [0, 0, 0],
      1,
      [
        [0.134, 0.043],
        [y, 0.043],
      ],
      n,
    );
    f.lathe(
      nickel,
      [0, y, 0],
      1,
      [
        [-0.046, 0.054],
        [0.018, 0.054],
      ],
      n,
    );
    for (const x of [-0.922, 0.922]) {
      f.lathe(
        darkBar,
        [x, y, 0],
        0,
        [
          [-0.251, k * 1.017],
          [0.251, k * 1.017],
        ],
        n,
      );
    }
  } else if (!simple) {
    const m = school ? 15 : 11;
    for (let j = 1; j < m; j++) {
      const x = (j / m - 0.5) * 3.392;
      f.lathe(
        c,
        [x, 0, 0],
        1,
        [
          [0.194, 0.018],
          [0.85, 0.019],
        ],
        n,
      );
    }
    f.lathe(
      c,
      [0, 0.202, 0],
      0,
      [
        [-1.696, 0.029],
        [1.696, 0.029],
      ],
      n,
    );
    if (!school) {
      a.oval(brass, [0, 0.545, 0.036], [0.154, 0.154, 0.021], n, f.near ? 8 : 4);
      a.lathe(
        industrial(0x234448),
        [0, 0.545, 0.058],
        2,
        [
          [0, 0.121],
          [0.01, 0.118],
        ],
        n,
      );
      if (a.near) a.print(brass, 'P', 0, 0.534, 0.071, 0.126);
      f.put(a.g, [0, 0, 0]);
      f.put(a.g, [0, 0, 0], PI);
    }
  }
}
const darkBar = industrial(0x3a3630);
export const balusters = (['line', 'queue', 'rink', 'plant'] as const).map((k) =>
  section(k, 4, 0.985, 0.706, (f) => handrail(f, k)),
);

function conveyor(f: Construction) {
  const n = f.near ? 18 : 7;
  const side = industrial(0x526066),
    c = alloy(0x999a91);
  const w = 3.576,
    z = 0.626;
  for (const s of sides) {
    f.block(side, [0, 0.732, z * s], [w, 0.188, 0.083], 0.015);
    f.block(brushed, [0, 0.812, 0.629 * s], [w + 0.012, 0.045, 0.091], 0.006);
    f.block(nickel, [0, 0.643, 0.634 * s], [w, 0.034, 0.086], 0.004);
    f.block(side, [0, 0.334, 0.519 * s], [w - 0.219, 0.071, 0.083], 0.009);
    f.block(yellowTape, [0, 0.71, 0.669 * s], [3.357, 0.039, 0.009]);
    for (const t of sides) {
      const x = t * 1.537;
      f.block(iron, [x, 0.024, 0.519 * s], [0.247, 0.048, 0.172], 0.007);
      f.block(side, [x, 0.384, 0.519 * s], [0.115, 0.711, 0.111], 0.009);
      f.block(brushed, [x, 0.078, 0.519 * s], [0.129, 0.07, 0.128], 0.004);
      beam(f, side, [x, 0.379, 0.482 * s], [x * 0.783, 0.684, 0.482 * s], 0.053, 0.064);
      if (f.near) {
        f.block(iron, [x, 0.722, 0.605 * s], [0.235, 0.14, 0.172], 0.009);
        for (const a of sides) f.pin(brushed, x + 0.067 * a, 0.722, 0.697 * s, 0.023);
      }
    }
    f.block(side, [s * 1.537, 0.629, 0], [0.162, 0.087, 1.262], 0.009);
    if (f.near) {
      f.block(boot, [s * 0.628, 0.717, s * 0.668], [0.516, 0.162, 0.027], 0.008);
      if (s === 1) imprint(f, inkplate.serial, [s * 0.628, 0.723, s * 0.684], 0.429, 0.095);
      else imprint(f, inkplate.serial, [s * 0.628, 0.723, s * 0.684], 0.429, 0.095, PI);
    }
  }
  const m = f.near ? 25 : 19;
  for (let i = 0; i < m; i++) {
    const x = (i - (m - 1) / 2) * (3.6 / m);
    const r = f.near ? 0.067 : 0.081;
    const paint =
      i === 6 || i === 11 ? oxide(0x897463) : alloy(tint(0x999a91, 0.826 + 0.174 * hash2(i, 111)));
    f.lathe(
      paint,
      [x, 0.799, 0],
      2,
      [
        [-0.61, r - 0.01],
        [-0.53, r],
        [0.53, r],
        [0.61, r - 0.01],
      ],
      n,
    );
    if (f.near && i % 5 !== 2)
      for (const t of sides) {
        f.lathe(
          iron,
          [x, 0.793, 0.682 * t],
          2,
          [
            [-0.016, 0.022],
            [0.016, 0.022],
          ],
          6,
        );
        if (i % 4 === 3)
          f.lathe(
            boot,
            [x, 0.798, 0.443 * t],
            2,
            [
              [-0.032, r + 0.005],
              [0.032, r + 0.005],
            ],
            10,
          );
      }
  }
}
function hoops(f: Construction) {
  const c = industrial(0x455451);
  for (const s of sides) {
    f.block(c, [0, 0.071, s * 0.223], [3.953, 0.117, 0.103], 0.016);
    for (let i = -2; i <= 2; i++) {
      const x = 0.762 * i;
      f.block(nickel, [x, 0.014, 0.231 * s], [0.183, 0.028, 0.244], 0.006);
      if (f.near)
        for (const t of sides)
          f.lathe(
            iron,
            [x + t * 0.066, 0.054, s * 0.231],
            1,
            [
              [0, 0.018],
              [0.082, 0.018],
            ],
            7,
          );
      const a = x + 0.084 * s;
      f.tube(
        brushed,
        [
          [a, 0.071, -0.225],
          [a, 0.621, -0.225],
          [a, 0.706, -0.204],
          [a, 0.751, -0.172],
          [a, 0.812, -0.081],
          [a, 0.821, 0],
          [a, 0.812, 0.081],
          [a, 0.758, 0.172],
          [a, 0.696, 0.206],
          [a, 0.65, 0.224],
          [a, 0.058, 0.224],
        ],
        0.026,
        f.near ? 12 : 6,
      );
      if (f.near)
        for (const t of sides)
          f.lathe(
            c,
            [a, 0.111, 0.226 * t],
            1,
            [
              [-0.069, 0.041],
              [0.091, 0.041],
            ],
            11,
          );
    }
  }
  if (f.near) {
    const points: V[] = [];
    for (let i = 0; i <= 27; i++) {
      const a = (i * PI * 2) / 27;
      points.push([0.089 + 0.139 * cos(a), 0.485 + 0.199 * sin(a), -0.176 + 0.097 * cos(a)]);
    }
    f.tube(rubber(0xbb6226), points, 0.014, 7);
    f.block(boot, [0.222, 0.464, -0.104], [0.074, 0.089, 0.061], 0.012);
  }
}
function flume(f: Construction) {
  const metal = industrial(0x4e4b3c);
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const y = 0.26 + i * 0.172,
        x0 = -2.996;
      const c: Paint = [tint(0x835d3b, 0.728 + 0.301 * hash2(i, s)), M.trunk];
      const x1 = i >= 2 && s > 0 ? 2.414 - 0.167 * (i - 2) : 2.978;
      f.block(c, [(x1 + x0) * 0.5, y, 0.391 * s], [x1 - x0, 0.169, 0.076], f.near ? 0.01 : 0);
      if (x1 < 2.961) {
        for (let t = 0; t < 5; t++) {
          const y0 = y - 0.079 + t * 0.032,
            length = 0.331 * hash2(i, 13 + t);
          f.face(c, [
            [x1, y0, 0.427],
            [x1 + length, y0 + 0.029, 0.426],
            [x1, y0 + 0.031, 0.427],
          ]);
          f.face(c, [
            [x1, y0, 0.358],
            [x1, y0 + 0.031, 0.358],
            [x1 + length, y0 + 0.029, 0.426],
          ]);
        }
      }
      const z = i * 0.207 - 0.307;
      if (s < 0) f.block(timber(0x5a422e), [0, 0.261, z], [5.98, 0.132, 0.208], 0.006);
    }
    for (const x of [-2.788, -1.011, 0.81, 2.064]) {
      f.block(timber(0x513d2e), [x, 0.462, 0.47 * s], [0.158, 0.924, 0.153], f.near ? 0.012 : 0);
      f.block(metal, [x, 0.671, 0.477 * s], [0.184, 0.069, 0.171], 0.003);
      if (s === 1) f.block(timber(0x4b3524), [x, 0.166, 0], [0.213, 0.149, 1.187], 0.009);
      if (f.near) {
        for (const h of [0.67, 0.378, 0.155]) {
          f.lathe(
            scaleRust,
            [x, h, 0.559 * s],
            2,
            [
              [-0.015, 0.026],
              [0.015, 0.026],
            ],
            6,
          );
        }
      }
    }
  }
  if (f.near) {
    f.block(timber(0x624734), [0.13, 0.369, 0], [1.035, 0.056, 0.055], 0.004);
    for (const s of sides)
      beam(f, timber(0x916347), [2.023, 0.411, -0.23 * s], [2.751, 0.653, 0.37 * s], 0.059, 0.031);
  }
}

function snow(f: Construction) {
  const band = industrial(0xb65f28),
    steel = industrial(0x827e6c);
  // The rolled blade sits in front of the highway depot's paired trucks.
  const inner: [number, number][] = [
    [0.124, 0.738],
    [0.218, 0.599],
    [0.374, 0.451],
    [0.536, 0.371],
    [0.694, 0.341],
    [0.862, 0.38],
    [0.987, 0.467],
    [1.023, 0.529],
  ];
  profile(f, steel, steel, 0, 3.795, [
    ...inner,
    ...inner
      .slice()
      .reverse()
      .map(([y, z]): [number, number] => [y, z - 0.062]),
  ]);
  f.block(boot, [0, 0.131, 0.727], [3.871, 0.183, 0.061], 0.009);
  f.block(band, [0, 0.984, 0.492], [3.874, 0.132, 0.134], 0.013);
  chevrons(f, 0, 0.991, 0.56, 3.734, 0.093, 0.157, scarlet, creamTape);
  f.block(band, [0, 0.519, 0.232], [3.756, 0.193, 0.197], 0.009);
  for (let j = 0; j <= 6; j++) {
    const x = (j - 3) * 0.583;
    profile(f, ironRed, band, x, 0.081, [
      [0.201, 0.52],
      [0.66, 0.245],
      [0.98, 0.452],
      [0.81, 0.155],
      [0.286, 0.159],
    ]);
    if (f.near) {
      f.pin(iron, x, 0.126, 0.761, 0.022);
      f.pin(nickel, x, 0.966, 0.564, 0.015);
    }
  }
  for (const s of sides) {
    const x = 1.551 * s;
    f.lathe(
      boot,
      [x, 0, 0.022],
      1,
      [
        [0, 0.167],
        [0.064, 0.144],
        [0.107, 0.055],
        [0.486, 0.056],
      ],
      f.near ? 16 : 8,
    );
    f.block(steel, [x, 0.411, 0.112], [0.152, 0.109, 0.291], 0.008);
    f.lathe(
      ironRed,
      [1.85 * s, 1.044, 0.491],
      1,
      [
        [-0.012, 0.034],
        [0.211, 0.023],
      ],
      f.near ? 10 : 5,
    );
    f.lathe(
      yellowTape,
      [1.85 * s, 1.185, 0.491],
      1,
      [
        [0, 0.027],
        [0.066, 0.029],
      ],
      f.near ? 10 : 5,
    );
    beam(f, boot, [1.082 * s, 0.539, 0.184], [0.478 * s, 0.534, -0.935], 0.152, 0.204);
    beam(f, band, [0.981 * s, 0.538, 0.142], [0.541 * s, 0.867, -0.935], 0.051, 0.062);
  }
  f.block(boot, [0, 0.519, -0.908], [1.411, 0.377, 0.114], 0.014);
  f.block(iron, [0, 0.727, -0.917], [1.341, 0.311, 0.139], 0.011);
}
function jumping(f: Construction) {
  const red = industrial(0x933931),
    chalk = industrial(0xcbb790);
  for (const s of sides) {
    f.block(chalk, [s * 1.769, 0.479, 0], [0.243, 0.958, 0.255], 0.013);
    f.block(chalk, [s * 1.769, 0.061, 0], [0.257, 0.118, 1.072], 0.014);
    for (const t of sides) {
      beam(f, chalk, [s * 1.772, 0.087, t * 0.462], [s * 1.772, 0.49, t * 0.068], 0.123, 0.078);
      f.lathe(
        nickel,
        [s * 1.769, 0.777, 0.129 * t],
        2,
        [
          [-0.018, 0.024],
          [0.018, 0.024],
        ],
        6,
      );
    }
    f.block(red, [s * 1.769, 0.958, 0], [0.267, 0.087, 0.289], 0.018);
    f.oval(brass, [s * 1.768, 1.038, 0], [0.058, 0.084, 0.058], f.near ? 14 : 7, f.near ? 9 : 4);
  }
  for (const y of [0.386, 0.797]) {
    const n = f.near ? 16 : 8;
    f.lathe(
      chalk,
      [0, y, 0],
      0,
      [
        [-1.686, 0.069],
        [1.686, 0.069],
      ],
      n,
    );
    for (let k = -2; k <= 2; k++)
      if (k !== 0 || y > 0.5)
        f.lathe(
          y > 0.5 ? red : industrial(0x355554),
          [k * 0.738, y, 0],
          0,
          [
            [-0.201, 0.07],
            [0.201, 0.07],
          ],
          n,
        );
  }
}
export const particular = [
  section('conveyor', 3.6, 0.889, 1.442, conveyor),
  section('cycle-stand', 3.976, 0.891, 0.812, hoops),
  section('flume', 5.996, 0.924, 1.194, flume),
  section('plough', 3.891, 1.277, 1.996, snow),
  section('jump', 3.858, 1.128, 1.086, jumping),
];

export function dividers(place: Placement) {
  const { p, chapter } = place;
  if (p.type !== 'barrier' || place.berth || (p.look && p.look !== 'sandbags' && p.look !== 'wire'))
    return false;
  const a = along(place);
  if (p.look === 'sandbags') {
    const n = a.len / 2,
      step = (a.len - 0.154) / n;
    for (let j = 0; j < n; j++) {
      const i = floor(3 * hash2(p.x + j * 173, p.z + j * 19));
      const mixed = mixPaint(j % 4 ? 0x978665 : 0x79765b, paintFor(p) ?? 0x9a8a64, 0.257);
      furnish(
        a,
        bundled[i],
        mixed,
        (j - (n - 1) * 0.5) * step,
        0,
        0,
        j % 2 ? PI : 0,
        (step + 0.154) * 0.5,
      );
    }
  } else if (p.look === 'wire') {
    lengthwise(a, precast[1], 4, 0x988879);
  } else if (chapter === 'ch3' && p.color === 0x9aa0b4) {
    lengthwise(a, particular[0], 3.6, 0x625951);
  } else if (chapter === 'ch4' && p.x === 66 && p.z === 78) {
    lengthwise(a, particular[1], 4, 0x808270, false);
    for (const [x, c, dir] of [
      [-2.762, 0x75422c, 1],
      [-1.238, 0x506572, 1],
      [2.762, 0x537462, -1],
    ]) {
      furnish(a, cycles[0], c, x, 0, 0, dir * PI * 0.5);
    }
  } else if (p.color === 0x9a6a44) {
    lengthwise(a, particular[2], 6, 0x735138);
  } else if (p.color === 0x9a98ac && chapter === 'ch5a') {
    // The gritter cabs face the open south of the garage.
    furnish({ ...a, yaw: 0 }, particular[3], 0x974b26);
  } else if (p.color === 0xfff3b0 && chapter === 'ch6b') {
    lengthwise(a, particular[4], 4, 0x68615a, false);
  } else if (chapter === 'ch3' && p.color === 0xf2c14e) {
    lengthwise(a, balusters[3], 4, 0xe2a634);
  } else if (chapter === 'ch3' && p.color === 0xf2fbff) {
    lengthwise(a, balusters[2], 4, 0x514f48);
    if (p.w > p.d) {
      // Return the four ends to the perpendicular rail on the next tile.
      furnish(
        { ...a, yaw: 0 },
        balusters[2],
        0x514f48,
        p.x === 114 ? -3 : 3,
        p.z === 193 ? 0.5 : -0.5,
        0,
        PI * 0.5,
        0.25,
        1,
        1,
      );
    }
  } else if (p.color === 0x2bb3c2 && chapter === 'ch6b') {
    lengthwise(a, balusters[1], 4, 0x276867);
  } else if (chapter === 'ch2' && p.x === 177 && p.z === 86) {
    lengthwise(a, balusters[0], 4, 0x586262);
  } else {
    const diversion = p.color === 0xf2c230 || p.color === 0xffd43b;
    lengthwise(a, precast[diversion ? 2 : 0], 4, 0xa49773);
  }
  return true;
}
