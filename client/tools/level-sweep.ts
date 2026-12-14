// The level viewer's review sweep: enough camera poses to see a whole chapter, not just its steps (`level-shots.ts`).
// Worked out from the map alone, deterministic for a given map and options, so two runs on one map give one plan.
//
// Frame kinds:
// - `street`: one stand point per `grid` m cell of every storey's walkable floor, looking `yaws` ways round.
// - `route`: every `route` m along the critical path (spawn → each step), looking the way the team walks.
// - `subject`: every prop, in clusters (props a few metres apart are one scene), from `angles` bearings round it.
// - `door`: every door and look-alike side door, from each side it can be seen from.
// - `suspect`: every static-check finding handed in (a tile and a message), from a few metres off.
// - `overview`: one high oblique view per ground-storey sector, for reading the route and the district at a glance
//   (captured without fog).
//
// Frames are grouped into `sector`s (square map regions, `sector` tiles a side, per storey), ordered along the route,
// then packed into `batch`es of at most `batch` frames: one batch is one reviewer's share.
import { F, type Level, type Vec2 } from '../../shared/level';
import { PLAYER, STOREY, TILE } from '../../shared/constants';
import type { Pose } from './level-cam';
import { clear, fan, gap, stand, things, threeQuarter, type Thing } from './level-shots';

export type FrameKind = 'street' | 'route' | 'subject' | 'door' | 'suspect' | 'overview';
export const FRAME_KINDS: FrameKind[] = [
  'overview',
  'route',
  'street',
  'subject',
  'door',
  'suspect',
];

/** Defect classes a reviewer files against a frame; what each means and how to fix it: `docs/map-defects.md`. */
export const DEFECT_CLASSES = [
  'story',
  'dead',
  'scene',
  'orient',
  'fit',
  'detail',
  'bland',
  'overlap',
  'seam',
  'door',
  'path',
  'light',
  'sign',
  'hole',
  'other',
] as const;
export type DefectClass = (typeof DEFECT_CLASSES)[number];
export type Severity = 'P0' | 'P1' | 'P2';
export interface Defect {
  class: DefectClass;
  severity: Severity;
  /** What is wrong, as the frame's subjects name it (`prop#12 bench`), or what is seen. */ subject: string;
  /** What is wrong, in one line. */ note: string;
  /** The root-cause fix: the map line, the builder or the blueprint to change. */ fix: string;
}
/** One frame in a reviewer's ledger. `blind`: the frame shows nothing usable (in a wall, black): a sweep bug. */
export interface LedgerFrame {
  id: string;
  kind: FrameKind;
  image: string;
  tile: [number, number, number];
  step: number;
  subjects: string[];
  verdict: null | 'ok' | 'defects' | 'blind';
  defects: Defect[];
}

/** A static-check finding to look at (see `shared/validate-look.ts`). */
export interface Suspect {
  kind: string;
  x: number;
  z: number;
  lv: number;
  msg: string;
}

export interface SweepFrame {
  /** `<batch>-<nnn>`: stable within one plan. */
  id: string;
  kind: FrameKind;
  /** The quest step the map is shown at (doors, items, vehicles). */
  step: number;
  /** Radians, as `level-cam` takes it. */
  pose: Pose;
  /** The tile the frame is about: [x, z, storey]. */
  tile: [number, number, number];
  /** What the frame is of, for the reviewer: `prop#12 bench/park_bench`, `door#3 side`, `look orient: ...`. */
  subjects: string[];
  sector: string;
  batch: string;
}

export interface SweepOpts {
  /** Street grid cell (metres). */ grid: number;
  /** Bearings per street stand point. */ yaws: number;
  /** Route frame spacing (metres). */ route: number;
  /** Bearings per prop cluster. */ angles: number;
  /** Sector side (tiles). */ sector: number;
  /** Most frames per batch. */ batch: number;
  /** Only these sectors (ids), or all. */ sectors?: string[];
  /** Only these frame kinds, or all (coverage still counts what the full plan would see). */ kinds?: FrameKind[];
}
export const SWEEP_DEFAULTS: SweepOpts = {
  grid: 16,
  yaws: 4,
  route: 16,
  angles: 2,
  sector: 40,
  batch: 90,
};

