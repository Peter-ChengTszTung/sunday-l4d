// Exercise the same nodes and packed vertex buffers as a visual review,
// including reconnects while a load is already in its landing bay.
import assert from 'node:assert/strict';
import * as pc from 'playcanvas';
import { app, device } from '../client/src/gfx';
import { toMesh } from '../client/src/geo';
import { crossings } from '../client/src/realism/crossings';
import { routes, type Crossing } from '../client/src/realism/routes';
import type { Ctx } from '../client/src/worldkit';
import { railBase } from '../client/src/blueprints/bogie';

const wheels: Record<Crossing, [number, number]> = {
  wagon: [4, 0.321],
  float: [3, 0.366],
  tanker: [3, 0.448],
  flatbed: [0, 0],
  hoist: [0, 0],
};
const { abs, hypot, sin } = Math;
function packed(e: pc.Entity) {
  const mi = e.render!.meshInstances[0];
  const locked = mi.instancingData!.vertexBuffer!.lock();
  const row =
    locked instanceof Float32Array
      ? locked
      : ArrayBuffer.isView(locked)
        ? new Float32Array(locked.buffer, locked.byteOffset, 20)
        : new Float32Array(locked);
  assert.equal(row.length, 20, e.name + ' count');
  const m = e.getWorldTransform().data;
  for (let j = 0; j < 16; j++)
    assert(abs(m[j] - row[j]) < 0.0002, e.name + ' stale instance matrix');
  assert(row[19] < 0, e.name + ' needs stable paint ID');
  return row;
}
export function testObstacles(scene: Pick<Ctx, 'def' | 'isWall'>) {
  const paths = routes(scene);
  if (!paths.length) return 0;
  const root = new pc.Entity('mobile-test');
  app.root.addChild(root);
  const meshes: pc.Mesh[] = [];
  const models = crossings({
    ...scene,
    root,
    mesh(g) {
      const m = toMesh(device, g);
      meshes.push(m);
      return m;
    },
    add(e) {
      root.addChild(e);
      return e;
    },
  });
  for (const m of models) {
    const { d, frame } = m;
    const r = paths.find((a) => a.d === d)!;
    const key = scene.def.id + '/' + r.id;
    const child = (name: string) => frame.findByName(name) as pc.Entity;
    const main = child(r.id);
    const [num, radius] = wheels[r.id];
    const axes = frame.children.filter((e) => e.name === 'axle') as pc.Entity[];
    assert.equal(axes.length, num, key + ' axle count');
    const paint = packed(main)[19];
    const rest = r.id === 'wagon' ? railBase : 0;
    const landed = r.id === 'wagon' ? railBase : 0.046;
    function check(u: number) {
      const p = frame.getPosition(),
        s = u * u * (3 - 2 * u);
      assert(
        hypot(p.x - r.x - s * r.dx, p.z - r.z - s * r.dz) < 0.0002,
        key + ' departure/arrival',
      );
      assert.equal(packed(main)[19], paint, key + ' drifting paint ID');
      const y = p.y - r.base;
      if (u === 0 || u === 1)
        assert(abs(y - (u ? landed : rest)) < 0.001, key + ' contact at ' + u);
      // Project actual travel onto the vehicle's longitudinal axis.
      const mat = frame.getWorldTransform().data;
      const advance = mat[8] * r.dx + mat[10] * r.dz;
      if (r.id === 'tanker') assert(advance < -r.len + 0.001, key + ' cab facing its trailer');
      for (const a of axes) {
        packed(a);
        const v = a.getLocalRotation();
        const angle = (s * advance) / radius;
        assert(
          abs(abs(v.x * sin(angle * 0.5) + v.w * Math.cos(angle * 0.5)) - 1) < 1e-5,
          key + ' skid',
        );
      }
      if (r.id === 'hoist') {
        const carriage = child('carriage'),
          rope = child('falls');
        packed(carriage);
        packed(rope);
        assert(abs(carriage.getPosition().y - r.base) < 0.001, key + ' moving supports');
        const top = main.render!.meshInstances[0].aabb.getMax().y;
        assert(
          top < r.base + 3.056 && rope.getLocalScale().y > 0.105,
          key + ' overhead clearance ' + top,
        );
      }
    }
    check(0);
    m.set(1 << d.id);
    for (let i = 1; i <= 192; i++) {
      m.update(1 / 60);
      check(i / 192);
    }
    m.set(0);
    for (let i = 1; i <= 72; i++) {
      m.update(1 / 60);
      check(1 - i / 72);
    }
    m.set(1 << d.id, true);
    check(1);
    m.set(0, true);
    check(0);
    m.dispose();
  }
  root.destroy();
  for (const m of meshes) m.destroy();
  return paths.length;
}
