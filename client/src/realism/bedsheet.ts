// Hospital cotton. A continuous surface from the centre of the sheet
// to every edge, with the same topology, irregularities and stains in
// flight and on landing. Distances are in metres in the wearer's frame.
import { M, ease, clamp, mixPaint, tint, tau } from './forge';
const { PI, cos, sin, min, max, exp, abs, sqrt, ceil, pow } = Math;
const columns = 60,
  rows = 32;
const count = columns * rows + 1;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const bell = (n: number) => exp(-n * n);
const radials = Array.from({ length: columns }, (_, i) => {
  const a = (i * tau) / columns,
    x = sin(a),
    z = -cos(a);
  // A nearly square cut with four much longer falls at the corners.
  const length = pow(abs(x) ** 8 + abs(z) ** 8, -0.125);
  return {
    a,
    x,
    z,
    length,
    pleat: cos(14 * a) + 0.52 * sin(27 * a + 0.63) + 0.44 * cos(7 * a + 0.13),
  };
});
function weave() {
  const col = new Uint8Array(count * 8);
  const dye = (k: number, x: number, z: number, v: number, a: number) => {
    const side = sin(9 * x - 13 * z);
    const soil = bell((x + 0.134 + 0.031 * side) / 0.22) * bell((z + 0.422) / 0.311);
    const wet = bell((x - 0.233 + 0.036 * cos(19 * z)) / 0.139) * bell((z + 0.677) / 0.166);
    const seep = ease((wet - 0.118 + 0.073 * sin(29 * x + 18 * z)) * 1.48);
    const crease =
      0.762 +
      0.056 * cos(47 * v + sin(9 * a) * 4) +
      0.036 * sin(55 * x - 47 * z) +
      0.057 * side +
      0.063 * cos(7 * a + v * 3) +
      0.061 * cos(a * 17 - v * 2.64);
    const hem = v > 0.99 || (v > 0.889 && v < 0.91);
    const c = hem ? 0x605a62 : v > 0.926 ? 0xa5a098 : 0xcac6b9;
    const base = mixPaint(
      mixPaint(c, 0x73453a, 0.68 * soil),
      0x57211c,
      seep * (0.491 + 0.22 * sin(37 * x - 64 * z)),
    );
    for (let s = 0; s <= 1; s++) {
      const color = tint(base, (s ? 0.708 : 1) * crease);
      const j = (k + count * s) * 4;
      col[j] = color >> 16;
      col[j + 1] = color >> 8;
      col[j + 2] = color;
      col[j + 3] = M.sheet;
    }
  };
  dye(0, 0, 0, 0, 0);
  const ind: number[] = [];
  const index = (i: number, j: number) => (j === 0 ? 0 : 1 + (j - 1) * columns + (i % columns));
  for (let j = 1; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i < columns; i++) {
      const { x, z, length, a } = radials[i];
      const k = index(i, j),
        b = index(i + 1, j),
        l = index(i, j - 1),
        r = index(i + 1, j - 1);
      dye(k, x * length * v, z * length * v, v, a);
      if (j > 1) ind.push(l, r, k);
      ind.push(k, r, b);
    }
  }
  const total = ind.length;
  for (let i = 0; i < total; i += 3)
    ind.push(ind[i] + count, ind[i + 2] + count, ind[i + 1] + count);
  return { col, ind: Uint16Array.from(ind) };
}
let pattern: ReturnType<typeof weave> | undefined;
export interface Knot {
  x: number;
  y: number;
  z: number;
}
export class Bedsheet {
  readonly position = new Float32Array(6 * count);
  readonly normal = new Float32Array(6 * count);
  readonly pattern = (pattern ??= weave());
  private readonly hem = new Float32Array(columns);
  private readonly speed = new Float32Array(columns);
  // Small ripples run sideways around the unsupported hem. Neighbour
  // tension, gravity and damping are integrated in short substeps.
  reset() {
    this.hem.fill(0);
    this.speed.fill(0);
  }
  private edge(t: number, dt: number, dx: number, dz: number) {
    const n = ceil(clamp(dt, 0, 0.149) * 96);
    const h = n > 0 ? min(0.149, dt) / n : 0;
    const y = this.hem,
      w = this.speed;
    for (let s = n; s > 0; s--) {
      for (let i = 0; i < columns; i++) {
        const r = radials[i];
        const pull = 270 * (y[(i + 1) % columns] + y[(i + columns - 1) % columns] - 2 * y[i]);
        const gust = 4.32 * sin(4 * r.a - 6.12 * t) + 2.01 * sin(7 * r.a + 7.94 * t);
        const lift = clamp(-dx * r.x - dz * r.z, -3, 4) * 2.2;
        w[i] += h * (pull + gust + lift - 8.7 * w[i] - 117 * y[i]);
      }
      for (let i = 0; i < columns; i++) y[i] += h * w[i];
    }
  }
  fly(t: number, phase: number) {
    const p = this.position;
    const open = ease(phase / 0.513);
    const drop = ease((phase - 0.638) / 0.371);
    const fill = 0.576 + 0.479 * open - 0.257 * drop;
    p[0] = 0;
    p[1] = 0.276 + puff(t);
    p[2] = 0;
    for (let i = 0; i < columns; i++) {
      const { a, x, z, length, pleat } = radials[i];
      const flutter = sin(5 * a + 11 * t);
      for (let j = 1; j <= rows; j++) {
        const k = (i + 1 + (j - 1) * columns) * 3;
        const v = j / rows,
          r = v * length;
        const ripple = sin(8 * a + 1.41 * v + 6 * t) + 0.43 * cos(17 * a - 3.72 * v + 12 * t);
        const span = 0.731 * fill * r + 0.034 * ripple * v * v;
        const loose = (0.271 + 0.218 * drop) * r * r;
        p[k] = x * span + 0.044 * flutter * v * v;
        p[k + 1] =
          p[1] -
          loose +
          0.054 * v * ripple +
          0.019 * pleat * r +
          0.114 * flutter * v * v -
          0.114 * z * r;
        p[k + 2] = z * span + 0.217 * r * r + 0.048 * flutter * v;
      }
    }
    this.finish();
  }
  drape(
    t: number,
    dt: number,
    top: Knot,
    left: Knot,
    right: Knot,
    dx: number,
    dz: number,
    carried?: Knot,
  ) {
    this.edge(t, dt, dx, dz);
    const p = this.position;
    const h = clamp(top.y + 0.196, 0.513, 1.851);
    const beneath = carried ? clamp(carried.y + 0.116, h - 0.712, h - 0.117) : h - 0.36;
    const lip = carried ? min(-0.365, carried.z - 0.107) : 0;

    const landing = 1 - ease(t / 0.147);
    const lift = 0.256 * landing;
    p[0] = top.x;
    p[1] = h + lift;
    p[2] = top.z;
    const speed = min(1, (dx * dx + dz * dz) * 0.064);
    for (let i = 0; i < columns; i++) {
      const { a, x, z, length, pleat } = radials[i];
      const front = max(0, -z);
      const wr = ease((x + 0.264) / 0.528);
      const lean = clamp(-lerp(left.z, right.z, wr) + 0.112, 0.289, 0.793);
      const hem = this.hem[i];
      const loose = 0.596 * (length - 1) + 0.039 * cos(7 * a + 1.71) + 0.0026 * pleat;
      const side = bell((x - lerp(left.x, right.x, wr) / max(lean, 0.33)) / 0.59) * front;
      const end = max(0.054, h - 1.029 - loose + 0.063 * hem + 0.085 * speed);
      const wrist = clamp(lerp(left.y, right.y, wr) + 0.091, end + 0.057, h - 0.211);
      for (let j = 1; j <= rows; j++) {
        const k = (i + 1 + (j - 1) * columns) * 3;
        const v = j / rows,
          flap = v * v;
        const crown = min(1, v / 0.124);
        const descend = max(0, (v - 0.124) / 0.876);
        const rnd = crown * PI * 0.469;
        const rise = 0.146 * (1 - cos(rnd));
        const bottom = min(1, descend * 1.396);
        const tip = h - rise - (h - 0.137 - end) * descend;
        const shoulders = ease((h - tip - 0.119) / 0.169);
        const reach = ease((h - tip - 0.132) / max(0.167, h - wrist - 0.132));
        const tail = ease((wrist - tip) / 0.43);
        const base = sin(rnd);
        const tuck = 1 - ease((h - tip - 0.051) / 0.339);
        const open = 1 - ease((t - 0.055 - 0.178 * v) / (0.161 + 0.111 * v));
        const pleating = sin(11 * a + 1.718 * v + 0.49 * sin(6.32 * t + a * 3));
        const drag = 0.22 * hem + (0.023 + 0.046 * speed) * sin(4.3 * t + 5 * a - 4 * v);
        const folds =
          (0.0213 * pleat + 0.038 * pleating + 0.011 * sin(a * 28 - 5 * v)) * bottom +
          0.0042 * base * pleat;
        const radius = 0.161 * base + 0.115 * shoulders + 0.071 * bottom + folds + flap * drag;
        const back = bell((tip - h + 0.593) / 0.213) * max(0, z);
        const under = max(0, lean - 0.32) * side * reach * (1 - 0.32 * tail);
        const px = top.x * tuck + x * (radius + 0.031 * shoulders);
        let pz = top.z * tuck + z * (radius + 0.081 * back) - under - 0.076 * front * reach;
        if (carried && front) {
          const pressure = ease((h - tip - 0.033) / max(0.117, h - beneath - 0.034));
          const side = ease((0.293 - abs(px - carried.x)) / 0.231) * ease((front - 0.256) / 0.513);
          const depth = pressure * side * (1 - 0.451 * ease((beneath - 0.122 - tip) / 0.532));
          pz += min(0, lip - pz) * depth + 0.316 * folds * depth;
        }
        const py =
          tip + 0.021 * bottom * pleating + lift + flap * hem + 0.091 * flap * front * reach;
        const span = v * length * 0.786;
        const hanging =
          h +
          lift -
          v * (0.389 + 0.152 * length) +
          flap * (0.051 * pleat + 0.16 * sin(4 * a - 1.43) + 0.104 * cos(a + 0.39));
        // As the cloth comes down, catch the panel on top of a raised
        // hand before the rest of the sheet has wrapped around the sides.
        const horizontal = lerp(px, top.x + x * span, open);
        const forward = lerp(pz, top.z + z * span, open);
        let height = lerp(py, hanging, open);
        if (open > 0 && carried && front) {
          const close =
            ease((0.314 - abs(horizontal - carried.x)) / 0.207) *
            ease((forward - carried.z + 0.189) / 0.137) *
            ease(-forward / 0.208);
          height += min(0.323, max(0, carried.y + 0.096 - height)) * close * ease(open * 1.89);
        }
        // The hanging edge gathers on the landing instead of descending
        // through the floor when the wearer kneels.
        const d = height - 0.017;
        const excess = (sqrt(d * d + 0.00037) - d) * 0.5;
        p[k] = horizontal + excess * x;
        p[k + 1] = height + excess;
        p[k + 2] = forward + excess * z;
      }
    }
    this.finish();
  }
  // Both sides receive the lighting at their own normals. Share an index
  // pattern and colour bytes across the pool, only stream positions and
  // normals when the cloth is active.
  private finish() {
    const p = this.position,
      n = this.normal,
      idx = this.pattern.ind;
    const end = 3 * count;
    p.copyWithin(end, 0, end);
    n.fill(0, 0, end);
    for (let j = 0; j < idx.length / 2; j += 3) {
      const a = idx[j] * 3,
        b = idx[j + 1] * 3,
        c = idx[j + 2] * 3;
      const ux = p[b] - p[a],
        uy = p[b + 1] - p[a + 1],
        uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a],
        vy = p[c + 1] - p[a + 1],
        vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx;
      n[a] += x;
      n[b] += x;
      n[c] += x;
      n[a + 1] += y;
      n[b + 1] += y;
      n[c + 1] += y;
      n[a + 2] += z;
      n[b + 2] += z;
      n[c + 2] += z;
    }
    for (let i = 0; i < end; i += 3) {
      const a = n[i],
        b = n[i + 1],
        c = n[i + 2];
      const size = sqrt(a * a + b * b + c * c);
      if (size < 1e-10) {
        n[i] = n[i + 2] = 0;
        n[i + 1] = 1;
      } else {
        n[i] /= size;
        n[i + 1] /= size;
        n[i + 2] /= size;
      }
      n[end + i] = -n[i];
      n[end + i + 1] = -n[i + 1];
      n[end + i + 2] = -n[i + 2];
    }
  }
}
function puff(t: number) {
  return 0.041 * sin(8 * t);
}
