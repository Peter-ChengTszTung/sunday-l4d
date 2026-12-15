// Exercise both real drawing adapters. A closed imitation and a closed
// moving door share the same survey. A burst must reach both streams at
// the same instant, even though only one stores its closed slabs in Stock.
import assert from 'node:assert/strict';
import { chapterCount, getLevel } from '../shared/chapters';
import { TESTROOM_CH } from '../shared/testroom';
import type { Ctx } from '../client/src/worldkit';
import type { Mesh, Material, Entity } from 'playcanvas';
await import('./headless');
const pc = await import('playcanvas');
const { toMesh } = await import('../client/src/geo');
const { worldGrid, nightOf } = await import('../client/src/worldkit');
const classic = await import('../client/src/classic/sidedoors');
const realism = await import('../client/src/sidedoors');
const { Stock } = await import('../client/src/realism/stock');
const ink = await import('../client/src/classic/gfx');
const physical = await import('../client/src/gfx');

function create(index: number, enhanced: boolean) {
  const grid = worldGrid(getLevel(index));
  const theme = grid.def.theme;
  const gfx = enhanced ? physical : ink;
  const root = new pc.Entity('burst');
  gfx.app.root.addChild(root);
  const meshes: Mesh[] = [],
    materials: Material[] = [],
    entities: Entity[] = [];
  const ctx: Ctx = {
    ...grid,
    theme,
    root,
    night: nightOf(theme),
    textures: [],
    mesh(g) {
      const m = toMesh(gfx.device, g);
      meshes.push(m);
      return m;
    },
    mat(m) {
      materials.push(m);
      return m;
    },
    add(e) {
      root.addChild(e);
      entities.push(e);
      return e;
    },
    put() {
      throw Error('Unexpected scenery source');
    },
  };
  const batch = new ink.Batch();
  const rig = enhanced
    ? realism.buildSideDoors(ctx, new Stock())
    : classic.buildSideDoors(ctx, () => batch);
  function stream(name: string) {
    const matrices: number[][] = [];
    for (const e of entities) {
      if (!e.enabled || e.name !== name) continue;
      const mi = e.render!.meshInstances[0];
      const vb = mi.instancingData?.vertexBuffer;
      assert(vb, name + ' missing instancing buffer');
      const raw = vb.lock();
      const values = ArrayBuffer.isView(raw)
        ? new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
        : new Float32Array(raw);
      for (let i = 0; i < mi.instancingCount; i++) {
        const at = i * gfx.INST_FLOATS;
        const m = Array.from(values.subarray(at, at + 16));
        assert(m.length === 16 && m.every(Number.isFinite), name + ' invalid transform');
        matrices.push(m);
      }
    }
    return matrices;
  }
  return {
    rig,
    stream,
    dispose() {
      rig.dispose();
      root.destroy();
      for (const m of materials) m.destroy();
      for (const m of meshes) m.destroy();
    },
  };
}
let real = 0,
  lookalikes = 0,
  poses = 0;
for (const index of [...Array(chapterCount()).keys(), TESTROOM_CH]) {
  const { def } = getLevel(index);
  const c = create(index, false),
    r = create(index, true);
  const doors = def.doors.filter((d) => d.kind === 'side');
  const fake = def.fakeDoors?.length ?? 0;
  real += doors.length;
  lookalikes += fake;
  assert.equal(c.rig.openings.length, doors.length + fake);
  const survey = ({ st: _, ...rest }: (typeof c.rig.openings)[number] & { st?: unknown }) => rest;
  assert.deepEqual(
    c.rig.openings.map(survey),
    r.rig.openings.map(survey),
    def.id + ' threshold mismatch',
  );
  for (const d of def.doors)
    for (const v of [c, r]) assert.equal(v.rig.has(d.id), d.kind === 'side');
  const start = c.stream('side-leaves');
  assert.equal(start.length, 2 * doors.length);
  assert.equal(r.stream('side-leaves').length, 0);
  function advance(dt: number) {
    for (const v of [c, r]) v.rig.update(dt);
    const a = c.stream('side-leaves'),
      b = r.stream('side-leaves');
    assert.equal(a.length, start.length);
    assert.equal(a.length, b.length);
    for (let i = 0; i < a.length; i++) {
      // The two models have handles with a 9 mm difference in depth.
      for (let j = 0; j < 16; j++)
        assert(
          Math.abs(a[i][j] - b[i][j]) <= (j === 13 ? 0.00901 : 1e-6),
          def.id + ' pose mismatch',
        );
      poses++;
    }
    assert.deepEqual(c.stream('side-shadows'), r.stream('side-shadows'));
  }
  for (const v of [c, r]) for (const d of doors) v.rig.set(d.id, true);
  for (const dt of [0.016, 0.026, 0.18, 0.33, 0.11, 0.35]) advance(dt);
  const settled = c.stream('side-leaves');
  for (const v of [c, r]) {
    for (const d of doors) v.rig.set(d.id, false);
    v.rig.update(2);
    assert.deepEqual(v.stream('side-leaves'), v === c ? start : []);
    assert.equal(v.stream('side-shadows').length, 0);
    for (const d of doors) v.rig.set(d.id, true, true);
  }
  advance(0.016);
  assert.deepEqual(c.stream('side-leaves'), settled);
  for (const v of [c, r]) {
    assert.equal(v.stream('side-splinters').length, 0);
    assert.equal(v.stream('side-dust').length, 0);
    v.dispose();
  }
}
console.log({ real, lookalikes, poses });
