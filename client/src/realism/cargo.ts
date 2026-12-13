// The blocked exit is the rest of Lou's load. Work in the local frame
// of the gate, +Z into the tunnel. Nothing here participates in Level's
// solid tests. Nine individually moving loads share the door event.
import type { Door } from '../../../shared/level';
import { TILE, CEIL_H, STOREY } from '../../../shared/constants';
import { Forge, M, mixPaint, tint, type V, type Paint } from './forge';
import { canvas, weave } from './garments';
import { cushion } from './linen';
import { seedStream } from './grain';
import { letter } from './lettering';

const { sin, cos, exp, PI, abs, min, max } = Math;
const covers = [0xaba697, 0x999f9c, 0xc1b29e, 0xbaa988, 0x7b8381, 0xc7beab, 0x817568];
const tapes = [0x405e62, 0x645466, 0x824734, 0x393837, 0x99774a];
const tethers = [0xbf5823, 0xb68539, 0x8e5833, 0x796f43, 0xa44821];
const steel: Paint = [0x978773, M.steel];

export function portal(d: Door) {
  const width = d.x1 + 1 - d.x0,
    length = d.z1 + 1 - d.z0;
  const span = TILE * max(width, length),
    depth = TILE * min(width, length);
  const count = max(1, Math.round(span / 2.07));
  return {
    x: (d.x0 + d.x1 + 1) * TILE * 0.5,
    y: (d.lv ?? 0) * STOREY,
    z: (d.z0 + d.z1 + 1) * TILE * 0.5,
    yaw: width < length ? -90 : 0,
    span,
    depth,
    count,
    slot: span / count,
  };
}
type Portal = ReturnType<typeof portal>;

// Trace the edge of the ticking. Dense rows at the two rolled welts
// give them their own shadow and avoid a second shell or alpha cutout.
const welt = [
  [-0.5, -0.043, 0.37],
  [-0.474, -0.011, 0.662],
  [-0.432, 0.009, 0.85],
  [-0.381, 0.004, 0.717],
  [-0.32, -0.005, 0.846],
  [0.058, 0.004, 1],
  [0.323, -0.003, 0.973],
  [0.38, 0.003, 0.913],
  [0.425, 0.012, 1.022],
  [0.472, -0.002, 0.811],
  [0.5, -0.041, 0.426],
];
const bell = (x: number) => exp(-x * x);
function bedding(
  stage: Forge,
  salt: number,
  front: number,
  y0: number,
  w: number,
  h: number,
  d: number,
  angle: number,
  upright: boolean,
  col: number,
  trim: number,
  stock: boolean,
) {
  const f = new Forge(),
    c = cos(angle),
    s = sin(angle);
  const seam = mixPaint(col, trim, 0.85);
  const number = 12,
    sides = number * 4;
  const boundary = (j: number, k: number): V => {
    // Three samples through each corner. Spread the others over the
    // long faces so the ticking can sag independently of the springs.
    const [y, delta] = welt[k];
    const side = Math.floor(j / number),
      i = j % number;
    const rx = (side % 2 ? d : w) * 0.5 + delta,
      rz = (side % 2 ? w : d) * 0.5 + delta;
    const u = i / (number - 3);
    const r = 0.089;
    const a = max(0, u - 1) * PI * 1.5;
    let x = (rx - r) * (min(1, u) * 2 - 1) + r * sin(a),
      z = rz - r + r * cos(a);
    const wave = 0.48 * sin(14 * x + salt + side * 3) + 0.52 * cos(6 * x - salt * 1.869);
    z += 0.026 * wave * (1 - 3.96 * y * y) + 0.011 * sin(x * 8 + salt);
    const left = bell((x + 0.58) / 0.088),
      right = bell((x - 0.58) / 0.088);
    const dent = (left + right) * (side % 2 === 0 ? 0.017 : 0);
    z -= dent;
    const level =
      h * y +
      (0.014 + 0.009 * sin(1.64 * salt)) * cos(x * 3 + side + salt) +
      0.007 * wave +
      0.026 * y * (0.13 - wave);
    return side === 0
      ? [x, level, z]
      : side === 1
        ? [z, level, -x]
        : side === 2
          ? [-x, level, -z]
          : [-z, level, x];
  };
  f.surface(
    (_u, _v, i, j) => {
      const edge = j === 2 || j === 3 || j === 7 || j === 8;
      const mark = j === 5 && stock;
      const dye = edge ? seam : mark ? mixPaint(col, trim, 0.684) : col;
      const damp = bell((i - 3.74 - 0.214 * j - 1.43 * cos(salt * 3)) / 1.86);
      const rust = mixPaint(dye, 0x653e29, 0.53 * damp);
      return weave(tint(rust, welt[j][2] * (0.975 + 0.079 * sin(i * 8 + salt) - 0.113 * damp)));
    },
    sides,
    welt.length - 1,
    (_u, _v, i, j) => boundary(i, j),
    { loop: true },
  );
  for (const k of [0, welt.length - 1]) {
    // The lid is seen between adjacent layers. Close it with a slightly
    // domed centre and align the perimeter with the actual rolled edge.
    const sign = k === 0 ? -1 : 1;
    const centre = f.vertex(
      [0, (h * 0.5 + 0.021) * sign, 0],
      [0, sign, 0],
      canvas(tint(col, 0.91)),
    );
    for (let i = 0; i < sides; i++)
      f.tri(centre, k * sides + i, k * sides + ((i + 1) % sides), !(sign > 0));
  }
  if (upright) {
    // Creases pulled into the capitals of a diamond stitch, with an
    // occasional depression much deeper than the rest.
    const at = (x: number, z: number): V => {
      const q = sin(2.5 * PI * x) * cos(3.5 * PI * z);
      const quilt = abs(q) ** 4;
      const border = max(0, (1 - x * x) * (1 - z * z)) ** 0.42;
      return [
        x * (w * 0.5 - 0.037),
        h * 0.5 + 0.015 + (0.058 - 0.061 * quilt + 0.008 * sin(13 * x + 3 * z + salt)) * border,
        z * (d * 0.5 - 0.037),
      ];
    };
    f.surface(
      (u, v) => {
        const a = sin(5 * PI * (u - 0.5)) * cos(7 * PI * (v - 0.5));
        const water =
          bell((u - 0.75 - 0.06 * sin(v * 11 + salt)) / 0.189) * bell((v - 0.831) / 0.172);
        return weave(
          tint(mixPaint(col, 0x814a2f, water * 0.52), 0.948 - 0.326 * a ** 4 + 0.081 * cos(49 * v)),
        );
      },
      30,
      28,
      (u, v) => at(2 * u - 1, 2 * v - 1),
      { reverse: true },
    );
    for (let j = -3; j <= 3; j++)
      for (let i = -2; i <= 2; i++) {
        const x = (i + (j % 2 ? 0.5 : -0.5)) * 0.4;
        if (abs(x) > 0.97) continue;
        const p = at(x, j / 3.5);
        f.oval(canvas(trim), [p[0], p[1] + 0.007, p[2]], [0.019, 0.012, 0.019], 6, 3);
      }
  } else if (stock) {
    for (const x of [-0.32, 0.34]) {
      const loop: V[] = [];
      for (let j = 0; j <= 10; j++) {
        const u = j / 10;
        loop.push([
          x + 0.294 * (u - 0.5),
          -0.018 - 0.013 * sin(u * PI),
          d * 0.5 - 0.017 + 0.073 * sin(PI * u) ** 0.54,
        ]);
      }
      f.tube(canvas(trim), loop, 0.009, 5);
    }
  }
  const rotate = ([x, y, z]: V): V =>
    upright ? [c * x + s * y, -z, c * y - s * x] : [c * x + s * z, y, c * z - s * x];
  stage.place(
    f.g,
    (p) => {
      const [x, y, z] = rotate(p);
      return [x, y0 + y, z + front];
    },
    rotate,
  );
}

