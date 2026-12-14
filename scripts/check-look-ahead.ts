// Drive idle time explicitly, outside any application or WebGL context.
// The active camera must never pay for a queued neighbour in move().
import assert from 'node:assert/strict';
import { LookAhead, type PendingMesh } from '../client/src/realism/look-ahead';

let serial = 0;
const idle = new Map<number, IdleRequestCallback>();
const tab = { hidden: false };
Object.assign(globalThis, {
  document: tab,
  requestIdleCallback(work: IdleRequestCallback) {
    assert.equal(idle.size, 0, 'duplicate idle callback');
    idle.set(++serial, work);
    return serial;
  },
  cancelIdleCallback(id: number) {
    assert(idle.delete(id), 'cancelled an expired callback');
  },
});
function cycle(ms = 8) {
  assert.equal(idle.size, 1);
  const [k, work] = [...idle][0];
  idle.delete(k);
  work({ didTimeout: false, timeRemaining: () => ms });
}

const built: string[] = [];
const job = (name: string, bytes = 100): PendingMesh => ({
  built: false,
  build() {
    assert(!this.built);
    this.built = true;
    built.push(name);
    return { bytes, ms: 1.25 };
  },
});
const site = (x: number, near: PendingMesh, far?: PendingMesh, range?: number) => ({
  group: { list: [{ x, y: 0, z: 0 }], model: { detail: 4, radius: 1, range } },
  lod: far ? [near, far] : [near],
});
const a = job('nearest', 4 * 1024 * 1024);
const b = job('second');
const c = job('already demanded');
const d = job('out of range');
const ahead = new LookAhead([site(30, d), site(3, b), site(4, c), site(1, a)], null);
ahead.move(0, 0, 0);
ahead.move(0.1, 0.2, 0);
cycle(1);
assert.deepEqual(built, []);
cycle();
assert.deepEqual(built, ['nearest']);
assert.equal(idle.size, 0, 'over memory budget');
c.build();
ahead.take(c);
assert.equal(ahead.stats.needed, 0);
ahead.take(a);
assert.equal(ahead.stats.needed, 1);
cycle();
assert.deepEqual(built, ['nearest', 'already demanded', 'second']);
cycle();
assert.equal(idle.size, 0, 'drained');
assert.equal(ahead.stats.bytes, 100);
assert.equal(ahead.stats.ms, 2.5);
assert.equal(ahead.stats.peak, 1.25);
ahead.move(30, 0, 0);
tab.hidden = true;
cycle();
assert.equal(idle.size, 0);
tab.hidden = false;
ahead.move(30, 0, 0);
assert.equal(idle.size, 1);
ahead.dispose();
assert.equal(ahead.stats.bytes, 0);
assert.equal(idle.size, 0, 'world disposal');
assert(!d.built);
const room = job('hidden room'),
  park = job('open park'),
  copse = job('inside near boundary');
const zone = (x: number, region: number, near: PendingMesh) => ({
  group: { list: [{ x, y: 0, z: 0, region }], model: { detail: 14, radius: 1 } },
  lod: [near, copse],
});
const stream = new LookAhead([zone(13, 0, room), zone(6, 1, park)], null);
stream.move(0, 0, 0, Uint8Array.of(0, 1));
cycle();
assert(park.built && !room.built && !copse.built);
assert.equal(idle.size, 0);
stream.move(4, 0, 0, Uint8Array.of(1, 1));
cycle();
assert(room.built && !copse.built);
stream.dispose();
for (const quality of ['0', 'low']) {
  const leaf = job('leaf');
  const crown = job('crown');
  const trees = new LookAhead([site(1, leaf, crown, 20)], quality);
  trees.move(0, 0, 0);
  cycle();
  assert(!leaf.built);
  assert.equal(crown.built, quality === 'low');
  trees.dispose();
}
console.log('Idle priority, time, residency, suspension, quality and chapter disposal passed');
