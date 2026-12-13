import { buildings } from './realism/buildings';
import { servicePlan } from './dressing/service-plan';
import { supplyRuns } from './dressing/refuge';
import { counters } from './dressing/counters';
import { dispensary } from './realism/dispensary';
import { BRANCH } from './realism/plaque';
import {
  stopBox,
  saloonCeiling,
  carriagePane,
  pelmet,
  glassW,
  glassTop,
  glassFace,
  sill as paneSill,
} from './blueprints/saloon';
import { venues } from './realism/venues';
// Architecture: wall faces (interior trim, exterior shopfronts, windows,
// cornices), door frames at floor changes, and ceilings. Built per chunk as
// merged solids, fronts with virtual interiors, and a ceiling mesh.
//
// Storeys: a wall column shows a face wherever the space beside it is open at that height, so each
// (cell, direction) yields a list of `Piece`s: one per storey band, with outdoor bands that have
// nothing between them joined into one tall facade. On a flat map that is exactly one piece per
// face, from the ground to the wall's top (or the ceiling indoors), as it always was. Maps with
// storeys also get the taller wall's face above a lower neighbour, flat roofs on wall tops that
// can be looked down on, and a roof over rooms with nothing built on them.
import { TILE, CEIL_H, STOREY } from '../../shared/constants';
import { F, WALL, isIndoor, hash2 } from '../../shared/level';
import { toonMat, cityMat, ceilMat, canvasTexture, rgb, type V3 } from './gfx';
import { type Ctx, newGeo, beam, quad, sideQuad, aabb, mul, mix3, ROOF_T } from './worldkit';
import { type Geo, trs } from './geo';
import { crowns as pines, patchModels } from './blueprints/woodland';
import { rockline } from './realism/escarpment';
import { cliffFace, bluff } from './blueprints/geology';
import { field } from './blueprints/turf';
import { M, tint } from './realism/forge';
import { interiors } from './dressing/interiors';
import type { Stock } from './realism/stock';
import { facade, streetPrints, PRINT, SHOPS } from './realism/city';
import type { GlowSpot } from './atmo';
import { closedStoreys } from './sidedoors';
import {
  AREA_STYLES,
  areaMap,
  wallCaps,
  ceilingUnder,
  BOX_PAINT,
  type CeilKind,
  type Roof,
} from './areas';

const T = TILE;
/** Safe rooms: terracotta, a shade of its own for each room of a chapter (in map order). */
const SAFE_WALLS = [0xe0884f, 0xe89a52, 0xd97a56, 0xe6935f, 0xd88a44, 0xe58a6a];
const WALL_COLOR: Record<number, number[]> = {
  [WALL.ROCK]: [0x594f44, 0x5f594c, 0x545347],
  [WALL.HEDGE]: [0x414d29, 0x485732, 0x39452b],
  [WALL.FENCE]: [0x6d7975, 0x5a6660, 0x686d6a, 0x8a826c],
  // Scrap (chapter 5's breaker's yard): the rust between the shells; each shell's paint comes from SCRAP_PAINT.
  [WALL.SCRAP]: [0x8a5a44, 0x7d5a50, 0x94684a],
};
const SCRAP_PAINT = [
  0xffc94a, 0x6fa8dc, 0xe8413c, 0xfff3d6, 0x7fbf8f, 0xb9a6ee, 0xff922b, 0x8c93a6,
];
/** What those walls look like from above: the palette's average, a little lighter (tops catch the sky). */
const TOP_COLOR: Record<number, V3> = Object.fromEntries(
  Object.entries(WALL_COLOR).map(([k, pal]) => {
    const a: V3 = [0, 0, 0];
    for (const c of pal) {
      const v = rgb(c);
      a[0] += v[0] / pal.length;
      a[1] += v[1] / pal.length;
      a[2] += v[2] / pal.length;
    }
    return [k, mul(a, Number(k) === WALL.HEDGE ? 1.14 : 1.08)];
  }),
);
// Room wall colours by floor type; INTERIOR rooms borrow the chapter's building palette.
const ROOM_WALL: Record<number, number[]> = {
  [F.TILES]: [0xbfe3d6, 0xd9ece6, 0xa9d6cf, 0xcfe0ea],
  [F.WOOD]: [0xd9a877, 0xc98f6a, 0xe0b98a, 0xc7a07c],
  [F.SAFE]: SAFE_WALLS,
};
/**
 * Ceilings by kind. `cell`: its column of the ceiling texture. `color`: its own colour (a suspended tile ceiling
 * takes its room's instead, by floor type: `CEIL_TINT`). `beams`: the structure under it, a box every `every`
 * tiles (`w` wide, `d` deep; `axis` z: they run along z, at every `every`th x), inked along its lower edges;
 * `cross`: lighter purlins the other way. Which rooms get which: wooden floors are timber, named areas say
 * (areas.ts: a garage, an underpass, a plant), everything else is the tile ceiling.
 */
interface CeilLook {
  cell: number;
  color?: number;
  fog: number;
  beams?: {
    every: number;
    axis: 'x' | 'z';
    w: number;
    d: number;
    color?: number;
    ink?: boolean;
    cross?: { w: number; d: number };
  };
}
const CEILING: Record<CeilKind, CeilLook> = {
  tile: { cell: 0, fog: 0.04 },
  concrete: {
    cell: 1,
    color: 0x6a6788,
    fog: 0.08,
    beams: { every: 2, axis: 'z', w: 0.4, d: 0.36, ink: true },
  },
  dark: {
    cell: 3,
    color: 0x3a3640,
    fog: 0.04,
    beams: {
      every: 2,
      axis: 'z',
      w: 0.28,
      d: 0.46,
      color: 0x6a6478,
      ink: true,
      cross: { w: 0.12, d: 0.2 },
    },
  },
  timber: {
    cell: 2,
    color: 0xd8c4a4,
    fog: 0.04,
    beams: { every: 2, axis: 'x', w: 0.22, d: 0.28, color: 0x8a5f3f, ink: true },
  },
};
const CEIL_TINT: Record<number, number> = {
  [F.TILES]: 0xe6eef2,
  [F.WOOD]: 0xd8c4a4,
  [F.SAFE]: 0xf0dcb4,
  [F.INTERIOR]: 0xbcb8d4,
};
const CEIL_CELLS = 4;
/** Number of rows between the path and the forest horizon. */
const TRUNK_H = 2.5,
  FOREST_MIN = 3,
  TREE_ROWS = 3;
/** Stretches of forest that close in overhead, by the label that names them: tiles from the label's (x0, z0, x1, z1), how much darker, how much bigger the crowns. */
const DEEP_WOODS: {
  ch: string;
  re: RegExp;
  rect: [number, number, number, number];
  dark: number;
  grow: number;
}[] = [{ ch: 'ch4', re: /^PINE TRAIL$/, rect: [-36, -5, 6, 43], dark: 0.75, grow: 1.25 }];
/** Chapters with no shopfronts (a rail yard, a port and a chemical plant; a village: houses, sheds, a school). */
const NO_SHOPS = new Set(['ch3', 'ch4']);
/** Roofing felt: the flat roofs you can look down on. */
const ROOF_C = 0x4a4662;
const NEON = [0xff7ac8, 0x5ff0e0, 0xffd45e, 0x9d8cff, 0xff8a6a];
const SHOP_LIGHT = [0xffe2a0, 0xffc98a, 0xa8f0e8, 0xffb8dc];
const WINDOW_LIT = [0xffd98a, 0xff9e6d, 0xffe9b8];
const WINDOW_DARK = 0x2a2452;
const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const WHITE: V3 = [1, 1, 1];
/** One visible stretch of a wall face: absolute y0..y1, and what it looks out on. */
interface Piece {
  y0: number;
  y1: number;
  /** Look of the open cell it faces (NONE: open air, or the top of a lower wall). */ nf: number;
  indoor: boolean;
  /** It stands on a floor (not hanging over air or a lower roof). */ ground: boolean;
  /** Its top is the top of the wall (a roofline), not the underside of something. */ roof: boolean;
  /** The wall's node at the piece's base. */ n: number;
  /** A side door hangs on it: nothing of it is drawn below this height (absolute). */ cut?: number;
  /** A wall of a shut side door's passage: no ink (strokes would stand out of the wall round the door). */ plain?: boolean;
}
const NO_PIECES: Piece[] = [];

/**
 * The ceilings, one 2 m tile of each kind side by side (so every ceiling of a chunk stays one draw): acoustic
 * panels in a thin grid, board-marked concrete, timber planks, steel decking. It repeats along v only: a ceiling
 * quad takes one column, a texel in from its edges.
 */
function ceilingTexture(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 128 * CEIL_CELLS;
  cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, cv.width, 128);
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      g.fillStyle = (i + j) % 2 ? '#f1eff6' : '#fbfaff';
      g.fillRect(i * 64, j * 64, 64, 64);
      g.fillStyle = 'rgba(60,50,90,0.10)';
      for (let k = 0; k < 14; k++)
        g.fillRect(
          i * 64 + 5 + hash2(k + i * 31, j * 17 + 3) * 54,
          j * 64 + 5 + hash2(k * 7 + j, i * 5 + 11) * 54,
          2,
          2,
        );
    }
  g.strokeStyle = 'rgba(40,30,70,0.26)';
  g.lineWidth = 2;
  for (let i = 0; i <= 2; i++) {
    g.beginPath();
    g.moveTo(i * 64, 0);
    g.lineTo(i * 64, 128);
    g.moveTo(0, i * 64);
    g.lineTo(128, i * 64);
    g.stroke();
  }
  // Concrete: no grid, the faint marks of the formwork boards and a few pores.
  let x0 = 128;
  g.fillStyle = '#f6f4fa';
  g.fillRect(x0, 0, 128, 128);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? 'rgba(30,25,60,0.045)' : 'rgba(255,255,255,0.25)';
    g.fillRect(x0, i * 32, 128, 32);
    g.fillStyle = 'rgba(30,25,60,0.10)';
    g.fillRect(x0, i * 32, 128, 1);
  }
  g.fillStyle = 'rgba(30,25,60,0.13)';
  for (let k = 0; k < 26; k++)
    g.fillRect(x0 + 3 + hash2(k * 3 + 1, 41) * 120, 3 + hash2(k * 5 + 2, 77) * 120, 2, 2);
  // Timber: four planks, every other one a shade darker, seams between.
  x0 = 256;
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? '#efe4d2' : '#fbf5ea';
    g.fillRect(x0 + i * 32, 0, 32, 128);
    g.fillStyle = 'rgba(70,45,20,0.30)';
    g.fillRect(x0 + i * 32, 0, 2, 128);
  }
  g.fillStyle = 'rgba(70,45,20,0.16)';
  for (let k = 0; k < 10; k++)
    g.fillRect(x0 + 6 + hash2(k * 7 + 3, 19) * 116, 4 + hash2(k * 3 + 5, 53) * 110, 2, 9);
  // Steel decking: ribs.
  x0 = 384;
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#d6d2e2' : '#ffffff';
    g.fillRect(x0 + i * 16, 0, 16, 128);
    g.fillStyle = 'rgba(20,15,40,0.30)';
    g.fillRect(x0 + i * 16, 0, 2, 128);
  }
  return cv;
}

