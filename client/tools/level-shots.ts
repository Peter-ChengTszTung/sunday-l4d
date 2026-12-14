// The level viewer's shot list: named camera views of a chapter for map reviews, worked out from the map alone.
// The spawn, one per quest step and one per safe room (a checkpoint step's gather area). Each has two poses: `eye`,
// standing on open floor at a survivor's eye height, and `high`, a raised three-quarter view of the same spot.
// A step's shot shows its objective: the eye stands a few metres off its target (the machine to use, else the waypoint), on the side the route arrives
// from if it can, with a clear line to it and looking at it. The spawn and the safe rooms look along the route on.
// No eye stands within `KEEP_OFF` m of a prop, a pickup, a note or a door it is not looking at (`pickEye`), and
// between spots that pass, the one with the widest open view wins. A waypoint with no open floor near it gets an
// overhead view for both poses (`raised`).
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
export function stand(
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
export const clear = (
  L: Level,
  x: number,
  y: number,
  z: number,
  yaw: number,
  open: number,
  max = 40,
): number => L.ray(x, y, z, -Math.sin(yaw), 0, -Math.cos(yaw), max, open);

/** `yaw`, or (when that looks into a wall or a shut door) the nearest of 16 bearings with a view. */
export function openYaw(
  L: Level,
  x: number,
  y: number,
  z: number,
  yaw: number,
  open: number,
): number {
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
export function overhead(L: Level, x: number, y: number, z: number, yaw: number): Pose {
  const room = L.ray(x, y + 0.5, z, 0, 1, 0, 14, ALL_OPEN);
  return { x, y: y + 0.5 + Math.max(1.5, room - 0.4), z, yaw, pitch: (-89 * Math.PI) / 180 };
}

/** A raised three-quarter view of floor point (x, y, z), from behind along `yaw`: over the roofs outdoors, under the ceiling indoors. */
export function threeQuarter(
  L: Level,
  x: number,
  y: number,
  z: number,
  n: number,
  yaw: number,
): Pose {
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

/** Something a shot should not stand next to: a tile-aligned box on storey `lv`, in metres. */
export interface Thing {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  lv: number;
}
/** How far an eye keeps from every prop, pickup, note and door it is not looking at (metres); the fallbacks when no spot is that clear. */
const KEEP_OFF = [2.5, 1.5, 0.6];
/** A step's eye stands this far from its objective (metres), and best about `IDEAL` off. */
const NEAR = 3,
  FAR = 13,
  IDEAL = 6;

/** Every prop, pickup, note and door of the map. */
export function things(L: Level): Thing[] {
  const def = L.def,
    out: Thing[] = [];
  for (const p of def.props)
    out.push({
      x0: p.x * TILE,
      z0: p.z * TILE,
      x1: (p.x + p.w) * TILE,
      z1: (p.z + p.d) * TILE,
      lv: p.lv ?? 0,
    });
  for (const p of [...def.pickups, ...def.notes])
    out.push({ x0: p.x, z0: p.z, x1: p.x, z1: p.z, lv: L.storeyOf(p.y) });
  for (const d of def.doors)
    out.push({
      x0: d.x0 * TILE,
      z0: d.z0 * TILE,
      x1: (d.x1 + 1) * TILE,
      z1: (d.z1 + 1) * TILE,
      lv: d.lv,
    });
  return out;
}
/** Level distance from (x, z) to the box of `t` (0 inside it). */
export const gap = (t: Thing, x: number, z: number): number =>
  Math.hypot(Math.max(t.x0 - x, 0, x - t.x1), Math.max(t.z0 - z, 0, z - t.z1));

/** How open the view is from (x, y, z) round `yaw`: the mean clear distance over a 70 degree fan, each ray capped at 30 m. */
export function fan(L: Level, x: number, y: number, z: number, yaw: number, open: number): number {
  let sum = 0;
  for (const off of [-0.6, -0.3, 0, 0.3, 0.6])
    sum += Math.min(30, clear(L, x, y, z, yaw + off, open, 30));
  return sum / 5;
}
/** The bearing with the widest open view from (x, y, z), leaning toward `yaw` by `lean` m of view per radian off it. */
function widestYaw(
  L: Level,
  x: number,
  y: number,
  z: number,
  yaw: number,
  open: number,
  lean: number,
): number {
  let best = yaw,
    score = -Infinity;
  for (let i = 0; i < 16; i++) {
    const a = yaw + (i * Math.PI) / 8,
      off = Math.abs(Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw))),
      s = fan(L, x, y, z, a, open) - off * lean;
    if (s > score + 1e-6) {
      score = s;
      best = a;
    }
  }
  return best;
}

interface Eye {
  x: number;
  y: number;
  z: number;
  n: number;
  yaw: number;
  pitch: number;
}
interface EyeOpts {
  /** Doors open (a mask). */ open: number;
  /** How far from the anchor the eye may stand (metres). */ min: number;
  max: number;
  /**
   * `true`: look at the anchor, with a clear line to it. Else look along `yaw` where that has a view, or the
   * nearest bearing that has (`free`: whichever bearing is widest, leaning to `yaw` only a little).
   */
  aim: true | { yaw: number; free?: boolean };
  /** Where the route arrives from: a spot on that side of the anchor is preferred. */ from?: Vec2 | null;
  /** Only tiles inside this rect. */ inside?: { x0: number; z0: number; x1: number; z1: number };
}
/**
 * Where to stand to see `anchor` (a floor point): the open tile of its storey that keeps `KEEP_OFF` from every thing
 * (what stands at the anchor itself is what the shot is of: the eye may be nearer that, never on it), can be walked to
 * from the anchor, and scores best: the widest open view, near the ideal distance, on the side the route arrives from.
 * Ties go to the first tile in map order. Null when no tile qualifies even at the smallest clearance.
 */
function pickEye(
  L: Level,
  all: Thing[],
  anchor: { x: number; y: number; z: number },
  o: EyeOpts,
): Eye | null {
  const lv = L.storeyOf(anchor.y),
    tx = Math.floor(anchor.x / TILE),
    tz = Math.floor(anchor.z / TILE),
    R = Math.ceil(o.max / TILE) + 1,
    ok = (n: number) => L.walkable(n) && L.def.doorCell[n] < 0 && !L.def.ramp[n];
  const near = all.filter((t) => t.lv === lv && gap(t, anchor.x, anchor.z) < o.max + KEEP_OFF[0]);
  // What the shot is of: the things at the anchor. A ray to an anchor inside one stops at its side.
  const subject = new Set(near.filter((t) => gap(t, anchor.x, anchor.z) <= 1.2));
  let tol = 0.4;
  for (const t of subject) tol = Math.max(tol, Math.max(t.x1 - t.x0, t.z1 - t.z0) / 2 + 0.6);
  const home = stand(L, anchor.x, anchor.y, anchor.z),
    walk = home ? L.distanceField([home.n], ALL_OPEN) : null;
  // Toward the anchor from where the route arrives.
  let ax = 0,
    az = 0;
  if (o.from) {
    const d = Math.hypot(anchor.x - o.from.x, anchor.z - o.from.z);
    if (d > 1) {
      ax = (anchor.x - o.from.x) / d;
      az = (anchor.z - o.from.z) / d;
    }
  }
  for (const keep of KEEP_OFF) {
    let best: Eye | null = null,
      score = -Infinity;
    for (let dz = -R; dz <= R; dz++)
      for (let dx = -R; dx <= R; dx++) {
        const x = tx + dx,
          z = tz + dz;
        if (!L.inBounds(x, z)) continue;
        if (o.inside && (x < o.inside.x0 || x > o.inside.x1 || z < o.inside.z0 || z > o.inside.z1))
          continue;
        const n = L.node(x, z, lv);
        if (!ok(n)) continue;
        const c = L.centre(n),
          d = Math.hypot(c.x - anchor.x, c.z - anchor.z);
        if (d < o.min || d > o.max) continue;
        // (Not across a wall with the long way round: a spot the team could be standing on when it gets here.)
        if (walk && (walk[n] >= 32767 || walk[n] * TILE > Math.max(24, d * 3))) continue;
        if (near.some((t) => gap(t, c.x, c.z) < (subject.has(t) ? Math.min(keep, 1) : keep)))
          continue;
        const ey = c.y + EYE;
        let yaw: number,
          pitch = -0.04,
          s: number;
        if (o.aim === true) {
          const ty = anchor.y + 0.9,
            len = Math.hypot(d, ty - ey);
          const hit = L.ray(
            c.x,
            ey,
            c.z,
            (anchor.x - c.x) / len,
            (ty - ey) / len,
            (anchor.z - c.z) / len,
            len,
            o.open,
          );
          if (hit < len - tol) continue;
          yaw = yawTo(anchor.x - c.x, anchor.z - c.z);
          pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(ty - ey, d)));
          s = fan(L, c.x, ey, c.z, yaw, o.open) - Math.abs(d - IDEAL) * 0.8;
          if (ax || az) s += (((anchor.x - c.x) * ax + (anchor.z - c.z) * az) / d) * 3;
        } else {
          yaw = o.aim.free
            ? widestYaw(L, c.x, ey, c.z, o.aim.yaw, o.open, 1)
            : openYaw(L, c.x, ey, c.z, o.aim.yaw, o.open);
          s = fan(L, c.x, ey, c.z, yaw, o.open) - d * (o.inside ? 0.1 : 0.8);
        }
        if (s > score + 1e-6) {
          score = s;
          best = { x: c.x, y: ey, z: c.z, n, yaw, pitch };
        }
      }
    if (best) return best;
  }
  return null;
}

