// Generate one transferable set of GPU streams per articulated model.
// Positions and normals stay in bind space. The alpha byte selects the
// first joint, and the four-component texture coordinate carries the
// secondary attachment and finish. No graphics device or entity ownership.
import type { ChibiLook } from '../cast';
import { traceGrids, type Topology } from './forge';
import { rankIndices } from './ranks';
import { encode, type Segment } from './skeleton';

export function outfit(look: ChibiLook) {
  return [
    look.skin,
    look.shirt,
    look.pants,
    look.hair,
    look.style,
    look.zombie ?? 'p',
    look.eye ?? 0,
    look.extra ?? '',
    look.size ?? 0,
  ].join('|');
}

export function garment(build: () => Segment[], ranks = false) {
  const trace: Topology | undefined = ranks ? new WeakMap() : undefined;
  const parts = trace ? traceGrids(trace, build) : build();
  const { ids, skin } = encode(parts);
  const size = ids.length,
    elements = parts.reduce((m, [g]) => m + g.idx.length, 0);
  const pos = new Float32Array(size * 3);
  const nor = new Float32Array(parts.every(([g]) => g.nor.length) ? size * 3 : 0);
  const col = new Uint8Array(size * 4);
  const idx = size > 65535 ? new Uint32Array(elements) : new Uint16Array(elements);
  let at = 0,
    p = 0;
  for (const [g] of parts) {
    pos.set(g.pos, at * 3);
    if (nor.length) nor.set(g.nor, at * 3);
    for (let i = 0; i < g.idx.length; i++) idx[p++] = g.idx[i] + at;
    for (let i = 0; i < g.pos.length; i += 3, at++) {
      const j = at * 4;
      col[j] = g.col.length ? Math.round(g.col[i] * 255) : 255;
      col[j + 1] = g.col.length ? Math.round(g.col[i + 1] * 255) : 255;
      col[j + 2] = g.col.length ? Math.round(g.col[i + 2] * 255) : 255;
      col[j + 3] = ids[at];
    }
  }
  const middle = trace ? rankIndices(parts, trace, idx, size) : undefined;
  return { pos, nor, col, idx, skin, middle };
}
export type Garment = ReturnType<typeof garment>;
export function buffers(g: Garment) {
  const result = [g.pos.buffer, g.nor.buffer, g.col.buffer, g.idx.buffer, g.skin.buffer];
  if (g.middle) result.push(g.middle.buffer);
  return result;
}
