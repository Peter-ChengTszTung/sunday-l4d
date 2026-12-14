// Chapter maps and their quests. Grid based, shared by the server (AI,
// collision, quest logic), the client (rendering, movement, hitscan) and the
// map viewer tool. A chapter file describes its layout with `LevelBuilder` and
// exports a `ChapterDef`; `Level` wraps a built chapter with the collision and
// pathing helpers.
//
// Storeys. A chapter has `levels` stacked grids of W x H cells (storey 0 is the
// ground). Storey k's floor is at k * STOREY metres. Every per-cell array holds
// all storeys back to back, so a *node* index is `k * W * H + z * W + x`, and
// storey 0's nodes are the plain `z * W + x` cell indices.
//
// An upper-storey cell is one of:
//   - floor  : carved by the author (walkable unless a prop/water), with a slab under it;
//   - wall   : filled by the author (an upper-storey wall standing on whatever is below), or
//              "auto": the continuation of a taller building column below it (wallH 0);
//   - air    : open sky / a drop, never walkable, see-through (rendered as a railing edge).
// Untouched upper cells become auto walls over buildings taller than the storey and air elsewhere.
//
// Stairs and ladders are ramps: cells on storey k whose floor rises along a direction from
// storey k to k+1 (stairs over several cells, a ladder over one, climbed slowly). The cells above a
// ramp are air (the stairwell hole). Walking off a ramp's high end steps onto storey k+1.
import { TILE, STOREY, STEP_UP, CEIL_H, WEAPONS, type WeaponId, type MountKind } from './constants';
import type { BossId } from './bosses';

/** Floor types. NONE is solid building/rock (or, upstairs, air); WATER is solid but see-through. */
export const F = {
  NONE: 0,
  ASPHALT: 1,
  SIDEWALK: 2,
  GRASS: 3,
  INTERIOR: 4,
  SAFE: 5,
  DIRT: 6,
  CONCRETE: 7,
  TILES: 8,
  WOOD: 9,
  WATER: 10,
} as const;
export const FLOOR_NAMES = [
  'none',
  'asphalt',
  'sidewalk',
  'grass',
  'interior',
  'safe',
  'dirt',
  'concrete',
  'tiles',
  'wood',
  'water',
];
/** Indoor floors get a ceiling (CEIL_H) and interior-coloured walls. */
export const isIndoor = (f: number): boolean =>
  f === F.INTERIOR || f === F.SAFE || f === F.TILES || f === F.WOOD;

/**
 * What an uncarved (solid) cell looks like from outside. Looks only: collision, sight and height are the same for
 * every kind (the server never reads it). SCRAP: stacked car shells (chapter 5's scrapyard), drawn by the renderer.
 */
export const WALL = { BUILDING: 0, ROCK: 1, HEDGE: 2, FENCE: 3, SCRAP: 4 } as const;
export type WallKind = (typeof WALL)[keyof typeof WALL];

/**
 * 45° bevel cut on a solid wall cell. Each non-zero kind names the corner that is cut away (walkable),
 * so the solid triangle occupies the opposite half of the tile.
 * In tile-local coordinates u = x - tx * TILE, v = z - tz * TILE (W = -x, E = +x, N = -z, S = +z):
 * - NW (1): NW corner (0, 0) is cut/walkable; solid triangle is SE half (u + v >= TILE), outward normal (-1, -1)/√2.
 * - NE (2): NE corner (TILE, 0) is cut/walkable; solid triangle is SW half (u <= v), outward normal (+1, -1)/√2.
 * - SW (3): SW corner (0, TILE) is cut/walkable; solid triangle is NE half (v <= u), outward normal (-1, +1)/√2.
 * - SE (4): SE corner (TILE, TILE) is cut/walkable; solid triangle is NW half (u + v <= TILE), outward normal (+1, +1)/√2.
 */
export const BEVEL = { NONE: 0, NW: 1, NE: 2, SW: 3, SE: 4 } as const;
export type BevelKind = (typeof BEVEL)[keyof typeof BEVEL];

const INV_SQRT2 = Math.SQRT1_2;
/** Outward unit normal (pointing from solid triangle into cut/walkable half) per BevelKind. */
const BEVEL_NX = [0, -INV_SQRT2, INV_SQRT2, -INV_SQRT2, INV_SQRT2];
const BEVEL_NZ = [0, -INV_SQRT2, -INV_SQRT2, INV_SQRT2, INV_SQRT2];

/** Signed distance (metres) from a bevel's 45° diagonal face into its walkable side for tile-local (u, v). */
function bevelSignedDist(kind: BevelKind, u: number, v: number): number {
  switch (kind) {
    case BEVEL.NW:
      return (TILE - (u + v)) * INV_SQRT2;
    case BEVEL.NE:
      return (u - v) * INV_SQRT2;
    case BEVEL.SW:
      return (v - u) * INV_SQRT2;
    case BEVEL.SE:
      return (u + v - TILE) * INV_SQRT2;
    default:
      return -Infinity;
  }
}

/** Signed area of a 2D polygon in `(x, z)` coords (> 0 means outward edge normal is `(+dz, -dx)`). */
export function polySignedArea(pts: readonly [number, number][]): number {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % n];
    a += x0 * z1 - x1 * z0;
  }
  return a * 0.5;
}

/** Deduplicate near-identical consecutive points and orient polygon so `polySignedArea > 0`. */
export function normalizePoly(pts: readonly [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (const [x, z] of pts) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(x - prev[0], z - prev[1]) > 1e-4) out.push([x, z]);
  }
  if (out.length > 1) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 1e-4) out.pop();
  }
  if (out.length >= 3 && polySignedArea(out) < 0) out.reverse();
  return out;
}

/** Standard even-odd point-in-polygon test (works for both convex and concave simple polygons). */
export function pointInPoly(px: number, pz: number, pts: readonly [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0],
      zi = pts[i][1];
    const xj = pts[j][0],
      zj = pts[j][1];
    if (zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Push a circle `(px, pz, r)` out of a simple 2D polygon `pts` (oriented with `polySignedArea > 0`).
 * Returns the pushed `[nx, nz]` when overlapping, or `null` when clear.
 */
export function polyCirclePush(
  px: number,
  pz: number,
  r: number,
  pts: readonly [number, number][],
): [number, number] | null {
  const n = pts.length;
  if (n < 3) return null;
  let minD2 = Infinity;
  let bestCx = px;
  let bestCz = pz;
  let bestNx = 0;
  let bestNz = -1;
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % n];
    const ex = bx - ax,
      ez = bz - az;
    const len2 = ex * ex + ez * ez;
    if (len2 < 1e-10) continue;
    const t = Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / len2));
    const cx = ax + ex * t,
      cz = az + ez * t;
    const dx = px - cx,
      dz = pz - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < minD2) {
      minD2 = d2;
      bestCx = cx;
      bestCz = cz;
      const len = Math.sqrt(len2);
      bestNx = ez / len;
      bestNz = -ex / len;
    }
  }
  const inside = pointInPoly(px, pz, pts);
  if (!inside && minD2 >= r * r) return null;
  const dist = Math.sqrt(minD2);
  if (inside) {
    if (dist > 1e-5) {
      const inv = 1 / dist;
      const push = dist + r + 1e-4;
      return [px + (bestCx - px) * inv * push, pz + (bestCz - pz) * inv * push];
    }
    return [px + bestNx * (r + 1e-4), pz + bestNz * (r + 1e-4)];
  }
  if (dist > 1e-5) {
    const pen = r - dist + 1e-4;
    return [px + ((px - bestCx) / dist) * pen, pz + ((pz - bestCz) / dist) * pen];
  }
  return [px + bestNx * (r + 1e-4), pz + bestNz * (r + 1e-4)];
}

/**
 * Exact 3D ray intersection against an extruded vertical prism `[y0, y1]` over simple 2D polygon `ptsM` (metres).
 * Returns earliest hit distance `t` in `[0, maxDist)`, or `maxDist` when missed.
 */
export function rayPoly3D(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  ptsM: readonly [number, number][],
  y0: number,
  y1: number,
): number {
  let best = maxDist;
  if (oy >= y0 && oy <= y1 && pointInPoly(ox, oz, ptsM)) return 0;

  // Horizontal cap hits (roof y1 and underside y0)
  if (Math.abs(dy) > 1e-6) {
    for (const capY of [y1, y0]) {
      const t = (capY - oy) / dy;
      if (t >= 0 && t < best && pointInPoly(ox + dx * t, oz + dz * t, ptsM)) best = t;
    }
  }

  // Vertical side wall edges
  for (let i = 0, n = ptsM.length; i < n; i++) {
    const [ax, az] = ptsM[i];
    const [bx, bz] = ptsM[(i + 1) % n];
    const ex = bx - ax,
      ez = bz - az;
    const denom = dx * ez - dz * ex;
    if (Math.abs(denom) < 1e-8) continue;
    const qx = ax - ox,
      qz = az - oz;
    const t = (qx * ez - qz * ex) / denom;
    if (t < 0 || t >= best) continue;
    const s = (qx * dz - qz * dx) / denom;
    if (s < -1e-6 || s > 1 + 1e-6) continue;
    const hy = oy + dy * t;
    if (hy >= y0 && hy <= y1) best = t;
  }
  return best;
}

/** Ramp directions (the way the floor rises): +x, -x, +z, -z. 0 = flat. */
export const RAMP = { NONE: 0, PX: 1, NX: 2, PZ: 3, NZ: 4 } as const;
export type RampDir = '+x' | '-x' | '+z' | '-z';
/** Mounted gun facings: the four axes and the four diagonals. */
export type MountDir = RampDir | '+x+z' | '+x-z' | '-x+z' | '-x-z';
/** Tile step a mount facing points along (its barrel); the gunner stands one step back. */
const MOUNT_FWD: Record<MountDir, [number, number]> = {
  '+x': [1, 0],
  '-x': [-1, 0],
  '+z': [0, 1],
  '-z': [0, -1],
  '+x+z': [1, 1],
  '+x-z': [1, -1],
  '-x+z': [-1, 1],
  '-x-z': [-1, -1],
};
const RAMP_OF: Record<RampDir, number> = {
  '+x': RAMP.PX,
  '-x': RAMP.NX,
  '+z': RAMP.PZ,
  '-z': RAMP.NZ,
};
/** Unit step per ramp code (index = RAMP value). */
export const RAMP_DX = [0, 1, -1, 0, 0],
  RAMP_DZ = [0, 0, 0, 1, -1];

export type PropType =
  | 'car'
  | 'van'
  | 'bus'
  | 'truck'
  | 'container'
  | 'barrier'
  | 'dumpster'
  | 'crate'
  | 'pallet'
  | 'barrel'
  | 'tree'
  | 'pine'
  | 'bush'
  | 'rock'
  | 'fountain'
  | 'bench'
  | 'shelf'
  | 'desk'
  | 'bed'
  | 'counter'
  | 'pillar'
  | 'gen'
  | 'radio'
  | 'lever'
  | 'terminal'
  | 'valve'
  | 'battery'
  | 'beacon'
  /** Storage tank: upright cylinder on a square footprint, a tanker car on a long one. */
  | 'tank'
  /** Container-sized set dressing (they block exactly as a 'container' does): a Snoozle billboard on two posts
   *  (`rot`: the yaw its face looks along, 0 = +z), a ridge tent, a pitched-roof cabin, a coal hopper wagon, a moored barge. */
  | 'billboard'
  | 'tent'
  | 'cabin'
  | 'hopper'
  | 'barge';
/** Objective machines: rendered as a prop with a use point on top. */
export type ObjLook = 'gen' | 'radio' | 'lever' | 'terminal' | 'valve' | 'battery' | 'beacon';
/** Collectible quest items. */
export type ItemLook =
  | 'fuel'
  | 'fuse'
  | 'keycard'
  | 'medicine'
  | 'part'
  | 'tape'
  /** A diesel drum: the heavy item of a `carry` step (docs/ch5-contract.md). */
  | 'drum'
  /** A key on a fob (a crane key, a cab key). */
  | 'key'
  /** A plastic jug (coolant, water). */
  | 'jug';
/**
 * What a prop is drawn as when it stands in for something its type has no look for (Prop.look). Looks only: the
 * server reads the type (collision, PROP_TOP height, sight), so a look never changes gameplay. Each look is meant
 * for one type, which sets its size and height: `pump` on 'gen' or 'terminal'; `fogmachine` on 'gen'; `filler` on 'valve' (a locomotive's
 * fuel filler and crank); `ignition` on 'terminal' (a vehicle's key switch on a post); `sandbags` on 'barrier';
 * `swing`, `hoop` on 'beacon' (playground kit); `dryers`, `leverframe` on 'counter' or 'shelf'; `hvac` on 'gen';
 * `busseats` on 'bench'.
 */
export type PropLook =
  | 'pump'
  | 'fogmachine'
  | 'filler'
  | 'ignition'
  | 'sandbags'
  | 'swing'
  | 'hoop'
  /** A row of front-loading washers and dryers (a laundromat), on 'counter' or 'shelf'. */
  | 'dryers'
  /** A signal box's lever frame: a row of tall levers in a cast-iron frame, on 'counter' or 'shelf'. */
  | 'leverframe'
  /** Rooftop air-conditioning plant (a fan box), on 'gen'. */
  | 'hvac'
  /** A row of bus seats facing along the prop's length, on 'bench'. */
  | 'busseats'
  /** A heritage tram (two-tone body, clerestory roof, trolley pole), on 'bus'. */
  | 'tram'
  /** An evacuation siren (a pole with two horns and a lamp), on 'beacon'. */
  | 'siren'
  /** Library stacks (a shelf carcass full of books), on 'shelf'. */
  | 'books'
  /** A jersey barrier topped with pickets and wire (a Guard roadblock), on 'barrier'. */
  | 'wire'
  /** A crashed news helicopter hung in the skylight (cabin up in the glazing, tail slanting down) over a debris heap, on 'container' (chapter 2). */
  | 'chopper'
  /** A Dreamwell sleep pod: a low white capsule on a lilac pad, nothing solid above 0.85 m, on 'bed' (chapter 2). */
  | 'pod'
  /** An ambulance (light bar, stripe, blue cross); on a dark body a police van, on 'van' (chapter 2). */
  | 'ambulance'
  /** A steel range with a big orange stockpot, on 'gen' (chapter 2). */
  | 'souppot'
  /** A sill with a framed window over it (an observation window, an escalator balustrade), on 'barrier' (chapter 2). */
  | 'glass'
  /** A café table with stools and no monitor, on 'desk' (chapter 2). */
  | 'table'
  /** A coffee machine cabinet with a lit cup, on 'terminal' (chapter 2). */
  | 'coffee'
  /** A stiff, faceless shop dummy in pyjamas on a plinth, on 'terminal' (chapter 2). */
  | 'mannequin'
  /** A diesel locomotive (hood, headlamp, cowcatcher, stack, crank), on 'bus' (chapters 3, 4). */
  | 'loco'
  /** A boxcar: the container on an underframe with bogies, a sliding door and a roof walk, on 'container' (chapter 3). */
  | 'boxcar'
  /** A brass ship's bell in a timber frame with a rope, on 'beacon' (chapter 3). */
  | 'shipbell'
  /** A dock crane leg: pillars with this look near each other join into a portal with a machinery house and a boom, on 'pillar' (chapter 3). */
  | 'crane'
  /** Classical fluted stone column with moulded plinth and capital (no hazard stripe), on 'pillar'. */
  | 'stone_column'
  /** Ornate lacquered crimson architectural post with stone pedestal and brass collars (no hazard stripe), on 'pillar'. */
  | 'crimson_post'
  /** Industrial structural steel H-beam column with bolted baseplate and gusset cap (no hazard stripe), on 'pillar'. */
  | 'steel_beam'
  /** Masonry brick pier / chimney stack with limestone coping cap (no hazard stripe), on 'pillar'. */
  | 'brick_pier'
  /** A pallet of pillow bales with a band, on 'pallet' (chapter 3). */
  | 'pillows'
  /** A leaking valve with a fog plume, on 'valve' (chapter 3). */
  | 'leak'
  /** A pedestal with a big red button under a guard, on 'lever' (chapter 3). */
  | 'redbutton'
  /** A forklift with a mast and a raised load, on 'truck' (chapter 3). */
  | 'forklift'
  /** A red and white lattice transmitter mast with bell horns and a blinking lamp, on 'pillar' (chapter 4). */
  | 'mast'
  /** A sleepwalker curled up asleep on a pillow, slippers beside them, on 'bed' (chapter 4). */
  | 'sleeper'
  /** The Snoozle billboard with WAKE UP sprayed over it, on 'billboard' (chapter 4). */
  | 'wakeup'
  /** A stack of logs (one long trunk when 1 wide), on 'tank' (chapter 4). */
  | 'logs'
  /** A long white limousine with black glass and a rear door open, on 'car' (chapter 4). */
  | 'limo'
  /** A flattened jungle gym: bent posts and crumpled rails, on 'pillar' (chapter 4). */
  | 'climber'
  /** The Morning Bell's console: a gold lever and battery clamps, on 'terminal' (chapter 4). */
  | 'bell'
  /** A stack of slatted bed frames, on 'bed' (chapter 5). */
  | 'bedframes'
  /** A sagging sofa, on 'bench' (chapter 5). */
  | 'sofa'
  /** A tow truck (boom, winch, amber light bar), on 'truck' (chapter 5). */
  | 'towtruck'
  /** The Forty Winks motel's sleepy-moon sign, on 'billboard' (chapter 5). */
  | 'moonsign'
  /** A coin-operated seaside telescope, on 'beacon' (chapter 5). */
  | 'telescope'
  /** A bare, oversized mattress on the ground, on 'bed' (chapter 5). */
  | 'mattress'
  /** A striped beach hut on stilts, on 'cabin' (chapter 5). */
  | 'beachhut'
  /** Chapter 6 (docs/ch6-contract.md, Look): Snoozle parade float on 'bus'. */
  | 'float'
  /** Beach lifeguard cabin on 'cabin'. */
  | 'lifeguard'
  /** Snoozeland carousel on 'tank'. */
  | 'carousel'
  /** Mirror house opaque maze panel on 'shelf'. */
  | 'mirror'
  /** Dream Wheel Ferris A-frame on 'pillar' (`big: true`). */
  | 'ferris'
  /** Strength-tester bell tower on 'beacon'. */
  | 'highstriker'
  /** Lavender Tanker 13 rail car on 'tank'. */
  | 'tanker13'
  /** Cloud Monorail freight loco on 'bus'. */
  | 'monorail'
  /** Giant smiling Snoozle mascot statue on a tiered plinth, on 'pillar'. */
  | 'snoozle'
  /** Marine-teal centrifugal bilge pump on 'gen' (ch6a). */
  | 'bilgepump'
  /** Round creosote timber piling stilt on 'pillar' (ch6a Lifeguard Tower). */
  | 'stilt'
  /** Coral/kelp/shark-ray aquarium reef cluster on 'rock' (ch6a Shark Tunnel tanks). */
  | 'tankreef'
  /** Precast concrete monorail guideway T-beam & piers on 'barrier'/'pillar' (ch6b). */
  | 'guideway'
  /** Composable blueprint kits (client/src/blueprints/props.ts & urban.ts), skinnable via Prop.skin. */
  | 'van_kit'
  | 'vending_kit'
  | 'desk_kit'
  | 'car_kit'
  | 'counter_kit'
  | 'shelf_kit'
  | 'console_kit'
  | 'traffic_sign_kit'
  | 'bench_kit'
  | 'market_stall_kit'
  | 'lantern_post_kit'
  | 'lantern_arch_kit'
  | 'guard_post_kit'
  | 'field_cot_kit'
  | 'floodlight_tower_kit'
  | 'tram_shelter_kit'
  | 'catenary_pole_kit'
  | 'signal_gantry_kit'
  | 'neon_marquee_kit'
  | 'rooftop_billboard_kit'
  | 'rooftop_skyline_kit'
  | 'waterfront_kit'
  | 'ticket_booth_kit'
  | 'rubble_slab_kit'
  | 'harbor_rail_kit'
  | 'diner_accent_kit'
  /** Ch1 revamp hero blueprint kits & looks. */
  | 'pizza_oven_kit'
  | 'delivery_scooter_kit'
  | 'laundry_machine_kit'
  | 'street_furniture_kit'
  | 'pigeon_loft_kit'
  | 'ferry_vessel_kit'
  | 'transit_vehicle_kit'
  | 'depot_gantry_kit'
  | 'snoozle_display_kit'
  | 'festival_stage_kit'
  | 'pantry_rack_kit'
  | 'garage_collapse_kit'
  | 'raided_fridge_kit'
  | 'dead_shuttle'
  /** Iteration 5 deep-overhaul PropBlueprints & full-height curtain glazing. */
  | 'pizzeria_dining_kit'
  | 'convenience_mart_kit'
  | 'clothesline_kit'
  | 'scenic_overlook_kit'
  | 'garage_shoring_kit'
  | 'noodle_bar_kit'
  | 'festival_stage_full_kit'
  | 'library_furniture_kit'
  | 'safehouse_refuge_kit'
  | 'harbor_gazebo_kit'
  | 'taffy_arcade_kit'
  | 'sleep_showroom_kit'
  | 'diner_booth_kit'
  | 'snacker_raid_kit'
  | 'rail_rolling_stock_kit'
  | 'signal_interlocking_kit'
  | 'depot_workshop_kit'
  | 'curtain_glass';
