// What a place looks like beyond its floor type: named areas (a pizzeria, a parking garage, a fish market)
// read from the chapter's floor labels, the buildings that get a look of their own (a stone city hall, a log
// cabin, a suburban house under one gabled roof), and how high a room's ceiling can be under the walls round it.
//
// Grid passes over the level and nothing else: no rendering imports, so arch.ts draws from it and ground.ts,
// world.ts, dressing.ts, cull.ts and the dev scripts can ask the same questions and get the same answers.
// Every pass takes the wall grid it should believe. Pass `closedStoreys(ctx).S` (sidedoors.ts): there a burst
// room's door tiles are wall like its look-alikes', so nothing here can tell the two apart.
import { CEIL_H, STOREY } from '../../shared/constants';
import { F, WALL, isIndoor, hash2, type ChapterDef, type Prop } from '../../shared/level';

/** The wall facts these passes read (worldkit.ts `Storeys` fits). */
export interface Grid {
  levels: number;
  WH: number;
  wall: Uint8Array;
  base: Float32Array;
  top: Float32Array;
  look: Uint8Array;
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

// ---------------------------------------------------------------------------------------- named areas
export type CeilKind = 'tile' | 'concrete' | 'dark' | 'timber';
export type FloorPattern =
  | 'checker'
  | 'terracotta'
  | 'terrazzo'
  | 'epoxy_garage'
  | 'platform_tactile'
  | 'roof_membrane';
/**
 * The look of a named area's rooms. Walls and ceiling are drawn by arch.ts; `floor`, `floorPattern`, `drains` and `pillar` are
 * for the floor and prop builders (ground.ts, world.ts), which own those surfaces.
 */
export interface AreaStyle {
  name: string;
  /** Wall above the dado rail. */ wallHi?: number;
  /** The dado (wainscot) below it; a darker `wallHi` when absent. */ wallLo?: number;
  /** The dado rail. */ rail?: number;
  /** ...striped black as a hazard line. */ hazard?: boolean;
  /** A signage strip round the upper wall. */ strip?: number;
  ceil?: CeilKind;
  ceilColor?: number;
  floor?: number;
  /** Optional rich procedural indoor floor pattern (ground.ts). */ floorPattern?: FloorPattern;
  /** Drain lines on the floor (a wet market). */ drains?: boolean;
  /** Painted parking-bay stall lines and drive-aisle dashes (a parking garage). */ parking?: boolean;
  pillar?: number;
}
/** Index 0 is "no area". */
export const AREA_STYLES: AreaStyle[] = [
  { name: 'none' },
  {
    name: 'pizzeria',
    wallLo: 0xb84c3e,
    wallHi: 0xf4e3c3,
    rail: 0xffeccf,
    ceil: 'timber',
    floor: 0xb86f54,
    floorPattern: 'terracotta',
  },
  { name: 'laundry', wallHi: 0x7fd0d8, rail: 0xf2fbff },
  {
    name: 'diner',
    wallHi: 0x5ff2e0,
    wallLo: 0x2fa89c,
    rail: 0xfff1e0,
    ceil: 'timber',
    ceilColor: 0xe6decb,
    floor: 0xede8dc,
    floorPattern: 'checker',
  },
  {
    name: 'garage',
    wallHi: 0x8a87a6,
    wallLo: 0x6a6788,
    ceil: 'concrete',
    floor: 0x4a4766,
    floorPattern: 'epoxy_garage',
    parking: true,
    pillar: 0x9a94c0,
  },
  { name: 'underpass', wallHi: 0x7d7a94, wallLo: 0x5f5c78, ceil: 'concrete' },
  { name: 'plant', wallHi: 0x3f5560, wallLo: 0x33464f, rail: 0xf2c14e, hazard: true, ceil: 'dark' },
  { name: 'lab', ceil: 'dark' },
  {
    name: 'fish market',
    wallLo: 0x2f7f86,
    wallHi: 0xe8f0f0,
    rail: 0xf2fbff,
    ceil: 'concrete',
    floor: 0xb8c8cc,
    drains: true,
  },
  { name: 'industrial', ceil: 'concrete' },
  {
    name: 'sleep clinic',
    wallHi: 0x6a4fa8,
    wallLo: 0x54408a,
    rail: 0xd8c6ff,
    strip: 0xff7ac8,
    floor: 0xd8c6ff,
  },
  { name: 'cineplex', ceil: 'concrete', ceilColor: 0x2a2440 },
  {
    name: 'aquarium',
    wallHi: 0x1e4d6b,
    wallLo: 0x16324a,
    rail: 0x4fd4f0,
    strip: 0x9bf6ff,
    ceil: 'dark',
    floor: 0xb8dce8,
    drains: true,
  },
  {
    name: 'mirrorhouse',
    wallHi: 0x6b52c9,
    wallLo: 0x2e2166,
    rail: 0xf7b2d9,
    strip: 0x2bb3c2,
    ceil: 'dark',
    floor: 0x2e264d,
  },
  {
    name: 'pavilion',
    wallHi: 0xffd6e3,
    wallLo: 0xd8b8c8,
    rail: 0xfff3b0,
    strip: 0xf08fb2,
    ceil: 'timber',
    floor: 0xd4c2d8,
  },
  {
    name: 'boardwalk_shop',
    wallHi: 0xfff3d6,
    wallLo: 0xffd6e3,
    rail: 0x2bb3c2,
    strip: 0xf08fb2,
    ceil: 'timber',
  },
  {
    name: 'arcade',
    wallHi: 0x2a214a,
    wallLo: 0x1d1638,
    rail: 0xf08fb2,
    strip: 0x2bb3c2,
    ceil: 'dark',
    floor: 0x342a5c,
  },
  // Chapter 6b (Daydream: Snoozeland)
  {
    name: 'haunted',
    wallHi: 0x3b2854,
    wallLo: 0x241738,
    rail: 0xc9a04a,
    strip: 0x9bf6ff,
    ceil: 'dark',
    floor: 0x2a1f3d,
  },
  {
    name: 'wardrobe',
    wallHi: 0xf4dce8,
    wallLo: 0x5f4b78,
    rail: 0xffd43b,
    strip: 0xf08fb2,
    ceil: 'timber',
    floor: 0x4b3f66,
  },
  {
    name: 'office',
    wallHi: 0xebe8f2,
    wallLo: 0xc2bfd6,
    rail: 0xdfe2ef,
    ceil: 'concrete',
  },
  {
    name: 'retail',
    wallHi: 0xf4eee2,
    wallLo: 0xd9cbb8,
    rail: 0xfff3e0,
  },
  // Chapter 1 revamp bespoke interior themes (avoiding Ch6b pastel pavilion bleed)
  {
    name: 'food_court',
    wallHi: 0xeadac4,
    wallLo: 0x6d5248,
    rail: 0xf2c14e,
    strip: 0xd95f4a,
    ceil: 'timber',
    floor: 0xd4bfa8,
    floorPattern: 'terrazzo',
  },
  {
    name: 'ferry_terminal',
    wallHi: 0xe6ecf2,
    wallLo: 0x2e4a6b,
    rail: 0xd8a84a,
    strip: 0x4fd4f0,
    ceil: 'timber',
    floor: 0xbac4d0,
    floorPattern: 'terrazzo',
  },
  {
    name: 'library_hall',
    wallHi: 0xefe2ca,
    wallLo: 0x6b4735,
    rail: 0xd4a95a,
    ceil: 'timber',
    floor: 0x9c7250,
  },
  {
    name: 'depot_bay',
    wallHi: 0x6c7388,
    wallLo: 0x3b4054,
    rail: 0xffc83d,
    hazard: true,
    ceil: 'concrete',
    floor: 0x55586c,
    floorPattern: 'platform_tactile',
    drains: true,
  },
  {
    name: 'safe_room',
    wallHi: 0xead5b2,
    wallLo: 0x8a5b44,
    rail: 0xf4c95d,
    ceil: 'timber',
    floor: 0xd6ae76,
  },
  // Warm cream & transit-teal interior paneling for walkable bus shells (e.g. Hospital Shuttle No. 4)
  {
    name: 'bus_cabin',
    wallHi: 0xeee8d8,
    wallLo: 0x3b8f88,
    rail: 0xe8c776,
    ceil: 'dark',
    ceilColor: 0xcbc7dc,
    floor: 0x62667a,
  },
  // Back-alley zone tag: suppresses glowing retail mall shopfronts & awnings on flanking walls (`a1_29`–`33` Crust Alley!)
  { name: 'alley' },
];
const STYLE_ID: Record<string, number> = Object.fromEntries(AREA_STYLES.map((s, i) => [s.name, i]));

/**
 * A floor label that names an area. The area is the room the label lies in (or the nearest one within `seed`
 * tiles of it): the connected indoor floor of one type on the label's storey, no further than `r` tiles from
 * the label. Safe rooms keep their own look. Earlier rules win.
 */
interface AreaRule {
  /** Chapter id, or any. */ ch?: string;
  re: RegExp;
  style: string;
  seed?: number;
  r?: number;
}
const AREA_RULES: AreaRule[] = [
  { ch: 'ch1', re: /^TONY'S PIZZA$/, style: 'pizzeria' },
  { ch: 'ch1', re: /LATHER LAUNDRY|SUDS & BUBBLES/, style: 'laundry' },
  { re: /\bDINER$/, style: 'diner' },
  {
    ch: 'ch1',
    re: /^LEVEL 2$|^RAMP UP: LEVEL 2$|^PAY STATION$|^RAMP UP: ROOF$/,
    style: 'garage',
    r: 70,
  },
  { ch: 'ch1', re: /^PELL PLAZA PARKING$/, style: 'garage', seed: 4.5, r: 70 },
  { ch: 'ch6a', re: /UNDERPASS/, style: 'underpass', r: 120 },
  { re: /UNDERPASS/, style: 'underpass' },
  {
    ch: 'ch2',
    re: /^DREAMWELL SLEEP CLINIC$|^SLEEP TRIALS$|^NAP POD SHOWROOM$/,
    style: 'sleep clinic',
    r: 60,
  },
  { ch: 'ch2', re: /^GALLERIA CINEPLEX$|^SCREEN \d/, style: 'cineplex', r: 60 },
  {
    ch: 'ch3',
    re: /^MIXING FLOOR$|^MIX CONTROL$|^TANK CREW LOCKERS$|^PLANT ENTRANCE$|^LOADING$/,
    style: 'plant',
    r: 70,
  },
  { ch: 'ch3', re: /LABORATORIES|^LAB [A-Z]\b|^SOUND LAB$|^FORMULATION/, style: 'lab', r: 40 },
  {
    ch: 'ch3',
    re: /^FISH MARKET$|^WET FISH$|^AUCTION FLOOR$|^ICE HOUSE$|^PACKING ROOM$/,
    style: 'fish market',
    r: 70,
  },
  {
    re: /^ENGINE HOUSE$|^CAR SHOP$|^ROUNDHOUSE$|^DOCK SHED \d|^NET SHED$|^SWITCHGEAR$|^RELAY HUT$|^SAND HOUSE$|^QM STORES$|^MAINTENANCE BAY$|^COLD STORAGE$|^LOADING DOCK$|^SERVICE TUNNEL$/,
    style: 'industrial',
    r: 40,
  },
  // Chapter 6a (Pillow Point Boardwalk): industrial wings before generic aquarium catch-all
  {
    ch: 'ch6a',
    re: /PLANT WING|BILGE PUMP|CHILLER BASEMENT|TOUCH-?POOL|WINCH CABIN/,
    style: 'plant',
    r: 45,
  },
  { ch: 'ch6a', re: /SHARK TUNNEL|DEEP-TANK HALL/, style: 'aquarium', r: 120 },
  { ch: 'ch6a', re: /PENNY ARCADE/, style: 'arcade', r: 25 },
  { ch: 'ch6a', re: /SURF SHOP|TAFFY SHOP|POSTCARD GALLERY/, style: 'boardwalk_shop', r: 20 },
  // Chapter 6b (Daydream: Snoozeland): park interiors before generic catch-alls
  { ch: 'ch6b', re: /HAUNTED HOUSE|ATTIC BOOTH/, style: 'haunted', r: 55 },
  { ch: 'ch6b', re: /BACKSTAGE WARDROBE/, style: 'wardrobe', r: 30 },
  { ch: 'ch6b', re: /MIRROR HOUSE/, style: 'mirrorhouse', r: 45 },
  { ch: 'ch6b', re: /NAP PAVILION|NAP MEZZANINE/, style: 'pavilion', r: 65 },
  {
    ch: 'ch6b',
    re: /COTTON CANDY|SNOOZE PLUSHIES|WAFFLE HOUSE|SOUVENIR EMPORIUM/,
    style: 'boardwalk_shop',
    r: 18,
  },
  { ch: 'ch6b', re: /CANDY ARCADE/, style: 'arcade', r: 18 },
  { ch: 'ch6b', re: /FREIGHT SIDING/, style: 'industrial', r: 45 },
  { re: /AQUARIUM|TANK HALL|REEF|TOUCH-?POOL/, style: 'aquarium', r: 60 },
  { re: /MIRROR HOUSE|FUNHOUSE|MAZE/, style: 'mirrorhouse', r: 45 },
  { re: /NAP PAVILION|DORMITORY|SHOWROOM|SLEEP PAVILION/, style: 'pavilion', r: 50 },
];

const areaMemo = new WeakMap<Uint8Array, Uint8Array>();
/** Per node: the index into `AREA_STYLES` of the named area it lies in (0: none). */
export function areaMap(def: ChapterDef, G: Grid): Uint8Array {
  let out = areaMemo.get(G.wall);
  if (out) return out;
  const { W, H } = def,
    { WH, levels } = G;
  out = new Uint8Array(WH * levels);
  const ok = (n: number) => !G.wall[n] && isIndoor(G.look[n]) && G.look[n] !== F.SAFE;
  if (def.areaOverrides) {
    const alleyId = STYLE_ID['alley'];
    const underpassId = STYLE_ID['underpass'];
    for (const o of def.areaOverrides) {
      const id = o.style === 'none' && o.dressing === 'alley' ? alleyId : STYLE_ID[o.style];
      if (!id) continue;
      const allowOutdoor = id === alleyId || id === underpassId;
      const lv = Math.max(0, Math.min(levels - 1, o.lv)),
        base = lv * WH;
      for (let z = Math.max(0, o.z0); z <= Math.min(H - 1, o.z1); z++)
        for (let x = Math.max(0, o.x0); x <= Math.min(W - 1, o.x1); x++) {
          const n = base + z * W + x;
          if (
            !G.wall[n] &&
            (isIndoor(G.look[n]) || (allowOutdoor && G.look[n] !== F.NONE)) &&
            (G.look[n] !== F.SAFE || o.style === 'safe_room')
          )
            out[n] = id;
        }
    }
  }
  for (const rule of AREA_RULES) {
    if (rule.ch && rule.ch !== def.id) continue;
    const id = STYLE_ID[rule.style],
      seedR = rule.seed ?? 1.6,
      r = rule.r ?? 30;
    for (const l of def.labels) {
      if (!rule.re.test(l.text)) continue;
      const lv = Math.max(0, Math.min(levels - 1, Math.round(l.y / STOREY))),
        o = lv * WH;
      let seed = -1,
        best = seedR;
      for (
        let z = Math.max(0, Math.floor(l.z - seedR));
        z <= Math.min(H - 1, Math.floor(l.z + seedR));
        z++
      )
        for (
          let x = Math.max(0, Math.floor(l.x - seedR));
          x <= Math.min(W - 1, Math.floor(l.x + seedR));
          x++
        ) {
          const d = Math.hypot(x + 0.5 - l.x, z + 0.5 - l.z);
          if (d < best && ok(o + z * W + x)) {
            best = d;
            seed = z * W + x;
          }
        }
      if (seed < 0 || out[o + seed]) continue;
      const f = G.look[o + seed],
        stack = [seed];
      out[o + seed] = id;
      while (stack.length) {
        const c = stack.pop()!,
          cx = c % W,
          cz = (c / W) | 0;
        for (const [ox, oz] of DIRS) {
          const ax = cx + ox,
            az = cz + oz;
          if (
            ax < 0 ||
            az < 0 ||
            ax >= W ||
            az >= H ||
            Math.abs(ax + 0.5 - l.x) > r ||
            Math.abs(az + 0.5 - l.z) > r
          )
            continue;
          const m = o + az * W + ax;
          if (!out[m] && ok(m) && G.look[m] === f) {
            out[m] = id;
            stack.push(az * W + ax);
          }
        }
      }
    }
  }
  // Override interior tiles inside walkable bus shells (e.g. Shuttle No. 4) with warm cabin paneling
  // so surrounding depot/industrial AreaOverrides never turn a bus interior into a dark hazard bunker.
  const busId = STYLE_ID['bus_cabin'];
  if (busId) {
    for (const rule of FACADE_RULES) {
      if (rule.ch !== def.id || rule.shell !== 'bus') continue;
      for (const l of def.labels) {
        if (!rule.re.test(l.text)) continue;
        const lv = Math.max(0, Math.min(levels - 1, rule.lv ?? Math.round(l.y / STOREY))),
          lx = Math.floor(l.x),
          lz = Math.floor(l.z),
          base = lv * WH;
        for (let z = Math.max(0, lz + rule.rect[1]); z <= Math.min(H - 1, lz + rule.rect[3]); z++)
          for (
            let x = Math.max(0, lx + rule.rect[0]);
            x <= Math.min(W - 1, lx + rule.rect[2]);
            x++
          ) {
            const n = base + z * W + x;
            if (!G.wall[n] && isIndoor(G.look[n])) out[n] = busId;
          }
      }
    }
  }
  areaMemo.set(G.wall, out);
  return out;
}

// ----------------------------------------------------------------------- open-sky decks & indoor atriums
const openSkyMemo = new WeakMap<Uint8Array, Uint8Array>();
/**
 * Per node: 1 where an indoor-classified floor type (such as outdoor `F.WOOD` boardwalks, canal bridges,
 * piers, or timber viaducts) is intentionally open to the sky — via `AreaOverride.openSky` or automatic
 * detection of unenclosed outdoor `F.WOOD` decks on Ch1. Zero ceilings, beams, roof slabs or indoor pendants.
 */
export function openSkyMap(def: ChapterDef, G: Grid): Uint8Array {
  let out = openSkyMemo.get(G.wall);
  if (out) return out;
  const { W, H } = def,
    { WH, levels } = G;
  out = new Uint8Array(WH * levels);
  if (def.areaOverrides) {
    for (const o of def.areaOverrides) {
      if (!o.openSky) continue;
      const lv = Math.max(0, Math.min(levels - 1, o.lv)),
        base = lv * WH;
      for (let z = Math.max(0, o.z0); z <= Math.min(H - 1, o.z1); z++)
        for (let x = Math.max(0, o.x0); x <= Math.min(W - 1, o.x1); x++) {
          const n = base + z * W + x;
          if (!G.wall[n] && def.floor[n] !== F.NONE) out[n] = 1;
        }
    }
  }
  // Defensive auto-detection for Ch1 outdoor F.WOOD decks (promenade boardwalks, river piers, canal bridges):
  // any connected F.WOOD component that has < 28% of its perimeter enclosed by building walls is outdoor.
  if (def.id === 'ch1') {
    const seen = new Uint8Array(WH * levels);
    const comp: number[] = [];
    for (let k = 0; k < levels; k++) {
      const o = k * WH;
      for (let c0 = 0; c0 < WH; c0++) {
        const start = o + c0;
        if (seen[start] || out[start] || G.wall[start] || G.look[start] !== F.WOOD) continue;
        comp.length = 0;
        comp.push(c0);
        seen[start] = 1;
        let wallEdges = 0,
          openEdges = 0,
          touchesWater = false;
        for (let i = 0; i < comp.length; i++) {
          const c = comp[i],
            x = c % W,
            z = (c / W) | 0;
          if (k > 0 && def.floor[c] === F.WATER) touchesWater = true;
          for (const [ox, oz] of DIRS) {
            const ax = x + ox,
              az = z + oz;
            if (ax < 0 || az < 0 || ax >= W || az >= H) {
              openEdges++;
              continue;
            }
            const m = o + az * W + ax;
            if (!G.wall[m] && G.look[m] === F.WOOD) {
              if (!seen[m] && !out[m]) {
                seen[m] = 1;
                comp.push(az * W + ax);
              }
              continue;
            }
            if (G.wall[m] && def.wallKind[m] === WALL.BUILDING) wallEdges++;
            else {
              openEdges++;
              if (def.floor[m] === F.WATER) touchesWater = true;
            }
          }
        }
        const total = wallEdges + openEdges;
        if (touchesWater || (total > 0 && wallEdges / total < 0.28)) {
          for (const c of comp) out[o + c] = 1;
        }
      }
    }
  }
  openSkyMemo.set(G.wall, out);
  return out;
}

const atriumMemo = new WeakMap<Uint8Array, Uint8Array>();
/**
 * Per node (`lv >= 1`): 1 for an open-air void inside an enclosed multi-storey building (e.g. a double-height
 * library reading-nave atrium or a parking-garage deck collapse chasm), sitting over an indoor non-openSky
 * floor and surrounded on all sides by indoor rooms or building walls.
 */
export function indoorAtriumMap(def: ChapterDef, G: Grid): Uint8Array {
  let out = atriumMemo.get(G.wall);
  if (out) return out;
  const { W, H } = def,
    { WH, levels } = G;
  out = new Uint8Array(WH * levels);
  if (levels < 2) {
    atriumMemo.set(G.wall, out);
    return out;
  }
  const openSky = openSkyMap(def, G);
  const seen = new Uint8Array(WH * levels);
  const comp: number[] = [];
  for (let k = 1; k < levels; k++) {
    const o = k * WH,
      topNeeded = (k + 1) * STOREY - 0.15;
    const isVoid = (c: number): boolean => {
      const n = o + c;
      if (G.wall[n] || !def.air[n] || def.floor[n] !== F.NONE) return false;
      const lo = n - WH;
      if (def.ramp[lo]) return false;
      return (isIndoor(G.look[lo]) && !openSky[lo]) || out[lo] === 1;
    };
    for (let c0 = 0; c0 < WH; c0++) {
      const start = o + c0;
      if (seen[start] || !isVoid(c0)) continue;
      comp.length = 0;
      comp.push(c0);
      seen[start] = 1;
      let enclosed = true,
        indoorEdges = 0;
      for (let i = 0; i < comp.length; i++) {
        const c = comp[i],
          x = c % W,
          z = (c / W) | 0;
        for (const [ox, oz] of DIRS) {
          const ax = x + ox,
            az = z + oz;
          if (ax < 0 || az < 0 || ax >= W || az >= H) {
            enclosed = false;
            continue;
          }
          const ac = az * W + ax,
            m = o + ac;
          if (isVoid(ac)) {
            if (!seen[m]) {
              seen[m] = 1;
              comp.push(ac);
            }
            continue;
          }
          const okIndoor = !G.wall[m] && isIndoor(G.look[m]) && !openSky[m];
          const okWall = G.wall[m] && def.wallKind[m] === WALL.BUILDING && G.top[m] >= topNeeded;
          if (okIndoor) indoorEdges++;
          else if (!okWall) enclosed = false;
        }
      }
      // Require at least one adjacent walkable indoor gallery/deck on storey k so 1-storey rooms
      // wrapped in tall 8.4 m walls are NOT mistaken for multi-storey interior atriums.
      if (enclosed && indoorEdges > 0 && comp.length > 0) {
        for (const c of comp) out[o + c] = 1;
      }
    }
  }
  atriumMemo.set(G.wall, out);
  return out;
}

const stairCapMemo = new WeakMap<Uint8Array, Uint8Array>();
/**
 * Per node (`lv >= 1`): 1 for an enclosed top-level stairwell cutout (`def.air[n] === 1` directly over an
 * indoor ramp on `lv - 1`, with no floor or wall above it on `lv + 1`, enclosed on all 4 sides by indoor
 * rooms and/or full-height `WALL.BUILDING` walls). Ensures enclosed stair headhouses (e.g. `stair_tower`)
 * receive a watertight ceiling and roof cap with zero rain leaking inside.
 */
export function enclosedStairCapMap(def: ChapterDef, G: Grid): Uint8Array {
  let out = stairCapMemo.get(G.wall);
  if (out) return out;
  const { W, H } = def,
    { WH, levels } = G;
  out = new Uint8Array(WH * levels);
  if (levels < 2) {
    stairCapMemo.set(G.wall, out);
    return out;
  }
  const openSky = openSkyMap(def, G);
  const seen = new Uint8Array(WH * levels);
  const comp: number[] = [];
  for (let k = 1; k < levels; k++) {
    const o = k * WH,
      topNeeded = (k + 1) * STOREY - 0.15;
    const isStairHole = (c: number): boolean => {
      const n = o + c;
      if (G.wall[n] || !def.air[n] || def.floor[n] !== F.NONE) return false;
      if (k + 1 < levels && (def.floor[n + WH] !== F.NONE || G.wall[n + WH])) return false;
      const lo = n - WH;
      return def.ramp[lo] !== 0 && isIndoor(G.look[lo]) && !openSky[lo];
    };
    for (let c0 = 0; c0 < WH; c0++) {
      const start = o + c0;
      if (seen[start] || !isStairHole(c0)) continue;
      comp.length = 0;
      comp.push(c0);
      seen[start] = 1;
      let enclosed = true,
        indoorEdges = 0;
      for (let i = 0; i < comp.length; i++) {
        const c = comp[i],
          x = c % W,
          z = (c / W) | 0;
        for (const [ox, oz] of DIRS) {
          const ax = x + ox,
            az = z + oz;
          if (ax < 0 || az < 0 || ax >= W || az >= H) {
            enclosed = false;
            continue;
          }
          const ac = az * W + ax,
            m = o + ac;
          if (isStairHole(ac)) {
            if (!seen[m]) {
              seen[m] = 1;
              comp.push(ac);
            }
            continue;
          }
          const okIndoor = !G.wall[m] && isIndoor(G.look[m]) && !openSky[m];
          const okWall = G.wall[m] && def.wallKind[m] === WALL.BUILDING && G.top[m] >= topNeeded;
          if (okIndoor) indoorEdges++;
          else if (!okWall) enclosed = false;
        }
      }
      if (enclosed && indoorEdges > 0 && comp.length > 0) {
        for (const c of comp) out[o + c] = 1;
      }
    }
  }
  stairCapMemo.set(G.wall, out);
  return out;
}

// ---------------------------------------------------------------------------------------- ceilings
/** Walls lower than this round a room leave it open to the sky (a flatcar, a pen): no ceiling at all. */
export const OPEN_TOP_H = 2.4;
/** A room under walls lower than a storey keeps its ceiling this far under their top: the thickness of its roof. */
export const LOW_ROOF_T = 0.3;
const capMemo = new WeakMap<Uint8Array, Float32Array>();
/**
 * Per node: how high above its own floor the walls round an indoor tile let its ceiling be. CEIL_H in any
 * ordinary room. Less where the building walls it stands in are lower than a storey (a hut, a bus, a locomotive
 * cab): the lowest building wall beside the tile, and tiles away from any wall take after the nearest one.
 * Fences, hedges and rock beside a room are not its walls and do not count. 0 on anything that is not indoor floor.
 */
export function wallCaps(def: ChapterDef, G: Grid): Float32Array {
  let out = capMemo.get(G.wall);
  if (out) return out;
  const { W, H } = def,
    { WH, levels } = G;
  out = new Float32Array(WH * levels);
  const openSky = openSkyMap(def, G);
  const atrium = indoorAtriumMap(def, G);
  const openAbove = (n: number, k: number): boolean => k + 1 < levels && atrium[n + WH] === 1;
  const queue: number[] = [];
  for (let k = 0; k < levels; k++) {
    const o = k * WH,
      yb = k * STOREY;
    queue.length = 0;
    let low = false;
    for (let c = 0; c < WH; c++) {
      const n = o + c;
      if (G.wall[n] || !isIndoor(G.look[n]) || openSky[n] || openAbove(n, k)) continue;
      const x = c % W,
        z = (c / W) | 0;
      let cap = -1;
      for (const [ox, oz] of DIRS) {
        const ax = x + ox,
          az = z + oz;
        if (ax < 0 || az < 0 || ax >= W || az >= H) continue;
        const m = o + az * W + ax;
        if (!G.wall[m]) continue;
        const h = def.wallKind[m] === WALL.BUILDING ? Math.min(CEIL_H, G.top[m] - yb) : CEIL_H;
        cap = cap < 0 ? h : Math.min(cap, h);
      }
      if (cap < 0) continue;
      out[n] = Math.max(cap, 0.01);
      queue.push(c);
      if (cap < CEIL_H - 0.01) low = true;
    }
    if (!low) {
      for (let c = 0; c < WH; c++)
        if (!G.wall[o + c] && isIndoor(G.look[o + c]) && !openSky[o + c] && !openAbove(o + c, k))
          out[o + c] = CEIL_H;
      continue;
    }
    // Breadth first from every tile beside a wall: the rest take the cap of the nearest of them.
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i],
        x = c % W,
        z = (c / W) | 0;
      for (const [ox, oz] of DIRS) {
        const ax = x + ox,
          az = z + oz;
        if (ax < 0 || az < 0 || ax >= W || az >= H) continue;
        const m = o + az * W + ax;
        if (out[m] || G.wall[m] || !isIndoor(G.look[m]) || openSky[m] || openAbove(m, k)) continue;
        out[m] = out[o + c];
        queue.push(az * W + ax);
      }
    }
    for (let c = 0; c < WH; c++)
      if (
        !out[o + c] &&
        !G.wall[o + c] &&
        isIndoor(G.look[o + c]) &&
        !openSky[o + c] &&
        !openAbove(o + c, k)
      )
        out[o + c] = CEIL_H; // (a room with no wall at all)
  }
  capMemo.set(G.wall, out);
  return out;
}
/**
 * Height above its own floor of the ceiling over an indoor tile whose walls allow `cap` (see `wallCaps`):
 * CEIL_H, or under low walls the wall top less the roof on it, or 0 where the room is open to the sky.
 */
