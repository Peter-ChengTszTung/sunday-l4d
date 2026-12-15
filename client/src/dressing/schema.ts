// Declarative Set-Dressing Kit schema (non-colliding, zero-draw-call chunk-batched atmosphere).
// Kits are referenced by name via `AreaStyleZone.dressing` (`b.areaStyle(..., area, dressing)` or `MapLayout.zone(..., { dressing })`).

export type DressColorRef = number | `$${string}`;
export type DressOutline = 'none' | 'box' | 'smooth';
export type DressMount = 'floor' | 'wall' | 'scatter';

export interface DressPart {
  id?: string;
  kind: 'box' | 'cyl' | 'cone' | 'dome' | 'ball' | 'sheet' | 'glow';
  /** Local position in metres. Floor/scatter items sit on y=0; wall items mount flush to z=0 facing +Z. */
  at: [number, number, number];
  /**
   * Dimensions in metres:
   * - `box` / `glow`: [sx, sy, sz]
   * - `cyl` / `cone`: [radius, height] or [rx, height, rz]
   * - `dome` / `ball`: [radius] or [rx, ry, rz]
   * - `sheet`: [width, height] (thin card on XY plane at `at`, facing +Z)
   */
  size: [number] | [number, number] | [number, number, number];
  /** Optional Euler rotation in degrees [rx, ry, rz]. */
  rot?: [number, number, number];
  color: DressColorRef;
  /** Outline style (default: 'box' for box/cyl/cone, 'smooth' for dome/ball, 'none' for sheet/glow). */
  outline?: DressOutline;
  /** Mirror across local X = 0 to avoid duplicating symmetric details. */
  mirrorX?: boolean;
}

export interface DressItemDef {
  id: string;
  mount: DressMount;
  /** Default semantic palette slots; overridden by kit slots. */
  slots?: Record<string, number>;
  parts: DressPart[];
}

export interface WallRule {
  item: string;
  /** Probability 0..1 per eligible wall face (default 0.25). */
  chance?: number;
  /** Minimum visible wall height in metres (default 2.4). */
  minHeight?: number;
  /** Minimum tile spacing along the same wall run (default 2). */
  spacing?: number;
  /** Vertical mount offset in metres (default 0). */
  yOffset?: number;
}

export interface EdgeRule {
  item: string;
  /** Probability 0..1 per eligible wall-adjacent floor cell (default 0.18). */
  chance?: number;
  /** Distance from the backing wall into the room in metres (default 0.34). */
  inset?: number;
  /** Minimum Manhattan tile spacing from other edge items (default 2). */
  spacing?: number;
}

export interface IslandRule {
  item: string;
  /** Target count of placements per zone (default 2). */
  count?: number;
  /** Minimum clear tiles from walls on all 4 sides (default 1). */
  minWallDist?: number;
}

export interface ScatterRule {
  item: string;
  /** Probability 0..1 per eligible open floor tile (default 0.16). */
  chance?: number;
  /** Optional palette tint cycle overriding the item's `primary` slot. */
  tints?: DressColorRef[];
}

// Room infrastructure runs in wall coordinates, at two-metre intervals.
// Optional fields keep simple, open-air and legacy kits lightweight.
export type Eaves = 'duct' | 'supply' | 'steam' | null;
export type WallService = 'clock' | 'meter' | 'reel' | 'exhaust' | 'shirt' | 'towels';
export type Panel = keyof typeof import('../realism/ephemera').EPHEMERA;
type MountPlan = Record<number, Panel | WallService>;
export interface ServicePlan {
  /** Along the west, east, north and south walls respectively. */
  runs?: [Eaves, Eaves, Eaves, Eaves];
  fittings: WallService[];
  signs: Panel[];
  /** Landmark boards and fittings on the long walls (north, south). */
  focus?: [Panel | WallService, Panel | WallService];
  /** Adjacent panels, indexed by tile offset from the middle of each wall. */
  bays?: [west: MountPlan, east: MountPlan, north: MountPlan, south: MountPlan];
  density?: number;
}
export interface DressingKit {
  id: string;
  services?: ServicePlan;
  /** Inherit rules and slots from another DressingKit. */
  extends?: string;
  /** Global density multiplier for this kit (default 1). */
  density?: number;
  /** Semantic color slots merged over base kit and item defaults. */
  slots?: Record<string, number>;
  walls?: WallRule[];
  edges?: EdgeRule[];
  islands?: IslandRule[];
  scatter?: ScatterRule[];
}

export interface ResolvedDressingKit {
  services?: ServicePlan;
  id: string;
  density: number;
  slots: Record<string, number>;
  walls: WallRule[];
  edges: EdgeRule[];
  islands: IslandRule[];
  scatter: ScatterRule[];
}
