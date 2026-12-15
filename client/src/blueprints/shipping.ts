import { spec, form, Construction, furnish, type Placement } from './surfaces';
import { nickel, pitch } from './joinery';
import { M, mixPaint, clamp, type Paint } from '../realism/forge';
import { Supply, iron, rub, chalk, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';

import { imprint, inkplate } from '../realism/imprint';

const { abs, round, min, max, PI } = Math;

import { ash, blackIron, industrial, seagoing, railYellow } from './bogie';

import { along } from './surfaces';

const enamel = industrial(0xd6ccae);
const tarnished = oxide(0x615342);
const recess = oxide(0x201f1c);

export function corrugation(
  f: Supply,
  w: number,
  h: number,
  z: number,
  center: number,
  c: Paint,
  logo = false,
  pitch = 0.286,
  depth = 0.042,
) {
  const n = max(2, round(w / pitch)),
    unit = w / n;
  const offsets = [0, 0.398, 0.517, 0.879, 1];
  // Paint coordinates are tied to the horizontal projection, so the edges
  // of a stencil remain straight as they pass over the folded plate.
  function pigment(x: number, y: number): Paint {
    if (!logo) return c;
    const u = round(255 * clamp(x / w + 0.5)),
      v = round(255 * (1 - y));
    return [u * 65536 + v * 256 + round(clamp((w - 4) / 8) * 255), M.container];
  }
  if (!f.near) {
    f.surface(
      (u, v) => pigment(w * (u - 0.5), v),
      n * 2,
      1,
      (u, v, i) => [w * (u - 0.5), center + h * (v - 0.5), z + depth * (i % 2)],
      { normal: (u, v, i) => [i % 2 ? 0.236 : -0.236, 0, 0.97] },
    );
    return;
  }
  for (let k = 0; k < n; k++)
    for (let j = 0; j < 4; j++) {
      const a = (k + offsets[j]) * unit - w * 0.5,
        b = (k + offsets[j + 1]) * unit - w * 0.5;
      f.surface(
        (u, v) => pigment(u ? b : a, v),
        1,
        1,
        (u, v) => {
          const i = j + u;
          return [u ? b : a, center + (v - 0.5) * h, z + (i === 2 || i === 3 ? depth : 0)];
        },
      );
    }
}
function corner(f: Supply, x: number, y: number, z: number, s: number, v: number, t: number) {
  f.block(tarnished, [x, y, z], [0.166, 0.142, 0.157], f.near ? 0.024 : 0);
  if (!f.near) return;
  f.oval(pitch, [x + 0.081 * s, y, z], [0.004, 0.033, 0.039], 10, 4);
  f.oval(pitch, [x, y, z + 0.077 * t], [0.043, 0.032, 0.006], 10, 4);
  if (v > 0) f.oval(pitch, [x, y + 0.071 * v, z], [0.043, 0.007, 0.031], 10, 4);
}
export function number(f: Supply, x: number, y: number, z: number, w = 0.717) {
  f.block(blackIron, [x, y, z], [w, 0.146 * w, 0.012], 0.005);
  imprint(f, inkplate.serial, [x, y, z + 0.008], 0.962 * w, 0.119 * w);
}
function leafEnd(f: Construction, w: number) {
  const a = w * 0.5,
    hw = w * 0.5 - 0.164;
  for (let s of sides) {
    const x = (0.5 * hw + 0.019) * s;
    const c = seagoing(0.981 + 0.033 * s);
    f.block(rub, [x, 1.314, -0.079], [hw + 0.024, 2.359, 0.077], 0.023);
    f.block(c, [x, 1.321, -0.047], [hw - 0.017, 2.302, 0.063], 0.026);
    if (f.near) {
      for (let j = 0; j < 4; j++) {
        const y = 0.467 + j * 0.554;
        f.block(seagoing(0.813), [x, y, -0.024], [hw - 0.075, 0.452, 0.037], 0.013);
        f.block(c, [x, y, -0.004], [hw - 0.138, 0.404, 0.031], 0.014);
        const edge = (0.957 * a - 0.092) * s;
        f.block(seagoing(0.761), [edge, y, 0.027], [0.197, 0.105, 0.057], 0.014);
        f.lathe(
          ash,
          [edge + 0.051 * s, y, 0.066],
          1,
          [
            [-0.079, 0.027],
            [0.079, 0.027],
          ],
          9,
        );
        f.pin(iron, edge - 0.057 * s, y, 0.058, 0.013);
      }
    }
    const separation = hw * 0.293;
    for (let v of sides) {
      const xx = x + v * separation;
      f.lathe(
        iron,
        [xx, 1.319, 0.061],
        1,
        [
          [-1.206, 0.023],
          [1.206, 0.023],
        ],
        f.near ? 10 : 5,
      );
      for (let j of f.near ? [0.222, 0.912, 1.674, 2.379] : [0.187, 2.412]) {
        f.block(nickel, [xx, j, 0.036], [0.117, 0.071, 0.04], f.near ? 0.011 : 0);
        f.block(iron, [xx, j, 0.063], [0.061, 0.093, 0.076], f.near ? 0.008 : 0);
        if (f.near) for (let l of sides) f.pin(ash, xx + l * 0.045, j, 0.059, 0.009);
      }
      if (!f.near) continue;
      const x0 = xx - v * 0.312 * hw,
        y0 = 0.925 + (v > 0 ? 0.088 : -0.088);
      f.block(ash, [xx, y0, 0.076], [0.077, 0.094, 0.066], 0.014);
      f.block(nickel, [(xx + x0) * 0.5, y0, 0.098], [abs(x0 - xx), 0.039, 0.026], 0.01);
      f.block(tarnished, [xx - v * 0.187 * hw, y0, 0.073], [0.039, 0.086, 0.09], 0.012);
      f.block(
        industrial(s < 0 ? 0x92321f : 0x897645),
        [x0, y0, 0.096],
        [0.093, 0.04, 0.041],
        0.014,
      );
    }
    if (f.near) {
      number(f, x, 2.274, 0.022, min(0.843, hw * 0.573));
      imprint(
        f,
        inkplate.freight + (s === 1 ? 3 : 1),
        [x, 1.626, 0.018],
        min(0.277, hw * 0.4),
        0.249,
      );
      if (s > 0) {
        f.block(ash, [x, 1.203, 0.024], [0.19, 0.136, 0.022], 0.004);
        f.print(chalk, '22G1', x, 1.23, 0.037, 0.039);
        f.print(enamel, 'TARE', x, 1.17, 0.037, 0.029);
      }
      f.block(railYellow, [x, 0.316, 0.022], [0.181, 0.062, 0.013], 0.006);
    }
  }
}
/** Native long axis X. The locking gear projects along +X. */
export function steelBox(f: Construction, len: number, w: number) {
  const a = len * 0.5 - 0.168,
    b = w * 0.5 - 0.079;
  f.block(
    seagoing(0.722),
    [0, 1.279, 0],
    [2 * a - 0.071, 2.388, 2 * b - 0.094],
    f.near ? 0.043 : 0,
  );
  f.block(blackIron, [0, 0.134, 0], [2 * a - 0.069, 0.137, 2 * b - 0.089], 0.037);
  for (let s of sides) {
    const g = new Construction(f.near, {});
    corrugation(g, 2 * a - 0.137, 2.37, -0.032, 1.305, seagoing(), len > 3.92, 0.287, 0.056);
    for (let t of sides) {
      const x = (a - 0.034) * t;
      g.block(seagoing(0.806), [x, 1.287, 0.009], [0.149, 2.431, 0.113], f.near ? 0.014 : 0);
      for (let j of sides) corner(g, x, 1.306 + 1.235 * j, 0.003, t, j, 1);
      if (f.near) {
        g.block(railYellow, [x, 2.11, 0.069], [0.062, 0.198, 0.012]);
        g.block(iron, [x, 0.233, 0.069], [0.091, 0.067, 0.012]);
      }
    }
    for (let y of [0.119, 2.501]) {
      g.block(
        seagoing(y < 1 ? 0.671 : 0.94),
        [0, y, 0.004],
        [2 * a - 0.131, 0.157, 0.128],
        f.near ? 0.019 : 0,
      );
      if (f.near) {
        const n = max(3, round(len / 0.877));
        for (let j = 0; j < n; j++)
          g.pin(ash, ((j + 0.5 - n * 0.5) * (2 * a - 0.321)) / n, y, 0.068, 0.016);
      }
    }
    if (f.near) {
      if (len >= 4) {
        number(g, a - 0.762, 2.239, 0.037, 0.823);
        g.block(ash, [a - 0.498, 1.983, 0.042], [0.264, 0.218, 0.024], 0.01);
        g.vents(a - 0.498, 1.983, 0.057, 0.211, 0.189, 4, iron);
        g.block(recess, [-a + 0.443, 2.188, 0.046], [0.286, 0.218, 0.033], 0.015);
        g.vents(-a + 0.443, 2.188, 0.063, 0.243, 0.197, 5, iron);
        for (let t of sides)
          g.block(industrial(0xbd8449), [t * (a - 0.483), 0.119, 0.073], [0.341, 0.063, 0.014]);
      }
      for (let u of sides) {
        g.block(blackIron, [u * min(0.838, a * 0.41), 0.097, 0.072], [0.289, 0.072, 0.014]);
      }
    }
    f.put(g.g, [0, 0, s * b], s < 0 ? PI : 0);
    const e = new Construction(f.near, {});
    if (s === 1) leafEnd(e, w);
    else corrugation(e, 2 * b - 0.104, 2.367, -0.029, 1.298, seagoing(0.861), false, 0.289);
    for (let y of [0.128, 2.512])
      e.block(seagoing(0.877), [0, y, 0.028], [2 * b - 0.098, 0.118, 0.112], 0.014);
    f.put(e.g, [a * s, 0, 0], s * PI * 0.5);
  }
  // Shallow embossing on the roof is still visible from the walkable stacks.
  f.block(seagoing(0.853), [0, 2.501, 0], [2 * a - 0.051, 0.091, 2 * b - 0.009], 0.036);
  if (f.near) {
    const n = max(3, round(len / 0.441));
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5 - n * 0.5) * (2 * a - 0.217)) / n;
      f.block(
        seagoing(0.893),
        [x, 2.549, 0],
        [min(0.209, (2 * a - 0.306) / n), 0.056, 2 * b - 0.194],
        0.027,
      );
    }
  }
}
export const loads = [
  [2, 1.923],
  [4, 1.923],
  [6, 1.923],
  [10, 1.923],
  [6, 3.381],
  [10, 3.381],
].map(([len, w], i) =>
  spec(
    'intermodal-' + i,
    ['container'],
    {},
    19,
    form('freight', [0, 1.328, 0], [len, 2.656, w + 0.026], (f) => steelBox(f, len, w)),
  ),
);
export function intermodal(place: Placement) {
  const { p, len, wid, seed } = place;
  if (p.type !== 'container' || p.look) return false;
  const item = wid > 2.02 ? (len < 8 ? 4 : 5) : len <= 2 ? 0 : len <= 4 ? 1 : len <= 6 ? 2 : 3;
  const c = mixPaint(p.color ?? 0x8c4a39, 0x594d3d, 0.128 + 0.276 * seed);
  const a = along(place);
  furnish(a, loads[item], c, 0, 0, 0, seed < 0.47 ? PI : 0, len / [2, 4, 6, 10, 6, 10][item]);
  return true;
}
