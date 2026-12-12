import { ornament, Construction, furnish, coated, lit, type Placement } from './surfaces';
import { nickel } from './joinery';
import { sub, type Paint, type V } from '../realism/forge';
import { Supply, iron, rub, sides } from '../realism/supply';

import { imprint, inkplate } from '../realism/imprint';

const { sin, cos, hypot, round, max, PI, atan2 } = Math;

import { foundation } from './curb';
import { access } from './wagons';
import { beam } from './cargo';
import { industrial, blackIron } from './bogie';
import { glyphPaths } from '../realism/lettering';
import { make, type Geo } from '../geo';
import type { Mat4 } from 'playcanvas';

const rail = industrial(0x494745),
  bracket = industrial(0x6b6459),
  rim = industrial(0x9d8871),
  ironBlue = industrial(0x20313a);
function post(f: Construction, x: number) {
  const g = new Construction(f.near, {});
  foundation(g, 0.786, 0.264, 0.149);
  g.lathe(
    coated(),
    [0, 0, 0],
    1,
    [
      [0.438, 0.151],
      [0.492, 0.168],
      [0.54, 0.161],
      [0.56, 0.145],
      [2.941, 0.145],
      [3.023, 0.177],
      [3.133, 0.179],
    ],
    f.n,
  );
  for (const h of [0.79, 1.916, 2.25])
    g.lathe(
      bracket,
      [0, h, 0],
      1,
      [
        [0, 0.164],
        [0.062, 0.164],
      ],
      f.n,
    );
  g.block(rail, [0, 2.938, 0.063], [0.348, 0.792, 0.184], 0.016);
  if (f.near) {
    g.block(rail, [0, 1.154, 0.144], [0.203, 0.293, 0.046], 0.012);
    imprint(g, inkplate.serial, [0, 1.154, 0.169], 0.184, 0.209);
    g.tube(
      iron,
      [
        [0, 1.036, 0.152],
        [0, 0.471, 0.181],
        [0, 0.276, 0.213],
      ],
      0.019,
      6,
    );
    for (const k of sides)
      g.tube(
        iron,
        [
          [0.101, 0.574, k * 0.107],
          [0.129, 2.293, k * 0.107],
          [0.121, 2.978, k * 0.161],
        ],
        0.013,
        6,
      );
  }
  f.put(g.g, [x, 0, -0.261]);
}
function ad(w: number, motel = false) {
  const R = w * 0.5;
  return ornament(
    motel ? 'forty-winks' : 'billboard-' + Math.round(w + 0.4),
    w,
    5.526,
    1.954,
    24,
    (f) => {
      const extent = R - 1.087,
        top = motel ? 5.31 : 4.99,
        bottom = motel ? 2.56 : 2.013;
      for (const s of sides) {
        post(f, s * extent);
        beam(
          f,
          rail,
          [s * extent, 1.583, -0.26],
          [s * max(0.171, extent * 0.64), bottom + 0.379, -0.257],
          0.087,
          0.084,
        );
        f.block(rail, [s * extent, 3.636, -0.228], [0.128, 2.609, 0.146], 0.009);
        beam(f, rail, [s * extent, 2.951, -0.196], [s * (R - 0.139), 4.719, -0.198], 0.086, 0.089);
      }
      const n = round(w / 1.457);
      for (let i = 0; i <= n; i++) {
        const x = -R + 0.082 + ((w - 0.164) * i) / n;
        f.block(bracket, [x, (bottom + top) * 0.5, -0.114], [0.089, top - bottom, 0.115]);
        if (f.near) {
          for (const y of [bottom + 0.045, top - 0.04, 3.47]) f.pin(nickel, x, y, -0.196, 0.021);
          if (i < n)
            beam(
              f,
              rail,
              [x, bottom + 0.15, -0.168],
              [x + (w - 0.164) / n, top - 0.114, -0.168],
              0.046,
              0.045,
            );
        }
      }
      for (const y of [bottom + 0.021, 3.47, top - 0.018])
        f.block(rail, [0, y, -0.084], [w, 0.089, 0.141], 0.006);
      // Access rail, cables, transformer enclosure and lamps are visible from
      // the back alleys as well as from the boardwalk below.
      f.block(rail, [0, bottom - 0.083, -0.407], [w - 0.072, 0.104, 0.851], 0.013);
      if (f.near) {
        access(f, -extent - 0.456, 0.851, -0.552, 0.371, bottom - 0.371, bracket);
        for (const z of [-0.751, -0.444])
          f.block(blackIron, [0, bottom - 0.158, z], [w - 0.132, 0.116, 0.074]);
        f.block(bracket, [extent, 2.712, -0.493], [0.716, 0.81, 0.339], 0.026);
        f.block(rail, [extent, 2.711, -0.659], [0.683, 0.772, 0.037], 0.009);
        f.vents(extent, 2.718, -0.686, 0.543, 0.377, 6, iron);
        imprint(f, inkplate.serial, [extent, 2.482, -0.686], 0.389, 0.113, PI);
        for (let i = 0; i < 2; i++)
          f.cord(
            blackIron,
            [
              [-extent, 2.897, -0.371],
              [0, 2.344 + i * 0.213, -0.332],
              [extent, 2.883, -0.467],
            ],
            0.024,
          );
        for (let i = 0; i < 5; i++) {
          const x = -R + 0.164 + (i * (w - 0.328)) / 4;
          f.block(rail, [x, bottom - 0.234, -0.356], [0.081, 0.147, 0.941]);
          beam(f, rail, [x, bottom + 0.417, -0.155], [x, bottom - 0.036, -0.802], 0.061, 0.042);
        }
      }
      if (motel) {
        nightFrame(f);
        return;
      }
      f.block(bracket, [0, 3.5, 0.018], [w - 0.05, 2.972, 0.127], 0.028);
      f.block(ironBlue, [0, 3.5, 0.093], [w - 0.189, 2.793, 0.025]);
      for (const s of sides) {
        f.block(rail, [s * (R - 0.062), 3.5, 0.064], [0.123, 2.834, 0.193], 0.012);
        f.block(rail, [0, 3.5 + s * 1.439, 0.074], [w, 0.127, 0.192], 0.009);
        f.block(rim, [0, 3.5 + s * 1.362, 0.134], [w - 0.254, 0.029, 0.058], 0.004);
        f.block(rim, [s * (R - 0.135), 3.5, 0.134], [0.032, 2.705, 0.058], 0.004);
        if (f.near)
          for (let j = 0; j <= n * 2; j++)
            f.pin(nickel, -R + 0.181 + ((w - 0.362) * j) / (n * 2), 3.5 + s * 1.44, 0.174, 0.019);
      }
      const lamps = round(w / 2.4);
      for (let i = 0; i < lamps; i++) {
        const x = ((i + 0.5 - lamps * 0.5) * w) / lamps;
        beam(f, blackIron, [x, 4.936, -0.143], [x, 5.192, -0.08], 0.033, 0.054);
        beam(f, blackIron, [x, 5.174, -0.083], [x, 5.016, 0.687], 0.039, 0.052);
        const lamp = new Supply(f.near);
        lamp.block(rail, [0, 0, 0], [0.535, 0.187, 0.146], 0.026);
        lamp.block(rim, [0, 0, -0.067], [0.491, 0.168, 0.032], 0.013);
        lamp.block(lit(0xffd399), [0, 0, -0.091], [0.471, 0.126, 0.021], 0.007);
        f.put(lamp.g, [x, 5.015, 0.657], 0, -0.917);
      }
    },
  );
}

