// No browser required. Exercise the actual budgets, integrator, atlas and GPU
// stream, including a stalling frame under the largest possible set of hazards.
import assert from 'node:assert/strict';
import { DROOLER, FIRE } from '../shared/constants';
import { generateResidue, WIDTH, HEIGHT } from '../client/src/realism/meniscus';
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

const coating = generateResidue();
assert.deepEqual(coating, generateResidue());
const coverage = coating.normal.filter((v, k) => k % 4 === 3 && v > 128).length / (WIDTH * HEIGHT);
assert(coverage > 0.38 && coverage < 0.77);
for (let j = 0; j < WIDTH * HEIGHT; j++) {
  const centre =
    Math.hypot((j % WIDTH) / WIDTH - 0.5, Math.floor(j / WIDTH) / HEIGHT - 0.5) < 0.038;
  if (centre) assert.equal(coating.rgba[j * 4 + 3], 0);
  if (!coating.normal[j * 4 + 3]) assert(coating.rgba[j * 4 + 3] < 2);
}
console.log('Residue coverage', coverage);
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

// Real interleaved/planar PlayCanvas streams via the project's null renderer.
// Include an instanced curved model and two floors in the unlisted chapter.
await import('./headless');
const { testRoomLevel } = await import('../shared/testroom');
const { buildWorld } = await import('../client/src/world');
const { STOREY } = await import('../shared/constants');
const { M } = await import('../client/src/realism/forge');
const level = testRoomLevel(),
  world = buildWorld(level);
try {
  const north = { x: 0, y: 0, z: -1 },
    down = { x: 0, y: -1, z: 0 };
  const shot = (x: number, y: number, z: number, d: typeof north) => world.contact({ x, y, z }, d);
  const wall = shot(29, 1.13, 12, north);
  assert(wall && wall.material === 'stone' && wall.nz > 0.999 && Math.abs(wall.z - 12) < 0.01);
  const floor = shot(29, 0, 32.93, down);
  assert(floor && floor.ny > 0.99 && Math.abs(floor.y) < 0.01);
  const deck = shot(169.63, STOREY, 17.42, down);
  assert(
    deck && deck.material === 'timber' && deck.ny > 0.99 && Math.abs(deck.y - STOREY) < 0.01,
    JSON.stringify(deck),
  );
  const tyre = shot(29, 0, 35.257, { ...north, y: -0.7 });
  assert(tyre && tyre.finish === M.rubber && tyre.nz > 0.85);
  const door = shot(31, 1.2, 24, north);
  assert(!door, 'Do not create a floating mark in air');
  console.log('Checked a wall, concrete, elevated wood, a rubber tyre and empty air.');
} finally {
  world.dispose();
}
