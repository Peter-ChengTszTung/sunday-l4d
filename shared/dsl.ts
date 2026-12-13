// Coordinate-Free Map Authoring DSL (dependency-free, shared/ module).
// Lets humans and agents build non-straight city layouts using:
//   1. Named Nodes (saferoom, plaza, roundabout, prefab, ascii) with directional Ports (north/south/east/west).
//   2. Parametric Edges (street, spline, offset, ramp) that auto-place downstream nodes and enforce
//      structural length caps (straight street <= 30 tiles / 60 m).
//   3. Parametric Edge Attachments (edge.prop(t, side, ...), edge.lamp(t, side), edge.reach(t, ...))
//      that follow curves/bends automatically with zero global (x, z) math.
//   4. ASCII Grid Stamps (stampAscii) with automatic 45° BEVEL corner inference for '/' and '\'.
//   5. First-Class RoadKit Bridge (m.kit(), m.adapter(), m.attach(), m.centerlineOf()) mixing
//      MapDSL nodes/edges with RoadKit modular pieces & A->B adapters under 100% build-time socket checks.
import {
  BEVEL,
  F,
  LevelBuilder,
  WALL,
  type BevelKind,
  type ChapterDef,
  type PropType,
  type Rect,
  type Theme,
} from './level';
import { MapLayout } from './layout';
import type { MedianKind, RoadPreset } from './roads';
import {
  KIT_PIECES,
  KitPiece,
  RoadKit,
  assertSocketMatch,
  registerKitPiece,
  socketOfPreset,
  type KitCenterlineOpts,
  type KitDressingOpts,
  type KitPieceKind,
  type KitPieceSpec,
  type KitPort,
  type KitVerge,
  type RoadSocket,
} from './road-kit';
import { PREFABS, type Rot90 } from './prefabs/index';

export {
  KIT_PIECES,
  KitPiece,
  RoadKit,
  registerKitPiece,
  type KitCenterlineOpts,
  type KitDressingOpts,
  type KitPieceKind,
  type KitPieceSpec,
  type KitPort,
  type KitVerge,
  type RoadSocket,
};

export type DslPropOpts = Parameters<LevelBuilder['prop']>[5];

export type PortDir = 'north' | 'south' | 'east' | 'west';

export interface NodePort {
  readonly node: DslNode;
  readonly dir: PortDir;
  /** Canonical road socket type ('alley' | 'street' | 'avenue') enforced on connect()/kit()/adapter()/attach(). */
  readonly socket: RoadSocket;
  /** World tile coordinate of the port anchor (valid once `node` is placed). */
  x(): number;
  z(): number;
}

/** Unified port accepted across MapDSL and RoadKit bridges. */
export type DslPort = NodePort | KitPort;

/** Built-in or custom registered RoadKit adapter piece kind. */
export type KitAdapterKind =
  | 'taper_ave_st'
  | 't_ave_st'
  | 't_st_alley'
  | 'hub_roundabout'
  | 'lot_entry'
  | (string & {});

/** Reference accepted by `MapDSL.centerlineOf()` / `centerline3DOf()`. */
export type CenterlineRef = string | KitPiece | DslEdge | DslNode;

export function isKitPort(port: DslPort): port is KitPort {
  return 'piece' in port;
}

function resolvePort(port: DslPort): {
  x: number;
  z: number;
  dir: PortDir;
  socket: RoadSocket;
  lv: number;
  id: string;
  label: string;
} {
  if (isKitPort(port)) {
    return {
      x: port.x,
      z: port.z,
      dir: port.dir,
      socket: port.socket,
      lv: port.lv,
      id: port.piece.id,
      label: `${port.piece.id}.${port.name}`,
    };
  }
  return {
    x: port.x(),
    z: port.z(),
    dir: port.dir,
    socket: port.socket,
    lv: port.node.lv,
    id: port.node.id,
    label: `${port.node.id}.${port.dir}`,
  };
}

export type DslNodeSpec =
  | {
      kind: 'saferoom';
      size?: [number, number];
      socket?: RoadSocket;
      sockets?: Partial<Record<PortDir, RoadSocket>>;
      at?: [number, number];
      lv?: number;
      facadeColor?: number;
    }
  | {
      kind: 'plaza';
      size?: [number, number];
      floor?: number;
      centerpiece?: 'fountain' | 'beacon' | 'none';
      bevelCorners?: boolean;
      socket?: RoadSocket;
      sockets?: Partial<Record<PortDir, RoadSocket>>;
      at?: [number, number];
      lv?: number;
      facadeColor?: number;
    }
  | {
      kind: 'roundabout';
      islandRadius?: number;
      ringWidth?: number;
      sidewalkWidth?: number;
      centerpiece?: 'fountain' | 'beacon' | 'park' | 'none';
      bevelCorners?: boolean;
      /** Only generate arms on connected directions (defaults to no extra stub arms). */
      arms?: Partial<Record<PortDir, number>>;
      socket?: RoadSocket;
      sockets?: Partial<Record<PortDir, RoadSocket>>;
      at?: [number, number];
      lv?: number;
    }
  | {
      kind: 'prefab';
      prefab: string;
      rot?: Rot90;
      skin?: string;
      socket?: RoadSocket;
      sockets?: Partial<Record<PortDir, RoadSocket>>;
      at?: [number, number];
      lv?: number;
    }
  | {
      kind: 'ascii';
      /** Multi-line ASCII tile template (see `stampAscii` legend). */
      grid: string;
      socket?: RoadSocket;
      sockets?: Partial<Record<PortDir, RoadSocket>>;
      at?: [number, number];
      lv?: number;
      facadeColor?: number;
    };