const mx = -4.203,
  my = 3.987;
const textX = 1.364,
  textY = 3.638;
function nightFrame(f: Construction) {
  f.block(ironBlue, [textX, textY, 0.034], [8.479, 1.36, 0.122], 0.043);
  for (const s of sides) {
    f.block(bracket, [textX, textY + s * 0.689, 0.049], [8.562, 0.076, 0.181], 0.012);
    f.block(rim, [textX + s * 4.252, textY, 0.094], [0.067, 1.331, 0.111], 0.009);
    if (f.near)
      for (let i = -5; i <= 5; i++) {
        if (!i) continue;
        const x = textX + 0.742 * i;
        f.block(iron, [x, textY + 0.267 * s, 0.133], [0.076, 0.104, 0.085]);
        f.pin(nickel, x, textY + 0.689 * s, 0.145, 0.02);
      }
  }
  for (const z of [-0.078, 0.072]) {
    f.block(rail, [mx - 0.382, my, z], [0.087, 2.562, 0.089], 0.009);
    f.block(rail, [mx + 0.351, my, z], [0.049, 2.552, 0.051]);
  }
  f.block(rail, [textX, 4.803, 0.008], [8.42, 0.068, 0.068]);
  for (const x of [-1.05, 1.36, 3.77]) {
    f.block(iron, [x, 4.831, 0.089], [0.077, 0.338, 0.19], 0.01);
    if (f.near)
      f.tube(
        rub,
        [
          [x, 4.793, 0.024],
          [x + 0.147, 4.551, -0.068],
          [x, 4.105, -0.112],
        ],
        0.018,
      );
  }
}
// Switch only the actual glass tubes. The supports and cutout stay in
// the lit world in both states, including the cables and transformer.
function phosphors() {
  const g = new Supply(true);
  function tube(c: Paint, r: number, a: V[]) {
    const points = a.filter((p, i) => i === 0 || hypot(...sub(p, a[i - 1])) > 0.009);
    if (points.length > 1) g.tube(c, points, r, 8);
  }
  for (const [i, letter] of [...'FORTY WINKS'].entries()) {
    if (!glyphPaths[letter]) continue;
    for (const seq of glyphPaths[letter].split(' ')) {
      const path: V[] = [];
      for (let j = 0; j < seq.length; j += 2) {
        const x = Number(seq[j]) - 2,
          y = Number(seq[j + 1]) - 3;
        path.push([textX + 0.742 * (i - 5) + 0.129 * x + 0.033 * y, textY + 0.148 * y, 0.213]);
      }
      // Sweep each straight stroke in its own normal plane. A shared
      // tangent at the hairpins would pinch the W and N almost flat.
      const r = 0.041;
      for (let j = 1; j < path.length; j++) tube(0xffe7b3, r, [path[j - 1], path[j]]);
      for (const p of path) g.oval(0xffe7b3, p, [r, r, r], 8, 4);
    }
  }
  for (const k of [0, 1]) {
    const r = 1.188 - 0.086 * k,
      dx = 0.506 + k * 0.117;
    const arcs = (offset: number, r: number, a: number, b: number) =>
      Array.from({ length: 49 }, (_, j): V => {
        const q = a + ((b - a) * j) / 48;
        return [mx + offset + cos(q) * r, my + sin(q) * r, 0.179];
      });
    const angle = 1.105 + k * 0.183;
    const end = r * cos(angle),
      h = r * sin(angle);
    const c = atan2(h, end - dx);
    tube(k ? 0xffa161 : 0xffe9b6, 0.032, arcs(0, r, angle, 2 * PI - angle));
    tube(k ? 0xffa161 : 0xffe9b6, 0.032, arcs(dx, hypot(h, end - dx), c, 2 * PI - c));
  }
  for (const [cx, cy, r] of [
    [mx + 0.354, my + 0.038, 0.412],
    [-1.05, 4.823, 0.292],
    [1.36, 4.824, 0.396],
    [3.77, 4.814, 0.294],
  ]) {
    for (const a of [0, PI / 2, PI / 4, -PI / 4]) {
      const t = r * (a === 0 || a === PI / 2 ? 1 : 0.48);
      tube(0x71dfd8, 0.027, [
        [-t * cos(a) + cx, cy - t * sin(a), 0.201],
        [cx + t * cos(a), cy + t * sin(a), 0.201],
      ]);
    }
  }
  for (const s of sides)
    for (let j = 0; j < 2; j++) {
      const v = 1.029 + 0.107 * j;
      tube(0xff7555, 0.026, [
        [textX + v * s, 4.784 + 0.11 * j, 0.138],
        [textX + (3.742 - 0.237 * j) * s, 4.784 + 0.11 * j, 0.138],
      ]);
    }
  return g.g;
}
export function motelLight(m: Mat4): { off: Geo[]; on: Geo[] } {
  const tubes = phosphors();
  return { off: [make(tubes, 0x938d7e, m)], on: [make(tubes, undefined, m)] };
}
export const hoardings = [ad(5.6), ad(9.6), ad(11.6), ad(11.6, true)];
export function advertising(a: Placement) {
  const { p } = a;
  if (p.type !== 'billboard') return false;
  a.yaw = p.rot ?? (p.w > p.d ? 0 : PI / 2);
  const index = p.look === 'moonsign' ? 3 : a.len > 11 ? 2 : a.len > 9 ? 1 : 0;
  furnish(a, hoardings[index], 0x786e60);
  return true;
}
