// Salvaged street hardware. A two-part clamp carries the extra wire
// above each existing lantern. Cut and sew the cloth in local space.
import { STOREY } from '../../../shared/constants';
import { hash2 } from '../../../shared/level';
import type { GlowSpot } from '../atmo';
import { trs } from '../geo';
import { M, mixPaint, tint, type Paint, type V } from '../realism/forge';
import type { Stock } from '../realism/stock';
import { iron, rub, brass } from '../realism/supply';
import { industrial, blackIron } from './bogie';
import { surfaceModel, ornament } from './surfaces';
import type { fete } from '../realism/fete';

const { sin, cos, PI, atan2, hypot, max, min, round, abs, pow } = Math;
const green = industrial(0x385957);
const wine = industrial(0x8e3932);
const wire = industrial(0x544432);
const cordHeight = 5.88,
  base = 2.431;
const mast = ornament('swing-bracket', 3.16, 3.695, 0.31, 16, (f) => {
  const n = f.near ? 14 : 6;
  const x = 0.452;
  // paired steel bands and square neck bolts
  for (const y of [0.056, 0.435]) {
    f.lathe(
      blackIron,
      [0, y, 0],
      1,
      [
        [-0.046, 0.111],
        [0.046, 0.111],
      ],
      n,
    );
    f.block(green, [0.252, y, 0], [0.457, 0.069, 0.06], 0.007);
    if (f.near) {
      f.lathe(
        iron,
        [x, y, 0],
        1,
        [
          [-0.056, 0.065],
          [0.056, 0.065],
        ],
        n,
      );
      for (const a of [0.111, 0.452])
        f.lathe(
          brass,
          [a, y, 0],
          2,
          [
            [-0.071, 0.02],
            [0.071, 0.02],
          ],
          6,
        );
    }
  }
  const top = cordHeight - base;
  f.lathe(
    green,
    [x, 0, 0],
    1,
    [
      [0, 0.039],
      [0.477, 0.039],
      [top + 0.04, 0.028],
      [top + 0.096, 0.036],
    ],
    n,
  );
  f.lathe(
    wine,
    [x, top - 0.277, 0],
    0,
    [
      [-0.068, 0.03],
      [1.023, 0.03],
    ],
    n,
  );
  f.oval(brass, [x, top + 0.137, 0], [0.063, 0.107, 0.063], n, f.near ? 8 : 4);
  f.oval(brass, [1.51, top - 0.277, 0], [0.053, 0.054, 0.054], n, f.near ? 7 : 3);
  f.tube(
    wire,
    [
      [x, 0.979, 0],
      [x - 0.088, 0.661, 0],
      [0.023, 0.319, 0],
    ],
    0.014,
    f.near ? 7 : 4,
  );
  if (f.near) {
    for (const y of [top - 0.28, top]) {
      f.lathe(
        brass,
        [x, y, 0],
        1,
        [
          [-0.057, 0.045],
          [-0.03, 0.052],
          [0.03, 0.052],
          [0.058, 0.045],
        ],
        12,
      );
      f.block(iron, [x, y, 0.064], [0.063, 0.062, 0.064], 0.011);
    }
    for (const u of [0.563, 1.37])
      f.lathe(
        brass,
        [u, top - 0.277, 0],
        0,
        [
          [-0.027, 0.039],
          [0.027, 0.039],
        ],
        12,
      );
  }
});
const stay = ornament('aerial-wire', 3, 0.078, 0.043, 13, (f) => {
  f.lathe(
    rub,
    [0, 0.016, 0],
    0,
    [
      [-1.5, 0.016],
      [1.5, 0.016],
    ],
    f.near ? 8 : 4,
  );
  if (f.near)
    f.tube(
      wire,
      [
        [-1.5, 0.035, 0],
        [0, 0.054, 0.004],
        [1.5, 0.035, 0],
      ],
      0.0044,
      5,
    );
});
const socket = ornament('fair-lamp', 0.115, 0.298, 0.115, 17, (f) => {
  const n = f.near ? 12 : 5;
  f.lathe(
    blackIron,
    [0, 0, 0],
    1,
    [
      [0.114, 0.032],
      [0.143, 0.043],
      [0.18, 0.027],
      [0.197, 0.01],
      [0.293, 0.01],
    ],
    n,
  );
  f.lathe(
    [0xffd784, M.opal],
    [0, 0, 0],
    1,
    [
      [0, 0.006],
      [0.009, 0.026],
      [0.041, 0.048],
      [0.069, 0.05],
      [0.096, 0.031],
      [0.124, 0.028],
    ],
    n,
  );
  if (f.near)
    f.lathe(
      brass,
      [0, 0.133, 0],
      1,
      [
        [-0.014, 0.034],
        [0.014, 0.041],
      ],
      n,
    );
});
// The first three variations are long swallow-tailed standards. The
// others are triangular remnants of the pre-storm fair. For all cuts
// y=1 is the stitched heading where the wind solver has zero travel.
const dyes = [0xa44136, 0x246967, 0x2f5166, 0xac4b39, 0x2b6a68, 0xc59044];
function standard(id: number) {
  const long = id < 3,
    ground = dyes[id];
  const linen = 0xe0c89c;
  return ornament('bunting-' + id, 1.041, 1.006, 0.458, long ? 23 : 14, (f) => {
    const nx = long ? (f.near ? 24 : 10) : f.near ? 12 : 4;
    const ny = long ? (f.near ? 44 : 15) : f.near ? 14 : 5;
    const point = (u: number, v: number, i: number): V => {
      const edge = 2 * u - 1;
      const shred = hash2(i + 17 * id, 257);
      // Map a monotone strip above the torn edge. Width and
      // transverse folds are measured after cutting so a deep nick
      // cannot turn a triangle inside-out.
      const rip = long ? 0.126 : 0.026;
      const hem = long ? 0.039 + 0.179 * (1 - abs(edge)) + 0.04 * edge : 0;
      const cut = i === 0 ? 0 : max(0, hem) + rip * pow(shred, 5) * (id === 2 ? 1.57 : 1);
      const y = v + (1 - v) * (1 - v) * cut;
      const x = edge * (long ? 0.498 : 0.055 + 0.436 * y) + 0.038 * (1 - y) * sin(5 * y + id);
      const z =
        (1 - y) *
        (0.044 * sin(14.6 * x + 2.9 * y + id) + 0.037 * cos(4 * x - 7.81 * y) + 0.166 * x + 0.042);
      return [x, y, z];
    };
    // Bleached sunburst, concentric gold piping, and dye loss along folds.
    const colour = (u: number, v: number): Paint => {
      const s = u - 0.5,
        t = (v - 0.584) * 2.092;
      const r = hypot(s, t);
      let face = ground;
      if (long) {
        const radius = atan2(t, s);
        const ray = cos(radius * 14);
        if (r < 0.201 || (r > 0.266 && r < 0.306)) face = linen;
        else if (r > 0.354 && ray > 0.16) face = mixPaint(ground, linen, 0.275);
        if (u < 0.026 || u > 0.974 || v > 0.972 || v < 0.037) face = linen;
      } else if (v > 0.86 || (v > 0.678 && v < 0.741 && id === 5)) face = linen;
      const wave = 0.934 + 0.069 * sin(14 * u + 3 * v + id) + 0.053 * cos(34 * v * u + id);
      return [tint(face, wave), M.bunting];
    };
    f.surface(colour, nx, ny, point);
    f.surface(colour, nx, ny, point, { reverse: true });
  });
}
const flags = dyes.map((_, k) => standard(k));
export const festa = [mast, stay, socket, ...flags];
type Plan = NonNullable<ReturnType<typeof fete>>;
type Corner = { x: number; z: number; h: number };
export function streetFair(stock: Stock, plan: Plan, glow: GlowSpot[], fitted: Set<number>) {
  const arm = surfaceModel(mast),
    strand = surfaceModel(stay),
    festoon = surfaceModel(socket);
  const silks = flags.map((b) => surfaceModel(b));
  const corners = new Map<number, Corner>();
  for (const [k, { x, z, yaw }] of plan.mounts) {
    if (!fitted.has(k)) continue;
    const h = STOREY + cordHeight;
    const s = sin(yaw),
      c = cos(yaw);
    const r = hash2(round(x * 5.6), round(z * 2.8));
    const a = 0.05 * (r - 0.5);
    stock.place(arm, trs(x, STOREY + base, z, 0, yaw, 0));
    corners.set(k, { x: x + c * 0.452, z: z - s * 0.452, h });
    const length = 1.897 + 0.39 * r;
    stock.place(
      silks[(r * 3) | 0],
      trs(x + c * 0.981, h - 0.276 - length, z - s * 0.981, 0, yaw + a, 0, 0.812, length, 0.92),
    );
  }
  const join = (a: Corner, b: Corner, seq: number) => {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      D = hypot(dx, dz);
    const distance = plan.board ? 1.79 : 1.574;
    const n = max(2, round(D / distance));
    const yaw = atan2(-dz, dx);
    const drop = min(1.379, 0.436 + 0.024 * D);
    const point = (u: number): V => [
      a.x + dx * u,
      a.h + (b.h - a.h) * u - drop * 4 * u * (1 - u),
      a.z + dz * u,
    ];
    for (let i = 0; i < n; i++) {
      const p = point(i / n),
        q = point((i + 1) / n);
      const dy = q[1] - p[1],
        flat = D / n;
      const turn = atan2(dy, flat);
      stock.place(
        strand,
        trs(
          (p[0] + q[0]) * 0.5,
          (p[1] + q[1]) * 0.5 - 0.016,
          (p[2] + q[2]) * 0.5,
          0,
          yaw,
          turn,
          hypot(flat, dy) / 3,
          1,
          1,
        ),
      );
      if (i === 0) continue;
      const r = hash2(seq * 223 + i, round(a.x * 3.7) + 91);
      const [x, y, z] = p;
      if (i % 4 === 0 || r < 0.176) {
        stock.place(festoon, trs(x, y - 0.284, z));
        if (r > 0.15) glow.push({ x, y: y - 0.224, z, size: 0.724, k: 0.144, color: 0xffb75a });
      } else if (r < 0.952) {
        const h = 0.524 + 0.367 * r,
          w = 0.541 + 0.21 * r;
        const side = h * sin(turn);
        stock.place(
          silks[3 + ((i + seq) % 3)],
          trs(
            x + cos(yaw) * side,
            y - h * cos(turn),
            z - sin(yaw) * side,
            0,
            yaw,
            turn,
            w,
            h,
            0.627,
          ),
        );
      }
    }
  };
  let serial = 0;
  for (const series of plan.runs) {
    let prev: Corner | undefined;
    for (const p of series) {
      const q = corners.get(plan.key(...p));
      if (q && prev) join(prev, q, serial++);
      prev = q;
    }
  }
}
