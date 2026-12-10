// Declarative Outdoor Site & Cover Builder (dependency-free, shared/ module).
// Lets agents author plazas, service alleys, parks, and elevated decks/piers/viaducts
// with L4D-style cover spacing, unobstructed Brute lanes, perimeter railings, and lamps.
import { F, hash2, type LevelBuilder, type Rect } from './level';

export type CardinalSide = 'north' | 'south' | 'east' | 'west';

export interface PlazaSpec {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  lv?: number;
  /** Outer floor type (default F.SIDEWALK). */
  floor?: number;
  /** Centerpiece feature (default 'fountain'). */
  centerpiece?: 'fountain' | 'beacon' | 'none';
  /** Place L4D tactical cover clusters at the 4 diagonal quadrants (default true). */
  coverRing?: boolean;
  /** Place perimeter benches and corner trees (default true). */
  perimeter?: boolean;
  /** Sides that connect to roads/buildings and must keep their center 4 tiles clear. */
  exits?: CardinalSide[];
  /** Warm plaza lamps at corners (default true). */
  lamps?: boolean;
}

export interface AlleySpec {
  id: string;
  axis: 'x' | 'z';
  from: number;
  to: number;
  /** Centreline tile coordinate on the cross-axis. */
  at: number;
  /** Width in tiles (minimum 3, default 4). */
  width?: number;
  lv?: number;
  floor?: number;
  /** Spacing in tiles between alternating wall-side cover props (default 6). */
  coverEvery?: number;
  /** Apply declarative 'alley' dressing kit (default true). */
  dress?: boolean;
  /** Overhead sodium lamp spacing (default 10, 0 = none). */
  lampsEvery?: number;
  seed?: number;
}

export interface ParkSpec {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  lv?: number;
  /** Cross-path width in tiles (default 3). */
  pathWidth?: number;
  /** Path floor type (default F.SIDEWALK). */
  pathFloor?: number;
  /** Tree/pine style ('tree' | 'pine' | 'mixed', default 'mixed'). */
  foliage?: 'tree' | 'pine' | 'mixed';
  /** 0..1 density of trees in grass quadrants (default 0.35). */
  density?: number;
  /** Place benches facing the paths (default true). */
  benches?: boolean;
  /** Apply declarative 'park' dressing kit (default true). */
  dress?: boolean;
  lamps?: boolean;
  seed?: number;
}

export interface ElevatedDeckSpec {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Storey level (must be >= 1; default 1). */
  lv?: number;
  /** Deck floor type (default F.CONCRETE; use F.WOOD for piers/boardwalks, F.ASPHALT for viaducts). */
  floor?: number;
  /** Sides left open without railings (for stairs/bridges/ramps). */
  openSides?: CardinalSide[];
  /** Place support pillars on lv - 1 along the outer edges (default true). */
  pillars?: boolean;
  /** Pillar spacing in tiles (default 6). */
  pillarEvery?: number;
  /** Add waist-high cover barriers on the deck (default true). */
  cover?: boolean;
  lamps?: boolean;
}

