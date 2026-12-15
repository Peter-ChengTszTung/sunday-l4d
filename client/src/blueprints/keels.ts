import { ornament, Construction, furnish, glass, lit, timber, type Placement } from './surfaces';
import { nickel, brushed } from './joinery';
import { mixPaint, spow, add, sub, mix, type Point, type Paint, type V } from '../realism/forge';
import { Supply, iron, rub, sides } from '../realism/supply';

import { weave } from '../realism/garments';

const { sin, cos, hypot, round, min, PI, ceil } = Math;

import { beam, crate } from './cargo';
import { rim } from './reservoirs';
import { industrial, blackIron, ash, scaleRust, seagoing } from './bogie';
import { letter } from '../realism/lettering';
import { corrugation } from './shipping';

const amber = industrial(0xc58626),
  bracket = industrial(0x515358),
  rimSteel = industrial(0x424441),
  outer = industrial(0x252c31),
  cream = industrial(0xd4cec0),
  reed = industrial(0x597575),
  warm = industrial(0xa66036),
  safety = industrial(0xd15821);
const rope = weave(0x8a794e),
  rope2 = weave(0x766647);
import { WATER_Y, waterLevelOf } from '../water-level';
// All six hulls share a waterline at rest, below the painted boot stripe.
export const boatDraft = 0.407;
const draft = boatDraft - WATER_Y,
  deck = 1.798;
type Job = 'trawler' | 'ferry' | 'barge';
const rx = (w: number) => w * 0.5 - 0.291;

function buildHull(f: Construction, w: number, L: number, type: Job) {
  const r = rx(w),
    b = L * 0.5 - 0.211,
    bulk = type === 'barge',
    nm = f.near ? 72 : 32;
  const curve = (a: number, y: number, d: number): V => {
    const h = min(y / deck, 1),
      v = spow(cos(a), bulk ? 0.217 : 0.501),
      x = spow(sin(a), bulk ? 0.288 : 0.461);
    const bow = v < 0 && !bulk ? 1 - 0.79 * (-v) ** 8 : 1;
    const rake = (1 - h) * (0.16 + 0.153 * (1 - h));
    return [(r + d - rake) * x * bow, y, (b + d - rake * (v < 0 ? 3.131 : 1.431)) * v];
  };
  const rows = f.near ? [0, 0.381, 0.544, 0.693, 1.014, 1.503, deck] : [0, 0.681, deck];
  for (let j = 1; j < rows.length; j++) {
    f.surface(
      rows[j] < 0.69 ? industrial(0x642c25) : seagoing(0.997),
      nm,
      1,
      (u, v) => curve(u * 2 * PI, rows[j - 1 + v], 0),
      { loop: true },
    );
  }
  const top = Array.from({ length: nm }, (_, i) => curve((i * 2 * PI) / nm, deck, 0));
  for (let i = 0; i < nm; i++)
    f.face(
      industrial(bulk ? 0x644d40 : 0x716359),
      [[0, deck, 0], top[i], top[(i + 1) % nm]],
      [0, 1, 0],
    );
  const band = (h: number, H: number, d: number, c: Paint) => {
    const path = [
      [h, 0],
      [h + 0.013, d],
      [h + H - 0.013, d],
      [h + H, 0],
    ];
    f.surface(c, nm, 3, (u, v, i, j) => curve(u * PI * 2, path[j][0], path[j][1]), { loop: true });
  };
  band(deck - 0.164, 0.168, 0.059, blackIron);
  if (f.near) {
    band(0.639, 0.096, 0.017, scaleRust);
    band(1.551, 0.064, 0.022, cream);
  }
  if (bulk) {
    f.surface(seagoing(0.695), nm, 1, (u, v) => curve(u * 2 * PI, deck + 0.192 * v, 0), {
      loop: true,
    });
    band(deck + 0.164, 0.064, 0.035, outer);
  }
  const n = round(L / 3.14);
  for (const s of sides) {
    // Rubber fenders held clear of the water by pairs of short hawsers.
    for (let i = 0; i < n; i++) {
      const z = L * (-0.29 + (i * 0.594) / (n - 1)),
        x = s * (r + 0.089);
      rim(f, rub, [x, 1.221, z], 0.248, 0.183, 0.131, f.near ? 18 : 6, 0);
      if (f.near) {
        rim(f, blackIron, [x + s * 0.081, 1.221, z], 0.307, 0.016, 0.016, 18, 0);
        for (const k of sides)
          f.tube(
            rope,
            [
              [x, 1.385, z + k * 0.182],
              [x, 1.761, z + k * 0.129],
              [x - s * 0.281, deck + 0.031, z + k * 0.056],
            ],
            0.025,
            6,
          );
      }
    }
    for (const t of sides) {
      const z = t * b * (t > 0 ? 0.866 : bulk ? 0.89 : 0.746),
        x = s * (r - 0.479);
      f.block(rimSteel, [x, deck + 0.058, z], [0.261, 0.139, 0.572], f.near ? 0.027 : 0);
      for (const dz of [-0.159, 0.159]) {
        f.lathe(
          blackIron,
          [x, deck, z + dz],
          1,
          [
            [0.061, 0.076],
            [0.304, 0.086],
            [0.315, 0.113],
            [0.363, 0.112],
          ],
          f.near ? 12 : 5,
        );
      }
    }
  }
}
function rail(f: Supply, p: Point, q: Point, h: number, c: Paint, spacing = 1.435) {
  const n = ceil(hypot(...sub(q, p)) / spacing);
  for (let i = 0; i <= n; i++) {
    const a = mix(p, q, i / n);
    if (f.near)
      f.lathe(
        outer,
        a,
        1,
        [
          [0, 0.065],
          [0.125, 0.061],
        ],
        6,
      );
    beam(f, c, a, add(a, [0, h, 0]), 0.032, 0.032, 0);
  }
  for (const k of f.near ? [0.484, 1] : [1])
    beam(f, c, add(p, [0, k * h, 0]), add(q, [0, k * h, 0]), 0.034, 0.037, 0);
}
function ring(f: Supply, x: number, y: number, z: number, s: number) {
  rim(f, safety, [x, y, z], 0.324, 0.116, 0.088, f.near ? 29 : 9, 0);
  if (f.near) {
    for (let j = 0; j < 4; j++) {
      const a = j * PI * 0.5;
      const ar = new Supply(true);
      ar.block(cream, [0, 0.258, 0], [0.095, 0.129, 0.094], 0.014);
      f.put(ar.g, [x, y, z], 0, a + 0.47);
    }
    rim(f, rope, [x, y, z], 0.372, 0.016, 0.024, 32, 0);
  }
}

