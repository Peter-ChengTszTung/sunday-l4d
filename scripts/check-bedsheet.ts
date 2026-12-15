// Repeated throws, walking and crouched figures. Check the actual two
// streams and immutable index pattern sent to the WebGL surface.
import assert from 'node:assert/strict';
import { Bedsheet } from '../client/src/realism/bedsheet';

const { sin, cos, max, min, sqrt, abs } = Math;
const sheet = new Bedsheet(),
  p = sheet.position,
  n = sheet.normal;
const offset = p.length / 2;
const calls = Object.values(sheet.pattern);
let worst = 0,
  jump = 0,
  lowest = 1,
  peak = 0,
  areaMin = 1,
  frames = 0;
const prior = new Float32Array(offset);
function measure(continuous: boolean) {
  frames++;
  for (let i = 0; i < offset; i += 3) {
    const size = sqrt(n[i] ** 2 + n[i + 1] ** 2 + n[i + 2] ** 2);
    worst = max(worst, abs(1 - size));
    for (let k = i; k < i + 3; k++) {
      if (!Number.isFinite(p[k] + n[k]) || p[k] !== p[k + offset] || n[k] !== -n[k + offset])
        throw Error('detached lining ' + k);
      if (continuous) jump = max(jump, abs(p[k] - prior[k]));
      prior[k] = p[k];
    }
    lowest = min(lowest, p[i + 1]);
    peak = max(peak, p[i + 1]);
  }
  const idx = sheet.pattern.ind;
  for (let i = 0; i < idx.length / 2; i += 3) {
    const a = idx[i] * 3,
      b = idx[i + 1] * 3,
      c = idx[i + 2] * 3;
    const x = p[b] - p[a],
      y = p[b + 1] - p[a + 1],
      z = p[b + 2] - p[a + 2];
    const dx = p[c] - p[a],
      dy = p[c + 1] - p[a + 1],
      dz = p[c + 2] - p[a + 2];
    const area =
      sqrt((x * dy - y * dx) ** 2 + (x * dz - z * dx) ** 2 + (z * dy - y * dz) ** 2) * 0.5;
    areaMin = min(areaMin, area);
  }
}
for (let j = 0; j <= 60; j++) {
  sheet.fly(j / 60, j / 60);
  measure(j > 0);
}
lowest = 1;
for (const hz of [30, 60, 144]) {
  sheet.reset();
  for (let j = 0; j < 2 * hz; j++) {
    const t = j / hz,
      step = sin(t * 10),
      b = 0.18 - 0.18 * cos(t * 3.1),
      lift = 1.214 - b;
    const top = { x: 0.041 * step, y: lift, z: -0.108 };
    const hands = [-1, 1].map((s) => ({
      x: s * 0.12,
      y: lift - 0.13 + 0.037 * step * s,
      z: -0.396 + 0.11 * s * step,
    }));
    const tip = { x: 0.093, y: lift - 0.012, z: -0.775 - 0.065 * cos(t * 5) };
    sheet.drape(t, 1 / hz, top, hands[0], hands[1], 1.8 * step, 4 * cos(t * 2.17), tip);
    assert(p[1] >= lift + 0.161 && p[1] < lift + 0.51);
    measure(j > 0);
  }
}
assert.strictEqual(sheet.pattern.col, calls[0]);
assert.strictEqual(sheet.pattern.ind, calls[1]);
console.log({ frames, vertices: p.length / 3, areaMin, worst, jump, lowest, peak });
assert(areaMin > 1e-11 && worst < 0.00001);
assert(peak < 1.821 && lowest > 0.012 && jump < 0.31);
