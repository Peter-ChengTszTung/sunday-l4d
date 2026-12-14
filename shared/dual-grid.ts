// Open-Ground 12 m (6x6t) Macro-Grid + Dual-Grid City Compiler (dependency-free, shared/ module).
// Implements Route 1 (Dual-Grid 5-Shape Roads) + Building Tiers 1–3 from docs/dual-grid-buildings.zh-hant.html:
//   1. Open-Ground First: starts with open F.GRASS + perimeter treeline (no dungeon-carving from WALL.BUILDING!).
//   2. Dual-Grid Roads (5 C1-continuous shapes, 0 width adapters): paint 1 cell wide for a 12 m street,
//      2 cells wide for a 24 m avenue, or 2x2 for a smooth rounded plaza/hub — all flaring seamlessly.
//   3. Three Composable Building Tiers matching smooth curved streets:
//      - Tier 1 ('#'): Auto 45° Chamfered Corner Buildings (2-tile b.bevel() on L-turn corners -> +2.34 m sidewalk)
//                      + gable pitched roofs & varied heights (zero engine changes!).
//      - Tier 2 ('R'): Concentric Round Corner Towers (PolyBuilding with 6–8 segment circular arcs concentric
//                      with the Dual-Grid asphalt curve rb -> constant 2.0 m curved sidewalk + conical corner turret!).
//      - Tier 3 ('B'): Hybrid Street-Hugging 2D Polygon Exterior Parcels (PolyBuilding traced from connected B cells,
//                      supporting convex AND concave L-shaped blocks with uniform street setbacks, curved corners,
//                      and stepped penthouse terraces; enterable S/C buildings stay cleanly on the 2 m grid!).
//   4. Special Routes Without Road Seams:
//      - 'S': Front-Door -> Interior Shop -> Back-Door pass-through building (ROAD = 0, auto exterior corner bevels).
//      - 'A': Service back-alley connecting behind shops via curb-cuts.
//      - 'C': Multi-storey covered arcade (lv0 paved passage under lv1 upper building).
import {
  BEVEL,
  F,
  LevelBuilder,
  WALL,
  type ChapterDef,
  type DualCrosswalk,
  type DualRoadLayer,
  type PolyBuilding,
  type PolyRoofKind,
  type Rect,
  type SurfaceTheme,
  type Theme,
  type WallKind,
} from './level';

export interface DualCitySpec {
  id: string;
  /** Macro cell size in micro-tiles (default 6 = 12 m). */
  cellSize?: number;
  /** Origin of macro grid in micro-tiles (default [6, 6]). */
  ox?: number;
  oz?: number;
  /** Sidewalk inset inside the Dual-Grid contour in micro-tiles (default 1.0 = 2 m). */
  sidewalkMargin?: number;
  lv?: number;
  /** Open-ground floor fill for non-road cells when `fillBackground` is true (default `F.GRASS`). */
  groundFloor?: number;
  /** Perimeter wall kind around the map when `lv === 0` (default `WALL.HEDGE`; pass `null` to skip!). */
  borderWall?: WallKind | null;
  /** Whether to fill background ground/border across the grid footprint (default `lv === 0`; false for scoped/lv1 overlays). */
  fillBackground?: boolean;
  /** Default night window lighting rate for Tier 2 & Tier 3 PolyBuildings (default 0.22; 0 = dark dead-end zone). */
  lit?: number;
  /** Industrial/warehouse plain facade mode for Tier 2 & Tier 3 PolyBuildings (default false). */
  plain?: boolean;
  /** Optional road surface theme for this Dual-Grid layer ('wet_cobble' | 'tram_avenue' | 'canal_quay' | 'market_flagstone'). */
  surfaceTheme?: SurfaceTheme;
  /** Optional explicit curved/angled crosswalk zebras over the Dual-Grid carriageway. */
  crosswalks?: readonly DualCrosswalk[];
  /** Auto-paint crosswalk zebras where 1-cell streets enter 2-cell avenues or hubs (default false). */
  autoCrosswalks?: boolean;
  /**
   * Multi-line ASCII macro-grid blueprint (1 char = 1 macro cell = 12 m x 12 m):
   *   '.' = Dual-Grid road (1 cell = 12 m street, 2 cells = 24 m avenue, auto-flares with 0 adapters!)
   *   'X' = Dual-Grid road blocked by a wrecked vehicle roadblock (forces shop/alley detour!)
   *   'P' = Civic plaza (F.SIDEWALK + fountain/benches/lamps)
   *   'G' = Open pocket park (F.GRASS + trees/benches)
   *   '~' = Water / canal / river cell (F.WATER; clipped cleanly from adjacent Dual-Grid road paint!)
   *   '_' = Reserved custom landmark slot (untouched by compiler — stamp bespoke garages, City Hall, rails, boss arenas here!)
   *   '#' = Tier 1 Building: auto 45° chamfered L-turn corners + gable/flat roofs (2 m grid)
   *   'R' = Tier 2 Building: concentric round-corner tower + conical turret & awning (PolyBuilding)
   *   'B' = Tier 3 Building: hybrid street-hugging 2D polygon parcel (convex/L-shaped + stepped roof terrace)
   *   'S' = Front-to-Back Pass-Through Shop (ROAD=0, walkable F.INTERIOR, auto front & back doors!)
   *   'A' = Service alley (F.CONCRETE behind shops with dumpsters & lamps)
   *   'C' = Covered multi-storey arcade (lv0 paved corridor under lv1 upper building!)
   */
  grid: string;
}

export interface DualCityResult {
  layer: DualRoadLayer;
  cellRect: (r: number, c: number) => Rect;
  cellCenter: (r: number, c: number) => [number, number];
  /** Sample a smooth curved world-tile polyline `[tx, tz][]` along macro-cell waypoints (for `b.vehicle` escorts & `b.trail`!). */
  track: (
    waypoints: readonly [number, number][],
    opts?: { arcSteps?: number; laneOffset?: number },
  ) => [number, number][];
  shops: Rect[];
  plazas: Rect[];
  arcades: Rect[];
  reserved: Rect[];
  buildings: number;
  tier1Count: number;
  tier2Count: number;
  tier3Count: number;
}

export interface CornerFlags {
  nw?: boolean;
  ne?: boolean;
  sw?: boolean;
  se?: boolean;
}

const BLDG_PALETTE = [
  0xe8d5b7, // warm cream
  0xc9d6df, // slate blue
  0xe5c3b5, // terracotta
  0xd5dfc8, // sage
  0xd9c2a8, // sandstone
  0xd8cce2, // soft lavender
  0xe6d2a2, // ochre
  0xcfd8d3, // mint stone
] as const;

const GABLE_ROOFS = [0x8a5a6a, 0x526378, 0x7c5548, 0x4b6a5d] as const;
const TURRET_ROOFS = [0x4e6478, 0x6a536b, 0x496862, 0x7a574a] as const;
const AWNING_COLORS = [0xd96b43, 0x2f857b, 0xc78932, 0x78569c] as const;

const BLDG_HEIGHTS = [5.2, 6.4, 8.4, 8.4] as const;

function parseMacroRows(grid: string): string[] {
  const raw = grid.split('\n').map((l) => l.replace(/\r$/, ''));
  while (raw.length && raw[0].trim() === '') raw.shift();
  while (raw.length && raw[raw.length - 1].trim() === '') raw.pop();
  if (!raw.length) throw new Error('compileDualCity: empty grid');
  const indent = Math.min(...raw.filter((l) => l.trim().length > 0).map((l) => l.search(/\S/)));
  const stripped = raw.map((l) => l.slice(indent).replace(/\s+$/, ''));
  const w = Math.max(...stripped.map((l) => l.length));
  return stripped.map((l) => l.padEnd(w, 'G'));
}

