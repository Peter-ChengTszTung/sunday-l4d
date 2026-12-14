// The same overhead spans, mounted signs and light anchors must survive both
// the ink batch and near/far physical fabrication. Test the actual campaign data.
import assert from 'node:assert/strict';
import type { Mat4 } from 'playcanvas';
import { chapterCount, getLevel } from '../shared/chapters';
import { TESTROOM_CH } from '../shared/testroom';
import type { Deco } from '../shared/level';
import type { LookKit } from '../client/src/look-kit';
import type { Geo } from '../client/src/geo';
import type { GlowSpot } from '../client/src/atmo';
import type { StructuralBatch } from '../client/src/infrastructure';
import type { Model } from '../client/src/realism/stock';
import { meshContract } from './visual-contract';
import { declaredIds } from './declared-ids';

await import('./headless');
const { worldGrid } = await import('../client/src/worldkit');
const { closedStoreys } = await import('../client/src/closed-storeys');
const { infrastructure } = await import('../client/src/infrastructure');
const { siteFabrication } = await import('../client/src/blueprints/site-fabrication');
const { landmark } = await import('../client/src/blueprints/landmarks');
const { webSpan } = await import('../client/src/blueprints/girders');
const { Stock } = await import('../client/src/realism/stock');
const { Batch } = await import('../client/src/classic/gfx');

let assemblies = 0,
  labels = 0,
  portals = 0,
  cables = 0,
  towers = 0;
const observed = new Set<string>();

class Survey extends Stock {
  bottom = Infinity;
  top = -Infinity;
  override place(model: Model, m: Mat4) {
    assemblies++;
    for (const near of [true, false]) {
      const g = model.build(near);
      meshContract(g, model.key, true);
      const a = m.data;
      for (let i = 0; i < g.pos.length; i += 3) {
        const x = g.pos[i],
          y = g.pos[i + 1],
          z = g.pos[i + 2];
        const height = a[1] * x + a[5] * y + a[9] * z + a[13];
        this.bottom = Math.min(this.bottom, height);
        this.top = Math.max(this.top, height);
        if (model.key.startsWith('structure/'))
          assert(Math.hypot(x, y, z) <= model.radius + 0.01, model.key + ' escaped culling bounds');
      }
    }
  }
}

for (const i of [...Array(chapterCount()).keys(), TESTROOM_CH]) {
  const ctx = { ...worldGrid(getLevel(i)), night: 1 };
  const { def } = ctx;
  const closed = closedStoreys(ctx);
  const decos = [...def.decos];
  if (i === TESTROOM_CH) decos.push({ kind: 'wire', x: 5, z: 5, x1: 15, z1: 10, y: 0 });
  const draw = (batch: StructuralBatch) => {
    const out: unknown[] = [],
      glows: Geo[] = [],
      spots: GlowSpot[] = [];
    const kit: LookKit = {
      sign: (text, m, ...params) => {
        assert(text.trim());
        out.push([text, ...m.data, ...params]);
        labels++;
      },
      halo: (...params) => out.push(params),
      blink: (...params) => out.push(params),
    };
    const builder = infrastructure(ctx, closed.S, batch, kit, glows, spots);
    for (const d of decos) builder.draw(d);
    builder.bridgeWork();
    builder.rooftopSigns();
    builder.clearance();
    for (const g of glows) meshContract(g, def.id + ' light');
    return { out, glows, spots };
  };
  const ink = new Batch();
  const classic = draw((_x, _z, k) => ({
    add(g, c, m, ...params) {
      if (k === 'portal') {
        const y = m.data[13];
        assert(
          decos.some(
            (d) =>
              d.kind === 'truss' && d.h !== undefined && Math.abs(y - (d.y + d.h + 0.82)) <= 0.42,
          ),
          def.id + ' unsupported overhead brace at ' + y,
        );
        portals++;
      }
      if (k === 'cable') cables++;
      ink.add(g, c, m, ...params);
    },
  }));
  for (const g of ink.take().solids) meshContract(g, def.id + ' infrastructure');
  const site = siteFabrication(def.id);
  assert.deepEqual(draw(site.batch), classic, def.id + ' shifted lights or signs');
  site.install(new Survey());
  for (const d of decos) {
    observed.add(d.kind);
    if (d.kind === 'truss' && def.id === 'ch1') {
      const stock = new Survey();
      webSpan(stock, d, def.id);
      assert(
        Math.abs(stock.top - d.y - (d.h ?? 1)) < 0.04 && Math.abs(stock.bottom - d.y) < 0.04,
        'Freight truss detached from deck or portal',
      );
    }
    if (d.kind === 'clocktower' || d.kind === 'dispatch_tower') checkTower(d);
  }
}
function checkTower(d: Deco) {
  const stock = new Survey();
  let beacon = 0;
  landmark(stock, d, {
    sign() {},
    blink(x, y, z) {
      assert.deepEqual([x, z], [d.x, d.z]);
      beacon = y;
    },
  });
  assert(Math.abs(stock.bottom - d.y) < 0.06, d.kind + ' has no foundation at ground level');
  if (d.kind === 'dispatch_tower') {
    assert.equal(beacon, d.y + (d.h ?? 1) + 2.95);
    assert(Math.abs(stock.top - beacon) < 0.36, 'Beacon detached from mast');
  }
  towers++;
}
assert(portals > 0 && towers > 0 && cables > 0 && labels > 0);
for (const kind of declaredIds('DecoKind'))
  assert(observed.has(kind), 'Add a scene fixture for ' + kind);
console.log(
  'Scenery',
  observed.size,
  'kinds,',
  assemblies,
  'assemblies at both LODs,',
  labels / 2,
  'shared signs,',
  portals,
  'braces,',
  cables,
  'wire parts,',
  towers,
  'towers',
);
