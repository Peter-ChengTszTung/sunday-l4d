// Static "does it look right" checks for a built chapter: the classes of defect human review of screenshots keeps
// finding (props turned the wrong way or jammed into their surroundings, machines that look usable but aren't,
// buildings standing on roads, rough joins between road types, burst-room doors that don't belong to their building).
// Every finding carries the tile (and storey) to look at. validateChapter (shared/validate.ts) reports them as
// warnings; scripts/check-look.ts self-tests each kind on planted defects and prints per-chapter counts.
//
// The prop front conventions mirror the client renderer (client/src/world.ts drawProp, client/src/proplooks.ts
// faceOut, client/src/blueprints/render.ts drawBlueprint/faceOpenYaw); shared/ stays dependency-free, so the
// blueprint facts are copied into FACE_OPEN_LOOKS / AXIS_Z_LOOKS / AXIS_X_LOOKS / ROUND_LOOKS below and
// scripts/check-look.ts cross-checks them against the client registry.
//
// What each kind checks (and leaves to visual review):
// - orient: a model drawn across its own non-square footprint (its rot lays its length the other way); a bench, desk,
//   counter, shelf, terminal, billboard or machine whose front looks at a wall with open floor behind it (with or
//   without rot: the renderer's own open-side pick is replayed); a car/van/bus/truck lying across a straight road's
//   lanes or across its parking bay. Not: whether a sign is readable from the route, diagonal rots, skins that
//   change a blueprint's shape.
// - fit: a footprint on a doorway, on the tile in front of a door or look-alike, on stairs, over air (not on a roof),
//   in a wall, inside a polyBuilding, in water, over another prop's footprint (posts on a rail line allowed), or a
//   non-vehicle, non-barrier prop in a driving lane (Dual-Grid carriageway or a straight grid road >= 5 wide).
// - dead-prop: an objective-machine type (bare, or a look that still reads as a device) with no obj pickup on it, or
//   with one no step uses; only on levels whose quest uses machines.
// - road-overlap: polyBuildings over asphalt or road markings, building walls inside painted Dual-Grid asphalt, walls
//   inside a spline road's asphalt, markings under walls, in water or painted off the road.
// - road-joint: painted Dual-Grid asphalt over floor carved as something else, grid asphalt under a Dual-Grid road's
//   painted sidewalk band (a join without a matching shape), square jogs and width steps in a straight road's
//   cross-section, sidewalks that run into a wall beside a road that carries on, medians that stop mid-road.
//   Not: auto-painted lane dashes, curb heights, how a curve looks.
// - burst-door (real side doors and look-alikes alike, so no tell): no wall for a jamb, a fence/hedge/rock/scrap wall,
//   a wall lower than the door frame, a face onto a wall or water, shopfront glass on its wall line, a look-alike on a
//   free-standing wall; for a real room: inside a polyBuilding, over two area styles, walled by another building's
//   facade or by fence/rock.
import { STOREY } from './constants';
import { inDualShape } from './dual-grid';
import {
  F,
  WALL,
  RAMP_DX,
  RAMP_DZ,
  isIndoor,
  pointInPoly,
  propUnits,
  type Level,
  type Prop,
  type PropType,
  type RampDir,
  type Rect,
  type RoadMarking,
} from './level';

export type LookKind =
  | 'orient'
  | 'fit'
  | 'dead-prop'
  | 'road-overlap'
  | 'road-joint'
  | 'burst-door';
export interface LookFinding {
  kind: LookKind;
  /** Tile coordinates and storey of the defect (where a reviewer should look). */
  x: number;
  z: number;
  lv: number;
  /** One line, starting with what is wrong, naming the prop type/look, door id or road, e.g. "bench faces the wall it backs onto". */
  msg: string;
}

/**
 * Blueprint looks with `faceOpen: true` (client/src/blueprints) and proplooks.ts looks drawn through `faceOut()`:
 * their front (local -z) looks along `rot` (0 = +z), or without one toward the more open side; their length runs
 * along local x, across the front. scripts/check-look.ts keeps the blueprint part of this list in step.
 */
export const FACE_OPEN_LOOKS: ReadonlySet<string> = new Set([
  // Blueprints (faceOpen).
  'vending_kit',
  'desk_kit',
  'counter_kit',
  'shelf_kit',
  'console_kit',
  'bench_kit',
  'market_stall_kit',
  'lantern_arch_kit',
  'guard_post_kit',
  'field_cot_kit',
  'floodlight_tower_kit',
  'tram_shelter_kit',
  'signal_gantry_kit',
  'neon_marquee_kit',
  'rooftop_billboard_kit',
  'rooftop_skyline_kit',
  'waterfront_kit',
  'ticket_booth_kit',
  'rubble_slab_kit',
  'harbor_rail_kit',
  'diner_accent_kit',
  'pizza_oven_kit',
  'laundry_machine_kit',
  'street_furniture_kit',
  'pigeon_loft_kit',
  'ferry_vessel_kit',
  'depot_gantry_kit',
  'snoozle_display_kit',
  'festival_stage_kit',
  'pantry_rack_kit',
  'garage_collapse_kit',
  'raided_fridge_kit',
  'pizzeria_dining_kit',
  'convenience_mart_kit',
  'clothesline_kit',
  'scenic_overlook_kit',
  'garage_shoring_kit',
  'noodle_bar_kit',
  'festival_stage_full_kit',
  'library_furniture_kit',
  'safehouse_refuge_kit',
  'harbor_gazebo_kit',
  'taffy_arcade_kit',
  'sleep_showroom_kit',
  'diner_booth_kit',
  'snacker_raid_kit',
  'signal_interlocking_kit',
  'depot_workshop_kit',
  // proplooks.ts faceOut() looks.
  'dryers',
  'leverframe',
  'souppot',
  'coffee',
  'redbutton',
  'mannequin',
  'bell',
  'lifeguard',
  'bilgepump',
  'snoozle',
]);
/** The proplooks.ts part of FACE_OPEN_LOOKS (not blueprints; check-look.ts leaves these out of its registry cross-check). */
export const FACE_OUT_LOOKS: ReadonlySet<string> = new Set([
  'dryers',
  'leverframe',
  'souppot',
  'coffee',
  'redbutton',
  'mannequin',
  'bell',
  'lifeguard',
  'bilgepump',
  'snoozle',
]);
/** Blueprints without faceOpen: yaw = rot ?? (w > d ? PI/2 : 0), length along local z (as a native prop). */
export const AXIS_Z_LOOKS: ReadonlySet<string> = new Set([
  'van_kit',
  'car_kit',
  'traffic_sign_kit',
  'lantern_post_kit',
  'delivery_scooter_kit',
  'transit_vehicle_kit',
  'dead_shuttle',
  'rail_rolling_stock_kit',
]);

/** Blueprints without faceOpen whose model is long in local x (a pole with its arm across): yaw as AXIS_Z_LOOKS. */
export const AXIS_X_LOOKS: ReadonlySet<string> = new Set(['catenary_pole_kit']);
/**
 * Blueprints whose drawn model is about as wide as it is long (long/short < 1.25 at a 4 m footprint): turning one
 * across its footprint changes little, so the across-footprint check leaves them alone. check-look.ts measures them.
 */
export const ROUND_LOOKS: ReadonlySet<string> = new Set([
  'traffic_sign_kit',
  'lantern_post_kit',
  'guard_post_kit',
  'floodlight_tower_kit',
  'rooftop_skyline_kit',
  'waterfront_kit',
  'diner_accent_kit',
  'pizza_oven_kit',
  'pigeon_loft_kit',
  'harbor_gazebo_kit',
]);

/** Types whose front must look at open floor (furniture you face, machines you read, signs you read). */
const FRONT_TYPES: ReadonlySet<PropType> = new Set<PropType>([
  'bench',
  'desk',
  'counter',
  'shelf',
  'terminal',
  'billboard',
  'gen',
  'radio',
  'lever',
  'battery',
]);
/** Native models (no look) with a front: the machines' panel is at local -z. */
const NATIVE_MACHINES: ReadonlySet<PropType> = new Set<PropType>([
  'gen',
  'radio',
  'lever',
  'terminal',
  'battery',
]);
const VEHICLES: ReadonlySet<PropType> = new Set<PropType>(['car', 'van', 'bus', 'truck']);
/** Vehicle looks that are not road traffic (rail stock, a forklift in a yard, parade floats). */
const OFF_ROAD_VEHICLE_LOOKS: ReadonlySet<string> = new Set([
  'forklift',
  'loco',
  'monorail',
  'float',
  'tram',
]);
/** Props that may stand in a driving lane: vehicles, barriers (cones, jersey barriers, sandbags), and nothing else. */
const LANE_OK: ReadonlySet<PropType> = new Set<PropType>(['car', 'van', 'bus', 'truck', 'barrier']);
const OBJ_TYPES: ReadonlySet<PropType> = new Set<PropType>([
  'gen',
  'radio',
  'lever',
  'terminal',
  'valve',
  'battery',
  'beacon',
]);
/** Looks on an objective-machine type that still read as an interactive device (a console, a key switch, a big red button). */
const USABLE_LOOKS: ReadonlySet<string> = new Set([
  'console_kit',
  'signal_interlocking_kit',
  'ignition',
  'redbutton',
  'bell',
  'filler',
]);
/** Props that belong in water: boats, piers and pilings, an aquarium tank's reef. */
const WATER_OK_TYPES: ReadonlySet<PropType> = new Set<PropType>(['barge', 'pillar']);
const WATER_OK_LOOKS: ReadonlySet<string> = new Set([
  'tankreef',
  'stilt',
  'ferry_vessel_kit',
  'guideway',
]);
/** Side door frame: the least door the renderer draws (client/src/sidedoors.ts DOOR_MIN) and its gap under a low wall top. */
const SIDE_DOOR_MIN = 2.2 + 0.02;
/** A road cross-section this wide or narrower is one road (wider: a plaza, a lot, a junction box). */
const ROAD_MAX_W = 16;

