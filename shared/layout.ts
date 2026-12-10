// Semantic Zone / Anchor Map Layout DSL over LevelBuilder & BuildingPrefabs.
// Lets agents author maps with named zones, relative placement (`eastOf`, `southOf`, `above`),
// corridors, and stamped prefabs—so resizing or shifting a zone automatically updates attached anchors.
import { F, type Door, type LevelBuilder, type Rect } from './level';
import {
  rotatedSize,
  stampPrefab,
  PREFABS,
  type Rot90,
  type StampOpts,
  type StampResult,
} from './prefabs';
import {
  buildIntersection,
  buildParkingDeck,
  buildRoad,
  type IntersectionOpts,
  type ParkingDeckSpec,
  type RoadHandle,
  type RoadSpec,
} from './roads';
import { furnishRoom, type FurnishOpts, type FurnishResult } from './rooms';
import {
  buildAlley,
  buildElevatedDeck,
  buildPark,
  buildPlaza,
  type AlleySpec,
  type ElevatedDeckSpec,
  type ParkSpec,
  type PlazaSpec,
} from './sites';

export interface ZoneHandle extends Rect {
  id: string;
  lv: number;
  w: number;
  d: number;
  cx: number;
  cz: number;
}

export type Align = 'start' | 'center' | 'end';

export interface ZoneSpec {
  w: number;
  d: number;
  lv?: number;
  floor: number;
  /** Absolute origin (used when no relative anchor is given). */
  x?: number;
  z?: number;
  /** Place relative to an existing ZoneHandle. */
  eastOf?: ZoneHandle;
  westOf?: ZoneHandle;
  southOf?: ZoneHandle;
  northOf?: ZoneHandle;
  above?: ZoneHandle;
  /** Tile gap between the reference zone and this zone (default 0). */
  gap?: number;
  /** Cross-axis alignment relative to the reference zone (default 'start'). */
  align?: Align;
  /** Optional explicit interior AreaStyle name (avoids areas.ts regexes). */
  area?: string;
  dressing?: string;
}

export type CornerSlot =
  | 'center'
  | 'north'
  | 'south'
  | 'east'
  | 'west'
  | 'north-west'
  | 'north-east'
  | 'south-west'
  | 'south-east';

export interface LayoutStampOpts extends Omit<StampOpts, 'x' | 'z'> {
  x?: number;
  z?: number;
  /** Place inside a zone at a named corner/edge or center. */
  inside?: ZoneHandle;
  at?: CornerSlot;
  /** Margin [dx, dz] in tiles from the zone edge when using `inside`. */
  inset?: [number, number];
  /** Optional namespace prefix for registered room/anchor handles. */
  as?: string;
}

function alignStart(refStart: number, refLen: number, len: number, align: Align): number {
  if (align === 'center') return Math.round(refStart + (refLen - len) / 2);
  if (align === 'end') return refStart + refLen - len;
  return refStart;
}

export class MapLayout {
  readonly zones = new Map<string, ZoneHandle>();
  readonly roads = new Map<string, RoadHandle>();
  readonly anchors = new Map<string, { x: number; z: number; lv: number }>();
  readonly doors = new Map<string, number>();

  constructor(readonly b: LevelBuilder) {}

