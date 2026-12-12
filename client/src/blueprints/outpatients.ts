// Double-faced enamel fascias. Attach to the existing desk footprints
// so a nurse station remains legible from either approach.
import { type ChapterDef, type Prop } from '../../../shared/level';
import { STOREY, TILE } from '../../../shared/constants';
import { type Model } from '../realism/stock';
import { Construction, coated } from './surfaces';
import { M } from '../realism/forge';
import { iron, rub, graphite, sides } from '../realism/supply';
import { brushed, nickel } from './joinery';
const labels: readonly [level: number, x: number, z: number, caption: string][] = [
  [0, 14, 39, 'EMERGENCY'],
  [0, 39, 48, 'Patient waiting area'],
  [0, 76, 36, 'INFORMATION'],
  [0, 76, 40, 'MAIN LOBBY'],
  [0, 84, 58, 'PHARMACY'],
  [0, 52, 7, 'PATH LAB'],
  [0, 67, 4, 'BREAK ROOM'],
  [0, 36, 22, "NURSES' STATION"],
  [1, 54, 6, 'DAY ROOM'],
  [1, 71, 8, "NURSES' POST 2"],
  [2, 10, 16, 'DREAMWELL SLEEP CLINIC'],
  [2, 53, 5, 'OBSERVATION'],
];
export function deskLabel(p: Prop) {
  return labels.find(([lv, x, z]) => p.x === x && p.z === z && (p.lv ?? 0) === lv)?.[3];
}
export interface Desk {
  x: number;
  y: number;
  z: number;
  angle: number;
  width: number;
  span: number;
  text: string;
  ink: number;
  index: number;
}
const cache = new WeakMap<ChapterDef, Desk[]>();
export function desks(def: ChapterDef) {
  const known = cache.get(def);
  if (known) return known;
  const list: Desk[] = [];
  if (def.id === 'ch2') {
    for (const [index, [level, x, z, text]] of labels.entries()) {
      const found = def.props.find(
        (p) => p.type === 'counter' && (p.lv ?? 0) === level && p.x === x && p.z === z,
      );
      if (!found) continue;
      const { w, d } = found,
        angle = w < d ? -Math.PI / 2 : 0;
      const width = Math.min(8.4, Math.max(w, d) * TILE * 0.561);
      list.push({
        x: (x + 0.5 * w) * TILE,
        y: level * STOREY,
        z: (z + 0.5 * d) * TILE,
        width,
        span: Math.max(w, d) * TILE,
        angle,
        text,
        index,
        ink: level === 2 ? 0x413b53 : index === 0 ? 0x8c2b21 : level === 1 ? 0x48534e : 0x204552,
      });
    }
  }
  cache.set(def, list);
  return list;
}
export const length = 6;
export const datum = 2.883;
export const underside: Model = {
  key: 'ward/canopy',
  detail: 15,
  radius: 5.48,
  build(near) {
    const f = new Construction(near, {}),
      h = datum,
      e = near ? 0.046 : 0;
    // Recessed lettering trays and a wide soffit.
    f.block(graphite, [0, h, 0], [5.877, 0.848, 0.51], e);
    f.block(coated(), [0, h, 0], [5.941, 0.771, 0.519], e);
    f.block(brushed, [0, h + 0.46, 0], [6, 0.131, 0.765], e);
    f.block(iron, [0, h - 0.413, 0], [6, 0.096, 0.698], near ? 0.036 : 0);
    f.block(rub, [0, h - 0.471, 0], [5.718, 0.047, 0.379]);
    f.block([0xcfeae0, M.tube], [0, h - 0.502, 0], [5.646, 0.037, 0.265], near ? 0.016 : 0);
    for (const s of sides) {
      f.block(iron, [s * 2.923, h, 0], [0.121, 0.963, 0.737], e);
      f.block(coated(), [s * 2.986, h, 0], [0.028, 0.654, 0.398]);
      const x = s * 2.18;
      f.block(iron, [x, 3.739, 0], [0.064, 0.828, 0.116], near ? 0.017 : 0);
      f.block(brushed, [x, 4.126, 0], [0.352, 0.101, 0.29], near ? 0.019 : 0);
      f.block(nickel, [x, 3.489, 0], [0.148, 0.216, 0.209], near ? 0.02 : 0);
      if (near) {
        for (const j of sides) {
          for (const k of sides) f.pin(nickel, s * 2.921, h + 0.351 * j, 0.372 * k, 0.022);
          f.block(iron, [x, h - 0.497, j * 0.148], [0.036, 0.08, 0.054], 0.009);
        }
        f.cord(
          rub,
          [
            [x, 3.425, 0.079],
            [x - 0.067, 3.49, 0.099],
            [x + 0.104, 3.816, 0.084],
            [x + 0.03, 4.12, 0],
          ],
          0.018,
        );
      }
    }
    if (near) {
      for (let j = 1; j < 14; j++)
        f.block(iron, [(j - 7) * 0.41, h - 0.528, 0], [0.024, 0.018, 0.31]);
      for (let s of sides) f.block(brushed, [0, h - 0.357, s * 0.29], [5.81, 0.019, 0.035]);
    }
    return f.g;
  },
};
