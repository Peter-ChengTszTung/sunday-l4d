// Static checks + stats for a chapter, shared by scripts/check-chapters.ts and
// the map viewer. Walks the quest in order with each step's door state and
// verifies every objective is reachable from where the team stands.
import { TILE, STOREY, WEAPONS, PLAYER, MOUNT } from './constants';
import {
  F,
  FLOOR_NAMES,
  BEVEL,
  ALL_OPEN,
  RAMP_DX,
  RAMP_DZ,
  cellOf,
  waySignStands,
  type Level,
  type Rect,
  type Step,
  type Vec2,
  type Vehicle,
  vehicleAt,
  propSizeFault,
} from './level';
import { wandererRegions } from './regions';
import { VEHICLES, SPLIT, carOffset, carPose } from './quests';
import { findLookIssues } from './validate-look';

export interface StepReport {
  index: number;
  kind: string;
  objective: string;
  pathTiles: number;
  reachable: boolean;
  note?: string;
}
export interface ChapterReport {
  id: string;
  errors: string[];
  warnings: string[];
  steps: StepReport[];
  stats: {
    size: string;
    walkable: number;
    pathMetres: number;
    holdSeconds: number;
    estMinutes: [number, number];
    checkpoints: number;
    doors: number;
    pickups: Record<string, number>;
    notes: number;
    /** Dormant-wanderer regions and their total expected sleepers (whole map, if every region were populated). */ wanderers: {
      regions: number;
      budget: number;
    };
  };
}

const INF = 32767;
/** Minimum loot in each start/checkpoint safe room: weapons there are stacks (Level.stacks), so this is the choice on offer. */
export const MIN_ROOM_GUNS = 4,
  MIN_ROOM_AMMO = 2;
/** A Big Hold On's mounted gun must be within this many path tiles of the step's stand (`at`). */
export const BIG_MOUNT_TILES = 10;

const STAGE_KINDS = new Set(['wave', 'breather', 'specials', 'brute', 'final']);

/** An authored `holdScript` (shared/level.ts HoldStage): known kinds, positive durations adding up to `hold`. */
function checkHoldScript(s: Step, where: string, errors: string[], warnings: string[]): void {
  const sc = s.holdScript;
  if (!sc) return;
  const hold = s.hold ?? (s.kind === 'holdout' ? 60 : 0);
  if (!hold || (s.kind !== 'holdout' && s.kind !== 'use' && s.kind !== 'ride')) {
    errors.push(`${where}: holdScript needs a holdout (a holdout step, or a use step with hold)`);
    return;
  }
  if (!sc.length) {
    errors.push(`${where}: holdScript is empty`);
    return;
  }
  let sum = 0;
  sc.forEach((g, k) => {
    const at = `${where} holdScript[${k}] (${g.kind})`;
    if (!STAGE_KINDS.has(g.kind)) errors.push(`${at}: unknown stage kind`);
    if (!(g.secs > 0)) errors.push(`${at}: secs must be > 0`);
    sum += g.secs > 0 ? g.secs : 0;
    if (g.horde !== undefined && !(g.horde >= 0 && g.horde <= 3))
      errors.push(`${at}: horde must be 0..3 (fraction of a full horde)`);
    if (
      g.specials !== undefined &&
      !(Number.isInteger(g.specials) && g.specials >= 0 && g.specials <= 4)
    )
      errors.push(`${at}: specials must be an integer 0..4`);
    if (g.kind === 'breather' && (g.horde || g.specials || g.flank))
      errors.push(`${at}: a breather spawns nothing (drop horde/specials/flank)`);
    if (g.kind === 'brute' && s.brute)
      warnings.push(
        `${at}: the step already brings a Brute (brute: true); this stage only adds a trickle while it is up`,
      );
    if (g.msg !== undefined && g.msg.length > 48) warnings.push(`${at}: msg longer than 48 chars`);
  });
  if (Math.abs(sum - hold) > 0.5)
    errors.push(`${where}: holdScript stages add up to ${sum} s but hold is ${hold} s`);
  // The client skips its own horde roar on a `horde: true` lever step, trusting the server's opening
  // 'horde' event, which only fires if the first stage brings a horde ('wave'/'final' do by default).
  const g0 = sc[0];
  if (
    s.horde &&
    !(g0.horde !== undefined ? g0.horde > 0 : g0.kind === 'wave' || g0.kind === 'final')
  )
    errors.push(
      `${where}: step has horde: true, so holdScript[0] must bring a horde (a 'wave'/'final' stage, or horde > 0)`,
    );
  if (sc[sc.length - 1].kind !== 'final')
    warnings.push(`${where}: holdScript should end with a 'final' stage (the climax)`);
}

/** Booby traps (docs/traps-and-bursts.html, "Placement"): two traps closer than this (m, straight line) get a warning. */
export const TRAP_MIN_GAP = 30;
/**
 * A holdout's arena, for trap placement: the floor within this many path tiles of its stand (a Big Hold
 * On's: BIG_ARENA_TILES), plus its lanes and its area.
 */
export const HOLD_ARENA_TILES = 12,
  BIG_ARENA_TILES = 20;

/**
 * Trap placement: none in a holdout arena or a safe room; a nightlight on walkable floor with a wall
 * behind it; traps at least TRAP_MIN_GAP m apart (a warning).
 */
