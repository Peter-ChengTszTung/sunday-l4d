// Local +Z faces into a vehicle. Retain the opaque structural wall behind
// each pane. Openings remain entirely in the map's door and quest layers.
import { Construction, coated, glow, lit } from './surfaces';
import { brass, graphite, iron, rub, ink, plastic, sides } from '../realism/supply';
import { brushed, nickel } from './joinery';
import { M, type Paint, type V } from '../realism/forge';
import type { Model } from '../realism/stock';
import { STOREY, TILE } from '../../../shared/constants';
import type { Venue } from '../realism/venues';
import type { ChapterDef } from '../../../shared/level';
const { PI, cos, sin } = Math;
const bone = plastic(0xbab8a7),
  vinyl = plastic(0x464942);
const line = coated(),
  knob = plastic(0x972c1c);
function build(name: string, radius: number, detail: number, fn: (f: Construction) => void): Model {
  return {
    key: 'saloon/' + name,
    radius,
    detail,
    build(near) {
      const f = new Construction(near, {});
      fn(f);
      return f.g;
    },
  };
}
function extrusion(
  f: Construction,
  c: Paint,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0.003,
) {
  f.block(c, [0, y, z], [w, h, d], f.near ? r : 0);
}
export const sill = 1.05,
  glassTop = 2.238,
  glassFace = 0.043,
  glassW = 0.901;
