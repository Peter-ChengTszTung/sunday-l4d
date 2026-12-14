import { transitShed } from './transit-shed';
import { type OpenRoof } from '../realism/canopy';
import type { Stock } from '../realism/stock';
import { STOREY } from '../../../shared/constants';
import { trs } from '../geo';
import { M, mixPaint, type Paint, type V } from '../realism/forge';
import { iron, brass, sides, ink, plastic } from '../realism/supply';
import { ornament, surfaceModel, coated, timber, type SurfaceBlueprint } from './surfaces';
import { nickel, brushed } from './joinery';
import { beam } from './cargo';
import { girderSet } from './girders';

const { PI, sin, cos, round, max, ceil } = Math;
const shade = coated(0.763),
  tone = coated(),
  ecru = plastic(0xc8c0a6);
const amber: Paint = [0xe3c595, M.opal];
const post = (ironwork: boolean) =>
  ornament('canopy-' + (ironwork ? 'cast' : 'i-post'), 0.407, 4, 0.407, 22, (f) => {
    if (ironwork) {
      f.lathe(
        tone,
        [0, 0, 0],
        1,
        [
          [0, 0.176],
          [0.076, 0.176],
          [0.11, 0.132],
          [0.26, 0.12],
          [0.34, 0.084],
          [0.42, 0.092],
          [0.48, 0.071],
          [3.34, 0.067],
          [3.423, 0.091],
          [3.51, 0.114],
          [3.54, 0.112],
          [3.613, 0.089],
          [3.76, 0.12],
          [3.91, 0.167],
          [4, 0.17],
        ],
        f.near ? 16 : 8,
      );
      for (const y of [0.124, 0.418, 3.439, 3.846]) {
        const r = y < 0.3 || y > 3.77 ? 0.148 : 0.104;
        f.lathe(
          brass,
          [0, y, 0],
          1,
          [
            [-0.021, r - 0.007],
            [0, r],
            [0.021, r - 0.007],
          ],
          f.near ? 16 : 8,
        );
      }
      if (f.near)
        for (let i = 0; i < 8; i++) {
          const a = i * PI * 0.25;
          f.lathe(
            shade,
            [0.064 * sin(a), 0.53, 0.064 * cos(a)],
            1,
            [
              [0, 0.013],
              [2.778, 0.012],
            ],
            6,
          );
        }
    } else {
      f.block(shade, [0, 2, 0], [0.067, 3.962, 0.239]);
      for (const s of sides) f.block(tone, [0, 2, 0.125 * s], [0.203, 3.996, 0.028]);
      for (const y of [0.036, 3.964]) f.block(iron, [0, y, 0], [0.323, 0.072, 0.36]);
      for (let i = 0; i < 6; i++)
        f.block(i % 2 ? ink : brass, [0, 0.243 + 0.167 * i, 0], [0.217, 0.159, 0.289]);
      if (f.near)
        for (const y of [0.116, 1.383, 3.411]) {
          f.block(iron, [0, y, 0], [0.224, 0.057, 0.295]);
          for (const s of sides) f.pin(brushed, s * 0.061, y, 0.151, 0.017);
        }
    }
  });
