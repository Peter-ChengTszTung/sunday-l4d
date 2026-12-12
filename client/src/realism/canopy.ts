// The same world-space rectangle locates the pitch, the downlights,
// the weather cover and the supports. The base storey belongs to the
// people below it, not the elevation of the metal sheeting itself.
import type { ChapterDef, Deco } from '../../../shared/level';
import { STOREY } from '../../../shared/constants';
export type RoofType = 'stop' | 'station' | 'pumps' | 'pier' | 'band' | 'loading';
export interface OpenRoof {
  x: number;
  z: number;
  x1: number;
  z1: number;
  y: number;
  lv: number;
  kind: RoofType;
  shade: number;
  colour: number;
  posts: [number, number][];
  lamps: [number, number, number][];
}
const cache = new WeakMap<ChapterDef, Map<Deco, OpenRoof>>();
export function canopies(def: ChapterDef) {
  const known = cache.get(def);
  if (known) return known;
  const map = new Map<Deco, OpenRoof>();
  for (const a of def.decos) {
    if (
      a.kind !== 'canopy' ||
      a.x1 === undefined ||
      a.z1 === undefined ||
      a.x1 === a.x ||
      a.z1 === a.z
    )
      continue;
    const x = Math.min(a.x, a.x1),
      x1 = Math.max(a.x, a.x1);
    const z = Math.min(a.z, a.z1),
      z1 = Math.max(a.z, a.z1),
      y = a.y;
    const w = x1 - x,
      d = z1 - z;
    const lv = Math.max(0, Math.floor((y - 2.32) / STOREY));
    const kind: RoofType =
      w < 4
        ? 'stop'
        : def.id === 'ch6b'
          ? w > 25
            ? 'loading'
            : 'band'
          : def.id === 'ch6a'
            ? 'pier'
            : def.id === 'ch1'
              ? 'station'
              : 'pumps';
    const posts: OpenRoof['posts'] = [];
    const lamps: OpenRoof['lamps'] = [];
    const set = (u: number, v: number, power = 0.512) => lamps.push([x + w * u, z + d * v, power]);
    const frame = (x0: number, x2: number, z0: number, z2: number) => {
      for (const a of [x0, x2]) for (const b of [z0, z2]) posts.push([a, b]);
    };
    let colour = 0x455251;
    switch (kind) {
      case 'stop':
        // Narrow back of the bench, on the building side.
        posts.push([x1 - 0.116, z + 0.177], [x1 - 0.116, z1 - 0.177]);
        set(0.41, 0.54, 0.411);
        colour = 0x335958;
        break;
      case 'pumps':
        // Existing collision pillars extend up to the underside.
        colour = def.id === 'ch3' ? 0x89642f : 0x2d485d;
        if (w < 14) {
          set(0.5, 0.49, 0.738);
        } else for (const i of [0.18, 0.49, 0.82]) for (const j of [0.23, 0.77]) set(i, j, 0.35);
        break;
      case 'station':
        colour = 0x385f5e;
        // Cantilevers fasten to the warehouse along its back wall and
        // to the two end walls, outside the drive-through roll-up door.
        for (const t of [165, 178, 194, 210, 223, 236]) posts.push([t, z1 - 0.091]);
        posts.push([x1 - 0.068, z + 0.377]);
        for (const i of [0.087, 0.26, 0.499, 0.691, 0.864])
          set(i, 0.063, i === 0.499 ? 0.228 : 0.619);
        set(0.646, 0.372, 0.816);
        for (const i of [0.133, 0.362, 0.63, 0.904]) set(i, 0.826, 0.497);
        break;
      case 'band':
        colour = 0x794637;
        frame(x + 0.125, x1 - 0.125, z + 0.125, z1 - 0.125);
        for (const i of [0.25, 0.75]) for (const j of [0.25, 0.75]) set(i, j + 0.057, 0.427);
        break;
      case 'pier':
        colour = 0x395955;
        // Outside the open through-lanes on both sides. Tie the canopy
        // above the occupied counter, bench and barrel footprints.
        posts.push(
          [x + 0.2, z + 0.188],
          [x1 + 0.104, z + 0.188],
          [x + 0.2, z1 - 0.123],
          [x1 - 2.294, z1 - 0.123],
        );
        for (const i of [0.246, 0.742]) for (const j of [0.253, 0.747]) set(i, j, 0.271);
        break;
      case 'loading':
        colour = 0x366062;
        frame(x + 0.104, x1 - 0.104, z + 0.119, z1 - 0.119);
        for (const i of [0.13, 0.54, 0.849]) set(i, 0.219, 0.389);
        for (const j of [0.484, 0.745]) set(0.201, j, 0.508);
        for (const i of [0.275, 0.611, 0.851]) set(i, 0.891, 0.264);
        break;
    }
    map.set(a, {
      x,
      z,
      x1,
      z1,
      lv,
      kind,
      y,
      colour,
      posts,
      lamps,
      shade: kind === 'stop' ? 0.562 : kind === 'pumps' ? 0.394 : 0.311,
    });
  }
  cache.set(def, map);
  return map;
}
export function shelterAt(list: OpenRoof[], x: number, y: number, z: number) {
  return list.find(
    (r) =>
      x >= r.x - 0.31 &&
      x <= r.x1 + 0.31 &&
      z >= r.z - 0.31 &&
      z <= r.z1 + 0.31 &&
      y < r.y &&
      y >= r.lv * STOREY - 0.11,
  );
}
