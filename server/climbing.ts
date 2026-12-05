// Short, directed shortcuts for chasing commons. Kept out of the survivor walk graph and director fields.
import { STOREY, TILE, ZSTATE } from '../shared/constants';
import {
  F,
  PROP_TOP,
  RAMP_DX,
  RAMP_DZ,
  type Level,
  type Pos3,
  type PropType,
} from '../shared/level';
import type { Zombie } from './types';
import type { ChapterData } from './chapterdata';
import type { ZCtx } from './room';
import { INF } from './tuning';

const MAX_RISE = 1.8;
const AXES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const LOW_PROPS: Partial<Record<PropType, number>> = {
  car: PROP_TOP.car,
  barrel: PROP_TOP.barrel,
  bed: PROP_TOP.bed,
  counter: PROP_TOP.counter,
  barrier: 0.9,
  bench: 1.05,
  pallet: 1,
};

export interface ClimbLink {
  to: number;
  foot: Pos3;
  land: Pos3;
  top: number; // absolute height the feet must clear
  length: number; // horizontal metres from takeoff to landing
  cells: number[]; // reserve the lane, including takeoff and landing, while a body is on it
}

export function climbRoutes(L: Level): Map<number, ClimbLink[]> {
  const routes = new Map<number, ClimbLink[]>();
  const def = L.def;
  const floor = (n: number) => L.walkable(n) && def.floor[n] !== F.SAFE && def.doorCell[n] < 0;
  const at = (x: number, z: number, lv: number) => (L.inBounds(x, z) ? L.node(x, z, lv) : -1);

  // Also offer a route on its straight approach, before ordinary pathfinding turns around the obstacle.
  function add(from: number, to: number, top: number, dx: number, dz: number) {
    const foot = L.centre(from),
      land = L.centre(to);
    const cells = [from];
    const length = Math.hypot(foot.x - land.x, foot.z - land.z);
    for (let i = 1; i < length / TILE; i++)
      cells.push(at(L.nodeX(from) + i * dx, L.nodeZ(from) + i * dz, L.lvOf(from)));
    cells.push(to);
    const link = {
      to,
      foot,
      land,
      top,
      length,
      cells,
    };
    const register = (n: number) => {
      const options = routes.get(n);
      if (options) options.push(link);
      else routes.set(n, [link]);
    };
    // An angled chase can use any crossing through the cover it actually hits.
    for (let i = 1; i < cells.length - 1; i++) register(cells[i]);
    for (let back = 0; back <= 3; back++) {
      const n = at(L.nodeX(from) - back * dx, L.nodeZ(from) - back * dz, L.lvOf(from));
      if (!floor(n) || (back && (def.ramp[n] || def.ramp[from]))) break;
      register(n);
    }
  }

  // Overlapping tall scenery vetoes a low prop on the same tile.
  const heights = new Map<number, number>();
  for (const p of def.props) {
    const h = LOW_PROPS[p.type] ?? Infinity;
    for (let z = p.z; z < p.z + p.d; z++)
      for (let x = p.x; x < p.x + p.w; x++) {
        const n = at(x, z, p.lv ?? 0);
        if (
          n >= 0 &&
          def.propCell[n] &&
          def.solid[n] &&
          def.floor[n] !== F.NONE &&
          def.floor[n] !== F.SAFE &&
          def.floor[n] !== F.WATER &&
          !def.air[n]
        )
          heights.set(n, Math.max(h, heights.get(n) ?? 0));
      }
  }
  for (let n = 0; n < L.N; n++) {
    const base = L.lvOf(n) * STOREY;
    const h = def.wallH[n] - base;
    if (
      def.solid[n] &&
      def.floor[n] === F.NONE &&
      !def.air[n] &&
      !def.propCell[n] &&
      h > 0 &&
      h <= MAX_RISE
    )
      heights.set(n, h);
  }
  for (const [n, h] of heights) {
    if (h > MAX_RISE || def.doorCell[n] >= 0 || def.ramp[n]) continue;
    const x = L.nodeX(n),
      z = L.nodeZ(n),
      lv = L.lvOf(n);
    for (const [dx, dz] of AXES) {
      const from = at(x - dx, z - dz, lv);
      if (!floor(from) || def.ramp[from]) continue;
      // One or two tiles of level cover (e.g. across a car or along its bonnet and roof).
      let to = at(x + dx, z + dz, lv);
      if (heights.get(to) === h && def.doorCell[to] < 0 && !def.ramp[to])
        to = at(x + 2 * dx, z + 2 * dz, lv);
      if (floor(to) && !def.ramp[to]) add(from, to, lv * STOREY + h, dx, dz);
    }
  }
  // A ramp can pass beside a raised landing. Where the side lip is within reach a common
  // can pull itself up onto the flat floor, even though walkers must use the end of the ramp.
  for (const ramp of def.ramps) {
    if (ramp.ladder) continue;
    for (let z = ramp.z0; z <= ramp.z1; z++)
      for (let x = ramp.x0; x <= ramp.x1; x++) {
        const from = L.node(x, z, ramp.lv);
        if (!floor(from) || !def.ramp[from]) continue;
        for (const sign of [-1, 1]) {
          const dx = sign * RAMP_DZ[ramp.dir],
            dz = sign * RAMP_DX[ramp.dir];
          const to = at(x + dx, z + dz, ramp.lv + 1);
          if (!floor(to) || def.ramp[to]) continue;
          const top = (ramp.lv + 1) * STOREY,
            rise = top - L.centre(from).y;
          if (rise > 0 && rise <= MAX_RISE) add(from, to, top, dx, dz);
        }
      }
  }
  return routes;
}

