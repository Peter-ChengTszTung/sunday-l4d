// Cherry Street rolling stock and the electric freight shuttle. Static
// shells, window lights and lamps are built against the same stations.
import { M, type V, type Paint } from '../realism/forge';
import { Supply, sides, graphite, brass, iron, rub } from '../realism/supply';
import { letter } from '../realism/lettering';
import { type Placement, furnish, ornament, glass, timber, alloy } from './surfaces';
import { railBase, rollingFrame, ash, industrial, railYellow, blackIron } from './bogie';
import { type Prop } from '../../../shared/level';
const { sin, cos, PI } = Math;
const marl = industrial(0xddd1b2),
  cherry = industrial(0x852e2d),
  gold = industrial(0xd8ac62),
  slate = industrial(0x2f3433),
  blue = industrial(0x156569),
  teal = industrial(0x3b8b89),
  ivory = industrial(0xd8ded2),
  steel = alloy(0x939792);
const pane = glass(0x26373b),
  wood = timber(0x83553a);
export const shuttle = (p: Prop) => p.look === 'monorail';
export const yawOf = (p: Prop) => p.rot ?? (p.w > p.d ? PI / 2 : 0);
type Slice = readonly [
  y: number,
  halfWidth: number,
  halfLength: number,
  roundX: number,
  roundZ: number,
];
/** Four quarter-ellipses connected by true straight reaches. Unlike a
 * superellipse this gives an exact seat for flush doors and glazing. */
function shell(f: Supply, c: Paint, rows: Slice[], caps = false, center = 0) {
  const n = f.near ? 6 : 2;
  const sample = (i: number, j: number): V => {
    const [y, x, z, rx, rz] = rows[j];
    const q = Math.floor(i / (n + 1)),
      a = ((q + (i % (n + 1)) / n) * PI) / 2;
    return [
      (q < 2 ? 1 : -1) * (x - rx) + sin(a) * rx,
      y,
      center + (q === 0 || q === 3 ? 1 : -1) * (z - rz) + cos(a) * rz,
    ];
  };
  const seg = (n + 1) * 4;
  f.surface(c, seg, rows.length - 1, (_u, _v, i, j) => sample(i, j), { loop: true });
  if (caps)
    for (const s of sides)
      f.face(
        c,
        Array.from({ length: seg }, (_, i) => sample(i, s < 0 ? 0 : rows.length - 1)),
        [0, s, 0],
      );
}

