// Simplify each parametric patch in the actor's original coordinate
// system. Spatial hashing alone leaks colours between overlapping panels
// and packed hair pigments. Keep the edges of open surfaces and a stable
// cross section of each larger lock, with the same bone weights, material
// and rest positions as the full mesh. Only indices need to be uploaded.
import { M, type Topology } from './forge';
import { B, type Segment } from './skeleton';
const { round, min, max } = Math;
function retained(steps: number, loop: boolean, density: number) {
  if (steps < 2) return steps;
  const low = loop ? (steps >= 8 ? 6 : 4) : 1;
  const count = max(low, round(steps * density));
  return min(steps, count);
}
function nearest(x: number, steps: number, budget: number, loop: boolean) {
  const a = round((round((x * budget) / steps) * steps) / budget);
  return loop && a === steps ? 0 : a;
}
export function rankIndices(parts: Segment[], trace: Topology, src: ArrayLike<number>, n: number) {
  const map = new Uint32Array(n);
  for (let i = 0; i < n; i++) map[i] = i;
  let offset = 0;
  for (const [geo, joint] of parts) {
    const patches = trace.get(geo);
    if (patches)
      for (const { base, u, v, loop, loopV } of patches) {
        if (!u || !v) continue;
        const mat = geo.finish![base],
          ribbon = mat === M.lock;
        const cols = u + (loop ? 0 : 1),
          rows = v + (loopV ? 0 : 1);
        const face = joint === B.head;
        const frequency = face
          ? mat === M.cornea || mat === M.clouded || mat === M.tooth
            ? 0.591
            : 0.455
          : joint === B.spine
            ? 0.564
            : 0.501;
        const x = ribbon ? (u === 1 ? 0 : 1) : retained(u, loop, frequency);
        const y = retained(v, loopV, ribbon ? 0.63 : frequency);
        for (let j = 0; j < rows; j++) {
          const a = offset + base + j * cols;
          const b = offset + base + nearest(j, v, y, loopV) * cols;
          for (let i = 0; i < cols; i++) map[a + i] = b + (x === 0 ? 0 : nearest(i, u, x, loop));
        }
      }
    offset += geo.pos.length / 3;
  }
  const out = n > 65535 ? new Uint32Array(src.length) : new Uint16Array(src.length);
  let count = 0;
  for (let i = 0; i < src.length; i += 3) {
    const a = map[src[i]],
      b = map[src[i + 1]],
      c = map[src[i + 2]];
    if (a !== b && b !== c && a !== c) {
      out[count++] = a;
      out[count++] = b;
      out[count++] = c;
    }
  }
  return out.slice(0, count);
}