const corbel = ornament('canopy-corbel', 2.246, 1.191, 0.227, 18, (f) => {
  // Curved web and returning scroll inside a cast-iron corner.
  const arc: V[] = [];
  for (let j = 0; j <= 14; j++) {
    const a = (j * PI) / 28;
    arc.push([1.091 - 2.146 * cos(a), 0.046 + 1.023 * sin(a), 0]);
  }
  f.tube(tone, arc, 0.04, f.near ? 10 : 5);
  f.block(shade, [0, 1.12, 0], [2.217, 0.132, 0.113], 0.011);
  f.block(shade, [-1.033, 0.577, 0], [0.141, 1.154, 0.144], 0.009);
  for (let j = 0; j < 3; j++) {
    const a = [0.36, 0.72, 1.073][j];
    beam(
      f,
      shade,
      [1.091 - 2.146 * cos(a), 0.045 + 1.023 * sin(a), 0],
      [1.091 - 2.146 * cos(a), 1.07, 0],
      0.039,
      0.041,
    );
  }
  if (f.near) {
    const scroll: V[] = [];
    for (let j = 0; j <= 24; j++) {
      const a = j * 0.31,
        r = 0.142 - 0.0048 * j;
      scroll.push([-0.756 + r * sin(a), 0.852 + r * cos(a), 0]);
    }
    f.tube(brass, scroll, 0.017, 7);
    f.pin(brass, -1.043, 0.837, 0.076, 0.037);
  }
});
const binding = ornament('canopy-binding', 3.002, 0.684, 0.412, 15, (f) => {
  f.block(iron, [0, 0.094, 0], [2.981, 0.175, 0.045]);
  f.block(tone, [0, 0.015, 0], [2.99, 0.03, 0.187]);
  f.block(shade, [0, 0.267, 0], [2.999, 0.161, 0.196]);
  f.block(iron, [0, 0.363, -0.026], [2.997, 0.127, 0.046]);
  for (const s of sides) {
    f.block(tone, [0, 0.37 + s * 0.064, 0], [2.998, 0.026, 0.171]);
    if (f.near) f.block(brushed, [s * 1.407, 0.368, 0.023], [0.161, 0.187, 0.038]);
    if (f.near) for (const a of sides) f.pin(nickel, s * 1.411, 0.342 + a * 0.029, 0.054, 0.013);
  }
});
const lace = ornament('canopy-lace', 3, 0.685, 0.243, 17, (f) => {
  f.block(tone, [0, 0.431, 0], [2.998, 0.216, 0.16], 0.011);
  f.block(ecru, [0, 0.534, 0.011], [2.998, 0.031, 0.18]);
  f.block(brass, [0, 0.023, 0], [2.992, 0.046, 0.043]);
  f.block(shade, [0, 0.304, 0], [2.997, 0.071, 0.204], 0.016);
  for (let i = 0; i < 4; i++) {
    const x = -1.125 + i * 0.75;
    const arc: V[] = [];
    for (let j = 0; j <= 12; j++) {
      const a = (j * PI) / 12;
      arc.push([x - 0.359 * cos(a), 0.245 - 0.19 * sin(a), 0]);
    }
    f.tube(ecru, arc, 0.019, f.near ? 8 : 4);
    f.block(tone, [x, 0.157, 0], [0.03, 0.226, 0.031]);
    if (f.near) {
      f.oval(brass, [x, 0.115, 0], [0.048, 0.053, 0.041], 9, 5);
      for (const s of sides) f.block(ecru, [x + s * 0.195, 0.177, 0], [0.017, 0.164, 0.018]);
    }
    f.oval(amber, [x, 0.409, 0.079], [0.043, 0.043, 0.039], f.near ? 9 : 5, 5);
  }
});
const facing = ornament('canopy-gutter', 3, 0.724, 0.439, 20, (f) => {
  f.block(shade, [0, 0.417, -0.044], [2.996, 0.474, 0.097], 0.015);
  f.block(tone, [0, 0.44, 0.016], [2.994, 0.36, 0.074], 0.009);
  f.block(iron, [0, 0.636, 0.014], [2.999, 0.092, 0.191], 0.014);
  f.block(brushed, [0, 0.204, 0.032], [2.999, 0.063, 0.174], 0.006);
  f.block(ecru, [0, 0.32, 0.063], [2.994, 0.052, 0.021]);
  f.block(iron, [0, 0.122, 0.015], [2.98, 0.236, 0.032]);
  f.block(nickel, [0, 0.017, 0.054], [2.971, 0.034, 0.121]);
  // Split folded gutter, drip edge, hangers, pressed splice.
  if (f.near) {
    f.block(iron, [0, 0.082, 0.116], [2.996, 0.017, 0.156]);
    f.block(nickel, [0, 0.126, 0.182], [2.994, 0.089, 0.023]);
    for (let j = 0; j < 3; j++) {
      f.block(iron, [j - 1, 0.078, 0.116], [0.046, 0.039, 0.191]);
      f.block(nickel, [j - 1, 0.126, 0.204], [0.042, 0.12, 0.018]);
    }
    f.block(brushed, [-1.431, 0.494, 0.061], [0.075, 0.196, 0.018]);
    for (const k of sides) f.pin(iron, -1.43, 0.489 + 0.063 * k, 0.074, 0.013);
  }
});
const soffit = (wood: boolean) =>
  ornament('canopy-' + (wood ? 'beading' : 'profile'), 3.201, 0.421, 3.201, 17, (f) => {
    const stock = wood ? timber(0x957451) : coated(0.91);
    f.block(shade, [0, 0.141, 0], [3.2, 0.107, 3.2]);
    if (f.near) {
      const n = wood ? 16 : 12;
      for (let i = 0; i < n; i++) {
        const w = 3.2 / n;
        const c = wood ? timber(i % 3 === 1 ? 0x94765a : i % 3 === 2 ? 0x917057 : 0x86664e) : stock;
        f.block(c, [(i + 0.5 - n * 0.5) * w, 0.08, 0], [w - 0.011, 0.052, 3.199], 0.008);
      }
    } else f.block(stock, [0, 0.083, 0], [3.19, 0.041, 3.18]);
    f.block(wood ? timber(0x524235) : iron, [0, 0.029, 1.529], [3.2, 0.058, 0.102], 0.005);
  });
