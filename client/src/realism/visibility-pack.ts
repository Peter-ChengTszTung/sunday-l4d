// Small byte-oriented rANS decoder for the chapter's sparse visibility
// deltas. Reverse encoding lives in scripts/pack-cull.ts. Groups describe
// the *previous* byte: zero runs, short steps and varint continuations
// have distinct distributions. This is outside the per-frame path.
export const GROUPS = 7,
  BITS = 12,
  SLOT = 1 << BITS,
  FLOOR = 1 << 23,
  HEAD = 12;
export const group = (x: number) => (x < 3 ? x : x < 8 ? 3 : x < 32 ? 4 : x < 128 ? 5 : 6);

export function unpackVisibility(text: string) {
  const bytes = atob(text),
    end = bytes.length;
  let at = 0;
  const word = () => {
    const v =
      bytes.charCodeAt(at) |
      (bytes.charCodeAt(at + 1) << 8) |
      (bytes.charCodeAt(at + 2) << 16) |
      (bytes.charCodeAt(at + 3) << 24);
    at += 4;
    return v >>> 0;
  };
  const size = word(),
    check = word();
  let state = word();
  if (!size || size > 64 * 1024 * 1024 || state < FLOOR) throw Error('Invalid visibility header');
  // One lookup for the next symbol, the start of its interval and
  // the interval width minus one. Each field fits 8 / 12 / 12 bits.
  const table = new Uint32Array(GROUPS * SLOT);
  const next = new Uint16Array(256);
  for (let v = 0; v < 256; v++) next[v] = group(v) * SLOT;
  for (let c = 0; c < GROUPS; c++) {
    let sum = 0;
    for (let i = 0; i < 256; i++) {
      const low = bytes.charCodeAt(at++);
      const count = low < 128 ? low : (low & 127) + bytes.charCodeAt(at++) * 128;
      const k = c * SLOT + sum;
      table.fill(i | (sum << 8) | ((count - 1) << 20), k, k + count);
      sum += count;
    }
    if (sum !== SLOT) throw Error('Invalid visibility distribution');
  }
  // The low 12 bits select a symbol. Its interval is then replaced
  // by the residual within the interval, refilling one byte at a time.
  const data = new Uint8Array(size);
  let kind = 0,
    hash = 2166136261;
  for (let i = 0; i < size; i++) {
    const slot = state & (SLOT - 1),
      entry = table[kind + slot],
      value = entry & 255;
    data[i] = value;
    hash = Math.imul(hash ^ value, 16777619);
    state = (state >>> BITS) * ((entry >>> 20) + 1) + slot - ((entry >>> 8) & (SLOT - 1));
    while (state < FLOOR) {
      if (at >= end) throw Error('Truncated visibility data');
      state = state * 256 + bytes.charCodeAt(at++);
    }
    kind = next[value];
  }
  if (state !== FLOOR || at !== end || hash >>> 0 !== check)
    throw Error('Incorrect visibility data');
  return data;
}
