import type { Ctx } from '../worldkit';
import { TILE } from '../../../shared/constants';
import { F, type Prop } from '../../../shared/level';

export type Portal = { w: number; d: number; bearing: number };
/** Four individually solid footprints share one overhead machine. Resolve
 * their corners and water side once when a level is assembled. */
export function portals({ def, floorOf }: Pick<Ctx, 'def' | 'floorOf'>) {
  const posts = def.props.filter((p) => p.look === 'crane' && p.type === 'pillar');
  const frame = new Map<Prop, Portal>();
  for (const p of posts) {
    const same = posts.filter(
      (q) => p !== q && p.w === q.w && p.d === q.d && (q.lv ?? 0) === (p.lv ?? 0),
    );
    const close = (axis: 'x' | 'z') =>
      same
        .filter((q) => q[axis === 'x' ? 'z' : 'x'] === p[axis === 'x' ? 'z' : 'x'])
        .map((q) => q[axis] - p[axis])
        .sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    const w = close('x'),
      d = close('z');
    if (!(
      w > 0 &&
      d > 0 &&
      w <= 25 &&
      d <= 25 &&
      same.some((q) => q.x === p.x + w && q.z === p.z + d)
    ))
      continue;
    const x = Math.floor(p.x + (w + p.w) / 2),
      z = Math.floor(p.z + (d + p.d) / 2);
    let bearing = 0,
      best = 25;
    for (const [u, v] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]) {
      for (let i = 1; i < best; i++) {
        const a = x + u * i,
          b = z + v * i;
        if (a < 0 || b < 0 || a >= def.W || b >= def.H || floorOf(a, b) === F.WATER) {
          bearing = Math.atan2(u, v);
          best = i;
          break;
        }
      }
    }
    frame.set(p, { w: w * TILE, d: d * TILE, bearing });
  }
  return frame;
}
