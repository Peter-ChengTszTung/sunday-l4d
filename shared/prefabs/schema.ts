// Multi-storey Building Prefab & Skin schema (dependency-free, shared between server, client tools, and linters).
import type { Door, PropLook, PropType, RampDir, Rect, SkinOverride, WallKind } from '../level';

export type Rot90 = 0 | 90 | 180 | 270;

export interface BuildingSkin {
  id: string;
  facade: {
    color: number;
    roof?: number;
    roofKind?: 'flat' | 'gable';
    logs?: boolean;
    plain?: boolean;
    blank?: boolean;
  };
  /** Per room-role interior AreaStyle & floor overrides (e.g. { main: { area: 'pizzeria', floor: F.TILES } }). */
  rooms: Record<string, { area?: string; floor?: number; dressing?: string }>;
  /** Default prop skin overrides keyed by prop role. */
  propSkins?: Record<string, SkinOverride>;
  /** Optional exterior sign text & colors. */
  sign?: { text: string; color: number; color2: number };
}

export interface PrefabRoom {
  id: string;
  /** Role key looked up in BuildingSkin.rooms (e.g. 'main', 'backroom', 'office'). */
  role: string;
  /** Relative storey (0 = ground of this building). */
  lv: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Default floor type (F.*) when the skin doesn't override it. */
  floor: number;
}

export interface PrefabStair {
  lv: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  dir: RampDir;
  ladder?: boolean;
  floor?: number;
}

export interface PrefabOpening {
  /** Named socket exposed to caller (e.g. 'front', 'back'). */
  socket: string;
  lv: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Floor type carved when opening is 'open' (defaults to F.INTERIOR). */
  floor?: number;
  /** 'open' = carved doorway; or a Door kind to create a Door and return its id. */
  kind: 'open' | Door['kind'];
  label?: string;
}

export interface PrefabProp {
  /** Optional role key mapped to BuildingSkin.propSkins. */
  role?: string;
  lv: number;
  type: PropType;
  x: number;
  z: number;
  w: number;
  d: number;
  look?: PropLook;
  skin?: SkinOverride;
  color?: number;
  /** Local yaw in radians (automatically rotated by stamp rot90). */
  rot?: number;
  big?: boolean;
}

export interface BuildingPrefab {
  id: string;
  /** Bounding footprint in tiles and storey count. */
  w: number;
  d: number;
  storeys: number;
  wallKind?: WallKind;
  /** Total height in metres (defaults to storeys * STOREY). */
  wallH?: number;
  defaultSkin: string;
  /** Compatible skin IDs (validated by check:prefabs). */
  skins?: string[];
  rooms: PrefabRoom[];
  /** Internal partitions or pillars filled after rooms are carved. */
  fills?: { lv: number; x0: number; z0: number; x1: number; z1: number }[];
  /** Upper-storey air cutouts (mezzanines, balconies, atriums; renders with railings). */
  opens?: { lv: number; x0: number; z0: number; x1: number; z1: number }[];
  stairs?: PrefabStair[];
  openings: PrefabOpening[];
  props?: PrefabProp[];
  lamps?: { lv: number; x: number; z: number }[];
  /** Named local anchors exposed to quest scripts (tile coords relative to building origin). */
  anchors?: Record<string, { lv: number; x: number; z: number }>;
}

export interface StampOpts {
  /** World tile origin (top-left of the rotated footprint). */
  x: number;
  z: number;
  /** Base storey (default 0). */
  lv?: number;
  rot?: Rot90;
  mirrorX?: boolean;
  /** Skin preset id or partial override merged onto the resolved skin. */
  skin?: string | Partial<BuildingSkin>;
  /** Override specific opening sockets ('open', 'walled', or a Door kind). */
  doors?: Record<string, 'open' | 'walled' | Door['kind']>;
}

export interface StampResult {
  rect: Rect;
  /** Created Door IDs keyed by opening socket name. */
  doors: Record<string, number>;
  /** World tile rects for each named room. */
  rooms: Record<string, Rect & { lv: number }>;
  /** World tile coords for each named anchor. */
  anchors: Record<string, { x: number; z: number; lv: number }>;
}