export interface SweepSector {
  id: string;
  lv: number;
  /** Tile rect. */ x0: number;
  z0: number;
  x1: number;
  z1: number;
  frames: number;
}
export interface SweepBatch {
  id: string;
  sectors: string[];
  frames: number;
}
export interface SweepCoverage {
  props: number;
  /** Props in at least one subject frame. */ propsSeen: number;
  /** Props seen from at least two bearings. */ propsTwoAngles: number;
  doors: number;
  doorsSeen: number;
  walkable: number;
  /** Walkable tiles within `grid` m of a street or route eye on their storey (in the full plan, whatever the filters). */
  walkableNearEye: number;
  routeMetres: number;
  suspects: number;
  suspectsSeen: number;
}
export interface SweepPlan {
  id: string;
  title: string;
  opts: SweepOpts;
  frames: SweepFrame[];
  sectors: SweepSector[];
  batches: SweepBatch[];
  coverage: SweepCoverage;
}

const EYE = PLAYER.eye;
const TAU = Math.PI * 2;
const yawTo = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
const okFloor = (L: Level, n: number) => L.walkable(n) && L.def.doorCell[n] < 0 && !L.def.ramp[n];

interface Anchor {
  x: number;
  y: number;
  z: number;
  lv: number;
}
interface Draft {
  kind: FrameKind;
  step: number;
  pose: Pose;
  tile: [number, number, number];
  subjects: string[];
}

/** Looking from (ex, ey, ez) at (ax, ay, az). */
function aim(ex: number, ey: number, ez: number, ax: number, ay: number, az: number): Pose {
  const d = Math.hypot(ax - ex, az - ez);
  return {
    x: ex,
    y: ey,
    z: ez,
    yaw: yawTo(ax - ex, az - ez),
    pitch: Math.max(-0.9, Math.min(0.5, Math.atan2(ay - ey, Math.max(0.1, d)))),
  };
}

/**
 * Up to `n` eyes round `a`, one per bearing sector (n equal slices of the circle), each on open floor of `a`'s
 * storey between `min` and `max` m off, with a clear line to `a` (doors of mask `open`), keeping clear of every
 * thing not in `subject`. Best per slice: nearest the `ideal` distance, clearest of things, widest view.
 */
function ringEyes(
  L: Level,
  near: Thing[],
  subject: Set<Thing>,
  a: Anchor,
  o: { n: number; min: number; max: number; ideal: number; open: number; tol: number },
): { pose: Pose; n: number }[] {
  const R = Math.ceil(o.max / TILE) + 1,
    tx = Math.floor(a.x / TILE),
    tz = Math.floor(a.z / TILE),
    ty = a.y + 0.9,
    best: ({ pose: Pose; n: number; s: number } | null)[] = new Array(o.n).fill(null);
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++) {
      const x = tx + dx,
        z = tz + dz;
      if (!L.inBounds(x, z)) continue;
      const n = L.node(x, z, a.lv);
      if (!okFloor(L, n)) continue;
      const c = L.centre(n),
        d = Math.hypot(c.x - a.x, c.z - a.z);
      if (d < o.min || d > o.max) continue;
      let keep = Infinity;
      for (const t of near) if (!subject.has(t)) keep = Math.min(keep, gap(t, c.x, c.z));
      if (keep < 0.6) continue;
      const ey = c.y + EYE,
        len = Math.hypot(d, ty - ey);
      if (
        L.ray(c.x, ey, c.z, (a.x - c.x) / len, (ty - ey) / len, (a.z - c.z) / len, len, o.open) <
        len - o.tol
      )
        continue;
      const bearing = (Math.atan2(c.x - a.x, c.z - a.z) + TAU) % TAU,
        k = Math.min(o.n - 1, Math.floor(bearing / (TAU / o.n))),
        pose = aim(c.x, ey, c.z, a.x, ty, a.z),
        s =
          -Math.abs(d - o.ideal) * 0.8 +
          Math.min(keep, 2.5) +
          fan(L, c.x, ey, c.z, pose.yaw, o.open) * 0.05;
      if (!best[k] || s > best[k]!.s + 1e-6) best[k] = { pose, n, s };
    }
  return best.filter((b): b is { pose: Pose; n: number; s: number } => b !== null);
}

