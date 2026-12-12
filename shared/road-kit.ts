// Finite Modular Road Kit with Typed Sockets (dependency-free, shared/ module).
// Eliminates infinite road-seam edge cases by locking every road connection to 3 canonical sockets:
//   - 'alley'  (4 tiles:  4 asphalt)
//   - 'street' (10 tiles: 2 sidewalk + 6 asphalt + 2 sidewalk)
//   - 'avenue' (16 tiles: 2 sidewalk + 12 asphalt + 2 sidewalk)
//
// Core Pieces (7): straight, curve_90, t_junction, cross_4way, roundabout, plaza, hill_crest
// A->B Adapters (4): taper_ave_st, t_ave_st, t_st_alley, hub_roundabout
//
// Build-time socket checking ensures Type A never connects directly to Type B without an explicit adapter,
// and straight-run chaining enforces <= 3 consecutive straight pieces (<= 60 m).
import { BEVEL, F, LevelBuilder, WALL, type ChapterDef, type Rect, type Theme } from './level';
import { MapLayout } from './layout';
import type { RoadPreset } from './roads';

export type RoadSocket = 'alley' | 'street' | 'avenue';
export type KitDir = 'north' | 'south' | 'east' | 'west';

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

export type KitPieceKind =
  | 'straight'
  | 'curve_90'
  | 't_junction'
  | 'cross_4way'
  | 'roundabout'
  | 'plaza'
  | 'hill_crest'
  // 4 finite A->B adapters
  | 'taper_ave_st'
  | 't_ave_st'
  | 't_st_alley'
  | 'hub_roundabout';

export interface KitPieceSpec {
  kind: KitPieceKind;
  /** Primary socket type (for straight / curve_90 / hill_crest). Defaults to 'street'. */
  socket?: RoadSocket;
  /** Which cardinal ports to open on roundabout / plaza / hub_roundabout. */
  ports?: Partial<Record<KitDir, RoadSocket>>;
  /** Turn/branch handedness for curve_90 / t_ave_st / t_st_alley ('right' | 'left', default 'right'). */
  turn?: 'right' | 'left';
  /** Optional facade color for walls surrounding this piece. */
  facadeColor?: number;
  lv?: number;
}

const DIR_VEC: Record<KitDir, [number, number]> = {
  north: [0, -1],
  south: [0, 1],
  east: [1, 0],
  west: [-1, 0],
};

const RIGHT_DIR: Record<KitDir, KitDir> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

const LEFT_DIR: Record<KitDir, KitDir> = {
  north: 'west',
  west: 'south',
  south: 'east',
  east: 'north',
};

const OPPOSITE_DIR: Record<KitDir, KitDir> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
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

export class KitPiece {
  readonly id: string;
  readonly kind: KitPieceKind;
  readonly lv: number;
  readonly bounds: Rect;
  readonly ports = new Map<string, KitPort>();
  /** Number of consecutive straight pieces ending at this piece (for build-time straight-run cap). */
  readonly straightChain: number;

  constructor(id: string, kind: KitPieceKind, lv: number, bounds: Rect, straightChain: number) {
    this.id = id;
    this.kind = kind;
    this.lv = lv;
    this.bounds = bounds;
    this.straightChain = straightChain;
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
}

/** Carve an exact socket-width straight strip from `(x0, z0)` to `(x1, z1)` along `dir`. */
function carveSocketStrip(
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
function paintSocketCrosswalk(
  b: LevelBuilder,
  cx: number,
  cz: number,
  dir: KitDir,
  socket: RoadSocket,
  lv: number,
): void {
  const sp = SOCKET_SPEC[socket];
  const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
  const halfAsHi = sp.asphaltW - 1 - halfAsLo;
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
  }
}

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
    const entrySocket = this.entrySocketOf(spec, fromPort.dir);
    assertSocketMatch(
      { socket: fromPort.socket, label: `${fromPort.piece.id}.${fromPort.name}` },
      { socket: entrySocket, label: `${id}.in` },
    );

    const nextChain = spec.kind === 'straight' ? fromPort.piece.straightChain + 1 : 0;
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