// Side doors sit in paired pockets around the front and rear vestibules.
// Each window has an aperture, a seal, and a narrow opening light.
function siding(f: Supply, mono: boolean, s: number) {
  const x = mono ? 1.39 : 1.314,
    trim = mono ? ivory : marl,
    body = mono ? blue : cherry;
  const panel = (
    c: Paint,
    z: number,
    y: number,
    d: number,
    h: number,
    out: number,
    b = 0.02,
    r = 0.01,
  ) => f.block(c, [s * (x + out), y, z], [b, h, d], f.near ? r : 0);
  const face = (word: string, c: Paint, z: number, y: number, h: number, out: number) => {
    if (f.near) letter(f, c, word, [s * (x + out), y, z], [0, 0, -s], [0, 1, 0], h);
  };
  const window = (z: number, d: number, door: boolean) => {
    const y = 1.863,
      h = door ? 0.682 : 0.749;
    const edge = door ? 0.042 : 0.01;
    panel(mono ? rub : wood, z, y, d, h, edge, 0.041, 0.018);
    if (f.near) panel(graphite, z, y, d - 0.057, h - 0.041, edge + 0.023, 0.021, 0.009);
    panel(
      [mono ? 0x293637 : 0x342f2b, mono ? M.shuttle : M.tram],
      z,
      y,
      d - 0.091,
      h - 0.087,
      edge + 0.031,
      0.02,
    );
    if (f.near && !door) {
      if (!mono) {
        panel(brass, z, 2.066, d - 0.048, 0.028, edge + 0.05);
        panel(wood, z, 1.472, d + 0.025, 0.044, edge + 0.032, 0.068, 0.012);
      }
      panel(iron, z + s * 0.145 * d, 2.16, 0.135, 0.021, edge + 0.048);
      panel(mono ? blue : cherry, z, 0.994, d - 0.017, 0.423, 0.008, 0.023);
      if (mono) {
        for (let k = 0; k < 4; k++)
          panel(slate, z, 0.882 + k * 0.066, d - 0.117, 0.021, 0.022, 0.018, 0.007);
      } else {
        panel(industrial(0x72201c), z, 0.998, d - 0.137, 0.334, 0.023, 0.018);
        for (const t of sides)
          panel(railYellow, z, 0.998 + t * 0.167, d - 0.115, 0.014, 0.035, 0.009);
        for (const t of sides)
          f.pin(brass, s * (x + 0.037), 0.997, z + t * (d * 0.5 - 0.055), 0.012, 0);
      }
    }
  };
  const gate = (z: number) => {
    const d = 1.217;
    panel(blackIron, z, 1.476, d, 1.791, 0, 0.089, 0.021);
    for (const t of sides) {
      const at = z + t * 0.288;
      panel(body, at, 1.444, 0.543, 1.723, 0.029, 0.058, 0.013);
      window(at, 0.487, true);
      if (!f.near) continue;
      panel(trim, at, 1.359, 0.539, 0.067, 0.062, 0.013);
      panel(ash, at, 0.689, 0.516, 0.158, 0.063, 0.019);
      panel(blackIron, at, 1.04, 0.413, 0.372, 0.062, 0.014);
      panel(mono ? slate : wood, at, 1.04, 0.396, 0.352, 0.072, 0.012);
      f.tube(
        mono ? iron : brass,
        [
          [s * (x + 0.036), 0.834, z + t * 0.632],
          [s * (x + 0.11), 0.895, z + t * 0.632],
          [s * (x + 0.11), 1.492, z + t * 0.632],
          [s * (x + 0.036), 1.554, z + t * 0.632],
        ],
        0.019,
        7,
      );
      panel(steel, at - t * 0.167, 1.174, 0.088, 0.21, 0.088, 0.029);
      panel(rub, at - t * 0.17, 1.185, 0.041, 0.12, 0.105);
    }
    panel(iron, z, 0.451, d + 0.118, 0.075, 0.017, 0.292, 0.014);
    panel(gold, z, 0.471, d + 0.121, 0.032, 0.166);
    panel(ash, z, 0.546, d, 0.168, 0.039, 0.083);
    panel(slate, z, 2.35, 1.137, 0.144, 0.024, 0.058);
    face(mono ? 'M  13' : 'CHERRY ST', marl, z, 2.351, 0.097, 0.057);
  };
  if (mono) {
    // Thin rub rail below the window gasket and paired grilles.
    panel(teal, 0, 1.396, 8.539, 0.057, 0.038);
    panel(steel, 0, 0.758, 8.546, 0.04, 0.019);
    for (let k = -3; k <= 3; k++) window(k * 1.163, 1.039, false);
    for (const t of sides) gate(t * 4.92);
    face('CLOUD  LINE', ivory, 0, 1.232, 0.116, 0.026);
  } else {
    for (const t of sides) {
      for (let k = 0; k < 7; k++) window((1.272 + k * 1.237) * t, 1.126, false);
      gate(9.534 * t);
      face('CITY  RAIL', gold, 4.696 * t, 1.248, 0.116, 0.025);
      panel(slate, 1.893 * t, 1.238, 0.52, 0.185, 0.023);
      face('112', marl, 1.893 * t, 1.239, 0.126, 0.039);
    }
  }
}
function truckBed(f: Supply, len: number) {
  rollingFrame(f, len, 2.446);
  for (const s of sides) {
    f.block(ash, [0, 0.636, s * len * 0.148], [1.893, 0.42, len * 0.201], f.near ? 0.08 : 0);
    if (!f.near) continue;
    for (const t of sides) {
      f.block(iron, [1.03 * t, 0.531, s * len * 0.129], [0.356, 0.394, 1.393], 0.036);
      for (let j = 0; j < 5; j++)
        f.block(blackIron, [1.211 * t, 0.42 + j * 0.054, s * len * 0.129], [0.023, 0.033, 1.184]);
    }
  }
}
function lamps(f: Supply, mono: boolean, s: number, z: number) {
  const red = s > 0;
  for (const t of sides) {
    const x = t * (mono ? 0.705 : 0.788),
      y = mono ? 1.063 : 1.022;
    const lens: Paint = [red ? 0xe23e27 : mono ? 0xd3edff : 0xffecb2, M.headlight];
    if (mono) {
      f.block(blackIron, [x, y, z - s * 0.026], [0.609, 0.227, 0.141], f.near ? 0.051 : 0);
      f.block(ash, [x, y, z + s * 0.045], [0.535, 0.177, 0.026], 0.012);
      f.block(lens, [x, y + 0.02, z + s * 0.062], [0.486, 0.057, 0.02], 0.009);
      f.block(lens, [x - 0.111 * t, y - 0.046, z + s * 0.062], [0.237, 0.035, 0.02], 0.009);
    } else {
      f.lathe(
        blackIron,
        [x, y, z],
        2,
        [
          [-0.095, 0.172],
          [0.095, 0.172],
        ],
        f.n,
      );
      f.lathe(
        brass,
        [x, y, z + s * 0.085],
        2,
        [
          [-0.027, 0.148],
          [0.027, 0.148],
        ],
        f.n,
      );
      f.lathe(
        lens,
        [x, y, z + s * 0.108],
        2,
        [
          [-0.012, 0.117],
          [0.012, 0.117],
        ],
        f.n,
      );
    }
  }
}
function contact(f: Supply) {
  f.block(slate, [0, 2.643, 0], [0.741, 0.126, 0.85], 0.027);
  for (const s of sides) {
    f.tube(
      ash,
      [
        [s * 0.249, 2.669, -0.328],
        [s * 0.24, 2.901, 1.28],
        [s * 0.153, 3.171, 1.911],
        [s * 0.146, 3.619, 0.159],
      ],
      0.032,
      f.near ? 9 : 5,
    );
    f.tube(
      iron,
      [
        [s * 0.257, 2.675, -0.414],
        [s * 0.186, 3.172, 1.858],
      ],
      0.017,
      5,
    );
    f.lathe(
      brass,
      [0, 3.182, 1.89],
      0,
      [
        [s * 0.2 - 0.044, 0.079],
        [s * 0.2 + 0.044, 0.079],
      ],
      f.near ? 12 : 6,
    );
  }
  f.tube(
    ash,
    [
      [-0.831, 3.506, 0.159],
      [-0.583, 3.637, 0.159],
      [0.583, 3.637, 0.159],
      [0.831, 3.506, 0.159],
    ],
    0.038,
    8,
  );
  f.block(brass, [0, 3.665, 0.159], [1.291, 0.041, 0.057], 0.015);
}

