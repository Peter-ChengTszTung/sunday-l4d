import { Construction } from './surfaces';

import { type V, M, tint } from '../realism/forge';

const { sin, cos, sqrt } = Math;

import { stand, spray } from './woodland';
import { sampler } from '../realism/profile';
import { surfaceModel } from './surfaces';

// Patches of slender grass intermixed with taller seed heads, reeds,
// flowering stalks and younger foliage. The verge is denser and taller.
function tuft(f: Construction, k: number) {
  const R = sampler(k * 711 + 91);
  const count = k === 3 ? 1 : k === 4 ? 7 : k === 5 ? 89 : 43;
  for (let j = 0; j < count; j++) {
    const a = 2.4 * j,
      dist = count === 1 ? 0 : k === 4 ? 0.157 : 0.93 * sqrt(j / count) * (0.83 + R() * 0.43);
    const x = sin(a) * dist,
      z = cos(a) * dist;
    const h =
      k === 5
        ? 0.046 + 0.059 * R()
        : k === 4
          ? 0.237 + 0.29 * R()
          : 0.114 + 0.169 * R() + 0.134 * R() ** 2;
    const w = k === 4 ? 0.32 : k === 5 ? 0.093 + 0.11 * R() : 0.207 + 0.14 * R();
    const head =
      k === 4
        ? 4
        : k === 3
          ? 10
          : k === 2 && j < 5
            ? 7
            : k === 1
              ? 9
              : k === 0 && j % 3 === 0
                ? 11
                : 8;
    const bias = 0.74 + 0.29 * R(),
      sweep = R() * 0.131;
    if (!f.near && j % 2 === 1) continue;
    if (f.near && k < 3) {
      // Keep a broken silhouette underfoot. Individual bent blades
      // break the common baseline of the denser texture-mapped fans.
      for (let i = 0; i < 8; i++) {
        const b = a + i * 2.41,
          rr = 0.061 + 0.039 * cos(i * 1.7 + a);
        const X = x + rr * sin(b),
          Z = z + rr * cos(b);
        const l = h * (0.58 + 0.29 * cos(3 * i + j));
        const w = 0.0049 + 0.0031 * sin(j * 2 + i * 0.815);
        const dx = sin(b),
          dz = cos(b);
        const hue = k === 1 ? 0xc09b5e : k === 0 ? 0x838740 : 0x768434;
        f.surface(
          (u, v) => [tint(hue, 0.411 + 0.812 * v + 0.126 * sin(b)), M.culm],
          1,
          3,
          (u, v) => {
            const t = (u - 0.5) * 2 * w * (1 - 0.94 * v),
              reach = rr * v * (1 + 0.33 * v);
            return [X + dx * reach + t * dz, l * (v + 0.46 * v * (1 - v)), Z + dz * reach - t * dx];
          },
        );
      }
    }
    for (let i = 0; i < (count === 1 ? 4 : k === 5 ? (f.near ? 2 : 1) : f.near ? 3 : 2); i++) {
      const u = a + i * 1.424;
      const lean = k === 5 ? 0.527 : 0.94,
        drift = k === 5 ? 0.153 : 0.099;
      const o: V = [x + drift * sin(u * 1.7), 0, z + drift * cos(u * 1.7)];
      const d: V = [
        o[0] + lean * (cos(u) * 0.092 + sweep * 0.6),
        h * (1 + 0.19 * sin(i * 1.11)),
        o[2] + lean * (sin(u) * 0.046 - 0.037),
      ];
      const width = w * (f.near ? 1 : 1.29);
      const b = [sin(u) * width, 0, cos(u) * width] as V;
      if (k === 4) spray(f, head, o, d, b, [0, 0.03, 0.04], bias, 2);
      else
        f.surface(
          (u, v) => [
            (Math.round(u * 255) << 16) +
              (Math.round(255 * (1 - v)) << 8) +
              Math.round((123 + 97 * v) * bias),
            M.spray + head,
          ],
          1,
          f.near ? 2 : 1,
          (u, v) => {
            const e = (u - 0.5) * (0.387 + 0.62 * v);
            const curl = v * v;
            return [
              o[0] + (d[0] - o[0]) * curl + e * b[0],
              d[1] * (v + 0.47 * v * (1 - v)),
              o[2] + (d[2] - o[2]) * curl + e * b[2],
            ];
          },
        );
    }
  }
}
function fan(f: Construction) {
  for (let j = 0; j < (f.near ? 21 : 11); j++) {
    const a = 2.3986 * j,
      r = 0.36 + 0.22 * sin(8.6 * j);
    const h = 0.352 - 0.39 * (r - 0.27);
    const end: V = [r * sin(a), h + 0.041 * cos(j * 2.37), r * cos(a)];
    const side: V = [cos(a) * r * 0.612, 0.027, -sin(a) * r * 0.612];
    spray(
      f,
      5,
      [0, 0, 0],
      end,
      side,
      [-0.066 * sin(a), 0.191 + 0.045 * sin(j * 4.6), -0.066 * cos(a)],
      0.81 + 0.14 * sin(31 * j),
      f.near ? 5 : 2,
      0.397 * cos(j),
    );
  }
}

export const coverPlants = [
  ...['fescue', 'oat', 'heath', 'daisy', 'broom'].map((id, i) => ({
    ...stand(id, i < 3 ? 2.8 : 1.27, 0.63, i < 3 ? 2.8 : 1.27, i < 3 ? 7 : 8, (f) => tuft(f, i)),
    range: 46,
  })),
  stand('bracken', 1.41, 0.61, 1.41, 6, fan),
  { ...stand('stubble', 2.7, 0.19, 2.7, 6, (f) => tuft(f, 5)), range: 46 },
];
export const field = coverPlants.map((bp) => surfaceModel(bp));
