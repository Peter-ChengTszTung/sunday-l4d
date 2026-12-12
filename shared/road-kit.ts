// Finite Modular Road Kit with Typed Sockets & Extensible Registry (dependency-free, shared/ module).
// Eliminates infinite road-seam edge cases by locking every road connection to 3 canonical sockets:
//   - 'alley'  (4 tiles:  4 asphalt)
//   - 'street' (10 tiles: 2 sidewalk + 6 asphalt + 2 sidewalk)
//   - 'avenue' (16 tiles: 2 sidewalk + 12 asphalt + 2 sidewalk)
//
// Built-in Core & Vertical Pieces (11):
//   straight, curve_90, t_junction, cross_4way, roundabout, plaza,
//   cul_de_sac, hill_crest, underpass, bridge, viaduct_split
// Built-in A->B Adapters (4):
//   taper_ave_st, t_ave_st, t_st_alley, hub_roundabout
//
// Extensible via `registerKitPiece(meta)` so chapters can register custom pieces with full socket checking.
// Build-time socket checking ensures Type A never connects directly to Type B without an explicit adapter,
// and straight-run chaining enforces <= 3 consecutive straight pieces (<= 60 m).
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
} from './level';
import { MapLayout } from './layout';
import type { RoadPreset } from './roads';

export type RoadSocket = 'alley' | 'street' | 'avenue';
export type KitDir = 'north' | 'south' | 'east' | 'west';
export type KitPieceCategory = 'core' | 'vertical' | 'adapter' | 'custom';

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
  // 4 finite A->B adapters
  | 'taper_ave_st'
  | 't_ave_st'
  | 't_st_alley'
  | 'hub_roundabout';

export type KitPieceKind = BuiltInKitPieceKind | (string & {});

export interface KitTrafficOpts {
  /** 0..1 fraction of candidate slots filled with parked cars (default 0.35). */
  density?: number;
  /** Deterministic seed (default derived from piece coords). */
  seed?: number;
  /** Optional car blueprint skins to cycle across. */
  skins?: string[];
}

export interface KitDressingOpts {
  /** Place kerb street lamps along sidewalks (default true on most pieces). */
  lamps?: boolean;
  /** Place traffic light poles at crosswalks/intersections. */
  signals?: boolean;
  /** Paint zebra crosswalks at junctions/approaches. */
  crosswalks?: boolean;
  /** Optional parked traffic along road lanes (preserves Brute clearance). */
  traffic?: KitTrafficOpts | boolean;
  /** Sidewalk kerb guardrails ('none' | 'left' | 'right' | 'both'). */
  guardrail?: 'none' | 'left' | 'right' | 'both';
  /** Plant sidewalk kerb trees along street/avenue margins. */
  trees?: boolean;
}