/** What a lore note is drawn as (Note.look; absent = a sheet of paper on a box). */
export type NoteLook = 'flyer' | 'whiteboard' | 'card' | 'book' | 'spike' | 'clipboard' | 'mask';
/** Weapon pickups use the weapon id (every weapon except the starting pistol and the mounted guns can be found): guns, close-in weapons and throwables. */
export type GunKind = Exclude<WeaponId, 'pistol' | MountKind>;
/** Small medical items (shared/constants.ts MEDS, all but the medkit). */
export type SmallMed = 'plaster' | 'vitamins' | 'cocoa' | 'espresso';
export type LootKind = GunKind | 'ammo' | 'medkit' | 'armor' | SmallMed;
export type PickupKind = LootKind | 'obj' | 'item';

/** A point on the map in metres. `y` is the floor height it stands on (absent = 0, the ground). */
export interface Vec2 {
  x: number;
  z: number;
  y?: number;
}
/** A position with an explicit floor height (metres). */
export interface Pos3 {
  x: number;
  y: number;
  z: number;
}
/** Inclusive tile rectangle; `lv` is its storey (absent = 0). */
export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  lv?: number;
}
/** Named skin preset (e.g. 'ambulance') or inline slot overrides ({ body: 0x6a2a86, signText: 'SNOOZLE' }). */
export type SkinOverride = string | Record<string, number | string>;
/** `lv`: storey (absent = 0). */
export interface Prop {
  type: PropType;
  x: number;
  z: number;
  w: number;
  d: number;
  color?: number;
  rot?: number;
  lv?: number;
  /** Client look when the prop stands in for something else (PropLook); the server ignores it. */
  look?: PropLook;
  /** Client skin preset or slot overrides for blueprint looks; the server ignores it. */
  skin?: SkinOverride;
  /** Meant to be bigger than its PROP_SIZE (a giant's bed): drawn stretched to the footprint, no size warning. */
  big?: boolean;
}
export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  z: number;
  /** Floor height it lies on (metres). */ y: number;
  /** Never thinned by the server's per-attempt loot roll (the supply cache at a holdout). */ keep?: boolean;
  /** obj/item: model to show. */ look?: ObjLook | ItemLook;
  /** obj: the use prompt ("Start the generator"). item: its name ("fuel can"). */ label?: string;
  /** item: collect-step group key. */ group?: string;
}
export interface Door extends Rect {
  id: number /** `bridge`: a drawbridge leaf standing up across an upstairs deck; it folds down flat when opened. `boom`: a striped checkpoint barrier. `lift`: steel elevator doors. `side`: a plain closed side door of a burst room (BurstRoom); no step opens it, it only bursts. `boss`: no door at all, the bulk of a boss lying across the way (the Snorer); it opens when that boss dies (Step.bossOpens) and the client draws nothing for it. */;
  kind: 'shutter' | 'barricade' | 'fence' | 'bridge' | 'boom' | 'lift' | 'side' | 'boss';
  label?: string;
  lv: number;
  /** A 'barricade' door that stands for a vehicle across the way (DoorLook); absent: the usual barricade. Looks only: the server ignores it. */
  look?: DoorLook;
}
/** What a 'barricade' door is drawn as when it stands for a vehicle (Door.look; client only). */
export type DoorLook = 'tanker' | 'container' | 'flatbed' | 'float';
/** When a live burst room goes (docs/traps-and-bursts.html, "Burst rooms"): `fuse` 0.6–1.4 s after a survivor comes within 4 m of its door, `behind` once the whole team has walked past it, `either`: the server rolls one per run. */
export type BurstTrigger = 'fuse' | 'behind' | 'either';
export type BurstSpecial = 'charger' | 'leaper' | 'piggyback';
/**
 * A burst-room candidate (docs/traps-and-bursts.html, "Burst rooms", LevelBuilder.burstRoom): a closed pocket room `room` (tile rect, storey `lv`)
 * behind side door `door` (a Door of kind 'side'), opening toward `face`. The server picks which candidates are live each run
 * and never tells the client until one bursts, so nothing here may differ between a live room and a dud.
 * `size`: zombies for a team of four (the server scales it); `special`: a special that waits inside (counts as 4 of `size`);
 * `supplies`: pickup ids inside the room (always `keep`).
 */
export interface BurstRoom {
  id: number;
  door: number;
  lv: number;
  room: Rect;
  face: RampDir;
  trigger: BurstTrigger;
  size: number;
  special?: BurstSpecial;
  supplies: number[];
}
/** A look-alike side door that never opens: drawn exactly like a closed burst-room door on the `face` side of wall tiles (x0..x1, z0..z1) on storey `lv`. Client only. */
export interface FakeDoor extends Rect {
  lv: number;
  face: RampDir;
}
export interface Note {
  id: number;
  x: number;
  z: number;
  y: number;
  title: string;
  text: string;
  /** What it is drawn as (absent = a sheet of paper). */
  look?: NoteLook;
}
/**
 * A mounted support gun (shared/constants.ts MOUNT): its pivot at (x, z) on the floor at height y
 * (metres), facing `yaw` (0 = -Z, PI/2 = -X, the camera's convention). The gunner stands MOUNT.seat m
 * behind the pivot. Its tile stays walkable; a low sandbag ring is drawn around it.
 */
/**
 * Booby traps (docs/traps-and-bursts.html). `car`: a Snoozle alarm car, also an ordinary 'car' prop on the
 * same tiles; shooting it, a blast, fire or a charging Charger sets it off. `light`: a Snoozle nightlight
 * on a wall whose cone of light sets it off when a survivor walks in; one hit breaks it silently.
 */
export type TrapKind = 'car' | 'light';
/**
 * How a 'light' trap looks and sounds (docs/ch5-contract.md); its rules never change (TRAP.light). Absent: the Snoozle
 * nightlight (night chapters). `alarm`: a shop's security alarm (daylight chapters): a box with a blinking red lamp and a
 * red sensor line sweeping its cone; it beeps twice, then rings.
 */
export type TrapSkin = 'alarm';
/**
 * A trap. (x, z): its centre in metres (a nightlight: the point on the wall it hangs from); y: the floor
 * height under it. Car: the tile rect (tx, tz, w, d) it covers. Light: (fx, fz) the unit direction its cone shines.
 */
export interface Trap {
  id: number;
  kind: TrapKind;
  x: number;
  z: number;
  y: number;
  tx: number;
  tz: number;
  w: number;
  d: number;
  fx: number;
  fz: number;
  /** 'light' only. */ skin?: TrapSkin;
}
/** What an escorted vehicle is made of, front to back (shared/quests.ts VEHICLES has each kind's size). */
export type VehicleKind = 'bus' | 'truck';
/**
 * An escorted vehicle (docs/ch5-contract.md, LevelBuilder.vehicle): `cars` drive nose to tail along `track`, a polyline in
 * metres on the floor at height `y` (one storey, flat). It starts parked with its lead car's middle on the first point and
 * only ever moves forward, while an `escort` step runs, as far as that step's `to`. `at[k]`: metres along the track at
 * point k. `speed`: m/s when rolling. It is never part of the walk grid (see shared/quests.ts carBox for how things are
 * kept out of it).
 */
export interface Vehicle {
  id: number;
  cars: VehicleKind[];
  track: Vec2[];
  at: number[];
  y: number;
  speed: number;
}
/**
 * An Under-Bed's hide spot (docs/ch5-contract.md, LevelBuilder.hide): under the prop on tile (tx, tz), peeping out toward
 * the unit direction (fx, fz). (x, z): where its slippers show and where it stands once out, just outside that side of
 * the prop on the open tile there; y: the floor height. Which spots hold one each attempt is the server's pick.
 */
export interface Hide {
  id: number;
  x: number;
  z: number;
  y: number;
  tx: number;
  tz: number;
  fx: number;
  fz: number;
}
export interface Mount {
  id: number;
  kind: MountKind;
  x: number;
  z: number;
  y: number;
  yaw: number;
}
export interface Label {
  text: string;
  x: number;
  z: number;
  size: number;
  color: string;
  rot: number;
  /** Floor height (m). */ y: number;
}
export interface Arrow {
  x: number;
  z: number;
  rot: number;
  /** Floor height (m). */ y: number;
}
/**
 * Scenery with no collision, drawn by the client only (client/src/world.ts drawDeco, ground.ts for 'rail'): it never
 * blocks movement, sight or shots, so it may only stand where that reads right (overhead, against a wall, flat on the floor).
 * All in metres: (x, z) its centre (or one end, with (x1, z1) the other), `y` the height of its base, `w` x `d` its footprint,
 * `h` its height, `rot` a yaw (0 faces +z, PI/2 faces +x), `text` lettering (English; translated when painted).
 */
export type DecoKind =
  | 'rail'
  | 'sign'
  | 'lightbox'
  | 'flatdeck'
  | 'portico'
  | 'clocktower'
  | 'lanterns'
  | 'awning'
  | 'marquee'
  | 'poster'
  | 'facade'
  | 'helipad'
  | 'atrium'
  | 'truss'
  /** A free-standing roof (a fuel-station or toll-plaza canopy): footprint (x, z) to (x1, z1), `y` its underside, `color`. */
  | 'canopy'
  /**
   * A way sign (docs/wayfinding-and-story-props.md "Way signs"): an arrow pointing the critical path, at eye height. `look` says what it is:
   * 'spray' paint on a wall, 'neon' a glowing tube arrow on a wall, 'plate' a steel plate on a wall or fence, 'board' a
   * free-standing sandwich board on the floor, and the other free-standing looks of waySignStands ('road', 'post', 'hang').
   * `rot` is the way its face looks (toward the reader), `to` the world yaw its arrow points (0 = +z, PI/2 = +x),
   * `text` an optional word or two over the arrow (English; translated when drawn). Built with LevelBuilder.waysign.
   */
  | 'waysign'
  /**
   * Sleepwalkers' trail (the campaign's slipper motif): a few dropped slippers, a pillow or a dressing gown flat on the
   * floor around (x, z), lying the way the sleepers walked (`rot`, 0 = +z). Built with LevelBuilder.trail.
   */
  | 'trail'
  /** Big Lou asleep and harmless (the Snorer's model at rest, without his mattress; client/src/chibi.ts snorerAsleepGeo): (x, z) his middle, `y` the top of what he lies on, `rot` the way his face and belly turn; his head lies to the left of that. */
  | 'sleeper'
  /** A wall-hung junction box with its door open and one fuse missing: (x, z) on the wall, `rot` the way its face looks. */
  | 'junctionbox'
  /** A ballroom chandelier hung from the ceiling over (x, z): two brass rings of bulbs, `y` its underside, `w` its width in tiles. */
  | 'chandelier'
  /** A few small birds, static: `text` says which, 'duck' (on the ground or water's edge) or 'pigeon' (on a ridge, `y` its height). */
  | 'critters'
  /** Non-colliding striped Snoozeland jumping hurdle rail across a plaza lane (ch6b Parade Plaza): `(x, z)` centre with `w` & `rot`, or end-to-end `(x, z)` → `(x1, z1)`. */
  | 'hurdle'
  /** Arched masonry viaduct / tunnel portal framing an opening (w wide, h tall, d deep, rot faces +z; optional text plaque, style 'brick' | 'unlit'). */
  | 'arch'
  /** Pale maritime Dispatch Tower across the river (w wide, h tall, glowing cab, DISPATCH collar, blinking red beacon). */
  | 'dispatch_tower'
  /** Overhead catenary / trolley / alley utility wire between (x, z) and (x1, z1) at height y/h. */
  | 'wire';
export interface Deco {
  kind: DecoKind;
  x: number;
  z: number;
  y: number;
  x1?: number;
  z1?: number;
  w?: number;
  d?: number;
  h?: number;
  rot?: number;
  color?: number;
  color2?: number;
  text?: string;
  /** 'waysign': the world yaw its arrow points. */
  to?: number;
  /** 'waysign': its look (WaySignLook). */
  look?: WaySignLook;
  /** Optional style modifier ('canopy': 'flat' | 'truss' | 'depot'; 'arch': 'stone' | 'brick' | 'unlit'). */
  style?: string;
}
export type WaySignLook = 'spray' | 'neon' | 'board' | 'plate' | 'road' | 'post' | 'hang';
/**
 * Way-sign looks that stand in the middle of an open tile instead of hanging on a wall: 'board' (a sandwich board),
 * 'road' (a road-sign plate on two posts, clear of car roofs), 'post' (a ranger's timber fingerpost) and 'hang' (a
 * two-sided blade hung from the ceiling of an interior). The others are on a wall: 'spray', 'neon' and 'plate' (a
 * stencilled steel plate wired to a fence, wall or container). docs/wayfinding-and-story-props.md "Way signs".
 */
export const waySignStands = (look: WaySignLook | undefined): boolean =>
  look === 'board' || look === 'road' || look === 'post' || look === 'hang';
/** Visual geometry style for a stair flight or ramp (`storeys.ts`). Absent = default concrete steps. */
export type RampStyle = 'stairs' | 'garage_ramp' | 'steel_stairs' | 'fire_escape' | 'stone_stairs';
/** Edge barrier style on elevated decks / walkable roofs / bridges (`storeys.ts`). Absent = default pipe handrail. */
export type RailStyle = 'standard' | 'parapet' | 'iron' | 'none';
/** Per-rect edge barrier override on storey `lv` (client-only; read by `storeys.ts`). */
export interface RailOverride extends Rect {
  lv: number;
  style: RailStyle;
}
/** A stair flight or ladder, for rendering: tile rect on storey `lv`, rising along `dir` to storey lv+1. */
export interface Ramp extends Rect {
  lv: number;
  dir: number;
  ladder: boolean;
  /** Optional rendering style ('stairs' | 'garage_ramp' | 'steel_stairs' | 'fire_escape' | 'stone_stairs'). */
  style?: RampStyle;
}
export type RadioLine = [speaker: string, line: string];

export type StepKind =
  | 'reach'
  | 'gather'
  | 'use'
  | 'collect'
  | 'holdout'
  /**
   * Chapter 5's quest kinds (docs/ch5-contract.md; rules in server/quests.ts, numbers in shared/quests.ts):
   * - escort: Step.vehicle rolls along its track to Step.to while a survivor walks with it and nothing stands in its way.
   * - carry: every item of Step.group is carried, one survivor each, into Step.area.
   * - split: the two switches of Step.pair are thrown within a few seconds of each other.
   */
  | 'escort'
  | 'carry'
  | 'split'
  /**
   * Chapter 6's quest kinds (docs/ch6-contract.md; rules in server/quests.ts, numbers in shared/quests.ts):
   * - quiet: reach Step.area while keeping the shared team noise meter under 100% (or trip it and fight through).
   * - ride: start the Ferris wheel at Step.target (`use` + hold) and ride gondolas (PSTATUS.RIDE) over the fog.
   */
  | 'quiet'
  | 'ride';
export type HoldStageKind = 'wave' | 'breather' | 'specials' | 'brute' | 'final';
/**
 * One stage of a staged holdout (server/room.ts, DIRECTOR.holdout). Stages run in order; their
 * `secs` must add up to the step's `hold` (HOLDOUT_SCALE scales both). Per kind:
 * - wave: queues a horde (the first stage's horde is the step's `horde` flag), walker trickle.
 * - breather: no new spawns (queued horde members still arrive).
 * - specials: a coordinated special push (they lurk, then strike together), light trickle.
 * - brute: a Brute (unless one is already up), light trickle.
 * - final: big horde from two sides, a special push plus refills, heavy trickle.
 */
export interface HoldStage {
  kind: HoldStageKind;
  /** Duration in seconds (unscaled). */ secs: number;
  /** Horde size as a fraction of a full horde (12 + 4 per survivor); overrides the kind's default. */ horde?: number;
  /** Also bring the horde from a second side (default: only `final`). */ flank?: boolean;
  /** Specials in the push at the stage start; overrides the kind's team-scaled default. */ specials?: number;
  /** Feed line shown to everyone when the stage begins (the game's existing 'msg' event). */ msg?: string;
  /**
   * A Big Hold On with lanes (Step.lanes): the lanes this stage's horde and trickle come down. Default:
   * every lane but 'C' (the flank).
   */
  lanes?: string[];
  /** ...and the lanes its special push and Brute come down. Default: 'C' when the step has one, else `lanes`. */
  push?: string[];
}
/**
 * A pause in a holdout's timer (Step.gates): when the hold has run `at` seconds the timer stops until
 * the condition is met, while the stage script and its horde carry on. `items`: that many of the
 * step's items (Step.group) collected; `area` + `secs`: a standing survivor has stayed in the area
 * that long (the clock resets if it is left empty).
 */
export interface HoldGate {
  at: number;
  items?: number;
  area?: Rect;
  secs?: number;
  /**
   * In place of `items` and `secs`: that many of the step's items (Step.group) carried into `area` in all, as in a
   * `carry` step (the toll plaza's fuel drums). The items can be fetched from the moment the hold starts.
   */
  carry?: number;
  /** Feed line when the timer stops (repeated while nobody deals with it). */ msg?: string;
  /** HUD text in place of the timer while it is stopped (default 'TIMER STOPPED!'). */ hud?: string;
}
export interface Step {
  kind: StepKind;
  /** HUD text. Collect steps get " 2/4" appended. */ objective: string;
  /** Lines played when the step begins. */ radio: RadioLine[];
  /** reach/gather: the trigger area (its `lv` is the storey). carry: where the items are delivered. */ area?: Rect;
  /** use: pickup id of the objective machine. */ target?: number;
  /** collect/carry: item group key, and how many there are. */ group?: string;
  count?: number;
  /** escort: index into ChapterDef.vehicles, and the leg: from `from` to `to` metres along its track (`from` is where the last leg ended). */
  vehicle?: number;
  from?: number;
  to?: number;
  /**
   * When this step completes, vehicle `park.vehicle` is simply standing with its lead car `park.to` metres along its
   * track (further on than it was): nobody escorts it there and it is not seen driving (StepOpts.park; vehicleAt).
   */
  park?: { vehicle: number; to: number };
  /** split: pickup ids of the two switches (both 'obj'). */ pair?: [number, number];
  /** holdout: duration; use: optional holdout after the machine is used. */ hold?: number;
  /** Optional authored stages for the holdout (else the server generates a default curve from `hold`). */ holdScript?: HoldStage[];
  /** Door ids opened when the step completes. */ opens: number[];
  /** Door ids closed when the step completes (seal a safe room behind the team). */ closes: number[];
  /** Completing this step saves a checkpoint (the team restarts here after a wipe). */ checkpoint: boolean;
  /** Spawn a horde / a Brute when the step begins (a `use` step with `hold`: its horde comes when the machine is used). */ horde: boolean;
  brute: boolean;
  /**
   * A Big Hold On: the holdout runs with far bigger hordes and a heavier trickle (server/tuning.ts
   * BIG_HOLD), and the map puts a mounted gun (`LevelBuilder.mount`) at the stand to answer it.
   */
  big?: boolean;
  /**
   * Holdouts: the lanes the holdout's zombies come down, by name ('A', 'B', 'C'...), each a set of
   * tile rects (their `lv` the storey) behind its entrance. Every horde, trickle, special and Brute is
   * placed in the lanes its stage names (HoldStage.lanes / push), out of sight and well away from the
   * guns, and the escape that follows a Big Hold On trickles from all of them. Absent: anywhere round
   * the team, as usual.
   */
  lanes?: Record<string, Rect[]>;
  /** Holdouts: pauses in the timer (HoldGate), in order of `at`. */
  gates?: HoldGate[];
  /** Where the HUD waypoint points (metres; `y` = floor height). */ at: Vec2;
  /**
   * Client set piece for a `use` step with a hold (client/src/setpieces.ts): `lift` counts the nearest
   * lift door's floor indicator down through the hold, then faults it; `tram` lights the nearest tram
   * (a 'bus' prop) and rings its bell through the hold. Purely cosmetic: the server ignores it.
   */
  cue?: StepCue;
  /**
   * A signature boss (docs/boss-contract.md) comes when this step begins, once per attempt (a checkpoint restart into
   * an earlier step brings it again). Separate from `brute`. `bossAt`: where it appears (metres, `y` = floor height;
   * the server takes the nearest open tile); absent: hidden, a walk ahead of the team, like the Brute.
   */
  boss?: BossId;
  bossAt?: Vec2;
  /**
   * The boss's arena, for bosses that need more than a spot (the Snorer; BossHost.arena): `bossYaw` the way it faces
   * (the yaw convention of Mount.yaw: 0 = -z; it is spawned facing that way), `bossSpots` other places it may use (the
   * lanes the Snorer rolls between; metres, `y` = floor height).
   */
  bossYaw?: number;
  bossSpots?: Vec2[];
  /** Door ids (kind 'boss' or gated exit) that open when this step's boss dies, whatever the step itself is waiting for. */
  bossOpens?: number[];
  /** Ferris wheel orbit geometry in metres for a `ride` step (shared/quests.ts ridePose). */
  ride?: RideDef;
  /** Radio lines fired once at the apex of a `ride` revolution. */
  rideCue?: RadioLine[];
}
export interface RideDef {
  cx: number;
  hubY: number;
  cz: number;
  r: number;
  yaw: number;
}
export type StepCue = 'lift' | 'tram' | 'float' | 'carousel' | 'ferris' | 'monorail';

