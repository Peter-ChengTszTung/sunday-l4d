// Architecture: wall faces (interior trim, exterior shopfronts, windows,
// cornices), door frames at floor changes, and ceilings. Built per chunk as
// three merged meshes (toon, flat/unlit, ink strokes) plus one ceiling mesh.
//
// Storeys: a wall column shows a face wherever the space beside it is open at that height, so each
// (cell, direction) yields a list of `Piece`s: one per storey band, with outdoor bands that have
// nothing between them joined into one tall facade. On a flat map that is exactly one piece per
// face, from the ground to the wall's top (or the ceiling indoors), as it always was. Maps with
// storeys also get the taller wall's face above a lower neighbour, flat roofs on wall tops that
// can be looked down on, and a roof over rooms with nothing built on them.
import { TILE, CEIL_H, STOREY } from '../../shared/constants';
import {
  F,
  WALL,
  isIndoor,
  hash2,
  normalizePoly,
  pointInPoly,
  polySignedArea,
  type PolyBuilding,
} from '../../shared/level';
import { toonMat, ceilMat, flatMat, inkLineMat, canvasTexture, rgb, type V3 } from './gfx';
import { type Ctx, newGeo, beam, quad, sideQuad, aabb, mul, mix3, ROOF_T } from './worldkit';
import type { Geo } from './geo';
import type { GlowSpot } from './atmo';
import { closedStoreys } from './sidedoors';
import {
  AREA_STYLES,
  areaMap,
  wallCaps,
  ceilingUnder,
  buildings,
  BOX_PAINT,
  type CeilKind,
  type Roof,
} from './areas';

const T = TILE;
/** Safe rooms: terracotta, a shade of its own for each room of a chapter (in map order). */
const SAFE_WALLS = [0xe0884f, 0xe89a52, 0xd97a56, 0xe6935f, 0xd88a44, 0xe58a6a];
const WALL_COLOR: Record<number, number[]> = {
  [WALL.ROCK]: [0x7d6f73, 0x8a7a72, 0x6f6578],
  [WALL.HEDGE]: [0x3f8f5a, 0x4a9a62, 0x37804f],
  [WALL.FENCE]: [0x8f93a8, 0x9a9db0],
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
/** Tree lines (tall hedge walls): the trunk band and how high it goes, the canopy's greens, how many rows of crowns stand behind an edge. */
const TRUNK = 0x2f5a44,
  TRUNK_H = 2.5,
  CANOPY = [0x2f6f4a, 0x3a8056, 0x4a9a62],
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
const OPP = [1, 0, 3, 2];
const S2 = Math.SQRT1_2;
/**
 * 45° bevelled wall geometry (mirrors `BEVEL` in shared/level.ts: 1=NW, 2=NE, 3=SW, 4=SE).
 * Each entry names the cut-open corner; the solid wall is the opposite right-triangle prism.
 * `a`/`b` are the diagonal hypotenuse endpoints in tile-local [0..1] coords (running along tangent `t = (-nz, nx)`),
 * `c` is the solid right-angle corner, `cut` is the open corner, `[nx, nz]` is the outward diagonal normal,
 * `cutMask` marks which `DIRS` sides are cut away, `openN` lists neighbor offsets on the cut side,
 * and `stepA`/`stepB` are the diagonal neighbors past `a` and `b`.
 */
const BEVEL_GEO: ReadonlyArray<{
  a: [number, number];
  b: [number, number];
  c: [number, number];
  cut: [number, number];
  nx: number;
  nz: number;
  cutMask: number;
  openN: readonly [number, number][];
  stepA: [number, number];
  stepB: [number, number];
} | null> = [
  null,
  // 1 = NW cut open -> solid SE triangle (NE, SE, SW)
  {
    a: [0, 1],
    b: [1, 0],
    c: [1, 1],
    cut: [0, 0],
    nx: -S2,
    nz: -S2,
    cutMask: (1 << 1) | (1 << 3),
    openN: [
      [-1, 0],
      [0, -1],
      [-1, -1],
    ],
    stepA: [-1, 1],
    stepB: [1, -1],
  },
  // 2 = NE cut open -> solid SW triangle (NW, SW, SE)
  {
    a: [0, 0],
    b: [1, 1],
    c: [0, 1],
    cut: [1, 0],
    nx: S2,
    nz: -S2,
    cutMask: (1 << 0) | (1 << 3),
    openN: [
      [1, 0],
      [0, -1],
      [1, -1],
    ],
    stepA: [-1, -1],
    stepB: [1, 1],
  },
  // 3 = SW cut open -> solid NE triangle (NW, NE, SE)
  {
    a: [1, 1],
    b: [0, 0],
    c: [1, 0],
    cut: [0, 1],
    nx: -S2,
    nz: S2,
    cutMask: (1 << 1) | (1 << 2),
    openN: [
      [-1, 0],
      [0, 1],
      [-1, 1],
    ],
    stepA: [1, 1],
    stepB: [-1, -1],
  },
  // 4 = SE cut open -> solid NW triangle (NW, NE, SW)
  {
    a: [1, 0],
    b: [0, 1],
    c: [0, 0],
    cut: [1, 1],
    nx: S2,
    nz: S2,
    cutMask: (1 << 0) | (1 << 2),
    openN: [
      [1, 0],
      [0, 1],
      [1, 1],
    ],
    stepA: [1, -1],
    stepB: [-1, 1],
  },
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
/** Ear-clipping triangulator for any simple 2D polygon (`polySignedArea > 0` in `(x, z)`). */
function earclip2D(pts: readonly [number, number][]): number[] {
  const n = pts.length;
  if (n < 3) return [];
  const idx: number[] = [];
  for (let i = 0; i < n; i++) idx.push(i);
  const tris: number[] = [];

  const cross = (a: [number, number], b: [number, number], c: [number, number]) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

  const inTri = (
    p: [number, number],
    a: [number, number],
    b: [number, number],
    c: [number, number],
  ) => {
    const c1 = cross(a, b, p);
    const c2 = cross(b, c, p);
    const c3 = cross(c, a, p);
    return c1 >= -1e-7 && c2 >= -1e-7 && c3 >= -1e-7;
  };

  let guard = n * n + 16;
  while (idx.length > 3 && guard-- > 0) {
    let clipped = false;
    const m = idx.length;
    for (let i = 0; i < m; i++) {
      const ia = idx[(i + m - 1) % m];
      const ib = idx[i];
      const ic = idx[(i + 1) % m];
      const a = pts[ia],
        b = pts[ib],
        c = pts[ic];
      if (cross(a, b, c) <= 1e-7) continue;
      let anyInside = false;
      for (let j = 0; j < m; j++) {
        const ij = idx[j];
        if (ij === ia || ij === ib || ij === ic) continue;
        if (inTri(pts[ij], a, b, c)) {
          anyInside = true;
          break;
        }
      }
      if (!anyInside) {
        tris.push(ia, ib, ic);
        idx.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) break;
  }
  if (idx.length === 3) tris.push(idx[0], idx[1], idx[2]);
  return tris;
}

/** Squared minimum distance from point `(px, pz)` to any edge segment of polygon `pts`. */
function distToPolyEdge2(px: number, pz: number, pts: readonly [number, number][]): number {
  let minD2 = Infinity;
  for (let i = 0, n = pts.length; i < n; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % n];
    const ex = bx - ax,
      ez = bz - az;
    const len2 = ex * ex + ez * ez;
    const t = len2 < 1e-10 ? 0 : Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / len2));
    const dx = px - (ax + ex * t),
      dz = pz - (az + ez * t);
    const d2 = dx * dx + dz * dz;
    if (d2 < minD2) minD2 = d2;
  }
  return minD2;
}

/** Base roof height (metres) atop `pb`, used by `arch.ts` and `world.ts` to seat rooftop signs cleanly. */
export function polyRoofTopY(pb: PolyBuilding): number {
  const yb = (pb.lv ?? 0) * STOREY;
  const h = pb.height;
  if (pb.roofKind === 'stepped') {
    const norm = normalizePoly(pb.points);
    if (norm.length >= 3) {
      const ptsM: [number, number][] = norm.map(([x, z]) => [x * T, z * T]);
      if (insetPoly2D(ptsM, (pb.stepInset ?? 0.75) * T)) return yb + h + (pb.stepHeight ?? 2.2);
    }
  } else if (pb.roofKind === 'mansard') {
    const norm = normalizePoly(pb.points);
    if (norm.length >= 3) {
      const ptsM: [number, number][] = norm.map(([x, z]) => [x * T, z * T]);
      if (insetPoly2D(ptsM, 1.4) || insetPoly2D(ptsM, 1.0) || insetPoly2D(ptsM, 0.65)) {
        return yb + h + 0.02 + Math.min(2.6, Math.max(1.8, h * 0.25));
      }
    }
  }
  return yb + h;
}

/** Shrink a simple 2D polygon (`polySignedArea > 0`) inward by `inset` metres; returns `null` if degenerate. */
function insetPoly2D(pts: readonly [number, number][], inset: number): [number, number][] | null {
  const n = pts.length;
  if (n < 3) return null;
  const norms: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % n];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    norms.push([(bz - az) / len, -(bx - ax) / len]);
  }
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const [nx0, nz0] = norms[(i + n - 1) % n];
    const [nx1, nz1] = norms[i];
    let bx = -(nx0 + nx1),
      bz = -(nz0 + nz1);
    const bl = Math.hypot(bx, bz);
    if (bl < 1e-4) {
      out.push([pts[i][0] - nx1 * inset, pts[i][1] - nz1 * inset]);
    } else {
      bx /= bl;
      bz /= bl;
      const denom = Math.max(0.55, -(nx1 * bx + nz1 * bz));
      const d = Math.min(inset * 1.8, inset / denom);
      out.push([pts[i][0] + bx * d, pts[i][1] + bz * d]);
    }
  }
  if (polySignedArea(out) < 2.5) return null;
  for (let i = 0; i < n; i++) {
    const [ax, az] = out[i];
    const [bx, bz] = out[(i + 1) % n];
    if (Math.hypot(bx - ax, bz - az) < 0.22) return null;
  }
  return out;
}

/** A tree crown: a six-sided cone from a ring of radius `r` at `y0` to its tip at `y1`, darker at the foot; `cap` closes it underneath. */
function crown(
  g: Geo,
  cx: number,
  cz: number,
  y0: number,
  y1: number,
  r: number,
  c: V3,
  turn: number,
  cap: boolean,
): void {
  const o = g.pos.length / 3,
    lo = mul(c, 0.74),
    hi = mul(c, 1.12),
    slope = r / (y1 - y0),
    nl = Math.hypot(1, slope);
  for (let i = 0; i < 6; i++) {
    const a = turn + (i * Math.PI) / 3,
      ca = Math.cos(a),
      sa = Math.sin(a);
    g.pos.push(cx + ca * r, y0, cz + sa * r);
    g.nor.push(ca / nl, slope / nl, sa / nl);
    g.col.push(lo[0], lo[1], lo[2]);
  }
  g.pos.push(cx, y1, cz);
  g.nor.push(0, 1, 0);
  g.col.push(hi[0], hi[1], hi[2]);
  for (let i = 0; i < 6; i++) g.idx.push(o + 6, o + ((i + 1) % 6), o + i);
  if (!cap) return;
  const q = g.pos.length / 3,
    under = mul(c, 0.66);
  for (let i = 0; i < 6; i++) {
    g.pos.push(g.pos[(o + i) * 3], y0, g.pos[(o + i) * 3 + 2]);
    g.nor.push(0, -1, 0);
    g.col.push(under[0], under[1], under[2]);
  }
  for (let i = 1; i < 5; i++) g.idx.push(q, q + i, q + i + 1);
}