/** The bearing of the walking route from `at` on towards `to` (the next waypoint), or `fallback` with no way there. */
function routeYaw(L: Level, at: Vec2, to: Vec2 | null, fallback: number): number {
  if (!to) return fallback;
  const s = stand(L, at.x, at.y ?? 0, at.z),
    far = stand(L, to.x, to.y ?? 0, to.z),
    p = s && far ? ahead(L, s.n, far.n) : null;
  if (p && s) return yawTo(p.x - s.x, p.z - s.z);
  if (Math.hypot(to.x - at.x, to.z - at.z) > 0.5) return yawTo(to.x - at.x, to.z - at.z);
  return fallback;
}

type View = Pick<Shot, 'eye' | 'high' | 'raised' | 'node'>;
/** Both poses from a picked eye, or (none picked) from the open tile nearest `at` looking along `yaw`; overhead with no open floor at all. */
function poses(L: Level, e: Eye | null, at: Vec2, yaw: number, open: number): View {
  if (e)
    return {
      eye: { x: e.x, y: e.y, z: e.z, yaw: e.yaw, pitch: e.pitch },
      high: threeQuarter(L, e.x, e.y - EYE, e.z, e.n, e.yaw),
      raised: false,
      node: e.n,
    };
  const ay = at.y ?? 0,
    s = stand(L, at.x, ay, at.z);
  if (!s) {
    const o = overhead(L, at.x, L.storeyOf(ay) * STOREY, at.z, yaw);
    return { eye: o, high: o, raised: true, node: -1 };
  }
  const y = openYaw(L, s.x, s.y + EYE, s.z, yaw, open);
  return {
    eye: { x: s.x, y: s.y + EYE, z: s.z, yaw: y, pitch: -0.04 },
    high: threeQuarter(L, s.x, s.y, s.z, s.n, y),
    raised: false,
    node: s.n,
  };
}

