// Finite Modular Road Kit with Typed Sockets & Extensible Registry (dependency-free, shared/ module).
// Eliminates infinite road-seam edge cases by locking every road connection to 3 canonical sockets:
//   - 'alley'  (4 tiles:  4 asphalt)
//   - 'street' (10 tiles: 2 sidewalk + 6 asphalt + 2 sidewalk)
//   - 'avenue' (16 tiles: 2 sidewalk + 12 asphalt + 2 sidewalk)
//
// Built-in Core & Vertical Pieces (11):
//   straight, curve_90, t_junction, cross_4way, roundabout, plaza,
//   cul_de_sac, hill_crest, underpass, bridge, viaduct_split
// Built-in A->B Adapters (5):
//   taper_ave_st, t_ave_st, t_st_alley, hub_roundabout, lot_entry
//
// Extensible via `registerKitPiece(meta)` so chapters can register custom pieces with full socket checking.
// Build-time socket checking ensures Type A never connects directly to Type B without an explicit adapter,
// and straight-run chaining enforces <= 30 consecutive straight tiles (<= 60 m).
import { STOREY } from './constants';
import {
  BEVEL,
  F,
  LevelBuilder,
  WALL,
  hash2,
  type BevelKind,
  type ChapterDef,
  type PropType,
  type Rect,
  type Theme,
  type WallKind,
} from './level';
import { MapLayout } from './layout';
import type { MedianKind, RoadPreset } from './roads';

export type RoadSocket = 'alley' | 'street' | 'avenue';
export type KitDir = 'north' | 'south' | 'east' | 'west';
export type KitPieceCategory = 'core' | 'vertical' | 'adapter' | 'custom';
export type KitVerge = 'sidewalk' | 'grass' | 'dirt' | 'concrete';

export const SOCKET_SPEC: Record<
  RoadSocket,
  { totalW: number; asphaltW: number; sidewalkW: number; preset: RoadPreset }
> = {
  alley: { totalW: 4, asphaltW: 4, sidewalkW: 0, preset: 'alley' },
  street: { totalW: 10, asphaltW: 6, sidewalkW: 2, preset: 'street' },
  avenue: { totalW: 16, asphaltW: 12, sidewalkW: 2, preset: 'avenue' },
};

/** Map any RoadPreset ('alley' | 'street' | 'avenue' | 'highway') to its canonical RoadSocket. */
export function socketOfPreset(preset: RoadPreset): RoadSocket {
  if (preset === 'alley') return 'alley';
  if (preset === 'avenue' || preset === 'highway') return 'avenue';
  return 'street';
}

/** Suggest the exact adapter piece when two sockets do not match. */
export function suggestAdapter(a: RoadSocket, b: RoadSocket): string {
  const pair = [a, b].sort().join('+');
  if (pair === 'avenue+street') return "'taper_ave_st', 't_ave_st', or 'hub_roundabout'";
  if (pair === 'alley+street') return "'t_st_alley'";
  return "'taper_ave_st' followed by 't_st_alley' (step avenue -> street -> alley)";
}

/**
 * Shared build-time socket type check used by both `RoadKit` and `MapDSL`.
 * Throws a clear error if two connected ports have different socket types.
 */
export function assertSocketMatch(
  a: { socket: RoadSocket; label: string },
  b: { socket: RoadSocket; label: string },
): void {
  if (a.socket !== b.socket) {
    throw new Error(
      `Road socket mismatch: ${a.label} (${a.socket}, ${SOCKET_SPEC[a.socket].totalW}t) cannot connect directly to ${b.label} (${b.socket}, ${SOCKET_SPEC[b.socket].totalW}t) — insert adapter ${suggestAdapter(a.socket, b.socket)}`,
    );
  }
}

export interface KitPort {
  readonly piece: KitPiece;
  readonly name: string;
  readonly dir: KitDir;
  readonly socket: RoadSocket;
  /** World tile coordinates of the port's centreline on the piece's outer edge. */
  readonly x: number;
  readonly z: number;
  readonly lv: number;
}

export type BuiltInKitPieceKind =
  | 'straight'
  | 'curve_90'
  | 't_junction'
  | 'cross_4way'
  | 'roundabout'
  | 'plaza'
  | 'cul_de_sac'
  | 'hill_crest'
  | 'underpass'
  | 'bridge'
  | 'viaduct_split'
  // 5 finite A->B adapters
  | 'taper_ave_st'
  | 't_ave_st'
  | 't_st_alley'
  | 'hub_roundabout'
  | 'lot_entry';

export type KitPieceKind = BuiltInKitPieceKind | (string & {});

export interface KitTrafficOpts {
  /** 0..1 fraction of candidate slots filled with parked cars (default 0.35). */
  density?: number;
  /** Deterministic seed (default derived from piece coords). */
  seed?: number;
  /** Optional car blueprint skins to cycle across. */
  skins?: string[];
  /** Keep this side's lane 100% clear for escort vehicles (e.g. ch5a No. 9 bus). */
  clearLane?: 'left' | 'right';
}

export interface KitDressingOpts {
  /** Place kerb street lamps along sidewalks (default true on most pieces). */
  lamps?: boolean;
  /** Place traffic light poles at crosswalks/intersections. */
  signals?: boolean;
  /** Paint zebra crosswalks at junctions/approaches. */
  crosswalks?: boolean;
  /** Center median marking/barrier ('none' | 'double-yellow' | 'barrier') on street or avenue. */
  median?: MedianKind;
  /** Optional roadside sign skin ('stop' | 'speed' | 'crosswalk'). */
  signs?: 'stop' | 'speed' | 'crosswalk';
  /** Optional parked traffic along road lanes (preserves Brute & escort lane clearance). */
  traffic?: KitTrafficOpts | boolean;
  /** Sidewalk kerb guardrails ('none' | 'left' | 'right' | 'both'). */
  guardrail?: 'none' | 'left' | 'right' | 'both';
  /** Plant sidewalk kerb trees along street/avenue margins. */
  trees?: boolean;
  /** Lay embedded tram/freight rail down the piece centerline (ch1/ch3). */
  rail?: boolean;
}

export interface KitCenterlineOpts {
  /** Lateral offset in tiles from centerline (+ = right of travel, - = left of travel; e.g. ch5a escort lane). */
  laneOffset?: number;
  /** Number of quarter-arc bevel subdivisions at sharp corners (0 = raw polyline, 4 = smooth 22.5° convoy turns). */
  arcSteps?: number;
  /** Corner arc radius in tiles when `arcSteps > 0` (default 3). */
  arcRadius?: number;
}

export interface KitPieceSpec {
  kind: KitPieceKind;
  /** Primary socket type (for straight / curve_90 / t_junction / cross_4way / cul_de_sac / hill_crest / underpass / bridge / viaduct_split / lot_entry). Defaults to 'street'. */
  socket?: RoadSocket;
  /** Optional length in tiles for `straight` (clamped 6..16, default 10). */
  len?: number;
  /** Optional concrete crossing/culvert apron across the middle of `straight`. */
  asphaltBreak?: boolean;
  /** Verge/sidewalk floor material override for `straight` ('sidewalk' | 'grass' | 'dirt' | 'concrete'). */
  verge?: KitVerge;
  /** Optional floor override for `bridge` span (`F.ASPHALT | F.CONCRETE | F.SIDEWALK`). */
  floor?: number;
  /** Add a bascule drawbridge door leaf (`b.door(..., 'bridge')`) in the middle of `bridge`. */
  drawbridge?: boolean;
  /** Add a shutter portal gate (`b.door(..., 'shutter')`) inside `underpass`. */
  shutter?: boolean;
  /** Gate type for `lot_entry` curb-cut throat ('none' | 'boom' | 'shutter', default 'boom'). */
  gate?: 'none' | 'boom' | 'shutter';
  /** Which cardinal ports to open on roundabout / plaza / hub_roundabout / cul_de_sac. */
  ports?: Partial<Record<KitDir, RoadSocket>>;
  /** Turn/branch/frontage/lot handedness ('right' | 'left', default 'right'). */
  turn?: 'right' | 'left';
  /** Centerpiece prop for roundabout / plaza / cul_de_sac ('fountain' | 'statue' | 'park' | 'tree' | 'none'). */
  centerpiece?: 'fountain' | 'statue' | 'park' | 'tree' | 'none';
  /** Corner wall kind for `plaza` (e.g. `WALL.HEDGE` for town squares). */
  wallKind?: WallKind;
  /** Optional living-street dressing (lamps, signals, crosswalks, median, signs, traffic, guardrails, trees, rail). */
  dressing?: KitDressingOpts;
  /** Optional facade color for walls surrounding this piece. */
  facadeColor?: number;
  lv?: number;
}

export interface KitSample {
  x: number;
  z: number;
  lv: number;
  /** Unit tangent vector pointing forward along the piece's centerline. */
  tx: number;
  tz: number;
  /** Unit right-hand normal vector pointing to the right of travel. */
  nx: number;
  nz: number;
}

export const DIR_VEC: Record<KitDir, [number, number]> = {
  north: [0, -1],
  south: [0, 1],
  east: [1, 0],
  west: [-1, 0],
};

export const RIGHT_DIR: Record<KitDir, KitDir> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

export const LEFT_DIR: Record<KitDir, KitDir> = {
  north: 'west',
  west: 'south',
  south: 'east',
  east: 'north',
};

export const OPPOSITE_DIR: Record<KitDir, KitDir> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

const DIR_YAW: Record<KitDir, number> = {
  north: Math.PI,
  south: 0,
  east: Math.PI / 2,
  west: -Math.PI / 2,
};

const VERGE_FLOOR: Record<KitVerge, number> = {
  sidewalk: F.SIDEWALK,
  grass: F.GRASS,
  dirt: F.DIRT,
  concrete: F.CONCRETE,
};

// Cohesive warm civic palette (avoids jarring rainbow patchwork across adjacent pieces)
const KIT_PALETTE = [
  0xe6d6be, // warm limestone
  0xd8d2c7, // pale stucco
  0xdfcbb8, // sandstone
  0xcfd6db, // soft slate
  0xe2d0b6, // muted ochre
] as const;

export const MAX_CONSECUTIVE_STRAIGHTS = 3; // 3 x 10 tiles = 60 m max straight run
export const MAX_STRAIGHT_TILES = MAX_CONSECUTIVE_STRAIGHTS * 10; // 30 tiles = 60 m

/** Return the 45° bevel whose walkable cut-out faces `(openX, openZ)` (`-1 | 1` each). */
function bevelFacing(openX: -1 | 1, openZ: -1 | 1): BevelKind {
  if (openX < 0 && openZ < 0) return BEVEL.NW;
  if (openX > 0 && openZ < 0) return BEVEL.NE;
  if (openX < 0 && openZ > 0) return BEVEL.SW;
  return BEVEL.SE;
}

function clampTile(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function canPlaceKitProp(
  b: LevelBuilder,
  x: number,
  z: number,
  w: number,
  d: number,
  lv: number,
): boolean {
  if (x < 1 || z < 1 || x + w >= b.W - 1 || z + d >= b.H - 1) return false;
  const off = lv * b.W * b.H;
  for (let zz = z; zz < z + d; zz++) {
    for (let xx = x; xx < x + w; xx++) {
      const idx = off + zz * b.W + xx;
      const f = b.floor[idx];
      if (f === F.NONE || f === F.WATER) return false;
      if (b.propCell[idx]) return false;
    }
  }
  return true;
}

export class KitPiece {
  readonly id: string;
  readonly kind: KitPieceKind;
  readonly lv: number;
  readonly bounds: Rect;
  readonly ports = new Map<string, KitPort>();
  /** Number of consecutive straight pieces ending at this piece. */
  readonly straightChain: number;
  /** Cumulative consecutive straight tiles ending at this piece (capped at MAX_STRAIGHT_TILES). */
  readonly straightTiles: number;
  /** Primary socket width hint for symbolic `side: 'left' | 'right'` in `piece.prop()`. */
  readonly primarySocket: RoadSocket;
  /** Ordered centerline waypoints `[tileX, tileZ, lv]` from entry through exit for escort tracks & parametric placement. */
  readonly centerline: readonly [number, number, number][];
  private readonly b: LevelBuilder;

  constructor(
    b: LevelBuilder,
    id: string,
    kind: KitPieceKind,
    lv: number,
    bounds: Rect,
    straightChain: number,
    centerline: readonly [number, number, number][],
    straightTiles = straightChain * 10,
    primarySocket: RoadSocket = 'street',
  ) {
    this.b = b;
    this.id = id;
    this.kind = kind;
    this.lv = lv;
    this.bounds = bounds;
    this.straightChain = straightChain;
    this.straightTiles = straightTiles;
    this.primarySocket = primarySocket;
    this.centerline = centerline;
  }

  port(name: string): KitPort {
    const p = this.ports.get(name);
    if (!p) {
      const avail = [...this.ports.keys()].join(', ');
      throw new Error(
        `KitPiece '${this.id}' (${this.kind}) has no port '${name}' (available: ${avail})`,
      );
    }
    return p;
  }

  /**
   * Sample the piece's centerline at normalized parameter `t` in `[0, 1]`.
   * Returns tile coordinates, storey, unit tangent `(tx, tz)`, and unit right-normal `(nx, nz)`.
   */
  sample(t: number): KitSample {
    const pts = this.centerline;
    if (pts.length === 0) {
      const cx = (this.bounds.x0 + this.bounds.x1) / 2;
      const cz = (this.bounds.z0 + this.bounds.z1) / 2;
      return { x: cx, z: cz, lv: this.lv, tx: 1, tz: 0, nx: 0, nz: 1 };
    }
    if (pts.length === 1) {
      const [x, z, lv] = pts[0];
      return { x, z, lv, tx: 1, tz: 0, nx: 0, nz: 1 };
    }
    const clamped = Math.max(0, Math.min(1, t));
    const segLens: number[] = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      segLens.push(len);
      total += len;
    }
    let dist = clamped * total;
    for (let i = 0; i < segLens.length; i++) {
      const len = segLens[i];
      if (dist <= len || i === segLens.length - 1) {
        const u = len > 1e-6 ? Math.max(0, Math.min(1, dist / len)) : 0;
        const a = pts[i];
        const c = pts[i + 1];
        const dx = c[0] - a[0];
        const dz = c[1] - a[1];
        const inv = len > 1e-6 ? 1 / len : 1;
        const tx = dx * inv;
        const tz = dz * inv;
        const nx = -tz;
        const nz = tx;
        return {
          x: a[0] + dx * u,
          z: a[1] + dz * u,
          lv: u < 0.5 ? a[2] : c[2],
          tx,
          tz,
          nx,
          nz,
        };
      }
      dist -= len;
    }
    const last = pts[pts.length - 1];
    return { x: last[0], z: last[1], lv: last[2], tx: 1, tz: 0, nx: 0, nz: 1 };
  }

  /**
   * Place a prop parametrically along this piece's centerline:
   * - `t`: `[0, 1]` along the piece from entry to exit
   * - `side`: `'left' | 'right' | 'center'` (resolves to kerb/centerline) or signed lateral offset in tiles (`+` = right, `-` = left)
   * Returns `true` if placed, `false` if blocked/out-of-bounds.
   */
  prop(
    t: number,
    side: 'left' | 'right' | 'center' | number,
    type: PropType,
    w: number,
    d: number,
    opts?: Parameters<LevelBuilder['prop']>[5],
  ): boolean {
    const sp = SOCKET_SPEC[this.primarySocket];
    const kerbDist = sp.asphaltW / 2 + (sp.sidewalkW > 0 ? 1 : -0.5);
    const lat =
      typeof side === 'number'
        ? side
        : side === 'center'
          ? 0
          : side === 'right'
            ? kerbDist
            : -kerbDist;
    const s = this.sample(t);
    const tx = Math.round(s.x + s.nx * lat - (w - 1) / 2);
    const tz = Math.round(s.z + s.nz * lat - (d - 1) / 2);
    if (!canPlaceKitProp(this.b, tx, tz, w, d, s.lv)) return false;
    const saved = this.b.storey;
    try {
      this.b.level(s.lv);
      this.b.prop(type, tx, tz, w, d, opts);
      return true;
    } finally {
      this.b.level(saved);
    }
  }
}

