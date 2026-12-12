// A tiny offline-style volume renderer, run once on the client. Bake optical
// thickness, sky visibility and radiance from the hot centre into four tiles.
// Particles rotate and advect the projections at runtime. No downloaded data.
import { seedStream } from './grain';

const N = 80,
  D = 48;
export const SOOT_SIZE = N * 2;
export function makeSoot(seed = 0x63726974) {
  const random = seedStream(seed);
  const lattice = Float32Array.from({ length: 32 ** 3 }, () => random() - 0.5);
  const output = new Uint8Array(SOOT_SIZE ** 2 * 4);
  const volume = new Float32Array(N * N * D);
  const sky = new Float32Array(N * D);
  const ease = (x: number) => x * x * (3 - 2 * x);
  function field(x: number, y: number, z: number) {
    const i = Math.floor(x),
      j = Math.floor(y),
      k = Math.floor(z);
    const u = ease(x - i),
      v = ease(y - j),
      w = ease(z - k);
    const a = i & 31,
      b = (i + 1) & 31,
      c = (j & 31) << 5,
      d = ((j + 1) & 31) << 5,
      e = (k & 31) << 10,
      f = ((k + 1) & 31) << 10;
    return (
      ((1 - u) * lattice[a + c + e] + u * lattice[b + c + e]) * (1 - v) * (1 - w) +
      ((1 - u) * lattice[a + d + e] + u * lattice[b + d + e]) * v * (1 - w) +
      ((1 - u) * lattice[a + c + f] + u * lattice[b + c + f]) * (1 - v) * w +
      ((1 - u) * lattice[a + d + f] + u * lattice[b + d + f]) * v * w
    );
  }
  for (let tile = 0; tile < 4; tile++) {
    const phase = random() * 25;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = ((i + 0.5) * 2) / N - 1,
          y = ((j + 0.5) * 2) / N - 1;
        for (let k = 0; k < D; k++) {
          const z = ((k + 0.5) * 2) / D - 1;
          const r2 = x * x + y * y + z * z;
          if (r2 > 1) continue;
          const p = phase + x * 2.76,
            q = phase + y * 2.76,
            h = z * 2.76 - tile * 5;
          const bend = field(p, q, h);
          const fold = field(2.13 * p + h, 2.13 * q, 2.13 * h - 0.82 * bend);
          const eddy = field(-4.34 * q + bend, 4.34 * p, 4.34 * h + fold);
          const fleck = field(8.95 * p + eddy, 8.95 * q, 8.95 * h + bend);
          const jet =
            0.56 -
            Math.sqrt(r2) +
            bend * 0.71 +
            0.59 * (Math.abs(fold) - 0.18) +
            eddy * 0.24 +
            fleck * 0.152;
          volume[(j * N + i) * D + k] =
            Math.min(0.47, Math.max(0, jet) * 1.38) * Math.min(1, (1 - r2) * 7);
        }
      }
    sky.fill(1);
    for (let j = N - 1; j >= 0; j--)
      for (let i = 0; i < N; i++) {
        let trans = 1,
          scatter = 0,
          heat = 0,
          depth = 0;
        const r2 = (((i + 0.5) * 2) / N - 1) ** 2 + (((j + 0.5) * 2) / N - 1) ** 2;
        for (let k = 0; k < D; k++) {
          const density = volume[(j * N + i) * D + k];
          if (!density) continue;
          const w = trans * density;
          const shift = i * D + k;
          scatter += sky[shift] * w;
          heat += w / (1 + 3.2 * (r2 + (((k + 0.5) * 2) / D - 1) ** 2));
          depth += w * k;
          sky[shift] *= 1 - density * 0.415;
          trans -= w;
        }
        const o = ((j + (tile >> 1) * N) * SOOT_SIZE + i + (tile & 1) * N) * 4;
        const norm = 255 / Math.max(0.006, 1 - trans);
        output[o] = Math.round(255 * (1 - trans));
        output[o + 1] = Math.round(norm * scatter);
        output[o + 2] = Math.round(norm * heat);
        output[o + 3] = Math.round((norm * depth) / D);
      }
  }
  return output;
}
