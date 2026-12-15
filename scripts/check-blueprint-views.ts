// Check both drawing paths and the actual placement callbacks. Keep this
// independent of the authored triangle, grounding and connectivity checks.
import assert from 'node:assert/strict';
import { TILE, STOREY } from '../shared/constants';
import { CHAPTERS, getLevel } from '../shared/chapters';
import { TESTROOM_CH } from '../shared/testroom';
import { PROP_SIZE } from '../shared/level';
import { BLUEPRINTS, evalBlueprint } from '../client/src/blueprints';
import { substrates } from '../client/src/blueprints/finishes';
import type { Geo } from '../client/src/geo';
import type { LookKit } from '../client/src/look-kit';
import type { FogSource } from '../client/src/atmo';
import type { Model } from '../client/src/realism/stock';
import { waterLevelOf } from '../client/src/water-level';
import { meshContract } from './visual-contract';
import type { Mat4 } from 'playcanvas';

await import('./headless');
const { Batch } = await import('../client/src/classic/gfx');
const { drawBlueprint } = await import('../client/src/classic/blueprints/render');
const { fabricate } = await import('../client/src/blueprints/fabrication');
const { placedBlueprint } = await import('../client/src/blueprints/render');
const { Stock } = await import('../client/src/realism/stock');
const { arrange } = await import('../client/src/blueprints/surfaces');
const { onRails } = await import('../client/src/blueprints/track');
const { railBase } = await import('../client/src/blueprints/bogie');
const { boatDraft } = await import('../client/src/blueprints/keels');

// Each of these has a dedicated model in the stock or vehicle catalogue.
// All other looks must supply a substrate and pass the actual generator.
const bespoke = [
  'van_kit',
  'vending_kit',
  'desk_kit',
  'car_kit',
  'counter_kit',
  'shelf_kit',
  'console_kit',
  'traffic_sign_kit',
];
assert.deepEqual(
  [...bespoke, ...Object.keys(substrates)].sort(),
  [...BLUEPRINTS.keys()].sort(),
  'Blueprint missing a renderer, duplicate or stale assignment',
);

let variants = 0,
  sites = 0,
  anchors = 0,
  nearTriangles = 0,
  farTriangles = 0;
for (const bp of BLUEPRINTS.values())
  for (const type of bp.types)
    for (const skin of [undefined, ...Object.keys(bp.skins ?? {})]) {
      const name = [bp.id, type, skin ?? 'default'].join('/');
      const size = PROP_SIZE[type];
      const propLen = (size.min ?? size.len) * TILE;
      const result = evalBlueprint(bp, { skin, propType: type, propLen });
      assert.deepEqual(result.errors, [], name);
      assert.equal(
        new Set(result.parts.map((p) => p.size)).size,
        result.parts.length,
        name + ' aliased dimensions',
      );
      const b = new Batch();
      assert(
        drawBlueprint(bp, b, { type, skin, x: 0, z: 0, w: size.wid, d: propLen / TILE }),
        name + ' Classic dispatch',
      );
      const { solids } = b.take();
      assert(solids.length > 0, name + ' missing Classic geometry');
      for (const g of solids) meshContract(g, name);
      for (const near of [false, true]) {
        const g = fabricate(bp.id, result, near);
        meshContract(g, name, true);
        if (near) nearTriangles += g.idx.length / 3;
        else farTriangles += g.idx.length / 3;
      }
      variants++;
    }
assert(nearTriangles > farTriangles, 'Missing detail reduction');

function worldAnchors(waterY: number, yOffset = 0) {
  const entries: unknown[] = [];
  const fog: FogSource[] = [];
  const v = (x: number) => Math.round(x * 1000);
  const kit: LookKit = {
    waterY,
    sign(text, m, w, h, ink, base, lit) {
      const a = Array.from(m.data);
      a[13] -= yOffset;
      assert(text.trim() && w > 0 && h > 0 && a.every(Number.isFinite), 'bad sign ' + text);
      entries.push(['sign', text, ...a.map(v), w, h, ink, base, lit]);
    },
    blink(x, y, z, d, c) {
      entries.push(['blink', v(x), v(y - yOffset), v(z), d, c]);
    },
    halo(x, y, z, d, c, k) {
      entries.push(['halo', v(x), v(y - yOffset), v(z), d, c, k]);
    },
  };
  return {
    kit,
    fog,
    read() {
      return [...entries, ...fog.map((o) => ['vent', v(o.x), v(o.y - yOffset), v(o.z), o.rise])];
    },
  };
}