// The gasket overlaps the square corners of the virtual glass. Sweep the
// seal with a constant cross section to keep the highlights round.
export function gasket(
  f: Construction,
  c: Paint,
  halfW: number,
  y0: number,
  y1: number,
  z: number,
  r: number,
  bead: number,
) {
  const path: V[] = [];
  const n = f.near ? 5 : 2;
  for (let j = 0; j <= 3; j++) {
    const x = (j === 0 || j === 3 ? 1 : -1) * (halfW - r),
      y = j < 2 ? y1 - r : y0 + r;
    for (let i = 0; i <= n; i++) {
      const a = PI * 0.5 * (j + i / n);
      path.push([x + cos(a) * r, y + sin(a) * r, z]);
    }
  }
  path.push([...path[0]]);
  f.tube(c, path, bead, f.near ? 8 : 4, false);
}
// One stamp at 2 m intervals on the side of each car.
export const carriagePane = build('glazing', 3.19, 16, (f) => {
  const beam = (c: Paint, y: number, h: number, d: number, z: number) =>
    extrusion(f, c, y, z, 1.995, h, d, 0.004);
  beam(rub, 0.072, 0.14, 0.069, 0.035);
  beam(line, 0.515, 0.787, 0.051, 0.03);
  beam(nickel, 0.146, 0.043, 0.019, 0.063);
  beam(iron, 0.909, 0.122, 0.059, 0.035);
  beam(bone, 0.955, 0.122, 0.04, 0.059);
  beam(bone, 2.444, 0.389, 0.041, 0.034);
  for (const s of sides) {
    const x = s * 0.949;
    f.block(bone, [x, 1.649, 0.036], [0.101, 1.265, 0.049], 0.008);
    f.block(iron, [s * 0.995, 1.647, 0.063], [0.009, 1.279, 0.011]);
  }
  extrusion(f, rub, 1.642, 0.028, 1.916, 1.324, 0.025);
  gasket(f, graphite, 0.886, sill + 0.018, glassTop - 0.018, 0.063, 0.083, 0.038);
  if (f.near) gasket(f, brushed, 0.928, sill - 0.024, glassTop + 0.024, 0.067, 0.123, 0.01);
  extrusion(f, vinyl, 1.979, 0.069, 1.761, 0.037, 0.034);
  extrusion(f, nickel, 1.983, 0.086, 1.73, 0.007, 0.004);
  extrusion(f, bone, 1.003, 0.097, 1.912, 0.078, 0.121, 0.014);
  extrusion(f, rub, 0.965, 0.148, 1.89, 0.034, 0.022);
  // Forced-air radiator and stop request strip.
  extrusion(f, rub, 0.422, 0.064, 1.727, 0.359, 0.035);
  if (f.near) {
    for (let i = 0; i < 12; i++) extrusion(f, vinyl, 0.269 + 0.028 * i, 0.082, 1.685, 0.018, 0.014);
    for (const s of sides)
      for (const w of [0.94, 0.851]) {
        for (const y of [0.181, 0.836, 1.044, 2.372]) f.pin(nickel, w * s, y, 0.071, 0.007);
      }
    for (const s of sides) {
      const x = 0.646 * s;
      f.block(graphite, [x, 2.02, 0.095], [0.114, 0.073, 0.027], 0.009);
      f.block(brushed, [x, 2.028, 0.117], [0.081, 0.013, 0.022], 0.004);
      for (const y of [0.308, 0.549]) f.pin(iron, x, y, 0.1, 0.004);
    }
    f.block(nickel, [0, 0.423, 0.091], [0.022, 0.334, 0.018]);
    f.block(brass, [0.634, 0.774, 0.056], [0.227, 0.056, 0.008], 0.003);
    f.print(ink, 'A 2006', 0.634, 0.774, 0.061, 0.027);
  }
  extrusion(f, brushed, 0.82, 0.068, 1.936, 0.024, 0.041);
  extrusion(f, line, 2.408, 0.051, 1.977, 0.087, 0.042);
});
// Flexible suspension loops on a continuous rail share the same high
// ceiling fixture on a bus and a longer drop on the monorail.
function stirrup(f: Construction, x: number, y: number, variation: number) {
  const loop = new Construction(f.near, {});
  loop.lathe(
    graphite,
    [0, 0, 0],
    0,
    [
      [-0.035, 0.037],
      [0.035, 0.037],
    ],
    f.near ? 12 : 6,
  );
  loop.block(rub, [0, -0.069, 0], [0.061, 0.1, 0.029], 0.006);
  const path: V[] = [
    [0, -0.124, 0],
    [0.045, -0.14, 0],
    [0.104, -0.224, 0],
    [0.102, -0.248, 0],
    [0.078, -0.262, 0],
    [-0.078, -0.262, 0],
    [-0.102, -0.248, 0],
    [-0.104, -0.224, 0],
    [-0.045, -0.14, 0],
    [0, -0.124, 0],
  ];
  loop.tube(bone, path, 0.014, f.near ? 9 : 5, false);
  loop.lathe(
    line,
    [0, -0.261, 0],
    0,
    [
      [-0.077, 0.018],
      [0.077, 0.018],
    ],
    f.near ? 10 : 5,
  );
  loop.pin(brushed, 0, -0.087, 0.015, 0.012);
  f.put(loop.g, [x, y, 0], variation);
}
export function straps(metro: boolean) {
  const h = metro ? 0.949 : 0.364;
  return build('hang-' + Number(metro), 2.318, 17, (f) => {
    f.lathe(
      brushed,
      [0, -h, 0],
      0,
      [
        [-1, 0.021],
        [1, 0.021],
      ],
      f.near ? 12 : 7,
    );
    f.lathe(
      nickel,
      [0, 0, 0],
      1,
      [
        [-h, 0.017],
        [-0.044, 0.017],
        [-0.029, 0.069],
        [0, 0.069],
      ],
      f.near ? 12 : 7,
    );
    f.lathe(
      graphite,
      [0, -h, 0],
      0,
      [
        [-0.044, 0.034],
        [0.044, 0.034],
      ],
      f.near ? 12 : 7,
    );
    for (const s of sides) stirrup(f, 0.481 * s, -h, 0.219 * s - 0.142);
  });
}
export function headliner(active: boolean) {
  return build('soffit-' + Number(active), 1.581, 18, (f) => {
    extrusion(f, bone, -0.031, 0, 1.995, 0.058, 1.997);
    for (const s of sides) {
      extrusion(f, vinyl, -0.069, 0.945 * s, 1.997, 0.041, 0.105);
      extrusion(f, nickel, -0.088, 0.923 * s, 1.991, 0.02, 0.038);
      extrusion(f, ink, -0.063, 0.626 * s, 1.701, 0.013, 0.237);
      if (f.near)
        for (let i = 0; i < 6; i++)
          extrusion(f, vinyl, -0.073, (0.531 + i * 0.038) * s, 1.684, 0.012, 0.022);
    }
    extrusion(f, iron, -0.082, 0, 1.936, 0.051, 0.339);
    extrusion(
      f,
      active ? [0xa3c2c3, M.tube] : plastic(0x7b7a70),
      -0.115,
      0,
      1.871,
      0.041,
      0.225,
      0.017,
    );
    for (const s of sides) extrusion(f, brushed, -0.119, 0.125 * s, 1.924, 0.077, 0.036);
    for (const x of [-0.944, 0, 0.944])
      f.block(nickel, [x, -0.13, 0], [0.029, 0.036, 0.254], 0.003);
  });
}
export function pelmet(metro: boolean) {
  return build('cove-' + Number(metro), 1.961, 14, (f) => {
    const drop = metro ? 0.889 : 0.236;
    extrusion(f, bone, -drop / 2, 0.044, 1.996, drop, 0.086);
    if (metro) {
      extrusion(f, line, -0.293, 0.08, 1.996, 0.23, 0.087);
      extrusion(f, vinyl, -0.629, 0.091, 1.907, 0.33, 0.064);
      if (f.near)
        for (let i = 0; i < 11; i++)
          extrusion(f, brushed, -0.781 + i * 0.03, 0.122, 1.846, 0.017, 0.018);
    }
    extrusion(f, ink, -drop + 0.019, 0.138, 1.998, 0.117, 0.236, 0.008);
    extrusion(f, bone, -drop + 0.012, 0.161, 1.997, 0.113, 0.217, 0.009);
    extrusion(f, brushed, -drop - 0.044, 0.257, 1.999, 0.039, 0.047);
    extrusion(f, glow(0xeac48d), -drop - 0.049, 0.124, 1.969, 0.018, 0.074);
    if (f.near) {
      f.block(graphite, [-0.884, -drop + 0.018, 0.274], [0.081, 0.079, 0.014], 0.003);
      f.pin(lit(0x85c865), -0.884, -drop + 0.017, 0.289, 0.014);
    }
  });
}
export function aisle(def: ChapterDef, v: Venue) {
  // The three side-by-side shutter tiles are also safe floor at Cloud.
  const withoutDoor =
    v.lv === 2 && def.doorCell[(v.lv * def.H + v.z + 1) * def.W + v.x] >= 0 ? 1 : 0;
  const offset = v.x + withoutDoor;
  const centre = (v.z + v.d * 0.5) * TILE;
  const output: { x: number; y: number; z: number; active: boolean; hang: number }[] = [];
  const metro = v.lv === 2;
  for (let i = 0; i < v.w - withoutDoor; i++) {
    for (let j = 0; j < v.d; j++) {
      const z = (v.z + j + 0.5) * TILE;
      const active =
        v.lv === 1
          ? j === 0 && i === 1
          : metro
            ? Math.abs(z - centre) === 2 && i % 2 === 1
            : j === 1 && i !== 6 && (i % 3 === 0 || i === 11);
      // One longitudinal rail for each aisle edge above the seating rows.
      const hang =
        v.d === 2
          ? j === 0
            ? 1
            : 0
          : metro
            ? j === 0 || j === 3
              ? 1
              : 0
            : j === 0 || j === 1
              ? 1
              : 0;
      output.push({ x: (offset + i + 0.5) * TILE, y: v.lv * STOREY, z, active, hang });
    }
  }
  return output;
}

