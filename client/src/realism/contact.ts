import { timberAt } from './deck';
import { venueAt } from './venues';
// Post-hit cosmetic projection. Never used for targeting, damage, quest
// triggers or collision. The hit claim still ends at Level.ray's interval.
import * as pc from 'playcanvas';
import { F, type Level } from '../../../shared/level';
import { M } from './forge';
import type { Point } from './suspension';
export type Surface = 'metal' | 'glass' | 'timber' | 'cloth' | 'earth' | 'stone' | 'water' | 'tile';
export interface Contact extends Point {
  nx: number;
  ny: number;
  nz: number;
  material: Surface;
  colour: number;
  finish: number;
  radius: number;
}
const finishes = new Map<number, Surface>();
function add(surface: Surface, ...list: number[]) {
  for (const i of list) finishes.set(i, surface);
}
add(
  'metal',
  M.steel,
  M.enamel,
  M.trim,
  M.alloy,
  M.rust,
  M.oxide,
  M.machined,
  M.knurl,
  M.wipe,
  M.tube,
  M.fan,
  M.rail,
  M.marine,
  M.container,
  M.sheet,
  M.civic,
  M.siding,
  M.bulk,
  M.reflector,
);
add('glass', M.glass, M.lamp, M.brake, M.lit, M.window, M.opal, M.port, M.display, M.blinker);
add('timber', M.wood, M.bark, M.hardwood, M.sawn, M.cork, M.trunk);
add(
  'cloth',
  M.cloth,
  M.rubber,
  M.weave,
  M.linen,
  M.coverlet,
  M.paper,
  M.canvas,
  M.hide,
  M.tape,
  M.wrap,
);
add('glass', M.shuttle, M.tram, M.headlight);
add('tile', M.ceramic);
add('stone', M.stone, M.rock, M.ballast, M.carriageway);
add('water', M.surface);
export function flooring(f: number): Surface {
  switch (f) {
    case F.WOOD:
      return 'timber';
    case F.WATER:
      return 'water';
    case F.GRASS:
    case F.DIRT:
      return 'earth';
    case F.TILES:
    case F.SAFE:
      return 'tile';
    default:
      return 'stone';
  }
}

function viewOf<
  T extends typeof Uint8Array | typeof Uint16Array | typeof Uint32Array | typeof Float32Array,
