// The contents of a supply tarp are live pickups. The location of the
// station is permanent. Use the longest available strip for each public
// department, leaving the floor and exits completely clear.
import { STOREY, TILE } from '../../../shared/constants';
import { type ChapterDef } from '../../../shared/level';
import type { SupplyRun } from './refuge';
import { venues, type Venue } from '../realism/venues';
export interface Counter {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  site: Venue;
  aid: boolean;
  node: number;
  ceiling: number;
  row: SupplyRun;
}
const { floor, round, hypot, abs } = Math;
export function counters(def: ChapterDef, runs: SupplyRun[], ceiling: (n: number) => number) {
  const out: Counter[] = [];
  const sites = venues(def);
  for (const row of runs.slice().sort((a, b) => b.items.length - a.items.length)) {
    const { aid, dx: ax, dz: az, x, y, z } = row;
    if (row.items.length < 2) continue;
    const site = sites.get(row.items[0].n);
    if (
      !site ||
      out.some((c) => c.site === site && c.aid === aid) ||
      row.items.some((it) => sites.get(it.n) !== site)
    )
      continue;
    const lv = round(y / STOREY);
    if (site.lv !== lv) continue;
    place: for (const offset of [0.612, -0.23, 1.185]) {
      const wx = x + ax * offset,
        wz = z + az * offset;
      const rx = (site.x + site.w * 0.5) * TILE,
        rz = (site.z + site.d * 0.5) * TILE;
      // For a central run seen end-on, turn its hanging panel
      // toward the room if the wings still clear every edge.
      const turn =
        abs(az * (wx - rx) - ax * (wz - rz)) > abs(ax * (wx - rx) + az * (wz - rz)) * 1.26;
      for (const swap of turn ? [true, false] : [false]) {
        const dx = swap ? az : ax,
          dz = swap ? ax : az;
        const normal = dx * (wx - rx) + dz * (wz - rz) > 0 ? -1 : 1;
        const node = (u: number, v: number) =>
          (lv * def.H + floor(v / TILE)) * def.W + floor(u / TILE);
        const n = node(wx, wz),
          h = ceiling(n);
        if (h < 3.726) continue;
        let fits = true;
        for (const u of [-1.25, 0, 1.25])
          for (const v of [-0.497, 0.497]) {
            const k = node(wx + dz * u + dx * v, wz - dx * u + dz * v);
            if (
              sites.get(k) !== site ||
              def.propCell[k] ||
              def.ramp[k] ||
              def.doorCell[k] >= 0 ||
              abs(ceiling(k) - h) > 0.05
            )
              fits = false;
          }
        if (!fits || out.some((c) => c.site === site && hypot(c.x - wx, c.z - wz) < 5.25)) continue;
        if (def.lamps.some((l) => abs((l.y ?? 0) - y) < 0.4 && hypot(l.x - wx, l.z - wz) < 1.935))
          continue;
        out.push({
          x: wx,
          y,
          z: wz,
          dx: dx * normal,
          dz: dz * normal,
          site,
          aid,
          node: n,
          ceiling: h,
          row,
        });
        break place;
      }
    }
  }
  return out;
}