export interface DslEdgeSpec {
  id?: string;
  kind: 'street' | 'spline' | 'offset' | 'ramp';
  /** Length in tiles along the port's outward axis (street enforces <= 30 tiles = 60 m). */
  length: number;
  preset?: RoadPreset;
  median?: MedianKind;
  /** Lateral curve peak in tiles for 'spline' (positive = right of travel, negative = left). */
  bend?: number;
  /** Lateral shift in tiles for 'offset' (positive = right of travel, negative = left). */
  shift?: number;
  /** Ramp style when `kind === 'ramp'` (default 'crest'). */
  rampKind?: 'crest' | 'underpass';
  guardrail?: boolean;
  trees?: boolean;
  crosswalks?: boolean;
  signals?: boolean;
}

export interface AsciiStampResult {
  bounds: Rect;
  bevels: number;
  props: number;
}

const DIR_VEC: Record<PortDir, [number, number]> = {
  north: [0, -1],
  south: [0, 1],
  east: [1, 0],
  west: [-1, 0],
};

const RIGHT_VEC: Record<PortDir, [number, number]> = {
  north: [1, 0],
  south: [-1, 0],
  east: [0, 1],
  west: [0, -1],
};

const OPPOSITE: Record<PortDir, PortDir> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

const DEFAULT_FACADE_PALETTE = [
  0xe8d5b7, // warm cream
  0xc9d6df, // slate blue
  0xe5c3b5, // terracotta
  0xd5dfc8, // sage
  0xd9c2a8, // sandstone
  0xd8cce2, // soft lavender
  0xe6d2a2, // ochre
] as const;

function parseAsciiRows(ascii: string): string[] {
  const raw = ascii.split('\n').map((l) => l.replace(/\r$/, ''));
  while (raw.length && raw[0].trim() === '') raw.shift();
  while (raw.length && raw[raw.length - 1].trim() === '') raw.pop();
  if (!raw.length) throw new Error('stampAscii: empty ASCII grid');
  const indent = Math.min(...raw.filter((l) => l.trim().length > 0).map((l) => l.search(/\S/)));
  const stripped = raw.map((l) => l.slice(indent).replace(/\s+$/, ''));
  const w = Math.max(...stripped.map((l) => l.length));
  return stripped.map((l) => l.padEnd(w, '#'));
}

/**
 * Stamp a 2D ASCII tile template onto `LevelBuilder` at `(originX, originZ)`.
 * Legend:
 *   `#` = solid building wall (unchanged)
 *   `/` or `\` = 45° BEVEL wall (corner direction inferred automatically from adjacent walkable tiles!)
 *   `.` = F.ASPHALT, `,` = F.SIDEWALK, `g` = F.GRASS, `c` = F.CONCRETE,
 *   `i` = F.INTERIOR, `s` = F.SAFE, `d` = F.DIRT, `w` = F.WATER
 *   `F` = fountain on F.SIDEWALK, `T` = tree on F.GRASS, `B` = bench on F.SIDEWALK,
 *   `L` = street lamp on F.SIDEWALK, `X` = crate on F.CONCRETE
 */
export function stampAscii(
  b: LevelBuilder,
  originX: number,
  originZ: number,
  ascii: string,
  opts?: { lv?: number; facadeColor?: number },
): AsciiStampResult {
  const rows = parseAsciiRows(ascii);
  const h = rows.length;
  const w = rows[0].length;
  const lv = opts?.lv ?? b.storey;
  const saved = b.storey;

  const isWalkChar = (ch: string) =>
    ch === '.' ||
    ch === ',' ||
    ch === 'g' ||
    ch === 'c' ||
    ch === 'i' ||
    ch === 's' ||
    ch === 'd' ||
    ch === 'F' ||
    ch === 'T' ||
    ch === 'B' ||
    ch === 'L' ||
    ch === 'X';

  const charAt = (rx: number, rz: number) =>
    rz >= 0 && rz < h && rx >= 0 && rx < w ? rows[rz][rx] : '#';

  let bevels = 0;
  let props = 0;

  try {
    b.level(lv);
    // 1. Carve floors
    for (let rz = 0; rz < h; rz++) {
      for (let rx = 0; rx < w; rx++) {
        const ch = rows[rz][rx];
        const tx = originX + rx;
        const tz = originZ + rz;
        if (ch === '.') b.carve(tx, tz, tx, tz, F.ASPHALT);
        else if (ch === ',' || ch === 'F' || ch === 'B' || ch === 'L')
          b.carve(tx, tz, tx, tz, F.SIDEWALK);
        else if (ch === 'g' || ch === 'T') b.carve(tx, tz, tx, tz, F.GRASS);
        else if (ch === 'c' || ch === 'X') b.carve(tx, tz, tx, tz, F.CONCRETE);
        else if (ch === 'i') b.carve(tx, tz, tx, tz, F.INTERIOR);
        else if (ch === 's') b.carve(tx, tz, tx, tz, F.SAFE);
        else if (ch === 'd') b.carve(tx, tz, tx, tz, F.DIRT);
        else if (ch === 'w') b.carve(tx, tz, tx, tz, F.WATER);
      }
    }

    // 2. Infer 45° BEVEL corners for '/' and '\' cells from neighboring walkable tiles
    for (let rz = 0; rz < h; rz++) {
      for (let rx = 0; rx < w; rx++) {
        const ch = rows[rz][rx];
        if (ch !== '/' && ch !== '\\') continue;
        const oN = isWalkChar(charAt(rx, rz - 1));
        const oS = isWalkChar(charAt(rx, rz + 1));
        const oW = isWalkChar(charAt(rx - 1, rz));
        const oE = isWalkChar(charAt(rx + 1, rz));
        let kind: BevelKind = BEVEL.NONE;
        if (ch === '/') {
          if (oS || oE) kind = BEVEL.SE;
          else if (oN || oW) kind = BEVEL.NW;
        } else {
          if (oS || oW) kind = BEVEL.SW;
          else if (oN || oE) kind = BEVEL.NE;
        }
        if (kind !== BEVEL.NONE) {
          b.bevel(originX + rx, originZ + rz, kind, lv);
          bevels++;
        }
      }
    }

    // 3. Place props & lamps (merge 2x2 'F' blocks into a single 2x2 fountain)
    const usedF = new Set<number>();
    for (let rz = 0; rz < h; rz++) {
      for (let rx = 0; rx < w; rx++) {
        const ch = rows[rz][rx];
        const tx = originX + rx;
        const tz = originZ + rz;
        if (ch === 'F') {
          if (usedF.has(rz * w + rx)) continue;
          if (
            rx + 1 < w &&
            rz + 1 < h &&
            rows[rz][rx + 1] === 'F' &&
            rows[rz + 1][rx] === 'F' &&
            rows[rz + 1][rx + 1] === 'F'
          ) {
            usedF.add(rz * w + rx);
            usedF.add(rz * w + rx + 1);
            usedF.add((rz + 1) * w + rx);
            usedF.add((rz + 1) * w + rx + 1);
            b.prop('fountain', tx, tz, 2, 2);
          } else {
            b.prop('fountain', tx, tz, 1, 1);
          }
          props++;
        } else if (ch === 'T') {
          b.prop('tree', tx, tz, 1, 1);
          props++;
        } else if (ch === 'B') {
          b.prop('bench', tx, tz, 1, 1);
          props++;
        } else if (ch === 'X') {
          b.prop('crate', tx, tz, 1, 1);
          props++;
        } else if (ch === 'L') {
          b.lamp(tx + 0.5, tz + 0.5);
        }
      }
    }

    if (opts?.facadeColor !== undefined) {
      b.facadeStyle(
        Math.max(0, originX - 2),
        Math.max(0, originZ - 2),
        Math.min(b.W - 1, originX + w + 1),
        Math.min(b.H - 1, originZ + h + 1),
        { color: opts.facadeColor, storeys: 2 },
      );
    }
  } finally {
    b.level(saved);
  }

  return {
    bounds: { x0: originX, z0: originZ, x1: originX + w - 1, z1: originZ + h - 1, lv },
    bevels,
    props,
  };
}

