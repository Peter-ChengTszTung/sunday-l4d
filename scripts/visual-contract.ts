// Assertions over the actual procedural output. No browser, codecs or GPU needed.
import assert from 'node:assert/strict';
import type { Geo } from '../client/src/geo';
import { M } from '../client/src/realism/forge';

const materials = new Set<number>(Object.values(M));
for (let i = 0; i < 16; i++) materials.add(M.spray + i);

export function meshContract(g: Geo, name: string, physical = false) {
  const n = g.pos.length / 3;
  assert(
    Number.isInteger(n) && n >= 3 && g.idx.length >= 3 && g.idx.length % 3 === 0,
    name + ' empty or incomplete mesh',
  );
  assert(
    g.idx.every((i) => Number.isInteger(i) && i >= 0 && i < n),
    name + ' invalid triangle index',
  );
  assert(g.pos.every(Number.isFinite), name + ' invalid vertex');
  assert(g.nor.length === g.pos.length && g.nor.every(Number.isFinite), name + ' invalid normals');
  if (g.col.length || physical)
    assert(
      g.col.length === g.pos.length && g.col.every(Number.isFinite),
      name + ' invalid colours',
    );
  if (physical) {
    assert(g.finish && g.finish.length === n, name + ' missing material assignment');
    assert(
      g.finish.every((v) => materials.has(v)),
      name + ' unsupported material',
    );
    assert(
      g.finish.some((v) => v !== M.bare),
      name + ' no physical surface',
    );
  }
  return n;
}