export function buildArchitecture(ctx: Ctx, glows: GlowSpot[]): void {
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
  const bevelArr = (def as { bevel?: Uint8Array }).bevel;
  /** Bevel kind (0..4) at node `nd`, inheriting from the wall stack's base storey if auto-continued upward. */
  const bevelOf = (nd: number): number => {
    if (!bevelArr) return 0;
    const v = bevelArr[nd];
    if (v) return v;
    if (!wall[nd]) return 0;
    const baseLv = Math.round(segBase[nd] / STOREY);
    const k = (nd / WH) | 0;
    return baseLv < k ? bevelArr[baseLv * WH + (nd % WH)] : 0;
  };
  const bevelCuts = (bk: number, di: number): boolean =>
    bk > 0 && bk < BEVEL_GEO.length && (BEVEL_GEO[bk]!.cutMask & (1 << di)) !== 0;
  /** First non-wall neighbor node adjacent to a bevel's cut-open corner, for sampling indoor/outdoor look. */
  const bevelOpenNode = (x: number, z: number, k: number, bk: number): number => {
    const bg = BEVEL_GEO[bk];
    if (!bg) return -1;
    for (const [ox, oz] of bg.openN) {
      const nx = x + ox,
        nz = z + oz;
      if (!inb(nx, nz)) continue;
      const nn = k * WH + nz * W + nx;
      if (!wall[nn]) return nn;
    }
    return -1;
  };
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
  // Safe rooms take the terracottas in turn, so no two of a chapter's first six are the same shade.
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
  // Explicit FacadeOverride flags (`industrial`, `pilasters`) read directly without changing areas.ts.
  const facadeFlags = new Uint8Array(N); // bit 1 = industrial, bit 2 = pilasters
  if (def.facadeOverrides?.length) {
    for (const o of def.facadeOverrides) {
      const bits = (o.industrial ? 1 : 0) | (o.pilasters ? 2 : 0);
      if (!bits) continue;
      const lv0 = Math.max(0, Math.min(levels - 1, o.lv));
      const lv1 =
        o.storeys !== undefined
          ? Math.min(levels - 1, lv0 + Math.max(1, o.storeys) - 1)
          : levels - 1;
      for (let k = lv0; k <= lv1; k++) {
        const off = k * WH;
        for (let z = Math.max(0, o.z0); z <= Math.min(H - 1, o.z1); z++)
          for (let x = Math.max(0, o.x0); x <= Math.min(W - 1, o.x1); x++)
            facadeFlags[off + z * W + x] |= bits;
      }
    }
  }
  // PolyBuilding occlusion table: suppresses WALL.BUILDING exterior faces, windows, ink, and boxy grid roofs
  // that lie inside or flush-occluded by any PolyBuilding footprint (eliminating ghost wireframes & roof clipping).
  interface PolyInfo {
    pts: [number, number][];
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    y0: number;
    y1: number;
  }
  const polyInfos: PolyInfo[] = [];
  let polyInsideWall: Uint8Array | null = null;
  let polyRoofTop: Float32Array | null = null;
  if (def.polyBuildings && def.polyBuildings.length > 0) {
    for (const pb of def.polyBuildings) {
      const pts = normalizePoly(pb.points);
      if (pts.length < 3) continue;
      let minX = Infinity,
        maxX = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity;
      for (const [px, pz] of pts) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
      }
      const y0 = (pb.lv ?? 0) * STOREY;
      polyInfos.push({ pts, minX, maxX, minZ, maxZ, y0, y1: y0 + pb.height });
    }
    if (polyInfos.length > 0) {
      polyInsideWall = new Uint8Array(N);
      polyRoofTop = new Float32Array(N);
      for (const p of polyInfos) {
        const tx0 = Math.max(0, Math.floor(p.minX));
        const tx1 = Math.min(W - 1, Math.floor(p.maxX));
        const tz0 = Math.max(0, Math.floor(p.minZ));
        const tz1 = Math.min(H - 1, Math.floor(p.maxZ));
        for (let z = tz0; z <= tz1; z++) {
          for (let x = tx0; x <= tx1; x++) {
            if (
              !pointInPoly(x + 0.04, z + 0.04, p.pts) ||
              !pointInPoly(x + 0.96, z + 0.04, p.pts) ||
              !pointInPoly(x + 0.96, z + 0.96, p.pts) ||
              !pointInPoly(x + 0.04, z + 0.96, p.pts)
            )
              continue;
            const c = z * W + x;
            for (let k = 0; k < levels; k++) {
              const nd = k * WH + c;
              if (!wall[nd] || def.wallKind[nd] !== WALL.BUILDING || doorNode[nd]) continue;
              if (segBase[nd] >= p.y0 - 0.05 && segBase[nd] < p.y1 - 0.05) {
                polyInsideWall[nd] = 1;
                if (p.y1 > polyRoofTop[nd]) polyRoofTop[nd] = p.y1;
              }
            }
          }
        }
      }
    }
  }
  /** Highest PolyBuilding roof covering cell center `(x+0.5, z+0.5)` at base height `baseY`, or 0. */
  const polyCenterCoverY = (x: number, z: number, baseY: number): number => {
    if (!polyInfos.length) return 0;
    const cx = x + 0.5,
      cz = z + 0.5;
    let best = 0;
    for (let i = 0; i < polyInfos.length; i++) {
      const p = polyInfos[i];
      if (cx < p.minX || cx > p.maxX || cz < p.minZ || cz > p.maxZ) continue;
      if (baseY < p.y0 - 0.05 || baseY >= p.y1 - 0.05) continue;
      if (pointInPoly(cx, cz, p.pts) && p.y1 > best) best = p.y1;
    }
    return best;
  };
  /**
   * Checks whether exterior WALL.BUILDING face `(x, z, di)` over `[y0, y1]` lies inside or flush-occluded by
   * a PolyBuilding. Returns `0` if clear, `Infinity` if fully suppressed, or the clipped bottom `y` above the poly roof.
   */
  const polyFaceCover = (
    x: number,
    z: number,
    di: number,
    y0: number,
    y1: number,
    baseY: number,
  ): number => {
    if (!polyInfos.length) return 0;
    const [dx, dz] = DIRS[di];
    const tx = -dz,
      tz = dx;
    const fx = x + 0.5 + dx * 0.5,
      fz = z + 0.5 + dz * 0.5;
    let maxCoverY = 0;
    let cellInPoly = false;
    for (let i = 0; i < polyInfos.length; i++) {
      const p = polyInfos[i];
      if (fx + 0.6 < p.minX || fx - 0.6 > p.maxX || fz + 0.6 < p.minZ || fz - 0.6 > p.maxZ)
        continue;
      if (p.y0 > y0 + 0.05 || p.y1 <= y0 + 0.05) continue;
      let hits = 0;
      for (const u of [-0.34, 0, 0.34]) {
        const sx = fx + tx * u,
          sz = fz + tz * u;
        if (
          pointInPoly(sx + dx * 0.02, sz + dz * 0.02, p.pts) ||
          (pointInPoly(sx - dx * 0.04, sz - dz * 0.04, p.pts) &&
            distToPolyEdge2(sx, sz, p.pts) <= 0.08 * 0.08)
        ) {
          hits++;
        }
      }
      if (hits >= 2) {
        if (p.y1 > maxCoverY) maxCoverY = p.y1;
        if (baseY >= p.y0 - 0.05 && pointInPoly(x + 0.5, z + 0.5, p.pts)) cellInPoly = true;
      }
    }
    if (maxCoverY <= y0 + 0.05) return 0;
    if (maxCoverY >= y1 - 0.05 || cellInPoly) return Infinity;
    return maxCoverY;
  };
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
      if (bevelCuts(bevelOf(nA), di)) continue;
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
      const bkB = wall[nB] ? bevelOf(nB) : 0;
      const bBlocks = wall[nB] && !bevelCuts(bkB, OPP[di]);
      if (bBlocks) {
        // Wall against wall: only the taller one's face above the lower one's top (maps with storeys).
        const bTop = polyInsideWall && polyInsideWall[nB] ? polyRoofTop![nB] : segTop[nB];
        if (!multi || bTop >= aTop - 0.005) continue;
        p = {
          y0: Math.max(bTop, yb),
          y1: aTop,
          nf: F.NONE,
          indoor: false,
          ground: false,
          roof: false,
          n: nA,
        };
      } else {
        const sampleN = wall[nB] ? bevelOpenNode(bx, bz, k, bkB) : nB;
        const f = sampleN >= 0 ? look[sampleN] : F.NONE;
        if (isIndoor(f) && sampleN >= 0) {
          // Up to the room's ceiling. In a room open to the sky (walls too low to carry one: a flatcar's sides), to the top
          // of the wall and no higher.
          const ch = ceilH(sampleN),
            y1 = ch > 0 ? yb + ch : Math.min(yb + CEIL_H, aTop);
          if (y1 <= yb + 0.05) continue;
          p = { y0: yb, y1, nf: f, indoor: true, ground: true, roof: false, n: nA };
        } else if (aTop > yb)
          p = {
            y0: yb,
            y1: aTop,
            nf: f,
            indoor: false,
            ground: sampleN >= 0 ? def.floor[sampleN] !== F.NONE : k === 0,
            roof: false,
            n: nA,
          };
        else continue;
      }
      // Suppress outdoor WALL.BUILDING stretches strictly inside a PolyBuilding (indoor room faces stay intact).
      if (!p.indoor && polyInsideWall && polyInsideWall[nA]) continue;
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
    if (polyInfos.length && out.length) {
      const kept: Piece[] = [];
      for (const p of out) {
        if (!p.indoor && !p.plain && def.wallKind[p.n] === WALL.BUILDING) {
          if (p.nf === F.NONE && polyCenterCoverY(x, z, segBase[p.n]) > 0) continue;
          const coverY = polyFaceCover(x, z, di, p.y0, p.y1, segBase[p.n]);
          if (coverY >= p.y1 - 0.05) continue;
          if (coverY > p.y0 + 0.05) {
            p.y0 = coverY;
            p.ground = false;
          }
        }
        kept.push(p);
      }
      out = kept;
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
        if (bevelArr) bevelPrisms(x, z);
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
            if (cut >= h - 1e-3) continue;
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
            const rect = (
              c: V3,
              u0: number,
              u1: number,
              y0: number,
              y1: number,
              o = 0,
              c2: V3 = c,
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
            };
            const lit = (c: V3, u0: number, u1: number, y0: number, y1: number, o = 0.03) => {
              if (y1 > cut) {
                y0 = Math.max(y0, cut);
                quad(flat, c, null, [
                  ...P(u1, y0, o),
                  ...P(u0, y0, o),
                  ...P(u0, y1, o),
                  ...P(u1, y1, o),
                ]);
              }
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
              // ---- interior: skirting, darker dado with panel seams, rail, wall, shadowed crown. A named area (areas.ts)
              // brings its own colours: a wainscot, a rail (hazard-striped in a plant), a signage strip.
              const rn = Math.round(yb / STOREY) * WH + (z + dz) * W + x + dx,
                st = AREA_STYLES[area[rn]];
              const c = roomColor(rn),
                safe = nf === F.SAFE;
              const lo = st.wallLo !== undefined ? rgb(st.wallLo) : null;
              const trim =
                  st.rail !== undefined ? rgb(st.rail) : safe ? rgb(0xfff1c9) : mix3(c, WHITE, 0.5),
                skirt = mul(mix3(lo ?? c, rgb(0x2a2440), 0.6), 0.9);
              // Under a low wall (a flatcar's side, a hut) the bands close up: the rail becomes the wall's cap.
              const hd = Math.min(1.1, h - 0.16),
                ht = Math.min(1.26, h),
                crownY = h - ht > 0.9 ? h - 0.4 : h;
              lbox(skirt, -1, 1, 0, 0.2, 0, 0.045);
              if (lo) rect(mul(lo, 0.86), -1, 1, 0.2, hd, 0, lo);
              else rect(mul(c, 0.66), -1, 1, 0.2, hd, 0, mul(c, 0.74));
              rect(trim, -1, 1, hd, ht);
              if (st.hazard)
                for (let u = -0.95; u < 1; u += 0.5)
                  rect(rgb(0x2a2440), u, u + 0.22, hd + 0.015, ht - 0.015, 0.012);
              if (h > ht) rect(mul(c, 0.9), -1, 1, ht, crownY, 0, c);
              if (crownY < h) rect(mul(c, 0.7), -1, 1, crownY, h);
              if (st.strip !== undefined && h > 3.4) {
                rect(rgb(st.strip), -1, 1, 2.72, 2.94, 0.012);
                line(-1, 2.72, 1, 2.72, 0.02, 0.008);
                line(-1, 2.94, 1, 2.94, 0.02, 0.008);
              }
              line(-1, 0.2, 1, 0.2, 0.05, 0.012);
              line(-1, hd, 1, hd, 0.012, 0.01);
              if (h > ht) line(-1, ht, 1, ht, 0.012, 0.01);
              if (crownY < h) line(-1, crownY, 1, crownY, 0.012, 0.01);
              line(-1, h, 1, h, 0, 0.022);
              line(-1, 0.2, -1, hd, 0.012, 0.009);
              if (nf === F.TILES && crownY > ht) line(-1, ht, -1, crownY, 0.012, 0.006); // tiled wards: seams run full height
              continue;
            }

            const fac =
              kind === WALL.BUILDING && facadeOf[piece.n] >= 0 ? facades[facadeOf[piece.n]] : null;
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
              // ---- tree line: trunks in the gloom up to TRUNK_H, dark canopy above (the crowns stand in front of it and over it).
              const dark = woods[c0 * 2],
                leaf = mul(rgb(CANOPY[0]), 0.78 * dark);
              if (!ground) {
                rect(leaf, -1, 1, 0, h, 0, mul(leaf, 1.12));
                continue;
              }
              const trunk = mul(rgb(TRUNK), dark);
              rect(mul(trunk, 0.7), -1, 1, y0, TRUNK_H, 0, trunk);
              rect(mul(leaf, 0.9), -1, 1, TRUNK_H, h, 0, mul(leaf, 1.15));
              // Two or three boles a tile, and a ragged hem where the canopy comes down over them.
              for (let i = 0; i < 3; i++) {
                const k = hash2(x * 5 + i * 3 + di, z * 7 + i);
                if (i === 2 && k < 0.5) continue;
                const u = -0.9 + i * 0.62 + k * 0.3,
                  w = 0.12 + hash2(x + i, z * 3 + di) * 0.1;
                rect(mul(trunk, 0.5), u, u + w, y0, TRUNK_H, 0.012, mul(trunk, 0.62));
              }
              for (let i = 0; i < 4; i++) {
                const d = 0.15 + hash2(x * 3 + i, z * 5 + di * 7) * 0.45;
                rect(
                  mul(leaf, 0.9),
                  -1 + i * 0.5,
                  -0.5 + i * 0.5,
                  TRUNK_H - d,
                  TRUNK_H + 0.02,
                  0.014,
                );
              }
              continue;
            }
            if (kind !== WALL.BUILDING) {
              rect(mul(c, shade0), -1, 1, y0, h, 0, c);
              line(-1, h, 1, h, 0, 0.022);
              if (kind === WALL.FENCE) {
                // Chain-link: a diamond mesh of thin flat strips half a metre apart (in the wall mesh, a shade darker than
                // the panel: sharp up close, and too little contrast to shimmer far off), in a frame of ink: a post per tile,
                // a rail under the top and one at the foot. The strips run on from tile to tile.
                const lo = Math.max(0.1, cut),
                  hi = h - 0.1,
                  wire = mul(c, 0.58),
                  hw = 0.016;
                for (const sgn of [1, -1])
                  for (
                    let k = -1 - Math.ceil(hi * 2) / 2;
                    k <= 1 + Math.ceil(hi * 2) / 2;
                    k += 0.5
                  ) {
                    // u = k + sgn * y, kept to the tile.
                    const ya = Math.max(lo, sgn > 0 ? -1 - k : k - 1),
                      yz = Math.min(hi, sgn > 0 ? 1 - k : k + 1);
                    if (yz - ya < 0.05) continue;
                    const ua = k + sgn * ya,
                      uz = k + sgn * yz;
                    poly(
                      walls,
                      [
                        P(ua - hw, ya + sgn * hw, 0.012),
                        P(ua + hw, ya - sgn * hw, 0.012),
                        P(uz + hw, yz - sgn * hw, 0.012),
                        P(uz - hw, yz + sgn * hw, 0.012),
                      ],
                      n,
                      wire,
                    );
                  }
                line(-1, h - 0.1, 1, h - 0.1, 0.03, 0.014);
                line(-1, 0.1, 1, 0.1, 0.03, 0.01);
                line(-1, 0, -1, h, 0.03, 0.03);
              } else if (kind === WALL.HEDGE) {
                rect(mul(c, 1.18), -1, 1, h - 0.5, h, 0.012);
                // A darker sprig on half the faces, kept inside the face: on a short face (a low hedge, or the step
                // where one hedge stands above another) it would otherwise poke out of the top as a floating box.
                const sprigTop = Math.min(h, 1.5 + hash2(z, x) * (h - 2.4));
                if (hash2(x * 3 + di, z * 7) < 0.5 && sprigTop > 0.6)
                  rect(
                    mul(c, 0.82),
                    -0.7 + hash2(x, z + di) * 0.8,
                    0.1 + hash2(x + di, z) * 0.8,
                    0.5,
                    sprigTop,
                    0.012,
                  );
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
              } else {
                // Rock: two strata bands so cliffs are not a flat gradient.
                const s1 = h * (0.3 + hash2(Math.floor(x / 2), Math.floor(z / 2)) * 0.15),
                  s2 = h * 0.68;
                rect(mul(c, 0.62), -1, 1, s1, s1 + 0.3, 0.012);
                rect(mul(c, 1.12), -1, 1, s2, s2 + 0.22, 0.012);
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
                lit(rgb(WINDOW_DARK), -0.42, 0.42, 1.3, 2.2);
                lit(rgb(0x3d3670), -0.42, 0.42, 1.8, 2.2, 0.034);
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
            const fBits = facadeFlags[piece.n];
            // Classical stone pilasters on civic grid facades (`b.facadeStyle(..., { pilasters: true })`).
            if ((fBits & 2) !== 0 && h >= 3.5 && (x * Math.abs(tx) + z * Math.abs(tz)) % 2 === 0) {
              const pCol = mix3(c, WHITE, 0.22);
              if (ground) lbox(pCol, -0.98, -0.64, 0.35, 0.82, 0, 0.13);
              lbox(pCol, -0.95, -0.67, ground ? 0.82 : 0.02, h - 0.78, 0, 0.1);
              lbox(pCol, -1.0, -0.62, h - 0.78, h - 0.48, 0, 0.14);
              line(-0.95, ground ? 0.35 : 0.02, -0.95, h - 0.48, 0.115, 0.011);
              line(-0.67, ground ? 0.35 : 0.02, -0.67, h - 0.48, 0.115, 0.011);
            }
            // Varied industrial / warehouse skyline: explicit `industrial: true`, OR long dark `plain: true` flat-roofed runs
            // (e.g. far-bank harbor warehouses) — breaks up 200 m monotone residential window ribbons into stepped warehouse bays!
            const lum = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
            const longDarkPlain =
              !!fac?.plain &&
              h >= 5.0 &&
              lum < 0.42 &&
              facadeOf[piece.n] >= 0 &&
              inb(x + tx * 2, z + tz * 2) &&
              inb(x - tx * 2, z - tz * 2) &&
              facadeOf[Math.round(yb / STOREY) * WH + (z + tz * 2) * W + (x + tx * 2)] ===
                facadeOf[piece.n] &&
              facadeOf[Math.round(yb / STOREY) * WH + (z - tz * 2) * W + (x - tx * 2)] ===
                facadeOf[piece.n];
            if (((fBits & 1) !== 0 || longDarkPlain) && h >= 4.2) {
              const coord = x * Math.abs(tx) + z * Math.abs(tz);
              const ortho = x * Math.abs(dx) + z * Math.abs(dz);
              const sec = Math.floor(coord / 6);
              const pos = ((coord % 6) + 6) % 6;
              const secKind = Math.floor(hash2(sec * 7 + di * 3, ortho * 5 + 17) * 3);
              // Concrete dado plinth + structural pier pilaster between 12 m warehouse sections
              if (ground) {
                rect(mul(c, 0.62), -1, 1, 0.35, 1.35, 0.012);
                line(-1, 1.35, 1, 1.35, 0.018, 0.012);
              }
              if (pos === 0) {
                lbox(mix3(c, WHITE, 0.16), -1.0, -0.74, ground ? 0.35 : 0.02, h - 0.44, 0, 0.11);
                line(-0.74, ground ? 0.35 : 0.02, -0.74, h - 0.44, 0.115, 0.012);
              }
              if (secKind === 0) {
                // Warehouse bay A: high multi-pane clerestory ribbon + ground-level corrugated roller shutter
                if (pos >= 1 && pos <= 4) {
                  const wy0 = h - 1.92,
                    wy1 = h - 1.02;
                  const on = hash2(sec * 13 + pos * 5 + di, ortho * 7 + 3) < 0.22 * night;
                  lit(rgb(on ? 0xffe2a0 : WINDOW_DARK), -0.86, 0.86, wy0, wy1);
                  if (!on) lit(rgb(0x3a3660), -0.86, 0.86, wy0 + 0.5, wy1, 0.034);
                  frame(-0.86, 0.86, wy0, wy1);
                  line(0, wy0, 0, wy1, 0.035, 0.012);
                  lbox(mix3(c, WHITE, 0.2), -0.92, 0.92, wy0 - 0.09, wy0, 0, 0.07);
                }
                if (ground && nf !== F.WATER && (pos === 2 || pos === 3)) {
                  rect(mul(c, 0.42), -0.88, 0.88, 0.06, 2.85, 0.02);
                  for (let sy = 0.42; sy < 2.8; sy += 0.36) line(-0.86, sy, 0.86, sy, 0.032, 0.009);
                  frame(-0.88, 0.88, 0.06, 2.85, 0.036, 0.012);
                }
              } else if (secKind === 1) {
                // Warehouse bay B: tall industrial factory sash windows on alternating tiles + horizontal steel girt
                rect(mul(c, 0.72), -1, 1, h * 0.48, h * 0.48 + 0.14, 0.014);
                if (pos === 1 || pos === 4) {
                  const wy0 = Math.max(2.1, h - 3.6),
                    wy1 = h - 1.15;
                  if (wy1 - wy0 >= 1.1) {
                    const on = hash2(sec * 11 + pos * 7 + di, ortho * 3 + 29) < 0.18 * night;
                    lit(rgb(on ? 0xffd480 : WINDOW_DARK), -0.68, 0.68, wy0, wy1);
                    if (!on) lit(rgb(0x3a3660), -0.68, 0.68, wy0 + (wy1 - wy0) * 0.55, wy1, 0.034);
                    frame(-0.68, 0.68, wy0, wy1);
                    line(0, wy0, 0, wy1, 0.035, 0.012);
                    line(-0.68, (wy0 + wy1) * 0.5, 0.68, (wy0 + wy1) * 0.5, 0.035, 0.012);
                    lbox(mix3(c, WHITE, 0.2), -0.76, 0.76, wy0 - 0.1, wy0, 0, 0.08);
                  }
                }
              } else {
                // Warehouse bay C: solid corrugated metal siding + high exhaust louver vent
                for (let ry = ground ? 1.8 : 0.6; ry < h - 0.85; ry += 0.65)
                  rect(mul(c, 0.84), -1, 1, ry, ry + 0.08, 0.012);
                if (pos === 2 || pos === 3) {
                  rect(mul(c, 0.38), -0.65, 0.65, h - 2.1, h - 1.2, 0.018);
                  for (let ly = h - 1.95; ly < h - 1.25; ly += 0.18)
                    line(-0.6, ly, 0.6, ly, 0.025, 0.01);
                  frame(-0.65, 0.65, h - 2.1, h - 1.2, 0.026, 0.015);
                }
              }
              // Varied stepped warehouse parapet silhouette along the roofline (strictly non-coplanar with wall & roof!)
              if (piece.roof && h >= 5.0 && secKind !== 2 && pos >= 1 && pos <= 4) {
                const stepH = secKind === 0 ? 1.1 : 0.62;
                lbox(mul(c, 0.82), -0.96, 0.96, h + 0.02, h + stepH, -0.34, -0.02);
                lbox(mix3(c, WHITE, 0.25), -0.98, 0.98, h + stepH, h + stepH + 0.12, -0.38, 0.02);
                line(-0.98, h + stepH + 0.12, 0.98, h + stepH + 0.12, 0.025, 0.018);
              }
              continue;
            }
            let firstRow = 2.7;
            if (shop) {
              firstRow = 4.1;
              const glass =
                shopK < 0.42
                  ? dim(rgb(SHOP_LIGHT[Math.floor(hash2(bx, bz + di) * SHOP_LIGHT.length)]))
                  : rgb(0x3a3466);
              if (along === 1 && hash2(bx + di, bz) < 0.5) {
                // Shop door with a lit transom.
                lit(rgb(0x241d3d), -0.55, 0.55, 0.05, 2.25);
                lit(glass, -0.55, 0.55, 2.3, 2.6);
                lit(mul(glass, 0.8), -0.4, 0.4, 1.1, 2.05, 0.04);
                frame(-0.55, 0.55, 0.05, 2.6);
                line(-0.55, 2.27, 0.55, 2.27, 0.035, 0.014);
              } else {
                lit(glass, -0.82, 0.82, 0.6, 2.5);
                lit(mul(glass, 0.82), -0.82, 0.82, 0.6, 0.95, 0.035);
                frame(-0.82, 0.82, 0.6, 2.5);
                line(0, 0.6, 0, 2.5, 0.035, 0.012);
                lbox(mix3(c, WHITE, 0.25), -0.9, 0.9, 0.5, 0.6, 0, 0.09);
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
                    col = sIdx ? rgb(0xfff1e0) : accent;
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
                // Small neon sign: a few glowing "letter" bars on a dark board.
                const col = dim(
                  rgb(NEON[Math.floor(hash2(bx * 3 + di, bz + 9) * NEON.length)]),
                  0.45,
                );
                lit(rgb(0x1d1733), -0.78, 0.78, 3.08, 3.48, 0.05);
                for (let i = 0, u = -0.66; i < 5 && u < 0.6; i++) {
                  const wd = 0.14 + hash2(bx + i, bz * 3 + di) * 0.2;
                  lit(col, u, Math.min(0.68, u + wd), 3.15, 3.41, 0.07);
                  u += wd + 0.07;
                }
                const gp = P(0, 3.28, 0.25);
                if (!cut)
                  glows.push({
                    x: gp[0],
                    y: gp[1],
                    z: gp[2],
                    size: 1.5,
                    color: NEON[Math.floor(hash2(bx * 3 + di, bz + 9) * NEON.length)],
                    k: 0.6,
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
              lit(rgb(0x2b2444), -0.5, 0.5, 0.05, 2.2);
              frame(-0.5, 0.5, 0.05, 2.2);
              lit(mul(accent, 0.9), 0.22, 0.34, 1.0, 1.12, 0.04);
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
                lit(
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
                if (!on) lit(rgb(0x3d3670), u0, u1, y + wh * 0.55, y + wh, 0.034); // a paler reflection band keeps dark panes from reading as holes
                frame(u0, u1, y, y + wh);
                if (style !== 1) line(u0, y + wh * 0.55, u1, y + wh * 0.55, 0.035, 0.01);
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
              if (row > 0 && hash2(x * 5 + row, z * 3 + di) < 0.05) {
                lbox(rgb(0xc9c6d6), -0.4, 0.4, y - 0.62, y - 0.14, 0, 0.36); // AC unit
                lit(rgb(0x4a4666), -0.3, 0.3, y - 0.54, y - 0.22, 0.37);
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
          kindOf: CeilKind = st.ceil ?? (f === F.WOOD && !sideDoor ? 'timber' : 'tile'),
          cl = CEILING[kindOf];
        const c = mix3(
          rgb(st.ceilColor ?? cl.color ?? CEIL_TINT[f] ?? 0xbcb8d4),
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
        const col = entrance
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
        const e = th + 0.005;
        for (const s of [-e, e]) {
          const yt = floored ? yhi - 0.022 : yhi; // under a floor, the top stroke stays below it
          if (ox) {
            beam(ink, ex + s, ylo, a0, ex + s, ylo, a1, 0.014);
            if (entrance) beam(ink, ex + s, yt, a0, ex + s, yt, a1, 0.02);
          } else {
            beam(ink, a0, ylo, ez + s, a1, ylo, ez + s, 0.014);
            if (entrance) beam(ink, a0, yt, ez + s, a1, yt, ez + s, 0.02);
          }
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
          const qi = side < 0 ? q1 + 0.005 : q0 - 0.005;
          const yf = k ? yb + 0.017 : yb; // upstairs, the stroke's foot stays above the slab
          for (const s of [-e, e]) {
            if (ox) beam(ink, ex + s, yf, qi, ex + s, ylo, qi, 0.014);
            else beam(ink, qi, yf, ez + s, qi, ylo, ez + s, 0.014);
          }
        }
      }
    }
    /** 45° triangular prism faces, ink strokes, and triangular roof caps for bevelled wall cells. */
    function bevelPrisms(x: number, z: number): void {
      const c = z * W + x;
      // Collect vertical stretches for bevelled storeys on column (x, z), merging stacked outdoor storeys.
      const stretches: {
        y0: number;
        y1: number;
        bk: number;
        n: number;
        rn: number;
        indoor: boolean;
        ground: boolean;
        roof: boolean;
      }[] = [];
      for (let k = 0; k < levels; k++) {
        const nd = k * WH + c;
        if (!wall[nd]) continue;
        if (polyInsideWall && polyInsideWall[nd]) continue;
        const bk = bevelOf(nd);
        if (!bk || !BEVEL_GEO[bk]) continue;
        const yb = k * STOREY;
        const aTop = k === levels - 1 ? segTop[nd] : Math.min(segTop[nd], yb + STOREY);
        if (aTop <= yb + 0.01) continue;
        const rn = bevelOpenNode(x, z, k, bk);
        const nf = rn >= 0 ? look[rn] : F.NONE;
        const indoor = rn >= 0 && isIndoor(nf);
        const ground = rn >= 0 ? def.floor[rn] !== F.NONE : k === 0;
        let y1 = aTop;
        if (indoor) {
          const ch = ceilH(rn);
          y1 = ch > 0 ? yb + ch : Math.min(yb + CEIL_H, aTop);
          if (y1 <= yb + 0.05) continue;
          // Triangular ceiling over the cut-open half of an indoor bevelled cell.
          if (ch > 0 && !doorNode[nd]) {
            const bg = BEVEL_GEO[bk]!;
            const st = AREA_STYLES[area[rn]];
            const kindOf: CeilKind = st.ceil ?? (nf === F.WOOD ? 'timber' : 'tile');
            const cl = CEILING[kindOf];
            const cc = mix3(
              rgb(st.ceilColor ?? cl.color ?? CEIL_TINT[nf] ?? 0xbcb8d4),
              rgb(theme.fog),
              kindOf === 'tile' && nf === F.INTERIOR ? 0.12 : cl.fog,
            );
            const yq =
              ch < CEIL_H ? yb + ch : multi && k + 1 < levels ? yb + CEIL_H - 0.03 : yb + CEIL_H;
            const ua = (cl.cell + 1 / 128) / CEIL_CELLS;
            const ub = (cl.cell + 1 - 1 / 128) / CEIL_CELLS;
            const pts: [number, number][] = [bg.cut, bg.a, bg.b];
            const baseIdx = ceil.pos.length / 3;
            for (const [ux, uz] of pts) {
              ceil.pos.push((x + ux) * T, yq, (z + uz) * T);
              ceil.nor.push(0, -1, 0);
              ceil.col.push(cc[0], cc[1], cc[2]);
              ceil.uv.push(ux ? ub : ua, z + uz);
            }
            // Wind to face -Y (downward).
            const [p0, p1, p2] = pts;
            const crossY = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
            if (crossY > 0) ceil.idx.push(baseIdx, baseIdx + 1, baseIdx + 2);
            else ceil.idx.push(baseIdx, baseIdx + 2, baseIdx + 1);
          }
        }
        const last = stretches[stretches.length - 1];
        if (
          last &&
          last.bk === bk &&
          !last.indoor &&
          !indoor &&
          !ground &&
          Math.abs(last.y1 - yb) < 0.01 &&
          segBase[last.n] === segBase[nd]
        ) {
          last.y1 = y1;
        } else {
          stretches.push({ y0: yb, y1, bk, n: nd, rn, indoor, ground, roof: false });
        }
      }
      for (const s of stretches) s.roof = s.y1 >= segTop[s.n] - 0.01;

      const diagCont = (nx: number, nz: number, bk: number, y0: number, y1: number): boolean => {
        if (!inb(nx, nz)) return false;
        const k = Math.max(0, Math.min(levels - 1, Math.round(y0 / STOREY)));
        const nn = k * WH + nz * W + nx;
        return wall[nn] === 1 && bevelOf(nn) === bk && Math.abs(segTop[nn] - y1) < 0.05;
      };

      for (const s of stretches) {
        const bg = BEVEL_GEO[s.bk]!;
        const yb = s.y0,
          h = s.y1 - yb,
          kind = def.wallKind[s.n];
        const nx = bg.nx,
          nz = bg.nz,
          n3: V3 = [nx, 0, nz];
        const tx = -nz,
          tz = nx;
        const mx = (x + 0.5) * T,
          mz = (z + 0.5) * T;
        const HL = T * S2; // half-length of diagonal (sqrt(2) m)
        const P = (u: number, y: number, o = 0): [number, number, number] => [
          mx + tx * u + nx * o,
          yb + y,
          mz + tz * u + nz * o,
        ];
        const dRect = (
          col: V3,
          u0: number,
          u1: number,
          y0: number,
          y1: number,
          o = 0,
          c2: V3 = col,
        ) => {
          poly(walls, [P(u1, y0, o), P(u0, y0, o), P(u0, y1, o), P(u1, y1, o)], n3, [
            col,
            col,
            c2,
            c2,
          ]);
        };
        const dLit = (col: V3, u0: number, u1: number, y0: number, y1: number, o = 0.03) => {
          quad(flat, col, null, [
            ...P(u1, y0, o),
            ...P(u0, y0, o),
            ...P(u0, y1, o),
            ...P(u1, y1, o),
          ]);
        };
        const dInk = (u0: number, y0: number, u1: number, y1: number, o = 0.02, t = 0.018) => {
          const p0 = P(u0, y0, o),
            p1 = P(u1, y1, o);
          slant(ink, p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], t);
        };
        const ax = (x + bg.a[0]) * T,
          az = (z + bg.a[1]) * T;
        const bx = (x + bg.b[0]) * T,
          bz = (z + bg.b[1]) * T;
        const cx = (x + bg.c[0]) * T,
          cz = (z + bg.c[1]) * T;

        // Vertical ink edges at diagonal endpoints (omitted where smoothly continuing into another bevelled cell).
        const contA = diagCont(x + bg.stepA[0], z + bg.stepA[1], s.bk, yb, s.y1);
        const contB = diagCont(x + bg.stepB[0], z + bg.stepB[1], s.bk, yb, s.y1);
        if (!contA) beam(ink, ax, yb, az, ax, s.y1, az, 0.022);
        if (!contB) beam(ink, bx, yb, bz, bx, s.y1, bz, 0.022);
        // Base ink line along diagonal.
        dInk(-HL, 0.02, HL, 0.02, 0.01, 0.022);

        if (s.indoor && s.rn >= 0) {
          const st = AREA_STYLES[area[s.rn]];
          const col = roomColor(s.rn);
          const lo = st.wallLo !== undefined ? rgb(st.wallLo) : null;
          const trim =
            st.rail !== undefined
              ? rgb(st.rail)
              : look[s.rn] === F.SAFE
                ? rgb(0xfff1c9)
                : mix3(col, WHITE, 0.5);
          const skirt = mul(mix3(lo ?? col, rgb(0x2a2440), 0.6), 0.9);
          const hd = Math.min(1.1, h - 0.16),
            ht = Math.min(1.26, h),
            crownY = h - ht > 0.9 ? h - 0.4 : h;
          dRect(skirt, -HL, HL, 0, 0.2, 0.01);
          if (lo) dRect(mul(lo, 0.86), -HL, HL, 0.2, hd, 0, lo);
          else dRect(mul(col, 0.66), -HL, HL, 0.2, hd, 0, mul(col, 0.74));
          dRect(trim, -HL, HL, hd, ht);
          if (h > ht) dRect(mul(col, 0.9), -HL, HL, ht, crownY, 0, col);
          if (crownY < h) dRect(mul(col, 0.7), -HL, HL, crownY, h);
          dInk(-HL, 0.2, HL, 0.2, 0.02, 0.012);
          dInk(-HL, hd, HL, hd, 0.015, 0.01);
          if (h > ht) dInk(-HL, ht, HL, ht, 0.015, 0.01);
          if (crownY < h) dInk(-HL, crownY, HL, crownY, 0.015, 0.01);
          dInk(-HL, h, HL, h, 0.01, 0.022);
        } else {
          const col =
            kind === WALL.BUILDING
              ? facadeColor(s.n, x, z)
              : rgb(
                  WALL_COLOR[kind][
                    Math.floor(
                      hash2(Math.floor(x / 3) + 91, Math.floor(z / 3) + 17) *
                        WALL_COLOR[kind].length,
                    )
                  ],
                );
          const shade0 = yb > 0 ? 0.72 + 0.28 * Math.min(1, yb / s.y1) : 0.72;
          if (kind === WALL.BUILDING) {
            if (s.ground) {
              dRect(mul(col, 0.5), -HL, HL, 0, 0.35);
              dRect(mul(col, 0.72), -HL, HL, 0.35, h, 0, col);
              dInk(-HL, 0.35, HL, 0.35, 0.014, 0.01);
            } else {
              dRect(mul(col, shade0), -HL, HL, 0, h, 0, col);
            }
            if (s.roof && h >= 2.5) {
              // Diagonal cornice lip matching axis-aligned buildings.
              const top = mix3(col, WHITE, 0.3);
              const out = 0.14;
              const yLo = h - 0.42,
                yHi = h + 0.006;
              dRect(top, -HL, HL, yLo, yHi, out);
              poly(
                walls,
                [P(HL, yHi, 0), P(-HL, yHi, 0), P(-HL, yHi, out), P(HL, yHi, out)],
                [0, 1, 0],
                top,
              );
              poly(
                walls,
                [P(-HL, yLo, 0), P(HL, yLo, 0), P(HL, yLo, out), P(-HL, yLo, out)],
                [0, -1, 0],
                mul(top, 0.75),
              );
              dRect(mul(col, 0.6), -HL, HL, h - 0.72, h - 0.6, 0.012);
              dInk(-HL, h, HL, h, out, 0.022);
              dInk(-HL, yLo, HL, yLo, out, 0.014);
            } else {
              if (s.roof && h >= 0.6) {
                const top = mix3(col, WHITE, 0.3);
                const out = 0.06;
                const yLo = h - 0.14,
                  yHi = h + 0.006;
                dRect(top, -HL, HL, yLo, yHi, out);
                poly(
                  walls,
                  [P(HL, yHi, 0), P(-HL, yHi, 0), P(-HL, yHi, out), P(HL, yHi, out)],
                  [0, 1, 0],
                  top,
                );
                dInk(-HL, h, HL, h, out, 0.022);
              } else {
                dInk(-HL, h, HL, h, 0.01, 0.022);
              }
            }
            // Upper windows on tall chamfered building corners.
            const fac = facadeOf[s.n] >= 0 ? facades[facadeOf[s.n]] : null;
            if (!fac?.blank && !fac?.boxes && !fac?.logs && h >= 4.2) {
              let firstRow = 2.7;
              if (yb > 0) {
                let gy = 2.7 + 2.3 * Math.ceil((yb + 0.7 - 2.7) / 2.3) - yb;
                while (gy < firstRow - 0.01) gy += 2.3;
                firstRow = gy;
              }
              const wh = 1.2;
              for (let y = firstRow, row = 0; y + wh < h - 0.75; y += 2.3, row++) {
                const on = hash2(x * 7 + s.bk * 3 + row * 11, z * 13 + row) < 0.2 * night;
                dLit(
                  rgb(
                    on
                      ? WINDOW_LIT[Math.floor(hash2(x + row, z + s.bk) * WINDOW_LIT.length)]
                      : WINDOW_DARK,
                  ),
                  -0.55,
                  0.55,
                  y,
                  y + wh,
                );
                if (!on) dLit(rgb(0x3d3670), -0.55, 0.55, y + wh * 0.55, y + wh, 0.034);
                dInk(-0.55, y, 0.55, y, 0.035, 0.016);
                dInk(-0.55, y + wh, 0.55, y + wh, 0.035, 0.016);
                dInk(-0.55, y, -0.55, y + wh, 0.035, 0.016);
                dInk(0.55, y, 0.55, y + wh, 0.035, 0.016);
                dInk(-0.55, y + wh * 0.55, 0.55, y + wh * 0.55, 0.035, 0.01);
              }
            }
          } else {
            dRect(mul(col, shade0), -HL, HL, 0, h, 0, col);
            dInk(-HL, h, HL, h, 0.01, 0.022);
            if (kind === WALL.HEDGE) dRect(mul(col, 1.18), -HL, HL, Math.max(0, h - 0.5), h, 0.012);
          }
        }

        // Triangular roof cap at the top of this bevelled wall stack.
        if (s.roof) {
          const topY = segTop[s.n];
          const kTop = Math.min(levels - 1, Math.floor(Math.max(0, topY - 0.01) / STOREY));
          const blockedAbove =
            kTop + 1 < levels &&
            !def.air[(kTop + 1) * WH + c] &&
            topY >= (kTop + 1) * STOREY - 0.01;
          if (!blockedAbove) {
            const roofCol =
              kind === WALL.BUILDING
                ? mix3(facadeColor(s.n, x, z), rgb(ROOF_C), 0.88)
                : mul(TOP_COLOR[kind] ?? rgb(WALL_COLOR[kind][0]), 0.94);
            poly(
              walls,
              [
                [ax, topY, az],
                [bx, topY, bz],
                [cx, topY, cz],
              ],
              [0, 1, 0],
              roofCol,
            );
          }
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
        if (polyInsideWall && polyInsideWall[nd]) continue;
        if (bevelOf(nd) > 0) continue; // bevelPrisms emits its triangular roof cap
        const t = segTop[nd];
        if (t > eyeMax || (k + 1 < levels && !def.air[nd + WH] && t >= (k + 1) * STOREY - 0.01))
          continue; // out of sight, or something stands on it
        const kind = def.wallKind[nd],
          x0 = x * T,
          z0 = z * T;
        if (polyInfos.length && kind === WALL.BUILDING) {
          const pcY = polyCenterCoverY(x, z, segBase[nd]);
          if (pcY > 0) {
            if (Math.abs(t - pcY) < 0.15) continue;
            let hasFaceToTop = false;
            for (let di = 0; di < 4 && !hasFaceToTop; di++) {
              for (const fp of pieces(x, z, di)) {
                if (!fp.indoor && fp.y1 >= t - 0.05) {
                  hasFaceToTop = true;
                  break;
                }
              }
            }
            if (!hasFaceToTop) continue;
          }
        }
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
            col = mul(rgb(CANOPY[0]), 0.86 * woods[c * 2] * drift);
        }
        quad(walls, col, [0, 1, 0], [x0, t, z0, x0, t, z0 + T, x0 + T, t, z0 + T, x0 + T, t, z0]);
      }
    }

    /** The crowns of the trees of forest column (x,z): one, or two along the edge, tips above the canopy's top by up to 3 m. */
    function crowns(x: number, z: number): void {
      const c = z * W + x,
        row = tree[c],
        top = segTop[c],
        dark = woods[c * 2],
        grow = woods[c * 2 + 1];
      for (let i = 0; i < (row === 1 ? 2 : 1); i++) {
        const k1 = hash2(x * 7 + i * 13 + 1, z * 5 + 3),
          k2 = hash2(x * 3 + 11, z * 11 + i * 7 + 5),
          k3 = hash2(x + 29 + i * 3, z * 13 + 7),
          k4 = hash2(x * 17 + i, z + 41);
        const r = (1.6 + 0.6 * k1) * grow,
          hgt = 4 + 2 * k2,
          tip = top + 0.5 + 2.6 * k3 + (grow - 1) * 6;
        // Rows stand staggered: the edge row's two crowns either side of the tile, the next rows off-centre the other way.
        const px = (x + 0.5 + (i ? 0.3 : -0.3) * (row === 1 ? 1 : 0) + (k4 - 0.5) * 0.6) * T,
          pz = (z + 0.5 + (hash2(x + i * 5, z * 3 + 17) - 0.5) * (row === 1 ? 0.5 : 0.9)) * T;
        const col = mul(
          rgb(CANOPY[Math.floor(hash2(x * 5 + i, z * 3 + 9) * CANOPY.length)]),
          dark * (row === 1 ? 1 : row === 2 ? 0.94 : 0.88),
        );
        // Its foot stays well over head height (the edge row leans out over the path), and only the edge row's shows from below.
        crown(
          walls,
          px,
          pz,
          Math.max(grow > 1 ? 3.0 : 3.4, tip - hgt * (grow > 1 ? 1.2 : 1)),
          tip,
          r,
          col,
          k1 * 1.05,
          row === 1,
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

    // Extruded 2D polygon solid buildings (Tier 2 round-corner towers & Tier 3 street-hugging parcels).
    const polyBuildings = def.polyBuildings;
    if (polyBuildings && polyBuildings.length) {
      interface RingOpts {
        shopfront?: PolyBuilding['shopfront'];
        balconies?: boolean;
        pilasters?: boolean;
        artDecoTier?: boolean;
        lv?: number;
      }
      const emitExtrudedRing = (
        ptsM: readonly [number, number][],
        yb: number,
        h: number,
        col: V3,
        roofCol: V3,
        awningsByEdge: Map<number, { color: number; depth: number; door: boolean }> | null,
        seed: number,
        drawGroundShop: boolean,
        litRate: number,
        plain: boolean,
        opts: RingOpts = {},
      ) => {
        const n = ptsM.length;
        if (n < 3 || h < 0.5) return;
        const edges: {
          ax: number;
          az: number;
          bx: number;
          bz: number;
          len: number;
          tx: number;
          tz: number;
          nx: number;
          nz: number;
        }[] = [];
        for (let i = 0; i < n; i++) {
          const [ax, az] = ptsM[i];
          const [bx, bz] = ptsM[(i + 1) % n];
          const dx = bx - ax,
            dz = bz - az;
          const len = Math.hypot(dx, dz);
          if (len < 1e-4) continue;
          const tx = dx / len,
            tz = dz / len;
          edges.push({ ax, az, bx, bz, len, tx, tz, nx: tz, nz: -tx });
        }
        const m = edges.length;
        if (m < 3) return;

        const topLip = mix3(col, WHITE, 0.3);
        const outCornice = h >= 2.5 ? 0.14 : 0.06;
        const yCorniceLo = h >= 2.5 ? h - 0.42 : h - 0.14;
        const yCorniceHi = h + 0.006;

        // Precompute mitred outer rings for cornices (and full-perimeter wrapped awnings when `shopfront` is active).
        const mitreRing = (dist: number): [number, number][] => {
          const out: [number, number][] = [];
          for (let i = 0; i < m; i++) {
            const prev = edges[(i + m - 1) % m];
            const cur = edges[i];
            let bx = prev.nx + cur.nx,
              bz = prev.nz + cur.nz;
            const bl = Math.hypot(bx, bz);
            if (bl < 1e-4) {
              out.push([cur.ax + cur.nx * dist, cur.az + cur.nz * dist]);
            } else {
              bx /= bl;
              bz /= bl;
              const denom = Math.max(0.55, cur.nx * bx + cur.nz * bz);
              const d = Math.min(dist * 1.7, dist / denom);
              out.push([cur.ax + bx * d, cur.az + bz * d]);
            }
          }
          return out;
        };
        const corniceOuter = mitreRing(outCornice);

        const shopCfg = drawGroundShop && !plain && h >= 4.0 ? opts.shopfront : undefined;
        const shopDepth =
          typeof shopCfg === 'object' && shopCfg.depth !== undefined ? shopCfg.depth : 0.82;
        const shopAwnHex =
          (typeof shopCfg === 'object' ? shopCfg.awningColor : undefined) ??
          (awningsByEdge && awningsByEdge.size
            ? awningsByEdge.values().next().value!.color
            : NEON[seed % NEON.length]);
        const shopGlowHex = typeof shopCfg === 'object' ? shopCfg.color : undefined;
        const shopAwnOuter = shopCfg ? mitreRing(shopDepth) : null;
        const ringLv = Math.max(0, Math.min(levels - 1, opts.lv ?? Math.round(yb / STOREY)));
        /** True when an edge faces outward directly into an uncarved solid grid wall (skip protruding awnings/balconies). */
        const edgeBlocked = (e: (typeof edges)[number]): boolean => {
          const mx = (e.ax + e.bx) * 0.5 + e.nx * 0.55;
          const mz = (e.az + e.bz) * 0.5 + e.nz * 0.55;
          const tx = Math.floor(mx / T),
            tz = Math.floor(mz / T);
          return (
            !inb(tx, tz) ||
            (wall[ringLv * WH + tz * W + tx] === 1 && !polyInsideWall?.[ringLv * WH + tz * W + tx])
          );
        };

        for (let i = 0; i < m; i++) {
          const e = edges[i];
          const prev = edges[(i + m - 1) % m];
          const next = edges[(i + 1) % m];
          const n3: V3 = [e.nx, 0, e.nz];
          const P = (u: number, y: number, o = 0): [number, number, number] => [
            e.ax + e.tx * u + e.nx * o,
            yb + y,
            e.az + e.tz * u + e.nz * o,
          ];
          const dRect = (
            c: V3,
            u0: number,
            u1: number,
            y0: number,
            y1: number,
            o = 0,
            c2: V3 = c,
          ) => {
            poly(walls, [P(u1, y0, o), P(u0, y0, o), P(u0, y1, o), P(u1, y1, o)], n3, [
              c,
              c,
              c2,
              c2,
            ]);
          };
          const dBox = (
            c: V3,
            u0: number,
            u1: number,
            y0: number,
            y1: number,
            o0: number,
            o1: number,
          ) => {
            const p00 = P(u0, y0, o0),
              p10 = P(u1, y0, o0),
              p11 = P(u1, y1, o0),
              p01 = P(u0, y1, o0);
            const q00 = P(u0, y0, o1),
              q10 = P(u1, y0, o1),
              q11 = P(u1, y1, o1),
              q01 = P(u0, y1, o1);
            poly(walls, [q10, q00, q01, q11], n3, c);
            poly(walls, [p11, p01, q01, q11], [0, 1, 0], mix3(c, WHITE, 0.12));
            poly(walls, [p00, p10, q10, q00], [0, -1, 0], mul(c, 0.72));
            poly(walls, [p00, q00, q01, p01], [-e.tx, 0, -e.tz], mul(c, 0.86));
            poly(walls, [q10, p10, p11, q11], [e.tx, 0, e.tz], mul(c, 0.86));
          };
          const dLit = (c: V3, u0: number, u1: number, y0: number, y1: number, o = 0.03) => {
            quad(flat, c, null, [
              ...P(u1, y0, o),
              ...P(u0, y0, o),
              ...P(u0, y1, o),
              ...P(u1, y1, o),
            ]);
          };
          const dInk = (u0: number, y0: number, u1: number, y1: number, o = 0.02, t = 0.018) => {
            const p0 = P(u0, y0, o),
              p1 = P(u1, y1, o);
            slant(ink, p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], t);
          };

          // Plinth base + cel-shaded wall gradient
          if (drawGroundShop) {
            dRect(mul(col, 0.5), 0, e.len, 0, 0.35);
            dRect(mul(col, 0.72), 0, e.len, 0.35, h, 0, col);
            dInk(0, 0.35, e.len, 0.35, 0.014, 0.01);
          } else {
            dRect(mul(col, 0.78), 0, e.len, 0, h, 0, col);
          }
          // Base ink line (kept 8 mm clear of y=0 floor & recessed cleanly against wall face)
          dInk(0, 0.026, e.len, 0.026, 0.014, 0.018);

          // Crisp vertical corner ink edge ONLY when corner turns noticeably (>= ~35°),
          // so multi-segment curved walls (Tier 2 round corners / Tier 3 arcs) read smoothly!
          const dotPrev = prev.nx * e.nx + prev.nz * e.nz;
          const dotNext = e.nx * next.nx + e.nz * next.nz;
          if (dotPrev < 0.82) {
            beam(ink, e.ax, yb + 0.01, e.az, e.ax, yb + h, e.az, 0.022);
          }

          // Mitred cornice band + top/underside lips
          const [c0x, c0z] = corniceOuter[i];
          const [c1x, c1z] = corniceOuter[(i + 1) % m];
          poly(
            walls,
            [
              [c1x, yb + yCorniceLo, c1z],
              [c0x, yb + yCorniceLo, c0z],
              [c0x, yb + yCorniceHi, c0z],
              [c1x, yb + yCorniceHi, c1z],
            ],
            n3,
            topLip,
          );
          poly(
            walls,
            [
              [e.bx, yb + yCorniceHi, e.bz],
              [e.ax, yb + yCorniceHi, e.az],
              [c0x, yb + yCorniceHi, c0z],
              [c1x, yb + yCorniceHi, c1z],
            ],
            [0, 1, 0],
            topLip,
          );
          poly(
            walls,
            [
              [e.ax, yb + yCorniceLo, e.az],
              [e.bx, yb + yCorniceLo, e.bz],
              [c1x, yb + yCorniceLo, c1z],
              [c0x, yb + yCorniceLo, c0z],
            ],
            [0, -1, 0],
            mul(topLip, 0.75),
          );
          slant(ink, c0x, yb + yCorniceHi, c0z, c1x, yb + yCorniceHi, c1z, 0.02);
          slant(ink, c0x, yb + yCorniceLo, c0z, c1x, yb + yCorniceLo, c1z, 0.013);
          if (h >= 2.5) {
            dRect(mul(col, 0.6), 0, e.len, h - 0.72, h - 0.6, 0.012);
          }

          const blockedOut = edgeBlocked(e);
          const awn = awningsByEdge?.get(i);
          const hasFullShop = Boolean(shopCfg && !blockedOut && e.len >= 0.85);

          // Classical stone pilasters (City Hall / Library / civic wings)
          if (opts.pilasters && !blockedOut && e.len >= 1.6 && h >= 3.2) {
            const pCol = mix3(col, WHITE, 0.22);
            const pCount = Math.max(2, Math.round(e.len / 2.8) + 1);
            const pw = 0.36;
            const yLoP = hasFullShop ? 3.56 : drawGroundShop ? 0.36 : 0.05;
            const yHiP = h - 0.52;
            if (yHiP - yLoP >= 1.6) {
              for (let pi = 0; pi < pCount; pi++) {
                if (pi === 0 && dotPrev >= 0.82) continue;
                if (pi === pCount - 1 && dotNext >= 0.82) continue;
                const uc =
                  pCount === 2
                    ? pi === 0
                      ? pw * 0.65
                      : e.len - pw * 0.65
                    : pw * 0.65 + ((e.len - pw * 1.3) * pi) / (pCount - 1);
                dBox(pCol, uc - pw * 0.58, uc + pw * 0.58, yLoP, yLoP + 0.44, 0.01, 0.14);
                dBox(pCol, uc - pw * 0.5, uc + pw * 0.5, yLoP + 0.44, yHiP - 0.32, 0.01, 0.11);
                dBox(pCol, uc - pw * 0.62, uc + pw * 0.62, yHiP - 0.32, yHiP, 0.01, 0.15);
                dInk(uc - pw * 0.5, yLoP, uc - pw * 0.5, yHiP, 0.125, 0.011);
                dInk(uc + pw * 0.5, yLoP, uc + pw * 0.5, yHiP, 0.125, 0.011);
              }
            }
          }

          // Full-perimeter glowing recessed ground-floor shopfronts (`shopfront: true | { ... }`)
          if (hasFullShop && shopAwnOuter) {
            const ya = 2.98,
              ybA = 2.66;
            const upN: V3 = [e.nx * 0.36, 0.93, e.nz * 0.36];
            const accent = rgb(awn?.color ?? shopAwnHex);
            const glassCol = dim(
              rgb(
                shopGlowHex ?? SHOP_LIGHT[Math.floor(hash2(seed + i * 3, 19) * SHOP_LIGHT.length)],
              ),
              0.42,
            );
            // Dark fascia signboard band + crisp neon accent tube on long faces
            dRect(mul(col, 0.4), 0, e.len, 2.98, 3.54, 0.014);
            dInk(0, 3.54, e.len, 3.54, 0.022, 0.014);
            if (e.len >= 3.2 && litRate > 0.01) {
              const neonHex = shopGlowHex ?? NEON[(seed + i) % NEON.length];
              const nc = dim(rgb(neonHex), 0.35);
              dLit(rgb(0x1b1530), e.len * 0.18, e.len * 0.82, 3.08, 3.44, 0.032);
              dLit(nc, e.len * 0.22, e.len * 0.78, 3.19, 3.33, 0.042);
            }
            // Mitred wrapped striped awning seamlessly following curved arcs & straight storefronts!
            const smoothPrev = dotPrev > 0.82 && !edgeBlocked(prev);
            const smoothNext = dotNext > 0.82 && !edgeBlocked(next);
            const padL = smoothPrev ? 0 : Math.min(0.14, e.len * 0.06);
            const padR = smoothNext ? 0 : Math.min(0.14, e.len * 0.06);
            const outer0: [number, number] = smoothPrev
              ? shopAwnOuter[i]
              : [e.ax + e.tx * padL + e.nx * shopDepth, e.az + e.tz * padL + e.nz * shopDepth];
            const outer1: [number, number] = smoothNext
              ? shopAwnOuter[(i + 1) % m]
              : [
                  e.ax + e.tx * (e.len - padR) + e.nx * shopDepth,
                  e.az + e.tz * (e.len - padR) + e.nz * shopDepth,
                ];
            const inner0: [number, number] = [
              e.ax + e.tx * padL + e.nx * 0.02,
              e.az + e.tz * padL + e.nz * 0.02,
            ];
            const inner1: [number, number] = [
              e.ax + e.tx * (e.len - padR) + e.nx * 0.02,
              e.az + e.tz * (e.len - padR) + e.nz * 0.02,
            ];
            const stripes = Math.max(2, Math.min(14, Math.round((e.len - padL - padR) / 0.82)));
            for (let s = 0; s < stripes; s++) {
              const t0 = s / stripes,
                t1 = (s + 1) / stripes;
              const ix0 = inner0[0] + (inner1[0] - inner0[0]) * t0;
              const iz0 = inner0[1] + (inner1[1] - inner0[1]) * t0;
              const ix1 = inner0[0] + (inner1[0] - inner0[0]) * t1;
              const iz1 = inner0[1] + (inner1[1] - inner0[1]) * t1;
              const ox0 = outer0[0] + (outer1[0] - outer0[0]) * t0;
              const oz0 = outer0[1] + (outer1[1] - outer0[1]) * t0;
              const ox1 = outer0[0] + (outer1[0] - outer0[0]) * t1;
              const oz1 = outer0[1] + (outer1[1] - outer0[1]) * t1;
              const sc = (s + i) % 2 ? rgb(0xfff1e0) : accent;
              poly(
                walls,
                [
                  [ox1, yb + ybA, oz1],
                  [ox0, yb + ybA, oz0],
                  [ix0, yb + ya, iz0],
                  [ix1, yb + ya, iz1],
                ],
                upN,
                sc,
              );
              poly(
                walls,
                [
                  [ox0, yb + ybA, oz0],
                  [ox1, yb + ybA, oz1],
                  [ix1, yb + ya, iz1],
                  [ix0, yb + ya, iz0],
                ],
                [0, -1, 0],
                mul(sc, 0.7),
              );
              poly(
                walls,
                [
                  [ox1, yb + ybA - 0.2, oz1],
                  [ox0, yb + ybA - 0.2, oz0],
                  [ox0, yb + ybA, oz0],
                  [ox1, yb + ybA, oz1],
                ],
                n3,
                mul(sc, 0.9),
              );
            }
            slant(
              ink,
              outer0[0],
              yb + ybA - 0.2,
              outer0[1],
              outer1[0],
              yb + ybA - 0.2,
              outer1[1],
              0.015,
            );
            slant(ink, outer0[0], yb + ybA, outer0[1], outer1[0], yb + ybA, outer1[1], 0.012);

            // Recessed bulkhead + continuous glowing shopfront bays with dark mullions & bright transoms
            dRect(mul(col, 0.38), 0, e.len, 0.35, 0.56, 0.014);
            const bayCount = Math.max(1, Math.round(e.len / 2.0));
            const bayW = e.len / bayCount;
            const doorBay = awn?.door
              ? Math.floor(bayCount / 2)
              : bayCount >= 3
                ? Math.floor(bayCount / 2)
                : -1;
            for (let bi = 0; bi < bayCount; bi++) {
              const bu0 = bi * bayW + 0.14;
              const bu1 = (bi + 1) * bayW - 0.14;
              if (bu1 - bu0 < 0.5) continue;
              if (bi === doorBay) {
                // Recessed shop entrance door + glowing glass leaf + lit transom
                const dw = Math.min(1.18, bu1 - bu0);
                const du0 = (bu0 + bu1 - dw) * 0.5,
                  du1 = du0 + dw;
                dLit(rgb(0x211a36), du0, du1, 0.06, 2.18, 0.028);
                dLit(mul(glassCol, 0.85), du0 + 0.14, du1 - 0.14, 1.05, 2.02, 0.034);
                dLit(glassCol, du0, du1, 2.24, 2.54, 0.03);
                dInk(du0, 0.06, du1, 0.06, 0.038, 0.014);
                dInk(du0, 2.2, du1, 2.2, 0.038, 0.014);
                dInk(du0, 2.54, du1, 2.54, 0.038, 0.014);
                dInk(du0, 0.06, du0, 2.54, 0.038, 0.014);
                dInk(du1, 0.06, du1, 2.54, 0.038, 0.014);
                dBox(mul(col, 0.52), du0 - 0.08, du1 + 0.08, 0.01, 0.1, 0.01, 0.24);
              } else {
                // Warm glowing display window + lower display-shelf shadow + lit transom + mullions
                dLit(glassCol, bu0, bu1, 0.58, 2.18, 0.028);
                dLit(mul(glassCol, 0.76), bu0, bu1, 0.58, 0.92, 0.033);
                dLit(mix3(glassCol, WHITE, 0.18), bu0, bu1, 2.24, 2.54, 0.03);
                dInk(bu0, 0.58, bu1, 0.58, 0.038, 0.014);
                dInk(bu0, 2.2, bu1, 2.2, 0.038, 0.014);
                dInk(bu0, 2.54, bu1, 2.54, 0.038, 0.014);
                dInk(bu0, 0.58, bu0, 2.54, 0.038, 0.014);
                dInk(bu1, 0.58, bu1, 2.54, 0.038, 0.014);
                if (bu1 - bu0 >= 1.25) {
                  const mid = (bu0 + bu1) * 0.5;
                  dInk(mid, 0.58, mid, 2.54, 0.038, 0.012);
                }
                dBox(mix3(col, WHITE, 0.28), bu0 - 0.05, bu1 + 0.05, 0.5, 0.58, 0.01, 0.08);
              }
            }
            if (night > 0.3 && litRate > 0.01 && (i % 2 === 0 || e.len >= 4.0)) {
              const gp = P(e.len * 0.5, 1.75, shopDepth * 0.65);
              glows.push({
                x: gp[0],
                y: gp[1],
                z: gp[2],
                size: Math.min(2.6, Math.max(1.8, e.len * 0.38)),
                color: shopGlowHex ?? 0xffe2a0,
                k: 0.38,
              });
            }
          } else if (drawGroundShop && awn && !blockedOut && e.len >= 1.3 && h >= 3.6) {
            // Designated corner awning (upgraded with warm glowing display window + transom + mullions!)
            const depth = awn.depth ?? 0.85;
            const ya = 3.0,
              ybA = 2.68;
            const upN: V3 = [e.nx * 0.35, 0.94, e.nz * 0.35];
            const accent = rgb(awn.color);
            const uPad = Math.min(0.18, e.len * 0.08);
            const span = e.len - uPad * 2;
            const stripes = Math.max(2, Math.min(6, Math.round(span / 0.85)));
            for (let s = 0; s < stripes; s++) {
              const su0 = uPad + (span * s) / stripes;
              const su1 = uPad + (span * (s + 1)) / stripes;
              const sc = s % 2 ? rgb(0xfff1e0) : accent;
              poly(
                walls,
                [P(su1, ybA, depth), P(su0, ybA, depth), P(su0, ya, 0.02), P(su1, ya, 0.02)],
                upN,
                sc,
              );
              poly(
                walls,
                [P(su0, ybA, depth), P(su1, ybA, depth), P(su1, ya, 0.02), P(su0, ya, 0.02)],
                [0, -1, 0],
                mul(sc, 0.7),
              );
              dRect(mul(sc, 0.9), su0, su1, ybA - 0.2, ybA, depth);
            }
            dInk(uPad, ybA - 0.2, e.len - uPad, ybA - 0.2, depth, 0.015);
            dInk(uPad, ybA, e.len - uPad, ybA, depth, 0.012);
            const dw = Math.min(awn.door ? 1.15 : 1.48, span * (awn.door ? 0.62 : 0.8));
            const du0 = (e.len - dw) * 0.5;
            const du1 = du0 + dw;
            const glassCol = dim(
              rgb(SHOP_LIGHT[Math.floor(hash2(seed + i * 5, 23) * SHOP_LIGHT.length)]),
              0.46,
            );
            if (awn.door) {
              dLit(rgb(0x241d3d), du0, du1, 0.06, 2.2, 0.028);
              dLit(mul(glassCol, 0.84), du0 + 0.14, du1 - 0.14, 1.05, 2.02, 0.034);
              dLit(glassCol, du0, du1, 2.25, 2.54, 0.03);
              dInk(du0, 0.06, du1, 0.06, 0.038, 0.014);
              dInk(du0, 2.22, du1, 2.22, 0.038, 0.014);
              dInk(du0, 2.54, du1, 2.54, 0.038, 0.014);
              dInk(du0, 0.06, du0, 2.54, 0.038, 0.014);
              dInk(du1, 0.06, du1, 2.54, 0.038, 0.014);
            } else {
              dLit(glassCol, du0, du1, 0.62, 2.2, 0.028);
              dLit(mul(glassCol, 0.78), du0, du1, 0.62, 0.94, 0.033);
              dLit(mix3(glassCol, WHITE, 0.16), du0, du1, 2.25, 2.54, 0.03);
              dInk(du0, 0.62, du1, 0.62, 0.038, 0.013);
              dInk(du0, 2.22, du1, 2.22, 0.038, 0.013);
              dInk(du0, 2.54, du1, 2.54, 0.038, 0.013);
              dInk(du0, 0.62, du0, 2.54, 0.038, 0.013);
              dInk(du1, 0.62, du1, 2.54, 0.038, 0.013);
              dInk((du0 + du1) * 0.5, 0.62, (du0 + du1) * 0.5, 2.54, 0.038, 0.011);
              dBox(mix3(col, WHITE, 0.32), du0 - 0.05, du1 + 0.05, 0.54, 0.62, 0.01, 0.07);
            }
            if (awn.door && night > 0.3 && litRate > 0.01) {
              const gp = P(e.len * 0.5, 1.85, depth * 0.5);
              glows.push({
                x: gp[0],
                y: gp[1],
                z: gp[2],
                size: 1.9,
                color: 0xffe2a0,
                k: 0.36,
              });
            }
          }

          // Windows, industrial warehouse bays, Art-Deco vertical slots, and wrought-iron balconies
          if (e.len >= 1.15 && h >= 2.2) {
            if (opts.artDecoTier) {
              // Vertical fluted Art-Deco setback piers + warm vertical illuminated slot windows
              const bays = Math.max(1, Math.floor((e.len - 0.4) / 1.8));
              const bayW = e.len / bays;
              const ww = Math.min(0.62, bayW * 0.38);
              const wy0 = 0.45,
                wy1 = h - 0.55;
              if (wy1 - wy0 >= 0.7) {
                for (let bIdx = 0; bIdx < bays; bIdx++) {
                  const uc = (bIdx + 0.5) * bayW;
                  const on = hash2(seed + i * 11 + bIdx * 7, 43) < Math.max(0.45, litRate) * night;
                  dLit(rgb(on ? 0xffe2a0 : WINDOW_DARK), uc - ww * 0.5, uc + ww * 0.5, wy0, wy1);
                  dInk(uc - ww * 0.5, wy0, uc + ww * 0.5, wy0, 0.036, 0.012);
                  dInk(uc - ww * 0.5, wy1, uc + ww * 0.5, wy1, 0.036, 0.012);
                  dInk(uc - ww * 0.5, wy0, uc - ww * 0.5, wy1, 0.036, 0.012);
                  dInk(uc + ww * 0.5, wy0, uc + ww * 0.5, wy1, 0.036, 0.012);
                  if (bIdx > 0) {
                    const px = bIdx * bayW;
                    dBox(mix3(col, WHITE, 0.24), px - 0.12, px + 0.12, 0.05, h - 0.25, 0.01, 0.1);
                  }
                }
              }
            } else if (plain) {
              // Varied industrial / warehouse facade: concrete dado, pilasters, corrugated panels, clerestory & shutter bays
              if (drawGroundShop) {
                dRect(mul(col, 0.64), 0, e.len, 0.35, 1.35, 0.012);
                dInk(0, 1.35, e.len, 1.35, 0.018, 0.011);
              }
              const secs = Math.max(1, Math.round(e.len / 5.2));
              const secW = e.len / secs;
              for (let si = 0; si < secs; si++) {
                const su0 = si * secW;
                const su1 = (si + 1) * secW;
                if (si > 0) {
                  dBox(mix3(col, WHITE, 0.16), su0 - 0.16, su0 + 0.16, 0.35, h - 0.45, 0.01, 0.11);
                }
                const secKind = Math.floor(hash2(seed + i * 17 + si * 11, 53) * 3);
                if (secKind === 0 && h >= 3.8 && secW >= 2.2) {
                  // Clerestory multi-pane ribbon + ribbed loading shutter at ground
                  const y0w = h - 1.82,
                    y1w = h - 1.02;
                  const panes = Math.max(1, Math.floor((secW - 0.6) / 2.2));
                  const pw = (secW - 0.6) / panes;
                  for (let pi = 0; pi < panes; pi++) {
                    const u0 = su0 + 0.3 + pi * pw + 0.12;
                    const u1 = su0 + 0.3 + (pi + 1) * pw - 0.12;
                    const on = hash2(seed + i * 7 + si * 19 + pi * 5, 31 + i) < litRate * night;
                    dLit(rgb(on ? 0xffe9b8 : WINDOW_DARK), u0, u1, y0w, y1w);
                    dInk(u0, y0w, u1, y0w, 0.036, 0.012);
                    dInk(u0, y1w, u1, y1w, 0.036, 0.012);
                    dInk(u0, y0w, u0, y1w, 0.036, 0.012);
                    dInk(u1, y0w, u1, y1w, 0.036, 0.012);
                    dInk((u0 + u1) * 0.5, y0w, (u0 + u1) * 0.5, y1w, 0.036, 0.01);
                  }
                  if (drawGroundShop && !blockedOut && secW >= 3.2) {
                    const dw = Math.min(2.6, secW * 0.58);
                    const du0 = (su0 + su1 - dw) * 0.5,
                      du1 = du0 + dw;
                    dRect(mul(col, 0.44), du0, du1, 0.06, 2.78, 0.02);
                    for (let sy = 0.42; sy < 2.72; sy += 0.36) dInk(du0, sy, du1, sy, 0.032, 0.009);
                    dInk(du0, 0.06, du1, 0.06, 0.036, 0.012);
                    dInk(du0, 2.78, du1, 2.78, 0.036, 0.012);
                    dInk(du0, 0.06, du0, 2.78, 0.036, 0.012);
                    dInk(du1, 0.06, du1, 2.78, 0.036, 0.012);
                  }
                } else if (secKind === 1 && h >= 4.2 && secW >= 2.2) {
                  // Tall industrial workshop sash windows
                  const wy0 = Math.max(2.0, h - 3.4),
                    wy1 = h - 1.1;
                  if (wy1 - wy0 >= 1.1) {
                    const u0 = (su0 + su1) * 0.5 - Math.min(0.85, secW * 0.25);
                    const u1 = (su0 + su1) * 0.5 + Math.min(0.85, secW * 0.25);
                    const on = hash2(seed + i * 13 + si * 7, 71) < litRate * night;
                    dLit(rgb(on ? 0xffd98a : WINDOW_DARK), u0, u1, wy0, wy1);
                    dInk(u0, wy0, u1, wy0, 0.036, 0.012);
                    dInk(u0, wy1, u1, wy1, 0.036, 0.012);
                    dInk(u0, wy0, u0, wy1, 0.036, 0.012);
                    dInk(u1, wy0, u1, wy1, 0.036, 0.012);
                    dInk((u0 + u1) * 0.5, wy0, (u0 + u1) * 0.5, wy1, 0.036, 0.01);
                    dInk(u0, (wy0 + wy1) * 0.5, u1, (wy0 + wy1) * 0.5, 0.036, 0.01);
                  }
                } else {
                  // Solid corrugated siding + high exhaust louver vent
                  for (let ry = drawGroundShop ? 1.85 : 0.65; ry < h - 0.85; ry += 0.7)
                    dRect(mul(col, 0.85), su0 + 0.16, su1 - 0.16, ry, ry + 0.08, 0.014);
                  if (h >= 3.6 && secW >= 2.4) {
                    const lu0 = (su0 + su1) * 0.5 - 0.65,
                      lu1 = (su0 + su1) * 0.5 + 0.65;
                    dRect(mul(col, 0.38), lu0, lu1, h - 2.0, h - 1.15, 0.02);
                    for (let ly = h - 1.85; ly < h - 1.2; ly += 0.18)
                      dInk(lu0, ly, lu1, ly, 0.032, 0.008);
                  }
                }
              }
            } else {
              const bays = Math.max(1, Math.floor((e.len - 0.25) / 1.85));
              const bayW = e.len / bays;
              const ww = Math.min(0.92, bayW * 0.54);
              const wh = 1.15;
              const rowYs: number[] = [];
              if (drawGroundShop) {
                if (!awn && !hasFullShop && 0.95 + wh < h - 0.78) rowYs.push(0.95);
                for (let y = hasFullShop ? 3.85 : 3.35; y + wh < h - 0.78; y += 2.3) rowYs.push(y);
              } else {
                for (let y = 0.55; y + wh < h - 0.62; y += 2.1) rowYs.push(y);
              }
              const ironCol = rgb(0x2a263c);
              let fireEscapeBay = -1;
              if (
                opts.balconies &&
                !blockedOut &&
                e.len >= 4.0 &&
                rowYs.length >= 2 &&
                i % 2 === 0
              ) {
                fireEscapeBay = Math.floor(bays / 2);
              }
              for (let row = 0; row < rowYs.length; row++) {
                const y = rowYs[row];
                for (let bIdx = 0; bIdx < bays; bIdx++) {
                  const uc = (bIdx + 0.5) * bayW;
                  const u0 = uc - ww * 0.5,
                    u1 = uc + ww * 0.5;
                  const on = hash2(seed + i * 7 + bIdx * 13, row * 11 + i) < litRate * night;
                  dLit(
                    rgb(
                      on
                        ? WINDOW_LIT[Math.floor(hash2(seed + i + bIdx, row) * WINDOW_LIT.length)]
                        : WINDOW_DARK,
                    ),
                    u0,
                    u1,
                    y,
                    y + wh,
                  );
                  if (!on) dLit(rgb(0x3d3670), u0, u1, y + wh * 0.55, y + wh, 0.034);
                  dInk(u0, y, u1, y, 0.038, 0.012);
                  dInk(u0, y + wh, u1, y + wh, 0.038, 0.012);
                  dInk(u0, y, u0, y + wh, 0.038, 0.012);
                  dInk(u1, y, u1, y + wh, 0.038, 0.012);
                  dInk(u0, y + wh * 0.55, u1, y + wh * 0.55, 0.038, 0.009);
                  // Crisp light windowsill
                  dBox(mix3(col, WHITE, 0.35), u0 - 0.05, u1 + 0.05, y - 0.08, y, 0.01, 0.07);

                  // Wrought-iron balcony / fire-escape landing beneath upper windows
                  if (
                    opts.balconies &&
                    !blockedOut &&
                    y >= 3.0 &&
                    e.len >= 2.2 &&
                    (bIdx === fireEscapeBay || (bIdx + row) % 2 === 0)
                  ) {
                    const bu0 = Math.max(0.18, u0 - 0.28);
                    const bu1 = Math.min(e.len - 0.18, u1 + 0.28);
                    const bDepth = 0.58;
                    const deckY = y - 0.12;
                    const railY = y + 0.78;
                    dBox(ironCol, bu0, bu1, deckY - 0.08, deckY, 0.015, bDepth);
                    // Side corbel brackets under balcony slab
                    for (const su of [bu0 + 0.12, bu1 - 0.12]) {
                      const a = P(su, deckY - 0.36, 0.02),
                        b = P(su, deckY - 0.06, bDepth - 0.08);
                      slant(ink, a[0], a[1], a[2], b[0], b[1], b[2], 0.022);
                    }
                    // Wrought-iron handrail + end returns + balusters
                    dInk(bu0, railY, bu1, railY, bDepth, 0.018);
                    dInk(bu0, deckY + 0.04, bu1, deckY + 0.04, bDepth, 0.013);
                    for (const su of [bu0, bu1]) {
                      const r0 = P(su, railY, 0.02),
                        r1 = P(su, railY, bDepth);
                      slant(ink, r0[0], r0[1], r0[2], r1[0], r1[1], r1[2], 0.018);
                      dInk(su, deckY, su, railY, bDepth, 0.018);
                    }
                    const bars = Math.max(3, Math.round((bu1 - bu0) / 0.26));
                    for (let k = 1; k < bars; k++) {
                      const su = bu0 + ((bu1 - bu0) * k) / bars;
                      dInk(su, deckY, su, railY, bDepth, 0.01);
                    }
                    // Diagonal fire-escape stair flight connecting stacked landings
                    if (bIdx === fireEscapeBay && row > 0 && rowYs[row] - rowYs[row - 1] <= 2.6) {
                      const dir = row % 2 ? 1 : -1;
                      const sa = P(
                        dir > 0 ? bu0 + 0.15 : bu1 - 0.15,
                        rowYs[row - 1] - 0.1,
                        bDepth - 0.08,
                      );
                      const sb = P(dir > 0 ? bu1 - 0.15 : bu0 + 0.15, deckY, bDepth - 0.08);
                      slant(ink, sa[0], sa[1], sa[2], sb[0], sb[1], sb[2], 0.026);
                      slant(ink, sa[0], sa[1] + 0.62, sa[2], sb[0], sb[1] + 0.62, sb[2], 0.016);
                    }
                  }
                }
              }
            }
          }
        }

        // Ear-clipped flat roof cap (handles BOTH convex Tier 2 towers & concave Tier 3 L/curved parcels!)
        const tris = earclip2D(ptsM);
        const ry = yb + h;
        for (let t = 0; t < tris.length; t += 3) {
          const a = ptsM[tris[t]];
          const b = ptsM[tris[t + 1]];
          const c = ptsM[tris[t + 2]];
          poly(
            walls,
            [
              [a[0], ry, a[1]],
              [b[0], ry, b[1]],
              [c[0], ry, c[1]],
            ],
            [0, 1, 0],
            roofCol,
          );
        }
      };

      const drawPolyBuilding = (pb: PolyBuilding, idx: number) => {
        const norm = normalizePoly(pb.points);
        if (norm.length < 3) return;
        const ptsM: [number, number][] = norm.map(([x, z]) => [x * T, z * T]);
        const yb = (pb.lv ?? 0) * STOREY;
        const col = rgb(pb.color);
        const roofCol = rgb(pb.roofColor ?? ROOF_C);
        const awnMap =
          pb.awnings && pb.awnings.length
            ? new Map(
                pb.awnings.map((a) => [
                  ((a.edge % norm.length) + norm.length) % norm.length,
                  { color: a.color ?? 0xe89040, depth: a.depth ?? 0.85, door: a.door ?? true },
                ]),
              )
            : null;

        const litRate = pb.lit ?? 0.22;
        const isPlain = !!pb.plain;
        emitExtrudedRing(
          ptsM,
          yb,
          pb.height,
          col,
          roofCol,
          awnMap,
          idx * 37 + 11,
          true,
          litRate,
          isPlain,
          {
            shopfront: pb.shopfront,
            balconies: pb.balconies,
            pilasters: pb.pilasters,
            lv: pb.lv,
          },
        );

        // Industrial warehouse roof monitor on large flat `plain: true` PolyBuildings
        if (isPlain && (!pb.roofKind || pb.roofKind === 'flat') && pb.height >= 5.0) {
          const monitor = insetPoly2D(ptsM, 2.2);
          if (monitor) {
            emitExtrudedRing(
              monitor,
              yb + pb.height + 0.02,
              1.35,
              mul(col, 0.88),
              mul(roofCol, 1.06),
              null,
              idx * 71 + 23,
              false,
              litRate,
              true,
            );
          }
        }

        // Tier 2 Conical European Corner Turret Roofs (supports single `turret` or twin/multi `turrets`)
        const turretList =
          pb.roofKind === 'turret'
            ? pb.turrets && pb.turrets.length
              ? pb.turrets
              : pb.turret
                ? [pb.turret]
                : []
            : [];
        for (const tur of turretList) {
          const tcx = tur.cx * T;
          const tcz = tur.cz * T;
          const rad = tur.r * T;
          const rise = tur.rise ?? 2.6;
          const yBase = yb + pb.height + 0.02;
          const yApex = yBase + rise;
          const segs = 12;
          const tColA = rgb(pb.roofColor ?? 0x4e6478);
          const tColB = mul(tColA, 0.86);
          const ring: [number, number][] = [];
          for (let s = 0; s < segs; s++) {
            const ang = (s / segs) * Math.PI * 2;
            ring.push([tcx + Math.cos(ang) * rad, tcz + Math.sin(ang) * rad]);
          }
          // Turret low drum parapet
          const drumH = 0.45;
          const drumCol = mix3(col, WHITE, 0.14);
          for (let s = 0; s < segs; s++) {
            const [ax, az] = ring[s];
            const [bx, bz] = ring[(s + 1) % segs];
            const angM = ((s + 0.5) / segs) * Math.PI * 2;
            const nSide: V3 = [Math.cos(angM), 0, Math.sin(angM)];
            poly(
              walls,
              [
                [bx, yBase, bz],
                [ax, yBase, az],
                [ax, yBase + drumH, az],
                [bx, yBase + drumH, bz],
              ],
              nSide,
              drumCol,
            );
            slant(ink, ax, yBase + drumH, az, bx, yBase + drumH, bz, 0.018);
            // Conical roof facet with slight eave overhang
            const eave = 1.07;
            const eax = tcx + (ax - tcx) * eave,
              eaz = tcz + (az - tcz) * eave;
            const ebx = tcx + (bx - tcx) * eave,
              ebz = tcz + (bz - tcz) * eave;
            const slopeLen = Math.hypot(rad * eave, rise);
            const nSlope: V3 = [
              (Math.cos(angM) * rise) / slopeLen,
              (rad * eave) / slopeLen,
              (Math.sin(angM) * rise) / slopeLen,
            ];
            poly(
              walls,
              [
                [ebx, yBase + drumH - 0.04, ebz],
                [eax, yBase + drumH - 0.04, eaz],
                [tcx, yApex, tcz],
              ],
              nSlope,
              s % 2 === 0 ? tColA : tColB,
            );
            // Underside soffit
            poly(
              walls,
              [
                [eax, yBase + drumH - 0.04, eaz],
                [ebx, yBase + drumH - 0.04, ebz],
                [tcx, yBase + drumH - 0.04, tcz],
              ],
              [0, -1, 0],
              mul(tColA, 0.55),
            );
            slant(ink, eax, yBase + drumH - 0.04, eaz, ebx, yBase + drumH - 0.04, ebz, 0.02);
            if (s % 2 === 0) {
              slant(ink, eax, yBase + drumH - 0.04, eaz, tcx, yApex, tcz, 0.016);
            }
          }
          // Cute spire finial at apex
          beam(ink, tcx, yApex, tcz, tcx, yApex + 0.75, tcz, 0.045);
        }

        // Tier 3 Setback Penthouse / Roof Terrace
        if (pb.roofKind === 'stepped') {
          const insetM = (pb.stepInset ?? 0.75) * T;
          const stepH = pb.stepHeight ?? 2.2;
          const inner = insetPoly2D(ptsM, insetM);
          if (inner) {
            const pentCol = mix3(col, WHITE, 0.16);
            emitExtrudedRing(
              inner,
              yb + pb.height + 0.02,
              stepH,
              pentCol,
              mul(roofCol, 1.08),
              null,
              idx * 53 + 97,
              false,
              litRate,
              isPlain,
            );
          }
        }

        // Sloped dark-slate Mansard roof with projecting dormer windows
        if (pb.roofKind === 'mansard') {
          const inner = insetPoly2D(ptsM, 1.4) ?? insetPoly2D(ptsM, 1.0) ?? insetPoly2D(ptsM, 0.65);
          if (inner && inner.length === ptsM.length) {
            const yBase = yb + pb.height + 0.02;
            const manH = Math.min(2.6, Math.max(1.8, pb.height * 0.25));
            const yTop = yBase + manH;
            const slateA = rgb(pb.roofColor ?? 0x343a54);
            const slateB = mul(slateA, 0.86);
            const dormWall = mix3(col, WHITE, 0.22);
            const nm = ptsM.length;
            for (let s = 0; s < nm; s++) {
              const [ax, az] = ptsM[s];
              const [bx, bz] = ptsM[(s + 1) % nm];
              const [iax, iaz] = inner[s];
              const [ibx, ibz] = inner[(s + 1) % nm];
              const dx = bx - ax,
                dz = bz - az;
              const elen = Math.hypot(dx, dz);
              if (elen < 1e-4) continue;
              const tx = dx / elen,
                tz = dz / elen;
              const nx = tz,
                nz = -tx;
              const slopeNLen = Math.hypot(manH, 1.3);
              const nSlope: V3 = [
                (nx * manH) / slopeNLen,
                1.3 / slopeNLen,
                (nz * manH) / slopeNLen,
              ];
              poly(
                walls,
                [
                  [bx, yBase, bz],
                  [ax, yBase, az],
                  [iax, yTop, iaz],
                  [ibx, yTop, ibz],
                ],
                nSlope,
                [slateB, slateB, slateA, slateA],
              );
              slant(ink, ax, yBase, az, bx, yBase, bz, 0.018);
              slant(ink, iax, yTop, iaz, ibx, yTop, ibz, 0.022);
              // Standing-seam slate ribs every ~2.1 m
              const ribs = Math.floor(elen / 2.1);
              for (let ri = 1; ri < ribs; ri++) {
                const f = ri / ribs;
                slant(
                  ink,
                  ax + (bx - ax) * f + nx * 0.02,
                  yBase,
                  az + (bz - az) * f + nz * 0.02,
                  iax + (ibx - iax) * f + nx * 0.02,
                  yTop,
                  iaz + (ibz - iaz) * f + nz * 0.02,
                  0.01,
                );
              }
              // Projecting dormer windows along wide sloped faces
              if (elen >= 3.2) {
                const dCount = Math.max(1, Math.floor((elen - 1.0) / 3.8));
                for (let di2 = 0; di2 < dCount; di2++) {
                  const f = (di2 + 0.5) / dCount;
                  const fMx = ax + (bx - ax) * f;
                  const fMz = az + (bz - az) * f;
                  const iMx = iax + (ibx - iax) * f;
                  const iMz = iaz + (ibz - iaz) * f;
                  // Dormer front sits ~0.42 along slope so it projects cleanly proud of the mansard
                  const dFx = fMx + (iMx - fMx) * 0.25 + nx * 0.12;
                  const dFz = fMz + (iMz - fMz) * 0.25 + nz * 0.12;
                  const dBx = iMx - nx * 0.12;
                  const dBz = iMz - nz * 0.12;
                  const hw = 0.52;
                  const dy0 = yBase + 0.22;
                  const dy1 = dy0 + Math.min(1.25, manH - 0.55);
                  const dPeak = dy1 + 0.42;
                  const fl = [dFx - tx * hw, dy0, dFz - tz * hw];
                  const fr = [dFx + tx * hw, dy0, dFz + tz * hw];
                  const flt = [dFx - tx * hw, dy1, dFz - tz * hw];
                  const frt = [dFx + tx * hw, dy1, dFz + tz * hw];
                  const bl = [dBx - tx * hw, dy0, dBz - tz * hw];
                  const br = [dBx + tx * hw, dy0, dBz + tz * hw];
                  const blt = [dBx - tx * hw, dy1, dBz - tz * hw];
                  const brt = [dBx + tx * hw, dy1, dBz + tz * hw];
                  const fp = [dFx, dPeak, dFz];
                  const bp = [dBx, dPeak, dBz];
                  // Front face, cheeks, gable triangle, and mini-pitched slate roof
                  poly(walls, [fr, fl, flt, frt], [nx, 0, nz], dormWall);
                  poly(walls, [frt, flt, fp], [nx, 0, nz], dormWall);
                  poly(walls, [fl, bl, blt, flt], [-tx, 0, -tz], mul(dormWall, 0.85));
                  poly(walls, [br, fr, frt, brt], [tx, 0, tz], mul(dormWall, 0.85));
                  poly(walls, [flt, blt, bp, fp], [-tx * 0.65, 0.76, -tz * 0.65], slateA);
                  poly(walls, [brt, frt, fp, bp], [tx * 0.65, 0.76, tz * 0.65], slateB);
                  slant(ink, flt[0], flt[1], flt[2], fp[0], fp[1], fp[2], 0.015);
                  slant(ink, frt[0], frt[1], frt[2], fp[0], fp[1], fp[2], 0.015);
                  slant(ink, fp[0], fp[1], fp[2], bp[0], bp[1], bp[2], 0.015);
                  // Dormer window pane
                  const wHw = hw * 0.68;
                  const wOn =
                    hash2(idx * 37 + s * 13 + di2 * 7, 89) < Math.max(0.25, litRate) * night;
                  const wCol = rgb(wOn ? 0xffe2a0 : WINDOW_DARK);
                  const wO = 0.03;
                  quad(flat, wCol, null, [
                    dFx + tx * wHw + nx * wO,
                    dy0 + 0.14,
                    dFz + tz * wHw + nz * wO,
                    dFx - tx * wHw + nx * wO,
                    dy0 + 0.14,
                    dFz - tz * wHw + nz * wO,
                    dFx - tx * wHw + nx * wO,
                    dy1 - 0.1,
                    dFz - tz * wHw + nz * wO,
                    dFx + tx * wHw + nx * wO,
                    dy1 - 0.1,
                    dFz + tz * wHw + nz * wO,
                  ]);
                  const io = 0.038;
                  slant(
                    ink,
                    dFx - tx * wHw + nx * io,
                    dy0 + 0.14,
                    dFz - tz * wHw + nz * io,
                    dFx + tx * wHw + nx * io,
                    dy0 + 0.14,
                    dFz + tz * wHw + nz * io,
                    0.011,
                  );
                  slant(
                    ink,
                    dFx - tx * wHw + nx * io,
                    dy1 - 0.1,
                    dFz - tz * wHw + nz * io,
                    dFx + tx * wHw + nx * io,
                    dy1 - 0.1,
                    dFz + tz * wHw + nz * io,
                    0.011,
                  );
                  slant(
                    ink,
                    dFx - tx * wHw + nx * io,
                    dy0 + 0.14,
                    dFz - tz * wHw + nz * io,
                    dFx - tx * wHw + nx * io,
                    dy1 - 0.1,
                    dFz - tz * wHw + nz * io,
                    0.011,
                  );
                  slant(
                    ink,
                    dFx + tx * wHw + nx * io,
                    dy0 + 0.14,
                    dFz + tz * wHw + nz * io,
                    dFx + tx * wHw + nx * io,
                    dy1 - 0.1,
                    dFz + tz * wHw + nz * io,
                    0.011,
                  );
                }
              }
            }
            // Flat deck cap at top of mansard
            const deckTris = earclip2D(inner);
            for (let t = 0; t < deckTris.length; t += 3) {
              const a = inner[deckTris[t]],
                b = inner[deckTris[t + 1]],
                c = inner[deckTris[t + 2]];
              poly(
                walls,
                [
                  [a[0], yTop, a[1]],
                  [b[0], yTop, b[1]],
                  [c[0], yTop, c[1]],
                ],
                [0, 1, 0],
                mul(slateA, 0.9),
              );
            }
          }
        }

        // Art-Deco multi-tiered setbacks + glowing lantern frieze + vertical illuminated beacon spire
        if (pb.roofKind === 'art_deco') {
          const beaconHex = pb.rooftopSign?.color ?? 0x5ff0e0;
          const beaconCol = dim(rgb(beaconHex), 0.25);
          const goldTrim = rgb(0xffe2a0);
          const inset1 = (pb.stepInset ?? 0.65) * T;
          const h1 = pb.stepHeight ?? Math.min(3.6, Math.max(2.4, pb.height * 0.24));
          let topPts = ptsM;
          let curY = yb + pb.height;

          const tier1 = insetPoly2D(ptsM, inset1) ?? insetPoly2D(ptsM, inset1 * 0.65);
          if (tier1) {
            emitExtrudedRing(
              tier1,
              curY + 0.02,
              h1,
              mix3(col, WHITE, 0.14),
              mul(roofCol, 1.06),
              null,
              idx * 59 + 17,
              false,
              Math.max(0.45, litRate),
              false,
              { artDecoTier: true },
            );
            curY += 0.02 + h1;
            topPts = tier1;

            // Tier 2 crown lantern setback with glowing perimeter frieze
            const h2 = Math.max(1.8, h1 * 0.62);
            const tier2 = insetPoly2D(tier1, inset1 * 0.78) ?? insetPoly2D(tier1, 0.75);
            if (tier2) {
              emitExtrudedRing(
                tier2,
                curY + 0.02,
                h2,
                mix3(col, WHITE, 0.26),
                mul(roofCol, 1.12),
                null,
                idx * 83 + 41,
                false,
                Math.max(0.55, litRate),
                false,
                { artDecoTier: true },
              );
              // Glowing horizontal crown frieze around Tier 2
              const fy0 = curY + 0.02 + h2 - 0.92;
              const fy1 = curY + 0.02 + h2 - 0.48;
              for (let s = 0; s < tier2.length; s++) {
                const [ax, az] = tier2[s];
                const [bx, bz] = tier2[(s + 1) % tier2.length];
                const dx = bx - ax,
                  dz = bz - az;
                const elen = Math.hypot(dx, dz);
                if (elen < 0.8) continue;
                const nx = dz / elen,
                  nz = -dx / elen;
                const o = 0.04;
                quad(flat, beaconCol, null, [
                  bx + nx * o,
                  fy0,
                  bz + nz * o,
                  ax + nx * o,
                  fy0,
                  az + nz * o,
                  ax + nx * o,
                  fy1,
                  az + nz * o,
                  bx + nx * o,
                  fy1,
                  bz + nz * o,
                ]);
              }
              curY += 0.02 + h2;
              topPts = tier2;
            }
          }

          // Centroid of top tier -> stepped ziggurat plinth + tapered Art-Deco spire + illuminated vertical fins + beacon
          let cx = 0,
            cz = 0;
          for (const [px, pz] of topPts) {
            cx += px;
            cz += pz;
          }
          cx /= topPts.length;
          cz /= topPts.length;
          const spireBase = curY + 0.02;
          const spireH = Math.min(6.2, Math.max(3.4, pb.height * 0.34));
          const zigW = 1.45;
          aabb(
            walls,
            mix3(col, WHITE, 0.24),
            cx - zigW,
            spireBase,
            cz - zigW,
            cx + zigW,
            spireBase + 0.75,
            cz + zigW,
          );
          aabb(
            walls,
            mix3(col, WHITE, 0.32),
            cx - zigW * 0.66,
            spireBase + 0.75,
            cz - zigW * 0.66,
            cx + zigW * 0.66,
            spireBase + 1.4,
            cz + zigW * 0.66,
          );
          // Tapered 4-sided steel/stone Art-Deco spire shaft
          const shY0 = spireBase + 1.4;
          const shY1 = spireBase + spireH;
          const r0 = 0.44,
            r1 = 0.09;
          const spireSteel = mix3(col, WHITE, 0.42);
          const corners0: [number, number][] = [
            [cx - r0, cz - r0],
            [cx + r0, cz - r0],
            [cx + r0, cz + r0],
            [cx - r0, cz + r0],
          ];
          const corners1: [number, number][] = [
            [cx - r1, cz - r1],
            [cx + r1, cz - r1],
            [cx + r1, cz + r1],
            [cx - r1, cz + r1],
          ];
          const faceN: V3[] = [
            [0, 0.12, -1],
            [1, 0.12, 0],
            [0, 0.12, 1],
            [-1, 0.12, 0],
          ];
          for (let f = 0; f < 4; f++) {
            const a0 = corners0[f],
              b0 = corners0[(f + 1) % 4];
            const a1 = corners1[f],
              b1 = corners1[(f + 1) % 4];
            poly(
              walls,
              [
                [b0[0], shY0, b0[1]],
                [a0[0], shY0, a0[1]],
                [a1[0], shY1, a1[1]],
                [b1[0], shY1, b1[1]],
              ],
              faceN[f],
              f % 2 ? spireSteel : mul(spireSteel, 0.88),
            );
            slant(ink, a0[0], shY0, a0[1], a1[0], shY1, a1[1], 0.02);
            // Illuminated vertical beacon light strip centered on each face of the spire
            const mx0 = (a0[0] + b0[0]) * 0.5,
              mz0 = (a0[1] + b0[1]) * 0.5;
            const mx1 = (a1[0] + b1[0]) * 0.5,
              mz1 = (a1[1] + b1[1]) * 0.5;
            const fx = faceN[f][0],
              fz = faceN[f][2];
            const tx = -fz,
              tz = fx;
            const sw = 0.11;
            const off = 0.04;
            quad(flat, beaconCol, null, [
              mx0 + tx * sw + fx * off,
              shY0 + 0.18,
              mz0 + tz * sw + fz * off,
              mx0 - tx * sw + fx * off,
              shY0 + 0.18,
              mz0 - tz * sw + fz * off,
              mx1 - tx * sw * 0.5 + fx * off,
              shY1 - 0.12,
              mz1 - tz * sw * 0.5 + fz * off,
              mx1 + tx * sw * 0.5 + fx * off,
              shY1 - 0.12,
              mz1 + tz * sw * 0.5 + fz * off,
            ]);
          }
          // Glowing Art-Deco crown beacon cube + finial rod + bright long-range halo
          const orbR = 0.24;
          const oy0 = shY1,
            oy1 = shY1 + 0.55;
          for (const [fx, fz] of [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ]) {
            const tx = -fz,
              tz = fx;
            quad(flat, goldTrim, null, [
              cx + fx * orbR + tx * orbR,
              oy0,
              cz + fz * orbR + tz * orbR,
              cx + fx * orbR - tx * orbR,
              oy0,
              cz + fz * orbR - tz * orbR,
              cx + fx * orbR - tx * orbR,
              oy1,
              cz + fz * orbR - tz * orbR,
              cx + fx * orbR + tx * orbR,
              oy1,
              cz + fz * orbR + tz * orbR,
            ]);
          }
          beam(ink, cx, oy1, cz, cx, oy1 + 1.1, cz, 0.045);
          glows.push({
            x: cx,
            y: oy0 + 0.3,
            z: cz,
            size: 5.5,
            color: beaconHex,
            k: 0.72 * (0.4 + 0.6 * night),
          });
        }

        // Pitched Gable roof aligned to the polygon's longest edge + brick chimney
        if (pb.roofKind === 'gable') {
          let bestLen = 0,
            ux = 1,
            uz = 0;
          for (let s = 0; s < ptsM.length; s++) {
            const [ax, az] = ptsM[s];
            const [bx, bz] = ptsM[(s + 1) % ptsM.length];
            const l = Math.hypot(bx - ax, bz - az);
            if (l > bestLen) {
              bestLen = l;
              ux = (bx - ax) / l;
              uz = (bz - az) / l;
            }
          }
          const vx = -uz,
            vz = ux;
          let a0 = Infinity,
            a1 = -Infinity,
            b0 = Infinity,
            b1 = -Infinity;
          for (const [px, pz] of ptsM) {
            const pa = px * ux + pz * uz;
            const pb2 = px * vx + pz * vz;
            if (pa < a0) a0 = pa;
            if (pa > a1) a1 = pa;
            if (pb2 < b0) b0 = pb2;
            if (pb2 > b1) b1 = pb2;
          }
          const EAVE = 0.32;
          a0 -= EAVE;
          a1 += EAVE;
          b0 -= EAVE;
          b1 += EAVE;
          const spanB = b1 - b0;
          const rise = Math.max(1.6, Math.min(3.8, spanB * 0.24));
          const y0 = yb + pb.height + 0.03;
          const y1 = y0 + rise;
          const bm = (b0 + b1) * 0.5;
          const half = spanB * 0.5;
          const sl = Math.hypot(half, rise);
          const G = (a: number, y: number, b: number): [number, number, number] => [
            a * ux + b * vx,
            y,
            a * uz + b * vz,
          ];
          const rc = rgb(pb.roofColor ?? 0x6a4e68);
          const eaveCol = mul(rc, 0.82);
          const endCol = mix3(col, WHITE, 0.14);
          for (const sd of [-1, 1]) {
            const be = sd < 0 ? b0 : b1;
            const nSlope: V3 = [(sd * vx * rise) / sl, half / sl, (sd * vz * rise) / sl];
            poly(walls, [G(a0, y0, be), G(a1, y0, be), G(a1, y1, bm), G(a0, y1, bm)], nSlope, [
              eaveCol,
              eaveCol,
              rc,
              rc,
            ]);
            slant(ink, ...G(a0, y0, be), ...G(a1, y0, be), 0.024);
            const ae = sd < 0 ? a0 : a1;
            poly(
              walls,
              [G(ae, y0, b0), G(ae, y0, b1), G(ae, y1 - 0.02, bm)],
              [sd * ux, 0, sd * uz],
              [mul(endCol, 0.86), mul(endCol, 0.86), endCol],
            );
            slant(ink, ...G(ae, y0, b0), ...G(ae, y0, b1), 0.02);
            slant(ink, ...G(ae, y0, b0), ...G(ae, y1, bm), 0.024);
            slant(ink, ...G(ae, y0, b1), ...G(ae, y1, bm), 0.024);
          }
          poly(
            walls,
            [G(a0, y0, b0), G(a1, y0, b0), G(a1, y0, b1), G(a0, y0, b1)],
            [0, -1, 0],
            mul(rc, 0.55),
          );
          slant(ink, ...G(a0, y1, bm), ...G(a1, y1, bm), 0.028);
          // Brick chimney on one slope
          const ca = a0 + (a1 - a0) * 0.32;
          const cb = bm + half * 0.28;
          const [chX, , chZ] = G(ca, y0, cb);
          const chY0 = y0 + rise * 0.38;
          const chY1 = y1 + 0.55;
          const brick = mul(mix3(rc, rgb(0x9a5a50), 0.6), 0.9);
          aabb(walls, brick, chX - 0.32, chY0, chZ - 0.32, chX + 0.32, chY1, chZ + 0.32);
          aabb(
            walls,
            mul(brick, 0.72),
            chX - 0.38,
            chY1,
            chZ - 0.38,
            chX + 0.38,
            chY1 + 0.14,
            chZ + 0.38,
          );
        }
      };

      for (let i = 0; i < polyBuildings.length; i++) {
        const pb = polyBuildings[i];
        if (!pb.points.length) continue;
        let sx = 0,
          sz = 0;
        for (const [x, z] of pb.points) {
          sx += x;
          sz += z;
        }
        const rx = Math.floor(sx / pb.points.length);
        const rz = Math.floor(sz / pb.points.length);
        if (rx >= cx0 && rx < cx1 && rz >= cz0 && rz < cz1) {
          drawPolyBuilding(pb, i);
        }
      }
    }

    // Lit panes and ink strokes lie on the wall faces (within a few centimetres): "deco", dropped once in the fog.
    ctx.put(walls, toonMat);
    ctx.put(flat, flatMat, true);
    ctx.put(ink, inkLineMat, true);
    for (const mi of ctx.put(ceil, ceilMat)) mi.setParameter('uTex', ceilTex);
  });
}
