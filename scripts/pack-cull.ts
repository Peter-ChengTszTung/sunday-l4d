// The bake still generates the same tile/class table. Compress the
// resulting bytes with order-1 rANS just before writing the TS module.
import assert from 'node:assert/strict';
import {
  BITS,
  FLOOR,
  GROUPS,
  HEAD,
  SLOT,
  group,
  unpackVisibility,
} from '../client/src/realism/visibility-pack';

export function packVisibility(input: Uint8Array) {
  if (!input.length) return '';
  const freq = new Uint32Array(256 * GROUPS);
  let last = 0,
    hash = 2166136261;
  for (const v of input) {
    freq[last * 256 + v]++;
    hash = Math.imul(hash ^ v, 16777619);
    last = group(v);
  }
  const first = new Uint16Array(freq.length);
  const header: number[] = [];
  // Divide the range proportionally while reserving at least one
  // slot for every symbol still to be assigned.
  for (let c = 0; c < GROUPS; c++) {
    const begin = c * 256;
    let total = 0,
      live = 0;
    for (const n of freq.subarray(begin, begin + 256))
      if (n) {
        total += n;
        live++;
      }
    if (!total) {
      total = live = 1;
      freq[begin] = 1;
    }
    let sum = 0,
      cursor = 0;
    for (let id = begin; id < begin + 256; id++) {
      first[id] = cursor;
      let count = 0;
      if (freq[id]) {
        sum += freq[id];
        live--;
        const stop = Math.round((sum * (SLOT - live)) / total);
        count = Math.min(SLOT - live - cursor, Math.max(1, stop - cursor));
      }
      freq[id] = count;
      if (count >= 128) header.push(128 | (count & 127), count >> 7);
      else header.push(count);
      cursor += count;
    }
    assert.equal(cursor, SLOT);
  }
  // Work backwards so the decoder needs only the preceding output byte.
  let state = FLOOR;
  const tail: number[] = [];
  for (let i = input.length - 1; i >= 0; i--) {
    const id = (i ? group(input[i - 1]) : 0) * 256 + input[i],
      n = freq[id];
    const threshold = (FLOOR >>> BITS) * 256 * n;
    while (state >= threshold) {
      tail.push(state & 255);
      state >>>= 8;
    }
    state = Math.floor(state / n) * SLOT + (state % n) + first[id];
  }
  const out = Buffer.alloc(HEAD + header.length + tail.length);
  out.writeUInt32LE(input.length);
  out.writeUInt32LE(hash >>> 0, 4);
  out.writeUInt32LE(state, 8);
  out.set(header, HEAD);
  out.set(tail.reverse(), HEAD + header.length);
  const text = out.toString('base64');
  assert.deepEqual(
    unpackVisibility(text),
    new Uint8Array(input),
    'Baked visibility changed in transit',
  );
  return text;
}
