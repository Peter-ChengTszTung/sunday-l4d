// A compact, continuous liquid height field, shared by the near overlay
// and the optical resolve. The merging is done before normal estimation.
import { seedStream } from './grain';

export const WIDTH = 528,
  HEIGHT = 320;
const W = WIDTH,
  H = HEIGHT,
  { min, max, sin, cos, floor, sqrt } = Math;
const sat = (v: number) => min(max(v, 0), 1);
const smooth = (x: number) => {
  const v = sat(x);
  return v * v * (3 - 2 * v);
};

export function generateResidue(key = 523238) {
  const r = seedStream(key);
  const field = new Float32Array(W * H);
  const bead = (x: number, y: number, a: number, b: number, m: number) => {
    const x0 = max(0, floor(x - a)),
      x1 = min(W, x + a);
    const y0 = max(0, floor(y - b)),
      y1 = min(H, y + b);
    for (let j = y0; j < y1; j++) {
      const z = 1 - ((j - y) / b) ** 2;
      for (let i = x0; i < x1; i++) {
        const q = z - ((i - x) / a) ** 2;
        if (q > 0) field[i + j * W] += q * q * q * m;
      }
    }
  };
  for (let i = 0; i < 24; i++) {
    const t = i * 2.39996 + r() * 0.48;
    const sx = cos(t),
      sy = sin(t);
    const f = (0.51 + r() * 0.651) / max(Math.abs(sx), Math.abs(sy));
    const x = W * (0.5 + sx * f * 0.5),
      y = H * (0.5 + sy * f * 0.5);
    const rad = 24 + 39 * r();
    for (let k = 0; k < 12; k++) {
      const a = k * 2.396,
        g = rad * 0.721 * r();
      const w = rad * (0.377 + 0.627 * r());
      bead(x + cos(a) * g, y + sin(a) * g, w, w * (0.67 + r() * 0.83), 0.39 + r() * 0.527);
    }
    for (let k = 0; k < 39; k++) {
      const h = (r() + r() - 1) * rad * 1.42;
      const g = (r() - 0.35) * rad * 2.39;
      const w = 1.14 + 13 * r() ** 4;
      const px = x + h * sy - g * sx,
        py = y - h * sx - g * sy;
      bead(px, py, w, w * (0.86 + r() * 0.64), 0.354 + r() * 0.717);
      if (k < 3) {
        const len = 52 * r(),
          d = r() * 0.111 - 0.054;
        const size = 1.18 + 3.35 * r();
        for (let l = 0; l <= len; l += 1.86)
          bead(px + l * d + sin(l * 0.116), py + l, size, size * 1.66, 0.373);
        bead(px + len * d + sin(len * 0.116), py + len, size * 1.61, size * 2.57, 0.871);
      }
    }
  }
  // Leave a path of partial visibility at the centre. Domain warp
  // stretches the perimeter of large pools into narrower rivulets.
  const warped = new Float32Array(W * H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const wobble = cos(0.043 * i + 0.12 * j + sin(0.178 * j));
      const x = min(
        W - 1.01,
        max(0, i + 2.4 * sin(0.042 * j + 0.02 * i) + sin(0.183 * j) * 0.81 + 1.92 * wobble),
      );
      const y = min(
        H - 1.01,
        max(0, j + 4.8 * sin(0.071 * i + wobble * 0.4) * cos(0.056 * j) + 0.614 * sin(0.416 * i)),
      );
      const ix = floor(x),
        iy = floor(y),
        k = ix + W * iy;
      const above = field[k] + (field[k + 1] - field[k]) * (x - ix);
      const below = field[k + W] + (field[k + W + 1] - field[k + W]) * (x - ix);
      const v = above + (below - above) * (y - iy);
      const center = smooth(((i / W - 0.5) ** 2 + (j / H - 0.5) ** 2 - 0.002) * 85);
      warped[i + j * W] = Math.log1p(v * 2.36) * center;
    }
  const normal = new Uint8Array(W * H * 4);
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const p = i + j * W,
        u = p * 4,
        h = warped[p];
      const x = warped[i > 0 ? p - 1 : p] - warped[i < W - 1 ? p + 1 : p];
      const y = warped[j > 0 ? p - W : p] - warped[j < H - 1 ? p + W : p];
      const z = 0.241;
      const norm = 1 / sqrt(x * x + y * y + z * z);
      const nx = x * norm,
        ny = y * norm;
      const alpha = smooth((h - 0.083) * 4.76);
      const thick = sat(h * 0.524);
      normal[u] = 128 + nx * 127;
      normal[u + 1] = 128 - ny * 127;
      normal[u + 2] = thick * 255;
      normal[u + 3] = alpha * 255;
      const light = sat(-nx * 0.37 - ny * 0.59 + z * norm * 0.715);
      const wave =
        sin(i * 0.163 + 8.1 * h) * cos(j * 0.14 - 0.035 * i) +
        0.391 * sin(i * 0.5 + h) * cos(j * 0.43);
      const patch = sat(0.34 * light + 0.107 * wave + 0.073 * (r() - 0.5) + 0.34 - 0.29 * thick);
      const rim = (1 - z * norm) ** 2;
      const reflected = light ** 31 * 0.789 + rim * 0.476 + 0.11 * light;
      rgba[u] = 64 + 94 * patch + 147 * reflected;
      rgba[u + 1] = 64 + 109 * patch + 153 * reflected;
      rgba[u + 2] = 14 + 61 * patch + 113 * reflected;
      rgba[u + 3] = alpha * min(239, 107 + 88 * thick + 68 * rim + 89 * reflected);
    }
  return { normal, rgba };
}
let field: ReturnType<typeof generateResidue> | undefined;
export function residue() {
  return (field ??= generateResidue());
}
