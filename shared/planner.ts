// Anchor-First District & Block Planner (dependency-free, shared/ module).
// Inverts map authoring order: declare set-piece anchors first, route constrained non-straight
// dogleg/offset streets with corner pocket plazas between them, and return remaining buildable parcels.
import { F, type Rect } from './level';
import type { MapLayout, ZoneHandle } from './layout';
import type { RoadBendHandle, RoadPreset, RoadTrafficOpts } from './roads';

export type AnchorKind = 'saferoom' | 'plaza' | 'landmark' | 'shop' | 'park' | 'finale' | 'custom';

export interface DistrictAnchor {
  id: string;
  /** Top-left tile coordinates and dimensions of the set-piece footprint. */
  x: number;
  z: number;
  w: number;
  d: number;
  kind: AnchorKind;
  /** Optional explicit floor type (defaults by `kind`). */
  floor?: number;
  /** Auto-carve the anchor zone (default true; pass false to reserve footprint only). */
  carve?: boolean;
}

export interface DistrictPlanSpec {
  id: string;
  /** Outer bounding rectangle of the district in tile coordinates. */
  bounds: Rect;
  lv?: number;
  /** Ordered set-piece anchors to connect. */
  anchors: readonly DistrictAnchor[];
  /** Maximum allowed straight street segment in tiles (default 22 = 44 m). */
  maxStraightTiles?: number;
  /** Road preset for connecting streets (default 'street'). */
  preset?: RoadPreset;
  /** Carve corner pocket plazas at interior street bends (default true). */
  cornerPlazas?: boolean;
  /** Minimum width and depth of returned buildable city-block parcels in tiles (default 6). */
  minParcelSize?: number;
  /** Optional parked traffic on planned streets. */
  traffic?: RoadTrafficOpts;
  /** Street lamp spacing in tiles (default 14). */
  lampsEvery?: number;
}

export interface DistrictPlanResult {
  id: string;
  lv: number;
  bounds: Rect;
  anchors: Map<string, ZoneHandle>;
  streets: RoadBendHandle[];
  plazas: Rect[];
  /** Remaining buildable city-block parcels outside anchors, streets, and corner plazas. */
  parcels: Rect[];
  /** Longest individual street leg generated in tiles. */
  maxLegTiles: number;
}