export interface KitPieceSpec {
  kind: KitPieceKind;
  /** Primary socket type (for straight / curve_90 / cul_de_sac / hill_crest / underpass / bridge / viaduct_split). Defaults to 'street'. */
  socket?: RoadSocket;
  /** Which cardinal ports to open on roundabout / plaza / hub_roundabout. */
  ports?: Partial<Record<KitDir, RoadSocket>>;
  /** Turn/branch/frontage handedness ('right' | 'left', default 'right'). */
  turn?: 'right' | 'left';
  /** Centerpiece prop for roundabout / plaza / cul_de_sac ('fountain' | 'tree' | 'none'). */
  centerpiece?: 'fountain' | 'tree' | 'none';
  /** Optional living-street dressing (lamps, signals, crosswalks, parked traffic, guardrails, trees). */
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

const KIT_PALETTE = [
  0xe8d5b7, // warm cream
  0xc9d6df, // slate blue
  0xe5c3b5, // terracotta
  0xd5dfc8, // sage
  0xd9c2a8, // sandstone
  0xd8cce2, // soft lavender
  0xe6d2a2, // ochre
] as const;

export const MAX_CONSECUTIVE_STRAIGHTS = 3; // 3 x 10 tiles = 60 m max straight run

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
  /** Number of consecutive straight pieces ending at this piece (for build-time straight-run cap). */
  readonly straightChain: number;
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
  ) {
    this.b = b;
    this.id = id;
    this.kind = kind;
    this.lv = lv;
    this.bounds = bounds;
    this.straightChain = straightChain;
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
        // Right-hand normal in XZ plane (east=[1,0] -> right=south=[0,1]; south=[0,1] -> right=west=[-1,0])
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
   * - `side`: signed lateral offset in tiles (`+` = right of travel, `-` = left of travel)
   * Returns `true` if placed, `false` if blocked/out-of-bounds.
   */
  prop(
    t: number,
    side: number,
    type: PropType,
    w: number,
    d: number,
    opts?: Parameters<LevelBuilder['prop']>[5],
  ): boolean {
    const s = this.sample(t);
    const tx = Math.round(s.x + s.nx * side - (w - 1) / 2);
    const tz = Math.round(s.z + s.nz * side - (d - 1) / 2);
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
        b.carve(x0, cz - halfTotLo, x1, cz + halfTotHi, F.SIDEWALK);
      }
      b.carve(x0, cz - halfAsLo, x1, cz + halfAsHi, F.ASPHALT);
      if (withMarkings && socket === 'avenue') {
        b.roadMarking({ kind: 'median', x0, z0: cz, x1, z1: cz, lv, axis: 'x' });
      }
      return { x0, z0: cz - halfTotLo, x1, z1: cz + halfTotHi, lv };
    } else {
      if (sp.sidewalkW > 0) {
        b.carve(cx - halfTotLo, z0, cx + halfTotHi, z1, F.SIDEWALK);
      }
      b.carve(cx - halfAsLo, z0, cx + halfAsHi, z1, F.ASPHALT);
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

/** Apply declarative living-street dressing (lamps, guardrails, trees, parked traffic) along a straight strip. */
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

    // Kerb coordinates on left (-right) and right (+right) sidewalks
    const kerbOffset = (side: 'left' | 'right'): number => {
      const sign = side === 'right' ? 1 : -1;
      const crossPos = horiz ? rz * sign : rx * sign;
      return crossPos > 0 ? halfAsHi + 1 : -(halfAsLo + 1);
    };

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

    // 2. Kerb street lamps (alternating or midpoint)
    if (dressing.lamps && sp.sidewalkW > 0 && len >= 4) {
      const mid = Math.floor(len / 2);
      const offR = kerbOffset('right');
      const lx = horiz ? cx + fx * mid : cx + offR;
      const lz = horiz ? cz + offR : cz + fz * mid;
      if (canPlaceKitProp(b, lx, lz, 1, 1, lv)) b.lamp(lx + 0.5, lz + 0.5);
    }

    // 3. Kerb trees on outer sidewalk margin
    if (dressing.trees && sp.sidewalkW >= 2 && len >= 6) {
      const offL = kerbOffset('left');
      const outerL = offL + Math.sign(offL);
      for (let i = 3; i <= len - 4; i += 6) {
        const tx = horiz ? cx + fx * i : cx + outerL;
        const tz = horiz ? cz + outerL : cz + fz * i;
        if (canPlaceKitProp(b, tx, tz, 1, 1, lv)) b.prop('tree', tx, tz, 1, 1);
      }
    }

    // 4. Optional parked traffic (strictly preserves >= 3-tile Brute lane clearance)
    if (dressing.traffic && socket !== 'alley' && len >= 8) {
      const opts: KitTrafficOpts = typeof dressing.traffic === 'object' ? dressing.traffic : {};
      const density = opts.density ?? 0.45;
      const seed = opts.seed ?? cx * 31 + cz * 17;
      const skins = opts.skins ?? ['default', 'taxi', 'police', 'sedan_blue'];
      const laneOffsets = socket === 'avenue' ? [-(halfAsLo - 1), halfAsHi - 1] : [-(halfAsLo - 1)];
      let skinIdx = 0;
      for (let i = 3; i <= len - 5; i += 5) {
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
          break; // max 1 car per longitudinal slice so Brute lane stays wide open
        }
      }
    }

    // 5. Optional mid-piece crosswalk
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
  label: 'Straight Segment (10t)',
  sockets: ['alley', 'street', 'avenue'],
  isStraight: true,
  entrySocket: (spec) => spec.socket ?? 'street',
  build(ctx) {
    const { b, id, spec, inX, inZ, dir, lv, straightChain, addPort, styleBounds } = ctx;
    const [fx, fz] = DIR_VEC[dir];
    const socket = spec.socket ?? 'street';
    const len = 10;
    const bounds = carveSocketStrip(b, inX, inZ, dir, len, socket, lv, true);
    applyStripDressing(b, inX, inZ, dir, len, socket, lv, spec.dressing);
    styleBounds(bounds);
    const outX = inX + fx * (len - 1);
    const outZ = inZ + fz * (len - 1);
    const piece = new KitPiece(b, id, spec.kind, lv, bounds, straightChain, [
      [inX, inZ, lv],
      [outX, outZ, lv],
    ]);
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
    const { b, lay, id, spec, inX, inZ, dir, lv, addPort } = ctx;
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
      median: socket === 'avenue' ? 'double-yellow' : 'none',
      trees: spec.dressing?.trees ?? false,
      guardrail: (spec.dressing?.guardrail ?? 'none') !== 'none',
      points: pts,
    });
    const centerline: [number, number, number][] = pts.map(([px, pz]) => [px, pz, lv]);
    const piece = new KitPiece(b, id, spec.kind, lv, h.bounds, 0, centerline);
    addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
    addPort(piece, 'out', sideDir, socket, outX, outZ);
    return piece;
  },
});

