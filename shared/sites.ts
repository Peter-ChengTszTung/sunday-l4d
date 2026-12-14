// Declarative Outdoor Site & Cover Builder (dependency-free, shared/ module).
// Lets agents author plazas, service alleys, parks, elevated decks, viaduct bridges,
// roofed embankment underpasses, and paired canal quays with L4D cover spacing, Brute lanes,
// grounded piers, perimeter railings/parapets, and lamps.
import { STOREY, TILE } from './constants';
import {
  F,
  WALL,
  hash2,
  type Door,
  type DressingKitId,
  type LevelBuilder,
  type PropLook,
  type RailStyle,
  type RampDir,
  type RampStyle,
  type Rect,
  type SurfaceTheme,
  type WallKind,
} from './level';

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
  /** Optional ground surface theme (e.g. 'wet_cobble', 'market_flagstone'). */
  surfaceTheme?: SurfaceTheme;
  /** Circular surfaceTheme footprint (e.g. cobble roundabout plaza). */
  roundSurface?: boolean;
  /** Optional declarative DressingKit ID (e.g. 'civic_festival', 'park'). */
  dressing?: DressingKitId;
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
  /** 0..1 density of trees in grass quadrants (default 0.4). */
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
  /** Edge barrier style on open-air edges ('standard' | 'parapet' | 'iron' | 'none'). */
  railStyle?: RailStyle;
  /** PropLook for under-deck support pillars (e.g. 'steel_beam', 'brick_pier', 'stone_column'). */
  pillarLook?: PropLook;
}

export interface RailEmbankmentSpec {
  id: string;
  axis: 'x' | 'z';
  from: number;
  to: number;
  /** Cross-axis tile bounds [c0, c1] (inclusive). */
  cross0: number;
  cross1: number;
  /** Ground storey (default 0). */
  lv?: number;
  /** Wall material for the embankment mass (default WALL.ROCK). */
  wallKind?: WallKind;
  /** Height of ballast parapet lip above STOREY on lv + 1 (default 0.55 m; stays solid & non-walkable!). */
  crownH?: number;
  /** Number of parallel visual steel rail tracks laid atop the embankment (default 2). */
  tracks?: number;
  /** Optional spans along `axis` (`[start, end]` inclusive tiles) where lv+1 ballast & rail tracks stop so stamped buildings (e.g. Signal Box) aren't impaled! */
  gaps?: readonly { start: number; end: number }[];
}

export interface UnderpassTunnelSpec {
  id: string;
  axis: 'x' | 'z';
  /** Start & end tiles along travel axis (inclusive). */
  from: number;
  to: number;
  /** Centreline tile coordinate on the cross-axis. */
  at: number;
  /** Walkable tunnel width in tiles (default 6, min 3). */
  width?: number;
  /** Ground storey (default 0; requires b.levels >= lv + 2). */
  lv?: number;
  /** Tunnel floor type (default F.ASPHALT). */
  floor?: number;
  /** Solid material capping the roof slab above the tunnel on lv + 1 (default WALL.ROCK). */
  roofWallKind?: WallKind;
  /** Height of solid cap on lv + 1 in metres (default 0.65 m; solid non-walkable so 0 unreachable tiles & 0 sky leaks!). */
  roofCapH?: number;
  /** Optional DressingKit ID inside the tunnel (default 'alley'; pass 'tunnel_damp' once registered). */
  dressing?: DressingKitId;
  /** Frame both tunnel mouths with arched masonry `arch` decos (default true). */
  portals?: boolean;
  /** Arch style ('stone' | 'brick' | 'unlit', default 'stone'). */
  portalStyle?: 'stone' | 'brick' | 'unlit';
  /** Optional plaque text on the starting portal. */
  portalText?: string;
  /** Optional plaque text on the ending portal (defaults to `portalText` when omitted so both mouths read cleanly!). */
  portalTextEnd?: string;
  /** Optional shutter/fence gate inside the tunnel. */
  shutter?: { at: 'start' | 'end' | 'middle'; kind?: Door['kind']; label?: string };
  /** Place subtle wall-mounted tunnel cage sconces inside the tunnel (default true; pass false for pitch-dark stretches). */
  lamps?: boolean;
  /** Lay visual steel tracks running across the tunnel roof (perpendicular to tunnel axis) on lv + 1. */
  overheadRails?: boolean;
  /** Lay embedded steel spur rail tracks along the tunnel floor (`lv`, parallel to travel axis — e.g. Freight Spur). */
  groundRails?: boolean;
  /** Emit interior vaulted stone arch ribs every 4 tiles along the tunnel bore (default true). */
  vaultRibs?: boolean;
}

export interface UnderpassTunnelHandle {
  rect: Rect;
  doorId?: number;
}

export interface ViaductApproachSpec {
  side: CardinalSide;
  /** Stair run length in tiles (default 3; ignored when ladder=true). */
  len?: number;
  /** Stair width in tiles (default 3, min 2 for Brute clearance). */
  width?: number;
  /** Cross-axis offset in tiles from bridge centreline (default 0). */
  offset?: number;
  /** Rendering style ('steel_stairs' | 'stairs' | 'fire_escape' | 'stone_stairs', default 'steel_stairs'). */
  style?: RampStyle;
  /** Build plain concrete cheek parapet walls flanking the stair (default true; zero residential windows!). */
  cheekWalls?: boolean;
  /** Optional cheek parapet wall height in metres (default STOREY + 0.55). */
  cheekHeight?: number;
  /** Build a 1x1 wall-backed ladder instead of stairs (default false). */
  ladder?: boolean;
}

export interface ViaductBridgeSpec {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Elevated storey (must be >= 1; default 1). */
  lv?: number;
  floor?: number;
  openSides?: CardinalSide[];
  /** Edge barrier style (auto-defaults to 'none' when truss=true to prevent double railing clipping, else 'iron'). */
  railStyle?: RailStyle;
  /** Deck-seated steel through-truss girders along long sides (default false). */
  truss?: boolean;
  /** Optional mid-span widened passing bay breaking long straight runs & adding combat cover. */
  passingBay?: {
    /** Position along bridge long axis (tile coord). */
    at: number;
    /** Length along bridge axis (default 6). */
    len?: number;
    /** Extra width added on each side in tiles (default 1). */
    widen?: number;
  };
  /** Place Brute-safe grounded piers on lv - 1 (default true). */
  pillars?: boolean;
  pillarEvery?: number;
  pillarLook?: PropLook;
  /** Optional cover barriers on deck (default false for narrow bridges, true if explicitly set). */
  cover?: boolean;
  /** Place deck lamps tucked cleanly on outer edge (never dead-center blocking walkway; default true). */
  lamps?: boolean;
  /** Strip any lv - 1 lamps directly under the bridge slab so streetlamps never pierce the underside (default true). */
  clearUnderLamps?: boolean;
  /** Optional approach stairs/ladders connected cleanly to the bridge ends. */
  approaches?: ViaductApproachSpec[];
}

export interface CanalBridgeSpec {
  /** Tile coordinate along the canal's long axis where the footbridge crosses. */
  at: number;
  /** Bridge deck width in tiles (default 3, min 2 for Brute clearance). */
  width?: number;
  /** Deck floor material (default F.WOOD). */
  floor?: number;
}

export interface CanalQuaySpec {
  id: string;
  axis: 'x' | 'z';
  from: number;
  to: number;
  /** Water channel cross-axis bounds [water0, water1] (inclusive). */
  water0: number;
  water1: number;
  /** Towpath width on negative cross-side (north for axis='x', west for axis='z'; 0 = no bank, default 4). */
  negBank?: number;
  /** Towpath width on positive cross-side (south for axis='x', east for axis='z'; 0 = no bank, default 5). */
  posBank?: number;
  lv?: number;
  /** Pedestrian footbridges crossing the water channel. */
  bridges?: CanalBridgeSpec[];
  /** Optional moored canal barges along the water channel (tile coords along long axis). */
  barges?: number[];
  /** Place waterfront bollards, canal lamps & iron rails along quay edges (default true). */
  waterfrontProps?: boolean;
  dressing?: DressingKitId;
}

