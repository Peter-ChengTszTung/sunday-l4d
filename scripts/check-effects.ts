// No browser required. Exercise the actual budgets, integrator, atlas and GPU
// stream, including a stalling frame under the largest possible set of hazards.
import assert from 'node:assert/strict';
import { DROOLER, FIRE } from '../shared/constants';
import { makeSoot, SOOT_SIZE } from '../client/src/realism/soot';
import { A, AIR_LIMIT, Suspension } from '../client/src/realism/suspension';
import { IGNITIONS } from '../client/src/realism/ignition';

const started = performance.now();
const atlas = makeSoot();
const bake = (performance.now() - started).toFixed(1);
assert.deepEqual(atlas, makeSoot());
assert.equal(atlas.length, 4 * SOOT_SIZE ** 2);
let occupied = 0;
for (let i = 0; i < atlas.length; i += 4) if (atlas[i] > 200) occupied++;
assert(occupied > 2500 && occupied < 9000);

const at = { x: 10, y: 9.6, z: 17 };
const out = new Float32Array(AIR_LIMIT * 20);
function compare(hz: number) {
  const sim = new Suspension();
  const piece = sim.puff(A.SMOKE, 4, 4, 4, 1, 0xffffff, 1, 1).motion(4.6, -1.32, 0.41, 1.84, 2.14);
  for (let i = 0; i < hz / 2; i++) sim.frame(1 / hz, at, out);
  return [piece.x, piece.y, piece.z, piece.vx, piece.vy, piece.vz];
}
const ref = compare(120);
for (const hz of [10, 24, 30, 60, 144]) {
  const other = compare(hz);
  assert(other.every((v, i) => Math.abs(v - ref[i]) < 0.00001));
}

const sim = new Suspension();
sim.groundAt = () => 8.4;
let peak = 0;
for (let n = 0; n < 128; n++) {
  const dt = n % 21 === 0 ? 0.1 : 1 / 60;
  if (n % 3 === 0) {
    for (let i = 0; i < 3; i++) sim.ignite({ ...at, x: at.x + i }, 1);
  }
  for (let i = 0; i < FIRE.max; i++)
    sim.burn({ ...at, x: at.x - i }, i, 3.1 + n * dt, 1, FIRE.r, dt);
  for (let i = 0; i < DROOLER.maxPuddles; i++)
    sim.spill({ ...at, z: at.z - i }, i, 3.1 + n * dt, 1, 1.8, dt);
  const count = sim.frame(dt, at, out);
  peak = Math.max(count, peak);
  assert(count <= AIR_LIMIT);
  assert(sim.light.count <= IGNITIONS);
  assert(sim.light.heat.every(Number.isFinite));
  assert(sim.light.emission.every(Number.isFinite));
  let fire = 0,
    acid = 0;
  assert(out.subarray(0, count * 20).every(Number.isFinite));
  for (let i = 0; i < count * 20; i += 20) {
    const kind = out[i + 3];
    if (kind === A.ACID) acid++;
    if (kind === A.CINDERS) fire++;
    if (kind === A.SPARK) assert(out[i + 13] >= 8.4);
    assert(out[i + 19] >= 0 && out[i + 19] <= 1);
  }
  assert.equal(fire, FIRE.max);
  assert.equal(acid, DROOLER.maxPuddles);
}
assert(sim.stats().recycled > 0);
const stats = sim.stats();
for (let i = 0; i < 400; i++) sim.frame(0.1, at, out);
assert.equal(sim.stats().sprites, 0);
assert.equal(sim.stats().lights, 0);
sim.ignite(at, 1);
sim.reset();
assert.equal(sim.frame(1 / 60, at, out), 0);
assert.equal(sim.stats().lights, 0);
console.log({ bakeMs: bake, peak, limit: AIR_LIMIT, stats });
