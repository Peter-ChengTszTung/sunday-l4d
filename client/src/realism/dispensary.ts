import type { Counter } from '../dressing/counters';
import type { Geo } from '../geo';
import { aabb } from '../worldkit';
import { rgb, type V3 } from '../gfx';
import { MEDIC, STORES } from './plaque';
import { facade } from './city';
/** A reversible enamel tray, suspended from the deck by two spring-loaded
 * straps. The tray and both faces use the room's existing draw lists. */
export function dispensary(b: Counter, walls: Geo, flat: Geo) {
  const { x, y, z, dx, dz } = b;
  const bottom = b.ceiling - 1.574,
    top = bottom + 0.752;
  const { min, max } = Math;
  const p = (u: number, h: number, v: number) => [x + u * dz + dx * v, y + h, z - u * dx + dz * v];
  function box(c: number, u: number, h: number, v: number, w: number, t: number, d: number) {
    const a = p(u - w / 2, h - t / 2, v - d / 2),
      q = p(u + w / 2, h + t / 2, v + d / 2);
    aabb(
      walls,
      rgb(c),
      min(a[0], q[0]),
      a[1],
      min(a[2], q[2]),
      max(a[0], q[0]),
      q[1],
      max(a[2], q[2]),
    );
  }
  const color = b.aid ? 0x285852 : 0x554539;
  const metal = 0x474746;
  box(metal, 0, top - 0.376, 0, 2.19, 0.752, 0.143);
  box(0x222623, 0, top - 0.376, 0, 2.12, 0.71, 0.163);
  box(color, 0, top - 0.019, 0, 2.238, 0.061, 0.248);
  box(metal, 0, bottom + 0.018, 0, 2.226, 0.048, 0.202);
  box(b.aid ? 0xd6efdf : 0xffdb96, 0, bottom - 0.026, 0, 1.537, 0.043, 0.152);
  for (const k of [-1, 1]) {
    const u = 0.875 * k;
    box(0x262725, u, (b.ceiling + top) * 0.5, 0, 0.026, b.ceiling - top, 0.033);
    box(0x919387, u, b.ceiling - 0.116, 0, 0.043, 0.192, 0.049);
    box(metal, u, b.ceiling - 0.031, 0, 0.208, 0.035, 0.117);
    box(metal, u, top + 0.07, 0, 0.069, 0.124, 0.067);
    box(0x353739, u, top + 0.159, 0, 0.038, 0.075, 0.044);
    box(0x45443c, k * 1.095, bottom + 0.379, 0, 0.049, 0.747, 0.181);
    const normal: V3 = [k * dx, 0, k * dz];
    const frame = facade(flat, normal, (u, h, o) => p(-k * u, h, k * o), 0);
    frame(b.aid ? MEDIC : STORES, -1.037, 1.037, bottom + 0.049, top - 0.061, 0.084);
  }
}