class Survey extends Stock {
  placements: { model: Model; matrix: Mat4 }[] = [];
  override place(model: Model, matrix: Mat4) {
    this.placements.push({ model, matrix });
  }
}
const stock = new Survey();

function bounds(list: Geo[], matrix?: Mat4) {
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  const t = matrix?.data;
  for (const { pos } of list)
    for (let i = 0; i < pos.length; i += 3)
      for (let j = 0; j < 3; j++) {
        const value = t
          ? t[j] * pos[i] + t[j + 4] * pos[i + 1] + t[j + 8] * pos[i + 2] + t[j + 12]
          : pos[i + j];
        box[j] = Math.min(box[j], value);
        box[j + 3] = Math.max(box[j + 3], value);
      }
  return box;
}
const meshes = new Map<string, Geo>();
const visited = new Set<string>();
let worst = 0,
  worstId = '';
for (const index of [...CHAPTERS.map((c) => c.index), TESTROOM_CH]) {
  const level = getLevel(index),
    { def } = level;
  for (const p of def.props) {
    const bp = p.look && BLUEPRINTS.get(p.look);
    if (!bp || !Object.hasOwn(substrates, bp.id)) continue;
    const name = [def.id, p.x, p.z, bp.id, JSON.stringify(p.skin)].join('/');
    const open = (x: number, z: number) => !level.solidAt(x, z, 0, p.lv ?? 0);
    const tide = waterLevelOf(def.id);
    const offset = onRails(p, def.id) ? railBase : 0;
    const a = worldAnchors(tide),
      b = worldAnchors(tide, offset);
    const batch = new Batch();
    assert(drawBlueprint(bp, batch, p, a.fog, open, a.kit), name + ' absent in Classic');
    const { solids } = batch.take();
    assert(solids.length > 1, name + ' contains only a base');
    const original = bounds(solids);
    const place = arrange(stock, p, '', open, def.id);
    place.kit = b.kit;
    place.fog = b.fog;
    stock.placements.length = 0;
    assert(placedBlueprint(place), name + ' absent in Realism');
    assert.equal(stock.placements.length, 1, name + ' ambiguous placement');
    const { model, matrix } = stock.placements[0];
    assert.deepEqual(b.read(), a.read(), name + ' effects or lettering moved');
    anchors += a.read().length;
    const low = p.type === 'barge' ? tide - boatDraft : (p.lv ?? 0) * STOREY + offset;
    for (const near of [false, true]) {
      const key = model.key + near;
      let g = meshes.get(key);
      if (!g) {
        g = model.build(near);
        meshContract(g, name, true);
        meshes.set(key, g);
      }
      const actual = bounds([g], matrix);
      assert(actual[1] >= low - 0.018, name + ' below floor');
      for (let j = 0; j < 6; j++) {
        // Different rail head and submerged keel. Both visible bodies have
        // the same pivot, silhouette and authored working surfaces.
        if (j === 1 && p.type === 'barge') continue;
        const delta = Math.abs(actual[j] - original[j] - (j % 3 === 1 ? offset : 0));
        if (delta > worst) {
          worst = delta;
          worstId = name + ' axis ' + j + ' near ' + near;
        }
        assert(delta < 0.02, name + ' bounds ' + j + ' drift ' + delta);
      }
      if (bp.id === 'transit_vehicle_kit' || bp.id === 'dead_shuttle') {
        const axis = p.w > p.d ? 0 : 2;
        assert(
          actual[axis + 3] - actual[axis] > Math.max(p.w, p.d) * TILE - 0.8,
          name + ' truncated wheelbase',
        );
      }
    }
    visited.add(bp.id);
    sites++;
  }
}
console.log(
  variants,
  'skin/type variants,',
  sites,
  'installed props,',
  visited.size,
  'families,',
  anchors,
  'matching anchors. LOD tris',
  nearTriangles,
  farTriangles,
  'largest silhouette delta',
  worst,
  worstId,
);
