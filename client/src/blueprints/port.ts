import {
  ornament,
  settle,
  Construction,
  furnish,
  coated,
  glass,
  lit,
  type Placement,
} from './surfaces';

import { M, add, type Paint, type V } from '../realism/forge';
import { Supply, iron, rub, sides } from '../realism/supply';

import { imprint, inkplate } from '../realism/imprint';

const { sin, cos, round, PI, pow } = Math;

import { beam } from './cargo';
import { industrial, blackIron, ash, railYellow } from './bogie';
import { access } from './wagons';

import { chevrons } from '../realism/closures';

const body = coated(),
  lip = coated(0.821),
  worn = coated(0.642),
  sheave = industrial(0x59595a),
  dull = industrial(0x454643);
const blink: Paint = [0xff3a19, M.blinker],
  amber = lit(0xffcb79);
function pier(w: number) {
  const r = w * 0.306;
  return ornament('port-leg-' + w, w, 9.155, w, 22, (f) => {
    f.block(dull, [0, 0.149, 0], [r * 2.83, 0.298, r * 2.83], f.near ? 0.034 : 0);
    f.block(body, [0, 0.372, 0], [r * 2.773, 0.159, r * 2.773], 0.021);
    f.loft(
      lip,
      [
        [0.446, r * 1.25, r * 1.25, 0, 0, 0.165],
        [0.725, r, r, 0, 0, 0.161],
        [3.87, r, r, 0, 0, 0.161],
        [4.07, r * 1.088, r * 1.088, 0, 0, 0.161],
      ],
      f.near ? 20 : 8,
    );
    f.block(worn, [0, 4.112, 0], [r * 2.272, 0.172, r * 2.272]);
    for (let j = 0; j < 4; j++) {
      const face = new Supply(f.near);
      const P = r - 0.067;
      const at = (s: number, k: number): V => [s * P, 4.135 + 1.21 * k, P];
      for (let k = 0; k < 4; k++) {
        beam(face, lip, at(k % 2 ? 1 : -1, k), at(k % 2 ? -1 : 1, k + 1), 0.106, 0.102);
        if (k) beam(face, body, at(-1, k), at(1, k), 0.094, 0.104);
      }
      const panelWidth = r * 1.824;
      face.block(body, [0, 2.34, r], [panelWidth, 3.069, 0.041]);
      chevrons(face, 0, 1.174, r + 0.027, panelWidth, 0.632, 0.262, blackIron, body);
      face.block(body, [r * 0.951, 2.28, r * 0.981], [0.151, 3.471, 0.122], 0.013);
      face.block(body, [P, 6.607, P], [0.157, 4.91, 0.158], 0.007);
      if (f.near) {
        face.block(blackIron, [0, 2.831, r + 0.039], [0.69, 0.459, 0.021], 0.012);
        face.print(railYellow, w > 2 ? 'MC 02' : 'MC 04', 0, 2.831, r + 0.053, 0.113);
        face.block(dull, [r * 0.849, 1.986, r + 0.07], [0.064, 2.361, 0.073]);
        for (let k = 0; k < 5; k++) face.pin(ash, r * 0.849, 1.103 + k * 0.462, r + 0.107, 0.023);
        for (const s of sides) {
          face.lathe(
            iron,
            [s * r * 0.903, 0.31, r * 1.233],
            1,
            [
              [0.079, 0.062],
              [0.212, 0.066],
            ],
            6,
          );
          for (let k = 0; k < 4; k++) face.pin(iron, s * P, 4.153 + k * 1.21, P + 0.084, 0.029);
        }
      }
      f.put(face.g, [0, 0, 0], (PI * j) / 2);
    }
    if (f.near) {
      const g = new Supply(true);
      access(g, 0, 0.888, r + 0.237, 0.468, 8.037, ash);
      for (let i = 0; i < 7; i++)
        g.block(dull, [0, 1.032 + 1.291 * i, r + 0.122], [0.411, 0.067, 0.253]);
      for (let k = 0; k < 6; k++) {
        const y = 3.947 + k * 0.846;
        g.tube(
          ash,
          Array.from({ length: 13 }, (_, j): V => [
            0.323 * cos((j * PI) / 12),
            y,
            r + 0.247 + 0.372 * sin((j * PI) / 12),
          ]),
          0.015,
          6,
        );
      }
      for (const a of [-0.816, 0, 0.816]) {
        const x = 0.323 * sin(a),
          z = r + 0.247 + 0.372 * cos(a);
        g.tube(
          iron,
          [
            [x, 3.929, z],
            [x, 8.281, z],
          ],
          0.014,
          5,
        );
      }
      f.put(g.g, [0, 0, 0], PI);
      f.block(sheave, [0, 2.016, r + 0.104], [0.581, 0.818, 0.156], 0.021);
      f.block(dull, [0, 2.016, r + 0.178], [0.568, 0.781, 0.024]);
      imprint(f, inkplate.serial, [0, 1.948, r + 0.192], 0.422, 0.244);
      f.cord(
        iron,
        [
          [0.127, 1.86, r + 0.169],
          [0.116, 1.162, r + 0.154],
          [0.307, 0.965, r + 0.142],
          [0.472, 0.563, r + 0.131],
        ],
        0.022,
      );
    }
    f.block(body, [0, 9.041, 0], [2.12 * r, 0.18, 2.12 * r], 0.014);
  });
}
function bridge(w: number, d: number) {
  return ornament('port-runway-' + w, w + 1.33, 2.31, d + 1.33, 37, (f) => {
    // Hollow box girders with splice plates and a service walk around
    // the portal. The rail at the top supports the cross carriage.
    function pair(L: number, D: number, yaw: number) {
      for (const s of sides) {
        const g = new Supply(f.near);
        const z = D * 0.5;
        g.block(lip, [0, 0.591, z], [L + 0.427, 1.139, 0.551]);
        for (const y of [0.089, 1.132]) g.block(body, [0, y, z], [L + 0.667, 0.178, 0.816]);
        const n = round(L / 2.3);
        for (let j = 0; j <= n; j++) {
          const x = L * (j / n - 0.5);
          if (f.near) {
            g.block(body, [x, 0.62, z], [0.091, 0.995, 0.705]);
            g.block(dull, [x, 1.624, z + 0.43], [0.042, 0.995, 0.036]);
            g.pin(iron, x, 0.277, z + 0.358, 0.039);
            g.pin(iron, x, 0.828, z + 0.358, 0.039);
            if (j < n && j % 4 === 2) {
              g.block(outer, [x, 0.024, z + 0.01], [0.519, 0.048, 0.31]);
              g.block(lit(0xffcf93), [x, 0.008, z], [0.46, 0.016, 0.292]);
            }
          }
        }
        g.block(ash, [0, 1.246, z], [L + 0.164, 0.082, 0.087]);
        if (f.near)
          for (const y of [1.635, 2.106]) g.block(dull, [0, y, z + 0.43], [L, 0.036, 0.035]);
        f.put(g.g, [0, 0, 0], yaw + (s === 1 ? 0 : PI));
      }
    }
    pair(w, d, 0);
    pair(d - 0.833, w, PI / 2);
    if (w >= 30) {
      for (const s of sides) f.block(body, [s * 1.705, 1.546, 0], [0.563, 0.538, d + 0.74]);
    } else {
      for (const s of sides) {
        f.block(blackIron, [2.724 * s, 0.612, 0], [0.736, 1.108, d - 0.44]);
        f.block(body, [2.724 * s, 1.143, 0], [0.941, 0.155, d - 0.41]);
      }
      for (const s of sides) f.block(worn, [0, 1.212, 1.843 * s], [5.877, 0.227, 0.543]);
    }
    settle(f);
  });
}