/** Carve an exact socket-width straight strip from `(cx, cz)` along `dir` for `len` tiles. */
export function carveSocketStrip(
  b: LevelBuilder,
  cx: number,
  cz: number,
  dir: KitDir,
  len: number,
  socket: RoadSocket,
  lv: number,
  withMarkings = true,
  vergeFloor: number = F.SIDEWALK,
  carriageFloor: number = F.ASPHALT,
): Rect {
  const sp = SOCKET_SPEC[socket];
  const [fx, fz] = DIR_VEC[dir];
  const halfTotLo = Math.floor((sp.totalW - 1) / 2);
  const halfTotHi = sp.totalW - 1 - halfTotLo;
  const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
  const halfAsHi = sp.asphaltW - 1 - halfAsLo;

  const ex = cx + fx * (len - 1);
  const ez = cz + fz * (len - 1);
  const x0 = Math.min(cx, ex);
  const x1 = Math.max(cx, ex);
  const z0 = Math.min(cz, ez);
  const z1 = Math.max(cz, ez);

  const saved = b.storey;
  try {
    b.level(lv);
    if (dir === 'east' || dir === 'west') {
      if (sp.sidewalkW > 0) {
        b.carve(x0, cz - halfTotLo, x1, cz + halfTotHi, vergeFloor);
      }
      b.carve(x0, cz - halfAsLo, x1, cz + halfAsHi, carriageFloor);
      if (withMarkings && socket === 'avenue') {
        b.roadMarking({ kind: 'median', x0, z0: cz, x1, z1: cz, lv, axis: 'x' });
      }
      return { x0, z0: cz - halfTotLo, x1, z1: cz + halfTotHi, lv };
    } else {
      if (sp.sidewalkW > 0) {
        b.carve(cx - halfTotLo, z0, cx + halfTotHi, z1, vergeFloor);
      }
      b.carve(cx - halfAsLo, z0, cx + halfAsHi, z1, carriageFloor);
      if (withMarkings && socket === 'avenue') {
        b.roadMarking({ kind: 'median', x0: cx, z0, x1: cx, z1, lv, axis: 'z' });
      }
      return { x0: cx - halfTotLo, z0, x1: cx + halfTotHi, z1, lv };
    }
  } finally {
    b.level(saved);
  }
}

/** Paint a clean zebra crosswalk across `socket` asphalt at `(cx, cz)` facing `dir`. */
export function paintSocketCrosswalk(
  b: LevelBuilder,
  cx: number,
  cz: number,
  dir: KitDir,
  socket: RoadSocket,
  lv: number,
  withSignals = false,
): void {
  const sp = SOCKET_SPEC[socket];
  const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
  const halfAsHi = sp.asphaltW - 1 - halfAsLo;
  const saved = b.storey;
  try {
    b.level(lv);
    if (dir === 'east' || dir === 'west') {
      b.roadMarking({
        kind: 'crosswalk',
        x0: cx - 1,
        z0: cz - halfAsLo,
        x1: cx + 1,
        z1: cz + halfAsHi,
        lv,
        axis: 'x',
      });
      if (withSignals && sp.sidewalkW > 0) {
        const zNeg = cz - halfAsLo - 1;
        const zPos = cz + halfAsHi + 1;
        if (canPlaceKitProp(b, cx - 1, zNeg, 1, 1, lv)) {
          b.prop('beacon', cx - 1, zNeg, 1, 1, {
            rot: DIR_YAW.west,
            look: 'traffic_sign_kit',
            skin: 'traffic_light',
          });
        }
        if (canPlaceKitProp(b, cx + 1, zPos, 1, 1, lv)) {
          b.prop('beacon', cx + 1, zPos, 1, 1, {
            rot: DIR_YAW.east,
            look: 'traffic_sign_kit',
            skin: 'traffic_light',
          });
        }
      }
    } else {
      b.roadMarking({
        kind: 'crosswalk',
        x0: cx - halfAsLo,
        z0: cz - 1,
        x1: cx + halfAsHi,
        z1: cz + 1,
        lv,
        axis: 'z',
      });
      if (withSignals && sp.sidewalkW > 0) {
        const xNeg = cx - halfAsLo - 1;
        const xPos = cx + halfAsHi + 1;
        if (canPlaceKitProp(b, xNeg, cz - 1, 1, 1, lv)) {
          b.prop('beacon', xNeg, cz - 1, 1, 1, {
            rot: DIR_YAW.north,
            look: 'traffic_sign_kit',
            skin: 'traffic_light',
          });
        }
        if (canPlaceKitProp(b, xPos, cz + 1, 1, 1, lv)) {
          b.prop('beacon', xPos, cz + 1, 1, 1, {
            rot: DIR_YAW.south,
            look: 'traffic_sign_kit',
            skin: 'traffic_light',
          });
        }
      }
    }
  } finally {
    b.level(saved);
  }
}

/** Apply declarative living-street dressing (lamps, median, signs, guardrails, trees, rail, parked traffic) along a straight strip. */
function applyStripDressing(
  b: LevelBuilder,
  cx: number,
  cz: number,
  dir: KitDir,
  len: number,
  socket: RoadSocket,
  lv: number,
  dressing?: KitDressingOpts,
): void {
  if (!dressing) return;
  const sp = SOCKET_SPEC[socket];
  const [fx, fz] = DIR_VEC[dir];
  const [rx, rz] = DIR_VEC[RIGHT_DIR[dir]];
  const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
  const halfAsHi = sp.asphaltW - 1 - halfAsLo;
  const horiz = dir === 'east' || dir === 'west';
  const saved = b.storey;
  try {
    b.level(lv);

    const kerbOffset = (side: 'left' | 'right'): number => {
      const sign = side === 'right' ? 1 : -1;
      const crossPos = horiz ? rz * sign : rx * sign;
      return crossPos > 0 ? halfAsHi + 1 : -(halfAsLo + 1);
    };

    // 0. Center median (double-yellow on street, or Jersey barrier on avenue/street)
    if (dressing.median === 'double-yellow' && socket === 'street') {
      const ex = cx + fx * (len - 1);
      const ez = cz + fz * (len - 1);
      b.roadMarking({
        kind: 'median',
        x0: Math.min(cx, ex),
        z0: Math.min(cz, ez),
        x1: Math.max(cx, ex),
        z1: Math.max(cz, ez),
        lv,
        axis: horiz ? 'x' : 'z',
      });
    } else if (dressing.median === 'barrier' && socket !== 'alley' && len >= 6) {
      for (let i = 2; i <= len - 4; i += 4) {
        const bx = cx + fx * i;
        const bz = cz + fz * i;
        const w = horiz ? 2 : 1;
        const d = horiz ? 1 : 2;
        const px = horiz && fx < 0 ? bx - 1 : bx;
        const pz = !horiz && fz < 0 ? bz - 1 : bz;
        if (canPlaceKitProp(b, px, pz, w, d, lv)) b.prop('barrier', px, pz, w, d);
      }
    }

    // 1. Guardrails along sidewalk kerb
    const gr = dressing.guardrail ?? 'none';
    if (gr !== 'none' && sp.sidewalkW > 0 && len >= 6) {
      const sides: ('left' | 'right')[] = gr === 'both' ? ['left', 'right'] : [gr];
      for (const side of sides) {
        const off = kerbOffset(side);
        for (let i = 2; i <= len - 4; i += 4) {
          const bx = horiz ? cx + fx * i : cx + off;
          const bz = horiz ? cz + off : cz + fz * i;
          const w = horiz ? 2 : 1;
          const d = horiz ? 1 : 2;
          const px = horiz && fx < 0 ? bx - 1 : bx;
          const pz = !horiz && fz < 0 ? bz - 1 : bz;
          if (canPlaceKitProp(b, px, pz, w, d, lv)) b.prop('barrier', px, pz, w, d);
        }
      }
    }

    // 2. Kerb street lamps
    if (dressing.lamps && sp.sidewalkW > 0 && len >= 4) {
      const mid = Math.floor(len / 2);
      const offR = kerbOffset('right');
      const lx = horiz ? cx + fx * mid : cx + offR;
      const lz = horiz ? cz + offR : cz + fz * mid;
      if (canPlaceKitProp(b, lx, lz, 1, 1, lv)) b.lamp(lx + 0.5, lz + 0.5);
    }

    // 3. Roadside traffic sign
    if (dressing.signs && sp.sidewalkW > 0 && len >= 6) {
      const offR = kerbOffset('right');
      const sx = horiz ? cx + fx * 2 : cx + offR;
      const sz = horiz ? cz + offR : cz + fz * 2;
      if (canPlaceKitProp(b, sx, sz, 1, 1, lv)) {
        b.prop('beacon', sx, sz, 1, 1, {
          rot: DIR_YAW[OPPOSITE_DIR[dir]],
          look: 'traffic_sign_kit',
          skin: dressing.signs,
        });
      }
    }

    // 4. Kerb trees on outer sidewalk margin
    if (dressing.trees && sp.sidewalkW >= 2 && len >= 6) {
      const offL = kerbOffset('left');
      const outerL = offL + Math.sign(offL);
      for (let i = 3; i <= len - 4; i += 6) {
        const tx = horiz ? cx + fx * i : cx + outerL;
        const tz = horiz ? cz + outerL : cz + fz * i;
        if (canPlaceKitProp(b, tx, tz, 1, 1, lv)) b.prop('tree', tx, tz, 1, 1);
      }
    }

    // 5. Embedded tram/freight rail down the centerline (ch1/ch3)
    if (dressing.rail && len >= 4) {
      b.rail(cx, cz, cx + fx * (len - 1), cz + fz * (len - 1));
    }

    // 6. Optional parked traffic (strictly preserves >= 3-tile Brute lane & optional escort clearLane)
    if (dressing.traffic && socket !== 'alley' && len >= 8) {
      const opts: KitTrafficOpts = typeof dressing.traffic === 'object' ? dressing.traffic : {};
      const density = opts.density ?? 0.45;
      const seed = opts.seed ?? cx * 31 + cz * 17;
      const skins = opts.skins ?? ['default', 'taxi', 'police', 'sedan_blue'];
      const rightSign = horiz ? rz : rx;
      const rightLaneOff = rightSign > 0 ? halfAsHi - 1 : -(halfAsLo - 1);
      const leftLaneOff = -rightLaneOff;
      const laneOffsets: number[] = [];
      if (opts.clearLane !== 'left') laneOffsets.push(leftLaneOff);
      if (socket === 'avenue' && opts.clearLane !== 'right') laneOffsets.push(rightLaneOff);
      if (laneOffsets.length === 0 && opts.clearLane === 'left') laneOffsets.push(rightLaneOff);

      let skinIdx = 0;
      for (let i = 2; i <= len - 3; i += 4) {
        for (const loff of laneOffsets) {
          if (hash2(cx + i * 7 + seed, cz + loff * 13 + seed) > density) continue;
          const x = horiz ? cx + fx * i : cx + loff;
          const z = horiz ? cz + loff : cz + fz * i;
          const w = horiz ? 2 : 1;
          const d = horiz ? 1 : 2;
          const px = horiz && fx < 0 ? x - 1 : x;
          const pz = !horiz && fz < 0 ? z - 1 : z;
          if (!canPlaceKitProp(b, px, pz, w, d, lv)) continue;
          const skin = skins[skinIdx++ % skins.length];
          b.prop('car', px, pz, w, d, {
            rot: DIR_YAW[dir],
            look: 'car_kit',
            ...(skin !== 'default' ? { skin } : {}),
          });
          break;
        }
      }
    }

    // 7. Optional mid-piece crosswalk
    if (dressing.crosswalks && len >= 6) {
      const mid = Math.floor(len / 2);
      paintSocketCrosswalk(b, cx + fx * mid, cz + fz * mid, dir, socket, lv, !!dressing.signals);
    }
  } finally {
    b.level(saved);
  }
}

