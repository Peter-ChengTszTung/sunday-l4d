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
const { Impacts } = await import('../client/src/realism/impacts');
const response = new Impacts();
function dust() {
  response.pushDust(at, { x: 0, y: 0.085, z: -1 }, 52, false);
  const count = response.air.frame(0.017, at, out);
  assert.equal(count, 13);
  assert.equal(response.stats().injuries, 0);
  assert.equal(response.stats().pushes, 1);
  assert.equal(response.stats().lights, 0);
  return out.slice(0, count * 20);
}
const cloud = dust();
assert(cloud.every(Number.isFinite));
response.clear();
assert.equal(response.stats().pushes, 0);
assert.deepEqual(dust(), cloud);
for (let j = 0; j < 60; j++) response.air.frame(1 / 60, at, out);
assert.equal(response.stats().sprites, 0);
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

// Running on soft terrain must never evict persistent combat marks.
const { Tracks } = await import('../client/src/realism/tracks');
const { getLevel } = await import('../shared/chapters/index');
const { F } = await import('../shared/level');
const beach = getLevel(6);
const trail = new Suspension(),
  tracks = new Tracks(trail);
const eye = { x: 497, y: 1.5, z: 294 };
const sample = () => trail.frame(1 / 60, eye, out);
const plant = (i: number, infected = false) => {
  const x = eye.x + 0.047 * i,
    z = eye.z - 0.271 * i;
  tracks.plant(beach, 5, 0, { x, y: 0, z, speed: 4, foot: i, infected });
};
plant(0);
plant(1);
assert.equal(sample(), 2);
assert.equal(trail.stats().tracks, 2);
assert.equal(out[3], A.TREAD);
// The farther right footprint is blended first.
assert(out[12] > eye.x && out[32] < eye.x);
assert(out[10] === 2 && out[30] === -2);
for (let i = 0; i < 128; i++) trail.decal(A.CHAR, 497, 0.017, 294, 0.031, 0x262626, 0.61, 30);
for (let i = 0; i < 2000; i++) plant(i % 8, true);
assert.equal(sample(), 128 + 64);
assert.equal(trail.stats().marks, 128);
assert.equal(trail.stats().tracks, 64);
for (let i = 0; i < 28; i++) trail.frame(1, eye, out);
assert.equal(trail.stats().marks, 128);
assert.equal(trail.stats().tracks, 0);
trail.reset();
tracks.reset();
assert.equal(sample(), 0);
let f: number = F.ASPHALT;
const street = {
  def: { id: 'ch1', ramp: [0] },
  floorAt: () => f,
  nodeAt: () => 0,
  isLadder: () => false,
  floorBelow: () => 0,
} as unknown as typeof beach;
for (let i = 0; i < 13; i++) {
  tracks.plant(street, 1, 0, { x: eye.x, y: 0, z: eye.z - 0.75 * i, speed: 4, foot: i });
  f = F.INTERIOR;
}
assert.equal(sample(), 7);
assert.equal(trail.stats().tracks, 7);
console.log('Paired steps, moisture transfer, ring isolation, expiry and teardown passed.');

// Separate clear liquid, dry fabric and absorbing mist. Short-lived
// particles share the same buffer as hazards but never their slots.
const fx = new Impacts();
for (const [dry, head] of [
  [true, false],
  [false, true],
  [false, false],
]) {
  fx.clear();
  fx.air.groundAt = () => 8.4;
  fx.wound(at, { x: 0, y: 0, z: -1 }, head ? 1.13 : 0.91, head, dry);
  const entries = fx.air.frame(1 / 60, at, out);
  let spray = 0,
    mist = 0;
  for (let i = 0; i < entries * 20; i += 20) {
    if (out[i + 3] === A.SMOKE && out[i + 10] < 0) mist++;
    if (out[i + 3] === A.SPRAY) {
      assert(out[i] > 0 && out[i] < 0.008);
      assert(out[i + 15] > 0 && out[i + 15] < 0.0051);
      spray++;
    }
  }
  assert.equal(mist, dry ? 0 : 3);
  if (dry) assert.equal(spray, 0);
  else assert(spray >= (head ? 30 : 15) && spray <= 40);
  assert.equal(fx.air.frame(1 / 60, { ...at, z: at.z - 50 }, out), 4);
  for (let i = 0; i < 36; i++) fx.air.frame(1 / 60, at, out);
  assert.equal(fx.stats().sprites, dry ? 0 : 1);
}
console.log('Wet and dry impacts, size, shutter, distance culling and expiry passed.');

// Each client begins with the same printed debris. Moving over one sheet
// cannot reach a different storey or leave a sheet hanging over a void.
const { PaperField, paperSupport, sweepRadius, PAPER_LIMIT, PAPER_RADIUS } =
  await import('../client/src/realism/loose-paper');
const { CHAPTERS } = await import('../shared/chapters/index');
const printed = new Set<number>();
let landings = 0,
  maxDraw = 0;