function lamp(f: Supply, p: V) {
  f.lathe(
    blackIron,
    p,
    1,
    [
      [-0.181, 0.132],
      [-0.034, 0.132],
      [0, 0.091],
    ],
    f.near ? 16 : 7,
  );
  f.oval(blink, p, [0.11, 0.152, 0.11], f.near ? 14 : 7, 5);
}
function wheel(f: Supply, p: V, r: number) {
  f.lathe(
    dull,
    p,
    0,
    [
      [-0.103, r],
      [-0.091, r],
      [-0.065, r * 0.847],
      [0.065, r * 0.847],
      [0.091, r],
      [0.103, r],
    ],
    f.near ? 24 : 9,
  );
  f.lathe(
    body,
    p,
    0,
    [
      [-0.133, r * 0.551],
      [0.134, r * 0.551],
    ],
    f.near ? 16 : 6,
  );
}
function spreader(f: Supply, p: V, w: number, d: number) {
  const [X, Y, Z] = p;
  f.block(body, p, [w, 0.228, d], 0.014);
  for (const s of sides) {
    const x = X + (w * 0.5 - 0.125) * s;
    f.block(worn, [x, Y - 0.061, Z], [0.329, 0.253, d + 0.12]);
    for (const t of sides) {
      const z = Z + t * (d * 0.5 - 0.072);
      f.block(blackIron, [x, Y - 0.188, z], [0.189, 0.117, 0.191]);
      f.block(lip, [x, Y + 0.228, z], [0.217, 0.28, 0.218]);
      beam(f, rub, [x, Y + 0.342, z], [X + t * 0.436, Y + 3.011, Z + d * 0.31 * t], 0.034, 0.036);
    }
    if (f.near)
      chevrons(f, 0, Y, Z + s * (d * 0.5 + 0.012), w - 0.84, 0.179, 0.239, blackIron, body, s);
  }
}
const carriage = ornament('port-carriage', 4.312, 5.411, 5.98, 28, (f) => {
  spreader(f, [0, 0.247, 0], 2.22, 5.661);
  f.block(worn, [0, 4.072, 0], [3.677, 0.681, 2.525], 0.036);
  f.block(outer, [0, 4.443, 0], [3.842, 0.169, 2.618]);
  f.block(blackIron, [0, 3.687, 0], [2.766, 0.27, 1.512]);
  for (const s of sides) {
    const z = s * 1.022;
    f.block(sheave, [0, 3.486, z], [2.843, 0.597, 0.562]);
    for (const t of sides) wheel(f, [t * 1.414, 3.467, z], 0.349);
    f.lathe(
      blackIron,
      [0, 3.401, z],
      0,
      [
        [-1.06, 0.27],
        [1.06, 0.27],
      ],
      f.near ? 18 : 8,
    );
    f.block(body, [0, 4.102, s * 1.254], [1.616, 0.642, 0.136]);
    f.print(outer, '07', 0, 4.097, s * 1.326, 0.364, false, s);
  }
  for (const s of sides)
    f.block(industrial(0x585956), [s * 1.105, 4.711, 0], [0.628, 0.52, 2.178], 0.014);
  for (const s of sides)
    for (const t of sides)
      f.block(body, [s * 1.701, 4.796, t * 0.938], [0.274, 1.062, 0.461], 0.022);
  lamp(f, [0, 4.67, 0]);
});

