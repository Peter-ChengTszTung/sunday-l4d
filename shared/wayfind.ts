// The wayfinder (docs/wayfinding-and-story-props.md): press Tab and a trail of lavender "Zzz" floats along the shortest walk from you
// to the current objective for a few seconds. Pure and client-side: the client already has the map, the door mask and
// the objective (main.ts waypointTarget), so nothing goes over the wire. The look is client/src/wayview.ts.
import type { Level } from './level';

/** How long the trail shows (s), and how long after a press before the next one works (s, counted from the press). */
export const WAYFIND = { show: 5, cooldown: 8, maxSteps: 4000, spacing: 1.4 } as const;

export interface WayPoint {
  x: number;
  y: number;
  z: number;
}

/** Walkable nodes in the 3x3 around tile (tx, tz) on storey lv (the node itself first). */
function around(L: Level, n: number, open: number): number[] {
  const tx = L.nodeX(n),
    tz = L.nodeZ(n),
    lv = L.lvOf(n),
    out: number[] = [];
  if (!L.blocked(n, open)) out.push(n);
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dz) || !L.inBounds(tx + dx, tz + dz)) continue;
      const m = L.node(tx + dx, tz + dz, lv);
      if (!L.blocked(m, open)) out.push(m);
    }
  return out;
}

/**
 * The shortest walk (node centres, metres) from `from` to `to` through the doors open in `open`, or null when there is
 * none (a closed door in the way, or `to` out of reach). Starts at `from` itself and ends at `to`.
 */
export function wayPath(
  L: Level,
  open: number,
  from: { x: number; y: number; z: number },
  to: { x: number; y?: number; z: number },
): WayPoint[] | null {
  const goal = L.nodeAt(to.x, (to.y ?? 0) + 0.1, to.z);
  const sources = around(L, goal, open);
  if (!sources.length) return null;
  const dist = L.distanceField(sources, open);
  // Standing on a ladder rung or a node edge can read as blocked: start from the nearest reachable node around you.
  let cur = -1;
  for (const n of around(L, L.nodeAt(from.x, from.y + 0.1, from.z), open))
    if (dist[n] < 32767 && (cur < 0 || dist[n] < dist[cur])) cur = n;
  if (cur < 0) return null;
  const nodes = [cur],
    nb: number[] = [];
  for (let i = 0; i < WAYFIND.maxSteps && dist[cur] > 0; i++) {
    const k = L.neighbors8(cur, open, nb);
    let next = -1;
    for (let j = 0; j < k; j++) if (next < 0 || dist[nb[j]] < dist[next]) next = nb[j];
    if (next < 0 || dist[next] >= dist[cur]) break;
    nodes.push((cur = next));
  }
  const pts: WayPoint[] = [{ x: from.x, y: from.y, z: from.z }];
  for (const n of nodes.slice(1)) {
    const c = L.centre(n);
    pts.push({ x: c.x, y: c.y, z: c.z });
  }
  pts.push({ x: to.x, y: L.groundY(to.x, (to.y ?? 0) + 0.1, to.z), z: to.z });
  return pts;
}

/** Points every `spacing` m along a polyline (the first point included), each with its distance from the start. */
export function resample(
  pts: WayPoint[],
  spacing: number = WAYFIND.spacing,
): (WayPoint & { s: number })[] {
  const out: (WayPoint & { s: number })[] = [];
  if (!pts.length) return out;
  out.push({ ...pts[0], s: 0 });
  let carry = spacing,
    s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    let t = carry;
    while (t <= len) {
      const k = t / len;
      out.push({
        x: a.x + (b.x - a.x) * k,
        y: a.y + (b.y - a.y) * k,
        z: a.z + (b.z - a.z) * k,
        s: s + t,
      });
      t += spacing;
    }
    carry = t - len;
    s += len;
  }
  return out;
}

/** Length of a polyline in metres (on the floor plan). */
export const pathLength = (pts: WayPoint[]): number =>
  pts.reduce((a, p, i) => (i ? a + Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0);
