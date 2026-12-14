// Spline-First Curved Road Builder (dependency-free, shared/ module).
// Evaluates Catmull-Rom splines from control points, rasterizes F.ASPHALT + F.SIDEWALK cleanly
// onto the 2 m grid, places tangent-aligned lamps/trees/guardrails along the outer setback,
// and registers RoadSpline metadata for smooth Canvas2D rendering in client/src/ground.ts.
import {
  BEVEL,
  F,
  WALL,
  type BevelKind,
  type LevelBuilder,
  type Rect,
  type WallKind,
} from './level';
import type { MedianKind, RoadPreset } from './roads';

/** Matches the shared/level.ts RoadSpline contract for smooth Canvas2D curved road rendering. */
export interface RoadSplineData {
  id: string;
  lv: number;
  /** Densely sampled centreline points in tile coordinates ([tx, tz], ~0.5-tile spacing). */
  samples: readonly [number, number][];
  asphaltHalfW: number;
  sidewalkHalfW: number;
  median: MedianKind;
  preset: RoadPreset;
}

export interface SplineRoadSpec {
  id: string;
  /** Ordered control points in tile coordinates [tx, tz] (>= 2 points; >= 3 for smooth curves). */
  points: readonly [number, number][];
  lv?: number;
  preset?: RoadPreset;
  /** Half-width of asphalt carriageway in tiles (defaults by preset). */
  asphaltHalfW?: number;
  /** Total half-width from centreline to outer sidewalk edge in tiles (defaults by preset). */
  sidewalkHalfW?: number;
  median?: MedianKind;
  /** Uniform arc-length sample spacing in tiles (default 0.5). */
  sampleSpacing?: number;
  /** Catmull-Rom tension parameter (default 0.5 = centripetal/standard). */
  tension?: number;
  /** Street lamp spacing along outer setback in tiles (default 14, 0 = none). */
  lampsEvery?: number;
  /** Place alternating street trees along outer sidewalk setback (default true for street/avenue). */
  trees?: boolean;
  /** Tree spacing along outer setback in tiles (default 12). */
  treesEvery?: number;
  /** Place tangent-aligned guardrail barriers along outer edge (default true for highway). */
  guardrail?: boolean;
  /** Guardrail spacing along outer setback in tiles (default 6). */
  guardrailEvery?: number;
  /** Emit zebra crosswalk markings cleanly aligned with the road tangent at start & end (default false). */
  endCrosswalks?: boolean;
  /**
   * Prune thin 1–2 tile protruding building slivers along the curve, auto-bevel 45° building corners,
   * and assign cohesive ~14-tile building facade bands so curved urban roads have clean architecture
   * (default `true` when `verge` is omitted).
   */
  smoothBuildingEdges?: boolean;
  /**
   * Optional open setback verge outside the sidewalk (e.g. rural parkway / coastal cliff).
   */
  verge?: {
    /** Extra setback width outside `sidewalkHalfW` in tiles (e.g. 4–6). */
    width: number;
    /** Floor type for the verge (default `F.GRASS`). */
    floor?: number;
    /** Optional wall kind (e.g. `WALL.HEDGE` treeline or `WALL.ROCK` embankment) for the solid rim around the verge. */
    border?: WallKind;
    /** Optional height for the border walls (default 6.4 m). */
    borderHeight?: number;
  };
}

export interface SplineRoadHandle {
  id: string;
  lv: number;
  preset: RoadPreset;
  samples: readonly [number, number][];
  asphaltHalfW: number;
  sidewalkHalfW: number;
  median: MedianKind;
  /** Bounding box of rasterized road tiles. */
  bounds: Rect;
  /** Total spline arc length in tiles. */
  arcLength: number;
  /** Longest near-straight tangent run in tiles. */
  maxStraightTiles: number;
  /** Number of asphalt tiles carved. */
  asphaltTiles: number;
  /** Number of sidewalk tiles carved. */
  sidewalkTiles: number;
}

const SPLINE_PRESETS: Record<
  RoadPreset,
  {
    asphaltHalfW: number;
    sidewalkHalfW: number;
    median: MedianKind;
    lampsEvery: number;
    trees: boolean;
    guardrail: boolean;
  }
