// Strike from different offsets while the target walks in and out.
// Compare the local rig to one with no nearby contacts, including feet.
import assert from 'node:assert/strict';
import { Vec3 } from 'playcanvas';
import { PLAYER } from '../shared/constants';
import { B } from '../client/src/realism/skeleton';
import { zombieLook } from '../client/src/realism/cast';
await import('./headless');
const { Chibi } = await import('../client/src/chibi');
let freeEnds = 0,
  closest = Infinity,
  open = Infinity,
  contact = 0,
  n = 0,
  inside = 0,
  wrist = Infinity,
  nearEye = 0;
let worst: number[] = [];
const { PI, abs, cos, sin, min, max } = Math;
const tipProbe = new Vec3(0, -0.012, 0.063),
  refTip = new Vec3(),
  eye = new Vec3(),
  v = new Vec3();
for (let i = 0; i < 6; i++) {
  const a = new Chibi(zombieLook(0, i));
  const b = new Chibi(zombieLook(0, i));
  const space = a.motion!.jostle!;
  for (const hz of [30, 60, 144]) {
    for (const offset of [0, 0.19, -0.38, 0.751, -1.03, 2.2]) {
      a.reset();
      b.reset();
      const dt = 1 / hz;
      for (const c of [a, b]) {
        c.manner(i + 6);
        c.group.setLocalEulerAngles(0, 65, 0);
        c.group.setPosition(421, 0.012, 92);
      }
      for (let frame = 0; frame < 4 * hz; frame++) {
        const t = frame * dt;
        const d = 0.377 + 0.83 * (0.5 + 0.5 * cos(PI * t));
        const yaw = offset + (65 * PI) / 180;
        eye.set(421 - d * sin(yaw), PLAYER.eye + 0.012 + 0.043 * sin(4 * t), 92 - d * cos(yaw));
        const pose = t < 0.5 ? 'run' : 'attack';
        space.begin(a.root);
        space.consider(eye.x, eye.y, eye.z);
        space.consider(421, PLAYER.eye + 4.2, 92);
        for (const c of [a, b]) {
          c.motion!.update(false, 0, 0, 0, dt);
          c.animate(pose, t, dt);
        }
        const current = a.root
          .getWorldTransform()
          .transformPoint(a.head.getLocalPosition(), v)
          .distance(eye);
        const raw = b.root
          .getWorldTransform()
          .transformPoint(b.head.getLocalPosition(), v)
          .distance(eye);
        n++;
        open = min(open, raw);
        inside += +(raw < 0.227);
        if (current < closest) {
          closest = current;
          worst = [i, hz, offset, t, d, raw];
        }
        if (abs(current - raw) > 0.01) contact++;
        for (const j of [B.handL, B.handR]) {
          const dist = a.root
            .getWorldTransform()
            .transformPoint(a.motion!.joints[j].getLocalPosition(), v)
            .distance(eye);
          wrist = min(wrist, dist);
          nearEye += +(dist < 0.143);
        }
        for (const j of [B.pelvis, B.legL, B.legR, B.bootL, B.bootR]) {
          const x = a.motion!.joints[j],
            y = b.motion!.joints[j];
          assert(
            x.getLocalPosition().equals(y.getLocalPosition()) &&
              x.getLocalRotation().equals(y.getLocalRotation()),
          );
        }
        assert(a.root.getWorldTransform().equals(b.root.getWorldTransform()));
        if (d > 1.16) {
          // Body motion is kinematic. The free ends of the hair follow
          // a spring, which retains a small history of the last contact.
          const first = B.ends * 12;
          assert.deepEqual(a.parts.subarray(0, first), b.parts.subarray(0, first));
          assert.deepEqual(a.parts.subarray(first + 12), b.parts.subarray(first + 12));
          const tip = a.motion!.joints[B.ends].getLocalTransform().transformPoint(tipProbe, v);
          const ref = b.motion!.joints[B.ends].getLocalTransform().transformPoint(tipProbe, refTip);
          freeEnds = max(freeEnds, tip.distance(ref));
        }
      }
    }
  }
}
console.log({ n, open, inside, closest, worst, contact, wrist, nearEye, freeEnds });
assert(freeEnds < 0.00001);
assert(inside > 50 && contact > n * 0.12);
assert(closest > 0.323);
assert(wrist > 0.135);
