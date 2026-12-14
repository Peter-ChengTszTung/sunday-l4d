// Semantic Zone / Anchor Map Layout DSL over LevelBuilder & BuildingPrefabs.
// Lets agents author maps with named zones, relative placement (`eastOf`, `southOf`, `above`),
// corridors, and stamped prefabs—so resizing or shifting a zone automatically updates attached anchors.
import {
  F,
  type AreaStyleName,
  type Door,
  type DressingKitId,
  type LevelBuilder,
  type Rect,
} from './level';
import {
  rotatedSize,
  stampPrefab,
  PREFABS,
  type Rot90,
  type StampOpts,
  type StampResult,
} from './prefabs';
import {
  buildGarageRamp,
  buildIntersection,
  buildOffsetJunction,
  buildParkingDeck,
  buildParkingGarage,
  buildRoad,
  buildRoadBend,
  buildRoadRamp,
  buildRoundabout,
  buildTerminatedStreet,
  type GarageRampSpec,
  type IntersectionOpts,
  type OffsetJunctionHandle,
  type OffsetJunctionSpec,
  type ParkingDeckSpec,
  type ParkingGarageHandle,
  type ParkingGarageSpec,
  type RoadBendHandle,
  type RoadBendSpec,
  type RoadHandle,
  type RoadRampHandle,
  type RoadRampSpec,
  type RoadSpec,
  type RoundaboutHandle,
  type RoundaboutSpec,
  type TerminatedStreetHandle,
  type TerminatedStreetSpec,
} from './roads';
import { planDistrict, type DistrictPlanResult, type DistrictPlanSpec } from './planner';
import { buildSplineRoad, type SplineRoadHandle, type SplineRoadSpec } from './spline-roads';
import { buildTownhouseRow, type TownhouseRowSpec } from './dual-grid';
import { furnishRoom, type FurnishOpts, type FurnishResult, type RoomKitId } from './rooms';
import {
  buildAlley,
  buildCanalQuay,
  buildElevatedDeck,
  buildPark,
  buildPlaza,
  buildRailEmbankment,
  buildUnderpassTunnel,
  buildViaductBridge,
  type AlleySpec,
  type CanalQuayHandle,
  type CanalQuaySpec,
  type ElevatedDeckSpec,
  type ParkSpec,
  type PlazaSpec,
  type RailEmbankmentSpec,
  type UnderpassTunnelHandle,
  type UnderpassTunnelSpec,
  type ViaductBridgeSpec,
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
  area?: AreaStyleName;
  dressing?: DressingKitId;
  /** Suppress indoor ceiling/pendant generation over outdoor F.WOOD decks/bridges. */
  openSky?: boolean;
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

  private registerZone(id: string, r: Rect, lv: number): ZoneHandle {
    const x0 = Math.min(r.x0, r.x1);
    const z0 = Math.min(r.z0, r.z1);
    const x1 = Math.max(r.x0, r.x1);
    const z1 = Math.max(r.z0, r.z1);
    const handle: ZoneHandle = {
      id,
      lv,
      x0,
      z0,
      x1,
      z1,
      w: x1 - x0 + 1,
      d: z1 - z0 + 1,
      cx: (x0 + x1 + 1) / 2,
      cz: (z0 + z1 + 1) / 2,
    };
    this.zones.set(id, handle);
    this.anchors.set(`${id}.center`, { x: handle.cx, z: handle.cz, lv });
    return handle;
  }

  /** Carve a named rectangular zone using absolute or relative coordinates. */
  zone(id: string, spec: ZoneSpec): ZoneHandle {
    if (!(spec.w >= 1 && spec.d >= 1)) {
      throw new Error(
        `MapLayout.zone('${id}') requires w >= 1 and d >= 1 (got ${spec.w}x${spec.d})`,
      );
    }
    const relCount =
      Number(Boolean(spec.eastOf)) +
      Number(Boolean(spec.westOf)) +
      Number(Boolean(spec.southOf)) +
      Number(Boolean(spec.northOf)) +
      Number(Boolean(spec.above));
    if (relCount > 1) {
      throw new Error(`MapLayout.zone('${id}') accepts at most one relative anchor`);
    }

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
    try {
      this.b.level(lv);
      this.b.carve(x0, z0, x1, z1, spec.floor);
      if (spec.area || spec.dressing || spec.openSky)
        this.b.areaStyle(
          x0,
          z0,
          x1,
          z1,
          spec.area ?? 'none',
          spec.dressing,
          spec.openSky ? { openSky: true } : undefined,
        );
    } finally {
      this.b.level(saved);
    }

    return this.registerZone(id, { x0, z0, x1, z1, lv }, lv);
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
    if (a.lv !== bZone.lv) {
      throw new Error(
        `MapLayout.connect('${a.id}', '${bZone.id}') requires same storey (${a.lv} !== ${bZone.lv})`,
      );
    }
    const w = opts.width ?? 3;
    if (w < 1) throw new Error(`MapLayout.connect width must be >= 1 (got ${w})`);
    const floor = opts.floor ?? F.CONCRETE;
    const lv = a.lv;
    const saved = this.b.storey;

    try {
      this.b.level(lv);
      let rect: Rect;
      let doorRect: Rect | null = null;
      const overlapZ0 = Math.max(a.z0, bZone.z0);
      const overlapZ1 = Math.min(a.z1, bZone.z1);
      const overlapX0 = Math.max(a.x0, bZone.x0);
      const overlapX1 = Math.min(a.x1, bZone.x1);
      const hasZOverlap = overlapZ0 <= overlapZ1;
      const hasXOverlap = overlapX0 <= overlapX1;

      const horiz =
        hasZOverlap && !hasXOverlap
          ? true
          : !hasZOverlap && hasXOverlap
            ? false
            : Math.abs(a.cx - bZone.cx) >= Math.abs(a.cz - bZone.cz);

      if (horiz) {
        const left = a.cx <= bZone.cx ? a : bZone;
        const right = left === a ? bZone : a;
        const gap = right.x0 - left.x1 - 1;
        const x0 = gap >= 1 ? left.x1 + 1 : Math.min(left.x1, right.x0);
        const x1 = gap >= 1 ? right.x0 - 1 : Math.max(left.x1, right.x0);
        const spanZ0 = hasZOverlap ? overlapZ0 : Math.min(left.z1, right.z1);
        const spanZ1 = hasZOverlap ? overlapZ1 : Math.max(left.z0, right.z0);
        const effW = hasZOverlap ? Math.min(w, spanZ1 - spanZ0 + 1) : w;
        const zMid = Math.round((spanZ0 + spanZ1) / 2);
        let z0 = zMid - Math.floor(effW / 2);
        let z1 = z0 + effW - 1;
        if (hasZOverlap) {
          if (z0 < spanZ0) {
            z0 = spanZ0;
            z1 = z0 + effW - 1;
          }
          if (z1 > spanZ1) {
            z1 = spanZ1;
            z0 = z1 - effW + 1;
          }
        }
        rect = { x0, z0, x1, z1, lv };
        if (gap >= 1) {
          this.b.carve(x0, z0, x1, z1, floor);
        } else if (!hasZOverlap) {
          // Diagonal L-corridor fallback: vertical bridge from left to zMid then horizontal to right
          const bx = Math.round(left.cx);
          this.b.carve(bx, Math.min(left.z1, z0), bx + effW - 1, Math.max(left.z0, z1), floor);
          this.b.carve(Math.min(bx, right.x0), z0, Math.max(bx, right.x1), z1, floor);
        }
        if (opts.door) {
          const mx = Math.floor((x0 + x1) / 2);
          doorRect = { x0: mx, z0, x1: mx, z1, lv };
        }
      } else {
        const top = a.cz <= bZone.cz ? a : bZone;
        const bot = top === a ? bZone : a;
        const gap = bot.z0 - top.z1 - 1;
        const z0 = gap >= 1 ? top.z1 + 1 : Math.min(top.z1, bot.z0);
        const z1 = gap >= 1 ? bot.z0 - 1 : Math.max(top.z1, bot.z0);
        const spanX0 = hasXOverlap ? overlapX0 : Math.min(top.x1, bot.x1);
        const spanX1 = hasXOverlap ? overlapX1 : Math.max(top.x0, bot.x0);
        const effW = hasXOverlap ? Math.min(w, spanX1 - spanX0 + 1) : w;
        const xMid = Math.round((spanX0 + spanX1) / 2);
        let x0 = xMid - Math.floor(effW / 2);
        let x1 = x0 + effW - 1;
        if (hasXOverlap) {
          if (x0 < spanX0) {
            x0 = spanX0;
            x1 = x0 + effW - 1;
          }
          if (x1 > spanX1) {
            x1 = spanX1;
            x0 = x1 - effW + 1;
          }
        }
        rect = { x0, z0, x1, z1, lv };
        if (gap >= 1) {
          this.b.carve(x0, z0, x1, z1, floor);
        } else if (!hasXOverlap) {
          const bz = Math.round(top.cz);
          this.b.carve(Math.min(top.x1, x0), bz, Math.max(top.x0, x1), bz + effW - 1, floor);
          this.b.carve(x0, Math.min(bz, bot.z0), x1, Math.max(bz, bot.z1), floor);
        }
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

      return { rect, doorId };
    } finally {
      this.b.level(saved);
    }
  }

  /** Stamp a BuildingPrefab at absolute coords or relative to a zone, registering its rooms, anchors, and doors. */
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
      if (rw > zn.w || rd > zn.d) {
        throw new Error(
          `Prefab '${prefabId}' (${rw}x${rd}) does not fit inside zone '${zn.id}' (${zn.w}x${zn.d})`,
        );
      }
      if (slot.includes('west')) x = zn.x0 + ix;
      else if (slot.includes('east')) x = zn.x1 - rw + 1 - ix;
      else x = Math.round(zn.x0 + (zn.w - rw) / 2);

      if (slot.includes('north')) z = zn.z0 + iz;
      else if (slot.includes('south')) z = zn.z1 - rd + 1 - iz;
      else z = Math.round(zn.z0 + (zn.d - rd) / 2);

      // Clamp to stay inside the zone bounds
      x = Math.max(zn.x0, Math.min(zn.x1 - rw + 1, x));
      z = Math.max(zn.z0, Math.min(zn.z1 - rd + 1, z));
    }

    const res = stampPrefab(this.b, prefabId, { ...opts, x, z, lv });
    const ns = opts.as ?? prefabId;
    this.registerZone(ns, res.rect, lv);
    for (const [k, rm] of Object.entries(res.rooms)) this.registerZone(`${ns}.${k}`, rm, rm.lv);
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

  /** Build a multi-segment bent road (L-turn, dogleg, S-bend) from orthogonal waypoints to avoid long straight corridors. */
  roadBend(spec: RoadBendSpec): RoadBendHandle {
    const h = buildRoadBend(this.b, spec);
    for (const seg of h.segments) this.roads.set(seg.id, seg);
    const first = spec.waypoints[0];
    const last = spec.waypoints[spec.waypoints.length - 1];
    this.anchors.set(`${spec.id}.start`, { x: first[0] + 0.5, z: first[1] + 0.5, lv: h.lv });
    this.anchors.set(`${spec.id}.end`, { x: last[0] + 0.5, z: last[1] + 0.5, lv: h.lv });
    return h;
  }

  /** Build a short street (<= 30 tiles / 60 m) that terminates into a vista plaza or landmark building. */
  terminatedStreet(spec: TerminatedStreetSpec): TerminatedStreetHandle {
    const h = buildTerminatedStreet(this.b, spec);
    this.roads.set(spec.id, h.road);
    this.registerZone(`${spec.id}.terminus`, h.terminus, h.lv);
    return h;
  }

  /** Build a staggered offset T-junction connecting two parallel streets via a short jog + corner plazas. */
  offsetJunction(spec: OffsetJunctionSpec): OffsetJunctionHandle {
    const h = buildOffsetJunction(this.b, spec);
    this.roads.set(h.roadA.id, h.roadA);
    this.roads.set(h.jog.id, h.jog);
    this.roads.set(h.roadB.id, h.roadB);
    return h;
  }

  /** Build an octagonal traffic roundabout with central island, 45-degree bevel corners, and up to 4 arms. */
  roundabout(spec: RoundaboutSpec): RoundaboutHandle {
    const h = buildRoundabout(this.b, spec);
    this.registerZone(spec.id, h.bounds, h.lv);
    for (const arm of Object.values(h.arms)) {
      if (arm) this.roads.set(arm.id, arm);
    }
    return h;
  }

  /** Build a vertical road ramp: hill crest (lv->lv+1->lv), sunken underpass with bridge, or split-level ramp. */
  roadRamp(spec: RoadRampSpec): RoadRampHandle {
    const h = buildRoadRamp(this.b, spec);
    this.registerZone(spec.id, h.bounds, h.lv);
    return h;
  }

  /** Build a curved Catmull-Rom spline road, rasterizing to the 2 m grid and registering RoadSpline metadata. */
  splineRoad(spec: SplineRoadSpec): SplineRoadHandle {
    const h = buildSplineRoad(this.b, spec);
    if (h.samples.length >= 2) {
      const first = h.samples[0];
      const last = h.samples[h.samples.length - 1];
      this.anchors.set(`${spec.id}.start`, { x: first[0], z: first[1], lv: h.lv });
      this.anchors.set(`${spec.id}.end`, { x: last[0], z: last[1], lv: h.lv });
    }
    return h;
  }

  /** Plan a city district anchor-first, routing constrained non-straight streets and returning buildable parcels. */
  planDistrict(spec: DistrictPlanSpec): DistrictPlanResult {
    return planDistrict(this, spec);
  }

  /** Build a 4-way or T intersection joining two orthogonal roads. */
  intersection(a: RoadHandle, c: RoadHandle, opts?: IntersectionOpts): Rect {
    return buildIntersection(this.b, a, c, opts);
  }

  /** Build a structured parking deck with aligned bays, pillars, drive aisle, and parked cars. */
  parkingDeck(spec: ParkingDeckSpec): ZoneHandle {
    const r = buildParkingDeck(this.b, spec);
    return this.registerZone(spec.id, r, r.lv ?? this.b.storey);
  }

  /** Build a gentle >= 4-tile vehicular garage ramp with plain concrete kerb walls. */
  garageRamp(spec: GarageRampSpec): ZoneHandle {
    const r = buildGarageRamp(this.b, spec);
    return this.registerZone(spec.id, r, r.lv ?? spec.lv);
  }

  /** Build a multi-storey plain-concrete parking garage shell with vehicular ramps and parapet roof deck. */
  parkingGarage(spec: ParkingGarageSpec): ParkingGarageHandle {
    const h = buildParkingGarage(this.b, spec);
    this.registerZone(spec.id, h.bounds, 0);
    for (let k = 0; k < h.decks.length; k++) {
      this.registerZone(`${spec.id}.l${k}`, h.decks[k], k);
    }
    return h;
  }

  /** Furnish a carved zone or room Rect using a declarative RoomKit. */
  furnish(rect: Rect, kitId: RoomKitId, opts?: FurnishOpts): FurnishResult {
    return furnishRoom(this.b, rect, kitId, opts);
  }

  /** Build a civic plaza with optional centerpiece, perimeter benches/trees, and tactical cover ring. */
  plaza(spec: PlazaSpec): ZoneHandle {
    const r = buildPlaza(this.b, spec);
    return this.registerZone(spec.id, r, r.lv ?? this.b.storey);
  }

  /** Build a service alley with alternating wall-tucked cover, Brute lane, and alley dressing. */
  alley(spec: AlleySpec): ZoneHandle {
    const r = buildAlley(this.b, spec);
    return this.registerZone(spec.id, r, r.lv ?? this.b.storey);
  }

  /** Build a green park with paved cross-paths, quadrant foliage, benches, and park dressing. */
  park(spec: ParkSpec): ZoneHandle {
    const r = buildPark(this.b, spec);
    return this.registerZone(spec.id, r, r.lv ?? this.b.storey);
  }

  /** Build an elevated deck / pier / viaduct with automatic open-air railings and under-deck pillars. */
  elevatedDeck(spec: ElevatedDeckSpec): ZoneHandle {
    const r = buildElevatedDeck(this.b, spec);
    return this.registerZone(spec.id, r, r.lv ?? 1);
  }

  /** Build a solid railway embankment spine with visual steel tracks and zero unreachable walkable tiles. */
  railEmbankment(spec: RailEmbankmentSpec): ZoneHandle {
    const r = buildRailEmbankment(this.b, spec);
    return this.registerZone(spec.id, r, r.lv ?? 0);
  }

  /** Build a 100% roofed portal-to-portal embankment underpass tunnel with optional shutter and overhead rails. */
  underpassTunnel(spec: UnderpassTunnelSpec): UnderpassTunnelHandle {
    const h = buildUnderpassTunnel(this.b, spec);
    this.registerZone(spec.id, h.rect, h.rect.lv ?? 0);
    if (h.doorId !== undefined) this.doors.set(`${spec.id}.shutter`, h.doorId);
    return h;
  }

  /** Build a grounded elevated viaduct / footbridge with Brute-safe piers, optional trusses, passing bay, and approaches. */
  viaductBridge(spec: ViaductBridgeSpec): ZoneHandle {
    const r = buildViaductBridge(this.b, spec);
    return this.registerZone(spec.id, r, r.lv ?? 1);
  }

  /** Build a paired stone-quay canal with navigable towpaths, waterfront props, barges, and crossing footbridges. */
  canalQuay(spec: CanalQuaySpec): CanalQuayHandle {
    const h = buildCanalQuay(this.b, spec);
    const lv = h.water.lv ?? this.b.storey;
    this.registerZone(`${spec.id}.water`, h.water, lv);
    if (h.negBank) this.registerZone(`${spec.id}.negBank`, h.negBank, lv);
    if (h.posBank) this.registerZone(`${spec.id}.posBank`, h.posBank, lv);
    return h;
  }

  /** Subdivide a long urban/canalfront backdrop strip into distinct 6-8 tile townhouses with street-aligned ridges. */
  townhouseRow(spec: TownhouseRowSpec): Rect[] {
    return buildTownhouseRow(this.b, spec);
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
