// Check shader inputs independently of timing and the browser. Browser
// comparisons also toggle an actual High program with the original constants.
import assert from 'node:assert/strict';
import { reflections, reflectionPlan } from '../client/src/reflections';

const presets = {
  off: [0, 0],
  low: [8, 2],
  medium: [16, 3],
  high: [23, 5],
  ultra: [32, 8],
} as const;
for (const [preset, [steps, refine]] of Object.entries(presets)) {
  const choice = reflections(preset, 7, 7);
  assert.deepEqual(choice, { preset, steps, refine });
  assert.deepEqual([...reflectionPlan(choice)].slice(0, 2), [steps, refine]);
}
assert.deepEqual([...reflectionPlan(reflections('off'))], [0, 0, 0, 0]);
assert.deepEqual(reflectionPlan(reflections('high')), new Float32Array([23, 5, 1, 1.145]));
for (const bad of [undefined, false, null, 13, 'constructor', '__proto__', 'full'])
  assert.deepEqual(reflections(bad), reflections('high'));
assert.deepEqual(reflections('custom', -1, 100), { preset: 'custom', steps: 4, refine: 8 });
assert.deepEqual(reflections('custom', 99, -1), { preset: 'custom', steps: 32, refine: 1 });
assert.deepEqual(reflections('custom', NaN, Infinity), { preset: 'custom', steps: 23, refine: 5 });
for (let i = 4; i <= 32; i++) {
  for (let j = 1; j <= 8; j++) {
    const plan = reflectionPlan(reflections('custom', i, j));
    assert.equal(plan[0], i);
    assert.equal(plan[1], j);
    for (const z of [-0.1, -1, -5, -20, -45]) {
      for (const jitter of [0, 0.25, 0.9, 1]) {
        const step = 0.095 - 0.035 * z;
        let end = step * 0.32,
          spacing = step * plan[2];
        for (let k = 0; k < i; k++) {
          end += spacing * (0.924 + 0.098 * jitter);
          spacing *= plan[3];
        }
        const goal = step * (0.32 + ((0.924 + 0.098 * jitter) * (1.145 ** 23 - 1)) / 0.145);
        assert(Math.abs(end / goal - 1) < 0.000002, String(i) + ' changes the march extent');
      }
    }
  }
}
console.log('5 SSR presets and all 232 custom pairs, 4,640 ray distance checks');