/** Exact 5-shape Dual-Grid point membership test matching client/src/ground.ts (pad=0 sidewalk, pad=-M asphalt). */
export function inDualShape(lx: number, lz: number, S: number, mask: number, pad: number): boolean {
  if (mask === 0) return false;
  if (mask === 15) return true;
  const ra = Math.max(0.25, Math.min(S - 0.25, S * 0.5 + pad));
  const rb = Math.max(0.25, Math.min(S - 0.25, S * 0.5 - pad));
  const ra2 = ra * ra;
  const rb2 = rb * rb;

  if (mask === 1) return lx * lx + lz * lz <= ra2;
  if (mask === 2) return (S - lx) * (S - lx) + lz * lz <= ra2;
  if (mask === 4) return (S - lx) * (S - lx) + (S - lz) * (S - lz) <= ra2;
  if (mask === 8) return lx * lx + (S - lz) * (S - lz) <= ra2;

  if (mask === 3) return lz <= ra;
  if (mask === 6) return lx >= S - ra;
  if (mask === 12) return lz >= S - ra;
  if (mask === 9) return lx <= ra;

  if (mask === 5)
    return lx * lx + lz * lz <= ra2 || (S - lx) * (S - lx) + (S - lz) * (S - lz) <= ra2;
  if (mask === 10)
    return (S - lx) * (S - lx) + lz * lz <= ra2 || lx * lx + (S - lz) * (S - lz) <= ra2;

  if (mask === 14) return lx * lx + lz * lz >= rb2;
  if (mask === 13) return (S - lx) * (S - lx) + lz * lz >= rb2;
  if (mask === 11) return (S - lx) * (S - lx) + (S - lz) * (S - lz) >= rb2;
  if (mask === 7) return lx * lx + (S - lz) * (S - lz) >= rb2;
  return false;
}

/**
 * Tier 2 reusable builder: generate a Concentric Round Corner Tower `PolyBuilding` whose exposed
 * L-turn road corners are replaced by smooth circular arcs of exact radius `arcRadius` (concentric
 * with the Dual-Grid asphalt curve `rb = S/2 + swMargin`), plus a conical European turret roof
 * seated cleanly over the primary curved corner and striped awnings along curved storefront faces.
 *
 * `x0..x1`, `z0..z1` are exclusive world-tile bounds (i.e. `[rect.x0, rect.x1 + 1]`).
 */