// ============================================================================
// Extensible Piece Registry
// ============================================================================

export interface KitBuildContext {
  readonly kit: RoadKit;
  readonly b: LevelBuilder;
  readonly lay: MapLayout;
  readonly id: string;
  readonly spec: KitPieceSpec;
  readonly inX: number;
  readonly inZ: number;
  readonly dir: KitDir;
  readonly lv: number;
  readonly straightChain: number;
  readonly straightTiles: number;
  readonly facadeColor: number;
  addPort: (
    piece: KitPiece,
    name: string,
    pDir: KitDir,
    socket: RoadSocket,
    x: number,
    z: number,
    portLv?: number,
  ) => void;
  styleBounds: (r: Rect) => void;
}

export interface KitPieceMeta {
  readonly kind: string;
  readonly category: KitPieceCategory;
  readonly label: string;
  readonly sockets: readonly RoadSocket[];
  readonly isStraight?: boolean;
  /** Straight tile contribution for consecutive straight-run cap (default 10 for isStraight pieces). */
  straightLength?: (spec: KitPieceSpec) => number;
  entrySocket: (spec: KitPieceSpec, travelDir: KitDir) => RoadSocket;
  build: (ctx: KitBuildContext) => KitPiece;
}

const REGISTRY = new Map<string, KitPieceMeta>();

/** Read-only view of all registered RoadKit pieces (built-in + chapter-registered custom pieces). */
export const KIT_PIECES: ReadonlyMap<string, KitPieceMeta> = REGISTRY;

/** Register a custom (or override a) modular RoadKit piece so it participates in socket checking & snapping. */
export function registerKitPiece(meta: KitPieceMeta): void {
  REGISTRY.set(meta.kind, meta);
}

// --- Built-in piece builders ---

registerKitPiece({
  kind: 'straight',
  category: 'core',
  label: 'Straight Segment (6..16t)',
  sockets: ['alley', 'street', 'avenue'],
  isStraight: true,
  straightLength: (spec) => clampTile(Math.round(spec.len ?? 10), 6, 16),
  entrySocket: (spec) => spec.socket ?? 'street',
  build(ctx) {
    const { b, id, spec, inX, inZ, dir, lv, straightChain, straightTiles, addPort, styleBounds } =
      ctx;
    const [fx, fz] = DIR_VEC[dir];
    const socket = spec.socket ?? 'street';
    const len = clampTile(Math.round(spec.len ?? 10), 6, 16);
    const vergeF = VERGE_FLOOR[spec.verge ?? 'sidewalk'];
    const bounds = carveSocketStrip(b, inX, inZ, dir, len, socket, lv, true, vergeF);
    if (spec.asphaltBreak && len >= 6) {
      const sp = SOCKET_SPEC[socket];
      const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
      const halfAsHi = sp.asphaltW - 1 - halfAsLo;
      const mid = Math.floor(len / 2);
      const mx = inX + fx * mid;
      const mz = inZ + fz * mid;
      const saved = b.storey;
      try {
        b.level(lv);
        if (dir === 'east' || dir === 'west') {
          b.carve(mx - 1, inZ - halfAsLo, mx, inZ + halfAsHi, F.CONCRETE);
        } else {
          b.carve(inX - halfAsLo, mz - 1, inX + halfAsHi, mz, F.CONCRETE);
        }
      } finally {
        b.level(saved);
      }
    }
    applyStripDressing(b, inX, inZ, dir, len, socket, lv, spec.dressing);
    styleBounds(bounds);
    const outX = inX + fx * (len - 1);
    const outZ = inZ + fz * (len - 1);
    const piece = new KitPiece(
      b,
      id,
      spec.kind,
      lv,
      bounds,
      straightChain,
      [
        [inX, inZ, lv],
        [outX, outZ, lv],
      ],
      straightTiles,
      socket,
    );
    addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
    addPort(piece, 'out', dir, socket, outX, outZ);
    return piece;
  },
});

