// The main view and shadow maps consume the same instance streams. A box
// can leave the main view while its shadow still falls in it. Test against
// the convex hull of the box and its directional extrusion to ground level.
// Retain nearby flashlight and local lamp casters in all directions.
import type * as pc from 'playcanvas';
const { max, abs, min, tan, sqrt } = Math;
export class Sight {
  private planes = new Float32Array(16);
  private axes = new Float32Array(12).fill(317);
  private enabled = false;
  // The view is enlarged to cover translations under 32 cm and rotations
  // smaller than the threshold for rebuilding the streams.
  set(view: pc.Entity | undefined, sun: Float32Array | number[]) {
    const c = view?.camera;
    if (!c || !view || !c.frustumCulling || !sun) {
      const changed = this.enabled;
      this.enabled = false;
      return changed;
    }
    const f = view.forward,
      r = view.right,
      u = view.up;
    const aspect = c.aspectRatio;
    const s = tan((c.fov * Math.PI) / 360);
    const x = c.horizontalFov ? s : s * aspect,
      y = c.horizontalFov ? s / aspect : s;
    const a = this.axes;
    const close = (p: number, q: number, t: number) => abs(p - q) < t;
    if (
      this.enabled &&
      close(f.x, a[0], 0.023) &&
      close(f.y, a[1], 0.023) &&
      close(f.z, a[2], 0.023) &&
      close(u.x, a[3], 0.023) &&
      close(u.y, a[4], 0.023) &&
      close(u.z, a[5], 0.023) &&
      close(x, a[6], 0.004) &&
      close(y, a[7], 0.004) &&
      close(sun[0], a[8], 0.0001) &&
      close(sun[1], a[9], 0.0001) &&
      close(sun[2], a[10], 0.0001)
    )
      return false;
    a.set([f.x, f.y, f.z, u.x, u.y, u.z, x, y, sun[0], sun[1], sun[2]]);
    this.enabled = true;
    let off = 0;
    const add = (dir: pc.Vec3, side: number, h: number) => {
      const ax = f.x * h + dir.x * side,
        ay = f.y * h + dir.y * side,
        az = f.z * h + dir.z * side;
      const inv = 1 / sqrt(ax * ax + ay * ay + az * az);
      this.planes[off++] = ax * inv;
      this.planes[off++] = ay * inv;
      this.planes[off++] = az * inv;
      this.planes[off++] = max(0, -(ax * sun[0] + ay * sun[1] + az * sun[2]) * inv);
    };
    add(r, -1, x);
    add(r, 1, x);
    add(u, -1, y);
    add(u, 1, y);
    a[11] = 1 / max(sun[1], 0.001);
    return true;
  }
  outside(b: pc.BoundingBox, x: number, y: number, z: number, d2: number) {
    if (!this.enabled || d2 < 28 * 28) return false;
    const e = b.halfExtents,
      c = b.center;
    const reach = min(144, max(0, c.y + e.y + 3.5) * this.axes[11]);
    const dx = c.x - x,
      dy = c.y - y,
      dz = c.z - z;
    const margin = 1.1 + 0.083 * sqrt(d2);
    const q = this.planes;
    for (let i = 0; i < 16; i += 4) {
      const a = q[i],
        h = q[i + 1],
        t = q[i + 2];
      if (
        a * dx +
          h * dy +
          t * dz +
          abs(a) * e.x +
          abs(h) * e.y +
          abs(t) * e.z +
          margin +
          q[i + 3] * reach <
        0
      )
        return true;
    }
    return false;
  }
}
