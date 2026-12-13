// Distances, footfall cadence, shoulder response and comfort settings.
// Exercise uneven pacing as well as the fixed-refresh reference traces.
import assert from 'node:assert/strict';
import { Carriage } from '../client/src/realism/carriage';
import { getLevel } from '../shared/chapters/index';
import { TESTROOM_CH } from '../shared/testroom';
import { Clearance, crowding } from '../client/src/realism/clearance';
import { PLAYER } from '../shared/constants';

const inputs = [30, 60, 72, 90, 144, 243];
function trial(fps: number, motion: number, aim = 0) {
  const c = new Carriage();
  const p = c.pace;
  let high = 0,
    low = 0,
    armLo = 0,
    roll = 0,
    pan = 0;
  const trace: number[] = [];
  const dt = 1 / fps;
  let steps = 0;
  for (let i = 0; i < fps * 9; i++) {
    const s = Math.floor(i / fps);
    const move = s < 3 ? PLAYER.speed : s === 4 ? 1.76 : 0;
    const dg = move * dt;
    if (p.advance(dt, s === 2 ? dg : 0, s === 2 ? 0 : -dg, 0, s === 4, true)) {
      c.plant();
      steps++;
    }
    if (i === 3 * fps) c.takeoff();
    if (i === 4 * fps) c.land(6.32);
    if (i === 5 * fps) c.hurt(0.681, 20);
    c.step(
      dt,
      s === 4 ? 1 : 0,
      aim,
      s === 3 ? 6.1 : 0,
      s === 5 ? 0.72 : 0,
      s === 5 ? 1 : 0,
      motion,
    );
    for (const x of [
      c.pan,
      c.pitch,
      c.roll,
      c.x,
      c.y,
      c.armX,
      c.armY,
      c.armZ,
      c.armRoll,
      c.armYaw,
      c.armPitch,
    ]) {
      assert(Number.isFinite(x));
      if (!motion) assert(x === 0);
    }
    if (aim) assert(c.x === 0 && c.y === 0);
    if (s < 3) assert(c.pitch === 0 && c.pan === 0, 'travel gave aim drift');
    roll = Math.max(roll, Math.abs(c.roll));
    pan = Math.max(pan, Math.abs(c.pitch), Math.abs(c.pan));
    high = Math.max(high, c.y);
    low = Math.min(low, c.y);
    armLo = Math.min(armLo, c.armY);
    if ((i + 1) % (fps / 3) === 0) trace.push(c.y, c.armY, c.roll);
  }
  assert(p.count === steps);
  assert(Math.abs(c.roll) < 0.0001);
  assert(Math.abs(c.y) < 0.002);
  assert(roll < 0.051 && pan < 0.024 && high < 0.031 && low > -0.061);
  c.reset();
  assert(c.pace.count === 0 && c.roll === 0 && c.armY === 0);
  assert(!p.advance(dt, 0, 0, 0, false, true));
  assert(!p.advance(dt, 0, 0, 0, false, true, 7));
  assert(!p.advance(dt, 50, 30, 0, false, true));
  assert(!p.advance(dt, 0, 5 * dt, 0, false, false));
  assert(p.phase === 0.568);
  return { fps, steps, low, high, armLo, roll, pan, trace };
}
const baseline = trial(60, 1);
let maxDelta = 0;
for (const fps of inputs) {
  const { steps, low, high, armLo, roll, trace } = trial(fps, 1);
  const reduced = trial(fps, 0.5);
  trial(fps, 0);
  trial(fps, 1, 1);
  assert.equal(reduced.roll, roll * 0.5);
  assert.equal(reduced.low, low * 0.5);
  assert.equal(steps, baseline.steps);
  for (let i = 0; i < trace.length; i++)
    maxDelta = Math.max(maxDelta, Math.abs(trace[i] - baseline.trace[i]));
  console.log(
    fps,
    'Hz',
    steps,
    'steps. Eye (mm), shoulder dip (mm) and roll (deg)',
    ...[low, high, armLo, roll].map((v, i) => (v * (i < 3 ? 1000 : 180 / Math.PI)).toFixed(2)),
  );
}
console.log('Worst matched sample difference (metres or radians)', maxDelta);
assert(maxDelta < 0.009);

// A solid at the end of a clear lane and actors approaching from
// different floors. All inputs stay in world units and are read only.
const L = getLevel(TESTROOM_CH);
const target = { x: 29.28, y: 0, z: 28.03, type: 0 };
const crowd = new Map([[0, target]]);
const measure = (z: number, yaw = 0, pitch = 0) =>
  crowding(L, 0, crowd, 29, PLAYER.eye, z, yaw, pitch);
assert(measure(29) > 0.962);
assert.equal(measure(29, Math.PI), 0);
assert.equal(measure(29, 0, -1.28), 0);
target.y = 4.2;
assert.equal(measure(29), 0);
target.y = 0;
target.x = 30.41;
assert.equal(measure(29), 0);
crowd.clear();
assert.equal(measure(12.43), 1);
assert.equal(measure(12.43, Math.PI), 0);
let last = 1;
for (let i = 0; i <= 40; i++) {
  const c = measure(12.46 + 0.03 * i);
  assert(c <= last);
  last = c;
}
assert.equal(last, 0);
for (const hz of inputs) {
  const c = new Clearance();
  for (const goal of [1, 0]) {
    let w = 0;
    for (let i = 0; i < hz; i++) {
      w = c.settle(1 / hz, goal);
      assert(w >= 0 && w <= 1);
      if (i === Math.ceil(hz * 0.145)) assert(Math.abs(goal - w) < 0.161);
    }
    assert(Math.abs(goal - w) < 0.00001);
  }
  c.reset();
  assert.equal(c.settle(0.2, 0), 0);
}
console.log('Shoulder clearance passed, including release at every refresh rate.');

// Cosmetic eye release follows server recovery, with instant takeover
// for sighting, another fall, or an input that can make a hit claim.
for (const rate of inputs)
  for (const moving of [false, true])
    for (const eye of [PLAYER.eye, PLAYER.crouchEye])
      for (const motion of [0, 0.5, 1]) {
        const c = new Carriage(),
          dt = 1 / rate;
        const frame = (down: boolean, interrupt = false) => {
          c.step(dt, 0, 0, 0, 0, 0, 0);
          c.pace.speed = moving ? 2.3 : 0;
          c.standUp(dt, down, eye, motion, interrupt);
          return c.y;
        };
        assert.equal(frame(true), 0);
        let previous = motion ? 0.42 : eye;
        for (let i = 0; i < rate * 0.58; i++) {
          const y = eye + frame(false);
          assert(y >= previous - 1e-7 && y <= eye);
          if (motion) assert((y - previous) * rate < 7.4);
          previous = y;
        }
        assert.equal(previous, eye);
        for (const reset of [true, false]) {
          frame(true);
          if (motion) assert(frame(false) < -0.25);
          if (reset) c.reset();
          assert.equal(frame(false, !reset), 0);
          assert.equal(frame(false), 0);
        }
      }
console.log('Eye release, lower stance, immediate actions, reset and motion reduction passed.');