> = {
  alley: {
    asphaltHalfW: 1.5,
    sidewalkHalfW: 1.5,
    median: 'none',
    lampsEvery: 16,
    trees: false,
    guardrail: false,
  },
  street: {
    asphaltHalfW: 3,
    sidewalkHalfW: 5,
    median: 'none',
    lampsEvery: 14,
    trees: true,
    guardrail: false,
  },
  avenue: {
    asphaltHalfW: 5.5,
    sidewalkHalfW: 8.5,
    median: 'double-yellow',
    lampsEvery: 12,
    trees: true,
    guardrail: false,
  },
  highway: {
    asphaltHalfW: 5.5,
    sidewalkHalfW: 7,
    median: 'barrier',
    lampsEvery: 16,
    trees: false,
    guardrail: true,
  },
};

function crEval(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number,
  tension: number,
): number {
  const t2 = t * t;
  const t3 = t2 * t;
  const m1 = tension * (p2 - p0);
  const m2 = tension * (p3 - p1);
  return (
    (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2
  );
}

/**
 * Evaluate a Catmull-Rom spline through control points and resample uniformly at `spacing` tiles (~0.5).
 */
export function evalCatmullRom(
  points: readonly [number, number][],
  spacing = 0.5,
  tension = 0.5,
): [number, number][] {
  if (points.length < 2) {
    throw new Error(`evalCatmullRom requires at least 2 control points (got ${points.length})`);
  }
  const step = Math.max(0.1, spacing);

  // Oversample each control span so arc-length resampling is accurate
  const dense: [number, number][] = [];
  const n = points.length;
  for (let i = 0; i < n - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    const p0: [number, number] = i > 0 ? points[i - 1] : [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]];
    const p3: [number, number] = i + 2 < n ? points[i + 2] : [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
    const chord = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const sub = Math.max(8, Math.ceil(chord / (step * 0.25)));
    for (let k = i === 0 ? 0 : 1; k <= sub; k++) {
      const t = k / sub;
      dense.push([
        crEval(p0[0], p1[0], p2[0], p3[0], t, tension),
        crEval(p0[1], p1[1], p2[1], p3[1], t, tension),
      ]);
    }
  }

  // Resample dense polyline by uniform arc length
  const out: [number, number][] = [dense[0]];
  let accum = 0;
  let nextDist = step;
  for (let i = 1; i < dense.length; i++) {
    const [ax, az] = dense[i - 1];
    const [bx, bz] = dense[i];
    const segLen = Math.hypot(bx - ax, bz - az);
    if (segLen < 1e-6) continue;
    while (accum + segLen >= nextDist) {
      const f = (nextDist - accum) / segLen;
      out.push([ax + (bx - ax) * f, az + (bz - az) * f]);
      nextDist += step;
    }
    accum += segLen;
  }
  const last = dense[dense.length - 1];
  const prev = out[out.length - 1];
  if (Math.hypot(last[0] - prev[0], last[1] - prev[1]) > 1e-3) {
    out.push(last);
  }
  return out;
}

/**
 * Compute the longest near-straight tangent run (in tiles) along a sampled polyline.
 * A run breaks whenever the local heading deviates by more than `angleTolDeg` degrees from the run start.
 */
export function maxStraightTangentLength(
  samples: readonly [number, number][],
  angleTolDeg = 6,
): number {
  if (samples.length < 2) return 0;
  const cosTol = Math.cos((angleTolDeg * Math.PI) / 180);
  let maxRun = 0;
  let curRun = 0;
  let refDx = 0;
  let refDz = 0;
  let hasRef = false;

  for (let i = 1; i < samples.length; i++) {
    const dx = samples[i][0] - samples[i - 1][0];
    const dz = samples[i][1] - samples[i - 1][1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const ux = dx / len;
    const uz = dz / len;
    if (!hasRef) {
      refDx = ux;
      refDz = uz;
      curRun = len;
      hasRef = true;
    } else if (ux * refDx + uz * refDz >= cosTol) {
      curRun += len;
    } else {
      if (curRun > maxRun) maxRun = curRun;
      refDx = ux;
      refDz = uz;
      curRun = len;
    }
  }
  return Math.max(maxRun, curRun);
}

function pointSegDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-8) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const cx = ax + t * vx;
  const cz = az + t * vz;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

/**
 * Build a curved spline road: evaluates a Catmull-Rom polyline, rasterizes F.ASPHALT + F.SIDEWALK
 * cleanly onto the 2 m grid, places tangent-aligned lamps/trees/guardrails along the outer setback,
 * and registers the RoadSpline on LevelBuilder for smooth Canvas2D ground rendering.
 */
export function buildSplineRoad(b: LevelBuilder, spec: SplineRoadSpec): SplineRoadHandle {
  if (spec.points.length < 2) {
    throw new Error(`SplineRoad '${spec.id}' requires at least 2 control points`);
  }
  const preset: RoadPreset = spec.preset ?? 'street';
  const def = SPLINE_PRESETS[preset];
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;

  const asphaltHalfW = Math.max(1.5, spec.asphaltHalfW ?? def.asphaltHalfW);
  const sidewalkHalfW = Math.max(asphaltHalfW, spec.sidewalkHalfW ?? def.sidewalkHalfW);
  const median: MedianKind = spec.median ?? def.median;
  const lampsEvery = spec.lampsEvery ?? def.lampsEvery;
  const placeTrees = spec.trees ?? def.trees;
  const treesEvery = Math.max(4, spec.treesEvery ?? 12);
  const placeGuardrail = spec.guardrail ?? def.guardrail;
  const guardrailEvery = Math.max(3, spec.guardrailEvery ?? 6);

  const samples = evalCatmullRom(spec.points, spec.sampleSpacing ?? 0.5, spec.tension ?? 0.5);

  // Compute total arc length and sample bounding box
  let arcLength = 0;
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < samples.length; i++) {
    const [sx, sz] = samples[i];
    if (sx < minX) minX = sx;
    if (sz < minZ) minZ = sz;
    if (sx > maxX) maxX = sx;
    if (sz > maxZ) maxZ = sz;
    if (i > 0) {
      arcLength += Math.hypot(sx - samples[i - 1][0], sz - samples[i - 1][1]);
    }
  }
  const maxStraightTiles = maxStraightTangentLength(samples);

  const vergeW = Math.max(0, spec.verge?.width ?? 0);
  const vergeHalfW = sidewalkHalfW + vergeW;
  const vergeFloor = spec.verge?.floor ?? F.GRASS;
  const borderKind = spec.verge?.border;
  const borderH = spec.verge?.borderHeight ?? 6.4;
  const borderHalfW = borderKind !== undefined ? vergeHalfW + 3 : vergeHalfW;

  const pad = Math.ceil(borderHalfW) + 1;
  const bx0 = Math.max(1, Math.floor(minX) - pad);
  const bz0 = Math.max(1, Math.floor(minZ) - pad);
  const bx1 = Math.min(b.W - 2, Math.ceil(maxX) + pad);
  const bz1 = Math.min(b.H - 2, Math.ceil(maxZ) + pad);

  const asphaltSq = asphaltHalfW * asphaltHalfW;
  const sidewalkSq = sidewalkHalfW * sidewalkHalfW;
  const vergeSq = vergeHalfW * vergeHalfW;
  const borderSq = borderHalfW * borderHalfW;

  try {
    b.level(lv);
    const baseOff = lv * b.W * b.H;
    let asphaltTiles = 0;
    let sidewalkTiles = 0;

    // 1. Rasterize optional verge + F.SIDEWALK + F.ASPHALT onto the 2 m grid using exact distance to spline polyline
    const asphaltMask: [number, number][] = [];
    for (let z = bz0; z <= bz1; z++) {
      const pz = z + 0.5;
      for (let x = bx0; x <= bx1; x++) {
        const px = x + 0.5;
        let bestSq = Infinity;
        for (let i = 1; i < samples.length; i++) {
          const dSq = pointSegDistSq(
            px,
            pz,
            samples[i - 1][0],
            samples[i - 1][1],
            samples[i][0],
            samples[i][1],
          );
          if (dSq < bestSq) bestSq = dSq;
        }
        const curFloor = b.floor[baseOff + z * b.W + x];
        if (bestSq <= asphaltSq) {
          asphaltMask.push([x, z]);
        } else if (bestSq <= sidewalkSq) {
          if (curFloor !== F.ASPHALT) {
            b.carve(x, z, x, z, F.SIDEWALK);
            sidewalkTiles++;
          }
        } else if (vergeW > 0 && bestSq <= vergeSq) {
          if (curFloor === F.NONE) {
            b.carve(x, z, x, z, vergeFloor);
          }
        } else if (borderKind !== undefined && bestSq <= borderSq) {
          if (curFloor === F.NONE && b.solid[baseOff + z * b.W + x]) {
            b.walls(x, z, x, z, borderKind, borderH);
          }
        }
      }
    }
    for (const [x, z] of asphaltMask) {
      b.carve(x, z, x, z, F.ASPHALT);
      asphaltTiles++;
    }

    // 1b. Clean up jagged 1–2 tile building slivers along curved urban roads, auto-bevel 45° corners,
    //     and assign cohesive per-building facade colors along the curve.
    const smoothBuildings = spec.smoothBuildingEdges ?? vergeW === 0;
    if (smoothBuildings) {
      const sx0 = Math.max(1, bx0 - 2);
      const sz0 = Math.max(1, bz0 - 2);
      const sx1 = Math.min(b.W - 2, bx1 + 2);
      const sz1 = Math.min(b.H - 2, bz1 + 2);
      const isWalkable = (tx: number, tz: number) => {
        if (tx < 0 || tz < 0 || tx >= b.W || tz >= b.H) return false;
        const ni = baseOff + tz * b.W + tx;
        return !b.solid[ni] && b.floor[ni] !== F.NONE && b.floor[ni] !== F.WATER;
      };
      const isSolidBldg = (tx: number, tz: number) => {
        if (tx < 1 || tz < 1 || tx >= b.W - 1 || tz >= b.H - 1) return false;
        const ni = baseOff + tz * b.W + tx;
        return b.solid[ni] && b.floor[ni] === F.NONE && b.wallKind[ni] === WALL.BUILDING;
      };

      // Prune 1-tile peninsulas, 1-tile thin bridges, and shallow <=2-tile protruding teeth into F.SIDEWALK
      for (let pass = 0; pass < 4; pass++) {
        const toCarve: [number, number][] = [];
        for (let z = sz0; z <= sz1; z++) {
          for (let x = sx0; x <= sx1; x++) {
            if (!isSolidBldg(x, z)) continue;
            const oN = isWalkable(x, z - 1);
            const oS = isWalkable(x, z + 1);
            const oW = isWalkable(x - 1, z);
            const oE = isWalkable(x + 1, z);
            const openCount = (oN ? 1 : 0) + (oS ? 1 : 0) + (oW ? 1 : 0) + (oE ? 1 : 0);
            if (openCount === 0) continue;
            if (openCount >= 3 || (oN && oS) || (oW && oE)) {
              toCarve.push([x, z]);
              continue;
            }
            // Check local solid thickness along X and Z: prune tiny <=2-tile wide stubs
            let runX = 1;
            for (let dx = 1; dx <= 2 && isSolidBldg(x + dx, z); dx++) runX++;
            for (let dx = 1; dx <= 2 && isSolidBldg(x - dx, z); dx++) runX++;
            let runZ = 1;
            for (let dz = 1; dz <= 2 && isSolidBldg(x, z + dz); dz++) runZ++;
            for (let dz = 1; dz <= 2 && isSolidBldg(x, z - dz); dz++) runZ++;
            if (runX <= 2 || runZ <= 2) {
              toCarve.push([x, z]);
            }
          }
        }
        if (!toCarve.length) break;
        for (const [x, z] of toCarve) {
          b.carve(x, z, x, z, F.SIDEWALK);
          sidewalkTiles++;
        }
      }

      // Auto-bevel 45° corners where solid building walls turn along the curved sidewalk
      const bevelFn = (b as { bevel?: (x: number, z: number, k: BevelKind, lv?: number) => void })
        .bevel;
      if (bevelFn) {
        for (let z = sz0; z <= sz1; z++) {
          for (let x = sx0; x <= sx1; x++) {
            if (!isSolidBldg(x, z)) continue;
            const oN = isWalkable(x, z - 1);
            const oS = isWalkable(x, z + 1);
            const oW = isWalkable(x - 1, z);
            const oE = isWalkable(x + 1, z);
            if (oN && oW && !oS && !oE) bevelFn.call(b, x, z, BEVEL.NW, lv);
            else if (oN && oE && !oS && !oW) bevelFn.call(b, x, z, BEVEL.NE, lv);
            else if (oS && oW && !oN && !oE) bevelFn.call(b, x, z, BEVEL.SW, lv);
            else if (oS && oE && !oN && !oW) bevelFn.call(b, x, z, BEVEL.SE, lv);
          }
        }
      }

      // Group curve-adjacent building facades into ~14-tile coherent building blocks (per side)
      // so each building has ONE unified paint color instead of 3x3 rainbow patchwork.
      const CURVE_PALETTE = [
        0xe8d5b7, // warm cream
        0xc9d6df, // slate blue
        0xe5c3b5, // terracotta
        0xd5dfc8, // sage
        0xd9c2a8, // sandstone
        0xd8cce2, // soft lavender
        0xe6d2a2, // ochre
      ];
      const buckets = new Map<
        string,
        { x0: number; z0: number; x1: number; z1: number; idx: number }
      >();
      const sampleArc: number[] = [0];
      for (let i = 1; i < samples.length; i++) {
        sampleArc.push(
          sampleArc[i - 1] +
            Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]),
        );
      }
      const facadeSq = (sidewalkHalfW + 5) * (sidewalkHalfW + 5);
      for (let z = sz0; z <= sz1; z++) {
        const pz = z + 0.5;
        for (let x = sx0; x <= sx1; x++) {
          if (!isSolidBldg(x, z)) continue;
          const px = x + 0.5;
          let bestSq = Infinity;
          let bestIdx = 0;
          let side = 1;
          for (let i = 1; i < samples.length; i++) {
            const ax = samples[i - 1][0];
            const az = samples[i - 1][1];
            const bx = samples[i][0];
            const bz = samples[i][1];
            const dSq = pointSegDistSq(px, pz, ax, az, bx, bz);
            if (dSq < bestSq) {
              bestSq = dSq;
              bestIdx = i;
              side = (bx - ax) * (pz - az) - (bz - az) * (px - ax) >= 0 ? 1 : 0;
            }
          }
          if (bestSq > facadeSq) continue;
          const station = Math.floor(sampleArc[bestIdx] / 14);
          const key = `${side}:${station}`;
          const cur = buckets.get(key);
          if (cur) {
            if (x < cur.x0) cur.x0 = x;
            if (z < cur.z0) cur.z0 = z;
            if (x > cur.x1) cur.x1 = x;
            if (z > cur.z1) cur.z1 = z;
          } else {
            buckets.set(key, { x0: x, z0: z, x1: x, z1: z, idx: station * 2 + side });
          }
        }
      }
      for (const box of buckets.values()) {
        b.facadeStyle(box.x0, box.z0, box.x1, box.z1, {
          color: CURVE_PALETTE[box.idx % CURVE_PALETTE.length],
          storeys: 2,
          parapet: true,
          roofClutter: true,
        });
      }
    }

    // 2. Place tangent-aligned lamps, trees, and guardrails along outer setback
    const lampTiles = new Set<number>();
    const canPlaceOnSetback = (tx: number, tz: number) => {
      if (tx < 1 || tz < 1 || tx >= b.W - 1 || tz >= b.H - 1) return false;
      const ni = baseOff + tz * b.W + tx;
      return (
        !b.solid[ni] &&
        !b.propCell[ni] &&
        !lampTiles.has(tz * b.W + tx) &&
        b.floor[ni] !== F.ASPHALT &&
        b.floor[ni] !== F.NONE &&
        b.floor[ni] !== F.WATER
      );
    };

    const swStrip = sidewalkHalfW - asphaltHalfW;
    let dist = 0;
    let nextLamp = lampsEvery > 0 ? 4 : Infinity;
    let nextTree = placeTrees && swStrip >= 2 ? 6 : Infinity;
    let nextGuard = placeGuardrail && swStrip >= 1 ? 3 : Infinity;
    let lampSide = 0;
    let treeSide = 0;

    for (let i = 1; i < samples.length; i++) {
      const [ax, az] = samples[i - 1];
      const [bx, bz] = samples[i];
      const segLen = Math.hypot(bx - ax, bz - az);
      if (segLen < 1e-6) continue;
      const ux = (bx - ax) / segLen;
      const uz = (bz - az) / segLen;
      // Left normal (-uz, ux), right normal (uz, -ux)
      const nx = -uz;
      const nz = ux;
      const yaw = Math.atan2(ux, uz);
      dist += segLen;

      if (dist >= nextLamp) {
        const sideSign = lampSide % 2 === 0 ? 1 : -1;
        const off = asphaltHalfW + Math.min(0.8, Math.max(0.5, swStrip * 0.45));
        const lx = bx + nx * off * sideSign;
        const lz = bz + nz * off * sideSign;
        const tx = Math.floor(lx);
        const tz = Math.floor(lz);
        if (canPlaceOnSetback(tx, tz)) {
          b.lamp(tx + 0.5, tz + 0.5);
          lampTiles.add(tz * b.W + tx);
        }
        lampSide++;
        nextLamp += lampsEvery * 0.5;
      }

      if (dist >= nextTree) {
        const sideSign = treeSide % 2 === 0 ? 1 : -1;
        const off = sidewalkHalfW - 0.6;
        const tx = Math.floor(bx + nx * off * sideSign);
        const tz = Math.floor(bz + nz * off * sideSign);
        if (canPlaceOnSetback(tx, tz)) b.prop('tree', tx, tz);
        treeSide++;
        nextTree += treesEvery * 0.5;
      }

      if (dist >= nextGuard) {
        const off = asphaltHalfW + 0.6;
        for (const sideSign of [1, -1]) {
          const tx = Math.floor(bx + nx * off * sideSign);
          const tz = Math.floor(bz + nz * off * sideSign);
          if (canPlaceOnSetback(tx, tz)) {
            b.prop('barrier', tx, tz, 1, 1, { rot: yaw });
          }
        }
        nextGuard += guardrailEvery;
      }
    }

    // 3. Optional tangent-aligned start/end crosswalk markings
    if (spec.endCrosswalks && samples.length >= 3) {
      const emitCw = (idxA: number, idxB: number) => {
        const [ax, az] = samples[idxA];
        const [bx, bz] = samples[idxB];
        const alongZ = Math.abs(bz - az) >= Math.abs(bx - ax);
        const hw = Math.max(1, Math.floor(asphaltHalfW));
        const cx = Math.round(ax);
        const cz = Math.round(az);
        if (alongZ) {
          b.roadMarking({
            kind: 'crosswalk',
            lv,
            x0: Math.max(1, cx - hw),
            z0: Math.max(1, cz - 1),
            x1: Math.min(b.W - 2, cx + hw),
            z1: Math.min(b.H - 2, cz + 1),
            axis: 'z',
          });
        } else {
          b.roadMarking({
            kind: 'crosswalk',
            lv,
            x0: Math.max(1, cx - 1),
            z0: Math.max(1, cz - hw),
            x1: Math.min(b.W - 2, cx + 1),
            z1: Math.min(b.H - 2, cz + hw),
            axis: 'x',
          });
        }
      };
      emitCw(1, 2);
      emitCw(samples.length - 2, samples.length - 1);
    }

    // 4. Register RoadSpline metadata on LevelBuilder (when core-grid's roadSpline() is present)
    const spline: RoadSplineData = {
      id: spec.id,
      lv,
      samples,
      asphaltHalfW,
      sidewalkHalfW,
      median,
      preset,
    };
    (b as unknown as { roadSpline?: (s: RoadSplineData) => void }).roadSpline?.(spline);

    return {
      id: spec.id,
      lv,
      preset,
      samples,
      asphaltHalfW,
      sidewalkHalfW,
      median,
      bounds: { x0: bx0, z0: bz0, x1: bx1, z1: bz1, lv },
      arcLength,
      maxStraightTiles,
      asphaltTiles,
      sidewalkTiles,
    };
  } finally {
    b.level(saved);
  }
}