export class DslNode {
  readonly id: string;
  readonly spec: DslNodeSpec;
  readonly lv: number;
  readonly w: number;
  readonly d: number;
  placed = false;
  cx = 0;
  cz = 0;
  bounds: Rect = { x0: 0, z0: 0, x1: 0, z1: 0, lv: 0 };

  readonly north: NodePort;
  readonly south: NodePort;
  readonly east: NodePort;
  readonly west: NodePort;

  constructor(
    private readonly dsl: MapDSL,
    id: string,
    spec: DslNodeSpec,
  ) {
    this.id = id;
    this.spec = spec;
    this.lv = spec.lv ?? dsl.b.storey;

    if (spec.kind === 'saferoom') {
      [this.w, this.d] = spec.size ?? [10, 10];
    } else if (spec.kind === 'plaza') {
      [this.w, this.d] = spec.size ?? [14, 14];
    } else if (spec.kind === 'roundabout') {
      const r = (spec.islandRadius ?? 3) + (spec.ringWidth ?? 4) + (spec.sidewalkWidth ?? 2);
      this.w = r * 2 + 1;
      this.d = r * 2 + 1;
    } else if (spec.kind === 'prefab') {
      const p = PREFABS.get(spec.prefab);
      if (!p) throw new Error(`Unknown prefab '${spec.prefab}' in DSL node '${id}'`);
      const rot = spec.rot ?? 0;
      const swap = rot === 90 || rot === 270;
      this.w = swap ? p.d : p.w;
      this.d = swap ? p.w : p.d;
    } else {
      const rows = parseAsciiRows(spec.grid);
      this.w = rows[0].length;
      this.d = rows.length;
    }

    const mkPort = (dir: PortDir): NodePort => ({
      node: this,
      dir,
      socket: spec.sockets?.[dir] ?? spec.socket ?? 'street',
      x: () => {
        this.assertPlaced();
        if (dir === 'east') return this.bounds.x1;
        if (dir === 'west') return this.bounds.x0;
        return this.cx;
      },
      z: () => {
        this.assertPlaced();
        if (dir === 'south') return this.bounds.z1;
        if (dir === 'north') return this.bounds.z0;
        return this.cz;
      },
    });
    this.north = mkPort('north');
    this.south = mkPort('south');
    this.east = mkPort('east');
    this.west = mkPort('west');
  }

  private assertPlaced(): void {
    if (!this.placed) {
      throw new Error(
        `DSL node '${this.id}' has not been placed yet (pass 'at' or connect it via m.connect())`,
      );
    }
  }

  /** World tile coordinate offset from this node's center. */
  at(dx: number, dz: number): [number, number] {
    this.assertPlaced();
    return [Math.round(this.cx + dx), Math.round(this.cz + dz)];
  }

  /** Place a prop relative to this node's center. */
  prop(dx: number, dz: number, type: PropType, w = 1, d = 1, opts?: DslPropOpts): this {
    const [tx, tz] = this.at(dx, dz);
    this.dsl.b.prop(type, tx, tz, w, d, opts);
    return this;
  }

  /** Place a floor label at this node's center. */
  label(text: string): this {
    this.assertPlaced();
    this.dsl.b.label(text, this.cx, this.cz);
    return this;
  }

  /** Register a quest `reach` step covering this node's bounds. */
  reach(objective: string): this {
    this.assertPlaced();
    this.dsl.b.reach(this.bounds, { objective });
    return this;
  }

