import { hash2 } from '../../../shared/level';
import { type Stock } from '../realism/stock';
import { sampler } from '../realism/profile';
import { trs } from '../geo';
import { spec, form, Construction, furnish, type Placement, along, surfaceModel } from './surfaces';

import { Forge, M, tint, mul, unit, dot, type Point, type Paint, type V } from '../realism/forge';
import { sides } from '../realism/supply';

const { sin, cos, abs, floor, min, max, PI } = Math;

type Split = [normal: V, distance: number];
const shade = (albedo: number): Paint => [tint(0xffffff, albedo), M.rock];

// Intersect radial rays with an irregular convex core cropped by dominant
// cleavage planes and two families of joints. The blend radius of the
// half-spaces controls weathering. Deform that field at finer scales before
// fitting it back to the authored collision envelope.
export function fracture(
  f: Construction,
  c: Paint,
  p: Point,
  size: Point,
  seed: number,
  seg: number,
  rounding = 0.083,
) {
  const R = sampler(seed);
  const split: Split[] = [];
  const seam = R() * 2 * PI,
    tilt = R() - 0.49;
  for (let i = 0; i < 7; i++) {
    const a = seam + i * 2.41;
    const t = i < 2 ? (i ? -0.34 : 0.37) : 0.07;
    split.push([unit([cos(a), t + R() * 0.55 - 0.22, sin(a)]), 0.71 + 0.218 * R()]);
  }
  split.push([unit([tilt * 0.537, 1, -0.11 + R() * 0.23]), 0.748]);
  split.push([unit([-0.136, -1, 0.039]), 0.681]);
  for (let i = 0; i < 11; i++) {
    const a = seam + 2.4 * i;
    split.push([
      unit([sin(a), (0.53 + 0.78 * R()) * (i % 2 ? 1 : -1), cos(a)]),
      0.741 + 0.241 * R(),
    ]);
  }
  const radius = (p: V) => {
    let density = 0.691;
    for (let i = 0; i < split.length; i++) {
      const [n, d] = split[i];
      const w = dot(n, p) / d;
      const s = max(0, rounding - abs(density - w)) / rounding;
      density = max(density, w) + s * s * rounding * 0.25;
    }
    const [x, y, z] = p;
    const bed = sin(y * 19 + x * 4 + cos(z * 5.4) + seam);
    const breakage =
      0.032 * sin(6 * x + 13 * z + seed) * sin(y * 8.31 + x * 0.917) +
      0.049 * sin(7.43 * y + 4 * z) * cos(x * 9.4 + seam) +
      0.014 * sin(22 * z - 4 * y + 4 * x) * cos(19 * x + 9 * y + 15 * z) +
      0.021 * bed * bed * bed;
    return 1 / (density + breakage);
  };
  const scratch = new Forge(),
    g = scratch.g;
  const lo: V = [1e4, 1e4, 1e4],
    hi: V = [-1e4, -1e4, -1e4];
  const joins = new Map<number, number[]>();
  for (let i = 0; i < 3; i++)
    for (const side of sides) {
      const j = (i + 1) % 3,
        k = (i + 2) % 3;
      const basis = (u: number, v: number) => {
        const a: V = [0, 0, 0];
        a[i] = side;
        a[j] = side * (u * 2 - 1);
        a[k] = v * 2 - 1;
        const n = unit(a);
        return mul(n, radius(n));
      };
      const start = scratch.surface(c, seg, seg, (u, v) => {
        const a = basis(u, v);
        for (let axis = 0; axis < 3; axis++) {
          lo[axis] = min(lo[axis], a[axis]);
          hi[axis] = max(hi[axis], a[axis]);
        }
        return a;
      });
      for (let u = 0; u <= seg; u++)
        for (let v = 0; v <= seg; v++) {
          if (u && u !== seg && v && v !== seg) continue;
          const offset = start + v * (seg + 1) + u;
          const x: V = [0, 0, 0];
          x[i] = side * seg;
          x[j] = (2 * u - seg) * side;
          x[k] = 2 * v - seg;
          const key = x[0] * 65536 + x[1] * 256 + x[2];
          let bucket = joins.get(key);
          if (!bucket) joins.set(key, (bucket = []));
          bucket.push(offset);
        }
    }
  // Weld normals on the six sampling grids before nonuniform scaling.
  for (const group of joins.values()) {
    const n: V = [0, 0, 0];
    for (const b of group) for (let j = 0; j < 3; j++) n[j] += g.nor[b * 3 + j];
    const normal = unit(n);
    for (const b of group) for (let j = 0; j < 3; j++) g.nor[b * 3 + j] = normal[j];
  }
  const scale = size.map((d, j) => d / (hi[j] - lo[j]));
  for (let i = 0; i < g.pos.length; i += 3) {
    const n: V = [0, 0, 0];
    for (let j = 0; j < 3; j++) {
      g.pos[i + j] = p[j] + scale[j] * (g.pos[i + j] - lo[j]) - (j === 1 ? 0 : 0.5 * size[j]);
      n[j] = g.nor[i + j] / scale[j];
    }
    // The ground buries the lower slope. Compress its height and
    // transform the normals by the inverse derivative of that compression.
    const t = (g.pos[i + 1] - p[1]) / size[1];
    g.pos[i + 1] = p[1] + size[1] * (0.042 * t + 0.958 * t * t * (1.74 - 0.74 * t));
    n[1] /= 0.042 + 0.958 * t * (3.48 - 2.22 * t);
    const nn = unit(n);
    for (let j = 0; j < 3; j++) g.nor[i + j] = nn[j];
  }
  f.put(scratch.orient().g, [0, 0, 0]);
}