const outer = industrial(0x282c2b);
const pitchY = 0.611,
  blade = 16;
const tip: V = [0, blade * sin(pitchY) + 1.518, 1.89 + blade * cos(pitchY)];
function lattice(f: Construction) {
  // The jib narrows in two planes. Each bay shares its corner shoes
  // with the next, and has one stay on each of its four faces.
  const boom = new Supply(f.near);
  const point = (s: number, t: number, z: number): V => [
    s * (0.986 - 0.033 * z),
    t * (0.678 - 0.022 * z),
    z,
  ];
  for (const s of sides) {
    for (const t of sides) {
      beam(boom, body, point(s, t, 0), point(s, t, blade), 0.133, 0.136, 0.013);
      for (let i = 0; i < 8; i++) {
        const z = 2 * i;
        const a = i % 2 === 0 ? -1 : 1;
        if (t === 1) beam(boom, lip, point(s, a, z), point(s, -a, z + 2), 0.096, 0.09);
        if (s === 1) beam(boom, body, point(a, t, z), point(-a, t, z + 2), 0.076, 0.092);
        if (i % 2 === 0 || f.near) {
          if (s === 1) beam(boom, worn, point(s, t, z), point(-s, t, z), 0.076, 0.108);
          if (t === 1) beam(boom, worn, point(s, t, z), point(s, -t, z), 0.073, 0.084);
          if (f.near) {
            const pt = point(s, t, z);
            boom.block(worn, pt, [0.162, 0.164, 0.231], 0.008);
            boom.pin(iron, ...add(pt, [s * 0.086, 0, 0]), 0.037, 0);
          }
        }
      }
    }
  }
  boom.block(lip, [0, 0, blade], [1.398, 0.642, 0.774], 0.031);
  for (const s of sides) {
    wheel(boom, [s * 0.553, -0.081, 16.29], 0.398);
    boom.tube(outer, [point(s, 1, 0.028), point(s, 1, blade)], 0.031, 6);
  }
  f.put(boom.g, [0, 1.518, 1.89], 0, -pitchY);
  lamp(f, add(tip, [0, 0.564, 0]));
}