for (const { index } of CHAPTERS) {
  const L = getLevel(index);
  const a = new PaperField(),
    b = new PaperField();
  a.setLevel(L);
  b.setLevel(L);
  let got = 0;
  for (let n = 39; n < L.N; n += 193) {
    if (L.def.solid[n] || L.isLadder(n) || L.def.ramp[n]) continue;
    const x = L.nodeX(n) * 2 + 1,
      z = L.nodeZ(n) * 2 + 1,
      y = L.lvOf(n) * STOREY;
    const view = { x, y: y + 1.22, z };
    a.update(view, 0);
    b.update(view, 0);
    const nearby = a.sheets.filter((s) => Math.hypot(s.x - x, s.y - y, s.z - z) < PAPER_RADIUS);
    maxDraw = Math.max(maxDraw, nearby.length);
    assert(a.blocks <= 336);
    if (!nearby.length) continue;
    const target = nearby[nearby.length >>> 1];
    assert(b.sheets.some((s) => s.x === target.x && s.z === target.z && s.ink === target.ink));
    for (const s of nearby) printed.add(s.ink);
    a.wake(target.x, target.y + STOREY, target.z, 0.7, 1);
    assert.equal(target.last, -10);
    const { x: ox, z: oz, y: oy } = target;
    const count = a.wake(ox, oy, oz, 2.4, 3.6);
    assert(count > 0);
    assert.equal(a.wake(ox, oy, oz, 2.4, 3.6), 0, 'repeated impulse');
    let peak = 0;
    for (let f = 0; f < 96; f++) {
      a.update(view, f === 2 ? 0.48 : 1 / 30);
      assert(Number.isFinite(target.x + target.z + target.lift + target.angle + target.roll));
      assert(target.lift >= 0 && target.y === oy);
      assert(paperSupport(L, target.x, target.z, target.lv, sweepRadius(target)));
      peak = Math.max(peak, target.lift);
    }
    assert(peak > 0.11 && peak < STOREY - 0.62);
    assert.equal(a.flying, 0);
    assert.equal(target.lift, 0);
    landings += count;
    a.reset();
    b.reset();
    assert.equal(a.blocks, 0);
    assert.equal(a.sheets.length, 0);
    if (++got === 24) break;
  }
  assert.equal(got, 24);
}
assert.equal(printed.size, 16);
assert(maxDraw < PAPER_LIMIT);
console.log('Dockets, papers and leaves on all maps', { landings, maxDraw, PAPER_LIMIT });

// Event-local emission follows an elapsed clock. Independent clients
// may display different instants but consume the same source sequence.
const { Gust, cargoBurst } = await import('../client/src/realism/draught');
const { SNORER } = await import('../shared/bosses');
const { Quat } = await import('playcanvas');
const tunnel = getLevel(4);
const barrier = tunnel.def.doors.find((d) => d.kind === 'boss')!;
const pressure = (rate: number) => {
  const system = new Impacts();
  const view = { x: 752, y: STOREY + 1.3, z: 93 },
    dt = 1 / rate,
    cam = new Quat();
  const closed = ~(1 << barrier.id);
  system.air.groundAt = () => STOREY;
  system.paper.setLevel(tunnel);
  system.paper.update(view, 0);
  const rows = system.paper.sheets.filter((s) => s.lv === 1);
  const protectedRows = rows.filter(
    (s) =>
      s.x < 761 &&
      s.x > 761 - SNORER.gustRange &&
      !tunnel.hasLOS(761, STOREY + 1.013, 93, s.x, STOREY + 0.39, s.z, closed),
  );
  const wind = new Gust(13, 761, STOREY, 93, Math.PI / 2, SNORER.exhale);
  let flying = 0,
    mist = 0;
  for (let j = 1; j <= Math.ceil(rate * SNORER.exhale); j++) {
    assert.equal(wind.advance(system, dt, closed), j < Math.ceil(rate * SNORER.exhale));
    system.paper.update(view, dt);
    const count = system.air.frame(dt, view, out);
    for (let n = 0; n < count * 20; n++) assert(Number.isFinite(out[n]));
    flying = Math.max(flying, system.paper.flying);
    mist = Math.max(mist, count);
  }
  const sent = system.air.stats().created;
  assert(flying > 0 && mist > 0);
  assert(protectedRows.length > 0 && protectedRows.every((s) => s.last === -10));
  assert(system.paper.sheets.every((s) => s.lv === 1 || s.last === -10));
  cargoBurst(system, barrier);
  assert.equal(system.air.stats().created, sent + 81);
  system.down.update(dt, cam);
  assert.equal(system.down.count, 36);
  for (let j = 0; j < rate * 5; j++) {
    system.air.frame(dt, view, out);
    system.down.update(dt, cam);
    system.paper.update(view, dt);
  }
  assert.equal(system.down.count, 0);
  assert.equal(system.paper.flying, 0);
  assert.equal(system.air.stats().sprites, 0);
  assert.equal(system.air.stats().recycled, 0);
  for (const s of rows) assert(paperSupport(tunnel, s.x, s.z, s.lv, sweepRadius(s)));
  system.clear();
  return { rate, flying, mist, sheltered: protectedRows.length, sent };
};
const gustChecks = [30, 60, 90, 144].map(pressure);
assert.equal(new Set(gustChecks.map((x) => x.sent)).size, 1);
console.log('Maple Tunnel gust and falling cargo', gustChecks);