export function buildRoundCornerPoly(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  corners: CornerFlags,
  opts: {
    arcRadius?: number;
    arcSegs?: number;
    height: number;
    color: number;
    roofKind?: PolyRoofKind;
    roofColor?: number;
    awningColor?: number;
    lv?: number;
    turret?: boolean;
    stepHeight?: number;
    stepInset?: number;
    shopfront?: PolyBuilding['shopfront'];
    balconies?: boolean;
    pilasters?: boolean;
    rooftopSign?: PolyBuilding['rooftopSign'];
    autoCarve?: boolean;
    lit?: number;
    plain?: boolean;
    tag?: string;
  },
): PolyBuilding {
  const w = x1 - x0;
  const d = z1 - z0;
  const r = Math.min(opts.arcRadius ?? 3.0, w * 0.48, d * 0.48);
  const segs = Math.max(4, opts.arcSegs ?? 6);

  // Build points in polySignedArea > 0 order (NW -> NE -> SE -> SW clockwise in (x, z)).
  const pts: [number, number][] = [];
  const awnings: { edge: number; color: number; depth: number; door: boolean }[] = [];
  const turrets: { cx: number; cz: number; r: number; rise: number }[] = [];

  const pushArc = (
    cx: number,
    cz: number,
    a0: number,
    a1: number,
    diagX: number,
    diagZ: number,
  ) => {
    const startIdx = pts.length;
    for (let i = 0; i <= segs; i++) {
      const a = a0 + ((a1 - a0) * i) / segs;
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
    // Curved corner shopfront: one centered entrance door + matching adjacent curved display window!
    const mid = startIdx + Math.floor(segs / 2);
    const awnCol = opts.awningColor ?? 0xd96b43;
    awnings.push({ edge: mid - 1, color: awnCol, depth: 0.78, door: false });
    awnings.push({ edge: mid, color: awnCol, depth: 0.78, door: true });
    if (opts.turret !== false && r >= 2.0) {
      // Seat turret drum 100% solidly inside the curved corner quadrant (reach = 0.92 * r < r).
      const turR = r * 0.46;
      const off = r * 0.46 * Math.SQRT1_2;
      turrets.push({
        cx: cx + diagX * off,
        cz: cz + diagZ * off,
        r: turR,
        rise: 2.6,
      });
    }
  };

  // NW corner (x0, z0)
  if (corners.nw) pushArc(x0 + r, z0 + r, Math.PI, Math.PI * 1.5, -1, -1);
  else pts.push([x0, z0]);

  // NE corner (x1, z0)
  if (corners.ne) pushArc(x1 - r, z0 + r, -Math.PI * 0.5, 0, 1, -1);
  else pts.push([x1, z0]);

  // SE corner (x1, z1)
  if (corners.se) pushArc(x1 - r, z1 - r, 0, Math.PI * 0.5, 1, 1);
  else pts.push([x1, z1]);

  // SW corner (x0, z1)
  if (corners.sw) pushArc(x0 + r, z1 - r, Math.PI * 0.5, Math.PI, -1, 1);
  else pts.push([x0, z1]);

  const resolvedRoofKind: PolyRoofKind = opts.roofKind ?? (turrets.length ? 'turret' : 'flat');
  return {
    points: pts,
    lv: opts.lv ?? 0,
    height: opts.height,
    color: opts.color,
    roofKind: resolvedRoofKind,
    roofColor: opts.roofColor ?? 0x4e6478,
    turret: resolvedRoofKind === 'turret' ? turrets[0] : undefined,
    turrets: resolvedRoofKind === 'turret' && turrets.length ? turrets : undefined,
    ...(opts.stepHeight !== undefined ? { stepHeight: opts.stepHeight } : {}),
    ...(opts.stepInset !== undefined ? { stepInset: opts.stepInset } : {}),
    awnings: awnings.length ? awnings : undefined,
    ...(opts.shopfront !== undefined ? { shopfront: opts.shopfront } : {}),
    ...(opts.balconies ? { balconies: true } : {}),
    ...(opts.pilasters ? { pilasters: true } : {}),
    ...(opts.rooftopSign ? { rooftopSign: opts.rooftopSign } : {}),
    ...(opts.autoCarve ? { autoCarve: true } : {}),
    ...(opts.lit !== undefined ? { lit: opts.lit } : {}),
    ...(opts.plain ? { plain: true } : {}),
    tag: opts.tag ?? 'tier2_round_corner',
  };
}

interface MacroLoopEdge {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  dx: number;
  dz: number;
  /** Outward normal in macro-cell coords (one of ±1 on x or z). */
  nx: number;
  nz: number;
  facesRoad: boolean;
}

/**
 * Tier 3 reusable builder: trace the exact outer boundary of ANY simply-connected component of
 * macro-cells (1x1, 2x1, 2x2, or concave L-shaped / T-shaped blocks!), inset edges cleanly from
 * surrounding streets, and round every exposed road-turn convex corner concentrically with the
 * Dual-Grid road curve — producing a street-hugging 2D polygon building with a stepped penthouse!
 */
export function buildStreetHuggingParcel(
  cells: readonly [number, number][],
  S: number,
  ox: number,
  oz: number,
  isRoad: (r: number, c: number) => boolean,
  opts: {
    streetInset?: number;
    sideInset?: number;
    arcSegs?: number;
    height: number;
    color: number;
    roofKind?: PolyRoofKind;
    roofColor?: number;
    awningColor?: number;
    lv?: number;
    stepped?: boolean;
    stepHeight?: number;
    stepInset?: number;
    shopfront?: PolyBuilding['shopfront'];
    balconies?: boolean;
    pilasters?: boolean;
    rooftopSign?: PolyBuilding['rooftopSign'];
    autoCarve?: boolean;
    lit?: number;
    plain?: boolean;
    tag?: string;
  },
): PolyBuilding | null {
  if (!cells.length) return null;
  const set = new Set(cells.map(([r, c]) => `${r},${c}`));
  const has = (r: number, c: number) => set.has(`${r},${c}`);

  // 1. Collect directed unit macro-edges in polySignedArea > 0 order (interior on right, outward normal = (+dz, -dx)).
  const rawEdges: MacroLoopEdge[] = [];
  for (const [r, c] of cells) {
    if (!has(r - 1, c)) {
      rawEdges.push({
        x0: c,
        z0: r,
        x1: c + 1,
        z1: r,
        dx: 1,
        dz: 0,
        nx: 0,
        nz: -1,
        facesRoad: isRoad(r - 1, c),
      });
    }
    if (!has(r, c + 1)) {
      rawEdges.push({
        x0: c + 1,
        z0: r,
        x1: c + 1,
        z1: r + 1,
        dx: 0,
        dz: 1,
        nx: 1,
        nz: 0,
        facesRoad: isRoad(r, c + 1),
      });
    }
    if (!has(r + 1, c)) {
      rawEdges.push({
        x0: c + 1,
        z0: r + 1,
        x1: c,
        z1: r + 1,
        dx: -1,
        dz: 0,
        nx: 0,
        nz: 1,
        facesRoad: isRoad(r + 1, c),
      });
    }
    if (!has(r, c - 1)) {
      rawEdges.push({
        x0: c,
        z0: r + 1,
        x1: c,
        z1: r,
        dx: 0,
        dz: -1,
        nx: -1,
        nz: 0,
        facesRoad: isRoad(r, c - 1),
      });
    }
  }
  if (rawEdges.length < 4) return null;

  // 2. Chain directed edges into one closed outer boundary loop (taking rightmost turn at kissing vertices).
  const byStart = new Map<string, MacroLoopEdge[]>();
  for (const e of rawEdges) {
    const k = `${e.x0},${e.z0}`;
    const list = byStart.get(k);
    if (list) list.push(e);
    else byStart.set(k, [e]);
  }
  // Pick top-left-most edge so we always trace the outer perimeter.
  rawEdges.sort((a, b) => a.z0 - b.z0 || a.x0 - b.x0);
  const used = new Set<MacroLoopEdge>();
  const loop: MacroLoopEdge[] = [];
  let cur = rawEdges[0];
  while (cur && !used.has(cur)) {
    used.add(cur);
    loop.push(cur);
    const nexts = (byStart.get(`${cur.x1},${cur.z1}`) ?? []).filter((e) => !used.has(e));
    if (!nexts.length) break;
    if (nexts.length === 1) {
      cur = nexts[0];
    } else {
      // Prefer clockwise/rightmost outer turn (cross > 0)
      nexts.sort((a, b) => {
        const ca = cur.dx * a.dz - cur.dz * a.dx;
        const cb = cur.dx * b.dz - cur.dz * b.dx;
        return cb - ca;
      });
      cur = nexts[0];
    }
  }
  if (loop.length < 4) return null;

  // 3. Merge collinear consecutive edges while preserving whether each side faces a road.
  const merged: MacroLoopEdge[] = [];
  for (const e of loop) {
    const prev = merged[merged.length - 1];
    if (prev && prev.dx === e.dx && prev.dz === e.dz) {
      prev.x1 = e.x1;
      prev.z1 = e.z1;
      prev.facesRoad = prev.facesRoad || e.facesRoad;
    } else {
      merged.push({ ...e });
    }
  }
  if (merged.length > 1) {
    const first = merged[0];
    const last = merged[merged.length - 1];
    if (first.dx === last.dx && first.dz === last.dz) {
      first.x0 = last.x0;
      first.z0 = last.z0;
      first.facesRoad = first.facesRoad || last.facesRoad;
      merged.pop();
    }
  }
  if (merged.length < 4) return null;

  // 4. Convert to world-tile coords with clean inward street/side setbacks, then round convex road corners!
  const streetIn = opts.streetInset ?? 0.45;
  const sideIn = opts.sideInset ?? 0.5;
  const segs = Math.max(4, opts.arcSegs ?? 6);
  const m = merged.length;

  // Compute inset corner positions (every vertex is the intersection of two orthogonal offset lines).
  const insetCorners: [number, number][] = [];
  for (let i = 0; i < m; i++) {
    const prev = merged[(i + m - 1) % m];
    const curE = merged[i];
    const inPrev = prev.facesRoad ? streetIn : sideIn;
    const inCur = curE.facesRoad ? streetIn : sideIn;
    const vx = ox + curE.x0 * S - (prev.nx * inPrev + curE.nx * inCur);
    const vz = oz + curE.z0 * S - (prev.nz * inPrev + curE.nz * inCur);
    insetCorners.push([vx, vz]);
  }

  const pts: [number, number][] = [];
  const awnings: { edge: number; color: number; depth: number }[] = [];
  const awnCol = opts.awningColor ?? 0x2f857b;

  for (let i = 0; i < m; i++) {
    const prev = merged[(i + m - 1) % m];
    const curE = merged[i];
    const [vx, vz] = insetCorners[i];
    const [pvx, pvz] = insetCorners[(i + m - 1) % m];
    const [nvx, nvz] = insetCorners[(i + 1) % m];
    const lenPrev = Math.hypot(vx - pvx, vz - pvz);
    const lenNext = Math.hypot(nvx - vx, nvz - vz);
    const cross = prev.dx * curE.dz - prev.dz * curE.dx; // > 0 convex, < 0 concave

    if (cross > 0 && prev.facesRoad && curE.facesRoad) {
      // Exposed road-turn convex corner -> smooth concentric circular arc!
      const r = Math.min(S * 0.5 - streetIn, lenPrev * 0.46, lenNext * 0.46);
      if (r >= 0.8) {
        // Entry point on incoming edge, exit point on outgoing edge, center inward along (-prev.n - cur.n)
        const sx = vx - prev.dx * r;
        const sz = vz - prev.dz * r;
        const cx = sx - prev.nx * r;
        const cz = sz - prev.nz * r;
        const a0 = Math.atan2(sz - cz, sx - cx);
        let a1 = Math.atan2(vz + curE.dz * r - cz, vx + curE.dx * r - cx);
        // Ensure clockwise (+angle in (x,z) screen coords) sweep of +pi/2
        while (a1 <= a0) a1 += Math.PI * 2;
        if (a1 - a0 > Math.PI) a1 -= Math.PI * 2;
        const startIdx = pts.length;
        for (let k = 0; k <= segs; k++) {
          const a = a0 + ((a1 - a0) * k) / segs;
          pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
        }
        awnings.push({ edge: startIdx + Math.floor(segs / 2), color: awnCol, depth: 0.75 });
        continue;
      }
    } else if (cross > 0 && (prev.facesRoad || curE.facesRoad)) {
      // Street-to-side convex corner -> subtle architectural 45° chamfer (0.75t = 1.5 m)
      const ch = Math.min(0.75, lenPrev * 0.25, lenNext * 0.25);
      if (ch >= 0.35) {
        pts.push([vx - prev.dx * ch, vz - prev.dz * ch]);
        pts.push([vx + curE.dx * ch, vz + curE.dz * ch]);
        continue;
      }
    }
    pts.push([vx, vz]);
  }

  return {
    points: pts,
    lv: opts.lv ?? 0,
    height: opts.height,
    color: opts.color,
    roofKind: opts.roofKind ?? (opts.stepped !== false ? 'stepped' : 'flat'),
    roofColor: opts.roofColor ?? 0x4a4662,
    stepHeight: opts.stepHeight ?? 2.0,
    stepInset: opts.stepInset ?? 0.72,
    awnings: awnings.length ? awnings : undefined,
    ...(opts.shopfront !== undefined ? { shopfront: opts.shopfront } : {}),
    ...(opts.balconies ? { balconies: true } : {}),
    ...(opts.pilasters ? { pilasters: true } : {}),
    ...(opts.rooftopSign ? { rooftopSign: opts.rooftopSign } : {}),
    ...(opts.autoCarve ? { autoCarve: true } : {}),
    ...(opts.lit !== undefined ? { lit: opts.lit } : {}),
    ...(opts.plain ? { plain: true } : {}),
    tag: opts.tag ?? 'tier3_poly_parcel',
  };
}

/**
 * Sample a smooth curved world-tile polyline `[tx, tz][]` through Dual-Grid macro-cell waypoints
 * `[[r0, c0], [r1, c1], ...]`. Replaces 90° turns with exact quarter-circle arcs matching the
 * Dual-Grid street curvature (`radius = S * 0.5`), ready for `b.vehicle()` escorts (`ch5a`/`ch5b`)
 * and `b.trail()` slipper trails (`ch1`).
 */
export function dualTrack(
  layer: Pick<DualRoadLayer, 'ox' | 'oz' | 'cellSize'>,
  waypoints: readonly [number, number][],
  opts?: { arcSteps?: number; laneOffset?: number },
): [number, number][] {
  if (!waypoints.length) return [];
  const S = layer.cellSize;
  const centers: [number, number][] = waypoints.map(([r, c]) => [
    layer.ox + (c + 0.5) * S,
    layer.oz + (r + 0.5) * S,
  ]);
  if (centers.length === 1) return centers;

  const arcSteps = Math.max(2, opts?.arcSteps ?? 5);
  const raw: [number, number][] = [centers[0]];

  for (let i = 1; i < centers.length - 1; i++) {
    const prev = centers[i - 1];
    const cur = centers[i];
    const next = centers[i + 1];
    const dx0 = cur[0] - prev[0],
      dz0 = cur[1] - prev[1];
    const dx1 = next[0] - cur[0],
      dz1 = next[1] - cur[1];
    const len0 = Math.hypot(dx0, dz0);
    const len1 = Math.hypot(dx1, dz1);
    if (len0 < 1e-4 || len1 < 1e-4) continue;
    const vx0 = dx0 / len0,
      vz0 = dz0 / len0;
    const vx1 = dx1 / len1,
      vz1 = dz1 / len1;
    const cross = vx0 * vz1 - vz0 * vx1;
    const dot = vx0 * vx1 + vz0 * vz1;
    if (Math.abs(cross) < 0.08) {
      raw.push(cur);
      continue;
    }
    const rArc = Math.min(S * 0.5, len0 * 0.45, len1 * 0.45);
    const ax = cur[0] - vx0 * rArc,
      az = cur[1] - vz0 * rArc;
    const bx = cur[0] + vx1 * rArc,
      bz = cur[1] + vz1 * rArc;
    if (Math.abs(dot) < 0.08) {
      // Exact 90° quarter-circle arc matching Dual-Grid street curvature!
      const cx = ax + vx1 * rArc;
      const cz = az + vz1 * rArc;
      for (let k = 0; k <= arcSteps; k++) {
        const ang = (Math.PI * 0.5 * k) / arcSteps;
        const cs = Math.cos(ang),
          sn = Math.sin(ang);
        raw.push([cx + (-vx1 * cs + vx0 * sn) * rArc, cz + (-vz1 * cs + vz0 * sn) * rArc]);
      }
    } else {
      // Smooth quadratic Bezier corner for non-90° bends
      for (let k = 0; k <= arcSteps; k++) {
        const t = k / arcSteps,
          u = 1 - t;
        raw.push([
          u * u * ax + 2 * u * t * cur[0] + t * t * bx,
          u * u * az + 2 * u * t * cur[1] + t * t * bz,
        ]);
      }
    }
  }
  raw.push(centers[centers.length - 1]);

  // Deduplicate near-coincident consecutive samples
  const clean: [number, number][] = [];
  for (const pt of raw) {
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) > 0.08) clean.push(pt);
  }

  const off = opts?.laneOffset ?? 0;
  if (Math.abs(off) < 1e-4 || clean.length < 2) return clean;

  // Offset perpendicular to the right of travel: right normal of (tx, tz) in (x, z) is (-tz, tx).
  return clean.map((pt, i) => {
    const p0 = clean[Math.max(0, i - 1)];
    const p1 = clean[Math.min(clean.length - 1, i + 1)];
    const dx = p1[0] - p0[0],
      dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz) || 1;
    const rx = -dz / len,
      rz = dx / len;
    return [pt[0] + rx * off, pt[1] + rz * off] as [number, number];
  });
}

