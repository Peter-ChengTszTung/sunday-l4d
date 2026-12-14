// Multi-draw can use the original mesh for colour, depth, and shadows.
// For the large areas of a common coat and face, compile the exact same
// finish with a constant tag. Keep the general program for everything else.
import type { Mesh } from 'playcanvas';
import { M } from './forge';

export const walkerFinishes: readonly number[] = [M.infected, M.weave];
export type SurfaceRuns = { tag: number; ranges: number[] };
export const walkerRuns = new WeakMap<Mesh, SurfaceRuns[]>();

// Each pair is [first index, number of indices]. Never split a triangle.
// A future mesh with varying finishes across a face stays in the general
// material. The same condition applies to the simplified middle mesh.
export function surfaceRuns(indices: Uint32Array | Uint16Array, skin: Float32Array) {
  const rest: SurfaceRuns = { tag: -1, ranges: [] };
  const groups = walkerFinishes.map((tag): SurfaceRuns => ({ tag, ranges: [] }));
  const finish = (i: number) => Math.floor(skin[indices[i] * 4 + 3] / 32);
  for (let i = 0; i < indices.length; i += 3) {
    const tag = finish(i);
    const slot = walkerFinishes.indexOf(tag);
    const group = slot >= 0 && finish(i + 1) === tag && finish(i + 2) === tag ? groups[slot] : rest;
    const r = group.ranges;
    const n = r.length;
    if (n && r[n - 2] + r[n - 1] === i) r[n - 1] += 3;
    else r.push(i, 3);
  }
  return [rest, ...groups].filter((group) => group.ranges.length > 0);
}