function windows(
  f: Supply,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  n: number,
  warmLight: boolean,
  angle: number = 0,
) {
  const g = new Supply(f.near);
  g.block(outer, [0, 0, 0], [w, h, 0.056], f.near ? 0.021 : 0);
  for (let j = 0; j < n; j++) {
    const X = ((j + 0.5 - n / 2) * w) / n;
    const light = warmLight && (j + n) % 3 !== 1;
    const paint = light ? lit(j % 3 === 1 ? 0xd6a06c : 0xab763a) : glass(0x324147);
    g.block(paint, [X, 0, 0.029], [w / n - 0.077, h - 0.078, 0.024], f.near ? 0.011 : 0);
    if (f.near) {
      if (light) g.block(iron, [X, -0.057, 0.049], [w / n - 0.038, 0.023, 0.024]);
      if (j) g.block(cream, [X - (w / n) * 0.5, 0, 0.043], [0.041, h + 0.033, 0.036]);
      if (n > 4 && light) {
        // Interrupted light behind the lower rail and venetian blinds.
        const t = (j * 19) % 5;
        for (let k = 0; k <= t; k++)
          g.block(
            industrial(0x635744),
            [X, h * 0.418 - k * 0.037, 0.049],
            [w / n - 0.055, 0.023, 0.023],
          );
        for (const s of sides)
          g.block(
            outer,
            [X + ((s * w) / n) * 0.247, -0.36 + 0.017 * t, 0.052],
            [0.376, 0.147 + t * 0.029, 0.046],
            0.021,
          );
      }
      if (n <= 4 && j % 2 === 0)
        beam(
          g,
          blackIron,
          [X - (w / n) * 0.25, -h * 0.5, 0.048],
          [X + 0.112, h * 0.198, 0.054],
          0.019,
          0.017,
        );
    }
  }
  if (f.near) g.block(blackIron, [0, -h * 0.55, 0.024], [w + 0.025, 0.056, 0.116], 0.011);
  f.put(g.g, [x, y, z], angle);
}
function wheelhouse(f: Construction, w: number, z: number, d: number, type: Job, id: number) {
  const sedan = type === 'ferry',
    high = type === 'barge',
    r = w * 0.5,
    h = sedan ? 2.236 : 1.857;
  const y = deck + h;
  f.block(cream, [0, deck + h * 0.5, z], [w, h, d], f.near ? 0.084 : 0);
  f.block(
    high ? warm : seagoing(0.709),
    [0, deck + 0.179, z],
    [w + 0.024, 0.366, d + 0.024],
    0.019,
  );
  f.block(outer, [0, y - 0.041, z], [w + 0.092, 0.084, d + 0.097]);
  f.block(cream, [0, y + 0.018, z], [w + 0.227, 0.132, d + 0.28], f.near ? 0.044 : 0);
  for (const s of sides) {
    windows(
      f,
      w - 0.127,
      sedan ? 0.921 : 0.65,
      0,
      y - 0.523,
      z + (s * d) / 2,
      high ? 4 : 3,
      sedan || s === -1,
      s < 0 ? PI : 0,
    );
    windows(
      f,
      d - 0.149,
      sedan ? 0.849 : 0.592,
      s * r,
      y - 0.575,
      z,
      sedan ? 11 : 3,
      !high || s > 0,
      (s * PI) / 2,
    );
    const zw = z + d * 0.5 - 0.613;
    ring(f, s * (r + 0.071), y - 1.298, zw, s);
    if (f.near) {
      const X = s * (r + 0.019);
      for (const Z of sedan ? [z - d * 0.5 + 0.586, z + 4.311] : [z - d * 0.189]) {
        f.block(rimSteel, [X, deck + 0.835, Z], [0.021, 1.62, 0.743], 0.008);
        f.block(
          sedan ? reed : cream,
          [X + s * 0.018, deck + 0.837, Z],
          [0.022, 1.54, 0.654],
          0.008,
        );
        const Y = deck + 1.112;
        f.block(outer, [X + s * 0.04, Y, Z], [0.021, 0.629, 0.431], 0.008);
        f.block(glass(0x404e51), [X + s * 0.051, Y, Z], [0.021, 0.589, 0.377], 0.008);
        f.block(nickel, [X + s * 0.072, deck + 0.768, Z + 0.21], [0.037, 0.034, 0.157], 0.011);
      }
      f.block(outer, [s * r * 0.987, y + 0.124, z - d * 0.414], [0.188, 0.193, 0.302], 0.024);
      f.oval(
        lit(s === 1 ? 0x65bca6 : 0xe53221),
        [s * r, y + 0.206, z - d * 0.414],
        [0.085, 0.119, 0.111],
        9,
        5,
      );
      // Name cut through weathered paint on the cabin side.
      letter(
        f,
        outer,
        sedan ? 'NIGHT FERRY' : high ? 'MC-' + id : '03-' + id,
        [X, y - 1.027, z - (sedan ? 1.48 : 0.027)],
        [0, 0, -s],
        [0, 1, 0],
        sedan ? 0.231 : 0.124,
        0.14,
      );
    }
  }
  if (sedan) {
    for (const a of [-1, 0, 1]) {
      f.block(rimSteel, [0, y + 0.117, z + a * 3.047], [1.281, 0.148, 2.184], 0.052);
      for (let j = 0; j < 2; j++)
        f.block(reed, [0, y + 0.192, z + a * 3.047 + j - 0.5], [1.196, 0.052, 0.911], 0.019);
    }
    return;
  }
  // Exhaust stack, radar and running light.
  const Z = z + d * 0.5 + 0.346;
  f.lathe(
    outer,
    [r * 0.64, deck, Z],
    1,
    [
      [0, 0.228],
      [2.189, 0.208],
      [2.317, 0.195],
      [2.446, 0.19],
    ],
    f.near ? 19 : 8,
  );
  if (f.near)
    for (const h of [1.737, 2.071])
      f.lathe(
        warm,
        [r * 0.64, deck + h, Z],
        1,
        [
          [0, 0.218],
          [0.166, 0.218],
        ],
        16,
      );
  const anchor: V = [0, y, z - 0.06];
  f.lathe(
    iron,
    anchor,
    1,
    [
      [0, 0.087],
      [0.344, 0.078],
      [0.431, 0.053],
      [1.661, 0.036],
    ],
    f.near ? 14 : 6,
  );
  f.block(cream, add(anchor, [0, 0.751, 0]), [1.442, 0.094, 0.096]);
  f.oval(lit(0xffe8b7), add(anchor, [0, 1.694, 0]), [0.076, 0.083, 0.072], f.near ? 11 : 6, 4);
  f.block(outer, add(anchor, [0, 0.331, -0.214]), [1.005, 0.142, 0.228], 0.043);
  if (f.near) {
    for (const s of sides) {
      f.tube(
        rub,
        [
          add(anchor, [s * 0.803, 0.087, 0]),
          add(anchor, [s * 0.568, 0.373, 0]),
          add(anchor, [0, 1.316, 0]),
        ],
        0.012,
        5,
      );
      f.tube(
        ash,
        [add(anchor, [s * 0.676, 0.757, 0]), add(anchor, [s * 0.688, 1.392, 0])],
        0.014,
        6,
      );
    }
    f.lathe(
      blackIron,
      [r * 0.64, deck + 2.449, Z],
      1,
      [
        [0, 0.159],
        [0.003, 0.159],
      ],
      18,
    );
  }
}
function hatches(f: Construction, L: number, w: number, bow: number, until: number) {
  const n = L > 22 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const h = i === 1 ? 0.874 : 1.136;
    const d = (until - bow) / n - 0.106,
      z = bow + ((i + 0.5) * (until - bow)) / n;
    const c = [industrial(0x6b3730), industrial(0x3c5559), industrial(0x84683b)][(i + L) % 3];
    f.block(outer, [0, deck + 0.083, z], [w + 0.128, 0.184, d + 0.054], 0.014);
    f.block(c, [0, deck + 0.184 + h * 0.5, z], [w, h, d], f.near ? 0.035 : 0);
    f.block(rimSteel, [0, deck + 0.191 + h, z], [w + 0.07, 0.138, d + 0.018], f.near ? 0.019 : 0);
    if (f.near) {
      for (const side of sides) {
        const skin = new Supply(true);
        corrugation(skin, d - 0.077, h - 0.024, 0.026, 0, c, false, 0.326, 0.044);
        f.put(skin.g, [side * w * 0.5, deck + 0.173 + h * 0.5, z], (side * PI) / 2);
      }
      for (let j = -4; j <= 4; j++)
        f.block(brushed, [0, deck + 0.26 + h, z + j * d * 0.106], [w + 0.021, 0.036, 0.054]);
      for (const s of sides)
        for (const t of sides) {
          f.block(
            blackIron,
            [s * w * 0.496, deck + 0.17 + h * 0.5, z + t * d * 0.497],
            [0.105, h + 0.184, 0.134],
          );
          f.block(ash, [s * w * 0.496, deck + 0.244 + h, z + t * d * 0.497], [0.185, 0.076, 0.164]);
        }
    }
  }
}