export interface Theme {
  /** Sky gradient horizon → mid → top. */ sky: [number, number, number];
  fog: number;
  fogNear: number;
  fogFar: number;
  buildings: number[];
  /** Optional floor colour overrides keyed by F value. */ floors?: Partial<Record<number, number>>;
  /**
   * Time of day (client/src/atmo.ts; absent = 'night', every chapter before 5). 'day': sun instead of moonlight, lamps
   * off, torches pointless. 'dusk' is reserved for chapter 7.
   */
  time?: 'night' | 'day' | 'dusk';
}

export interface ChapterDef {
  id: string;
  title: string;
  subtitle: string;
  intro: string;
  W: number;
  H: number;
  /** Number of storeys (1 = flat map). Every per-cell array below has levels * W * H entries (node order). */
  levels: number;
  floor: Uint8Array;
  solid: Uint8Array;
  opaque: Uint8Array;
  propCell: Uint8Array;
  /**
   * Absolute top of the wall (metres) on wall nodes. Storey 0: the building height (clamped to the
   * floor above when a roof/upper storey is carved on top). Upper storeys: an authored wall's top, or
   * 0 on an auto wall (part of the column below; draw nothing).
   */
  wallH: Float32Array;
  wallKind: Uint8Array;
  /** 1 on upper-storey air nodes (open, not walkable, see-through). Always 0 on storey 0. */ air: Uint8Array;
  /** Ramp direction per node (RAMP), 0 = flat; `ladder` 1 where the ramp is a ladder. */ ramp: Uint8Array;
  ladder: Uint8Array;
  /** Floor height at a ramp node's low and high edge, relative to its storey's floor. */ rampLo: Float32Array;
  rampHi: Float32Array;
  /** Stair flights and ladders (for rendering). */ ramps: Ramp[];
  /** Door id per node, -1 where there is none. */ doorCell: Int8Array;
  props: Prop[];
  pickups: Pickup[];
  lamps: Vec2[];
  arrows: Arrow[];
  mounts: Mount[];
  /** Client-only scenery without collision (Deco). */ decos: Deco[];
  /** Booby traps (alarm cars, nightlights); index = Trap.id. */ traps: Trap[];
  /** Escorted vehicles (index = Vehicle.id) and Under-Bed hide spots (index = Hide.id); docs/ch5-contract.md. */ vehicles: Vehicle[];
  hides: Hide[];
  /** Burst-room candidates (index = BurstRoom.id) and the look-alike side doors around them. */ bursts: BurstRoom[];
  fakeDoors: FakeDoor[];
  labels: Label[];
  doors: Door[];
  notes: Note[];
  steps: Step[];
  spawns: Vec2[];
  startCell: { x: number; z: number; lv: number };
  /** Per step index: where the team respawns if it wipes after that checkpoint. */ checkpointSpawns: Record<
    number,
    Vec2[]
  >;
  /** Wanderer density multipliers over tile rects (later rects win; 0 = no dormant walkers). See `LevelBuilder.density`. */
  density: DensityRect[];
  /** Explicit interior area styling overrides (client-only; evaluated before legacy label regexes in areas.ts). */
  areaOverrides?: AreaOverride[];
  /** Explicit exterior facade/roof overrides (client-only; evaluated before legacy label regexes in areas.ts). */
  facadeOverrides?: FacadeOverride[];
  /** Explicit road & parking floor markings (client-only; painted by ground.ts with zero extra draw calls). */
  roadMarkings?: RoadMarking[];
  /** Optional 45° bevel mask per node (BEVEL values; same node indexing lv * W * H + z * W + x). Absent when unused. */
  bevel?: Uint8Array;
  /** Optional spline road centrelines for smooth curved Canvas2D ground rendering (client-only). */
  roadSplines?: RoadSpline[];
  /** Optional Dual-Grid macro-road layers (5 rounded tile shapes, 0 width adapters, client-only Canvas2D). */
  dualRoads?: DualRoadLayer[];
  /** Optional declarative ground surface theme zones (client-only Canvas2D; wet cobble, tram rails, canal quay, market flagstones). */
  surfaceZones?: SurfaceZone[];
  /** Optional extruded 2D polygon solid buildings (Tier 2 round-corner towers & Tier 3 street-hugging parcels). */
  polyBuildings?: PolyBuilding[];
  /** Optional per-rect upper-storey edge barrier style overrides (client-only; solid parapets, iron rails, or rail-free viaduct rims). */
  railOverrides?: RailOverride[];
  theme: Theme;
}
export type PolyRoofKind =
  | 'flat'
  | 'turret'
  | 'stepped'
  | 'mansard'
  | 'art_deco'
  | 'gable'
  | 'civic_dome'
  | 'pitched_hip'
  | 'sawtooth';
export interface PolyBuilding {
  /** Simple 2D polygon footprint in tile coordinates `[tx, tz]` (oriented automatically on build). */
  points: readonly [number, number][];
  /** Base storey index (default 0; starts at `lv * STOREY`). */
  lv?: number;
  /** Wall height in metres above base storey floor. */
  height: number;
  /** Exterior wall base color (hex RGB). */
  color: number;
  /** Roof style: 'flat' (default), 'turret', 'stepped', 'mansard', 'art_deco', or 'gable'. */
  roofKind?: PolyRoofKind;
  /** Optional accent color for turret, mansard, art_deco, gable, or stepped penthouse roof. */
  roofColor?: number;
  /** Conical corner turret parameters in tile coordinates (used when `roofKind === 'turret'`). */
  turret?: { cx: number; cz: number; r: number; rise?: number };
  /** Multiple conical corner turrets (used when a building has more than one rounded corner). */
  turrets?: readonly { cx: number; cz: number; r: number; rise?: number }[];
  /** Upper setback height in metres (used when `roofKind === 'stepped' | 'art_deco'`, default 2.2). */
  stepHeight?: number;
  /** Upper setback inset in tile units (used when `roofKind === 'stepped' | 'art_deco'`, default 0.7). */
  stepInset?: number;
  /** Optional striped awnings projected along specified polygon edge indices (after winding normalization). */
  awnings?: readonly { edge: number; color?: number; depth?: number; door?: boolean }[];
  /** Full-perimeter glowing recessed ground-floor shopfronts with transoms, mullions, and wrapped striped awnings. */
  shopfront?: boolean | { color?: number; awningColor?: number; depth?: number };
  /** Optional wrought-iron balcony ledges / exterior fire-escape landings on upper storeys. */
  balconies?: boolean;
  /** Optional classical stone pilasters framing corners and bays (City Hall / Library / civic wings). */
  pilasters?: boolean;
  /** Optional illuminated rooftop neon crown / steel-truss sign frame (lettered plate when `text` set). */
  rooftopSign?: {
    text?: string;
    color?: number;
    accent?: number;
    height?: number;
    face?: 'n' | 's' | 'e' | 'w' | number;
    /** Explicit cardinal faces to mount rooftop signage on (e.g. `['n', 's', 'e']`). */
    faces?: readonly ('n' | 's' | 'e' | 'w')[];
    /**
     * Multi-sightline signage: mounts opposite roof faces (`N+S` or `E+W`) on elongated roofs,
     * or all 4 cardinal crown faces (`N, S, E, W`) on square/tower footprints so landmarks read
     * cleanly from every approach.
     */
    doubleSided?: boolean;
  };
  /** Automatically carve overlapped uncarved `WALL.BUILDING` tiles cleanly so no boxy grid walls poke through. */
  autoCarve?: boolean;
  /** Window lighting probability multiplier at night (default 0.22; 0 = dark dead-end building, 0.45 = bright landmark). */
  lit?: number;
  /** Plain industrial / warehouse facade (pilasters, corrugated panels, varied clerestory & shutter bays). */
  plain?: boolean;
  /** Optional raised parapet rim around flat/stepped roof edges. */
  parapet?: boolean;
  /** Optional deterministic low-poly rooftop mechanical silhouettes (HVAC, exhaust vents, skylights). */
  roofClutter?: boolean;
  /** Optional debug/semantic tag (e.g. 'tier2_round_corner', 'tier3_poly_parcel'). */
  tag?: string;
}
export type SurfaceTheme = 'wet_cobble' | 'tram_avenue' | 'canal_quay' | 'market_flagstone';
export interface SurfaceZone extends Rect {
  lv: number;
  theme: SurfaceTheme;
  /** Optional travel axis for directional themes like 'tram_avenue' ('x' runs E-W, 'z' runs N-S). */
  axis?: 'x' | 'z';
  /** Optional base color override (hex RGB). */
  color?: number;
  /** Circular footprint inscribed in the rect (e.g. Marshmallow Circle cobble roundabout). */
  round?: boolean;
}
export interface DualCrosswalk {
  /** World-tile midpoint `[x, z]` where the zebra crosses the Dual-Grid carriageway. */
  x: number;
  z: number;
  /** Angle in radians (0 = zebra spans X across a N-S road; PI/2 = spans Z across an E-W road). */
  angle: number;
  /** Total width across the carriageway in tiles (default 4.0 = 8 m). */
  width?: number;
  /** Depth of the zebra bars along travel direction in tiles (default 1.5 = 3 m). */
  depth?: number;
}
export interface DualRoadLayer {
  id: string;
  lv: number;
  /** Macro cell size in micro-tiles (e.g. 6 = 12 m). */
  cellSize: number;
  /** Origin of macro grid in micro-tiles. */
  ox: number;
  oz: number;
  cols: number;
  rows: number;
  /** Row-major occupancy (0 = non-road, 1 = road asphalt). */
  cells: readonly number[];
  /** Sidewalk band width around the Dual-Grid road contour in micro-tiles (e.g. 1.5). */
  sidewalkMargin: number;
  /** Optional surface theme applied across this Dual-Grid carriageway (e.g. 'wet_cobble', 'tram_avenue'). */
  surfaceTheme?: SurfaceTheme;
  /** Optional explicit curved/angled crosswalk zebras over the Dual-Grid asphalt. */
  crosswalks?: readonly DualCrosswalk[];
  /** Auto-paint crosswalk zebras at 1-cell street entrances into 2-cell avenues & hubs. */
  autoCrosswalks?: boolean;
}
export interface RoadSpline {
  id: string;
  lv: number;
  /** Densely sampled centreline points in tile coordinates ([tx, tz], ~0.5-tile spacing). */
  samples: readonly [number, number][];
  asphaltHalfW: number;
  sidewalkHalfW: number;
  median: 'none' | 'double-yellow' | 'barrier';
  preset: 'alley' | 'street' | 'avenue' | 'highway';
}
export type RoadMarking =
  | {
      kind: 'crosswalk';
      lv: number;
      x0: number;
      z0: number;
      x1: number;
      z1: number;
      axis: 'x' | 'z';
    }
  | { kind: 'stopbar'; lv: number; x0: number; z0: number; x1: number; z1: number; side: RampDir }
  | { kind: 'lane_arrow'; lv: number; x: number; z: number; dir: RampDir }
  | { kind: 'median'; lv: number; x0: number; z0: number; x1: number; z1: number; axis: 'x' | 'z' }
  | {
      kind: 'parking_bay';
      lv: number;
      x0: number;
      z0: number;
      x1: number;
      z1: number;
      open: RampDir;
    };
export type AreaStyleName =
  | 'none'
  | 'pizzeria'
  | 'laundry'
  | 'diner'
  | 'garage'
  | 'underpass'
  | 'plant'
  | 'lab'
  | 'fish market'
  | 'industrial'
  | 'sleep clinic'
  | 'cineplex'
  | 'aquarium'
  | 'mirrorhouse'
  | 'pavilion'
  | 'boardwalk_shop'
  | 'arcade'
  | 'haunted'
  | 'wardrobe'
  | 'office'
  | 'retail'
  | 'food_court'
  | 'ferry_terminal'
  | 'library_hall'
  | 'depot_bay'
  | 'safe_room';

export type DressingKitId =
  | 'office'
  | 'diner'
  | 'clinic'
  | 'retail'
  | 'garage'
  | 'alley'
  | 'park'
  | 'arcade'
  | 'library'
  | 'laundry'
  | 'transit'
  | 'hospital'
  | 'industrial'
  | 'cabin'
  | 'boardwalk'
  | 'night_market'
  | 'waterfront'
  | 'civic_festival'
  | 'cozy_diner'
  | 'grand_library'
  | 'rail_yard'
  | 'pizzeria'
  | 'downtown_street'
  | 'rooftop'
  | 'ferry_concourse'
  | 'depot_bay'
  | 'safe_room'
  | 'sleep_shop'
  | 'tunnel_damp'
  | 'noodle_bar'
  | 'taffy_arcade'
  | 'burst_workshop'
  | 'bakery_lane'
  | 'canal_quay_rich';

export interface AreaOverride extends Rect {
  lv: number;
  style: AreaStyleName;
  dressing?: DressingKitId;
  /** Suppress indoor ceilings & ceiling pendant lights (e.g. outdoor F.WOOD boardwalks, piers, canal bridges). */
  openSky?: boolean;
}
export interface FacadeOverride extends Rect {
  lv: number;
  /** Optional number of storeys this facade spans (defaults to all storeys >= lv). */
  storeys?: number;
  color: number;
  roof?: number;
  roofKind?: 'flat' | 'gable';
  /** Explicit gable ridge axis ('x' = ridge runs E-W, 'z' = ridge runs N-S) to avoid sideways barn roofs on wide rows. */
  ridgeAxis?: 'x' | 'z';
  /** Raised coping parapet rim around flat roofs. */
  parapet?: boolean;
  /** Deterministic rooftop mechanical silhouettes (HVAC, vents, skylights) on non-walkable flat roofs. */
  roofClutter?: boolean;
  logs?: boolean;
  plain?: boolean;
  blank?: boolean;
  /** Explicit industrial / warehouse styling (pilasters, corrugated panels, clerestory & loading bays, stepped parapets). */
  industrial?: boolean;
  /** Classical stone pilasters along exterior bays (for neoclassical civic buildings & libraries). */
  pilasters?: boolean;
}
export interface DensityRect extends Rect {
  mult: number;
}

/**
 * What a burst room holds (docs/traps-and-bursts.html, "Burst rooms"): every room an ammo pile and a med; a fuse room (12 zombies) adds Gummy Vitamins;
 * a behind room (16, or `either`) adds Gummy Vitamins and a throwable (Hot Sauce and Rattle Bomb in turn by room id). A room with
 * a special inside has a medkit in place of the plaster.
 */
export function burstSupplies(trigger: BurstTrigger, special: boolean, id: number): LootKind[] {
  const out: LootKind[] = ['ammo', special ? 'medkit' : 'plaster', 'vitamins'];
  if (trigger !== 'fuse') out.push(id % 2 ? 'rattle' : 'firebomb');
  return out;
}

