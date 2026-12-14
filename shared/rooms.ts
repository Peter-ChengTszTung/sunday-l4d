// Declarative Room Furnishing / Interior Kit Builder (dependency-free, shared/ module).
// Populates any carved room Rect or ZoneHandle with wall-aligned, corner, grid, and centerpiece
// colliding props (using PropBlueprint looks & skins) while automatically preserving doorway
// clearance, stair landings, existing props, and Brute-width navigable lanes.
import { MOUNT, STOREY, TILE } from './constants';
import {
  F,
  hash2,
  RAMP_DX,
  RAMP_DZ,
  type AreaStyleName,
  type DressingKitId,
  type LevelBuilder,
  type PropLook,
  type PropType,
  type Rect,
} from './level';

export type WallSide = 'north' | 'south' | 'east' | 'west' | 'any';
export type CornerId = 'nw' | 'ne' | 'sw' | 'se' | 'any';
export type RoomKitId =
  | 'office'
  | 'diner'
  | 'clinic'
  | 'retail'
  | 'security'
  | 'storage'
  | 'arcade'
  | 'lounge'
  | 'library'
  | 'transit_hall'
  | 'hospital_ward'
  | 'cabin_room'
  | 'laundromat'
  | 'pizzeria'
  | 'sleep_shop'
  | 'safe_room_fortified'
  | 'depot_bay'
  | 'boathouse';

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
  id: RoomKitId;
  /** Default interior AreaStyle name applied if `applyStyle` is true. */
  areaStyle?: AreaStyleName;
  /** Default declarative DressingKit ID applied alongside `areaStyle`. */
  dressing?: DressingKitId;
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