  /** @internal Materialize this node at center `(cx, cz)`. */
  _materializeAt(cx: number, cz: number, colorIdx: number): void {
    const b = this.dsl.b;
    const lay = this.dsl.lay;
    this.cx = Math.round(cx);
    this.cz = Math.round(cz);
    const x0 = this.cx - Math.floor(this.w / 2);
    const z0 = this.cz - Math.floor(this.d / 2);
    const x1 = x0 + this.w - 1;
    const z1 = z0 + this.d - 1;
    this.bounds = { x0, z0, x1, z1, lv: this.lv };
    this.placed = true;

    const saved = b.storey;
    const col =
      ('facadeColor' in this.spec ? this.spec.facadeColor : undefined) ??
      DEFAULT_FACADE_PALETTE[colorIdx % DEFAULT_FACADE_PALETTE.length];

    try {
      b.level(this.lv);
      if (this.spec.kind === 'saferoom') {
        b.carve(x0, z0, x1, z1, F.SAFE);
        b.lamp(this.cx + 0.5, this.cz + 0.5);
        b.facadeStyle(
          Math.max(0, x0 - 2),
          Math.max(0, z0 - 2),
          Math.min(b.W - 1, x1 + 2),
          Math.min(b.H - 1, z1 + 2),
          { color: col, storeys: 2 },
        );
      } else if (this.spec.kind === 'plaza') {
        b.carve(x0, z0, x1, z1, this.spec.floor ?? F.SIDEWALK);
        if (this.spec.bevelCorners ?? true) {
          // Chamfer the plaza's own 4 interior corner cells (clean 45° corners, no concave wall notches)
          b.fill(x0, z0, x0, z0);
          b.bevel(x0, z0, BEVEL.SE, this.lv);
          b.fill(x1, z0, x1, z0);
          b.bevel(x1, z0, BEVEL.SW, this.lv);
          b.fill(x0, z1, x0, z1);
          b.bevel(x0, z1, BEVEL.NE, this.lv);
          b.fill(x1, z1, x1, z1);
          b.bevel(x1, z1, BEVEL.NW, this.lv);
        }
        const cp = this.spec.centerpiece ?? 'fountain';
        if (cp === 'fountain') b.prop('fountain', this.cx - 1, this.cz - 1, 2, 2);
        else if (cp === 'beacon') b.prop('beacon', this.cx, this.cz, 1, 1);
        b.lamp(x0 + 2, z0 + 2);
        b.lamp(x1 - 2, z1 - 2);
        b.facadeStyle(
          Math.max(0, x0 - 2),
          Math.max(0, z0 - 2),
          Math.min(b.W - 1, x1 + 2),
          Math.min(b.H - 1, z1 + 2),
          { color: col, storeys: 2 },
        );
      } else if (this.spec.kind === 'roundabout') {
        const h = lay.roundabout({
          id: this.id,
          cx: this.cx,
          cz: this.cz,
          lv: this.lv,
          islandRadius: this.spec.islandRadius ?? 3,
          ringWidth: this.spec.ringWidth ?? 4,
          sidewalkWidth: this.spec.sidewalkWidth ?? 2,
          centerpiece: this.spec.centerpiece ?? 'fountain',
          bevelCorners: this.spec.bevelCorners ?? true,
          arms: this.spec.arms ?? {},
        });
        this.bounds = h.bounds;
      } else if (this.spec.kind === 'prefab') {
        if (!PREFABS.has(this.spec.prefab)) {
          throw new Error(`Unknown prefab '${this.spec.prefab}' in DSL node '${this.id}'`);
        }
        lay.stamp(this.spec.prefab, {
          x: x0,
          z: z0,
          rot: this.spec.rot ?? 0,
          skin: this.spec.skin,
          as: this.id,
        });
      } else if (this.spec.kind === 'ascii') {
        stampAscii(b, x0, z0, this.spec.grid, { lv: this.lv, facadeColor: col });
      }
    } finally {
      b.level(saved);
    }
  }
}

export class DslEdge {
  readonly id: string;
  readonly samples: readonly [number, number][];
  readonly halfWidth: number;
  readonly lv: number;

  constructor(
    private readonly dsl: MapDSL,
    id: string,
    samples: readonly [number, number][],
    halfWidth: number,
    lv: number,
  ) {
    this.id = id;
    this.samples = samples;
    this.halfWidth = halfWidth;
    this.lv = lv;
  }

  /** Sample position `[tx, tz]` and unit tangent `[dx, dz]` at normalized arc parameter `t` in `[0, 1]`. */
  sample(t: number): { x: number; z: number; dx: number; dz: number; rot: number } {
    const clamped = Math.max(0, Math.min(1, t));
    const idxF = clamped * (this.samples.length - 1);
    const i0 = Math.floor(idxF);
    const i1 = Math.min(this.samples.length - 1, i0 + 1);
    const frac = idxF - i0;
    const x = this.samples[i0][0] + (this.samples[i1][0] - this.samples[i0][0]) * frac;
    const z = this.samples[i0][1] + (this.samples[i1][1] - this.samples[i0][1]) * frac;
    const pA = this.samples[Math.max(0, i0 - 1)];
    const pB = this.samples[Math.min(this.samples.length - 1, i1 + 1)];
    const vx = pB[0] - pA[0];
    const vz = pB[1] - pA[1];
    const len = Math.hypot(vx, vz) || 1;
    const dx = vx / len;
    const dz = vz / len;
    return { x, z, dx, dz, rot: Math.atan2(dx, dz) };
  }

  /**
   * Place a prop parametrically at `t` (0..1) along this edge on `'left' | 'right' | 'center'`.
   * Automatically follows spline curves and aligns rotation to the local road tangent.
   */
  prop(
    t: number,
    side: 'left' | 'right' | 'center',
    type: PropType,
    w = 1,
    d = 1,
    opts?: DslPropOpts,
  ): this {
    const s = this.sample(t);
    // Right normal of (dx, dz) in (x, z) plane is (-dz, dx)
    const sign = side === 'right' ? 1 : side === 'left' ? -1 : 0;
    const lat = sign * Math.max(1.5, this.halfWidth - 1.2);
    const tx = Math.round(s.x - s.dz * lat - w / 2);
    const tz = Math.round(s.z + s.dx * lat - d / 2);
    const b = this.dsl.b;
    const saved = b.storey;
    try {
      b.level(this.lv);
      const ni = this.lv * b.W * b.H + tz * b.W + tx;
      if (tx >= 1 && tz >= 1 && tx + w < b.W - 1 && tz + d < b.H - 1 && !b.solid[ni]) {
        b.prop(type, tx, tz, w, d, { rot: s.rot, ...opts });
      }
    } finally {
      b.level(saved);
    }
    return this;
  }

