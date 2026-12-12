import assert from 'node:assert/strict';
import { getLevel, CHAPTERS } from '../shared/chapters/index';
import { RIDE, RIDE_ST, ridePose } from '../shared/quests';
import { WheelClock } from '../client/src/realism/wheel-clock';
import { consoleId, showObjectives } from '../client/src/quest-target';

// All chapters, including the pier and the training bay, must expose the
// switch matching the server's current step before the E key is pressed.
let found = 0;
for (const index of [...CHAPTERS.map((_, i) => i), 99]) {
  const def = getLevel(index).def;
  for (const s of def.steps) {
    if (s.kind !== 'ride') continue;
    const r = s.ride!;
    assert(r);
    const id = consoleId(s);
    const pickup = { def: def.pickups[id], shown: false };
    assert.equal(pickup.def.kind, 'obj');
    showObjectives(s, pickup);
    assert.equal(pickup.shown, true);
    showObjectives(undefined, pickup);
    assert.equal(pickup.shown, false);
    found++;
    for (const hz of [24, 30, 60, 90, 144]) {
      const clock = new WheelClock(r),
        boarded = new WheelClock(r);
      let drift = 0,
        maxVelError = 0,
        offset = 0;
      const dt = 1 / hz,
        cm = (x: number) => Math.round(x * 100) / 100;
      for (let i = 1; i < hz * RIDE.duration; i++) {
        const time = i * dt,
          latest = Math.floor(time * 15) / 15 / RIDE.duration;
        const q = [RIDE_ST.RUNNING, cm(latest)];
        const prev = clock.phase;
        const p = clock.sync(dt, true, false, true, q);
        const vel = (p - prev) * hz * RIDE.duration;
        maxVelError = Math.max(maxVelError, Math.abs(vel - 1));
        drift = Math.max(drift, Math.abs(p - time / RIDE.duration) * Math.PI * 2 * r.r);
        const { x, y, z } = ridePose(r, latest);
        const ref = { x: cm(x), y: cm(y), z: cm(z) };
        const seat = ridePose(r, boarded.sync(dt, true, false, true, q, ref));
        offset = Math.max(offset, Math.hypot(seat.x - ref.x, seat.y - ref.y, seat.z - ref.z));
      }
      console.log(
        def.id,
        hz,
        'Hz, spectator drift cm',
        cm(100 * drift),
        'max speed error %',
        cm(100 * maxVelError),
        'passenger drift cm',
        cm(100 * offset),
      );
      assert(drift < 0.07 && maxVelError < 0.081);
      assert(offset < 0.01);
      assert.equal(clock.sync(dt, true, false, false, [RIDE_ST.DONE, 1]), 1);
      assert(!clock.moving);
      assert.equal(clock.sync(dt, false, true, false, [RIDE_ST.RUNNING, 0.2]), 1);
      assert.equal(clock.sync(dt, false, false, true, [1, 0, 0, 1, 0, 0]), 0);
      assert.equal(clock.sync(dt, true, false, true, [RIDE_ST.RUNNING, 0.71]), 0.71);
      for (let i = 0; i < 5 * hz; i++) clock.sync(dt, true, false, true, [RIDE_ST.RUNNING, 0.71]);
      assert(clock.phase <= 0.71651);
      assert.equal(clock.sync(dt, true, false, false, [RIDE_ST.IDLE, 0]), 0);
      assert(!clock.moving);
    }
  }
}
assert(found > 0);