/**
 * Apply Tier 1 automatic 45° corner chamfers (`b.bevel`) to a solid grid building rect `[bx0..bx1] x [bz0..bz1]`
 * on every exposed L-turn road corner. Restores +2.34 m corner sidewalk clearance with zero engine changes!
 */
function applyTier1Chamfers(
  b: LevelBuilder,
  bx0: number,
  bz0: number,
  bx1: number,
  bz1: number,
  corners: CornerFlags,
  lv: number,
): boolean {
  const w = bx1 - bx0 + 1;
  const d = bz1 - bz0 + 1;
  const twoTile = w >= 5 && d >= 5;
  let chamfered = false;

  if (corners.nw) {
    chamfered = true;
    if (twoTile) {
      b.carve(bx0, bz0, bx0, bz0, F.SIDEWALK);
      b.bevel(bx0 + 1, bz0, BEVEL.NW, lv);
      b.bevel(bx0, bz0 + 1, BEVEL.NW, lv);
    } else {
      b.bevel(bx0, bz0, BEVEL.NW, lv);
    }
  }
  if (corners.ne) {
    chamfered = true;
    if (twoTile) {
      b.carve(bx1, bz0, bx1, bz0, F.SIDEWALK);
      b.bevel(bx1 - 1, bz0, BEVEL.NE, lv);
      b.bevel(bx1, bz0 + 1, BEVEL.NE, lv);
    } else {
      b.bevel(bx1, bz0, BEVEL.NE, lv);
    }
  }
  if (corners.sw) {
    chamfered = true;
    if (twoTile) {
      b.carve(bx0, bz1, bx0, bz1, F.SIDEWALK);
      b.bevel(bx0 + 1, bz1, BEVEL.SW, lv);
      b.bevel(bx0, bz1 - 1, BEVEL.SW, lv);
    } else {
      b.bevel(bx0, bz1, BEVEL.SW, lv);
    }
  }
  if (corners.se) {
    chamfered = true;
    if (twoTile) {
      b.carve(bx1, bz1, bx1, bz1, F.SIDEWALK);
      b.bevel(bx1 - 1, bz1, BEVEL.SE, lv);
      b.bevel(bx1, bz1 - 1, BEVEL.SE, lv);
    } else {
      b.bevel(bx1, bz1, BEVEL.SE, lv);
    }
  }
  return chamfered;
}

/**
 * Compile an open-ground 12 m macro-grid + Dual-Grid city onto `LevelBuilder`, supporting all three
 * building tiers (`#` Tier 1 chamfer+gable, `R` Tier 2 concentric round-corner tower, `B` Tier 3
 * street-hugging polygon parcel) alongside enterable `S` pass-through shops & `C` covered arcades!
 */
