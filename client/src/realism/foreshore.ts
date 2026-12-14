// Physical banks are additions on the water side of the existing solid
// boundary. The walkable plane, heights and gameplay ray casts are unchanged.
import { F } from '../../../shared/level';
import { TILE } from '../../../shared/constants';
import type { Geo } from '../geo';

const { abs, hypot, min, max, sin, cos } = Math;
type At = (x: number, z: number) => number;
const bare = (f: number) => f === F.DIRT || f === F.GRASS;
import { WATER_Y } from '../water-level';

export function inlet(floor: At, x: number, z: number, tide = WATER_Y) {
  // Length of the fall in the first wet cell. Corner cells sample
  // diagonal dry ground too, so bends are round and chunks meet.
  const points: number[] = [];
  let grass = true;
  for (let i = x - 1; i <= x + 1; i++)
    for (let j = z - 1; j <= z + 1; j++) {
      const f = floor(i, j);
      if (!bare(f)) continue;
      points.push((i + 0.5) * TILE, (j + 0.5) * TILE);
      if (f === F.DIRT) grass = false;
    }
  if (!points.length) return null;
  const depth = (px: number, pz: number) => {
    let d = TILE;
    const h = 0.5 * TILE;
    for (let i = 0; i < points.length; i += 2) {
      const a = max(0, abs(px - points[i]) - h),
        b = max(0, abs(pz - points[i + 1]) - h);
      d = min(d, hypot(a, b));
    }
    const a =
      sin(0.47 * px + 0.71 * pz) +
      0.49 * sin(1.9 * px - 0.98 * pz) +
      0.24 * cos(5.31 * px + 4.81 * pz);
    const b = cos(0.214 * px - 0.188 * pz);
    const factor = 0.342 + 0.082 * a + 0.071 * b;
    return d * (1 - Math.exp(-6 * d)) * max(0.178, factor) + 0.145 * d * d;
  };
  const n = 12,
    step = TILE / n;
  return (geo: Geo, water: Geo, u: number, v: number) => {
    const top = geo.pos.length / 3,
      wet = water.pos.length / 3;
    const tags = (geo.finish ??= []);
    // The material ID for the substrate survives even though the light
    // map underneath the water describes it as a water tile.
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const px = x * TILE + i * step,
          pz = z * TILE + j * step;
        const d = depth(px, pz);
        const dx = depth(px + 0.03, pz) - depth(px - 0.03, pz),
          dz = depth(px, pz + 0.03) - depth(px, pz - 0.03);
        const w = 1 / hypot(0.06, dx, dz);
        const ix = top + j * (n + 1) + i;
        geo.pos.push(px, -d, pz);
        geo.nor.push(dx * w, 0.06 * w, dz * w);
        tags[ix] = grass ? F.GRASS : F.DIRT;
        geo.uv.push(u, v);
        water.pos.push(px, tide, pz);
        water.col.push(max(0, 1 - d), max(0, 1 - d), 0);
        if (i === 0 || j === 0) continue;
        const here = ix - (n + 1) - 1;
        // Omit submerged faces from the dry draw if even the lowest
        // displaced wave trough cannot reach them.
        if (
          max(
            geo.pos[ix * 3 + 1],
            geo.pos[here * 3 + 1],
            geo.pos[(ix - 1) * 3 + 1],
            geo.pos[(here + 1) * 3 + 1],
          ) >
          tide - 0.104
        )
          geo.idx.push(here, ix - 1, ix, here, ix, here + 1);
        const a = here - top + wet;
        water.idx.push(a, a + n + 1, a + n + 2, a, a + n + 2, a + 1);
      }
  };
}

/** Natural ground can carry an incoming tide in its unused polish
 * channel. Distances are evaluated in metres at the atlas sample centre.
 * Use a max blend so a concave beach stays equally wet around a corner. */
export function saltLine(
  data: Uint8Array,
  width: number,
  w: number,
  h: number,
  cells: number,
  look: ArrayLike<number>,
) {
  const run = 5,
    pad = Math.ceil((run * cells) / TILE);
  const water = (x: number, z: number) =>
    x >= 0 && x < w && z >= 0 && z < h && look[z * w + x] === F.WATER;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (!water(i, j)) continue;
      if (water(i - 1, j) && water(i + 1, j) && water(i, j - 1) && water(i, j + 1)) continue;
      const x0 = i * cells,
        z0 = j * cells;
      // The last half texel on shore is linearly filtered against
      // the neighbouring wet cell. Carry its dampness across the join.
      for (let y = z0; y < z0 + cells; y++)
        for (let x = x0; x < x0 + cells; x++) data[2 * (y * width + x) + 1] = 226;
      for (let z = max(0, z0 - pad); z < min(h * cells, z0 + cells + pad); z++)
        for (let x = max(0, x0 - pad); x < min(w * cells, x0 + cells + pad); x++) {
          const f = look[Math.floor(z / cells) * w + Math.floor(x / cells)];
          if (!bare(f)) continue;
          const dx = max(0, x0 - x - 0.5, x + 0.5 - x0 - cells),
            dz = max(0, z0 - z - 0.5, z + 0.5 - z0 - cells);
          const a = 1 - (hypot(dx, dz) * TILE) / (cells * run);
          const index = 2 * (z * width + x) + 1;
          data[index] = max(data[index], Math.round(216 * a));
        }
    }
}
