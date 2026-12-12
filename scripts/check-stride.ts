// Plant and phase measurements on the actual rig. Sample the changing
// contact point along the welt, retaining the old point across a pair of
// frames so that natural rolling isn't counted as skating.
import assert from 'node:assert/strict';
import { B } from '../client/src/realism/skeleton';
import { survivorLook, zombieLook } from '../client/src/realism/cast';
import { Pace } from '../client/src/realism/carriage';
import { PLAYER, SNAP_EVERY, TICK_HZ } from '../shared/constants';
import { boot } from '../client/src/realism/garments';
import { casting } from '../client/src/realism/profile';
import { Mat4, Vec3 } from 'playcanvas';
await import('./headless');
const { Chibi } = await import('../client/src/chibi');
const { min, max, hypot } = Math;
const point = new Vec3();
const boots = [new Mat4(), new Mat4()];
const short = (v: number) => Number(v.toFixed(4));
function trace(speed: number, side = 0, crouch = false, walker = -1, fps = 120, snapshots = false) {
  const ill = walker >= 0;
  const look = ill ? zombieLook(0, walker) : survivorLook(0);
  const c = new Chibi(look);
  const motion = c.motion!,
    nodes = motion.joints;
  const pace = new Pace();
  const dt = 1 / fps;
  const snapshotRate = TICK_HZ / SNAP_EVERY;
  let last = -speed * 2;
  function travel(i: number) {
    if (!snapshots) return speed * dt;
    const target = (speed * Math.floor((i / fps) * snapshotRate + 1e-6)) / snapshotRate;
    const distance = (target - last) * Math.min(1, dt * 13);
    last += distance;
    return distance;
  }
  const soles = [-1, 1].map((s) => {
    const g = boot(casting(look), s, true);
    const a = [];
    for (let i = 0; i < g.pos.length; i += 3)
      if (g.pos[i + 1] < -0.042) a.push(new Vec3(...g.pos.slice(i, i + 3)));
    assert(a.length > 4);
    return a;
  });
  let worst = 1,
    air = 0,
    contact = 0,
    events = 0,
    plants = 0,
    slip = 0,
    high = 0,
    hipLo = 10,
    hipHi = -10;
  const phases: number[] = [];
  const pose = speed === 0 ? 'aim' : ill && speed < 1 ? 'shuffle' : 'run';
  c.phase = 0.716;
  for (let i = -fps * 2; i < fps * 6; i++) {
    const dist = travel(i);
    const dx = dist * Math.sin(side),
      dz = -dist * Math.cos(side);
    const step = pace.advance(dt, dx, dz, 0, crouch, true);
    const hit = motion.update(
      crouch,
      dx,
      dz,
      0,
      dt,
      ill ? pose : undefined,
      ill ? undefined : pace,
    );
    c.animate(pose, i * dt, dt);
    const hip = nodes[B.pelvis].getLocalPosition();
    let y = 2;
    const plant = ill ? hit !== 0 : step;
    const strike = ill ? +(hit > 0) : pace.count & 1;
    for (let n = 0; n < 2; n++) {
      const current = new Mat4().mul2(
        c.root.getLocalTransform(),
        nodes[B.bootL + n].getLocalTransform(),
      );
      const last = boots[n];
      let bottom = 10,
        id = 0;
      const pts = soles[n];
      for (let j = 0; j < pts.length; j++) {
        current.transformPoint(pts[j], point);
        if (point.y < bottom) {
          bottom = point.y;
          id = j;
        }
      }
      if (i >= 0 && plant && n === strike && bottom < 0.006) plants++;
      if (i >= 0) {
        y = min(y, bottom);
        const before = last.transformPoint(pts[id]);
        const now = current.transformPoint(pts[id]);
        if (before.y < 0.006 && bottom < 0.006) {
          slip += hypot(now.x - before.x + dx, now.z - before.z + dz);
          contact++;
        }
      }
      last.copy(current);
    }
    if (i < 0) continue;
    assert(Number.isFinite(y));
    if (plant) {
      events++;
    }
    if (y > 0.006) air++;
    hipLo = min(hipLo, hip.y);
    hipHi = max(hipHi, hip.y);
    high = max(high, y);
    worst = min(worst, y);
    if (i % 4 === 0 && i < fps * 0.6) phases.push(short(y));
  }
  c.dispose();
  return {
    speed,
    side: short(side),
    crouch,
    walker,
    fps,
    snapshots,
    min: short(worst),
    high: short(high),
    air: short(air / (fps * 6)),
    slide: short((slip / max(contact, 1)) * fps),
    bob: short(hipHi - hipLo),
    events,
    plants,
    ...(process.argv.includes('--trace') ? { phases: phases.join(',') } : {}),
  };
}
const rows = [
  trace(0),
  trace(1.5),
  trace(2.8),
  trace(4.23),
  trace(PLAYER.speed),
  trace(PLAYER.speed, Math.PI / 2),
  trace(4.5, -Math.PI / 4),
  trace(3.2, Math.PI),
  trace(1.8, 0, true),
  trace(PLAYER.speed * PLAYER.crouchMove, 0, true),
  trace(0.817, 0, false, 2),
  trace(3.64, 0, false, 0),
  trace(4.26, 0, false, 3),
  trace(PLAYER.speed, 0, false, -1, 60, true),
  trace(PLAYER.speed, Math.PI / 2, false, -1, 60, true),
  trace(1.5, 0, false, -1, 60, true),
  trace(2.8, 0, true, -1, 60, true),
  trace(3.64, 0, false, 3, 60, true),
  trace(5.6, 0, false, -1, 30, true),
  trace(5.6, 0, false, -1, 144, true),
  trace(4.5, Math.PI * 0.25, false, -1, 120, true),
  trace(3.2, Math.PI, false, -1, 120, true),
  trace(3.1, Math.PI * -0.75, false, 1, 60, true),
];
console.table(rows);

for (const r of rows) {
  const key = JSON.stringify(r);
  assert(r.min > -0.003, 'Boot broke through the floor ' + key);
  assert(r.slide < (r.snapshots ? 0.07 : 0.05), 'Support slid ' + key);
  assert.equal(r.plants, r.events, 'Sound fell outside the step ' + key);
  if (r.speed > 0) assert(r.events > 6 && r.bob > 0.003, 'Missing gait ' + key);
  if (r.speed < 1.6 || r.crouch) assert(r.air < 0.01, 'Both feet airborne walking ' + key);
}
console.log(
  rows.length,
  'gaits and sampling conditions.',
  rows.reduce((total, r) => total + r.plants, 0),
  'footfalls within 6 mm of the floor.',
);