function checkTraps(L: Level, errors: string[], warnings: string[]): void {
  const def = L.def,
    traps = def.traps ?? [];
  if (!traps.length) return;
  const INF_D = 32767;
  const what = (t: (typeof traps)[number]) =>
    `${t.kind === 'car' ? 'alarm car' : t.skin === 'alarm' ? 'security alarm' : 'nightlight'} #${t.id} at tile ${t.tx},${t.tz}${L.storeyOf(t.y) ? ` (storey ${L.storeyOf(t.y)})` : ''}`;
  /** The floor a trap stands on: a nightlight's tile; a car's walkable tiles round its footprint. */
  const cellsOf = (t: (typeof traps)[number]): number[] => {
    const lv = L.storeyOf(t.y);
    if (t.kind === 'light') return L.inBounds(t.tx, t.tz) ? [L.node(t.tx, t.tz, lv)] : [];
    const out: number[] = [];
    for (let z = t.tz - 1; z <= t.tz + t.d; z++)
      for (let x = t.tx - 1; x <= t.tx + t.w; x++) {
        if (
          L.inBounds(x, z) &&
          L.walkable(L.node(x, z, lv)) &&
          !(x >= t.tx && x < t.tx + t.w && z >= t.tz && z < t.tz + t.d)
        )
          out.push(L.node(x, z, lv));
      }
    return out;
  };
  const inRect = (c: number, r: Rect) => {
    const x = L.nodeX(c),
      z = L.nodeZ(c);
    return L.lvOf(c) === (r.lv ?? 0) && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
  };
  const cells = traps.map(cellsOf);

  // Nightlights: on walkable floor, a wall (not a prop, a door, water or air) behind it.
  for (const t of traps) {
    if (t.kind !== 'light') continue;
    const lv = L.storeyOf(t.y),
      bx = t.tx - Math.round(t.fx),
      bz = t.tz - Math.round(t.fz);
    if (
      !L.inBounds(t.tx, t.tz) ||
      !L.walkable(L.node(t.tx, t.tz, lv)) ||
      def.doorCell[L.node(t.tx, t.tz, lv)] >= 0
    ) {
      errors.push(`${what(t)}: its tile is not walkable floor`);
      continue;
    }
    const b = L.inBounds(bx, bz) ? L.node(bx, bz, lv) : -1;
    if (
      b < 0 ||
      !def.solid[b] ||
      def.propCell[b] ||
      def.air[b] ||
      def.doorCell[b] >= 0 ||
      def.floor[b] !== F.NONE
    )
      errors.push(`${what(t)}: the tile behind it (${bx},${bz}) is not a wall`);
  }

  // Safe rooms: SAFE floor, the start room (shut doors) and every checkpoint's area.
  const start = L.distanceField(
    [L.node(cellOf(def.spawns[0].x), cellOf(def.spawns[0].z), L.storeyOf(def.spawns[0].y ?? 0))],
    0,
  );
  const checkpoints = def.steps
    .filter((s) => s.kind === 'gather' && s.checkpoint && s.area)
    .map((s) => s.area!);
  traps.forEach((t, i) => {
    if (
      cells[i].some(
        (c) => def.floor[c] === F.SAFE || start[c] < INF_D || checkpoints.some((r) => inRect(c, r)),
      )
    )
      errors.push(`${what(t)} is in a safe room`);
  });

  // Holdout arenas: near the stand, in a lane, in the step's area.
  def.steps.forEach((s, i) => {
    if (!s.hold) return;
    const open = L.doorsAfter(i);
    let stand: number[];
    if ((s.kind === 'use' || s.kind === 'ride') && s.target !== undefined) {
      const p = def.pickups[s.target],
        tx = cellOf(p.x),
        tz = cellOf(p.z),
        lv = L.storeyOf(p.y);
      stand = [];
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++)
          if (L.inBounds(tx + dx, tz + dz) && !L.blocked(L.node(tx + dx, tz + dz, lv), open))
            stand.push(L.node(tx + dx, tz + dz, lv));
    } else stand = [L.node(cellOf(s.at.x), cellOf(s.at.z), L.storeyOf(s.at.y ?? 0))];
    const d = L.distanceField(stand, open),
      R = s.big ? BIG_ARENA_TILES : HOLD_ARENA_TILES;
    const rects = [...Object.values(s.lanes ?? {}).flat(), ...(s.area ? [s.area] : [])];
    traps.forEach((t, k) => {
      if (cells[k].some((c) => d[c] <= R || rects.some((r) => inRect(c, r))))
        errors.push(
          `${what(t)} is in the arena of step ${i + 1} ("${s.objective}"${s.big ? ', a Big Hold On' : ''})`,
        );
    });
  });

  // Spacing (straight line; the rule is along the path, which is never shorter).
  for (let i = 0; i < traps.length; i++)
    for (let j = i + 1; j < traps.length; j++) {
      const a = traps[i],
        b = traps[j],
        d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (d < TRAP_MIN_GAP)
        warnings.push(
          `${what(a)} and ${what(b)} are ${d.toFixed(0)} m apart (keep traps at least ${TRAP_MIN_GAP} m apart)`,
        );
    }
}

/** A split's two switches closer than this many path tiles get a warning: one survivor could throw both inside SPLIT.window. */
export const SPLIT_MIN_TILES = Math.ceil((SPLIT.window * PLAYER.speed) / TILE);

/**
 * Chapter 5's map data (docs/ch5-contract.md): vehicles (a clear lane a tile either side of the whole track and of a
 * convoy's tail behind its start) and Under-Bed hide spots (under a prop, facing open floor, outside every safe room).
 */
function checkCh5(L: Level, errors: string[], warnings: string[]): void {
  const def = L.def;
  for (const v of def.vehicles ?? []) {
    const lv = L.storeyOf(v.y),
      name = `vehicle #${v.id} (${v.cars.join(' + ')})`;
    if (!v.cars.length || v.cars.some((c) => !VEHICLES[c])) {
      errors.push(`${name}: unknown car kind`);
      continue;
    }
    if (!def.steps.some((s) => s.kind === 'escort' && s.vehicle === v.id))
      warnings.push(`${name} is never escorted`);
    // Where it stands and drives, all doors open: its parked spot at the start, each escort leg (from its tail's end at
    // the leg's start to its nose at the end) and where each `park` puts it. Track it only skips with a park is free.
    const tail = carOffset(v, v.cars.length - 1) + VEHICLES[v.cars[v.cars.length - 1]].len / 2,
      nose = VEHICLES[v.cars[0]].len / 2;
    const spans: [number, number, string][] = [[-tail, nose, 'where it starts']];
    def.steps.forEach((s, i) => {
      if (s.kind === 'escort' && s.vehicle === v.id)
        spans.push([(s.from ?? 0) - tail, (s.to ?? 0) + nose, `on the leg of step ${i + 1}`]);
      if (s.park?.vehicle === v.id) {
        spans.push([s.park.to - tail, s.park.to + nose, `where step ${i + 1} parks it`]);
        if (
          !(s.park.to > vehicleAt(def.steps, v.id, i) + 0.01) ||
          (s.kind === 'escort' && s.vehicle === v.id && !(s.park.to > (s.to ?? 0) + 0.01))
        )
          errors.push(
            `${name}: step ${i + 1} parks it at ${s.park.to.toFixed(1)} m, which is not past where it already is`,
          );
        // The park waits for survivors to clear its spot; a leg must not begin while it still waits (it would put the vehicle there regardless).
        const nx = def.steps[i + 1];
        if (nx?.kind === 'escort' && nx.vehicle === v.id)
          errors.push(
            `${name}: step ${i + 1} parks it and step ${i + 2} escorts it straight away: put another step between them (the park waits until nobody stands in its spot)`,
          );
        if (s.park.to > v.at[v.at.length - 1] + 0.01)
          errors.push(`${name}: step ${i + 1} parks it past the end of its track`);
        // ...and with the doors as they are once that step is done (it stands there from then on).
        const shut = laneBlock(L, v, s.park.to - tail, s.park.to + nose, L.doorsAfter(i + 1), lv);
        if (shut)
          errors.push(
            `${name}: where step ${i + 1} parks it is blocked at tile ${shut} with the doors as that step leaves them`,
          );
      }
    });
    for (const [s0, s1, where] of spans) {
      const bad = laneBlock(L, v, s0, s1, ALL_OPEN, lv);
      if (bad) {
        errors.push(
          `${name}: its lane is not clear at tile ${bad}, ${where} (every tile within one tile of the track must be open flat floor without props)`,
        );
        break;
      }
    }
  }
  // Safe rooms: SAFE floor, the start room (shut doors) and every checkpoint's area.
  const start = L.distanceField(
    [L.node(cellOf(def.spawns[0].x), cellOf(def.spawns[0].z), L.storeyOf(def.spawns[0].y ?? 0))],
    0,
  );
  for (const h of def.hides ?? []) {
    const lv = L.storeyOf(h.y),
      name = `hide #${h.id} at tile ${h.tx},${h.tz}${lv ? ` (storey ${lv})` : ''}`;
    const prop = L.inBounds(h.tx, h.tz) ? L.node(h.tx, h.tz, lv) : -1,
      out = L.nodeAt(h.x, h.y, h.z);
    if (prop < 0 || !def.propCell[prop]) {
      errors.push(`${name}: no prop on its tile`);
      continue;
    }
    if (L.blocked(out, ALL_OPEN) || def.ramp[out] || def.doorCell[out] >= 0) {
      errors.push(`${name}: the tile it faces is not open flat floor`);
      continue;
    }
    if (def.floor[out] === F.SAFE || start[out] < 32767) errors.push(`${name} is in a safe room`);
  }
}
/**
 * The first tile ("x,z") that blocks vehicle `v`'s lane between `s0` and `s1` metres along its track with door mask
 * `open`, or '' if it is clear: every tile within one tile of the lead car's line must be open flat floor.
 */
