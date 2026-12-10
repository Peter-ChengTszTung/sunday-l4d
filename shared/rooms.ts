// Declarative Room Furnishing / Interior Kit Builder (dependency-free, shared/ module).
// Populates any carved room Rect or ZoneHandle with wall-aligned, corner, grid, and centerpiece
// colliding props (using PropBlueprint looks & skins) while automatically preserving doorway
// clearance, stair landings, existing props, and Brute-width navigable lanes.
import { F, hash2, type LevelBuilder, type PropLook, type PropType, type Rect } from './level';

export type WallSide = 'north' | 'south' | 'east' | 'west' | 'any';
export type CornerId = 'nw' | 'ne' | 'sw' | 'se' | 'any';

export interface RoomPropSpec {
  type: PropType;
  /** Footprint in tiles [w, d] when facing South (+Z). Rotated automatically for E/W walls. */
  w: number;
  d: number;
  look?: PropLook;
  skin?: string;
}

export interface RoomWallRule {
  kind: 'wall';
  side: WallSide;
  prop: RoomPropSpec;
  /** Max number of segments/items along the wall (default 3). */
  maxCount?: number;
  /** Tile gap between consecutive items along the wall (default 1). */
  gap?: number;
  /** Inset from wall corners in tiles (default 1). */
  margin?: number;
}

export interface RoomCornerRule {
  kind: 'corner';
  corner: CornerId;
  prop: RoomPropSpec;
}

export interface RoomGridRule {
  kind: 'grid';
  prop: RoomPropSpec;
  /** Clear margin from all 4 room edges in tiles (default 2). */
  margin?: number;
  /** Tile spacing between items along X (default 2). */
  aisleX?: number;
  /** Tile spacing between items along Z (default 2). */
  aisleZ?: number;
  /** Cap total items placed in the grid (default 8). */
  maxCount?: number;
}

export interface RoomCenterRule {
  kind: 'center';
  prop: RoomPropSpec;
  /** Minimum clear tiles around the centerpiece (default 2). */
  clearance?: number;
}

export type RoomRule = RoomWallRule | RoomCornerRule | RoomGridRule | RoomCenterRule;

export interface RoomKit {
  id: string;
  /** Default interior AreaStyle name applied if `applyStyle` is true. */
  areaStyle?: string;
  /** Default declarative DressingKit ID applied alongside `areaStyle`. */
  dressing?: string;
  /** Default warm ceiling lamp color. */
  lampColor?: number;
  rules: RoomRule[];
}

export interface FurnishOpts {
  /** Override blueprint skin on placed props that don't hardcode a skin. */
  skin?: string;
  /** Apply the kit's default AreaStyle + DressingKit (default true). */
  applyStyle?: boolean;
  /** Auto-place ceiling lamps for the room (default true). */
  lamps?: boolean;
  /** Seed for deterministic variant selection. */
  seed?: number;
}

export interface FurnishResult {
  placed: number;
  lamps: number;
}