function cherryStreet(f: Supply) {
  truckBed(f, 24);
  const radius = 1.314;
  const row = (y: number, out = 0): Slice => [y, radius + out, 5.611 + out, 0.953, 0.522];
  // Black pleated corridor connection between the two wooden bodies.
  f.block(blackIron, [0, 1.567, 0], [2.193, 1.694, 1.351], f.near ? 0.123 : 0);
  for (let j = -3; j <= 3; j++)
    f.block(j === 0 ? ash : rub, [0, 1.592, j * 0.112], [2.354, 1.744, 0.078], f.near ? 0.036 : 0);
  for (const s of sides) {
    const a = 6.027 * s,
      z = 11.638 * s;
    shell(f, cherry, [row(0.612, -0.132), row(0.672, -0.026), row(0.783), row(1.422)], true, a);
    shell(
      f,
      industrial(0x441819),
      [row(0.614, -0.067), row(0.669, 0.021), row(0.741, 0.021)],
      false,
      a,
    );
    shell(f, gold, [row(1.331, 0.023), row(1.397, 0.023), row(1.414)], false, a);
    shell(f, marl, [row(1.394), row(2.412)], true, a);
    shell(
      f,
      slate,
      [
        row(2.377, 0.053),
        row(2.433, 0.071),
        row(2.478, 0.052),
        row(2.534, -0.095),
        row(2.578, -0.653),
      ],
      true,
      a,
    );
    shell(f, cherry, [row(2.381, 0.063), row(2.427, 0.082)], false, a);
    f.block(wood, [0, 2.558, a], [1.269, 0.13, 8.819], f.near ? 0.04 : 0);
    f.block(slate, [0, 2.629, a], [1.41, 0.049, 9], f.near ? 0.022 : 0);
    const band: Paint = [0x323335, M.tram];
    const nose = (x: number, y: number, extra = 0): V => [
      x,
      y,
      z + s * (extra - 0.522 * (1 - Math.cos(Math.asin(Math.max(0, Math.abs(x) - 0.361) / 0.953)))),
    ];
    for (const t of sides) {
      if (f.near)
        for (let k = 0; k < 10; k++)
          f.block(pane, [t * 0.638, 2.565, a + (k - 4.5) * 0.851], [0.017, 0.081, 0.69]);
      for (const [from, to] of [
        [0.04, 0.719],
        [0.812, 1.147],
      ]) {
        f.surface(
          band,
          f.near ? 10 : 3,
          1,
          (u, v) => nose(t * (from + (to - from) * u), 1.523 + v * 0.662, 0.018),
          { reverse: s * t < 0 },
        );
        if (f.near)
          for (const h of [1.52, 2.189])
            f.tube(
              brass,
              Array.from({ length: 8 }, (_, k) =>
                nose(t * (from + ((to - from) * k) / 7), h, 0.027),
              ),
              0.016,
              5,
            );
      }
      if (f.near) {
        f.tube(rub, [nose(t * 0.136, 1.474, 0.046), nose(t * 0.527, 1.82, 0.068)], 0.016, 6);
        f.tube(rub, [nose(t * 0.495, 1.596, 0.082), nose(t * 0.58, 2.092, 0.083)], 0.022, 6);
        f.tube(
          iron,
          [
            nose(t * 1.077, 0.83, 0.1),
            nose(t * 1.077, 0.84, 0.19),
            nose(t * 1.077, 1.278, 0.19),
            nose(t * 1.077, 1.284, 0.1),
          ],
          0.022,
          6,
        );
      }
    }
    f.block(wood, [0, 2.298, z], [1.465, 0.217, 0.16], f.near ? 0.026 : 0);
    f.block(blackIron, [0, 2.299, z + 0.086 * s], [1.401, 0.177, 0.022]);
    f.print(marl, 'CHERRY ST', 0, 2.302, z + 0.103 * s, 0.124, false, s);
    f.print(gold, '112', 0, 1.062, z + 0.018 * s, 0.196, false, s);
    f.block(blackIron, [0, 0.594, z], [2.366, 0.207, 0.256], f.near ? 0.047 : 0);
    f.block(ash, [0, 0.547, z + 0.142 * s], [2.289, 0.06, 0.039]);
    if (f.near) {
      f.lathe(
        brass,
        [0, 2.459, z - 0.254 * s],
        1,
        [
          [0, 0.126],
          [0.042, 0.169],
          [0.057, 0.172],
          [0.067, 0.126],
          [0.147, 0.092],
          [0.176, 0.04],
        ],
        20,
      );
      f.lathe(
        iron,
        [0, 0.572, z],
        2,
        [
          [-0.258, 0.174],
          [0.258, 0.174],
        ],
        20,
      );
    }
    lamps(f, false, s, z - 0.08 * s);
    siding(f, false, s);
  }
  contact(f);
  f.orient();
}
function express(f: Supply) {
  truckBed(f, 16);
  const band: Paint = [0x253238, M.shuttle];
  const row = (y: number, r: number, w: number, l: number): Slice => [y, r, w, 0.754, l];
  shell(
    f,
    slate,
    [
      row(0.443, 1.04, 7.214, 1.281),
      row(0.561, 1.303, 7.58, 1.214),
      row(0.862, 1.356, 7.794, 1.236),
    ],
    true,
  );
  shell(
    f,
    blue,
    [
      row(0.746, 1.39, 7.78, 1.532),
      row(0.994, 1.39, 7.879, 1.417),
      row(1.182, 1.39, 7.856, 1.446),
      row(1.421, 1.39, 7.761, 1.275),
    ],
    true,
  );
  shell(f, teal, [row(1.318, 1.399, 7.857, 1.316), row(1.397, 1.398, 7.796, 1.274)]);
  shell(f, ivory, [row(1.396, 1.394, 7.789, 1.278), row(1.464, 1.394, 7.739, 1.267)]);
  shell(f, slate, [row(1.42, 1.39, 7.737, 1.282), row(2.298, 1.39, 6.938, 1.234)], true);
  shell(f, band, [row(1.45, 1.392, 7.771, 1.364), row(2.226, 1.392, 7.057, 1.36)]);
  shell(
    f,
    ivory,
    [
      row(2.213, 1.403, 7.116, 1.428),
      row(2.32, 1.383, 7.014, 1.364),
      row(2.475, 1.247, 6.853, 1.214),
      row(2.558, 1.073, 6.663, 1.207),
      row(2.596, 0.907, 6.48, 1.087),
    ],
    true,
  );
  for (const s of sides) {
    // Lighting fairing follows the curve into the front quarter.
    for (const t of sides) {
      f.block(slate, [t * 0.697, 1.057, s * 7.684], [0.659, 0.27, 0.368], f.near ? 0.083 : 0);
      f.block(ash, [t * 0.763, 0.761, s * 7.612], [0.701, 0.079, 0.212], f.near ? 0.036 : 0);
    }
    const rake = (h: number) => 7.822 - (h - 1.45) * 0.887;
    f.tube(
      slate,
      [
        [0, 1.426, s * rake(1.426)],
        [0, 2.254, s * rake(2.254)],
      ],
      0.024,
      6,
    );
    f.block(slate, [0, 2.367, s * 7.054], [1.18, 0.183, 0.297], f.near ? 0.063 : 0);
    f.print(ivory, 'CLOUD  LINE', 0, 2.372, s * 7.21, 0.079, false, s);
    lamps(f, true, s, s * 7.841);
    f.block(ash, [0, 2.58, s * 3.019], [1.506, 0.139, 3.297], f.near ? 0.047 : 0);
    f.block(rub, [0, 0.667, s * 7.601], [1.771, 0.19, 0.251], f.near ? 0.049 : 0);
    f.block(blackIron, [0, 1.052, s * 7.879], [0.706, 0.253, 0.066], 0.024);
    f.print(marl, 'M  13', 0, 1.056, s * 7.916, 0.125, false, s);
    for (const t of sides) {
      const wiper = (x: number, y: number): V => [x * t, y, s * (7.825 - (y - 1.45) * 0.922)];
      f.tube(slate, [wiper(0.176, 1.458), wiper(0.47, 1.807)], 0.019, f.near ? 7 : 5);
      f.tube(rub, [wiper(0.206, 1.596), wiper(0.718, 2.026)], 0.026, f.near ? 7 : 5);
      if (!f.near) continue;
      // Pillars carry the rounded slab of the screen into the cab.
      f.tube(
        blackIron,
        [
          [t * 1.319, 1.408, s * 6.979],
          [t * 1.314, 2.29, s * 6.137],
        ],
        0.063,
        9,
      );
      f.lathe(
        graphite,
        [t * 0.357, 2.647, s * 3.576],
        1,
        [
          [0, 0.316],
          [0.029, 0.316],
        ],
        18,
      );
      for (let k = 0; k < 7; k++)
        f.block(iron, [t * 0.357, 2.681, s * 3.576 + (k - 3) * 0.075], [0.484, 0.014, 0.032]);
    }
    siding(f, true, s);
  }
  f.orient();
}
export const streetcar = ornament('cherry-street', 2.98, 3.717, 24, 37, cherryStreet);
export const commuter = ornament('pier-shuttle', 3.132, 2.691, 16, 35, express);
export function railcar(p: Placement) {
  if (p.p.type !== 'bus' || !(p.p.look === 'tram' || shuttle(p.p))) return false;
  furnish({ ...p, yaw: yawOf(p.p) }, shuttle(p.p) ? commuter : streetcar, 0xffffff, 0, 0, railBase);
  return true;
}