function laneBlock(L: Level, v: Vehicle, s0: number, s1: number, open: number, lv: number): string {
  const p = { x: 0, z: 0, yaw: 0 };
  for (let s = s0; s <= s1 + 0.01; s += TILE / 2) {
    carPose(v, Math.min(s, s1), 0, p);
    const cx = cellOf(p.x),
      cz = cellOf(p.z);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const x = cx + dx,
          z = cz + dz;
        if (!L.inBounds(x, z) || L.solidAt(x, z, open, lv) || L.def.ramp[L.node(x, z, lv)])
          return `${x},${z}`;
      }
    // Also verify exact continuous clearance against curved/angled PolyBuildings (half-width ~1.4 m)
    if (L.nearPolyBuilding(p.x, lv * STOREY, p.z, 1.4)) return `${cx},${cz}`;
  }
  return '';
}

/** Prop footprints against PROP_SIZE (shared/level.ts): a model stretched out of shape, or small inside its block. Warnings. */
function checkPropSizes(L: Level, warnings: string[]): void {
  for (const p of L.def.props) {
    const fault = propSizeFault(p);
    if (fault)
      warnings.push(
        `prop size: ${p.type} ${p.w}x${p.d} at tile ${p.x},${p.z}${p.lv ? ` (storey ${p.lv})` : ''}: a ${p.type} is ${fault} (PROP_SIZE; change the footprint or the type, or mark it big)`,
      );
  }
}

/** Outdoor walkable road, pavement, sidewalk, alley, pier, and dirt-trail floor types. */
export const isRoadFloor = (f: number): boolean =>
  f === F.ASPHALT || f === F.SIDEWALK || f === F.CONCRETE || f === F.DIRT;

/** Straight unobstructed outdoor road/pavement/sidewalk/path corridor found by `findLongStraightRoads`. */
export interface StraightRoadRun {
  lv: number;
  axis: 'x' | 'z';
  start: number;
  end: number;
  c0: number;
  c1: number;
  width: number;
  lengthTiles: number;
  lengthMetres: number;
  /** Distinct floor surface names present inside the straight run (e.g. `['asphalt', 'sidewalk']`). */
  floors: string[];
}

/** Map-design constraint thresholds for preventing (multiple) long straight roads/paths/sidewalks. */
export const LONG_ROAD_80M_TILES = 40; // 80 m unobstructed straight road/pavement/path run
export const LONG_ROAD_120M_TILES = 60; // 120 m unobstructed straight road/pavement/path run
export const LONG_ROAD_160M_TILES = 80; // 160 m unobstructed straight road/pavement/path run
export const MAX_ROADS_80M = 5; // >= 80 m: max 5 per chapter
export const MAX_ROADS_120M = 1; // >= 120 m: max 1 per chapter
export const MAX_ROADS_160M = 0; // >= 160 m: max 0 per chapter (must bend, curve, or detour)

/**
 * Scan every storey for straight outdoor road/pavement/sidewalk/concrete/dirt corridors (width >= 2 tiles)
 * of length >= `minTiles`.
 * Prop-blind: props (`def.propCell[n]`) do NOT break a straight run — only non-prop solid walls,
 * polygon buildings (`L.hasPolyAt`), non-road floors (indoor rooms, grass, water, void), elevation ramps
 * (`def.ramp[n] !== 0`), doors (`def.doorCell[n] >= 0`), or 45° bevelled cells (`def.bevel[n] !== BEVEL.NONE`)
 * break a run. Switching between `F.ASPHALT`, `F.SIDEWALK`, `F.CONCRETE`, and `F.DIRT` does NOT break a run.
 * If `reachableDist` (from `L.distanceField(..., ALL_OPEN)`) is provided, runs with zero reachable tiles
 * (such as decorative unreachable railway trackbeds) are excluded.
 */
export function findLongStraightRoads(
  L: Level,
  minTiles = LONG_ROAD_80M_TILES,
  reachableDist?: Int16Array,
): StraightRoadRun[] {
  const { W, H, levels, def } = L;
  const bevel = def.bevel;
  const runs: StraightRoadRun[] = [];

  for (let lv = 0; lv < levels; lv++) {
    const off = lv * W * H;
    const isRoadGeometry = (x: number, z: number): boolean => {
      if (x < 0 || z < 0 || x >= W || z >= H) return false;
      const n = off + z * W + x;
      return (
        isRoadFloor(def.floor[n]) &&
        (!def.solid[n] || def.propCell[n] === 1) &&
        !L.hasPolyAt(x, z, lv) &&
        def.ramp[n] === 0 &&
        def.doorCell[n] < 0 &&
        (!bevel || bevel[n] === BEVEL.NONE)
      );
    };

    const addRun = (axis: 'x' | 'z', s: number, e: number, cross: number) => {
      const len = e - s + 1;
      if (len < minTiles) return;
      const hit = runs.find(
        (r) =>
          r.lv === lv &&
          r.axis === axis &&
          cross <= r.c1 + 2 &&
          cross >= r.c0 - 2 &&
          s <= r.end &&
          e >= r.start,
      );
      if (hit) {
        hit.c0 = Math.min(hit.c0, cross);
        hit.c1 = Math.max(hit.c1, cross);
        hit.width = hit.c1 - hit.c0 + 1;
        hit.start = Math.min(hit.start, s);
        hit.end = Math.max(hit.end, e);
        if (len > hit.lengthTiles) {
          hit.lengthTiles = len;
          hit.lengthMetres = len * TILE;
        }
      } else {
        runs.push({
          lv,
          axis,
          start: s,
          end: e,
          c0: cross,
          c1: cross,
          width: 1,
          lengthTiles: len,
          lengthMetres: len * TILE,
          floors: [],
        });
      }
    };

    for (let z = 0; z < H; z++) {
      let cur = 0,
        s = 0;
      for (let x = 0; x <= W; x++) {
        if (isRoadGeometry(x, z)) {
          if (!cur) s = x;
          cur++;
        } else {
          if (cur >= minTiles) addRun('x', s, x - 1, z);
          cur = 0;
        }
      }
    }
    for (let x = 0; x < W; x++) {
      let cur = 0,
        s = 0;
      for (let z = 0; z <= H; z++) {
        if (isRoadGeometry(x, z)) {
          if (!cur) s = z;
          cur++;
        } else {
          if (cur >= minTiles) addRun('z', s, z - 1, x);
          cur = 0;
        }
      }
    }
  }

  return runs
    .filter((r) => {
      if (r.width < 2 || r.lengthTiles < minTiles) return false;
      const off = r.lv * W * H;
      const seen = new Set<string>();
      let hasReachable = !reachableDist;
      for (let p = r.start; p <= r.end; p++) {
        for (let c = r.c0; c <= r.c1; c++) {
          const x = r.axis === 'x' ? p : c;
          const z = r.axis === 'x' ? c : p;
          const n = off + z * W + x;
          const fl = def.floor[n];
          if (isRoadFloor(fl)) {
            seen.add(FLOOR_NAMES[fl]);
            if (reachableDist && reachableDist[n] < INF) hasReachable = true;
          }
        }
      }
      if (!hasReachable) return false;
      r.floors = [...seen];
      return true;
    })
    .sort((a, b) => b.lengthTiles - a.lengthTiles);
}

/** Alternating cross-lane opaque prop chicane pattern detected inside a long straight asphalt corridor. */
export interface ChicaneSpamReport {
  run: StraightRoadRun;
  /** Number of cross-lane opaque prop blockades detected along the corridor. */
  blockades: number;
  /** Number of consecutive opposite-side blockade alternations within chicane spacing. */
  alternations: number;
}