export const ceilingUnder = (cap: number): number =>
  cap >= CEIL_H - 0.01 ? CEIL_H : cap < OPEN_TOP_H ? 0 : cap - LOW_ROOF_T;

// ---------------------------------------------------------------------------------------- buildings
/** A look for the outside of a building's walls, in place of the chapter's facade palette. */
export interface Facade {
  /** A walkable transit shell has its own panels, eaves and roof. */
  coachwork?: boolean;
  color: number;
  /** Log walls: a stroke every 0.45 m and one small window, nothing else. */ logs?: boolean;
  /** No shopfronts, awnings or neon. */ plain?: boolean;
  /** Nor windows, back doors or pipes: one bare face (a dam, a salt store, a vehicle's body under its shell). */
  blank?: boolean;
  /**
   * Steel boxes in place of masonry, each its own colour: 'boxes' shipping containers stacked two high and 12 m long,
   * 'cars' coupled boxcars 10 m long on their underframes. They lie along the block's longer side, counted from its
   * corner (`ox`, `oz`).
   */
  boxes?: 'boxes' | 'cars';
  alongX?: boolean;
  ox?: number;
  oz?: number;
  /** Window style and other per-building dice are rolled from this point (one building, one style). */ sx: number;
  sz: number;
  /** Optional raised parapet rim around flat roofs. */ parapet?: boolean;
  /** Optional deterministic low-poly rooftop mechanical clutter (HVAC, vents, skylights). */ roofClutter?: boolean;
}
/** A flat building roof rect eligible for coping parapets and/or procedural rooftop mechanical clutter. */
export interface FlatRoof {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y: number;
  wallColor: number;
  roofColor: number;
  parapet: boolean;
  clutter: boolean;
}
/** A gabled roof over a whole small building: tile rect (inclusive), the wall top it sits on (m), its colours. */
export interface Roof {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y: number;
  color: number;
  gable: number;
  /** The ridge runs along x. */ alongX: boolean;
}
/**
 * A wall block dressed as something else (shells.ts draws it on the block's own faces; nothing here changes the
 * block): its tile rect (inclusive), the storey it stands on, its wall top (m), the end that is its front, its paint.
 *   'bus'     a bus or coach body (Shuttle No. 4, Dot's No. 9, the Mallow coach)
 *   'loco'    a diesel locomotive's cab (Bertha; her hood is a prop in front of it)
 *   'trailer' a box trailer
 *   'crane'   a tower crane: the block is its mast, the open floor on top its cab
 *   'dome'    a salt store: a white dome on the block
 *   'window'  a bolted wire-glass window in the block's front face, with Wren behind it
 *   'rubble'  a rockslide: boulders and scree heaped over the block's open faces and its top
 *   'siren'   an evacuation siren standing on the block's top, at its front edge
 */
