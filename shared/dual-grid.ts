// Open-Ground 12 m (6x6t) Macro-Grid + Dual-Grid City Compiler (dependency-free, shared/ module).
// Implements Route 1 from docs/tile-road-paradigms.zh-hant.html:
//   1. Open-Ground First: starts with open F.GRASS + perimeter treeline (no dungeon-carving from WALL.BUILDING!).
//   2. Dual-Grid Roads (5 C1-continuous shapes, 0 width adapters): paint 1 cell wide for a 12 m street,
//      2 cells wide for a 24 m avenue, or 2x2 for a smooth rounded plaza/hub — all flaring seamlessly.
//   3. Discrete Standalone Buildings: non-road '#' cells become coherent single-color buildings with varied heights
//      and clean setbacks (zero 1-tile jagged teeth, zero 3x3 rainbow patchwork).
//   4. Special Routes Without Road Seams:
//      - 'S': Front-Door -> Interior Shop -> Back-Door pass-through building (ROAD = 0).
//      - 'A': Service back-alley connecting behind shops via curb-cuts.
//      - 'C': Multi-storey covered arcade (lv0 paved passage under lv1 upper building).
import {
  F,
  LevelBuilder,
  WALL,
  type ChapterDef,
  type DualRoadLayer,
  type Rect,
  type Theme,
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
  /**
   * Multi-line ASCII macro-grid blueprint (1 char = 1 macro cell = 12 m x 12 m):
   *   '.' = Dual-Grid road (1 cell = 12 m street, 2 cells = 24 m avenue, auto-flares with 0 adapters!)
   *   'X' = Dual-Grid road blocked by a wrecked vehicle roadblock (forces shop/alley detour!)
   *   'P' = Civic plaza (F.SIDEWALK + fountain/benches/lamps)
   *   'G' = Open pocket park (F.GRASS + trees/benches)
   *   '#' = Discrete standalone building (cohesive single color, varied height, setback)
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
  shops: Rect[];
  plazas: Rect[];
  arcades: Rect[];
  buildings: number;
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
 * Compile an open-ground 12 m macro-grid + Dual-Grid city onto `LevelBuilder`.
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

  const chAt = (r: number, c: number) => (r >= 0 && r < R && c >= 0 && c < C ? rows[r][c] : 'G');
  const isRoad = (r: number, c: number) => {
    const ch = chAt(r, c);
    return ch === '.' || ch === 'X';
  };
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

  // 1. Open-Ground Foundation: perimeter treeline border + open walkable grass inside!
  b.level(lv);
  b.walls(0, 0, b.W - 1, b.H - 1, WALL.HEDGE, 6.4);
  b.carve(ox - 2, oz - 2, ox + C * S + 1, oz + R * S + 1, F.GRASS);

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
  };
  b.dualRoad(layer);

  // Rasterize exact Dual-Grid SDF onto the 2 m simulation grid (F.SIDEWALK at pad=0, F.ASPHALT at pad=-swMargin)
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
        for (let tx = tx0; tx <= tx1; tx++) {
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
  let buildings = 0;

  // 3. Stamp non-road macro cells onto the Open Ground
  const usedBldg = new Set<number>();
  let bldgColorIdx = 0;

  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const ch = rows[r][c];
      const rect = cellRect(r, c);
      const [cx, cz] = cellCenter(r, c);

      if (ch === 'P') {
        // Civic Plaza (seamless paver courtyard abutting Dual-Grid streets)
        b.carve(rect.x0, rect.z0, rect.x1, rect.z1, F.SIDEWALK);
        if (S >= 6) {
          b.carve(rect.x0 + 1, rect.z0 + 1, rect.x1 - 1, rect.z1 - 1, F.CONCRETE);
        }
        // Only place fountain on top-left of a plaza group (or standalone plaza)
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
        // Optional dumpster tucked at corner if bounded by a building
        if (chAt(r - 1, c) === '#' || chAt(r - 1, c) === 'S') {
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
          // Block full vertical cross-section across the street so players must use the shop!
          b.prop('truck', cx - 1, rect.z0, 2, Math.min(4, S), { color: 0xc2410c });
          b.prop('barrier', cx - 1, rect.z1 - 1, 2, 2);
        } else {
          b.prop('truck', rect.x0, cz - 1, Math.min(4, S), 2, { color: 0xc2410c });
          b.prop('barrier', rect.x1 - 1, cz - 1, 2, 2);
        }
      } else if (ch === 'S') {
        // Front-Door -> Interior Shop -> Back-Door Pass-Through Building (ROAD = 0!)
        // Fill perimeter walls of this 6x6 (or 12x6 if paired) shop, carve interior, punch auto doors!
        if (usedBldg.has(r * C + c)) continue;
        const mergeRight = chAt(r, c + 1) === 'S' && !usedBldg.has(r * C + c + 1);
        usedBldg.add(r * C + c);
        if (mergeRight) usedBldg.add(r * C + c + 1);

        const sx0 = rect.x0;
        const sz0 = rect.z0;
        const sx1 = mergeRight ? rect.x1 + S : rect.x1;
        const sz1 = rect.z1;
        const col = 0x2a7470; // Kwik Mart teal storefront

        b.fill(sx0, sz0, sx1, sz1);
        b.walls(sx0, sz0, sx1, sz1, WALL.BUILDING, 8.4);
        b.carve(sx0 + 1, sz0 + 1, sx1 - 1, sz1 - 1, F.INTERIOR);
        b.facadeStyle(sx0, sz0, sx1, sz1, { color: col, storeys: 2 });

        const midX = Math.floor((sx0 + sx1) / 2);
        const midZ = Math.floor((sz0 + sz1) / 2);
        // Punch Front & Back doors on every side facing a walkable street / alley / plaza!
        if (isWalkZone(r - 1, c) || (mergeRight && isWalkZone(r - 1, c + 1))) {
          b.carve(midX - 1, sz0, midX, sz0, F.INTERIOR); // North Front Door (2 tiles wide for Brutes)
          b.lamp(midX, sz0 - 0.8);
        }
        if (isWalkZone(r + 1, c) || (mergeRight && isWalkZone(r + 1, c + 1))) {
          b.carve(midX - 1, sz1, midX, sz1, F.INTERIOR); // South Back Door
          b.lamp(midX, sz1 + 1.8);
        }
        if (isWalkZone(r, c - 1)) {
          b.carve(sx0, midZ - 1, sx0, midZ, F.INTERIOR); // West Door
        }
        if (isWalkZone(r, mergeRight ? c + 2 : c + 1)) {
          b.carve(sx1, midZ - 1, sx1, midZ, F.INTERIOR); // East Door
        }

        // Interior shop furnishing (side shelves + counter, keeping central Brute-wide aisle clear!)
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
        // Corner pillars supporting lv1 overhead building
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
      } else if (ch === '#') {
        // Discrete Standalone Building on Open Ground (merge up to 2x1 horizontally for nice variety,
        // leaving a 1-tile perimeter setback so adjacent buildings NEVER mash into a monolithic blob!)
        if (usedBldg.has(r * C + c)) continue;
        const mergeRight =
          chAt(r, c + 1) === '#' && !usedBldg.has(r * C + c + 1) && (r * 3 + c) % 2 === 0;
        usedBldg.add(r * C + c);
        if (mergeRight) usedBldg.add(r * C + c + 1);

        // Set back 1 tile on edges facing another building (creates natural 2-tile urban gaps/edge alleys!)
        const padW = chAt(r, c - 1) === '#' ? 1 : 0;
        const padE = chAt(r, mergeRight ? c + 2 : c + 1) === '#' ? 1 : 0;
        const padN = chAt(r - 1, c) === '#' ? 1 : 0;
        const padS = chAt(r + 1, c) === '#' ? 1 : 0;

        const bx0 = rect.x0 + padW;
        const bz0 = rect.z0 + padN;
        const bx1 = (mergeRight ? rect.x1 + S : rect.x1) - padE;
        const bz1 = rect.z1 - padS;

        if (bx1 - bx0 >= 3 && bz1 - bz0 >= 3) {
          const h = BLDG_HEIGHTS[bldgColorIdx % BLDG_HEIGHTS.length];
          const col = BLDG_PALETTE[bldgColorIdx % BLDG_PALETTE.length];
          bldgColorIdx++;
          b.fill(bx0, bz0, bx1, bz1);
          b.walls(bx0, bz0, bx1, bz1, WALL.BUILDING, h);
          b.facadeStyle(bx0, bz0, bx1, bz1, {
            color: col,
            storeys: h >= 10 ? 3 : 2,
          });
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

  return { layer, cellRect, cellCenter, shops, plazas, arcades, buildings };
}

/**
 * Live 3D Prototype (`/tools/level.html?dual=demo`):
 * Open-Ground + 12 m (6x6t) Macro-Grid + Dual-Grid Roads (5 shapes, 0 width adapters!) +
 * Front-Door -> Shop -> Back-Door Pass-Through + Service Alley + Multi-Storey Covered Arcade!
 */
export function buildDualGridDemoChapter(theme?: Theme): ChapterDef {
  // 18x13 macro cells x 6 tiles/cell = 108x78 tiles (+ 6-tile perimeter = 120x90 map!)
  const b = new LevelBuilder(120, 90, 2);

  // Look how concise & coordinate-free an entire multi-width city district is:
  //   - Top-left: 2-cell (24 m) Avenue smoothly flaring into a 1-cell (12 m) curved street — 0 adapters!
  //   - Center: 'X' roadblock forces players into 'SS' Kwik Mart Front Door -> Shop -> Back Door -> 'A' Alley!
  //   - Bottom-right: 'PP' Civic Plaza + 'C' Covered Multi-Storey Arcade connecting back to the eastern street!
  const city = compileDualCity(b, {
    id: 'dual_city_demo',
    cellSize: 6,
    ox: 6,
    oz: 6,
    sidewalkMargin: 1.0,
    grid: `
      GGGGGGGGGGGGGGGGGG
      G##..####..##..##G
      G##..#G#....#..##G
      G##...X..##..##..G
      G#G.#SS#.##..#C#.G
      G#.##AA###G##.C..G
      G#..#AA#..##..#..G
      G#...PP..#G#..#G#G
      G#...PP..##..##..G
      G##..##...##..#..G
      G#G##..##....##..G
      G################G
      GGGGGGGGGGGGGGGGGG
    `,
  });

  // Labels & quest steps walking through every key Dual-Grid concept!
  const [stX, stZ] = city.cellCenter(1, 3);
  b.label('2-CELL AVE (24m)', ...city.cellCenter(1, 3));
  b.label('AUTO-FLARE 2->1', ...city.cellCenter(3, 3));
  b.label('ROADBLOCK', ...city.cellCenter(3, 6));
  b.label('FRONT->BACK SHOP', ...city.cellCenter(4, 5));
  b.label('BACK ALLEY', ...city.cellCenter(5, 5));
  b.label('CIVIC PLAZA', ...city.cellCenter(7, 5));
  b.label('COVERED ARCADE', ...city.cellCenter(5, 14));

  b.start([[stX, stZ]]);
  b.reach(city.cellRect(3, 4), {
    objective: 'Dual-Grid Auto-Flare (24 m Ave -> 12 m Street, 0 Adapters)',
  });
  b.reach(city.shops[0], { objective: 'Bypass Roadblock via Shop Front Door -> Back Door' });
  b.reach(city.cellRect(5, 5), { objective: 'Exit Back Door into Service Alley' });
  b.reach(city.plazas[0], { objective: 'Reach Civic Plaza (Seamless Dual-Grid Curb)' });
  b.reach(city.arcades[0], {
    objective: 'Pass Through Covered Multi-Storey Arcade (lv0 under lv1)',
  });

  return b.done({
    id: 'dual_demo',
    title: 'Dual-Grid City Prototype (12 m Macro-Grid)',
    subtitle: 'Open Ground · 5 Dual-Grid Shapes (0 Adapters) · Front-to-Back Shop · Covered Arcade',
    intro:
      'Route 1 3D prototype: 12 m (6x6t) macro-grid compiled onto open ground with Dual-Grid Canvas2D roads',
    theme,
  });
}