// The upper platform canopy has a transverse truss inside the car's
// nominal ceiling. The lining sits below it in the same enclosed volume.
export const saloonCeiling = (h: number) => Math.min(3.478, h);
export const consoleDeck = build('controls', 1.793, 11, (f) => {
  // Cab recess along the end wall, clear of the ignition panel.
  const basalt = plastic(0x282c2a);
  extrusion(f, vinyl, 0.468, 0.23, 1.739, 0.926, 0.327, 0.065);
  for (const s of sides) {
    f.vents(s * 0.574, 0.302, 0.397, 0.427, 0.316, 9);
    for (const k of [-0.169, 0.169]) f.pin(nickel, s * 0.574 + k, 0.557, 0.413, 0.007);
    f.block(nickel, [s * 0.574, 0.547, 0.403], [0.204, 0.028, 0.024], 0.006);
  }
  extrusion(f, basalt, 0.837, 0.349, 1.857, 0.264, 0.461, 0.072);
  extrusion(f, brushed, 0.756, 0.579, 1.77, 0.017, 0.009);
  const gauge = new Construction(f.near, {});
  gauge.block(basalt, [0, 0, 0], [1.288, 0.259, 0.151], 0.061);
  gauge.dial(0, 0, 0.074, 0.093, 2.41, true);
  for (const s of sides) {
    gauge.dial(0.19 * s, 0, 0.074, 0.074, 1.98 + s * 0.86);
    gauge.dial(0.344 * s, 0, 0.074, 0.06, -0.193 + s * 1.73, true);
    for (let i = 0; i < 4; i++)
      gauge.block(
        [i === 1 ? 0xd67539 : 0x324840, i === 1 ? M.lit : M.glass],
        [s * (0.447 + 0.044 * i), 0.036, 0.078],
        [0.028, 0.025, 0.014],
        0.005,
      );
    gauge.block(iron, [s * 0.512, -0.027, 0.077], [0.172, 0.037, 0.011]);
    gauge.print(ink, s === 1 ? '0408' : '90 10', s * 0.512, -0.023, 0.085, 0.019);
  }
  f.put(gauge.g, [0, 1.047, 0.347], 0, -0.38);
  f.block(ink, [0.713, 0.871, 0.58], [0.207, 0.118, 0.037], 0.013);
  for (let j = 0; j < 7; j++) {
    f.block(
      j === 4 ? knob : brushed,
      [0.629 + j * 0.027, 0.894, 0.613],
      [0.017, 0.049, 0.032],
      0.004,
    );
  }
  f.block(rub, [-0.723, 1.093, 0.254], [0.164, 0.327, 0.149], 0.029);
  f.block([0x19352d, M.glass], [-0.723, 1.126, 0.331], [0.123, 0.19, 0.012], 0.004);
  f.print(glow(0x9ed7bc), '004', -0.723, 1.142, 0.341, 0.036);
  f.coil([-0.777, 0.857, 0.493], [-0.829, 1.11, 0.341], 0.019, 6, rub, 0.003);
  const wheel = new Construction(f.near, {});
  wheel.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [-0.303, 0.047],
      [-0.056, 0.047],
      [0, 0.081],
    ],
    wheel.n,
  );
  for (let k = 0; k < 3; k++) {
    const a = (k * PI * 2) / 3;
    wheel.tube(
      basalt,
      [
        [0, 0, 0],
        [0.149 * sin(a), 0.029, 0.149 * cos(a)],
        [0.242 * sin(a), 0.061, 0.242 * cos(a)],
      ],
      [0.031, 0.023, 0.014],
      7,
    );
  }
  const n = f.near ? 41 : 18;
  wheel.tube(
    rub,
    Array.from(
      { length: n + 1 },
      (_, i) => [sin((i * PI * 2) / n) * 0.244, 0.061, cos((i * PI * 2) / n) * 0.244] as V,
    ),
    0.019,
    f.near ? 11 : 5,
    false,
  );
  wheel.lathe(
    basalt,
    [0, 0, 0],
    1,
    [
      [0, 0.083],
      [0.027, 0.094],
      [0.051, 0.066],
    ],
    wheel.n,
  );
  wheel.lathe(
    nickel,
    [0, 0, 0],
    1,
    [
      [0.05, 0.039],
      [0.055, 0.036],
    ],
    wheel.n,
  );
  f.put(wheel.g, [0, 1.018, 0.709], 0, 0.849);
});
export const stopBox = build('request', 0.39, 11, (f) => {
  f.block(graphite, [0, 0.028, 0], [0.148, 0.392, 0.067], 0.024);
  f.block(line, [0, 0.029, 0.019], [0.137, 0.356, 0.064], 0.016);
  f.lathe(
    brushed,
    [0, 0, 0.044],
    2,
    [
      [0, 0.062],
      [0.019, 0.062],
      [0.024, 0.048],
    ],
    f.n,
  );
  f.lathe(
    knob,
    [0, 0, 0.066],
    2,
    [
      [0, 0.045],
      [0.016, 0.044],
      [0.018, 0.032],
    ],
    f.n,
  );
  f.block(lit(0xe99741), [0, 0.135, 0.053], [0.088, 0.022, 0.007]);
  for (const s of sides) f.pin(nickel, s * 0.043, -0.124, 0.052, 0.006);
});
export const indication = build('display', 1.975, 19, (f) => {
  extrusion(f, graphite, 0, 0, 3.46, 0.456, 0.199, 0.035);
  extrusion(f, ink, 0, 0.093, 3.351, 0.379, 0.051, 0.024);
  for (const s of sides) {
    f.vents(1.472 * s, 0, 0.12, 0.32, 0.244, 12, vinyl);
    for (const y of [-0.137, 0.137]) f.pin(nickel, 1.651 * s, y, 0.123, 0.009);
    f.block(brushed, [s * 1.472, 0, -0.154], [0.107, 0.295, 0.16], 0.014);
  }
});
// Folding pairs share the upholstered train-seat colour. Keep the folded
// edge inside the same 40 cm band as the map's longitudinal seat.
const cloth: Paint = [0x255358, M.cloth];
export const jumpSeat = build('folding', 1.54, 11, (f) => {
  extrusion(f, graphite, 0.317, 0.136, 0.937, 0.261, 0.069, 0.013);
  for (const s of sides) {
    const x = s * 0.241;
    f.block(iron, [x, 0.297, 0.236], [0.064, 0.237, 0.168], 0.009);
    f.block(rub, [x, 0.421, 0.235], [0.468, 0.053, 0.313], 0.015);
    f.block(cloth, [x, 0.479, 0.24], [0.467, 0.088, 0.319], f.near ? 0.031 : 0);
    f.block(cloth, [x, 0.734, 0.124], [0.467, 0.444, 0.105], f.near ? 0.042 : 0);
    if (f.near) {
      f.block(brushed, [x, 0.418, 0.39], [0.392, 0.027, 0.022], 0.006);
      for (const a of sides) {
        f.block(vinyl, [x + a * 0.173, 0.732, 0.175], [0.004, 0.324, 0.005]);
        f.pin(brushed, x + a * 0.158, 0.418, 0.401, 0.006);
      }
    }
  }
});