function defaultAnchorFloor(kind: AnchorKind): number {
  if (kind === 'park') return F.GRASS;
  if (kind === 'plaza') return F.SIDEWALK;
  return F.CONCRETE;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Route an orthogonal dogleg/stair-stepped waypoint chain between two centers where every individual
 * straight leg is capped at `maxLeg` tiles (default 22 = 44 m).
 */
export function routeConstrainedWaypoints(
  start: [number, number],
  end: [number, number],
  maxLeg: number,
  safeBounds: Rect,
): [number, number][] {
  const pts: [number, number][] = [[start[0], start[1]]];
  let cx = start[0];
  let cz = start[1];
  const [tx, tz] = end;
  let preferX = Math.abs(tx - cx) >= Math.abs(tz - cz);
  let jogSign = 1;

  const pushPt = (x: number, z: number) => {
    const prev = pts[pts.length - 1];
    if (prev[0] === x && prev[1] === z) return;
    // Merge collinear continuation only if merged leg still stays <= maxLeg
    if (pts.length >= 2) {
      const pp = pts[pts.length - 2];
      const sameX = pp[0] === prev[0] && prev[0] === x;
      const sameZ = pp[1] === prev[1] && prev[1] === z;
      if (sameX && Math.abs(z - pp[1]) <= maxLeg) {
        pts[pts.length - 1] = [x, z];
        return;
      }
      if (sameZ && Math.abs(x - pp[0]) <= maxLeg) {
        pts[pts.length - 1] = [x, z];
        return;
      }
    }
    pts.push([x, z]);
  };

  const jogDist = Math.min(10, Math.max(7, Math.floor(maxLeg * 0.45)));

  for (let iter = 0; iter < 64 && (cx !== tx || cz !== tz); iter++) {
    const dx = tx - cx;
    const dz = tz - cz;

    // If both axes are within maxLeg, finish with a clean L-bend
    if (Math.abs(dx) <= maxLeg && Math.abs(dz) <= maxLeg) {
      if (dx !== 0 && dz !== 0) {
        if (preferX) {
          cx = tx;
          pushPt(cx, cz);
          cz = tz;
          pushPt(cx, cz);
        } else {
          cz = tz;
          pushPt(cx, cz);
          cx = tx;
          pushPt(cx, cz);
        }
      } else {
        cx = tx;
        cz = tz;
        pushPt(cx, cz);
      }
      break;
    }

    if (preferX) {
      if (dx !== 0) {
        const step = clamp(dx, -maxLeg, maxLeg);
        cx += step;
        pushPt(cx, cz);
        // If aligned on Z and still > maxLeg away on X, insert a lateral Z dogleg jog
        if (tz === cz && Math.abs(tx - cx) > maxLeg) {
          let nz = cz + jogSign * jogDist;
          if (nz < safeBounds.z0 || nz > safeBounds.z1) {
            jogSign = -jogSign;
            nz = clamp(cz + jogSign * jogDist, safeBounds.z0, safeBounds.z1);
          }
          if (nz !== cz) {
            cz = nz;
            pushPt(cx, cz);
            jogSign = -jogSign;
          }
        }
      }
      preferX = false;
    } else {
      if (dz !== 0) {
        const step = clamp(dz, -maxLeg, maxLeg);
        cz += step;
        pushPt(cx, cz);
        // If aligned on X and still > maxLeg away on Z, insert a lateral X dogleg jog
        if (tx === cx && Math.abs(tz - cz) > maxLeg) {
          let nx = cx + jogSign * jogDist;
          if (nx < safeBounds.x0 || nx > safeBounds.x1) {
            jogSign = -jogSign;
            nx = clamp(cx + jogSign * jogDist, safeBounds.x0, safeBounds.x1);
          }
          if (nx !== cx) {
            cx = nx;
            pushPt(cx, cz);
            jogSign = -jogSign;
          }
        }
      }
      preferX = true;
    }
  }

  return pts;
}

const PARCEL_PALETTE = [
  0xe8d5b7, // warm cream
  0xd9c2a8, // sandstone
  0xc9d6df, // slate blue
  0xe5c3b5, // terracotta
  0xd5dfc8, // sage
  0xd8cce2, // soft lavender
  0xe6d2a2, // ochre
  0xcfd8d3, // mint stone
] as const;

/** Extract maximal non-overlapping empty rectangles (w >= minSize && d >= minSize) from an occupancy grid. */
function extractParcels(
  bounds: Rect,
  lv: number,
  occupied: Uint8Array,
  W: number,
  H: number,
  minSize: number,
): Rect[] {
  const parcels: Rect[] = [];
  const heights = new Int32Array(W);

  for (let guard = 0; guard < 64; guard++) {
    let bestArea = 0;
    let bestX0 = 0;
    let bestZ0 = 0;
    let bestX1 = -1;
    let bestZ1 = -1;
    heights.fill(0);

    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        heights[x] = occupied[z * W + x] ? 0 : heights[x] + 1;
      }
      // Largest rectangle in histogram with width >= minSize && height >= minSize
      for (let x = 0; x < W; x++) {
        const h0 = heights[x];
        if (h0 < minSize) continue;
        let minH = h0;
        for (let x2 = x; x2 < W; x2++) {
          if (heights[x2] < minSize) break;
          if (heights[x2] < minH) minH = heights[x2];
          const w = x2 - x + 1;
          if (w >= minSize) {
            const area = w * minH;
            if (area > bestArea) {
              bestArea = area;
              bestX0 = x;
              bestX1 = x2;
              bestZ1 = z;
              bestZ0 = z - minH + 1;
            }
          }
        }
      }
    }

    if (bestArea === 0) break;
    parcels.push({
      x0: bounds.x0 + bestX0,
      z0: bounds.z0 + bestZ0,
      x1: bounds.x0 + bestX1,
      z1: bounds.z0 + bestZ1,
      lv,
    });
    for (let z = bestZ0; z <= bestZ1; z++) {
      for (let x = bestX0; x <= bestX1; x++) {
        occupied[z * W + x] = 1;
      }
    }
  }

  return parcels;
}