/** First solid tile on the actual line to the survivor, up to 24 m ahead on this floor. */
function chaseObstacle(L: Level, z: Zombie, target: Pos3, here: number, doors: number): number {
  if (L.def.ramp[here]) return -1;
  let x = L.nodeX(here),
    row = L.nodeZ(here);
  const lv = L.lvOf(here),
    dx = target.x - z.x,
    dz = target.z - z.z;
  const stepX = Math.sign(dx),
    stepZ = Math.sign(dz);
  const strideX = dx ? TILE / Math.abs(dx) : Infinity;
  const strideZ = dz ? TILE / Math.abs(dz) : Infinity;
  let nextX = dx ? ((x + (dx > 0 ? 1 : 0)) * TILE - z.x) / dx : Infinity;
  let nextZ = dz ? ((row + (dz > 0 ? 1 : 0)) * TILE - z.z) / dz : Infinity;
  const end = Math.min(1, 24 / Math.hypot(dx, dz));
  while (Math.min(nextX, nextZ) <= end) {
    const next = Math.min(nextX, nextZ);
    if (nextX === next) {
      x += stepX;
      nextX += strideX;
    }
    if (nextZ === next) {
      row += stepZ;
      nextZ += strideZ;
    }
    if (!L.inBounds(x, row)) break;
    const n = L.node(x, row, lv);
    if (L.blocked(n, doors)) return n;
    if (L.def.ramp[n]) break;
  }
  return -1;
}

/** Choose a reachable takeoff on the near side with a landing leading toward the survivor. */
export function chaseClimb(
  { L, climbs: routes }: ChapterData,
  { z, tgt: target, field, zn: here, go: doors }: ZCtx,
  occupied: Set<number>,
  canApproach: (foot: Pos3) => boolean,
): ClimbLink | undefined {
  const direct = routes.get(chaseObstacle(L, z, target, here, doors));
  const options = direct ?? routes.get(here);
  if (!options) return;
  let best: ClimbLink | undefined,
    cost = direct ? Infinity : field[here] * TILE;
  for (const link of options) {
    if (field[link.to] >= INF || field[link.to] > field[here]) continue;
    const { foot, land, length } = link;
    const ux = (land.x - foot.x) / length,
      uz = (land.z - foot.z) / length;
    if (
      (target.x - foot.x) * ux + (target.z - foot.z) * uz < length - TILE / 2 ||
      (z.x - foot.x) * ux + (z.z - foot.z) * uz > TILE / 2
    )
      continue;
    const approach = Math.hypot(z.x - foot.x, z.z - foot.z);
    const busy = link.cells.some((n) => occupied.has(n));
    // Nearby followers can wait for a body already on the roof. Give an open lane
    // a head start and let walkers farther back take another route.
    if (busy && (!direct || approach > 2 * TILE)) continue;
    const remaining = direct
      ? Math.hypot(target.x - land.x, target.z - land.z)
      : field[link.to] * TILE;
    const score = approach + length + remaining + (busy ? 2 * TILE : 0);
    if (score < cost && canApproach(foot)) {
      best = link;
      cost = score;
    }
  }
  return best;
}

/** Rise at the near edge, cross with both feet above the top, then lower onto the landing. */
export function tickClimb(z: Zombie, dt: number): void {
  const c = z.climb!;
  const { foot, land, top, length } = c.link;
  if (z.stun > 0) {
    if (c.progress < 0.5) c.retreat = true;
    z.stun = Math.max(0, z.stun - dt);
    z.st = ZSTATE.STAGGER;
  }
  const duration = length / 4 + (top - foot.y) * 0.3;
  c.progress = Math.max(0, Math.min(1, c.progress + (dt / duration) * (c.retreat ? -1 : 1)));
  const p = c.progress;
  // Each end is a tile centre. Keep the body's radius clear of the lip until its feet are up.
  const edge = 0.45 / length;
  const travel =
    p < 0.25
      ? edge * p * 4
      : p > 0.75
        ? 1 - edge * (1 - p) * 4
        : edge + (p - 0.25) * 2 * (1 - 2 * edge);
  const lift = Math.min(1, p * 4),
    lower = Math.max(0, (p - 0.75) * 4);
  z.x = foot.x + (land.x - foot.x) * travel + (c.start.x - foot.x) * (1 - lift);
  z.z = foot.z + (land.z - foot.z) * travel + (c.start.z - foot.z) * (1 - lift);
  z.y = c.start.y + (top - c.start.y) * lift + (land.y - top) * lower;
  if (p === 1 || p === 0) {
    z.climb = undefined;
    z.st = z.stun > 0 ? ZSTATE.STAGGER : ZSTATE.RUN;
    z.gn = -1;
    z.runT = 0;
  }
}