function netHauler(f: Construction, z: number, rig: boolean) {
  const y = deck + 0.741;
  // The ropes on the reel use a coarser winding in the distance.
  f.lathe(
    rope,
    [0, y, z],
    0,
    [
      [-0.826, 0.32],
      [0.811, 0.324],
    ],
    f.near ? 22 : 8,
  );
  if (f.near) f.coil([-0.8, y, z], [0.8, y, z], 0.317, 16, rope2, 0.034);
  for (const s of sides) {
    f.lathe(
      bracket,
      [s * 0.819, y, z],
      0,
      [
        [-0.047, 0.431],
        [0.047, 0.431],
      ],
      f.near ? 16 : 7,
    );
    beam(f, outer, [s * 0.91, deck, z - 0.404], [s * 0.89, y + 0.071, z], 0.137, 0.132);
    beam(f, outer, [s * 0.91, deck, z + 0.404], [s * 0.89, y + 0.071, z], 0.137, 0.132);
    if (rig) {
      beam(f, cream, [s * 1.265, deck, z + 0.123], [s * 1.503, y + 1.816, z - 0.418], 0.098, 0.107);
      beam(f, ash, [s * 1.211, deck, z + 0.744], [s * 1.416, y + 1.221, z - 0.272], 0.069, 0.077);
    }
    if (f.near) {
      f.lathe(
        outer,
        [s * 0.889, y, z],
        0,
        [
          [-0.091, 0.136],
          [0.092, 0.136],
        ],
        12,
      );
      if (rig)
        f.cord(
          rope,
          [
            [s * 0.547, y + 0.212, z],
            [s * 0.801, y + 0.551, z - 0.174],
            [s * 1.249, y + 1.679, z - 0.411],
          ],
          0.036,
        );
    }
  }
  if (rig)
    beam(f, cream, [-1.536, y + 1.816, z - 0.418], [1.536, y + 1.816, z - 0.418], 0.094, 0.136);
}
export function boat(type: Job, L: number) {
  const trawl = type === 'trawler',
    bulk = type === 'barge';
  const w = bulk ? 6 : 4,
    B = rx(w),
    A = L / 2;
  return ornament(type + '-' + L, w, 5.38, L, 29, (f) => {
    buildHull(f, w, L, type);
    const z = type === 'ferry' ? 0.706 : A - (bulk ? 4.106 : 3.388);
    wheelhouse(
      f,
      bulk ? 3.481 : trawl ? 2.328 : 2.583,
      z,
      bulk ? 3.197 : trawl ? 2.361 : 13.06,
      type,
      L + 1,
    );
    const aft = A * (bulk ? 0.893 : 0.871),
      fore = -A * (bulk ? 0.854 : 0.632);
    for (const s of sides) {
      const x = (B - 0.158) * s;
      rail(f, [x, deck, fore], [x, deck, aft], bulk ? 0.709 : 0.751, bulk ? rimSteel : cream);
      if (!bulk) rail(f, [x, deck, fore], [s * 0.134, deck, -A + 0.479], 0.752, cream);
    }
    if (bulk) hatches(f, L, 3.984, fore + 0.421, z - 2.016);
    if (trawl) {
      const X = -A + 3.411;
      netHauler(f, X, L > 12);
      for (const j of sides) {
        const p: V = [0.599 * j, deck, X + 1.226];
        if (f.near) crate(f, p, 0.041 * j, 0.934, 0.971, 0.671);
        else f.block(timber(0x88755e), add(p, [0, 0.336, 0]), [0.934, 0.671, 0.973]);
      }
      if (f.near) {
        for (let j = 0; j < 6; j++) {
          f.oval(
            j % 2 === 0 ? safety : amber,
            [1.402, deck + 0.145, X + 0.701 + j * 0.273],
            [0.12, 0.134, 0.13],
            12,
            6,
          );
        }
        if (L > 12) {
          const h = add([0, deck, X], [0, 0, 2.83]);
          crate(f, h, -0.042, 1.787, 1.013, 0.611);
          f.coil(add(h, [0, 0.638, 0]), add(h, [0, 0.824, 0]), 0.396, 4, rope, 0.031);
        }
      }
    }
    if (f.near) {
      for (const s of sides) {
        const side = s * (B + 0.013);
        const code = (bulk ? 'HB' : trawl ? 'MB' : 'FB') + ' ' + (133 + L * 3);
        const n = round(L / 3.14),
          offset = L * (0.007 + ((n % 2) * 0.297) / (n - 1));
        letter(f, cream, code, [side, 1.277, offset], [0, 0, -s], [0, 1, 0], 0.196);
        for (let j = 0; j < 7; j++)
          f.block(
            cream,
            [side, 0.537 + j * 0.085, offset + 0.071],
            [0.018, 0.021, j % 2 ? 0.11 : 0.187],
          );
      }
      if (trawl) {
        f.tube(
          blackIron,
          [
            [0, deck, -A + 1.1],
            [0, deck + 1.623, -A + 0.513],
          ],
          0.025,
          6,
        );
        for (const s of sides)
          f.tube(
            rope,
            [
              [0, deck + 1.528, -A + 0.575],
              [s * 1.11, deck + 0.747, fore],
            ],
            0.013,
            6,
          );
      }
    }
  });
}
export const shippingLane = [
  boat('barge', 20),
  boat('barge', 24),
  boat('ferry', 20),
  boat('trawler', 12),
  boat('trawler', 14),
  boat('trawler', 16),
];
export function moor(a: Placement) {
  if (a.p.type !== 'barge') return false;
  const { wid, len, p } = a;
  const i = wid > 4 ? (len > 20 ? 1 : 0) : len > 16 ? 2 : len > 14 ? 5 : len > 12 ? 4 : 3;
  a.yaw = p.rot ?? (p.w > p.d ? PI / 2 : 0);
  const paint = p.color ?? 0x4d4d4d;
  furnish(
    a,
    shippingLane[i],
    i === 2 ? 0x284150 : mixPaint(paint, 0x534d47, 0.263),
    0,
    0,
    waterLevelOf(a.chapter) - boatDraft,
  );
  return true;
}