/** Build a structured civic plaza with optional centerpiece, perimeter seating, and tactical cover ring. */
export function buildPlaza(b: LevelBuilder, spec: PlazaSpec): Rect {
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  b.level(lv);

  const { x0, z0, x1, z1 } = spec;
  const w = x1 - x0 + 1;
  const d = z1 - z0 + 1;
  const floor = spec.floor ?? F.SIDEWALK;
  b.carve(x0, z0, x1, z1, floor);
  if (w >= 8 && d >= 8) {
    b.carve(x0 + 2, z0 + 2, x1 - 2, z1 - 2, F.CONCRETE);
  }

  const cx = Math.floor((x0 + x1) / 2);
  const cz = Math.floor((z0 + z1) / 2);
  const exits = new Set<CardinalSide>(spec.exits ?? ['north', 'south', 'east', 'west']);

  // Centerpiece
  const cp = spec.centerpiece ?? 'fountain';
  if (cp === 'fountain' && w >= 8 && d >= 8) {
    b.prop('fountain', cx - 1, cz - 1, 2, 2);
  } else if (cp === 'beacon' && w >= 6 && d >= 6) {
    b.prop('beacon', cx, cz, 1, 1);
  }

  // Diagonal tactical cover ring (keeps cardinal sightlines & >= 2-tile Brute lanes open)
  if (spec.coverRing !== false && w >= 10 && d >= 10) {
    const ox = Math.max(3, Math.floor(w * 0.28));
    const oz = Math.max(3, Math.floor(d * 0.28));
    const quads: [number, number, number][] = [
      [cx - ox, cz - oz, 0],
      [cx + ox - 1, cz - oz, 0],
      [cx - ox, cz + oz, Math.PI],
      [cx + ox - 1, cz + oz, Math.PI],
    ];
    for (const [qx, qz, rot] of quads) {
      if (qx > x0 + 1 && qx + 1 < x1 - 1 && qz > z0 + 1 && qz < z1 - 1) {
        b.prop('barrier', qx, qz, 2, 1, { rot });
      }
    }
  }

  // Perimeter corner trees and benches (avoiding exit corridors)
  if (spec.perimeter !== false && w >= 8 && d >= 8) {
    b.prop('tree', x0 + 1, z0 + 1, 1, 1);
    b.prop('tree', x1 - 1, z0 + 1, 1, 1);
    b.prop('tree', x0 + 1, z1 - 1, 1, 1);
    b.prop('tree', x1 - 1, z1 - 1, 1, 1);

    if (!exits.has('north') && w >= 8) b.prop('bench', cx - 1, z0 + 1, 2, 1, { rot: 0 });
    if (!exits.has('south') && w >= 8) b.prop('bench', cx - 1, z1 - 1, 2, 1, { rot: Math.PI });
    if (!exits.has('west') && d >= 8) b.prop('bench', x0 + 1, cz - 1, 1, 2, { rot: Math.PI / 2 });
    if (!exits.has('east') && d >= 8) b.prop('bench', x1 - 1, cz - 1, 1, 2, { rot: -Math.PI / 2 });
  }

  // Corner lamps
  if (spec.lamps !== false) {
    for (const [lx, lz] of [
      [x0 + 2, z0 + 2],
      [x1 - 2, z0 + 2],
      [x0 + 2, z1 - 2],
      [x1 - 2, z1 - 2],
    ]) {
      b.lamp(lx + 0.5, lz + 0.5);
    }
  }

  b.level(saved);
  return { x0, z0, x1, z1, lv };
}

/** Build a back-alley with alternating wall-tucked cover, Brute-passable lane, and alley dressing. */
export function buildAlley(b: LevelBuilder, spec: AlleySpec): Rect {
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  b.level(lv);

  const width = Math.max(3, spec.width ?? 4);
  const half = Math.floor(width / 2);
  const lo = Math.min(spec.from, spec.to);
  const hi = Math.max(spec.from, spec.to);
  const x0 = spec.axis === 'x' ? lo : spec.at - half;
  const x1 = spec.axis === 'x' ? hi : x0 + width - 1;
  const z0 = spec.axis === 'z' ? lo : spec.at - half;
  const z1 = spec.axis === 'z' ? hi : z0 + width - 1;

  b.carve(x0, z0, x1, z1, spec.floor ?? F.ASPHALT);
  if (spec.dress !== false) {
    b.areaStyle(x0, z0, x1, z1, 'underpass', 'alley');
  }

  const coverEvery = spec.coverEvery ?? 6;
  const seed = spec.seed ?? lo * 13 + spec.at * 29;
  if (coverEvery > 0 && width >= 3) {
    let side = 0;
    for (let pos = lo + 2; pos <= hi - 2; pos += coverEvery) {
      const r = hash2(pos + seed, side * 17 + 3);
      const propType = r < 0.55 ? 'dumpster' : r < 0.85 ? 'barrel' : 'pallet';
      if (spec.axis === 'x') {
        const pz = side % 2 === 0 ? z0 : z1;
        const rot = side % 2 === 0 ? 0 : Math.PI;
        b.prop(propType, pos, pz, 1, 1, { rot });
      } else {
        const px = side % 2 === 0 ? x0 : x1;
        const rot = side % 2 === 0 ? Math.PI / 2 : -Math.PI / 2;
        b.prop(propType, px, pos, 1, 1, { rot });
      }
      side++;
    }
  }

  const lampsEvery = spec.lampsEvery ?? 10;
  if (lampsEvery > 0) {
    for (let pos = lo + 3; pos <= hi - 2; pos += lampsEvery) {
      const lx = spec.axis === 'x' ? pos + 0.5 : spec.at + 0.5;
      const lz = spec.axis === 'z' ? pos + 0.5 : spec.at + 0.5;
      b.lamp(lx, lz);
    }
  }

  b.level(saved);
  return { x0, z0, x1, z1, lv };
}

