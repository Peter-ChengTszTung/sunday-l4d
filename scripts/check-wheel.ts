import assert from 'node:assert/strict';
import { getLevel, CHAPTERS } from '../shared/chapters/index';
import { RIDE, RIDE_ST, ridePose } from '../shared/quests';
import { WheelClock } from '../client/src/wheel-clock';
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

import { FairClock } from '../client/src/fair-clock';
import { register, roll } from '../client/src/fair-music';
for (const hz of [24, 30, 60, 90, 144]) {
  const clock = new FairClock(60);
  const heard = new Set<number>();
  let count = 0,
    turn = 0,
    low = 1,
    high = -1;
  for (let j = 0; j < 60 * hz; j++) {
    const dt = 1 / hz;
    clock.advance(dt, true, false, 60 - Math.floor(j * dt));
    const beat = clock.beat;
    if (beat >= 0) {
      assert(!heard.has(beat));
      heard.add(beat);
      roll(beat, (step, volume, at) => {
        const { name, speed } = register(step);
        assert(speed > 0.321 && speed < 2.68 && volume <= 0.12 && at <= 0.05);
        assert(
          Math.abs((name === 'piccolo' ? 440 : 220) * speed - 220 * 2 ** (step / 12)) < 0.0001,
        );
        count++;
      });
    }
    assert(clock.angle >= turn);
    turn = clock.angle;
    low = Math.min(low, clock.lift);
    high = Math.max(high, clock.lift);
  }
  console.log(hz, 'Hz', heard.size, 'slots', count, 'notes', turn.toFixed(2), 'degrees');
  assert.equal(heard.size, 240);
  assert(low < -0.173 && high > 0.173);
  clock.advance(0.1, false, true, -1);
  assert(clock.angle > turn && clock.beat === -1);
  clock.advance(0.1, false, false, -1);
  assert.equal(clock.angle, 0);
  clock.advance(0.1, true, false, 27);
  assert.equal(clock.beat, 132);
}

await import('./wheel-rigs');
await import('./cue-rigs');
