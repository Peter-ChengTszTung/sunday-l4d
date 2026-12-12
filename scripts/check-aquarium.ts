// Math companion to realism/current.ts. Bound every tail position, not
// just the instant the model is built. Sweep the route around the tank
// checking the glass, the waterline and the renderer's padded bounds.
import assert from 'node:assert/strict';
import type { Mat4 } from 'playcanvas';
import type { Model } from '../client/src/realism/stock';
import { getLevel } from '../shared/chapters';
import { STOREY } from '../shared/constants';
await import('./headless');
const { Stock } = await import('../client/src/realism/stock');
const { arrange } = await import('../client/src/blueprints/surfaces');
const { partition } = await import('../client/src/blueprints/glazing');
const { habitatFor } = await import('../client/src/blueprints/shoal');
const { min, max, cos, sin, hypot, abs } = Math;
const hulls = new Map<string, number[][]>();
function vertices(model: Model) {
  const saved = hulls.get(model.key);
  if (saved) return saved;
  const verts: number[][] = [];
  for (const near of [true, false]) {
    const { pos } = model.build(near);
    for (let j = 0; j < pos.length; j += 3) verts.push([pos[j], pos[j + 1], pos[j + 2]]);
  }
  hulls.set(model.key, verts);
  return verts;
}
let approaches = 0,
  assemblies = 0,
  groups = 0,
  pools = 0;
const stats = [Infinity, Infinity, Infinity, Infinity];
class Inspect extends Stock {
  dx = 0;
  dz = 0;
  x0 = 0;
  z0 = 0;
  override place(model: Model, t: Mat4, paint = 0xffffff) {
    const sweep = model.current;
    assert(sweep);
    const a = t.data;
    const scale = a[5];
    const depth = -(a[12] - this.x0) * this.dx - (a[14] - this.z0) * this.dz;
    const id = model.key;
    if (id.startsWith('form/reef-')) {
      assert(Math.abs(depth) < 0.001);
      assemblies++;
      return;
    }
    assert(Math.abs(depth - ((paint & 255) * 7) / 255) < 0.015);
    const ray = id === 'form/manta',
      school = id === 'form/school';
    assert(ray || school || id === 'form/blacktip', id);
    const transit = ((paint >> 8) & 255) / 255;
    assert(((paint >> 16) & 255) / 255 < 0.994);
    const span = school ? 3.142 : 3.338 + transit * 0.673;
    const r = school ? 0.802 : 1.071;
    const verts = vertices(model);
    let minY = Infinity,
      maxY = -Infinity,
      back = Infinity,
      front = -Infinity,
      left = Infinity,
      right = -Infinity;
    const limit = [0, 0, 0];
    for (const [x, y, z] of verts) {
      minY = min(minY, y);
      maxY = max(maxY, y);
      back = min(back, z);
      front = max(front, z);
      left = min(left, x);
      right = max(right, x);
    }
    const bounds = [
      left - sweep[0],
      minY - sweep[1],
      back - sweep[2],
      right + sweep[0],
      maxY + sweep[1],
      front + sweep[2],
    ];
    const points: number[][] = [];
    for (const [x, y, z] of verts) {
      const d = max(0, 0.733 - x);
      const da = school || ray ? 0 : 0.026 * d * d;
      const db = 0.219 + 0.042 + (school ? 0.028 : ray ? 0.398 * abs(z) ** 1.68 : 0);
      const dc = school ? 0.017 : ray ? 0.116 * max(0, -0.324 - x) ** 2 : 0.022 + 0.072 * d * d;
      limit[1] = max(limit[1], bounds[1] - y + db, y + db - bounds[4]);
      stats[1] = min(stats[1], a[13] - STOREY + (y - db) * scale);
      stats[2] = min(stats[2], STOREY + 3.563 - a[13] - (y + db) * scale);
      points.push([x, z, da, dc]);
    }
    for (let i = 0; i < 144; i++) {
      const u = (i * Math.PI) / 72,
        cs = cos(u),
        sn = sin(u);
      const len = hypot(span * cs, -r * sn);
      const dx = (span * cs) / len,
        dz = (-r * sn) / len;
      const X = span * sn,
        Z = r * cs;
      for (let k = 0; k < points.length; k++) {
        const p = points[k];
        const x = X + dx * p[0] - dz * p[1],
          z = Z + dz * p[0] + dx * p[1];
        const ex = abs(dx) * p[2] + abs(dz) * p[3],
          ez = abs(dz) * p[2] + abs(dx) * p[3];
        limit[0] = max(limit[0], bounds[0] - x + ex, x + ex - bounds[3]);
        limit[2] = max(limit[2], bounds[2] - z + ez, z + ez - bounds[5]);
        stats[0] = min(stats[0], depth - scale * (z + ez));
        stats[3] = min(stats[3], 6.749 - depth + scale * (z - ez));
        approaches++;
      }
    }
    assert(max(...limit) < 1e-5, id + ' exceeds travel box ' + limit.join(','));
    groups++;
  }
}
const d = getLevel(6).def;
const probe = new Inspect();
for (const p of d.props) {
  if (p.look !== 'glass') continue;
  const place = arrange(probe, p, '', () => false, d.id);
  const side = partition(place);
  if (!side || side.code !== 2) continue;
  pools++;
  probe.dx = sin(side.yaw);
  probe.dz = cos(side.yaw);
  probe.x0 = place.x;
  probe.z0 = place.z;
  habitatFor(place);
}
console.log({
  pools,
  assemblies,
  groups,
  approaches,
  glass: stats[0],
  base: stats[1],
  waterline: stats[2],
  back: stats[3],
});
assert(pools === 4 && assemblies === 52 && groups > 45);
assert(stats.slice(0, 4).every((i) => i > 0));