/** The step whose waypoint is nearest (x, z) on storey `lv` (its doors are the ones the team meets there). */
function nearestStep(L: Level, x: number, z: number, lv: number): number {
  let best = 0,
    bd = Infinity;
  L.def.steps.forEach((s, i) => {
    const d = Math.hypot(s.at.x - x, s.at.z - z) + (L.storeyOf(s.at.y ?? 0) === lv ? 0 : 40);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}

/** Props of one storey a few metres apart, as scenes: single-linkage within `link` m, no scene wider than `cap` m. */
function clusters(L: Level, link = 3, cap = 14): number[][] {
  const P = L.def.props,
    box = P.map((p) => ({
      x0: p.x * TILE,
      z0: p.z * TILE,
      x1: (p.x + p.w) * TILE,
      z1: (p.z + p.d) * TILE,
      lv: p.lv ?? 0,
    })),
    used = new Uint8Array(P.length),
    order = P.map((_, i) => i).sort(
      (a, b) => box[a].lv - box[b].lv || box[a].z0 - box[b].z0 || box[a].x0 - box[b].x0,
    ),
    out: number[][] = [];
  for (const seed of order) {
    if (used[seed]) continue;
    used[seed] = 1;
    const group = [seed],
      bb = { ...box[seed] };
    for (let grew = true; grew;) {
      grew = false;
      for (const j of order) {
        if (used[j] || box[j].lv !== bb.lv) continue;
        const b = box[j];
        const near = group.some((i) => {
          const a = box[i];
          return (
            Math.hypot(
              Math.max(a.x0 - b.x1, 0, b.x0 - a.x1),
              Math.max(a.z0 - b.z1, 0, b.z0 - a.z1),
            ) <= link
          );
        });
        if (!near) continue;
        const nx0 = Math.min(bb.x0, b.x0),
          nz0 = Math.min(bb.z0, b.z0),
          nx1 = Math.max(bb.x1, b.x1),
          nz1 = Math.max(bb.z1, b.z1);
        if (Math.max(nx1 - nx0, nz1 - nz0) > cap) continue;
        Object.assign(bb, { x0: nx0, z0: nz0, x1: nx1, z1: nz1 });
        used[j] = 1;
        group.push(j);
        grew = true;
      }
    }
    out.push(group);
  }
  return out;
}

const propName = (L: Level, i: number) => {
  const p = L.def.props[i];
  return `prop#${i} ${p.type}${p.look ? `/${p.look}` : ''}${p.skin && typeof p.skin === 'string' ? `:${p.skin}` : ''} @${p.x},${p.z}${p.lv ? ` L${p.lv}` : ''}`;
};

/** The floor height under (x, z) on storey `lv`: the nearest open floor's, else the storey's base. */
function floorY(L: Level, x: number, z: number, lv: number): number {
  const s = stand(L, x, lv * STOREY, z);
  return s && L.storeyOf(s.y) === lv ? s.y : lv * STOREY;
}

/** The sweep plan of a chapter. `suspects` are static-check findings to look at (empty: none). */
export function buildSweep(
  L: Level,
  opts: Partial<SweepOpts> = {},
  suspects: Suspect[] = [],
): SweepPlan {
  const o: SweepOpts = { ...SWEEP_DEFAULTS, ...opts },
    def = L.def,
    all = things(L),
    drafts: Draft[] = [];
  const thingsNear = (x: number, z: number, lv: number, r: number) =>
    all.filter((t) => t.lv === lv && gap(t, x, z) < r);

  // --- route: spawn → each step's waypoint, at each leg's door state.
  const routePts: { x: number; z: number; lv: number }[] = [];
  let routeMetres = 0;
  {
    const every = Math.max(1, Math.round(o.route / TILE));
    let from: Vec2 | undefined = def.spawns[0];
    def.steps.forEach((s, i) => {
      if (!from) {
        from = s.at;
        return;
      }
      const open = L.doorsAfter(i),
        a = stand(L, from.x, from.y ?? 0, from.z),
        b = stand(L, s.at.x, s.at.y ?? 0, s.at.z);
      from = s.at;
      if (!a || !b || a.n === b.n) return;
      const field = L.distanceField([b.n], open);
      if (field[a.n] >= 32767) return;
      const path = [a.n];
      for (let cur = a.n; cur !== b.n;) {
        let next = -1;
        for (let k = 0; k < 4; k++) {
          const m = L.adj[cur * 4 + k];
          if (m >= 0 && field[m] < field[next < 0 ? cur : next]) next = m;
        }
        if (next < 0) break;
        path.push((cur = next));
      }
      routeMetres += (path.length - 1) * TILE;
      for (let k = 0; k < path.length; k += every) {
        const c = L.centre(path[k]),
          ahead = L.centre(path[Math.min(path.length - 1, k + 6)]),
          lv = L.lvOf(path[k]);
        routePts.push({ x: c.x, z: c.z, lv });
        if (path[k] === b.n) continue;
        const yaw = yawTo(ahead.x - c.x, ahead.z - c.z);
        drafts.push({
          kind: 'route',
          step: i,
          pose: { x: c.x, y: c.y + EYE, z: c.z, yaw, pitch: -0.06 },
          tile: [L.nodeX(path[k]), L.nodeZ(path[k]), lv],
          subjects: [`route to step ${i}: ${s.objective}`],
        });
      }
    });
  }

  // --- street: one stand point per grid cell, several bearings.
  const g = Math.max(2, Math.round(o.grid / TILE));
  for (let lv = 0; lv < L.levels; lv++)
    for (let cz = 0; cz < L.H; cz += g)
      for (let cx = 0; cx < L.W; cx += g) {
        const mx = (cx + g / 2) * TILE,
          mz = (cz + g / 2) * TILE,
          near = thingsNear(mx, mz, lv, g * TILE);
        let pick = -1,
          ps = -Infinity;
        for (let z = cz; z < Math.min(L.H, cz + g); z++)
          for (let x = cx; x < Math.min(L.W, cx + g); x++) {
            const n = L.node(x, z, lv);
            if (!okFloor(L, n)) continue;
            const c = L.centre(n);
            let keep = Infinity;
            for (const t of near) keep = Math.min(keep, gap(t, c.x, c.z));
            const s = Math.min(keep, 2.5) - Math.hypot(c.x - mx, c.z - mz) * 0.15;
            if (s > ps + 1e-6) {
              ps = s;
              pick = n;
            }
          }
        if (pick < 0) continue;
        const c = L.centre(pick),
          ey = c.y + EYE,
          step = nearestStep(L, c.x, c.z, lv),
          open = L.doorsAfter(step),
          turn = ((cx / g + cz / g) % 2) * (Math.PI / o.yaws);
        for (let k = 0; k < o.yaws; k++) {
          const yaw = turn + (k * TAU) / o.yaws;
          if (clear(L, c.x, ey, c.z, yaw, open, 6) < 2.5) continue;
          drafts.push({
            kind: 'street',
            step,
            pose: { x: c.x, y: ey, z: c.z, yaw, pitch: -0.06 },
            tile: [L.nodeX(pick), L.nodeZ(pick), lv],
            subjects: [],
          });
        }
      }

  // --- subject: prop clusters from several bearings.
  const propAngles = new Uint8Array(def.props.length);
  for (const group of clusters(L)) {
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const i of group) {
      const p = def.props[i];
      x0 = Math.min(x0, p.x * TILE);
      z0 = Math.min(z0, p.z * TILE);
      x1 = Math.max(x1, (p.x + p.w) * TILE);
      z1 = Math.max(z1, (p.z + p.d) * TILE);
    }
    const lv = def.props[group[0]].lv ?? 0,
      ax = (x0 + x1) / 2,
      az = (z0 + z1) / 2,
      half = Math.max(x1 - x0, z1 - z0) / 2,
      a: Anchor = { x: ax, y: floorY(L, ax, az, lv), z: az, lv },
      near = thingsNear(ax, az, lv, half + 14),
      subject = new Set(
        near.filter(
          (t) => t.x0 >= x0 - 0.01 && t.x1 <= x1 + 0.01 && t.z0 >= z0 - 0.01 && t.z1 <= z1 + 0.01,
        ),
      ),
      step = nearestStep(L, ax, az, lv),
      eyes = ringEyes(L, near, subject, a, {
        n: o.angles,
        min: half + 1.5,
        max: half + 10,
        ideal: half + 4,
        open: L.doorsAfter(step),
        tol: half + 0.8,
      }),
      names = group.map((i) => propName(L, i)),
      tile: [number, number, number] = [Math.floor(ax / TILE), Math.floor(az / TILE), lv];
    for (const e of eyes)
      drafts.push({ kind: 'subject', step, pose: e.pose, tile, subjects: names });
    if (!eyes.length) {
      // Nowhere to stand with a view (a walled-in yard, a roof): look down on it.
      const room = L.ray(ax, a.y + 0.5, az, 0, 1, 0, 14, L.doorsAfter(step));
      drafts.push({
        kind: 'subject',
        step,
        pose: {
          x: ax,
          y: a.y + 0.5 + Math.max(1.5, room - 0.4),
          z: az + 0.01,
          yaw: 0,
          pitch: -1.5,
        },
        tile,
        subjects: names,
      });
    }
    for (const i of group) propAngles[i] = Math.max(propAngles[i], eyes.length || 1);
  }

  // --- door: every door and look-alike, from each side it shows.
  let doorsSeen = 0;
  const doorList: {
    name: string;
    r: { x0: number; z0: number; x1: number; z1: number };
    lv: number;
    step: number;
  }[] = [];
  for (const d of def.doors) {
    if (d.kind === 'boss') continue;
    const opener = def.steps.findIndex((s) => s.opens.includes(d.id));
    doorList.push({
      name: `door#${d.id} ${d.kind}${d.label ? ` "${d.label}"` : ''}`,
      r: d,
      lv: d.lv,
      step: opener,
    });
  }
  for (const f of def.fakeDoors)
    doorList.push({ name: `look-alike side door @${f.x0},${f.z0}`, r: f, lv: f.lv, step: -1 });
  for (const d of doorList) {
    const ax = ((d.r.x0 + d.r.x1 + 1) / 2) * TILE,
      az = ((d.r.z0 + d.r.z1 + 1) / 2) * TILE,
      step = d.step >= 0 ? d.step : nearestStep(L, ax, az, d.lv),
      a: Anchor = { x: ax, y: d.lv * STOREY + 0.3, z: az, lv: d.lv },
      near = thingsNear(ax, az, d.lv, 14),
      subject = new Set(near.filter((t) => gap(t, ax, az) <= 1.5)),
      eyes = ringEyes(L, near, subject, a, {
        n: 2,
        min: 2.5,
        max: 9,
        ideal: 5,
        open: L.doorsAfter(step),
        tol: 1.6,
      });
    if (eyes.length) doorsSeen++;
    for (const e of eyes)
      drafts.push({
        kind: 'door',
        step,
        pose: e.pose,
        tile: [Math.floor(ax / TILE), Math.floor(az / TILE), d.lv],
        subjects: [d.name],
      });
  }

  // --- suspect: static-check findings.
  let suspectsSeen = 0;
  for (const s of suspects) {
    const ax = (s.x + 0.5) * TILE,
      az = (s.z + 0.5) * TILE,
      a: Anchor = { x: ax, y: floorY(L, ax, az, s.lv), z: az, lv: s.lv },
      step = nearestStep(L, ax, az, s.lv),
      open = L.doorsAfter(step),
      near = thingsNear(ax, az, s.lv, 14),
      subject = new Set(near.filter((t) => gap(t, ax, az) <= 1.2)),
      eyes = ringEyes(L, near, subject, a, { n: 1, min: 2, max: 10, ideal: 5, open, tol: 2 }),
      tile: [number, number, number] = [s.x, s.z, s.lv],
      label = [`look ${s.kind}: ${s.msg}`];
    if (eyes.length) {
      suspectsSeen++;
      const e = eyes[0];
      drafts.push({ kind: 'suspect', step, pose: e.pose, tile, subjects: label });
      const hi = threeQuarter(L, e.pose.x, e.pose.y - EYE, e.pose.z, e.n, e.pose.yaw);
      drafts.push({
        kind: 'suspect',
        step,
        pose: aim(hi.x, hi.y, hi.z, ax, a.y, az),
        tile,
        subjects: label,
      });
    } else {
      const room = L.ray(ax, a.y + 0.5, az, 0, 1, 0, 14, open);
      drafts.push({
        kind: 'suspect',
        step,
        pose: {
          x: ax,
          y: a.y + 0.5 + Math.max(1.5, room - 0.4),
          z: az + 0.01,
          yaw: 0,
          pitch: -1.5,
        },
        tile,
        subjects: label,
      });
    }
  }

  // --- sectors, in route order.
  const S = Math.max(8, o.sector),
    secId = (x: number, z: number, lv: number) =>
      `L${lv}-${Math.floor(x / S)}-${Math.floor(z / S)}`,
    secMap = new Map<string, SweepSector>();
  for (const d of drafts) {
    const id = secId(d.tile[0], d.tile[1], d.tile[2]);
    if (!secMap.has(id)) {
      const sx = Math.floor(d.tile[0] / S),
        sz = Math.floor(d.tile[1] / S);
      secMap.set(id, {
        id,
        lv: d.tile[2],
        x0: sx * S,
        z0: sz * S,
        x1: Math.min(L.W, (sx + 1) * S) - 1,
        z1: Math.min(L.H, (sz + 1) * S) - 1,
        frames: 0,
      });
    }
  }
  // overview: one high oblique per ground-storey sector, from outside its south-west corner.
  for (const sec of secMap.values()) {
    if (sec.lv !== 0) continue;
    const cx = ((sec.x0 + sec.x1 + 1) / 2) * TILE,
      cz = ((sec.z0 + sec.z1 + 1) / 2) * TILE,
      ex = sec.x0 * TILE - 4,
      ez = (sec.z1 + 1) * TILE + 4;
    drafts.push({
      kind: 'overview',
      step: nearestStep(L, cx, cz, 0),
      pose: aim(ex, 30, ez, cx, 0, cz),
      tile: [Math.floor((sec.x0 + sec.x1) / 2), Math.floor((sec.z0 + sec.z1) / 2), 0],
      subjects: [`overview of sector ${sec.id}`],
    });
  }
  const routeRank = (sec: SweepSector) => {
    const cx = ((sec.x0 + sec.x1 + 1) / 2) * TILE,
      cz = ((sec.z0 + sec.z1 + 1) / 2) * TILE;
    let best = Infinity;
    routePts.forEach((p, i) => {
      const d = Math.hypot(p.x - cx, p.z - cz) + (p.lv === sec.lv ? 0 : 30);
      best = Math.min(best, i + d / TILE);
    });
    return best + sec.lv * 0.001;
  };
  const wanted = o.sectors?.length ? new Set(o.sectors) : null;
  const sectors = [...secMap.values()]
    .filter((s) => !wanted || wanted.has(s.id))
    .map((s) => ({ s, r: routeRank(s) }))
    .sort((a, b) => a.r - b.r || a.s.id.localeCompare(b.s.id))
    .map(({ s }) => s);
  const kinds = o.kinds?.length ? new Set(o.kinds) : null;
  const bySec = new Map<string, Draft[]>();
  for (const d of drafts) {
    const id = secId(d.tile[0], d.tile[1], d.tile[2]);
    if ((wanted && !wanted.has(id)) || (kinds && !kinds.has(d.kind))) continue;
    (bySec.get(id) ?? bySec.set(id, []).get(id)!).push(d);
  }
  for (const list of bySec.values())
    list.sort(
      (a, b) => FRAME_KINDS.indexOf(a.kind) - FRAME_KINDS.indexOf(b.kind) || a.step - b.step,
    );

  // --- batches: sectors packed in route order, a big sector split across batches.
  const frames: SweepFrame[] = [],
    batches: SweepBatch[] = [];
  let cur: SweepBatch | null = null;
  const open = () => {
    cur = { id: `b${String(batches.length + 1).padStart(2, '0')}`, sectors: [], frames: 0 };
    batches.push(cur);
    return cur;
  };
  for (const sec of sectors) {
    const list = bySec.get(sec.id) ?? [];
    sec.frames = list.length;
    if (!list.length) continue;
    for (const d of list) {
      let b: SweepBatch = cur ?? open();
      if (b.frames >= o.batch) b = open();
      if (!b.sectors.includes(sec.id)) b.sectors.push(sec.id);
      b.frames++;
      frames.push({
        ...d,
        id: `${b.id}-${String(b.frames).padStart(3, '0')}`,
        sector: sec.id,
        batch: b.id,
      });
    }
    // Start the next sector in a fresh batch when this one is past two thirds full, so batches stay whole districts.
    if (cur && (cur as SweepBatch).frames > (o.batch * 2) / 3) cur = null;
  }

  // --- coverage.
  let walkable = 0,
    nearEye = 0;
  const seen = new Uint8Array(L.W * L.H * L.levels),
    r = Math.ceil(o.grid / TILE);
  for (const f of drafts) {
    if (f.kind !== 'street' && f.kind !== 'route') continue;
    const [x, z, lv] = f.tile;
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++)
        if (L.inBounds(x + dx, z + dz) && dx * dx + dz * dz <= r * r)
          seen[L.node(x + dx, z + dz, lv)] = 1;
  }
  for (let n = 0; n < seen.length; n++)
    if (L.walkable(n) && L.def.floor[n] !== F.NONE) {
      walkable++;
      if (seen[n]) nearEye++;
    }
  const coverage: SweepCoverage = {
    props: def.props.length,
    propsSeen: [...propAngles].filter((v) => v > 0).length,
    propsTwoAngles: [...propAngles].filter((v) => v >= 2).length,
    doors: doorList.length,
    doorsSeen,
    walkable,
    walkableNearEye: nearEye,
    routeMetres,
    suspects: suspects.length,
    suspectsSeen,
  };
  return {
    id: def.id,
    title: def.title,
    opts: o,
    frames,
    sectors: sectors.filter((s) => s.frames),
    batches,
    coverage,
  };
}