// Frayed webbing is taut over the largest bulge. A short loose end
// falls from the ratchet. The paper manifest stays under the tensioner.
function tie(
  f: Forge,
  x: number,
  height: number,
  z: number,
  slant: number,
  dye: number,
  j: number,
) {
  const strap = canvas(dye),
    dark = canvas(tint(dye, 0.38));
  const at = (w: number, h: number): V => [
    x + slant * h + w,
    h,
    z + 0.013 * sin(h * 4.9 + j) + 0.031 * sin(h * 1.38),
  ];
  f.surface(
    (_u, _v, i) => (i === 1 || i === 5 ? dark : strap),
    6,
    23,
    (u, v) => at(0.076 * (u - 0.5), height * v),
  );
  const level = height * (0.334 + 0.04 * (j % 6)),
    [px, py, pz] = at(0, level);
  for (const s of [-1, 1]) {
    f.block(steel, [px + s * 0.043, py, pz + 0.019], [0.016, 0.19, 0.038], 0.004);
    f.block(steel, [px, py + 0.082 * s, pz + 0.017], [0.103, 0.022, 0.047], 0.004);
    f.oval(
      [0x57483a, M.rust],
      [px + s * 0.051, py - 0.021, pz + 0.021],
      [0.009, 0.014, 0.014],
      7,
      4,
    );
  }
  f.block([0x383031, M.steel], [px, py + 0.036, pz + 0.037], [0.082, 0.044, 0.024], 0.006);
  f.surface(
    strap,
    3,
    16,
    (u, v) => [
      px + (u - 0.5) * 0.064 + 0.073 * v + 0.053 * sin(v * 6.71),
      py - 0.689 * v + 0.022 * v * (u - 0.5),
      pz + 0.029 + 0.029 * v - 0.011 * sin(17 * v) + 0.019 * (u - 0.5),
    ],
    { reverse: true },
  );
  if (j % 3 !== 1) {
    const q = at(0, level + 0.327);
    f.block([0xd3c7ab, M.paper], [q[0] - 0.091, q[1], q[2] - 0.006], [0.247, 0.185, 0.005]);
    letter(
      f,
      [0x242828, M.dye],
      String(52 + j),
      [q[0] - 0.13, q[1] + 0.019, q[2] - 0.002],
      [1, 0, 0],
      [0, 1, 0],
      0.065,
    );
    for (let k = 0; k < 18; k++) {
      const w = 0.002 + 0.004 * (0.5 + 0.5 * sin(k * 4.8));
      f.block(
        [0x38332a, M.dye],
        [q[0] - 0.19 + k * 0.0072, q[1] - 0.054, q[2] - 0.002],
        [w, 0.021, 0.001],
      );
    }
  }
}