const buildJunction = (ctx: KitBuildContext): KitPiece => {
  const { b, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
  const [fx, fz] = DIR_VEC[dir];
  const socket: RoadSocket = 'street';
  const span = 14;
  const cx = inX + fx * 7;
  const cz = inZ + fz * 7;
  const isCross = spec.kind === 'cross_4way';
  const rMain = carveSocketStrip(b, inX, inZ, dir, isCross ? span + 1 : 12, socket, lv, false);
  const rLeft = carveSocketStrip(b, cx, cz, LEFT_DIR[dir], 8, socket, lv, false);
  const rRight = carveSocketStrip(b, cx, cz, RIGHT_DIR[dir], 8, socket, lv, false);
  b.level(lv);
  b.carve(cx - 2, cz - 2, cx + 3, cz + 3, F.ASPHALT);
  const cw = spec.dressing?.crosswalks ?? true;
  const sig = spec.dressing?.signals ?? isCross;
  if (cw) {
    paintSocketCrosswalk(b, inX + fx * 2, inZ + fz * 2, dir, socket, lv, sig);
    paintSocketCrosswalk(
      b,
      cx + DIR_VEC[LEFT_DIR[dir]][0] * 5,
      cz + DIR_VEC[LEFT_DIR[dir]][1] * 5,
      LEFT_DIR[dir],
      socket,
      lv,
      false,
    );
    paintSocketCrosswalk(
      b,
      cx + DIR_VEC[RIGHT_DIR[dir]][0] * 5,
      cz + DIR_VEC[RIGHT_DIR[dir]][1] * 5,
      RIGHT_DIR[dir],
      socket,
      lv,
      false,
    );
    if (isCross) {
      paintSocketCrosswalk(b, inX + fx * 12, inZ + fz * 12, dir, socket, lv, sig);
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
  const centerline: [number, number, number][] = isCross
    ? [
        [inX, inZ, lv],
        [cx, cz, lv],
        [outX, outZ, lv],
      ]
    : [
        [inX, inZ, lv],
        [cx, cz, lv],
        [cx + DIR_VEC[RIGHT_DIR[dir]][0] * 7, cz + DIR_VEC[RIGHT_DIR[dir]][1] * 7, lv],
      ];
  const piece = new KitPiece(b, id, spec.kind, lv, bounds, 0, centerline);
  addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
  addPort(
    piece,
    'left',
    LEFT_DIR[dir],
    socket,
    cx + DIR_VEC[LEFT_DIR[dir]][0] * 7,
    cz + DIR_VEC[LEFT_DIR[dir]][1] * 7,
  );
  addPort(
    piece,
    'right',
    RIGHT_DIR[dir],
    socket,
    cx + DIR_VEC[RIGHT_DIR[dir]][0] * 7,
    cz + DIR_VEC[RIGHT_DIR[dir]][1] * 7,
  );
  if (isCross) addPort(piece, 'out', dir, socket, outX, outZ);
  return piece;
};

registerKitPiece({
  kind: 't_junction',
  category: 'core',
  label: 'Street T-Junction',
  sockets: ['street'],
  entrySocket: () => 'street',
  build: buildJunction,
});

registerKitPiece({
  kind: 'cross_4way',
  category: 'core',
  label: '4-Way Cross Intersection',
  sockets: ['street'],
  entrySocket: () => 'street',
  build: buildJunction,
});

const buildRoundabout = (ctx: KitBuildContext): KitPiece => {
  const { b, lay, id, spec, inX, inZ, dir, lv, addPort } = ctx;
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
  const arms: Partial<Record<KitDir, number>> = {};
  for (const d of ['north', 'south', 'east', 'west'] as KitDir[]) {
    if (portMap[d]) arms[d] = 2;
  }
  const h = lay.roundabout({
    id,
    cx,
    cz,
    lv,
    islandRadius: 3,
    ringWidth: 4,
    sidewalkWidth: 2,
    centerpiece: spec.centerpiece === 'tree' ? 'park' : (spec.centerpiece ?? 'fountain'),
    bevelCorners: true,
    arms,
  });
  // Carve exact socket-width arm strips from the ring edge (R - 2 = 7) out to armDist (R + 2 = 11)
  // so avenue (16t), street (10t), and alley (4t) arms all terminate at exact socket cross-sections!
  for (const d of ['north', 'south', 'east', 'west'] as KitDir[]) {
    const sk = portMap[d];
    if (!sk) continue;
    const [dx, dz] = DIR_VEC[d];
    carveSocketStrip(b, cx + dx * (R - 2), cz + dz * (R - 2), d, 5, sk, lv, sk === 'avenue');
  }
  const bounds: Rect = {
    x0: Math.min(h.bounds.x0, cx - armDist),
    z0: Math.min(h.bounds.z0, cz - armDist),
    x1: Math.max(h.bounds.x1, cx + armDist),
    z1: Math.max(h.bounds.z1, cz + armDist),
    lv,
  };
  const outDist = portMap[dir] ? armDist : 0;
  const centerline: [number, number, number][] = [
    [inX, inZ, lv],
    [cx + DIR_VEC[RIGHT_DIR[dir]][0] * 5, cz + DIR_VEC[RIGHT_DIR[dir]][1] * 5, lv],
    ...(outDist > 0
      ? ([[cx + fx * outDist, cz + fz * outDist, lv]] as [number, number, number][])
      : []),
  ];
  const piece = new KitPiece(b, id, spec.kind, lv, bounds, 0, centerline);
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
    b.level(lv);
    b.carve(x0, z0, x1, z1, F.SIDEWALK);
    // Convex 45° chamfered corners (no concave notches)
    b.fill(x0, z0, x0, z0);
    b.bevel(x0, z0, BEVEL.SE, lv);
    b.fill(x1, z0, x1, z0);
    b.bevel(x1, z0, BEVEL.SW, lv);
    b.fill(x0, z1, x0, z1);
    b.bevel(x0, z1, BEVEL.NE, lv);
    b.fill(x1, z1, x1, z1);
    b.bevel(x1, z1, BEVEL.NW, lv);
    // Central lawn + centerpiece
    b.carve(cx - 3, cz - 3, cx + 3, cz + 3, F.GRASS);
    const cp = spec.centerpiece ?? 'fountain';
    if (cp === 'fountain') b.prop('fountain', cx - 1, cz - 1, 2, 2);
    else if (cp === 'tree') b.prop('tree', cx, cz, 1, 1);
    if (spec.dressing?.lamps ?? true) {
      b.lamp(x0 + 2, z0 + 2);
      b.lamp(x1 - 2, z1 - 2);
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
    const piece = new KitPiece(b, id, spec.kind, lv, bounds, 0, centerline);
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

    const bounds: Rect = {
      x0: Math.min(x0, rNeck.x0),
      z0: Math.min(z0, rNeck.z0),
      x1: Math.max(x1, rNeck.x1),
      z1: Math.max(z1, rNeck.z1),
      lv,
    };
    styleBounds(bounds);
    const piece = new KitPiece(b, id, spec.kind, lv, bounds, 0, [
      [inX, inZ, lv],
      [cx, cz, lv],
    ]);
    addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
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

    // Carve exact socket-width entry & exit approaches (including sidewalks!) before ramp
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
    if (socket === 'avenue') {
      // Paint double-yellow median on the elevated crest deck too
      const crestMid = approachLen + rampLen;
      const cx0 = inX + fx * crestMid;
      const cz0 = inZ + fz * crestMid;
      const cx1 = inX + fx * (crestMid + deckLen - 1);
      const cz1 = inZ + fz * (crestMid + deckLen - 1);
      b.roadMarking({
        kind: 'median',
        x0: Math.min(cx0, cx1),
        z0: Math.min(cz0, cz1),
        x1: Math.max(cx0, cx1),
        z1: Math.max(cz0, cz1),
        lv: lv + 1,
        axis,
      });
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
    const piece = new KitPiece(b, id, spec.kind, lv, bounds, 0, [
      [inX, inZ, lv],
      [inX + fx * (approachLen + rampLen), inZ + fz * (approachLen + rampLen), lv + 1],
      [
        inX + fx * (approachLen + rampLen + deckLen - 1),
        inZ + fz * (approachLen + rampLen + deckLen - 1),
        lv + 1,
      ],
      [outX, outZ, lv],
    ]);
    addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
    addPort(piece, 'out', dir, socket, outX, outZ);
    return piece;
  },
});

registerKitPiece({
  kind: 'underpass',
  category: 'vertical',
  label: 'Underpass Portal (Overhead lv+1 Bridge Deck)',
  sockets: ['street', 'avenue'],
  entrySocket: (spec) => (spec.socket === 'avenue' ? 'avenue' : 'street'),
  build(ctx) {
    const { b, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const topLv = lv + 1;
    if (topLv >= b.levels) {
      throw new Error(`RoadKit underpass '${id}' on lv ${lv} requires b.levels >= ${topLv + 1}`);
    }
    const [fx, fz] = DIR_VEC[dir];
    const socket: RoadSocket = spec.socket === 'avenue' ? 'avenue' : 'street';
    const sp = SOCKET_SPEC[socket];
    const len = 16;
    const bridgeDepth = 6; // tiles along road axis
    const bridgeStart = 5;
    const horiz = dir === 'east' || dir === 'west';

    // Lower road runs cleanly through at `lv`
    const rRoad = carveSocketStrip(b, inX, inZ, dir, len, socket, lv, true);
    applyStripDressing(b, inX, inZ, dir, len, socket, lv, spec.dressing);

    // Overhead lv+1 concrete bridge deck spanning across the road + 3-tile abutments on both sides
    const halfTotLo = Math.floor((sp.totalW - 1) / 2);
    const halfTotHi = sp.totalW - 1 - halfTotLo;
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
      b.level(topLv);
      b.carve(bridgeRect.x0, bridgeRect.z0, bridgeRect.x1, bridgeRect.z1, F.CONCRETE);
      // Barrier parapets along both open edges of the overhead bridge deck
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
        // Under-bridge tunnel lighting on lv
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
    const piece = new KitPiece(b, id, spec.kind, lv, bounds, 0, [
      [inX, inZ, lv],
      [outX, outZ, lv],
    ]);
    addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ, lv);
    addPort(piece, 'out', dir, socket, outX, outZ, lv);
    // Expose upper-deck cross-bridge alley ports on topLv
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
  label: 'Canal / Viaduct Bridge Span',
  sockets: ['street', 'avenue'],
  entrySocket: (spec) => (spec.socket === 'avenue' ? 'avenue' : 'street'),
  build(ctx) {
    const { b, id, spec, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
    const [fx, fz] = DIR_VEC[dir];
    const socket: RoadSocket = spec.socket === 'avenue' ? 'avenue' : 'street';
    const sp = SOCKET_SPEC[socket];
    const len = 16;
    const abut = 3;
    const spanLen = len - abut * 2; // 10 tiles
    const horiz = dir === 'east' || dir === 'west';
    const halfTotLo = Math.floor((sp.totalW - 1) / 2);
    const halfTotHi = sp.totalW - 1 - halfTotLo;
    const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
    const halfAsHi = sp.asphaltW - 1 - halfAsLo;

    const rRoad = carveSocketStrip(b, inX, inZ, dir, len, socket, lv, true);
    const sA = (horiz ? inX : inZ) + (horiz ? fx : fz) * abut;
    const sB = (horiz ? inX : inZ) + (horiz ? fx : fz) * (abut + spanLen - 1);
    const sa0 = Math.min(sA, sB);
    const sa1 = Math.max(sA, sB);
    const crossC = horiz ? inZ : inX;
    const canalPad = 6;

    const saved = b.storey;
    try {
      b.level(lv);
      // Concrete bridge walkways + 2-tile expansion joint slabs at both ends of the 10-tile span
      if (horiz) {
        b.carve(sa0, crossC - halfTotLo, sa1, crossC - halfAsLo - 1, F.CONCRETE);
        b.carve(sa0, crossC + halfAsHi + 1, sa1, crossC + halfTotHi, F.CONCRETE);
        b.carve(sa0, crossC - halfAsLo, sa0 + 1, crossC + halfAsHi, F.CONCRETE);
        b.carve(sa1 - 1, crossC - halfAsLo, sa1, crossC + halfAsHi, F.CONCRETE);
        // Carve water canal on both flanks on ground storey
        if (lv === 0) {
          const wNeg0 = clampTile(crossC - halfTotLo - canalPad, 1, b.H - 2);
          const wNeg1 = crossC - halfTotLo - 1;
          const wPos0 = crossC + halfTotHi + 1;
          const wPos1 = clampTile(crossC + halfTotHi + canalPad, 1, b.H - 2);
          if (wNeg0 <= wNeg1) b.carve(sa0, wNeg0, sa1, wNeg1, F.WATER);
          if (wPos0 <= wPos1) b.carve(sa0, wPos0, sa1, wPos1, F.WATER);
        }
        // Parapet guardrails on outer bridge edges
        for (let x = sa0 + 1; x <= sa1 - 2; x += 3) {
          if (canPlaceKitProp(b, x, crossC - halfTotLo, 2, 1, lv)) {
            b.prop('barrier', x, crossC - halfTotLo, 2, 1);
          }
          if (canPlaceKitProp(b, x, crossC + halfTotHi, 2, 1, lv)) {
            b.prop('barrier', x, crossC + halfTotHi, 2, 1);
          }
        }
        if (spec.dressing?.lamps ?? true) {
          b.lamp(sa0 + 0.5, crossC - halfAsLo - 0.5);
          b.lamp(sa1 + 0.5, crossC - halfAsLo - 0.5);
          b.lamp(sa0 + 0.5, crossC + halfAsHi + 1.5);
          b.lamp(sa1 + 0.5, crossC + halfAsHi + 1.5);
        }
      } else {
        b.carve(crossC - halfTotLo, sa0, crossC - halfAsLo - 1, sa1, F.CONCRETE);
        b.carve(crossC + halfAsHi + 1, sa0, crossC + halfTotHi, sa1, F.CONCRETE);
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
        for (let z = sa0 + 1; z <= sa1 - 2; z += 3) {
          if (canPlaceKitProp(b, crossC - halfTotLo, z, 1, 2, lv)) {
            b.prop('barrier', crossC - halfTotLo, z, 1, 2);
          }
          if (canPlaceKitProp(b, crossC + halfTotHi, z, 1, 2, lv)) {
            b.prop('barrier', crossC + halfTotHi, z, 1, 2);
          }
        }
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

    styleBounds(rRoad);
    const outX = inX + fx * (len - 1);
    const outZ = inZ + fz * (len - 1);
    const piece = new KitPiece(b, id, spec.kind, lv, rRoad, 0, [
      [inX, inZ, lv],
      [outX, outZ, lv],
    ]);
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

    // 1. Entry approach at lv with full socket sidewalks
    const rIn = carveSocketStrip(b, inX, inZ, dir, approachLen, socket, lv, socket === 'avenue');

    // 2. Ramp + upper viaduct deck via roadRamp (frontage handled cleanly below for exact alley socket alignment)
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

    // 3. Upper viaduct deck at topLv with full socket sidewalks so `out` snaps cleanly to any lv+1 road!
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

    // 4. Parallel 4-tile lower frontage lane ('alley' socket) on `sideDir` side at `lv`
    const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
    const halfAsHi = sp.asphaltW - 1 - halfAsLo;
    const sideSign = axis === 'x' ? sz : sx;
    // Leave 1-tile retaining wall between main ramp asphalt and frontage alley
    const frontageCenterOffset = sideSign > 0 ? halfAsHi + 3 : -(halfAsLo + 4);
    const fStartX = inX + (axis === 'x' ? fx * 2 : frontageCenterOffset);
    const fStartZ = inZ + (axis === 'x' ? frontageCenterOffset : fz * 2);
    const rFrontage = carveSocketStrip(b, fStartX, fStartZ, dir, totalLen - 2, 'alley', lv, false);

    // Open connector from approach into frontage lane (tiles 1..3 of approach)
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

    const piece = new KitPiece(b, id, spec.kind, lv, bounds, 0, [
      [inX, inZ, lv],
      [deckStartX, deckStartZ, topLv],
      [outX, outZ, topLv],
    ]);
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
    // 4t avenue + 3t 45° chamfered funnel (16 -> 14 -> 12 -> 10) + 5t street = 12t total
    const rA = carveSocketStrip(b, inX, inZ, dir, 4, 'avenue', lv, true);
    const rB = carveSocketStrip(b, inX + fx * 7, inZ + fz * 7, dir, 5, 'street', lv, false);

    const saved = b.storey;
    try {
      b.level(lv);
      const crossC = horiz ? inZ : inX;
      // Carve the 3 progressive funnel slices (steps s = 1, 2, 3 at offset 4, 5, 6)
      for (let s = 1; s <= 3; s++) {
        const ax = (horiz ? inX : inZ) + (horiz ? fx : fz) * (3 + s);
        const totLo = 7 - s; // 6, 5, 4
        const totHi = 8 - s; // 7, 6, 5
        const asLo = 5 - s; // 4, 3, 2
        const asHi = 6 - s; // 5, 4, 3
        if (horiz) {
          b.carve(ax, crossC - totLo, ax, crossC + totHi, F.SIDEWALK);
          b.carve(ax, crossC - asLo, ax, crossC + asHi, F.ASPHALT);
          // 45° chamfered exterior wall tiles stepping smoothly inward on both sides
          const bkNeg = bevelFacing(-fx as -1 | 1, 1);
          const bkPos = bevelFacing(-fx as -1 | 1, -1);
          b.fill(ax, crossC - totLo - 1, ax, crossC - totLo - 1);
          b.bevel(ax, crossC - totLo - 1, bkNeg, lv);
          b.fill(ax, crossC + totHi + 1, ax, crossC + totHi + 1);
          b.bevel(ax, crossC + totHi + 1, bkPos, lv);
        } else {
          b.carve(crossC - totLo, ax, crossC + totHi, ax, F.SIDEWALK);
          b.carve(crossC - asLo, ax, crossC + asHi, ax, F.ASPHALT);
          const bkNeg = bevelFacing(1, -fz as -1 | 1);
          const bkPos = bevelFacing(-1, -fz as -1 | 1);
          b.fill(crossC - totLo - 1, ax, crossC - totLo - 1, ax);
          b.bevel(crossC - totLo - 1, ax, bkNeg, lv);
          b.fill(crossC + totHi + 1, ax, crossC + totHi + 1, ax);
          b.bevel(crossC + totHi + 1, ax, bkPos, lv);
        }
      }
      // Raised concrete pedestrian crosswalk band at the 10-tile street neck (offset 8)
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
    const piece = new KitPiece(b, id, spec.kind, lv, bounds, 0, [
      [inX, inZ, lv],
      [outX, outZ, lv],
    ]);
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
    // Carve branch FIRST so the main avenue asphalt stays 100% clean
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
    const piece = new KitPiece(b, id, spec.kind, lv, bounds, 0, [
      [inX, inZ, lv],
      [outX, outZ, lv],
    ]);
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
    const piece = new KitPiece(b, id, spec.kind, lv, bounds, 0, [
      [inX, inZ, lv],
      [outX, outZ, lv],
    ]);
    addPort(piece, 'in', OPPOSITE_DIR[dir], 'street', inX, inZ);
    addPort(piece, 'out', dir, 'street', outX, outZ);
    addPort(piece, 'branch', sideDir, 'alley', cx + sx * 9, cz + sz * 9);
    return piece;
  },
});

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
    return this.materialize(id, spec, opts.x, opts.z, opts.dir, 0);
  }

  /**
   * Snap a new piece onto `fromPort`. Enforces `fromPort.socket === expectedEntrySocket`
   * and rejects `> MAX_CONSECUTIVE_STRAIGHTS` consecutive straight pieces.
   */
  snap(fromPort: KitPort, id: string, spec: KitPieceSpec): KitPiece {
    const meta = this.getMeta(spec.kind);
    const entrySocket = meta.entrySocket(spec, fromPort.dir);
    assertSocketMatch(
      { socket: fromPort.socket, label: `${fromPort.piece.id}.${fromPort.name}` },
      { socket: entrySocket, label: `${id}.in` },
    );

    const nextChain = meta.isStraight ? fromPort.piece.straightChain + 1 : 0;
    if (nextChain > MAX_CONSECUTIVE_STRAIGHTS) {
      throw new Error(
        `RoadKit straight-run limit exceeded at '${id}': ${nextChain} consecutive 'straight' pieces (> ${MAX_CONSECUTIVE_STRAIGHTS} max = ${MAX_CONSECUTIVE_STRAIGHTS * 20} m). Insert 'curve_90', 'roundabout', 'plaza', or 'hill_crest'.`,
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
      fromPort.lv,
    );
  }

  /**
   * Extract a deduplicated tile-space `[x, z]` centerline track across an ordered list of piece IDs
   * (ready to pass directly into `b.vehicle(...)` for `ch5a`/`ch5b` escort tracks).
   */
  centerlineOf(pieceIds: readonly string[]): [number, number][] {
    return this.centerline3DOf(pieceIds).map(([x, z]) => [x, z]);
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

    const styleBounds = (r: Rect) => {
      b.facadeStyle(
        Math.max(0, r.x0 - 2),
        Math.max(0, r.z0 - 2),
        Math.min(b.W - 1, r.x1 + 2),
        Math.min(b.H - 1, r.z1 + 2),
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
      facadeColor: col,
      addPort,
      styleBounds,
    });

    this.pieces.set(id, piece);
    return piece;
  }
}

// Suppress unused import warning if STOREY is used by consumers/extensions
void STOREY;

/**
 * Navigable 3D showcase (`/tools/level.html?kit=demo`) snapping ALL 11 core/vertical RoadKit pieces
 * and ALL 4 A->B adapters together with strict build-time socket type-checking & living-street dressing.
 */
export function buildRoadKitDemoChapter(theme?: Theme): ChapterDef {
  const b = new LevelBuilder(180, 140, 2);
  b.walls(0, 0, 179, 139, WALL.BUILDING, 8.4);
  const kit = new RoadKit(b);

  // 1. North Avenue spine: T-Ave->St -> Taper (45° chamfered 16t->10t) -> Curve 90 -> Bridge -> Dressed Straight -> Plaza
  const tAveSt = kit.place(
    't_ave_st',
    { kind: 't_ave_st', turn: 'right', dressing: { signals: true } },
    { x: 54, z: 24, dir: 'east' },
  );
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
    dressing: { lamps: true, trees: true, traffic: { density: 0.5, seed: 42 } },
  });
  const plaza = kit.snap(stEast.port('out'), 'plaza_east', {
    kind: 'plaza',
    ports: { north: 'street', west: 'street', south: 'street' },
  });

  // 2. South off Plaza -> Cul-de-Sac turning bulb
  const cul = kit.snap(plaza.port('out'), 'cul_de_sac', {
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

  // 4. South street branch off t_ave_st -> Straight -> Hub Roundabout (mixed street + avenue west arm!)
  const branchSt1 = kit.snap(tAveSt.port('branch'), 'branch_st_1', {
    kind: 'straight',
    socket: 'street',
    dressing: { lamps: true },
  });
  const hub = kit.snap(branchSt1.port('out'), 'hub_roundabout', {
    kind: 'hub_roundabout',
    ports: { north: 'street', south: 'street', west: 'avenue' },
  });
  kit.snap(hub.port('west'), 'hub_ave_west', {
    kind: 'straight',
    socket: 'avenue',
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
  b.label('CUL-DE-SAC', ...midOf(cul.bounds));
  b.label('UNDERPASS', ...midOf(underpass.bounds));
  b.label('HILL CREST', ...midOf(crest.bounds));
  b.label('ST->ALLEY', ...midOf(tStAlley.bounds));
  b.label('CROSS 4-WAY', ...midOf(cross.bounds));
  b.label('VIADUCT SPLIT', ...midOf(viaduct.bounds));
  b.label('HUB ROUNDABOUT', ...midOf(hub.bounds));

  b.start([[56, 24]]);
  b.reach(taper.bounds, { objective: 'Adapter: 45° Chamfered Avenue (16t) -> Street (10t) Taper' });
  b.reach(curve.bounds, { objective: 'Modular 90° Curve (Exact Socket Alignment)' });
  b.reach(bridge.bounds, { objective: 'Canal Bridge Span with Parapets & Lamps' });
  b.reach(plaza.bounds, { objective: '45° Chamfered Modular Plaza' });
  b.reach(cul.bounds, { objective: 'Suburban Cul-de-Sac Turning Bulb' });
  b.reach(underpass.bounds, { objective: 'Underpass Portal with Overhead lv+1 Bridge Deck' });
  b.reach(crest.bounds, { objective: 'Modular Hill Crest Overpass' });
  b.reach(alley.bounds, { objective: 'Adapter: Street (10t) -> Alley (4t)' });
  b.reach(cross.bounds, { objective: 'Signalized 4-Way Cross Intersection' });
  b.reach(viaduct.bounds, { objective: 'Viaduct Split (lv1 Deck + lv0 Frontage Lane)' });
  b.reach(hub.bounds, { objective: 'Adapter: Mixed-Socket Hub Roundabout (Ave + St)' });

  return b.done({
    id: 'kit_demo',
    title: 'Modular Road Kit Showcase',
    subtitle: '3 Typed Sockets (4/10/16t) · 11 Core/Vertical Pieces · 4 A->B Adapters',
    intro: 'Extensible modular road kit snapped together with build-time socket type checking',
    theme,
  });
}
