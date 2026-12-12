// Exercise the exact Brute animation and rig. The render offset, reach and
// actor-local head clearance are separate from the server hit volume.
import assert from 'node:assert/strict';
import { Vec3, Quat } from 'playcanvas';
import { BRUTE, ZT, ZTYPES, zedHitSpheres, ZSTATE } from '../shared/constants';
import { zombieLook } from '../client/src/realism/cast';
import { B } from '../client/src/realism/skeleton';
await import('./headless');
const { Chibi } = await import('../client/src/chibi');
const c = new Chibi(zombieLook(ZT.BRUTE, 1)),
  m = c.motion!,
  lift = m.hoist!,
  n = m.joints;
const S = ZTYPES[ZT.BRUTE].scale;
const { min, max, round, abs, hypot } = Math;
const round3 = (x: number) => round(1000 * x) / 1000;
const midpoint = new Vec3(),
  relative = new Vec3(),
  target = new Vec3(),
  head = new Vec3(),
  last = new Vec3(),
  q = new Quat();
const hs = zedHitSpheres(ZT.BRUTE, ZSTATE.WINDUP);
const rows = [];
for (const hz of [30, 60, 90, 144]) {
  let headGap = 0,
    headAt = 0;
  let worst = 0,
    clear = 1,
    high = 0,
    dist = 0,
    speed = 0,
    floor = 10,
    closest = 0,
    stretch = 0;
  const dt = 1 / hz;
  for (let stroke = 0; stroke < 3; stroke++) {
    c.reset();
    assert.equal(lift.duration, 0);
    c.manner(stroke * 17 + 3);
    for (let i = 0; i < hz; i++) {
      m.update(false, 0, 0, 0, dt);
      c.animate('idle', i * dt, dt);
    }
    lift.begin(BRUTE.heave);
    let first = true;
    for (let i = 0; i < round(BRUTE.heave * hz); i++) {
      m.update(false, 0, 0, 0, dt);
      c.animate('windup', 1 + i * dt, dt);
      n[B.head].getLocalTransform().transformPoint(head.set(0, 0.063, -0.018), head);
      const gap = hypot(head.x * S, head.y * S - hs.headY, head.z * S);
      if (gap > headGap) {
        headGap = gap;
        headAt = lift.time;
      }
      if (lift.time < 0.19) continue;
      const left = n[B.handL].getLocalPosition(),
        right = n[B.handR].getLocalPosition();
      midpoint.lerp(left, right, 0.5);
      target.set(0, lift.y, lift.z);
      const error = target.distance(midpoint) * S;
      if (error > worst) {
        worst = error;
        stretch = lift.time;
      }
      midpoint.y -= lift.under;
      high = max(high, S * midpoint.y);
      floor = min(floor, S * midpoint.y);
      dist = max(dist, abs(right.distance(left) * S - 2 * lift.side * S));
      if (!first) speed = max(speed, hz * midpoint.distance(last) * S);
      last.copy(midpoint);
      first = false;
      // Distance from head centre to the oriented box enclosing the
      // main mass. Protruding bar ends and small chips are excluded.
      n[B.head].getLocalTransform().transformPoint(head.set(0, 0.063, -0.018), head);
      relative.sub2(head, midpoint).mulScalar(S);
      q.setFromEulerAngles(lift.tilt, 0, -lift.tremor * 285)
        .invert()
        .transformVector(relative, relative);
      const d = hypot(
        max(0, abs(relative.x) - 0.47),
        max(0, abs(relative.y + 0.016) - 0.229),
        max(0, abs(relative.z) - 0.352),
      );
      if (d < clear) {
        clear = d;
        closest = lift.time;
      }
    }
    lift.release();
    for (let i = 0; i < hz / 2; i++) {
      m.update(false, 0, 0, 0, dt);
      c.animate('idle', 3 + i * dt, dt);
      n[B.head].getLocalTransform().transformPoint(head.set(0, 0.063, -0.018), head);
      const gap = hypot(head.x * S, head.y * S - hs.headY, head.z * S);
      if (gap > headGap) {
        headGap = gap;
        headAt = lift.time;
      }
    }
    assert(!lift.weight && !lift.duration);
  }
  assert(headGap < hs.headR - 0.1, 'head centre outside the unchanged head target');
  assert(worst < 0.022 && dist < 0.01, 'wrist trajectory out of reach');
  assert(floor > 0.303 && floor < 0.432 && high > 3.23 && high < 3.51, 'lift extrema');
  assert(clear > 0.26, 'load intersects head');
  assert(speed < 14.5, 'slab snap');
  rows.push({
    hz,
    headGap: round3(headGap),
    headAt: round3(headAt),
    worst: round3(worst),
    stretch: round3(stretch),
    clear: round3(clear),
    closest: round3(closest),
    high: round3(high),
    floor: round3(floor),
    widthError: round3(dist),
    speed: round3(speed),
  });
}
console.table(rows);
