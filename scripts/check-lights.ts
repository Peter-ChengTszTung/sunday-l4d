import { strict as assert } from 'node:assert';
import { cluster, Source, type Luminaire } from '../client/src/realism/gridlights';
import { STOREY } from '../shared/constants';
import { getLevel, CHAPTERS } from '../shared/chapters/index';
import { isIndoor } from '../shared/level';

const dark = () => false;
const tube: Luminaire = {
  x: 5,
  y: 0,
  z: 5,
  power: 1,
  axis: 1,
  pool: true,
  hue: Source.fluorescent,
  height: 3.58,
};
const grid = cluster(11, 8, 3);
const cell = (x: number, z: number, lv: number, slot = 0) =>
  (z * grid.width * 5 + lv * 11 + x + slot * grid.width) * 4;
const read = (x: number, z: number, lv: number, slot = 0) =>
  Array.from(grid.field.slice(cell(x, z, lv, slot), cell(x, z, lv, slot) + 4));
// One complete wall and three storeys.
grid.add(tube, 1, 1, (x) => x === 4);
assert.deepEqual(read(2, 2, 1), [128, 128, 64 + 29, 24]);
assert.deepEqual(read(3, 1, 1), [112, 144, 64 + 29, 24]);
assert.deepEqual(read(2, 2, 1, 4), [15, 0, 0, 0]);
assert.deepEqual(read(2, 2, 0), [0, 0, 0, 0]);
assert.deepEqual(read(2, 2, 2), [0, 0, 0, 0]);
assert.deepEqual(read(4, 2, 1), [0, 0, 0, 0]);
assert.deepEqual(read(5, 2, 1), [0, 0, 0, 0]);
grid.add(tube, 0, 0, dark);
assert.deepEqual(read(2, 2, 0), [0, 0, 0, 0]);
// A change in rank keeps the coverage metadata with its original emitter.
for (const [i, k] of [0.125, 1, 0.375, 0.25, 0.5].entries())
  grid.add({ ...tube, power: k, hue: i, axis: i % 3 }, 2, 1, dark);
assert.deepEqual(
  [0, 1, 2, 3].map((j) => read(2, 2, 2, j)[3]),
  [32 + 24, 128 + 12, 64 + 9, 96 + 6],
);
assert.deepEqual(read(2, 2, 2, 4), [15, 15, 15, 15]);
grid.add(tube, 0, 1, (x, z) => x === 3 && z === 2);
assert(
  grid.field.some((b, k) => Math.floor(k / (4 * grid.width)) % 5 === 4 && b !== 15 && b > 0),
  'no partial silhouettes',
);

let total = 0,
  n = 0;
for (let id = 0; id < CHAPTERS.length; id++) {
  const { def } = getLevel(id);
  const g = cluster(def.W, def.H, def.levels);
  assert(g.width <= 4096 && g.height <= 4096, 'texture exceeds WebGL2 portable size');
  for (const l of def.lamps) {
    const lv = Math.round((l.y ?? 0) / STOREY);
    const type = def.floor[lv * def.W * def.H + Math.floor(l.z / 2) * def.W + Math.floor(l.x / 2)];
    g.add({ ...tube, ...l, hue: isIndoor(type) ? Source.fluorescent : Source.sodium }, lv, 1, dark);
    n++;
  }
  for (let i = 4 * g.width * 4; i < g.field.length; i += g.width * 5 * 4) {
    for (let x = 0; x < g.width; x++) {
      let gap = false;
      for (let j = 0; j < 4; j++) {
        const present = g.field[i + x * 4 + j];
        assert(present <= 15, 'invalid corner coverage');
        if (present) {
          assert(!gap, 'slot gap');
          total++;
        } else gap = true;
      }
    }
  }
}
console.log(
  'Light grids passed. ' +
    n +
    ' authored sources and ' +
    total +
    ' occupied slots on ' +
    CHAPTERS.length +
    ' maps.',
);
