// Keep the physical aperture and oblique reflection crop in agreement. The
// layout includes both short north faces and a 54 m illuminated bulkhead.
import assert from 'node:assert/strict';
import * as pc from 'playcanvas';
import { CHAPTERS, getLevel } from '../shared/chapters';
import {
  planes,
  glazing,
  visibleGlass,
  remap,
  reflectionProjection,
  reflectedMatrix,
  type Pane,
} from '../client/src/realism/reflection';
const facets = CHAPTERS.flatMap((c) => planes(getLevel(c.index).def));
assert.equal(facets.length, 28);
const skin = glazing(facets);
assert.equal(skin.idx.length, 326 * 6);
for (let i = 0; i < skin.pos.length; i += 3) {
  const p = facets[Math.round(skin.col[i + 2] * 255) - 1];
  assert(p);
  assert(Math.abs(skin.pos[i + p.axis] - p.distance) < 1e-5);
  assert(skin.nor[i + p.axis] * p.side > 0.99);
}
const P = new pc.Vec3(),
  Q = new pc.Vec3(),
  R = new pc.Vec3();
const view = new pc.Mat4(),
  ref = new pc.Mat4(),
  proj = new pc.Mat4(),
  main = new pc.Mat4(),
  sample = new pc.Mat4(),
  m = new pc.Mat4();
const rect = new Float32Array(4);
const near = (u: number, v: number) => assert(Math.abs(u - v) < 0.00036, u + ' != ' + v);
function point(p: Pane, offset: number, along: number, rise: number) {
  const a = p.distance + offset * p.side,
    b = (p.low + p.high) / 2 + (p.high - p.low) * along * 0.5,
    c = p.bottom + rise;
  return p.axis === 0 ? new pc.Vec3(a, c, b) : new pc.Vec3(b, c, a);
}
let checks = 0;
for (const p of facets)
  for (const aspect of [9 / 16, 1.333, 16 / 9, 2.4])
    for (const angle of [-0.84, -0.16, 0.52])
      for (const dist of [0.642, 2.413, 8.257]) {
        const fov = 67;
        const eye = point(p, dist, angle, 1.61),
          target = point(p, 0, 0.879 * angle, 0.949);
        view.setLookAt(eye, target, pc.Vec3.UP);
        const [crop] = visibleGlass([p], view.data, fov, aspect);
        assert.equal(visibleGlass([p], view.data, fov, aspect, [], () => true).length, 0);
        if (dist > 2)
          assert.equal(
            visibleGlass(
              [p],
              view.data,
              fov,
              aspect,
              [],
              (x, z) => x !== Math.floor(eye.x / 2) || z !== Math.floor(eye.z / 2),
            ).length,
            0,
          );
        assert(crop && crop.pane.id === p.id, 'missed ' + p.id);
        const b = reflectedMatrix(ref, view, p);
        const inv = reflectedMatrix(m, b, p);
        for (let i = 0; i < 16; i++) near(inv.data[i], view.data[i]);
        remap(crop, rect);
        reflectionProjection(proj, b, crop, fov, aspect);
        main.mul2(new pc.Mat4().setPerspective(fov, aspect, 0.08, 600), m.copy(view).invert());
        sample.mul2(proj, m.copy(b).invert());
        const clip = (vp: pc.Mat4, pos: pc.Vec3) => {
          const q = vp.transformVec4(new pc.Vec4(pos.x, pos.y, pos.z, 1));
          assert(q.w > 0);
          return [q.x / q.w, q.y / q.w, q.z / q.w];
        };
        for (const a of [-1, 0, 1]) {
          P.copy(p.axis === 0 ? pc.Vec3.BACK : pc.Vec3.RIGHT);
          Q.copy(target)
            .addScaled(P, 0.094 * a)
            .addScaled(pc.Vec3.UP, 0.072 * a);
          const [u, v] = clip(main, Q),
            [r, s] = clip(sample, Q);
          near(u * rect[0] + rect[2], 0.5 * r + 0.5);
          near(v * rect[1] + rect[3], 0.5 * s + 0.5);
          checks++;
        }
        const N = p.axis === 0 ? pc.Vec3.RIGHT : pc.Vec3.BACK;
        assert(clip(sample, R.copy(target).addScaled(N, -0.05 * p.side))[2] < -1);
        assert(clip(sample, R.copy(target).addScaled(N, 0.05 * p.side))[2] > -1);
      }
console.log(
  facets.length +
    ' mirror faces. ' +
    checks +
    ' projected contacts and ' +
    checks / 3 +
    ' two-sided near-clip checks passed.',
);