export function compileDualCity(b: LevelBuilder, spec: DualCitySpec): DualCityResult {
  const rows = parseMacroRows(spec.grid);
  const R = rows.length;
  const C = rows[0].length;
  const S = spec.cellSize ?? 6;
  const ox = spec.ox ?? 6;
  const oz = spec.oz ?? 6;
  const swMargin = spec.sidewalkMargin ?? 1.0;
  const lv = spec.lv ?? 0;
  const fillBg = spec.fillBackground ?? lv === 0;
  const groundFloor = spec.groundFloor ?? F.GRASS;
  const borderWall = spec.borderWall !== undefined ? spec.borderWall : lv === 0 ? WALL.HEDGE : null;

  const chAt = (r: number, c: number) => (r >= 0 && r < R && c >= 0 && c < C ? rows[r][c] : '_');
  const isRoad = (r: number, c: number) => {
    const ch = chAt(r, c);
    return ch === '.' || ch === 'X';
  };
  const isBldgChar = (ch: string) => ch === '#' || ch === 'R' || ch === 'B' || ch === 'S';
  const isWalkZone = (r: number, c: number) => {
    const ch = chAt(r, c);
    return ch === '.' || ch === 'X' || ch === 'P' || ch === 'A' || ch === 'G' || ch === 'C';
  };

  const cellRect = (r: number, c: number): Rect => ({
    x0: ox + c * S,
    z0: oz + r * S,
    x1: ox + (c + 1) * S - 1,
    z1: oz + (r + 1) * S - 1,
    lv,
  });
  const cellCenter = (r: number, c: number): [number, number] => [
    ox + c * S + Math.floor(S / 2),
    oz + r * S + Math.floor(S / 2),
  ];

  // 1. Open-Ground Foundation (skipped for scoped overlays / upper-storey lv >= 1 viaducts & hilltops!)
  b.level(lv);
  if (fillBg) {
    if (borderWall !== null) {
      b.walls(0, 0, b.W - 1, b.H - 1, borderWall, 6.4);
    }
    b.carve(
      Math.max(1, ox - 2),
      Math.max(1, oz - 2),
      Math.min(b.W - 2, ox + C * S + 1),
      Math.min(b.H - 2, oz + R * S + 1),
      groundFloor,
    );
  }

  // 2. Build & Register Dual-Grid Road Layer (exact 5 C1 shapes, 0 adapters)
  const cells: number[] = new Array(R * C).fill(0);
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      cells[r * C + c] = isRoad(r, c) ? 1 : 0;
    }
  }
  const layer: DualRoadLayer = {
    id: spec.id,
    lv,
    cellSize: S,
    ox,
    oz,
    cols: C,
    rows: R,
    cells,
    sidewalkMargin: swMargin,
    ...(spec.surfaceTheme ? { surfaceTheme: spec.surfaceTheme } : {}),
    ...(spec.crosswalks?.length ? { crosswalks: spec.crosswalks } : {}),
    ...(spec.autoCrosswalks ? { autoCrosswalks: true } : {}),
  };
  b.dualRoad(layer);

  // Rasterize exact Dual-Grid SDF onto the 2 m simulation grid (F.SIDEWALK at pad=0, F.ASPHALT at pad=-swMargin).
  // Respect reserved '_' and water '~' cells so Dual-Grid rasterization never overwrites bespoke landmarks or canals!
  for (let dr = -1; dr < R; dr++) {
    for (let dc = -1; dc < C; dc++) {
      const mask =
        (isRoad(dr, dc) ? 1 : 0) |
        (isRoad(dr, dc + 1) ? 2 : 0) |
        (isRoad(dr + 1, dc + 1) ? 4 : 0) |
        (isRoad(dr + 1, dc) ? 8 : 0);
      if (!mask) continue;
      const dx0 = ox + (dc + 0.5) * S;
      const dz0 = oz + (dr + 0.5) * S;
      const tx0 = Math.max(1, Math.floor(dx0));
      const tx1 = Math.min(b.W - 2, Math.ceil(dx0 + S) - 1);
      const tz0 = Math.max(1, Math.floor(dz0));
      const tz1 = Math.min(b.H - 2, Math.ceil(dz0 + S) - 1);
      for (let tz = tz0; tz <= tz1; tz++) {
        const lz = tz + 0.5 - dz0;
        const mr = Math.floor((tz - oz) / S);
        for (let tx = tx0; tx <= tx1; tx++) {
          const mc = Math.floor((tx - ox) / S);
          const mch = chAt(mr, mc);
          if (mch === '_' || mch === '~') continue;
          const lx = tx + 0.5 - dx0;
          if (inDualShape(lx, lz, S, mask, -swMargin)) {
            b.carve(tx, tz, tx, tz, F.ASPHALT);
          } else if (inDualShape(lx, lz, S, mask, 0)) {
            if (b.floor[lv * b.W * b.H + tz * b.W + tx] !== F.ASPHALT) {
              b.carve(tx, tz, tx, tz, F.SIDEWALK);
            }
          }
        }
      }
    }
  }

  const shops: Rect[] = [];
  const plazas: Rect[] = [];
  const arcades: Rect[] = [];
  const reserved: Rect[] = [];
  let buildings = 0;
  let tier1Count = 0;
  let tier2Count = 0;
  let tier3Count = 0;

  // 3. Stamp non-road macro cells onto the Open Ground
  const usedBldg = new Set<number>();
  let bldgColorIdx = 0;

  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const ch = rows[r][c];
      const rect = cellRect(r, c);
      const [cx, cz] = cellCenter(r, c);

      if (ch === '_') {
        // Reserved Custom Landmark Slot: untouched by compiler so bespoke landmarks/rails/garages stamp cleanly here!
        reserved.push(rect);
      } else if (ch === '~') {
        // Canal / River / Water cell (clipped cleanly out of adjacent Dual-Grid road paint by ground.ts!)
        b.carve(rect.x0, rect.z0, rect.x1, rect.z1, F.WATER);
      } else if (ch === 'P') {
        // Civic Plaza (seamless paver courtyard abutting Dual-Grid streets)
        b.carve(rect.x0, rect.z0, rect.x1, rect.z1, F.SIDEWALK);
        if (S >= 6) {
          b.carve(rect.x0 + 1, rect.z0 + 1, rect.x1 - 1, rect.z1 - 1, F.CONCRETE);
        }
        if (chAt(r - 1, c) !== 'P' && chAt(r, c - 1) !== 'P') {
          if (chAt(r, c + 1) === 'P' && chAt(r + 1, c) === 'P') {
            b.prop('fountain', rect.x1, rect.z1, 2, 2);
          } else {
            b.prop('fountain', cx - 1, cz - 1, 2, 2);
          }
          b.lamp(rect.x0 + 1, rect.z0 + 1);
        }
        plazas.push(rect);
      } else if (ch === 'A') {
        // Service Back-Alley (F.CONCRETE connecting behind shops)
        b.carve(rect.x0, rect.z0, rect.x1, rect.z1, F.CONCRETE);
        if ((r + c) % 2 === 0) {
          b.lamp(cx + 0.5, cz + 0.5);
        }
        if (isBldgChar(chAt(r - 1, c))) {
          b.prop('dumpster', rect.x0 + 1, rect.z0, 1, 1);
        }
      } else if (ch === 'G') {
        // Pocket park on open grass
        if (
          (isRoad(r - 1, c) || isRoad(r + 1, c) || isRoad(r, c - 1) || isRoad(r, c + 1)) &&
          (r * 7 + c * 11) % 3 === 0
        ) {
          b.prop('tree', cx, cz, 1, 1);
        }
      } else if (ch === 'X') {
        // Roadblock across a street cell — forces players into adjacent 'S' pass-through shop!
        const horiz = isRoad(r, c - 1) || isRoad(r, c + 1);
        if (horiz) {
          b.prop('truck', cx - 1, rect.z0, 2, Math.min(4, S), { color: 0xc2410c });
          b.prop('barrier', cx - 1, rect.z1 - 1, 2, 2);
        } else {
          b.prop('truck', rect.x0, cz - 1, Math.min(4, S), 2, { color: 0xc2410c });
          b.prop('barrier', rect.x1 - 1, cz - 1, 2, 2);
        }
      } else if (ch === 'S') {
        // Enterable 2 m Grid Front-Door -> Interior Shop -> Back-Door Pass-Through Building (ROAD = 0!)
        if (usedBldg.has(r * C + c)) continue;
        const mergeRight = chAt(r, c + 1) === 'S' && !usedBldg.has(r * C + c + 1);
        usedBldg.add(r * C + c);
        if (mergeRight) usedBldg.add(r * C + c + 1);

        const cEnd = mergeRight ? c + 1 : c;
        const sx0 = rect.x0;
        const sz0 = rect.z0;
        const sx1 = mergeRight ? rect.x1 + S : rect.x1;
        const sz1 = rect.z1;
        const col = 0x2a7470; // Kwik Mart teal storefront

        b.fill(sx0, sz0, sx1, sz1);
        b.walls(sx0, sz0, sx1, sz1, WALL.BUILDING, 8.4);
        b.carve(sx0 + 1, sz0 + 1, sx1 - 1, sz1 - 1, F.INTERIOR);
        b.facadeStyle(sx0, sz0, sx1, sz1, { color: col, storeys: 2 });

        // Clean 1-tile exterior corner bevels on any L-turn road corners (never touches centered doors!)
        if (isRoad(r - 1, c) && isRoad(r, c - 1)) b.bevel(sx0, sz0, BEVEL.NW, lv);
        if (isRoad(r - 1, cEnd) && isRoad(r, cEnd + 1)) b.bevel(sx1, sz0, BEVEL.NE, lv);
        if (isRoad(r + 1, c) && isRoad(r, c - 1)) b.bevel(sx0, sz1, BEVEL.SW, lv);
        if (isRoad(r + 1, cEnd) && isRoad(r, cEnd + 1)) b.bevel(sx1, sz1, BEVEL.SE, lv);

        const midX = Math.floor((sx0 + sx1) / 2);
        const midZ = Math.floor((sz0 + sz1) / 2);
        if (isWalkZone(r - 1, c) || (mergeRight && isWalkZone(r - 1, c + 1))) {
          b.carve(midX - 1, sz0, midX, sz0, F.INTERIOR);
          b.lamp(midX, sz0 - 0.8);
        }
        if (isWalkZone(r + 1, c) || (mergeRight && isWalkZone(r + 1, c + 1))) {
          b.carve(midX - 1, sz1, midX, sz1, F.INTERIOR);
          b.lamp(midX, sz1 + 1.8);
        }
        if (isWalkZone(r, c - 1)) {
          b.carve(sx0, midZ - 1, sx0, midZ, F.INTERIOR);
        }
        if (isWalkZone(r, mergeRight ? c + 2 : c + 1)) {
          b.carve(sx1, midZ - 1, sx1, midZ, F.INTERIOR);
        }

        if (sx1 - sx0 >= 9) {
          b.prop('shelf', sx0 + 2, sz0 + 2, 1, 2);
          b.prop('shelf', sx1 - 2, sz0 + 2, 1, 2);
          b.prop('counter', sx0 + 2, sz1 - 2, 2, 1);
        }
        b.lamp(midX + 0.5, midZ + 0.5);
        shops.push({ x0: sx0, z0: sz0, x1: sx1, z1: sz1, lv });
        buildings++;
      } else if (ch === 'C') {
        // Multi-Storey Covered Arcade: lv0 paved walkthrough under lv1 upper building rooms!
        b.carve(rect.x0, rect.z0, rect.x1, rect.z1, F.CONCRETE);
        b.fill(rect.x0, rect.z0, rect.x0, rect.z0);
        b.walls(rect.x0, rect.z0, rect.x0, rect.z0, WALL.BUILDING, 8.4);
        b.fill(rect.x1, rect.z0, rect.x1, rect.z0);
        b.walls(rect.x1, rect.z0, rect.x1, rect.z0, WALL.BUILDING, 8.4);
        b.fill(rect.x0, rect.z1, rect.x0, rect.z1);
        b.walls(rect.x0, rect.z1, rect.x0, rect.z1, WALL.BUILDING, 8.4);
        b.fill(rect.x1, rect.z1, rect.x1, rect.z1);
        b.walls(rect.x1, rect.z1, rect.x1, rect.z1, WALL.BUILDING, 8.4);
        b.lamp(cx + 0.5, cz + 0.5);
        if (b.levels >= 2) {
          b.level(lv + 1);
          b.fill(rect.x0, rect.z0, rect.x1, rect.z1);
          b.walls(rect.x0, rect.z0, rect.x1, rect.z1, WALL.BUILDING, 4.2);
          b.facadeStyle(rect.x0, rect.z0, rect.x1, rect.z1, { color: 0xd9c2a8, storeys: 1 });
          b.level(lv);
        }
        arcades.push(rect);
      } else if (ch === 'R') {
        // Tier 2: Concentric Round Corner Tower (PolyBuilding with exact concentric Dual-Grid arc!)
        if (usedBldg.has(r * C + c)) continue;
        const mergeRight = chAt(r, c + 1) === 'R' && !usedBldg.has(r * C + c + 1);
        usedBldg.add(r * C + c);
        if (mergeRight) usedBldg.add(r * C + c + 1);
        const cEnd = mergeRight ? c + 1 : c;

        // Clean sidewalk apron beneath the rounded building so curved sidewalk wraps flush to plinth!
        const x0Tile = rect.x0;
        const z0Tile = rect.z0;
        const x1Tile = mergeRight ? rect.x1 + S : rect.x1;
        const z1Tile = rect.z1;
        b.carve(x0Tile, z0Tile, x1Tile, z1Tile, F.SIDEWALK);

        // Set back 0.45t from adjacent non-road buildings so round towers stay distinct silhouettes
        const padW = isBldgChar(chAt(r, c - 1)) ? 0.5 : 0;
        const padE = isBldgChar(chAt(r, cEnd + 1)) ? 0.5 : 0;
        const padN = isBldgChar(chAt(r - 1, c)) || isBldgChar(chAt(r - 1, cEnd)) ? 0.5 : 0;
        const padS = isBldgChar(chAt(r + 1, c)) || isBldgChar(chAt(r + 1, cEnd)) ? 0.5 : 0;

        const corners: CornerFlags = {
          nw: isRoad(r - 1, c) && isRoad(r, c - 1),
          ne: isRoad(r - 1, cEnd) && isRoad(r, cEnd + 1),
          sw: isRoad(r + 1, c) && isRoad(r, c - 1),
          se: isRoad(r + 1, cEnd) && isRoad(r, cEnd + 1),
        };
        // If no strict 2-road L-turn, softly round whichever corner faces an open plaza/road!
        if (!corners.nw && !corners.ne && !corners.sw && !corners.se) {
          corners.ne = isRoad(r - 1, cEnd) || isRoad(r, cEnd + 1);
          corners.se = !corners.ne && (isRoad(r + 1, cEnd) || isRoad(r, cEnd + 1));
          corners.nw = !corners.ne && !corners.se;
        }

        const col =
          tier2Count === 0 ? 0xd8cce2 : BLDG_PALETTE[(bldgColorIdx + 5) % BLDG_PALETTE.length];
        const roofCol = TURRET_ROOFS[tier2Count % TURRET_ROOFS.length];
        const awnCol = AWNING_COLORS[tier2Count % AWNING_COLORS.length];
        const h = tier2Count === 0 ? 7.6 : BLDG_HEIGHTS[(bldgColorIdx + 2) % BLDG_HEIGHTS.length];
        bldgColorIdx++;

        const pb = buildRoundCornerPoly(
          x0Tile + padW,
          z0Tile + padN,
          x1Tile + 1 - padE,
          z1Tile + 1 - padS,
          corners,
          {
            arcRadius: S * 0.5,
            arcSegs: 6,
            height: h,
            color: col,
            roofColor: roofCol,
            awningColor: awnCol,
            lv,
            turret: true,
            lit: spec.lit,
            plain: spec.plain,
            tag: `tier2_round_${r}_${c}`,
          },
        );
        b.polyBuilding(pb);
        tier2Count++;
        buildings++;
      } else if (ch === 'B') {
        // Tier 3: Hybrid Street-Hugging 2D Polygon Exterior Parcel (flood-fill connected 'B' cells!)
        if (usedBldg.has(r * C + c)) continue;
        const comp: [number, number][] = [];
        const q: [number, number][] = [[r, c]];
        usedBldg.add(r * C + c);
        while (q.length) {
          const [cr, cc] = q.shift()!;
          comp.push([cr, cc]);
          for (const [dr, dc] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const nr = cr + dr,
              nc = cc + dc;
            if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
            if (rows[nr][nc] === 'B' && !usedBldg.has(nr * C + nc)) {
              usedBldg.add(nr * C + nc);
              q.push([nr, nc]);
            }
          }
        }
        // Carve clean sidewalk apron beneath every cell of the polygon parcel
        for (const [cr, cc] of comp) {
          const crRect = cellRect(cr, cc);
          b.carve(crRect.x0, crRect.z0, crRect.x1, crRect.z1, F.SIDEWALK);
        }
        const col = BLDG_PALETTE[(bldgColorIdx + 2) % BLDG_PALETTE.length];
        const awnCol = AWNING_COLORS[(tier3Count + 1) % AWNING_COLORS.length];
        const h = tier3Count % 2 === 0 ? 6.4 : 5.4;
        bldgColorIdx++;

        const pb = buildStreetHuggingParcel(comp, S, ox, oz, isRoad, {
          streetInset: 0.45,
          sideInset: 0.45,
          arcSegs: 6,
          height: h,
          color: col,
          roofColor: 0x4a4662,
          awningColor: awnCol,
          lv,
          stepped: true,
          lit: spec.lit,
          plain: spec.plain,
          tag: `tier3_parcel_${r}_${c}`,
        });
        if (pb) {
          b.polyBuilding(pb);
          tier3Count++;
          buildings++;
        }
      } else if (ch === '#') {
        // Tier 1: Auto 45° Chamfered Corner Building + Gable/Flat Roof Variety (zero engine changes!)
        if (usedBldg.has(r * C + c)) continue;
        const mergeRight =
          chAt(r, c + 1) === '#' && !usedBldg.has(r * C + c + 1) && (r * 3 + c) % 2 === 0;
        usedBldg.add(r * C + c);
        if (mergeRight) usedBldg.add(r * C + c + 1);

        const cEnd = mergeRight ? c + 1 : c;
        const padW = isBldgChar(chAt(r, c - 1)) ? 1 : 0;
        const padE = isBldgChar(chAt(r, cEnd + 1)) ? 1 : 0;
        const padN = isBldgChar(chAt(r - 1, c)) || isBldgChar(chAt(r - 1, cEnd)) ? 1 : 0;
        const padS = isBldgChar(chAt(r + 1, c)) || isBldgChar(chAt(r + 1, cEnd)) ? 1 : 0;

        const bx0 = rect.x0 + padW;
        const bz0 = rect.z0 + padN;
        const bx1 = (mergeRight ? rect.x1 + S : rect.x1) - padE;
        const bz1 = rect.z1 - padS;

        if (bx1 - bx0 >= 3 && bz1 - bz0 >= 3) {
          const corners: CornerFlags = {
            nw: padN === 0 && padW === 0 && isRoad(r - 1, c) && isRoad(r, c - 1),
            ne: padN === 0 && padE === 0 && isRoad(r - 1, cEnd) && isRoad(r, cEnd + 1),
            sw: padS === 0 && padW === 0 && isRoad(r + 1, c) && isRoad(r, c - 1),
            se: padS === 0 && padE === 0 && isRoad(r + 1, cEnd) && isRoad(r, cEnd + 1),
          };
          const hasCorner = !!(corners.nw || corners.ne || corners.sw || corners.se);
          const col = BLDG_PALETTE[bldgColorIdx % BLDG_PALETTE.length];
          const useGable = !hasCorner && bldgColorIdx % 3 === 1;
          const h = useGable ? 5.6 : BLDG_HEIGHTS[bldgColorIdx % BLDG_HEIGHTS.length];
          const roofCol = GABLE_ROOFS[bldgColorIdx % GABLE_ROOFS.length];
          bldgColorIdx++;

          b.fill(bx0, bz0, bx1, bz1);
          b.walls(bx0, bz0, bx1, bz1, WALL.BUILDING, h);
          b.facadeStyle(bx0, bz0, bx1, bz1, {
            color: col,
            storeys: h >= 8 ? 2 : 1,
            ...(useGable ? { roofKind: 'gable' as const, roof: roofCol } : {}),
          });

          if (hasCorner) {
            applyTier1Chamfers(b, bx0, bz0, bx1, bz1, corners, lv);
          }
          tier1Count++;
          buildings++;
        }
      }
    }
  }

  // 4. Add warm street lamps along Dual-Grid road edges
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      if (!isRoad(r, c)) continue;
      if ((r + c) % 3 !== 0) continue;
      const rect = cellRect(r, c);
      if (!isRoad(r - 1, c)) b.lamp(rect.x0 + S * 0.5, rect.z0 + 0.6);
      else if (!isRoad(r + 1, c)) b.lamp(rect.x0 + S * 0.5, rect.z1 + 0.4);
    }
  }

  return {
    layer,
    cellRect,
    cellCenter,
    track: (waypoints, opts) => dualTrack(layer, waypoints, opts),
    shops,
    plazas,
    arcades,
    reserved,
    buildings,
    tier1Count,
    tier2Count,
    tier3Count,
  };
}

