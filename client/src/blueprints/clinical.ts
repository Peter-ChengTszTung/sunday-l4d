// Sleep trials. Powered head units share the pod's original indicator
// state. Each row includes the bay that lost its capsule. The real stair
// void has no equipment above or beside it.
import { STOREY, TILE } from '../../../shared/constants';
import { hash2, type ChapterDef } from '../../../shared/level';
import { M, type Paint, type V, tau } from '../realism/forge';
import type { Model } from '../realism/stock';
import { iron, rub, plastic, graphite, sides } from '../realism/supply';
import { Construction, coated } from './surfaces';
import { brushed, nickel } from './joinery';
const { PI, sin, cos } = Math;
export const trialKinds = ['working', 'isolated', 'vacant'] as const;
type Trial = (typeof trialKinds)[number];
export interface Bay {
  x: number;
  y: number;
  z: number;
  state: Trial;
  id: number;
}
const plans = new WeakMap<ChapterDef, Bay[]>();
export function trials(def: ChapterDef) {
  const old = plans.get(def);
  if (old) return old;
  const result: Bay[] = [];
  if (def.id === 'ch2') {
    for (const p of def.props) {
      if (p.look !== 'pod' || p.w !== 2 || p.d !== 3 || p.lv !== 2) continue;
      const id = ((p.z - 7) / 7) * 6 + (p.x - 24) / 4 + 1;
      if (!Number.isInteger(id) || id < 1 || id > 24) continue;
      result.push({
        x: (p.x + 1) * TILE,
        z: (p.z + 1.5) * TILE,
        y: 2 * STOREY,
        id,
        state: hash2(p.x * 11 + 3, p.z * 13 + 5) > 0.267 ? 'working' : 'isolated',
      });
    }
    if (result.length && !result.some((b) => b.id === 20))
      result.push({ x: 29 * TILE, y: 2 * STOREY, z: 29.5 * TILE, id: 20, state: 'vacant' });
  }
  plans.set(def, result);
  return result;
}
const bone = plastic(0xccc9ba),
  dark = plastic(0x343738),
  lead = plastic(0x586966),
  brass = plastic(0xb08141);
export const callHeight = 2.844,
  callZ = 0.043;
/** Socketed anaesthetic rail, ball-joint exam hood, counterweight
 * and corrugated feed. +Z looks down the row towards the feet. */