export const ROOM_KITS: ReadonlyMap<string, RoomKit> = new Map(
  (
    [
      {
        id: 'office',
        areaStyle: 'office',
        dressing: 'office',
        lampColor: 0xffe6b8,
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'shelf', w: 2, d: 1, look: 'shelf_kit', skin: 'library' },
            maxCount: 3,
            gap: 1,
          },
          {
            kind: 'corner',
            corner: 'ne',
            prop: { type: 'terminal', w: 1, d: 1, look: 'vending_kit' },
          },
          {
            kind: 'grid',
            prop: { type: 'desk', w: 2, d: 1, look: 'desk_kit', skin: 'office' },
            margin: 2,
            aisleX: 2,
            aisleZ: 2,
            maxCount: 6,
          },
        ],
      },
      {
        id: 'diner',
        areaStyle: 'diner',
        dressing: 'diner',
        lampColor: 0xffd59e,
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'counter', w: 2, d: 1, look: 'counter_kit', skin: 'diner' },
            maxCount: 3,
            gap: 0,
          },
          {
            kind: 'corner',
            corner: 'se',
            prop: { type: 'terminal', w: 1, d: 1, look: 'vending_kit' },
          },
          {
            kind: 'grid',
            prop: { type: 'desk', w: 2, d: 1, look: 'table' },
            margin: 2,
            aisleX: 2,
            aisleZ: 2,
            maxCount: 6,
          },
        ],
      },
      {
        id: 'clinic',
        areaStyle: 'sleep clinic',
        dressing: 'clinic',
        lampColor: 0xd8f3ff,
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'counter', w: 2, d: 1, look: 'counter_kit', skin: 'pharmacy' },
            maxCount: 2,
            gap: 1,
          },
          {
            kind: 'corner',
            corner: 'nw',
            prop: { type: 'terminal', w: 1, d: 1, look: 'console_kit', skin: 'industrial' },
          },
          {
            kind: 'grid',
            prop: { type: 'bed', w: 2, d: 2 },
            margin: 2,
            aisleX: 2,
            aisleZ: 2,
            maxCount: 4,
          },
        ],
      },
      {
        id: 'retail',
        areaStyle: 'boardwalk_shop',
        dressing: 'retail',
        lampColor: 0xfff0cc,
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'counter', w: 2, d: 1, look: 'counter_kit', skin: 'diner' },
            maxCount: 2,
            gap: 0,
          },
          {
            kind: 'corner',
            corner: 'ne',
            prop: { type: 'terminal', w: 1, d: 1, look: 'vending_kit', skin: 'snacks' },
          },
          {
            kind: 'grid',
            prop: { type: 'shelf', w: 2, d: 1, look: 'shelf_kit', skin: 'pharmacy' },
            margin: 2,
            aisleX: 2,
            aisleZ: 2,
            maxCount: 6,
          },
        ],
      },
      {
        id: 'security',
        areaStyle: 'industrial',
        dressing: 'office',
        lampColor: 0xcbe8ff,
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'terminal', w: 1, d: 1, look: 'console_kit', skin: 'alert' },
            maxCount: 3,
            gap: 1,
          },
          {
            kind: 'wall',
            side: 'west',
            prop: { type: 'shelf', w: 2, d: 1, look: 'shelf_kit', skin: 'warehouse' },
            maxCount: 2,
            gap: 1,
          },
          {
            kind: 'center',
            prop: { type: 'desk', w: 2, d: 1, look: 'desk_kit', skin: 'office' },
            clearance: 2,
          },
        ],
      },
      {
        id: 'storage',
        areaStyle: 'industrial',
        dressing: 'garage',
        lampColor: 0xffe4a8,
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'shelf', w: 2, d: 1, look: 'shelf_kit', skin: 'warehouse' },
            maxCount: 4,
            gap: 1,
          },
          {
            kind: 'wall',
            side: 'south',
            prop: { type: 'shelf', w: 2, d: 1, look: 'shelf_kit', skin: 'warehouse' },
            maxCount: 4,
            gap: 1,
          },
          {
            kind: 'grid',
            prop: { type: 'pallet', w: 2, d: 2 },
            margin: 2,
            aisleX: 2,
            aisleZ: 2,
            maxCount: 4,
          },
        ],
      },
      {
        id: 'arcade',
        areaStyle: 'cineplex',
        dressing: 'arcade',
        lampColor: 0xd5b8ff,
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'terminal', w: 1, d: 1, look: 'console_kit', skin: 'reactor' },
            maxCount: 4,
            gap: 1,
          },
          {
            kind: 'corner',
            corner: 'se',
            prop: { type: 'terminal', w: 1, d: 1, look: 'vending_kit' },
          },
          {
            kind: 'grid',
            prop: { type: 'terminal', w: 1, d: 1, look: 'console_kit', skin: 'reactor' },
            margin: 2,
            aisleX: 2,
            aisleZ: 2,
            maxCount: 6,
          },
        ],
      },
      {
        id: 'lounge',
        areaStyle: 'pavilion',
        dressing: 'office',
        lampColor: 0xffe2ba,
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'bench', w: 2, d: 1 },
            maxCount: 3,
            gap: 1,
          },
          {
            kind: 'wall',
            side: 'south',
            prop: { type: 'bench', w: 2, d: 1 },
            maxCount: 3,
            gap: 1,
          },
          {
            kind: 'corner',
            corner: 'nw',
            prop: { type: 'terminal', w: 1, d: 1, look: 'vending_kit', skin: 'coffee' },
          },
          {
            kind: 'center',
            prop: { type: 'desk', w: 2, d: 1, look: 'table' },
            clearance: 2,
          },
        ],
      },
      {
        id: 'library',
        areaStyle: 'none',
        dressing: 'library',
        lampColor: 0xffe4b5,
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'shelf', w: 2, d: 1, look: 'shelf_kit', skin: 'library' },
            maxCount: 4,
            gap: 1,
          },
          {
            kind: 'grid',
            prop: { type: 'desk', w: 2, d: 1, look: 'desk_kit', skin: 'office' },
            margin: 2,
            aisleX: 2,
            aisleZ: 2,
            maxCount: 6,
          },
        ],
      },
      {
        id: 'transit_hall',
        areaStyle: 'industrial',
        dressing: 'transit',
        lampColor: 0xdceeff,
        rules: [
          {
            kind: 'wall',
            side: 'west',
            prop: { type: 'counter', w: 2, d: 1, look: 'counter_kit', skin: 'industrial' },
            maxCount: 3,
            gap: 1,
          },
          {
            kind: 'corner',
            corner: 'ne',
            prop: { type: 'terminal', w: 1, d: 1, look: 'vending_kit', skin: 'coffee' },
          },
          {
            kind: 'corner',
            corner: 'se',
            prop: { type: 'terminal', w: 1, d: 1, look: 'vending_kit', skin: 'snacks' },
          },
          {
            kind: 'grid',
            prop: { type: 'bench', w: 2, d: 1 },
            margin: 2,
            aisleX: 2,
            aisleZ: 2,
            maxCount: 6,
          },
        ],
      },
      {
        id: 'hospital_ward',
        areaStyle: 'none',
        dressing: 'hospital',
        lampColor: 0xd8f3ff,
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'counter', w: 2, d: 1, look: 'counter_kit', skin: 'pharmacy' },
            maxCount: 2,
            gap: 1,
          },
          {
            kind: 'corner',
            corner: 'nw',
            prop: { type: 'terminal', w: 1, d: 1, look: 'console_kit', skin: 'industrial' },
          },
          {
            kind: 'grid',
            prop: { type: 'bed', w: 2, d: 2 },
            margin: 2,
            aisleX: 2,
            aisleZ: 2,
            maxCount: 4,
          },
        ],
      },
      {
        id: 'cabin_room',
        areaStyle: 'none',
        dressing: 'cabin',
        lampColor: 0xffe0a8,
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'shelf', w: 2, d: 1, look: 'shelf_kit', skin: 'library' },
            maxCount: 3,
            gap: 1,
          },
          {
            kind: 'corner',
            corner: 'ne',
            prop: { type: 'desk', w: 2, d: 1, look: 'desk_kit', skin: 'office' },
          },
          {
            kind: 'wall',
            side: 'south',
            prop: { type: 'bench', w: 2, d: 1 },
            maxCount: 2,
            gap: 1,
          },
        ],
      },
    ] satisfies RoomKit[]
  ).map((k) => [k.id, k]),
);