/**
 * Detect artificial S-chicane obstacle spam inside long straight asphalt corridors:
 * alternating cross-lane opaque props blocking >= 40% (and >= 2 tiles) of road width on opposite sides.
 */
export function findChicaneSpam(L: Level, runs?: StraightRoadRun[]): ChicaneSpamReport[] {
  const { W, def } = L;
  const corridors = runs ?? findLongStraightRoads(L, LONG_ROAD_80M_TILES);
  const out: ChicaneSpamReport[] = [];

  for (const r of corridors) {
    if (r.width < 4) continue;
    const off = r.lv * W * L.H;
    // Narrow the cross-section to the carriageway (F.ASPHALT) when present so outer sidewalks
    // don't dilute the 40% chicane-blockade threshold on mixed asphalt+sidewalk corridors.
    let c0 = r.c0,
      c1 = r.c1;
    if (r.floors.includes('asphalt')) {
      let a0 = c1 + 1,
        a1 = c0 - 1;
      for (let c = r.c0; c <= r.c1; c++) {
        let hits = 0;
        const step = Math.max(1, Math.floor((r.end - r.start) / 12));
        for (let p = r.start; p <= r.end; p += step) {
          const x = r.axis === 'x' ? p : c;
          const z = r.axis === 'x' ? c : p;
          if (def.floor[off + z * W + x] === F.ASPHALT) hits++;
        }
        if (hits >= 3) {
          if (c < a0) a0 = c;
          if (c > a1) a1 = c;
        }
      }
      if (a1 - a0 + 1 >= 3) {
        c0 = a0;
        c1 = a1;
      }
    }
    const effWidth = c1 - c0 + 1;
    const mid = (c0 + c1) / 2;
    const minBlockTiles = Math.max(2, Math.ceil(effWidth * 0.4));

    const blockades: { pos: number; side: -1 | 0 | 1 }[] = [];
    let grpPosSum = 0,
      grpCSum = 0,
      grpCount = 0,
      grpLastP = -999;

    const flush = () => {
      if (!grpCount) return;
      const avgP = grpPosSum / grpCount;
      const avgC = grpCSum / grpCount;
      const side: -1 | 0 | 1 = avgC < mid - 0.25 ? -1 : avgC > mid + 0.25 ? 1 : 0;
      blockades.push({ pos: avgP, side });
      grpPosSum = 0;
      grpCSum = 0;
      grpCount = 0;
    };

    for (let p = r.start; p <= r.end; p++) {
      let blocked = 0,
        cSum = 0;
      for (let c = c0; c <= c1; c++) {
        const x = r.axis === 'x' ? p : c;
        const z = r.axis === 'x' ? c : p;
        const n = off + z * W + x;
        if (def.propCell[n] === 1 && def.opaque[n] === 1) {
          blocked++;
          cSum += c;
        }
      }
      if (blocked >= minBlockTiles) {
        if (grpCount > 0 && p - grpLastP > 2) flush();
        grpPosSum += p * blocked;
        grpCSum += cSum;
        grpCount += blocked;
        grpLastP = p;
      }
    }
    flush();

    let alternations = 0;
    let tightAlternations = 0;
    let prev: { pos: number; side: -1 | 0 | 1 } | null = null;
    for (const b of blockades) {
      if (b.side === 0) continue;
      if (prev && prev.side !== b.side) {
        const gap = b.pos - prev.pos;
        if (gap <= 24) {
          alternations++;
          if (gap <= 10) tightAlternations++;
        }
      }
      prev = b;
    }
    if (alternations >= 2 || tightAlternations >= 1) {
      out.push({ run: r, blockades: blockades.length, alternations });
    }
  }
  return out;
}

function checkLongStraightRoads(L: Level, warnings: string[], reachableDist?: Int16Array): void {
  const runs80 = findLongStraightRoads(L, LONG_ROAD_80M_TILES, reachableDist);
  if (!runs80.length) return;
  const fmt = (r: StraightRoadRun) =>
    `${r.axis}-axis@${r.c0}..${r.c1}[${r.start}..${r.end}]${r.lv ? ` lv${r.lv}` : ''} (${r.lengthMetres} m${r.floors.length ? `, ${r.floors.join('+')}` : ''})`;
  const runs160 = runs80.filter((r) => r.lengthTiles >= LONG_ROAD_160M_TILES);
  const runs120 = runs80.filter((r) => r.lengthTiles >= LONG_ROAD_120M_TILES);

  for (const r of runs160) {
    warnings.push(
      `long straight road ${fmt(r)} >= ${LONG_ROAD_160M_TILES * TILE} m (max ${MAX_ROADS_160M}): break with a bend (lay.roadBend), spline curve, 45° bevels, elevation ramp, or indoor detour`,
    );
  }
  if (runs120.length > MAX_ROADS_120M) {
    const sample = runs120.slice(0, 4).map(fmt).join(', ');
    warnings.push(
      `too many straight roads >= ${LONG_ROAD_120M_TILES * TILE} m: ${runs120.length} runs (max ${MAX_ROADS_120M}): ${sample}`,
    );
  }
  if (runs80.length > MAX_ROADS_80M) {
    const sample = runs80.slice(0, 6).map(fmt).join(', ');
    warnings.push(
      `too many straight roads >= ${LONG_ROAD_80M_TILES * TILE} m: ${runs80.length} runs (max ${MAX_ROADS_80M}): ${sample}`,
    );
  }
  for (const c of findChicaneSpam(L, runs80)) {
    warnings.push(
      `chicaneSpam on straight road ${fmt(c.run)}: ${c.blockades} cross-lane opaque prop blockades (${c.alternations} alternating) — reshape road geometry (bends, splines, bevels, ramps) instead of obstacle chicanes`,
    );
  }
}

