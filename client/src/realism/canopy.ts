// The same world-space rectangle locates the pitch, the downlights,
// the weather cover and the supports. The base storey belongs to the
// people below it, not the elevation of the metal sheeting itself.
import { F, type ChapterDef, type Deco } from '../../../shared/level';
import { STOREY } from '../../../shared/constants';
import { shedBays } from '../shed';
export type RoofType = 'stop' | 'station' | 'platform' | 'pumps' | 'pier' | 'band' | 'loading';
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
// Search the rim of a newly stamped shelter. Favour the nearest existing
// collision or a wall edge. A freestanding support must never claim a lane.
function edgeSupports(def: ChapterDef, lv: number, x: number, z: number, x1: number, z1: number) {
  const { W, H } = def;
  const result: OpenRoof['posts'] = [];
  const targets: OpenRoof['posts'] = [];
  const bays = Math.ceil((x1 - x) / 12);
  for (let i = 0; i <= bays; i++) {
    const u = x + 0.29 + ((x1 - x - 0.58) * i) / bays;
    targets.push([u, z + 0.27], [u, z1 - 0.27]);
  }
  for (const [u, v] of targets) {
    let best: [number, number] | undefined;
    let distance = 4.75;
    for (let tz = Math.max(0, Math.floor(z / 2)); tz <= Math.min(H - 1, Math.floor(z1 / 2)); tz++)
      for (
        let tx = Math.max(0, Math.floor(x / 2));
        tx <= Math.min(W - 1, Math.floor(x1 / 2));
        tx++
      ) {
        const k = (lv * H + tz) * W + tx;
        if (
          def.floor[k] === F.NONE ||
          def.floor[k] === F.WATER ||
          def.doorCell[k] >= 0 ||
          def.ramp[k]
        )
          continue;
        const fit = (a: number, b: number) => {
          if (a < x + 0.081 || a > x1 - 0.081 || b < z + 0.081 || b > z1 - 0.081) return;
          const edge = Math.min(a - x, x1 - a, b - z, z1 - b);
          if (edge > 1.86 || result.some(([p, q]) => Math.hypot(a - p, b - q) < 3.15)) return;
          const s = Math.hypot(a - u, b - v) + 0.36 * edge;
          if (s < distance) {
            distance = s;
            best = [a, b];
          }
        };
        const west = 2 * tx + 0.107,
          east = 2 * tx + 1.893,
          north = 2 * tz + 0.107,
          south = 2 * tz + 1.893;
        if (def.propCell[k]) {
          for (const a of [west, east]) for (const b of [north, south]) fit(a, b);
        } else {
          const a = Math.max(west, Math.min(east, u)),
            b = Math.max(north, Math.min(south, v));
          const solid = (n: number) => def.floor[n] === F.NONE && !def.air[n];
          if (solid(k - 1)) fit(west, b);
          if (solid(k + 1)) fit(east, b);
          if (solid(k - W)) fit(a, north);
          if (solid(k + W)) fit(a, south);
        }
      }
    if (best) result.push(best);
  }
  return result;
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
      a.style === 'truss' || a.style === 'depot'
        ? 'station'
        : w < 4
          ? 'stop'
          : def.id === 'ch6b'
            ? w > 25
              ? 'loading'
              : 'band'
            : def.id === 'ch6a'
              ? 'pier'
              : def.id === 'ch1'
                ? 'platform'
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

      case 'station': {
        colour = 0x385f5e;
        posts.push(...edgeSupports(def, lv, x, z, x1, z1));
        const { bays, center } = shedBays(x, z, w, d);
        for (let i = 0; i < bays; i++) {
          const [px, pz] = center(i);
          const k = (lv * def.H + Math.floor(pz / 2)) * def.W + Math.floor(px / 2);
          if (def.floor[k] !== F.NONE && !def.ramp[k] && def.doorCell[k] < 0 && !def.propCell[k])
            lamps.push([px, pz, 0.635]);
        }
        break;
      }
      case 'platform': {
        colour = 0x365d69;
        posts.push(...edgeSupports(def, lv, x, z, x1, z1));
        // A stair headhouse takes its load on the flanking masonry.
        for (const u of [0.25, 0.75]) {
          const px = x + u * w;
          const pz = z + d * 0.41;
          const k = (lv * def.H + Math.floor(pz / 2)) * def.W + Math.floor(px / 2);
          if (def.floor[k] !== F.NONE && !def.ramp[k] && def.doorCell[k] < 0 && !def.propCell[k])
            lamps.push([px, pz, 0.546]);
        }
        break;
      }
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

/** Weather sprites wrap along a 26 m square. Only its intersection with
 * the roof plan needs vertex uniforms. Keep the fourth slot free when
 * only three roofs are in range, including after an abrupt camera jump. */
export const RAIN_SPAN = 26;
export const RAIN_SLOTS = 4;
export const RAIN_PAD = 0.18;
export function rainCover(list: readonly OpenRoof[]) {
  const boxes = new Float32Array(4 * RAIN_SLOTS),
    tops = new Float32Array(RAIN_SLOTS);
  const reach = RAIN_SPAN / 2 + RAIN_PAD;
  const update = (x: number, z: number) => {
    let i = 0;
    for (const a of list) {
      if (x < a.x - reach || x > a.x1 + reach || z < a.z - reach || z > a.z1 + reach) continue;
      if (i === RAIN_SLOTS) throw Error('Rain shelter uniforms exhausted at ' + [x, z]);
      boxes.set([a.x - RAIN_PAD, a.z - RAIN_PAD, a.x1 + RAIN_PAD, a.z1 + RAIN_PAD], 4 * i);
      tops[i++] = a.y;
    }
    boxes.fill(0, 4 * i);
    tops.fill(0, i);
    return i;
  };
  return { boxes, tops, update };
}