/** The chapter's shots, in play order: the spawn, then each step (a checkpoint step's safe room right after it). */
export function buildShots(L: Level): Shot[] {
  const def = L.def,
    steps = def.steps,
    all = things(L),
    out: Shot[] = [];
  const P = (v: Vec2) => ({ x: v.x, y: v.y ?? 0, z: v.z });
  const sp = def.spawns[0];
  let yaw = Math.PI;
  if (sp) {
    // Standing where the team starts (a clear spot within a few metres of it), looking the way the route sets off.
    const open = L.doorsAfter(0),
      want = routeYaw(L, sp, steps[0]?.at ?? null, yaw),
      v = poses(
        L,
        pickEye(L, all, P(sp), { open, min: 0, max: 8, aim: { yaw: want } }),
        sp,
        want,
        open,
      );
    yaw = v.eye.yaw;
    out.push({ name: t('Spawn'), kind: 'spawn', step: 0, ...v });
  }
  steps.forEach((s, i) => {
    // Looking at the step's target (the machine a `use` step works, else its waypoint) from a few metres off, on
    // the side the route arrives from.
    const open = L.doorsAfter(i),
      from = i > 0 ? steps[i - 1].at : (sp ?? null),
      machine = s.target === undefined ? undefined : def.pickups.find((p) => p.id === s.target),
      v = poses(
        L,
        pickEye(L, all, P(machine ?? s.at), { open, min: NEAR, max: FAR, aim: true, from }),
        s.at,
        routeYaw(L, s.at, steps[i + 1]?.at ?? null, yaw),
        open,
      );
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
      // Seen as the team leaves it (the door out is open by then), from the spot in it with the widest view:
      // toward the way on, or with none (the chapter's last room) down the room's length.
      const at = Math.min(i + 1, steps.length - 1),
        o2 = L.doorsAfter(at),
        next = steps[i + 1]?.at ?? null,
        want = routeYaw(L, c, next, yaw);
      out.push({
        name: `${t('Safe room')} · ${t('Step {n}', { n: i })}`,
        kind: 'safe',
        step: at,
        ...poses(
          L,
          pickEye(L, all, P(c), {
            open: o2,
            min: 0,
            max: Math.hypot(r.x1 - r.x0 + 1, r.z1 - r.z0 + 1) * TILE,
            aim: { yaw: want, free: !next },
            inside: r,
          }),
          c,
          want,
          o2,
        ),
      });
    }
  });
  return out;
}
