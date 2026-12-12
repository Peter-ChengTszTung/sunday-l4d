// Walk the actual visible tread surfaces on every authored flight.
// Compare skinning output to the risers independently from collision.
import assert from 'node:assert/strict';
import { Mat4, Vec3 } from 'playcanvas';
import { CHAPTERS, getLevel } from '../shared/chapters/index';
import { TESTROOM_CH } from '../shared/testroom';
import { TILE, STOREY } from '../shared/constants';
import { B } from '../client/src/realism/skeleton';
import { survivorLook } from '../client/src/realism/cast';
import { flight } from '../client/src/realism/footing';
import { boot } from '../client/src/realism/garments';
await import('./headless');
const { Chibi } = await import('../client/src/chibi');
const c = new Chibi(survivorLook(1)),
  rig = c.motion!;
const foot = [-1, 1].map((s) => {
  const g = boot(rig.person, s, true);
  const pts = [];
  for (let i = 0; i < g.pos.length; i += 3)
    if (g.pos[i + 1] < -0.043) pts.push(new Vec3(...g.pos.slice(i, i + 3)));
  return pts;
});
const { min, max, hypot, floor, sin, cos, atan2, abs } = Math;
const p = new Vec3(),
  pose = new Mat4();
const rows = [];
for (const ch of [...CHAPTERS.map((_, i) => i), TESTROOM_CH]) {
  const L = getLevel(ch);
  let stands = 0,
    worst = 1,
    high = -10;
  let tunnels = 0,
    unsupported = 0,
    ladder = 0,
    gripped = 0,
    reaches = 0;
  for (const r of L.def.ramps) {
    const a = flight(L, r);
    const midX = ((r.x1 + r.x0 + 1) * TILE) / 2,
      midZ = ((r.z1 + r.z0 + 1) * TILE) / 2;
    const distance = TILE * a.cells;
    if (a.ladder) ladder++;
    for (const dir of [1, -1]) {
      const yaw = atan2(-a.x * dir, -a.z * dir);
      for (const u of [0.143, 0.253, 0.391, 0.527, 0.681, 0.772, 0.861]) {
        const x = midX + distance * (u - 0.5) * a.x,
          z = midZ + distance * (u - 0.5) * a.z,
          y = u * STOREY + a.base;
        const n = L.nodeAt(x, y, z);
        if (!L.def.ramp[n]) continue;
        assert(abs(L.heightAt(n, x, z) - y) < 0.001);
        c.reset();
        c.phase = 0.716;
        rig.floor.locate(L, x, y, z, yaw);
        assert(rig.floor.slope > 0.96, [ch, x, y, z].join('/'));
        for (let i = 0; i < 18; i++) {
          rig.update(false, 0, 0, yaw, 1 / 30);
          c.animate('aim', i / 30, 1 / 30);
        }
        assert(c.parts.every(Number.isFinite));
        const along = (p: Vec3) =>
          distance * u +
          (cos(yaw) * p.x + sin(yaw) * p.z) * a.x +
          (cos(yaw) * p.z - sin(yaw) * p.x) * a.z;
        if (a.ladder) {
          if (dir === 1) {
            const wrist = rig.joints[B.handL].getLocalPosition();
            const h = y - a.base + wrist.y;
            const target = min(h / STOREY, 1) * 1.83 + 0.12;
            const miss = target - along(wrist);
            if (abs(miss - 0.072) < 0.011) gripped++;
            reaches++;
          }
          continue;
        }
        let least = 10;
        for (const i of [0, 1]) {
          pose.mul2(c.root.getLocalTransform(), rig.joints[B.bootL + i].getLocalTransform());
          for (const v of foot[i]) {
            pose.transformPoint(v, p);
            const x = along(p);
            const base = a.road ? (x / distance) * STOREY : (floor(x / a.run) + 0.5) * a.rise;
            least = min(least, y - a.base + p.y - base);
          }
        }
        if (least < -0.014) tunnels++;
        if (least > 0.027) unsupported++;
        worst = min(least, worst);
        high = max(least, high);
        stands++;
      }
    }
  }
  rows.push({
    ch,
    flights: L.def.ramps.length,
    stands,
    ladder,
    worst: Math.round(worst * 1000),
    high: Math.round(high * 1000),
    tunnels,
    unsupported,
    gripped,
    reaches,
  });
}
c.dispose();
console.table(rows);

for (const row of rows) {
  assert.equal(row.tunnels, 0, 'buried boot in chapter ' + row.ch);
  assert.equal(row.unsupported, 0, 'floating stance in chapter ' + row.ch);
  assert.equal(row.stands, 14 * (row.flights - row.ladder), 'unexercised ramp');
  assert.equal(row.gripped, row.reaches, 'palm reach in chapter ' + row.ch);
  assert.equal(row.reaches, 7 * row.ladder, 'unexercised ladder');
}