  /** Place a street lamp parametrically at `t` (0..1) on `'left' | 'right'`. */
  lamp(t: number, side: 'left' | 'right'): this {
    const s = this.sample(t);
    const sign = side === 'right' ? 1 : -1;
    const lat = sign * (this.halfWidth + 0.8);
    this.dsl.b.lamp(s.x - s.dz * lat, s.z + s.dx * lat);
    return this;
  }

  /** Place a floor label at `t` (0..1) along this edge. */
  label(t: number, text: string): this {
    const s = this.sample(t);
    this.dsl.b.label(text, Math.round(s.x), Math.round(s.z));
    return this;
  }

  /** Add a `reach` quest step around `t` (0..1) along this edge. */
  reach(t: number, objective: string): this {
    const s = this.sample(t);
    const cx = Math.round(s.x);
    const cz = Math.round(s.z);
    this.dsl.b.reach(
      { x0: cx - 3, z0: cz - 3, x1: cx + 3, z1: cz + 3, lv: this.lv },
      { objective },
    );
    return this;
  }
}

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
      const x = omt * omt * pStart[0] + 2 * omt * u * curr[0] + u * u * pEnd[0];
      const z = omt * omt * pStart[1] + 2 * omt * u * curr[1] + u * u * pEnd[1];
      out.push([x, z]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export const DSL_MAX_STRAIGHT_TILES = 30;

/**
 * High-level coordinate-free Map DSL wrapping `MapLayout` and `LevelBuilder`.
 */
export class MapDSL {
  readonly b: LevelBuilder;
  readonly lay: MapLayout;
  readonly roadKit: RoadKit;
  readonly nodes = new Map<string, DslNode>();
  readonly edges: DslEdge[] = [];
  private colorSeq = 0;

  constructor(b: LevelBuilder, lay?: MapLayout, roadKit?: RoadKit) {
    this.b = b;
    this.lay = lay ?? new MapLayout(b);
    this.roadKit = roadKit ?? new RoadKit(this.b, this.lay);
  }

  /** Declare a named map node. Pass `at: [cx, cz]` ONLY for the root node; downstream nodes are auto-placed by `connect()` or `attach()`. */
  node(id: string, spec: DslNodeSpec): DslNode {
    if (this.nodes.has(id)) throw new Error(`Duplicate DSL node '${id}'`);
    const n = new DslNode(this, id, spec);
    this.nodes.set(id, n);
    if (spec.at) {
      n._materializeAt(spec.at[0], spec.at[1], this.colorSeq++);
    }
    return n;
  }

  /**
   * Place a root RoadKit modular piece at `(x, z)` facing `dir`, OR snap a modular piece onto any
   * `NodePort` or `KitPort` with 100% build-time socket type checking against `KIT_PIECES`.
   */
  kit(id: string, spec: KitPieceSpec, opts: { x: number; z: number; dir: PortDir }): KitPiece;
  kit(fromPort: DslPort, id: string, spec: KitPieceSpec): KitPiece;
  kit(
    idOrPort: string | DslPort,
    specOrId: KitPieceSpec | string,
    optsOrSpec: { x: number; z: number; dir: PortDir } | KitPieceSpec,
  ): KitPiece {
    if (typeof idOrPort === 'string') {
      return this.roadKit.place(
        idOrPort,
        specOrId as KitPieceSpec,
        optsOrSpec as { x: number; z: number; dir: PortDir },
      );
    }
    const fromPort = idOrPort;
    const id = specOrId as string;
    const spec = optsOrSpec as KitPieceSpec;
    if (isKitPort(fromPort)) {
      return this.roadKit.snap(fromPort, id, spec);
    }
    const meta = KIT_PIECES.get(spec.kind);
    if (!meta) {
      const avail = [...KIT_PIECES.keys()].join(', ');
      throw new Error(`Unknown RoadKit piece kind '${spec.kind}' (registered: ${avail})`);
    }
    const entrySocket = meta.entrySocket(spec, fromPort.dir);
    assertSocketMatch(
      { socket: fromPort.socket, label: `${fromPort.node.id}.${fromPort.dir}` },
      { socket: entrySocket, label: `${id}.in` },
    );
    const [fx, fz] = DIR_VEC[fromPort.dir];
    return this.roadKit.place(
      id,
      { ...spec, lv: spec.lv ?? fromPort.node.lv },
      { x: fromPort.x() + fx, z: fromPort.z() + fz, dir: fromPort.dir },
    );
  }

  /**
   * Insert a typed A->B RoadKit adapter (`taper_ave_st`, `t_ave_st`, `t_st_alley`, `hub_roundabout`,
   * or any custom piece registered with `category: 'adapter'`) onto a `NodePort` or `KitPort`.
   */
  adapter(
    fromPort: DslPort,
    id: string,
    kind: KitAdapterKind,
    opts?: Omit<KitPieceSpec, 'kind'>,
  ): KitPiece {
    const meta = KIT_PIECES.get(kind);
    if (!meta) {
      const adapters = [...KIT_PIECES.values()]
        .filter((m) => m.category === 'adapter')
        .map((m) => m.kind)
        .join(', ');
      throw new Error(`Unknown RoadKit adapter '${kind}' (registered adapters: ${adapters})`);
    }
    if (meta.category !== 'adapter') {
      const adapters = [...KIT_PIECES.values()]
        .filter((m) => m.category === 'adapter')
        .map((m) => m.kind)
        .join(', ');
      throw new Error(
        `RoadKit piece '${kind}' is category '${meta.category}', not an adapter — use m.kit() instead (adapters: ${adapters})`,
      );
    }
    return this.kit(fromPort, id, { ...opts, kind });
  }

  /**
   * Dock a `DslNode` directly flush against a `KitPort` or `NodePort` (0-tile gap) with strict
   * build-time socket compatibility checking. Auto-places `toNode` if not yet placed.
   */
  attach(fromPort: DslPort, toNode: DslNode): DslNode {
    const from = resolvePort(fromPort);
    const oppPort = toNode[OPPOSITE[from.dir]];
    assertSocketMatch(
      { socket: from.socket, label: from.label },
      { socket: oppPort.socket, label: `${toNode.id}.${oppPort.dir}` },
    );
    if (!toNode.placed) {
      let cx = from.x;
      let cz = from.z;
      if (from.dir === 'east') cx = from.x + 1 + Math.floor(toNode.w / 2);
      else if (from.dir === 'west') cx = from.x - toNode.w + Math.floor(toNode.w / 2);
      else if (from.dir === 'south') cz = from.z + 1 + Math.floor(toNode.d / 2);
      else cz = from.z - toNode.d + Math.floor(toNode.d / 2);
      toNode._materializeAt(cx, cz, this.colorSeq++);
    }
    return toNode;
  }

  /**
   * Extract a deduplicated tile-space `[x, z]` centerline track across any ordered mix of
   * RoadKit piece IDs, `KitPiece`s, `DslEdge`s, and `DslNode`s (ready for `b.vehicle(...)`).
   * Supports `KitCenterlineOpts` (`laneOffset`, `arcSteps`, `arcRadius`) matching `RoadKit.centerlineOf`.
   */
  centerlineOf(refs: readonly CenterlineRef[], opts?: KitCenterlineOpts): [number, number][] {
    let pts = this.centerline3DOf(refs).map(([x, z]): [number, number] => [x, z]);
    if (opts?.laneOffset) pts = offsetPolyline2D(pts, opts.laneOffset);
    if (opts?.arcSteps && opts.arcSteps > 0) {
      pts = roundCorners2D(pts, opts.arcSteps, opts.arcRadius ?? 3);
    }
    return pts;
  }

  /**
   * Extract a deduplicated `[tileX, tileZ, lv]` 3D centerline track across any ordered mix of
   * RoadKit piece IDs, `KitPiece`s, `DslEdge`s, and `DslNode`s.
   */
  centerline3DOf(refs: readonly CenterlineRef[]): [number, number, number][] {
    const out: [number, number, number][] = [];
    const pushPt = (x: number, z: number, lv: number) => {
      const prev = out[out.length - 1];
      if (!prev || Math.hypot(x - prev[0], z - prev[1]) > 0.05 || lv !== prev[2]) {
        out.push([x, z, lv]);
      }
    };
    for (const ref of refs) {
      if (typeof ref === 'string') {
        const piece = this.roadKit.pieces.get(ref);
        if (piece) {
          for (const [x, z, lv] of piece.centerline) pushPt(x, z, lv);
          continue;
        }
        const edge = this.edges.find((e) => e.id === ref);
        if (edge) {
          for (const [x, z] of edge.samples) pushPt(x, z, edge.lv);
          continue;
        }
        const node = this.nodes.get(ref);
        if (node) {
          if (!node.placed) {
            throw new Error(`MapDSL.centerlineOf: DSL node '${ref}' has not been placed yet`);
          }
          pushPt(node.cx, node.cz, node.lv);
          continue;
        }
        throw new Error(`MapDSL.centerlineOf: unknown piece/edge/node '${ref}'`);
      }
      if (ref instanceof KitPiece) {
        for (const [x, z, lv] of ref.centerline) pushPt(x, z, lv);
      } else if (ref instanceof DslEdge) {
        for (const [x, z] of ref.samples) pushPt(x, z, ref.lv);
      } else {
        if (!ref.placed) {
          throw new Error(`MapDSL.centerlineOf: DSL node '${ref.id}' has not been placed yet`);
        }
        pushPt(ref.cx, ref.cz, ref.lv);
      }
    }
    return out;
  }

  /**
   * Connect `fromPort` (`NodePort` or `KitPort`) to `toNode` via a road edge, automatically
   * positioning `toNode` downstream if it has not been placed yet.
   * Enforces `length <= 30` tiles on straight `'street'` edges and strict build-time socket matching.
   */
  connect(fromPort: DslPort, toNode: DslNode, spec: DslEdgeSpec): DslEdge {
    const from = resolvePort(fromPort);
    const dir = from.dir;
    const [fx, fz] = DIR_VEC[dir];
    const [rx, rz] = RIGHT_VEC[dir];
    const preset: RoadPreset = spec.preset ?? 'street';
    const edgeSocket = socketOfPreset(preset);
    const halfW = preset === 'highway' || preset === 'avenue' ? 5.5 : preset === 'alley' ? 1.5 : 3;
    const edgeId = spec.id ?? `${from.id}_to_${toNode.id}`;
    const lv = from.lv;

    // Enforce strict build-time socket compatibility at both ends of the edge
    const oppPort = toNode[OPPOSITE[dir]];
    assertSocketMatch(
      { socket: from.socket, label: from.label },
      { socket: edgeSocket, label: `edge '${edgeId}' (${preset})` },
    );
    assertSocketMatch(
      { socket: edgeSocket, label: `edge '${edgeId}' (${preset})` },
      { socket: oppPort.socket, label: `${toNode.id}.${oppPort.dir}` },
    );

    if (spec.kind === 'street' && spec.length > DSL_MAX_STRAIGHT_TILES) {
      throw new Error(
        `DSL edge '${edgeId}' has straight length ${spec.length} tiles (> ${DSL_MAX_STRAIGHT_TILES} max); use 'spline', 'offset', or 'ramp' instead`,
      );
    }

    const startX = from.x;
    const startZ = from.z;
    const shift = spec.kind === 'offset' ? (spec.shift ?? 10) : 0;
    const bend = spec.kind === 'spline' ? (spec.bend ?? 8) : 0;
    const toHalfSpan =
      dir === 'east' || dir === 'west' ? Math.floor(toNode.w / 2) : Math.floor(toNode.d / 2);

    // Auto-place `toNode` downstream if not already placed
    if (!toNode.placed) {
      const endCenterX = startX + fx * (spec.length + toHalfSpan) + rx * shift;
      const endCenterZ = startZ + fz * (spec.length + toHalfSpan) + rz * shift;
      toNode._materializeAt(endCenterX, endCenterZ, this.colorSeq++);
    }

    const endX = oppPort.x();
    const endZ = oppPort.z();

    let samples: [number, number][] = [];

    if (spec.kind === 'spline') {
      // Perpendicular lead-in & lead-out tangent points ensure flush 0° junctions at both node ports
      const lead = Math.min(4, Math.max(2, Math.floor(spec.length * 0.14)));
      const leadInX = startX + fx * lead;
      const leadInZ = startZ + fz * lead;
      const leadOutX = endX - fx * lead;
      const leadOutZ = endZ - fz * lead;
      const mid1X = startX + fx * (spec.length * 0.38) + rx * bend;
      const mid1Z = startZ + fz * (spec.length * 0.38) + rz * bend;
      const mid2X = startX + fx * (spec.length * 0.66) + rx * (bend * 0.72);
      const mid2Z = startZ + fz * (spec.length * 0.66) + rz * (bend * 0.72);
      const h = this.lay.splineRoad({
        id: edgeId,
        lv,
        preset,
        median:
          spec.median ?? (preset === 'highway' || preset === 'avenue' ? 'double-yellow' : 'none'),
        guardrail: spec.guardrail,
        trees: spec.trees,
        points: [
          [startX, startZ],
          [leadInX, leadInZ],
          [mid1X, mid1Z],
          [mid2X, mid2Z],
          [leadOutX, leadOutZ],
          [endX, endZ],
        ],
      });
      samples = h.samples.map(([x, z]) => [x, z]);
    } else if (spec.kind === 'offset') {
      const axis = dir === 'east' || dir === 'west' ? 'x' : 'z';
      const fromCoord = axis === 'x' ? startX : startZ;
      const toCoord = axis === 'x' ? endX : endZ;
      const atA = axis === 'x' ? startZ : startX;
      const atB = axis === 'x' ? endZ : endX;
      const jogAt = Math.round((fromCoord + toCoord) / 2);
      this.lay.offsetJunction({
        id: edgeId,
        lv,
        axis,
        from: fromCoord,
        to: toCoord,
        jogAt,
        atA,
        atB,
        preset,
        cornerPlazas: true,
        crosswalks: spec.crosswalks ?? true,
        signals: spec.signals ?? false,
      });
      samples =
        axis === 'x'
          ? [
              [fromCoord, atA],
              [jogAt, atA],
              [jogAt, atB],
              [toCoord, atB],
            ]
          : [
              [atA, fromCoord],
              [atA, jogAt],
              [atB, jogAt],
              [atB, toCoord],
            ];
    } else if (spec.kind === 'ramp') {
      const axis = dir === 'east' || dir === 'west' ? 'x' : 'z';
      const stepDir: 1 | -1 = (axis === 'x' ? fx : fz) > 0 ? 1 : -1;
      const fromCoord = axis === 'x' ? startX : startZ;
      const atCoord = axis === 'x' ? startZ : startX;
      const approachLen = 3;
      const rampLen = 6;
      const deckLen = Math.max(4, spec.length - approachLen * 2 - rampLen * 2);
      this.lay.roadRamp({
        id: edgeId,
        kind: spec.rampKind ?? 'crest',
        axis,
        from: fromCoord,
        at: atCoord,
        lv,
        dir: stepDir,
        width: 6,
        approachLen,
        rampLen,
        deckLen,
      });
      // Bridge tiny gap to target node port if spec.length slightly exceeded ramp total
      const b = this.b;
      const minX = Math.min(startX, endX);
      const maxX = Math.max(startX, endX);
      const minZ = Math.min(startZ, endZ);
      const maxZ = Math.max(startZ, endZ);
      if (axis === 'x') b.carve(endX - 2, atCoord - 2, endX + 2, atCoord + 2, F.ASPHALT);
      else b.carve(atCoord - 2, endZ - 2, atCoord + 2, endZ + 2, F.ASPHALT);
      samples = [
        [startX, startZ],
        [(minX + maxX) / 2, (minZ + maxZ) / 2],
        [endX, endZ],
      ];
    } else {
      // Short straight street (<= 30 tiles enforced above)
      const axis = dir === 'east' || dir === 'west' ? 'x' : 'z';
      const fromCoord = axis === 'x' ? startX : startZ;
      const toCoord = axis === 'x' ? endX : endZ;
      const atCoord = axis === 'x' ? startZ : startX;
      this.lay.road({
        id: edgeId,
        lv,
        axis,
        from: fromCoord,
        to: toCoord,
        at: atCoord,
        preset,
        median: spec.median,
      });
      samples = [
        [startX, startZ],
        [(startX + endX) / 2, (startZ + endZ) / 2],
        [endX, endZ],
      ];
    }

    const edge = new DslEdge(this, edgeId, samples, halfW, lv);
    this.edges.push(edge);
    return edge;
  }

  /** Stamp an ASCII grid directly relative to a node port. */
  stampAscii(
    originX: number,
    originZ: number,
    ascii: string,
    opts?: { lv?: number; facadeColor?: number },
  ): AsciiStampResult {
    return stampAscii(this.b, originX, originZ, ascii, opts);
  }
}

/**
 * Self-contained mini-chapter built 100% with `MapDSL` (only ONE root coordinate `at: [18, 22]`;
 * every downstream roundabout, curved spline avenue, staggered street, ASCII 45° courtyard,
 * hill crest, prop, and quest step is placed relatively with zero manual coordinate math).
 * Preview via `/tools/level.html?dsl=demo` and verified by `scripts/check-dsl.ts`.
 */
export function buildDslDemoChapter(theme?: Theme): ChapterDef {
  const b = new LevelBuilder(140, 130, 2);
  b.walls(0, 0, 139, 129, WALL.BUILDING, 8.4);

  const m = new MapDSL(b);

  // Only ONE root coordinate in the entire map! Everything else is chained relatively.
  const safe = m.node('safe_start', {
    kind: 'plaza',
    size: [10, 10],
    floor: F.CONCRETE,
    centerpiece: 'none',
    at: [16, 24],
    facadeColor: 0xe8d5b7,
  });
  const circle = m.node('central_circle', {
    kind: 'roundabout',
    islandRadius: 3,
    ringWidth: 4,
    sidewalkWidth: 2,
    centerpiece: 'fountain',
    arms: { west: 2, east: 2 },
  });
  const garden = m.node('ascii_courtyard', {
    kind: 'ascii',
    facadeColor: 0xd5dfc8,
    grid: `
      ###/..........\\###
      ##/..,,,,,,,,..\\##
      #/..,gggggggg,..\\#
      #...gT,,,,,,Tg...#
      ....g,,gggg,,g...#
      ....g,,gFFg,,g...#
      ....g,,gFFg,,g...#
      ....g,,gggg,,g...#
      ....gT,,,,,,Tg...#
      ....,,,,,,,,,,...#
      #\\..............##
      ##\\............/##
      ###\\........../###
      ####..........####
    `,
  });
  const midPlaza = m.node('mid_plaza', {
    kind: 'plaza',
    size: [14, 14],
    centerpiece: 'beacon',
    facadeColor: 0xe5c3b5,
  });
  const finale = m.node('finale_plaza', {
    kind: 'plaza',
    size: [16, 14],
    floor: F.CONCRETE,
    centerpiece: 'fountain',
    facadeColor: 0xc9d6df,
  });

  // 1. Curved spline street from Start Plaza -> Roundabout (6-tile width matches roundabout arm cleanly)
  const e1 = m.connect(safe.east, circle, {
    kind: 'spline',
    length: 30,
    bend: 14,
    preset: 'street',
    median: 'double-yellow',
  });
  e1.prop(0.35, 'right', 'van', 1, 3, { look: 'van_kit', skin: 'dreamwell' });
  e1.prop(0.68, 'left', 'car', 1, 2, { look: 'car_kit', skin: 'taxi' });
  e1.label(0.5, 'DSL SPLINE AVE');

  // 2. Staggered offset T-junction from Roundabout east -> ASCII 45° Courtyard
  const e2 = m.connect(circle.east, garden, {
    kind: 'offset',
    length: 30,
    shift: 10,
    preset: 'street',
    crosswalks: true,
  });
  e2.label(0.5, 'DSL OFFSET ST');

  // 3. Curved spline south from ASCII Courtyard -> Mid Plaza
  const e3 = m.connect(garden.south, midPlaza, {
    kind: 'spline',
    length: 28,
    bend: 13,
    preset: 'street',
  });
  e3.prop(0.5, 'right', 'van', 1, 3, { look: 'van_kit', skin: 'police' });
  e3.label(0.5, 'DSL CURVE SOUTH');

  // 4. Hill crest ramp west from Mid Plaza -> Finale Plaza
  const e4 = m.connect(midPlaza.west, finale, {
    kind: 'ramp',
    rampKind: 'crest',
    length: 26,
  });
  e4.label(0.5, 'DSL HILL CREST');

  // 5. Hybrid RoadKit bridge right off Finale Plaza south (90° turn off the hill crest!):
  //    Street->Alley A->B adapter -> Service Alley branch + Suburban Cul-de-Sac turnaround
  const alleyT = m.adapter(finale.south, 'dsl_kit_st_alley', 't_st_alley', {
    turn: 'right',
    dressing: { lamps: true, crosswalks: true },
  });
  const culDeSac = m.kit(alleyT.port('out'), 'dsl_kit_cul_de_sac', {
    kind: 'cul_de_sac',
    socket: 'street',
    dressing: { lamps: true, trees: true },
  });
  const serviceAlley = m.kit(alleyT.port('branch'), 'dsl_kit_alley', {
    kind: 'straight',
    socket: 'alley',
  });
  culDeSac.prop(0.5, -3.5, 'bench', 1, 1);

  // Labels & quest steps — zero hardcoded coordinates!
  safe.label('DSL START PLAZA');
  circle.label('DSL ROUNDABOUT');
  garden.label('ASCII 45° COURTYARD');
  midPlaza.label('MID PLAZA');
  finale.label('FINALE PLAZA');
  b.label(
    'KIT CUL-DE-SAC',
    Math.round((culDeSac.bounds.x0 + culDeSac.bounds.x1) / 2),
    Math.round((culDeSac.bounds.z0 + culDeSac.bounds.z1) / 2),
  );
  b.label(
    'KIT ALLEY',
    Math.round((serviceAlley.bounds.x0 + serviceAlley.bounds.x1) / 2),
    Math.round((serviceAlley.bounds.z0 + serviceAlley.bounds.z1) / 2),
  );

  b.start([safe.at(0, 0)]);
  e1.reach(0.5, 'Follow Curved Spline Avenue');
  circle.reach('Cross Octagonal Roundabout');
  garden.reach('Traverse ASCII 45° Courtyard');
  midPlaza.reach('Reach Mid Plaza');
  finale.reach('Reach Finale Plaza over Hill Crest');
  b.reach(culDeSac.bounds, { objective: 'Reach RoadKit Cul-de-Sac via St->Alley Adapter' });

  return b.done({
    id: 'dsl_demo',
    title: 'Coordinate-Free DSL Showcase',
    subtitle: '1 root anchor · Topology + Parametric Edges + ASCII 45° + RoadKit Bridge',
    intro: 'Mini-chapter authored with MapDSL + RoadKit (zero downstream global coordinates)',
    theme,
  });
}