function talus(f: Construction, k: number) {
  const R = sampler(107 + k * 1751),
    main = 0.879 + 0.109 * R();
  fracture(
    f,
    shade(0.966),
    [-0.091, 0, -0.096],
    [1.784, 1.55, 1.75],
    781 + k * 73,
    f.near ? 30 : 6,
    k === 3 ? 0.291 : 0.082,
  );
  const a = k * 2.41;
  for (let i = 0; i < 5; i++) {
    const b = a + i * 2.37;
    const h = (i === 0 ? 1.02 : 0.23 + 0.41 * R()) * main;
    const w = 0.53 + 0.194 * R(),
      d = 0.38 + 0.331 * R();
    fracture(
      f,
      shade(0.83 + 0.17 * R()),
      [cos(b) * (0.95 - w * 0.5), 0, sin(b) * (0.946 - d * 0.5)],
      [w, h, d],
      517 + k * 61 + i * 11,
      f.near ? 11 : 3,
      0.12,
    );
  }
  if (f.near)
    for (let j = 0; j < 17; j++) {
      const b = a + j * 2.4;
      const d = 0.032 + 0.181 * R();
      const radius = 0.69 + 0.261 * R();
      fracture(
        f,
        shade(0.61 + 0.36 * R()),
        [sin(b) * radius, 0, cos(b) * radius],
        [d, d * (0.33 + 0.51 * R()), d * 0.83],
        j + k * 541,
        3,
        0.141,
      );
    }
}
export function boulder(k: number) {
  return spec(
    'talus-' + k,
    ['rock'],
    { body: 0x858077 },
    13,
    form('fractures', [0, 0.775, 0], [2.13, 1.55, 2.13], (f) => talus(f, k)),
  );
}
export const stones = [0, 1, 2, 3].map(boulder);
export function gravel() {
  return spec(
    'gravel',
    [],
    { body: 0x978772 },
    8,
    form('grit', [0, 0.128, 0], [0.87, 0.256, 0.64], (f) => {
      const R = sampler(723);
      fracture(f, shade(0.93), [-0.086, 0, 0.034], [0.47, 0.256, 0.371], 87, f.near ? 8 : 3);
      for (let j = 0; j < (f.near ? 12 : 2); j++) {
        const a = j * 2.4,
          d = j === 0 ? 0.216 : 0.034 + R() * 0.084;
        fracture(
          f,
          shade(0.69 + 0.27 * R()),
          [0.29 * cos(a), 0, 0.213 * sin(a)],
          [d, d * 0.65, d * 0.87],
          j + 663,
          f.near ? 3 : 2,
          0.183,
        );
      }
    }),
  );
}
export function outcrop(place: Placement) {
  if (place.p.type !== 'rock' || place.p.look) return false;
  const a = along(place);
  const sand = a.p.color === 0xe8d098;
  const high = [0x625d50, 0x827c6b, 0x716958, 0x797368];
  const nx = a.len / 2,
    nz = a.wid / 2;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const t = hash2(a.p.x * 13 + i * 7, a.p.z * 7 + j * 13);
      const k = (floor(a.seed * 4) + i + j * 3) % 4;
      furnish(
        a,
        stones[sand ? 3 : k],
        sand ? 0xc1a776 : a.chapter === 'ch6a' ? 0x888379 : high[k],
        i * 2 + 1 - nx,
        j * 2 + 1 - nz,
        0,
        0.5 * PI * floor(t * 4),
        1,
        1,
        1,
      );
    }
  return true;
}