export function consignment(frame: Portal, i: number) {
  const f = new Forge(),
    r = seedStream(4589 + i * 9741);
  const w = frame.slot - 0.104,
    maxZ = frame.depth * 0.5;
  const top = CEIL_H - (0.247 + 0.238 * r());
  const edge = i % 4 === 1 || i % 7 === 3;
  const col = covers[(i + 3) % covers.length];
  const trim = tapes[(i + 1) % tapes.length];
  // Continuous dark backing keeps even an oblique eye from mistaking
  // a shaft of daylight for a walkable opening inside a solid door.
  f.block(canvas(0x514937), [0, top * 0.5, -maxZ * 0.587], [frame.slot + 0.009, top, 0.17], 0.018);
  if (edge) {
    const t = top * 0.5;
    for (let j = 0; j < 2; j++) {
      for (let k = 0; k < 3; k++) {
        const z = (0.451 - 0.421 * k) * maxZ + 0.038 * r();
        bedding(
          f,
          1.8 * i + j + 7 * k,
          z,
          t * (j + 0.5),
          w - 0.014,
          0.389,
          t - 0.029,
          (r() - 0.5) * 0.11,
          true,
          k ? covers[(i + j + k) % covers.length] : col,
          trim,
          false,
        );
      }
    }
  } else {
    const layers = 9 + Math.floor(5 * r()),
      delta = top / layers;
    const wobbles = Array.from({ length: layers + 1 }, (_, j) =>
      j > 0 && j < layers ? (r() - 0.5) * delta * 0.25 : 0,
    );
    for (let j = 0; j < layers; j++) {
      const h = delta + wobbles[j + 1] - wobbles[j];
      const old = r() < 0.31;
      const cover = old ? covers[Math.floor(covers.length * r())] : col;
      const tape = old ? tapes[Math.floor(tapes.length * r())] : trim;
      bedding(
        f,
        4 * i + 1.7 * j,
        maxZ * (r() - 0.5) * 0.089,
        (j + 0.5) * delta + (wobbles[j] + wobbles[j + 1]) * 0.5,
        w - 0.026,
        h + 0.012,
        maxZ * (1.538 + 0.079 * r()),
        (r() - 0.5) * 0.117,
        false,
        tint(cover, 0.744 + 0.259 * r()),
        tape,
        j % 3 !== 0,
      );
    }
    if (i % 2 === 0)
      cushion(
        f,
        0xb7aea0,
        [0.22, top + 0.069, 0.41],
        [1.136, 0.32, 0.645],
        0.493 * i,
        0.093,
        i,
        0,
        true,
      );
  }
  const z = maxZ * (edge ? 0.86 : 0.859);
  const colour = tethers[(i * 3) % tethers.length];
  for (const side of [-1, 1]) {
    const baseX = w * (0.265 + 0.044 * r()) * side;
    const bias = 0.012 + 0.027 * r();
    const start = baseX - bias * top * 0.5;
    tie(f, start, top, z, bias, colour, i * 2 + (side + 1) / 2);
    f.block(
      canvas(colour),
      [start + bias * top, top + 0.013, -0.043],
      [0.075, 0.018, 2 * z + 0.081],
    );
  }
  // Keep the textile fringe inside the blocked cells. A soft load
  // can touch the deck, but never protrude through its underside.
  const points = f.g.pos;
  for (let j = 0; j < points.length; j += 3) {
    points[j] = max(-frame.slot * 0.5, min(frame.slot * 0.5, points[j]));
    if (points[j + 1] < 0.071) points[j + 1] = 0.071 * exp((points[j + 1] - 0.071) / 0.071);
    if (points[j + 2] > maxZ - 0.048)
      points[j + 2] = maxZ - 0.048 * exp(-(points[j + 2] - (maxZ - 0.048)) / 0.048);
  }
  return f.orient().g;
}

// The load breaks toward the downhill side. Slide the base, tip the
// weight over it and let adjacent bundles follow slightly out of phase.
// Preserve the time by which the original obstacle cleared the exit.
export function dislodge(i: number, p: number) {
  const wave = 0.118 * (0.5 + 0.5 * sin(i * 2.17));
  const t = max(0, min(1, (p - wave) / (1 - wave)));
  const fall = t * t;
  return {
    up: -fall * CEIL_H,
    drift: sin(i * 3.47) * fall * 0.85,
    back: -fall * (0.69 + 0.37 * cos(i * 4.72)),
    tip: -t * (12 + 13 * fall),
    roll: sin(3 * i + 1) * (15 * t + 0.41 * sin(17 * t)),
    turn: cos(i * 7.74) * 17 * fall,
  };
}
