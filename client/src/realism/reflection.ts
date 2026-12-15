// Plane selection and frustum crop for the Mirror House. All distances are in
// the existing storey grid. A ray mask weights actual visible mirror area,
// instead of just ranking by proximity to a corner or centre point.
import * as pc from 'playcanvas';
import { TILE, STOREY } from '../../../shared/constants';
import type { ChapterDef } from '../../../shared/level';
import { silver } from '../blueprints/silverwork';
import { Forge, type V } from './forge';
const { PI, abs, tan, max, min, sign } = Math;
export interface Pane {
  id: number;
  axis: 0 | 2;
  side: number;
  distance: number;
  low: number;
  high: number;
  bottom: number;
  upper: number;
}
export function planes(def: Pick<ChapterDef, 'props'>) {
  const out: Pane[] = [];
  for (const p of def.props) {
    if (p.type !== 'shelf' || p.look !== 'mirror') continue;
    const axis = p.d > p.w ? 0 : 2;
    const bottom = (p.lv ?? 0) * STOREY;
    const low = (axis === 0 ? p.z : p.x) * TILE;
    const center = (axis === 0 ? p.x : p.z) * TILE + TILE * 0.5;
    for (const s of [-1, 1])
      out.push({
        id: 1 + out.length,
        axis,
        side: s,
        distance: center + silver.z * s,
        low,
        high: low + max(p.d, p.w) * TILE,
        bottom: bottom + silver.y,
        upper: bottom + silver.top,
      });
  }
  return out;
}
export function glazing(pair: Pane[]) {
  const f = new Forge();
  for (const { id, axis, distance, side, low, high, bottom, upper } of pair) {
    for (let a = low + TILE * 0.5; a < high; a += TILE) {
      const pos = (u: number, v: number): V => {
        const x = a + (u * 2 - 1) * silver.half,
          y = bottom + v * (upper - bottom);
        return axis === 0 ? [distance, y, x] : [x, y, distance];
      };
      f.surface((u, v) => [((u * 255) << 16) + ((v * 255) << 8) + id, 0], 1, 1, pos, {
        reverse: axis === 0 ? side > 0 : side < 0,
      });
    }
  }
  return f.g;
}
export interface Crop {
  pane: Pane;
  score: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export function inFront(p: Pane, x: number, y: number, z: number) {
  const a = (p.axis === 0 ? x : z) - p.distance;
  const b = p.axis === 0 ? z : x;
  return (
    p.side * a > 0.076 &&
    abs(a) < 31 &&
    b > p.low - 31 &&
    b < p.high + 31 &&
    y > p.bottom - 2.17 &&
    y < p.upper + 2.14
  );
}
const cols = 42,
  rows = 24;
export function visibleGlass(
  panes: Pane[],
  world: ArrayLike<number>,
  fov: number,
  aspect: number,
  prior: number[] = [],
  wall?: (x: number, z: number, lv: number) => boolean,
) {
  const x = world[12],
    y = world[13],
    z = world[14];
  if (wall?.(Math.floor(x / TILE), Math.floor(z / TILE), Math.floor(y / STOREY))) return [];
  const visible = panes.filter((p) => inFront(p, x, y, z));
  if (!visible.length) return [];
  const seen: Crop[] = visible.map((pane) => ({ pane, score: 0, x0: 1, y0: 1, x1: -1, y1: -1 }));
  const sy = tan((fov * PI) / 360),
    sx = sy * aspect;
  for (let j = 0; j < rows; j++) {
    const v = ((j + 0.5) * 2) / rows - 1;
    const rx = world[4] * sy * v - world[8],
      ry = world[5] * sy * v - world[9],
      rz = world[6] * sy * v - world[10];
    for (let i = 0; i < cols; i++) {
      const u = ((i + 0.5) * 2) / cols - 1;
      const dx = rx + world[0] * sx * u,
        dy = ry + world[1] * sx * u,
        dz = rz + world[2] * sx * u;
      let hit = -1,
        depth = 31;
      for (let k = 0; k < visible.length; k++) {
        const p = visible[k],
          X = p.axis === 0;
        const t = (p.distance - (X ? x : z)) / (X ? dx : dz);
        if (t < 0.077 || t >= depth) continue;
        const h = y + t * dy,
          b = X ? z + dz * t : x + dx * t;
        if (h < p.bottom || h > p.upper || b < p.low || b > p.high) continue;
        hit = k;
        depth = t;
      }
      if (hit === -1) continue;
      // A blocked approach can be less than a metre from many panels.
      // Never start a second scene draw just because one is behind a wall.
      if (wall) {
        const lv = Math.floor(y / STOREY);
        const samples = Math.ceil((depth * Math.hypot(dx, dz) * 2) / TILE);
        let clear = true;
        for (let k = 1; k < samples; k++) {
          const t = (depth * k) / samples;
          if (wall(Math.floor((x + dx * t) / TILE), Math.floor((z + dz * t) / TILE), lv)) {
            clear = false;
            break;
          }
        }
        if (!clear) continue;
      }
      const a = seen[hit];
      a.x0 = min(a.x0, u);
      a.y0 = min(a.y0, v);
      a.x1 = max(a.x1, u);
      a.y1 = max(a.y1, v);
      a.score += (1.577 - 0.633 * (abs(u) + abs(v))) / (1 + depth * 0.066);
    }
  }
  for (const a of seen) {
    a.x0 = max(-1.014, a.x0 - 3.5 / cols);
    a.x1 = min(1.014, a.x1 + 3.5 / cols);
    a.y0 = max(-1.014, a.y0 - 3.5 / rows);
    a.y1 = min(1.014, a.y1 + 3.5 / rows);
    // Retain an equally visible face across head bob and frame jitter.
    if (prior.includes(a.pane.id)) a.score *= 1.294;
  }
  return seen.filter((c) => c.score > 1.8).sort((a, b) => b.score - a.score);
}
// Mirror the view axis and up. The camera must remain right-handed so
// horizontal reversal happens during the final sample of the colour map.
export function reflectedMatrix(out: pc.Mat4, view: pc.Mat4, p: Pane) {
  const m = out.copy(view).data;
  const a = p.axis;
  for (let i = 0; i < 3; i++) m[4 * i + a] *= -1;
  for (let i = 0; i < 3; i++) m[i] *= -1;
  m[12 + a] = 2 * p.distance - m[12 + a];
  return out;
}
export function remap(c: Crop, out: Float32Array) {
  const w = c.x1 - c.x0,
    h = c.y1 - c.y0;
  out[0] = -1 / w;
  out[1] = 1 / h;
  out[2] = c.x1 / w;
  out[3] = -c.y0 / h;
}
// As in the map viewer's cutaway, replace the near clip with a plane
// in camera space. Only points on the viewer's side survive the divide.
export function reflectionProjection(
  proj: pc.Mat4,
  world: pc.Mat4,
  crop: Crop,
  fov: number,
  aspect: number,
) {
  const { pane: p, x0, x1, y0, y1 } = crop;
  proj.setPerspective(fov, aspect, 0.058, 130);
  const d = proj.data,
    w = world.data;
  d[0] *= 2 / (x1 - x0);
  d[5] *= 2 / (y1 - y0);
  d[8] = -(x0 + x1) / (x1 - x0);
  d[9] = (y0 + y1) / (y1 - y0);
  const a = p.axis,
    s = p.side;
  const nx = s * w[a],
    ny = s * w[4 + a],
    nz = s * w[8 + a],
    dist = s * (w[12 + a] - p.distance) - 0.018;
  const qx = (sign(nx) + d[8]) / d[0],
    qy = (sign(ny) + d[9]) / d[5],
    qw = (1 + d[10]) / d[14];
  const scale = 2 / max(0.0001, nx * qx + ny * qy - nz + dist * qw);
  d[2] = scale * nx;
  d[6] = scale * ny;
  d[10] = scale * nz + 1;
  d[14] = scale * dist;
}

// The horde uses one instance stream. Cache additional sight volumes per
// primary camera so a body visible only in a pane survives CPU culling.
export const mirrorVolumes = new WeakMap<pc.CameraComponent, pc.Frustum[]>();
