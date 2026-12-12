// Exterior modules for the full-size, walkable rescue coaches. The
// two-metre closing panels register with the same grid as the sashes.
import type { Model } from '../realism/stock';
import { Construction, coated, glass, glow, alloy } from './surfaces';
import { gasket, glassTop, sill } from './saloon';
import { beam } from './cargo';
import { nickel, brushed } from './joinery';
import { ink, iron, plastic, graphite, rub, sides } from '../realism/supply';
import { M, type Paint, type V } from '../realism/forge';
import { wheel, plate } from '../realism/motor';
const { PI, sin, cos } = Math;
const ivory = plastic(0xbcbcad),
  line = coated(),
  edge = alloy(0x726e61),
  red: Paint = [0xad382b, M.brake],
  amber: Paint = [0xcb7624, M.brake],
  housing = plastic(0x39403e);
function model(id: string, radius: number, detail: number, fn: (f: Construction) => void): Model {
  return {
    key: 'coach/' + id,
    radius,
    detail,
    build(near) {
      const f = new Construction(near, {});
      fn(f);
      return f.g;
    },
  };
}
type Face = 'side' | 'bonnet' | 'tail' | 'motor';
const draw = (
  f: Construction,
  c: Paint,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0.004,
) => {
  f.block(c, [0, y, z], [w, h, d], f.near ? r : 0);
};
function panel(f: Construction, c: Paint, y: number, h: number, z: number) {
  draw(f, c, y, z - 0.028, 1.998, h, 0.056);
}
const glassPanel: Paint = [0x284145, M.sash];
export function coachBay(face: Face) {
  return model(face, 2.891, 20, (f) => {
    const side = face === 'side' || face === 'motor',
      front = face === 'bonnet',
      air = face === 'motor';
    panel(f, rub, 1.235, 2.46, 0.024);
    panel(f, coated(0.49), 0.29, 0.496, 0.057);
    panel(f, line, 0.717, 0.592, 0.076);
    panel(f, ivory, 0.929, 0.087, 0.081);
    panel(f, edge, 0.988, 0.046, 0.092);
    panel(f, graphite, 0.322, 0.127, 0.091);
    panel(f, rub, 0.133, 0.216, 0.051);
    if (f.near) {
      panel(f, brushed, 0.373, 0.019, 0.096);
      panel(f, iron, 0.274, 0.017, 0.093);
      for (const s of sides) {
        f.block(ink, [s * 0.942, 0.624, 0.081], [0.014, 0.473, 0.015]);
        for (const y of [0.21, 0.453, 0.877]) f.pin(nickel, 0.91 * s, y, 0.078, 0.008);
      }
    }
    if (air) f.vents(0, 0.643, 0.081, 1.723, 0.406, 11, iron);
    else {
      draw(f, coated(0.826), 0.637, 0.076, 1.778, 0.415, 0.029, 0.009);
      draw(f, rub, 0.807, 0.093, 0.135, 0.029, 0.014, 0.005);
      draw(f, brushed, 0.807, 0.101, 0.127, 0.018, 0.009);
      if (f.near)
        for (const s of sides)
          f.block(brushed, [s * 0.593, 0.454, 0.094], [0.156, 0.038, 0.019], 0.004);
    }
    const bottom = sill - 0.008,
      top = glassTop + 0.063;
    panel(f, housing, 1.73, 1.444, 0.071);
    panel(f, ivory, 2.399, 0.128, 0.098);
    panel(f, line, 2.388, 0.068, 0.123);
    draw(f, rub, 1.666, 0.069, 1.961, 1.356, 0.046, 0.019);
    draw(f, glassPanel, (top + bottom) * 0.5, 0.091, 1.852, top - bottom, 0.021, 0.009);
    gasket(f, rub, 0.91, bottom + 0.012, top - 0.012, 0.102, 0.095, 0.039);
    if (f.near) gasket(f, edge, 0.953, bottom - 0.029, top + 0.029, 0.105, 0.143, 0.009);
    if (side) {
      draw(f, rub, 1.977, 0.118, 1.789, 0.044, 0.023);
      if (f.near) {
        draw(f, nickel, 1.992, 0.131, 1.743, 0.009, 0.008);
        for (const s of sides) f.block(iron, [s * 0.984, 1.671, 0.096], [0.019, 1.318, 0.039]);
      }
    } else {
      draw(f, graphite, 0.402, 0.123, 1.998, 0.264, 0.172, 0.038);
      draw(f, ink, 0.348, 0.197, 1.998, 0.057, 0.078);
      if (f.near)
        for (const s of sides)
          f.block(iron, [s * 0.84, 0.412, 0.213], [0.053, 0.118, 0.022], 0.004);
      if (front) {
        beam(f, rub, [-0.607, 1.008, 0.149], [-0.034, 1.179, 0.153], 0.026, 0.026);
        beam(f, ink, [-0.574, 1.111, 0.164], [0.715, 1.264, 0.164], 0.029, 0.022);
        if (f.near) {
          f.pin(iron, -0.607, 1.015, 0.156, 0.032);
          beam(f, iron, [-0.606, 1.087, 0.134], [-0.041, 1.159, 0.149], 0.011, 0.026);
        }
      } else f.vents(0, 0.686, 0.1, 1.764, 0.238, 7, edge);
    }
  });
}
// Cant rail runs as high as the roof. Only this strip changes length
// vertically on the tall coach with its roof-top access ladder.
export const cant = model('cant', 1.254, 18, (f) => {
  panel(f, ivory, 0.215, 0.418, 0.091);
  panel(f, coated(0.781), 0.462, 0.11, 0.107);
  panel(f, rub, 0.528, 0.039, 0.117);
  panel(f, brushed, 0.576, 0.061, 0.112);
  panel(f, nickel, 0.607, 0.032, 0.08);
  if (f.near) {
    for (const s of sides) {
      f.pin(edge, 0.947 * s, 0.093, 0.091, 0.009);
      f.pin(edge, 0.947 * s, 0.327, 0.091, 0.009);
    }
  }
});
// Up over the corner seam of two perpendicular panels. The rounded
// returns meet on a radius concentric with that seam.
export const moulding = model('moulding', 3.242, 18, (f) => {
  const run = (c: Paint, y0: number, y1: number, r: number) => {
    f.surface(c, f.near ? 9 : 4, 1, (u, v) => [
      r * sin(u * PI * 0.5),
      y0 + (y1 - y0) * v,
      r * cos(u * PI * 0.5),
    ]);
  };
  run(graphite, 0.011, 3.06, 0.102);
  run(iron, 0.074, 0.459, 0.114);
  run(line, 0.459, 0.983, 0.111);
  run(rub, 1.01, 2.382, 0.108);
  run(brush, 2.389, 2.982, 0.115);
  run(nickel, 2.988, 3.08, 0.119);
});
const brush = alloy(0xa19684);
// Amber clearance light and lamp surround, separately anchored so one
// continuous run can have many windows and a pair of lamp sets.
export const corner = model('marker', 0.297, 12, (f) => {
  draw(f, rub, 0, 0, 0.243, 0.092, 0.035, 0.018);
  draw(f, amber, 0, 0.024, 0.172, 0.068, 0.041, 0.018);
  for (const s of sides) f.pin(brushed, 0.106 * s, 0, 0.018, 0.009);
});
function lens(f: Construction, x: number, y: number, c: Paint, r: number) {
  f.lathe(
    graphite,
    [x, y, 0],
    2,
    [
      [0, r * 1.25],
      [0.039, r * 1.22],
      [0.046, r * 1.03],
    ],
    f.n,
  );
  f.lathe(
    nickel,
    [x, y, 0.041],
    2,
    [
      [0, r * 1.071],
      [0.011, r * 1.076],
      [0.014, r * 0.97],
    ],
    f.n,
  );
  f.lathe(
    c,
    [x, y, 0.053],
    2,
    [
      [0, r],
      [0.031, r * 0.929],
      [0.04, r * 0.77],
    ],
    f.n,
  );
  if (f.near)
    for (let i = -4; i <= 4; i++)
      f.block(
        c,
        [x + i * r * 0.157, y, 0.094],
        [r * 0.067, 1.51 * r * Math.sqrt(1 - i * i * 0.033), 0.009],
        0.002,
      );
}
export const lampCassette = model('lamp', 0.616, 16, (f) => {
  draw(f, graphite, 0, 0, 0.783, 0.318, 0.128, 0.061);
  draw(f, edge, 0, 0.052, 0.723, 0.273, 0.036, 0.016);
  for (const s of sides) lens(f, s * 0.127, 0, glow(0xc6bd99), 0.092);
  for (const s of sides) f.block(amber, [s * 0.304, 0, 0.081], [0.069, 0.174, 0.067], 0.024);
});
export const tailCluster = model('signal', 0.716, 17, (f) => {
  draw(f, rub, 0, 0, 0.374, 0.971, 0.076, 0.035);
  draw(f, housing, 0, 0.04, 0.319, 0.887, 0.066, 0.029);
  const a = new Construction(f.near, {});
  for (let i = 0; i < 4; i++)
    lens(a, 0, 0.322 - i * 0.214, [amber, red, red, glass(0xb1b5a4)][i], 0.077);
  f.put(a.g, [0, 0, 0.071]);
  for (const s of sides) f.pin(brushed, s * 0.106, 0.376, 0.077, 0.008);
});
export const reg = model('plate', 0.581, 14, (f) => plate(f, 1, 0, 0.023, 0.592));
export const mirrorBox = model('mirror', 1.145, 21, (f) => {
  f.block(rub, [0, 0, 0.068], [0.106, 0.231, 0.118], 0.018);
  f.tube(
    iron,
    [
      [0, 0, 0],
      [0, 0, 0.277],
      [0, -0.03, 0.331],
      [0, -0.157, 0.373],
      [0, -0.45, 0.373],
    ],
    0.026,
    f.near ? 10 : 5,
  );
  f.block(graphite, [0, -0.434, 0.377], [0.272, 0.52, 0.169], 0.058);
  f.block(glass(), [0, -0.409, 0.294], [0.241, 0.39, 0.026], 0.012);
  f.block(glass(), [0, -0.626, 0.291], [0.216, 0.071, 0.021], 0.009);
  f.block(coated(), [0, -0.382, 0.455], [0.184, 0.298, 0.021], 0.009);
});
export const roadWheel = model('tyre', 2.131, 18, (f) => {
  const w = new Construction(f.near, {});
  wheel(w, 1, 0.313, 0, 0.684, 0.196, f.near, true);
  f.put(w.g, [0, 0, 0], -PI * 0.5);
  const path = (r: number, z: number) => {
    const n = f.near ? 24 : 11;
    const a: V[] = [[-r, 0.074, z]];
    for (let i = 0; i <= n; i++) a.push([-r * cos((PI * i) / n), 0.684 + r * sin((PI * i) / n), z]);
    a.push([r, 0.074, z]);
    return a;
  };
  f.lathe(
    ink,
    [0, 0.738, 0.154],
    2,
    [
      [-0.056, 0.719],
      [0.019, 0.729],
    ],
    f.near ? 26 : 16,
  );
  f.tube(rub, path(0.769, 0.175), 0.059, f.near ? 9 : 6);
  f.tube(line, path(0.811, 0.139), 0.066, f.near ? 11 : 5);
  if (f.near) {
    f.tube(nickel, path(0.78, 0.221), 0.01, 6);
    for (const s of sides) f.block(rub, [s * 0.722, 0.263, 0.143], [0.163, 0.484, 0.082], 0.013);
  }
});
export const portal = model('posts', 3.55, 17, (f) => {
  // Accordion frame in the thickness of the structural opening. Positive
  // X is to the right of the passenger looking out through the opening.
  draw(f, graphite, 1.444, -0.981, 0.112, 2.883, 1.968);
  for (const z of [-1.828, -0.143]) {
    f.block(iron, [0, 1.381, z], [0.163, 2.754, 0.169], 0.011);
    f.block(ink, [0, 1.341, z], [0.188, 2.67, 0.053]);
    for (const s of sides) f.block(line, [0.101 * s, 1.212, z], [0.032, 1.254, 0.056]);
  }
  for (let i = 0; i < 13; i++)
    f.block(
      i % 2 ? rub : iron,
      [0, 1.331, -0.278 - 0.116 * i],
      [0.113 + (i % 2) * 0.081, 2.63, 0.081],
      0.032,
    );
  draw(f, line, 1.355, 0.056, 0.189, 2.708, 0.137, 0.022);
  draw(f, nickel, 1.311, 0.139, 0.074, 2.592, 0.049, 0.015);
  for (const y of [0.313, 2.159]) {
    f.block(graphite, [0, y, 0.132], [0.196, 0.121, 0.127], 0.014);
    f.pin(brush, 0, y, 0.202, 0.029);
  }
});
export const header = model('header', 1.135, 18, (f) => {
  draw(f, graphite, 0, 0.072, 1.999, 0.523, 0.213, 0.016);
  draw(f, line, 0.193, 0.162, 1.998, 0.053, 0.073);
  draw(f, iron, -0.203, 0.155, 1.998, 0.056, 0.049);
  draw(f, ink, -0.096, 0.18, 1.998, 0.084, 0.031);
  draw(f, glow(0xfbddaf), -0.116, 0.193, 1.39, 0.026, 0.021);
  if (f.near)
    for (let i = -3; i <= 3; i++)
      f.block(nickel, [i * 0.218, -0.111, 0.208], [0.011, 0.043, 0.014]);
});
export const step = model('step', 1.246, 12, (f) => {
  draw(f, graphite, 0.035, 0.143, 1.994, 0.069, 0.56, 0.009);
  draw(f, line, 0.066, 0.356, 1.991, 0.026, 0.119, 0.004);
  for (let j = 0; j < 5; j++) draw(f, edge, 0.071, 0.29 - 0.096 * j, 1.986, 0.011, 0.043);
  if (f.near)
    for (let j = 0; j < 33; j++)
      f.block(iron, [-0.951 + 0.059 * j, 0.078, 0.291], [0.031, 0.007, 0.042]);
});
export const coachParts = [
  ...(['side', 'bonnet', 'tail', 'motor'] as const).map(coachBay),
  header,
  step,
  portal,
  moulding,
  roadWheel,
  cant,
  corner,
  tailCluster,
  reg,
  mirrorBox,
  lampCassette,
];