export const wallCase = build('first-aid', 0.55, 9, (f) => {
  const white = plastic(0xe2ddce);
  extrusion(f, brushed, 0, 0.045, 0.538, 0.382, 0.136, 0.019);
  extrusion(f, white, 0, 0.127, 0.52, 0.364, 0.047, 0.022);
  for (const side of sides) {
    f.block(iron, [side * 0.259, 0, 0.117], [0.031, 0.114, 0.053], 0.009);
    f.block(knob, [0, 0.021, 0.153], [side === 1 ? 0.17 : 0.05, side === 1 ? 0.05 : 0.17, 0.005]);
  }
  if (f.near) {
    f.print(ink, 'FIRST AID', 0, -0.108, 0.154, 0.031);
    for (const side of sides) f.pin(brushed, side * 0.205, 0.115, 0.151, 0.007);
  }
});

export const routeMap = build('line-map', 1.25, 12, (f) => {
  extrusion(f, graphite, 0, 0, 2.072, 0.19, 0.087, 0.01);
  extrusion(f, lit(0xd5caa1), 0, 0.043, 1.997, 0.145, 0.014);
  extrusion(f, knob, 0, 0.052, 1.76, 0.017, 0.006);
  for (let i = 0; i <= 8; i++) {
    const x = (i - 4) * 0.22;
    f.block(ink, [x, 0, 0.057], [0.027, 0.032, 0.01]);
    if (f.near) {
      f.pin(bone, x, 0, 0.063, 0.008);
      f.block(ink, [x, (i % 2 ? 1 : -1) * 0.04, 0.053], [0.071, 0.009, 0.007]);
    }
  }
});

