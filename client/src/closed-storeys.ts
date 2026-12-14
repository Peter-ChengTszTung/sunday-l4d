import { CEIL_H, STOREY } from '../../shared/constants';
import { F, type RampDir, type Rect } from '../../shared/level';
import type { Ctx, Storeys } from './worldkit';

export const DOOR_MIN = 2.2;
/** How high above its floor a side door's frame ends on a full-height wall: the ceiling (hung 3 cm low under a storey). */
export const sideDoorTop = (levels: number): number => CEIL_H - (levels > 1 ? 0.03 : 0);
const DIR_OF: Record<RampDir, number> = { '+x': 0, '-x': 1, '+z': 2, '-z': 3 };

/**
 * The world as it looks while every burst-room door is shut, for whatever draws walls, their shadows and the
 * light on them (arch.ts, ground.ts, atmo.ts): a real door's tiles are carved floor, a look-alike's are
 * wall, and nothing drawn may know the difference. Here both are wall.
 * - `S`: `ctx.S`, but with each real door tile a wall as tall as the wall it was cut from (the lintel over it,
 *   where the level has one). `ctx.S` itself stays as it is: culling counts those tiles as open.
 * - `door`: 1 on the nodes of real door tiles.
 * - `cut`: per wall node and direction (index `node * 4 + dir`, +x -x +z -z), how far up from the storey's
 *   floor that face is left out, 0 for an ordinary face. The door's frame hides the wall up to its top, so the
 *   face it hangs on starts just under there, real or fake; a real door tile's other faces (across its
 *   passage) are left out up to the ceiling, and the one at its back up to the door's top (a lintel is left).
 * - `topOf`: how high above its floor the frame of a door on tiles `r` of storey `lv` ends: the ceiling, or just
 *   under the top of the wall where that is lower (a hut, a yard wall), so no door stands taller than its wall.
 */
export interface Closed {
  S: Storeys;
  door: Uint8Array;
  cut: Float32Array;
  topOf(r: Rect, lv: number): number;
}
const closedOf = new WeakMap<Storeys, Closed>();
export function closedStoreys(ctx: Pick<Ctx, 'S' | 'def' | 'W'>): Closed {
  let out = closedOf.get(ctx.S);
  if (out) return out;
  const { def } = ctx,
    { levels, WH, look } = ctx.S,
    N = WH * levels;
  const wall = Uint8Array.from(ctx.S.wall),
    base = Float32Array.from(ctx.S.base),
    top = Float32Array.from(ctx.S.top);
  const door = new Uint8Array(N),
    cut = new Float32Array(N * 4);
  const cols = new Set<number>();
  const faceOf = (d: (typeof def.doors)[number]): RampDir =>
    def.bursts?.find((b) => b.door === d.id)?.face ?? (d.x1 - d.x0 >= d.z1 - d.z0 ? '+z' : '+x');
  for (const d of def.doors)
    if (d.kind === 'side')
      for (let z = d.z0; z <= d.z1; z++)
        for (let x = d.x0; x <= d.x1; x++) {
          door[(d.lv ?? 0) * WH + z * ctx.W + x] = 1;
          cols.add(z * ctx.W + x);
        }
  // The wall stacks of those columns again (worldkit.ts `storeysOf`), with the door tiles standing in them.
  const solid = (n: number) => door[n] === 1 || (def.floor[n] === F.NONE && !def.air[n]);
  for (const c of cols) {
    for (let k = 0; k < levels; k++) {
      wall[k * WH + c] = 0;
      base[k * WH + c] = 0;
      top[k * WH + c] = 0;
    }
    for (let k = 0; k < levels;) {
      const n = k * WH + c;
      if (!(solid(n) && (k === 0 || def.wallH[n] > 0 || door[n]))) {
        k++;
        continue;
      }
      // A door tile takes the wall above it (its lintel) into its stack, and joins the wall it stands on.
      let j = k + 1;
      while (
        j < levels &&
        solid(j * WH + c) &&
        (def.wallH[j * WH + c] === 0 || door[j * WH + c] || door[(j - 1) * WH + c])
      )
        j++;
      // Its height: the topmost authored one. A door tile's own counts only at the top of the stack (under a
      // lintel it is the lintel's), and there it reaches at least its ceiling.
      let h = 0;
      for (let i = k; i < j; i++) {
        const m = i * WH + c,
          own = def.wallH[m];
        if (!door[m]) {
          if (own > 0) h = own;
        } else if (i === j - 1) h = own > i * STOREY ? own : (i + 1) * STOREY;
      }
      const t = j < levels ? Math.min(h, j * STOREY) : h;
      for (let i = k; i < j; i++) {
        wall[i * WH + c] = 1;
        base[i * WH + c] = k * STOREY;
        top[i * WH + c] = t;
      }
      k = j;
    }
  }
  const full = sideDoorTop(levels);
  const topOf = (r: Rect, lv: number): number => {
    let h = full;
    for (let z = r.z0; z <= r.z1; z++)
      for (let x = r.x0; x <= r.x1; x++) {
        const n = lv * WH + z * ctx.W + x;
        if (wall[n] && top[n] - lv * STOREY < CEIL_H - 0.001)
          h = Math.min(h, top[n] - lv * STOREY - 0.02);
      }
    return Math.max(DOOR_MIN, h);
  };
  for (const d of def.doors) {
    if (d.kind !== 'side') continue;
    const lv = d.lv ?? 0,
      fd = DIR_OF[faceOf(d)],
      under = topOf(d, lv) - 0.05;
    for (let z = d.z0; z <= d.z1; z++)
      for (let x = d.x0; x <= d.x1; x++)
        for (let di = 0; di < 4; di++)
          cut[(lv * WH + z * ctx.W + x) * 4 + di] = di >> 1 === fd >> 1 ? under : CEIL_H;
  }
  for (const f of def.fakeDoors ?? []) {
    const lv = f.lv ?? 0,
      under = topOf(f, lv) - 0.05;
    for (let z = f.z0; z <= f.z1; z++)
      for (let x = f.x0; x <= f.x1; x++)
        cut[(lv * WH + z * ctx.W + x) * 4 + DIR_OF[f.face]] = under;
  }
  closedOf.set(ctx.S, (out = { S: { levels, WH, wall, base, top, look }, door, cut, topOf }));
  return out;
}