const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const RAMP_OF: Record<RampDir, number> = { '+x': 1, '-x': 2, '+z': 3, '-z': 4 };
const dirName = (dx: number, dz: number): string =>
  dx > 0 ? '+x' : dx < 0 ? '-x' : dz > 0 ? '+z' : '-z';
/** A yaw written as a chapter author would: 0, PI/2, PI, -PI/2 (else radians). */
function rotName(r: number): string {
  let a = Math.atan2(Math.sin(r), Math.cos(r));
  if (Math.abs(a + Math.PI) < 1e-3) a = Math.PI;
  const q = a / (Math.PI / 2);
  if (Math.abs(q - Math.round(q)) < 1e-3)
    return ['-PI/2', '0', 'PI/2', 'PI', 'PI'][Math.round(q) + 1] ?? a.toFixed(2);
  return a.toFixed(2);
}
const propName = (p: Prop): string => `${p.type}${p.look ? ` '${p.look}'` : ''}`;
/** A unit vector snapped to an axis when it is within ~25° of one, else null. */
function cardinal(x: number, z: number): [number, number] | null {
  if (Math.abs(x) > 0.9) return [Math.sign(x), 0];
  if (Math.abs(z) > 0.9) return [0, Math.sign(z)];
  return null;
}

interface Ctx {
  L: Level;
  W: number;
  H: number;
  WH: number;
  levels: number;
  floor: Uint8Array;
  /** Tiles strictly inside a polyBuilding's shell, per node (as LevelBuilder.polyBuilding marks them solid). */
  poly: Uint8Array;
  /** Client-painted Dual-Grid asphalt covering the tile centre (ground.ts), per node; on the ground it includes walls. */
  dualAsphalt: Uint8Array;
  /** Painted Dual-Grid sidewalk band or asphalt (the pad-0 shape) covering the tile centre, per node. */
  dualWalk: Uint8Array;
  /** Dual-Grid layer index + 1 of the painted asphalt at a node (0: none). */
  dualOf: Int16Array;
  /** Prop index + 1 per node (the first prop that claims it). */
  propAt: Int32Array;
  inb(x: number, z: number): boolean;
  node(x: number, z: number, lv: number): number;
  /** Building mass: out of the map, an uncarved wall (not air), or inside a polyBuilding. Props, water and air are not walls. */
  wall(x: number, z: number, lv: number): boolean;
  /** Floor you could stand on or look across (not wall, water, air or a polyBuilding); props count as floor here. */
  open(x: number, z: number, lv: number): boolean;
  /** The renderer's notion of "not wall" (world.ts isWall): floor carved, or upstairs air. */
  rOpen(x: number, z: number, lv: number): boolean;
  /** Visible asphalt: grid ASPHALT or painted Dual-Grid asphalt. */
  asphalt(x: number, z: number, lv: number): boolean;
}

function makeCtx(L: Level): Ctx {
  const def = L.def,
    W = def.W,
    H = def.H,
    WH = W * H,
    levels = def.levels,
    N = WH * levels;
  const floor = def.floor;
  const poly = new Uint8Array(N);
  for (const pb of def.polyBuildings ?? []) {
    const pts = pb.points;
    if (pts.length < 3) continue;
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (const [x, z] of pts) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    const lv0 = pb.lv ?? 0,
      kMax = Math.min(levels - 1, Math.floor((lv0 * STOREY + pb.height - 0.1) / STOREY));
    for (let tz = Math.max(0, Math.floor(minZ)); tz <= Math.min(H - 1, Math.floor(maxZ)); tz++)
      for (let tx = Math.max(0, Math.floor(minX)); tx <= Math.min(W - 1, Math.floor(maxX)); tx++) {
        if (!(
          pointInPoly(tx + 0.02, tz + 0.02, pts) &&
          pointInPoly(tx + 0.98, tz + 0.02, pts) &&
          pointInPoly(tx + 0.98, tz + 0.98, pts) &&
          pointInPoly(tx + 0.02, tz + 0.98, pts)
        ))
          continue;
        for (let k = lv0; k <= kMax; k++) poly[k * WH + tz * W + tx] = 1;
      }
  }
  // Painted Dual-Grid asphalt, as client/src/ground.ts fills it (pad = -min(S * 0.35, max(0.5, margin))), minus the
  // tiles its clip leaves out (water, indoor floors, a round plaza's sidewalk island, upstairs walls).
  const dualAsphalt = new Uint8Array(N);
  const dualOf = new Int16Array(N);
  const dualWalk = new Uint8Array(N);
  const roundZones = (def.surfaceZones ?? []).filter((z) => z.round);
  for (const [li, dr] of (def.dualRoads ?? []).entries()) {
    if (dr.lv < 0 || dr.lv >= levels) continue;
    const S = dr.cellSize,
      pad = -Math.min(S * 0.35, Math.max(0.5, dr.sidewalkMargin));
    const cell = (r: number, c: number) =>
      r >= 0 && r < dr.rows && c >= 0 && c < dr.cols && dr.cells[r * dr.cols + c] === 1;
    const x0 = Math.max(0, Math.floor(dr.ox - S)),
      x1 = Math.min(W - 1, Math.ceil(dr.ox + (dr.cols + 1) * S)),
      z0 = Math.max(0, Math.floor(dr.oz - S)),
      z1 = Math.min(H - 1, Math.ceil(dr.oz + (dr.rows + 1) * S));
    for (let tz = z0; tz <= z1; tz++)
      for (let tx = x0; tx <= x1; tx++) {
        const n = dr.lv * WH + tz * W + tx,
          f = floor[n];
        if (f === F.WATER || isIndoor(f)) continue;
        if (dr.lv > 0 && f === F.NONE) continue;
        if (
          f === F.SIDEWALK &&
          roundZones.some(
            (rz) => rz.lv === dr.lv && tx >= rz.x0 && tx <= rz.x1 && tz >= rz.z0 && tz <= rz.z1,
          )
        )
          continue;
        const px = tx + 0.5,
          pz = tz + 0.5,
          dc = Math.floor((px - dr.ox) / S - 0.5),
          drr = Math.floor((pz - dr.oz) / S - 0.5);
        const mask =
          (cell(drr, dc) ? 1 : 0) |
          (cell(drr, dc + 1) ? 2 : 0) |
          (cell(drr + 1, dc + 1) ? 4 : 0) |
          (cell(drr + 1, dc) ? 8 : 0);
        if (!mask) continue;
        const lx = px - (dr.ox + (dc + 0.5) * S),
          lz = pz - (dr.oz + (drr + 0.5) * S);
        if (inDualShape(lx, lz, S, mask, 0)) {
          dualWalk[n] = 1;
          if (!dualOf[n]) dualOf[n] = -(li + 1);
        }
        if (inDualShape(lx, lz, S, mask, pad)) {
          dualAsphalt[n] = 1;
          if (dualOf[n] <= 0) dualOf[n] = li + 1;
        }
      }
  }
  const propAt = new Int32Array(N);
  def.props.forEach((p, i) => {
    const lv = p.lv ?? 0;
    for (let z = p.z; z < p.z + p.d; z++)
      for (let x = p.x; x < p.x + p.w; x++) {
        if (x < 0 || z < 0 || x >= W || z >= H) continue;
        const n = lv * WH + z * W + x;
        if (!propAt[n]) propAt[n] = i + 1;
      }
  });
  const inb = (x: number, z: number) => x >= 0 && z >= 0 && x < W && z < H;
  const node = (x: number, z: number, lv: number) => lv * WH + z * W + x;
  return {
    L,
    W,
    H,
    WH,
    levels,
    floor,
    poly,
    dualAsphalt,
    dualOf,
    dualWalk,
    propAt,
    inb,
    node,
    wall(x, z, lv) {
      if (!inb(x, z)) return true;
      const n = node(x, z, lv);
      return (floor[n] === F.NONE && !def.air[n]) || poly[n] === 1;
    },
    open(x, z, lv) {
      if (!inb(x, z)) return false;
      const n = node(x, z, lv),
        f = floor[n];
      return f !== F.NONE && f !== F.WATER && !poly[n] && !def.air[n];
    },
    rOpen(x, z, lv) {
      if (!inb(x, z)) return false;
      const n = node(x, z, lv);
      return floor[n] !== F.NONE || (lv > 0 && def.air[n] === 1);
    },
    asphalt(x, z, lv) {
      if (!inb(x, z)) return false;
      const n = node(x, z, lv);
      return floor[n] === F.ASPHALT || (dualAsphalt[n] === 1 && floor[n] !== F.NONE);
    },
  };
}

