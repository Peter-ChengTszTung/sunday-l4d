// The same kit can tint the same item in multiple zones. Inspect the final
// hardware geometry at both detail levels against its Classic mount envelope.
import assert from 'node:assert/strict';
import {
  DRESS_ITEMS,
  DRESSING_KITS,
  resolveDressingKit,
  resolveDressColor,
  emitDressItem,
  type DressItemDef,
} from '../client/src/dressing/index';
import { dressingModel } from '../client/src/dressing/fabric';
import { trs } from '../client/src/geo';
import { M } from '../client/src/realism/forge';
import { meshContract } from './visual-contract';

const { abs, min, max, hypot } = Math;
const seen = new Map<string, string>();
let nearCount = 0,
  farCount = 0;
function check(item: DressItemDef, slots: Record<string, number>, tint?: number) {
  const lo = [Infinity, Infinity, Infinity],
    hi = lo.map((n) => -n);
  const palette: number[] = [];
  let luminous = false;
  function include(x: number, y: number, z: number) {
    for (const [axis, v] of [x, y, z].entries()) {
      lo[axis] = min(lo[axis], v);
      hi[axis] = max(hi[axis], v);
    }
  }
  emitDressItem(
    {
      begin() {},
      sheet(c, x, y, w, h, z) {
        palette.push(c);
        include(x - w / 2, y - h / 2, z);
        include(x + w / 2, y + h / 2, z);
      },
      prim(kind, c, x, y, z, w, h, d, _outline, rx, ry, rz) {
        palette.push(c);
        luminous ||= kind === 'glow';
        const m = trs(x, y, z, rx, ry, rz).data;
        const box = kind === 'box' || kind === 'glow';
        const v = kind === 'ball' || kind === 'dome' ? h : h / 2;
        for (const i of [-1, 1])
          for (const j of [-1, 1])
            for (const k of [-1, 1]) {
              const corner = (a: number) =>
                m[12 + a] +
                m[a] * i * w * (box ? 0.5 : 1) +
                m[4 + a] * (kind === 'dome' && j < 0 ? 0 : j * v) +
                m[8 + a] * k * d * (box ? 0.5 : 1);
              include(corner(0), corner(1), corner(2));
            }
      },
    },
    item,
    slots,
    0,
    tint,
  );
  assert(palette.length && palette.every(Number.isInteger), item.id + ' missing Classic part');
  const model = dressingModel(item, tint === undefined ? slots : { ...slots, primary: tint });
  const key = model.key;
  if (seen.has(key)) return assert.equal(seen.get(key), palette.join(), key + ' palette collision');
  seen.set(key, palette.join());
  for (const near of [true, false]) {
    const label = key + (near ? ' near' : ' far');
    const g = model.build(near);
    meshContract(g, label, true);
    if (near) nearCount += g.idx.length / 3;
    else farCount += g.idx.length / 3;
    if (luminous) assert(g.finish!.includes(M.lit), label + ' missing luminous part');
    const minV = [Infinity, Infinity, Infinity],
      maxV = minV.map((n) => -n);
    for (let i = 0; i < g.pos.length; i += 3) {
      assert(
        hypot(g.pos[i], g.pos[i + 1], g.pos[i + 2]) <= model.radius,
        label + ' bad cull radius',
      );
      for (let k = 0; k < 3; k++) {
        minV[k] = min(minV[k], g.pos[i + k]);
        maxV[k] = max(maxV[k], g.pos[i + k]);
      }
    }
    for (let k = 0; k < 3; k++) {
      const detail =
        label + ' axis ' + k + ' outside Classic ' + [lo[k], hi[k]] + ' vs ' + [minV[k], maxV[k]];
      assert(lo[k] - minV[k] < 0.02 && maxV[k] - hi[k] < 0.02, detail);
      assert(maxV[k] - minV[k] > 0.001, detail);
    }
    const axis = item.mount === 'wall' ? 2 : 1;
    assert(
      abs(minV[axis] - lo[axis]) < 0.017,
      label + ' displaced from mount ' + minV[axis] + ' vs ' + lo[axis],
    );
  }
}
for (const item of DRESS_ITEMS.values()) check(item, {});
for (const id of DRESSING_KITS.keys()) {
  const k = resolveDressingKit(id)!;
  for (const rule of [...k.walls, ...k.edges, ...k.islands, ...k.scatter]) {
    const item = DRESS_ITEMS.get(rule.item)!;
    check(item, k.slots);
  }
  for (const rule of k.scatter)
    for (const tint of rule.tints ?? [])
      check(DRESS_ITEMS.get(rule.item)!, k.slots, resolveDressColor(tint, k.slots));
}
assert(nearCount > farCount, 'lost level of detail');
assert.throws(
  () =>
    dressingModel(
      {
        id: 'unknown',
        mount: 'wall',
        slots: { unknown: 0xff0000 },
        parts: [{ kind: 'sheet', color: '$unknown', at: [0, 0, 0], size: [1, 1] }],
      },
      {},
    ).build(true),
  /Choose a material/,
);
console.log(
  'OK check:dressing-views',
  DRESS_ITEMS.size,
  'items',
  seen.size,
  'unique palettes',
  nearCount,
  'near and',
  farCount,
  'far triangles',
);
