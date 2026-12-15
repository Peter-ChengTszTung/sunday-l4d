// Masonry and water are independent surfaces. The open ring exposes the
// water (or the dry floor) from above, with a real inner retaining wall.
import { basin, spill } from '../basin';
import { M, mixPaint, tau, tint, type Paint, type V } from '../realism/forge';
import { Supply } from '../realism/supply';

const { cos, sin } = Math;
// Keep the surveyed glow colour, centre and extent, but break each
// solid disk into the pinpoints visible on aerated water at night.
let spray: ReturnType<typeof highlights> | undefined;
function highlights() {
  function scatter(top: boolean) {
    const f = new Supply(true);
    for (let j = 0; j < (top ? 11 : 22); j++) {
      const a = 2.399963 * j;
      const r = top ? 0.46 + 0.29 * cos(a * 3) : 0.47 + 0.37 * sin(a * 4);
      const s = 0.018 + 0.013 * (1 + sin(a * 5));
      f.oval(
        [0xffffff, M.surface],
        [r * cos(a), top ? 0.61 - 0.3 * r : 1.26 - 0.8 * r + 0.6 * sin(7 * a), r * sin(a)],
        [s, s * (top ? 1.45 : 2.5), s],
        4,
        2,
      );
    }
    return f.g;
  }
  return { crown: scatter(true), impact: scatter(false) };
}
export const basinSpray = () => (spray ??= highlights());