const boomHouse = ornament('port-jib', 7.44, 12.702, 31.54, 36, (f) => {
  const n = f.near ? 32 : 11;
  // Cast turntable, motor room, counterweights and a glazed cab to
  // the side of the boom so that the operator can see straight down.
  f.block(worn, [0, 0.161, 0], [6.174, 0.322, 4.413], 0.036);
  f.lathe(
    outer,
    [0, 0, 0],
    1,
    [
      [0.28, 2.094],
      [0.446, 2.083],
      [0.526, 1.81],
      [0.729, 1.81],
      [0.749, 2.033],
    ],
    n,
  );
  f.block(lip, [0, 0.868, -0.269], [6.358, 0.397, 4.866], 0.022);
  f.block(body, [-0.616, 2.453, -0.614], [4.423, 2.937, 3.714], 0.069);
  f.block(dull, [-0.616, 3.992, -0.614], [4.631, 0.186, 3.904], 0.037);
  for (let j = 0; j < 3; j++)
    f.block(sheave, [0, 1.426 + j * 0.452, -2.968], [5.27, 0.428, 0.921], 0.029);
  f.block(lip, [2.24, 2.471, 0.921], [1.972, 2.845, 3.347], 0.035);
  f.block(dull, [2.24, 3.956, 0.921], [2.202, 0.154, 3.661], 0.041);
  f.block(outer, [2.24, 2.813, 2.586], [1.905, 1.737, 0.099], 0.022);
  for (const s of sides) {
    f.block(
      s > 0 ? amber : glass(0x425459),
      [2.24 + s * 0.443, 2.847, 2.641],
      [0.812, 1.547, 0.035],
      0.017,
    );
    f.block(outer, [3.238, 2.821, 0.916 + s * 0.824], [0.05, 1.767, 1.466]);
    f.block(glass(0x32434c), [3.274, 2.861, 0.916 + s * 0.824], [0.035, 1.601, 1.389]);
    f.block(outer, [s * 1.086, 1.457, 1.812], [0.293, 1.254, 0.559], 0.034);
    f.lathe(
      iron,
      [s * 1.086, 1.511, 1.871],
      0,
      [
        [-0.244, 0.217],
        [0.244, 0.217],
      ],
      n,
    );
    // Cables share the nose pulleys and a paired A-frame on the house.
    const apex: V = [s * 0.671, 6.119, 0.279];
    for (const z of [-2.666, 1.093]) beam(f, lip, [s * 1.29, 1.068, z], apex, 0.221, 0.224);
    beam(f, blackIron, apex, [s * 0.631, tip[1] + 0.251, tip[2] - 0.248], 0.044, 0.045);
    beam(f, blackIron, apex, [s * 0.63, 8.746, 11.353], 0.032, 0.032);
    wheel(f, apex, 0.422);
    f.tube(
      iron,
      [add(tip, [s * 0.624, 0.084, 0.358]), add(tip, [s * 0.351, -6.38, 0.317])],
      0.043,
      f.near ? 8 : 4,
    );
    wheel(f, add(tip, [s * 0.283, -6.378, 0.309]), 0.268);
  }
  beam(f, lip, [-0.729, 6.121, 0.237], [0.729, 6.121, 0.237], 0.183, 0.202);
  lattice(f);
  const p = add(tip, [0, -6.513, 0.311]);
  f.block(body, p, [0.844, 0.432, 0.373], 0.076);
  f.lathe(
    blackIron,
    p,
    1,
    [
      [-0.53, 0.108],
      [-0.373, 0.176],
      [-0.133, 0.142],
    ],
    n,
  );
  f.tube(
    dull,
    Array.from({ length: f.near ? 23 : 10 }, (_, j): V => {
      const a = (j / (f.near ? 22 : 9)) * 4.569;
      return add(p, [-0.244 * sin(a), -0.707 + 0.251 * cos(a), 0]);
    }),
    Array.from(
      { length: f.near ? 23 : 10 },
      (_, j) => 0.099 - 0.078 * pow(j / (f.near ? 22 : 9), 7),
    ),
    f.near ? 11 : 6,
  );
  if (f.near) {
    for (const s of sides)
      chevrons(f, p[0], p[1], p[2] + s * 0.19, 0.696, 0.222, 0.208, outer, body, s);
    const vent = new Construction(true, {});
    vent.block(dull, [0, 0, 0], [2.338, 1.726, 0.09], 0.015);
    vent.vents(0, 0, 0.054, 2.073, 1.54, 11, ash);
    f.put(vent.g, [-2.852, 2.463, -0.676], -PI / 2);
    f.block(blackIron, [0.136, 2.778, -2.486], [2.818, 0.927, 0.069], 0.027);
    f.print(railYellow, 'MB PORT', 0.136, 2.772, -2.523, 0.337, false, -1);
    for (const side of sides) {
      f.block(outer, [2.239 + side * 0.381, 1.366, 2.599], [0.703, 0.262, 0.145], 0.026);
      f.block(lit(0xd59e69), [2.239 + side * 0.381, 1.353, 2.681], [0.624, 0.184, 0.042], 0.016);
    }
    for (let i = 0; i < 19; i++) {
      const a = (i * PI * 2) / 19;
      f.lathe(
        ash,
        [1.923 * cos(a), 0.391, 1.923 * sin(a)],
        1,
        [
          [0, 0.061],
          [0.111, 0.058],
        ],
        6,
      );
    }
    f.cord(
      outer,
      [
        [-2.836, 1.304, -1.799],
        [-2.937, 1.427, -0.42],
        [-3.077, 2.446, 1.062],
        [-2.319, 4.024, 0.377],
      ],
      0.034,
    );
  }
});
const piers = [pier(2), pier(4)];
const tracks = [bridge(12, 10), bridge(28, 14), bridge(32, 16)];
export const equipment = [...piers, ...tracks, boomHouse, carriage];
export function dockCranes(a: Placement) {
  if (a.p.type !== 'pillar' || a.p.look !== 'crane') return false;
  const paint = 0xd18a31;
  a.yaw = 0;
  furnish(a, piers[a.wid > 2 ? 1 : 0], paint);
  if (!a.portal) return true;
  const { w, d, bearing } = a.portal;
  const x = w / 2,
    z = d / 2;
  const hoist = w >= 30;
  const i = hoist ? 2 : w >= 24 ? 1 : 0;
  const sx = w / [12, 28, 32][i],
    sz = d / [10, 14, 16][i];
  furnish(a, tracks[i], paint, x, z, 8.864, 0, sx, 1, sz);
  if (hoist) {
    furnish(a, carriage, paint, x, z, 5.175);
    a.fixtures = [[[x, 9.845, z], 2.19, 0xff341e]];
  } else {
    const base = 10.161;
    furnish(a, boomHouse, paint, x, z, base, bearing);
    a.fixtures = [
      [
        [x + sin(bearing) * tip[2], base + tip[1] + 0.564, z + cos(bearing) * tip[2]],
        2.19,
        0xff341e,
      ],
    ];
  }
  return true;
}