export interface Shell {
  kind: 'bus' | 'saloon' | 'loco' | 'trailer' | 'crane' | 'dome' | 'window' | 'rubble' | 'siren';
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  lv: number;
  y: number;
  front: '+x' | '-x' | '+z' | '-z';
  color: number;
  /** Its second paint: a bus's stripe, a loco's lower half, a trailer's name band, a crane's steel, a dome's base band. */
  color2?: number;
  /** A bus's window glass and roof, where they are not the shuttle's. */ glass?: number;
  roof?: number;
  /** Its name, lettered on it, and its number (a bus's route board, a loco's brass plate). */ text?: string;
  route?: string;
  /** 'crane': where its hook hangs; 'dome': where its loading chute starts. In tiles. */
  reach?: [number, number];
  /** 'bus': tiles past its front end that a `bus` prop fills across its whole width: its nose, drawn over them. */
  nose?: number;
  /** Tiles beside the block with a ladder up it: the face behind each is left clear. */ ladders: [
    number,
    number,
  ][];
}
export interface Buildings {
  /** Per node: index into `facades`, -1 for none. */ facadeOf: Int16Array;
  facades: Facade[];
  roofs: Roof[];
  flatRoofs: FlatRoof[];
  shells: Shell[];
  /** Props that are a shell's nose (`Shell.nose`): the shell draws them, so their own model is left out. */
  noses: Set<Prop>;
}