export interface TownhouseRowSpec {
  /** Outer bounds of the row strip (inclusive tile coords). */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Direction the townhouse row runs ('x' = street runs E-W, subdivide along X; 'z' = subdivide along Z). */
  axis: 'x' | 'z';
  lv?: number;
  /** Individual townhouse bay width in tiles (default 7 = 14 m; prevents giant sideways barn roofs!). */
  bayWidth?: number;
  /** Alternating wall heights in metres (default [6.4, 8.4, 10.5, 8.4]). */
  heights?: readonly number[];
  /** Facade color palette cycled per townhouse bay. */
  palette?: readonly number[];
  /** Pitched roof color palette cycled per gable townhouse bay. */
  roofPalette?: readonly number[];
  /** Fraction/pattern of bays with pitched gables (default: 2 out of 3 bays gabled, rest flat parapet). */
  gableEvery?: number;
  /** Seed for deterministic height/color variation. */
  seed?: number;
}

const TOWNHOUSE_PALETTE = [
  0x6a3c62, 0x7c485e, 0x5c426e, 0x3d6680, 0x7a4854, 0x5c488a, 0x4a5286,
] as const;
const TOWNHOUSE_ROOFS = [0x3b213a, 0x422436, 0x342442, 0x243e52, 0x452630, 0x342a52] as const;
const TOWNHOUSE_HEIGHTS = [8.4, 10.5, 6.4, 10.5, 8.4, 11.4] as const;