const finial = ornament('canopy-finial', 3.2, 3.527, 3.2, 32, (f) => {
  f.lathe(
    tone,
    [0, 0, 0],
    1,
    [
      [0, 1.425],
      [0.173, 1.426],
      [0.202, 1.164],
      [0.977, 1.158],
      [1.089, 1.451],
      [1.213, 1.517],
      [1.441, 1.231],
      [1.893, 0.582],
      [2.523, 0.126],
      [2.696, 0.093],
    ],
    f.near ? 32 : 16,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6,
      at = (r: number, y: number): V => [r * sin(a), y, r * cos(a)];
    const span = [at(1.471, 1.232), at(1.239, 1.451), at(0.589, 1.912), at(0.131, 2.53)];
    f.tube(brass, span, 0.023, f.near ? 8 : 4);
    f.tube(ecru, [at(1.193, 0.188), at(1.193, 1.029)], 0.051, f.near ? 8 : 5);
    const l = a + PI / 12;
    const q = f.near ? 8 : 4;
    f.oval(amber, [1.182 * sin(l), 0.662, 1.182 * cos(l)], [0.139, 0.216, 0.139], q, 5);
  }
  f.lathe(
    brass,
    [0, 2.56, 0],
    1,
    [
      [0, 0.117],
      [0.477, 0.063],
      [0.936, 0.018],
    ],
    12,
  );
  f.oval(brass, [0, 2.872, 0], [0.217, 0.217, 0.217], 16, 9);
});
const shedPost = post(false),
  resortPost = post(true),
  board = soffit(true),
  metal = soffit(false);
export const canopyParts = [
  shedPost,
  resortPost,
  corbel,
  binding,
  lace,
  facing,
  board,
  metal,
  finial,
];