export const ROOM_KITS: ReadonlyMap<RoomKitId, RoomKit> = new Map(
  (
    [
      {
        id: 'office',
        areaStyle: 'office',
        dressing: 'office',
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
        areaStyle: 'retail',
        dressing: 'retail',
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
        areaStyle: 'arcade',
        dressing: 'arcade',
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
      {
        id: 'laundromat',
        areaStyle: 'laundry',
        dressing: 'laundry',
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'counter', w: 2, d: 1, look: 'dryers' },
            maxCount: 3,
            gap: 0,
          },
          {
            kind: 'corner',
            corner: 'ne',
            prop: { type: 'terminal', w: 1, d: 1, look: 'vending_kit', skin: 'coffee' },
          },
          {
            kind: 'grid',
            prop: { type: 'desk', w: 2, d: 1, look: 'desk_kit', skin: 'office' },
            margin: 2,
            aisleX: 2,
            aisleZ: 2,
            maxCount: 4,
          },
        ],
      },
      {
        id: 'pizzeria',
        areaStyle: 'pizzeria',
        dressing: 'pizzeria',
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
            prop: { type: 'beacon', w: 1, d: 1, look: 'diner_accent_kit', skin: 'jukebox' },
          },
          {
            kind: 'grid',
            prop: { type: 'desk', w: 2, d: 1, look: 'desk_kit', skin: 'diner_table' },
            margin: 2,
            aisleX: 2,
            aisleZ: 2,
            maxCount: 4,
          },
        ],
      },
      {
        id: 'sleep_shop',
        areaStyle: 'boardwalk_shop',
        dressing: 'sleep_shop',
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'shelf', w: 2, d: 1, look: 'shelf_kit', skin: 'pharmacy' },
            maxCount: 3,
            gap: 1,
          },
          {
            kind: 'corner',
            corner: 'nw',
            prop: { type: 'terminal', w: 1, d: 1, look: 'mannequin' },
          },
          {
            kind: 'grid',
            prop: { type: 'pallet', w: 2, d: 1, look: 'pillows' },
            margin: 2,
            aisleX: 2,
            aisleZ: 2,
            maxCount: 4,
          },
        ],
      },
      {
        id: 'safe_room_fortified',
        areaStyle: 'safe_room',
        dressing: 'safe_room',
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'shelf', w: 2, d: 1, look: 'shelf_kit', skin: 'warehouse' },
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
            kind: 'corner',
            corner: 'se',
            prop: { type: 'desk', w: 2, d: 1, look: 'desk_kit', skin: 'guard_field' },
          },
          {
            kind: 'wall',
            side: 'south',
            prop: { type: 'bench', w: 2, d: 1, look: 'bench_kit', skin: 'transit_slat' },
            maxCount: 2,
            gap: 1,
          },
        ],
      },
      {
        id: 'depot_bay',
        areaStyle: 'depot_bay',
        dressing: 'depot_bay',
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: { type: 'shelf', w: 2, d: 1, look: 'shelf_kit', skin: 'warehouse' },
            maxCount: 3,
            gap: 1,
          },
          {
            kind: 'wall',
            side: 'west',
            prop: { type: 'counter', w: 2, d: 1, look: 'counter_kit', skin: 'industrial' },
            maxCount: 2,
            gap: 1,
          },
          {
            kind: 'corner',
            corner: 'ne',
            prop: { type: 'terminal', w: 1, d: 1, look: 'console_kit', skin: 'industrial' },
          },
        ],
      },
      {
        id: 'boathouse',
        areaStyle: 'boardwalk_shop',
        dressing: 'canal_quay_rich',
        rules: [
          {
            kind: 'wall',
            side: 'north',
            prop: {
              type: 'shelf',
              w: 2,
              d: 1,
              look: 'pantry_rack_kit',
              skin: 'fortified_supplies',
            },
            maxCount: 2,
            gap: 1,
          },
          {
            kind: 'wall',
            side: 'west',
            prop: { type: 'bench', w: 2, d: 1, look: 'bench_kit', skin: 'canal_timber' },
            maxCount: 2,
            gap: 1,
          },
          {
            kind: 'corner',
            corner: 'ne',
            prop: { type: 'beacon', w: 1, d: 1, look: 'waterfront_kit', skin: 'lifering_post' },
          },
          {
            kind: 'corner',
            corner: 'se',
            prop: { type: 'beacon', w: 1, d: 1, look: 'waterfront_kit', skin: 'bollard' },
          },
          {
            kind: 'corner',
            corner: 'sw',
            prop: { type: 'crate', w: 1, d: 1, look: 'clothesline_kit', skin: 'laundry_cart' },
          },
          {
            kind: 'center',
            prop: { type: 'desk', w: 2, d: 1, look: 'safehouse_refuge_kit', skin: 'supply_table' },
            clearance: 2,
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

/** Local-Z-long legacy props (`bench`, `barrier`, `look: 'table'`) need +PI/2 relative to local-X-long blueprints. */
function orientPropRot(spec: RoomPropSpec, baseRot: number): number {
  const isLocalZLong = spec.type === 'bench' || spec.type === 'barrier' || spec.look === 'table';
  if (!isLocalZLong) return baseRot;
  let r = baseRot + Math.PI / 2;
  if (r > Math.PI) r -= Math.PI * 2;
  return r;
}

/** Furnish a carved room rectangle using a declarative RoomKit. */
export function furnishRoom(
  b: LevelBuilder,
  rawRect: Rect,
  kitId: RoomKitId | string,
  opts: FurnishOpts = {},
): FurnishResult {
  const kit = ROOM_KITS.get(kitId as RoomKitId);
  if (!kit) throw new Error(`Unknown RoomKit '${kitId}'`);

  const rect: Rect = {
    x0: Math.min(rawRect.x0, rawRect.x1),
    z0: Math.min(rawRect.z0, rawRect.z1),
    x1: Math.max(rawRect.x0, rawRect.x1),
    z1: Math.max(rawRect.z0, rawRect.z1),
    lv: rawRect.lv,
  };
  const lv = rect.lv ?? b.storey;
  const saved = b.storey;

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

  try {
    b.level(lv);
    const baseOff = lv * b.W * b.H;

    // Track stairwell cutouts rising from lv - 1 so they are never mistaken for solid backing walls.
    const stairHole = new Set<number>();
    if (lv > 0) {
      for (const r of b.ramps) {
        if (r.lv !== lv - 1) continue;
        for (let z = r.z0; z <= r.z1; z++)
          for (let x = r.x0; x <= r.x1; x++) stairHole.add(z * b.W + x);
        // Reserve top landing cells just past the high end of the rising stair + 1-tile buffer
        const dx = RAMP_DX[r.dir] ?? 0;
        const dz = RAMP_DZ[r.dir] ?? 0;
        const lx0 = dx > 0 ? r.x1 + 1 : dx < 0 ? r.x0 - 1 : r.x0;
        const lx1 = dx > 0 ? r.x1 + 1 : dx < 0 ? r.x0 - 1 : r.x1;
        const lz0 = dz > 0 ? r.z1 + 1 : dz < 0 ? r.z0 - 1 : r.z0;
        const lz1 = dz > 0 ? r.z1 + 1 : dz < 0 ? r.z0 - 1 : r.z1;
        mark(lx0 - 1, lz0 - 1, lx1 + 1, lz1 + 1);
      }
      // Reserve ladders rising from lv - 1 into this room
      const belowOff = (lv - 1) * b.W * b.H;
      for (let z = Math.max(0, rect.z0 - 1); z <= Math.min(b.H - 1, rect.z1 + 1); z++) {
        for (let x = Math.max(0, rect.x0 - 1); x <= Math.min(b.W - 1, rect.x1 + 1); x++) {
          if (b.ladderCell[belowOff + z * b.W + x] > 0) mark(x - 1, z - 1, x + 1, z + 1);
        }
      }
    }

    // Walkable floor check (for detecting doorway openings outside the room)
    const isWalkableFloor = (x: number, z: number): boolean => {
      if (x < 0 || z < 0 || x >= b.W || z >= b.H) return false;
      const ni = baseOff + z * b.W + x;
      const f = b.floor[ni];
      return f !== F.NONE && f !== F.WATER && !(lv > 0 && b.air[ni] === 1);
    };

    // Solid backing wall check (never treats open-air balcony edges or stairwell cutouts as walls!)
    const isWallAt = (x: number, z: number): boolean => {
      if (x < 0 || z < 0 || x >= b.W || z >= b.H) return true;
      if (stairHole.has(z * b.W + x)) return false;
      const ni = baseOff + z * b.W + x;
      if (lv > 0 && b.air[ni] === 1) return false;
      const f = b.floor[ni];
      return f === F.NONE || f === F.WATER;
    };

    // Detect perimeter openings (tiles just outside the room that are walkable floor)
    // and reserve a 2-tile entry vestibule inside the room so furniture never blocks doors.
    for (let x = rect.x0; x <= rect.x1; x++) {
      if (isWalkableFloor(x, rect.z0 - 1)) mark(x - 1, rect.z0, x + 1, rect.z0 + 1);
      if (isWalkableFloor(x, rect.z1 + 1)) mark(x - 1, rect.z1 - 1, x + 1, rect.z1);
    }
    for (let z = rect.z0; z <= rect.z1; z++) {
      if (isWalkableFloor(rect.x0 - 1, z)) mark(rect.x0, z - 1, rect.x0 + 1, z + 1);
      if (isWalkableFloor(rect.x1 + 1, z)) mark(rect.x1 - 1, z - 1, rect.x1, z + 1);
    }

    // Reserve existing props, doors, stairs, ladders, pickups, notes, mounts, traps, and spawns on this storey.
    for (const d of b.doors) {
      if ((d.lv ?? 0) !== lv) continue;
      mark(d.x0 - 1, d.z0 - 1, d.x1 + 1, d.z1 + 1);
    }
    for (const p of b.props) {
      if ((p.lv ?? 0) !== lv) continue;
      mark(p.x - 1, p.z - 1, p.x + p.w, p.z + p.d);
    }
    for (let z = Math.max(0, rect.z0 - 1); z <= Math.min(b.H - 1, rect.z1 + 1); z++) {
      for (let x = Math.max(0, rect.x0 - 1); x <= Math.min(b.W - 1, rect.x1 + 1); x++) {
        const ni = baseOff + z * b.W + x;
        if (b.ramp[ni] > 0 || b.ladderCell[ni] > 0) mark(x - 1, z - 1, x + 1, z + 1);
      }
    }
    const markWorldPt = (wx: number, wz: number, wy: number | undefined, r = 0) => {
      if (Math.round((wy ?? 0) / STOREY) !== lv) return;
      const tx = Math.floor(wx / TILE);
      const tz = Math.floor(wz / TILE);
      mark(tx - r, tz - r, tx + r, tz + r);
    };
    for (const pk of b.pickups) markWorldPt(pk.x, pk.z, pk.y, 0);
    for (const n of b.notes) markWorldPt(n.x, n.z, n.y, 0);
    for (const t of b.traps) markWorldPt(t.x, t.z, t.y, 0);
    for (const s of b.spawns) markWorldPt(s.x, s.z, s.y, 1);
    for (const m of b.mounts) {
      if (Math.round((m.y ?? 0) / STOREY) !== lv) continue;
      markWorldPt(m.x, m.z, m.y, 1);
      // Gunner stands MOUNT.seat metres behind pivot (yaw 0 = -Z, so behind is +sin(yaw), +cos(yaw))
      markWorldPt(m.x + Math.sin(m.yaw) * MOUNT.seat, m.z + Math.cos(m.yaw) * MOUNT.seat, m.y, 0);
    }

    const canPlace = (x: number, z: number, w: number, d: number, pad = 0): boolean => {
      if (!inRect(x, z) || !inRect(x + w - 1, z + d - 1)) return false;
      for (let zz = z - pad; zz < z + d + pad; zz++) {
        for (let xx = x - pad; xx < x + w + pad; xx++) {
          if (!inRect(xx, zz)) continue;
          if (blocked[idx(xx, zz)]) return false;
          if (!isWalkableFloor(xx, zz)) return false;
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
      baseRot: number,
    ): boolean => {
      if (!canPlace(x, z, w, d)) return false;
      const isBlueprintLook = Boolean(spec.look && spec.look.endsWith('_kit'));
      const resolvedSkin = spec.skin ?? (isBlueprintLook ? opts.skin : undefined);
      b.prop(spec.type, x, z, w, d, {
        ...(spec.look ? { look: spec.look } : {}),
        ...(resolvedSkin ? { skin: resolvedSkin } : {}),
        rot: orientPropRot(spec, baseRot),
      });
      mark(x, z, x + w - 1, z + d - 1);
      placed++;
      return true;
    };

    const seed = opts.seed ?? rect.x0 * 31 + rect.z0 * 17 + lv * 7;

    // Apply style & dressing if requested
    if (opts.applyStyle !== false && (kit.areaStyle || kit.dressing)) {
      b.areaStyle(rect.x0, rect.z0, rect.x1, rect.z1, kit.areaStyle ?? 'none', kit.dressing);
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
              let hasWall = true;
              const wz = side === 'north' ? rect.z0 - 1 : rect.z1 + 1;
              for (let xx = x; xx < x + w; xx++) if (!isWallAt(xx, wz)) hasWall = false;
              if (hasWall && placeProp(rule.prop, x, z, w, d, rot)) {
                // Reserve a 1-tile room-facing strip so subsequent grid/center rules (pad=1) keep >= 2-tile Brute lanes
                const stripZ = side === 'north' ? z + d : z - 1;
                mark(x, stripZ, x + w - 1, stripZ);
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
                const stripX = side === 'west' ? x + w : x - 1;
                mark(stripX, z, stripX, z + d - 1);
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
          for (
            let x = rect.x0 + margin;
            x + w - 1 <= rect.x1 - margin && count < maxC;
            x += w + ax
          ) {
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
          if (isWalkableFloor(x, z)) {
            b.lamp(x + 0.5, z + 0.5);
            lamps++;
          }
        }
      }
    }

    return { placed, lamps };
  } finally {
    b.level(saved);
  }
}