export function hash2(x: number, z: number): number {
  let h = (x * 374761393 + z * 668265263) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const PROP_OPAQUE: Partial<Record<PropType, boolean>> = {
  barrier: false,
  bench: false,
  bush: false,
  pallet: false,
  valve: false,
  lever: false,
};
/**
 * How high an opaque prop stops shots and sight (metres above its floor): its drawn height in
 * client/src/world.ts drawProp, so you can shoot over a bed or a counter but not through a bus.
 * Keep the two in step. Trees and pines block to the top of their foliage, a crate to the top of the
 * smaller crate stacked on it; tanks are worked out in propTop. Thin details stay see-through (a desk's
 * monitor, a fountain's centre column, a beacon's pole). The barrel sits a hair above EYE (1.2), so
 * eye-to-eye sight over it isn't a knife edge between client and server.
 */
export const PROP_TOP: Partial<Record<PropType, number>> = {
  car: 1.62,
  van: 1.75,
  bus: 2.8,
  truck: 3.1,
  container: 2.62,
  billboard: 2.62,
  tent: 2.62,
  cabin: 2.62,
  hopper: 2.62,
  barge: 2.62,
  dumpster: 1.96,
  crate: 3.2,
  barrel: 1.25,
  tree: 4.9,
  pine: 4.85,
  rock: 1.55,
  fountain: 0.6,
  shelf: 2.25,
  desk: 0.8,
  bed: 0.85,
  counter: 1.14,
  pillar: CEIL_H,
  gen: 1.4,
  radio: 1.5,
  terminal: 1.93,
  battery: 1.1,
  beacon: 0.6,
};

/**
 * How big one of each prop may be, in tiles (2 m): `len` along the footprint's long side, `wid` along its short
 * side, `min` the shortest it may be. The footprint is what blocks; this says what the drawn model can fill
 * (client/src/world.ts drawProp), so a model is never stretched out of shape or left small inside a block of
 * unseen collision. Keep it in step with drawProp.
 *
 * - `fill: 'run'`: a continuous run (a wall of shelving, a line of barriers): any length.
 * - `fill: 'repeat'`: a bigger footprint is drawn as a row or a grid of whole ones (propUnits), so any size is fine.
 * - neither: one object. A footprint outside the limits is a `check:maps` warning (shared/validate.ts), unless the
 *   prop has a `look` (the look draws it, to its own size) or is marked `big` (it is meant to be oversized).
 */
export interface PropSize {
  len: number;
  wid: number;
  min?: number;
  fill?: 'run' | 'repeat';
}
export const PROP_SIZE: Record<PropType, PropSize> = {
  // Vehicles. A car or van body stops at 3.8 m; a bus or truck is 2.5 m wide at most.
  car: { len: 2, wid: 1, min: 2 },
  van: { len: 3, wid: 1, min: 2 },
  bus: { len: 12, wid: 2, min: 3 },
  truck: { len: 8, wid: 2, min: 2 },
  // Container-sized blocks.
  container: { len: 6, wid: 2 },
  billboard: { len: 6, wid: 1 },
  tent: { len: 3, wid: 2 },
  cabin: { len: 4, wid: 3 },
  hopper: { len: 8, wid: 2 },
  barge: { len: 12, wid: 3 },
  tank: { len: 8, wid: 6 },
  // Runs.
  barrier: { len: 1, wid: 1, fill: 'run' },
  shelf: { len: 1, wid: 1, fill: 'run' },
  counter: { len: 1, wid: 1, fill: 'run' },
  // Drawn one per unit.
  bench: { len: 2, wid: 1, fill: 'repeat' },
  pallet: { len: 2, wid: 2, fill: 'repeat' },
  crate: { len: 1, wid: 1, fill: 'repeat' },
  dumpster: { len: 1, wid: 1, fill: 'repeat' },
  barrel: { len: 1, wid: 1, fill: 'repeat' },
  bush: { len: 1, wid: 1, fill: 'repeat' },
  // Single objects.
  tree: { len: 1, wid: 1 },
  pine: { len: 1, wid: 1 },
  rock: { len: 3, wid: 3 },
  fountain: { len: 2, wid: 2 },
  desk: { len: 2, wid: 1 },
  bed: { len: 2, wid: 2 },
  pillar: { len: 3, wid: 2 },
  gen: { len: 1, wid: 1 },
  radio: { len: 1, wid: 1 },
  lever: { len: 1, wid: 1 },
  terminal: { len: 1, wid: 1 },
  valve: { len: 1, wid: 1 },
  battery: { len: 1, wid: 1 },
  beacon: { len: 1, wid: 1 },
};
/** What is wrong with a prop's footprint by PROP_SIZE, in words, or '' when it is fine. */
export function propSizeFault(p: Prop): string {
  const s = PROP_SIZE[p.type];
  if (s.fill === 'repeat' || p.look || p.big) return '';
  const long = Math.max(p.w, p.d),
    short = Math.min(p.w, p.d);
  if (s.min && long < s.min) return `at least ${s.min} tiles long`;
  if (short > s.wid) return `at most ${s.wid} wide`;
  if (s.fill !== 'run' && long > s.len) return `at most ${s.len} long`;
  return '';
}
/**
 * The whole ones a `fill: 'repeat'` prop is drawn as: its footprint cut into equal parts no bigger than its
 * PROP_SIZE, in tiles (fractions allowed), each with the turn that keeps it facing as the prop does. A prop
 * that fits, has a look, is `big` or is not a repeat type comes back as itself.
 */
export function propUnits(p: Prop): Prop[] {
  const s = PROP_SIZE[p.type];
  if (s.fill !== 'repeat' || p.look || p.big) return [p];
  const alongX = p.w > p.d,
    n = Math.ceil(Math.max(p.w, p.d) / s.len),
    m = Math.ceil(Math.min(p.w, p.d) / s.wid);
  if (n * m <= 1) return [p];
  const along = Math.max(p.w, p.d) / n,
    across = Math.min(p.w, p.d) / m,
    ry = p.rot ?? (alongX ? Math.PI / 2 : 0),
    rot = across > along ? ry + Math.PI / 2 : ry,
    out: Prop[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++)
      out.push({
        ...p,
        x: p.x + (alongX ? i * along : j * across),
        z: p.z + (alongX ? j * across : i * along),
        w: alongX ? along : across,
        d: alongX ? across : along,
        rot,
      });
  return out;
}

export const DEFAULT_THEME: Theme = {
  sky: [0xfc9ea3, 0x8f61bd, 0x2b2661],
  fog: 0x7a4f8e,
  fogNear: 24,
  fogFar: 105,
  buildings: [0x8e6fa8, 0x5f8fa8, 0xc77b6b, 0x6f7fb8, 0xb58a5f, 0x7f6f9a, 0x5fa39a, 0xa86f8e],
};

/** Step options as written in chapter files. `at` defaults to the area/target centre; its third value is the storey. */
export interface StepOpts {
  objective: string;
  radio?: RadioLine[];
  area?: Rect;
  target?: number;
  group?: string;
  hold?: number;
  holdScript?: HoldStage[];
  opens?: number[];
  closes?: number[];
  checkpoint?: boolean;
  horde?: boolean;
  brute?: boolean;
  at?: [number, number] | [number, number, number];
  cue?: StepCue;
  big?: boolean;
  lanes?: Record<string, Rect[]>;
  gates?: HoldGate[];
  /** Step.boss; `bossAt` in tile coordinates like `at` (third value: the storey). */
  boss?: BossId;
  bossAt?: [number, number] | [number, number, number];
  /** Step.bossYaw as the direction the boss faces; Step.bossSpots in tile coordinates like `bossAt`; Step.bossOpens. */
  bossFace?: MountDir;
  bossSpots?: ([number, number] | [number, number, number])[];
  bossOpens?: number[];
  /**
   * `[vehicle, to]`: when this step completes, `vehicle` (from `vehicle()`) is moved to track point `to` (an index into
   * its track, past where it already is) without an escort: it is just there (a snap on every client), and after a
   * checkpoint restart or in a room begun past this step. Any step kind; on an `escort` step it applies after its leg.
   * A later `escort` leg of that vehicle starts from there. Step.park.
   */
  park?: [vehicle: number, to: number];
  /** Ferris wheel geometry for `ride()` in tile coords (default hub at `target` / `at`, radius 8.5 m, hubY + 10.5 m). */
  ride?: {
    at: [number, number] | [number, number, number];
    r?: number;
    hubY?: number;
    face?: MountDir;
  };
  rideCue?: RadioLine[];
}

/**
 * Metres along its track that vehicle `vehicle`'s lead car stands with steps [0, done) complete: the furthest end of
 * its completed escort legs (Step.to) and parks (Step.park), or 0. Server (Quests.reset), builder, validator and checks.
 */
export function vehicleAt(steps: Step[], vehicle: number, done: number): number {
  let m = 0;
  for (let i = 0; i < done && i < steps.length; i++) {
    const s = steps[i];
    if (s.kind === 'escort' && s.vehicle === vehicle) m = Math.max(m, s.to ?? 0);
    if (s.park?.vehicle === vehicle) m = Math.max(m, s.park.to);
  }
  return m;
}

/**
 * Authoring kit. All coordinates are tile coordinates; rectangles are
 * inclusive (`carve(2, 3, 5, 3, …)` opens 4 tiles). Calls author the current
 * storey, set with `level(k)` (default 0, the ground).
 */
export class LevelBuilder {
  readonly floor: Uint8Array;
  readonly solid: Uint8Array;
  readonly opaque: Uint8Array;
  readonly propCell: Uint8Array;
  readonly wallH: Float32Array;
  readonly wallKind: Uint8Array;
  readonly doorCell: Int8Array;
  readonly air: Uint8Array;
  readonly ramp: Uint8Array;
  readonly ladderCell: Uint8Array;
  readonly rampLo: Float32Array;
  readonly rampHi: Float32Array;
  /** Upper-storey nodes the author touched (carve/fill/door/stairs); the rest become auto wall or air. */
  private readonly touched: Uint8Array;
  readonly ramps: Ramp[] = [];
  readonly props: Prop[] = [];
  readonly pickups: Pickup[] = [];
  readonly lamps: Vec2[] = [];
  readonly arrows: Arrow[] = [];
  readonly labels: Label[] = [];
  readonly mounts: Mount[] = [];
  readonly traps: Trap[] = [];
  readonly vehicles: Vehicle[] = [];
  readonly hides: Hide[] = [];
  readonly bursts: BurstRoom[] = [];
  readonly fakeDoors: FakeDoor[] = [];
  readonly decos: Deco[] = [];
  readonly doors: Door[] = [];
  readonly notes: Note[] = [];
  readonly steps: Step[] = [];
  readonly checkpointSpawns: Record<number, Vec2[]> = {};
  readonly densityRects: DensityRect[] = [];
  readonly areaOverrides: AreaOverride[] = [];
  readonly facadeOverrides: FacadeOverride[] = [];
  readonly roadMarkings: RoadMarking[] = [];
  readonly roadSplines: RoadSpline[] = [];
  readonly dualRoads: DualRoadLayer[] = [];
  readonly surfaceZones: SurfaceZone[] = [];
  readonly polyBuildings: PolyBuilding[] = [];
  readonly railOverrides: RailOverride[] = [];
  /** Lazily allocated 45° bevel mask per node (only allocated if `bevel()` is called with a non-NONE kind). */
  private _bevel?: Uint8Array;
  spawns: Vec2[] = [];
  startCell = { x: 0, z: 0, lv: 0 };
  theme: Theme = DEFAULT_THEME;
  /** Storey being authored. */
  private lv = 0;
  private readonly WH: number;

  constructor(
    readonly W: number,
    readonly H: number,
    readonly levels = 1,
  ) {
    if (!(levels >= 1 && levels <= 4)) throw new Error('levels must be 1..4');
    const WH = W * H,
      n = WH * levels;
    this.WH = WH;
    this.floor = new Uint8Array(n);
    this.solid = new Uint8Array(n).fill(1);
    this.opaque = new Uint8Array(n).fill(1);
    this.propCell = new Uint8Array(n);
    this.wallKind = new Uint8Array(n);
    this.doorCell = new Int8Array(n).fill(-1);
    this.wallH = new Float32Array(n);
    this.air = new Uint8Array(n);
    this.touched = new Uint8Array(n);
    this.ramp = new Uint8Array(n);
    this.ladderCell = new Uint8Array(n);
    this.rampLo = new Float32Array(n);
    this.rampHi = new Float32Array(n);
    // Default skyline: blocky 3x3 chunks so it reads as buildings.
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++)
        this.wallH[z * W + x] =
          7 + Math.floor(hash2(Math.floor(x / 3), Math.floor(z / 3)) * 4) * 2.2;
  }

  /** Author storey `k` from now on (0 = ground). */
  level(k: number): this {
    if (!(Number.isInteger(k) && k >= 0 && k < this.levels))
      throw new Error(
        `storey ${k} does not exist (this map has ${this.levels}; pass levels to new LevelBuilder)`,
      );
    this.lv = k;
    return this;
  }
  /** The storey being authored. */
  get storey(): number {
    return this.lv;
  }
  /** Floor height of the storey being authored (metres). */
  private get baseY(): number {
    return this.lv * STOREY;
  }

  private idx(x: number, z: number, lv = this.lv): number {
    if (x < 0 || z < 0 || x >= this.W || z >= this.H)
      throw new Error(`tile ${x},${z} is outside the ${this.W}x${this.H} map`);
    return lv * this.WH + z * this.W + x;
  }
  private rect(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    fn: (i: number, x: number, z: number) => void,
    lv = this.lv,
  ): void {
    for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) fn(this.idx(x, z, lv), x, z);
  }

  /** Open walkable floor. WATER stays solid (you can see and shoot across it). Upstairs this lays a floor slab. */
  carve(x0: number, z0: number, x1: number, z1: number, type: number): this {
    this.rect(x0, z0, x1, z1, (i) => {
      this.floor[i] = type;
      const water = type === F.WATER;
      this.solid[i] = water ? 1 : 0;
      this.opaque[i] = 0;
      this.propCell[i] = 0;
      this.air[i] = 0;
      this.touched[i] = 1;
      this.ramp[i] = 0;
      this.ladderCell[i] = 0;
      if (this._bevel) this._bevel[i] = BEVEL.NONE;
    });
    return this;
  }
  /** Re-paint floor that is already carved (keeps props/solidity). */
  paint(x0: number, z0: number, x1: number, z1: number, type: number): this {
    this.rect(x0, z0, x1, z1, (i) => {
      if (this.floor[i] !== F.NONE) this.floor[i] = type;
    });
    return this;
  }
  /** Fill back in (make solid wall) — for pillars or reshaping a carved area. Upstairs: a wall one storey tall. */
  fill(x0: number, z0: number, x1: number, z1: number): this {
    this.rect(x0, z0, x1, z1, (i) => {
      this.floor[i] = F.NONE;
      this.solid[i] = 1;
      this.opaque[i] = 1;
      this.propCell[i] = 0;
      this.air[i] = 0;
      this.touched[i] = 1;
      this.ramp[i] = 0;
      this.ladderCell[i] = 0;
      if (this._bevel) this._bevel[i] = BEVEL.NONE;
      if (this.lv > 0) this.wallH[i] = this.baseY + STOREY;
    });
    return this;
  }
  /**
   * Upstairs only: make cells open air again (a drop, a gap between rooftops, a light well). Air is
   * never walkable; where it borders floor the renderer draws a railing.
   */
  open(x0: number, z0: number, x1: number, z1: number): this {
    if (this.lv === 0) throw new Error('open() is for upper storeys (the ground has no air)');
    this.rect(x0, z0, x1, z1, (i) => {
      this.floor[i] = F.NONE;
      this.solid[i] = 1;
      this.opaque[i] = 0;
      this.propCell[i] = 0;
      this.air[i] = 1;
      this.touched[i] = 1;
      this.ramp[i] = 0;
      this.ladderCell[i] = 0;
      if (this._bevel) this._bevel[i] = BEVEL.NONE;
    });
    return this;
  }
  /** Style of the solid cells in a rect: building, rock cliff, hedge/treeline, fence or scrap (stacked car shells); optional height in metres above this storey's floor. */
  walls(x0: number, z0: number, x1: number, z1: number, kind: WallKind, height?: number): this {
    this.rect(x0, z0, x1, z1, (i) => {
      this.wallKind[i] = kind;
      if (height !== undefined) this.wallH[i] = this.baseY + height;
    });
    return this;
  }

  /**
   * A stair flight on this storey over a tile rect, rising along `dir` to the next storey up. The
   * flight's length along `dir` is how many cells it takes to climb (3+ reads as stairs; 2 is steep).
   * The cells above become the stairwell hole (air). The cell past the high end on the storey above
   * must be floor (the landing), and the cell before the low end on this storey should be floor too.
   */
  stairs(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    dir: RampDir,
    type: number = F.CONCRETE,
    style?: RampStyle,
  ): this {
    return this.flight(x0, z0, x1, z1, dir, type, false, style);
  }
  /**
   * A smooth vehicular/accessible sloped ramp on this storey rising along `dir` to the next storey up
   * (defaults to `style: 'garage_ramp'`; prefer 4–5+ tiles of run for realistic garage grades).
   */
  driveRamp(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    dir: RampDir,
    type: number = F.CONCRETE,
    style: RampStyle = 'garage_ramp',
  ): this {
    return this.flight(x0, z0, x1, z1, dir, type, false, style);
  }
  /**
   * A ladder on tile (x,z) of this storey, climbing along `dir` (towards the wall it leans on) to the
   * next storey up; the tile past it in `dir` on the storey above is where you step off (usually the
   * roof of the wall it leans on). Climbing is slow (LADDER_SPEED). Zombies climb too.
   */
  ladder(x: number, z: number, dir: RampDir, type?: number, style?: RampStyle): this {
    const t = type ?? (this.floor[this.idx(x, z)] || F.CONCRETE);
    return this.flight(x, z, x, z, dir, t, true, style);
  }
  private flight(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    dir: RampDir,
    type: number,
    ladder: boolean,
    style?: RampStyle,
  ): this {
    if (this.lv + 1 >= this.levels)
      throw new Error(
        `stairs/ladder on storey ${this.lv} need a storey above (levels = ${this.levels})`,
      );
    const code = RAMP_OF[dir];
    if (!code) throw new Error(`bad ramp direction ${dir}`);
    const ax = Math.min(x0, x1),
      bx = Math.max(x0, x1),
      az = Math.min(z0, z1),
      bz = Math.max(z0, z1);
    const along = code <= 2 ? bx - ax + 1 : bz - az + 1;
    this.carve(ax, az, bx, bz, type);
    this.rect(ax, az, bx, bz, (i, x, z) => {
      // Index of this cell from the low end of the flight.
      const k =
        code === RAMP.PX ? x - ax : code === RAMP.NX ? bx - x : code === RAMP.PZ ? z - az : bz - z;
      this.ramp[i] = code;
      this.ladderCell[i] = ladder ? 1 : 0;
      this.rampLo[i] = (k / along) * STOREY;
      this.rampHi[i] = ((k + 1) / along) * STOREY;
    });
    this.ramps.push({
      x0: ax,
      z0: az,
      x1: bx,
      z1: bz,
      lv: this.lv,
      dir: code,
      ladder,
      ...(style ? { style } : {}),
    });
    return this;
  }

  prop(
    type: PropType,
    x: number,
    z: number,
    w = 1,
    d = 1,
    extra: {
      color?: number;
      rot?: number;
      look?: PropLook;
      skin?: SkinOverride;
      big?: boolean;
    } = {},
  ): this {
    const opaque = PROP_OPAQUE[type] ?? true;
    this.rect(x, z, x + w - 1, z + d - 1, (i) => {
      this.solid[i] = 1;
      this.propCell[i] = 1;
      if (opaque) this.opaque[i] = 1;
    });
    this.props.push({ type, x, z, w, d, ...extra, ...(this.lv ? { lv: this.lv } : {}) });
    return this;
  }

  /**
   * A Snoozle alarm car (a booby trap) on tiles (x, z, w, d): a 'car' prop like any other, plus a trap that
   * sets off a lure, a wake-up and a horde when shot, blasted, burnt or charged into. Returns the trap id.
   */
  alarmCar(
    x: number,
    z: number,
    w = 1,
    d = 2,
    extra: { color?: number; rot?: number } = {},
  ): number {
    this.prop('car', x, z, w, d, extra);
    const id = this.traps.length;
    this.traps.push({
      id,
      kind: 'car',
      x: (x + w / 2) * TILE,
      z: (z + d / 2) * TILE,
      y: this.baseY,
      tx: x,
      tz: z,
      w,
      d,
      fx: 0,
      fz: 0,
    });
    return id;
  }
  /**
   * A Snoozle nightlight (a booby trap): plugged into the wall at the back of floor tile (x, z) and shining
   * toward `face` across that tile and on (TRAP.light.range m, a 60° cone). The tile must be walkable and
   * the one behind it, opposite `face`, a wall. Returns the trap id.
   */
  nightlight(x: number, z: number, face: RampDir, skin?: TrapSkin): number {
    this.idx(x, z);
    const fx = RAMP_DX[RAMP_OF[face]],
      fz = RAMP_DZ[RAMP_OF[face]],
      id = this.traps.length;
    this.traps.push({
      id,
      kind: 'light',
      x: (x + 0.5 - fx * 0.48) * TILE,
      z: (z + 0.5 - fz * 0.48) * TILE,
      y: this.baseY,
      tx: x,
      tz: z,
      w: 1,
      d: 1,
      fx,
      fz,
      ...(skin ? { skin } : {}),
    });
    return id;
  }
  /**
   * A security alarm: the nightlight trap in its daylight skin (TrapSkin 'alarm'), placed exactly as `nightlight` is and
   * working by the same rules (TRAP.light). Returns the trap id.
   */
  securityAlarm(x: number, z: number, face: RampDir): number {
    return this.nightlight(x, z, face, 'alarm');
  }

  /**
   * An escorted vehicle on this storey (docs/ch5-contract.md): `cars` front to back (one kind, or a convoy such as
   * ['bus', 'truck', 'truck']), parked with its lead car's middle on `track[0]` and driving along `track` (tile
   * coordinates, fractions allowed: 12.5 is a tile's middle; two points or more, no two the same) during the `escort`
   * steps that name it. The lane must be clear: every tile within one tile of the track open flat floor without props
   * (validateChapter checks it: where it stands at the start, every escort leg, and where a `park` puts it; track it
   * only skips over with a park may cross anything), and a convoy needs the same behind `track[0]` for its other cars. `speed`: m/s
   * (default shared/quests.ts ESCORT.speed). Returns the vehicle id.
   */
  vehicle(
    cars: VehicleKind | VehicleKind[],
    track: [number, number][],
    o: { speed?: number } = {},
  ): number {
    if (track.length < 2) throw new Error('vehicle: a track needs at least two points');
    const pts = track.map(([x, z]) => {
      this.idx(Math.floor(x), Math.floor(z));
      return { x: x * TILE, z: z * TILE, y: this.baseY };
    });
    const at = [0];
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      if (d < 0.01) throw new Error(`vehicle: track points ${i - 1} and ${i} are the same`);
      at.push(at[i - 1] + d);
    }
    const id = this.vehicles.length;
    this.vehicles.push({
      id,
      cars: Array.isArray(cars) ? cars : [cars],
      track: pts,
      at,
      y: this.baseY,
      speed: o.speed ?? 0,
    });
    return id;
  }
  /**
   * An Under-Bed hide spot on this storey: under the prop on tile (x, z) (a car, a van, a bed, a desk...; place the prop
   * first), peeping out toward `face`, where the next tile must be open floor. Returns the hide id.
   */
  hide(x: number, z: number, face: RampDir): number {
    const i = this.idx(x, z),
      fx = RAMP_DX[RAMP_OF[face]],
      fz = RAMP_DZ[RAMP_OF[face]];
    if (!this.propCell[i])
      throw new Error(`hide at ${x},${z}: no prop on that tile (place the car or bed first)`);
    const o = this.idx(x + fx, z + fz);
    if (this.solid[o] || this.floor[o] === F.NONE || this.ramp[o])
      throw new Error(
        `hide at ${x},${z}: the tile it faces (${x + fx},${z + fz}) is not open flat floor`,
      );
    const id = this.hides.length;
    this.hides.push({
      id,
      x: (x + 0.5 + fx * 0.5) * TILE + fx * 0.2,
      z: (z + 0.5 + fz * 0.5) * TILE + fz * 0.2,
      y: this.baseY,
      tx: x,
      tz: z,
      fx,
      fz,
    });
    return id;
  }

  /** Loot: weapons, ammo, medkits. Returns the pickup id. */
  pick(kind: LootKind, x: number, z: number): number {
    this.idx(x, z);
    this.pickups.push({
      id: this.pickups.length,
      kind,
      x: (x + 0.5) * TILE,
      z: (z + 0.5) * TILE,
      y: this.baseY,
    });
    return this.pickups.length - 1;
  }
  /** An objective machine on tile (x,z) (solid). `label` is the use prompt. Returns the pickup id for a `use` step. */
  /** `as`: what the machine is drawn as when its type stands in for something else (Prop.look). */
  obj(
    look: ObjLook,
    x: number,
    z: number,
    label: string,
    as?: PropLook,
    skin?: SkinOverride,
  ): number {
    this.prop(look, x, z, 1, 1, {
      ...(as ? { look: as } : {}),
      ...(skin !== undefined ? { skin } : {}),
    });
    this.pickups.push({
      id: this.pickups.length,
      kind: 'obj',
      look,
      label,
      x: (x + 0.5) * TILE,
      z: (z + 0.5) * TILE,
      y: this.baseY,
    });
    return this.pickups.length - 1;
  }
  /** A collectible for the `collect` step with the same group. Only visible while that step is active. */
  item(look: ItemLook, group: string, x: number, z: number, label: string): number {
    this.idx(x, z);
    this.pickups.push({
      id: this.pickups.length,
      kind: 'item',
      look,
      group,
      label,
      x: (x + 0.5) * TILE,
      z: (z + 0.5) * TILE,
      y: this.baseY,
    });
    return this.pickups.length - 1;
  }
  /** Readable lore scrap (client side only). */
  note(x: number, z: number, title: string, text: string, look?: NoteLook): this {
    this.idx(x, z);
    this.notes.push({
      id: this.notes.length,
      x: (x + 0.5) * TILE,
      z: (z + 0.5) * TILE,
      y: this.baseY,
      title,
      text,
      ...(look ? { look } : {}),
    });
    return this;
  }
  /**
   * A burst-room candidate on this storey (docs/traps-and-bursts.html, "Burst rooms"): carves the pocket `room` (inclusive tile rect) as indoor floor,
   * puts a closed 'side' door over `door` (a 2-tile strip in the pocket's wall, opening toward `face`), and stocks the room with
   * BURST_SUPPLIES (all `keep`). The walls round the pocket must already be solid (author them first); scripts/check-bursts.ts
   * checks the room is sealed except through its door. `size` defaults to 12 for a fuse room and 16 otherwise. Returns the id.
   */
  burstRoom(
    room: Rect,
    door: Rect,
    face: RampDir,
    o: { trigger: BurstTrigger; size?: number; special?: BurstSpecial },
  ): number {
    const id = this.bursts.length;
    this.carve(room.x0, room.z0, room.x1, room.z1, F.INTERIOR);
    const d = this.door(door.x0, door.z0, door.x1, door.z1, 'side');
    const x0 = Math.min(room.x0, room.x1),
      x1 = Math.max(room.x0, room.x1),
      z0 = Math.min(room.z0, room.z1),
      z1 = Math.max(room.z0, room.z1);
    // Supplies along the back wall (the side away from the door), spread out so the zombies inside don't hide them.
    const kinds = burstSupplies(o.trigger, !!o.special, id);
    const fx = RAMP_DX[RAMP_OF[face]],
      fz = RAMP_DZ[RAMP_OF[face]];
    const back: [number, number][] = [];
    if (fx) {
      const x = fx > 0 ? x0 : x1;
      for (let z = z0; z <= z1; z++) back.push([x, z]);
    } else {
      const z = fz > 0 ? z0 : z1;
      for (let x = x0; x <= x1; x++) back.push([x, z]);
    }
    const supplies = kinds.map((k, i) => {
      const [x, z] =
        back[Math.min(back.length - 1, Math.round(((i + 0.5) / kinds.length) * back.length - 0.5))];
      const pid = this.pick(k, x, z);
      this.pickups[pid].keep = true;
      return pid;
    });
    this.bursts.push({
      id,
      door: d,
      lv: this.lv,
      room: { x0, z0, x1, z1, lv: this.lv },
      face,
      trigger: o.trigger,
      size: o.size ?? (o.trigger === 'fuse' ? 12 : 16),
      special: o.special,
      supplies,
    });
    return id;
  }
  /** A look-alike side door that never opens, on the `face` side of wall tiles (x0..x1, z0..z1) of this storey (the tiles stay solid). */
  fakeDoor(x0: number, z0: number, x1: number, z1: number, face: RampDir): this {
    this.fakeDoors.push({
      x0: Math.min(x0, x1),
      z0: Math.min(z0, z1),
      x1: Math.max(x0, x1),
      z1: Math.max(z0, z1),
      lv: this.lv,
      face,
    });
    return this;
  }
  /**
   * A closed door/barricade over a tile rect of this storey; opened by a step's `opens`. Returns the door id.
   * `o.look`: a 'barricade' that stands for a vehicle ('tanker', 'container', 'flatbed'): looks only.
   */
  door(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    kind: Door['kind'] = 'shutter',
    label?: string,
    o: { look?: DoorLook } = {},
  ): number {
    const id = this.doors.length;
    if (id >= 30) throw new Error('at most 30 doors per chapter');
    if (o.look && kind !== 'barricade')
      throw new Error(`door at ${x0},${z0}: look '${o.look}' is for 'barricade' doors only`);
    this.carve(x0, z0, x1, z1, this.floor[this.idx(x0, z0)] || F.INTERIOR);
    this.rect(x0, z0, x1, z1, (i) => {
      this.doorCell[i] = id;
    });
    this.doors.push({
      id,
      x0: Math.min(x0, x1),
      z0: Math.min(z0, z1),
      x1: Math.max(x0, x1),
      z1: Math.max(z0, z1),
      kind,
      label,
      lv: this.lv,
      ...(o.look ? { look: o.look } : {}),
    });
    return id;
  }

  /**
   * A mounted support gun on tile (x, z) of this storey, facing `dir` (where its barrel points: an
   * axis or a diagonal such as '-x+z'; the gunner turns MOUNT.arc either side of it). The tile behind it (opposite `dir`) is where the gunner
   * stands, so it must be open floor too. Returns the mount id.
   */
  mount(kind: MountKind, x: number, z: number, dir: MountDir): number {
    const i = this.idx(x, z);
    const fwd = MOUNT_FWD[dir];
    if (!fwd) throw new Error(`bad mount direction ${dir}`);
    const j = this.idx(x - fwd[0], z - fwd[1]);
    for (const k of [i, j])
      if (this.solid[k] || this.floor[k] === F.NONE || this.ramp[k])
        throw new Error(
          `mount ${kind} at ${x},${z}: it and the tile behind it must be open flat floor`,
        );
    let yaw = Math.atan2(-fwd[0], -fwd[1]);
    if (yaw <= -Math.PI + 1e-9) yaw = Math.PI; // facing +z: PI, as before
    this.mounts.push({
      id: this.mounts.length,
      kind,
      x: (x + 0.5) * TILE,
      z: (z + 0.5) * TILE,
      y: this.baseY,
      yaw,
    });
    return this.mounts.length - 1;
  }

  /** Lamp post at tile coordinates (fractional allowed), on this storey. */
  lamp(x: number, z: number): this {
    this.lamps.push({ x: x * TILE, z: z * TILE, y: this.baseY });
    return this;
  }
  /**
   * Painted floor arrow, rot 0 points +Z, PI/2 points +X, -PI/2 points -X, PI points -Z.
   * @deprecated Retired wayfinding: use `waysign` at decision points and `trail` for story trails.
   */
  arrow(x: number, z: number, rot: number): this {
    this.arrows.push({ x, z, rot, y: this.baseY });
    return this;
  }
  /**
   * A way sign pointing the way on (yaw `to`, 0 = +z, PI/2 = +x), for the tile (x, z) on this storey, which must be open
   * floor. 'spray', 'neon' and 'plate' hang on the wall on side `wall` of that tile (that neighbour must be solid on this storey;
   * shared/validate.ts checks), facing into the tile, at `y` m (default 1.5). 'board' (and 'road', 'post', 'hang') stands in the middle of the tile
   * facing `face` (default: back the way the arrow points, so it faces people coming toward it). No collision.
   */
  waysign(
    look: WaySignLook,
    x: number,
    z: number,
    to: number,
    o: { wall?: RampDir; face?: number; text?: string; y?: number; color?: number } = {},
  ): this {
    if (waySignStands(look)) {
      return this.deco('waysign', x + 0.5, z + 0.5, {
        look,
        to,
        rot: o.face ?? to + Math.PI,
        text: o.text,
        color: o.color,
        y: 0,
      });
    }
    if (!o.wall) throw new Error(`waysign ${look} at ${x},${z}: wall side missing`);
    const dx = RAMP_DX[RAMP_OF[o.wall]],
      dz = RAMP_DZ[RAMP_OF[o.wall]];
    return this.deco('waysign', x + 0.5 + dx * 0.48, z + 0.5 + dz * 0.48, {
      look,
      to,
      rot: Math.atan2(-dx, -dz),
      text: o.text,
      color: o.color,
      y: o.y ?? 1.5,
    });
  }
  /** Sleepwalkers' trail around tile point (x, z) (fractional allowed) on this storey, lying the way they walked (`rot`, 0 = +z). */
  trail(x: number, z: number, rot: number): this {
    return this.deco('trail', x, z, { rot });
  }
  /** Painted floor text, centred on (x,z) in tiles, reading while walking +Z unless `rot` given. */
  label(text: string, x: number, z: number, size = 30, color = '#fff1c9', rot = Math.PI): this {
    this.labels.push({ text, x, z, size, color, rot, y: this.baseY });
    return this;
  }

  /**
   * Client-only scenery with no collision (Deco), on this storey. (x, z) and `x1`, `z1`, `w`, `d` are in tiles
   * (fractions allowed); `y` (above this storey's floor) and `h` are in metres.
   */
  deco(
    kind: DecoKind,
    x: number,
    z: number,
    o: Omit<Partial<Deco>, 'kind' | 'x' | 'z'> = {},
  ): this {
    const m = (v: number | undefined) => (v === undefined ? undefined : v * TILE);
    this.decos.push({
      ...o,
      kind,
      x: x * TILE,
      z: z * TILE,
      y: this.baseY + (o.y ?? 0),
      x1: m(o.x1),
      z1: m(o.z1),
      w: m(o.w),
      d: m(o.d),
    });
    return this;
  }
  /** A railway track between two points (tile coords): two steel rails on sleepers, drawn as geometry. No collision. */
  rail(x0: number, z0: number, x1: number, z1: number): this {
    return this.deco('rail', x0, z0, { x1, z1 });
  }

  /**
   * Scale how many dormant wanderers the director places in a tile rect (default 1; 0 = none, e.g.
   * inside a set-piece arena; 2 = a crowded street). Applies to every storey of those tiles. Later
   * calls override earlier ones where they overlap. Safe rooms never get any.
   */
  density(x0: number, z0: number, x1: number, z1: number, mult: number): this {
    this.idx(x0, z0, 0);
    this.idx(x1, z1, 0);
    if (!(mult >= 0) || mult > 8)
      throw new Error(`density multiplier ${mult} at ${x0},${z0} must be in 0..8`);
    this.densityRects.push({
      x0: Math.min(x0, x1),
      z0: Math.min(z0, z1),
      x1: Math.max(x0, x1),
      z1: Math.max(z0, z1),
      mult,
    });
    return this;
  }

  /** Start safe room spawn points (tiles), on this storey. */
  start(points: [number, number][]): this {
    this.spawns = points.map(([x, z]) => ({ x: x * TILE, z: z * TILE, y: this.baseY }));
    this.startCell = { x: Math.floor(points[0][0]), z: Math.floor(points[0][1]), lv: this.lv };
    return this;
  }

  private stepAt(o: StepOpts): Vec2 {
    if (o.at)
      return { x: o.at[0] * TILE, z: o.at[1] * TILE, y: (o.at[2] ?? o.area?.lv ?? 0) * STOREY };
    if (o.area)
      return {
        x: ((o.area.x0 + o.area.x1 + 1) / 2) * TILE,
        z: ((o.area.z0 + o.area.z1 + 1) / 2) * TILE,
        y: (o.area.lv ?? 0) * STOREY,
      };
    if (o.target !== undefined) {
      const p = this.pickups[o.target];
      return { x: p.x, z: p.z, y: p.y };
    }
    return { x: 0, z: 0, y: 0 };
  }
  private addStep(kind: StepKind, o: StepOpts, extra: Partial<Step> = {}): number {
    if (o.area?.lv !== undefined && !(o.area.lv >= 0 && o.area.lv < this.levels))
      throw new Error(`step "${o.objective}": area storey ${o.area.lv} does not exist`);
    this.steps.push({
      kind,
      objective: o.objective,
      radio: o.radio ?? [],
      area: o.area,
      target: o.target,
      group: o.group,
      hold: o.hold,
      holdScript: o.holdScript,
      opens: o.opens ?? [],
      closes: o.closes ?? [],
      checkpoint: !!o.checkpoint,
      horde: !!o.horde,
      brute: !!o.brute,
      at: this.stepAt(o),
      ...(o.cue ? { cue: o.cue } : {}),
      ...(o.big ? { big: true } : {}),
      ...(o.boss ? { boss: o.boss } : {}),
      ...(o.boss && o.bossAt
        ? {
            bossAt: {
              x: o.bossAt[0] * TILE,
              z: o.bossAt[1] * TILE,
              y: (o.bossAt[2] ?? 0) * STOREY,
            },
          }
        : {}),
      ...(o.lanes ? { lanes: o.lanes } : {}),
      ...(o.gates
        ? {
            gates: o.gates,
            ...(o.gates.some((g) => g.items !== undefined || g.carry !== undefined)
              ? { count: Math.max(...o.gates.map((g) => g.items ?? g.carry ?? 0)) }
              : {}),
          }
        : {}),
      ...(o.boss && o.bossFace ? { bossYaw: this.yawOf(o.bossFace) } : {}),
      ...(o.boss && o.bossSpots
        ? {
            bossSpots: o.bossSpots.map((p) => ({
              x: p[0] * TILE,
              z: p[1] * TILE,
              y: (p[2] ?? 0) * STOREY,
            })),
          }
        : {}),
      ...(o.boss && o.bossOpens ? { bossOpens: o.bossOpens } : {}),
      ...(o.rideCue ? { rideCue: o.rideCue } : {}),
      ...extra,
      ...(o.park ? { park: this.parkOf(o, extra) } : {}),
    });
    return this.steps.length - 1;
  }
  /** StepOpts.park as Step.park: the track point in metres, past where the vehicle is once this step (`extra`: its own escort leg) is done. */
  private parkOf(o: StepOpts, extra: Partial<Step>): { vehicle: number; to: number } {
    const [vehicle, to] = o.park!,
      v = this.vehicles[vehicle];
    if (!v)
      throw new Error(`step "${o.objective}": park: no vehicle ${vehicle} (call vehicle() first)`);
    if (!(Number.isInteger(to) && to > 0 && to < v.track.length))
      throw new Error(
        `step "${o.objective}": park: track point ${to} does not exist (the track has ${v.track.length})`,
      );
    const at = Math.max(
      vehicleAt(this.steps, vehicle, this.steps.length),
      extra.vehicle === vehicle ? (extra.to ?? 0) : 0,
    );
    if (!(v.at[to] > at + 0.01))
      throw new Error(
        `step "${o.objective}": park: track point ${to} is not past where the vehicle already is`,
      );
    return { vehicle, to: v.at[to] };
  }
  /** The yaw (Mount.yaw's convention: 0 = -z, PI/2 = -x) of something facing `dir`. */
  private yawOf(dir: MountDir): number {
    const fwd = MOUNT_FWD[dir];
    if (!fwd) throw new Error(`bad direction ${dir}`);
    const yaw = Math.atan2(-fwd[0], -fwd[1]);
    return yaw <= -Math.PI + 1e-9 ? Math.PI : yaw;
  }
  /** Any standing survivor enters `area` (on storey `area.lv`). */
  reach(area: Rect, o: Omit<StepOpts, 'area'>): number {
    return this.addStep('reach', { ...o, area });
  }
  /** Every standing survivor is inside `area`. With `checkpoint`, the team respawns in `area` after a wipe. */
  gather(area: Rect, o: Omit<StepOpts, 'area'>): number {
    const i = this.addStep('gather', { ...o, area });
    if (o.checkpoint) {
      const pts: Vec2[] = [];
      const cx = (area.x0 + area.x1 + 1) / 2,
        cz = (area.z0 + area.z1 + 1) / 2,
        y = (area.lv ?? 0) * STOREY;
      for (const [dx, dz] of [
        [-0.6, -0.6],
        [0.6, -0.6],
        [-0.6, 0.6],
        [0.6, 0.6],
      ])
        pts.push({ x: (cx + dx) * TILE, z: (cz + dz) * TILE, y });
      this.checkpointSpawns[i] = pts;
    }
    return i;
  }
  /** Press E on the objective machine `target` (from `obj`). Optional `hold` seconds of holdout afterwards. */
  use(target: number, o: Omit<StepOpts, 'target'>): number {
    return this.addStep('use', { ...o, target });
  }
  /** Pick up every `item` of `group`. The waypoint shows the nearest remaining one. */
  collect(group: string, o: Omit<StepOpts, 'group'>): number {
    const items = this.pickups.filter((p) => p.kind === 'item' && p.group === group);
    const count = items.length;
    if (!count)
      throw new Error(`collect step "${group}" has no items — place items before the step`);
    const at =
      o.at ??
      ([
        items.reduce((a, p) => a + p.x, 0) / count / TILE,
        items.reduce((a, p) => a + p.z, 0) / count / TILE,
        Math.round(items.reduce((a, p) => a + p.y, 0) / count / STOREY),
      ] as [number, number, number]);
    return this.addStep('collect', { ...o, group, at }, { count });
  }
  /** Survive `hold` seconds. `at` is where the team should make its stand (third value: storey). */
  holdout(hold: number, o: Omit<StepOpts, 'hold'>): number {
    return this.addStep('holdout', { ...o, hold });
  }
  /**
   * Escort `vehicle` (from `vehicle()`) along its track as far as track point `to` (an index into the track given to
   * `vehicle()`; each escort step of a vehicle must go further than its last). The vehicle rolls while a standing
   * survivor is beside it and nothing is in its way (shared/quests.ts ESCORT); the step completes when it arrives. The
   * waypoint follows the vehicle.
   */
  escort(vehicle: number, to: number, o: Omit<StepOpts, 'area' | 'target' | 'group'>): number {
    const v = this.vehicles[vehicle];
    if (!v)
      throw new Error(`escort step "${o.objective}": no vehicle ${vehicle} (call vehicle() first)`);
    if (!(Number.isInteger(to) && to > 0 && to < v.track.length))
      throw new Error(
        `escort step "${o.objective}": track point ${to} does not exist (the track has ${v.track.length})`,
      );
    const from = vehicleAt(this.steps, vehicle, this.steps.length);
    if (!(v.at[to] > from + 0.01))
      throw new Error(
        `escort step "${o.objective}": track point ${to} is not past where the vehicle already is`,
      );
    const p = v.track[to];
    return this.addStep(
      'escort',
      { ...o, at: o.at ?? [p.x / TILE, p.z / TILE, Math.round(v.y / STOREY)] },
      { vehicle, from, to: v.at[to] },
    );
  }
  /**
   * Carry every `item` of `group` (place them first, look 'drum') into `deliver`, a tile rect on storey `deliver.lv`.
   * A survivor carries one at a time, slowly and with only a sidearm, and drops it when hit hard (shared/quests.ts
   * CARRY); it is delivered the moment its carrier stands in the area. The waypoint shows the nearest item, or the
   * area while you carry one.
   */
  carry(group: string, deliver: Rect, o: Omit<StepOpts, 'group' | 'area' | 'target'>): number {
    const count = this.pickups.filter((p) => p.kind === 'item' && p.group === group).length;
    if (!count) throw new Error(`carry step "${group}" has no items — place items before the step`);
    return this.addStep('carry', { ...o, group, area: deliver }, { count });
  }
  /**
   * Two switches (`a` and `b`, from `obj`) that must both be thrown: each takes a short hold of E (shared/quests.ts
   * SPLIT.hold), and once one is thrown the other must follow within SPLIT.window s (SPLIT.soloWindow for a survivor on
   * their own) or the first springs back. Put them far enough apart that one survivor can't do both in the window.
   */
  split(a: number, b: number, o: Omit<StepOpts, 'target' | 'area' | 'group'>): number {
    for (const id of [a, b])
      if (this.pickups[id]?.kind !== 'obj')
        throw new Error(`split step "${o.objective}": ${id} is not an obj pickup`);
    if (a === b) throw new Error(`split step "${o.objective}": it needs two different switches`);
    const p = this.pickups[a];
    return this.addStep(
      'split',
      { ...o, at: o.at ?? [p.x / TILE, p.z / TILE, Math.round(p.y / STOREY)] },
      { pair: [a, b] },
    );
  }
  /** Chapter 6 Nap Pavilion stealth crossing: reach `area` while keeping shared team noise < 100% (or fight through if tripped). */
  quiet(area: Rect, o: Omit<StepOpts, 'area'>): number {
    return this.addStep('quiet', { ...o, area });
  }
  /** Chapter 6 Dream Wheel `ride` step: `target` is the start switch (`obj`), riders orbit via `ridePose`. */
  ride(target: number, o: Omit<StepOpts, 'target'>): number {
    const p = this.pickups[target];
    if (!p || p.kind !== 'obj')
      throw new Error(`ride step "${o.objective}": target ${target} is not an obj pickup`);
    const spec = o.ride;
    const baseY = (spec?.at[2] ?? Math.round(p.y / STOREY)) * STOREY;
    const r = spec?.r ?? 8.5;
    const rideDef: RideDef = {
      cx: spec ? spec.at[0] * TILE : p.x,
      hubY: spec?.hubY ?? baseY + 10.5,
      cz: spec ? spec.at[1] * TILE : p.z,
      r,
      yaw: spec?.face ? this.yawOf(spec.face) : 0,
    };
    return this.addStep(
      'ride',
      {
        ...o,
        target,
        hold: o.hold ?? 50,
        at: o.at ?? [p.x / TILE, p.z / TILE, Math.round(p.y / STOREY)],
      },
      { ride: rideDef },
    );
  }

  /**
   * Small medical items, left where survivors already look: on a free tile beside every other ammo pile
   * (ammo piles line the route), in a fixed rotation of kinds. Appended after everything authored, so
   * existing pickup ids do not move. Chapters that place their own small meds near a pile keep theirs.
   */
  /**
   * Every holdout (a `use` step with `hold`, or a `holdout` step) gets a supply cache at its stand: an
   * ammo pile and a plaster on the nearest free floor to the machine (walked to, so never through a
   * wall). They are `keep`: the server's loot roll never thins them, so the stash is always there.
   */
  /** Supplies within 6 tiles of a Big Hold On's stand (same storey) are its prepare-phase cache: never thinned. */
  private keepBigStands(): void {
    for (const s of this.steps) {
      if (!s.big) continue;
      for (const p of this.pickups) {
        if (
          p.kind === 'obj' ||
          p.kind === 'item' ||
          Math.round((p.y ?? 0) / STOREY) !== Math.round((s.at.y ?? 0) / STOREY)
        )
          continue;
        if (Math.hypot(p.x - s.at.x, p.z - s.at.z) <= 6 * TILE) p.keep = true;
      }
    }
  }

  private stockHolds(): void {
    const { W, H, WH } = this;
    const used = new Set<number>();
    const nodeOf = (p: { x: number; z: number; y?: number }) =>
      Math.round((p.y ?? 0) / STOREY) * WH + Math.floor(p.z / TILE) * W + Math.floor(p.x / TILE);
    for (const p of this.pickups) used.add(nodeOf(p));
    for (const n of this.notes) used.add(nodeOf(n));
    const keep = this.lv;
    for (const s of this.steps) {
      if (!s.hold) continue;
      const lv = Math.round((s.at.y ?? 0) / STOREY),
        o = lv * WH;
      const sx = Math.floor(s.at.x / TILE),
        sz = Math.floor(s.at.z / TILE);
      const open = (x: number, z: number) => {
        if (x < 0 || z < 0 || x >= W || z >= H) return false;
        const i = o + z * W + x;
        return (
          !this.solid[i] &&
          !this.propCell[i] &&
          this.floor[i] !== F.NONE &&
          this.floor[i] !== F.WATER &&
          this.doorCell[i] < 0 &&
          !this.ramp[i]
        );
      };
      // Breadth-first out from the machine (a solid tile itself, so it seeds its open neighbours).
      const seen = new Set<number>([sz * W + sx]),
        queue: [number, number, number][] = [[sx, sz, 0]],
        spots: [number, number][] = [];
      for (let q = 0; q < queue.length && spots.length < 2; q++) {
        const [x, z, d] = queue[q];
        if (d > 0 && !used.has(o + z * W + x)) spots.push([x, z]);
        if (d >= 4) continue;
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = x + dx,
            nz = z + dz,
            c = nz * W + nx;
          if (seen.has(c) || !open(nx, nz)) continue;
          seen.add(c);
          queue.push([nx, nz, d + 1]);
        }
      }
      if (spots.length < 2)
        throw new Error(
          `holdout "${s.objective}": no free floor within 4 tiles for its supply cache`,
        );
      this.lv = lv;
      spots.forEach(([x, z], k) => {
        used.add(o + z * W + x);
        this.pickups[this.pick(k === 0 ? 'ammo' : 'plaster', x, z)].keep = true;
      });
    }
    this.lv = keep;
  }

  private scatterMeds(): void {
    const ROTA: SmallMed[] = ['plaster', 'vitamins', 'plaster', 'cocoa', 'plaster', 'vitamins'];
    const small = new Set<string>(ROTA);
    const used = new Set<number>();
    const nodeOf = (p: { x: number; z: number; y: number }) =>
      Math.round(p.y / STOREY) * this.WH + Math.floor(p.z / TILE) * this.W + Math.floor(p.x / TILE);
    for (const p of this.pickups) used.add(nodeOf(p));
    for (const n of this.notes) used.add(nodeOf(n));
    const authored = this.pickups.filter((p) => small.has(p.kind));
    // Not beside a burst room's own ammo: the room is stocked by burstSupplies, and a med on a dud's floor would be a tell.
    const inBurst = new Set(this.bursts.flatMap((b) => b.supplies));
    const piles = this.pickups.filter((p) => p.kind === 'ammo' && !inBurst.has(p.id));
    let n = 0;
    const keep = this.lv;
    piles.forEach((p, k) => {
      if (k % 2) return;
      if (
        authored.some((a) => Math.abs(a.y - p.y) < 1 && Math.hypot(a.x - p.x, a.z - p.z) < 4 * TILE)
      )
        return;
      const px = Math.floor(p.x / TILE),
        pz = Math.floor(p.z / TILE),
        lv = Math.round(p.y / STOREY),
        o = lv * this.WH;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [-1, -1],
        [1, -1],
        [-1, 1],
      ]) {
        const x = px + dx,
          z = pz + dz;
        if (x < 0 || z < 0 || x >= this.W || z >= this.H) continue;
        const i = o + z * this.W + x;
        // Free flat floor only, and never across a wall corner from the pile (a diagonal needs both sides open).
        if (
          this.solid[i] ||
          this.floor[i] === F.NONE ||
          this.doorCell[i] >= 0 ||
          this.ramp[i] ||
          used.has(i) ||
          this.insidePolyBuilding(x + 0.5, z + 0.5, lv)
        )
          continue;
        if (dx && dz && (this.solid[o + pz * this.W + x] || this.solid[o + z * this.W + px]))
          continue;
        used.add(i);
        this.lv = lv;
        this.pick(ROTA[n++ % ROTA.length], x, z);
        return;
      }
    });
    this.lv = keep;
  }

  /** Upper storeys: untouched nodes become auto walls (over taller buildings) or air; wall tops clamp under floors above. */
  private finishStoreys(): void {
    const { W, H, WH, levels } = this;
    if (levels === 1) return;
    // Column top of the wall stack each node belongs to (absolute metres), 0 where not a wall.
    const top = new Float32Array(WH * levels);
    for (let c = 0; c < WH; c++) if (this.floor[c] === F.NONE) top[c] = this.wallH[c];
    for (let k = 1; k < levels; k++) {
      for (let c = 0; c < WH; c++) {
        const i = k * WH + c,
          below = i - WH;
        if (this.touched[i]) {
          if (this.floor[i] === F.NONE && !this.air[i]) top[i] = this.wallH[i]; // authored wall
          continue;
        }
        if (top[below] > k * STOREY + 0.01) {
          this.floor[i] = F.NONE;
          this.solid[i] = 1;
          this.opaque[i] = 1;
          this.air[i] = 0;
          this.wallH[i] = 0;
          this.wallKind[i] = this.wallKind[below];
          if (this._bevel) this._bevel[i] = this._bevel[below];
          top[i] = top[below];
        } else {
          this.floor[i] = F.NONE;
          this.solid[i] = 1;
          this.opaque[i] = 0;
          this.air[i] = 1;
        }
      }
    }
    // Lintels: an untouched storey-1 cell over a doorway (a door, or indoor floor) that spans at most
    // 3 tiles between two taller wall columns gets wall over it, so the facade has no hole above the door.
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        const c = z * W + x,
          i = WH + c;
        if (this.touched[i] || !this.air[i] || this.floor[c] === F.NONE) continue;
        if (!(this.doorCell[c] >= 0 || isIndoor(this.floor[c]))) continue;
        const tallAt = (xx: number, zz: number) =>
          xx >= 0 &&
          zz >= 0 &&
          xx < W &&
          zz < H &&
          this.floor[zz * W + xx] === F.NONE &&
          top[zz * W + xx] > STOREY + 0.01;
        for (const [dx, dz] of [
          [1, 0],
          [0, 1],
        ]) {
          let a = -1,
            b = -1;
          for (let s = 1; s <= 3 && a < 0; s++) {
            if (tallAt(x - dx * s, z - dz * s)) a = s;
            else if (
              this.floor[(z - dz * s) * W + x - dx * s] === F.NONE ||
              x - dx * s < 0 ||
              z - dz * s < 0
            )
              break;
          }
          for (let s = 1; s <= 3 && b < 0; s++) {
            if (tallAt(x + dx * s, z + dz * s)) b = s;
            else if (
              x + dx * s >= W ||
              z + dz * s >= H ||
              this.floor[(z + dz * s) * W + x + dx * s] === F.NONE
            )
              break;
          }
          if (a < 0 || b < 0 || a + b - 1 > 3) continue;
          const t = Math.min(
            top[(z - dz * a) * W + x - dx * a],
            top[(z + dz * b) * W + x + dx * b],
          );
          this.floor[i] = F.NONE;
          this.solid[i] = 1;
          this.opaque[i] = 1;
          this.air[i] = 0;
          this.wallH[i] = t;
          this.wallKind[i] = this.wallKind[(z - dz * a) * W + x - dx * a];
          top[i] = t;
          break;
        }
      }
    // Higher storeys over a lintel continue it as auto wall.
    for (let k = 2; k < levels; k++)
      for (let c = 0; c < WH; c++) {
        const i = k * WH + c,
          below = i - WH;
        if (
          this.touched[i] ||
          !this.air[i] ||
          !(top[below] > k * STOREY + 0.01) ||
          this.floor[below] !== F.NONE ||
          this.air[below]
        )
          continue;
        this.floor[i] = F.NONE;
        this.solid[i] = 1;
        this.opaque[i] = 1;
        this.air[i] = 0;
        this.wallH[i] = 0;
        this.wallKind[i] = this.wallKind[below];
        top[i] = top[below];
      }
    // Stairwell holes: whatever was carved above a ramp is air.
    for (let i = 0; i < WH * (levels - 1); i++) {
      if (!this.ramp[i]) continue;
      const u = i + WH;
      this.floor[u] = F.NONE;
      this.solid[u] = 1;
      this.opaque[u] = 0;
      this.air[u] = 1;
      this.propCell[u] = 0;
      this.ramp[u] = 0;
    }
    // A wall stack ends under the first storey that is not part of it: clamp its base wall's height there.
    for (let c = 0; c < WH; c++) {
      let base = -1;
      for (let k = 0; k < levels; k++) {
        const i = k * WH + c;
        const wall = this.floor[i] === F.NONE && !this.air[i];
        if (wall && (k === 0 || this.wallH[i] > 0)) {
          base = i;
          continue;
        } // a wall that draws itself starts a stack
        if (wall) continue; // auto wall: part of the stack below
        if (base >= 0 && this.floor[i] !== F.NONE)
          this.wallH[base] = Math.min(this.wallH[base], k * STOREY);
        base = -1;
      }
    }
    void H;
  }

  /** Whether upper-storey cell (x, z, lv) was explicitly touched (carve/fill/open/door/stairs). */
  isTouched(x: number, z: number, lv = this.lv): boolean {
    if (x < 0 || z < 0 || x >= this.W || z >= this.H || lv < 0 || lv >= this.levels) return false;
    return this.touched[lv * this.WH + z * this.W + x] === 1;
  }

  /**
   * Remove all props on `lv` overlapping tile rect [x0..x1]x[z0..z1], clearing their
   * solid/opaque/propCell flags cleanly. Optional `predicate` filters which props to remove.
   */
  clearPropsIn(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    lv = this.lv,
    predicate?: (p: Prop) => boolean,
  ): number {
    const ax0 = Math.min(x0, x1);
    const az0 = Math.min(z0, z1);
    const ax1 = Math.max(x0, x1);
    const az1 = Math.max(z0, z1);
    let removed = 0;
    for (let i = this.props.length - 1; i >= 0; i--) {
      const p = this.props[i];
      if ((p.lv ?? 0) !== lv) continue;
      if (p.x + p.w - 1 < ax0 || p.x > ax1 || p.z + p.d - 1 < az0 || p.z > az1) continue;
      if (predicate && !predicate(p)) continue;
      for (let pz = p.z; pz < p.z + p.d; pz++) {
        for (let px = p.x; px < p.x + p.w; px++) {
          if (px < 0 || pz < 0 || px >= this.W || pz >= this.H) continue;
          const cell = lv * this.WH + pz * this.W + px;
          this.solid[cell] = 0;
          this.opaque[cell] = 0;
          this.propCell[cell] = 0;
        }
      }
      this.props.splice(i, 1);
      removed++;
    }
    return removed;
  }

  /** Explicit interior AreaStyle override on the current storey (client-only; avoids label regexes in areas.ts). */
  areaStyle(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    style: AreaStyleName,
    dressing?: DressingKitId,
    opts?: { openSky?: boolean },
  ): this {
    const nx0 = Math.max(0, Math.min(x0, x1));
    const nz0 = Math.max(0, Math.min(z0, z1));
    const nx1 = Math.min(this.W - 1, Math.max(x0, x1));
    const nz1 = Math.min(this.H - 1, Math.max(z0, z1));
    if (nx0 > nx1 || nz0 > nz1) return this;
    this.areaOverrides.push({
      x0: nx0,
      z0: nz0,
      x1: nx1,
      z1: nz1,
      lv: this.lv,
      style,
      ...(dressing ? { dressing } : {}),
      ...(opts?.openSky ? { openSky: true } : {}),
    });
    return this;
  }
  /** Mark an outdoor tile rect (e.g. F.WOOD bridge, pier, boardwalk) as open sky so arch.ts never generates an indoor ceiling over it. */
  openSky(x0: number, z0: number, x1: number, z1: number): this {
    return this.areaStyle(x0, z0, x1, z1, 'none', undefined, { openSky: true });
  }
  /** Explicit exterior Facade/Roof override on the current storey (client-only; avoids label regexes in areas.ts). */
  facadeStyle(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    opts: {
      storeys?: number;
      color: number;
      roof?: number;
      roofKind?: 'flat' | 'gable';
      ridgeAxis?: 'x' | 'z';
      parapet?: boolean;
      roofClutter?: boolean;
      logs?: boolean;
      plain?: boolean;
      blank?: boolean;
      industrial?: boolean;
      pilasters?: boolean;
    },
  ): this {
    const nx0 = Math.max(0, Math.min(x0, x1));
    const nz0 = Math.max(0, Math.min(z0, z1));
    const nx1 = Math.min(this.W - 1, Math.max(x0, x1));
    const nz1 = Math.min(this.H - 1, Math.max(z0, z1));
    if (nx0 > nx1 || nz0 > nz1) return this;
    this.facadeOverrides.push({ x0: nx0, z0: nz0, x1: nx1, z1: nz1, lv: this.lv, ...opts });
    return this;
  }

  /** Explicit edge-barrier style override ('standard' | 'parapet' | 'iron' | 'none') on upper-storey deck cells (client-only). */
  railStyle(x0: number, z0: number, x1: number, z1: number, style: RailStyle, lv = this.lv): this {
    const nx0 = Math.max(0, Math.min(x0, x1));
    const nz0 = Math.max(0, Math.min(z0, z1));
    const nx1 = Math.min(this.W - 1, Math.max(x0, x1));
    const nz1 = Math.min(this.H - 1, Math.max(z0, z1));
    if (nx0 > nx1 || nz0 > nz1) return this;
    this.railOverrides.push({ x0: nx0, z0: nz0, x1: nx1, z1: nz1, lv, style });
    return this;
  }

  /** Paint a declarative Canvas2D ground surface theme zone on the current storey (client-only, zero extra draw calls). */
  surfaceZone(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    theme: SurfaceTheme,
    opts: { axis?: 'x' | 'z'; color?: number; round?: boolean } = {},
  ): this {
    const nx0 = Math.max(0, Math.min(x0, x1));
    const nz0 = Math.max(0, Math.min(z0, z1));
    const nx1 = Math.min(this.W - 1, Math.max(x0, x1));
    const nz1 = Math.min(this.H - 1, Math.max(z0, z1));
    if (nx0 > nx1 || nz0 > nz1) return this;
    this.surfaceZones.push({
      x0: nx0,
      z0: nz0,
      x1: nx1,
      z1: nz1,
      lv: this.lv,
      theme,
      ...(opts.axis ? { axis: opts.axis } : {}),
      ...(opts.color !== undefined ? { color: opts.color } : {}),
      ...(opts.round ? { round: true } : {}),
    });
    return this;
  }

  /** Emit an explicit road or parking floor marking on the current storey (client-only, painted by ground.ts). */
  roadMarking(m: RoadMarking): this {
    this.roadMarkings.push(m);
    return this;
  }

  /**
   * Cut a 45° bevel on solid wall cell `(x, z)` on storey `lv` (defaults to current storey).
   * Lazily allocates the bevel array so chapters that never use bevels pay zero memory.
   */
  bevel(x: number, z: number, kind: BevelKind, lv = this.lv): void {
    const i = this.idx(x, z, lv);
    if (kind === BEVEL.NONE) {
      if (this._bevel) this._bevel[i] = BEVEL.NONE;
      return;
    }
    if (!this._bevel) this._bevel = new Uint8Array(this.WH * this.levels);
    this._bevel[i] = kind;
  }

  /** Register a spline road centreline for smooth curved ground rendering (client-only). */
  roadSpline(s: RoadSpline): void {
    this.roadSplines.push(s);
  }

  /** Register a Dual-Grid macro-road layer for smooth 5-shape Canvas2D ground rendering (client-only). */
  dualRoad(layer: DualRoadLayer): void {
    this.dualRoads.push(layer);
  }

  /** True if tile-coord point `(tx, tz)` on storey `lv` falls inside any registered `PolyBuilding`. */
  private insidePolyBuilding(tx: number, tz: number, lv: number): boolean {
    const yMid = lv * STOREY + 1.0;
    for (const pb of this.polyBuildings) {
      const y0 = (pb.lv ?? 0) * STOREY;
      if (yMid < y0 || yMid > y0 + pb.height) continue;
      if (pointInPoly(tx, tz, pb.points)) return true;
    }
    return false;
  }

  /**
   * Register an extruded 2D polygon solid exterior building (Tier 2 round-corner towers & Tier 3
   * street-hugging parcels). Strictly-interior 2 m tiles are marked `solid` & `opaque` for BFS/PVS
   * while keeping their floor intact so no boxy grid walls render over the smooth polygon shell.
   */
  polyBuilding(pb: PolyBuilding): void {
    const norm = normalizePoly(pb.points);
    if (norm.length < 3) return;
    const lv = pb.lv ?? this.lv;
    const stored: PolyBuilding = { ...pb, lv, points: norm };
    this.polyBuildings.push(stored);

    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (const [x, z] of norm) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const tx0 = Math.max(0, Math.floor(minX));
    const tx1 = Math.min(this.W - 1, Math.floor(maxX));
    const tz0 = Math.max(0, Math.floor(minZ));
    const tz1 = Math.min(this.H - 1, Math.floor(maxZ));
    const strictlyIn = (tx: number, tz: number) =>
      pointInPoly(tx + 0.02, tz + 0.02, norm) &&
      pointInPoly(tx + 0.98, tz + 0.02, norm) &&
      pointInPoly(tx + 0.98, tz + 0.98, norm) &&
      pointInPoly(tx + 0.02, tz + 0.98, norm);

    if (pb.autoCarve) {
      const ax0 = Math.max(1, Math.floor(minX));
      const ax1 = Math.min(this.W - 2, Math.ceil(maxX) - 1);
      const az0 = Math.max(1, Math.floor(minZ));
      const az1 = Math.min(this.H - 2, Math.ceil(maxZ) - 1);
      const baseOff = lv * this.WH;
      const keepLv = this.lv;
      this.lv = lv;
      const q: [number, number][] = [];
      const seen = new Set<number>();
      for (let tz = az0; tz <= az1; tz++) {
        for (let tx = ax0; tx <= ax1; tx++) {
          const n = baseOff + tz * this.W + tx;
          if (this.floor[n] !== F.NONE || this.wallKind[n] !== WALL.BUILDING) continue;
          if (strictlyIn(tx, tz)) {
            this.floor[n] = F.SIDEWALK;
            this.air[n] = 0;
            this.touched[n] = 1;
            continue;
          }
          let adjWalk = false;
          for (const [dx, dz] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const nx = tx + dx,
              nz = tz + dz;
            if (nx < 0 || nz < 0 || nx >= this.W || nz >= this.H) continue;
            const nn = baseOff + nz * this.W + nx;
            if (this.floor[nn] !== F.NONE && this.floor[nn] !== F.WATER && !this.solid[nn]) {
              adjWalk = true;
              break;
            }
          }
          if (adjWalk) {
            seen.add(tz * this.W + tx);
            q.push([tx, tz]);
          }
        }
      }
      while (q.length) {
        const [tx, tz] = q.shift()!;
        this.carve(tx, tz, tx, tz, F.SIDEWALK);
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = tx + dx,
            nz = tz + dz;
          if (nx < ax0 || nx > ax1 || nz < az0 || nz > az1) continue;
          const key = nz * this.W + nx;
          if (seen.has(key)) continue;
          const nn = baseOff + key;
          if (this.floor[nn] !== F.NONE || this.wallKind[nn] !== WALL.BUILDING) continue;
          if (strictlyIn(nx, nz)) continue;
          seen.add(key);
          q.push([nx, nz]);
        }
      }
      this.lv = keepLv;
    }

    const y0 = lv * STOREY;
    const y1 = y0 + pb.height;
    const kMax = Math.min(this.levels - 1, Math.floor((y1 - 0.1) / STOREY));
    for (let k = lv; k <= kMax; k++) {
      const off = k * this.WH;
      for (let tz = tz0; tz <= tz1; tz++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          // Only mark tiles strictly inside the polygon (all 4 corners inside) so curved/angled
          // borders never create invisible square hitboxes protruding onto the sidewalk.
          if (strictlyIn(tx, tz)) {
            const n = off + tz * this.W + tx;
            this.solid[n] = 1;
            this.opaque[n] = 1;
          }
        }
      }
    }
  }

  done(meta: {
    id: string;
    title: string;
    subtitle: string;
    intro: string;
    theme?: Theme;
  }): ChapterDef {
    if (!this.spawns.length) throw new Error(`${meta.id}: call start() with spawn points`);
    if (!this.steps.length) throw new Error(`${meta.id}: a chapter needs quest steps`);
    this.finishStoreys();
    this.stockHolds();
    this.keepBigStands();
    this.scatterMeds();
    return {
      ...meta,
      theme: meta.theme ?? this.theme,
      W: this.W,
      H: this.H,
      levels: this.levels,
      floor: this.floor,
      solid: this.solid,
      opaque: this.opaque,
      propCell: this.propCell,
      wallH: this.wallH,
      wallKind: this.wallKind,
      air: this.air,
      ramp: this.ramp,
      ladder: this.ladderCell,
      rampLo: this.rampLo,
      rampHi: this.rampHi,
      ramps: this.ramps,
      doorCell: this.doorCell,
      props: this.props,
      pickups: this.pickups,
      lamps: this.lamps,
      arrows: this.arrows,
      labels: this.labels,
      mounts: this.mounts,
      traps: this.traps,
      vehicles: this.vehicles,
      hides: this.hides,
      bursts: this.bursts,
      fakeDoors: this.fakeDoors,
      decos: this.decos,
      doors: this.doors,
      notes: this.notes,
      steps: this.steps,
      spawns: this.spawns,
      startCell: this.startCell,
      checkpointSpawns: this.checkpointSpawns,
      density: this.densityRects,
      ...(this.areaOverrides.length ? { areaOverrides: this.areaOverrides } : {}),
      ...(this.facadeOverrides.length ? { facadeOverrides: this.facadeOverrides } : {}),
      ...(this.roadMarkings.length ? { roadMarkings: this.roadMarkings } : {}),
      ...(this._bevel ? { bevel: this._bevel } : {}),
      ...(this.roadSplines.length ? { roadSplines: this.roadSplines } : {}),
      ...(this.dualRoads.length ? { dualRoads: this.dualRoads } : {}),
      ...(this.surfaceZones.length ? { surfaceZones: this.surfaceZones } : {}),
      ...(this.polyBuildings.length ? { polyBuildings: this.polyBuildings } : {}),
      ...(this.railOverrides.length ? { railOverrides: this.railOverrides } : {}),
    };
  }
}