registerKitPiece({
  kind: 'curve_90',
  category: 'core',
  label: '90° Sweeping Curve',
  sockets: ['alley', 'street', 'avenue'],
  entrySocket: (spec) => spec.socket ?? 'street',
  build(ctx) {
    const { b, lay, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const [fx, fz] = DIR_VEC[dir];
    const turn = spec.turn ?? 'right';
    const sideDir = turn === 'right' ? RIGHT_DIR[dir] : LEFT_DIR[dir];
    const [sx, sz] = DIR_VEC[sideDir];
    const socket = spec.socket ?? 'street';
    const sp = SOCKET_SPEC[socket];
    const R = socket === 'avenue' ? 20 : 16; // Guaranteed > asphaltHalfW + 8 so zero offset cusps!
    const outX = inX + fx * R + sx * R;
    const outZ = inZ + fz * R + sz * R;
    const offX = dir === 'north' || dir === 'south' ? 1 : 0;
    const offZ = dir === 'east' || dir === 'west' ? 1 : 0;
    const outOffX = sideDir === 'north' || sideDir === 'south' ? 1 : 0;
    const outOffZ = sideDir === 'east' || sideDir === 'west' ? 1 : 0;
    const p0x = inX + offX;
    const p0z = inZ + offZ;
    const p3x = outX + outOffX;
    const p3z = outZ + outOffZ;
    const cornerX = dir === 'east' || dir === 'west' ? p3x : p0x;
    const cornerZ = dir === 'east' || dir === 'west' ? p0z : p3z;
    const pts: [number, number][] = [
      [p0x, p0z],
      [p0x + (cornerX - p0x) * 0.42, p0z + (cornerZ - p0z) * 0.42],
      [
        p0x + (cornerX - p0x) * 0.78 + (p3x - cornerX) * 0.22,
        p0z + (cornerZ - p0z) * 0.78 + (p3z - cornerZ) * 0.22,
      ],
      [p3x - (p3x - cornerX) * 0.42, p3z - (p3z - cornerZ) * 0.42],
      [p3x, p3z],
    ];
    const h = lay.splineRoad({
      id,
      lv,
      preset: sp.preset,
      asphaltHalfW: sp.asphaltW / 2,
      sidewalkHalfW: sp.totalW / 2,
      median: socket === 'avenue' ? 'double-yellow' : (spec.dressing?.median ?? 'none'),
      trees: spec.dressing?.trees ?? false,
      guardrail: (spec.dressing?.guardrail ?? 'none') !== 'none',
      points: pts,
    });
    styleBounds(h.bounds);
    const centerline: [number, number, number][] = pts.map(([px, pz]) => [px, pz, lv]);
    const piece = new KitPiece(b, id, spec.kind, lv, h.bounds, 0, centerline, 0, socket);
    addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
    addPort(piece, 'out', sideDir, socket, outX, outZ);
    return piece;
  },
});

const buildJunction = (ctx: KitBuildContext): KitPiece => {
  const { b, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
  const [fx, fz] = DIR_VEC[dir];
  const socket: RoadSocket = spec.socket ?? 'street';
  const sp = SOCKET_SPEC[socket];
  const isCross = spec.kind === 'cross_4way';
  const halfSpan = socket === 'avenue' ? 10 : socket === 'alley' ? 4 : 7;
  const span = halfSpan * 2;
  const cx = inX + fx * halfSpan;
  const cz = inZ + fz * halfSpan;
  const mainLen = isCross ? span + 1 : halfSpan + Math.floor(sp.totalW / 2);
  const rMain = carveSocketStrip(b, inX, inZ, dir, mainLen, socket, lv, false);
  const rLeft = carveSocketStrip(b, cx, cz, LEFT_DIR[dir], halfSpan + 1, socket, lv, false);
  const rRight = carveSocketStrip(b, cx, cz, RIGHT_DIR[dir], halfSpan + 1, socket, lv, false);
  const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
  const halfAsHi = sp.asphaltW - 1 - halfAsLo;
  b.level(lv);
  b.carve(cx - halfAsLo, cz - halfAsLo, cx + halfAsHi, cz + halfAsHi, F.ASPHALT);
  const cw = (spec.dressing?.crosswalks ?? true) && socket !== 'alley';
  const sig = spec.dressing?.signals ?? (isCross && socket !== 'alley');
  if (cw) {
    const cwOff = Math.max(2, halfSpan - halfAsHi - 1);
    paintSocketCrosswalk(b, inX + fx * cwOff, inZ + fz * cwOff, dir, socket, lv, sig);
    paintSocketCrosswalk(
      b,
      cx + DIR_VEC[LEFT_DIR[dir]][0] * (halfAsHi + 2),
      cz + DIR_VEC[LEFT_DIR[dir]][1] * (halfAsHi + 2),
      LEFT_DIR[dir],
      socket,
      lv,
      false,
    );
    paintSocketCrosswalk(
      b,
      cx + DIR_VEC[RIGHT_DIR[dir]][0] * (halfAsHi + 2),
      cz + DIR_VEC[RIGHT_DIR[dir]][1] * (halfAsHi + 2),
      RIGHT_DIR[dir],
      socket,
      lv,
      false,
    );
    if (isCross) {
      paintSocketCrosswalk(
        b,
        inX + fx * (span - cwOff),
        inZ + fz * (span - cwOff),
        dir,
        socket,
        lv,
        sig,
      );
    }
  }
  const bounds: Rect = {
    x0: Math.min(rMain.x0, rLeft.x0, rRight.x0),
    z0: Math.min(rMain.z0, rLeft.z0, rRight.z0),
    x1: Math.max(rMain.x1, rLeft.x1, rRight.x1),
    z1: Math.max(rMain.z1, rLeft.z1, rRight.z1),
    lv,
  };
  styleBounds(bounds);
  const outX = inX + fx * span;
  const outZ = inZ + fz * span;
  const leftX = cx + DIR_VEC[LEFT_DIR[dir]][0] * halfSpan;
  const leftZ = cz + DIR_VEC[LEFT_DIR[dir]][1] * halfSpan;
  const rightX = cx + DIR_VEC[RIGHT_DIR[dir]][0] * halfSpan;
  const rightZ = cz + DIR_VEC[RIGHT_DIR[dir]][1] * halfSpan;
  const centerline: [number, number, number][] = isCross
    ? [
        [inX, inZ, lv],
        [cx, cz, lv],
        [outX, outZ, lv],
      ]
    : [
        [inX, inZ, lv],
        [cx, cz, lv],
        [rightX, rightZ, lv],
      ];
  const piece = new KitPiece(b, id, spec.kind, lv, bounds, 0, centerline, 0, socket);
  addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
  addPort(piece, 'left', LEFT_DIR[dir], socket, leftX, leftZ);
  addPort(piece, 'right', RIGHT_DIR[dir], socket, rightX, rightZ);
  if (isCross) addPort(piece, 'out', dir, socket, outX, outZ);
  return piece;
};

registerKitPiece({
  kind: 't_junction',
  category: 'core',
  label: 'T-Junction (Alley / Street / Avenue)',
  sockets: ['alley', 'street', 'avenue'],
  entrySocket: (spec) => spec.socket ?? 'street',
  build: buildJunction,
});

registerKitPiece({
  kind: 'cross_4way',
  category: 'core',
  label: '4-Way Cross Intersection (Alley / Street / Avenue)',
  sockets: ['alley', 'street', 'avenue'],
  entrySocket: (spec) => spec.socket ?? 'street',
  build: buildJunction,
});

const buildRoundabout = (ctx: KitBuildContext): KitPiece => {
  const { b, lay, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
  const [fx, fz] = DIR_VEC[dir];
  const turn = spec.turn ?? 'right';
  const sideDir = turn === 'right' ? RIGHT_DIR[dir] : LEFT_DIR[dir];
  const enterDir = OPPOSITE_DIR[dir];
  const defaultPorts: Partial<Record<KitDir, RoadSocket>> =
    spec.kind === 'hub_roundabout'
      ? { [enterDir]: 'avenue', [dir]: 'street', [sideDir]: 'street' }
      : { [enterDir]: 'street', [dir]: 'street' };
  const portMap = spec.ports ?? defaultPorts;
  const R = 9; // islandRadius(3) + ringWidth(4) + sidewalkWidth(2) = 9
  const armDist = R + 2; // Uniform outer port distance so 'in' ALWAYS lands at exact (inX, inZ)!
  const cx = inX + fx * armDist;
  const cz = inZ + fz * armDist;
  // Pass empty `arms: {}` so lay.roundabout doesn't paint mismatched 6t crosswalks on avenue arms;
  // RoadKit carves each arm to its exact typed socket width + full-width crosswalk below!
  const h = lay.roundabout({
    id,
    cx,
    cz,
    lv,
    islandRadius: 3,
    ringWidth: 4,
    sidewalkWidth: 2,
    centerpiece:
      spec.centerpiece === 'tree' || spec.centerpiece === 'park'
        ? 'park'
        : spec.centerpiece === 'none'
          ? 'none'
          : 'fountain',
    bevelCorners: true,
    arms: {},
  });
  // Carve exact socket-width arm strips from the ring edge (R - 2 = 7) out to armDist (R + 2 = 11)
  // with no stray median stub poking into the central island, plus exact full-width crosswalks!
  for (const d of ['north', 'south', 'east', 'west'] as KitDir[]) {
    const sk = portMap[d];
    if (!sk) continue;
    const [dx, dz] = DIR_VEC[d];
    carveSocketStrip(b, cx + dx * (R - 2), cz + dz * (R - 2), d, 5, sk, lv, false);
    if (sk !== 'alley') {
      paintSocketCrosswalk(b, cx + dx * (R + 1), cz + dz * (R + 1), d, sk, lv, false);
    }
  }
  const bounds: Rect = {
    x0: Math.min(h.bounds.x0, cx - armDist),
    z0: Math.min(h.bounds.z0, cz - armDist),
    x1: Math.max(h.bounds.x1, cx + armDist),
    z1: Math.max(h.bounds.z1, cz + armDist),
    lv,
  };
  styleBounds(bounds);
  const outDist = portMap[dir] ? armDist : 0;
  const centerline: [number, number, number][] = [
    [inX, inZ, lv],
    [cx + DIR_VEC[RIGHT_DIR[dir]][0] * 5, cz + DIR_VEC[RIGHT_DIR[dir]][1] * 5, lv],
    ...(outDist > 0
      ? ([[cx + fx * outDist, cz + fz * outDist, lv]] as [number, number, number][])
      : []),
  ];
  const piece = new KitPiece(
    b,
    id,
    spec.kind,
    lv,
    bounds,
    0,
    centerline,
    0,
    portMap[enterDir] ?? 'street',
  );
  for (const d of ['north', 'south', 'east', 'west'] as KitDir[]) {
    const sk = portMap[d];
    if (!sk) continue;
    const [dx, dz] = DIR_VEC[d];
    const pName = d === enterDir ? 'in' : d === dir ? 'out' : d;
    addPort(piece, pName, d, sk, cx + dx * armDist, cz + dz * armDist);
  }
  return piece;
};

registerKitPiece({
  kind: 'roundabout',
  category: 'core',
  label: 'Octagonal Roundabout',
  sockets: ['street', 'avenue'],
  entrySocket: (spec, travelDir) => spec.ports?.[OPPOSITE_DIR[travelDir]] ?? 'street',
  build: buildRoundabout,
});

registerKitPiece({
  kind: 'hub_roundabout',
  category: 'adapter',
  label: 'Mixed-Socket Hub Roundabout',
  sockets: ['avenue', 'street', 'alley'],
  entrySocket: (spec, travelDir) => spec.ports?.[OPPOSITE_DIR[travelDir]] ?? 'avenue',
  build: buildRoundabout,
});

registerKitPiece({
  kind: 'plaza',
  category: 'core',
  label: '45° Chamfered Town Plaza',
  sockets: ['street', 'avenue', 'alley'],
  entrySocket: (spec, travelDir) => spec.ports?.[OPPOSITE_DIR[travelDir]] ?? 'street',
  build(ctx) {
    const { b, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const [fx, fz] = DIR_VEC[dir];
    const enterDir = OPPOSITE_DIR[dir];
    const portMap = spec.ports ?? { [enterDir]: 'street', [dir]: 'street' };
    const half = 8;
    const cx = inX + fx * half;
    const cz = inZ + fz * half;
    const x0 = cx - half;
    const z0 = cz - half;
    const x1 = cx + half;
    const z1 = cz + half;
    const saved = b.storey;
    try {
      b.level(lv);
      b.carve(x0, z0, x1, z1, F.SIDEWALK);
      // Convex 45° chamfered corners (optionally WALL.HEDGE for town squares like ch6b)
      const wk = spec.wallKind ?? WALL.BUILDING;
      const wh = wk === WALL.HEDGE ? 1.8 : 8.4;
      const chamfer = (ux: number, uz: number, bk: BevelKind) => {
        b.walls(ux, uz, ux, uz, wk, wh);
        b.bevel(ux, uz, bk, lv);
      };
      chamfer(x0, z0, BEVEL.SE);
      chamfer(x1, z0, BEVEL.SW);
      chamfer(x0, z1, BEVEL.NE);
      chamfer(x1, z1, BEVEL.NW);

      // Concrete threshold aprons + crosswalks where each road port meets the plaza
      for (const d of ['north', 'south', 'east', 'west'] as KitDir[]) {
        const sk = portMap[d];
        if (!sk) continue;
        const [dx, dz] = DIR_VEC[d];
        const sp = SOCKET_SPEC[sk];
        const hLo = Math.floor((sp.asphaltW - 1) / 2);
        const hHi = sp.asphaltW - 1 - hLo;
        const px = cx + dx * (half - 1);
        const pz = cz + dz * (half - 1);
        if (d === 'east' || d === 'west') {
          b.carve(px - 1, cz - hLo, px + 1, cz + hHi, F.CONCRETE);
        } else {
          b.carve(cx - hLo, pz - 1, cx + hHi, pz + 1, F.CONCRETE);
        }
        if (sk !== 'alley') paintSocketCrosswalk(b, px, pz, d, sk, lv, false);
      }

      // Central civic island + centerpiece
      const cp = spec.centerpiece ?? 'fountain';
      if (cp === 'statue') {
        b.carve(cx - 2, cz - 2, cx + 2, cz + 2, F.CONCRETE);
        b.prop('pillar', cx - 1, cz - 1, 2, 2);
      } else if (cp === 'park') {
        b.carve(cx - 3, cz - 3, cx + 3, cz + 3, F.GRASS);
        b.prop('tree', cx - 2, cz - 2, 1, 1);
        b.prop('tree', cx + 2, cz + 2, 1, 1);
      } else if (cp === 'fountain') {
        b.carve(cx - 3, cz - 3, cx + 3, cz + 3, F.GRASS);
        b.prop('fountain', cx - 1, cz - 1, 2, 2);
      } else if (cp === 'tree') {
        b.carve(cx - 3, cz - 3, cx + 3, cz + 3, F.GRASS);
        b.prop('tree', cx, cz, 1, 1);
      }

      // Plaza benches & corner trees (leaves wide >= 4t perimeter promenade clear for Brutes)
      if (canPlaceKitProp(b, cx - 1, cz - 4, 2, 1, lv)) b.prop('bench', cx - 1, cz - 4, 2, 1);
      if (canPlaceKitProp(b, cx - 1, cz + 4, 2, 1, lv)) b.prop('bench', cx - 1, cz + 4, 2, 1);
      if (spec.dressing?.trees ?? true) {
        if (canPlaceKitProp(b, x0 + 2, z0 + 2, 1, 1, lv)) b.prop('tree', x0 + 2, z0 + 2, 1, 1);
        if (canPlaceKitProp(b, x1 - 2, z0 + 2, 1, 1, lv)) b.prop('tree', x1 - 2, z0 + 2, 1, 1);
        if (canPlaceKitProp(b, x0 + 2, z1 - 2, 1, 1, lv)) b.prop('tree', x0 + 2, z1 - 2, 1, 1);
        if (canPlaceKitProp(b, x1 - 2, z1 - 2, 1, 1, lv)) b.prop('tree', x1 - 2, z1 - 2, 1, 1);
      }
      if (spec.dressing?.lamps ?? true) {
        b.lamp(x0 + 3, z0 + 3);
        b.lamp(x1 - 3, z0 + 3);
        b.lamp(x0 + 3, z1 - 3);
        b.lamp(x1 - 3, z1 - 3);
      }
    } finally {
      b.level(saved);
    }

    const bounds: Rect = { x0, z0, x1, z1, lv };
    styleBounds(bounds);
    const centerline: [number, number, number][] = [
      [inX, inZ, lv],
      [cx + DIR_VEC[RIGHT_DIR[dir]][0] * 5, cz + DIR_VEC[RIGHT_DIR[dir]][1] * 5, lv],
      ...(portMap[dir]
        ? ([[cx + fx * half, cz + fz * half, lv]] as [number, number, number][])
        : []),
    ];
    const piece = new KitPiece(
      b,
      id,
      spec.kind,
      lv,
      bounds,
      0,
      centerline,
      0,
      portMap[enterDir] ?? 'street',
    );
    for (const d of ['north', 'south', 'east', 'west'] as KitDir[]) {
      const sk = portMap[d];
      if (!sk) continue;
      const [dx, dz] = DIR_VEC[d];
      const pName = d === enterDir ? 'in' : d === dir ? 'out' : d;
      addPort(piece, pName, d, sk, cx + dx * half, cz + dz * half);
    }
    return piece;
  },
});

registerKitPiece({
  kind: 'cul_de_sac',
  category: 'core',
  label: 'Suburban Cul-de-Sac Turning Bulb',
  sockets: ['street', 'alley'],
  entrySocket: (spec) => spec.socket ?? 'street',
  build(ctx) {
    const { b, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const [fx, fz] = DIR_VEC[dir];
    const enterDir = OPPOSITE_DIR[dir];
    const socket: RoadSocket = spec.socket === 'alley' ? 'alley' : 'street';
    const neckLen = 4;
    const R = socket === 'alley' ? 5 : 7;
    const cx = inX + fx * (neckLen + R - 2);
    const cz = inZ + fz * (neckLen + R - 2);
    const x0 = cx - R;
    const z0 = cz - R;
    const x1 = cx + R;
    const z1 = cz + R;

    b.level(lv);
    b.carve(x0, z0, x1, z1, F.SIDEWALK);
    b.carve(x0 + 2, z0 + 2, x1 - 2, z1 - 2, F.ASPHALT);

    // 2-step 45° octagonal corner chamfers (convex, zero concave notches)
    const chamferCorner = (ux: number, uz: number, stepX: 1 | -1, stepZ: 1 | -1) => {
      const bk = bevelFacing(stepX, stepZ);
      b.fill(ux, uz, ux, uz);
      b.fill(ux + stepX, uz, ux + stepX, uz);
      b.bevel(ux + stepX, uz, bk, lv);
      b.fill(ux, uz + stepZ, ux, uz + stepZ);
      b.bevel(ux, uz + stepZ, bk, lv);
    };
    chamferCorner(x0, z0, 1, 1);
    chamferCorner(x1, z0, -1, 1);
    chamferCorner(x0, z1, 1, -1);
    chamferCorner(x1, z1, -1, -1);

    // Re-carve entry neck so the entry socket seamlessly opens into the turning bulb
    const rNeck = carveSocketStrip(b, inX, inZ, dir, neckLen + 2, socket, lv, false);

    // Optional extra side exits (e.g. ch4 Maple Loop -> Birch Ct)
    let bx0 = Math.min(x0, rNeck.x0);
    let bz0 = Math.min(z0, rNeck.z0);
    let bx1 = Math.max(x1, rNeck.x1);
    let bz1 = Math.max(z1, rNeck.z1);
    const extraPorts: { name: string; d: KitDir; sk: RoadSocket; x: number; z: number }[] = [];
    if (spec.ports) {
      for (const d of ['north', 'south', 'east', 'west'] as KitDir[]) {
        const sk = spec.ports[d];
        if (!sk || d === enterDir) continue;
        const [dx, dz] = DIR_VEC[d];
        const rEx = carveSocketStrip(b, cx + dx * (R - 2), cz + dz * (R - 2), d, 4, sk, lv, false);
        bx0 = Math.min(bx0, rEx.x0);
        bz0 = Math.min(bz0, rEx.z0);
        bx1 = Math.max(bx1, rEx.x1);
        bz1 = Math.max(bz1, rEx.z1);
        extraPorts.push({
          name: d === dir ? 'out' : d,
          d,
          sk,
          x: cx + dx * (R + 1),
          z: cz + dz * (R + 1),
        });
      }
    }

    // Central planter island (leaves >= 3 tiles of turning asphalt all around)
    const cp = spec.centerpiece ?? 'tree';
    if (cp !== 'none' && R >= 7) {
      b.level(lv);
      b.carve(cx - 1, cz - 1, cx + 1, cz + 1, F.GRASS);
      if (cp === 'fountain') b.prop('fountain', cx - 1, cz - 1, 2, 2);
      else b.prop('tree', cx, cz, 1, 1);
    }

    if (spec.dressing?.lamps ?? true) {
      b.level(lv);
      b.lamp(x0 + 2, z0 + 2);
      b.lamp(x1 - 2, z0 + 2);
      b.lamp(x0 + 2, z1 - 2);
      b.lamp(x1 - 2, z1 - 2);
    }

    const bounds: Rect = { x0: bx0, z0: bz0, x1: bx1, z1: bz1, lv };
    styleBounds(bounds);
    const piece = new KitPiece(
      b,
      id,
      spec.kind,
      lv,
      bounds,
      0,
      [
        [inX, inZ, lv],
        [cx, cz, lv],
      ],
      0,
      socket,
    );
    addPort(piece, 'in', enterDir, socket, inX, inZ);
    for (const ep of extraPorts) addPort(piece, ep.name, ep.d, ep.sk, ep.x, ep.z);
    return piece;
  },
});

registerKitPiece({
  kind: 'hill_crest',
  category: 'vertical',
  label: 'Hill Crest Overpass (Street / Avenue)',
  sockets: ['street', 'avenue'],
  entrySocket: (spec) => (spec.socket === 'avenue' ? 'avenue' : 'street'),
  build(ctx) {
    const { b, lay, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const [fx, fz] = DIR_VEC[dir];
    const socket: RoadSocket = spec.socket === 'avenue' ? 'avenue' : 'street';
    const sp = SOCKET_SPEC[socket];
    const axis = dir === 'east' || dir === 'west' ? 'x' : 'z';
    const stepDir: 1 | -1 = (axis === 'x' ? fx : fz) > 0 ? 1 : -1;
    const approachLen = 3;
    const rampLen = 6;
    const deckLen = 6;
    const totalLen = approachLen * 2 + rampLen * 2 + deckLen; // 24 tiles
    const halfTotLo = Math.floor((sp.totalW - 1) / 2);
    const halfTotHi = sp.totalW - 1 - halfTotLo;
    const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
    const halfAsHi = sp.asphaltW - 1 - halfAsLo;

    // 1. Entry & exit socket approaches (full width including sidewalks!)
    const rIn = carveSocketStrip(b, inX, inZ, dir, approachLen, socket, lv, socket === 'avenue');
    const outStartX = inX + fx * (totalLen - approachLen);
    const outStartZ = inZ + fz * (totalLen - approachLen);
    const rOut = carveSocketStrip(
      b,
      outStartX,
      outStartZ,
      dir,
      approachLen,
      socket,
      lv,
      socket === 'avenue',
    );

    // 2. Build core ramp + elevated crest deck via roadRamp
    const h = lay.roadRamp({
      id,
      kind: 'crest',
      axis,
      from: axis === 'x' ? inX : inZ,
      at: axis === 'x' ? inZ : inX,
      lv,
      dir: stepDir,
      width: sp.asphaltW,
      approachLen,
      rampLen,
      deckLen,
      lamps: spec.dressing?.lamps ?? true,
    });

    // 3. Eliminate hollow flank void pits (Visual Critic #4):
    //    - Fill ramp retaining walls flush to 8.4m (2 storeys) so no sunken trench appears beside the ramps
    //    - Extend elevated lv+1 crest deck to full socket width with concrete sidewalks + solid lv0 embankment + guardrails!
    const saved = b.storey;
    try {
      const crossC = axis === 'x' ? inZ : inX;
      const crestStart = (axis === 'x' ? inX : inZ) + stepDir * (approachLen + rampLen);
      const crestEnd = (axis === 'x' ? inX : inZ) + stepDir * (approachLen + rampLen + deckLen - 1);
      const ca0 = Math.min(crestStart, crestEnd);
      const ca1 = Math.max(crestStart, crestEnd);

      // Solid 1-storey embankment under the full-width elevated crest deck on lv
      b.level(lv);
      if (axis === 'x') {
        b.walls(ca0, crossC - halfTotLo, ca1, crossC - halfAsLo - 1, WALL.BUILDING, STOREY);
        b.walls(ca0, crossC + halfAsHi + 1, ca1, crossC + halfTotHi, WALL.BUILDING, STOREY);
      } else {
        b.walls(crossC - halfTotLo, ca0, crossC - halfAsLo - 1, ca1, WALL.BUILDING, STOREY);
        b.walls(crossC + halfAsHi + 1, ca0, crossC + halfTotHi, ca1, WALL.BUILDING, STOREY);
      }

      // Flush 8.4m flank walls along both ramp flights (no hollow 1-tile trench beside ramps!)
      for (const rmp of h.ramps) {
        if (axis === 'x') {
          b.walls(rmp.x0, crossC - halfTotLo, rmp.x1, crossC - halfAsLo - 1, WALL.BUILDING, 8.4);
          b.walls(rmp.x0, crossC + halfAsHi + 1, rmp.x1, crossC + halfTotHi, WALL.BUILDING, 8.4);
        } else {
          b.walls(crossC - halfTotLo, rmp.z0, crossC - halfAsLo - 1, rmp.z1, WALL.BUILDING, 8.4);
          b.walls(crossC + halfAsHi + 1, rmp.z0, crossC + halfTotHi, rmp.z1, WALL.BUILDING, 8.4);
        }
      }

      // Full-width elevated concrete sidewalks + barrier guardrails on topLv crest deck
      b.level(lv + 1);
      if (axis === 'x') {
        b.carve(ca0, crossC - halfTotLo, ca1, crossC - halfAsLo - 1, F.CONCRETE);
        b.carve(ca0, crossC + halfAsHi + 1, ca1, crossC + halfTotHi, F.CONCRETE);
        for (let x = ca0; x <= ca1 - 1; x += 3) {
          if (canPlaceKitProp(b, x, crossC - halfTotLo, 2, 1, lv + 1)) {
            b.prop('barrier', x, crossC - halfTotLo, 2, 1);
          }
          if (canPlaceKitProp(b, x, crossC + halfTotHi, 2, 1, lv + 1)) {
            b.prop('barrier', x, crossC + halfTotHi, 2, 1);
          }
        }
      } else {
        b.carve(crossC - halfTotLo, ca0, crossC - halfAsLo - 1, ca1, F.CONCRETE);
        b.carve(crossC + halfAsHi + 1, ca0, crossC + halfTotHi, ca1, F.CONCRETE);
        for (let z = ca0; z <= ca1 - 1; z += 3) {
          if (canPlaceKitProp(b, crossC - halfTotLo, z, 1, 2, lv + 1)) {
            b.prop('barrier', crossC - halfTotLo, z, 1, 2);
          }
          if (canPlaceKitProp(b, crossC + halfTotHi, z, 1, 2, lv + 1)) {
            b.prop('barrier', crossC + halfTotHi, z, 1, 2);
          }
        }
      }

      if (socket === 'avenue') {
        b.roadMarking({
          kind: 'median',
          x0: axis === 'x' ? ca0 : crossC,
          z0: axis === 'x' ? crossC : ca0,
          x1: axis === 'x' ? ca1 : crossC,
          z1: axis === 'x' ? crossC : ca1,
          lv: lv + 1,
          axis,
        });
      }
    } finally {
      b.level(saved);
    }

    const bounds: Rect = {
      x0: Math.min(h.bounds.x0, rIn.x0, rOut.x0),
      z0: Math.min(h.bounds.z0, rIn.z0, rOut.z0),
      x1: Math.max(h.bounds.x1, rIn.x1, rOut.x1),
      z1: Math.max(h.bounds.z1, rIn.z1, rOut.z1),
      lv,
    };
    styleBounds(bounds);
    const outX = inX + fx * (totalLen - 1);
    const outZ = inZ + fz * (totalLen - 1);
    const piece = new KitPiece(
      b,
      id,
      spec.kind,
      lv,
      bounds,
      0,
      [
        [inX, inZ, lv],
        [inX + fx * (approachLen + rampLen), inZ + fz * (approachLen + rampLen), lv + 1],
        [
          inX + fx * (approachLen + rampLen + deckLen - 1),
          inZ + fz * (approachLen + rampLen + deckLen - 1),
          lv + 1,
        ],
        [outX, outZ, lv],
      ],
      0,
      socket,
    );
    addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
    addPort(piece, 'out', dir, socket, outX, outZ);
    return piece;
  },
});

registerKitPiece({
  kind: 'underpass',
  category: 'vertical',
  label: 'Underpass Portal (Overhead lv+1 Bridge Deck)',
  sockets: ['alley', 'street', 'avenue'],
  entrySocket: (spec) => spec.socket ?? 'street',
  build(ctx) {
    const { b, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const topLv = lv + 1;
    if (topLv >= b.levels) {
      throw new Error(`RoadKit underpass '${id}' on lv ${lv} requires b.levels >= ${topLv + 1}`);
    }
    const [fx, fz] = DIR_VEC[dir];
    const socket: RoadSocket = spec.socket ?? 'street';
    const sp = SOCKET_SPEC[socket];
    const len = 16;
    const bridgeDepth = 6;
    const bridgeStart = 5;
    const horiz = dir === 'east' || dir === 'west';

    const rRoad = carveSocketStrip(b, inX, inZ, dir, len, socket, lv, true);
    applyStripDressing(b, inX, inZ, dir, len, socket, lv, spec.dressing);

    const halfTotLo = Math.floor((sp.totalW - 1) / 2);
    const halfTotHi = sp.totalW - 1 - halfTotLo;
    const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
    const halfAsHi = sp.asphaltW - 1 - halfAsLo;
    const ba0 = Math.min(
      (horiz ? inX : inZ) + (horiz ? fx : fz) * bridgeStart,
      (horiz ? inX : inZ) + (horiz ? fx : fz) * (bridgeStart + bridgeDepth - 1),
    );
    const ba1 = Math.max(
      (horiz ? inX : inZ) + (horiz ? fx : fz) * bridgeStart,
      (horiz ? inX : inZ) + (horiz ? fx : fz) * (bridgeStart + bridgeDepth - 1),
    );
    const crossCenter = horiz ? inZ : inX;
    const bc0 = clampTile(crossCenter - halfTotLo - 3, 1, (horiz ? b.H : b.W) - 2);
    const bc1 = clampTile(crossCenter + halfTotHi + 3, 1, (horiz ? b.H : b.W) - 2);
    const bridgeRect: Rect = horiz
      ? { x0: ba0, z0: bc0, x1: ba1, z1: bc1, lv: topLv }
      : { x0: bc0, z0: ba0, x1: bc1, z1: ba1, lv: topLv };

    const saved = b.storey;
    try {
      if (spec.shutter) {
        b.level(lv);
        const midA = Math.floor((ba0 + ba1) / 2);
        if (horiz) {
          b.door(midA, crossCenter - halfAsLo, midA, crossCenter + halfAsHi, 'shutter');
        } else {
          b.door(crossCenter - halfAsLo, midA, crossCenter + halfAsHi, midA, 'shutter');
        }
      }

      b.level(topLv);
      b.carve(bridgeRect.x0, bridgeRect.z0, bridgeRect.x1, bridgeRect.z1, F.CONCRETE);
      if (horiz) {
        for (let z = bc0 + 1; z <= bc1 - 2; z += 4) {
          if (canPlaceKitProp(b, ba0, z, 1, 2, topLv)) b.prop('barrier', ba0, z, 1, 2);
          if (canPlaceKitProp(b, ba1, z, 1, 2, topLv)) b.prop('barrier', ba1, z, 1, 2);
        }
      } else {
        for (let x = bc0 + 1; x <= bc1 - 2; x += 4) {
          if (canPlaceKitProp(b, x, ba0, 2, 1, topLv)) b.prop('barrier', x, ba0, 2, 1);
          if (canPlaceKitProp(b, x, ba1, 2, 1, topLv)) b.prop('barrier', x, ba1, 2, 1);
        }
      }
      if (spec.dressing?.lamps ?? true) {
        const midA = Math.floor((ba0 + ba1) / 2);
        b.lamp(horiz ? midA + 0.5 : bc0 + 2.5, horiz ? bc0 + 2.5 : midA + 0.5);
        b.lamp(horiz ? midA + 0.5 : bc1 - 2.5, horiz ? bc1 - 2.5 : midA + 0.5);
        b.level(lv);
        b.lamp(
          horiz ? midA + 0.5 : crossCenter - halfTotLo + 0.5,
          horiz ? crossCenter - halfTotLo + 0.5 : midA + 0.5,
        );
        b.lamp(
          horiz ? midA + 0.5 : crossCenter + halfTotHi + 0.5,
          horiz ? crossCenter + halfTotHi + 0.5 : midA + 0.5,
        );
      }
    } finally {
      b.level(saved);
    }

    const bounds: Rect = {
      x0: Math.min(rRoad.x0, bridgeRect.x0),
      z0: Math.min(rRoad.z0, bridgeRect.z0),
      x1: Math.max(rRoad.x1, bridgeRect.x1),
      z1: Math.max(rRoad.z1, bridgeRect.z1),
      lv,
    };
    styleBounds(bounds);
    const outX = inX + fx * (len - 1);
    const outZ = inZ + fz * (len - 1);
    const piece = new KitPiece(
      b,
      id,
      spec.kind,
      lv,
      bounds,
      0,
      [
        [inX, inZ, lv],
        [outX, outZ, lv],
      ],
      0,
      socket,
    );
    addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ, lv);
    addPort(piece, 'out', dir, socket, outX, outZ, lv);
    const midA = Math.floor((ba0 + ba1) / 2);
    const leftDir = LEFT_DIR[dir];
    const rightDir = RIGHT_DIR[dir];
    const leftEdge = (horiz ? DIR_VEC[leftDir][1] : DIR_VEC[leftDir][0]) < 0 ? bc0 : bc1;
    const rightEdge = (horiz ? DIR_VEC[rightDir][1] : DIR_VEC[rightDir][0]) < 0 ? bc0 : bc1;
    addPort(
      piece,
      'bridge_left',
      leftDir,
      'alley',
      horiz ? midA : leftEdge,
      horiz ? leftEdge : midA,
      topLv,
    );
    addPort(
      piece,
      'bridge_right',
      rightDir,
      'alley',
      horiz ? midA : rightEdge,
      horiz ? rightEdge : midA,
      topLv,
    );
    return piece;
  },
});

registerKitPiece({
  kind: 'bridge',
  category: 'vertical',
  label: 'Canal / Viaduct / Footbridge Span',
  sockets: ['alley', 'street', 'avenue'],
  entrySocket: (spec) => spec.socket ?? 'street',
  build(ctx) {
    const { b, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const [fx, fz] = DIR_VEC[dir];
    const socket: RoadSocket = spec.socket ?? 'street';
    const sp = SOCKET_SPEC[socket];
    const len = 16;
    const abut = 3;
    const spanLen = len - abut * 2; // 10 tiles
    const horiz = dir === 'east' || dir === 'west';
    const halfTotLo = Math.floor((sp.totalW - 1) / 2);
    const halfTotHi = sp.totalW - 1 - halfTotLo;
    const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
    const halfAsHi = sp.asphaltW - 1 - halfAsLo;
    const carriageF = spec.floor ?? F.ASPHALT;

    const rRoad = carveSocketStrip(b, inX, inZ, dir, len, socket, lv, true, F.SIDEWALK, carriageF);
    const sA = (horiz ? inX : inZ) + (horiz ? fx : fz) * abut;
    const sB = (horiz ? inX : inZ) + (horiz ? fx : fz) * (abut + spanLen - 1);
    const sa0 = Math.min(sA, sB);
    const sa1 = Math.max(sA, sB);
    const crossC = horiz ? inZ : inX;
    const canalPad = 6;

    const saved = b.storey;
    try {
      b.level(lv);
      if (horiz) {
        if (sp.sidewalkW > 0) {
          b.carve(sa0, crossC - halfTotLo, sa1, crossC - halfAsLo - 1, F.CONCRETE);
          b.carve(sa0, crossC + halfAsHi + 1, sa1, crossC + halfTotHi, F.CONCRETE);
        }
        b.carve(sa0, crossC - halfAsLo, sa0 + 1, crossC + halfAsHi, F.CONCRETE);
        b.carve(sa1 - 1, crossC - halfAsLo, sa1, crossC + halfAsHi, F.CONCRETE);
        if (lv === 0) {
          const wNeg0 = clampTile(crossC - halfTotLo - canalPad, 1, b.H - 2);
          const wNeg1 = crossC - halfTotLo - 1;
          const wPos0 = crossC + halfTotHi + 1;
          const wPos1 = clampTile(crossC + halfTotHi + canalPad, 1, b.H - 2);
          if (wNeg0 <= wNeg1) b.carve(sa0, wNeg0, sa1, wNeg1, F.WATER);
          if (wPos0 <= wPos1) b.carve(sa0, wPos0, sa1, wPos1, F.WATER);
        }
        if (sp.sidewalkW > 0) {
          for (let x = sa0; x <= sa1 - 1; x += 2) {
            if (canPlaceKitProp(b, x, crossC - halfTotLo, 2, 1, lv)) {
              b.prop('barrier', x, crossC - halfTotLo, 2, 1);
            }
            if (canPlaceKitProp(b, x, crossC + halfTotHi, 2, 1, lv)) {
              b.prop('barrier', x, crossC + halfTotHi, 2, 1);
            }
          }
        }
        if (spec.drawbridge) {
          const midA = Math.floor((sa0 + sa1) / 2);
          b.door(midA - 1, crossC - halfAsLo, midA + 1, crossC + halfAsHi, 'bridge');
        }
        if (spec.dressing?.rail) b.rail(inX, inZ, inX + fx * (len - 1), inZ + fz * (len - 1));
        if (spec.dressing?.lamps ?? true) {
          b.lamp(sa0 + 0.5, crossC - halfAsLo - 0.5);
          b.lamp(sa1 + 0.5, crossC - halfAsLo - 0.5);
          b.lamp(sa0 + 0.5, crossC + halfAsHi + 1.5);
          b.lamp(sa1 + 0.5, crossC + halfAsHi + 1.5);
        }
      } else {
        if (sp.sidewalkW > 0) {
          b.carve(crossC - halfTotLo, sa0, crossC - halfAsLo - 1, sa1, F.CONCRETE);
          b.carve(crossC + halfAsHi + 1, sa0, crossC + halfTotHi, sa1, F.CONCRETE);
        }
        b.carve(crossC - halfAsLo, sa0, crossC + halfAsHi, sa0 + 1, F.CONCRETE);
        b.carve(crossC - halfAsLo, sa1 - 1, crossC + halfAsHi, sa1, F.CONCRETE);
        if (lv === 0) {
          const wNeg0 = clampTile(crossC - halfTotLo - canalPad, 1, b.W - 2);
          const wNeg1 = crossC - halfTotLo - 1;
          const wPos0 = crossC + halfTotHi + 1;
          const wPos1 = clampTile(crossC + halfTotHi + canalPad, 1, b.W - 2);
          if (wNeg0 <= wNeg1) b.carve(wNeg0, sa0, wNeg1, sa1, F.WATER);
          if (wPos0 <= wPos1) b.carve(wPos0, sa0, wPos1, sa1, F.WATER);
        }
        if (sp.sidewalkW > 0) {
          for (let z = sa0; z <= sa1 - 1; z += 2) {
            if (canPlaceKitProp(b, crossC - halfTotLo, z, 1, 2, lv)) {
              b.prop('barrier', crossC - halfTotLo, z, 1, 2);
            }
            if (canPlaceKitProp(b, crossC + halfTotHi, z, 1, 2, lv)) {
              b.prop('barrier', crossC + halfTotHi, z, 1, 2);
            }
          }
        }
        if (spec.drawbridge) {
          const midA = Math.floor((sa0 + sa1) / 2);
          b.door(crossC - halfAsLo, midA - 1, crossC + halfAsHi, midA + 1, 'bridge');
        }
        if (spec.dressing?.rail) b.rail(inX, inZ, inX + fx * (len - 1), inZ + fz * (len - 1));
        if (spec.dressing?.lamps ?? true) {
          b.lamp(crossC - halfAsLo - 0.5, sa0 + 0.5);
          b.lamp(crossC - halfAsLo - 0.5, sa1 + 0.5);
          b.lamp(crossC + halfAsHi + 1.5, sa0 + 0.5);
          b.lamp(crossC + halfAsHi + 1.5, sa1 + 0.5);
        }
      }
    } finally {
      b.level(saved);
    }

    // Style walls around the full canal bays too (eliminates rainbow patchwork walls around water!)
    const styleRect: Rect = horiz
      ? {
          x0: rRoad.x0,
          z0: Math.max(0, rRoad.z0 - canalPad),
          x1: rRoad.x1,
          z1: Math.min(b.H - 1, rRoad.z1 + canalPad),
          lv,
        }
      : {
          x0: Math.max(0, rRoad.x0 - canalPad),
          z0: rRoad.z0,
          x1: Math.min(b.W - 1, rRoad.x1 + canalPad),
          z1: rRoad.z1,
          lv,
        };
    styleBounds(styleRect);
    const outX = inX + fx * (len - 1);
    const outZ = inZ + fz * (len - 1);
    const piece = new KitPiece(
      b,
      id,
      spec.kind,
      lv,
      rRoad,
      0,
      [
        [inX, inZ, lv],
        [outX, outZ, lv],
      ],
      0,
      socket,
    );
    addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
    addPort(piece, 'out', dir, socket, outX, outZ);
    return piece;
  },
});

registerKitPiece({
  kind: 'viaduct_split',
  category: 'vertical',
  label: 'Viaduct Split (lv+1 Deck + lv0 Frontage)',
  sockets: ['street', 'avenue'],
  entrySocket: (spec) => (spec.socket === 'avenue' ? 'avenue' : 'street'),
  build(ctx) {
    const { b, lay, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const topLv = lv + 1;
    if (topLv >= b.levels) {
      throw new Error(
        `RoadKit viaduct_split '${id}' on lv ${lv} requires b.levels >= ${topLv + 1}`,
      );
    }
    const [fx, fz] = DIR_VEC[dir];
    const turn = spec.turn ?? 'right';
    const sideDir = turn === 'right' ? RIGHT_DIR[dir] : LEFT_DIR[dir];
    const [sx, sz] = DIR_VEC[sideDir];
    const socket: RoadSocket = spec.socket === 'avenue' ? 'avenue' : 'street';
    const sp = SOCKET_SPEC[socket];
    const axis = dir === 'east' || dir === 'west' ? 'x' : 'z';
    const stepDir: 1 | -1 = (axis === 'x' ? fx : fz) > 0 ? 1 : -1;
    const approachLen = 4;
    const rampLen = 6;
    const deckLen = 8;
    const totalLen = approachLen + rampLen + deckLen; // 18 tiles

    const rIn = carveSocketStrip(b, inX, inZ, dir, approachLen, socket, lv, socket === 'avenue');
    const h = lay.roadRamp({
      id,
      kind: 'split',
      axis,
      from: axis === 'x' ? inX : inZ,
      at: axis === 'x' ? inZ : inX,
      lv,
      dir: stepDir,
      width: sp.asphaltW,
      approachLen,
      rampLen,
      deckLen,
      frontage: false,
      lamps: spec.dressing?.lamps ?? true,
    });

    const deckStartX = inX + fx * (approachLen + rampLen);
    const deckStartZ = inZ + fz * (approachLen + rampLen);
    const rUpper = carveSocketStrip(
      b,
      deckStartX,
      deckStartZ,
      dir,
      deckLen,
      socket,
      topLv,
      socket === 'avenue',
    );

    const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
    const halfAsHi = sp.asphaltW - 1 - halfAsLo;
    const sideSign = axis === 'x' ? sz : sx;
    const frontageCenterOffset = sideSign > 0 ? halfAsHi + 3 : -(halfAsLo + 4);
    const fStartX = inX + (axis === 'x' ? fx * 2 : frontageCenterOffset);
    const fStartZ = inZ + (axis === 'x' ? frontageCenterOffset : fz * 2);
    const rFrontage = carveSocketStrip(b, fStartX, fStartZ, dir, totalLen - 2, 'alley', lv, false);

    const saved = b.storey;
    try {
      b.level(lv);
      const cA = (axis === 'x' ? inX : inZ) + stepDir * 1;
      const cB = (axis === 'x' ? inX : inZ) + stepDir * (approachLen - 1);
      const ca0 = Math.min(cA, cB);
      const ca1 = Math.max(cA, cB);
      const crossC = axis === 'x' ? inZ : inX;
      const cc0 = Math.min(crossC, crossC + frontageCenterOffset);
      const cc1 = Math.max(crossC, crossC + frontageCenterOffset);
      if (axis === 'x') b.carve(ca0, cc0, ca1, cc1, F.ASPHALT);
      else b.carve(cc0, ca0, cc1, ca1, F.ASPHALT);
    } finally {
      b.level(saved);
    }

    const bounds: Rect = {
      x0: Math.min(h.bounds.x0, rIn.x0, rUpper.x0, rFrontage.x0),
      z0: Math.min(h.bounds.z0, rIn.z0, rUpper.z0, rFrontage.z0),
      x1: Math.max(h.bounds.x1, rIn.x1, rUpper.x1, rFrontage.x1),
      z1: Math.max(h.bounds.z1, rIn.z1, rUpper.z1, rFrontage.z1),
      lv,
    };
    styleBounds(bounds);

    const outX = inX + fx * (totalLen - 1);
    const outZ = inZ + fz * (totalLen - 1);
    const fOutX = fStartX + fx * (totalLen - 3);
    const fOutZ = fStartZ + fz * (totalLen - 3);

    const piece = new KitPiece(
      b,
      id,
      spec.kind,
      lv,
      bounds,
      0,
      [
        [inX, inZ, lv],
        [deckStartX, deckStartZ, topLv],
        [outX, outZ, topLv],
      ],
      0,
      socket,
    );
    addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ, lv);
    addPort(piece, 'out', dir, socket, outX, outZ, topLv);
    addPort(piece, 'frontage', dir, 'alley', fOutX, fOutZ, lv);
    return piece;
  },
});

registerKitPiece({
  kind: 'taper_ave_st',
  category: 'adapter',
  label: 'Avenue (16t) -> Street (10t) 45° Funnel Taper',
  sockets: ['avenue', 'street'],
  entrySocket: () => 'avenue',
  build(ctx) {
    const { b, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const [fx, fz] = DIR_VEC[dir];
    const horiz = dir === 'east' || dir === 'west';
    const rA = carveSocketStrip(b, inX, inZ, dir, 4, 'avenue', lv, true);
    const rB = carveSocketStrip(b, inX + fx * 7, inZ + fz * 7, dir, 5, 'street', lv, false);

    const saved = b.storey;
    try {
      b.level(lv);
      const crossC = horiz ? inZ : inX;
      for (let s = 1; s <= 3; s++) {
        const ax = (horiz ? inX : inZ) + (horiz ? fx : fz) * (3 + s);
        const totLo = 7 - s;
        const totHi = 8 - s;
        const asLo = 5 - s;
        const asHi = 6 - s;
        if (horiz) {
          b.carve(ax, crossC - totLo, ax, crossC + totHi, F.SIDEWALK);
          // Smooth concrete transition apron through the 45° funnel (no jagged stair-step asphalt teeth!)
          b.carve(ax, crossC - asLo, ax, crossC + asHi, F.CONCRETE);
          const bkNeg = bevelFacing(-fx as -1 | 1, 1);
          const bkPos = bevelFacing(-fx as -1 | 1, -1);
          b.fill(ax, crossC - totLo - 1, ax, crossC - totLo - 1);
          b.bevel(ax, crossC - totLo - 1, bkNeg, lv);
          b.fill(ax, crossC + totHi + 1, ax, crossC + totHi + 1);
          b.bevel(ax, crossC + totHi + 1, bkPos, lv);
        } else {
          b.carve(crossC - totLo, ax, crossC + totHi, ax, F.SIDEWALK);
          b.carve(crossC - asLo, ax, crossC + asHi, ax, F.CONCRETE);
          const bkNeg = bevelFacing(1, -fz as -1 | 1);
          const bkPos = bevelFacing(-1, -fz as -1 | 1);
          b.fill(crossC - totLo - 1, ax, crossC - totLo - 1, ax);
          b.bevel(crossC - totLo - 1, ax, bkNeg, lv);
          b.fill(crossC + totHi + 1, ax, crossC + totHi + 1, ax);
          b.bevel(crossC + totHi + 1, ax, bkPos, lv);
        }
      }
      const cxN = inX + fx * 8;
      const czN = inZ + fz * 8;
      if (horiz) b.carve(cxN - 1, crossC - 2, cxN + 1, crossC + 3, F.CONCRETE);
      else b.carve(crossC - 2, czN - 1, crossC + 3, czN + 1, F.CONCRETE);
      paintSocketCrosswalk(b, cxN, czN, dir, 'street', lv, spec.dressing?.signals ?? false);
      if (spec.dressing?.lamps ?? true) {
        const lx = inX + fx * 3;
        const lz = inZ + fz * 3;
        if (horiz) {
          b.lamp(lx + 0.5, crossC - 6.5);
          b.lamp(lx + 0.5, crossC + 7.5);
        } else {
          b.lamp(crossC - 6.5, lz + 0.5);
          b.lamp(crossC + 7.5, lz + 0.5);
        }
      }
    } finally {
      b.level(saved);
    }

    const bounds: Rect = {
      x0: Math.min(rA.x0, rB.x0),
      z0: Math.min(rA.z0, rB.z0),
      x1: Math.max(rA.x1, rB.x1),
      z1: Math.max(rA.z1, rB.z1),
      lv,
    };
    styleBounds(bounds);
    const outX = inX + fx * 11;
    const outZ = inZ + fz * 11;
    const piece = new KitPiece(
      b,
      id,
      spec.kind,
      lv,
      bounds,
      0,
      [
        [inX, inZ, lv],
        [outX, outZ, lv],
      ],
      0,
      'avenue',
    );
    addPort(piece, 'in', OPPOSITE_DIR[dir], 'avenue', inX, inZ);
    addPort(piece, 'out', dir, 'street', outX, outZ);
    return piece;
  },
});

registerKitPiece({
  kind: 't_ave_st',
  category: 'adapter',
  label: 'Avenue (16t) + Street (10t) T-Adapter',
  sockets: ['avenue', 'street'],
  entrySocket: () => 'avenue',
  build(ctx) {
    const { b, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const [fx, fz] = DIR_VEC[dir];
    const turn = spec.turn ?? 'right';
    const sideDir = turn === 'right' ? RIGHT_DIR[dir] : LEFT_DIR[dir];
    const [sx, sz] = DIR_VEC[sideDir];
    const len = 12;
    const cx = inX + fx * 6;
    const cz = inZ + fz * 6;
    const rBranch = carveSocketStrip(b, cx, cz, sideDir, 13, 'street', lv, false);
    const rMain = carveSocketStrip(b, inX, inZ, dir, len, 'avenue', lv, true);
    const bAs = SOCKET_SPEC.street.asphaltW;
    const bLo = Math.floor((bAs - 1) / 2);
    const bHi = bAs - 1 - bLo;
    b.level(lv);
    if (sideDir === 'south' || sideDir === 'north') {
      b.carve(cx - bLo, Math.min(cz, cz + sz * 9), cx + bHi, Math.max(cz, cz + sz * 9), F.ASPHALT);
    } else {
      b.carve(Math.min(cx, cx + sx * 9), cz - bLo, Math.max(cx, cx + sx * 9), cz + bHi, F.ASPHALT);
    }
    paintSocketCrosswalk(
      b,
      cx + sx * 9,
      cz + sz * 9,
      sideDir,
      'street',
      lv,
      spec.dressing?.signals ?? false,
    );
    if (spec.dressing?.lamps ?? true) {
      b.level(lv);
      b.lamp(cx - fx * 3 + 0.5, cz - fz * 3 + (fx !== 0 ? -6.5 : 0.5));
      b.lamp(cx + fx * 3 + 0.5, cz + fz * 3 + (fx !== 0 ? 7.5 : 0.5));
    }
    const bounds: Rect = {
      x0: Math.min(rMain.x0, rBranch.x0),
      z0: Math.min(rMain.z0, rBranch.z0),
      x1: Math.max(rMain.x1, rBranch.x1),
      z1: Math.max(rMain.z1, rBranch.z1),
      lv,
    };
    styleBounds(bounds);
    const outX = inX + fx * (len - 1);
    const outZ = inZ + fz * (len - 1);
    const piece = new KitPiece(
      b,
      id,
      spec.kind,
      lv,
      bounds,
      0,
      [
        [inX, inZ, lv],
        [outX, outZ, lv],
      ],
      0,
      'avenue',
    );
    addPort(piece, 'in', OPPOSITE_DIR[dir], 'avenue', inX, inZ);
    addPort(piece, 'out', dir, 'avenue', outX, outZ);
    addPort(piece, 'branch', sideDir, 'street', cx + sx * 12, cz + sz * 12);
    return piece;
  },
});

registerKitPiece({
  kind: 't_st_alley',
  category: 'adapter',
  label: 'Street (10t) + Alley (4t) Curb-Cut Adapter',
  sockets: ['street', 'alley'],
  entrySocket: () => 'street',
  build(ctx) {
    const { b, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const [fx, fz] = DIR_VEC[dir];
    const turn = spec.turn ?? 'right';
    const sideDir = turn === 'right' ? RIGHT_DIR[dir] : LEFT_DIR[dir];
    const [sx, sz] = DIR_VEC[sideDir];
    const len = 12;
    const cx = inX + fx * 6;
    const cz = inZ + fz * 6;
    const rBranch = carveSocketStrip(b, cx, cz, sideDir, 10, 'alley', lv, false);
    const rMain = carveSocketStrip(b, inX, inZ, dir, len, 'street', lv, false);
    b.level(lv);
    if (sideDir === 'south' || sideDir === 'north') {
      b.carve(cx - 1, Math.min(cz, cz + sz * 6), cx + 2, Math.max(cz, cz + sz * 6), F.ASPHALT);
    } else {
      b.carve(Math.min(cx, cx + sx * 6), cz - 1, Math.max(cx, cx + sx * 6), cz + 2, F.ASPHALT);
    }
    const bounds: Rect = {
      x0: Math.min(rMain.x0, rBranch.x0),
      z0: Math.min(rMain.z0, rBranch.z0),
      x1: Math.max(rMain.x1, rBranch.x1),
      z1: Math.max(rMain.z1, rBranch.z1),
      lv,
    };
    styleBounds(bounds);
    const outX = inX + fx * (len - 1);
    const outZ = inZ + fz * (len - 1);
    const piece = new KitPiece(
      b,
      id,
      spec.kind,
      lv,
      bounds,
      0,
      [
        [inX, inZ, lv],
        [outX, outZ, lv],
      ],
      0,
      'street',
    );
    addPort(piece, 'in', OPPOSITE_DIR[dir], 'street', inX, inZ);
    addPort(piece, 'out', dir, 'street', outX, outZ);
    addPort(piece, 'branch', sideDir, 'alley', cx + sx * 9, cz + sz * 9);
    return piece;
  },
});

registerKitPiece({
  kind: 'lot_entry',
  category: 'adapter',
  label: 'Curb-Cut Parking / Forecourt Lot Entry',
  sockets: ['avenue', 'street'],
  entrySocket: (spec) => (spec.socket === 'avenue' ? 'avenue' : 'street'),
  build(ctx) {
    const { b, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const [fx, fz] = DIR_VEC[dir];
    const turn = spec.turn ?? 'right';
    const sideDir = turn === 'right' ? RIGHT_DIR[dir] : LEFT_DIR[dir];
    const [sx, sz] = DIR_VEC[sideDir];
    const socket: RoadSocket = spec.socket === 'avenue' ? 'avenue' : 'street';
    const sp = SOCKET_SPEC[socket];
    const len = 14;
    const cx = inX + fx * 7;
    const cz = inZ + fz * 7;
    const halfTot = Math.ceil(sp.totalW / 2);
    const lotDepth = 10;

    // 1. Main road straight-through
    const rMain = carveSocketStrip(b, inX, inZ, dir, len, socket, lv, socket === 'avenue');
    // 2. Curb-cut concrete apron + paved forecourt lot on `sideDir`
    const throatStart = halfTot - 2;
    const lotDist = halfTot + lotDepth;
    const saved = b.storey;
    let rLot: Rect;
    try {
      b.level(lv);
      if (sideDir === 'south' || sideDir === 'north') {
        const zA = Math.min(cz + sz * throatStart, cz + sz * lotDist);
        const zB = Math.max(cz + sz * throatStart, cz + sz * lotDist);
        // 6-tile-wide curb cut through sidewalk
        b.carve(
          cx - 2,
          Math.min(cz, cz + sz * (halfTot + 1)),
          cx + 3,
          Math.max(cz, cz + sz * (halfTot + 1)),
          F.CONCRETE,
        );
        // 12x10 concrete forecourt lot
        const zLotA = Math.min(cz + sz * (halfTot + 1), cz + sz * lotDist);
        const zLotB = Math.max(cz + sz * (halfTot + 1), cz + sz * lotDist);
        b.carve(cx - 5, zLotA, cx + 6, zLotB, F.CONCRETE);
        rLot = { x0: cx - 5, z0: zA, x1: cx + 6, z1: zB, lv };
        const gate = spec.gate ?? 'boom';
        if (gate !== 'none') {
          const gz = cz + sz * (halfTot + 1);
          b.door(cx - 2, gz, cx + 3, gz, gate);
        }
        if (spec.dressing?.lamps ?? true) {
          b.lamp(cx - 4 + 0.5, cz + sz * (halfTot + 5) + 0.5);
          b.lamp(cx + 5 + 0.5, cz + sz * (halfTot + 5) + 0.5);
        }
      } else {
        const xA = Math.min(cx + sx * throatStart, cx + sx * lotDist);
        const xB = Math.max(cx + sx * throatStart, cx + sx * lotDist);
        b.carve(
          Math.min(cx, cx + sx * (halfTot + 1)),
          cz - 2,
          Math.max(cx, cx + sx * (halfTot + 1)),
          cz + 3,
          F.CONCRETE,
        );
        const xLotA = Math.min(cx + sx * (halfTot + 1), cx + sx * lotDist);
        const xLotB = Math.max(cx + sx * (halfTot + 1), cx + sx * lotDist);
        b.carve(xLotA, cz - 5, xLotB, cz + 6, F.CONCRETE);
        rLot = { x0: xA, z0: cz - 5, x1: xB, z1: cz + 6, lv };
        const gate = spec.gate ?? 'boom';
        if (gate !== 'none') {
          const gx = cx + sx * (halfTot + 1);
          b.door(gx, cz - 2, gx, cz + 3, gate);
        }
        if (spec.dressing?.lamps ?? true) {
          b.lamp(cx + sx * (halfTot + 5) + 0.5, cz - 4 + 0.5);
          b.lamp(cx + sx * (halfTot + 5) + 0.5, cz + 5 + 0.5);
        }
      }
    } finally {
      b.level(saved);
    }

    const bounds: Rect = {
      x0: Math.min(rMain.x0, rLot.x0),
      z0: Math.min(rMain.z0, rLot.z0),
      x1: Math.max(rMain.x1, rLot.x1),
      z1: Math.max(rMain.z1, rLot.z1),
      lv,
    };
    styleBounds(bounds);
    const outX = inX + fx * (len - 1);
    const outZ = inZ + fz * (len - 1);
    const piece = new KitPiece(
      b,
      id,
      spec.kind,
      lv,
      bounds,
      0,
      [
        [inX, inZ, lv],
        [outX, outZ, lv],
      ],
      0,
      socket,
    );
    addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
    addPort(piece, 'out', dir, socket, outX, outZ);
    addPort(piece, 'lot', sideDir, 'street', cx + sx * lotDist, cz + sz * lotDist);
    return piece;
  },
});

// ============================================================================
// Centerline Polyline Helpers (Escort Lane Offset + Quarter-Arc Corner Bevels)
// ============================================================================

function offsetPolyline2D(pts: [number, number][], offset: number): [number, number][] {
  if (Math.abs(offset) < 1e-6 || pts.length < 2) return pts;
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    let nx = 0;
    let nz = 0;
    if (i > 0) {
      const dx = pts[i][0] - pts[i - 1][0];
      const dz = pts[i][1] - pts[i - 1][1];
      const len = Math.hypot(dx, dz) || 1;
      nx += -dz / len;
      nz += dx / len;
    }
    if (i < pts.length - 1) {
      const dx = pts[i + 1][0] - pts[i][0];
      const dz = pts[i + 1][1] - pts[i][1];
      const len = Math.hypot(dx, dz) || 1;
      nx += -dz / len;
      nz += dx / len;
    }
    const nLen = Math.hypot(nx, nz) || 1;
    out.push([pts[i][0] + (nx / nLen) * offset, pts[i][1] + (nz / nLen) * offset]);
  }
  return out;
}

function roundCorners2D(
  pts: [number, number][],
  arcSteps: number,
  radius: number,
): [number, number][] {
  if (arcSteps <= 0 || pts.length < 3) return pts;
  const out: [number, number][] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    const ax = prev[0] - curr[0];
    const az = prev[1] - curr[1];
    const bx = next[0] - curr[0];
    const bz = next[1] - curr[1];
    const la = Math.hypot(ax, az);
    const lb = Math.hypot(bx, bz);
    if (la < 0.5 || lb < 0.5) {
      out.push(curr);
      continue;
    }
    const cos = (ax * bx + az * bz) / (la * lb);
    // Nearly collinear (> 150°): keep vertex directly
    if (cos < -0.866) {
      out.push(curr);
      continue;
    }
    const d = Math.min(radius, la * 0.4, lb * 0.4);
    const pStart: [number, number] = [curr[0] + (ax / la) * d, curr[1] + (az / la) * d];
    const pEnd: [number, number] = [curr[0] + (bx / lb) * d, curr[1] + (bz / lb) * d];
    for (let s = 0; s <= arcSteps; s++) {
      const u = s / arcSteps;
      const omt = 1 - u;
      // Quadratic Bezier corner fillet smoothly approximating a quarter-arc
      const x = omt * omt * pStart[0] + 2 * omt * u * curr[0] + u * u * pEnd[0];
      const z = omt * omt * pStart[1] + 2 * omt * u * curr[1] + u * u * pEnd[1];
      out.push([x, z]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// ============================================================================
// RoadKit Orchestrator
// ============================================================================

/**
 * Finite Modular Road Kit: snaps pre-verified pieces together with strict build-time socket checking.
 */
export class RoadKit {
  readonly b: LevelBuilder;
  readonly lay: MapLayout;
  readonly pieces = new Map<string, KitPiece>();
  private colorSeq = 0;

  constructor(b: LevelBuilder, lay?: MapLayout) {
    this.b = b;
    this.lay = lay ?? new MapLayout(b);
  }

  /** Place the root piece at an explicit entry port position `(x, z)` facing `dir`. */
  place(id: string, spec: KitPieceSpec, opts: { x: number; z: number; dir: KitDir }): KitPiece {
    const meta = this.getMeta(spec.kind);
    const initTiles = meta.isStraight ? (meta.straightLength?.(spec) ?? 10) : 0;
    return this.materialize(id, spec, opts.x, opts.z, opts.dir, meta.isStraight ? 1 : 0, initTiles);
  }

  /**
   * Snap a new piece onto `fromPort`. Enforces `fromPort.socket === expectedEntrySocket`
   * and rejects `> MAX_CONSECUTIVE_STRAIGHTS` / `> MAX_STRAIGHT_TILES` consecutive straight runs.
   */
  snap(fromPort: KitPort, id: string, spec: KitPieceSpec): KitPiece {
    const meta = this.getMeta(spec.kind);
    const entrySocket = meta.entrySocket(spec, fromPort.dir);
    assertSocketMatch(
      { socket: fromPort.socket, label: `${fromPort.piece.id}.${fromPort.name}` },
      { socket: entrySocket, label: `${id}.in` },
    );

    const addTiles = meta.isStraight ? (meta.straightLength?.(spec) ?? 10) : 0;
    const nextChain = meta.isStraight ? fromPort.piece.straightChain + 1 : 0;
    const nextTiles = meta.isStraight ? fromPort.piece.straightTiles + addTiles : 0;
    if (nextChain > MAX_CONSECUTIVE_STRAIGHTS || nextTiles > MAX_STRAIGHT_TILES) {
      throw new Error(
        `RoadKit straight-run limit exceeded at '${id}': ${nextChain} consecutive 'straight' pieces / ${nextTiles * 2} m (> ${MAX_CONSECUTIVE_STRAIGHTS} pieces / ${MAX_STRAIGHT_TILES * 2} m max). Insert 'curve_90', 'roundabout', 'plaza', or 'hill_crest'.`,
      );
    }

    const [fx, fz] = DIR_VEC[fromPort.dir];
    return this.materialize(
      id,
      spec,
      fromPort.x + fx,
      fromPort.z + fz,
      fromPort.dir,
      nextChain,
      nextTiles,
      fromPort.lv,
    );
  }

  /**
   * Extract a deduplicated tile-space `[x, z]` centerline track across an ordered list of piece IDs
   * (ready to pass directly into `b.vehicle(...)` for `ch5a`/`ch5b` escort tracks).
   * Supports `laneOffset` (tiles right/left of centerline) and `arcSteps` (smooth corner bevels for convoys).
   */
  centerlineOf(pieceIds: readonly string[], opts?: KitCenterlineOpts): [number, number][] {
    let pts = this.centerline3DOf(pieceIds).map(([x, z]): [number, number] => [x, z]);
    if (opts?.laneOffset) pts = offsetPolyline2D(pts, opts.laneOffset);
    if (opts?.arcSteps && opts.arcSteps > 0) {
      pts = roundCorners2D(pts, opts.arcSteps, opts.arcRadius ?? 3);
    }
    return pts;
  }

  /** Extract a deduplicated `[tileX, tileZ, lv]` 3D centerline track across an ordered list of piece IDs. */
  centerline3DOf(pieceIds: readonly string[]): [number, number, number][] {
    const out: [number, number, number][] = [];
    for (const pid of pieceIds) {
      const p = this.pieces.get(pid);
      if (!p) throw new Error(`RoadKit.centerlineOf: unknown piece '${pid}'`);
      for (const pt of p.centerline) {
        const prev = out[out.length - 1];
        if (!prev || Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) > 0.05 || pt[2] !== prev[2]) {
          out.push([pt[0], pt[1], pt[2]]);
        }
      }
    }
    return out;
  }

  private getMeta(kind: string): KitPieceMeta {
    const meta = REGISTRY.get(kind);
    if (!meta) {
      const avail = [...REGISTRY.keys()].join(', ');
      throw new Error(`Unknown RoadKit piece kind '${kind}' (registered: ${avail})`);
    }
    return meta;
  }

  private materialize(
    id: string,
    spec: KitPieceSpec,
    inX: number,
    inZ: number,
    dir: KitDir,
    straightChain: number,
    straightTiles: number,
    lvOverride?: number,
  ): KitPiece {
    if (this.pieces.has(id)) throw new Error(`Duplicate RoadKit piece '${id}'`);
    const meta = this.getMeta(spec.kind);
    const b = this.b;
    const lv = lvOverride ?? spec.lv ?? b.storey;
    const col = spec.facadeColor ?? KIT_PALETTE[this.colorSeq++ % KIT_PALETTE.length];

    const addPort = (
      piece: KitPiece,
      name: string,
      pDir: KitDir,
      socket: RoadSocket,
      x: number,
      z: number,
      portLv?: number,
    ) => {
      piece.ports.set(name, { piece, name, dir: pDir, socket, x, z, lv: portLv ?? lv });
    };

    // Pad by exactly ±1 tile so only this piece's directly bordering walls are styled (no 2t color-stripe bleed!)
    const styleBounds = (r: Rect) => {
      b.facadeStyle(
        Math.max(0, r.x0 - 1),
        Math.max(0, r.z0 - 1),
        Math.min(b.W - 1, r.x1 + 1),
        Math.min(b.H - 1, r.z1 + 1),
        { color: col, storeys: 2 },
      );
    };

    const piece = meta.build({
      kit: this,
      b,
      lay: this.lay,
      id,
      spec,
      inX,
      inZ,
      dir,
      lv,
      straightChain,
      straightTiles,
      facadeColor: col,
      addPort,
      styleBounds,
    });

    this.pieces.set(id, piece);
    return piece;
  }
}

void STOREY;

/**
 * Navigable 3D showcase (`/tools/level.html?kit=demo`) snapping ALL 11 core/vertical RoadKit pieces
 * and ALL 5 A->B adapters together with strict build-time socket type-checking & living-street dressing.
 */
export function buildRoadKitDemoChapter(theme?: Theme): ChapterDef {
  const b = new LevelBuilder(185, 145, 2);
  b.walls(0, 0, 184, 144, WALL.BUILDING, 8.4);
  const kit = new RoadKit(b);

  // 1. North Avenue spine: T-Ave->St -> Taper (45° chamfered 16t->10t) -> Curve 90 -> Bridge -> Dressed Straight -> Plaza
  const tAveSt = kit.place(
    't_ave_st',
    { kind: 't_ave_st', turn: 'right', dressing: { signals: true, lamps: true } },
    { x: 54, z: 24, dir: 'east' },
  );
  // Clean 2-tile west sidewalk end-cap at the root avenue start (Visual Critic #6)
  b.carve(52, 17, 53, 32, F.SIDEWALK);

  const taper = kit.snap(tAveSt.port('out'), 'taper_ave_st', {
    kind: 'taper_ave_st',
    dressing: { lamps: true, signals: true },
  });
  const curve = kit.snap(taper.port('out'), 'curve_90', {
    kind: 'curve_90',
    socket: 'street',
    turn: 'right',
  });
  const bridge = kit.snap(curve.port('out'), 'canal_bridge', {
    kind: 'bridge',
    socket: 'street',
    dressing: { lamps: true },
  });
  const stEast = kit.snap(bridge.port('out'), 'st_east', {
    kind: 'straight',
    socket: 'street',
    len: 10,
    dressing: {
      lamps: true,
      trees: true,
      median: 'double-yellow',
      traffic: { density: 0.5, seed: 42 },
    },
  });
  const plaza = kit.snap(stEast.port('out'), 'plaza_east', {
    kind: 'plaza',
    ports: { north: 'street', west: 'street', east: 'street' },
  });

  // 2. East off Plaza (90° turn) -> short 6t approach -> Cul-de-Sac turning bulb
  const culApproach = kit.snap(plaza.port('east'), 'cul_approach', {
    kind: 'straight',
    socket: 'street',
    len: 6,
    dressing: { lamps: true },
  });
  const cul = kit.snap(culApproach.port('out'), 'cul_de_sac', {
    kind: 'cul_de_sac',
    socket: 'street',
    centerpiece: 'tree',
  });

  // 3. West from Plaza -> Underpass (lv+1 overhead bridge) -> Hill Crest -> Street-to-Alley -> Cross 4-Way -> Viaduct Split
  const underpass = kit.snap(plaza.port('west'), 'underpass', {
    kind: 'underpass',
    socket: 'street',
    dressing: { lamps: true },
  });
  const crest = kit.snap(underpass.port('out'), 'hill_crest', {
    kind: 'hill_crest',
    socket: 'street',
  });
  const tStAlley = kit.snap(crest.port('out'), 't_st_alley', {
    kind: 't_st_alley',
    turn: 'left',
  });
  const alley = kit.snap(tStAlley.port('branch'), 'alley_south', {
    kind: 'straight',
    socket: 'alley',
  });
  const cross = kit.snap(tStAlley.port('out'), 'cross_4way', {
    kind: 'cross_4way',
    dressing: { signals: true, crosswalks: true },
  });
  const viaduct = kit.snap(cross.port('left'), 'viaduct_split', {
    kind: 'viaduct_split',
    socket: 'street',
    turn: 'right',
  });

  // 4. South street branch off t_ave_st -> Straight -> Hub Roundabout (north street + west avenue, clear of hill_crest!)
  //    West avenue arm -> Lot Entry adapter (curb-cut forecourt with boom gate!)
  const branchSt1 = kit.snap(tAveSt.port('branch'), 'branch_st_1', {
    kind: 'straight',
    socket: 'street',
    len: 10,
    dressing: { lamps: true },
  });
  const hub = kit.snap(branchSt1.port('out'), 'hub_roundabout', {
    kind: 'hub_roundabout',
    ports: { north: 'street', west: 'avenue' },
  });
  const lotEntry = kit.snap(hub.port('west'), 'lot_entry', {
    kind: 'lot_entry',
    socket: 'avenue',
    turn: 'right',
    gate: 'boom',
    dressing: { lamps: true },
  });

  const midOf = (r: Rect): [number, number] => [
    Math.round((r.x0 + r.x1) / 2),
    Math.round((r.z0 + r.z1) / 2),
  ];

  b.label('T AVE->ST', ...midOf(tAveSt.bounds));
  b.label('TAPER 16->10', ...midOf(taper.bounds));
  b.label('CURVE 90', ...midOf(curve.bounds));
  b.label('CANAL BRIDGE', ...midOf(bridge.bounds));
  b.label('PLAZA', ...midOf(plaza.bounds));
  // Place CUL-DE-SAC label on the entry neck asphalt, clear of the central grass island (Visual Critic #5)
  b.label('CUL-DE-SAC', cul.port('in').x, cul.port('in').z + 3);
  b.label('UNDERPASS', ...midOf(underpass.bounds));
  b.label('HILL CREST', ...midOf(crest.bounds));
  b.label('ST->ALLEY', ...midOf(tStAlley.bounds));
  b.label('CROSS 4-WAY', ...midOf(cross.bounds));
  b.label('VIADUCT SPLIT', ...midOf(viaduct.bounds));
  // Place hub label on south ring asphalt, clear of the central fountain (Visual Critic #2)
  b.label('HUB ROUNDABOUT', Math.round((hub.bounds.x0 + hub.bounds.x1) / 2), hub.bounds.z1 - 3);
  b.label('LOT ENTRY', ...midOf(lotEntry.bounds));

  b.start([[56, 24]]);
  b.reach(taper.bounds, { objective: 'Adapter: 45° Chamfered Avenue (16t) -> Street (10t) Taper' });
  b.reach(curve.bounds, { objective: 'Modular 90° Curve (Exact Socket Alignment)' });
  b.reach(bridge.bounds, { objective: 'Canal Bridge Span with Parapets & Lamps' });
  b.reach(plaza.bounds, { objective: '45° Chamfered Modular Plaza' });
  b.reach(cul.bounds, { objective: 'Suburban Cul-de-Sac Turning Bulb' });
  b.reach(underpass.bounds, { objective: 'Underpass Portal with Overhead lv+1 Bridge Deck' });
  b.reach(crest.bounds, { objective: 'Modular Hill Crest Overpass (Flush Flanks & Guardrails)' });
  b.reach(alley.bounds, { objective: 'Adapter: Street (10t) -> Alley (4t)' });
  b.reach(cross.bounds, { objective: 'Signalized 4-Way Cross Intersection' });
  b.reach(viaduct.bounds, { objective: 'Viaduct Split (lv1 Deck + lv0 Frontage Lane)' });
  b.reach(hub.bounds, { objective: 'Adapter: Mixed-Socket Hub Roundabout (Ave + St)' });
  b.reach(lotEntry.bounds, { objective: 'Adapter: Curb-Cut Parking Lot Entry with Boom Gate' });

  return b.done({
    id: 'kit_demo',
    title: 'Modular Road Kit Showcase',
    subtitle: '3 Typed Sockets (4/10/16t) · 11 Core/Vertical Pieces · 5 A->B Adapters',
    intro: 'Extensible modular road kit snapped together with build-time socket type checking',
    theme,
  });
}
