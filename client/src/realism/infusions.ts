import { ZT } from '../../../shared/constants';
import { bossParts, BPART } from '../../../shared/bosses';
import { merge } from '../geo';
import { infusion } from './signatures';

// These detachable parts are in world metres, before the actor's facing
// transform, like their target spheres. Each contributes a contiguous
// run to the index buffer. All eight flag combinations use one vertex set.
export function infusions() {
  const parts = bossParts(ZT.NURSE, 0).map(({ part, r: x, y, f, rad: r }) => {
    const slot = part - BPART.BAG0;
    const g = infusion(x, y, -f, r, slot);
    return { g, range: { bit: 1 << slot, x, y, z: -f, r, count: g.idx.length } };
  });
  const s = merge(parts.map((p) => p.g));
  return {
    pos: new Float32Array(s.pos),
    nor: new Float32Array(s.nor),
    // Keep full precision until the regular toMesh colour conversion.
    col: new Float64Array(s.col),
    uv: new Float32Array(s.uv),
    finish: s.finish && new Uint8Array(s.finish),
    idx: s.pos.length > 65535 * 3 ? new Uint32Array(s.idx) : new Uint16Array(s.idx),
    ranges: parts.map((p) => p.range),
  };
}
export type Infusions = ReturnType<typeof infusions>;
export function ivBuffers(d: Infusions) {
  const buffers = [d.pos.buffer, d.nor.buffer, d.col.buffer, d.uv.buffer, d.idx.buffer];
  if (d.finish) buffers.push(d.finish.buffer);
  return buffers;
}

export function unbroken({ ranges, idx }: Pick<Infusions, 'ranges' | 'idx'>, mask: number) {
  if (!mask) return idx;
  const n = ranges.reduce((total, r) => total + (mask & r.bit ? 0 : r.count), 0);
  if (!n) return;
  const live = idx instanceof Uint16Array ? new Uint16Array(n) : new Uint32Array(n);
  let to = 0,
    from = 0;
  for (const part of ranges) {
    if (!(part.bit & mask)) {
      live.set(idx.subarray(from, from + part.count), to);
      to += part.count;
    }
    from += part.count;
  }
  return live;
}
