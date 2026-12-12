// Tileable field samples in physical units. At 400 texels/m, a fallen leaf
// contains 30–50 samples along the midrib. Keep seed heads and pebbles at
// their authored sizes even when the underlying soil patches span metres.
import { seedStream } from './grain';
export const LOAM_SIZE = 1024;
const { sin, cos, sqrt, floor, max, min, abs, round } = Math;
export function makeLoam() {
  const n = LOAM_SIZE,
    mask = n - 1,
    len = n * n,
    R = seedStream(412319);
  const straw = new Float32Array(len),
    stones = new Float32Array(len),
    d = new Uint8Array(4 * len);
  const at = (x: number, y: number) => (x & mask) + (y & mask) * n;
  for (let i = 0; i < len; i++) {
    straw[i] = 0.19 + 0.17 * R();
    stones[i] = 0.171 + 0.12 * R();
  }
  // Packed soil fragments, raised grains and small occlusion lips.
  for (let i = 0; i < 19440; i++) {
    const x = R() * n,
      y = R() * n,
      w = 1.2 + R() ** 5 * 7,
      h = w * (0.43 + 0.54 * R()),
      k = R() * 6.28;
    const c = cos(k),
      s = sin(k),
      top = 0.37 + 0.56 * R();
    const sx = floor(x - w) - 1,
      sy = floor(y - w) - 1;
    for (let z = sy; z <= y + w + 1; z++)
      for (let b = sx; b <= x + w + 1; b++) {
        const u = ((b - x) * c + (z - y) * s) / w,
          v = ((b - x) * s - (z - y) * c) / h;
        const f = 1 - u * u - v * v + 0.22 * u * u * v;
        const p = at(b, z);
        if (f > 0) stones[p] = max(stones[p], top * (0.52 + 0.43 * sqrt(f) + 0.091 * R()));
        else if (f > -0.47) stones[p] *= 0.72;
      }
  }
  // Flexible parallel blades. Separate fans diverge from common roots.
  for (let i = 0; i < 3957; i++) {
    const x = R() * n,
      y = R() * n,
      a = R() * 6.283,
      lit = 0.49 + R() * 0.46;
    for (let j = 0; j < 9; j++) {
      const b = a + (R() - 0.5) * 3.31,
        dx = cos(b),
        dy = sin(b);
      const l = 9 + floor(34 * R()),
        curve = (R() - 0.5) * 10,
        bright = lit * (0.64 + 0.45 * R());
      const w = 0.67 + 1.13 * R();
      for (let k = 0; k < l; k++) {
        const f = k / l,
          t = 4 * curve * f * (1 - f);
        const u = x + k * dx - t * dy,
          v = y + k * dy + t * dx;
        const r = w * (1 - 0.74 * f);
        for (let h = -1; h <= 1; h++) {
          const p = at(round(u + dy * h * r), round(v - dx * h * r));
          const shade = bright * (0.42 + 0.66 * f - 0.16 * h);
          straw[p] = straw[p] * 0.31 + shade * 0.69;
        }
      }
    }
  }
  // Narrow, split leaflets lie over the shorter blades, with a raised
  // centre vein on the side lit by the directional light.
  for (let i = 0; i < 774; i++) {
    const x = n * R(),
      y = n * R(),
      a = R() * 6.28,
      dX = cos(a),
      dY = sin(a);
    const l = 24 + floor(39 * R()),
      b = R() * 6.8,
      top = 0.43 + R() * 0.53;
    for (let j = 0; j < l; j++) {
      const k = j / l,
        h = sin(k * 3.142),
        w = 1 + floor(8 * h * (0.973 + 0.091 * sin(k * 41)));
      for (let q = -w; q <= w; q++) {
        const p = at(round(x + j * dX - (q + b * h) * dY), round(y + j * dY + (q + b * h) * dX));
        straw[p] = top * (abs(q) === w ? 0.25 : q === 0 ? 1.13 : q > 0 ? 0.79 : 0.58) + 0.06 * R();
      }
    }
  }
  const pack = (q: number) => max(0, min(255, round(255 * q)));
  // Store blades and gravel in separate channels. A third colour stores the
  // signed gravel slope along the texture's y axis and alpha its x slope.
  for (let i = 0; i < len; i++) {
    const x = i & mask,
      y = i >> 10;
    d[i * 4] = pack(straw[i]);
    d[i * 4 + 1] = pack(stones[i]);
    d[i * 4 + 2] = pack(0.5 - 0.83 * (stones[at(x, y + 1)] - stones[at(x, y - 1)]));
    d[i * 4 + 3] = pack(0.5 - 0.83 * (stones[at(x + 1, y)] - stones[at(x - 1, y)]));
  }
  return d;
}