// Subvertical exposed rock. Successive beds share a direction of cleavage
// and are split by shallower cross joints. Cover the full height of a
// two-metre solid column and turn the periphery back into its supporting wall.
function cliff(f: Construction, k: number) {
  const R = sampler(k * 193 + 2311);
  const phase = 7.14 * R(),
    slant = k === 0 ? 0.13 : k === 2 ? 0.24 : -0.11;
  const h = k === 1 ? 0.91 : k === 2 ? 1.71 : 1.29;
  const fractureAt = (x: number, y: number) => {
    const rise =
      (x - slant * y) * 2.71 + phase * 0.43 + 0.181 * sin(8 * y + phase) + 0.203 * cos(4 * x);
    const joint =
      2.07 * y + slant * x + phase * 0.83 + 0.151 * cos(5.77 * x - 2 * y) + 0.071 * sin(14 * x);
    const bed = y * h + slant * x + 0.074 * sin(4.14 * x + phase) + phase;
    const cut = abs(sin(PI * bed)),
      ridge = abs(sin(PI * (rise * 0.59 + 0.131 * sin(joint))));
    const part =
      0.073 * sin(x * 8.12 + y * 2.64 + phase) * sin(y * 6.71 + phase * 0.91) +
      0.041 * sin(21 * x + 9 * y + phase) * sin(y * 17.2);
    const z = 0.191 + 0.068 * cut + 0.09 * ridge + part + 0.056 * sin(joint * 3.14);
    return z - 0.201 * (1 - cut) ** 3 - 0.172 * (1 - ridge) ** 2 - 0.041 * abs(sin(17.73 * joint));
  };
  const nx = f.near ? 31 : 9,
    ny = f.near ? 46 : 12;
  f.surface(
    (u, v) => {
      const z = fractureAt(u * 2 - 1, v * 3);
      return shade(0.708 + 0.631 * max(0, z) + 0.069 * sin(11 * v + phase));
    },
    nx,
    ny,
    (u, v) => {
      const x = u * 2 - 1,
        y = v * 3,
        d = min(1, 10 * u, 10 * (1 - u), 16 * v, 16 * (1 - v));
      const z = fractureAt(x, y);
      const s = x * 1.31 + 0.146 * sin(y * 4.2 + phase) + 0.068 * cos(y * 9 + x);
      const m = y + 0.143 * (1 - x * x) * sin(8.1 * x + y + phase) * sin(PI * v);
      return [s, m, (1 - d) * -0.103 + d * z];
    },
  );
  // Projecting shelves break both the cut face and its silhouette at the
  // waterline. Sparse loose boulders gather where the two beds meet.
  for (let i = 0; i < 4; i++) {
    const w = 0.822 + R() * 0.77,
      h = 0.36 + 0.51 * R();
    const y = 0.597 * i + 0.216 * R();
    const x = (R() - 0.5) * (2.61 - w);
    fracture(
      f,
      shade(0.86 + 0.13 * R()),
      [x, y, -0.044],
      [w, h, 0.779 + R() * 0.28],
      k * 173 + i * 391,
      f.near ? 8 : 2,
      0.05,
    );
  }
}
export const strata = ['scarp', 'gneiss', 'shale', 'basalt'].map((id, k) =>
  spec(
    id,
    [],
    {},
    7,
    form('strata', [0, 1.5, 0], [3.16, 3, 1.3], (f) => cliff(f, k)),
  ),
);
export const ledge = spec(
  'bluff',
  [],
  {},
  8,
  form('cap', [0, 0.41, 0], [2.16, 0.82, 2.24], (f) => {
    fracture(f, shade(0.89), [0.17, 0, -0.146], [1.67, 0.814, 1.84], 731, f.near ? 14 : 4);
    fracture(f, shade(0.82), [-0.512, 0, 0.19], [0.963, 0.673, 1.547], 392, f.near ? 8 : 3);
    fracture(f, shade(0.94), [0.416, 0, 0.531], [1.178, 0.343, 0.96], 1841, f.near ? 7 : 2);
  }),
);
export const bluff = surfaceModel(ledge);
const outcrops = strata.map((bp) => surfaceModel(bp));
export function cliffFace(
  stock: Pick<Stock, 'place'>,
  x: number,
  z: number,
  y: number,
  yaw: number,
  h: number,
  seed: number,
  coast: boolean,
  shallow: boolean,
  high = false,
) {
  // Tall cuttings have several overlapping beds. A shared dip across
  // a run breaks up the silhouette without changing its top or toe.
  const dip = high ? 0.57 * sin(0.372 * x + 0.424 * z) + 0.43 * cos(0.17 * x - 0.133 * z) : 0;
  const n = max(1, Math.round(h / (3.63 + dip * 0.863 + (high ? seed - 0.51 : 0)))),
    dt = h / n;
  for (let i = 0; i < n; i++) {
    const t = hash2(x * 7 + i * 13 + 24, z * 13 + i * 5 + 29);
    const k = floor(t * 4) % 4;
    if (high) {
      const bias = hash2(x * 17 + 3 * i + 31, z * 9 + 29 * i);
      const lean = hash2(x * 2 + 51 * i, z * 6 + 87);
      const bed = 0.469 * sin(x * 0.71 + z * 0.46 + i) + 0.531 * dip;
      const lower = i === 0 ? 0 : dt * max(0.18, i - 0.424 + 0.324 * bed - 0.191 * bias);
      const upper = i === n - 1 ? h : dt * min(n, i + 1.306 + 0.184 * dip + 0.157 * lean);
      const roll = 0.154 * bed + 0.195 * (bias - 0.5);
      const across = 1.054 + 0.492 * lean;
      const pad = abs(sin(roll)) * 1.55 * across;
      const depth = shallow && i === 0 ? 0.391 + 0.18 * bias : 0.473 + 0.65 * lean + 0.25 * bed;
      const shift = roll * 0.43 * (upper - lower) + 0.32 * (t - 0.5);
      stock.place(
        outcrops[k],
        trs(
          x + cos(yaw) * shift,
          y + lower + pad,
          z - sin(yaw) * shift,
          0,
          yaw,
          roll,
          across,
          (upper - lower - 2 * pad) / 3,
          depth,
        ),
        tint(
          dip > 0.4 ? 0x867d6c : bed < -0.51 ? 0x737066 : 0x797467,
          0.824 + 0.205 * bias + 0.104 * lean,
        ),
      );
      continue;
    }
    const rgb = coast ? 0xb1a189 : seed < 0.427 ? 0x797567 : 0x81786c;
    const d = shallow ? 0.416 + 0.16 * t : 0.86 + 0.49 * t;
    const lower = i === 0 ? 0 : dt * (i - 0.207 - 0.28 * seed);
    const ceil = i === n - 1 ? h : dt * (i + 1.148 + 0.221 * t);
    stock.place(
      outcrops[k],
      trs(x, y + lower, z, 0, yaw, 0, 0.96 + 0.16 * t, (ceil - lower) / 3, d),
      tint(rgb, 0.91 + 0.167 * t),
    );
  }
}