export function trialRig(state: Trial): Model {
  return {
    key: 'clinical/' + state,
    radius: 5.51,
    detail: 12,
    build(near) {
      const f = new Construction(near, {});
      const live = state === 'working',
        vacant = state === 'vacant';
      const glass: Paint = live
        ? [0xbee9de, M.tube]
        : vacant
          ? [0xfa863a, M.lit]
          : plastic(0x77817d);
      const band = coated();
      const bevel = near ? 0.025 : 0;
      // Bridge suspended from two ceiling tracks.
      const z = -1.447;
      for (const k of sides) {
        const x = 1.371 * k;
        f.block(graphite, [x, 4.12, -0.18], [0.206, 0.124, 3.742], bevel);
        f.block(lead, [x, 4.036, -0.18], [0.123, 0.064, 3.67], bevel);
        f.block(bone, [x, 3.939, z], [0.245, 0.164, 0.469], bevel);
        f.block(dark, [x, 3.556, z], [0.091, 0.718, 0.114]);
        f.block(brushed, [x, 3.648, z], [0.048, 0.515, 0.169]);
        f.block(bone, [x, 3.29, z], [0.185, 0.254, 0.228], bevel);
        if (near) {
          for (const s of sides) {
            f.block(iron, [x, 4.147, -0.18 + s * 1.764], [0.305, 0.058, 0.272], 0.007);
            f.pin(nickel, x, 3.913, z + s * 0.174, 0.018, 1);
          }
          f.cord(
            rub,
            [
              [x, 4.07, 0.274],
              [x, 3.752, 0.062],
              [x, 3.506, -0.781],
              [x, 3.749, z + 0.186],
              [x, 3.814, z],
            ],
            0.019,
          );
        }
      }
      f.block(bone, [0, 3.114, z], [3.285, 0.257, 0.433], near ? 0.085 : 0);
      f.block(band, [0, 3.102, z], [3.291, 0.088, 0.441], near ? 0.039 : 0);
      f.block(lead, [0, 2.984, z], [3.042, 0.027, 0.299]);
      for (const k of sides) {
        const x = k * 1.076;
        f.block(dark, [x, 2.956, z], [0.711, 0.044, 0.226], 0.006);
        f.block(glass, [x, 2.924, z], [0.654, 0.031, 0.189], 0.009);
        if (!near) continue;
        for (let i = 0; i < 4; i++) {
          f.block(brushed, [x - 0.244 + i * 0.161, 2.913, z], [0.012, 0.017, 0.207], 0.003);
          f.pin(nickel, x - 0.263 + i * 0.163, 3.173, z + 0.215, 0.015);
        }
        f.block(lead, [1.603 * k, 3.113, z], [0.073, 0.237, 0.394], 0.027);
        f.block(glass, [1.646 * k, 3.124, z], [0.018, 0.054, 0.287], 0.004);
        f.vents(0.937 * k, 3.11, z + 0.223, 0.52, 0.115, 4, brushed);
      }
      // Two-way bay number carrier on the front of each head unit.
      for (const k of sides)
        f.block(iron, [0.198 * k, 3.026, -0.736], [0.045, 0.143, 1.558], bevel);
      f.block(bone, [0, callHeight, callZ], [0.704, 0.499, 0.123], bevel);
      f.block(dark, [0, callHeight, callZ], [0.661, 0.457, 0.138], bevel);
      f.block(glass, [0, callHeight - 0.232, callZ], [0.509, 0.029, 0.132], 0.009);
      // Narrow folded scissor arms keep the head height-adjustable.
      const arm = vacant ? -0.23 : live ? 0.128 : 0.32;
      const ax = 0.586 * sin(arm),
        az = -0.753 + 0.586 * cos(arm);
      const head = new Construction(near, {});
      head.lathe(
        bone,
        [0, 0, 0],
        1,
        [
          [-0.044, 0.321],
          [-0.016, 0.351],
          [0.052, 0.347],
          [0.114, 0.283],
          [0.142, 0.093],
        ],
        near ? 28 : 12,
      );
      head.lathe(
        lead,
        [0, 0, 0],
        1,
        [
          [-0.071, 0.296],
          [-0.052, 0.331],
          [-0.023, 0.33],
        ],
        near ? 28 : 12,
      );
      head.lathe(
        dark,
        [0, 0, 0],
        1,
        [
          [-0.082, 0.277],
          [-0.076, 0.295],
          [-0.063, 0.293],
        ],
        near ? 26 : 12,
      );
      for (let j = 0; j < (near ? 9 : 1); j++) {
        const a = (j * tau) / 9;
        const p: V = near ? [0.204 * sin(a), 0, 0.204 * cos(a)] : [0, 0, 0];
        const r = near ? 0.046 : 0.213;
        head.lathe(
          glass,
          p,
          1,
          [
            [-0.102, r * 0.8],
            [-0.098, r],
            [-0.081, r],
          ],
          near ? 9 : 12,
        );
      }
      if (near) {
        head.lathe(
          brushed,
          [0, 0, 0],
          1,
          [
            [-0.111, 0.096],
            [-0.097, 0.114],
            [-0.083, 0.108],
          ],
          18,
        );
        head.lathe(
          dark,
          [0, 0, 0],
          1,
          [
            [-0.191, 0.031],
            [-0.176, 0.041],
            [-0.111, 0.029],
          ],
          12,
        );
      }
      for (const k of sides) {
        const x = k * 0.427;
        f.tube(
          brushed,
          [
            [x, 3.081, z],
            [x, 2.856, z],
            [x, 2.624, -0.791],
            [ax + x, 2.554, az],
          ],
          0.035,
          near ? 12 : 5,
        );
        // The bearing separates the axle from the bent tube. A single
        // four-point sweep can turn a ring back through itself here.
        f.tube(
          brushed,
          [
            [ax + x, 2.554, az],
            [ax + k * 0.289, 2.554, az],
          ],
          0.032,
          near ? 12 : 5,
        );
        for (const [u, y, v] of [
          [x, 2.856, z],
          [ax + x, 2.554, az],
        ]) {
          f.lathe(
            bone,
            [u, y, v],
            0,
            [
              [-0.052, 0.066],
              [0.052, 0.066],
            ],
            near ? 12 : 6,
          );
          if (near) f.pin(graphite, u + 0.052 * k, y, v, 0.029, 0);
        }
      }
      f.put(head.g, [ax, 2.554, az], 0, arm + 0.117);
      // Low flexible cables stay over the existing compressor. The removed
      // pod has only torn ends which clear the passage below.
      const drop = vacant ? 2.468 : 0.646;
      for (let j = 0; j < 3; j++) {
        const x = 1.435 - j * 0.148;
        const r = j === 0 ? 0.044 : 0.018;
        f.cord(
          j === 0 ? lead : j === 1 ? rub : brass,
          [
            [x, 2.982, z - 0.106],
            [x + 0.191, 2.818, z - 0.269],
            [x + 0.271, 2.527, z - 0.315],
            [x + 0.245, vacant ? 2.47 : 1.734, z - 0.357],
            [x + 0.119, drop + 0.115, z - 0.266],
            [x - 0.047, drop, z - 0.218],
          ],
          r,
        );
        f.lathe(
          iron,
          [x, 2.943, z - 0.107],
          1,
          [
            [-0.038, r + 0.013],
            [0.036, r + 0.013],
          ],
          near ? 12 : 6,
        );
        if (near && j === 0 && !vacant) {
          for (let i = 0; i < 13; i++) {
            const t = i / 12;
            f.lathe(
              dark,
              [x + 0.249 + 0.021 * t, 1.812 + 0.604 * t, z - 0.358 + 0.027 * t],
              1,
              [
                [-0.007, 0.052],
                [0.008, 0.052],
              ],
              10,
            );
          }
        }
      }
      return f.g;
    },
  };
}