/** An ink stroke that is not axis-aligned (a roof's rake): a thin box along a to b. */
function slant(
  g: Geo,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  t = 0.022,
): void {
  let dx = bx - ax,
    dy = by - ay,
    dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return;
  dx /= len;
  dy /= len;
  dz /= len;
  // u: level and square to the stroke; v: square to both.
  let ux = dz,
    uz = -dx;
  const ul = Math.hypot(ux, uz);
  if (ul < 1e-4) {
    ux = 1;
    uz = 0;
  } else {
    ux /= ul;
    uz /= ul;
  }
  const vx = dy * uz,
    vy = dz * ux - dx * uz,
    vz = -dy * ux;
  const b = g.pos.length / 3;
  for (const [px, py, pz] of [
    [ax - dx * t, ay - dy * t, az - dz * t],
    [bx + dx * t, by + dy * t, bz + dz * t],
  ])
    for (const [su, sv] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      g.pos.push(px + (ux * su + vx * sv) * t, py + vy * sv * t, pz + (uz * su + vz * sv) * t);
  g.idx.push(
    b,
    b + 2,
    b + 1,
    b,
    b + 3,
    b + 2,
    b + 4,
    b + 5,
    b + 6,
    b + 4,
    b + 6,
    b + 7,
    b,
    b + 1,
    b + 5,
    b,
    b + 5,
    b + 4,
    b + 3,
    b + 6,
    b + 2,
    b + 3,
    b + 7,
    b + 6,
    b,
    b + 4,
    b + 7,
    b,
    b + 7,
    b + 3,
    b + 1,
    b + 2,
    b + 6,
    b + 1,
    b + 6,
    b + 5,
  );
}
/** A flat polygon (a fan from its first corner), wound to face `n` whichever way its corners were given. `cols`: one colour, or one per corner. */
function poly(g: Geo, pts: number[][], n: V3, cols: V3 | V3[]): void {
  const [a, b, c] = pts;
  const ex = b[0] - a[0],
    ey = b[1] - a[1],
    ez = b[2] - a[2],
    fx = c[0] - a[0],
    fy = c[1] - a[1],
    fz = c[2] - a[2];
  const flip =
    (ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2] < 0;
  const o = g.pos.length / 3;
  pts.forEach((p, i) => {
    const col = (Array.isArray(cols[0]) ? (cols as V3[])[i] : cols) as V3;
    g.pos.push(p[0], p[1], p[2]);
    g.nor.push(n[0], n[1], n[2]);
    g.col.push(col[0], col[1], col[2]);
  });
  for (let i = 1; i + 1 < pts.length; i++) {
    if (flip) g.idx.push(o, o + i + 1, o + i);
    else g.idx.push(o, o + i, o + i + 1);
  }
}
export function buildArchitecture(ctx: Ctx, glows: GlowSpot[], stock: Stock) {
  const fit = interiors(ctx, stock);
  const switches = (ctx.switches = new Map<number, number>());
  const { def, W, H, theme, night } = ctx;
  // Walls as they stand while every burst-room door is shut (sidedoors.ts): a real door's tiles are wall here,
  // like its look-alikes', so the two get the same facade, roofline and lintel. What those tiles keep of an
  // open tile: their ceiling, and the walls of the passage through them (all behind the shut door).
  const closed = closedStoreys(ctx);
  const {
    S: { wall, top: segTop, base: segBase },
    door: doorNode,
    cut: cutOf,
    topOf: doorTop,
  } = closed;
  const { levels, WH, look } = ctx.S,
    N = WH * levels,
    multi = levels > 1;
  // What the places are (areas.ts), all read off the shut-door walls too: named areas with a look of their own,
  // how high the walls round each indoor tile let its ceiling be, buildings with their own facade and roof.
  const area = areaMap(def, closed.S),
    caps = wallCaps(def, closed.S),
    { facadeOf, facades, roofs } = buildings(def, closed.S);
  /** Height of the ceiling over indoor node `n` above its floor: CEIL_H, lower under low walls, 0 where the room is open to the sky. */
  const ceilH = (n: number): number => ceilingUnder(caps[n]);
  const inb = (x: number, z: number) => x >= 0 && z >= 0 && x < W && z < H;
  /** Wall (or off the map) at tile (x,z) of storey k. */
  const wallAt = (x: number, z: number, k: number) => !inb(x, z) || wall[k * WH + z * W + x] === 1;
  // The highest an eye gets (top storey, including spectator/ride/lobby cameras up to the storey ceiling): wall tops above this are never seen from above.
  const eyeMax = levels * STOREY;
  // Under a bright sky, lit glass and neon fall back towards unlit colours.
  const dim = (c: V3, k = 0.65): V3 => mix3(mix3(c, rgb(0x4a4470), k), c, night);

  // Rooms: connected indoor cells of one floor type share a wall colour.
  const room = new Int32Array(N).fill(-1);
  const stack: number[] = [];
  for (let i = 0; i < N; i++) {
    if (room[i] >= 0 || !isIndoor(look[i])) continue;
    room[i] = i;
    stack.push(i);
    const o = i - (i % WH);
    while (stack.length) {
      const c = stack.pop()! - o,
        cx = c % W,
        cz = (c / W) | 0;
      for (const [ox, oz] of DIRS) {
        const nx = cx + ox,
          nz = cz + oz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
        const n = o + nz * W + nx;
        if (room[n] < 0 && look[n] === look[i]) {
          room[n] = i;
          stack.push(n);
        }
      }
    }
  }
  const interiorPalette = theme.buildings.map((c) => mix3(rgb(c), rgb(0xa9bccb), 0.55));
  // Unlisted and test areas keep the original emergency paint palette.
  const schemes = venues(def);
  const safeNo = new Map<number, number>();
  for (let i = 0; i < N; i++) if (room[i] === i && look[i] === F.SAFE) safeNo.set(i, safeNo.size);
  /** Wall colour of the room node `n` is in: its named area's, or one of its floor type's by room. */
  const roomColor = (n: number): V3 => {
    const named = AREA_STYLES[area[n]].wallHi;
    if (named !== undefined) return rgb(named);
    const f = look[n],
      id = room[n],
      pal = ROOM_WALL[f];
    if (f === F.SAFE) return rgb(SAFE_WALLS[(safeNo.get(id) ?? 0) % SAFE_WALLS.length]);
    const k = hash2(id % 9973, (id / 9973) | 0);
    return pal
      ? rgb(pal[Math.floor(k * pal.length)])
      : interiorPalette[Math.floor(k * interiorPalette.length)];
  };
  /** Colour of the outside of building wall node `n`: its building's own (areas.ts), or its 3x3 block's from the chapter's palette. */
  const facadeColor = (n: number, x: number, z: number): V3 =>
    facadeOf[n] >= 0
      ? rgb(facades[facadeOf[n]].color)
      : rgb(
          theme.buildings[
            Math.floor(
              hash2(Math.floor(x / 3) + 91, Math.floor(z / 3) + 17) * theme.buildings.length,
            )
          ],
        );

  // Forest. A hedge wall taller than FOREST_MIN is a stand of trees: its faces a trunk band under dark canopy, and
  // on the columns within TREE_ROWS tiles of open ground a crown each (`tree`: which row, 1 = the edge). Not where
  // a floor upstairs comes within a few metres of its top (a hilltop path beside the treetops): there it is a hedge.
  const forest = new Uint8Array(WH),
    tree = new Uint8Array(WH),
    woods = new Float32Array(WH * 2);
  {
    const dist = new Uint8Array(WH),
      queue: number[] = [];
    const floorTop = new Float32Array(WH).fill(-1); // the highest floor of each column
    for (let c = 0; c < WH; c++) {
      for (let k = levels - 1; k >= 0; k--)
        if (def.floor[k * WH + c] !== F.NONE && !doorNode[k * WH + c]) {
          floorTop[c] = k * STOREY;
          break;
        }
      if (floorTop[c] >= 0) {
        dist[c] = 1;
        queue.push(c);
      }
      forest[c] =
        wall[c] && def.wallKind[c] === WALL.HEDGE && segBase[c] === 0 && segTop[c] > FOREST_MIN
          ? 1
          : 0;
    }
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i],
        x = c % W,
        z = (c / W) | 0;
      if (dist[c] > TREE_ROWS) continue;
      for (const [ox, oz] of DIRS) {
        const ax = x + ox,
          az = z + oz;
        if (!inb(ax, az) || dist[az * W + ax]) continue;
        dist[az * W + ax] = dist[c] + 1;
        queue.push(az * W + ax);
      }
    }
    for (let c = 0; c < WH; c++) {
      if (!forest[c] || dist[c] < 2) continue;
      const x = c % W,
        z = (c / W) | 0;
      let ok = true;
      for (let oz = -1; oz <= 1 && ok; oz++)
        for (let ox = -1; ox <= 1; ox++)
          if (
            inb(x + ox, z + oz) &&
            floorTop[(z + oz) * W + x + ox] > segTop[c] - FOREST_MIN - 0.2
          ) {
            ok = false;
            break;
          }
      if (ok) tree[c] = dist[c] - 1;
    }
    for (let c = 0; c < WH; c++) {
      woods[c * 2] = 1;
      woods[c * 2 + 1] = 1;
    }
    for (const rule of DEEP_WOODS)
      if (rule.ch === def.id)
        for (const l of def.labels)
          if (rule.re.test(l.text)) {
            const lx = Math.floor(l.x),
              lz = Math.floor(l.z);
            for (
              let z = Math.max(0, lz + rule.rect[1]);
              z <= Math.min(H - 1, lz + rule.rect[3]);
              z++
            )
              for (
                let x = Math.max(0, lx + rule.rect[0]);
                x <= Math.min(W - 1, lx + rule.rect[2]);
                x++
              ) {
                woods[(z * W + x) * 2] = rule.dark;
                woods[(z * W + x) * 2 + 1] = rule.grow;
              }
          }
  }
  const noShops = NO_SHOPS.has(def.id);
  /** The visible stretches of the wall column at (x,z) on its side facing DIRS[di], bottom to top. */
  const pieceCache = new Map<number, Piece[]>();
  const pieces = (x: number, z: number, di: number): Piece[] => {
    if (!inb(x, z)) return NO_PIECES;
    const c = z * W + x,
      key = c * 4 + di;
    let out = pieceCache.get(key);
    if (out) return out;
    const bx = x + DIRS[di][0],
      bz = z + DIRS[di][1];
    if (!inb(bx, bz)) {
      pieceCache.set(key, NO_PIECES);
      return NO_PIECES;
    }
    out = [];
    const cb = bz * W + bx;
    for (let k = 0; k < levels; k++) {
      const nA = k * WH + c;
      if (!wall[nA]) continue;
      const yb = k * STOREY,
        aTop = k === levels - 1 ? segTop[nA] : Math.min(segTop[nA], yb + STOREY),
        nB = k * WH + cb;
      let p: Piece;
      if (wall[nB] && doorNode[nB] && !doorNode[nA]) {
        // Beside a side door's tile: the wall of its passage, up to its ceiling.
        // (No higher than the door's own top: in a wall lower than a storey it would stand up over the wall.)
        const f = look[nB],
          y1 = Math.min(
            isIndoor(f) ? yb + CEIL_H : Math.min(aTop, yb + CEIL_H),
            yb + doorTop({ x0: bx, z0: bz, x1: bx, z1: bz }, k),
          );
        if (y1 <= yb) continue;
        out.push({
          y0: yb,
          y1,
          nf: f,
          indoor: isIndoor(f),
          ground: true,
          roof: false,
          n: nA,
          plain: true,
        });
        continue;
      }
      if (wall[nB]) {
        // Wall against wall: only the taller one's face above the lower one's top (maps with storeys).
        // Even a four-centimetre riser needs its front face. A shallow
        // ray can otherwise see through the graded coastal banks.
        // Allow for the Float32 height of a whole storey.
        if (!multi || segTop[nB] >= aTop - 1e-4) continue;
        p = {
          y0: Math.max(segTop[nB], yb),
          y1: aTop,
          nf: F.NONE,
          indoor: false,
          ground: false,
          roof: false,
          n: nA,
        };
      } else {
        const f = look[nB];
        if (isIndoor(f)) {
          // Up to the room's ceiling. In a room open to the sky (walls too low to carry one: a flatcar's sides), to the top
          // of the wall and no higher.
          const ch = ceilH(nB),
            y1 = ch > 0 ? yb + ch : Math.min(yb + CEIL_H, aTop);
          if (y1 <= yb + 0.05) continue;
          p = { y0: yb, y1, nf: f, indoor: true, ground: true, roof: false, n: nA };
        } else if (aTop > yb)
          p = {
            y0: yb,
            y1: aTop,
            nf: f,
            indoor: false,
            ground: def.floor[nB] !== F.NONE,
            roof: false,
            n: nA,
          };
        else continue;
      }
      // Open air straight above an outdoor stretch of the same wall: one tall facade.
      const last = out[out.length - 1];
      if (cutOf[nA * 4 + di]) p.cut = yb + cutOf[nA * 4 + di];
      if (
        last &&
        !p.cut &&
        !last.plain &&
        !last.indoor &&
        !p.indoor &&
        !p.ground &&
        p.y0 === yb &&
        Math.abs(last.y1 - yb) < 0.01 &&
        segBase[last.n] === segBase[nA]
      )
        last.y1 = p.y1;
      else out.push(p);
    }
    for (const p of out) p.roof = !p.plain && p.y1 >= segTop[p.n] - 0.01;
    pieceCache.set(key, out);
    return out;
  };
  /** Height of the neighbouring face stretch that starts at the same level (0 = none): where runs end, edges get inked. */
  const sideHeight = (x: number, z: number, di: number, y0: number): number => {
    for (const p of pieces(x, z, di)) if (Math.abs(p.y0 - y0) < 0.01) return p.y1 - y0;
    return 0;
  };

  /** An indoor node (not a stair) whose ceiling is a roof: there is a storey above, and nothing of it stands here. */
  const roofed = (nd: number): boolean => {
    if (!multi || nd + WH >= N || !isIndoor(look[nd]) || def.ramp[nd] || wall[nd] || ceilH(nd) <= 0)
      return false;
    const up = nd + WH;
    return def.floor[up] === F.NONE && !wall[up] && !isIndoor(look[up]);
  };

  /** Top of the roof over a `roofed` node: a slab on the ceiling, or under low walls level with their top. */
  const roofY = (nd: number): number =>
    ((nd / WH) | 0) * STOREY + (ceilH(nd) < CEIL_H ? ceilH(nd) : CEIL_H) + ROOF_T;

  const outcrop = new Uint8Array(WH);
  const runs = supplyRuns(def, wall, doorNode);
  const suspended = counters(def, runs, ceilH);
  const branches = [...new Set(schemes.values())];
  const fronts = canvasTexture(() => streetPrints(branches));
  ctx.textures.push(fronts);
  const ceilTex = canvasTexture(ceilingTexture, true, true);
  ctx.textures.push(ceilTex);

  ctx.chunks((cx0, cz0, cx1, cz1) => {
    const walls = newGeo(),
      flat = newGeo(),
      ink = newGeo(),
      ceil = newGeo();
    for (let z = cz0; z < cz1; z++)
      for (let x = cx0; x < cx1; x++) {
        const c = z * W + x,
          c0 = c; // (c0: the faces below have a colour `c` of their own)
        let anyWall = false;
        for (let k = 0; k < levels; k++) {
          const nd = k * WH + c;
          if (wall[nd]) {
            anyWall = true;
            if (doorNode[nd]) openCell(x, z, k, nd);
          } else if (look[nd] !== F.NONE) openCell(x, z, k, nd);
        }
        if (!anyWall) continue;
        if (multi) roofTops(x, z);
        if (tree[c]) crowns(x, z);
        for (let di = 0; di < 4; di++)
          for (const piece of pieces(x, z, di)) {
            const [dx, dz] = DIRS[di];
            const yb = piece.y0,
              h = piece.y1 - yb,
              nf = piece.nf,
              kind = def.wallKind[piece.n],
              ground = piece.ground;
            // Behind a side door: everything below `cut` (from the stretch's base) is left out, cut off where it crosses.
            const cut = piece.cut ? piece.cut - yb : 0,
              plain = !!piece.plain;
            const tx = -dz,
              tz = dx,
              n: V3 = [dx, 0, dz];
            const mx = (x + 0.5 + dx * 0.5) * T,
              mz = (z + 0.5 + dz * 0.5) * T;
            // Face-local frame: u along the wall (-1..1 m), y up from the stretch's base, o out of the wall.
            const P = (u: number, y: number, o: number) => [
              mx + tx * u + dx * o,
              yb + y,
              mz + tz * u + dz * o,
            ];
            if (!ground && nf === F.NONE && !cut && h > 1e-4 && h <= 0.05) {
              // Close the step without growing trim or vegetation on it.
              quad(walls, rgb(WALL_COLOR[kind]?.[0] ?? ROOF_C), n, [
                ...P(1, 0, 0),
                ...P(-1, 0, 0),
                ...P(-1, h, 0),
                ...P(1, h, 0),
              ]);
              continue;
            }
            // A false entrance still has an opaque wall. Keep its core behind
            // the instanced door so neither a bevel nor independent LOD/culling
            // of the leaves can open a pinhole into the solid used by the PVS.
            if (cut > 0 && !doorNode[piece.n]) {
              const lid = Math.min(h, cut);
              quad(walls, rgb(0x17191a), n, [
                ...P(1, 0, 0),
                ...P(-1, 0, 0),
                ...P(-1, lid, 0),
                ...P(1, lid, 0),
              ]);
            }
            if (cut >= h - 1e-3) continue;
            const rect = (
              c: V3,
              u0: number,
              u1: number,
              y0: number,
              y1: number,
              o = 0,
              c2: V3 = c,
              finish = 0,
            ) => {
              if (y1 <= cut) return;
              if (y0 < cut) {
                c = mix3(c, c2, (cut - y0) / (y1 - y0));
                y0 = cut;
              }
              quad(
                walls,
                c,
                n,
                [...P(u1, y0, o), ...P(u0, y0, o), ...P(u0, y1, o), ...P(u1, y1, o)],
                c2,
              );
              if (finish || (y1 - y0 > 0.28 && u1 - u0 > 1.5)) {
                const tags = (walls.finish ??= []);
                const end = walls.pos.length / 3;
                const style =
                  finish ||
                  (piece.indoor
                    ? 1
                    : kind === WALL.ROCK
                      ? 5
                      : kind === WALL.HEDGE
                        ? 6
                        : kind === WALL.BUILDING
                          ? 2
                          : 3);
                for (let k = end - 4; k < end; k++) tags[k] = style;
              }
            };
            const place = facade(flat, n, P, cut);
            const pane = (
              c: V3,
              u0: number,
              u1: number,
              y0: number,
              y1: number,
              retail = false,
            ) => {
              if (y0 < cut) return;
              const frame = rgb(0x424641);
              rect(rgb(0x151a1d), u0 - 0.055, u1 + 0.055, y0 - 0.066, y1 + 0.065, 0.025);
              rect(frame, u0 - 0.036, u1 + 0.036, y0 - 0.031, y1 + 0.034, 0.034);
              place(
                retail ? PRINT.shop : PRINT.apartment,
                u0,
                u1,
                y0,
                y1,
                0.043,
                c,
                hash2(x * 61 + Math.round(y0 * 11) + di * 179, z * 73 + Math.round(u0 * 13)),
              );
            };
            const lbox = (
              c: V3,
              u0: number,
              u1: number,
              y0: number,
              y1: number,
              o0: number,
              o1: number,
            ) => {
              if (y1 <= cut) return;
              const a = P(u0, Math.max(y0, cut), o0),
                b = P(u1, y1, o1);
              aabb(walls, c, a[0], a[1], a[2], b[0], b[1], b[2]);
            };
            // Ink strokes are beams with thickness: where this stretch stands on a slab or ends under one, keep them
            // inside it, or they show as stray lines on the ceiling below and the floor above. (Never on a flat map.)
            // Under one, 1.5 cm short of it: 2 mm was closer than the depth buffer resolves at range, and the
            // strokes flickered through the floor upstairs.
            const inkLo = yb > 0 ? 0.003 : -1e9,
              inkHi = multi && (piece.indoor || !piece.roof) ? h - 0.015 : 1e9;
            const line = (u0: number, y0: number, u1: number, y1: number, o = 0.02, t = 0.016) => {
              if (plain || (cut && Math.max(y0, y1) < cut)) return;
              if (cut) {
                y0 = Math.max(y0, cut);
                y1 = Math.max(y1, cut);
              }
              const a = P(u0, Math.min(Math.max(y0, inkLo + t), inkHi - t), o),
                b = P(u1, Math.min(Math.max(y1, inkLo + t), inkHi - t), o);
              beam(ink, a[0], a[1], a[2], b[0], b[1], b[2], t);
            };
            const frame = (
              u0: number,
              u1: number,
              y0: number,
              y1: number,
              o = 0.035,
              t = 0.018,
            ) => {
              line(u0, y0, u1, y0, o, t);
              line(u1, y0, u1, y1, o, t);
              line(u1, y1, u0, y1, o, t);
              line(u0, y1, u0, y0, o, t);
            };
            const y0 = nf === F.WATER ? -0.4 : 0;
            const hL = sideHeight(x - tx, z - tz, di, yb),
              hR = sideHeight(x + tx, z + tz, di, yb);
            // A stand of trees is one mass: no strokes where its clumps differ in height, only round its trunks at a corner.
            const trees =
              !piece.indoor &&
              kind === WALL.HEDGE &&
              forest[c0] === 1 &&
              (!ground || h > FOREST_MIN);
            if (trees) {
              if (ground) {
                if (hL === 0) line(-1, y0, -1, Math.min(h, TRUNK_H), 0, 0.022);
                if (hR === 0) line(1, y0, 1, Math.min(h, TRUNK_H), 0, 0.022);
                line(-1, 0.02, 1, 0.02, 0, 0.022);
              }
            } else {
              if (hL !== h) line(-1, y0, -1, h, 0, 0.022);
              if (hR !== h) line(1, y0, 1, h, 0, 0.022);
              line(-1, 0.02, 1, 0.02, 0, 0.022);
            }

            if (piece.indoor) {
              const rn = Math.round(yb / STOREY) * WH + (z + dz) * W + x + dx,
                st = AREA_STYLES[area[rn]];
              const safe = nf === F.SAFE,
                site = safe ? schemes.get(rn) : undefined,
                raw = roomColor(rn);
              if (site?.style === 'carriage' && h >= 2.69 && cut === 0) {
                // The shutter recess keeps the regular door trim.
                if (def.doorCell[rn] < 0) {
                  rect(rgb(0x283231), -1, 1, 0, h, 0, rgb(0x272a26), 3);
                  const yaw = Math.atan2(dx, dz);
                  stock.place(carriagePane, trs(mx, yb, mz, 0, yaw, 0), site.dado);
                  stock.place(
                    pelmet(site.lv === 2),
                    trs(mx, yb + saloonCeiling(h), mz, 0, yaw, 0),
                    site.dado,
                  );
                  if (dz !== 0 && x % 3 === 1)
                    stock.place(
                      stopBox,
                      trs(mx, yb + 1.276, mz, 0, yaw, 0).mul(trs(-0.96, 0, 0.108)),
                      site.trim,
                    );
                  place(101 + site.lv, -glassW, glassW, paneSill, glassTop, glassFace);
                  continue;
                }
              }
              const tile =
                safe ||
                nf === F.TILES ||
                st.name === 'laundry' ||
                st.name === 'diner' ||
                st.name === 'fish market';
              const industrial = site
                ? site.roof === 'concrete' || site.roof === 'dark'
                : !!(st.hazard || st.ceil === 'concrete' || st.ceil === 'dark');
              const c = site
                ? rgb(site.paint)
                : mix3(
                    raw,
                    rgb(industrial ? 0x928d82 : safe ? 0xcfccbb : 0xbab8aa),
                    industrial ? 0.48 : 0.63,
                  );
              const lower = site
                ? rgb(site.dado)
                : st.wallLo !== undefined
                  ? mix3(rgb(st.wallLo), rgb(0x565c55), 0.47)
                  : safe
                    ? rgb(0x516664)
                    : mul(c, 0.67);
              const trim = site
                ? rgb(site.trim)
                : st.hazard
                  ? rgb(0xac8940)
                  : st.rail
                    ? mix3(rgb(st.rail), rgb(0x41463e), 0.62)
                    : mul(lower, 0.68);
              const hd = Math.min(
                site?.band === 8 ? 1.346 : site?.band === 3 ? 0.858 : 1.04,
                h - 0.12,
              );
              const ht = Math.min(h, hd + 0.082);
              const panel = site ? site.band : tile ? 7 : nf === F.WOOD ? 8 : industrial ? 3 : 1;
              const r = hash2(x * 91 + di * 113 + Math.round(yb), z * 41 + 67);
              const q = hash2(x * 11 + di * 41, z * 67 + 23);
              // Layered skirting, glazed dado or T&G boards, impact rail.
              lbox(mul(lower, 0.5), -1, 1, 0, Math.min(0.123, h), 0, 0.031);
              if (hd > 0.119) rect(mul(lower, 0.71), -1, 1, 0.116, hd, 0, lower, panel);
              lbox(trim, -1, 1, hd, ht, 0, 0.024);
              rect(mul(trim, 0.48), -1, 1, hd, hd + 0.013, 0.027);
              if (st.hazard)
                for (let u = -0.95; u < 1; u += 0.48)
                  quad(walls, rgb(0x222424), n, [
                    ...P(u + 0.16, hd, 0.032),
                    ...P(u, hd, 0.032),
                    ...P(u + 0.074, ht, 0.032),
                    ...P(u + 0.234, ht, 0.032),
                  ]);
              if (h > ht)
                rect(c, -1, 1, ht, h, 0, mul(c, 0.78), site?.lining ?? (industrial ? 3 : 1));
              if (plain || h < 2.4 || site?.style === 'carriage') continue;
              if (st.strip !== undefined && h > 3.43)
                rect(mix3(rgb(st.strip), c, 0.34), -1, 1, 2.37, 2.49, 0.012);
              if (h >= 3.1) {
                const serviceY = h - (industrial ? 0.58 : 0.263);
                // Surface-mounted trunking and a narrow raceway below it.
                lbox(
                  rgb(industrial ? 0x575754 : 0x908d82),
                  -1,
                  1,
                  serviceY,
                  serviceY + 0.094,
                  0,
                  0.088,
                );
                rect(rgb(0x444842), -1, 1, serviceY - 0.027, serviceY, 0.003);
                if (industrial || safe)
                  lbox(rgb(0x514539), -1, 1, serviceY - 0.135, serviceY - 0.095, 0.009, 0.047);
                if (q < 0.66)
                  lbox(rgb(0x4e5047), -0.73, -0.692, serviceY - 0.012, serviceY + 0.105, 0, 0.096);
                if (industrial && r < 0.29) {
                  lbox(rgb(0x55514b), 0.756, 0.895, 0.009, serviceY, 0.002, 0.115);
                  for (let i = 0.19; i < serviceY; i += 1.4)
                    lbox(rgb(0x292c2b), 0.732, 0.919, i, i + 0.036, 0, 0.126);
                }
              }
              if (cut) continue;
              if (
                fit({
                  rn,
                  room: room[rn],
                  h,
                  mx,
                  mz,
                  dx,
                  dz,
                  di,
                  yb,
                  hL,
                  hR,
                  place,
                  lbox,
                  industrial,
                })
              )
                continue;
              const siteSign = site
                ? BRANCH + site.number - 1
                : st.name === 'laundry' || (safe && def.id === 'ch1' && safeNo.get(room[rn]) === 0)
                  ? PRINT.laundry
                  : st.name === 'diner'
                    ? PRINT.diner
                    : safe
                      ? PRINT.safe
                      : 0;
              const key = rn * 4 + di;
              const top = Math.min(
                h - (industrial ? 0.91 : 0.68),
                3.47,
                (ctx.highFittings!.get(key) ?? h) - 0.026,
              );
              if (siteSign && top > 2.74 && (tx ? x : z) % (site ? 12 : 7) === 3 && hL && hR) {
                ctx.highFittings!.set(key, top - 0.699);
                lbox(rgb(0x393831), -0.976, 0.976, top - 0.655, top, 0.015, 0.136);
                place(siteSign, -0.94, 0.94, top - 0.62, top - 0.037, 0.148);
              } else if (q > 0.79 && top > 2.63) {
                ctx.highFittings!.set(key, top - 0.431);
                lbox(rgb(0x6d7067), -0.45, 0.45, top - 0.39, top, 0, 0.085);
                place(PRINT.grille, -0.432, 0.432, top - 0.36, top - 0.024, 0.096);
              } else if (r < 0.18 && q > 0.28) {
                ctx.hung![rn] = 1;
                lbox(rgb(0x463b30), -0.64, 0.64, 1.31, 2.09, 0.003, 0.04);
                place(PRINT.bulletin, -0.61, 0.61, 1.35, 2.05, 0.049);
              } else if ((r > 0.55 && r < 0.79) || (safe && r > 0.84)) {
                ctx.hung![rn] = 1;
                const a = 0.79 * (q - 0.5);
                place(PRINT.notice + Math.floor(q * 5), a - 0.146, a + 0.146, 1.35, 1.764, 0.013);
                if (q < 0.56)
                  place(
                    Math.floor(q * 5) === 2 ? PRINT.missing : PRINT.curfew,
                    a + 0.155,
                    a + 0.451,
                    1.46,
                    1.857,
                    0.015,
                  );
              } else if (q < 0.19) {
                const a = 0.57 - r;
                switches.set(key, a);
                lbox(rgb(0x393c35), a - 0.081, a + 0.081, 1.207, 1.316, 0, 0.035);
                rect(rgb(0xb3b1a4), a - 0.076, a + 0.076, 1.215, 1.31, 0.038);
                for (const dx of [-0.04, 0.031])
                  lbox(rgb(0x716e5d), a + dx - 0.017, a + dx + 0.017, 1.234, 1.285, 0.038, 0.05);
              }
              continue;
            }

            const fac =
              kind === WALL.BUILDING && facadeOf[piece.n] >= 0 ? facades[facadeOf[piece.n]] : null;
            if (fac?.coachwork) {
              rect(rgb(0x303534), -1, 1, y0, h, 0, rgb(0x4c534f), 3);
              continue;
            }
            const c =
              kind === WALL.BUILDING
                ? facadeColor(piece.n, x, z)
                : rgb(
                    WALL_COLOR[kind][
                      Math.floor(
                        hash2(Math.floor(x / 3) + 91, Math.floor(z / 3) + 17) *
                          WALL_COLOR[kind].length,
                      )
                    ],
                  );
            // Walls shade from dark at the ground to full colour at the top; a stretch that starts higher up picks the gradient up where it is.
            const shade0 = yb > 0 ? 0.72 + 0.28 * Math.min(1, yb / piece.y1) : 0.72;
            if (trees) {
              // The blocking plane stays in place behind the open growth.
              // Raised shelves and gaps by a bridge expose only part of it.
              const dark = woods[c0 * 2],
                key = hash2(x + di * 71, z * 3 + 61);
              const shadow = mul(rgb(0x262d1f), dark);
              rect(mul(shadow, 0.5), -1, 1, y0, h, 0, mul(shadow, 1.18), 9);
              if (h - cut > 0.141) {
                const level = yb + Math.max(0, cut);
                const extent = h - Math.max(0, cut);
                const lean = hash2(x * 7 + di, z * 23 + 74);
                if (ground && extent > 4.5) {
                  const w = 0.83 + 0.42 * key;
                  const stature = extent + 2.13 + 3.45 * lean;
                  const base = P((lean - 0.5) * 1.13, 0, -0.255 - 0.24 * key);
                  if (key < 0.71)
                    stock.place(
                      pines[lean < 0.21 ? 2 : 1],
                      trs(base[0], base[1], base[2], 0, lean * 6.283, 0, w, stature / 7.57, w),
                      tint(lean > 0.52 ? 0xfff1c8 : 0xe4eff6, dark * (0.83 + 0.194 * key)),
                    );
                  stock.place(
                    patchModels[lean < 0.21 ? 5 : 4],
                    trs(
                      mx - 0.091 * dx,
                      level + extent - 3.16 - 0.71 * key,
                      mz - 0.091 * dz,
                      0,
                      key * 6.28,
                      0,
                      1.26,
                      1.13 + 0.28 * lean,
                      1.26,
                    ),
                    tint(0xf4f1ea, 0.79 + 0.21 * lean),
                  );
                }
                if (ground && extent > 2.57) {
                  // One outward-facing cluster straddles the top lip,
                  // including on a raised road looking across the crowns.
                  const t = extent - 1.86 - 0.27 * key;
                  stock.place(
                    patchModels[6],
                    trs(
                      mx,
                      level + t,
                      mz,
                      0,
                      Math.atan2(dx, dz),
                      0,
                      1,
                      0.94 + lean * 0.22,
                      0.67 + key * 0.46,
                    ),
                    tint(0xf4f2e8, 0.76 + 0.24 * lean),
                  );
                }
                stock.place(
                  patchModels[key > 0.43 ? 1 : 0],
                  trs(
                    mx,
                    level,
                    mz,
                    0,
                    Math.atan2(dx, dz),
                    0,
                    1,
                    extent / (4.98 + 1.32 * lean),
                    ground ? 0.74 + 0.273 * key : 0.52,
                  ),
                  tint(0xfffaee, dark * (0.891 + 0.18 * key)),
                );
              }
              continue;
            }
            if (kind !== WALL.BUILDING) {
              if (kind === WALL.FENCE) {
                // Security fencing backed by heavy privacy cloth. Place the
                // rail and post profiles in the opaque batch. The finer mesh
                // lives on the backing so far shots cannot see through a wall.
                rect(mul(c, shade0), -1, 1, y0, h, 0, c, M.hoarding);
                const a = hash2(x + di * 91, z * 197);
                const steel = rgb(a < 0.18 ? 0x625345 : 0x737977);
                const iron = rgb(0x424540);
                if (h - cut > 0.197) {
                  lbox(steel, -1, 1, h - 0.104, h - 0.017, 0.002, 0.066);
                  lbox(iron, -0.995, -0.909, y0, h - 0.004, 0.028, 0.102);
                  if (h > 2.715 && h - cut > 1.34)
                    lbox(iron, -1, 1, h - 1.24, h - 1.193, 0.002, 0.036);
                  if (h > 1.5 && a < 0.25) {
                    lbox(steel, -0.998, -0.906, 0.874, 0.979, 0.073, 0.113);
                    rect(rgb(a < 0.132 ? 0xe8c164 : 0xb2b7b2), -0.99, -0.914, 0.886, 0.969, 0.116);
                  }
                  if (cut === 0 && h > 0.36) {
                    lbox(iron, -1, 1, 0.016, 0.151, 0.001, 0.055);
                    if (h > 2 && a < 0.048) {
                      lbox(steel, -0.279, 0.279, 1.311, 1.536, 0, 0.039);
                      place(PRINT.warning, -0.255, 0.255, 1.332, 1.511, 0.045);
                    }
                  }
                }
                continue;
              }
              rect(mul(c, shade0), -1, 1, y0, h, 0, c);
              line(-1, h, 1, h, 0, 0.022);
              if (kind === WALL.HEDGE) {
                const lo = Math.max(0, cut);
                if (h - lo > 0.038) {
                  const k = hash2(x + di * 37, z * 3 + 5);
                  stock.place(
                    patchModels[k > 0.41 ? 2 : 3],
                    trs(mx, yb + lo, mz, 0, Math.atan2(dx, dz), 0, 1, h - lo, 0.858),
                    tint(0xfaf7e8, 0.86 + 0.162 * k),
                  );
                }
              } else if (kind === WALL.SCRAP) {
                // Crushed car shells stacked flat, one to a tile and about 1.15 m to a layer, each its own paint: a squashed
                // strip of window, a dark wheel arch at one end or the other, a chrome bumper line, ink between the layers.
                const LH = 1.15;
                for (let k = 0, ya = Math.max(y0, 0); ya < h - 0.05; k++, ya += LH) {
                  const yz = Math.min(h, ya + LH),
                    r = hash2(x * 7 + k * 13 + di, z * 5 + k * 3),
                    r2 = hash2(z * 11 + k, x * 3 + di * 7 + k);
                  const paint = mul(
                      rgb(SCRAP_PAINT[Math.floor(r * SCRAP_PAINT.length) % SCRAP_PAINT.length]),
                      0.8 + r2 * 0.25,
                    ),
                    lh = yz - ya;
                  rect(mul(paint, 0.82), -0.96, 0.96, ya + 0.05, yz - 0.04, 0.012, paint);
                  if (lh > 0.7) {
                    rect(
                      mul(rgb(0x35506e), 0.9),
                      -0.6 + r2 * 0.2,
                      0.55 + r * 0.15,
                      ya + lh * 0.56,
                      ya + lh * 0.8,
                      0.02,
                    );
                    const wx = r > 0.5 ? 0.42 : -0.78;
                    rect(rgb(0x2b2540), wx, wx + 0.36, ya + 0.05, ya + lh * 0.36, 0.02);
                    rect(rgb(0xc9cfe0), -0.96, 0.96, ya + lh * 0.4, ya + lh * 0.45, 0.02);
                  }
                  line(-1, yz, 1, yz, 0.022, 0.02);
                }
                line(-1, 0, -1, h, 0.022, 0.02);
              } else if (kind === WALL.ROCK && !piece.plain) {
                const lo = cut > 0 ? cut : y0,
                  rise = h - lo;
                if (rise > 0.39) {
                  const q = hash2(x * 11 + 41, z * 7 + 8),
                    t = hash2(x * 19 + 3, z * 5 + 71);
                  const water = nf === F.WATER;
                  const coast = def.id.startsWith('ch6');
                  if (nf !== F.NONE || rise > 0.296) {
                    cliffFace(
                      stock,
                      mx,
                      mz,
                      yb + lo,
                      Math.atan2(dx, dz),
                      rise,
                      q,
                      coast,
                      !water && nf !== F.DIRT && nf !== F.GRASS,
                      yb + h > 9 && def.id.startsWith('ch5') && rise > 3.9,
                    );
                  }
                  // Leave the cap completely free under upstairs floors,
                  // even when it is also the top of a slab.
                  const top = yb + h;
                  const bank = top > 9 && def.id.startsWith('ch5');
                  if (
                    outcrop[c0] ||
                    rise < 1.1 ||
                    top < segTop[piece.n] - 0.013 ||
                    (nf === F.NONE && !bank)
                  )
                    continue;
                  outcrop[c0] = 1;
                  let clear = true;
                  for (let upper = piece.n + WH; upper < N; upper += WH)
                    if (def.floor[upper] !== F.NONE) clear = false;
                  if (!clear) continue;
                  // Require a solid shelf behind this face. Never grow a
                  // tree on the far side of a thin ledge or on a roof path.
                  if (bank && inb(x - dx, z - dz)) {
                    const rear = piece.n - dz * W - dx;
                    let anchored =
                      wall[rear] && def.wallKind[rear] === WALL.ROCK && segTop[rear] >= top - 0.01;
                    for (let level = 0; level < levels; level++) {
                      if (level * STOREY < top - 2.5) continue;
                      for (let j = -1; j <= 1; j++)
                        for (let k = 0; k <= 1; k++) {
                          const u = x - dx * k + dz * j,
                            v = z - dz * k - dx * j;
                          if (inb(u, v) && def.floor[level * WH + v * W + u] !== F.NONE)
                            anchored = false;
                        }
                    }
                    if (anchored) {
                      rockline(stock, x, z, top, dx, dz);
                      continue;
                    }
                  }
                  if (nf === F.NONE) continue;
                  const xx = (x + 0.5) * T,
                    zz = (z + 0.5) * T;
                  const wild = water || nf === F.DIRT || nf === F.GRASS;
                  const wave =
                    0.5 +
                    0.31 * Math.sin(1.37 * x + 0.727 * z) +
                    0.19 * Math.sin(0.419 * x + 0.11 * z);
                  const ht = (wild ? 0.32 + wave * 1.416 : q * 0.431 + 0.141) * (0.68 + 0.59 * t);
                  if (q < 0.94)
                    stock.place(
                      bluff,
                      trs(xx, top - 0.121 * ht, zz, 0, t * 6.28, 0, 1.17, ht, 1.129),
                      tint(coast ? 0x998d77 : 0x7d7869, 0.81 + 0.231 * t),
                    );
                  if (q > 0.57 || wild) {
                    const blades = q < 0.461 ? field[5] : q > 0.74 ? field[1] : field[0];
                    stock.place(
                      blades,
                      trs(
                        xx + dx * 0.66,
                        top - 0.018,
                        zz + dz * 0.66,
                        0,
                        q * 6.28,
                        0,
                        0.861,
                        0.94 + 0.713 * wave,
                        0.861,
                      ),
                      0xf3e5c4,
                    );
                  }
                }
              }
              continue;
            }

            // ---- building exterior.
            const street = ground && (nf === F.ASPHALT || nf === F.SIDEWALK);
            // A building with a look of its own (areas.ts) rolls its dice once, not per 3x3 block: one window style, one colour.
            const bx = fac ? fac.sx : Math.floor(x / 3),
              bz = fac ? fac.sz : Math.floor(z / 3),
              along = (x * Math.abs(tx) + z * Math.abs(tz)) % 3;
            const shopK = hash2(bx * 3 + di, bz * 5 + 7),
              shop = street && h >= 6.5 && shopK < 0.6 && !noShops && !fac?.plain && !fac?.logs;
            if (fac?.boxes) {
              // ---- steel boxes (areas.ts `Facade.boxes`): shipping containers stacked in tiers, or coupled boxcars. Each
              // box its own paint; its long sides ribbed between corner posts, its ends a pair of doors with lock bars.
              const cars = fac.boxes === 'cars',
                LEN = cars ? 5 : 6,
                ox = fac.ox ?? 0,
                oz = fac.oz ?? 0,
                a = fac.alongX ? x - ox : z - oz,
                lane = fac.alongX ? z - oz : x - ox,
                side = fac.alongX ? tx !== 0 : tz !== 0,
                fwd = fac.alongX ? tx : tz, // (+1: the boxes' own direction runs with u)
                bi = Math.floor(a / LEN),
                pos = a - bi * LEN;
              const base = segBase[piece.n],
                total = segTop[piece.n] - base,
                foot = cars ? 0.6 : 0,
                tiers = cars ? 1 : Math.max(1, Math.round(total / 2.6)),
                th = cars ? total - foot : Math.min(2.6, total / tiers);
              if (cars && ground) {
                // The underframe, and a bogie's two wheels under each end of a car.
                rect(rgb(0x2b2540), -1, 1, y0, foot + 0.02);
                if (side && (pos === 0 || pos === LEN - 1))
                  for (const u of [-0.5, 0.5])
                    rect(rgb(0x54506e), u - 0.3, u + 0.3, 0.02, 0.52, 0.02);
              }
              for (let t = 0; t <= tiers; t++) {
                // (Past the last tier: what is left of the wall, the top box's roof rail.)
                const ya = Math.max(0, base + foot + t * th - yb),
                  yz = Math.min(h, t < tiers ? base + foot + (t + 1) * th - yb : h);
                if (yz - ya < 0.02) continue;
                const k1 = hash2(bi * 7 + t * 13 + ox, lane * 5 + t * 3 + oz),
                  k2 = hash2(lane * 11 + t + oz, bi * 3 + t * 7 + ox),
                  paint = mul(
                    rgb(BOX_PAINT[Math.floor(k1 * BOX_PAINT.length) % BOX_PAINT.length]),
                    0.86 + k2 * 0.2,
                  );
                if (t === tiers) {
                  rect(mul(paint, 0.55), -1, 1, ya, yz);
                  continue;
                }
                rect(mul(paint, 0.76), -1, 1, ya, yz, 0, paint);
                rect(mul(paint, 0.45), -1, 1, ya, ya + 0.1, 0.014);
                rect(mul(paint, 0.6), -1, 1, yz - 0.12, yz, 0.014);
                line(-1, yz, 1, yz, 0.02, 0.016);
                if (!side) {
                  // A box's end: two door leaves, four lock bars, a tally plate.
                  for (const u of [-0.62, -0.26, 0.26, 0.62])
                    rect(mul(paint, 1.25), u - 0.03, u + 0.03, ya + 0.16, yz - 0.18, 0.016);
                  rect(
                    mul(paint, 0.5),
                    -0.9,
                    0.9,
                    ya + (yz - ya) * 0.42,
                    ya + (yz - ya) * 0.42 + 0.06,
                    0.018,
                  );
                  rect(rgb(0xfff1c9), 0.34, 0.56, yz - 0.62, yz - 0.4, 0.02);
                  line(0, ya + 0.1, 0, yz - 0.12, 0.02, 0.012);
                  line(-1, ya, -1, yz, 0.02, 0.014);
                  continue;
                }
                for (let u = -0.8; u < 0.9; u += 0.4)
                  rect(mul(paint, 0.84), u - 0.07, u + 0.07, ya + 0.1, yz - 0.12, 0.012);
                // Corner posts where one box ends and the next begins.
                if (pos === 0) {
                  rect(mul(paint, 0.6), -fwd - 0.1, -fwd + 0.1, ya, yz, 0.016);
                  line(-fwd, ya, -fwd, yz, 0.022, 0.016);
                }
                if (pos === LEN - 1) rect(mul(paint, 0.6), fwd - 0.1, fwd + 0.1, ya, yz, 0.016);
                if (cars && pos === 2) {
                  // A boxcar's sliding door, on its rail.
                  rect(mul(paint, 0.7), -0.8, 0.8, ya + 0.1, yz - 0.3, 0.02, mul(paint, 0.9));
                  frame(-0.8, 0.8, ya + 0.1, yz - 0.3, 0.024, 0.014);
                  rect(rgb(0x2b2540), -1, 1, yz - 0.3, yz - 0.24, 0.022);
                  rect(rgb(0xc9cfe0), 0.5, 0.58, ya + 0.9, ya + 1.3, 0.026);
                }
              }
              line(-1, h, 1, h, 0, 0.022);
              continue;
            }
            if (fac?.logs) {
              // ---- log walls: a dark sill log, a stroke between every two logs, a plate log under the eaves, a small window.
              rect(mul(c, 0.5), -1, 1, y0, 0.3);
              rect(mul(c, ground ? 0.74 : shade0), -1, 1, ground ? 0.3 : 0, h, 0, c);
              for (let y = ground ? 0.3 : 0.45; y < h - 0.2; y += 0.45)
                line(-1, y, 1, y, 0.012, 0.009);
              if (piece.roof) {
                rect(mul(c, 0.62), -1, 1, h - 0.22, h, 0.012);
                line(-1, h, 1, h, 0, 0.022);
              }
              if (ground && h >= 2.6 && along === 1 && hash2(bx * 5 + di + x, bz * 3 + z) < 0.6) {
                pane(rgb(WINDOW_DARK), -0.42, 0.42, 1.3, 2.2);
                frame(-0.42, 0.42, 1.3, 2.2);
                line(0, 1.3, 0, 2.2, 0.035, 0.01);
                lbox(mul(c, 0.6), -0.52, 0.52, 1.2, 1.3, 0, 0.08);
              }
              continue;
            }
            const accent = rgb(NEON[Math.floor(hash2(bx + 5, bz + di * 3) * NEON.length)]);
            if (ground) {
              rect(mul(c, 0.5), -1, 1, y0, 0.35);
              rect(mul(c, 0.72), -1, 1, 0.35, h, 0, c);
              line(-1, 0.35, 1, 0.35, 0.012, 0.01);
            } else rect(mul(c, shade0), -1, 1, 0, h, 0, c);
            if (!piece.roof) {
              /* the top meets a floor above: no roofline */
            } else if (h >= 2.5) {
              // Cornice: a lighter lip along the roofline, mitred past the ends of the run.
              const top = mix3(c, WHITE, 0.3);
              // Its top stands 6-15 mm proud of the roof: level with it, the lip (and its mitred ends) overlapped the
              // roof of a neighbour of the same height and flickered. Under a floor over the open side (a walkway
              // along the facade) it stops 1.5 cm short of that floor instead.
              const ky = Math.round((yb + h) / STOREY),
                ax = x + dx,
                az = z + dz;
              const floored =
                Math.abs(yb + h - ky * STOREY) < 1e-3 &&
                ky < levels &&
                inb(ax, az) &&
                def.floor[ky * WH + az * W + ax] !== F.NONE;
              // (Each wall direction a few mm apart, so two lips meeting at an outside corner don't share a top.)
              const dl = di * 0.003;
              lbox(
                top,
                hL !== h ? -1.14 : -1,
                hR !== h ? 1.14 : 1,
                h - 0.42 - dl,
                floored ? h - 0.015 - dl : h + 0.006 + dl,
                0,
                0.14,
              );
              rect(mul(c, 0.6), -1, 1, h - 0.72, h - 0.6, 0.012);
              line(-1, h, 1, h, 0.14, 0.022);
              line(-1, h - 0.42, 1, h - 0.42, 0.14, 0.014);
            } else {
              // A low wall (a parapet, a flatcar's side, a yard wall): a coping stone in place of the cornice.
              if (h >= 0.6)
                lbox(mix3(c, WHITE, 0.3), -1, 1, h - 0.14, h + 0.006 + di * 0.003, 0, 0.06);
              line(-1, h, 1, h, h >= 0.6 ? 0.06 : 0, 0.022);
            }
            if (
              !fac &&
              hR !== 0 &&
              hash2(bx * 7 + 1, bz * 3 + di) < 0.55 &&
              Math.floor((x + tx) / 3) + Math.floor((z + tz) / 3) !== bx + bz &&
              h > 4
            ) {
              lbox(mul(c, 0.42), 0.9, 1.0, 0, h - 0.42, 0, 0.1); // drainpipe where two buildings meet
            }

            // One bare face (areas.ts `Facade.blank`): no windows, no back door.
            if (fac?.blank) continue;
            let firstRow = 2.7;
            if (shop) {
              firstRow = 4.1;
              const glass =
                shopK < 0.42
                  ? dim(rgb(SHOP_LIGHT[Math.floor(hash2(bx, bz + di) * SHOP_LIGHT.length)]))
                  : rgb(0x3a3466);
              if (along === 1 && hash2(bx + di, bz) < 0.5) {
                // Shop door with a lit transom.
                lbox(rgb(0x303836), -0.6, 0.6, 0.035, 2.67, 0.008, 0.032);
                pane(glass, -0.52, 0.52, 2.27, 2.58, true);
                pane(glass, -0.44, 0.44, 0.4, 2.16, true);
                lbox(rgb(0x77736c), -0.53, 0.53, 0.06, 0.26, 0.04, 0.063);
                lbox(rgb(0x847a65), 0.38, 0.414, 0.88, 1.27, 0.044, 0.11);
                if (hash2(x + 38, z) < 0.55) place(PRINT.notice, -0.28, 0.027, 1.27, 1.68, 0.061);
              } else {
                pane(glass, -0.82, 0.82, 0.53, 2.53, true);
                lbox(rgb(0x45433e), -0.022, 0.022, 0.526, 2.55, 0.04, 0.072);
                lbox(mix3(c, WHITE, 0.25), -0.9, 0.9, 0.44, 0.52, 0, 0.12);
                if (hash2(x + 371, z + 92) < 0.12)
                  place(PRINT.blind, -0.85, 0.85, 1.03, 2.6, 0.083);
                if (!cut && shopK < 0.42 && along === 0 && night > 0.3)
                  glows.push({
                    x: P(0, 1.6, 0.3)[0],
                    y: yb + 1.6,
                    z: P(0, 1.6, 0.3)[2],
                    size: 1.7,
                    color: 0xffe2a0,
                    k: 0.35,
                  });
              }
              // Fascia band, then a striped awning on most shops.
              rect(mul(c, 0.45), -1, 1, 3.0, 3.55, 0.012);
              line(-1, 3.55, 1, 3.55, 0.02, 0.012);
              if (shopK < 0.45 && !cut) {
                const out = 0.85,
                  ya = 3.0,
                  yb = 2.68,
                  up: V3 = [dx * 0.35, 0.94, dz * 0.35];
                for (let sIdx = 0; sIdx < 2; sIdx++) {
                  const u0 = sIdx - 1,
                    u1 = sIdx,
                    col = mix3(rgb(0x473d2d), accent, sIdx ? 0.18 : 0.23);
                  quad(walls, col, up, [
                    ...P(u1, yb, out),
                    ...P(u0, yb, out),
                    ...P(u0, ya, 0.02),
                    ...P(u1, ya, 0.02),
                  ]);
                  quad(
                    walls,
                    mul(col, 0.7),
                    [0, -1, 0],
                    [...P(u0, yb, out), ...P(u1, yb, out), ...P(u1, ya, 0.02), ...P(u0, ya, 0.02)],
                  );
                  rect(mul(col, 0.9), u0, u1, yb - 0.2, yb, out);
                }
                line(-1, yb - 0.2, 1, yb - 0.2, out, 0.016);
                line(-1, yb, 1, yb, out, 0.012);
                if (hL !== h || Math.floor((x - tx) / 3) + Math.floor((z - tz) / 3) !== bx + bz)
                  line(-1, ya, -1, yb, out / 2, 0.012);
              }
              if (along === 1) {
                const idx = Math.floor(hash2(bx * 3 + di, bz + 9) * SHOPS.length);
                lbox(rgb(0x222623), -0.974, 0.974, 2.96, 3.636, 0.015, 0.136);
                place(PRINT.sign + idx, -0.93, 0.93, 3.008, 3.59, 0.146);
                const gp = P(0, 3.28, 0.25);
                if (!cut)
                  glows.push({
                    x: gp[0],
                    y: gp[1],
                    z: gp[2],
                    size: 1.5,
                    color: parseInt(SHOPS[idx][3].slice(1), 16),
                    k: 0.28,
                  });
              }
            } else if (
              ground &&
              h >= 4 &&
              along === 1 &&
              hash2(bx * 5 + di, bz * 3 + 1) < 0.35 &&
              nf !== F.WATER
            ) {
              // Plain back door with a little lamp-lit step.
              lbox(rgb(0x252621), -0.53, 0.53, 0.045, 2.26, 0, 0.026);
              rect(rgb(0x4c5651), -0.487, 0.487, 0.065, 2.2, 0.038);
              lbox(rgb(0x84867d), 0.28, 0.429, 0.99, 1.046, 0.04, 0.091);
              lbox(rgb(0x45433e), -0.695, 0.695, 2.29, 2.36, 0.0, 0.21);
              place(PRINT.warning, -0.24, 0.24, 1.34, 1.5, 0.045);
              place(PRINT.grille, -0.302, 0.302, 0.28, 0.47, 0.047);
              lbox(mul(c, 0.5), -0.65, 0.65, 0, 0.12, 0, 0.3);
              firstRow = 4.1;
            }

            // Above the ground, window rows keep to the building's own grid so neighbouring stretches line up.
            if (yb > 0) {
              let gy = 2.7 + 2.3 * Math.ceil((yb + 0.7 - 2.7) / 2.3) - yb;
              while (gy < firstRow - 0.01) gy += 2.3;
              firstRow = gy;
            }
            // Upper windows: one of three styles per building, a few of them lit.
            const style = Math.floor(hash2(bx + 31, bz + 57) * 3),
              wh = style === 2 ? 1.5 : 1.2;
            const sill = mix3(c, WHITE, 0.3);
            for (let y = firstRow, row = 0; y + wh < h - 0.75; y += 2.3, row++) {
              const panes =
                style === 1
                  ? [
                      [-0.78, -0.12],
                      [0.12, 0.78],
                    ]
                  : style === 2
                    ? [[-0.4, 0.4]]
                    : [[-0.52, 0.52]];
              for (let pi = 0; pi < panes.length; pi++) {
                const [u0, u1] = panes[pi];
                const on = hash2(x * 7 + di * 3 + row * 11 + pi * 5, z * 13 + row) < 0.2 * night;
                pane(
                  rgb(
                    on
                      ? WINDOW_LIT[Math.floor(hash2(x + row, z + pi) * WINDOW_LIT.length)]
                      : WINDOW_DARK,
                  ),
                  u0,
                  u1,
                  y,
                  y + wh,
                );
              }
              lbox(
                sill,
                panes[0][0] - 0.08,
                panes[panes.length - 1][1] + 0.08,
                y - 0.1,
                y,
                0,
                0.08,
              );
              if (y > 3.6 && hash2(x * 5 + row, z * 3 + di) < 0.11) {
                lbox(rgb(0xc9c6d6), -0.4, 0.4, y - 0.62, y - 0.14, 0, 0.36); // AC unit
                place(PRINT.grille, -0.385, 0.385, y - 0.6, y - 0.165, 0.372);
              }
            }
          }
      }

    /** An open node: its ceiling (and, with storeys, the roof over that), and door frames towards +x / +z. */
    function openCell(x: number, z: number, k: number, nd: number): void {
      const f = look[nd],
        yb = k * STOREY,
        yc = yb + CEIL_H,
        ramp = def.ramp[nd] !== 0;
      const indoor = isIndoor(f),
        sideDoor = doorNode[nd] === 1; // (a side door's tile: its ceiling, and nothing else)
      // Stairs and ladders have the hole above them instead of a ceiling.
      // (cull.ts counts on these: a ceiling over every indoor tile that is not a stair, a roof over the `roofed` ones.)
      // Nor does a room whose walls are too low to carry one (a flatcar: open to the sky); under walls lower than
      // a storey the ceiling comes down to them (`ceilH`, areas.ts).
      const ch = sideDoor ? CEIL_H : ceilH(nd),
        lowCeil = ch < CEIL_H;
      if (indoor && !ramp && ch > 0) {
        // Which ceiling: the named area's (a garage's bare concrete, a plant's dark deck), timber over a wooden floor,
        // else the suspended tile one in its room's tint. A side door's tile keeps the plain one, real or look-alike.
        const st = AREA_STYLES[sideDoor ? 0 : area[nd]],
          site = !sideDoor && f === F.SAFE ? schemes.get(nd) : undefined,
          kindOf: CeilKind =
            site?.roof ?? st.ceil ?? (f === F.WOOD && !sideDoor ? 'timber' : 'tile'),
          cl = CEILING[kindOf];
        const c = mix3(
          rgb(site?.ceiling ?? st.ceilColor ?? cl.color ?? CEIL_TINT[f] ?? 0xbcb8d4),
          rgb(theme.fog),
          kindOf === 'tile' && f === F.INTERIOR ? 0.12 : cl.fog,
        );
        const b = ceil.pos.length / 3,
          x0 = x * T,
          x1 = x0 + T,
          z0 = z * T,
          z1 = z0 + T;
        // Under another storey the ceiling hangs a hair below the slab line: props and clutter upstairs stand
        // exactly on that line, and their undersides would z-fight with it.
        // (Over a side door's tile in a wall lower than a storey, no higher than the door: it would show over the wall.)
        const yq = lowCeil
          ? yb + ch
          : Math.min(
              multi && k + 1 < levels ? yc - 0.03 : yc,
              sideDoor ? yb + doorTop({ x0: x, z0: z, x1: x, z1: z }, k) : 1e9,
            );
        ceil.pos.push(x0, yq, z0, x1, yq, z0, x1, yq, z1, x0, yq, z1);
        // Its column of the ceiling texture, a texel in from the neighbours'.
        const ua = (cl.cell + 1 / 128) / CEIL_CELLS,
          ub = (cl.cell + 1 - 1 / 128) / CEIL_CELLS;
        ceil.uv.push(ua, z, ub, z, ub, z + 1, ua, z + 1);
        for (let i = 0; i < 4; i++) {
          ceil.nor.push(0, -1, 0);
          ceil.col.push(c[0], c[1], c[2]);
          (ceil.finish ??= []).push(cl.cell === 3 ? 5 : cl.cell);
        }
        ceil.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        // Structural beams (`CEILING`); the tile ceiling keeps a concrete one every 4 tiles in plain interiors. Up to
        // the ceiling (yq), not the slab line: under another storey their tops were the floor above, and flickered.
        if (sideDoor) return;
        const bm = cl.beams;
        if (kindOf === 'tile') {
          if (f === F.INTERIOR && x % 4 === 0)
            aabb(walls, mul(c, 0.72), x0 - 0.16, (lowCeil ? yq : yc) - 0.3, z0, x0 + 0.16, yq, z1);
        } else if (bm) {
          const bc =
              bm.color !== undefined ? mix3(rgb(bm.color), rgb(theme.fog), cl.fog) : mul(c, 0.8),
            hw = bm.w / 2;
          if (bm.axis === 'z' ? x % bm.every === 0 : z % bm.every === 0) {
            if (bm.axis === 'z') aabb(walls, bc, x0 - hw, yq - bm.d, z0, x0 + hw, yq, z1);
            else aabb(walls, bc, x0, yq - bm.d, z0 - hw, x1, yq, z0 + hw);
            if (bm.ink)
              for (const sd of [-1, 1]) {
                if (bm.axis === 'z')
                  beam(
                    ink,
                    x0 + sd * (hw + 0.004),
                    yq - bm.d,
                    z0,
                    x0 + sd * (hw + 0.004),
                    yq - bm.d,
                    z1,
                    0.011,
                  );
                else
                  beam(
                    ink,
                    x0,
                    yq - bm.d,
                    z0 + sd * (hw + 0.004),
                    x1,
                    yq - bm.d,
                    z0 + sd * (hw + 0.004),
                    0.011,
                  );
              }
          }
          const cr = bm.cross;
          if (cr && (bm.axis === 'z' ? z % bm.every === 0 : x % bm.every === 0)) {
            if (bm.axis === 'z')
              aabb(walls, mul(bc, 0.86), x0, yq - cr.d, z0 - cr.w / 2, x1, yq, z0 + cr.w / 2);
            else aabb(walls, mul(bc, 0.86), x0 - cr.w / 2, yq - cr.d, z0, x0 + cr.w / 2, yq, z1);
          }
        }
        // An upstairs room with open air beside it (a lookout, a treehouse deck, a covered bridge) is a canopy:
        // posts along its open edges, at each end of a run and every other tile, or its ceiling hangs in the sky.
        if (k > 0) {
          // (Open to the outside, that is: a void over an indoor floor is an atrium, and its galleries need no posts.)
          const open = (xx: number, zz: number) => {
            if (!inb(xx, zz)) return true;
            let n = k * WH + zz * W + xx;
            if (def.air[n] !== 1) return false;
            while (n >= WH && def.air[n]) n -= WH;
            return def.air[n] === 1 || wall[n] === 1 || !isIndoor(look[n]);
          };
          const done: number[] = [];
          for (const [dx, dz] of DIRS) {
            if (!open(x + dx, z + dz)) continue;
            const tx = -dz,
              tz = dx;
            for (const e of [-1, 1]) {
              const ax = x + tx * e,
                az = z + tz * e,
                an = k * WH + az * W + ax;
              const goesOn =
                inb(ax, az) &&
                !wall[an] &&
                isIndoor(look[an]) &&
                !def.ramp[an] &&
                open(ax + dx, az + dz);
              if (goesOn && !(e < 0 && (x * Math.abs(tx) + z * Math.abs(tz)) % 2 === 0)) continue;
              // The corner of the tile this post stands at, then 0.2 m of post just inside the edge.
              const cx = (x + 0.5 + dx * 0.5 + tx * e * 0.5) * T,
                cz = (z + 0.5 + dz * 0.5 + tz * e * 0.5) * T;
              const key = Math.round(cx * 2) * 4096 + Math.round(cz * 2);
              if (done.includes(key)) continue;
              done.push(key);
              const t0 = goesOn ? -0.1 : -e * 0.02,
                t1 = goesOn ? 0.1 : -e * 0.22;
              const ux0 = cx - dx * 0.02 + tx * t0,
                uz0 = cz - dz * 0.02 + tz * t0,
                ux1 = cx - dx * 0.22 + tx * t1,
                uz1 = cz - dz * 0.22 + tz * t1;
              aabb(
                walls,
                rgb(0x54506e),
                Math.min(ux0, ux1),
                yb,
                Math.min(uz0, uz1),
                Math.max(ux0, ux1),
                yq,
                Math.max(uz0, uz1),
              ); // to the ceiling, not the floor above (flickered)
              for (const [qx, qz] of [
                [ux0, uz0],
                [ux1, uz1],
                [ux0, uz1],
                [ux1, uz0],
              ])
                beam(ink, qx, yb + 0.02, qz, qx, yc - 0.02, qz, 0.011);
            }
          }
        }
        // A roof slab over rooms with nothing built on them, for whoever is a storey higher.
        // (Under low walls it lies level with their tops, in their roofs' colour: one flat roof, walls and room.)
        if (roofed(nd)) {
          const yr = roofY(nd),
            rc = lowCeil
              ? mix3(
                  rgb(
                    theme.buildings[
                      Math.floor(
                        hash2(Math.floor(x / 3) + 91, Math.floor(z / 3) + 17) *
                          theme.buildings.length,
                      )
                    ],
                  ),
                  rgb(ROOF_C),
                  0.88,
                )
              : rgb(ROOF_C);
          quad(walls, rc, [0, 1, 0], [x0, yr, z0, x0, yr, z1, x1, yr, z1, x1, yr, z0]);
          for (let di = 0; di < 4; di++) {
            const [dx, dz] = DIRS[di],
              ax = x + dx,
              az = z + dz;
            if (!inb(ax, az)) continue;
            const m = k * WH + az * W + ax;
            if ((roofed(m) && roofY(m) >= yr - 0.01) || (wall[m] && segTop[m] >= yr - 0.01))
              continue;
            sideQuad(walls, mul(rc, 0.8), x, z, di, lowCeil ? yq : yc, yr);
          }
        }
      }
      if (def.floor[nd] === F.NONE || f === F.WATER || ramp || sideDoor) return;
      // Door frames and headers where the floor type changes (room thresholds, building entrances).
      for (const [ox, oz] of [
        [1, 0],
        [0, 1],
      ]) {
        if (!inb(x + ox, z + oz)) continue;
        const md = nd + oz * W + ox,
          g = def.floor[md] === F.NONE || def.ramp[md] || doorNode[md] ? F.NONE : look[md];
        if (g === F.NONE || g === F.WATER || g === f || !(indoor || isIndoor(g))) continue;
        const entrance = indoor !== isIndoor(g);
        const ix = indoor ? x : x + ox,
          iz = indoor ? z : z + oz; // the indoor side
        // The header hangs from the ceiling: the lower of the two rooms', and none at all in a room open to the sky.
        const hc = entrance ? ceilH(k * WH + iz * W + ix) : Math.min(ceilH(nd), ceilH(md)),
          lowDoor = hc < CEIL_H;
        if (hc <= 0) continue;
        const wallC = (() => {
          const ni = k * WH + iz * W + ix;
          return room[ni] >= 0 ? roomColor(ni) : rgb(0x8f8aa8);
        })();
        // An entrance takes its building's colour. A wide one can straddle two colour blocks, so every tile
        // of the opening uses the block its first tile is in (one header, one colour).
        let hx = ix,
          hz = iz;
        if (entrance)
          for (let s = 0; s < 8; s++) {
            const px = hx - oz,
              pz = hz - ox,
              qx = px + (indoor ? ox : -ox),
              qz = pz + (indoor ? oz : -oz);
            if (!inb(px, pz) || !inb(qx, qz)) break;
            const pn = k * WH + pz * W + px,
              qn = k * WH + qz * W + qx;
            if (
              doorNode[pn] ||
              doorNode[qn] ||
              def.floor[pn] === F.NONE ||
              def.ramp[pn] ||
              look[pn] !== look[k * WH + iz * W + ix] ||
              def.floor[qn] === F.NONE ||
              def.ramp[qn] ||
              isIndoor(look[qn])
            )
              break;
            hx = px;
            hz = pz;
          }
        // (...or the colour of the building's own facade, where the wall the opening is cut in has one.)
        let jamb = -1;
        if (entrance)
          for (const [qx, qz] of DIRS) {
            const jn = k * WH + (hz + qz) * W + hx + qx;
            if (inb(hx + qx, hz + qz) && wall[jn] && facadeOf[jn] >= 0) {
              jamb = jn;
              break;
            }
          }
        const frameBase = entrance
          ? mix3(
              jamb >= 0
                ? facadeColor(jamb, hx, hz)
                : rgb(
                    theme.buildings[
                      Math.floor(
                        hash2(Math.floor(hx / 3) + 91, Math.floor(hz / 3) + 17) *
                          theme.buildings.length,
                      )
                    ],
                  ),
              WHITE,
              0.2,
            )
          : mul(mix3(wallC, WHITE, 0.25), 0.8);
        const col = mix3(frameBase, rgb(entrance ? 0x55564f : 0x7f817b), entrance ? 0.796 : 0.737);
        const ex = (x + ox) * T,
          ez = (z + oz) * T; // edge origin
        // An entrance's header stands proud of the ceiling line, unless a floor is laid over either side of it.
        const floored =
          multi &&
          k + 1 < levels &&
          (def.floor[nd + WH] !== F.NONE || def.floor[md + WH] !== F.NONE);
        // Under a floor the header stops 1.5 cm short of it (the ceiling hangs at 3 cm): level with it, it flickered.
        // (Under low walls an entrance's ends level with their top, where the roof lies.)
        const th = 0.15,
          ylo = yb + (entrance ? hc - 0.55 : hc - 0.4),
          yhi = lowDoor
            ? yb + hc + (entrance ? ROOF_T : 0)
            : yb + (entrance && !floored ? CEIL_H + 0.95 : floored ? CEIL_H - 0.015 : CEIL_H);
        const a0 = ox ? z * T : x * T,
          a1 = a0 + T; // extent along the edge
        const bx0 = ox ? ex - th : a0,
          bx1 = ox ? ex + th : a1,
          bz0 = ox ? a0 : ez - th,
          bz1 = ox ? a1 : ez + th;
        aabb(walls, col, bx0, ylo, bz0, bx1, yhi, bz1);
        // Galvanised lower lip and a dark recess on both faces. Extend the
        // coping to protect exterior joints without intruding into a slab.
        const wrap = (c: V3, u0: number, u1: number, y0: number, y1: number, d: number) => {
          if (ox) aabb(walls, c, ex - d, y0, u0, ex + d, y1, u1);
          else aabb(walls, c, u0, y0, ez - d, u1, y1, ez + d);
        };
        wrap(rgb(0x313330), a0, a1, ylo - 0.01, ylo + 0.11, th + 0.021);
        wrap(rgb(0x777c73), a0, a1, ylo + 0.029, ylo + 0.059, th + 0.037);
        if (entrance) {
          wrap(mul(col, 0.54), a0, a1, yhi - 0.155, yhi - 0.121, th + 0.02);
          wrap(rgb(0x494b47), a0, a1, yhi - 0.064, yhi + 0.002, th + 0.071);
        }
        // Jambs where the opening ends at a wall.
        for (const side of [-1, 1]) {
          const sx = ox ? 0 : side,
            sz = ox ? side : 0;
          // ...or, upstairs, at open air (a gate onto a bridge or a deck): posts, so the header is not left floating.
          const open = (xx: number, zz: number) =>
            k > 0 && inb(xx, zz) && def.air[k * WH + zz * W + xx] === 1;
          if (!(
            wallAt(x + sx, z + sz, k) ||
            wallAt(x + ox + sx, z + oz + sz, k) ||
            open(x + sx, z + sz) ||
            open(x + ox + sx, z + oz + sz)
          ))
            continue;
          const q = side < 0 ? a0 : a1,
            q0 = side < 0 ? q : q - 0.14,
            q1 = side < 0 ? q + 0.14 : q;
          if (ox) aabb(walls, col, ex - th, yb, q0, ex + th, ylo, q1);
          else aabb(walls, col, q0, yb, ez - th, q1, ylo, ez + th);
          // Replace the painted edge at kick height with a bolted guard.
          const a = side < 0 ? q1 - 0.03 : q0,
            b = a + 0.03;
          wrap(rgb(0x3a3d38), a, b, yb + 0.012, ylo, th + 0.011);
          const plate = entrance ? 0x5e6057 : 0x717671;
          wrap(rgb(plate), q0, q1, yb + 0.009, yb + 0.546, th + 0.026);
          wrap(rgb(0x363831), q0, q1, yb + 0.034, yb + 0.107, th + 0.031);
          if (entrance) {
            for (let j = 0; j < 3; j++) {
              const y = yb + 0.597 + 0.127 * j;
              wrap(rgb(j === 1 ? 0x272a29 : 0xa78046), q0, q1, y, y + 0.127, th + 0.017);
            }
          }
          for (const y of [yb + 0.154, yb + 0.49])
            wrap(rgb(0x383832), q0 + 0.052, q1 - 0.051, y, y + 0.031, th + 0.037);
        }
      }
    }
    /** Flat roofs on the wall stacks of column (x,z) that end in open air low enough to be looked down on. */
    function roofTops(x: number, z: number): void {
      const c = z * W + x;
      for (let k = 0; k < levels; k++) {
        const nd = k * WH + c;
        if (!wall[nd] || (k + 1 < levels && wall[nd + WH] && segBase[nd + WH] === segBase[nd]))
          continue; // not the top of its stack
        const t = segTop[nd];
        if (t > eyeMax || (k + 1 < levels && !def.air[nd + WH] && t >= (k + 1) * STOREY - 0.01))
          continue; // out of sight, or something stands on it
        const kind = def.wallKind[nd],
          x0 = x * T,
          z0 = z * T;
        let col: V3;
        if (kind === WALL.BUILDING) col = mix3(facadeColor(nd, x, z), rgb(ROOF_C), 0.88);
        else {
          // Rock, hedge and fence tops: one tone for the whole mass (the faces keep their per-block colours),
          // with broad, faint drifts and a darker rim along the drop so a plateau still has some form.
          let rim = false;
          for (const [dx, dz] of DIRS) {
            const ax = x + dx,
              az = z + dz;
            if (
              inb(ax, az) &&
              !(wall[k * WH + az * W + ax] && segTop[k * WH + az * W + ax] >= t - 0.05)
            )
              rim = true;
          }
          const drift =
            hash2(Math.floor((x + z) / 7) + 3, Math.floor((x - z + 4096) / 9) + 11) < 0.35
              ? 0.965
              : 1;
          col = mul(TOP_COLOR[kind] ?? rgb(WALL_COLOR[kind][0]), (rim ? 0.9 : 1) * drift);
          // A stand of trees from above: the dark of its canopy, between the crowns.
          if (kind === WALL.HEDGE && forest[c] && segBase[nd] === 0)
            col = mul(rgb(0x37482c), 0.86 * woods[c * 2] * drift);
        }
        quad(walls, col, [0, 1, 0], [x0, t, z0, x0, t, z0 + T, x0 + T, t, z0 + T, x0 + T, t, z0]);
      }
    }

    /** Rooted conifers along the playable edge. The shelter belt in the
     * next two rows rises from behind the dark blocking plane. */
    function crowns(x: number, z: number) {
      const c = z * W + x,
        row = tree[c],
        top = segTop[c],
        dark = woods[2 * c],
        grow = woods[2 * c + 1];
      const a = hash2(x * 7 + 1, z * 5 + 3),
        b = hash2(x * 3 + 11, z * 11 + 5),
        k = hash2(x + 29, z * 13 + 7),
        v = hash2(x * 17, z + 41),
        r = hash2(x * 37 + 37, z + 43);
      const px = (x + 0.5) * T + (a - 0.5) * 1.38,
        pz = (z + 0.5) * T + (v - 0.5) * 1.38;
      const tip = top + 1.47 + 4.71 * k + (grow - 1) * 7.13;
      const w = (0.966 + 0.382 * a) * grow;
      const paint = tint(
        r > 0.69 ? 0xe6f4ee : r > 0.27 ? 0xf9f8ef : 0xfdeecc,
        dark * (0.812 + 0.201 * b),
      );
      if (row === 1 && v > 0.54) {
        stock.place(
          pines[b < 0.42 ? 2 : 1],
          trs(px, 0, pz, 0, r * 6.28, 0, w, Math.max(1, tip / 7.57), w),
          paint,
        );
      } else if (row === 2 || v > 0.39) {
        const ht = tip - top + 4.23,
          s = w * 1.18;
        stock.place(
          patchModels[4 + (r < 0.13 ? 1 : 0)],
          trs(px, top - 3.21, pz, 0, b * 6.28, 0, s, ht / 5.46, s),
          paint,
        );
      }
    }
    /** A gabled roof on a small building (areas.ts): two slopes over eaves 0.3 m out, gable ends in the wall's colour, a chimney. */
    function gable(r: Roof): void {
      // a: along the ridge, b: across it. The rise is 1.6 m on a shed and grows with the span (to 3.6 m on a house 16 m
      // deep), or the roof lies too flat to be seen from the street.
      const EAVE = 0.4,
        y0 = r.y + 0.03,
        RISE = Math.max(
          1.6,
          Math.min(3.6, ((r.alongX ? r.z1 - r.z0 : r.x1 - r.x0) + 1) * T * 0.21),
        ),
        y1 = y0 + RISE;
      const a0 = (r.alongX ? r.x0 : r.z0) * T - EAVE,
        a1 = ((r.alongX ? r.x1 : r.z1) + 1) * T + EAVE,
        b0 = (r.alongX ? r.z0 : r.x0) * T - EAVE,
        b1 = ((r.alongX ? r.z1 : r.x1) + 1) * T + EAVE;
      const bm = (b0 + b1) / 2,
        half = (b1 - b0) / 2,
        sl = Math.hypot(half, RISE);
      const P = (a: number, y: number, b: number): number[] => (r.alongX ? [a, y, b] : [b, y, a]);
      const N3 = (a: number, y: number, b: number): V3 => (r.alongX ? [a, y, b] : [b, y, a]);
      const rc = rgb(r.color),
        eave = mul(rc, 0.82),
        end = mix3(rgb(r.gable), WHITE, 0.12);
      for (const sd of [-1, 1]) {
        const be = sd < 0 ? b0 : b1;
        poly(
          walls,
          [P(a0, y0, be), P(a1, y0, be), P(a1, y1, bm), P(a0, y1, bm)],
          N3(0, half / sl, (sd * RISE) / sl),
          [eave, eave, rc, rc],
        );
        beam(
          ink,
          ...(P(a0, y0, be) as [number, number, number]),
          ...(P(a1, y0, be) as [number, number, number]),
          0.024,
        );
        const ae = sd < 0 ? a0 : a1;
        poly(walls, [P(ae, y0, b0), P(ae, y0, b1), P(ae, y1 - 0.02, bm)], N3(sd, 0, 0), [
          mul(end, 0.86),
          mul(end, 0.86),
          end,
        ]);
        beam(
          ink,
          ...(P(ae, y0, b0) as [number, number, number]),
          ...(P(ae, y0, b1) as [number, number, number]),
          0.02,
        );
        for (const be2 of [b0, b1]) {
          const p = P(ae, y0, be2),
            q = P(ae, y1, bm);
          slant(ink, p[0], p[1], p[2], q[0], q[1], q[2], 0.024);
        }
      }
      // The soffit, so the eaves have an underside.
      poly(
        walls,
        [P(a0, y0, b0), P(a1, y0, b0), P(a1, y0, b1), P(a0, y0, b1)],
        [0, -1, 0],
        mul(rc, 0.55),
      );
      beam(
        ink,
        ...(P(a0, y1, bm) as [number, number, number]),
        ...(P(a1, y1, bm) as [number, number, number]),
        0.028,
      );
      // Chimney: a 0.6 m box through one slope, a third of the way along, its strokes starting at the roof.
      const k = hash2(r.x0 * 5 + 3, r.z0 * 3 + 7),
        ca = a0 + (a1 - a0) * (k < 0.5 ? 0.3 : 0.7),
        cb = bm + (hash2(r.x0 + 7, r.z0 + 3) < 0.5 ? -1 : 1) * half * 0.3,
        ct = y1 + 0.5;
      const lo = P(ca - 0.3, y0 + RISE * 0.4, cb - 0.3),
        hi = P(ca + 0.3, ct, cb + 0.3),
        brick = mul(mix3(rc, rgb(0x9a5a50), 0.6), 0.9);
      aabb(walls, brick, lo[0], lo[1], lo[2], hi[0], hi[1], hi[2]);
      const l2 = P(ca - 0.36, ct - 0.14, cb - 0.36),
        h2 = P(ca + 0.36, ct + 0.02, cb + 0.36);
      aabb(walls, mul(brick, 0.7), l2[0], l2[1], l2[2], h2[0], h2[1], h2[2]);
      for (const sa of [-1, 1])
        for (const sb of [-1, 1]) {
          const yr = y0 + RISE * (1 - Math.abs(cb + sb * 0.36 - bm) / half) + 0.03,
            p = P(ca + sa * 0.31, yr, cb + sb * 0.31),
            q = P(ca + sa * 0.31, ct - 0.14, cb + sb * 0.31);
          beam(ink, p[0], p[1], p[2], q[0], q[1], q[2], 0.014);
          const e0 = P(ca + sa * 0.37, ct + 0.02, cb + sb * 0.37),
            e1 = P(ca - sa * 0.37, ct + 0.02, cb + sb * 0.37),
            e2 = P(ca + sa * 0.37, ct + 0.02, cb - sb * 0.37);
          if (sa > 0) beam(ink, e0[0], e0[1], e0[2], e1[0], e1[1], e1[2], 0.014);
          if (sb > 0) beam(ink, e0[0], e0[1], e0[2], e2[0], e2[1], e2[2], 0.014);
        }
    }
    for (const r of roofs) if (r.x0 >= cx0 && r.x0 < cx1 && r.z0 >= cz0 && r.z0 < cz1) gable(r);

    for (const b of suspended)
      if (b.x >= cx0 * T && b.x < cx1 * T && b.z >= cz0 * T && b.z < cz1 * T)
        dispensary(b, walls, flat);
    // Lit panes and ink strokes lie on the wall faces (within a few centimetres): "deco", dropped once in the fog.
    ctx.put(walls, toonMat);
    for (const mi of ctx.put(flat, cityMat, true)) mi.setParameter('uTex', fronts);

    for (const mi of ctx.put(ceil, ceilMat)) mi.setParameter('uTex', ceilTex);
  });
  return { runs, suspended, racks: servicePlan(def, ceilH, suspended) };
}
