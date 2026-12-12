// Measure animated reach in the same root-local frame at damage time.
// Exercise a missing inter-swing snapshot and reuse after death.
import assert from 'node:assert/strict';
import { Vec3 } from 'playcanvas';
import { ZTYPES, ZT, TICK_HZ } from '../shared/constants';
import { B } from '../client/src/realism/skeleton';
import { zombieLook } from '../client/src/realism/cast';
await import('./headless');
const { Chibi } = await import('../client/src/chibi');

const { max, min, round, abs } = Math;
const period = ZTYPES[ZT.WALKER].cd + 1 / TICK_HZ;
const runs = [];
const round3 = (n: number) => round(1000 * n) / 1000;
const wrist = new Vec3(),
  other = new Vec3(),
  next = new Vec3();
for (let key = 0; key < 6; key++) {
  const c = new Chibi(zombieLook(0, key)),
    m = c.motion!;
  const n = m.joints;
  let nearest = 10,
    highest = 0,
    lowest = 10,
    earliest = 1,
    latest = 0,
    gap = 0;
  let peak = 0,
    contacts = 0,
    furthest = 0,
    maxSpeed = 0;
  for (const hz of [30, 60, 90, 144]) {
    for (let id = 0; id < 5; id++) {
      const dt = 1 / hz;
      c.reset();
      c.manner(6 * id + key);
      for (let i = 0; i < hz; i++) {
        m.update(false, 0, -3.79 * dt, 0, dt);
        c.animate('run', i * dt, dt);
      }
      for (let attack = 0; attack < 2; attack++) {
        let far = 0,
          at = 0,
          reach = 0,
          height = 0;
        for (let j = round(attack * period * hz) + 1; j <= round((attack + 1) * period * hz); j++) {
          const age = j * dt - attack * period;
          const previous = n[B.handL].getLocalPosition();
          wrist.copy(previous);
          other.copy(n[B.handR].getLocalPosition());
          m.update(false, 0, 0, 0, dt);
          c.animate('attack', 1 + j * dt, dt);
          let contact = 0;
          for (const k of [B.handL, B.handR]) {
            next.copy(n[k].getLocalPosition());
            if (-next.z > contact) {
              contact = -next.z;
              if (abs(age - 0.3) <= dt * 0.5 + 0.000001) height = next.y;
            }
          }
          maxSpeed = max(
            maxSpeed,
            wrist.distance(n[B.handL].getLocalPosition()) * hz,
            other.distance(n[B.handR].getLocalPosition()) * hz,
          );
          if (abs(age - 0.3) <= dt * 0.5 + 0.000001) reach = contact;
          if (contact > far) {
            far = contact;
            at = age;
          }
        }
        assert(far > 0 && reach > 0);
        furthest = max(furthest, far);
        nearest = min(nearest, reach);
        highest = max(highest, height);
        lowest = min(lowest, height);
        gap = max(gap, far - reach);
        earliest = min(at, earliest);
        latest = max(latest, at);
        peak += far;
        contacts++;
      }
      for (let j = 0; j < 19; j++) c.tumble(0.017 + j * 0.018, 0.112, j / 18, dt);
    }
  }
  runs.push({
    key,
    contacts,
    peak: round3(peak / contacts),
    nearest: round3(nearest),
    furthest: round3(furthest),
    lowest: round3(lowest),
    highest: round3(highest),
    gap: round3(gap),
    earliest: round3(earliest),
    latest: round3(latest),
    maxSpeed: round3(maxSpeed),
  });
  c.dispose();
}
console.table(runs);

for (const r of runs) {
  assert.equal(r.contacts, 40);
  assert(r.nearest > 0.7 && r.furthest < 0.82, 'wrist extension ' + r.key);
  assert(r.lowest > 0.77 && r.highest < 1.09, 'reach height ' + r.key);
  assert(r.gap < 0.019 && r.earliest > 0.236 && r.latest < 0.351, 'contact window ' + r.key);
  assert(r.maxSpeed < 14, 'discontinuous swing ' + r.key);
}