export function buildCanopy(stock: Stock, roof: OpenRoof) {
  const { x, z, x1, z1, y, colour, lv, kind } = roof,
    w = x1 - x,
    d = z1 - z;
  if (kind === 'station') return transitShed(stock, roof, shedPost);
  const base = STOREY * lv,
    h = y - base;
  const pier = kind === 'pier',
    band = kind === 'band',
    park = pier || band;
  const stop = kind === 'stop',
    rail = kind === 'loading';
  function put(
    bp: SurfaceBlueprint,
    c: number,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ) {
    stock.place(surfaceModel(bp), trs(x, y, z, 0, yaw, 0, sx, sy, sz), c);
  }
  const width = ceil(w / 4.51),
    depth = ceil(d / 4.51);
  const edging = kind === 'pumps' ? colour : mixPaint(colour, 0x26271e, 0.189);
  for (let i = 0; i < width; i++)
    for (let j = 0; j < depth; j++) {
      put(
        park ? board : metal,
        park ? 0x6b523e : 0x716d62,
        x + ((i + 0.5) * w) / width,
        y - 0.177,
        z + ((j + 0.5) * d) / depth,
        0,
        w / (3.2 * width),
        stop ? 0.57 : 1,
        d / (3.2 * depth),
      );
    }
  function run(
    ax: number,
    az: number,
    distance: number,
    angle: number,
    style: SurfaceBlueprint,
    top: number,
    k = 1,
    scale = 0.35,
  ) {
    const pieces = max(1, round(distance / 3.92));
    for (let i = 0; i < pieces; i++) {
      const t = (distance * (i + 0.5)) / pieces;
      put(
        style,
        edging,
        ax + t * cos(angle),
        top,
        az - t * sin(angle),
        angle,
        distance / pieces / 3,
        k,
        scale,
      );
    }
  }
  const height = stop ? 0.662 : 1;
  for (let s of sides) {
    const ax = s === 1 ? x : x1,
      az = s === 1 ? z1 : z;
    const front = park ? lace : facing;
    const yp = park ? y - 0.382 : y - 0.211 * height;
    run(ax - 0.151 * s, az + 0.194 * s, w + 0.304, s === 1 ? 0 : PI, front, yp, height, 1);
    run(ax - 0.194 * s, az + 0.151 * s, d + 0.304, PI * 0.5 * s, front, yp, height, 1);
  }
  const h0 = stop ? 0.342 : 1;
  for (const [xx, zz] of roof.posts) {
    put(park ? resortPost : shedPost, colour, xx, base, zz, 0, h0, h / 4, h0);
    for (const angle of [xx > x + w * 0.5 ? PI : 0, zz > z + d * 0.5 ? PI * 0.5 : -PI * 0.5]) {
      const scale = stop ? 0.38 : 1;
      if (park)
        put(corbel, colour, xx + 1.046 * cos(angle), y - 1.321, zz - 1.046 * sin(angle), angle);
      else
        put(
          binding,
          colour,
          xx + 1.391 * scale * cos(angle),
          y - 0.52 * scale,
          zz - 1.391 * scale * sin(angle),
          angle,
          scale,
          scale,
          1,
        );
    }
  }
  const n = max(1, round(w / (park ? 5 : 7.2)));
  const truss = girderSet[5];
  if (!stop)
    for (let j = 0; j <= n; j++) {
      const a = x + 0.277 + ((w - 0.554) * j) / n;
      run(a, z + 0.183, d - 0.366, -PI * 0.5, truss, y - 0.546, 1, 1);
    }
  if (!stop)
    for (const k of [z + 0.219, z1 - 0.219]) {
      run(x, k, w, 0, binding, y - 0.558, 1, 0.894);
    }
  if (rail || park)
    for (const k of [z + d * 0.25, z + d * 0.75]) {
      run(x, k, w, 0, binding, y - 0.613, 1, 1);
    }
  if (park) {
    for (let j = 0; j < 4; j++) {
      const sx = (j % 2 ? d : w) / 20,
        sz = (j % 2 ? w : d) / 20;
      put(
        pitch,
        colour,
        (x + x1) / 2,
        y + 0.137,
        (z + z1) / 2,
        j * PI * 0.5,
        sx,
        band ? 1 : 0.61,
        sz,
      );
    }
  }
  // All four lower supports here would stand in playable space. Seat the
  // trusses in the perimeter wall and in the stair stringer. The far end
  // bears on the columns centred within the existing fence line.
  if (band) {
    const underside = base - 0.301;
    for (const a of [x + 0.326, x + w * 0.518, x1 - 0.343]) {
      run(a, z - 2.078, d + 1.976, -PI * 0.5, girderSet[1], underside - 0.923, 1, 1);
      put(shedPost, edging, a, base - STOREY, z - 1.983, 0, 1.511, (STOREY - 0.309) / 4, 1.055);
    }
    for (const k of [z + 0.33, z + d * 0.533, z1 - 0.289]) {
      run(x + 0.071, k, w + 2.209, 0, girderSet[1], underside - 0.969, 1, 1);
      put(shedPost, edging, x1 + 2.18, base - STOREY, k, 0, 1.524, (STOREY - 0.3) / 4, 1.437);
      put(corbel, edging, x1 + 1.134, underside - 1.551, k, PI, 1, 1, 2.1);
    }
    // Red oxide fascia beside the concrete slab, below the rail.
    run(x - 0.04, z1 + 0.082, 1.987, 0, lace, base - 0.587, 1, 1);
    run(x + 8.041, z1 + 0.082, w - 8.021, 0, lace, base - 0.587, 1, 1);
    run(x - 0.085, z, d, -PI * 0.5, lace, base - 0.587, 1, 1);
  }
  if (band) put(finial, colour, (x + x1) / 2, y + 2.212, (z + z1) / 2);
}

// One triangular pitch of a standing-seam roof, from the eave towards
// the central lantern. Galvanised seams taper along each hip.
export const pitch = ornament('canopy-pitch', 20.74, 2.473, 10.522, 41, (f) => {
  const col: Paint = [0x4a6560, M.oxide];
  const width = 10.267;
  const at = (u: number, v: number): V => [
    width * u * (1 - 0.991 * v),
    0.058 + 2.249 * v,
    width * (1 - v),
  ];
  f.surface(col, 4, 1, (u, v) => at(2 * u - 1, v));
  const count = f.near ? 36 : 19;
  for (let j = 0; j <= count; j++) {
    const u = (2 * j) / count - 1;
    const side = j === 0 || j === count;
    const p = at(u, 0),
      q = at(u, 0.962);
    f.tube(side ? brass : shade, [p, q], side ? 0.055 : 0.023, f.near ? 7 : 4);
  }
  f.block(tone, [0, 0.081, width - 0.116], [width * 2, 0.162, 0.181]);
});

canopyParts.push(pitch);