export function civicBasin(colour: number | undefined, near: boolean) {
  const f = new Supply(near);
  const wet = colour === undefined;
  const base = mixPaint(colour ?? 0xb8b3cc, 0xcdbb9f, wet ? 0.56 : 0.18);
  const stone = (k: number): Paint => [tint(base, k), M.stone];
  const metal: Paint = [0x827055, M.alloy];
  const water: Paint = [0x48797f, M.surface];
  const froth: Paint = [0xbce3db, M.surface];
  const o: V = [0, 0, 0];
  const n = near ? 80 : 32;
  // A rounded drip edge, recessed gutter and slab joints on the coping.
  f.lathe(
    stone(0.78),
    o,
    1,
    [
      [0, 1.94],
      [0.026, basin.plinth],
      [0.118, basin.plinth],
      [0.155, 1.956],
      [0.18, 1.92],
      [0.184, 1.86],
      [0.184, 1.848],
    ],
    n,
  );
  f.lathe(
    stone(0.94),
    o,
    1,
    [
      [0.17, 1.877],
      [0.204, 1.885],
      [0.227, 1.887],
      [0.237, 1.864],
      [0.537, 1.864],
      [0.557, 1.88],
      [0.59, 1.89],
      [0.616, 1.876],
      [0.616, 1.698],
      [0.571, 1.684],
      [0.388, 1.684],
      [0.345, 1.648],
    ],
    n,
    false,
    true,
  );
  f.lathe(
    (u, _v, _i, j) =>
      stone(
        (j === 5 || j === 6 ? 1.139 : 1.032) * (near && Math.round(u * 80) % 5 === 0 ? 0.91 : 1),
      ),
    o,
    1,
    [
      [0.574, 1.862],
      [0.578, 1.918],
      [0.597, 1.943],
      [0.615, basin.coping],
      [0.664, basin.coping],
      [0.686, 1.941],
      [0.69, 1.915],
      [0.69, 1.726],
      [0.682, 1.695],
      [0.661, 1.678],
      [0.588, 1.678],
      [0.574, 1.695],
    ],
    n,
    false,
    true,
  );
  f.lathe(
    stone(0.62),
    o,
    1,
    [
      [0.182, 1.84],
      [0.363, 1.68],
      [0.391, 1.66],
    ],
    near ? 48 : 24,
  );
  if (near) {
    for (let i = 0; i < 16; i++) {
      const a = (tau * i) / 16,
        x = sin(a),
        z = cos(a);
      f.tube(
        stone(0.51),
        [
          [x * 1.693, 0.685, z * 1.693],
          [x * 1.724, 0.691, z * 1.724],
          [x * 1.92, 0.691, z * 1.92],
          [x * 1.963, 0.662, z * 1.963],
          [x * 1.963, 0.618, z * 1.963],
        ],
        0.0048,
        5,
      );
    }
  }
  // Stepped pedestal, shallow flutes, scalloped tazza and urn.
  f.lathe(
    stone(0.82),
    o,
    1,
    [
      [0.366, 0.51],
      [0.675, 0.51],
      [0.703, 0.49],
      [0.721, 0.409],
      [0.85, 0.409],
      [0.88, 0.394],
      [0.907, 0.298],
    ],
    near ? 32 : 16,
  );
  f.loft(
    stone(1),
    [
      [0.864, 0.312, 0.312],
      [0.94, 0.316, 0.316],
      [0.968, 0.285, 0.285],
      [1.197, 0.242, 0.242],
      [1.261, 0.295, 0.295],
      [1.278, 0.445, 0.445],
      [1.341, 0.525, 0.525],
    ],
    near ? 64 : 24,
    true,
    ([x, y, z], a, _i, j) => {
      const k = j === 2 || j === 3 ? 0.962 + 0.037 * cos(a * 12) : 1;
      return [x * k, y, z * k];
    },
  );
  f.loft(
    stone(1.09),
    [
      [1.296, 0.431, 0.431],
      [1.329, 0.577, 0.577],
      [1.377, 0.753, 0.753],
      [1.441, 0.903, 0.903],
      [1.467, 0.944, 0.944],
      [1.51, 0.96, 0.96],
      [1.554, 0.936, 0.936],
      [1.561, 0.896, 0.896],
      [1.552, 0.843, 0.843],
      [1.477, 0.762, 0.762],
      [1.445, 0.296, 0.296],
    ],
    n,
    false,
    ([x, y, z], a, _i, j) => {
      const k = j < 2 || j > 8 ? 1 : 0.988 + 0.012 * cos(8 * a);
      return [x * k, y - (j === 6 || j === 7 ? 0.006 * (1 - cos(8 * a)) : 0), z * k];
    },
  );
  f.lathe(
    stone(0.94),
    o,
    1,
    [
      [1.422, 0.316],
      [1.59, 0.265],
      [1.638, 0.215],
      [1.687, 0.195],
      [1.833, 0.142],
      [1.913, 0.274],
      [1.953, 0.414],
      [1.984, 0.435],
      [2.039, 0.439],
      [2.081, 0.419],
      [2.09, 0.341],
      [2.059, 0.276],
      [2.056, 0.086],
    ],
    near ? 56 : 20,
  );
  f.oval(stone(1.088), [0, 2.158, 0], [0.165, 0.196, 0.165], near ? 24 : 12, near ? 14 : 7);
  f.lathe(
    metal,
    o,
    1,
    [
      [2.312, 0.093],
      [2.354, 0.096],
      [2.375, 0.068],
      [2.382, 0.057],
    ],
    near ? 24 : 10,
  );
  if (!wet) return f.g;
  // Two distinct waterlines set into the retaining walls. The tops run
  // inwards so the normals point up, even from directly overhead.
  f.lathe(
    water,
    o,
    1,
    [
      [0.607, 1.693],
      [basin.pool + 0.002, 1.683],
      [basin.pool, 1.636],
      [basin.pool, 0.495],
    ],
    n,
    false,
  );
  f.lathe(
    water,
    o,
    1,
    [
      [1.535, 0.885],
      [1.574, 0.877],
      [1.577, 0.282],
      [1.565, 0.247],
    ],
    near ? 48 : 24,
    false,
  );
  f.lathe(
    froth,
    o,
    1,
    [
      [2.373, 0.058],
      [2.45, 0.051],
      [2.493, 0.119],
      [2.53, 0.11],
      [2.574, 0.064],
      [2.621, 0.031],
    ],
    near ? 20 : 10,
  );
  for (const upper of [true, false]) {
    const band = upper ? basin.upper : basin.lower;
    const samples = near ? 11 : 5;
    for (let i = 0; i < band.count; i++) {
      const r = upper ? 0.022 : 0.031;
      const path = Array.from({ length: samples + 1 }, (_, j): V => {
        const t = j / samples;
        const [x, y, z] = spill(upper, i, t);
        // A slight head of water carries the flow over the lip.
        return [x, y + (upper ? 0 : 0.044 * (1 - t)), z];
      });
      const widths = path.map(
        (_, j) => r * (1.09 - (0.49 * j) / samples + 0.19 * cos(j * 2.6 + i)),
      );
      f.tube(
        (u, v) => [
          mixPaint(0x578293, 0xd9eee7, 0.23 + 0.32 * v * v + 0.21 * sin(3 * tau * u + i)),
          M.surface,
        ],
        path,
        widths,
        near ? 8 : 5,
        false,
      );
      // Thin secondary strands split from the underside as the stream
      // accelerates past the lip. Their separation increases downstream.
      if (near) {
        const phase = band.phase + (i * tau) / band.count;
        for (const side of [-1, 1]) {
          const from = upper ? 3 : 1;
          const branch = path.slice(from).map(([x, y, z], k): V => {
            const t = k / (samples - from);
            const d = r * side * (0.48 + 2.13 * t + 0.24 * sin(2 * k + i));
            return [x - d * sin(phase), y - r * (0.73 + 0.31 * sin(k + phase)), z + d * cos(phase)];
          });
          f.tube(
            froth,
            branch,
            branch.map((_, j) => 0.0045 + 0.0028 * cos(2.318 * j + phase)),
            4,
            false,
          );
        }
      }
      const [x, , z] = path[samples],
        h = upper ? 1.577 : basin.pool;
      f.oval(froth, [x, h + 0.009, z], [0.077, 0.032, 0.077], near ? 10 : 6, near ? 5 : 3);
      if (!near) continue;
      // Rounded crests separated by troughs of clear water. Each fountain
      // catches light at the impact point and then in a larger, thinner ring.
      for (const radius of [0.117, 0.186]) {
        f.lathe(
          radius < 0.15 ? froth : water,
          [x, h, z],
          1,
          [
            [-0.003, radius + 0.026],
            [0.008, radius + 0.009],
            [0.012, radius],
            [-0.003, radius - 0.017],
          ],
          20,
          false,
        );
      }
      for (let j = 0; j < 7; j++) {
        const a = 2.4 * j + 1.82 * i;
        const d = 0.058 + 0.019 * cos(7 * a),
          size = 0.007 + 0.004 * sin(3 * a);
        f.oval(
          froth,
          [x + d * cos(a), h + 0.062 + 0.036 * sin(4 * a), z + d * sin(a)],
          [size, size * 1.6, size],
          5,
          3,
        );
        if (j < 4) {
          const [px, py, pz] = path[5 + j];
          f.oval(froth, [px + d * cos(a), py, pz + d * sin(a)], [size, size * 2.19, size], 5, 3);
        }
      }
    }
  }
  return f.g;
}
