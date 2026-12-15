// Sweep the same pivots, world orientations and transformed meshes as a
// chapter load. Include both LODs, backtracking and a partial hold.
import assert from 'node:assert/strict';
import type { Mat4 } from 'playcanvas';
import { Actuation } from '../client/src/realism/actuation';
import type { Model } from '../client/src/realism/stock';
import { getLevel, chapterCount } from '../shared/chapters';
import { STOREY, TILE } from '../shared/constants';
import { propUnits } from '../shared/level';
await import('./headless');
const { Stock } = await import('../client/src/realism/stock');
const { setPiece } = await import('../client/src/blueprints/collection');
const { arrange } = await import('../client/src/blueprints/surfaces');
class Probe extends Stock {
  pivot?: Mat4;
  position?: Mat4;
  handle?: Model;
  override place(
    m: Model,
    t: Mat4,
    _paint?: number,
    _show?: () => boolean,
    attach?: (set: (p: Mat4) => void) => void,
  ) {
    if (!attach) return;
    assert(m.sweep);
    assert(!this.handle, 'second moving part not bound for ' + m.key);
    this.position = this.pivot = t;
    this.handle = m;
    attach((now) => {
      this.position = now;
    });
  }
}
const { abs, sqrt, max } = Math;
let objects = 0,
  links = 0,
  frames = 0,
  outlets = 0;
const parts = new Map<string, Float64Array>();
let samples = 0,
  margin = Infinity;
for (let i = 0; i < chapterCount(); i++) {
  const level = getLevel(i);
  const head = level.def;
  const switches = new Set(head.steps.flatMap((s) => (s.pair ? Array.from(s.pair) : [])));
  const linked = new Set<number>();
  for (let p of head.props.flatMap(propUnits)) {
    if (!['lever', 'valve', 'terminal', 'gen', 'battery'].includes(p.type)) continue;
    const lv = p.lv ?? 0;
    const x = (p.x + p.w * 0.5) * TILE,
      z = (p.z + p.d * 0.5) * TILE,
      y = lv * STOREY;
    const q = head.pickups.find((q) => q.kind === 'obj' && q.x === x && q.z === z && q.y === y);
    const probe = new Probe(),
      rig = new Actuation();
    const a = arrange(probe, p, '', (u, v) => !level.solidAt(u, v, 0, lv), head.id);
    const id = q?.id ?? -1;
    a.link = (link) => rig.attach(id, link);
    const site = [head.id, p.type, p.look ?? '', p.x, p.z, lv].join('/');
    assert(setPiece(a), 'Missing equipment ' + site);
    if (p.look === 'fogmachine' || p.look === 'leak' || p.look === 'souppot') {
      const expected = p.look === 'fogmachine' ? Math.max(1, Math.round((a.len - 0.5) / 1.6)) : 1;
      assert.equal(a.jets?.length, expected, site + ' lost nozzle');
      const sn = Math.sin(a.yaw),
        cs = Math.cos(a.yaw);
      for (const [from, to, lift = 6, steam = false] of a.jets!) {
        const [u, h, w] = from;
        assert(
          abs(u * cs + w * sn) < p.w * TILE * 0.5 && abs(w * cs - u * sn) < p.d * TILE * 0.5,
          site + ' source outside skid',
        );
        assert(h > 0 && h < STOREY && to[1] > h && lift > 0 && lift <= 6, site + ' invalid plume');
        assert.equal(steam, p.look === 'souppot');
        outlets++;
      }
    }
    if (p.look === 'bilgepump' || p.look === 'souppot')
      assert(a.fixtures?.length, site + ' missing mounted light');
    if (
      p.type === 'lever' ||
      p.type === 'valve' ||
      p.look === 'ignition' ||
      p.look === 'bell' ||
      p.look === 'bilgepump' ||
      (p.type === 'gen' && !p.look) ||
      (p.look === 'pump' && id >= 0) ||
      switches.has(id)
    )
      assert(rig.has(id), 'No moving part ' + site);
    if (!probe.handle) continue;
    assert(probe.pivot && probe.position && probe.handle.sweep && rig.has(id));
    const anchor = probe.pivot.data;
    const m = probe.handle;
    if (id >= 0) {
      links++;
      linked.add(id);
    }
    let pos = parts.get(m.key);
    if (!pos) {
      pos = Float64Array.from(m.build(false).pos.concat(m.build(true).pos));
      assert(pos.length, m.key);
      parts.set(m.key, pos);
    }
    const check = () => {
      const t = probe.position!.data;
      assert(Array.from(t).every(Number.isFinite), site);
      let distance = 0,
        spill = 0;
      for (let i = 0; i < pos!.length; i += 3) {
        const u = pos![i],
          v = pos![i + 1],
          w = pos![i + 2];
        const X = t[12] + t[0] * u + t[4] * v + t[8] * w;
        const Y = t[13] + t[1] * u + t[5] * v + t[9] * w;
        const Z = t[14] + t[2] * u + t[6] * v + t[10] * w;
        distance = max(
          distance,
          (X - anchor[12]) ** 2 + (Y - anchor[13]) ** 2 + (Z - anchor[14]) ** 2,
        );
        spill = max(
          spill,
          abs(X - x) - p.w * TILE * 0.5,
          abs(Z - z) - p.d * TILE * 0.5,
          y - Y,
          Y - y - STOREY,
        );
      }
      const r = m.sweep! - sqrt(distance);
      assert(r > 0, site + ' visibility radius misses ' + -r);
      assert(spill < 0.002, site + ' crosses footprint by ' + spill);
      margin = Math.min(margin, r);
      frames++;
      samples += pos!.length / 3;
    };
    check();
    for (let u of [0.375, 1, 0]) {
      rig.set(id, u);
      let changed = 0;
      for (let j = 0; j < 80; j++) {
        const before: Mat4 = probe.position;
        rig.update(1 / 60);
        if (probe.position !== before) {
          changed++;
          check();
        }
      }
      assert(changed > 1, site + ' no interpolation');
      const result = probe.position.data.slice();
      rig.set(id, u, true);
      assert.deepEqual(result, probe.position.data, site + ' different on restore');
    }
    assert.deepEqual(probe.position.data, anchor, site + ' did not reset');
    objects++;
  }
  for (const id of switches) assert(linked.has(id), head.id + ' missing split ' + id);
}
console.log({ objects, links, outlets, models: parts.size, frames, samples, margin });
assert(objects >= 77 && links >= 48 && outlets >= 27);