/**
 * Subdivide a long urban/canalfront backdrop strip into distinct 6–8 tile individual townhouses with
 * varied heights, varied palettes, street-aligned gable ridges (`ridgeAxis`), and coping parapets on flat bays.
 * Eliminates monolithic 40 m wide sideways barn roofs!
 */
export function buildTownhouseRow(b: LevelBuilder, spec: TownhouseRowSpec): Rect[] {
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  const x0 = Math.min(spec.x0, spec.x1);
  const z0 = Math.min(spec.z0, spec.z1);
  const x1 = Math.max(spec.x0, spec.x1);
  const z1 = Math.max(spec.z0, spec.z1);
  const bayW = Math.max(4, spec.bayWidth ?? 7);
  const heights = spec.heights?.length ? spec.heights : TOWNHOUSE_HEIGHTS;
  const palette = spec.palette?.length ? spec.palette : TOWNHOUSE_PALETTE;
  const roofPal = spec.roofPalette?.length ? spec.roofPalette : TOWNHOUSE_ROOFS;
  const seed = spec.seed ?? x0 * 7 + z0 * 13;
  const out: Rect[] = [];

  try {
    b.level(lv);
    const lo = spec.axis === 'x' ? x0 : z0;
    const hi = spec.axis === 'x' ? x1 : z1;
    let idx = 0;
    for (let pos = lo; pos <= hi;) {
      const rem = hi - pos + 1;
      // Avoid tiny 1–3 tile sliver at the end by absorbing remainder into last bay
      const w = rem < bayW + 4 ? rem : bayW + ((idx + seed) % 2);
      const a0 = pos;
      const a1 = Math.min(hi, pos + w - 1);
      const r: Rect =
        spec.axis === 'x' ? { x0: a0, z0, x1: a1, z1, lv } : { x0, z0: a0, x1, z1: a1, lv };
      const h = heights[(idx + seed) % heights.length];
      const color = palette[(idx + seed) % palette.length];
      const roof = roofPal[(idx + seed) % roofPal.length];
      const isGable =
        spec.gableEvery !== undefined
          ? spec.gableEvery > 0 && idx % spec.gableEvery === 0
          : (idx + seed) % 3 !== 2;

      b.fill(r.x0, r.z0, r.x1, r.z1);
      b.walls(r.x0, r.z0, r.x1, r.z1, WALL.BUILDING, h);
      b.facadeStyle(r.x0, r.z0, r.x1, r.z1, {
        color,
        roof,
        storeys: Math.max(1, Math.round(h / 4.2)),
        ...(isGable
          ? { roofKind: 'gable' as const, ridgeAxis: spec.axis }
          : { roofKind: 'flat' as const, parapet: true, roofClutter: true }),
      });
      out.push(r);
      pos = a1 + 1;
      idx++;
    }
    return out;
  } finally {
    b.level(saved);
  }
}

