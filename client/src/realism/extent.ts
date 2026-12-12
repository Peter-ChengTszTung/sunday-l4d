// The shared coarse culling box admits any pose, including a prone
// infected. In a dense standing crowd it also admits many actors wholly
// behind the eye. Prove exclusion for the colour pass from the actual
// bone transforms. Keep the original set for lighting and animation.
import type * as pc from 'playcanvas';
import type { Garment } from './garment';
import { BONES } from './skeleton';

const bounds = new WeakMap<pc.Mesh, Float32Array>();

/** Bind-space box for every joint. Include both endpoints of every
 * blend in their own reference frames. A plane containing both endpoints
 * also contains their weighted sum and every point in the triangle. */
export function fitExtent(mesh: pc.Mesh, { pos, col, skin }: Garment) {
  const lo = new Float32Array(BONES * 3).fill(Infinity);
  const hi = new Float32Array(BONES * 3).fill(-Infinity);
  for (let v = 0, j = 0; v < pos.length; v += 3, j += 4) {
    const code = skin[j + 3];
    for (let k = 0; k < 2; k++) {
      const joint = k ? Math.floor(code) & 31 : col[j + 3] & 31;
      if (k && code === Math.floor(code)) break;
      if (joint >= BONES || code % 1 > 0.5) return;
      for (let axis = 0; axis < 3; axis++) {
        const i = joint * 3 + axis;
        const value = pos[v + axis] + (k ? skin[j + axis] : 0);
        if (value < lo[i]) lo[i] = value;
        if (value > hi[i]) hi[i] = value;
      }
    }
  }
  const out: number[] = [];
  for (let j = 0; j < BONES; j++) {
    const i = j * 3;
    if (isFinite(lo[i])) out.push(j * 12, lo[i], lo[i + 1], lo[i + 2], hi[i], hi[i + 1], hi[i + 2]);
  }
  bounds.set(mesh, Float32Array.from(out));
}

/** True only with a separating plane well outside the posed envelope.
 * The floor contact deformation is applied after skinning. Keep that
 * variant and any unknown mesh on the conservative path. */
export function outsidePose(
  planes: readonly pc.Plane[],
  mesh: pc.Mesh,
  root: Float32Array,
  pose: Float32Array,
) {
  const box = bounds.get(mesh);
  if (!box?.length) return false;
  next: for (const plane of planes) {
    const { x, y, z } = plane.normal;
    // Transform the plane equation into the root's local space.
    const d = x * root[12] + y * root[13] + z * root[14] + plane.distance;
    if (d >= 0) continue;
    const nx = x * root[0] + y * root[1] + z * root[2],
      ny = x * root[4] + y * root[5] + z * root[6],
      nz = x * root[8] + y * root[9] + z * root[10];
    for (let i = 0; i < box.length; i += 7) {
      const j = box[i];
      const u = nx * pose[j] + ny * pose[j + 4] + nz * pose[j + 8];
      const v = nx * pose[j + 1] + ny * pose[j + 5] + nz * pose[j + 9];
      const w = nx * pose[j + 2] + ny * pose[j + 6] + nz * pose[j + 10];
      const distance =
        d +
        nx * pose[j + 3] +
        ny * pose[j + 7] +
        nz * pose[j + 11] +
        u * box[i + (u > 0 ? 4 : 1)] +
        v * box[i + (v > 0 ? 5 : 2)] +
        w * box[i + (w > 0 ? 6 : 3)];
      if (!(distance < -0.012)) continue next;
    }
    return true;
  }
  return false;
}