/** Build a green park with paved cross-paths, quadrant foliage, benches, and park dressing. */
export function buildPark(b: LevelBuilder, spec: ParkSpec): Rect {
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  b.level(lv);

  const { x0, z0, x1, z1 } = spec;
  const w = x1 - x0 + 1;
  const d = z1 - z0 + 1;
  b.carve(x0, z0, x1, z1, F.GRASS);
  if (spec.dress !== false) {
    b.areaStyle(x0, z0, x1, z1, 'none', 'park');
  }

  // Paved cross-paths
  const pw = Math.max(2, spec.pathWidth ?? 3);
  const half = Math.floor(pw / 2);
  const cx = Math.floor((x0 + x1) / 2);
  const cz = Math.floor((z0 + z1) / 2);
  const px0 = cx - half;
  const px1 = px0 + pw - 1;
  const pz0 = cz - half;
  const pz1 = pz0 + pw - 1;
  const pFloor = spec.pathFloor ?? F.SIDEWALK;
  b.carve(px0, z0, px1, z1, pFloor);
  b.carve(x0, pz0, x1, pz1, pFloor);

  const onPath = (x: number, z: number, pad = 1) =>
    (x >= px0 - pad && x <= px1 + pad) || (z >= pz0 - pad && z <= pz1 + pad);

  // Foliage clusters in the 4 grass quadrants (spaced >= 3 tiles apart so players weave freely)
  const density = spec.density ?? 0.4;
  const foliage = spec.foliage ?? 'mixed';
  const seed = spec.seed ?? x0 * 19 + z0 * 37;
  for (let z = z0 + 1; z <= z1 - 1; z += 3) {
    for (let x = x0 + 1; x <= x1 - 1; x += 3) {
      if (onPath(x, z, 1)) continue;
      const r = hash2(x * 11 + seed, z * 17 + 5);
      if (r > density) continue;
      if (r < density * 0.65) {
        const kind =
          foliage === 'tree'
            ? 'tree'
            : foliage === 'pine'
              ? 'pine'
              : r < density * 0.35
                ? 'tree'
                : 'pine';
        b.prop(kind, x, z, 1, 1);
      } else {
        b.prop('bush', x, z, 1, 1);
      }
    }
  }

  // Benches beside the cross-path intersection
  if (spec.benches !== false && w >= 9 && d >= 9) {
    if (px0 - 2 >= x0 && pz0 - 1 >= z0) b.prop('bench', px0 - 2, pz0 - 1, 2, 1, { rot: 0 });
    if (px1 + 2 <= x1 && pz1 + 1 <= z1) b.prop('bench', px1 + 1, pz1 + 1, 2, 1, { rot: Math.PI });
  }

  if (spec.lamps !== false) {
    b.lamp(px0 - 0.5, pz0 - 0.5);
    b.lamp(px1 + 1.5, pz1 + 1.5);
  }

  b.level(saved);
  return { x0, z0, x1, z1, lv };
}