/** Tiles just outside a prop's footprint on side (dx, dz). */
function sideRow(p: Prop, dx: number, dz: number): [number, number][] {
  // (Units of a repeat prop may start mid-tile: work in whole tiles.)
  const x0 = Math.floor(p.x),
    z0 = Math.floor(p.z),
    x1 = Math.ceil(p.x + p.w) - 1,
    z1 = Math.ceil(p.z + p.d) - 1;
  const out: [number, number][] = [];
  if (dx) for (let z = z0; z <= z1; z++) out.push([dx > 0 ? x1 + 1 : x0 - 1, z]);
  else for (let x = x0; x <= x1; x++) out.push([x, dz > 0 ? z1 + 1 : z0 - 1]);
  return out;
}

interface Facing {
  /** World direction its front looks (unit, may be off-axis), or null when it has no front. */
  front: [number, number] | null;
  /** World direction of the drawn model's length, or null when it has none we know. */
  axis: [number, number] | null;
  /** The rot that would turn it to face the other way (for messages). */
  flipRot: number;
  /** Whether the front came from the renderer's own open-side pick (no rot). */
  auto: boolean;
}

/** How the client draws `p` (a single unit; see propUnits): which way its front looks and its length runs. */
function facingOf(c: Ctx, p: Prop): Facing {
  const lv = p.lv ?? 0;
  const look = p.look;
  if (look && FACE_OPEN_LOOKS.has(look)) {
    // Front local -z under yaw Y is world -(sin Y, cos Y); length (local x) is (cos Y, -sin Y).
    let Y: number;
    if (p.rot !== undefined) Y = p.rot + Math.PI;
    else if (FACE_OUT_LOOKS.has(look)) {
      // proplooks.ts openSide() / faceOut().
      let a = 0,
        b = 0;
      if (p.w >= p.d)
        for (let x = p.x; x < p.x + p.w; x++) {
          if (c.rOpen(x, p.z + p.d, lv)) a++;
          if (c.rOpen(x, p.z - 1, lv)) b++;
        }
      else
        for (let z = p.z; z < p.z + p.d; z++) {
          if (c.rOpen(p.x + p.w, z, lv)) a++;
          if (c.rOpen(p.x - 1, z, lv)) b++;
        }
      const s = a > b ? 1 : b > a ? -1 : 0;
      Y = p.w >= p.d ? (s < 0 ? 0 : Math.PI) : s < 0 ? Math.PI / 2 : -Math.PI / 2;
    } else Y = faceOpenYaw(c, p, lv);
    const front: [number, number] = [-Math.sin(Y), -Math.cos(Y)];
    return {
      front,
      axis: [Math.cos(Y), -Math.sin(Y)],
      flipRot: Math.atan2(-front[0], -front[1]),
      auto: p.rot === undefined,
    };
  }
  const ry = p.rot ?? (p.w > p.d ? Math.PI / 2 : 0);
  const along: [number, number] = [Math.sin(ry), Math.cos(ry)];
  if (look && AXIS_Z_LOOKS.has(look))
    return { front: null, axis: along, flipRot: ry + Math.PI, auto: false };
  if (look && AXIS_X_LOOKS.has(look))
    return { front: null, axis: [Math.cos(ry), -Math.sin(ry)], flipRot: ry + Math.PI, auto: false };
  if (look && look !== 'wakeup') return { front: null, axis: null, flipRot: 0, auto: false };
  if (p.type === 'billboard') {
    const face = p.rot ?? (p.w > p.d ? 0 : Math.PI / 2);
    return {
      front: [Math.sin(face), Math.cos(face)],
      axis: [Math.cos(face), -Math.sin(face)],
      flipRot: face + Math.PI,
      auto: p.rot === undefined,
    };
  }
  if (p.type === 'bench')
    // Backrest at local +x: the seat looks along local -x, world (-cos ry, sin ry).
    return {
      front: [-Math.cos(ry), Math.sin(ry)],
      axis: along,
      flipRot: ry + Math.PI,
      auto: p.rot === undefined,
    };
  if (NATIVE_MACHINES.has(p.type))
    return {
      front: [-along[0], -along[1]],
      axis: along,
      flipRot: ry + Math.PI,
      auto: p.rot === undefined,
    };
  return { front: null, axis: along, flipRot: ry, auto: false };
}

/** client/src/blueprints/render.ts faceOpenYaw, with the renderer's open test. */
function faceOpenYaw(c: Ctx, p: Prop, lv: number): number {
  const open = (x: number, z: number) => c.rOpen(x, z, lv);
  if (p.w === p.d) {
    const oS = open(p.x, p.z + 1),
      oN = open(p.x, p.z - 1),
      oE = open(p.x + 1, p.z),
      oW = open(p.x - 1, p.z);
    if (!oN && oS) return Math.PI;
    if (!oS && oN) return 0;
    if (!oW && oE) return -Math.PI / 2;
    if (!oE && oW) return Math.PI / 2;
    return Math.PI;
  }
  let a = 0,
    b = 0;
  if (p.w > p.d) {
    for (let x = p.x; x < p.x + p.w; x++) {
      if (open(x, p.z + p.d)) a++;
      if (open(x, p.z - 1)) b++;
    }
    return b > a ? 0 : Math.PI;
  }
  for (let z = p.z; z < p.z + p.d; z++) {
    if (open(p.x + p.w, z)) a++;
    if (open(p.x - 1, z)) b++;
  }
  return b > a ? Math.PI / 2 : -Math.PI / 2;
}

/** Run of tiles satisfying `ok` through (x, z) along (dx, dz), both ways, capped at `cap` each way. */
function runLen(
  ok: (x: number, z: number) => boolean,
  x: number,
  z: number,
  dx: number,
  dz: number,
  cap = 60,
): [number, number] {
  let a = 0,
    b = 0;
  while (a < cap && ok(x - dx * (a + 1), z - dz * (a + 1))) a++;
  while (b < cap && ok(x + dx * (b + 1), z + dz * (b + 1))) b++;
  return [a, b];
}

/** The axis a road runs along at (x, z), or null where the asphalt is not one clear road (a junction, a lot, a plaza). */
function roadAxisAt(c: Ctx, x: number, z: number, lv: number): 'x' | 'z' | null {
  const ok = (xx: number, zz: number) => c.asphalt(xx, zz, lv);
  if (!ok(x, z)) return null;
  // Inside a Dual-Grid road: read the macro cells (a straight run of 3+ cells, at most 2 across).
  for (const dr of c.L.def.dualRoads ?? []) {
    if (dr.lv !== lv) continue;
    const S = dr.cellSize,
      col = Math.floor((x - dr.ox) / S),
      row = Math.floor((z - dr.oz) / S);
    const cell = (r: number, cc: number) =>
      r >= 0 && r < dr.rows && cc >= 0 && cc < dr.cols && dr.cells[r * dr.cols + cc] === 1;
    if (!cell(row, col)) continue;
    const run = (dr0: number, dc0: number) => {
      let a = 0,
        b = 0;
      while (cell(row - dr0 * (a + 1), col - dc0 * (a + 1))) a++;
      while (cell(row + dr0 * (b + 1), col + dc0 * (b + 1))) b++;
      return a + b + 1;
    };
    const along = run(0, 1),
      down = run(1, 0);
    // Straight: the neighbours along the run have the same cells across it (not a bend, a dogleg or a junction).
    const same = (dr0: number, dc0: number) => {
      for (let k = -2; k <= 2; k++)
        for (const s of [-1, 1]) {
          const r0 = row + (dc0 ? k : 0),
            c0 = col + (dr0 ? k : 0);
          if (cell(r0, c0) !== cell(r0 + dr0 * s, c0 + dc0 * s)) return false;
        }
      return true;
    };
    if (along >= 3 && down <= 2 && same(0, 1)) return 'x';
    if (down >= 3 && along <= 2 && same(1, 0)) return 'z';
    return null;
  }
  // A grid road: a long straight cross-section that stays the same width a few tiles either way.
  const [ax, bx] = runLen(ok, x, z, 1, 0),
    [az, bz] = runLen(ok, x, z, 0, 1);
  const rx = ax + bx + 1,
    rz = az + bz + 1;
  const steady = (axis: 'x' | 'z', w: number) => {
    for (const s of [-4, 4]) {
      const xx = axis === 'x' ? x + s : x,
        zz = axis === 'z' ? z + s : z;
      if (!ok(xx, zz)) return false;
      const [a, b] = axis === 'x' ? runLen(ok, xx, zz, 0, 1) : runLen(ok, xx, zz, 1, 0);
      if (Math.abs(a + b + 1 - w) > 1) return false;
    }
    return true;
  };
  // (At least 5 across: a 3-tile service alley is no driving road; roads.ts streets are 6, avenues 11.)
  if (rx >= 2.5 * rz && rz >= 5 && rz <= ROAD_MAX_W && rx >= 12 && steady('x', rz)) return 'x';
  if (rz >= 2.5 * rx && rx >= 5 && rx <= ROAD_MAX_W && rz >= 12 && steady('z', rx)) return 'z';
  return null;
}
/** Nodes painted as parking bays. */
function parkingBays(c: Ctx): Uint8Array {
  const out = new Uint8Array(c.WH * c.levels);
  for (const m of c.L.def.roadMarkings ?? [])
    if (m.kind === 'parking_bay')
      for (const [x, z] of markingTiles(m)) if (c.inb(x, z)) out[c.node(x, z, m.lv)] = 1;
  return out;
}
/** A tile of a driving lane: Dual-Grid carriageway, or a clear grid road (not a parking bay). */
function laneAt(c: Ctx, x: number, z: number, lv: number, bays: Uint8Array): boolean {
  const n = c.node(x, z, lv);
  if (c.floor[n] !== F.ASPHALT || bays[n]) return false;
  return c.dualAsphalt[n] === 1 || roadAxisAt(c, x, z, lv) !== null;
}

