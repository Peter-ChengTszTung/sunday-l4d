// The level viewer's shot list: named camera views of a chapter for map reviews, worked out from the map alone.
// The spawn, one per quest step (at its waypoint, looking along the walking route to the next step) and one per
// safe room (a checkpoint step's gather area). Each has two poses: `eye`, standing on open floor at a survivor's
// eye height, and `high`, a raised three-quarter view of the same spot. A waypoint with no open floor near it gets
// an overhead view for both (`raised`).
import { ALL_OPEN, F, isIndoor, type Level, type Vec2 } from '../../shared/level';
import { PLAYER, STOREY, TILE } from '../../shared/constants';
import { t } from '../src/i18n';
import type { Pose } from './level-cam';

export interface Shot {
  name: string;
  kind: 'spawn' | 'step' | 'safe';
  /** The quest step the map is shown at (doors, items, vehicles). */
  step: number;
  /** Standing on open floor, at eye height (or overhead: see `raised`). */
  eye: Pose;
  /** A raised three-quarter view of the same spot. */
  high: Pose;
  /** No open floor near the waypoint: both poses look down from overhead. */
  raised: boolean;
  /** The tile stood on (-1 when raised). */
  node: number;
}

const EYE = PLAYER.eye;
const yawTo = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

/** The open tile nearest (x, y, z): walkable, not a door, not stairs; its centre unless the point itself is on one. */
function stand(
  L: Level,
  x: number,
  y: number,
  z: number,
): { x: number; y: number; z: number; n: number } | null {
  const ok = (n: number) => L.walkable(n) && L.def.doorCell[n] < 0 && !L.def.ramp[n];
  const n0 = L.nodeAt(x, y, z);
  if (ok(n0)) return { x, y: L.heightAt(n0, x, z), z, n: n0 };
  const lv = L.lvOf(n0),
    tx = L.nodeX(n0),
    tz = L.nodeZ(n0);
  let best = -1,
    bd = Infinity;
  for (let r = 1; r <= 6 && best < 0; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || !L.inBounds(tx + dx, tz + dz)) continue;
        const n = L.node(tx + dx, tz + dz, lv),
          d = Math.hypot((tx + dx + 0.5) * TILE - x, (tz + dz + 0.5) * TILE - z);
        if (ok(n) && d < bd) {
          bd = d;
          best = n;
        }
      }
  if (best < 0) return null;
  const c = L.centre(best);
  return { x: c.x, y: c.y, z: c.z, n: best };
}

/** A point a few tiles along the walking route from node `from` towards `to` (every door open), or null. */
function ahead(L: Level, from: number, to: number, tiles = 6): { x: number; z: number } | null {
  if (from === to) return null;
  const field = L.distanceField([to], ALL_OPEN);
  if (field[from] >= 32767) return null;
  let cur = from;
  for (let i = 0; i < tiles; i++) {
    let next = -1;
    for (let k = 0; k < 4; k++) {
      const m = L.adj[cur * 4 + k];
      if (m >= 0 && field[m] < field[next < 0 ? cur : next]) next = m;
    }
    if (next < 0) break;
    cur = next;
  }
  return cur === from ? null : L.centre(cur);
}

/** How far the view is clear from (x, y, z) along `yaw` (level), capped at `max`, with the doors of mask `open` open. */
const clear = (
  L: Level,
  x: number,
  y: number,
  z: number,
  yaw: number,
  open: number,
  max = 40,
): number => L.ray(x, y, z, -Math.sin(yaw), 0, -Math.cos(yaw), max, open);

/** `yaw`, or (when that looks into a wall or a shut door) the nearest of 16 bearings with a view. */
function openYaw(L: Level, x: number, y: number, z: number, yaw: number, open: number): number {
  if (clear(L, x, y, z, yaw, open) >= 4) return yaw;
  let best = yaw,
    score = -Infinity;
  for (let i = 0; i < 16; i++) {
    const a = yaw + (i * Math.PI) / 8,
      off = Math.abs(Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw))),
      s = Math.min(24, clear(L, x, y, z, a, open)) - off * 3;
    if (s > score) {
      score = s;
      best = a;
    }
  }
  return best;
}

/** Is there a floor on some storey above `lv` over (x, z)? */
function slabOver(L: Level, x: number, z: number, lv: number): boolean {
  const tx = Math.floor(x / TILE),
    tz = Math.floor(z / TILE);
  if (!L.inBounds(tx, tz)) return false;
  for (let k = lv + 1; k < L.levels; k++) {
    const n = L.node(tx, tz, k);
    if (L.def.floor[n] !== F.NONE && !L.def.air[n]) return true;
  }
  return false;
}