export const cellOf = (v: number): number => Math.floor(v / TILE);
/** Door bitmask with every door open. */
export const ALL_OPEN = 0x7fffffff;
/** Neighbour order in `Level.adj`: +x, -x, +z, -z. */
const NEI = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
/** Max solid intervals per cell column (ground + 3 per storey). */
const MAXI = 13;
const INF_Y = 1e9;

/**
 * A built chapter plus collision, pathing and line of sight. `open` arguments are door bitmasks.
 * Positions are metres; `y` is always the floor height a thing stands on (a jump adds on top).
 * Graph nodes are `lv * W * H + z * W + x` (see the file header).
 */
export class Level {
  readonly W: number;
  readonly H: number;
  /** Cells per storey, number of storeys, total nodes. */
  readonly WH: number;
  readonly levels: number;
  readonly N: number;
  /**
   * Walk graph: 4 neighbours per node (+x, -x, +z, -z), -1 where you can't step. Ignores doors
   * (`blocked` checks those). Crosses storeys at the ends of stairs and ladders.
   */
  readonly adj: Int32Array;
  /** Per cell column: solid y-intervals [a, b] that block sight and bullets (doors excluded). */
  private readonly colN: Uint8Array;
  private readonly col: Float32Array;
  /** Per cell column: 1 if some storey has a door cell (colDoor) or a stair or ladder below the top (colRamp), so a ray skips those tests elsewhere. */
  private readonly colDoor: Uint8Array;
  private readonly colRamp: Uint8Array;
  /** Precomputed world-metre polygons for fast exact circle collision & 3D raycasting (undefined when chapter has none). */
  private readonly polys?: readonly {
    ptsM: [number, number][];
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    y0: number;
    y1: number;
  }[];