>(view: T, b: ArrayBuffer | ArrayBufferView) {
  if (ArrayBuffer.isView(b))
    return new view(b.buffer as ArrayBuffer, b.byteOffset, b.byteLength / view.BYTES_PER_ELEMENT);
  return new view(b);
}
// Only descriptors are cached. The CPU backing stores are owned by the mesh.
// Keep offsets and strides separate for interleaved and planar layouts.
function describe(mesh: pc.Mesh) {
  const v = mesh.vertexBuffer,
    e = mesh.indexBuffer[0];
  const pos = v.format.elements.find((a) => a.name === pc.SEMANTIC_POSITION)!;
  const col = v.format.elements.find((a) => a.name === pc.SEMANTIC_COLOR);
  return {
    pos: viewOf(Float32Array, v.storage) as Float32Array,
    idx: viewOf(
      e.bytesPerIndex === 4 ? Uint32Array : e.bytesPerIndex === 1 ? Uint8Array : Uint16Array,
      e.storage,
    ),
    col: col ? (viewOf(Uint8Array, v.storage) as Uint8Array) : null,
    offset: pos.offset / 4,
    stride: pos.stride / 4,
    paint: col?.offset ?? 0,
    step: col?.stride ?? 0,
  };
}
const cache = new WeakMap<pc.Mesh, ReturnType<typeof describe>>();
const { abs, min, max, sqrt } = Math;
export class Probe {
  private o = new pc.Vec3();
  private d = new pc.Vec3();
  private local = new pc.Vec3();
  private ray = new pc.Vec3();
  private normal = new pc.Vec3();
  private inverse = new pc.Mat4();
  private lower = new pc.Vec3();
  private upper = new pc.Vec3();
  private start = 0;
  private best = 0;
  private found = false;
  private colour = 0;
  private finish = 0;
  private radius = 0;
  tests = 0;
  begin(at: Point, dir: Point, front = 0.77, back = 1.5) {
    this.found = false;
    this.best = back;
    this.start = -front;
    this.tests = 0;
    this.o.set(at.x, at.y, at.z);
    this.d.set(dir.x, dir.y, dir.z).normalize();
    const { x, y, z } = this.d;
    this.lower.set(
      at.x + min(x * back, -x * front) - 0.013,
      at.y + min(y * back, -y * front) - 0.08,
      at.z + min(z * back, -z * front) - 0.013,
    );
    this.upper.set(
      at.x + max(x * back, -x * front) + 0.013,
      at.y + max(y * back, -y * front) + 0.08,
      at.z + max(z * back, -z * front) + 0.013,
    );
    return this;
  }
  touches(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    const a = this.lower,
      b = this.upper;
    return x0 <= b.x && y0 <= b.y && z0 <= b.z && x1 >= a.x && y1 >= a.y && z1 >= a.z;
  }
  box(b: pc.BoundingBox) {
    const p = b.center,
      r = b.halfExtents;
    return this.touches(p.x - r.x, p.y - r.y, p.z - r.z, p.x + r.x, p.y + r.y, p.z + r.z);
  }
  range(mesh: pc.Mesh, first: number, count: number, transform?: Float32Array) {
    if (transform) {
      this.inverse.data.set(transform.subarray(0, 16));
      this.inverse.invert();
      this.inverse.transformPoint(this.o, this.local);
      // Preserve world t under non-uniform scaling.
      this.inverse.transformVector(this.d, this.ray);
    } else {
      this.local.copy(this.o);
      this.ray.copy(this.d);
    }
    let buffers = cache.get(mesh);
    if (!buffers) {
      buffers = describe(mesh);
      cache.set(mesh, buffers);
    }
    const { pos, idx, col, offset, stride, paint, step } = buffers;
    const { x: ox, y: oy, z: oz } = this.local,
      { x: dx, y: dy, z: dz } = this.ray;
    const end = first + count;
    this.tests += count / 3;
    for (let i = first; i < end; i += 3) {
      const a = idx[i] * stride + offset,
        b = idx[i + 1] * stride + offset,
        c = idx[i + 2] * stride + offset;
      const ax = pos[a],
        ay = pos[a + 1],
        az = pos[a + 2];
      const ex = pos[b] - ax,
        ey = pos[b + 1] - ay,
        ez = pos[b + 2] - az;
      const fx = pos[c] - ax,
        fy = pos[c + 1] - ay,
        fz = pos[c + 2] - az;
      const hx = dy * fz - dz * fy,
        hy = dz * fx - dx * fz,
        hz = dx * fy - dy * fx;
      const det = ex * hx + ey * hy + ez * hz;
      if (abs(det) < 1e-8) continue;
      const sx = ox - ax,
        sy = oy - ay,
        sz = oz - az;
      const u = (sx * hx + sy * hy + sz * hz) / det;
      if (u < -0.000001 || u > 1.000001) continue;
      const qx = sy * ez - sz * ey,
        qy = sz * ex - sx * ez,
        qz = sx * ey - sy * ex;
      const v = (dx * qx + dy * qy + dz * qz) / det;
      if (v < -0.000001 || v + u > 1.000001) continue;
      const t = (fx * qx + fy * qy + fz * qz) / det;
      if (t < this.start || t > this.best) continue;
      const nx = ey * fz - ez * fy,
        ny = ez * fx - ex * fz,
        nz = ex * fy - ey * fx;
      const n = this.normal;
      if (transform) {
        const m = this.inverse.data;
        n.set(
          m[0] * nx + m[1] * ny + m[2] * nz,
          m[4] * nx + m[5] * ny + m[6] * nz,
          m[8] * nx + m[9] * ny + m[10] * nz,
        );
      } else n.set(nx, ny, nz);
      n.normalize();
      if (n.dot(this.d) > 0) n.mulScalar(-1);
      const at = paint + idx[i] * step;
      this.finish = col ? col[at + 3] : M.bare;
      this.colour = col ? (col[at] << 16) | (col[at + 1] << 8) | col[at + 2] : 0x888681;
      // Limit marks on very narrow geometry and handle sliver triangles
      // without modifying the mesh or building a duplicate triangle cache.
      const area2 = sqrt(nx * nx + ny * ny + nz * nz);
      this.radius = min(
        0.163,
        max(
          0.014,
          (1.7 * area2) / sqrt(max(1e-8, ex * ex + ey * ey + ez * ez, fx * fx + fy * fy + fz * fz)),
        ),
      );
      this.best = t;
      this.found = true;
    }
  }
  result(lv: Pick<Level, 'floorAt'> & Partial<Pick<Level, 'def'>>): Contact | null {
    if (!this.found) return null;
    const { x: nx, y: ny, z: nz } = this.normal,
      { o, d, best, finish, colour, radius } = this;
    const x = o.x + best * d.x,
      y = o.y + best * d.y,
      z = o.z + best * d.z;
    const floor = ny > 0.72 ? lv.floorAt(x, y, z) : F.NONE;
    const foot = floor === F.SAFE && lv.def ? venueAt(lv.def, x, y, z)?.foot : undefined;
    const material =
      finishes.get(finish) ??
      (foot === 'wood' || (floor === F.SIDEWALK && lv.def && timberAt(lv.def, x, y, z))
        ? 'timber'
        : foot === 'steel'
          ? 'metal'
          : foot === 'mat'
            ? 'cloth'
            : foot === 'concrete'
              ? 'stone'
              : flooring(floor));
    return { x, y, z, nx, ny, nz, material, colour, finish, radius };
  }
}