/** Looking straight down on (x, z) from as high as there is room for (14 m at most). */
function overhead(L: Level, x: number, y: number, z: number, yaw: number): Pose {
  const room = L.ray(x, y + 0.5, z, 0, 1, 0, 14, ALL_OPEN);
  return { x, y: y + 0.5 + Math.max(1.5, room - 0.4), z, yaw, pitch: (-89 * Math.PI) / 180 };
}

/** A raised three-quarter view of floor point (x, y, z), from behind along `yaw`: over the roofs outdoors, under the ceiling indoors. */
function threeQuarter(L: Level, x: number, y: number, z: number, n: number, yaw: number): Pose {
  const lv = L.lvOf(n),
    covered = isIndoor(L.def.floor[n]) || slabOver(L, x, z, lv),
    back = covered ? 3.6 : 8,
    up = covered ? 3.3 : 7.5,
    focus = y + 1;
  // Back and up from the spot, stopping short of whatever is in the way (a wall, a ceiling, a slab). With a wall
  // close behind, the view swings round to the side with the most room.
  const len = Math.hypot(back, up - 1),
    dy = (up - 1) / len;
  let best = yaw,
    free = -1;
  for (const off of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1]) {
    const a = yaw + off * Math.PI,
      f = L.ray(
        x,
        focus,
        z,
        (Math.sin(a) * back) / len,
        dy,
        (Math.cos(a) * back) / len,
        len,
        ALL_OPEN,
      );
    if (f > free + 0.01) {
      free = f;
      best = a;
    }
    if (f >= len) break;
  }
  const d = Math.max(0.6, free - 0.45);
  return {
    x: x + ((Math.sin(best) * back) / len) * d,
    y: focus + dy * d,
    z: z + ((Math.cos(best) * back) / len) * d,
    yaw: best,
    pitch: -Math.atan2(up - 1, back),
  };
}

/** Both poses for a view of waypoint `at`, looking towards `to` (the next waypoint) if there is a way there. */
function views(
  L: Level,
  at: Vec2,
  to: Vec2 | null,
  fallbackYaw: number,
  open: number,
): Pick<Shot, 'eye' | 'high' | 'raised' | 'node'> {
  const ay = at.y ?? 0,
    s = stand(L, at.x, ay, at.z);
  let yaw = fallbackYaw;
  if (to) {
    const far = stand(L, to.x, to.y ?? 0, to.z),
      p = s && far ? ahead(L, s.n, far.n) : null;
    if (p && s) yaw = yawTo(p.x - s.x, p.z - s.z);
    else if (Math.hypot(to.x - at.x, to.z - at.z) > 0.5) yaw = yawTo(to.x - at.x, to.z - at.z);
  }
  if (!s) {
    const o = overhead(L, at.x, L.storeyOf(ay) * STOREY, at.z, yaw);
    return { eye: o, high: o, raised: true, node: -1 };
  }
  yaw = openYaw(L, s.x, s.y + EYE, s.z, yaw, open);
  return {
    eye: { x: s.x, y: s.y + EYE, z: s.z, yaw, pitch: -0.04 },
    high: threeQuarter(L, s.x, s.y, s.z, s.n, yaw),
    raised: false,
    node: s.n,
  };
}

/** The chapter's shots, in play order: the spawn, then each step (a checkpoint step's safe room right after it). */
export function buildShots(L: Level): Shot[] {
  const def = L.def,
    steps = def.steps,
    out: Shot[] = [];
  const sp = def.spawns[0];
  let yaw = Math.PI;
  if (sp) {
    const v = views(L, sp, steps[0]?.at ?? null, yaw, L.doorsAfter(0));
    yaw = v.eye.yaw;
    out.push({ name: t('Spawn'), kind: 'spawn', step: 0, ...v });
  }
  steps.forEach((s, i) => {
    // The last step has nowhere to go on to: it keeps facing the way the route arrived.
    const v = views(L, s.at, steps[i + 1]?.at ?? null, yaw, L.doorsAfter(i));
    yaw = v.eye.yaw;
    out.push({
      name: `${t('Step {n}', { n: i })} · ${t(s.objective)}`,
      kind: 'step',
      step: i,
      ...v,
    });
    if (s.checkpoint && s.area) {
      const r = s.area,
        c: Vec2 = {
          x: ((r.x0 + r.x1 + 1) / 2) * TILE,
          z: ((r.z0 + r.z1 + 1) / 2) * TILE,
          y: (r.lv ?? 0) * STOREY,
        };
      // Seen as the team leaves it: the door out is open by then.
      const at = Math.min(i + 1, steps.length - 1);
      out.push({
        name: `${t('Safe room')} · ${t('Step {n}', { n: i })}`,
        kind: 'safe',
        step: at,
        ...views(L, c, steps[i + 1]?.at ?? null, yaw, L.doorsAfter(at)),
      });
    }
  });
  return out;
}
