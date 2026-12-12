import { spec, form, Construction, furnish, type Placement } from './surfaces';

import { M, tint, mixPaint, clamp, add, type Point, type Paint, type V } from '../realism/forge';
import { Supply, iron, sides } from '../realism/supply';

import { imprint, inkplate } from '../realism/imprint';

import { sampler } from '../realism/profile';
const { sin, cos, abs, round, min, max, PI } = Math;

import {
  ash,
  blackIron,
  scaleRust,
  railYellow,
  livery,
  seagoing,
  railBase,
  rollingFrame,
} from './bogie';
import { brakeWheel, access } from './wagons';
import { number } from './shipping';
import { tau } from '../realism/forge';
import { beam } from './cargo';
import { profile } from './joinery';

/** Angular chunks taper toward the rim. Per-facet cleavage still catches
 * glints of a moving light even when almost all the load is in shadow. */
export function heap(f: Supply, p: Point, w: number, d: number, seed: number) {
  const r = sampler(seed + 491),
    t = f.near ? max(9, round(w * 6)) : 5,
    n = f.near ? round(d * 5) : round(d * 1.5);
  const at = (u: number, v: number): number => {
    const a = sin(u * PI),
      b = sin(PI * v);
    return (
      min(a, b * min(3, d / w)) * (0.244 + 0.039 * cos(v * 36) + 0.066 * sin(v * 10 + u * 5)) -
      0.081
    );
  };
  const shade = (t: number): Paint => [tint(0x24242b, t), M.coke];
  const m = (u: number, v: number, h: number) =>
    add(p, [(u - 0.5) * w, h + at(u, v), (0.5 - v) * d]);
  f.surface(
    () => shade(0.61 + r() * 0.51),
    t,
    n,
    (u, v) => m(u, v, (r() - 0.48) * 0.119),
  );
  if (!f.near) return;
  const count = min(642, round(w * d * 18));
  for (let j = 0; j < count; j++) {
    const q = 0.041 + r() ** 2 * 0.083,
      a = 0.052 + r() * 0.89,
      b = 0.041 + r() * 0.918;
    const c = m(a, b, 0.016),
      phi = r() * tau;
    const h = q * (0.316 + 0.467 * r());
    const top = add(c, [0.37 * q * sin(phi), h, 0.23 * q * cos(phi)]);
    top[1] = min(top[1], p[1] + 0.318);
    const pts = Array.from({ length: 5 }, (_, i): V => {
      let angle = phi + i * tau * 0.2;
      return add(c, [q * sin(angle), q * (0.467 * r() - 0.424), q * cos(angle) * 0.885]);
    });
    const bot: V = [c[0], c[1] - q * 1.427, c[2]];
    for (let i = 0; i < 5; i++) {
      const x = pts[i],
        y = pts[(i + 1) % 5];
      f.face(shade(0.784 + r() * 0.884), [top, x, y]);
      f.face(shade(0.496 + r() * 0.517), [bot, y, x]);
    }
  }
}
function scuttle(f: Construction, len: number, tub: boolean) {
  const a = tub ? 0.807 : 1.56,
    b = len * 0.5 - (tub ? 0.237 : 0.559),
    width = 2 * a,
    run = 2 * b;
  const y = tub ? 0.31 : 0.853,
    lip = tub ? 2.143 : 2.078;
  const c = seagoing(0.964);
  if (tub) {
    f.block(blackIron, [0, 0.348, 0], [width + 0.067, 0.171, run + 0.081], 0.051);
    for (let s of sides)
      for (let t of sides) {
        const p: V = [s * (a - 0.124), 0.217, t * (b - 0.431)];
        f.lathe(
          ash,
          p,
          0,
          [
            [-0.077, 0.194],
            [-0.064, 0.217],
            [0.064, 0.217],
            [0.077, 0.194],
          ],
          f.near ? 16 : 8,
        );
        f.lathe(
          blackIron,
          p,
          0,
          [
            [-0.123, 0.109],
            [0.123, 0.109],
          ],
          f.near ? 12 : 6,
        );
        f.block(ash, add(p, [0.079 * s, 0.152, 0]), [0.154, 0.257, 0.237], 0.035);
      }
  } else rollingFrame(f, len, width);
  for (let s of sides) {
    const g = new Construction(f.near, {});
    const n = max(3, round(run / 1.06));
    profile(g, seagoing(0.78), seagoing(0.656), 0, run, [
      [y, -0.446],
      [y + 0.489, 0.026],
      [lip, 0.029],
      [lip, -0.067],
      [y + 0.551, -0.065],
      [y + 0.046, -0.539],
    ]);
    for (let j = 0; j <= n; j++) {
      const x = (j / n - 0.5) * (run - 0.122);
      profile(g, seagoing(0.852), c, x, 0.096, [
        [y, -0.373],
        [y + 0.447, 0.124],
        [lip, 0.124],
        [lip, 0.036],
        [y + 0.478, 0.026],
        [y, -0.472],
      ]);
      if (f.near) for (let k = 0; k < 3; k++) g.pin(ash, x, y + 0.563 + k * 0.291, 0.128, 0.018);
    }
    g.block(ash, [0, lip, 0.028], [run + 0.116, 0.146, 0.231], 0.023);
    g.block(c, [0, lip - 0.088, 0.119], [run + 0.191, 0.081, 0.048]);
    g.block(blackIron, [0, y + 0.059, -0.337], [run + 0.169, 0.114, 0.126], 0.013);
    g.block(railYellow, [0, lip - 0.091, 0.149], [0.483, 0.041, 0.019]);
    if (f.near) {
      const m = max(2, round(run / 3));
      for (let j = 0; j < m; j++) {
        const x = ((j + 0.5 - m * 0.5) * run) / m;
        g.block(livery(0.877), [x, y + 0.273, -0.278], [0.477, 0.419, 0.328], 0.037);
        g.block(scaleRust, [x, y + 0.243, -0.072], [0.529, 0.091, 0.081], 0.018);
        g.pin(iron, x, y + 0.243, -0.028, 0.061);
      }
      number(g, -b + 0.651, lip - 0.338, 0.146, min(0.9, run * 0.37));
      if (len >= 5) {
        g.block(ash, [b - 0.561, lip - 0.543, 0.128], [0.658, 0.338, 0.043], 0.012);
        imprint(g, inkplate.freight + 3, [b - 0.561, lip - 0.543, 0.152], 0.38, 0.304);
      }
    }
    f.put(g.g, [a * s, 0, 0], s * PI * 0.5);
    const e = new Supply(f.near);
    e.block(c, [0, (lip + y) * 0.5, 0.008], [width + 0.014, lip - y, 0.149], 0.046);
    e.block(ash, [0, lip, 0.008], [width + 0.157, 0.151, 0.174], 0.024);
    for (let k of sides) {
      e.block(seagoing(0.684), [k * a * 0.383, (lip + y) * 0.5, 0.091], [0.083, lip - y, 0.107]);
      beam(
        e,
        scaleRust,
        [a * 0.414 * k, y + 0.027, 0.131],
        [a * 0.909 * k, lip - 0.056, 0.134],
        0.081,
        0.094,
        0.017,
      );
      e.block(railYellow, [a * 0.638 * k, lip, 0.098], [0.229, 0.071, 0.013]);
    }
    if (!tub) {
      if (s === 1) brakeWheel(e, [0, y + 0.79, 0.218], 0.216);
      if (s === -1) access(e, a * 0.628, 0.48, 0.243, 0.409, 1.692, railYellow);
    }
    f.put(e.g, [0, 0, s * b], s < 0 ? PI : 0);
  }
  f.block(blackIron, [0, lip - 0.301, 0], [width - 0.19, 0.334, run - 0.099]);
  heap(f, [0, lip, 0], width - 0.121, run - 0.053, len);
}
export const coalCars = [4, 6, 8, 10, 12, 16, -4, -8].map((i) => {
  const len = abs(i),
    tub = i < 0;
  return spec(
    (tub ? 'coal-bin-' : 'coal-wagon-') + len,
    ['hopper'],
    {},
    21,
    form('scuttle', [0, 1.273, 0], [tub ? 1.989 : 3.561, 2.546, len], (f) => scuttle(f, len, tub)),
  );
});
export function mineral(a: Placement) {
  const { p, len, wid } = a;
  if (p.type !== 'hopper') return false;
  const bin = wid < 3.99;
  const k = bin ? (len === 4 ? 6 : 7) : len === 16 ? 5 : clamp(round(len * 0.5) - 2, 0, 4);
  const angle = p.w >= p.d ? PI * 0.5 : 0;
  furnish(
    { ...a, yaw: angle },
    coalCars[k],
    mixPaint(p.color ?? 0x515350, 0x654738, 0.481),
    0,
    0,
    bin ? 0 : railBase,
  );
  return true;
}