export const escapeHatch = build('escape', 2.86, 14, (f) => {
  const panel = plastic(0x444a44);
  extrusion(f, rub, 1.155, 0.082, 1.143, 2.296, 0.159, 0.016);
  extrusion(f, line, 1.164, 0.17, 1.049, 2.217, 0.048, 0.015);
  extrusion(f, panel, 1.681, 0.196, 0.949, 1.043, 0.017);
  extrusion(f, [0x27363d, M.glass], 1.695, 0.207, 0.818, 0.877, 0.017);
  gasket(f, rub, 0.407, 1.26, 2.13, 0.221, 0.083, 0.021);
  extrusion(f, graphite, 2.427, 0.128, 0.808, 0.189, 0.101, 0.015);
  extrusion(f, lit(0xc4321e), 2.427, 0.18, 0.769, 0.144, 0.011);
  extrusion(f, brushed, 0.136, 0.196, 0.982, 0.134, 0.016);
  extrusion(f, knob, 0.999, 0.249, 0.749, 0.089, 0.042, 0.013);
  for (const s of sides) {
    f.block(iron, [s * 0.367, 1, 0.227], [0.051, 0.121, 0.082], 0.007);
    if (f.near) f.block(nickel, [s * 0.488, 1.155, 0.198], [0.018, 2.149, 0.017]);
  }
  if (f.near) {
    f.print(lit(0xfff0ce), 'EMERGENCY EXIT', 0, 2.427, 0.187, 0.052);
    f.print(bone, 'PUSH', 0, 0.999, 0.272, 0.047);
    for (const y of [0.424, 1.224, 2.013])
      f.block(brushed, [-0.527, y, 0.18], [0.049, 0.168, 0.047], 0.009);
  }
});

