// What a place looks like beyond its floor type: named areas (a pizzeria, a parking garage, a fish market)
// read from the chapter's floor labels, the buildings that get a look of their own (a stone city hall, a log
// cabin, a suburban house under one gabled roof), and how high a room's ceiling can be under the walls round it.
//
// Grid passes over the level and nothing else: no rendering imports, so arch.ts draws from it and ground.ts,
// world.ts, dressing.ts, cull.ts and the dev scripts can ask the same questions and get the same answers.
// Every pass takes the wall grid it should believe. Pass `closedStoreys(ctx).S` (sidedoors.ts): there a burst
// room's door tiles are wall like its look-alikes', so nothing here can tell the two apart.
import { CEIL_H, STOREY } from '../../shared/constants';
import { F, WALL, isIndoor, hash2, type ChapterDef } from '../../shared/level';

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
/**
 * The look of a named area's rooms. Walls and ceiling are drawn by arch.ts; `floor`, `drains` and `pillar` are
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
  /** Drain lines on the floor (a wet market). */ drains?: boolean;
  pillar?: number;
}
/** Index 0 is "no area". */
export const AREA_STYLES: AreaStyle[] = [
  { name: 'none' },
  { name: 'pizzeria', wallLo: 0xc9584a, wallHi: 0xf3e2c0, rail: 0xfff1e0 },
  { name: 'laundry', wallHi: 0x7fd0d8, rail: 0xf2fbff },
  { name: 'diner', wallHi: 0x5ff2e0, wallLo: 0x2fa89c, rail: 0xfff1e0 },
  {
    name: 'garage',
    wallHi: 0x8a87a6,
    wallLo: 0x6a6788,
    ceil: 'concrete',
    floor: 0x4a4766,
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
  areaMemo.set(G.wall, out);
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
  const queue: number[] = [];
  for (let k = 0; k < levels; k++) {
    const o = k * WH,
      yb = k * STOREY;
    queue.length = 0;
    let low = false;
    for (let c = 0; c < WH; c++) {
      const n = o + c;
      if (G.wall[n] || !isIndoor(G.look[n])) continue;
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
        if (!G.wall[o + c] && isIndoor(G.look[o + c])) out[o + c] = CEIL_H;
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
        if (out[m] || G.wall[m] || !isIndoor(G.look[m])) continue;
        out[m] = out[o + c];
        queue.push(az * W + ax);
      }
    }
    for (let c = 0; c < WH; c++)
      if (!out[o + c] && !G.wall[o + c] && isIndoor(G.look[o + c])) out[o + c] = CEIL_H; // (a room with no wall at all)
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
  color: number;
  /** Log walls: a stroke every 0.45 m and one small window, nothing else. */ logs?: boolean;
  /** No shopfronts, awnings or neon. */ plain?: boolean;
  /** Window style and other per-building dice are rolled from this point (one building, one style). */ sx: number;
  sz: number;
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
 * A wall block dressed as a vehicle's body (shells.ts draws it on the block's own faces; nothing here changes the
 * block): its tile rect (inclusive), the storey it stands on, its wall top (m), the end that is its front, its paint.
 */
export interface Shell {
  kind: 'bus';
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  lv: number;
  y: number;
  front: '+x' | '-x' | '+z' | '-z';
  color: number;
}
export interface Buildings {
  /** Per node: index into `facades`, -1 for none. */ facadeOf: Int16Array;
  facades: Facade[];
  roofs: Roof[];
  shells: Shell[];
}

/** Building walls near a label take a facade: `rect` is in tiles from the label's own tile (x0, z0, x1, z1), on its storey and up. */
interface FacadeRule {
  ch: string;
  re: RegExp;
  rect: [number, number, number, number];
  color: number;
  logs?: boolean;
  plain?: boolean;
  /** A gabled roof on the building, whatever its size. */ roof?: number;
  /** The block is a vehicle: its faces are dressed as one (see `Shell`). */ shell?: Shell['kind'];
}
const FACADE_RULES: FacadeRule[] = [
  { ch: 'ch1', re: /^CITY HALL$/, rect: [-21, 11, 21, 17], color: 0xd8cfe0, plain: true },
  // Hospital Shuttle No. 4: the 15 x 5 block south of its label, in the shuttle's cream-mint (teal is its stripe only).
  {
    ch: 'ch1',
    re: /^SHUTTLE No\. 4$/,
    rect: [-7, 2, 7, 6],
    color: 0xdff3ea,
    plain: true,
    shell: 'bus',
  },
  {
    ch: 'ch4',
    re: /^RANGER CABIN$/,
    rect: [-8, -8, 8, 4],
    color: 0x9a6a44,
    logs: true,
    roof: 0x4a7a5a,
  },
  { ch: 'ch4', re: /^CONTROL SHED$/, rect: [-1, -5, 16, 9], color: 0x6f7f96, plain: true },
];
/** Chapters whose small buildings are houses and sheds under gabled roofs, each in one colour. */
const GABLED = new Set(['ch4']);
const ROOF_COLORS = [0x8a5a6a, 0x6a7a9a, 0x9a6a4a],
  LOG_WALLS = [0x9a6a44, 0x8f6240, 0xa5744c],
  LOG_ROOFS = [0x4a7a5a, 0x557a4a, 0x6b5a48];
/** The largest footprint (tiles) that reads as a house: 8 x 8, give or take a garage. */
const HOUSE_MAX = 13,
  HOUSE_MIN_SIDE = 9;

const buildingMemo = new WeakMap<Uint8Array, Buildings>();
export function buildings(def: ChapterDef, G: Grid): Buildings {
  let out = buildingMemo.get(G.wall);
  if (out) return out;
  const { W, H } = def,
    { WH, levels } = G,
    N = WH * levels;
  const facadeOf = new Int16Array(N).fill(-1),
    facades: Facade[] = [],
    roofs: Roof[] = [],
    shells: Shell[] = [];
  /** Roof colour asked for by a rule, per ground cell (0: none). */
  const ruleRoof = new Int32Array(WH);
  for (const rule of FACADE_RULES) {
    if (rule.ch !== def.id) continue;
    for (const l of def.labels) {
      if (!rule.re.test(l.text)) continue;
      const lv = Math.max(0, Math.min(levels - 1, Math.round(l.y / STOREY))),
        lx = Math.floor(l.x),
        lz = Math.floor(l.z);
      const id = facades.length;
      facades.push({ color: rule.color, logs: rule.logs, plain: rule.plain, sx: lx, sz: lz });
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
            if (!G.wall[n] || def.wallKind[n] !== WALL.BUILDING) continue;
            facadeOf[n] = id;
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
      if (rule.shell && bx1 >= bx0) {
        // Its front is the short end with an opening in it (the driver's end: an ignition niche); else east or south.
        const alongX = bx1 - bx0 >= bz1 - bz0,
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
        shells.push({
          kind: rule.shell,
          x0: bx0,
          z0: bz0,
          x1: bx1,
          z1: bz1,
          lv,
          y: btop,
          front: alongX ? (lo > hi ? '-x' : '+x') : lo > hi ? '-z' : '+z',
          color: rule.color,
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
  out = { facadeOf, facades, roofs, shells };
  buildingMemo.set(G.wall, out);
  return out;
}