const WALL_SIDES: readonly ('north' | 'south' | 'east' | 'west')[] = [
  'north',
  'south',
  'east',
  'west',
];
const CORNERS: readonly ('nw' | 'ne' | 'sw' | 'se')[] = ['nw', 'ne', 'sw', 'se'];

/** Furnish a carved room rectangle using a declarative RoomKit. */
export function furnishRoom(
  b: LevelBuilder,
  rect: Rect,
  kitId: string,
  opts: FurnishOpts = {},
): FurnishResult {
  const kit = ROOM_KITS.get(kitId);
  if (!kit) throw new Error(`Unknown RoomKit '${kitId}'`);

  const lv = rect.lv ?? b.storey;
  const saved = b.storey;
  b.level(lv);

  const rw = rect.x1 - rect.x0 + 1;
  const rd = rect.z1 - rect.z0 + 1;
  const blocked = new Uint8Array(rw * rd);
  const idx = (x: number, z: number) => (z - rect.z0) * rw + (x - rect.x0);
  const inRect = (x: number, z: number) =>
    x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1;
  const mark = (x0: number, z0: number, x1: number, z1: number) => {
    for (let z = Math.max(rect.z0, z0); z <= Math.min(rect.z1, z1); z++)
      for (let x = Math.max(rect.x0, x0); x <= Math.min(rect.x1, x1); x++) blocked[idx(x, z)] = 1;
  };

  // Detect perimeter openings (tiles just outside the room that are walkable floor, not wall)
  // and reserve a 2-tile entry vestibule inside the room so furniture never blocks doors.
  const isWallAt = (x: number, z: number): boolean => {
    if (x < 0 || z < 0 || x >= b.W || z >= b.H) return true;
    const f = b.floor[lv * b.W * b.H + z * b.W + x];
    return f === F.NONE || f === F.WATER;
  };
  for (let x = rect.x0; x <= rect.x1; x++) {
    if (!isWallAt(x, rect.z0 - 1)) mark(x - 1, rect.z0, x + 1, rect.z0 + 1);
    if (!isWallAt(x, rect.z1 + 1)) mark(x - 1, rect.z1 - 1, x + 1, rect.z1);
  }
  for (let z = rect.z0; z <= rect.z1; z++) {
    if (!isWallAt(rect.x0 - 1, z)) mark(rect.x0, z - 1, rect.x0 + 1, z + 1);
    if (!isWallAt(rect.x1 + 1, z)) mark(rect.x1 - 1, z - 1, rect.x1, z + 1);
  }

  // Reserve existing props, doors, stairs, and ladders on this storey.
  for (const d of b.doors) {
    if ((d.lv ?? 0) !== lv) continue;
    mark(d.x0 - 1, d.z0 - 1, d.x1 + 1, d.z1 + 1);
  }
  for (const p of b.props) {
    if ((p.lv ?? 0) !== lv) continue;
    mark(p.x - 1, p.z - 1, p.x + p.w, p.z + p.d);
  }
  // Reserve any stair/ramp or ladder cells on this storey (and 1-tile landing buffer).
  for (let z = Math.max(0, rect.z0 - 1); z <= Math.min(b.H - 1, rect.z1 + 1); z++) {
    for (let x = Math.max(0, rect.x0 - 1); x <= Math.min(b.W - 1, rect.x1 + 1); x++) {
      const ni = lv * b.W * b.H + z * b.W + x;
      if (b.ramp[ni] > 0 || b.ladderCell[ni] > 0) mark(x - 1, z - 1, x + 1, z + 1);
    }
  }

  const canPlace = (x: number, z: number, w: number, d: number, pad = 0): boolean => {
    if (!inRect(x, z) || !inRect(x + w - 1, z + d - 1)) return false;
    for (let zz = z - pad; zz < z + d + pad; zz++) {
      for (let xx = x - pad; xx < x + w + pad; xx++) {
        if (!inRect(xx, zz)) continue;
        if (blocked[idx(xx, zz)]) return false;
        if (isWallAt(xx, zz)) return false;
      }
    }
    return true;
  };

  let placed = 0;
  const placeProp = (
    spec: RoomPropSpec,
    x: number,
    z: number,
    w: number,
    d: number,
    rot: number,
  ): boolean => {
    if (!canPlace(x, z, w, d)) return false;
    b.prop(spec.type, x, z, w, d, {
      ...(spec.look ? { look: spec.look } : {}),
      ...(opts.skin || spec.skin ? { skin: opts.skin ?? spec.skin } : {}),
      rot,
    });
    // Reserve footprint + 1-tile walking clearance on all sides to keep Brute lanes open
    mark(x, z, x + w - 1, z + d - 1);
    placed++;
    return true;
  };

  const seed = opts.seed ?? rect.x0 * 31 + rect.z0 * 17 + lv * 7;

  // Apply style & dressing if requested
  if (opts.applyStyle !== false && (kit.areaStyle || kit.dressing)) {
    b.areaStyle(rect.x0, rect.z0, rect.x1, rect.z1, kit.areaStyle ?? kit.id, kit.dressing);
  }

  // Execute kit rules
  for (const rule of kit.rules) {
    if (rule.kind === 'corner') {
      const candidates = rule.corner === 'any' ? CORNERS : [rule.corner];
      for (const c of candidates) {
        const { w, d } = rule.prop;
        const x = c.endsWith('w') ? rect.x0 : rect.x1 - w + 1;
        const z = c.startsWith('n') ? rect.z0 : rect.z1 - d + 1;
        const rot = c.startsWith('n') ? 0 : Math.PI;
        if (placeProp(rule.prop, x, z, w, d, rot)) {
          mark(x - 1, z - 1, x + w, z + d);
          break;
        }
      }
    } else if (rule.kind === 'wall') {
      const sides = rule.side === 'any' ? WALL_SIDES : [rule.side];
      const maxC = rule.maxCount ?? 3;
      const gap = rule.gap ?? 1;
      const margin = rule.margin ?? 1;
      for (const side of sides) {
        let count = 0;
        if (side === 'north' || side === 'south') {
          const w = rule.prop.w;
          const d = rule.prop.d;
          const z = side === 'north' ? rect.z0 : rect.z1 - d + 1;
          const rot = side === 'north' ? 0 : Math.PI;
          for (let x = rect.x0 + margin; x + w - 1 <= rect.x1 - margin && count < maxC;) {
            // Confirm backing wall exists
            let hasWall = true;
            const wz = side === 'north' ? rect.z0 - 1 : rect.z1 + 1;
            for (let xx = x; xx < x + w; xx++) if (!isWallAt(xx, wz)) hasWall = false;
            if (hasWall && placeProp(rule.prop, x, z, w, d, rot)) {
              count++;
              x += w + gap;
            } else {
              x++;
            }
          }
        } else {
          // East or West wall: swap w/d so long edge runs along Z
          const w = rule.prop.d;
          const d = rule.prop.w;
          const x = side === 'west' ? rect.x0 : rect.x1 - w + 1;
          const rot = side === 'west' ? Math.PI / 2 : -Math.PI / 2;
          for (let z = rect.z0 + margin; z + d - 1 <= rect.z1 - margin && count < maxC;) {
            let hasWall = true;
            const wx = side === 'west' ? rect.x0 - 1 : rect.x1 + 1;
            for (let zz = z; zz < z + d; zz++) if (!isWallAt(wx, zz)) hasWall = false;
            if (hasWall && placeProp(rule.prop, x, z, w, d, rot)) {
              count++;
              z += d + gap;
            } else {
              z++;
            }
          }
        }
        if (count > 0 && rule.side === 'any') break;
      }
    } else if (rule.kind === 'center') {
      const { w, d } = rule.prop;
      const cl = rule.clearance ?? 2;
      if (rw >= w + cl * 2 && rd >= d + cl * 2) {
        const cx = Math.floor(rect.x0 + (rw - w) / 2);
        const cz = Math.floor(rect.z0 + (rd - d) / 2);
        if (canPlace(cx, cz, w, d, 1)) {
          placeProp(rule.prop, cx, cz, w, d, 0);
          mark(cx - 1, cz - 1, cx + w, cz + d);
        }
      }
    } else if (rule.kind === 'grid') {
      const margin = rule.margin ?? 2;
      const ax = rule.aisleX ?? 2;
      const az = rule.aisleZ ?? 2;
      const maxC = rule.maxCount ?? 8;
      const { w, d } = rule.prop;
      let count = 0;
      for (let z = rect.z0 + margin; z + d - 1 <= rect.z1 - margin && count < maxC; z += d + az) {
        for (let x = rect.x0 + margin; x + w - 1 <= rect.x1 - margin && count < maxC; x += w + ax) {
          if (canPlace(x, z, w, d, 1)) {
            const rot = hash2(x + seed, z + seed) < 0.5 ? 0 : Math.PI;
            placeProp(rule.prop, x, z, w, d, rot);
            mark(x - 1, z - 1, x + w, z + d);
            count++;
          }
        }
      }
    }
  }

  // Optional ceiling lamps spaced evenly across the room
  let lamps = 0;
  if (opts.lamps !== false) {
    const stepX = Math.max(5, Math.ceil(rw / 2));
    const stepZ = Math.max(5, Math.ceil(rd / 2));
    for (let z = rect.z0 + Math.floor(Math.min(rd - 1, stepZ) / 2); z <= rect.z1; z += stepZ) {
      for (let x = rect.x0 + Math.floor(Math.min(rw - 1, stepX) / 2); x <= rect.x1; x += stepX) {
        if (!isWallAt(x, z)) {
          b.lamp(x + 0.5, z + 0.5);
          lamps++;
        }
      }
    }
  }

  b.level(saved);
  return { placed, lamps };
}