export const driverSeat = build('bucket', 1.78, 11, (f) => {
  extrusion(f, iron, 0.219, 0, 0.438, 0.428, 0.347, 0.023);
  extrusion(f, rub, 0.433, 0, 0.594, 0.076, 0.453, 0.018);
  extrusion(f, cloth, 0.505, 0, 0.622, 0.126, 0.504, 0.042);
  extrusion(f, graphite, 0.894, 0.264, 0.586, 0.735, 0.141, 0.053);
  extrusion(f, cloth, 0.907, 0.191, 0.533, 0.679, 0.101, 0.047);
  extrusion(f, vinyl, 1.357, 0.279, 0.382, 0.183, 0.141, 0.037);
  if (f.near)
    for (const s of sides) {
      f.block(nickel, [s * 0.091, 1.237, 0.274], [0.018, 0.098, 0.019]);
      f.block(cloth, [s * 0.257, 0.881, 0.147], [0.103, 0.588, 0.152], 0.043);
      f.block(iron, [s * 0.245, 0.206, 0], [0.061, 0.387, 0.271], 0.008);
      f.block(brushed, [s * 0.168, 0.04, 0], [0.072, 0.08, 0.426], 0.007);
    }
});

export const fareBox = build('fare', 1.419, 10, (f) => {
  const gold = plastic(0xd79322);
  extrusion(f, iron, 0.067, 0, 0.372, 0.132, 0.266, 0.016);
  extrusion(f, brushed, 0.546, 0, 0.299, 1.015, 0.237, 0.021);
  extrusion(f, graphite, 1.058, 0, 0.338, 0.209, 0.292, 0.031);
  extrusion(f, gold, 1.189, 0, 0.307, 0.071, 0.279, 0.02);
  extrusion(f, ink, 1.221, 0.034, 0.195, 0.011, 0.031);
  extrusion(f, ink, 0.953, 0.146, 0.178, 0.026, 0.016);
  if (f.near) {
    f.vents(0, 0.36, 0.121, 0.23, 0.173, 8, vinyl);
    f.print(lit(0x93d3a3), '2 00', 0, 1.058, 0.148, 0.044);
    f.pin(knob, 0.093, 0.759, 0.121, 0.023);
  }
});

export const saloonParts = [
  jumpSeat,
  wallCase,
  routeMap,
  escapeHatch,
  driverSeat,
  fareBox,
  carriagePane,
  headliner(false),
  headliner(true),
  pelmet(false),
  pelmet(true),
  straps(false),
  straps(true),
  consoleDeck,
  stopBox,
  indication,
];