// ---------------------------------------------------------------------------------------------------------------
// orient
// ---------------------------------------------------------------------------------------------------------------
function checkOrient(c: Ctx, out: LookFinding[]): void {
  const def = c.L.def;
  for (const p0 of def.props) {
    const lv = p0.lv ?? 0;
    const units = propUnits(p0);
    for (const p of units) {
      const f = facingOf(c, p);
      // Units of a repeat prop carry the turn propUnits gave them: whether the author set one is the whole prop's.
      if (p0.rot === undefined && units.length > 1) f.auto = true;
      const px = Math.floor(p.x),
        pz = Math.floor(p.z);
      // 1. A model turned across its own footprint (non-square, a rot that lays its length the other way).
      if (
        p.rot !== undefined &&
        f.axis &&
        p.w !== p.d &&
        units.length === 1 &&
        !(p.look && ROUND_LOOKS.has(p.look))
      ) {
        const ax = cardinal(f.axis[0], f.axis[1]);
        const longX = p.w > p.d;
        if (ax && (ax[0] !== 0) !== longX) {
          out.push({
            kind: 'orient',
            x: px,
            z: pz,
            lv,
            msg: `${propName(p)} ${p.w}x${p.d} is drawn across its footprint: rot ${rotName(p.rot)} lays its length along ${ax[0] ? 'x' : 'z'} but the footprint is long in ${longX ? 'x' : 'z'}`,
          });
          continue;
        }
      }
      // 2. Front against a wall, back to the open floor.
      if (f.front && FRONT_TYPES.has(p.type)) {
        const fr = cardinal(f.front[0], f.front[1]);
        if (!fr) continue;
        const depth = p.type === 'billboard' ? 3 : 1;
        let fw = 0,
          fn = 0,
          bo = 0,
          bn = 0;
        for (let k = 0; k < depth; k++) {
          for (const [x, z] of sideRow(p, fr[0], fr[1])) {
            fn++;
            if (c.wall(x + fr[0] * k, z + fr[1] * k, lv)) fw++;
          }
        }
        for (const [x, z] of sideRow(p, -fr[0], -fr[1])) {
          bn++;
          if (c.open(x, z, lv)) bo++;
        }
        if (fn && fw >= fn * 0.75 && bo >= bn * 0.5) {
          const what =
            p.type === 'billboard'
              ? 'faces'
              : NATIVE_MACHINES.has(p.type) && !p.look
                ? 'turns its panel to'
                : 'faces';
          out.push({
            kind: 'orient',
            x: px,
            z: pz,
            lv,
            msg: `${propName(p)} ${what} the wall on its ${dirName(fr[0], fr[1])} side with open floor behind it${f.auto ? ' (no rot: the renderer picked that side)' : ''}; turn it round (rot ${rotName(f.flipRot)})`,
          });
          continue;
        }
      }
      // 3. Vehicles parked across the lanes.
      if (
        VEHICLES.has(p.type) &&
        !(p.look && OFF_ROAD_VEHICLE_LOOKS.has(p.look)) &&
        p.w !== p.d &&
        units.length === 1
      ) {
        const cx = Math.floor(p.x + p.w / 2 - 0.01),
          cz = Math.floor(p.z + p.d / 2 - 0.01);
        const longX = p.w > p.d;
        const bay = def.roadMarkings?.find(
          (m) =>
            m.kind === 'parking_bay' &&
            m.lv === lv &&
            cx >= Math.min(m.x0, m.x1) &&
            cx <= Math.max(m.x0, m.x1) &&
            cz >= Math.min(m.z0, m.z1) &&
            cz <= Math.max(m.z0, m.z1),
        );
        if (bay && bay.kind === 'parking_bay') {
          const bayX = bay.open === '+x' || bay.open === '-x';
          if (bayX !== longX)
            out.push({
              kind: 'orient',
              x: px,
              z: pz,
              lv,
              msg: `${propName(p)} ${p.w}x${p.d} lies across its parking bay (bay opens ${bay.open}, car long in ${longX ? 'x' : 'z'})`,
            });
          continue;
        }
        // Along a road: the axis must agree at both ends of the car too (not a junction, not a bend).
        const ra = roadAxisAt(c, cx, cz, lv);
        if (!ra || (ra === 'x') === longX) continue;
        const e0 = longX ? roadAxisAt(c, p.x, cz, lv) : roadAxisAt(c, cx, p.z, lv),
          e1 = longX ? roadAxisAt(c, p.x + p.w - 1, cz, lv) : roadAxisAt(c, cx, p.z + p.d - 1, lv);
        if (e0 !== ra || e1 !== ra) continue;
        // A deliberate roadblock spans the carriageway with its neighbours: skip when props cover most of the cross-section.
        const ok = (xx: number, zz: number) => c.asphalt(xx, zz, lv);
        const [a, b] = ra === 'x' ? runLen(ok, cx, cz, 0, 1) : runLen(ok, cx, cz, 1, 0);
        let blocked = 0;
        for (let k = -a; k <= b; k++) {
          const xx = ra === 'x' ? cx : cx + k,
            zz = ra === 'x' ? cz + k : cz;
          if (c.propAt[c.node(xx, zz, lv)]) blocked++;
        }
        if (blocked >= (a + b + 1) * 0.6) continue;
        out.push({
          kind: 'orient',
          x: px,
          z: pz,
          lv,
          msg: `${propName(p)} ${p.w}x${p.d} is parked across the lanes of a road running along ${ra} (turn it to lie along the road)`,
        });
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// fit
// ---------------------------------------------------------------------------------------------------------------
/** The tiles in front of a door: both ends of its passage, or only its face side for side doors and look-alikes. */
function doorApproach(c: Ctx, r: Rect, lv: number, face?: RampDir): [number, number][] {
  let dx: number, dz: number;
  if (face) {
    dx = RAMP_DX[RAMP_OF[face]];
    dz = RAMP_DZ[RAMP_OF[face]];
  } else {
    const wide = r.x1 - r.x0,
      deep = r.z1 - r.z0;
    if (wide > deep) {
      dx = 0;
      dz = 1;
    } else if (deep > wide) {
      dx = 1;
      dz = 0;
    } else {
      // A square door: the passage runs between the open sides.
      const ox = c.open(r.x0 - 1, r.z0, lv) && c.open(r.x1 + 1, r.z0, lv);
      dx = ox ? 1 : 0;
      dz = ox ? 0 : 1;
    }
  }
  const out: [number, number][] = [];
  const sides = face ? [1] : [1, -1];
  for (const s of sides) {
    const ex = dx * s,
      ez = dz * s;
    if (ex) for (let z = r.z0; z <= r.z1; z++) out.push([ex > 0 ? r.x1 + 1 : r.x0 - 1, z]);
    else for (let x = r.x0; x <= r.x1; x++) out.push([x, ez > 0 ? r.z1 + 1 : r.z0 - 1]);
  }
  return out;
}

function checkFit(c: Ctx, out: LookFinding[]): void {
  const def = c.L.def;
  const reported = new Set<string>();
  const once = (key: string, f: LookFinding) => {
    if (reported.has(key)) return;
    reported.add(key);
    out.push(f);
  };
  // Door approaches: node -> what it is in front of.
  const approach = new Map<number, string>();
  for (const d of def.doors) {
    if (d.kind === 'boss') continue;
    const burst = def.bursts.find((b) => b.door === d.id);
    const face = d.kind === 'side' ? burst?.face : undefined;
    for (const [x, z] of doorApproach(c, d, d.lv, face))
      if (c.inb(x, z)) approach.set(c.node(x, z, d.lv), `door ${d.id} (${d.kind})`);
  }
  for (const fd of def.fakeDoors)
    for (const [x, z] of doorApproach(c, fd, fd.lv, fd.face))
      if (c.inb(x, z))
        approach.set(c.node(x, z, fd.lv), `the look-alike side door at ${fd.x0},${fd.z0}`);

  const bays = parkingBays(c);
  const onRoof = (x: number, z: number, lv: number) => {
    // An upstairs air tile over a wall whose top is about this storey's floor: the prop sits on a roof.
    if (lv === 0) return false;
    const below = c.node(x, z, lv - 1);
    if (c.floor[below] !== F.NONE || def.air[below]) return false;
    const top = def.wallH[below];
    return top === 0 || top >= lv * STOREY - 0.35;
  };
  /** Posts along a rail or fence line (a bollard, a lamp, a life-ring post on a quay rail) may share its tiles. */
  const postOnRun = (a: Prop, b: Prop) =>
    a.type === 'barrier' &&
    b.w === 1 &&
    b.d === 1 &&
    (b.type === 'beacon' || b.type === 'pillar' || b.type === 'barrel');
  /** A pillar under a deck holds it up (a viaduct pier in the road is structure, not clutter). */
  const holdsDeck = (p: Prop, x: number, z: number, lv: number) =>
    p.type === 'pillar' &&
    lv + 1 < c.levels &&
    !def.air[c.node(x, z, lv + 1)] &&
    c.floor[c.node(x, z, lv + 1)] !== F.NONE;
  def.props.forEach((p, i) => {
    const lv = p.lv ?? 0,
      name = propName(p);
    const at = (x: number, z: number, msg: string, key: string) =>
      once(`${i}:${key}`, { kind: 'fit', x, z, lv, msg });
    let laneTile: [number, number] | null = null;
    for (let z = p.z; z < p.z + p.d; z++)
      for (let x = p.x; x < p.x + p.w; x++) {
        if (!c.inb(x, z)) {
          at(x, z, `${name} hangs off the map`, 'oob');
          continue;
        }
        const n = c.node(x, z, lv),
          f = c.floor[n];
        if (def.doorCell[n] >= 0)
          at(x, z, `${name} stands in the doorway of door ${def.doorCell[n]}`, 'door');
        else if (approach.has(n))
          at(x, z, `${name} blocks the tile in front of ${approach.get(n)}`, 'approach');
        if (def.ramp[n]) at(x, z, `${name} stands on a stair/ramp/ladder tile`, 'ramp');
        if (def.air[n]) {
          if (!onRoof(x, z, lv)) at(x, z, `${name} floats over open air`, 'air');
        } else if (f === F.NONE) at(x, z, `${name} is buried in a wall`, 'wall');
        else if (c.poly[n]) at(x, z, `${name} stands inside a polyBuilding's shell`, 'poly');
        else if (
          f === F.WATER &&
          !WATER_OK_TYPES.has(p.type) &&
          !(p.look && WATER_OK_LOOKS.has(p.look))
        )
          at(x, z, `${name} stands in water`, 'water');
        const owner = c.propAt[n] - 1;
        if (
          owner !== i &&
          owner >= 0 &&
          !postOnRun(p, def.props[owner]) &&
          !postOnRun(def.props[owner], p)
        ) {
          const q = def.props[owner];
          const key = `overlap:${Math.min(i, owner)}:${Math.max(i, owner)}`;
          once(key, {
            kind: 'fit',
            x,
            z,
            lv,
            msg: `${name} overlaps ${propName(q)} at ${q.x},${q.z} (two footprints on one tile)`,
          });
        }
        if (
          !laneTile &&
          !LANE_OK.has(p.type) &&
          !holdsDeck(p, x, z, lv) &&
          !isIndoor(f) &&
          laneAt(c, x, z, lv, bays)
        )
          laneTile = [x, z];
      }
    if (laneTile)
      at(
        laneTile[0],
        laneTile[1],
        `${name} stands in a driving lane (only vehicles and barriers belong on the carriageway)`,
        'lane',
      );
  });
}

// ---------------------------------------------------------------------------------------------------------------
// dead-prop
// ---------------------------------------------------------------------------------------------------------------
function checkDeadProps(c: Ctx, out: LookFinding[]): void {
  const def = c.L.def;
  const used = new Set<number>();
  for (const s of def.steps) {
    if (s.target !== undefined) used.add(s.target);
    if (s.pair) for (const id of s.pair) used.add(id);
  }
  // Judged against the quest: a level whose quest uses no machine at all (a builder's test bed stamping a prefab, a
  // road demo) has nothing to judge its dressing against. Every campaign chapter has machine steps.
  if (!def.steps.some((s) => s.kind === 'use' || s.kind === 'split' || s.kind === 'ride')) return;
  for (const p of def.props) {
    if (!OBJ_TYPES.has(p.type)) continue;
    if (p.look && !USABLE_LOOKS.has(p.look)) continue;
    // A bare beacon is a pole on a plinth (a plaza's flagpole reads the same): only a use point makes it a machine.
    if (p.type === 'beacon' && !p.look) continue;
    const lv = p.lv ?? 0;
    const obj = def.pickups.find(
      (k) =>
        k.kind === 'obj' &&
        Math.floor(k.x / 2) >= p.x &&
        Math.floor(k.x / 2) < p.x + p.w &&
        Math.floor(k.z / 2) >= p.z &&
        Math.floor(k.z / 2) < p.z + p.d &&
        c.L.storeyOf(k.y) === lv,
    );
    if (!obj)
      out.push({
        kind: 'dead-prop',
        x: p.x,
        z: p.z,
        lv,
        msg: `${propName(p)} looks like an objective machine but has no use point (no obj pickup on it): give it a step, or a look that reads as scenery`,
      });
    else if (!used.has(obj.id))
      out.push({
        kind: 'dead-prop',
        x: p.x,
        z: p.z,
        lv,
        msg: `${propName(p)} has a use prompt ("${obj.label ?? ''}", pickup ${obj.id}) but no step uses it`,
      });
  }
}

// ---------------------------------------------------------------------------------------------------------------
// road-overlap
// ---------------------------------------------------------------------------------------------------------------
function markingTiles(m: RoadMarking): [number, number][] {
  if (m.kind === 'lane_arrow') return [[Math.floor(m.x), Math.floor(m.z)]];
  const out: [number, number][] = [];
  for (let z = Math.min(m.z0, m.z1); z <= Math.max(m.z0, m.z1); z++)
    for (let x = Math.min(m.x0, m.x1); x <= Math.max(m.x0, m.x1); x++)
      out.push([Math.floor(x), Math.floor(z)]);
  return out;
}

function checkRoadOverlap(c: Ctx, out: LookFinding[]): void {
  const def = c.L.def;
  // 1. polyBuildings over asphalt (grid or painted) or road markings.
  const markNode = new Uint8Array(c.WH * c.levels);
  for (const m of def.roadMarkings ?? [])
    for (const [x, z] of markingTiles(m)) if (c.inb(x, z)) markNode[c.node(x, z, m.lv)] = 1;
  (def.polyBuildings ?? []).forEach((pb, i) => {
    const pts = pb.points,
      lv = pb.lv ?? 0;
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (const [x, z] of pts) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    let hits = 0,
      fx = -1,
      fz = -1;
    for (let tz = Math.max(0, Math.floor(minZ)); tz <= Math.min(c.H - 1, Math.floor(maxZ)); tz++)
      for (
        let tx = Math.max(0, Math.floor(minX));
        tx <= Math.min(c.W - 1, Math.floor(maxX));
        tx++
      ) {
        if (!pointInPoly(tx + 0.5, tz + 0.5, pts)) continue;
        const n = c.node(tx, tz, lv);
        if (c.floor[n] === F.ASPHALT || c.dualAsphalt[n] || markNode[n]) {
          if (!hits) {
            fx = tx;
            fz = tz;
          }
          hits++;
        }
      }
    if (hits)
      out.push({
        kind: 'road-overlap',
        x: fx,
        z: fz,
        lv,
        msg: `polyBuilding #${i}${pb.tag ? ` (${pb.tag})` : ''} stands on the road: ${hits} tile(s) of asphalt or road marking under its shell`,
      });
  });
  // 2. Grid building walls inside the painted Dual-Grid asphalt (a building stamped over the road after it was laid).
  for (let lv = 0; lv < c.levels; lv++) {
    const seen = new Uint8Array(c.WH);
    for (let z = 0; z < c.H; z++)
      for (let x = 0; x < c.W; x++) {
        const n = c.node(x, z, lv);
        if (seen[z * c.W + x] || !isRoadWall(c, n)) continue;
        // Flood the component of wall tiles over painted asphalt.
        const q = [z * c.W + x];
        seen[z * c.W + x] = 1;
        let count = 0;
        while (q.length) {
          const t = q.pop()!,
            tx = t % c.W,
            tz = (t - tx) / c.W;
          count++;
          for (const [dx, dz] of DIRS) {
            const nx = tx + dx,
              nz = tz + dz;
            if (!c.inb(nx, nz) || seen[nz * c.W + nx] || !isRoadWall(c, c.node(nx, nz, lv)))
              continue;
            seen[nz * c.W + nx] = 1;
            q.push(nz * c.W + nx);
          }
        }
        out.push({
          kind: 'road-overlap',
          x,
          z,
          lv,
          msg: `building wall stands in the painted Dual-Grid road: ${count} wall tile(s) under the asphalt`,
        });
      }
  }
  // 3. Spline roads: walls within the asphalt half-width of the centreline.
  for (const s of def.roadSplines ?? []) {
    const hit = new Set<number>();
    let fx = -1,
      fz = -1;
    for (let i = 0; i + 1 < s.samples.length; i++) {
      const [ax, az] = s.samples[i],
        [bx, bz] = s.samples[i + 1];
      const r = s.asphaltHalfW - 0.5;
      if (r <= 0) continue;
      for (let tz = Math.floor(Math.min(az, bz) - r); tz <= Math.ceil(Math.max(az, bz) + r); tz++)
        for (
          let tx = Math.floor(Math.min(ax, bx) - r);
          tx <= Math.ceil(Math.max(ax, bx) + r);
          tx++
        ) {
          if (!c.inb(tx, tz)) continue;
          if (segDist(tx + 0.5, tz + 0.5, ax, az, bx, bz) > r) continue;
          const n = c.node(tx, tz, s.lv);
          if (!c.wall(tx, tz, s.lv) || def.air[n]) continue;
          if (!hit.size) {
            fx = tx;
            fz = tz;
          }
          hit.add(n);
        }
    }
    if (hit.size)
      out.push({
        kind: 'road-overlap',
        x: fx,
        z: fz,
        lv: s.lv,
        msg: `spline road '${s.id}' runs into buildings: ${hit.size} wall tile(s) inside its asphalt`,
      });
  }
  // 4. Road markings under walls, in water, or off the asphalt.
  for (const m of def.roadMarkings ?? []) {
    let wall = 0,
      off = 0,
      fx = -1,
      fz = -1,
      ox = -1,
      oz = -1,
      offFloor = '';
    const tiles = markingTiles(m);
    for (const [x, z] of tiles) {
      if (!c.inb(x, z)) continue;
      const n = c.node(x, z, m.lv),
        f = c.floor[n];
      if (def.air[n]) continue; // painted over a hole in a deck: nothing to paint on, nothing to see
      if (c.wall(x, z, m.lv) || f === F.WATER) {
        if (!wall) {
          fx = x;
          fz = z;
        }
        wall++;
      } else if (
        m.kind === 'parking_bay'
          ? !(f === F.ASPHALT || f === F.CONCRETE || isIndoor(f) || c.dualAsphalt[n])
          : !(c.asphalt(x, z, m.lv) || f === F.CONCRETE) // (a raised concrete crossing table is road too)
      ) {
        if (!off) {
          ox = x;
          oz = z;
          offFloor = FLOOR_WORD[f] ?? String(f);
        }
        off++;
      }
    }
    const what = m.kind === 'lane_arrow' ? 'lane arrow' : m.kind.replace('_', ' ');
    const at = m.kind === 'lane_arrow' ? `${m.x},${m.z}` : `${m.x0},${m.z0}-${m.x1},${m.z1}`;
    if (wall)
      out.push({
        kind: 'road-overlap',
        x: fx,
        z: fz,
        lv: m.lv,
        msg: `${what} ${at} runs under a wall or into water (${wall} of ${tiles.length} tiles)`,
      });
    else if (off && (m.kind !== 'crosswalk' || off > tiles.length * 0.25))
      out.push({
        kind: 'road-overlap',
        x: ox,
        z: oz,
        lv: m.lv,
        msg: `${what} ${at} is painted off the road onto ${offFloor} (${off} of ${tiles.length} tiles)`,
      });
  }
}
const FLOOR_WORD: Record<number, string> = {
  [F.SIDEWALK]: 'sidewalk',
  [F.GRASS]: 'grass',
  [F.INTERIOR]: 'an interior floor',
  [F.SAFE]: 'a safe-room floor',
  [F.DIRT]: 'dirt',
  [F.CONCRETE]: 'concrete',
  [F.TILES]: 'tiles',
  [F.WOOD]: 'wood',
};
/** A ground building wall the client paints Dual-Grid asphalt under (the road was laid, then a building stamped on it). */
function isRoadWall(c: Ctx, n: number): boolean {
  const def = c.L.def;
  return (
    c.dualAsphalt[n] === 1 &&
    c.floor[n] === F.NONE &&
    !def.air[n] &&
    def.wallKind[n] === WALL.BUILDING
  );
}
function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax,
    vz = bz - az,
    l2 = vx * vx + vz * vz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0;
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}

// ---------------------------------------------------------------------------------------------------------------
// road-joint
// ---------------------------------------------------------------------------------------------------------------
/** Flood the 4-connected component of nodes on storey `lv` passing `ok` from (x, z); marks `seen` (cell index). */
function flood(
  c: Ctx,
  x: number,
  z: number,
  seen: Uint8Array,
  ok: (x: number, z: number) => boolean,
): [number, number][] {
  const out: [number, number][] = [];
  const q = [z * c.W + x];
  seen[z * c.W + x] = 1;
  while (q.length) {
    const t = q.pop()!,
      tx = t % c.W,
      tz = (t - tx) / c.W;
    out.push([tx, tz]);
    for (const [dx, dz] of DIRS) {
      const nx = tx + dx,
        nz = tz + dz;
      if (!c.inb(nx, nz) || seen[nz * c.W + nx] || !ok(nx, nz)) continue;
      seen[nz * c.W + nx] = 1;
      q.push(nz * c.W + nx);
    }
  }
  return out;
}

/** A road cross-section: tiles j0..j1 across row i. */
interface Sec {
  i: number;
  j0: number;
  j1: number;
}
/** Rows a cross-section must hold unchanged on both sides of a step for it to count as a join (not a curve). */
const STEADY = 6;
/** The widest cross-section that is still one road for the join checks (a 4-lane avenue is 11 tiles of asphalt). */
const STEP_MAX_W = 12;
/** How far past a step to look for the old cross-section coming back (then it was a bay or a junction, not a join). */
const RESUME = 12;

function checkRoadJoints(c: Ctx, out: LookFinding[]): void {
  const def = c.L.def;
  // 1. Painted Dual-Grid asphalt over floor the map carved as something else (a plaza, a re-laid sidewalk).
  for (const [li, dr] of (def.dualRoads ?? []).entries()) {
    const lv = dr.lv;
    if (lv < 0 || lv >= c.levels) continue;
    const seen = new Uint8Array(c.WH);
    const ok = (x: number, z: number) => {
      const n = c.node(x, z, lv),
        f = c.floor[n];
      return (
        c.dualOf[n] === li + 1 &&
        c.dualAsphalt[n] === 1 &&
        f !== F.ASPHALT &&
        f !== F.NONE &&
        !c.poly[n]
      );
    };
    for (let z = 0; z < c.H; z++)
      for (let x = 0; x < c.W; x++) {
        if (seen[z * c.W + x] || !ok(x, z)) continue;
        const comp = flood(c, x, z, seen, ok);
        if (comp.length < 2) continue;
        const f = c.floor[c.node(x, z, lv)];
        out.push({
          kind: 'road-joint',
          x,
          z,
          lv,
          msg: `Dual-Grid road '${dr.id}' is painted over ${comp.length} tile(s) of ${FLOOR_WORD[f] ?? 'floor'} the map carved there (the painted road and the walkable floor disagree)`,
        });
      }
  }
  // 2. Grid asphalt under the painted sidewalk band: a grid road meeting the curved Dual-Grid road without a matching
  //    shape (ground.ts paints the band's sidewalk colour and curb over the carriageway).
  for (let lv = 0; lv < c.levels; lv++) {
    const seen = new Uint8Array(c.WH);
    const ok = (x: number, z: number) => {
      const n = c.node(x, z, lv);
      return c.floor[n] === F.ASPHALT && c.dualWalk[n] === 1 && !c.dualAsphalt[n];
    };
    for (let z = 0; z < c.H; z++)
      for (let x = 0; x < c.W; x++) {
        if (seen[z * c.W + x] || !ok(x, z)) continue;
        const comp = flood(c, x, z, seen, ok);
        if (comp.length < 2) continue;
        const li = Math.abs(c.dualOf[c.node(x, z, lv)]) - 1;
        out.push({
          kind: 'road-joint',
          x,
          z,
          lv,
          msg: `grid asphalt meets Dual-Grid road '${def.dualRoads?.[li]?.id ?? '?'}' without a matching shape: its painted sidewalk band and curb cross ${comp.length} tile(s) of carriageway`,
        });
      }
  }
  // 3. Steps in a road's cross-section: a jog sideways or a width change with no taper, on any storey.
  for (let lv = 0; lv < c.levels; lv++)
    for (const axis of ['z', 'x'] as const) scanSteps(c, lv, axis, out);
  // 4. Medians that stop while the road runs on unchanged.
  const marks = def.roadMarkings ?? [];
  for (const m of marks) {
    if (m.kind !== 'median') continue;
    const ok = (x: number, z: number) => c.asphalt(x, z, m.lv);
    const along = m.axis === 'x';
    const line = along ? Math.floor((m.z0 + m.z1) / 2) : Math.floor((m.x0 + m.x1) / 2);
    const ends: [number, number][] = along
      ? [
          [Math.min(m.x0, m.x1), -1],
          [Math.max(m.x0, m.x1), 1],
        ]
      : [
          [Math.min(m.z0, m.z1), -1],
          [Math.max(m.z0, m.z1), 1],
        ];
    for (const [e, s] of ends) {
      const at = (k: number): [number, number] => (along ? [e + s * k, line] : [line, e + s * k]);
      const width = (k: number) => {
        const [x, z] = at(k);
        if (!ok(x, z)) return -1;
        const [a, b] = along ? runLen(ok, x, z, 0, 1) : runLen(ok, x, z, 1, 0);
        return a + b + 1;
      };
      const w0 = width(0);
      let runsOn = w0 > 0;
      for (let k = 1; k <= 4 && runsOn; k++) {
        const w = width(k);
        if (w < 0 || Math.abs(w - w0) > 1) runsOn = false;
        const [x, z] = at(k);
        if (
          marks.some(
            (o) =>
              (o.kind === 'crosswalk' || o.kind === 'stopbar') &&
              o.lv === m.lv &&
              x >= Math.min(o.x0, o.x1) - 1 &&
              x <= Math.max(o.x0, o.x1) + 1 &&
              z >= Math.min(o.z0, o.z1) - 1 &&
              z <= Math.max(o.z0, o.z1) + 1,
          )
        )
          runsOn = false;
      }
      if (runsOn) {
        const [x, z] = at(1);
        out.push({
          kind: 'road-joint',
          x,
          z,
          lv: m.lv,
          msg: `median line ${m.x0},${m.z0}-${m.x1},${m.z1} stops mid-road (the carriageway runs on unchanged past its ${s < 0 ? 'start' : 'end'}, no junction or crossing there)`,
        });
      }
    }
  }
}

/** Cross-section steps of roads running along `axis` on storey `lv` (rows across the road are scanned one by one). */
function scanSteps(c: Ctx, lv: number, axis: 'x' | 'z', out: LookFinding[]): void {
  const rows = axis === 'z' ? c.H : c.W,
    cols = axis === 'z' ? c.W : c.H;
  const tile = (i: number, j: number): [number, number] => (axis === 'z' ? [j, i] : [i, j]);
  const asph = (i: number, j: number) => {
    const [x, z] = tile(i, j);
    return c.asphalt(x, z, lv);
  };
  // Runs per row (any width; only narrow ones become road cross-sections).
  const runs: Sec[][] = [];
  for (let i = 0; i < rows; i++) {
    const r: Sec[] = [];
    for (let j = 0; j < cols;) {
      if (!asph(i, j)) {
        j++;
        continue;
      }
      let k = j;
      while (k + 1 < cols && asph(i, k + 1)) k++;
      r.push({ i, j0: j, j1: k });
      j = k + 1;
    }
    runs.push(r);
  }
  const overl = (a: Sec, b: Sec) => a.j0 <= b.j1 && b.j0 <= a.j1;
  const next = new Map<Sec, Sec>();
  const hasPrev = new Set<Sec>();
  for (let i = 0; i + 1 < rows; i++)
    for (const a of runs[i]) {
      const nb = runs[i + 1].filter((b) => overl(a, b));
      if (nb.length !== 1) continue;
      const b = nb[0];
      if (runs[i].filter((x) => overl(x, b)).length !== 1) continue;
      next.set(a, b);
      hasPrev.add(b);
    }
  const narrow = (s: Sec) => s.j1 - s.j0 + 1 >= 3 && s.j1 - s.j0 + 1 <= STEP_MAX_W;
  const same = (a: Sec, b: Sec) => a.j0 === b.j0 && a.j1 === b.j1;
  for (let i = 0; i < rows; i++)
    for (const head of runs[i]) {
      if (hasPrev.has(head)) continue;
      const chain: Sec[] = [head];
      for (let s = next.get(head); s; s = next.get(s)) chain.push(s);
      for (let k = STEADY - 1; k + 1 < chain.length; k++) {
        const a = chain[k],
          b = chain[k + 1];
        if (same(a, b) || !narrow(a) || !narrow(b)) continue;
        let steady = true;
        for (let t = 1; t < STEADY && steady; t++) steady = same(chain[k - t], a);
        if (!steady) continue;
        // How long the new cross-section holds, and what follows it.
        let m = k + 1;
        while (m + 1 < chain.length && same(chain[m + 1], b)) m++;
        const held = m - k;
        let end = b,
          dogleg = false;
        if (held < STEADY) {
          // Short: a square dogleg if the next cross-section is about the old width and then holds; else a bay, a side
          // road or a dead end's turn.
          const e = chain[m + 1];
          if (!e || !narrow(e) || Math.abs(e.j1 - e.j0 - (a.j1 - a.j0)) > 2) continue;
          let n = m + 1;
          while (n + 1 < chain.length && same(chain[n + 1], e)) n++;
          if (n - m < STEADY) continue;
          end = e;
          dogleg = true;
        } else {
          // The old cross-section coming back soon after: a bay or a side road, not a join.
          let local = false;
          for (let t = m + 1; t < Math.min(chain.length, k + 1 + RESUME) && !local; t++)
            local = same(chain[t], a);
          if (local) continue;
        }
        const dc = (end.j0 + end.j1 - a.j0 - a.j1) / 2,
          wa = a.j1 - a.j0 + 1,
          wb = end.j1 - end.j0 + 1;
        const jog = dogleg
          ? Math.abs(dc) >= 1
          : Math.abs(dc) >= 1 && Math.sign(b.j0 - a.j0) === Math.sign(b.j1 - a.j1);
        if (dogleg) k = m;
        if (!jog && Math.abs(wb - wa) < 2) continue;
        const [x, z] = tile(b.i, Math.round((b.j0 + b.j1) / 2));
        const [ax, az] = tile(a.i, Math.round((a.j0 + a.j1) / 2));
        const dualA = c.dualOf[c.node(ax, az, lv)] > 0,
          dualB = c.dualOf[c.node(x, z, lv)] > 0;
        const where =
          dualA !== dualB
            ? ' where the Dual-Grid road meets a grid road'
            : dualA
              ? ' on the Dual-Grid road'
              : '';
        const across = axis === 'z' ? 'x' : 'z';
        out.push({
          kind: 'road-joint',
          x,
          z,
          lv,
          msg: jog
            ? `road running along ${axis} jogs ${Math.abs(dc)} tile(s) toward ${dc > 0 ? '+' : '-'}${across}${where} with no taper${dogleg ? ' (a square dogleg)' : ''} (width ${wa} -> ${wb})`
            : `road running along ${axis} ${wb > wa ? 'widens' : 'narrows'} from ${wa} to ${wb} tiles in one step${where} (no taper)`,
        });
      }
      // Sidewalks ending into a wall alongside a steady stretch.
      // (The sidewalk must run 5 tiles along the road first, so a crossing street's corner sidewalk is not a strip.)
      for (let k = 4; k + 5 < chain.length; k++) {
        const a = chain[k];
        if (!narrow(a)) continue;
        let steady = true;
        for (let t = -4; t <= 5 && steady; t++) steady = same(chain[k + t], a);
        if (!steady) continue;
        for (const [j, side] of [
          [a.j0 - 1, '-'],
          [a.j1 + 1, '+'],
        ] as const) {
          const kindAt = (ii: number) => {
            const [x, z] = tile(ii, j);
            if (!c.inb(x, z)) return 'wall';
            if (c.wall(x, z, lv)) return 'wall';
            const n = c.node(x, z, lv);
            return c.floor[n] === F.SIDEWALK && c.L.def.doorCell[n] < 0 ? 'walk' : 'other';
          };
          const span = (from: number, n: number) =>
            Array.from({ length: n }, (_, t) => kindAt(a.i + from + t));
          const flip =
            span(-4, 5).every((v) => v === 'walk') && span(1, 3).every((v) => v === 'wall')
              ? 1
              : span(-2, 3).every((v) => v === 'wall') && span(1, 5).every((v) => v === 'walk')
                ? -1
                : 0;
          if (!flip) continue;
          const [x, z] = tile(flip > 0 ? a.i + 1 : a.i, j);
          const across = axis === 'z' ? 'x' : 'z';
          out.push({
            kind: 'road-joint',
            x,
            z,
            lv,
            msg: `sidewalk on the ${side}${across} side of a road running along ${axis} ends into a wall while the road runs on (a building stands on the sidewalk line)`,
          });
        }
      }
    }
}
// ---------------------------------------------------------------------------------------------------------------
// burst-door
// ---------------------------------------------------------------------------------------------------------------
const WALL_WORD = ['building', 'rock', 'hedge', 'fence', 'scrap'];

function checkBurstDoors(c: Ctx, out: LookFinding[]): void {
  const def = c.L.def;
  // Effective facade and area-style per node (later overrides win, as client/src/areas.ts paints them).
  const facadeOf = new Int16Array(c.WH * c.levels).fill(-1);
  (def.facadeOverrides ?? []).forEach((o, id) => {
    const top = Math.min(c.levels, o.storeys ? o.lv + o.storeys : c.levels);
    for (let k = Math.max(0, o.lv); k < top; k++)
      for (let z = Math.max(0, o.z0); z <= Math.min(c.H - 1, o.z1); z++)
        for (let x = Math.max(0, o.x0); x <= Math.min(c.W - 1, o.x1); x++)
          facadeOf[c.node(x, z, k)] = id;
  });
  const areaOf = new Int16Array(c.WH * c.levels).fill(-1);
  (def.areaOverrides ?? []).forEach((o, id) => {
    if (o.style === 'none' && !o.dressing) return;
    for (let z = Math.max(0, o.z0); z <= Math.min(c.H - 1, o.z1); z++)
      for (let x = Math.max(0, o.x0); x <= Math.min(c.W - 1, o.x1); x++)
        areaOf[c.node(x, z, o.lv)] = id;
  });
  const glassAt = new Uint8Array(c.WH * c.levels);
  for (const p of def.props)
    if (p.look === 'curtain_glass' || p.look === 'glass')
      for (let z = p.z; z < p.z + p.d; z++)
        for (let x = p.x; x < p.x + p.w; x++) if (c.inb(x, z)) glassAt[c.node(x, z, p.lv ?? 0)] = 1;
  /** Absolute top of the wall at a wall node (its stack's height). */
  const wallTop = (x: number, z: number, lv: number): number => {
    let k = lv;
    while (k > 0 && def.wallH[c.node(x, z, k)] === 0 && c.floor[c.node(x, z, k)] === F.NONE) k--;
    const h = def.wallH[c.node(x, z, k)];
    // An auto wall continues upward: the stack reaches at least the storey above.
    return h > 0 ? h : (lv + 1) * STOREY;
  };

  interface SideDoor {
    r: Rect;
    lv: number;
    face: RampDir;
    real: boolean;
    name: string;
    room?: Rect;
  }
  const doors: SideDoor[] = [];
  for (const b of def.bursts) {
    const d = def.doors[b.door];
    if (d)
      doors.push({
        r: d,
        lv: d.lv,
        face: b.face,
        real: true,
        name: `burst room ${b.id}'s side door ${d.id}`,
        room: b.room,
      });
  }
  for (const f of def.fakeDoors)
    doors.push({
      r: f,
      lv: f.lv,
      face: f.face,
      real: false,
      name: `look-alike side door ${f.x0},${f.z0}`,
    });

  for (const sd of doors) {
    const { r, lv, face } = sd;
    const fx = RAMP_DX[RAMP_OF[face]],
      fz = RAMP_DZ[RAMP_OF[face]];
    // The wall line runs across the face; jambs are the tiles just past the door's ends along it.
    const lx = fx ? 0 : 1,
      lz = fx ? 1 : 0;
    const jambs: [number, number][] = [
      [r.x0 - lx, r.z0 - lz],
      [r.x1 + lx, r.z1 + lz],
    ];
    const at = (x: number, z: number, msg: string) =>
      out.push({ kind: 'burst-door', x, z, lv, msg });
    // a. Jambs: a building wall each side, or the door is wider than its wall.
    const badJamb = jambs.find(
      ([x, z]) => !c.wall(x, z, lv) || c.poly[c.inb(x, z) ? c.node(x, z, lv) : 0],
    );
    if (badJamb)
      at(
        badJamb[0],
        badJamb[1],
        `${sd.name} runs to the end of its wall (no wall for a jamb at ${badJamb[0]},${badJamb[1]}): the door is wider than the facade it sits in`,
      );
    // b. Wall kind: a building's wall, not a fence, hedge, rock face or car stack.
    const wallTiles: [number, number][] = sd.real ? jambs.filter(([x, z]) => c.wall(x, z, lv)) : [];
    if (!sd.real)
      for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) wallTiles.push([x, z]);
    const odd = wallTiles.find(
      ([x, z]) => c.inb(x, z) && def.wallKind[c.node(x, z, lv)] !== WALL.BUILDING,
    );
    if (odd)
      at(
        odd[0],
        odd[1],
        `${sd.name} sits in a ${WALL_WORD[def.wallKind[c.node(odd[0], odd[1], lv)]]} wall, not a building wall`,
      );
    // c. Height: the frame (at least 2.2 m) must fit under the wall's top.
    const low = wallTiles
      .filter(([x, z]) => c.inb(x, z) && c.floor[c.node(x, z, lv)] === F.NONE)
      .map(([x, z]) => [x, z, wallTop(x, z, lv) - lv * STOREY] as const)
      .find(([, , h]) => h < SIDE_DOOR_MIN);
    if (low)
      at(
        low[0],
        low[1],
        `${sd.name} is taller than its wall (wall top ${low[2].toFixed(1)} m above the floor, the door frame needs 2.2 m)`,
      );
    // d. What it faces: open floor (a look-alike facing a wall or water is a door into nothing).
    const fronts: [number, number][] = [];
    for (let z = r.z0; z <= r.z1; z++)
      for (let x = r.x0; x <= r.x1; x++) {
        const ex = fx > 0 ? r.x1 + 1 : fx < 0 ? r.x0 - 1 : x,
          ez = fz > 0 ? r.z1 + 1 : fz < 0 ? r.z0 - 1 : z;
        fronts.push([ex, ez]);
      }
    const blind = fronts.find(([x, z]) => !c.open(x, z, lv));
    if (blind)
      at(
        blind[0],
        blind[1],
        `${sd.name} faces ${c.wall(blind[0], blind[1], lv) ? 'a wall' : 'water or a drop'} (${face}): nobody can stand in front of it`,
      );
    // e. Free-standing wall: right behind a look-alike is open outdoor ground (a door in a yard wall, a fence).
    if (!sd.real) {
      const backs: [number, number][] = [];
      for (let z = r.z0; z <= r.z1; z++)
        for (let x = r.x0; x <= r.x1; x++) {
          const bx = fx > 0 ? r.x0 - 1 : fx < 0 ? r.x1 + 1 : x,
            bz = fz > 0 ? r.z0 - 1 : fz < 0 ? r.z1 + 1 : z;
          backs.push([bx, bz]);
        }
      const thin = backs.find(([x, z]) => c.open(x, z, lv) && !isIndoor(c.floor[c.node(x, z, lv)]));
      if (thin)
        at(
          thin[0],
          thin[1],
          `${sd.name} is in a free-standing wall: open ground right behind it at ${thin[0]},${thin[1]} (no building for it to lead into)`,
        );
    }
    // f. Glass: a shopfront's glazing along the wall line beside it.
    let glass: [number, number] | null = null;
    for (let s = -3; s <= 3 && !glass; s++)
      for (const [x0, z0] of [
        [r.x0, r.z0],
        [r.x1, r.z1],
      ])
        for (const off of [0, 1]) {
          const x = x0 + lx * s + fx * off,
            z = z0 + lz * s + fz * off;
          if (c.inb(x, z) && glassAt[c.node(x, z, lv)]) glass = [x, z];
        }
    if (glass)
      at(
        glass[0],
        glass[1],
        `${sd.name} sits in shopfront glazing (glass at ${glass[0]},${glass[1]} on its wall line)`,
      );
    // g. The room behind a real door: inside one building.
    if (sd.room) {
      const rm = sd.room;
      const wallFac = new Set<number>();
      for (const [x, z] of wallTiles) if (c.inb(x, z)) wallFac.add(facadeOf[c.node(x, z, lv)]);
      const areas = new Set<number>();
      let inPoly: [number, number] | null = null;
      for (let z = rm.z0; z <= rm.z1; z++)
        for (let x = rm.x0; x <= rm.x1; x++) {
          const n = c.node(x, z, lv);
          areas.add(areaOf[n]);
          if (c.poly[n] && !inPoly) inPoly = [x, z];
        }
      if (inPoly)
        at(
          inPoly[0],
          inPoly[1],
          `${sd.name}: its room lies inside a polyBuilding's shell (the shell is drawn through the room)`,
        );
      if (areas.size > 1)
        at(
          rm.x0,
          rm.z0,
          `${sd.name}: its room straddles ${areas.size} area styles (part of it is dressed as a neighbouring room)`,
        );
      // The ring of wall round the room: another facade there means the room reaches into the next building.
      let other: [number, number, number] | null = null;
      let thinSide = '';
      let thinAt: [number, number] | null = null;
      for (let z = rm.z0 - 1; z <= rm.z1 + 1; z++)
        for (let x = rm.x0 - 1; x <= rm.x1 + 1; x++) {
          const edge = x < rm.x0 || x > rm.x1 || z < rm.z0 || z > rm.z1;
          if (!edge || !c.inb(x, z)) continue;
          const corner = (x < rm.x0 || x > rm.x1) && (z < rm.z0 || z > rm.z1);
          if (corner || !c.wall(x, z, lv)) continue;
          const fId = facadeOf[c.node(x, z, lv)];
          if (wallFac.size && !wallFac.has(fId) && !other) other = [x, z, fId];
          // A ring of fence, hedge or rock: the room is not inside a building on that side.
          if (!thinAt && def.wallKind[c.node(x, z, lv)] !== WALL.BUILDING) {
            thinAt = [x, z];
            thinSide = WALL_WORD[def.wallKind[c.node(x, z, lv)]];
          }
        }
      if (other)
        at(
          other[0],
          other[1],
          `${sd.name}: its room reaches into another building (the wall at ${other[0]},${other[1]} wears a different facade than the door's)`,
        );
      if (thinAt)
        at(
          thinAt[0],
          thinAt[1],
          `${sd.name}: its room is walled by ${thinSide} at ${thinAt[0]},${thinAt[1]}, not by its building (it spills out of the building's footprint)`,
        );
    }
  }
}

export function findLookIssues(L: Level): LookFinding[] {
  const c = makeCtx(L);
  const out: LookFinding[] = [];
  checkOrient(c, out);
  checkFit(c, out);
  checkDeadProps(c, out);
  checkRoadOverlap(c, out);
  checkRoadJoints(c, out);
  checkBurstDoors(c, out);
  return out;
}