/** Build an elevated deck / pier / viaduct with automatic perimeter railings and under-deck pillars. */
export function buildElevatedDeck(b: LevelBuilder, spec: ElevatedDeckSpec): Rect {
  const lv = Math.max(1, spec.lv ?? 1);
  const saved = b.storey;
  const { x0, z0, x1, z1 } = spec;
  const open = new Set<CardinalSide>(spec.openSides ?? []);

  b.level(lv);
  b.carve(x0, z0, x1, z1, spec.floor ?? F.CONCRETE);

  // Frame non-open deck edges with open air (`b.open`) so storeys.ts draws automatic railings.
  const openEdge = (ex0: number, ez0: number, ex1: number, ez1: number) => {
    const cx0 = Math.max(0, ex0);
    const cz0 = Math.max(0, ez0);
    const cx1 = Math.min(b.W - 1, ex1);
    const cz1 = Math.min(b.H - 1, ez1);
    if (cx0 > cx1 || cz0 > cz1) return;
    for (let z = cz0; z <= cz1; z++) {
      for (let x = cx0; x <= cx1; x++) {
        if (b.floor[lv * b.W * b.H + z * b.W + x] === F.NONE) b.open(x, z, x, z);
      }
    }
  };
  if (!open.has('north') && z0 > 0) openEdge(x0, z0 - 1, x1, z0 - 1);
  if (!open.has('south') && z1 < b.H - 1) openEdge(x0, z1 + 1, x1, z1 + 1);
  if (!open.has('west') && x0 > 0) openEdge(x0 - 1, z0, x0 - 1, z1);
  if (!open.has('east') && x1 < b.W - 1) openEdge(x1 + 1, z0, x1 + 1, z1);

  // Waist-high tactical cover along deck center-sides (preserving >= 2-tile lane)
  const w = x1 - x0 + 1;
  const d = z1 - z0 + 1;
  if (spec.cover !== false && (w >= 6 || d >= 6)) {
    const alongX = w >= d;
    if (alongX && d >= 4) {
      for (let x = x0 + 3; x <= x1 - 4; x += 6) {
        const z = ((x - x0) / 6) % 2 === 0 ? z0 + 1 : z1 - 1;
        b.prop('barrier', x, z, 2, 1, { rot: 0 });
      }
    } else if (!alongX && w >= 4) {
      for (let z = z0 + 3; z <= z1 - 4; z += 6) {
        const x = ((z - z0) / 6) % 2 === 0 ? x0 + 1 : x1 - 1;
        b.prop('barrier', x, z, 1, 2, { rot: Math.PI / 2 });
      }
    }
  }

  // Deck lamps
  if (spec.lamps !== false) {
    const alongX = w >= d;
    if (alongX) {
      for (let x = x0 + 2; x <= x1 - 2; x += 8) {
        b.lamp(x + 0.5, (z0 + z1 + 1) / 2);
      }
    } else {
      for (let z = z0 + 2; z <= z1 - 2; z += 8) {
        b.lamp((x0 + x1 + 1) / 2, z + 0.5);
      }
    }
  }

  // Under-deck support pillars on lv - 1 along outer edges
  if (spec.pillars !== false) {
    const step = Math.max(4, spec.pillarEvery ?? 6);
    b.level(lv - 1);
    const alongX = w >= d;
    if (alongX) {
      for (let x = x0 + 1; x <= x1 - 2; x += step) {
        b.prop('pillar', x, z0, 1, 1);
        if (z1 - z0 >= 3) b.prop('pillar', x, z1, 1, 1);
      }
    } else {
      for (let z = z0 + 1; z <= z1 - 2; z += step) {
        b.prop('pillar', x0, z, 1, 1);
        if (x1 - x0 >= 3) b.prop('pillar', x1, z, 1, 1);
      }
    }
  }

  b.level(saved);
  return { x0, z0, x1, z1, lv };
}
