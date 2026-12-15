import assert from 'node:assert/strict';
import { packVisibility } from './pack-cull';
import { unpackVisibility } from '../client/src/visibility-pack';
import { PVS } from '../client/src/pvs';
import { PVS as classic } from '../client/src/classic/pvs';

export async function checkPacking() {
  let rand = 835;
  for (const data of [
    Uint8Array.of(0),
    new Uint8Array(100000).fill(235),
    Uint8Array.from({ length: 2048 }, (_, i) => i % 256),
    Uint8Array.from(
      { length: 125017 },
      () => (rand = (Math.imul(rand, 1664525) + 1013904223) >>> 0) >>> 24,
    ),
  ]) {
    const text = packVisibility(data);
    assert.deepEqual(unpackVisibility(text), data);
    assert.throws(() => unpackVisibility(text.slice(0, -8)));
    const bad = Buffer.from(text, 'base64');
    bad[4] ^= 128;
    assert.throws(() => unpackVisibility(bad.toString('base64')));
  }
  let before = 0,
    after = 0;
  for (const tables of [PVS, classic])
    for (const [name, load] of Object.entries(tables)) {
      const text = (await load!()).default;
      if (!text) continue;
      const original = unpackVisibility(text);
      assert.equal(packVisibility(original), text, 'Non-canonical packed table ' + name);
      before += 4 * Math.ceil(original.length / 3);
      after += text.length;
    }
  assert(after < before);
  console.log(
    'Verified round trips, bad checksums and truncated tables.',
    before,
    '→',
    after,
    'base64 bytes.',
  );
}