export interface CanalQuayHandle {
  water: Rect;
  negBank: Rect | null;
  posBank: Rect | null;
  bridges: Rect[];
}

/** Build a structured civic plaza with optional centerpiece, perimeter seating, and tactical cover ring. */
export function buildPlaza(b: LevelBuilder, spec: PlazaSpec): Rect {
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  const x0 = Math.min(spec.x0, spec.x1);
  const z0 = Math.min(spec.z0, spec.z1);
  const x1 = Math.max(spec.x0, spec.x1);
  const z1 = Math.max(spec.z0, spec.z1);
  const w = x1 - x0 + 1;
  const d = z1 - z0 + 1;

  try {
    b.level(lv);
    const floor = spec.floor ?? F.SIDEWALK;
    b.carve(x0, z0, x1, z1, floor);
    if (w >= 8 && d >= 8) {
      b.carve(x0 + 2, z0 + 2, x1 - 2, z1 - 2, F.CONCRETE);
    }
    if (spec.surfaceTheme) {
      b.surfaceZone(x0, z0, x1, z1, spec.surfaceTheme, {
        ...(spec.roundSurface ? { round: true } : {}),
      });
    }
    if (spec.dressing) {
      b.areaStyle(x0, z0, x1, z1, 'none', spec.dressing);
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
    // `barrier` aligns its long axis along local Z, so 2x1 barriers along X use rot = PI/2.
    if (spec.coverRing !== false && w >= 10 && d >= 10) {
      const ox = Math.max(3, Math.floor(w * 0.28));
      const oz = Math.max(3, Math.floor(d * 0.28));
      const quads: [number, number][] = [
        [cx - ox, cz - oz],
        [cx + ox - 1, cz - oz],
        [cx - ox, cz + oz],
        [cx + ox - 1, cz + oz],
      ];
      for (const [qx, qz] of quads) {
        if (qx > x0 + 1 && qx + 1 < x1 - 1 && qz > z0 + 1 && qz < z1 - 1) {
          b.prop('barrier', qx, qz, 2, 1, { rot: Math.PI / 2 });
        }
      }
    }

    // Perimeter corner trees and benches (avoiding exit corridors)
    // `bench` long axis is local Z with backrest at +X:
    // north wall (faces +Z): +PI/2, south wall (faces -Z): -PI/2, west wall (faces +X): PI, east wall (faces -X): 0.
    if (spec.perimeter !== false && w >= 8 && d >= 8) {
      b.prop('tree', x0 + 1, z0 + 1, 1, 1);
      b.prop('tree', x1 - 1, z0 + 1, 1, 1);
      b.prop('tree', x0 + 1, z1 - 1, 1, 1);
      b.prop('tree', x1 - 1, z1 - 1, 1, 1);

      if (!exits.has('north') && w >= 8)
        b.prop('bench', cx - 1, z0 + 1, 2, 1, { rot: Math.PI / 2 });
      if (!exits.has('south') && w >= 8)
        b.prop('bench', cx - 1, z1 - 1, 2, 1, { rot: -Math.PI / 2 });
      if (!exits.has('west') && d >= 8) b.prop('bench', x0 + 1, cz - 1, 1, 2, { rot: Math.PI });
      if (!exits.has('east') && d >= 8) b.prop('bench', x1 - 1, cz - 1, 1, 2, { rot: 0 });
    }

    // Corner lamps (guarded for minimum size and shifted clear of cover barriers/props)
    if (spec.lamps !== false && w >= 5 && d >= 5) {
      const baseOff = lv * b.W * b.H;
      const candidates: [number, number, number, number][] = [
        [x0 + 2, z0 + 2, x0 + 2, z0 + 1],
        [x1 - 2, z0 + 2, x1 - 2, z0 + 1],
        [x0 + 2, z1 - 2, x0 + 2, z1 - 1],
        [x1 - 2, z1 - 2, x1 - 2, z1 - 1],
      ];
      for (const [lx, lz, fx, fz] of candidates) {
        if (!b.propCell[baseOff + lz * b.W + lx]) {
          b.lamp(lx + 0.5, lz + 0.5);
        } else if (!b.propCell[baseOff + fz * b.W + fx]) {
          b.lamp(fx + 0.5, fz + 0.5);
        }
      }
    }

    return { x0, z0, x1, z1, lv };
  } finally {
    b.level(saved);
  }
}

/** Build a back-alley with alternating wall-tucked cover, Brute-passable lane, and alley dressing. */
export function buildAlley(b: LevelBuilder, spec: AlleySpec): Rect {
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;

  const width = Math.max(3, spec.width ?? 4);
  const half = Math.floor(width / 2);
  const lo = Math.min(spec.from, spec.to);
  const hi = Math.max(spec.from, spec.to);
  const x0 = spec.axis === 'x' ? lo : spec.at - half;
  const x1 = spec.axis === 'x' ? hi : x0 + width - 1;
  const z0 = spec.axis === 'z' ? lo : spec.at - half;
  const z1 = spec.axis === 'z' ? hi : z0 + width - 1;

  try {
    b.level(lv);
    b.carve(x0, z0, x1, z1, spec.floor ?? F.ASPHALT);
    if (spec.dress !== false) {
      b.areaStyle(x0, z0, x1, z1, 'none', 'alley');
    }

    const coverEvery = spec.coverEvery ?? 6;
    const seed = spec.seed ?? lo * 13 + spec.at * 29 + lv * 7;
    if (coverEvery > 0 && width >= 3) {
      let side = 0;
      for (let pos = lo + 2; pos <= hi - 2; pos += coverEvery) {
        const r = hash2(pos + seed, side * 17 + 3);
        const propType = r < 0.55 ? 'dumpster' : r < 0.85 ? 'barrel' : 'pallet';
        // `dumpster` front label is at local -Z:
        // against north wall (z0) face +Z (rot=PI); against south wall (z1) face -Z (rot=0);
        // against west wall (x0) face +X (rot=-PI/2); against east wall (x1) face -X (rot=PI/2).
        if (spec.axis === 'x') {
          const pz = side % 2 === 0 ? z0 : z1;
          const rot = side % 2 === 0 ? Math.PI : 0;
          b.prop(propType, pos, pz, 1, 1, { rot });
        } else {
          const px = side % 2 === 0 ? x0 : x1;
          const rot = side % 2 === 0 ? -Math.PI / 2 : Math.PI / 2;
          b.prop(propType, px, pos, 1, 1, { rot });
        }
        side++;
      }
    }

    const lampsEvery = spec.lampsEvery ?? 10;
    if (lampsEvery > 0) {
      const cxMid = (x0 + x1 + 1) / 2;
      const czMid = (z0 + z1 + 1) / 2;
      for (let pos = lo + 3; pos <= hi - 2; pos += lampsEvery) {
        const lx = spec.axis === 'x' ? pos + 0.5 : cxMid;
        const lz = spec.axis === 'z' ? pos + 0.5 : czMid;
        b.lamp(lx, lz);
      }
    }

    return { x0, z0, x1, z1, lv };
  } finally {
    b.level(saved);
  }
}

/** Build a green park with paved cross-paths, quadrant foliage, benches, and park dressing. */
export function buildPark(b: LevelBuilder, spec: ParkSpec): Rect {
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  const x0 = Math.min(spec.x0, spec.x1);
  const z0 = Math.min(spec.z0, spec.z1);
  const x1 = Math.max(spec.x0, spec.x1);
  const z1 = Math.max(spec.z0, spec.z1);
  const w = x1 - x0 + 1;
  const d = z1 - z0 + 1;

  try {
    b.level(lv);
    b.carve(x0, z0, x1, z1, F.GRASS);
    if (spec.dress !== false) {
      b.areaStyle(x0, z0, x1, z1, 'none', 'park');
    }

    // Paved cross-paths (clamped inside park bounds)
    const pw = Math.max(2, spec.pathWidth ?? 3);
    const half = Math.floor(pw / 2);
    const cx = Math.floor((x0 + x1) / 2);
    const cz = Math.floor((z0 + z1) / 2);
    const px0 = Math.max(x0, cx - half);
    const px1 = Math.min(x1, px0 + pw - 1);
    const pz0 = Math.max(z0, cz - half);
    const pz1 = Math.min(z1, pz0 + pw - 1);
    const pFloor = spec.pathFloor ?? F.SIDEWALK;
    b.carve(px0, z0, px1, z1, pFloor);
    b.carve(x0, pz0, x1, pz1, pFloor);

    const onPath = (x: number, z: number, pad = 1) =>
      (x >= px0 - pad && x <= px1 + pad) || (z >= pz0 - pad && z <= pz1 + pad);

    // Foliage clusters in the 4 grass quadrants (spaced >= 3 tiles apart so players weave freely)
    const density = spec.density ?? 0.4;
    const foliage = spec.foliage ?? 'mixed';
    const seed = spec.seed ?? x0 * 19 + z0 * 37 + lv * 11;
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

    // Benches beside the cross-path intersection (NW facing south +Z, SE facing north -Z)
    if (spec.benches !== false && w >= 9 && d >= 9) {
      if (px0 - 2 >= x0 && pz0 - 1 >= z0)
        b.prop('bench', px0 - 2, pz0 - 1, 2, 1, { rot: Math.PI / 2 });
      if (px1 + 2 <= x1 && pz1 + 1 <= z1)
        b.prop('bench', px1 + 1, pz1 + 1, 2, 1, { rot: -Math.PI / 2 });
    }

    // Lamps on the opposite path corners (NE and SW) so they never pierce the NW/SE benches
    if (spec.lamps !== false && w >= 5 && d >= 5) {
      if (px1 + 1 <= x1 && pz0 - 1 >= z0) b.lamp(px1 + 1.5, pz0 - 0.5);
      if (px0 - 1 >= x0 && pz1 + 1 <= z1) b.lamp(px0 - 0.5, pz1 + 1.5);
    }

    return { x0, z0, x1, z1, lv };
  } finally {
    b.level(saved);
  }
}

/** Build an elevated deck / pier / viaduct with automatic perimeter railings and under-deck pillars. */
export function buildElevatedDeck(b: LevelBuilder, spec: ElevatedDeckSpec): Rect {
  const lv = spec.lv ?? 1;
  if (lv < 1) throw new Error(`elevatedDeck '${spec.id}' requires lv >= 1 (got ${lv})`);
  const saved = b.storey;
  const x0 = Math.min(spec.x0, spec.x1);
  const z0 = Math.min(spec.z0, spec.z1);
  const x1 = Math.max(spec.x0, spec.x1);
  const z1 = Math.max(spec.z0, spec.z1);
  const open = new Set<CardinalSide>(spec.openSides ?? []);

  try {
    b.level(lv);
    b.carve(x0, z0, x1, z1, spec.floor ?? F.CONCRETE);
    if ((spec.floor ?? F.CONCRETE) === F.WOOD) {
      b.openSky(x0, z0, x1, z1);
    }
    if (spec.railStyle) {
      b.railStyle(x0, z0, x1, z1, spec.railStyle, lv);
    }

    // Frame non-open deck edges with open air (`b.open`) so storeys.ts draws automatic railings,
    // without punching air holes into already-authored upper cells or adjacent tall building walls.
    const openEdge = (ex0: number, ez0: number, ex1: number, ez1: number) => {
      const cx0 = Math.max(0, ex0);
      const cz0 = Math.max(0, ez0);
      const cx1 = Math.min(b.W - 1, ex1);
      const cz1 = Math.min(b.H - 1, ez1);
      if (cx0 > cx1 || cz0 > cz1) return;
      for (let z = cz0; z <= cz1; z++) {
        for (let x = cx0; x <= cx1; x++) {
          const n = lv * b.W * b.H + z * b.W + x;
          if (b.floor[n] !== F.NONE || b.isTouched(x, z, lv)) continue;
          const g0 = z * b.W + x;
          if (b.isTouched(x, z, 0) && b.floor[g0] === F.NONE && b.wallH[g0] > lv * STOREY) continue;
          b.open(x, z, x, z);
        }
      }
    };
    if (!open.has('north') && z0 > 0) openEdge(x0, z0 - 1, x1, z0 - 1);
    if (!open.has('south') && z1 < b.H - 1) openEdge(x0, z1 + 1, x1, z1 + 1);
    if (!open.has('west') && x0 > 0) openEdge(x0 - 1, z0, x0 - 1, z1);
    if (!open.has('east') && x1 < b.W - 1) openEdge(x1 + 1, z0, x1 + 1, z1);

    // Waist-high tactical cover alternating sides along the deck (preserving >= 2-tile lane)
    const w = x1 - x0 + 1;
    const d = z1 - z0 + 1;
    if (spec.cover !== false && (w >= 6 || d >= 6)) {
      const alongX = w >= d;
      if (alongX && d >= 4) {
        let side = 0;
        for (let x = x0 + 3; x <= x1 - 4; x += 6, side++) {
          const z = side % 2 === 0 ? z0 + 1 : z1 - 1;
          b.prop('barrier', x, z, 2, 1, { rot: Math.PI / 2 });
        }
      } else if (!alongX && w >= 4) {
        let side = 0;
        for (let z = z0 + 3; z <= z1 - 4; z += 6, side++) {
          const x = side % 2 === 0 ? x0 + 1 : x1 - 1;
          b.prop('barrier', x, z, 1, 2, { rot: 0 });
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

    // Under-deck support pillars on lv - 1 along outer edges (only on open flat walkable floor!)
    if (spec.pillars !== false) {
      const step = Math.max(4, spec.pillarEvery ?? 6);
      const belowLv = lv - 1;
      const belowOff = belowLv * b.W * b.H;
      const canSupport = (px: number, pz: number): boolean => {
        if (px < 0 || pz < 0 || px >= b.W || pz >= b.H) return false;
        const ni = belowOff + pz * b.W + px;
        return (
          b.floor[ni] !== F.NONE &&
          b.floor[ni] !== F.WATER &&
          !b.solid[ni] &&
          !b.air[ni] &&
          !b.ramp[ni] &&
          !b.ladderCell[ni] &&
          b.doorCell[ni] < 0 &&
          !b.propCell[ni]
        );
      };
      b.level(belowLv);
      const pExtra = spec.pillarLook ? { look: spec.pillarLook } : {};
      const alongX = w >= d;
      if (alongX) {
        for (let x = x0 + 1; x <= x1 - 2; x += step) {
          if (canSupport(x, z0)) b.prop('pillar', x, z0, 1, 1, pExtra);
          if (z1 - z0 >= 3 && canSupport(x, z1)) b.prop('pillar', x, z1, 1, 1, pExtra);
        }
      } else {
        for (let z = z0 + 1; z <= z1 - 2; z += step) {
          if (canSupport(x0, z)) b.prop('pillar', x0, z, 1, 1, pExtra);
          if (x1 - x0 >= 3 && canSupport(x1, z)) b.prop('pillar', x1, z, 1, 1, pExtra);
        }
      }
    }

    return { x0, z0, x1, z1, lv };
  } finally {
    b.level(saved);
  }
}

/**
 * Build a solid, non-walkable visual railway embankment spine on `lv` with a ballast/parapet crown
 * on `lv + 1` and visual steel tracks — zero unreachable walkable tiles!
 */
export function buildRailEmbankment(b: LevelBuilder, spec: RailEmbankmentSpec): Rect {
  const lv = spec.lv ?? 0;
  if (lv + 1 >= b.levels) {
    throw new Error(`railEmbankment '${spec.id}' requires b.levels >= ${lv + 2}`);
  }
  const saved = b.storey;
  const lo = Math.min(spec.from, spec.to);
  const hi = Math.max(spec.from, spec.to);
  const c0 = Math.min(spec.cross0, spec.cross1);
  const c1 = Math.max(spec.cross0, spec.cross1);
  const wallKind = spec.wallKind ?? WALL.ROCK;
  const crownH = spec.crownH ?? 0.55;
  const tracks = Math.max(1, spec.tracks ?? 2);
  const rect: Rect =
    spec.axis === 'z'
      ? { x0: c0, z0: lo, x1: c1, z1: hi, lv }
      : { x0: lo, z0: c0, x1: hi, z1: c1, lv };

  // Split [lo, hi] around any caller-specified gaps so lv+1 ballast & steel rails never impale stamped buildings!
  const sortedGaps = (spec.gaps ?? [])
    .map((g) => ({ start: Math.min(g.start, g.end), end: Math.max(g.start, g.end) }))
    .sort((a, b2) => a.start - b2.start);
  const segments: [number, number][] = [];
  let cursor = lo;
  for (const g of sortedGaps) {
    if (g.end < cursor) continue;
    if (g.start > hi) break;
    if (g.start > cursor) segments.push([cursor, Math.min(hi, g.start - 1)]);
    cursor = Math.max(cursor, g.end + 1);
  }
  if (cursor <= hi) segments.push([cursor, hi]);

  try {
    // Solid embankment body on lv (up to STOREY)
    b.level(lv);
    b.fill(rect.x0, rect.z0, rect.x1, rect.z1);
    b.walls(rect.x0, rect.z0, rect.x1, rect.z1, wallKind, STOREY);

    // Non-walkable visual ballast crown, parapet curbs & steel rails on lv + 1 ONLY outside gaps!
    b.level(lv + 1);
    const span = c1 - c0 + 1;
    const mid = (c0 + c1 + 1) / 2;
    const offsets = tracks === 1 ? [0] : [-1.2, 1.2];
    for (const [segLo, segHi] of segments) {
      const sRect: Rect =
        spec.axis === 'z'
          ? { x0: c0, z0: segLo, x1: c1, z1: segHi, lv: lv + 1 }
          : { x0: segLo, z0: c0, x1: segHi, z1: c1, lv: lv + 1 };
      b.fill(sRect.x0, sRect.z0, sRect.x1, sRect.z1);
      b.walls(sRect.x0, sRect.z0, sRect.x1, sRect.z1, wallKind, crownH);
      if (span >= 4) {
        // Raised outer ballast parapet curbs framing the inner trackbed
        if (spec.axis === 'z') {
          b.walls(c0, segLo, c0, segHi, wallKind, crownH + 0.55);
          b.walls(c1, segLo, c1, segHi, wallKind, crownH + 0.55);
        } else {
          b.walls(segLo, c0, segHi, c0, wallKind, crownH + 0.55);
          b.walls(segLo, c1, segHi, c1, wallKind, crownH + 0.55);
        }
      }
      for (const off of offsets) {
        if (spec.axis === 'z') {
          b.deco('rail', mid + off, segLo, { x1: mid + off, z1: segHi + 1, y: crownH + 0.02 });
        } else {
          b.deco('rail', segLo, mid + off, { x1: segHi + 1, z1: mid + off, y: crownH + 0.02 });
        }
      }
    }
    return rect;
  } finally {
    b.level(saved);
  }
}

/**
 * Build a 100% roofed portal-to-portal embankment underpass tunnel on `lv` capped by a solid
 * non-walkable roof slab on `lv + 1` (zero sky leaks, zero unreachable walkable tiles).
 */
export function buildUnderpassTunnel(
  b: LevelBuilder,
  spec: UnderpassTunnelSpec,
): UnderpassTunnelHandle {
  const lv = spec.lv ?? 0;
  if (lv + 1 >= b.levels) {
    throw new Error(`underpassTunnel '${spec.id}' requires b.levels >= ${lv + 2}`);
  }
  const saved = b.storey;
  const lo = Math.min(spec.from, spec.to);
  const hi = Math.max(spec.from, spec.to);
  const width = Math.max(3, spec.width ?? 6);
  const halfLo = Math.floor((width - 1) / 2);
  const c0 = spec.at - halfLo;
  const c1 = c0 + width - 1;
  const rect: Rect =
    spec.axis === 'x'
      ? { x0: lo, z0: c0, x1: hi, z1: c1, lv }
      : { x0: c0, z0: lo, x1: c1, z1: hi, lv };
  const roofKind = spec.roofWallKind ?? WALL.ROCK;
  // Minimum 1.45 m viaduct crest above STOREY so solid embankment masonry rises boldly above portal lintels (zero open sky behind arch!)
  const roofCapH = Math.max(1.45, spec.roofCapH ?? 1.55);

  try {
    // 1. Carve walkable tunnel bore on lv
    b.level(lv);
    b.carve(rect.x0, rect.z0, rect.x1, rect.z1, spec.floor ?? F.ASPHALT);
    b.areaStyle(rect.x0, rect.z0, rect.x1, rect.z1, 'underpass', spec.dressing ?? 'tunnel_damp');

    // Optional embedded steel spur rail track running through the tunnel bore (e.g. Freight Spur)
    if (spec.groundRails) {
      const cMid = (c0 + c1 + 1) / 2;
      if (spec.axis === 'x') b.rail(lo, cMid, hi + 1, cMid);
      else b.rail(cMid, lo, cMid, hi + 1);
    }

    // 1b. Seal solid embankment bore walls against accidental residential/shopfront window leaks
    //     ONLY on flanking cells backed by another solid wall cell (so thin opposite-facing street facades stay intact!).
    {
      const baseOff = lv * b.W * b.H;
      const boreFacade = {
        color: 0x4e4c64,
        roof: 0x3a384e,
        plain: true,
        blank: true,
        storeys: 1,
      };
      const isSolidCell = (x: number, z: number): boolean => {
        if (x < 0 || z < 0 || x >= b.W || z >= b.H) return true;
        return b.floor[baseOff + z * b.W + x] === F.NONE;
      };
      for (let p = lo; p <= hi; p++) {
        for (const [cWall, cBack] of [
          [c0 - 1, c0 - 2],
          [c1 + 1, c1 + 2],
        ] as const) {
          const wx = spec.axis === 'x' ? p : cWall;
          const wz = spec.axis === 'x' ? cWall : p;
          const bx = spec.axis === 'x' ? p : cBack;
          const bz = spec.axis === 'x' ? cBack : p;
          if (wx < 0 || wz < 0 || wx >= b.W || wz >= b.H) continue;
          if (isSolidCell(wx, wz) && isSolidCell(bx, bz)) {
            b.facadeStyle(wx, wz, wx, wz, boreFacade);
          }
        }
      }
    }

    // 2. Cap the ENTIRE tunnel span on lv + 1 with solid non-walkable roof masonry + raised portal viaduct parapets (zero sky leaks!)
    b.level(lv + 1);
    b.fill(rect.x0, rect.z0, rect.x1, rect.z1);
    b.walls(rect.x0, rect.z0, rect.x1, rect.z1, roofKind, roofCapH);
    const parapetH = roofCapH + 0.55;
    if (spec.axis === 'x') {
      b.walls(lo, c0, lo, c1, roofKind, parapetH);
      b.walls(hi, c0, hi, c1, roofKind, parapetH);
    } else {
      b.walls(c0, lo, c1, lo, roofKind, parapetH);
      b.walls(c0, hi, c1, hi, roofKind, parapetH);
    }
    if (roofKind === WALL.BUILDING) {
      b.facadeStyle(rect.x0, rect.z0, rect.x1, rect.z1, {
        color: 0x5c5976,
        roof: 0x45435c,
        plain: true,
        blank: true,
        storeys: 1,
      });
    }
    if (spec.overheadRails) {
      const midA = (lo + hi + 1) / 2;
      if (spec.axis === 'x') {
        b.deco('rail', midA - 1, c0, { x1: midA - 1, z1: c1 + 1, y: roofCapH + 0.02 });
        b.deco('rail', midA + 1, c0, { x1: midA + 1, z1: c1 + 1, y: roofCapH + 0.02 });
      } else {
        b.deco('rail', c0, midA - 1, { x1: c1 + 1, z1: midA - 1, y: roofCapH + 0.02 });
        b.deco('rail', c0, midA + 1, { x1: c1 + 1, z1: midA + 1, y: roofCapH + 0.02 });
      }
    }
    // Riveted steel viaduct parapet girders seated strictly inside the stone portal cap (zero midair overhang!)
    if (spec.portals !== false && (spec.overheadRails || roofKind === WALL.ROCK)) {
      const girderY = parapetH - 0.1;
      if (spec.axis === 'x') {
        b.deco('truss', lo + 0.12, c0 + 0.08, {
          x1: lo + 0.12,
          z1: c1 + 0.92,
          y: girderY,
          h: 0.9,
          color: 0x454a64,
        });
        b.deco('truss', hi + 0.88, c0 + 0.08, {
          x1: hi + 0.88,
          z1: c1 + 0.92,
          y: girderY,
          h: 0.9,
          color: 0x454a64,
        });
      } else {
        b.deco('truss', c0 + 0.08, lo + 0.12, {
          x1: c1 + 0.92,
          z1: lo + 0.12,
          y: girderY,
          h: 0.9,
          color: 0x454a64,
        });
        b.deco('truss', c0 + 0.08, hi + 0.88, {
          x1: c1 + 0.92,
          z1: hi + 0.88,
          y: girderY,
          h: 0.9,
          color: 0x454a64,
        });
      }
    }

    // 3. Arched masonry portals at BOTH mouths (with matching plaques) + interior masonry vault ribs
    b.level(lv);
    const style = spec.portalStyle ?? 'stone';
    const spanM = width + 0.2;
    const endText = spec.portalTextEnd ?? spec.portalText;
    if (spec.portals !== false) {
      if (spec.axis === 'x') {
        const zMid = (c0 + c1 + 1) / 2;
        b.deco('arch', lo - 0.15, zMid, {
          w: spanM,
          h: 4.25,
          d: 1.1,
          rot: -Math.PI / 2,
          style,
          ...(spec.portalText ? { text: spec.portalText } : {}),
        });
        b.deco('arch', hi + 1.15, zMid, {
          w: spanM,
          h: 4.25,
          d: 1.1,
          rot: Math.PI / 2,
          style,
          ...(endText ? { text: endText } : {}),
        });
      } else {
        const xMid = (c0 + c1 + 1) / 2;
        b.deco('arch', xMid, lo - 0.15, {
          w: spanM,
          h: 4.25,
          d: 1.1,
          rot: Math.PI,
          style,
          ...(spec.portalText ? { text: spec.portalText } : {}),
        });
        b.deco('arch', xMid, hi + 1.15, {
          w: spanM,
          h: 4.25,
          d: 1.1,
          rot: 0,
          style,
          ...(endText ? { text: endText } : {}),
        });
      }
    }

    // Interior vaulted masonry arch ribs every 4 tiles, alternating front orientation so built-in pier lantern
    // sconces shine warmly looking BOTH east AND west down the tunnel bore!
    if (spec.vaultRibs !== false && hi - lo >= 6) {
      const ribStyle = style === 'brick' ? 'brick' : 'stone';
      const cMid = (c0 + c1 + 1) / 2;
      let ribIdx = 0;
      for (let p = lo + 3; p <= hi - 3; p += 4, ribIdx++) {
        if (spec.axis === 'x') {
          b.deco('arch', p + 0.5, cMid, {
            w: width + 0.05,
            h: 4.18,
            d: 0.45,
            rot: ribIdx % 2 === 0 ? -Math.PI / 2 : Math.PI / 2,
            style: ribStyle,
          });
        } else {
          b.deco('arch', cMid, p + 0.5, {
            w: width + 0.05,
            h: 4.18,
            d: 0.45,
            rot: ribIdx % 2 === 0 ? 0 : Math.PI,
            style: ribStyle,
          });
        }
      }
    }

    let doorId: number | undefined;
    if (spec.shutter) {
      const pos =
        spec.shutter.at === 'start'
          ? lo
          : spec.shutter.at === 'end'
            ? hi
            : Math.floor((lo + hi) / 2);
      if (spec.axis === 'x') {
        doorId = b.door(pos, c0, pos, c1, spec.shutter.kind ?? 'shutter', spec.shutter.label);
      } else {
        doorId = b.door(c0, pos, c1, pos, spec.shutter.kind ?? 'shutter', spec.shutter.label);
      }
    }

    if (spec.lamps !== false) {
      let side = 0;
      // Place sconces strictly MID-BAY between vault ribs (ribs at lo+3, lo+7, ... -> bays at lo+1, lo+5, lo+9, ...)
      // so every fixture is warmly visible looking BOTH east and west without pier occlusion!
      for (let p = lo + 1; p <= hi - 1; p += 4, side++) {
        const wallC = side % 2 === 0 ? c0 + 0.22 : c1 + 0.78;
        if (spec.axis === 'x') b.lamp(p + 0.5, wallC);
        else b.lamp(wallC, p + 0.5);
      }
    }

    return { rect, doorId };
  } finally {
    b.level(saved);
  }
}

/**
 * Build a grounded elevated viaduct / pedestrian footbridge on `lv >= 1` with Brute-safe under-deck
 * piers, optional mid-span passing bay, deck-seated truss girders (zero double-rail clipping),
 * plain concrete stair cheek parapets (zero residential windows), and clean under-slab lamp pruning.
 */
export function buildViaductBridge(b: LevelBuilder, spec: ViaductBridgeSpec): Rect {
  const lv = spec.lv ?? 1;
  if (lv < 1) throw new Error(`viaductBridge '${spec.id}' requires lv >= 1 (got ${lv})`);
  const saved = b.storey;
  const x0 = Math.min(spec.x0, spec.x1);
  const z0 = Math.min(spec.z0, spec.z1);
  const x1 = Math.max(spec.x0, spec.x1);
  const z1 = Math.max(spec.z0, spec.z1);
  const w = x1 - x0 + 1;
  const d = z1 - z0 + 1;
  const alongX = w >= d;
  const floor = spec.floor ?? F.CONCRETE;
  const resolvedRailStyle: RailStyle = spec.railStyle ?? (spec.truss ? 'none' : 'iron');

  try {
    // 1. Base elevated deck (we place smarter Brute-safe piers and outer-edge lamps ourselves below)
    buildElevatedDeck(b, {
      id: spec.id,
      x0,
      z0,
      x1,
      z1,
      lv,
      floor,
      openSides: spec.openSides,
      railStyle: resolvedRailStyle,
      pillars: false,
      cover: spec.cover ?? false,
      lamps: false,
    });
    b.level(lv);
    b.openSky(x0, z0, x1, z1);

    // 2. Optional mid-span passing bay (breaks long straight spans & adds cover alcove)
    if (spec.passingBay) {
      const bayLen = Math.max(4, spec.passingBay.len ?? 6);
      const widen = Math.max(1, spec.passingBay.widen ?? 1);
      const half = Math.floor(bayLen / 2);
      b.level(lv);
      if (alongX) {
        const bx0 = Math.max(x0 + 1, spec.passingBay.at - half);
        const bx1 = Math.min(x1 - 1, bx0 + bayLen - 1);
        const bz0 = Math.max(1, z0 - widen);
        const bz1 = Math.min(b.H - 2, z1 + widen);
        b.carve(bx0, bz0, bx1, bz1, floor);
        b.openSky(bx0, bz0, bx1, bz1);
        b.railStyle(bx0, bz0, bx1, bz1, spec.truss ? 'iron' : resolvedRailStyle, lv);
        if (bz0 > 0) b.open(bx0, bz0 - 1, bx1, bz0 - 1);
        if (bz1 < b.H - 1) b.open(bx0, bz1 + 1, bx1, bz1 + 1);
        b.prop('barrier', bx0 + 1, bz0, Math.min(2, bx1 - bx0), 1, { look: 'sandbags' });
        b.prop('barrier', bx1 - 1, bz1, Math.min(2, bx1 - bx0), 1, { look: 'sandbags' });
      } else {
        const bz0 = Math.max(z0 + 1, spec.passingBay.at - half);
        const bz1 = Math.min(z1 - 1, bz0 + bayLen - 1);
        const bx0 = Math.max(1, x0 - widen);
        const bx1 = Math.min(b.W - 2, x1 + widen);
        b.carve(bx0, bz0, bx1, bz1, floor);
        b.openSky(bx0, bz0, bx1, bz1);
        b.railStyle(bx0, bz0, bx1, bz1, spec.truss ? 'iron' : resolvedRailStyle, lv);
        if (bx0 > 0) b.open(bx0 - 1, bz0, bx0 - 1, bz1);
        if (bx1 < b.W - 1) b.open(bx1 + 1, bz0, bx1 + 1, bz1);
        b.prop('barrier', bx0, bz0 + 1, 1, Math.min(2, bz1 - bz0), { look: 'sandbags' });
        b.prop('barrier', bx1, bz1 - 1, 1, Math.min(2, bz1 - bz0), { look: 'sandbags' });
      }
    }

    // 3. Optional continuous deck-seated steel through-truss side girders (segmented around passingBay)
    if (spec.truss) {
      b.level(lv);
      const bay = spec.passingBay;
      const bayLo = bay ? bay.at - Math.floor(Math.max(4, bay.len ?? 6) / 2) : -999;
      const bayHi = bay ? bayLo + Math.max(4, bay.len ?? 6) : -999;
      const addSegments = (a0: number, a1: number, emit: (s0: number, s1: number) => void) => {
        const spans: [number, number][] =
          bay && bayLo > a0 && bayHi < a1
            ? [
                [a0, bayLo],
                [bayHi, a1],
              ]
            : [[a0, a1]];
        for (const [s0, s1] of spans) {
          for (let p = s0; p < s1; p += 12) {
            emit(p, Math.min(s1, p + 12));
          }
        }
      };
      if (alongX) {
        addSegments(x0, x1 + 1, (s0, s1) => {
          b.deco('truss', s0, z0 + 0.08, { x1: s1, z1: z0 + 0.08, y: 0, h: 2.3 });
          b.deco('truss', s0, z1 + 0.92, { x1: s1, z1: z1 + 0.92, y: 0, h: 2.3 });
        });
      } else {
        addSegments(z0, z1 + 1, (s0, s1) => {
          b.deco('truss', x0 + 0.08, s0, { x1: x0 + 0.08, z1: s1, y: 0, h: 2.3 });
          b.deco('truss', x1 + 0.92, s0, { x1: x1 + 0.92, z1: s1, y: 0, h: 2.3 });
        });
      }
    }

    // 4. Prune any lv - 1 streetlamps sitting directly under the bridge footprint (prevents underside stabbing!)
    if (spec.clearUnderLamps !== false) {
      const belowLv = lv - 1;
      for (let i = b.lamps.length - 1; i >= 0; i--) {
        const lm = b.lamps[i];
        if (Math.round((lm.y ?? 0) / STOREY) !== belowLv) continue;
        const lx = lm.x / TILE;
        const lz = lm.z / TILE;
        if (lx >= x0 - 0.2 && lx <= x1 + 1.2 && lz >= z0 - 0.2 && lz <= z1 + 1.2) {
          b.lamps.splice(i, 1);
        }
      }
    }

    // 5. Smart Brute-safe support piers on lv - 1 along outer bridge edges
    if (spec.pillars !== false) {
      const belowLv = lv - 1;
      const belowOff = belowLv * b.W * b.H;
      const step = Math.max(4, spec.pillarEvery ?? 6);
      const look = spec.pillarLook ?? 'steel_beam';
      const isOpen = (px: number, pz: number): boolean => {
        if (px < 0 || pz < 0 || px >= b.W || pz >= b.H) return false;
        const ni = belowOff + pz * b.W + px;
        return (
          b.floor[ni] !== F.NONE &&
          b.floor[ni] !== F.WATER &&
          !b.solid[ni] &&
          !b.air[ni] &&
          !b.ramp[ni] &&
          !b.ladderCell[ni] &&
          b.doorCell[ni] < 0 &&
          !b.propCell[ni]
        );
      };
      // Only drop a pier if it sits on open floor AND at least one perpendicular 2-tile Brute lane stays open!
      const canPier = (px: number, pz: number, crossIsZ: boolean): boolean => {
        if (!isOpen(px, pz)) return false;
        if (crossIsZ) {
          return (
            (isOpen(px, pz - 1) && isOpen(px, pz - 2)) || (isOpen(px, pz + 1) && isOpen(px, pz + 2))
          );
        }
        return (
          (isOpen(px - 1, pz) && isOpen(px - 2, pz)) || (isOpen(px + 1, pz) && isOpen(px + 2, pz))
        );
      };
      b.level(belowLv);
      if (alongX) {
        for (let x = x0 + 1; x <= x1 - 1; x += step) {
          if (canPier(x, z0, true)) b.prop('pillar', x, z0, 1, 1, { look });
          if (z1 - z0 >= 2 && canPier(x, z1, true)) b.prop('pillar', x, z1, 1, 1, { look });
        }
        // Also support widened passingBay outer corners so the bay never floats unbraced over alleys!
        if (spec.passingBay) {
          const bayLen = Math.max(4, spec.passingBay.len ?? 6);
          const widen = Math.max(1, spec.passingBay.widen ?? 1);
          const bx0 = Math.max(x0 + 1, spec.passingBay.at - Math.floor(bayLen / 2));
          const bx1 = Math.min(x1 - 1, bx0 + bayLen - 1);
          const bz0 = Math.max(1, z0 - widen);
          const bz1 = Math.min(b.H - 2, z1 + widen);
          for (const px of [bx0, bx1]) {
            if (canPier(px, bz0, true)) b.prop('pillar', px, bz0, 1, 1, { look });
            if (canPier(px, bz1, true)) b.prop('pillar', px, bz1, 1, 1, { look });
          }
        }
      } else {
        for (let z = z0 + 1; z <= z1 - 1; z += step) {
          if (canPier(x0, z, false)) b.prop('pillar', x0, z, 1, 1, { look });
          if (x1 - x0 >= 2 && canPier(x1, z, false)) b.prop('pillar', x1, z, 1, 1, { look });
        }
        if (spec.passingBay) {
          const bayLen = Math.max(4, spec.passingBay.len ?? 6);
          const widen = Math.max(1, spec.passingBay.widen ?? 1);
          const bz0 = Math.max(z0 + 1, spec.passingBay.at - Math.floor(bayLen / 2));
          const bz1 = Math.min(z1 - 1, bz0 + bayLen - 1);
          const bx0 = Math.max(1, x0 - widen);
          const bx1 = Math.min(b.W - 2, x1 + widen);
          for (const pz of [bz0, bz1]) {
            if (canPier(bx0, pz, false)) b.prop('pillar', bx0, pz, 1, 1, { look });
            if (canPier(bx1, pz, false)) b.prop('pillar', bx1, pz, 1, 1, { look });
          }
        }
      }
    }

    // 6. Optional approach stairs / ladders with plain concrete cheek parapets (NEVER apartment windows!)
    if (spec.approaches) {
      const belowLv = lv - 1;
      for (const ap of spec.approaches) {
        const stLen = ap.ladder ? 1 : Math.max(3, ap.len ?? 3);
        const stWid = ap.ladder ? 1 : Math.max(2, ap.width ?? Math.min(3, alongX ? d : w));
        const off = ap.offset ?? 0;
        const style: RampStyle = ap.style ?? (ap.ladder ? 'fire_escape' : 'steel_stairs');
        let sx0 = 0,
          sz0 = 0,
          sx1 = 0,
          sz1 = 0;
        let dir: RampDir = '+x';
        if (ap.side === 'west') {
          sx1 = x0 - 1;
          sx0 = sx1 - stLen + 1;
          sz0 = Math.floor((z0 + z1 - stWid + 1) / 2) + off;
          sz1 = sz0 + stWid - 1;
          dir = '+x';
        } else if (ap.side === 'east') {
          sx0 = x1 + 1;
          sx1 = sx0 + stLen - 1;
          sz0 = Math.floor((z0 + z1 - stWid + 1) / 2) + off;
          sz1 = sz0 + stWid - 1;
          dir = '-x';
        } else if (ap.side === 'north') {
          sz1 = z0 - 1;
          sz0 = sz1 - stLen + 1;
          sx0 = Math.floor((x0 + x1 - stWid + 1) / 2) + off;
          sx1 = sx0 + stWid - 1;
          dir = '+z';
        } else {
          sz0 = z1 + 1;
          sz1 = sz0 + stLen - 1;
          sx0 = Math.floor((x0 + x1 - stWid + 1) / 2) + off;
          sx1 = sx0 + stWid - 1;
          dir = '-z';
        }
        b.level(belowLv);
        if (ap.ladder) {
          // Ensure solid backing abutment on belowLv under the landing tile so the ladder NEVER floats!
          const leanX = dir === '+x' ? sx0 + 1 : dir === '-x' ? sx0 - 1 : sx0;
          const leanZ = dir === '+z' ? sz0 + 1 : dir === '-z' ? sz0 - 1 : sz0;
          const leanNode = belowLv * b.W * b.H + leanZ * b.W + leanX;
          if (!b.solid[leanNode]) {
            b.prop('pillar', leanX, leanZ, 1, 1, { look: spec.pillarLook ?? 'steel_beam' });
          }
          b.ladder(sx0, sz0, dir, floor, style);
        } else {
          if (ap.cheekWalls !== false) {
            const cheekH = ap.cheekHeight ?? STOREY + 0.55;
            const cheekFacade = {
              color: 0x5c5b74,
              roof: 0x45445c,
              plain: true,
              blank: true,
              storeys: 1,
            };
            if (dir === '+x' || dir === '-x') {
              if (sz0 - 1 >= 0) {
                b.fill(sx0, sz0 - 1, sx1, sz0 - 1);
                b.walls(sx0, sz0 - 1, sx1, sz0 - 1, WALL.BUILDING, cheekH);
                b.facadeStyle(sx0, sz0 - 1, sx1, sz0 - 1, cheekFacade);
              }
              if (sz1 + 1 < b.H) {
                b.fill(sx0, sz1 + 1, sx1, sz1 + 1);
                b.walls(sx0, sz1 + 1, sx1, sz1 + 1, WALL.BUILDING, cheekH);
                b.facadeStyle(sx0, sz1 + 1, sx1, sz1 + 1, cheekFacade);
              }
            } else {
              if (sx0 - 1 >= 0) {
                b.fill(sx0 - 1, sz0, sx0 - 1, sz1);
                b.walls(sx0 - 1, sz0, sx0 - 1, sz1, WALL.BUILDING, cheekH);
                b.facadeStyle(sx0 - 1, sz0, sx0 - 1, sz1, cheekFacade);
              }
              if (sx1 + 1 < b.W) {
                b.fill(sx1 + 1, sz0, sx1 + 1, sz1);
                b.walls(sx1 + 1, sz0, sx1 + 1, sz1, WALL.BUILDING, cheekH);
                b.facadeStyle(sx1 + 1, sz0, sx1 + 1, sz1, cheekFacade);
              }
            }
          }
          b.stairs(sx0, sz0, sx1, sz1, dir, floor, style);
        }
      }
    }

    // 7. Deck lamps: on truss bridges, center lamps strictly inside real truss spans (NEVER standing in an open
    //    passing bay between rail tracks!), with passing-bay lamps tucked on the widened bay's outer rail rims;
    //    on open viaducts/footbridges, tuck along outer rail rims (including compact spans <= 6 tiles!).
    if (spec.lamps !== false) {
      b.level(lv);
      if (spec.truss) {
        const bay = spec.passingBay;
        const bayLen = bay ? Math.max(4, bay.len ?? 6) : 0;
        const widen = bay ? Math.max(1, bay.widen ?? 1) : 0;
        const bayLo = bay ? bay.at - Math.floor(bayLen / 2) : -999;
        const bayHi = bay ? bayLo + bayLen : -999;
        const a0 = alongX ? x0 : z0;
        const a1 = alongX ? x1 + 1 : z1 + 1;
        const spans: [number, number][] =
          bay && bayLo > a0 && bayHi < a1
            ? [
                [a0, bayLo],
                [bayHi, a1],
              ]
            : [[a0, a1]];
        const cMid = alongX ? (z0 + z1 + 1) / 2 : (x0 + x1 + 1) / 2;
        for (const [s0, s1] of spans) {
          for (let p = s0 + 5; p <= s1 - 3; p += 12) {
            if (alongX) b.lamp(p, cMid);
            else b.lamp(cMid, p);
          }
        }
        // Tuck passing-bay lights cleanly on the widened outer iron rail rims (100% clear of tracks & sandbags!)
        if (bay) {
          if (alongX) {
            const bx0 = Math.max(x0 + 1, bayLo);
            const bx1 = Math.min(x1 - 1, bx0 + bayLen - 1);
            const bz0 = Math.max(1, z0 - widen);
            const bz1 = Math.min(b.H - 2, z1 + widen);
            b.lamp(bx1 + 0.25, bz0 + 0.18);
            b.lamp(bx0 + 0.75, bz1 + 0.82);
          } else {
            const bz0 = Math.max(z0 + 1, bayLo);
            const bz1 = Math.min(z1 - 1, bz0 + bayLen - 1);
            const bx0 = Math.max(1, x0 - widen);
            const bx1 = Math.min(b.W - 2, x1 + widen);
            b.lamp(bx0 + 0.18, bz1 + 0.25);
            b.lamp(bx1 + 0.82, bz0 + 0.75);
          }
        }
      } else if (alongX) {
        if (x1 - x0 <= 6) {
          const xMid = (x0 + x1 + 1) / 2;
          b.lamp(xMid, z0 + 0.2);
          b.lamp(xMid, z1 + 0.8);
        } else {
          let side = 0;
          for (let x = x0 + 2; x <= x1 - 2; x += 8, side++) {
            b.lamp(x + 0.5, side % 2 === 0 ? z0 + 0.2 : z1 + 0.8);
          }
        }
      } else {
        if (z1 - z0 <= 6) {
          const zMid = (z0 + z1 + 1) / 2;
          b.lamp(x0 + 0.2, zMid);
          b.lamp(x1 + 0.8, zMid);
        } else {
          let side = 0;
          for (let z = z0 + 2; z <= z1 - 2; z += 8, side++) {
            b.lamp(side % 2 === 0 ? x0 + 0.2 : x1 + 0.8, z + 0.5);
          }
        }
      }
    }

    return { x0, z0, x1, z1, lv };
  } finally {
    b.level(saved);
  }
}

/**
 * Build a paired stone-quay canal with navigable towpaths on both banks, waterfront bollards/lamps/rails,
 * moored canal barges, and pedestrian footbridges crossing `F.WATER` cleanly (giving L4D flanking loops!).
 */
export function buildCanalQuay(b: LevelBuilder, spec: CanalQuaySpec): CanalQuayHandle {
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  const lo = Math.min(spec.from, spec.to);
  const hi = Math.max(spec.from, spec.to);
  const w0 = Math.min(spec.water0, spec.water1);
  const w1 = Math.max(spec.water0, spec.water1);
  const negW = Math.max(0, spec.negBank ?? 4);
  const posW = Math.max(0, spec.posBank ?? 5);
  const dressing = spec.dressing ?? 'waterfront';

  const makeRect = (a0: number, a1: number, c0: number, c1: number): Rect =>
    spec.axis === 'x'
      ? { x0: a0, z0: c0, x1: a1, z1: c1, lv }
      : { x0: c0, z0: a0, x1: c1, z1: a1, lv };

  const water = makeRect(lo, hi, w0, w1);
  const negBank = negW > 0 ? makeRect(lo, hi, w0 - negW, w0 - 1) : null;
  const posBank = posW > 0 ? makeRect(lo, hi, w1 + 1, w1 + posW) : null;
  const bridges: Rect[] = [];

  try {
    b.level(lv);
    // 1. Water channel
    b.carve(water.x0, water.z0, water.x1, water.z1, F.WATER);

    // 2. Paired stone-quay towpaths
    for (const bank of [negBank, posBank]) {
      if (!bank) continue;
      b.carve(bank.x0, bank.z0, bank.x1, bank.z1, F.CONCRETE);
      b.surfaceZone(bank.x0, bank.z0, bank.x1, bank.z1, 'canal_quay');
      b.areaStyle(bank.x0, bank.z0, bank.x1, bank.z1, 'none', dressing);
    }

    // 3. Pedestrian footbridges spanning F.WATER with grounded side iron balustrades + corner newel lamps!
    const bridgeThroats = new Set<number>();
    const bridgeCorners = new Set<number>();
    const bridgeBargeClear = new Set<number>();
    const wSpan = w1 - w0 + 1;
    for (const br of spec.bridges ?? []) {
      const bw = Math.max(2, br.width ?? 3);
      const b0 = Math.max(lo + 2, br.at - Math.floor(bw / 2));
      const b1 = Math.min(hi - 2, b0 + bw - 1);
      // Carve deck 1 tile wider on each water-facing edge so iron balustrades seat 100% on timber deck while keeping full `bw` walkway!
      const deckLo = Math.max(lo + 1, b0 - 1);
      const deckHi = Math.min(hi - 1, b1 + 1);
      const deckRect = makeRect(deckLo, deckHi, w0, w1);
      b.carve(deckRect.x0, deckRect.z0, deckRect.x1, deckRect.z1, br.floor ?? F.WOOD);
      b.openSky(deckRect.x0, deckRect.z0, deckRect.x1, deckRect.z1);
      // Grounded wrought-iron bridge side balustrades along both water edges of the wooden deck
      if (deckLo < b0) {
        if (spec.axis === 'x') {
          b.prop('barrier', deckLo, w0, 1, wSpan, {
            rot: Math.PI / 2,
            look: 'harbor_rail_kit',
            skin: 'canal_iron',
          });
        } else {
          b.prop('barrier', w0, deckLo, wSpan, 1, {
            rot: 0,
            look: 'harbor_rail_kit',
            skin: 'canal_iron',
          });
        }
      }
      if (deckHi > b1) {
        if (spec.axis === 'x') {
          b.prop('barrier', deckHi, w0, 1, wSpan, {
            rot: -Math.PI / 2,
            look: 'harbor_rail_kit',
            skin: 'canal_iron',
          });
        } else {
          b.prop('barrier', w0, deckHi, wSpan, 1, {
            rot: Math.PI,
            look: 'harbor_rail_kit',
            skin: 'canal_iron',
          });
        }
      }
      bridges.push(makeRect(b0, b1, w0, w1));
      for (let p = b0; p <= b1; p++) bridgeThroats.add(p);
      if (deckLo < b0) bridgeCorners.add(deckLo);
      if (deckHi > b1) bridgeCorners.add(deckHi);
      for (let p = deckLo - 1; p <= deckHi + 1; p++) bridgeBargeClear.add(p);
    }

    // 4. Waterfront bollards, canal lamps & iron quay balustrades (bridge corners become glowing newel lamps!)
    if (spec.waterfrontProps !== false) {
      const dressEdge = (edgeC: number, faceRot: number) => {
        let runStart = -1;
        const flushRail = (a0: number, a1: number) => {
          const len = a1 - a0 + 1;
          if (len < 2) return;
          for (let p = a0; p <= a1; p += 6) {
            const seg = Math.min(6, a1 - p + 1);
            if (spec.axis === 'x') {
              b.prop('barrier', p, edgeC, seg, 1, {
                rot: faceRot,
                look: 'harbor_rail_kit',
                skin: 'canal_iron',
              });
            } else {
              b.prop('barrier', edgeC, p, 1, seg, {
                rot: faceRot,
                look: 'harbor_rail_kit',
                skin: 'canal_iron',
              });
            }
          }
        };
        for (let p = lo + 1; p <= hi - 1; p++) {
          const isBridgeCorner = bridgeCorners.has(p);
          const isPost = isBridgeCorner || (p - lo) % 8 === 0;
          if (bridgeThroats.has(p) || isPost) {
            if (runStart >= 0) {
              flushRail(runStart, p - 1);
              runStart = -1;
            }
            if (!bridgeThroats.has(p) && isPost) {
              const skin = isBridgeCorner || (p - lo) % 16 === 0 ? 'canal_lamp' : 'bollard';
              if (spec.axis === 'x') {
                b.prop('beacon', p, edgeC, 1, 1, {
                  rot: faceRot,
                  look: 'waterfront_kit',
                  skin,
                });
                if (skin === 'canal_lamp') b.lamp(p + 0.5, edgeC + (faceRot === 0 ? 1.5 : -0.5));
              } else {
                b.prop('beacon', edgeC, p, 1, 1, {
                  rot: faceRot,
                  look: 'waterfront_kit',
                  skin,
                });
                if (skin === 'canal_lamp') b.lamp(edgeC + (faceRot > 0 ? 1.5 : -0.5), p + 0.5);
              }
            }
          } else if (runStart < 0) {
            runStart = p;
          }
        }
        if (runStart >= 0) flushRail(runStart, hi - 1);
      };
      if (posBank) dressEdge(w1 + 1, spec.axis === 'x' ? 0 : Math.PI / 2);
      if (negBank) dressEdge(w0 - 1, spec.axis === 'x' ? Math.PI : -Math.PI / 2);
    }

    // 5. Optional moored canal barges (skipping bridge crossings)
    const waterMid = Math.floor((w0 + w1) / 2);
    for (const bx of spec.barges ?? []) {
      let clash = false;
      for (let p = bx; p < bx + 8; p++) if (bridgeBargeClear.has(p)) clash = true;
      if (clash) continue;
      if (spec.axis === 'x') {
        b.prop('barge', bx, waterMid, 8, 2, { color: 0x5c4a72 });
      } else {
        b.prop('barge', waterMid, bx, 2, 8, { color: 0x5c4a72 });
      }
    }

    return { water, negBank, posBank, bridges };
  } finally {
    b.level(saved);
  }
}