/** Building walls near a label take a facade: `rect` is in tiles from the label's own tile (x0, z0, x1, z1), on its storey and up. */
export interface FacadeRule {
  coachwork?: boolean;
  ch: string;
  re: RegExp;
  rect: [number, number, number, number];
  color: number;
  logs?: boolean;
  plain?: boolean;
  blank?: boolean;
  boxes?: Facade['boxes'];
  /** A gabled roof on the building, whatever its size. */ roof?: number;
  /** The block is a vehicle (or a crane, a dome): its faces are dressed as one (see `Shell`). */ shell?: Shell['kind'];
  /** The storey whose walls it dresses, where that is not the label's own (a label painted on the block's roof). */
  lv?: number;
  /** A shell's front, where that is not its short end with an opening in it. */ front?: Shell['front'];
  /** A shell's other paints and its name (`Shell`). */ color2?: number;
  glass?: number;
  top?: number;
  text?: string;
  route?: string;
  /** 'crane': where its hook hangs; 'dome': where its loading chute starts. In tiles from the label's tile. */
  reach?: [number, number];
  /** The walls keep their own paint: the rule is only for its shell (a window set in a wall). */ keep?: boolean;
  /** The kind of wall the rule is for, where that is not building wall (a rockslide is rock). */ wall?: number;
}
/** Shipping-container paints (the yard's and the port's boxes): arch.ts picks one per box. */
export const BOX_PAINT = [
  0xb5523b, 0x2f8f8a, 0x8a3a32, 0x3f6f8a, 0xc98a3a, 0x2a6a66, 0xa84a5a, 0x5a6478,
];
export const FACADE_RULES: readonly FacadeRule[] = [
  { ch: 'ch1', re: /^CITY HALL$/, rect: [-21, 11, 21, 17], color: 0xd8cfe0, plain: true },
  // Hospital Shuttle No. 4: the 15 x 5 block south of its label, in the shuttle's cream-mint (teal is its stripe only).
  {
    ch: 'ch1',
    re: /^SHUTTLE No\. 4$/,
    rect: [-7, 2, 7, 6],
    color: 0xdff3ea,
    color2: 0x3fb8a8,
    plain: true,
    blank: true,
    shell: 'bus',
    text: 'HOSPITAL SHUTTLE',
    route: '4',
  },
  // Bertha's cab (docs/wayfinding-and-story-props.md "Story props"): the 6 x 4 block south-east of her label, cream over cherry. Her hood
  // is the `bus` prop west of it, so that end is her front (the open end, toward the flatcar, is the gangway).
  {
    ch: 'ch3',
    re: /^BERTHA$/,
    rect: [3, 2, 8, 5],
    color: 0xfff1c9,
    color2: 0xc8324b,
    plain: true,
    blank: true,
    shell: 'loco',
    front: '-x',
    text: 'BERTHA',
    route: 'No. 9',
  },
  // The Guard's command post, "the cabin with the siren on the roof": the siren stands on the wall over its front door
  // (the three tiles of the upper storey's west wall, three tiles east of the label).
  {
    ch: 'ch3',
    re: /^COMMAND POST$/,
    rect: [3, -1, 3, 1],
    color: 0xe03131,
    shell: 'siren',
    front: '-x',
    lv: 1,
    keep: true,
  },
  // Stacks of containers that are walls because the team walks on them (N4). Three of the labels are on the roofs.
  { ch: 'ch3', re: /^STACK TOP A$/, rect: [-6, -2, 6, 3], color: 0x3f6f8a, boxes: 'boxes', lv: 0 },
  { ch: 'ch3', re: /^STACK TOP B$/, rect: [-2, -7, 2, 4], color: 0x3f6f8a, boxes: 'boxes', lv: 0 },
  { ch: 'ch3', re: /^WHARF STACK$/, rect: [-5, -1, 6, 0], color: 0x3f6f8a, boxes: 'boxes', lv: 0 },
  { ch: 'ch3', re: /^BONDED STACKS$/, rect: [0, -10, 20, 14], color: 0x3f6f8a, boxes: 'boxes' },
  { ch: 'ch3', re: /^CAR ROOF$/, rect: [-1, -7, 0, 7], color: 0x8a3a32, boxes: 'cars', lv: 0 },
  {
    ch: 'ch4',
    re: /^RANGER CABIN$/,
    rect: [-8, -8, 8, 4],
    color: 0x9a6a44,
    logs: true,
    roof: 0x4a7a5a,
  },
  // (Wide enough for the compound's five concrete knee walls as well as the shed.)
  { ch: 'ch4', re: /^CONTROL SHED$/, rect: [-14, -12, 16, 9], color: 0x6f7f96, plain: true },
  // Wren at the reinforced window (docs/wayfinding-and-story-props.md "Story props"): in the outer room's east wall, two tiles east of the label.
  {
    ch: 'ch4',
    re: /^REINFORCED WINDOW$/,
    rect: [2, 0, 2, 0],
    color: 0x8f93a8,
    shell: 'window',
    front: '-x',
    keep: true,
  },
  // Dot's No. 9 (N3) in chapter 5's livery: the 5 x 4 block south of its label, its nose (a `bus` prop) to the far bank.
  {
    ch: 'ch4',
    re: /^No\. 9$/,
    rect: [-2, 1, 2, 4],
    color: 0xffc533,
    color2: 0xfff3d6,
    glass: 0x4f7fa8,
    top: 0xfff3d6,
    plain: true,
    blank: true,
    shell: 'bus',
    front: '+x',
    text: 'MALLOW BAY TRANSIT',
    route: '9',
  },
  // The rockslide across the hill road: the rock block east of its label, heaped with boulders (shells.ts 'rubble').
  {
    ch: 'ch4',
    re: /^ROCKSLIDE$/,
    rect: [4, -2, 24, 3],
    color: 0x8a8596,
    shell: 'rubble',
    front: '-x',
    keep: true,
    wall: WALL.ROCK,
  },
  // Blocks that would otherwise take a house pastel (N10): the dam's body, the sawmill, the army's block, the watchtower.
  {
    ch: 'ch4',
    re: /^PINECONE DAM$/,
    rect: [7, 2, 29, 4],
    color: 0x9a98ac,
    plain: true,
    blank: true,
    lv: 0,
  },
  { ch: 'ch4', re: /^SAWMILL$/, rect: [-9, 2, 9, 18], color: 0xa5744c, logs: true },
  { ch: 'ch4', re: /^ARMY FIELD POST$/, rect: [-7, -6, 7, 6], color: 0x7a8456, plain: true },
  { ch: 'ch4', re: /^WATCHTOWER$/, rect: [-1, -5, 2, -2], color: 0xb9a878, plain: true, lv: 0 },
  // The roadworks crane (docs/wayfinding-and-story-props.md "Story props"): the 3 x 3 tower under its label is the mast, the open floor
  // on top the cab; the hook hangs over the foot of the on-ramp.
  {
    ch: 'ch5a',
    re: /^CRANE$/,
    rect: [-1, -2, 1, 0],
    color: 0x3a3554,
    color2: 0xf2c230,
    plain: true,
    blank: true,
    shell: 'crane',
    lv: 0,
    reach: [6.5, 6.2],
    text: 'LOAD MOVING',
  },
  // The depot's salt dome (N5): the 17 x 15 block north of its label, white under a dome.
  {
    ch: 'ch5a',
    re: /^SALT$/,
    rect: [-8, -15, 8, -1],
    color: 0xf4f0f8,
    color2: 0xc9c6d6,
    plain: true,
    blank: true,
    shell: 'dome',
    reach: [-9.5, -1.4],
  },
  // The jam's three climbable roofs (N6): a coach and two box trailers, all heading west with the ladder up the back.
  {
    ch: 'ch5a',
    re: /^MALLOW COACHES$/,
    rect: [-3, 1, 3, 3],
    color: 0xf7efe0,
    color2: 0x7fb8d6,
    top: 0xe9e0cf,
    plain: true,
    blank: true,
    shell: 'bus',
    front: '-x',
    text: 'MALLOW COACHES',
  },
  {
    ch: 'ch5a',
    re: /^SNOOZLE FREIGHT$/,
    rect: [-3, 1, 3, 2],
    color: 0xf7efe0,
    color2: 0xf4c95d,
    plain: true,
    blank: true,
    shell: 'trailer',
    front: '-x',
    text: 'SNOOZLE FREIGHT',
  },
  {
    ch: 'ch5a',
    re: /^DREAMWELL$/,
    rect: [-3, 1, 3, 2],
    color: 0xf4f0f8,
    color2: 0x8f61bd,
    plain: true,
    blank: true,
    shell: 'trailer',
    front: '-x',
    text: 'DREAMWELL',
  },
  // Chapter 6a (Pillow Point Boardwalk): Dot's No. 9 on Seawall Rd, candy-pastel shopfronts, Aquarium, Plant Wing & Snoozeland entry.
  {
    ch: 'ch6a',
    re: /^No\. 9$/,
    rect: [-4, -3, 4, 3],
    lv: 1,
    color: 0xffc533,
    color2: 0xfff3d6,
    glass: 0x4f7fa8,
    top: 0xfff3d6,
    plain: true,
    blank: true,
    shell: 'bus',
    front: '+x',
    text: 'MALLOW BAY TRANSIT',
    route: '9',
  },
  { ch: 'ch6a', re: /^SURF SHOP$/, rect: [-7, -6, 7, 6], color: 0x2bb3c2 },
  { ch: 'ch6a', re: /^TAFFY SHOP$/, rect: [-7, -6, 7, 6], color: 0xffd6e3 },
  { ch: 'ch6a', re: /^POSTCARD GALLERY$/, rect: [-7, -6, 7, 6], color: 0xfff3b0 },
  { ch: 'ch6a', re: /^PENNY ARCADE$/, rect: [-11, -7, 11, 7], color: 0xf08fb2 },
  { ch: 'ch6a', re: /^AQUARIUM GIFT SHOP$/, rect: [-7, -7, 7, 7], color: 0x2bb3c2, plain: true },
  { ch: 'ch6a', re: /^SHARK TUNNEL$/, rect: [-12, -26, 12, 26], color: 0x2bb3c2, plain: true },
  { ch: 'ch6a', re: /^DEEP-TANK HALL$/, rect: [-40, -10, 40, 10], color: 0x2bb3c2, plain: true },
  { ch: 'ch6a', re: /^PLANT WING$/, rect: [-16, -16, 16, 16], color: 0x7d8a96, plain: true },
  {
    ch: 'ch6a',
    re: /^SNOOZELAND TICKET HALL$/,
    rect: [-6, -6, 6, 6],
    color: 0xffd6e3,
    plain: true,
  },
  {
    ch: 'ch6a',
    re: /^MAIN STREET$/,
    rect: [-7, -7, 7, 7],
    lv: 0,
    color: 0x5d5c78,
    plain: true,
    blank: true,
  },
  // Chapter 6b (Daydream: Snoozeland): pastel Main Street shopfronts, dark rides, Nap Pavilion & Monorail station.
  { ch: 'ch6b', re: /^COTTON CANDY$/, rect: [-10, -5, 10, 5], color: 0xffd6e3 },
  { ch: 'ch6b', re: /^SNOOZE PLUSHIES$/, rect: [-10, -5, 10, 5], color: 0xb9a6ee },
  { ch: 'ch6b', re: /^WAFFLE HOUSE$/, rect: [-10, -5, 10, 5], color: 0xfff3b0 },
  { ch: 'ch6b', re: /^SOUVENIR EMPORIUM$/, rect: [-10, -5, 10, 5], color: 0x74c0fc },
  { ch: 'ch6b', re: /^CANDY ARCADE$/, rect: [-10, -5, 10, 5], color: 0xf08fb2 },
  { ch: 'ch6b', re: /^MIRROR HOUSE$/, rect: [-24, -20, 24, 20], color: 0x6b52c9, plain: true },
  { ch: 'ch6b', re: /^HAUNTED HOUSE$/, rect: [-26, -27, 26, 16], color: 0x3b2854, plain: true },
  {
    ch: 'ch6b',
    re: /^BACKSTAGE WARDROBE$/,
    rect: [-12, -16, 12, 18],
    color: 0xd8b8c8,
    plain: true,
  },
  { ch: 'ch6b', re: /^NAP PAVILION$/, rect: [-40, -20, 40, 20], color: 0xffd6e3, plain: true },
  {
    ch: 'ch6b',
    re: /^SNOOZELAND TICKET HALL$/,
    rect: [-7, -7, 7, 7],
    color: 0xffd6e3,
    plain: true,
  },
  {
    ch: 'ch6b',
    re: /^MONORAIL TICKET BOOTH$/,
    rect: [-6, -6, 6, 6],
    color: 0x2bb3c2,
    plain: true,
  },
  { ch: 'ch6b', re: /^CLOUD MONORAIL$/, rect: [-10, -6, 10, 6], color: 0x2bb3c2, plain: true },
];
/** Chapters whose small buildings are houses and sheds under gabled roofs, each in one colour. */
const GABLED = new Set(['ch4']);
const ROOF_COLORS = [0x8a5a6a, 0x6a7a9a, 0x9a6a4a],
  LOG_WALLS = [0x9a6a44, 0x8f6240, 0xa5744c],
  LOG_ROOFS = [0x4a7a5a, 0x557a4a, 0x6b5a48];