  /** Carve a named rectangular zone using absolute or relative coordinates. */
  zone(id: string, spec: ZoneSpec): ZoneHandle {
    const gap = spec.gap ?? 0;
    const align = spec.align ?? 'start';
    let x0 = spec.x ?? 0;
    let z0 = spec.z ?? 0;
    let lv = spec.lv ?? this.b.storey;

    if (spec.eastOf) {
      x0 = spec.eastOf.x1 + 1 + gap;
      z0 = alignStart(spec.eastOf.z0, spec.eastOf.d, spec.d, align);
      lv = spec.lv ?? spec.eastOf.lv;
    } else if (spec.westOf) {
      x0 = spec.westOf.x0 - gap - spec.w;
      z0 = alignStart(spec.westOf.z0, spec.westOf.d, spec.d, align);
      lv = spec.lv ?? spec.westOf.lv;
    } else if (spec.southOf) {
      z0 = spec.southOf.z1 + 1 + gap;
      x0 = alignStart(spec.southOf.x0, spec.southOf.w, spec.w, align);
      lv = spec.lv ?? spec.southOf.lv;
    } else if (spec.northOf) {
      z0 = spec.northOf.z0 - gap - spec.d;
      x0 = alignStart(spec.northOf.x0, spec.northOf.w, spec.w, align);
      lv = spec.lv ?? spec.northOf.lv;
    } else if (spec.above) {
      x0 = alignStart(spec.above.x0, spec.above.w, spec.w, align);
      z0 = alignStart(spec.above.z0, spec.above.d, spec.d, align);
      lv = spec.lv ?? spec.above.lv + 1;
    }

    const x1 = x0 + spec.w - 1;
    const z1 = z0 + spec.d - 1;
    const saved = this.b.storey;
    this.b.level(lv);
    this.b.carve(x0, z0, x1, z1, spec.floor);
    if (spec.area || spec.dressing)
      this.b.areaStyle(x0, z0, x1, z1, spec.area ?? 'none', spec.dressing);
    this.b.level(saved);

    const handle: ZoneHandle = {
      id,
      lv,
      x0,
      z0,
      x1,
      z1,
      w: spec.w,
      d: spec.d,
      cx: (x0 + x1 + 1) / 2,
      cz: (z0 + z1 + 1) / 2,
    };
    this.zones.set(id, handle);
    this.anchors.set(`${id}.center`, { x: handle.cx, z: handle.cz, lv });
    return handle;
  }

  /** Carve a straight corridor connecting two same-storey zones, with an optional door in the middle. */
  connect(
    a: ZoneHandle,
    bZone: ZoneHandle,
    opts: {
      width?: number;
      floor?: number;
      door?: Door['kind'];
      doorName?: string;
      label?: string;
    } = {},
  ): { rect: Rect; doorId?: number } {
    const w = opts.width ?? 3;
    const floor = opts.floor ?? F.CONCRETE;
    const lv = a.lv;
    const saved = this.b.storey;
    this.b.level(lv);

    let rect: Rect;
    let doorRect: Rect | null = null;
    const horiz = Math.abs(a.cx - bZone.cx) >= Math.abs(a.cz - bZone.cz);

    if (horiz) {
      const left = a.x1 < bZone.x0 ? a : bZone;
      const right = left === a ? bZone : a;
      const x0 = Math.min(left.x1, right.x0);
      const x1 = Math.max(left.x1, right.x0);
      const zMid = Math.round((Math.max(left.z0, right.z0) + Math.min(left.z1, right.z1)) / 2);
      const z0 = zMid - Math.floor(w / 2);
      const z1 = z0 + w - 1;
      rect = { x0, z0, x1, z1, lv };
      this.b.carve(x0, z0, x1, z1, floor);
      if (opts.door) {
        const mx = Math.floor((x0 + x1) / 2);
        doorRect = { x0: mx, z0, x1: mx, z1, lv };
      }
    } else {
      const top = a.z1 < bZone.z0 ? a : bZone;
      const bot = top === a ? bZone : a;
      const z0 = Math.min(top.z1, bot.z0);
      const z1 = Math.max(top.z1, bot.z0);
      const xMid = Math.round((Math.max(top.x0, bot.x0) + Math.min(top.x1, bot.x1)) / 2);
      const x0 = xMid - Math.floor(w / 2);
      const x1 = x0 + w - 1;
      rect = { x0, z0, x1, z1, lv };
      this.b.carve(x0, z0, x1, z1, floor);
      if (opts.door) {
        const mz = Math.floor((z0 + z1) / 2);
        doorRect = { x0, z0: mz, x1, z1: mz, lv };
      }
    }

    let doorId: number | undefined;
    if (opts.door && doorRect) {
      doorId = this.b.door(
        doorRect.x0,
        doorRect.z0,
        doorRect.x1,
        doorRect.z1,
        opts.door,
        opts.label,
      );
      if (opts.doorName) this.doors.set(opts.doorName, doorId);
    }

    this.b.level(saved);
    return { rect, doorId };
  }