/**
 * Live 3D Prototype (`/tools/level.html?dual=demo`):
 * Open-Ground + 12 m (6x6t) Macro-Grid + Dual-Grid Roads (5 shapes, 0 width adapters!) +
 * All 3 Building Tiers side-by-side:
 *   - Tier 1 ('#'): Auto 45° Chamfered Corner Buildings + Gable Roofs
 *   - Tier 2 ('R'): Concentric Round Corner Towers + Conical Turrets + Curved Awnings
 *   - Tier 3 ('B'): Hybrid Street-Hugging 2D Polygon Parcels (incl. concave L-shaped curved blocks + Stepped Terraces!)
 *   - Enterable 2 m Grid Buildings: Front-to-Back Pass-Through Shop ('SS') + Multi-Storey Covered Arcade ('C')
 */
export function buildDualGridDemoChapter(theme?: Theme): ChapterDef {
  // 18x13 macro cells x 6 tiles/cell = 108x78 tiles (+ 6-tile perimeter = 120x90 map!)
  const b = new LevelBuilder(120, 90, 2);

  // Notice the exact camera bookmark at (152, 6.18, 41.81, yaw=128.5) looks right across all 3 building tiers:
  //   - Center (r=3, c=9..10):  'RR' Tier 2 Concentric Round Corner Tower (exact 2 m curved sidewalk + conical turret!)
  //   - Left   (r=4, c=9..10):  'BB' Tier 3 Street-Hugging Polygon Parcel (stepped terrace + curved corner!)
  //   - Right  (r=2, c=7 & r=1): '#' Tier 1 Auto 45° Chamfered Corner Buildings + Gable Roofs!
  //   - South-East (r=7..8, c=9..10 + r=8, c=11): Concave L-shaped Tier 3 Polygon Parcel hugging the curved bend!
  const city = compileDualCity(b, {
    id: 'dual_city_demo',
    cellSize: 6,
    ox: 6,
    oz: 6,
    sidewalkMargin: 1.0,
    grid: `
      GGGGGGGGGGGGGGGGGG
      G##..####..BB..##G
      G##..#G#....#..##G
      G##...X..RR..##..G
      G#G.#SS#.BB..#C#.G
      G#.##AA###G##.C..G
      G#..#AA#..RR..#..G
      G##..PP..BGG..#~~G
      G##..PP..BB..##~~G
      G##..RR...##..R~~G
      G#G##..##....##~~G
      G################G
      GGGGGGGGGGGGGGGGGG
    `,
  });

  // Wall-mounted neon waysign directly on a Tier 2 PolyBuilding facade + curved slipper trail via city.track()!
  b.waysign('neon', 65, 23, Math.PI * 0.5, { wall: '+z', text: 'TIERS 1-3' });
  const slipperPts = city.track(
    [
      [1, 3],
      [3, 3],
      [3, 4],
    ],
    { arcSteps: 4, laneOffset: -1.4 },
  );
  for (let i = 0; i < slipperPts.length - 1; i++) {
    const [ax, az] = slipperPts[i];
    const [bx, bz] = slipperPts[i + 1];
    b.trail(ax, az, Math.atan2(bx - ax, bz - az));
  }

  // Labels placed ONLY on open streets, plazas & courtyards (never clipped under building plinths!)
  const [stX, stZ] = city.cellCenter(1, 3);
  b.label('2-CELL AVE (24m)', ...city.cellCenter(1, 3));
  b.label('TIERS 1-3', ...city.cellCenter(2, 10));
  b.label('L-COURTYARD', ...city.cellCenter(7, 10));
  b.label('BACK ALLEY', ...city.cellCenter(5, 5));
  b.label('CIVIC PLAZA', ...city.cellCenter(7, 5));
  b.label('COVERED ARCADE', ...city.cellCenter(5, 14));

  b.start([[stX, stZ]]);
  b.reach(city.cellRect(3, 4), {
    objective: 'Dual-Grid Auto-Flare (24 m Ave -> 12 m Street, 0 Adapters)',
  });
  b.reach(city.shops[0], { objective: 'Bypass Roadblock via Shop Front Door -> Back Door' });
  b.reach(city.cellRect(5, 5), { objective: 'Exit Back Door into Service Alley' });
  b.reach(city.cellRect(3, 11), {
    objective: 'Inspect Tiers 1–3 Buildings (45° Chamfer · Round Tower · Poly Parcel)',
  });
  b.reach(city.plazas[0], { objective: 'Reach Civic Plaza (Seamless Dual-Grid Curb)' });
  b.reach(city.arcades[0], {
    objective: 'Pass Through Covered Multi-Storey Arcade (lv0 under lv1)',
  });

  return b.done({
    id: 'dual_demo',
    title: 'Dual-Grid City Prototype (Tiers 1–3 Buildings)',
    subtitle: '45° Chamfer + Gables · Concentric Round Towers · Hybrid Street-Hugging Poly Parcels',
    intro:
      '12 m macro-grid Dual-Grid city showcasing Tier 1 (45° chamfer), Tier 2 (concentric round corner tower), and Tier 3 (hybrid 2D polygon parcel) alongside enterable 2 m grid interiors',
    theme,
  });
}