/**
 * Plan a city district anchor-first: registers set-piece anchors, routes constrained non-straight
 * dogleg/offset streets (every leg <= `maxStraightTiles`, default 22 = 44 m) with corner pocket plazas,
 * and returns the remaining buildable city-block parcels (`Rect[]`).
 */
export function planDistrict(lay: MapLayout, spec: DistrictPlanSpec): DistrictPlanResult {
  const b = lay.b;
  const lv = spec.lv ?? b.storey;
  const maxLeg = Math.max(8, Math.min(30, spec.maxStraightTiles ?? 22));
  const preset: RoadPreset = spec.preset ?? 'street';
  const minParcel = Math.max(3, spec.minParcelSize ?? 6);
  const bx0 = Math.min(spec.bounds.x0, spec.bounds.x1);
  const bz0 = Math.min(spec.bounds.z0, spec.bounds.z1);
  const bx1 = Math.max(spec.bounds.x0, spec.bounds.x1);
  const bz1 = Math.max(spec.bounds.z0, spec.bounds.z1);
  const bounds: Rect = { x0: bx0, z0: bz0, x1: bx1, z1: bz1, lv };

  const anchorZones = new Map<string, ZoneHandle>();
  const streets: RoadBendHandle[] = [];
  const plazas: Rect[] = [];
  let maxLegTiles = 0;

  // 1. Register/carve all set-piece anchors first
  for (const a of spec.anchors) {
    const floor = a.floor ?? defaultAnchorFloor(a.kind);
    if (a.carve ?? true) {
      const zh = lay.zone(a.id, { x: a.x, z: a.z, w: a.w, d: a.d, lv, floor });
      anchorZones.set(a.id, zh);
    } else {
      const x1 = a.x + a.w - 1;
      const z1 = a.z + a.d - 1;
      const zh: ZoneHandle = {
        id: a.id,
        lv,
        x0: a.x,
        z0: a.z,
        x1,
        z1,
        w: a.w,
        d: a.d,
        cx: (a.x + x1 + 1) / 2,
        cz: (a.z + z1 + 1) / 2,
      };
      lay.zones.set(a.id, zh);
      anchorZones.set(a.id, zh);
    }
  }

  // 2. Connect consecutive anchors with constrained dogleg/offset streets
  const pad = preset === 'avenue' || preset === 'highway' ? 8 : 5;
  const safeBounds: Rect = {
    x0: Math.min(bx1 - 2, bx0 + pad),
    z0: Math.min(bz1 - 2, bz0 + pad),
    x1: Math.max(bx0 + 2, bx1 - pad),
    z1: Math.max(bz0 + 2, bz1 - pad),
    lv,
  };

  const baseOff = lv * b.W * b.H;
  for (let i = 0; i < spec.anchors.length - 1; i++) {
    const a = anchorZones.get(spec.anchors[i].id)!;
    const c = anchorZones.get(spec.anchors[i + 1].id)!;
    const startPt: [number, number] = [
      clamp(Math.round(a.cx), safeBounds.x0, safeBounds.x1),
      clamp(Math.round(a.cz), safeBounds.z0, safeBounds.z1),
    ];
    const endPt: [number, number] = [
      clamp(Math.round(c.cx), safeBounds.x0, safeBounds.x1),
      clamp(Math.round(c.cz), safeBounds.z0, safeBounds.z1),
    ];
    const waypoints = routeConstrainedWaypoints(startPt, endPt, maxLeg, safeBounds);
    for (let k = 1; k < waypoints.length; k++) {
      const legLen =
        Math.abs(waypoints[k][0] - waypoints[k - 1][0]) +
        Math.abs(waypoints[k][1] - waypoints[k - 1][1]);
      if (legLen > maxLegTiles) maxLegTiles = legLen;
    }

    const bend = lay.roadBend({
      id: `${spec.id}_st_${i}`,
      waypoints,
      lv,
      preset,
      lampsEvery: spec.lampsEvery ?? 14,
      traffic: spec.traffic
        ? { ...spec.traffic, seed: (spec.traffic.seed ?? 17) + i * 43 }
        : undefined,
    });
    streets.push(bend);

    // 3. Carve compact corner pocket plazas around interior bends
    if (spec.cornerPlazas ?? true) {
      for (const box of bend.corners) {
        const px0 = clamp(box.x0 - 3, bx0, bx1);
        const pz0 = clamp(box.z0 - 3, bz0, bz1);
        const px1 = clamp(box.x1 + 3, bx0, bx1);
        const pz1 = clamp(box.z1 + 3, bz0, bz1);
        const saved = b.storey;
        try {
          b.level(lv);
          for (let z = pz0; z <= pz1; z++) {
            for (let x = px0; x <= px1; x++) {
              const ni = baseOff + z * b.W + x;
              if (b.floor[ni] === F.NONE) b.carve(x, z, x, z, F.SIDEWALK);
            }
          }
        } finally {
          b.level(saved);
        }
        plazas.push({ x0: px0, z0: pz0, x1: px1, z1: pz1, lv });
      }
    }
  }

  // 4. Re-stamp anchor interiors so street asphalt terminates cleanly at anchor edges
  const saved = b.storey;
  try {
    b.level(lv);
    for (const a of spec.anchors) {
      if (!(a.carve ?? true)) continue;
      const zh = anchorZones.get(a.id)!;
      const floor = a.floor ?? defaultAnchorFloor(a.kind);
      b.clearPropsIn(zh.x0, zh.z0, zh.x1, zh.z1, lv);
      b.carve(zh.x0, zh.z0, zh.x1, zh.z1, floor);
    }
  } finally {
    b.level(saved);
  }

  // 5. Compute remaining buildable city-block parcels (Rect[]) outside anchors, streets, and corner plazas
  const W = bx1 - bx0 + 1;
  const H = bz1 - bz0 + 1;
  const occupied = new Uint8Array(W * H);
  const markRect = (r: Rect, margin = 1) => {
    const x0 = clamp(r.x0 - margin - bx0, 0, W - 1);
    const z0 = clamp(r.z0 - margin - bz0, 0, H - 1);
    const x1 = clamp(r.x1 + margin - bx0, 0, W - 1);
    const z1 = clamp(r.z1 + margin - bz0, 0, H - 1);
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        occupied[z * W + x] = 1;
      }
    }
  };
  for (const zh of anchorZones.values()) markRect(zh, 1);
  for (const st of streets) {
    for (const seg of st.segments) markRect(seg.bounds, 1);
  }
  for (const pl of plazas) markRect(pl, 0);

  const parcels = extractParcels(bounds, lv, occupied, W, H, minParcel);

  // 6. Assign distinct cohesive facadeStyle colors per parcel so each building is uniform
  //    while neighboring city blocks vary naturally (avoiding both 3x3 rainbow patchwork and monotone districts).
  try {
    b.level(lv);
    for (let i = 0; i < parcels.length; i++) {
      const p = parcels[i];
      const color = PARCEL_PALETTE[i % PARCEL_PALETTE.length];
      // Expand by 1 tile to include the street-facing wall thickness around each parcel
      const fx0 = Math.max(bx0, p.x0 - 1);
      const fz0 = Math.max(bz0, p.z0 - 1);
      const fx1 = Math.min(bx1, p.x1 + 1);
      const fz1 = Math.min(bz1, p.z1 + 1);
      b.facadeStyle(fx0, fz0, fx1, fz1, { color, storeys: 2 });
    }
  } finally {
    b.level(saved);
  }

  return {
    id: spec.id,
    lv,
    bounds,
    anchors: anchorZones,
    streets,
    plazas,
    parcels,
    maxLegTiles,
  };
}
