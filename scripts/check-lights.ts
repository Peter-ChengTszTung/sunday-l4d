import { LM, bakeLayers } from '../client/src/light-site';
import { projectors, tabsPlan } from '../client/src/realism/limelight';
import { fete } from '../client/src/realism/fete';
import { strict as assert } from 'node:assert';
import { cluster, Source, type Luminaire } from '../client/src/realism/gridlights';
import { STOREY } from '../shared/constants';
import { getLevel, CHAPTERS } from '../shared/chapters/index';
import { worldGrid } from '../client/src/worldkit';
import { fixtures } from '../client/src/fixtures';
import { luminaire, lamps as designs } from '../client/src/realism/luminaires';
import { shedBays } from '../client/src/shed';
import {
  canopies,
  shelterAt,
  rainCover,
  RAIN_SLOTS,
  RAIN_SPAN,
  RAIN_PAD,
} from '../client/src/realism/canopy';
import { isIndoor, F } from '../shared/level';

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

let poles = 0,
  lamps = 0,
  roofs = 0;
const anchors = { post: 0, wall: 0, ceiling: 0 };
let total = 0,
  n = 0;
for (let id = 0; id < CHAPTERS.length; id++) {
  const grid = worldGrid(getLevel(id));
  const { def } = grid;
  const support = fixtures(grid);
  for (const d of def.decos)
    if (d.kind === 'lanterns') {
      const { base, top, from, to } = support.garland(d);
      assert(
        Math.abs(Math.round(base / STOREY) * STOREY - base) < 0.001 &&
          top - base >= 3.12 &&
          top - base <= 4.4,
        def.id + ' suspended lantern post',
      );
      for (const a of [from, to]) {
        anchors[a.kind]++;
        if (a.kind === 'ceiling')
          assert(a.y >= top, def.id + ' overhead rod ends above the ceiling');
        else if (a.kind === 'wall') {
          assert(
            a.distance <= 1.15 && (a.distance < 0.14 ? top - 0.24 : top + 0.14) <= a.cap,
            def.id + ' bracket above roof',
          );
        } else {
          assert(
            Math.abs(a.y - base) < 0.001 || a.y === support.location.waterY,
            def.id + ' ungrounded post',
          );
          assert(
            !isIndoor(
              grid.floorOf(Math.floor(a.x / 2), Math.floor(a.z / 2), Math.round(base / STOREY)),
            ),
            def.id + ' pole in aisle',
          );
        }
      }
    }
  const planned = new Map<string, number>();
  for (const p of def.lamps) {
    const { lv, tx, tz, ch, topH, glazing, slab } = support.mount(p);
    assert(lv >= 0 && lv < def.levels && tx >= 0 && tz >= 0 && tx < def.W && tz < def.H);
    assert([ch, topH, glazing, slab].every((h) => Number.isFinite(h) && h >= 0));
    const type = topH
      ? 'atrium'
      : ch
        ? 'ceiling'
        : glazing
          ? 'glass'
          : slab
            ? 'slab'
            : support.street(p, lv).kind;
    planned.set(type, (planned.get(type) ?? 0) + 1);
  }
  if (def.id === 'ch1') {
    for (const name of [
      'ceiling',
      'slab',
      'arc',
      'yard',
      'alley',
      'quay',
      'bollard',
      'bridge',
      'courtyard',
    ])
      assert(planned.get(name), 'No fixture of kind ' + name);
    console.log(def.id, 'fixture groups', Object.fromEntries(planned));
  }
  if (def.id === 'ch6b')
    for (const { x, z, lv } of projectors()) {
      for (const dx of [-0.513, 0.513])
        for (const dz of [-0.513, 0.513]) {
          const n = (lv * def.H + Math.floor((z + dz) / 2)) * def.W + Math.floor((x + dx) / 2);
          assert(
            isIndoor(def.floor[n]) && !def.ramp[n],
            'projector outside ceiling at ' + [x, z, lv],
          );
        }
      for (const l of def.lamps)
        if (l.y === lv * STOREY) assert(Math.hypot(l.x - x, l.z - z) > 2.26);
    }
  if (def.id === 'ch6b') {
    for (const { x, z, lv } of tabsPlan) {
      for (const dz of [-0.209, 0.209])
        for (let i = -16; i <= 16; i++) {
          const a = x + i * 0.249;
          const k = (lv * def.H + Math.floor((z + dz) / 2)) * def.W + Math.floor(a / 2);
          assert(isIndoor(def.floor[k]) && !def.ramp[k], 'tabs crossing void ' + [a, z, lv]);
          for (const l of def.lamps)
            if (l.y === lv * STOREY)
              assert(Math.hypot(l.x - a, l.z - z) > 1.336, 'intersects chandelier');
          for (const l of projectors())
            if (l.lv === lv) assert(Math.hypot(l.x - a, l.z - z) > 0.87, 'intersects projector');
        }
    }
    console.log(tabsPlan.length, 'suspended valances', projectors().length, 'pattern projectors');
  }
  const fair = fete(def.id);
  if (fair) {
    for (const { x, z } of fair.mounts.values()) {
      const i = def.W * (def.H + Math.floor(z / 2)) + Math.floor(x / 2);
      assert(def.lamps.some((p) => p.x === x && p.z === z && p.y === STOREY));
      assert(
        !isIndoor(def.floor[i]) && !def.floor[i + def.W * def.H],
        def.id + ' unsupported flag at ' + [x, z],
      );
    }
    let spans = 0;
    for (const row of fair.runs)
      for (let j = 1; j < row.length; j++) {
        const [x, z] = row[j - 1],
          [a, b] = row[j];
        assert(Math.hypot(x - a, z - b) > 10 && Math.hypot(x - a, z - b) <= 48);
        for (let k = 0; k <= 80; k++) {
          const i =
            def.W * (def.H + Math.floor((z + ((b - z) * k) / 80) / 2)) +
            Math.floor((x + ((a - x) * k) / 80) / 2);
          assert(
            !def.floor[i + def.W * def.H] && !isIndoor(def.floor[i]),
            'cable across building at ' + [x, z, a, b],
          );
        }
        spans++;
      }
    console.log(def.id, fair.mounts.size, 'flag brackets', spans, 'outdoor spans');
  }
  const g = cluster(def.W, def.H, def.levels);
  assert(g.width <= 4096 && g.height <= 4096, 'texture exceeds WebGL2 portable size');
  const list = [...canopies(def).values()];
  const cover = rainCover(list);
  assert.equal(RAIN_SLOTS, 4);
  // A rectangle overlap is maximal at a left/top edge intersection.
  // Check every camera region against the *four* live uniform slots.
  const reach = RAIN_SPAN / 2 + RAIN_PAD;
  for (const a of list)
    for (const b of list) {
      for (const [x, z] of [
        [a.x - reach, b.z - reach],
        [a.x1 + reach, b.z1 + reach],
        [a.x, b.z],
      ]) {
        const near = list.filter(
          (r) => x >= r.x - reach && x <= r.x1 + reach && z >= r.z - reach && z <= r.z1 + reach,
        );
        assert(near.length <= 4);
        assert.equal(cover.update(x, z), near.length);
        for (let i = 0; i < 4; i++) {
          const r = near[i];
          assert.equal(cover.tops[i], Math.fround(r?.y ?? 0));
          assert.deepEqual(
            [...cover.boxes.slice(4 * i, 4 * i + 4)],
            r
              ? [r.x - RAIN_PAD, r.z - RAIN_PAD, r.x1 + RAIN_PAD, r.z1 + RAIN_PAD].map(Math.fround)
              : [0, 0, 0, 0],
          );
        }
      }
    }
  cover.update(-100, -100);
  assert(cover.boxes.every((n) => n === 0) && cover.tops.every((n) => n === 0));
  for (const roof of list) {
    const { lv, y } = roof;
    roofs++;
    const height = y - lv * STOREY;
    if (roof.kind === 'station') {
      const span = shedBays(roof.x, roof.z, roof.x1 - roof.x, roof.z1 - roof.z);
      assert.equal(roof.lamps.length, span.bays);
      for (let i = 0; i < span.bays; i++)
        assert.deepEqual(roof.lamps[i].slice(0, 2), span.center(i));
    }
    if (roof.kind === 'station' && lv === 0) {
      assert.equal(height, 5.8, 'tall depot truss height');
      assert.equal(roof.lamps.length, 6);
    } else assert(height >= 2.4 && height <= 5.61);
    const node = (x: number, z: number) =>
      (lv * def.H + Math.floor(z / 2)) * def.W + Math.floor(x / 2);
    for (const [x, z] of roof.posts) {
      const k = node(x, z);
      assert(!def.ramp[k] && def.floor[k] !== F.NONE && def.doorCell[k] < 0);
      assert(
        def.propCell[k] ||
          [1, -1, def.W, -def.W].some(
            (j) =>
              def.floor[k + j] === F.NONE &&
              (Math.abs(j) === 1
                ? Math.abs(x - Math.round(x / 2) * 2)
                : Math.abs(z - Math.round(z / 2) * 2)) <= 0.135,
          ),
        def.id + ' support outside occupied edge',
      );
      poles++;
    }
    for (const [x, z, power] of roof.lamps) {
      const k = node(x, z);
      assert(!def.ramp[k] && def.floor[k] !== F.NONE && def.doorCell[k] < 0);
      assert(!def.propCell[k] || roof.kind === 'stop');
      assert.equal(shelterAt(list, x, lv * STOREY, z), roof);
      assert(!shelterAt(list, x, y + 0.001, z));
      g.add({ ...tube, x, y: lv * STOREY, z, height: height - 0.61, power }, lv, 1, dark);
      lamps++;
    }
  }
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
assert.deepEqual([roofs, poles, lamps], [10, 32, 34]);
for (const design of designs) {
  const m = luminaire(design);
  for (const near of [true, false]) {
    const geo = m.build(near);
    assert(geo.idx.length > 0 && geo.pos.length > 0 && geo.pos.every(Number.isFinite), design);
    for (let i = 0; i < geo.pos.length; i += 3)
      assert(
        Math.hypot(geo.pos[i], geo.pos[i + 1], geo.pos[i + 2]) <= m.radius,
        design + ' past bounds',
      );
  }
}
console.log(roofs, 'open roofs', poles, 'edge supports', lamps, 'downlights');
console.log(
  'Light grids passed. ' +
    n +
    ' authored sources and ' +
    total +
    ' occupied slots on ' +
    CHAPTERS.length +
    ' maps.',
);

assert(anchors.post > 0 && anchors.ceiling > 0 && anchors.wall > 0);
console.log('Lantern supports', anchors);

// A 2×1 floor, open space above it, a fresh unlit floor and a second
// shaft. Compare all edge and interior texels with the original kernel.
// A nonzero third floor would mean a reused bank was not cleared.
{
  const levels = 4,
    WH = 2,
    N = WH * levels,
    W = 2 * LM,
    H = LM;
  const input = {
    closedS: { levels, WH, wall: new Uint8Array(N), look: new Uint8Array(N).fill(F.ASPHALT) },
    atrium: new Uint8Array(N),
  };
  const planes = [new Float32Array(W * H), new Float32Array(W * H)];
  for (const [j, v] of planes.entries())
    for (let i = 0; i < v.length; i++) v[i] = ((i * 13 + j * 41) % 103) / 102;
  const result = bakeLayers(WH, 1, input, (level, layer) => {
    layer.kind.fill(level % 2 ? 2 : 1);
    layer.open.fill(1);
    layer.sky.fill(level % 2);
    if (!level) {
      layer.warm.set(planes[0]);
      layer.cool.set(planes[1]);
    }
  });
  function original(src: Float32Array, x: number, y: number) {
    let sum = 0,
      n = 0;
    for (let j = Math.max(y - 1, 0); j <= Math.min(H - 1, y + 1); j++)
      for (let i = Math.max(x - 1, 0); i <= Math.min(W - 1, x + 1); i++) {
        const wt = x === i && y === j ? 2 : 1;
        sum += wt * src[j * W + i];
        n += wt;
      }
    return Math.round((sum / n) * 255);
  }
  assert.equal(result.length, W * H * levels * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      for (let lv = 0; lv < levels; lv++) {
        const k = ((y * levels + lv) * W + x) * 4;
        assert.deepEqual(
          Array.from(result.subarray(k, k + 4)),
          [
            255 * (lv % 2),
            ...planes.map((v) => (lv >= 2 ? 0 : original(v, x, y))),
            255 - 85 * (lv % 2),
          ],
          'Light atlas at ' + [x, y, lv],
        );
      }
  console.log('Light atlas edges, shafts, four-storey packing and scratch reuse passed');
}