  private entrySocketOf(spec: KitPieceSpec, travelDir: KitDir): RoadSocket {
    const enterPort = OPPOSITE_DIR[travelDir];
    if (spec.kind === 'taper_ave_st') return 'avenue';
    if (spec.kind === 't_ave_st') return 'avenue';
    if (spec.kind === 't_st_alley') return 'street';
    if (spec.kind === 'hub_roundabout') {
      return spec.ports?.[enterPort] ?? 'avenue';
    }
    if (spec.kind === 'roundabout' || spec.kind === 'plaza') {
      return spec.ports?.[enterPort] ?? 'street';
    }
    if (spec.kind === 't_junction' || spec.kind === 'cross_4way' || spec.kind === 'hill_crest') {
      return 'street';
    }
    return spec.socket ?? 'street';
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
    const b = this.b;
    const lv = lvOverride ?? spec.lv ?? b.storey;
    const [fx, fz] = DIR_VEC[dir];
    const turn = spec.turn ?? 'right';
    const sideDir = turn === 'right' ? RIGHT_DIR[dir] : LEFT_DIR[dir];
    const [sx, sz] = DIR_VEC[sideDir];
    const col = spec.facadeColor ?? KIT_PALETTE[this.colorSeq++ % KIT_PALETTE.length];

    const addPort = (
      piece: KitPiece,
      name: string,
      pDir: KitDir,
      socket: RoadSocket,
      x: number,
      z: number,
    ) => {
      piece.ports.set(name, { piece, name, dir: pDir, socket, x, z, lv });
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

    let piece: KitPiece;

    if (spec.kind === 'straight') {
      const socket = spec.socket ?? 'street';
      const len = 10;
      const bounds = carveSocketStrip(b, inX, inZ, dir, len, socket, lv, true);
      styleBounds(bounds);
      piece = new KitPiece(id, spec.kind, lv, bounds, straightChain);
      addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
      addPort(piece, 'out', dir, socket, inX + fx * (len - 1), inZ + fz * (len - 1));
    } else if (spec.kind === 'curve_90') {
      const socket = spec.socket ?? 'street';
      const sp = SOCKET_SPEC[socket];
      const R = socket === 'avenue' ? 20 : 16; // Guaranteed > asphaltHalfW + 8 so zero offset cusps!
      const outX = inX + fx * R + sx * R;
      const outZ = inZ + fz * R + sz * R;
      // Align spline centreline to the exact geometric midpoint of even-width carveSocketStrip tiles
      // (tiles [c - halfLo .. c + halfHi] span [c - halfLo, c + halfHi + 1], whose midpoint is c + 1.0!).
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
      const h = this.lay.splineRoad({
        id,
        lv,
        preset: sp.preset,
        asphaltHalfW: sp.asphaltW / 2,
        sidewalkHalfW: sp.totalW / 2,
        median: socket === 'avenue' ? 'double-yellow' : 'none',
        trees: false,
        guardrail: false,
        points: [
          [p0x, p0z],
          [p0x + (cornerX - p0x) * 0.42, p0z + (cornerZ - p0z) * 0.42],
          [
            p0x + (cornerX - p0x) * 0.78 + (p3x - cornerX) * 0.22,
            p0z + (cornerZ - p0z) * 0.78 + (p3z - cornerZ) * 0.22,
          ],
          [p3x - (p3x - cornerX) * 0.42, p3z - (p3z - cornerZ) * 0.42],
          [p3x, p3z],
        ],
      });
      piece = new KitPiece(id, spec.kind, lv, h.bounds, 0);
      addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
      addPort(piece, 'out', sideDir, socket, outX, outZ);
    } else if (spec.kind === 't_junction' || spec.kind === 'cross_4way') {
      const socket: RoadSocket = 'street';
      const span = 14;
      const cx = inX + fx * 7;
      const cz = inZ + fz * 7;
      const rMain = carveSocketStrip(
        b,
        inX,
        inZ,
        dir,
        spec.kind === 'cross_4way' ? span + 1 : 12,
        socket,
        lv,
        false,
      );
      const rLeft = carveSocketStrip(b, cx, cz, LEFT_DIR[dir], 8, socket, lv, false);
      const rRight = carveSocketStrip(b, cx, cz, RIGHT_DIR[dir], 8, socket, lv, false);
      // Clear central asphalt box
      b.carve(cx - 2, cz - 2, cx + 3, cz + 3, F.ASPHALT);
      paintSocketCrosswalk(b, inX + fx * 2, inZ + fz * 2, dir, socket, lv);
      paintSocketCrosswalk(
        b,
        cx + DIR_VEC[LEFT_DIR[dir]][0] * 5,
        cz + DIR_VEC[LEFT_DIR[dir]][1] * 5,
        LEFT_DIR[dir],
        socket,
        lv,
      );
      paintSocketCrosswalk(
        b,
        cx + DIR_VEC[RIGHT_DIR[dir]][0] * 5,
        cz + DIR_VEC[RIGHT_DIR[dir]][1] * 5,
        RIGHT_DIR[dir],
        socket,
        lv,
      );
      if (spec.kind === 'cross_4way') {
        paintSocketCrosswalk(b, inX + fx * 12, inZ + fz * 12, dir, socket, lv);
      }
      const bounds: Rect = {
        x0: Math.min(rMain.x0, rLeft.x0, rRight.x0),
        z0: Math.min(rMain.z0, rLeft.z0, rRight.z0),
        x1: Math.max(rMain.x1, rLeft.x1, rRight.x1),
        z1: Math.max(rMain.z1, rLeft.z1, rRight.z1),
        lv,
      };
      styleBounds(bounds);
      piece = new KitPiece(id, spec.kind, lv, bounds, 0);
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
      if (spec.kind === 'cross_4way') {
        addPort(piece, 'out', dir, socket, inX + fx * span, inZ + fz * span);
      }
    } else if (spec.kind === 'roundabout' || spec.kind === 'hub_roundabout') {
      const enterDir = OPPOSITE_DIR[dir];
      const defaultPorts: Partial<Record<KitDir, RoadSocket>> =
        spec.kind === 'hub_roundabout'
          ? { [enterDir]: 'avenue', [dir]: 'street', [sideDir]: 'street' }
          : { [enterDir]: 'street', [dir]: 'street' };
      const portMap = spec.ports ?? defaultPorts;
      const R = 9; // islandRadius(3) + ringWidth(4) + sidewalkWidth(2) = 9
      const cx = inX + fx * R;
      const cz = inZ + fz * R;
      const arms: Partial<Record<KitDir, number>> = {};
      for (const d of ['north', 'south', 'east', 'west'] as KitDir[]) {
        if (portMap[d]) arms[d] = 2;
      }
      const h = this.lay.roundabout({
        id,
        cx,
        cz,
        lv,
        islandRadius: 3,
        ringWidth: 4,
        sidewalkWidth: 2,
        centerpiece: 'fountain',
        bevelCorners: true,
        arms,
      });
      // For any 'avenue' arm on hub_roundabout, widen that arm's entry cleanly to the 16-tile avenue socket
      for (const d of ['north', 'south', 'east', 'west'] as KitDir[]) {
        const sk = portMap[d];
        if (!sk) continue;
        const [dx, dz] = DIR_VEC[d];
        if (sk === 'avenue') {
          carveSocketStrip(b, cx + dx * 7, cz + dz * 7, d, 5, 'avenue', lv, true);
        }
      }
      piece = new KitPiece(id, spec.kind, lv, h.bounds, 0);
      for (const d of ['north', 'south', 'east', 'west'] as KitDir[]) {
        const sk = portMap[d];
        if (!sk) continue;
        const [dx, dz] = DIR_VEC[d];
        const dist = sk === 'avenue' ? R + 2 : R + 1;
        const pName = d === enterDir ? 'in' : d === dir ? 'out' : d;
        addPort(piece, pName, d, sk, cx + dx * dist, cz + dz * dist);
      }
    } else if (spec.kind === 'plaza') {
      const enterDir = OPPOSITE_DIR[dir];
      const portMap = spec.ports ?? { [enterDir]: 'street', [dir]: 'street' };
      const half = 8;
      const cx = inX + fx * half;
      const cz = inZ + fz * half;
      const x0 = cx - half;
      const z0 = cz - half;
      const x1 = cx + half;
      const z1 = cz + half;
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
      // Central lawn + 2x2 fountain
      b.carve(cx - 3, cz - 3, cx + 3, cz + 3, F.GRASS);
      b.prop('fountain', cx - 1, cz - 1, 2, 2);
      b.lamp(x0 + 2, z0 + 2);
      b.lamp(x1 - 2, z1 - 2);
      const bounds: Rect = { x0, z0, x1, z1, lv };
      styleBounds(bounds);
      piece = new KitPiece(id, spec.kind, lv, bounds, 0);
      for (const d of ['north', 'south', 'east', 'west'] as KitDir[]) {
        const sk = portMap[d];
        if (!sk) continue;
        const [dx, dz] = DIR_VEC[d];
        const pName = d === enterDir ? 'in' : d === dir ? 'out' : d;
        addPort(piece, pName, d, sk, cx + dx * half, cz + dz * half);
      }
    } else if (spec.kind === 'hill_crest') {
      const socket: RoadSocket = 'street';
      const axis = dir === 'east' || dir === 'west' ? 'x' : 'z';
      const stepDir: 1 | -1 = (axis === 'x' ? fx : fz) > 0 ? 1 : -1;
      const h = this.lay.roadRamp({
        id,
        kind: 'crest',
        axis,
        from: axis === 'x' ? inX : inZ,
        at: (axis === 'x' ? inZ : inX) + 1,
        lv,
        dir: stepDir,
        width: 6,
        approachLen: 3,
        rampLen: 6,
        deckLen: 6,
      });
      const totalLen = 3 + 6 + 6 + 6 + 3; // 24 tiles
      styleBounds(h.bounds);
      piece = new KitPiece(id, spec.kind, lv, h.bounds, 0);
      addPort(piece, 'in', OPPOSITE_DIR[dir], socket, inX, inZ);
      addPort(piece, 'out', dir, socket, inX + fx * (totalLen - 1), inZ + fz * (totalLen - 1));
    } else if (spec.kind === 'taper_ave_st') {
      // ADAPTER 1: Avenue (16) -> Street (10) smooth 10-tile funnel with crosswalk + 45° chamfered curbs
      const rA = carveSocketStrip(b, inX, inZ, dir, 5, 'avenue', lv, true);
      const midX = inX + fx * 5;
      const midZ = inZ + fz * 5;
      const rB = carveSocketStrip(b, midX, midZ, dir, 5, 'street', lv, false);
      // Raised concrete pedestrian crosswalk band right at the funnel neck (16t -> 10t)
      const cxN = inX + fx * 4;
      const czN = inZ + fz * 4;
      if (dir === 'east' || dir === 'west') b.carve(cxN - 1, czN - 2, cxN + 1, czN + 3, F.CONCRETE);
      else b.carve(cxN - 2, czN - 1, cxN + 3, czN + 1, F.CONCRETE);
      paintSocketCrosswalk(b, cxN, czN, dir, 'street', lv);
      const bounds: Rect = {
        x0: Math.min(rA.x0, rB.x0),
        z0: Math.min(rA.z0, rB.z0),
        x1: Math.max(rA.x1, rB.x1),
        z1: Math.max(rA.z1, rB.z1),
        lv,
      };
      styleBounds(bounds);
      piece = new KitPiece(id, spec.kind, lv, bounds, 0);
      addPort(piece, 'in', OPPOSITE_DIR[dir], 'avenue', inX, inZ);
      addPort(piece, 'out', dir, 'street', inX + fx * 9, inZ + fz * 9);
    } else if (spec.kind === 't_ave_st') {
      // ADAPTER 2: Avenue (16) straight-through + Street (10) T-branch
      // Carve branch FIRST so the main avenue asphalt stays 100% clean (no sidewalks poking across the avenue!)
      const len = 12;
      const cx = inX + fx * 6;
      const cz = inZ + fz * 6;
      const rBranch = carveSocketStrip(b, cx, cz, sideDir, 13, 'street', lv, false);
      const rMain = carveSocketStrip(b, inX, inZ, dir, len, 'avenue', lv, true);
      // Open the street's asphalt mouth cleanly through the avenue's side sidewalk
      const bAs = SOCKET_SPEC.street.asphaltW;
      const bLo = Math.floor((bAs - 1) / 2);
      const bHi = bAs - 1 - bLo;
      if (sideDir === 'south' || sideDir === 'north') {
        const zA = Math.min(cz, cz + sz * 9);
        const zB = Math.max(cz, cz + sz * 9);
        b.carve(cx - bLo, zA, cx + bHi, zB, F.ASPHALT);
      } else {
        const xA = Math.min(cx, cx + sx * 9);
        const xB = Math.max(cx, cx + sx * 9);
        b.carve(xA, cz - bLo, xB, cz + bHi, F.ASPHALT);
      }
      // Crosswalk across the branching street mouth just outside the avenue curb
      paintSocketCrosswalk(b, cx + sx * 9, cz + sz * 9, sideDir, 'street', lv);
      const bounds: Rect = {
        x0: Math.min(rMain.x0, rBranch.x0),
        z0: Math.min(rMain.z0, rBranch.z0),
        x1: Math.max(rMain.x1, rBranch.x1),
        z1: Math.max(rMain.z1, rBranch.z1),
        lv,
      };
      styleBounds(bounds);
      piece = new KitPiece(id, spec.kind, lv, bounds, 0);
      addPort(piece, 'in', OPPOSITE_DIR[dir], 'avenue', inX, inZ);
      addPort(piece, 'out', dir, 'avenue', inX + fx * (len - 1), inZ + fz * (len - 1));
      addPort(piece, 'branch', sideDir, 'street', cx + sx * 12, cz + sz * 12);
    } else {
      // ADAPTER 3: t_st_alley — Street (10) straight-through + Alley (4) curb-cut branch
      // Carve alley FIRST so the main street's asphalt stays unbroken
      const len = 12;
      const cx = inX + fx * 6;
      const cz = inZ + fz * 6;
      const rBranch = carveSocketStrip(b, cx, cz, sideDir, 10, 'alley', lv, false);
      const rMain = carveSocketStrip(b, inX, inZ, dir, len, 'street', lv, false);
      // Open the 4-tile alley mouth cleanly through the street's side sidewalk
      const aLo = 1;
      const aHi = 2;
      if (sideDir === 'south' || sideDir === 'north') {
        const zA = Math.min(cz, cz + sz * 6);
        const zB = Math.max(cz, cz + sz * 6);
        b.carve(cx - aLo, zA, cx + aHi, zB, F.ASPHALT);
      } else {
        const xA = Math.min(cx, cx + sx * 6);
        const xB = Math.max(cx, cx + sx * 6);
        b.carve(xA, cz - aLo, xB, cz + aHi, F.ASPHALT);
      }
      const bounds: Rect = {
        x0: Math.min(rMain.x0, rBranch.x0),
        z0: Math.min(rMain.z0, rBranch.z0),
        x1: Math.max(rMain.x1, rBranch.x1),
        z1: Math.max(rMain.z1, rBranch.z1),
        lv,
      };
      styleBounds(bounds);
      piece = new KitPiece(id, spec.kind, lv, bounds, 0);
      addPort(piece, 'in', OPPOSITE_DIR[dir], 'street', inX, inZ);
      addPort(piece, 'out', dir, 'street', inX + fx * (len - 1), inZ + fz * (len - 1));
      addPort(piece, 'branch', sideDir, 'alley', cx + sx * 9, cz + sz * 9);
    }

    this.pieces.set(id, piece);
    return piece;
  }
}

/**
 * Navigable 3D showcase (`/tools/level.html?kit=demo`) snapping the finite Modular Road Kit pieces
 * and all 4 A->B adapters (`t_ave_st`, `taper_ave_st`, `t_st_alley`, `hub_roundabout`) together
 * with strict build-time socket type-checking.
 */
export function buildRoadKitDemoChapter(theme?: Theme): ChapterDef {
  const b = new LevelBuilder(150, 130, 2);
  b.walls(0, 0, 149, 129, WALL.BUILDING, 8.4);
  const kit = new RoadKit(b);

  // 1. Start on a 16-tile Avenue T-adapter (branches a 10-tile street south) with generous spacing
  const tAveSt = kit.place(
    't_ave_st',
    { kind: 't_ave_st', turn: 'right' },
    { x: 26, z: 22, dir: 'east' },
  );

  // 2. Main avenue -> Taper Adapter (16t -> 10t) -> Straight Street buffer -> 90° Curve south -> Straight -> Plaza
  const taper = kit.snap(tAveSt.port('out'), 'taper_ave_st', { kind: 'taper_ave_st' });
  const stNorth = kit.snap(taper.port('out'), 'st_north', { kind: 'straight', socket: 'street' });
  const curve = kit.snap(stNorth.port('out'), 'curve_90', {
    kind: 'curve_90',
    socket: 'street',
    turn: 'right',
  });
  const stEast = kit.snap(curve.port('out'), 'st_east', { kind: 'straight', socket: 'street' });
  const stEast2 = kit.snap(stEast.port('out'), 'st_east_2', { kind: 'straight', socket: 'street' });
  const plaza = kit.snap(stEast2.port('out'), 'plaza_south', {
    kind: 'plaza',
    ports: { north: 'street', west: 'street' },
  });

  // 3. West from Plaza -> Straight buffer -> Hill Crest -> Street-to-Alley adapter -> Service Alley
  const stSouth = kit.snap(plaza.port('west'), 'st_south', { kind: 'straight', socket: 'street' });
  const crest = kit.snap(stSouth.port('out'), 'hill_crest', { kind: 'hill_crest' });
  const tStAlley = kit.snap(crest.port('out'), 't_st_alley', { kind: 't_st_alley', turn: 'right' });
  const alley = kit.snap(tStAlley.port('branch'), 'alley_north', {
    kind: 'straight',
    socket: 'alley',
  });

  // 4. South street branch off t_ave_st -> Straight buffer -> Hub Roundabout
  const branchSt1 = kit.snap(tAveSt.port('branch'), 'branch_st_1', {
    kind: 'straight',
    socket: 'street',
  });
  const hub = kit.snap(branchSt1.port('out'), 'hub_roundabout', {
    kind: 'hub_roundabout',
    ports: { north: 'street', west: 'street' },
  });

  b.label('T AVE->ST', 32, 22);
  b.label('TAPER 16->10', 43, 22);
  b.label('CURVE 90', 70, 34);
  b.label('PLAZA', plaza.bounds.x0 + 8, plaza.bounds.z0 + 8);
  b.label(
    'HILL CREST',
    Math.round((crest.bounds.x0 + crest.bounds.x1) / 2),
    Math.round((crest.bounds.z0 + crest.bounds.z1) / 2),
  );
  b.label(
    'ST->ALLEY',
    Math.round((tStAlley.bounds.x0 + tStAlley.bounds.x1) / 2),
    Math.round((tStAlley.bounds.z0 + tStAlley.bounds.z1) / 2),
  );
  b.label(
    'HUB ROUNDABOUT',
    Math.round((hub.bounds.x0 + hub.bounds.x1) / 2),
    Math.round((hub.bounds.z0 + hub.bounds.z1) / 2),
  );

  b.start([[28, 22]]);
  b.reach(taper.bounds, { objective: 'Adapter: Avenue (16t) -> Street (10t) Taper' });
  b.reach(curve.bounds, { objective: 'Modular 90° Curve (Exact Socket Alignment)' });
  b.reach(plaza.bounds, { objective: '45° Chamfered Modular Plaza' });
  b.reach(crest.bounds, { objective: 'Modular Hill Crest Overpass' });
  b.reach(alley.bounds, { objective: 'Adapter: Street (10t) -> Alley (4t)' });
  b.reach(hub.bounds, { objective: 'Adapter: Mixed-Socket Hub Roundabout' });

  return b.done({
    id: 'kit_demo',
    title: 'Modular Road Kit Showcase',
    subtitle: '3 Typed Sockets (4/10/16t) · 7 Core Pieces · 4 A->B Adapters',
    intro: 'Finite modular road pieces snapped together with build-time socket type checking',
    theme,
  });
}
