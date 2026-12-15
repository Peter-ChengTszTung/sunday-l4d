// Departure and arrival footprints in metres. A barrier's low strips
// and the vehicle on them must agree about which end receives the load.
import { STOREY, TILE } from '../../shared/constants';
import { doorRole } from './door-plan';
import type { Ctx } from './worldkit';
import type { Door, DoorLook } from '../../shared/level';
export type Crossing = Exclude<DoorLook, 'container'> | 'wagon' | 'hoist';
export type Route = {
  d: Door;
  id: Crossing;
  x: number;
  z: number;
  base: number;
  len: number;
  width: number;
  dx: number;
  dz: number;
  yaw: number;
};
export function routes({ def, isWall }: Pick<Ctx, 'def' | 'isWall'>): Route[] {
  const { W, H } = def,
    WH = W * H,
    T = TILE;
  return def.doors
    .filter((d) => doorRole(d) === 'crossing')
    .map((d) => {
      const lv = d.lv ?? 0,
        base = lv * STOREY,
        alongX = d.x1 - d.x0 >= d.z1 - d.z0;
      const x = (d.x0 + d.x1 + 1) * T * 0.5,
        z = (d.z0 + d.z1 + 1) * T * 0.5;
      const len = (alongX ? d.x1 - d.x0 + 1 : d.z1 - d.z0 + 1) * T,
        width = (alongX ? d.z1 - d.z0 + 1 : d.x1 - d.x0 + 1) * T;
      // Where it goes: one door length along the long axis, toward the end that has the map's landing props beyond it (low
      // solid props laid there for it to come to rest on); failing that, toward the end with a wall beyond; failing that, +.
      // A landing spot is LOW props only (barriers, pallets, a crate or a barrel): a parked wagon, a van or a tank beyond the
      // door's end is something to keep clear of, never something to come to rest in.
      const LOW = new Set(['barrier', 'pallet', 'crate', 'barrel']);
      const propAt = (cx: number, cz: number): boolean =>
        cx >= 0 &&
        cz >= 0 &&
        cx < W &&
        cz < H &&
        !!def.propCell[lv * WH + cz * W + cx] &&
        def.props.some(
          (q) =>
            (q.lv ?? 0) === lv &&
            LOW.has(q.type) &&
            cx >= q.x &&
            cx < q.x + q.w &&
            cz >= q.z &&
            cz < q.z + q.d,
        );
      const tallAt = (cx: number, cz: number): boolean =>
        cx >= 0 &&
        cz >= 0 &&
        cx < W &&
        cz < H &&
        !!def.propCell[lv * WH + cz * W + cx] &&
        !propAt(cx, cz);
      const lo: [number, number] = alongX ? [d.x0 - 1, d.z0] : [d.x0, d.z0 - 1],
        hi: [number, number] = alongX ? [d.x1 + 1, d.z0] : [d.x0, d.z1 + 1];
      const pl = propAt(lo[0], lo[1]),
        ph = propAt(hi[0], hi[1]);
      // (Neither end marked: away from an end that has something tall standing just past it, then toward a wall, then +.)
      const sgn =
        pl !== ph
          ? pl
            ? -1
            : 1
          : tallAt(hi[0], hi[1]) && !tallAt(lo[0], lo[1])
            ? -1
            : tallAt(lo[0], lo[1]) && !tallAt(hi[0], hi[1])
              ? 1
              : isWall(lo[0], lo[1], lv) && !isWall(hi[0], hi[1], lv)
                ? -1
                : 1;

      const dx = alongX ? sgn * len : 0,
        dz = alongX ? 0 : sgn * len;
      const id: Crossing =
        d.look === 'container' ? (def.id === 'ch5a' ? 'hoist' : 'wagon') : d.look!;
      return { d, x, z, base, len, width, dx, dz, id, yaw: Math.atan2(dx, dz) };
    });
}

export function landing(r: Route, x: number, y: number, z: number) {
  return (
    Math.abs(r.base - y) < 0.01 &&
    Math.abs(x - r.x - r.dx) < (r.dx ? r.len : r.width) * 0.5 &&
    Math.abs(z - r.z - r.dz) < (r.dx ? r.width : r.len) * 0.5
  );
}