export function validateChapter(L: Level): ChapterReport {
  const def = L.def,
    { W, H, N } = L;
  const errors: string[] = [],
    warnings: string[] = [];
  const steps: StepReport[] = [];
  /** Node of a point: its tile on the storey of its floor height. */
  const cell = (v: Vec2) => L.node(cellOf(v.x), cellOf(v.z), L.storeyOf(v.y ?? 0));
  const name = (i: number) => `step ${i + 1} (${def.steps[i].kind} "${def.steps[i].objective}")`;
  /** Nodes of a tile rect on its storey. */
  const rectNodes = (r: Rect, open: number): number[] => {
    const out: number[] = [];
    for (let z = r.z0; z <= r.z1; z++)
      for (let x = r.x0; x <= r.x1; x++)
        if (L.inBounds(x, z) && !L.solidAt(x, z, open, r.lv ?? 0))
          out.push(L.node(x, z, r.lv ?? 0));
    return out;
  };
  const tile = (c: number) =>
    `${L.nodeX(c)},${L.nodeZ(c)}${L.lvOf(c) ? ` (storey ${L.lvOf(c)})` : ''}`;

  // Nodes from which a survivor can press E on a machine: its tile and 8 neighbours on its storey.
  const useCells = (x: number, z: number, y: number): number[] => {
    const tx = cellOf(x),
      tz = cellOf(z),
      lv = L.storeyOf(y),
      out: number[] = [];
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++)
        if (L.inBounds(tx + dx, tz + dz)) out.push(L.node(tx + dx, tz + dz, lv));
    return out;
  };
  const best = (dist: Int16Array, cells: number[]) =>
    cells.reduce((m, c) => Math.min(m, dist[c]), INF);

  let pos = cell(def.spawns[0]);
  if (L.blocked(pos, 0)) errors.push('first spawn point is inside a wall');
  let pathTiles = 0,
    holdSeconds = 0;
  for (let i = 0; i < def.steps.length; i++) {
    // A boss step's own doors (Step.bossOpens) are open by the time its objective can be met: the boss is dead.
    const s = def.steps[i],
      open = L.doorsAfter(i) | (s.bossOpens ?? []).reduce((m, d) => m | (1 << d), 0);
    const dist = L.distanceField([pos], open);
    let d = INF,
      next = pos,
      note: string | undefined;
    if (s.kind === 'reach' || s.kind === 'gather' || s.kind === 'quiet') {
      if (!s.area) {
        errors.push(`${name(i)} has no area`);
        continue;
      }
      const cells = rectNodes(s.area, open);
      if (!cells.length) errors.push(`${name(i)}: area has no walkable tiles`);
      d = best(dist, cells);
      next = cells.find((c) => dist[c] === d) ?? pos;
      if (s.kind === 'gather' && s.checkpoint && cells.some((c) => def.floor[c] !== F.SAFE))
        warnings.push(
          `${name(i)}: checkpoint area is not all SAFE floor (director keeps spawning there)`,
        );
      if (s.kind === 'gather' && cells.length < 6)
        warnings.push(`${name(i)}: gather area is small (${cells.length} tiles) for 4 players`);
    } else if (s.kind === 'use' || s.kind === 'ride') {
      const p = s.target !== undefined ? def.pickups[s.target] : undefined;
      if (!p || p.kind !== 'obj') {
        errors.push(`${name(i)}: target is not an obj pickup`);
        continue;
      }
      const cells = useCells(p.x, p.z, p.y).filter((c) => !L.blocked(c, open));
      d = best(dist, cells);
      next = cells.find((c) => dist[c] === d) ?? pos;
      if (s.kind === 'ride') {
        if (s.area && !rectNodes(s.area, open).length)
          errors.push(`${name(i)}: ride boarding area has no walkable tiles`);
        holdSeconds += s.hold ?? 50;
      } else if (s.hold) holdSeconds += s.hold;
    } else if (s.kind === 'collect') {
      const items = def.pickups.filter((p) => p.kind === 'item' && p.group === s.group);
      // Greedy tour through the items.
      let here = pos,
        tour = 0;
      const left = [...items];
      while (left.length) {
        const dd = L.distanceField([here], open);
        let bi = -1,
          bd = INF;
        left.forEach((p, k) => {
          const v = dd[cell(p)];
          if (v < bd) {
            bd = v;
            bi = k;
          }
        });
        if (bi < 0) {
          errors.push(
            `${name(i)}: ${left.length} item(s) unreachable, e.g. tile ${tile(cell(left[0]))}`,
          );
          tour = INF;
          break;
        }
        tour += bd;
        here = cell(left[bi]);
        left.splice(bi, 1);
      }
      d = tour;
      next = here;
      note = `${items.length} items`;
    } else if (s.kind === 'holdout') {
      d = dist[cell(s.at)];
      next = cell(s.at);
      holdSeconds += s.hold ?? 0;
    } else if (s.kind === 'escort') {
      // The team walks with the vehicle: the leg's length is the walk, its end where the next step starts from.
      const v = s.vehicle !== undefined ? def.vehicles?.[s.vehicle] : undefined;
      if (!v || s.to === undefined) {
        errors.push(`${name(i)}: no such vehicle`);
        continue;
      }
      const from = s.from ?? 0,
        lv = L.storeyOf(v.y),
        a = carPose(v, from, 0),
        b = carPose(v, s.to, 0);
      const bad = laneBlock(L, v, from, s.to, open, lv);
      if (bad)
        errors.push(
          `${name(i)}: the vehicle's lane is blocked at tile ${bad} with this step's doors`,
        );
      const ca = L.node(cellOf(a.x), cellOf(a.z), lv),
        cb = L.node(cellOf(b.x), cellOf(b.z), lv);
      if (dist[ca] >= INF)
        errors.push(
          `${name(i)}: the vehicle (tile ${tile(ca)}) can't be reached from where the previous step ended`,
        );
      d = dist[ca] >= INF ? INF : dist[ca] + Math.round((s.to - from) / TILE);
      next = cb;
      note = `${Math.round(s.to - from)} m leg`;
    } else if (s.kind === 'carry') {
      if (!s.area) {
        errors.push(`${name(i)} has no delivery area`);
        continue;
      }
      const items = def.pickups.filter((p) => p.kind === 'item' && p.group === s.group),
        drop = rectNodes(s.area, open);
      if (!drop.length) errors.push(`${name(i)}: delivery area has no walkable tiles`);
      // Each item is a round trip from the delivery area; the first walk is from where the team stands.
      const toDrop = L.distanceField(drop, open);
      let sum = best(dist, drop);
      for (const p of items) {
        const c = cell(p);
        if (toDrop[c] >= INF) {
          errors.push(
            `${name(i)}: an item at tile ${tile(c)} can't be carried to the delivery area`,
          );
          sum = INF;
          break;
        }
        if (drop.includes(c))
          errors.push(`${name(i)}: an item at tile ${tile(c)} already lies in the delivery area`);
        sum += toDrop[c] * 2;
      }
      d = sum;
      next = drop.find((c) => dist[c] < INF) ?? pos;
      note = `${items.length} items`;
    } else if (s.kind === 'split') {
      const pair = (s.pair ?? []).map((id) => def.pickups[id]);
      if (pair.length !== 2 || pair.some((p) => !p || p.kind !== 'obj')) {
        errors.push(`${name(i)}: pair is not two obj pickups`);
        continue;
      }
      const cells = pair.map((p) => useCells(p.x, p.z, p.y).filter((c) => !L.blocked(c, open)));
      const da = best(dist, cells[0]),
        db = best(dist, cells[1]);
      const apart = best(L.distanceField(cells[0], open), cells[1]);
      if (apart >= INF) errors.push(`${name(i)}: one switch can't be reached from the other`);
      else if (apart < SPLIT_MIN_TILES)
        warnings.push(
          `${name(i)}: the switches are only ${apart} path tiles apart (under ${SPLIT_MIN_TILES}, one survivor can throw both in time)`,
        );
      // The far one is where the step ends; the walk is to the near one and across.
      d = Math.max(da, db) >= INF ? INF : Math.min(da, db) + (apart < INF ? apart : 0);
      next = (da <= db ? cells[1] : cells[0]).find((c) => dist[c] < INF) ?? pos;
    }
    const reachable = d < INF;
    if (!reachable && s.kind !== 'collect' && s.kind !== 'carry')
      errors.push(
        `${name(i)} is unreachable from where the previous step ended (doors open: ${open.toString(2)})`,
      );
    if (s.at && !L.inBounds(cellOf(s.at.x), cellOf(s.at.z)))
      errors.push(`${name(i)}: waypoint outside the map`);
    if (s.area && (s.area.lv ?? 0) >= L.levels)
      errors.push(`${name(i)}: area storey ${s.area.lv} does not exist`);
    steps.push({
      index: i,
      kind: s.kind,
      objective: s.objective,
      pathTiles: reachable ? d : -1,
      reachable,
      note,
    });
    if (reachable) pathTiles += d;
    pos = next;
    if (s.checkpoint && !def.checkpointSpawns[i])
      warnings.push(
        `${name(i)} is a checkpoint but not a gather step (team respawns at chapter start)`,
      );
    if (s.objective.length > 40) warnings.push(`${name(i)}: objective longer than 40 chars`);
    // Signature bosses (Step.boss, docs/boss-contract.md): one per chapter, never on a Brute step, a placed spawn must be open floor.
    if (s.boss) {
      if (s.brute) warnings.push(`${name(i)}: brings both a Brute and the ${s.boss} boss`);
      if (def.steps.some((o, k) => k < i && o.boss))
        warnings.push(`${name(i)}: a second boss step in one chapter`);
      if (
        s.bossAt &&
        (!L.inBounds(cellOf(s.bossAt.x), cellOf(s.bossAt.z)) || L.blocked(cell(s.bossAt), open))
      )
        errors.push(`${name(i)}: bossAt is not on open floor`);
      for (const p of s.bossSpots ?? [])
        if (!L.inBounds(cellOf(p.x), cellOf(p.z)) || L.blocked(cell(p), open))
          errors.push(`${name(i)}: a bossSpots point is not on open floor`);
      for (const d of s.bossOpens ?? []) {
        const k = def.doors[d]?.kind;
        if (k !== 'boss' && k !== 'fence' && k !== 'shutter')
          errors.push(`${name(i)}: bossOpens door ${d} is not a 'boss', 'fence' or 'shutter' door`);
        if (s.opens.includes(d))
          errors.push(`${name(i)}: bossOpens door ${d} must not also be in opens`);
      }
    } else if (s.bossOpens || s.bossSpots || s.bossYaw !== undefined)
      errors.push(`${name(i)}: bossOpens / bossSpots / bossFace need a boss`);
    checkHoldScript(s, name(i), errors, warnings);
  }
  if (def.steps[def.steps.length - 1]?.kind !== 'gather')
    warnings.push('last step should be a gather (the exit)');

  // Safe rooms must be sealed: from inside, with the doors as they are once the room is in use,
  // no non-SAFE floor may be reachable (so zombies cannot walk in).
  const leak = (cells: number[], open: number): number => {
    const d = L.distanceField(cells, open);
    for (let c = 0; c < N; c++)
      if (d[c] < INF && def.floor[c] !== F.SAFE && def.doorCell[c] < 0) return c;
    return -1;
  };
  {
    const c = leak([cell(def.spawns[0])], 0);
    if (c >= 0)
      errors.push(
        `start safe room is not sealed before step 1 completes: reaches non-safe tile ${tile(c)}`,
      );
  }
  def.steps.forEach((s, i) => {
    if (s.kind !== 'gather' || !s.checkpoint || !s.area) return;
    const cells = rectNodes(s.area, ALL_OPEN);
    for (const id of s.closes) {
      const d = def.doors[id];
      if (
        d &&
        (d.lv ?? 0) === (s.area.lv ?? 0) &&
        d.x0 <= s.area.x1 &&
        d.x1 >= s.area.x0 &&
        d.z0 <= s.area.z1 &&
        d.z1 >= s.area.z0
      )
        errors.push(`${name(i)}: door ${id} it closes overlaps its own area`);
    }
    if (!cells.length) return;
    const c = leak(cells, L.doorsAfter(i + 1));
    if (c >= 0)
      errors.push(
        `${name(i)}: safe room is not sealed after the team gathers (reaches non-safe tile ${tile(c)}); close the entry door with \`closes\` and keep the exit shut until a later step`,
      );
  });

  // Everything reachable with all doors open.
  const all = L.distanceField([cell(def.spawns[0])], ALL_OPEN);
  let walkable = 0,
    pockets = 0;
  for (let i = 0; i < N; i++)
    if (!def.solid[i] || def.doorCell[i] >= 0) {
      walkable++;
      if (all[i] >= INF) pockets++;
    }
  if (pockets) warnings.push(`${pockets} walkable tile(s) can never be reached`);
  for (const p of def.pickups) {
    if (p.kind === 'obj') continue;
    if (all[cell(p)] >= INF)
      errors.push(
        `${p.kind} pickup #${p.id} at tile ${tile(cell(p))} is unreachable or inside a prop`,
      );
  }
  for (const n of def.notes)
    if (all[cell(n)] >= INF)
      errors.push(`note "${n.title}" at tile ${tile(cell(n))} is unreachable`);
  for (const sp of def.spawns)
    if (L.blocked(cell(sp), 0)) errors.push(`spawn at ${sp.x},${sp.z} is solid`);
  for (const [k, pts] of Object.entries(def.checkpointSpawns))
    for (const sp of pts)
      if (L.blocked(cell(sp), ALL_OPEN))
        errors.push(`checkpoint spawn for step ${+k + 1} is solid`);

  // Stairs and ladders: both ends must lead somewhere, and the flight must be reachable.
  for (const r of def.ramps) {
    const dx = RAMP_DX[r.dir],
      dz = RAMP_DZ[r.dir],
      what = `${r.ladder ? 'ladder' : 'stairs'} at ${r.x0},${r.z0}${r.lv ? ` (storey ${r.lv})` : ''}`;
    // Tiles just past the high end (on the storey above) and before the low end (on this storey).
    const hiX = dx > 0 ? r.x1 + 1 : dx < 0 ? r.x0 - 1 : -1,
      hiZ = dz > 0 ? r.z1 + 1 : dz < 0 ? r.z0 - 1 : -1;
    const loX = dx > 0 ? r.x0 - 1 : dx < 0 ? r.x1 + 1 : -1,
      loZ = dz > 0 ? r.z0 - 1 : dz < 0 ? r.z1 + 1 : -1;
    let top = 0,
      bottom = 0;
    for (let z = r.z0; z <= r.z1; z++)
      for (let x = r.x0; x <= r.x1; x++) {
        const tx = dx ? hiX : x,
          tz = dz ? hiZ : z,
          bx = dx ? loX : x,
          bz = dz ? loZ : z;
        const n = L.node(x, z, r.lv);
        if (L.inBounds(tx, tz) && L.adj.slice(n * 4, n * 4 + 4).includes(L.node(tx, tz, r.lv + 1)))
          top++;
        if (L.inBounds(bx, bz) && !L.solidAt(bx, bz, ALL_OPEN, r.lv)) bottom++;
      }
    if (!top)
      errors.push(
        `${what}: nothing to step onto at the top (carve floor on storey ${r.lv + 1} just past its high end)`,
      );
    // Walk it for real: a Brute-sized body (and a survivor) up every lane, centred and on each seam.
    if (top && bottom) {
      const across = dx ? [r.z0, r.z1] : [r.x0, r.x1],
        len = dx ? r.x1 - r.x0 + 1 : r.z1 - r.z0 + 1;
      const lanes: number[] = [];
      for (let a = across[0]; a <= across[1]; a++) {
        lanes.push((a + 0.5) * TILE);
        if (a < across[1]) lanes.push((a + 1) * TILE);
      }
      for (const rad of [0.8, PLAYER.radius])
        for (const lane of lanes) {
          const clamp = (v: number, lo: number, hi: number) =>
            Math.min(hi - rad - 0.01, Math.max(lo + rad + 0.01, v));
          const lo = across[0] * TILE,
            hi = (across[1] + 1) * TILE;
          const startA = dx
            ? dx > 0
              ? r.x0 * TILE - TILE * 0.5
              : (r.x1 + 1) * TILE + TILE * 0.5
            : clamp(lane, lo, hi);
          const startB = dz
            ? dz > 0
              ? r.z0 * TILE - TILE * 0.5
              : (r.z1 + 1) * TILE + TILE * 0.5
            : clamp(lane, lo, hi);
          const w = {
            x: dx ? startA : clamp(lane, lo, hi),
            z: dz ? startB : clamp(lane, lo, hi),
            y: r.lv * STOREY,
          };
          if (L.solidAt(cellOf(w.x), cellOf(w.z), ALL_OPEN, r.lv)) continue; // lane starts against a wall
          for (let i = 0; i < (len + 2) * 20; i++)
            L.moveSlide(w, dx * 0.1, dz * 0.1, rad, ALL_OPEN);
          if (w.y < (r.lv + 1) * STOREY - 0.01) {
            errors.push(
              `${what}: a walker of radius ${rad} m on lane ${(lane / TILE).toFixed(1)} gets stuck at height ${w.y.toFixed(2)}`,
            );
            break;
          }
        }
    }
    if (!bottom) warnings.push(`${what}: no floor before its low end`);
    if (all[L.node(r.x0, r.z0, r.lv)] >= INF) warnings.push(`${what} can never be reached`);
    // Structural sanity for floor-connection tiles:
    // - Ladders should lean against a solid wall/column on `r.lv` (never dangle in open air/floor).
    // - Vehicular `garage_ramp` flights should span >= 4 tiles for a realistic drive grade.
    if (r.ladder) {
      const leanX = r.x0 + dx,
        leanZ = r.z0 + dz;
      if (L.inBounds(leanX, leanZ)) {
        const ln = L.node(leanX, leanZ, r.lv);
        if (!def.solid[ln] || def.air[ln]) {
          warnings.push(
            `${what}: leans against open floor/air at (${leanX},${leanZ}) on storey ${r.lv} — back ladders with a solid wall or support column`,
          );
        }
      }
    } else if (r.style === 'garage_ramp') {
      const len = dx ? r.x1 - r.x0 + 1 : r.z1 - r.z0 + 1;
      if (len < 4) {
        warnings.push(
          `${what}: garage_ramp is only ${len} tile(s) long (use >= 4 tiles for a realistic vehicle grade)`,
        );
      }
    }
  }
  // Underpass zones on multi-storey maps should be capped overhead (not left open to sky on lv + 1).
  if (L.levels > 1 && def.areaOverrides) {
    for (const o of def.areaOverrides) {
      if (o.style !== 'underpass' || o.lv + 1 >= L.levels) continue;
      let walk = 0,
        openSky = 0;
      for (let z = Math.max(0, o.z0); z <= Math.min(H - 1, o.z1); z++) {
        for (let x = Math.max(0, o.x0); x <= Math.min(W - 1, o.x1); x++) {
          const n = L.node(x, z, o.lv);
          if (def.solid[n] || def.floor[n] === F.NONE) continue;
          walk++;
          if (def.air[L.node(x, z, o.lv + 1)]) openSky++;
        }
      }
      if (walk > 0 && openSky > walk * 0.25) {
        warnings.push(
          `underpass zone (${o.x0},${o.z0})-(${o.x1},${o.z1}) lv${o.lv} has ${openSky}/${walk} walkable tiles open to sky on storey ${o.lv + 1}`,
        );
      }
    }
  }
  // Upper storeys: count walkable floor per storey (a storey with none is a mistake).
  for (let k = 1; k < L.levels; k++) {
    let n = 0;
    for (let c = 0; c < W * H; c++) if (!def.solid[k * W * H + c]) n++;
    if (!n) warnings.push(`storey ${k} has no walkable floor`);
  }
  void STOREY;
  // Every safe room offers a choice of guns (each spot is a stack: one per survivor) and ammo.
  const PRIMARY = new Set(WEAPONS.filter((w) => w.slot === 'primary').map((w) => w.id as string));
  const stock = (inRoom: (c: number) => boolean, where: string) => {
    let guns = 0,
      ammo = 0;
    for (const p of def.pickups) {
      if (!inRoom(cell(p))) continue;
      if (PRIMARY.has(p.kind)) guns++;
      else if (p.kind === 'ammo') ammo++;
    }
    if (guns < MIN_ROOM_GUNS || ammo < MIN_ROOM_AMMO)
      errors.push(
        `${where} stocks ${guns} primary guns and ${ammo} ammo piles; it needs at least ${MIN_ROOM_GUNS} guns and ${MIN_ROOM_AMMO} ammo`,
      );
  };
  {
    const room = L.distanceField([cell(def.spawns[0])], 0);
    stock((c) => room[c] < INF, 'start safe room');
  }
  def.steps.forEach((s, i) => {
    if (s.kind !== 'gather' || !s.checkpoint || !s.area) return;
    const a = s.area;
    stock(
      (c) => {
        const x = L.nodeX(c),
          z = L.nodeZ(c);
        return L.lvOf(c) === (a.lv ?? 0) && x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1;
      },
      `${name(i)} safe room`,
    );
  });

  // Mounted guns: reachable, and every Big Hold On has one at its stand (within BIG_MOUNT_TILES path tiles of the waypoint).
  const mountCell = (m: (typeof def.mounts)[number]) =>
    L.node(cellOf(m.x), cellOf(m.z), L.storeyOf(m.y));
  for (const m of def.mounts ?? [])
    if (all[mountCell(m)] >= INF)
      errors.push(`mount #${m.id} (${m.kind}) at tile ${tile(mountCell(m))} is unreachable`);
  def.steps.forEach((s, i) => {
    if (!s.big) return;
    if (!s.hold) {
      errors.push(`${name(i)}: big is only for holdouts (a holdout step, or a use step with hold)`);
      return;
    }
    if (s.hold < 120)
      warnings.push(`${name(i)}: a Big Hold On should last at least 120 s (has ${s.hold})`);
    // A use step's stand is its machine (a solid tile): search from the tiles round it, as the reachability check does.
    const open = L.doorsAfter(i),
      from =
        s.kind === 'use' || s.kind === 'ride'
          ? useCells(s.at.x, s.at.z, s.at.y ?? 0).filter((c) => !L.blocked(c, open))
          : [cell(s.at)];
    const near = L.distanceField(from, open);
    const has = (def.mounts ?? []).some((m) => near[mountCell(m)] <= BIG_MOUNT_TILES);
    if (!has)
      errors.push(
        `${name(i)}: a Big Hold On needs a mounted gun (LevelBuilder.mount) within ${BIG_MOUNT_TILES} path tiles of its stand`,
      );
  });
  // Holdout lanes: only on holdouts; each lane's floor must reach the stand; stages may only name lanes
  // the step has; gates need what they wait on. In a Big Hold On every front lane (all but 'C', the
  // flank) must come into some mounted gun's arc: where the lane's nearest cells to the stand lie, seen
  // from the gun, is within MOUNT.arc of where it faces.
  def.steps.forEach((s, i) => {
    const names = Object.keys(s.lanes ?? {});
    if (names.length && !s.hold && s.kind !== 'holdout') {
      errors.push(`${name(i)}: lanes are only for holdouts`);
      return;
    }
    const open = L.doorsAfter(i),
      stand =
        s.kind === 'use' || s.kind === 'ride'
          ? useCells(s.at.x, s.at.z, s.at.y ?? 0).filter((c) => !L.blocked(c, open))
          : [cell(s.at)];
    const d = L.distanceField(stand, open);
    for (const n of names) {
      const cells = s.lanes![n].flatMap((r) => rectNodes(r, open)).filter((c) => d[c] < INF);
      if (!cells.length) {
        errors.push(`${name(i)}: lane ${n} has no floor that reaches the stand`);
        continue;
      }
      if (!s.big || n === 'C') continue;
      cells.sort((a, b) => d[a] - d[b]);
      const near = cells.slice(0, Math.max(1, Math.ceil(cells.length * 0.1)));
      const ex = (near.reduce((v, c) => v + L.nodeX(c), 0) / near.length) * TILE + TILE / 2,
        ez = (near.reduce((v, c) => v + L.nodeZ(c), 0) / near.length) * TILE + TILE / 2;
      const covered = (def.mounts ?? []).some((m) => {
        const dx = ex - m.x,
          dz = ez - m.z,
          fx = -Math.sin(m.yaw),
          fz = -Math.cos(m.yaw),
          len = Math.hypot(dx, dz) || 1;
        return (
          Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / len))) <= MOUNT.arc && len < 90
        );
      });
      if (!covered)
        errors.push(
          `${name(i)}: front lane ${n} (enters near ${Math.round(ex / TILE)},${Math.round(ez / TILE)}) is outside every mounted gun's arc`,
        );
    }
    for (const g of s.holdScript ?? [])
      for (const n of [...(g.lanes ?? []), ...(g.push ?? [])])
        if (!names.includes(n))
          errors.push(`${name(i)}: stage ${g.kind} names lane ${n}, which the step does not have`);
    let last = -1;
    for (const g of s.gates ?? []) {
      if (g.at < last) errors.push(`${name(i)}: gates must be in order of \`at\``);
      last = g.at;
      if (
        g.items !== undefined &&
        (!s.group ||
          g.items > def.pickups.filter((p) => p.kind === 'item' && p.group === s.group).length)
      )
        errors.push(
          `${name(i)}: gate at ${g.at} s waits for ${g.items} items of group "${s.group}", which the map does not have`,
        );
      if (g.carry !== undefined) {
        const items = def.pickups.filter((p) => p.kind === 'item' && p.group === s.group);
        if (!s.group || g.carry > items.length)
          errors.push(
            `${name(i)}: gate at ${g.at} s waits for ${g.carry} carried items of group "${s.group}", which the map does not have`,
          );
        if (!g.area)
          errors.push(`${name(i)}: a carry gate needs an area (where the items are delivered)`);
        if (g.items !== undefined || g.secs !== undefined)
          errors.push(`${name(i)}: a carry gate takes no items or secs`);
        if (g.area && items.some((p) => rectNodes(g.area!, open).includes(cell(p))))
          errors.push(
            `${name(i)}: an item of group "${s.group}" already lies in the gate's delivery area`,
          );
      }
      if (g.area && !rectNodes(g.area, open).some((c) => d[c] < INF))
        errors.push(`${name(i)}: gate at ${g.at} s has an area nobody can reach`);
    }
  });
  if (!def.steps.some((s) => s.big))
    warnings.push('no Big Hold On step (big: true) in this chapter');

  checkTraps(L, errors, warnings);
  checkCh5(L, errors, warnings);
  checkPropSizes(L, warnings);
  checkLongStraightRoads(L, warnings, all);
  // Look checks (shared/validate-look.ts): warnings only; new or reworked maps should carry none.
  for (const f of findLookIssues(L))
    warnings.push(
      `look ${f.kind}: ${f.msg} at tile ${f.x},${f.z}${f.lv ? ` (storey ${f.lv})` : ''}`,
    );

  const usedDoors = new Set(def.steps.flatMap((s) => [...s.opens, ...(s.bossOpens ?? [])]));
  // A lift may stay shut for good (a faulted car is set dressing); any other door that never opens is a mistake.
  for (const d of def.doors)
    if (!usedDoors.has(d.id) && d.kind !== 'lift' && d.kind !== 'side')
      warnings.push(`door ${d.id} at ${d.x0},${d.z0} is never opened`);
  // A 'boss' door is the boss's body: only its boss's death may open it.
  for (const d of def.doors)
    if (
      d.look !== undefined &&
      (d.kind !== 'barricade' || !['tanker', 'container', 'flatbed', 'float'].includes(d.look))
    )
      errors.push(
        `door ${d.id} at ${d.x0},${d.z0}: look '${d.look}' is only for 'barricade' doors ('tanker', 'container', 'flatbed' or 'float')`,
      );
  for (const d of def.doors)
    if (d.kind === 'boss' && def.steps.some((s) => s.opens.includes(d.id)))
      errors.push(
        `door ${d.id} at ${d.x0},${d.z0} is a 'boss' door: open it with bossOpens, not opens`,
      );

  // Wanderer regions (server populates each once per attempt).
  const reg = wandererRegions(L);
  def.density.forEach((r, k) => {
    let n = 0;
    for (let z = r.z0; z <= r.z1; z++)
      for (let x = r.x0; x <= r.x1; x++)
        for (let k = 0; k < L.levels; k++) n += reg.spawnable[L.node(x, z, k)];
    if (!n)
      warnings.push(
        `density rect #${k + 1} (${r.x0},${r.z0})-(${r.x1},${r.z1}) covers no spawnable floor`,
      );
  });
  const wanderers = {
    regions: reg.list.length,
    budget: Math.round(reg.list.reduce((a, r) => a + r.weight, 0)),
  };

  // Way signs (docs/wayfinding-and-story-props.md "Way signs"): a wall sign stands on open floor with solid wall behind it; a board on open floor.
  for (const d of def.decos) {
    if (d.kind !== 'waysign') continue;
    const lv = L.storeyOf(d.y - (waySignStands(d.look) ? 0 : 1)),
      bx = -Math.sin(d.rot ?? 0),
      bz = -Math.cos(d.rot ?? 0);
    const wall = !waySignStands(d.look);
    const ox = Math.floor(d.x / TILE - (wall ? bx * 0.3 : 0)),
      oz = Math.floor(d.z / TILE - (wall ? bz * 0.3 : 0));
    const at = `waysign "${d.text ?? ''}" at ${ox},${oz}${lv ? ` (storey ${lv})` : ''}`;
    if (!L.inBounds(ox, oz) || !L.walkable(L.node(ox, oz, lv)))
      errors.push(`${at}: not on open floor`);
    else if (wall) {
      const wx = Math.floor(d.x / TILE + bx * 0.3),
        wz = Math.floor(d.z / TILE + bz * 0.3);
      const polyBacked =
        L.hasPolyAt(d.x + bx * 0.6, d.y, d.z + bz * 0.6) ||
        L.hasPolyAt(d.x + bx * 1.2, d.y, d.z + bz * 1.2);
      if (L.inBounds(wx, wz) && L.walkable(L.node(wx, wz, lv)) && !polyBacked)
        errors.push(`${at}: no wall behind it (${wx},${wz} is open floor)`);
    }
  }

  const pickups: Record<string, number> = {};
  for (const p of def.pickups) pickups[p.kind] = (pickups[p.kind] ?? 0) + 1;
  const pathMetres = pathTiles * TILE;
  // Rough pacing model: careful co-op advance (fighting, looting, regrouping) runs 0.9–1.6 m/s,
  // plus holdouts and ~20–40 s of reading/regrouping per step.
  const n = def.steps.length;
  const estMinutes: [number, number] = [
    Math.round((pathMetres / 1.6 + holdSeconds + n * 20) / 60),
    Math.round((pathMetres / 0.9 + holdSeconds * 1.2 + n * 40) / 60),
  ];
  return {
    id: def.id,
    errors,
    warnings,
    steps,
    stats: {
      size: `${W}x${H}${L.levels > 1 ? `x${L.levels}` : ''}`,
      walkable,
      pathMetres,
      holdSeconds,
      estMinutes,
      checkpoints: def.steps.filter((s) => s.checkpoint).length,
      doors: def.doors.length,
      pickups,
      notes: def.notes.length,
      wanderers,
    },
  };
}