  constructor(readonly def: ChapterDef) {
    this.W = def.W;
    this.H = def.H;
    this.WH = def.W * def.H;
    this.levels = def.levels ?? 1;
    this.N = this.WH * this.levels;
    this.adj = new Int32Array(this.N * 4).fill(-1);
    this.colN = new Uint8Array(this.WH);
    this.col = new Float32Array(this.WH * MAXI * 2);
    this.colDoor = new Uint8Array(this.WH);
    this.colRamp = new Uint8Array(this.WH);
    for (let c = 0; c < this.WH; c++) {
      for (let k = 0; k < this.levels; k++) {
        if (def.doorCell[k * this.WH + c] >= 0) this.colDoor[c] = 1;
        if (k < this.levels - 1 && def.ramp[k * this.WH + c]) this.colRamp[c] = 1;
      }
    }
    if (def.polyBuildings && def.polyBuildings.length > 0) {
      this.polys = def.polyBuildings.map((pb) => {
        const norm = normalizePoly(pb.points);
        const ptsM: [number, number][] = norm.map(([x, z]) => [x * TILE, z * TILE]);
        let minX = Infinity,
          maxX = -Infinity,
          minZ = Infinity,
          maxZ = -Infinity;
        for (const [x, z] of ptsM) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
        }
        const y0 = (pb.lv ?? 0) * STOREY;
        return { ptsM, minX, maxX, minZ, maxZ, y0, y1: y0 + pb.height };
      });
    }
    this.buildGraph();
    this.buildColumns();
  }

  inBounds(tx: number, tz: number): boolean {
    return tx >= 0 && tz >= 0 && tx < this.W && tz < this.H;
  }
  /** Node index of tile (tx,tz) on storey lv. */
  node(tx: number, tz: number, lv = 0): number {
    return lv * this.WH + tz * this.W + tx;
  }
  lvOf(n: number): number {
    return (n / this.WH) | 0;
  }
  /** Storey-0 cell index of a node (z * W + x). */
  cellOfNode(n: number): number {
    return n % this.WH;
  }
  nodeX(n: number): number {
    return (n % this.WH) % this.W;
  }
  nodeZ(n: number): number {
    return ((n % this.WH) / this.W) | 0;
  }
  /** Centre of a node in metres (y = its floor height at the centre). */
  centre(n: number): Pos3 {
    const x = (this.nodeX(n) + 0.5) * TILE,
      z = (this.nodeZ(n) + 0.5) * TILE;
    return { x, z, y: this.heightAt(n, x, z) };
  }
  /** Storey whose floor is nearest below height y (for things with no node, e.g. inside a wall). */
  storeyOf(y: number): number {
    return Math.max(0, Math.min(this.levels - 1, Math.floor((y + 1) / STOREY)));
  }

  /** Static walkability (walls, air, water, props; ignores doors). */
  walkable(n: number): boolean {
    return n >= 0 && n < this.N && this.def.solid[n] === 0;
  }
  /** Can't stand here right now: not walkable, or a closed door. */
  blocked(n: number, open: number): boolean {
    if (n < 0 || n >= this.N || this.def.solid[n] === 1) return true;
    const d = this.def.doorCell[n];
    return d >= 0 && !(open & (1 << d));
  }
  /** Tile (tx,tz) on storey lv is out of bounds, solid or a closed door. */
  solidAt(tx: number, tz: number, open: number, lv = 0): boolean {
    return !this.inBounds(tx, tz) || this.blocked(this.node(tx, tz, lv), open);
  }
  /** 45° bevel kind on tile (tx, tz) on storey lv (BEVEL.NONE when un-bevelled or out of bounds). */
  bevelAt(tx: number, tz: number, lv = 0): BevelKind {
    const bv = this.def.bevel;
    if (!bv || !this.inBounds(tx, tz) || lv < 0 || lv >= this.levels) return BEVEL.NONE;
    return bv[lv * this.WH + tz * this.W + tx] as BevelKind;
  }
  isLadder(n: number): boolean {
    return this.def.ladder[n] === 1;
  }

  /** Floor height of node n at point (px, pz), with the point clamped into the node's cell. */
  heightAt(n: number, px: number, pz: number): number {
    const base = this.lvOf(n) * STOREY,
      r = this.def.ramp[n];
    if (!r) return base;
    const tx = this.nodeX(n),
      tz = this.nodeZ(n);
    let t: number;
    if (r <= 2) t = Math.min(1, Math.max(0, px / TILE - tx));
    else t = Math.min(1, Math.max(0, pz / TILE - tz));
    if (r === RAMP.NX || r === RAMP.NZ) t = 1 - t;
    return base + this.def.rampLo[n] + (this.def.rampHi[n] - this.def.rampLo[n]) * t;
  }

  /**
   * The node a thing at (x, z) standing at height ~y is on: the walkable surface in that cell nearest
   * y (preferring one at or below). Falls back to the storey of y when the cell has no floor.
   */
  nodeAt(x: number, y: number, z: number): number {
    const tx = Math.min(this.W - 1, Math.max(0, cellOf(x))),
      tz = Math.min(this.H - 1, Math.max(0, cellOf(z)));
    const c = tz * this.W + tx;
    if (this.levels === 1) return c;
    let best = -1,
      bs = Infinity;
    for (let k = 0; k < this.levels; k++) {
      const n = k * this.WH + c;
      if (this.def.solid[n] === 1 && this.def.doorCell[n] < 0) continue;
      const h = this.heightAt(n, x, z);
      const s = y >= h - STEP_UP ? y - h : 100 + h - y;
      if (s < bs) {
        bs = s;
        best = n;
      }
    }
    // Nothing walkable near y (e.g. a machine on a prop upstairs, over open floor below): its own storey.
    return best >= 0 && bs <= 2.5 ? best : this.storeyOf(y) * this.WH + c;
  }
  /** Floor height under a thing at (x, z) standing at ~y. */
  groundY(x: number, y: number, z: number): number {
    const n = this.nodeAt(x, y, z);
    return this.def.solid[n] === 1 && this.def.doorCell[n] < 0 ? y : this.heightAt(n, x, z);
  }
  /**
   * Floor height under (x, z) for something at height y: the highest floor at or just below y there (over
   * air, the first storey below that has one; inside a wall or a prop, or under a stair flight, that
   * storey's floor). Flat maps: 0.
   */
  floorBelow(x: number, y: number, z: number): number {
    if (this.levels === 1) return 0;
    const tx = Math.min(this.W - 1, Math.max(0, cellOf(x))),
      tz = Math.min(this.H - 1, Math.max(0, cellOf(z)));
    for (let k = Math.min(this.levels - 1, Math.floor((y + 0.05) / STOREY)); k >= 0; k--) {
      const n = this.node(tx, tz, k);
      if (this.def.air[n]) continue;
      // Under a stair flight (its surface is above y) or inside a wall: that storey's floor.
      if (!this.walkable(n) && this.def.doorCell[n] < 0) return k * STOREY;
      const h = this.heightAt(n, x, z);
      return h <= y + 0.05 ? h : k * STOREY;
    }
    return 0;
  }
  /** Speed multiplier for walking here (slow on ladders). */
  speedAt(x: number, y: number, z: number, ladderSpeed: number): number {
    return this.levels > 1 && this.isLadder(this.nodeAt(x, y, z)) ? ladderSpeed : 1;
  }
  floorAt(x: number, y: number, z: number): number {
    const tx = cellOf(x),
      tz = cellOf(z);
    return this.inBounds(tx, tz) ? this.def.floor[this.nodeAt(x, y, z)] : F.NONE;
  }
  /** Inside tile rect r (on its storey). */
  inRect(x: number, y: number, z: number, r: Rect): boolean {
    const tx = cellOf(x),
      tz = cellOf(z);
    if (!(tx >= r.x0 && tx <= r.x1 && tz >= r.z0 && tz <= r.z1)) return false;
    return this.levels === 1 || this.lvOf(this.nodeAt(x, y, z)) === (r.lv ?? 0);
  }
  private safeRoomCache?: number[][];
  /**
   * Pickup ids in each safe room: [0] the start room (reachable from the first spawn with every door
   * shut), then each checkpoint's gather area in step order. A pickup belongs to the first room that holds it.
   */
  safeRooms(): number[][] {
    if (this.safeRoomCache) return this.safeRoomCache;
    const def = this.def,
      s0 = def.spawns[0],
      start = this.distanceField([this.nodeAt(s0.x, s0.y ?? 0, s0.z)], 0);
    const tests: ((p: Pickup) => boolean)[] = [(p) => start[this.nodeAt(p.x, p.y, p.z)] < 32767];
    for (const s of def.steps)
      if (s.checkpoint && s.area) {
        const a = s.area;
        tests.push((p) => this.inRect(p.x, p.y, p.z, a));
      }
    const seen = new Set<number>();
    return (this.safeRoomCache = tests.map((f) =>
      def.pickups.filter((p) => !seen.has(p.id) && f(p)).map((p) => (seen.add(p.id), p.id)),
    ));
  }
  private stackCache?: Set<number>;
  /** Safe-room weapons (guns, melee, throwables) are stacks, as in L4D: each survivor can take one from each. */
  stacks(): Set<number> {
    if (this.stackCache) return this.stackCache;
    const weapon = new Set<string>(WEAPONS.map((w) => w.id));
    return (this.stackCache = new Set(
      this.safeRooms()
        .flat()
        .filter((id) => weapon.has(this.def.pickups[id].kind)),
    ));
  }

  /** Height of a surface in tile (tx,tz) a walker at height y can step onto at point (px,pz), or NaN. */
  private stepOnto(
    tx: number,
    tz: number,
    y: number,
    px: number,
    pz: number,
    open: number,
    from = -1,
    yw = y,
  ): number {
    if (!this.inBounds(tx, tz)) return NaN;
    const c = tz * this.W + tx;
    for (let k = 0; k < this.levels; k++) {
      const n = k * this.WH + c;
      if (this.blocked(n, open)) continue;
      const h = this.heightAt(n, px, pz);
      if (Math.abs(h - y) <= STEP_UP && (from < 0 || !this.sideStep(from, n, yw, h))) return h;
    }
    return NaN;
  }
  /**
   * Stepping from node a into a different tile's node b across a ramp's side (not along it): only
   * alongside the same flight, or at the flight's bottom tile, as in the walk graph. Stops walkers
   * slipping off the top of a flight onto the floor beside it.
   */
  private sideStep(a: number, b: number, ya = NaN, yb = NaN): boolean {
    if (Math.abs(ya - yb) <= 0.25) return false; // flush (the corner at a flight's very top): fine
    const d = this.def,
      ra = d.ramp[a],
      rb = d.ramp[b];
    if (!ra && !rb) return false;
    if (a % this.WH === b % this.WH) return false;
    const ax = this.nodeX(a),
      az = this.nodeZ(a),
      bx = this.nodeX(b),
      bz = this.nodeZ(b);
    if (ax !== bx && az !== bz) return false; // diagonal: the side-by-side probes the box also makes decide
    const along = (r: number) =>
      ((bx - ax === RAMP_DX[r] || bx - ax === -RAMP_DX[r]) && bz === az && RAMP_DX[r] !== 0) ||
      ((bz - az === RAMP_DZ[r] || bz - az === -RAMP_DZ[r]) && bx === ax && RAMP_DZ[r] !== 0);
    if (
      ra &&
      rb &&
      ra === rb &&
      this.lvOf(a) === this.lvOf(b) &&
      Math.abs(d.rampLo[a] - d.rampLo[b]) < 0.01 &&
      !along(ra)
    )
      return false; // wide flight
    const lowEdge = (n: number) => this.lvOf(n) * STOREY + d.rampLo[n];
    const flat = (n: number) => this.lvOf(n) * STOREY;
    if (ra && !along(ra) && Math.abs(lowEdge(a) - (rb ? lowEdge(b) : flat(b))) > STEP_UP)
      return true;
    if (rb && !along(rb) && Math.abs(lowEdge(b) - (ra ? lowEdge(a) : flat(a))) > STEP_UP)
      return true;
    return false;
  }
  /**
   * True when tile `(tx, tz)` on the storey of `y` has a 45° bevel and the circle `(x, z, r)` lies
   * completely on the cut/walkable side of its diagonal half-plane.
   */
  private bevelClear(
    tx: number,
    tz: number,
    y: number,
    x: number,
    z: number,
    r: number,
    bv: Uint8Array,
  ): boolean {
    if (!this.inBounds(tx, tz)) return false;
    const lv = this.storeyOf(y);
    if (Math.abs(lv * STOREY - y) > STEP_UP) return false;
    const kind = bv[lv * this.WH + tz * this.W + tx] as BevelKind;
    if (!kind) return false;
    return bevelSignedDist(kind, x - tx * TILE, z - tz * TILE) >= r;
  }
  /** True when world-metre point `(x, y, z)` lies inside any `PolyBuilding` volume. */
  hasPolyAt(x: number, y: number, z: number): boolean {
    const polys = this.polys;
    if (!polys) return false;
    for (let i = 0; i < polys.length; i++) {
      const p = polys[i];
      if (y < p.y0 - 0.05 || y > p.y1 + 0.05) continue;
      if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
      if (pointInPoly(x, z, p.ptsM)) return true;
    }
    return false;
  }
  /** True when horizontal circle `(x, z, margin)` at floor height `y` overlaps or touches any `PolyBuilding`. */
  nearPolyBuilding(x: number, y: number, z: number, margin: number): boolean {
    return this.polyBlocked(x, y, z, margin);
  }
  /** True when circle `(x, z, r)` at floor height `y` overlaps any `PolyBuilding`. */
  private polyBlocked(x: number, y: number, z: number, r: number): boolean {
    const polys = this.polys;
    if (!polys) return false;
    for (let i = 0; i < polys.length; i++) {
      const p = polys[i];
      if (y + 1.6 <= p.y0 + STEP_UP || y >= p.y1 - 0.05) continue;
      if (x + r <= p.minX || x - r >= p.maxX || z + r <= p.minZ || z - r >= p.maxZ) continue;
      if (polyCirclePush(x, z, r, p.ptsM) !== null) return true;
    }
    return false;
  }
  /**
   * Push a circle `(x, z, r)` out of any overlapping 45° bevel half-planes and `PolyBuilding` footprints.
   * Returns the adjusted `[px, pz]` if pushed, or `null` otherwise.
   */
  private pushOutSmooth(
    x: number,
    y: number,
    z: number,
    r: number,
    bv: Uint8Array | undefined,
  ): [number, number] | null {
    const polys = this.polys;
    const lv = this.storeyOf(y);
    const bevelOk = !!bv && Math.abs(lv * STOREY - y) <= STEP_UP;
    const off = lv * this.WH;
    let px = x,
      pz = z,
      pushed = false;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      if (bevelOk && bv) {
        const x0 = cellOf(px - r),
          x1 = cellOf(px + r),
          z0 = cellOf(pz - r),
          z1 = cellOf(pz + r);
        for (let tz = z0; tz <= z1; tz++)
          for (let tx = x0; tx <= x1; tx++) {
            if (!this.inBounds(tx, tz)) continue;
            const kind = bv[off + tz * this.W + tx] as BevelKind;
            if (!kind) continue;
            const d = bevelSignedDist(kind, px - tx * TILE, pz - tz * TILE);
            if (d < r) {
              const pen = r - d + 1e-4;
              px += BEVEL_NX[kind] * pen;
              pz += BEVEL_NZ[kind] * pen;
              moved = true;
              pushed = true;
            }
          }
      }
      if (polys) {
        for (let i = 0; i < polys.length; i++) {
          const p = polys[i];
          if (y + 1.6 <= p.y0 + STEP_UP || y >= p.y1 - 0.05) continue;
          if (px + r <= p.minX || px - r >= p.maxX || pz + r <= p.minZ || pz - r >= p.maxZ)
            continue;
          const res = polyCirclePush(px, pz, r, p.ptsM);
          if (res) {
            px = res[0];
            pz = res[1];
            moved = true;
            pushed = true;
          }
        }
      }
      if (!moved) break;
    }
    return pushed ? [px, pz] : null;
  }
  /** Earliest 3D ray hit against all `PolyBuilding`s in `[0, maxDist)`, or `maxDist`. */
  private rayPolys(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
  ): number {
    const polys = this.polys;
    if (!polys) return maxDist;
    let best = maxDist;
    for (let i = 0; i < polys.length; i++) {
      const p = polys[i];
      // Fast 3D slab AABB rejection
      const endX = ox + dx * best,
        endY = oy + dy * best,
        endZ = oz + dz * best;
      if (Math.max(ox, endX) < p.minX || Math.min(ox, endX) > p.maxX) continue;
      if (Math.max(oz, endZ) < p.minZ || Math.min(oz, endZ) > p.maxZ) continue;
      if (Math.max(oy, endY) < p.y0 || Math.min(oy, endY) > p.y1) continue;
      const t = rayPoly3D(ox, oy, oz, dx, dy, dz, best, p.ptsM, p.y0, p.y1);
      if (t < best) best = t;
    }
    return best;
  }
  /**
   * `from`: the node the walker stands on before this move (moveSlide passes it). When the move takes its
   * centre into another tile, that step must not cross a ramp's side (see sideStep).
   */
  boxBlocked(x: number, y: number, z: number, r: number, open: number, from = -1): boolean {
    const x0 = cellOf(x - r),
      x1 = cellOf(x + r),
      z0 = cellOf(z - r),
      z1 = cellOf(z + r);
    const bv = this.def.bevel;
    // The surface under the walker's centre, extended to each probe point: on a ladder the floor keeps
    // rising to the tile edge, so the roof beyond is compared with the ladder's top, not the feet.
    let own = -1;
    if (this.levels > 1) {
      const n = this.nodeAt(x, y, z);
      if (!this.blocked(n, open) && Math.abs(this.heightAt(n, x, z) - y) <= STEP_UP) own = n;
    }
    for (let tz = z0; tz <= z1; tz++)
      for (let tx = x0; tx <= x1; tx++) {
        // Height probed at the walker's centre clamped into the tile: a ramp is only entered where its floor is near your feet.
        const px = Math.min((tx + 1) * TILE, Math.max(tx * TILE, x)),
          pz = Math.min((tz + 1) * TILE, Math.max(tz * TILE, z));
        const ref = own >= 0 ? this.heightAt(own, px, pz) : y;
        const centre =
          from >= 0 && tx === cellOf(x) && tz === cellOf(z) && from % this.WH !== tz * this.W + tx;
        if (Number.isNaN(this.stepOnto(tx, tz, ref, px, pz, open, centre ? from : -1, y))) {
          if (bv) {
            const dx = x - px,
              dz = z - pz;
            if (dx * dx + dz * dz >= r * r) continue;
            if (this.bevelClear(tx, tz, ref, x, z, r, bv)) continue;
          }
          return true;
        }
      }
    if (this.polys && this.polyBlocked(x, y, z, r)) return true;
    return false;
  }
  /** Axis-separated slide (plus 45° bevel & PolyBuilding smooth sliding when present); `pos.y` follows stairs. Mutates and returns `pos`. */
  moveSlide<T extends Pos3>(pos: T, dx: number, dz: number, r: number, open: number): T {
    const multi = this.levels > 1;
    const from = () => {
      if (!multi) return -1;
      const n = this.nodeAt(pos.x, pos.y, pos.z);
      return this.blocked(n, open) ? -1 : n;
    };
    const bv = this.def.bevel;
    if (bv || this.polys) {
      const nx = pos.x + dx,
        nz = pos.z + dz;
      const f = from();
      if (!this.boxBlocked(nx, pos.y, nz, r, open, f)) {
        pos.x = nx;
        pos.z = nz;
      } else {
        const pushed = this.pushOutSmooth(nx, pos.y, nz, r, bv);
        if (pushed && !this.boxBlocked(pushed[0], pos.y, pushed[1], r, open, f)) {
          pos.x = pushed[0];
          pos.z = pushed[1];
        } else {
          if (dx !== 0) {
            if (!this.boxBlocked(pos.x + dx, pos.y, pos.z, r, open, from())) {
              pos.x += dx;
            } else {
              const px = this.pushOutSmooth(pos.x + dx, pos.y, pos.z, r, bv);
              if (px && !this.boxBlocked(px[0], pos.y, px[1], r, open, from())) {
                pos.x = px[0];
                pos.z = px[1];
              }
            }
          }
          if (dz !== 0) {
            if (!this.boxBlocked(pos.x, pos.y, pos.z + dz, r, open, from())) {
              pos.z += dz;
            } else {
              const pz = this.pushOutSmooth(pos.x, pos.y, pos.z + dz, r, bv);
              if (pz && !this.boxBlocked(pz[0], pos.y, pz[1], r, open, from())) {
                pos.x = pz[0];
                pos.z = pz[1];
              }
            }
          }
        }
      }
    } else {
      if (dx !== 0 && !this.boxBlocked(pos.x + dx, pos.y, pos.z, r, open, from())) pos.x += dx;
      if (dz !== 0 && !this.boxBlocked(pos.x, pos.y, pos.z + dz, r, open, from())) pos.z += dz;
    }
    if (this.levels > 1) {
      const h = this.stepOnto(cellOf(pos.x), cellOf(pos.z), pos.y, pos.x, pos.z, open);
      if (!Number.isNaN(h)) pos.y = h;
    }
    return pos;
  }

  /**
   * First solid thing along a 3D ray from (ox,oy,oz) in unit direction (dx,dy,dz): walls, tall props,
   * closed doors, floor slabs, indoor ceilings, polygon buildings, and the ground. Distance, or maxDist if clear.
   */
  ray(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    open: number,
  ): number {
    const bound = this.polys ? this.rayPolys(ox, oy, oz, dx, dy, dz, maxDist) : maxDist;
    let tx = cellOf(ox),
      tz = cellOf(oz);
    const sx = dx > 0 ? 1 : -1,
      sz = dz > 0 ? 1 : -1;
    const ddx = dx !== 0 ? Math.abs(TILE / dx) : Infinity,
      ddz = dz !== 0 ? Math.abs(TILE / dz) : Infinity;
    let tmx = dx !== 0 ? (dx > 0 ? (tx + 1) * TILE - ox : ox - tx * TILE) / Math.abs(dx) : Infinity;
    let tmz = dz !== 0 ? (dz > 0 ? (tz + 1) * TILE - oz : oz - tz * TILE) / Math.abs(dz) : Infinity;
    let tIn = 0;
    for (;;) {
      if (!this.inBounds(tx, tz)) return Math.min(tIn, bound);
      const tOut = Math.min(tmx, tmz, bound);
      const hit = this.cellHit(tx, tz, ox, oy, oz, dx, dy, dz, tIn, tOut, open);
      if (hit >= 0) return hit;
      if (tOut >= bound) return bound;
      if (tmx < tmz) {
        tmx += ddx;
        tx += sx;
      } else {
        tmz += ddz;
        tz += sz;
      }
      tIn = tOut;
    }
  }
  /** Earliest t in [t0, t1] where a ray at height oy + dy * t is inside [a, b], or -1. */
  private ivHit(a: number, b: number, oy: number, dy: number, t0: number, t1: number): number {
    if (dy === 0) return oy < a || oy > b || t0 > t1 ? -1 : t0;
    const ta = (a - oy) / dy,
      tb = (b - oy) / dy,
      s = Math.max(t0, Math.min(ta, tb)),
      e = Math.min(t1, Math.max(ta, tb));
    return s <= e ? s : -1;
  }
  /** Earliest t in [t0, t1] where the ray's height is inside a solid interval of tile (tx,tz), or -1. */
  private cellHit(
    tx: number,
    tz: number,
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    t0: number,
    t1: number,
    open: number,
  ): number {
    const c = tz * this.W + tx,
      n = this.colN[c],
      o = c * MAXI * 2,
      col = this.col;
    let best = -1;
    // Intervals are half-open at the top, so a point lying exactly on a floor is not inside it.
    for (let k = 0; k < n; k++) {
      const s = this.ivHit(col[o + k * 2], col[o + k * 2 + 1] - 1e-4, oy, dy, t0, t1);
      if (s >= 0 && (best < 0 || s < best)) best = s;
    }
    if (this.colDoor[c]) {
      for (let k = 0; k < this.levels; k++) {
        const d = this.def.doorCell[k * this.WH + c];
        if (d < 0 || open & (1 << d)) continue;
        const s = this.ivHit(k * STOREY, (k + 1) * STOREY, oy, dy, t0, t1);
        if (s >= 0 && (best < 0 || s < best)) best = s;
      }
    }
    // Stair flights and ladders are solid under their sloping floor: the ray's height minus the
    // ramp's is linear across the tile, so it dips under where that goes negative.
    if (this.levels > 1 && this.colRamp[c]) {
      for (let k = 0; k < this.levels - 1; k++) {
        const nd = k * this.WH + c;
        if (!this.def.ramp[nd]) continue;
        const gap = (t: number) => oy + dy * t - this.heightAt(nd, ox + dx * t, oz + dz * t);
        const base = k * STOREY,
          g0 = gap(t0),
          g1 = gap(t1);
        // Only the solid wedge between the storey's floor and the ramp surface.
        const y0 = oy + dy * t0,
          y1 = oy + dy * t1;
        if (Math.max(y0, y1) < base) continue;
        let t = -1;
        if (g0 < -1e-3 && y0 >= base) t = t0;
        else if (g0 >= -1e-3 && g1 < -1e-3) t = t0 + (t1 - t0) * (g0 / (g0 - g1));
        if (t >= 0 && (best < 0 || t < best)) best = t;
      }
    }
    return best;
  }
  /** Clear line between two points (metres, any heights). */
  hasLOS(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    open: number,
  ): boolean {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      d = Math.hypot(dx, dy, dz);
    if (d < 0.001) return true;
    return this.ray(ax, ay, az, dx / d, dy / d, dz / d, d, open) >= d - 0.001;
  }
  /** Eye-to-eye sight between two things standing at floor heights a.y and b.y (eyes `eye` m up). */
  sees(a: Pos3, b: Pos3, open: number, eye = 1.2): boolean {
    return this.hasLOS(a.x, a.y + eye, a.z, b.x, b.y + eye, b.z, open);
  }

  /**
   * BFS distance (tiles) over the walk graph from source nodes; 32767 = unreachable. `out` must have N
   * entries. `owner` (N entries): index into `sources` of the source each reached node is nearest to
   * (the first listed on a tie); unreached nodes keep stale values.
   */
  distanceField(sources: number[], open: number, out?: Int16Array, owner?: Int8Array): Int16Array {
    const N = this.N,
      adj = this.adj;
    const dist = out || new Int16Array(N);
    dist.fill(32767);
    const queue = new Int32Array(N);
    let head = 0,
      tail = 0;
    for (let i = 0; i < sources.length; i++) {
      const s = sources[i];
      if (s >= 0 && s < N && dist[s] !== 0) {
        dist[s] = 0;
        queue[tail++] = s;
        if (owner) owner[s] = i;
      }
    }
    while (head < tail) {
      const c = queue[head++],
        d = dist[c] + 1;
      for (let k = 0; k < 4; k++) {
        const m = adj[c * 4 + k];
        if (m < 0 || dist[m] <= d || this.blocked(m, open)) continue;
        dist[m] = d;
        queue[tail++] = m;
        if (owner) owner[m] = owner[c];
      }
    }
    return dist;
  }
  /**
   * Nodes one step from n in 8 directions (diagonals only when both orthogonal routes are open and
   * agree), skipping closed doors. Writes into `out` and returns the count.
   */
  neighbors8(n: number, open: number, out: number[]): number {
    const adj = this.adj;
    let k = 0;
    for (let i = 0; i < 4; i++) {
      const m = adj[n * 4 + i];
      if (m >= 0 && !this.blocked(m, open)) out[k++] = m;
    }
    for (const [a, b] of [
      [0, 2],
      [0, 3],
      [1, 2],
      [1, 3],
    ]) {
      const ma = adj[n * 4 + a],
        mb = adj[n * 4 + b];
      if (ma < 0 || mb < 0 || this.blocked(ma, open) || this.blocked(mb, open)) continue;
      const d1 = adj[ma * 4 + b],
        d2 = adj[mb * 4 + a];
      if (d1 >= 0 && d1 === d2 && !this.blocked(d1, open)) out[k++] = d1;
    }
    return k;
  }
  /** Door mask after steps [0, upTo) have completed. */
  doorsAfter(upTo: number): number {
    let m = 0;
    for (let i = 0; i < upTo && i < this.def.steps.length; i++) {
      // A boss step's own doors (Step.bossOpens) opened when its boss died, before the step was done.
      for (const d of this.def.steps[i].bossOpens ?? []) m |= 1 << d;
      for (const d of this.def.steps[i].opens) m |= 1 << d;
      for (const d of this.def.steps[i].closes) m &= ~(1 << d);
    }
    return m;
  }

  // ------------------------------------------------------------ construction
  /** Floor height range [lo, hi] along the edge of node n facing neighbour direction k (absolute metres). */
  private edge(n: number, k: number): [number, number] {
    const base = this.lvOf(n) * STOREY,
      r = this.def.ramp[n];
    if (!r) return [base, base];
    const lo = base + this.def.rampLo[n],
      hi = base + this.def.rampHi[n];
    // k: 0 +x, 1 -x, 2 +z, 3 -z. Ramp r rises toward RAMP_DX/DZ[r].
    const [ex, ez] = NEI[k];
    if (ex === RAMP_DX[r] && ez === RAMP_DZ[r]) return [hi, hi];
    if (ex === -RAMP_DX[r] && ez === -RAMP_DZ[r]) return [lo, lo];
    return [NaN, NaN]; // a side edge
  }
  private buildGraph(): void {
    const { W, H, WH, levels, def, adj } = this;
    for (let k = 0; k < levels; k++)
      for (let z = 0; z < H; z++)
        for (let x = 0; x < W; x++) {
          const n = k * WH + z * W + x;
          if (def.solid[n] === 1) continue;
          for (let d = 0; d < 4; d++) {
            const nx = x + NEI[d][0],
              nz = z + NEI[d][1];
            if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
            const [alo, ahi] = this.edge(n, d);
            let best = -1,
              bd = Infinity;
            for (let j = Math.max(0, k - 1); j <= Math.min(levels - 1, k + 1); j++) {
              const m = j * WH + nz * W + nx;
              if (def.solid[m] === 1) continue;
              const [blo, bhi] = this.edge(m, d ^ 1);
              let gap: number;
              if (Number.isNaN(alo) || Number.isNaN(blo)) {
                // Side by side on a ramp: only alongside the same flight (wide stairs).
                if (!(
                  Number.isNaN(alo) &&
                  Number.isNaN(blo) &&
                  def.ramp[n] === def.ramp[m] &&
                  Math.abs(def.rampLo[n] - def.rampLo[m]) < 0.01 &&
                  j === k
                ))
                  continue;
                gap = 0;
              } else gap = Math.max(0, blo - ahi, alo - bhi);
              if (gap <= STEP_UP && gap < bd) {
                bd = gap;
                best = m;
              }
            }
            adj[n * 4 + d] = best;
          }
        }
  }
  /** How high an opaque prop stops shots and sight, metres above its floor (its drawn height: client/src/world.ts drawProp). */
  private propTop(p: Prop): number {
    if (p.type !== 'tank') return PROP_TOP[p.type] ?? 2.4;
    const wid = Math.min(p.w, p.d) * TILE;
    if (p.w !== p.d) {
      const R = Math.min(wid / 2 - 0.15, 1.3);
      return 0.75 + 2 * R + 0.15;
    } // a tanker car
    // An upright tank stops under a ceiling (an indoor floor, or a storey built over it), dome included.
    const lv = p.lv ?? 0,
      def = this.def,
      R = wid / 2 - 0.2;
    let covered = false;
    for (let z = p.z; z < p.z + p.d && !covered; z++)
      for (let x = p.x; x < p.x + p.w && !covered; x++) {
        if (!this.inBounds(x, z)) continue;
        const n = this.node(x, z, lv);
        if (def.floor[n] === F.NONE) continue;
        covered = isIndoor(def.floor[n]) || (lv + 1 < this.levels && !def.air[n + this.WH]);
      }
    const h = covered ? Math.min(9, 2 + wid, CEIL_H - 0.15 - R * 0.3) : Math.min(9, 2 + wid);
    return h + R * 0.3;
  }
  private buildColumns(): void {
    const { H, WH, levels, def } = this;
    const slab = (n: number) => def.floor[n] !== F.NONE; // an upper-storey floor (holes and air have none)
    // How high each prop node stops shots (metres above its floor; the tallest prop on it).
    const propTop = new Float32Array(this.N);
    for (const p of def.props) {
      if (PROP_OPAQUE[p.type] === false) continue; // see-through: stops nothing
      const h = this.propTop(p),
        lv = p.lv ?? 0;
      for (let z = p.z; z < p.z + p.d; z++)
        for (let x = p.x; x < p.x + p.w; x++) {
          if (!this.inBounds(x, z)) continue;
          const n = this.node(x, z, lv);
          propTop[n] = Math.max(propTop[n], h);
        }
    }
    for (let c = 0; c < WH; c++) {
      const o = c * MAXI * 2;
      let m = 0;
      const add = (a: number, b: number) => {
        if (m < MAXI) {
          this.col[o + m * 2] = a;
          this.col[o + m * 2 + 1] = b;
          m++;
        }
      };
      add(-INF_Y, 0); // the ground
      for (let k = 0; k < levels; k++) {
        const n = k * WH + c,
          base = k * STOREY;
        if (k > 0 && slab(n)) add(base - 0.12, base);
        const wall = def.floor[n] === F.NONE && !def.air[n];
        if (wall && (k === 0 || def.wallH[n] > 0)) {
          // A wall stack: up to the floor above it if one was carved there, else as tall as the sky.
          // Walls stacked on top (auto or authored) are part of the same stack.
          let top = INF_Y,
            stackTop = def.wallH[n],
            j = k + 1;
          for (; j < levels; j++) {
            const u = j * WH + c;
            if (def.floor[u] === F.NONE && !def.air[u]) {
              stackTop = Math.max(stackTop, def.wallH[u]);
              continue;
            }
            if (slab(u)) top = j * STOREY; // a roof or upper storey built on it
            // Under open air a wall stops at its drawn top (client/src/worldkit.ts storeysOf): you see and
            // shoot over a low roof, a fence or a stair rail, from beside it or from higher up.
            else top = Math.min(stackTop, j * STOREY);
            break;
          }
          // A stack that runs up through the top storey stops at its drawn top too (a roof parapet), on
          // multi-storey maps; flat maps keep sky-high walls.
          if (j === levels && levels > 1) top = stackTop;
          // A wall face beside an indoor floor is drawn up to that room's ceiling (client/src/arch.ts),
          // however low the wall: from inside it is a solid room wall (Bertha's car in ch3).
          if (top < INF_Y) {
            const cx = c % this.W,
              cz = (c / this.W) | 0;
            for (let i = k; i < Math.min(j, levels); i++) {
              for (const [ex, ez] of NEI) {
                const x = cx + ex,
                  z = cz + ez;
                if (this.inBounds(x, z) && isIndoor(def.floor[i * WH + z * this.W + x])) {
                  top = Math.max(top, i * STOREY + CEIL_H);
                  break;
                }
              }
            }
          }
          add(base, top);
        } else if (!wall && def.propCell[n] && def.opaque[n]) add(base, base + (propTop[n] || 2.4));
        // Indoor ceiling with nothing built on top: a roof at CEIL_H.
        if (isIndoor(def.floor[n]) && !def.ramp[n] && (k === levels - 1 || !slab(n + WH)))
          add(base + CEIL_H, base + CEIL_H + 0.3);
      }
      this.colN[c] = m;
    }
    void H;
  }
}
