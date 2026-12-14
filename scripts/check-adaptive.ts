// The frame controller is deterministic. It runs without a game, window,
// PlayCanvas device, simulation clock or room.
import assert from 'node:assert/strict';
import { WorldScale } from '../client/src/realism/world-scale';

const hz = 1000 / 60;
const s = new WorldScale();
function frames(ms: number, n: number) {
  let changes = 0;
  for (let i = 0; i < n; i++) {
    const before = s.ratio;
    const changed = s.advance(ms);
    assert.equal(changed, before !== s.ratio);
    if (changed) changes++;
    assert(s.ratio >= 2 / 3 && s.ratio <= 1);
  }
  return changes;
}
assert.equal(s.ratio, 1);
assert.equal(frames(1000 / 120, 160), 0);
for (let i = 0; i < 360; i++) {
  frames(i % 2 ? hz + 1.2 : hz - 1.2, 1);
  if (i % 160 === 0) frames(65, 1);
}
assert.equal(s.ratio, 1, 'jitter and isolated long frames');
assert.equal(frames(1800, 2), 0, 'hidden tab');
assert.equal(frames(Number.NaN, 1), 0);
assert.equal(frames(0, 1), 0);
assert.equal(frames(-2, 1), 0);
frames(26, 110);
assert(s.ratio < 0.9, 'sustained miss');
frames(31, 200);
assert.equal(s.ratio, 2 / 3);
assert.deepEqual(s.size(1440, 810), [960, 540]);
assert.deepEqual(s.size(800, 450), [800, 450]);
assert.deepEqual(s.size(1, 1), [1, 1]);
assert.equal(frames(hz, 100), 0, 'no immediate rebound');
frames(hz, 2400);
assert.equal(s.ratio, 1, 'stable return to fixed resolution');
s.reset();
let changed = 0;
for (let frame = 0; frame < 1800; frame++) {
  // A 60 Hz display hides extra GPU capacity. Probes that fail must back off.
  const interval = Math.max(hz, 5 + 19 * s.ratio * s.ratio);
  if (s.advance(interval)) changed++;
}
assert(changed <= 10, 'quality oscillation: ' + changed);
assert(s.ratio < 0.9 && s.ratio >= 0.72, 'quality settled too far from budget ' + s.ratio);
const [w, h] = s.size(1500, 941);
assert(Math.abs((w * h) / (1500 * 941) - s.ratio ** 2) < 0.002);
s.reset();
assert.equal(s.ratio, 1);
assert.deepEqual(s.size(1500, 941), [1500, 941]);
assert.equal(s.changes, 0);
console.log('60 Hz world scaling, full-res recovery, isolated hitches and probe hysteresis passed');
