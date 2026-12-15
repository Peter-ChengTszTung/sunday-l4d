import type { Geo } from '../geo';
import { Forge } from './forge';

/** Builders normally emit a merged mesh for parked vehicles. A live one
 * asks for spinning parts separately, already recentered on local X. */
export type AxleSink = (g: Geo, height: number, fore: number, radius: number) => void;
export function axle(f: Forge, y: number, z: number, r: number, take: AxleSink) {
  const { pos } = f.g;
  for (let i = 0; i < pos.length; i += 3) {
    pos[i + 1] -= y;
    pos[i + 2] -= z;
  }
  take(f.g, y, z, r);
}