/** The largest footprint (tiles) that reads as a house: 8 x 8, give or take a garage. */
const HOUSE_MAX = 13,
  HOUSE_MIN_SIDE = 9;

// A survey owns its rules and its cache. Developer checks can query
// both presentations on the same closed grid without leaking a facade.
export function surveyBuildings(rules: readonly FacadeRule[]) {
  const memo = new WeakMap<Uint8Array, Buildings>();
  return (def: ChapterDef, grid: Grid) => survey(def, grid, rules, memo);
}
export const buildings = surveyBuildings(FACADE_RULES);
function survey(
  def: ChapterDef,
  G: Grid,
  rules: readonly FacadeRule[],
  buildingMemo: WeakMap<Uint8Array, Buildings>,
): Buildings {
  let out = buildingMemo.get(G.wall);
  if (out) return out;
  const { W, H } = def,
    { WH, levels } = G,
    N = WH * levels;
  const facadeOf = new Int16Array(N).fill(-1),
    facades: Facade[] = [],
    roofs: Roof[] = [],
    flatRoofs: FlatRoof[] = [],
    shells: Shell[] = [],
    noses = new Set<Prop>();
  /** Roof colour asked for by a rule, per ground cell (0: none). */
  const ruleRoof = new Int32Array(WH);
  if (def.facadeOverrides) {
    for (const o of def.facadeOverrides) {
      const lv = Math.max(0, Math.min(levels - 1, o.lv));
      const x0 = Math.max(0, o.x0),
        z0 = Math.max(0, o.z0),
        x1 = Math.min(W - 1, o.x1),
        z1 = Math.min(H - 1, o.z1);
      const id = facades.length;
      const fac: Facade = {
        color: o.color,
        logs: o.logs,
        plain: o.plain,
        blank: o.blank,
        sx: x0,
        sz: z0,
        ox: x0,
        oz: z0,
        alongX: x1 - x0 >= z1 - z0,
        parapet: o.parapet,
        roofClutter: o.roofClutter,
      };
      facades.push(fac);
      const topLv = Math.min(levels, o.storeys ? lv + o.storeys : levels);
      let btop = 0;
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          for (let k = lv; k < topLv; k++) {
            const n = k * WH + z * W + x;
            if (!G.wall[n] || def.wallKind[n] !== WALL.BUILDING) continue;
            facadeOf[n] = id;
            btop = Math.max(btop, G.top[n]);
          }
          if (o.roof !== undefined && (lv === 0 || !ruleRoof[z * W + x]))
            ruleRoof[z * W + x] = o.roof;
        }
      if (o.roofKind === 'gable' && btop >= OPEN_TOP_H) {
        roofs.push({
          x0,
          z0,
          x1,
          z1,
          y: btop,
          alongX: o.ridgeAxis ? o.ridgeAxis === 'x' : x1 - x0 >= z1 - z0,
          gable: o.color,
          color: o.roof ?? ROOF_COLORS[0],
        });
      } else if (btop >= OPEN_TOP_H && (o.parapet || o.roofClutter)) {
        flatRoofs.push({
          x0,
          z0,
          x1,
          z1,
          y: btop,
          wallColor: o.color,
          roofColor: o.roof ?? 0x3b3850,
          parapet: !!o.parapet,
          clutter: !!o.roofClutter,
        });
      }
    }
  }
  for (const rule of rules) {
    if (rule.ch !== def.id) continue;
    for (const l of def.labels) {
      if (!rule.re.test(l.text)) continue;
      const lv = Math.max(0, Math.min(levels - 1, rule.lv ?? Math.round(l.y / STOREY))),
        lx = Math.floor(l.x),
        lz = Math.floor(l.z);
      const id = rule.keep ? -1 : facades.length,
        fac: Facade = {
          color: rule.color,
          logs: rule.logs,
          coachwork: rule.coachwork,
          plain: rule.plain,
          blank: rule.blank,
          boxes: rule.boxes,
          sx: lx,
          sz: lz,
        };
      if (id >= 0) facades.push(fac);
      // (What the rule's walls cover on the label's storey: a shell is dressed over exactly that.)
      let bx0 = W,
        bz0 = H,
        bx1 = -1,
        bz1 = -1,
        btop = 0;
      for (let z = Math.max(0, lz + rule.rect[1]); z <= Math.min(H - 1, lz + rule.rect[3]); z++)
        for (let x = Math.max(0, lx + rule.rect[0]); x <= Math.min(W - 1, lx + rule.rect[2]); x++) {
          for (let k = lv; k < levels; k++) {
            const n = k * WH + z * W + x;
            if (!G.wall[n] || def.wallKind[n] !== (rule.wall ?? WALL.BUILDING)) continue;
            if (id >= 0) facadeOf[n] = id;
            if (k === lv) {
              bx0 = Math.min(bx0, x);
              bx1 = Math.max(bx1, x);
              bz0 = Math.min(bz0, z);
              bz1 = Math.max(bz1, z);
              btop = Math.max(btop, G.top[n]);
            }
          }
          if (rule.roof !== undefined && lv === 0) ruleRoof[z * W + x] = rule.roof;
        }
      fac.alongX = bx1 - bx0 >= bz1 - bz0;
      fac.ox = bx0;
      fac.oz = bz0;
      if (rule.shell && bx1 >= bx0) {
        // Its front is the short end with an opening in it (the driver's end: an ignition niche); else east or south.
        const alongX = fac.alongX,
          gaps = (x: number, z: number) => (G.wall[lv * WH + z * W + x] ? 0 : 1);
        let lo = 0,
          hi = 0;
        if (alongX)
          for (let z = bz0; z <= bz1; z++) {
            lo += gaps(bx0, z);
            hi += gaps(bx1, z);
          }
        else
          for (let x = bx0; x <= bx1; x++) {
            lo += gaps(x, bz0);
            hi += gaps(x, bz1);
          }
        const front = rule.front ?? (alongX ? (lo > hi ? '-x' : '+x') : lo > hi ? '-z' : '+z');
        // A `bus` prop standing against the whole of a bus's front end is its nose.
        let nose = 0;
        if (rule.shell === 'bus')
          for (const p of def.props) {
            if (p.type !== 'bus' || (p.lv ?? 0) !== lv) continue;
            const fits =
              front === '+x' || front === '-x'
                ? p.z === bz0 &&
                  p.d === bz1 - bz0 + 1 &&
                  (front === '+x' ? p.x === bx1 + 1 : p.x + p.w === bx0)
                : p.x === bx0 &&
                  p.w === bx1 - bx0 + 1 &&
                  (front === '+z' ? p.z === bz1 + 1 : p.z + p.d === bz0);
            if (!fits) continue;
            nose = front === '+x' || front === '-x' ? p.w : p.d;
            noses.add(p);
            break;
          }
        const ladders: [number, number][] = [];
        for (const r of def.ramps) {
          if (!r.ladder || r.lv !== lv) continue;
          for (let z = r.z0; z <= r.z1; z++)
            for (let x = r.x0; x <= r.x1; x++) {
              const inX = x >= bx0 && x <= bx1,
                inZ = z >= bz0 && z <= bz1;
              if (
                (inX && (z === bz0 - 1 || z === bz1 + 1)) ||
                (inZ && (x === bx0 - 1 || x === bx1 + 1))
              )
                ladders.push([x, z]);
            }
        }
        shells.push({
          kind: rule.shell,
          x0: bx0,
          z0: bz0,
          x1: bx1,
          z1: bz1,
          lv,
          y: btop,
          front,
          color: rule.color,
          color2: rule.color2,
          glass: rule.glass,
          roof: rule.top,
          text: rule.text,
          route: rule.route,
          nose: nose || undefined,
          ladders,
          reach: rule.reach && [lx + rule.reach[0], lz + rule.reach[1]],
        });
      }
    }
  }
  if (GABLED.has(def.id)) {
    // Footprints: building walls and the rooms in them, on the ground.
    const part = (c: number) =>
      G.wall[c] ? def.wallKind[c] === WALL.BUILDING : isIndoor(G.look[c]);
    const seen = new Uint8Array(WH),
      cells: number[] = [];
    for (let c0 = 0; c0 < WH; c0++) {
      if (seen[c0] || !part(c0)) continue;
      cells.length = 0;
      cells.push(c0);
      seen[c0] = 1;
      let x0 = W,
        x1 = -1,
        z0 = H,
        z1 = -1,
        top = -1,
        over = 0,
        even = true,
        safe = false,
        asked = 0;
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i],
          x = c % W,
          z = (c / W) | 0;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
        if (G.wall[c]) {
          if (top < 0) top = G.top[c];
          else if (Math.abs(G.top[c] - top) > 0.01) even = false;
        } else if (G.look[c] === F.SAFE) safe = true;
        if (ruleRoof[c]) asked = ruleRoof[c];
        // Anything built over it (a deck, a wall standing higher than its own) and it is no house. (A lintel over a doorway is its own wall.)
        for (let k = 1; k < levels; k++) {
          const n = k * WH + c;
          if (def.floor[n] !== F.NONE) even = false;
          else if (G.wall[n]) over = Math.max(over, G.top[n]);
        }
        for (const [ox, oz] of DIRS) {
          const ax = x + ox,
            az = z + oz;
          if (ax < 0 || az < 0 || ax >= W || az >= H) continue;
          const m = az * W + ax;
          if (!seen[m] && part(m)) {
            seen[m] = 1;
            cells.push(m);
          }
        }
      }
      const w = x1 - x0 + 1,
        d = z1 - z0 + 1;
      if (!even || top < OPEN_TOP_H || over > top + 0.01 || cells.length !== w * d) continue;
      if (
        !asked &&
        (safe ||
          Math.max(w, d) > HOUSE_MAX ||
          Math.min(w, d) > HOUSE_MIN_SIDE ||
          Math.min(w, d) < 3)
      )
        continue;
      // What lies round it: a path, a driveway or a kerb (a house on its lot), none (a cabin or a shed out in the woods,
      // the camp, a field), or rock as tall as itself (a bay cut into a cliff: no roof).
      let paved = false,
        rock = false;
      for (let z = z0 - 1; z <= z1 + 1; z++)
        for (let x = x0 - 1; x <= x1 + 1; x++) {
          if ((x >= x0 && x <= x1 && z >= z0 && z <= z1) || x < 0 || z < 0 || x >= W || z >= H)
            continue;
          const m = z * W + x,
            f = def.floor[m];
          if (!G.wall[m]) {
            if (f === F.SIDEWALK || f === F.CONCRETE || f === F.ASPHALT) paved = true;
          } else if (def.wallKind[m] === WALL.ROCK && G.top[m] >= top - 0.5) rock = true;
        }
      if (rock && !asked) continue;
      const k = hash2(x0 * 3 + 5, z0 * 7 + 1),
        k2 = hash2(x0 + 17, z0 * 3 + 29);
      const woods = !paved;
      // Its walls: a rule's facade if one covers it, else one colour for the whole house.
      let fid = -1;
      for (const c of cells)
        if (G.wall[c] && facadeOf[c] >= 0) {
          fid = facadeOf[c];
          break;
        }
      if (fid < 0) {
        fid = facades.length;
        const pal = def.theme.buildings;
        facades.push(
          woods
            ? { color: LOG_WALLS[Math.floor(k * LOG_WALLS.length)], logs: true, sx: x0, sz: z0 }
            : { color: pal[Math.floor(k * pal.length)], plain: true, sx: x0, sz: z0 },
        );
      }
      const fac = facades[fid];
      for (const c of cells)
        for (let kk = 0; kk < levels; kk++) {
          const n = kk * WH + c;
          if (G.wall[n]) facadeOf[n] = fid;
        }
      roofs.push({
        x0,
        z0,
        x1,
        z1,
        y: top,
        alongX: w < d,
        gable: fac.color, // (the ridge across the long side: the gable faces the street)
        color:
          asked ||
          (fac.logs
            ? LOG_ROOFS[Math.floor(k2 * LOG_ROOFS.length)]
            : ROOF_COLORS[Math.floor(k2 * ROOF_COLORS.length)]),
      });
    }
  }
  out = { facadeOf, facades, roofs, flatRoofs, shells, noses };
  buildingMemo.set(G.wall, out);
  return out;
}