  /** Stamp a BuildingPrefab at absolute coords or relative to a zone, registering its anchors and doors. */
  stamp(prefabId: string, opts: LayoutStampOpts): StampResult {
    const prefab = PREFABS.get(prefabId);
    if (!prefab) throw new Error(`Unknown BuildingPrefab '${prefabId}'`);
    const rot: Rot90 = opts.rot ?? 0;
    const { w: rw, d: rd } = rotatedSize(prefab.w, prefab.d, rot);

    let x = opts.x ?? 0;
    let z = opts.z ?? 0;
    let lv = opts.lv ?? this.b.storey;

    if (opts.inside) {
      const zn = opts.inside;
      const [ix, iz] = opts.inset ?? [0, 0];
      const slot = opts.at ?? 'center';
      lv = opts.lv ?? zn.lv;
      if (slot.includes('west')) x = zn.x0 + ix;
      else if (slot.includes('east')) x = zn.x1 - rw + 1 - ix;
      else x = Math.round(zn.x0 + (zn.w - rw) / 2);

      if (slot.includes('north')) z = zn.z0 + iz;
      else if (slot.includes('south')) z = zn.z1 - rd + 1 - iz;
      else z = Math.round(zn.z0 + (zn.d - rd) / 2);
    }

    const res = stampPrefab(this.b, prefabId, { ...opts, x, z, lv });
    const ns = opts.as ?? prefabId;
    for (const [k, a] of Object.entries(res.anchors)) this.anchors.set(`${ns}.${k}`, a);
    for (const [k, id] of Object.entries(res.doors)) this.doors.set(`${ns}.${k}`, id);
    return res;
  }

  /** Build a grid-native road (sidewalks, markings, crosswalks, signals, lamps, traffic) and register it. */
  road(spec: RoadSpec): RoadHandle {
    const h = buildRoad(this.b, spec);
    this.roads.set(spec.id, h);
    this.anchors.set(`${spec.id}.start`, {
      x: spec.axis === 'z' ? spec.at + 0.5 : h.from + 0.5,
      z: spec.axis === 'z' ? h.from + 0.5 : spec.at + 0.5,
      lv: h.lv,
    });
    this.anchors.set(`${spec.id}.end`, {
      x: spec.axis === 'z' ? spec.at + 0.5 : h.to + 0.5,
      z: spec.axis === 'z' ? h.to + 0.5 : spec.at + 0.5,
      lv: h.lv,
    });
    return h;
  }

  /** Build a 4-way or T intersection joining two orthogonal roads. */
  intersection(a: RoadHandle, c: RoadHandle, opts?: IntersectionOpts): Rect {
    return buildIntersection(this.b, a, c, opts);
  }

  /** Build a structured parking deck with aligned bays, pillars, drive aisle, and parked cars. */
  parkingDeck(spec: ParkingDeckSpec): Rect {
    return buildParkingDeck(this.b, spec);
  }

  /** Furnish a carved zone or room Rect using a declarative RoomKit. */
  furnish(rect: Rect, kitId: string, opts?: FurnishOpts): FurnishResult {
    return furnishRoom(this.b, rect, kitId, opts);
  }

  /** Build a civic plaza with optional centerpiece, perimeter benches/trees, and tactical cover ring. */
  plaza(spec: PlazaSpec): Rect {
    return buildPlaza(this.b, spec);
  }

  /** Build a service alley with alternating wall-tucked cover, Brute lane, and alley dressing. */
  alley(spec: AlleySpec): Rect {
    return buildAlley(this.b, spec);
  }

  /** Build a green park with paved cross-paths, quadrant foliage, benches, and park dressing. */
  park(spec: ParkSpec): Rect {
    return buildPark(this.b, spec);
  }

  /** Build an elevated deck / pier / viaduct with automatic open-air railings and under-deck pillars. */
  elevatedDeck(spec: ElevatedDeckSpec): Rect {
    return buildElevatedDeck(this.b, spec);
  }

  /** Register a named world anchor. */
  anchor(
    name: string,
    x: number,
    z: number,
    lv = this.b.storey,
  ): { x: number; z: number; lv: number } {
    const pt = { x, z, lv };
    this.anchors.set(name, pt);
    return pt;
  }
}
