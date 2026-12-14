// Surface samples in ascending physical frequency. These textures are linear
// data. Neither map contains painted-in illumination or gamma-encoded colour.
export const GRAIN_SIZE = 512;
const N = GRAIN_SIZE;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
export function seedStream(seed: number) {
  const next = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let r = Math.imul(seed ^ (seed >>> 15), seed | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  // Continue a procedural painter across a worker boundary.
  next.state = () => seed;
  return next;
}
const ease = (v: number) => v * v * v * (v * (v * 6 - 15) + 10);

// Sum of tileable octaves. Every lattice is sampled with periodic neighbours,
// including the first and last texels of the finite-difference normal map.
function noise(rnd: () => number, start: number, levels: number, persistence: number) {
  const field = new Float32Array(N * N);
  let weight = 1,
    sum = 0;
  for (let i = 0; i < levels; i++) {
    const s = start << i,
      mask = s - 1,
      k = s / N;
    const points = Float32Array.from({ length: s * s }, rnd);
    for (let y = 0; y < N; y++) {
      const row = Math.floor(y * k);
      const a = row * s,
        b = ((row + 1) & mask) * s;
      const fy = ease(y * k - row);
      for (let x = 0; x < N; x++) {
        const u = x * k,
          m = Math.floor(u),
          n = (m + 1) & mask,
          fx = ease(u - m);
        const p = points[a + m] * (1 - fx) + points[a + n] * fx;
        const q = points[b + m] * (1 - fx) + points[b + n] * fx;
        field[y * N + x] += weight * (p + (q - p) * fy);
      }
    }
    sum += weight;
    weight *= persistence;
  }
  for (let i = 0; i < field.length; i++) field[i] /= sum;
  return field;
}

export function makeGrain(seed = 0x18be1) {
  const rnd = seedStream(seed);
  const cloud = noise(rnd, 4, 7, 0.62),
    patina = noise(rnd, 8, 6, 0.74);
  const pore = noise(rnd, 32, 5, 0.78),
    warp = noise(rnd, 16, 5, 0.67);
  const aggregate = new Uint8Array(N * N * 4),
    weather = new Uint8Array(N * N * 4);
  const h = new Float32Array(N * N);
  const cells = 8;
  const seeds = Float32Array.from({ length: cells * cells * 2 }, rnd);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      // Distance to the nearest fracture in warped cellular noise. Interrupt
      // edges by local erosion so larger networks separate into fissures.
      const u = cells * (x / N + 0.086 * (patina[i] - 0.5) + 0.027 * (pore[i] - 0.5));
      const v = cells * (y / N + 0.094 * (cloud[i] - 0.5) + 0.021 * (warp[i] - 0.5));
      const ix = Math.floor(u),
        iy = Math.floor(v);
      let first = 10,
        second = 10;
      for (let j = iy - 1; j <= iy + 1; j++)
        for (let k = ix - 1; k <= ix + 1; k++) {
          const at = 2 * ((j & (cells - 1)) * cells + (k & (cells - 1)));
          const dx = k + 0.12 + 0.76 * seeds[at] - u,
            dy = j + 0.12 + 0.76 * seeds[at + 1] - v;
          const d = dx * dx + dy * dy;
          if (d < first) {
            second = first;
            first = d;
          } else if (d < second) second = d;
        }
      const edge = Math.sqrt(second) - Math.sqrt(first);
      const crack = clamp(1.2 - edge * 36) * clamp((0.52 - cloud[i]) * 10);
      const mineral = clamp((pore[i] - 0.36) * 4);
      const sand = rnd() - 0.5;
      const grit = clamp(0.53 + sand * 0.53 + (warp[i] - 0.5) * 1.4 + (pore[i] - 0.5) * 0.76);
      const pit = clamp((0.29 - grit) * 6);
      h[i] = pore[i] * 0.76 + mineral * 0.14 + sand * 0.12 - pit * 0.12;
      // Aggregate relief slopes in RG, mottled stone in B, porosity in A.
      aggregate[4 * i + 2] = Math.round(grit * 255);
      aggregate[4 * i + 3] = Math.round((pit * 0.7 + mineral * 0.3) * 255);
      // Cloud, lichen, fracture and warped ridges in one lookup.
      weather[4 * i] = Math.round(cloud[i] * 255);
      weather[4 * i + 1] = Math.round(patina[i] * 255);
      weather[4 * i + 2] = Math.round(crack * 255);
      weather[4 * i + 3] = Math.round(warp[i] * 255);
    }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x - 1 + N) % N)];
      const dy = h[((y + 1) % N) * N + x] - h[((y - 1 + N) % N) * N + x];
      aggregate[4 * i] = Math.round(clamp(0.5 - dx * 1.1) * 255);
      aggregate[4 * i + 1] = Math.round(clamp(0.5 - dy * 1.1) * 255);
    }
  return { aggregate, weather };
}
