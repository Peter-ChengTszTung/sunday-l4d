// Dimensioned surface construction. Independent of the graphics device so the
// same generators can be measured, linted and exported by Node tools.
import type { Geo } from '../geo';

export type V = [number, number, number];
export type Point = readonly [number, number, number];
export type Paint = number | readonly [rgb: number, finish: number];
export const M = {
  carriageway: 4,
  steel: 10,
  enamel: 11,
  trim: 12,
  rubber: 13,
  glass: 14,
  lamp: 15,
  brake: 16,
  alloy: 17,
  wood: 18,
  cloth: 19,
  skin: 20,
  hide: 21,
  hair: 22,
  wet: 23,
  eye: 24,
  plastic: 25,
  paper: 26,
  leaf: 27,
  bark: 28,
  stone: 29,
  rust: 30,
  lit: 31,
  ceramic: 32,
  window: 33,
  infected: 34,
  weave: 35,
  iris: 36,
  tooth: 37,
  scar: 38,
  oil: 39,
  canvas: 40,
  tape: 41,
  ash: 42,
  dye: 43,
  oxide: 44,
  machined: 45,
  knurl: 46,
  wipe: 47,
  phosphor: 48,
  cork: 49,
  marker: 50,
  port: 51,
  tube: 52,
  spent: 53,
  opal: 54,
  display: 55,
  imprint: 56,
  linen: 57,
  hardwood: 58,
  coverlet: 59,
  sleepwear: 60,
  wrap: 61,
  rock: 62,
  culm: 63,
  spray: 64, // 64..79 identify the sixteen leaf and grass masks
  marking: 80,
  fan: 81,
  twins: 82,
  siding: 83,
  fly: 84,
  sheet: 85,
  trunk: 86,
  sawn: 87,
  rail: 88, // tinted maintenance enamel
  marine: 89, // fixed paint, same weathering
  bulk: 90, // exposed to salt spray and dock abrasion
  ballast: 91,
  container: 92,
  coke: 93,
  reflector: 94,
  ledger: 95,
  reef: 96,
  weed: 97,
  seabed: 98,
  polyp: 99,
  shark: 100,
  ray: 101,
  shoal: 102,
  deep: 103,
  surface: 104,
  bubble: 105,
  plankton: 106,
  civic: 107,
  blinker: 108,
  feather: 109,
  nape: 110,
  lock: 111,
  coach: 112,
  lorry: 113,
  tram: 114,
  shuttle: 115,
  headlight: 116,
  sash: 117,
  cornea: 118,
  clouded: 119,
  bunting: 120,
  hoarding: 121,
  digit: 122,
  bare: 255,
} as const;
export const add = (a: Point, b: Point): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Point, b: Point): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: Point, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const mad = (a: Point, b: Point, k: number): V => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
];
export const mix = (a: Point, b: Point, k: number): V => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
export const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Point, b: Point): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: Point) => Math.sqrt(dot(a, a));
export const unit = (a: Point): V => mul(a, 1 / (length(a) || 1));
export const tau = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(x, b));
export const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
export const spow = (x: number, p: number) => Math.sign(x) * Math.pow(Math.abs(x), p);
export function tint(rgb: number, k: number) {
  return (
    (Math.round(clamp(((rgb >> 16) & 255) * k, 0, 255)) << 16) |
    (Math.round(clamp(((rgb >> 8) & 255) * k, 0, 255)) << 8) |
    Math.round(clamp((rgb & 255) * k, 0, 255))
  );
}
export function mixPaint(a: number, b: number, t: number) {
  const ch = (k: number) => Math.round(((a >> k) & 255) * (1 - t) + ((b >> k) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
const basis: V[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const empty = (): Geo & { finish: number[] } => ({
  pos: [],
  nor: [],
  col: [],
  idx: [],
  uv: [],
  finish: [],
});
const hex = (paint: Paint) => (typeof paint === 'number' ? paint : paint[0]);
const finish = (paint: Paint) => (typeof paint === 'number' ? M.bare : paint[1]);

export function samplePath(path: readonly Point[], steps: number) {
  const out: V[] = [];
  for (let i = 0; i < path.length - 1; i++)
    for (let j = 0; j < steps; j++) {
      const a = path[Math.max(0, i - 1)],
        b = path[i],
        c = path[i + 1],
        d = path[Math.min(i + 2, path.length - 1)];
      const t = j / steps,
        t2 = t * t,
        t3 = t * t2;
      const p: V = [0, 0, 0];
      for (let k = 0; k < 3; k++)
        p[k] =
          b[k] +
          0.5 * t * (c[k] - a[k]) +
          0.5 * t2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) +
          0.5 * t3 * (3 * (b[k] - c[k]) + d[k] - a[k]);
      out.push(p);
    }
  out.push([...path[path.length - 1]]);
  return out;
}

/** Increasing Y sections. Exponent 1 gives an ellipse, 0.5 a rounded rectangle. */
export type Section = readonly [
  y: number,
  rx: number,
  rz: number,
  cx?: number,
  cz?: number,
  exponent?: number,
];
export type Field = (u: number, v: number, i: number, j: number) => V;
export type Dye = Paint | ((u: number, v: number, i: number, j: number) => Paint);
export interface Patch {
  loop?: boolean;
  loopV?: boolean;
  reverse?: boolean;
  /** Override derivative normals e.g. on the poles of an ellipsoid. */
  normal?: Field;
}

// Optional trace for the crowd index generator. Only the six walker
// builds request this metadata. Other assets don't allocate grid records.
export interface GridPatch {
  base: number;
  u: number;
  v: number;
  loop: boolean;
  loopV: boolean;
}
export type Topology = WeakMap<Geo, GridPatch[]>;
let trace: Topology | undefined;
export function traceGrids<T>(sink: Topology, build: () => T) {
  const previous = trace;
  trace = sink;
  try {
    return build();
  } finally {
    trace = previous;
  }
}
function record(g: Geo, base: number, u: number, v: number, loop: boolean, loopV: boolean) {
  let list = trace!.get(g);
  if (!list) trace!.set(g, (list = []));
  list.push({ base, u, v, loop, loopV });
}

export class Forge {
  readonly g = empty();
  vertex(p: Point, n: Point, c: Paint) {
    const i = this.g.pos.length / 3;
    this.g.pos.push(p[0], p[1], p[2]);
    this.g.nor.push(n[0], n[1], n[2]);
    const rgb = hex(c);
    this.g.col.push(((rgb >> 16) & 255) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255);
    this.g.finish.push(finish(c));
    return i;
  }
  get(i: number): V {
    const a = this.g.pos;
    return [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
  }
  tri(a: number, b: number, c: number, flip = false) {
    if (flip) this.g.idx.push(a, c, b);
    else this.g.idx.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number, flip = false) {
    this.tri(a, b, c, flip);
    this.tri(a, c, d, flip);
  }
  /** Keep fine curved relief front-facing after a deformation folds
   * an edge past the sampling interval. Only unanimous normals can
   * reverse a triangle. Mixed or silhouette cases retain their winding. */
  orient() {
    const { idx, nor } = this.g;
    for (let j = 0; j < idx.length; j += 3) {
      const a = idx[j],
        b = idx[j + 1],
        c = idx[j + 2];
      const p = this.get(a),
        n = cross(sub(this.get(b), p), sub(this.get(c), p));
      const back = (i: number) =>
        nor[i * 3] * n[0] + nor[i * 3 + 1] * n[1] + nor[i * 3 + 2] * n[2] < 0;
      if (back(a) && back(b) && back(c)) {
        idx[j + 1] = c;
        idx[j + 2] = b;
      }
    }
    return this;
  }
  /** Convex, coplanar polygon. Optional vector disambiguates winding. */
  face(c: Paint, points: readonly Point[], outward?: Point) {
    let normal: V = [0, 0, 0];
    for (let i = 1; i < points.length - 1; i++)
      normal = add(normal, cross(sub(points[i], points[0]), sub(points[i + 1], points[0])));
    if (dot(normal, normal) < 1e-24) return;
    const flip = !!outward && dot(normal, outward) < 0;
    normal = mul(unit(normal), flip ? -1 : 1);
    const base = this.g.pos.length / 3;
    for (let i = 0; i < points.length; i++) {
      this.vertex(points[i], normal, c);
      if (i > 1) this.tri(base, base + i - 1, base + i, flip);
    }
  }
  /** Ear clip a simple, concave, planar boundary. Unlike a fan this also
   * works on hooked silhouettes and curved ribbons cut from sheet stock. */
  contour(c: Paint, points: readonly Point[], outward: Point) {
    const n = unit(outward);
    const vertices = points.map((p, i) => i);
    const sign = (a: number, b: number, c: number) =>
      dot(n, cross(sub(points[b], points[a]), sub(points[c], points[a])));
    if (vertices.slice(2).reduce((s, i) => s + sign(0, i - 1, i), 0) < 0) vertices.reverse();
    const base = this.g.pos.length / 3;
    for (const p of points) this.vertex(p, n, c);
    for (let length = vertices.length; length >= 3; length--) {
      let ear = false;
      for (let i = 0; i < length; i++) {
        const a = vertices[(i + length - 1) % length],
          b = vertices[i],
          d = vertices[(i + 1) % length];
        if (sign(a, b, d) <= 1e-13) continue;
        if (
          vertices.some(
            (k) =>
              k !== a &&
              k !== b &&
              k !== d &&
              sign(a, b, k) >= -1e-13 &&
              sign(b, d, k) >= -1e-13 &&
              sign(d, a, k) >= -1e-13,
          )
        )
          continue;
        this.tri(base + a, base + b, base + d);
        vertices.splice(i, 1);
        ear = true;
        break;
      }
      if (!ear) throw Error('Degenerate or self-intersecting outline');
    }
  }
  /** A rectangular sampling grid. Loops share vertices across the seam.
   * Central differences use unit tangents to avoid bias on uneven rows. */
  surface(c: Dye, nu: number, nv: number, at: Field, opts: Patch = {}) {
    const { loop = false, loopV = false, reverse = false, normal } = opts;
    const base = this.g.pos.length / 3;
    if (trace) record(this.g, base, nu, nv, loop, loopV);
    const cols = nu + (loop ? 0 : 1),
      rows = nv + (loopV ? 0 : 1);
    const index = (i: number, j: number) =>
      base +
      (loopV ? (j + rows) % rows : clamp(j, 0, rows - 1)) * cols +
      (loop ? (i + cols) % cols : clamp(i, 0, cols - 1));
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const u = i / nu,
          v = j / nv;
        this.vertex(at(u, v, i, j), [0, 0, 0], typeof c === 'function' ? c(u, v, i, j) : c);
      }
    const axis = (a: number, b: number, d: number) =>
      add(unit(sub(this.get(b), this.get(a))), unit(sub(this.get(d), this.get(b))));
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const b = index(i, j);
        const n = normal
          ? normal(i / nu, j / nv, i, j)
          : mul(
              unit(
                cross(
                  axis(index(i - 1, j), b, index(i + 1, j)),
                  axis(index(i, j - 1), b, index(i, j + 1)),
                ),
              ),
              reverse ? -1 : 1,
            );
        const a = this.g.nor;
        a[b * 3] = n[0];
        a[b * 3 + 1] = n[1];
        a[b * 3 + 2] = n[2];
        if (i < nu && j < nv)
          this.quad(b, index(i + 1, j), index(i + 1, j + 1), index(i, j + 1), reverse);
      }
    return base;
  }
  /** Indexed box fillets. One vertex per end of a major face, analytic
   * tangent normals across each bevel, no coplanar bevel overlays. */
  block(c: Paint, p: Point, size: Point, r = 0) {
    const radius = clamp(r, 0, 0.494 * Math.min(...size));
    const start = this.g.pos.length / 3;
    const corner = (face: number, key: number) => {
      const q: V = [0, 0, 0],
        n: V = [0, 0, 0];
      for (let j = 0; j < 3; j++) {
        const sign = key & (1 << j) ? 1 : -1;
        q[j] = p[j] + sign * (size[j] * 0.5 - (face === j ? 0 : radius));
        if (face === j) n[j] = sign;
      }
      return this.vertex(q, n, c);
    };
    for (let face = 0; face < 3; face++) {
      for (let k = 0; k < 8; k++) corner(face, k);
      const a = 1 << face,
        b = 1 << ((face + 1) % 3),
        d = 1 << ((face + 2) % 3),
        i = start + 8 * face;
      this.quad(i, i + d, i + b + d, i + b);
      this.quad(i + a, i + a + b, i + a + b + d, i + a + d);
    }
    if (!radius) return;
    for (let axis = 0; axis < 3; axis++) {
      const a = 1 << axis,
        j = (axis + 1) % 3,
        k = (axis + 2) % 3;
      for (let key = 0; key < 8; key++)
        if (!(key & a)) {
          const i = start + key + j * 8,
            l = start + key + k * 8;
          this.quad(i, l, l + a, i + a, !!(key & (1 << j)) !== !!(key & (1 << k)));
        }
    }
    for (let key = 0; key < 8; key++) {
      const b = start + key;
      this.tri(b, b + 8, b + 16, ((key & 1) ^ ((key >> 1) & 1) ^ ((key >> 2) & 1)) === 0);
    }
  }
  /** Y to XZ contour. The front of a section starts at +Z. */
  loft(
    c: Dye,
    rows: readonly Section[],
    seg = 20,
    caps = true,
    warp?: (p: V, phi: number, i: number, j: number) => V,
  ) {
    const at: Field = (u, _v, i, j) => {
      const [y, x, z, cx = 0, cz = 0, e = 1] = rows[j],
        a = u * tau;
      const p: V = [cx + x * spow(Math.sin(a), e), y, cz + z * spow(Math.cos(a), e)];
      return warp ? warp(p, a, i, j) : p;
    };
    const last = rows.length - 1;
    const base = this.surface(c, seg, last, at, { loop: true });
    if (caps)
      for (const j of [0, last]) {
        const cap = typeof c === 'function' ? c(0, j / last, 0, j) : c;
        this.face(
          cap,
          Array.from({ length: seg }, (_, i) => this.get(base + j * seg + i)),
          [0, j === 0 ? -1 : 1, 0],
        );
      }
  }
  /** Surface of revolution about any positive axis. Section = [axial offset,radius]. */
  lathe(
    c: Dye,
    p: Point,
    axis: 0 | 1 | 2,
    profile: readonly (readonly [number, number])[],
    seg = 16,
    close = true,
    loop = false,
  ) {
    const right = (axis + 1) % 3,
      up = (axis + 2) % 3;
    const base = this.surface(
      c,
      seg,
      profile.length - (loop ? 0 : 1),
      (u, _v, _i, j) => {
        const [h, r] = profile[j];
        const q: V = [...p];
        q[axis] += h;
        q[right] += r * Math.cos(tau * u);
        q[up] += r * Math.sin(tau * u);
        return q;
      },
      { loop: true, loopV: loop },
    );
    if (close && !loop)
      for (const j of [0, profile.length - 1]) {
        const cap = typeof c === 'function' ? c(0, j ? 1 : 0, 0, j) : c;
        this.face(
          cap,
          Array.from({ length: seg }, (_, i) => this.get(base + j * seg + i)),
          mul(basis[axis], j ? 1 : -1),
        );
      }
  }
  /** A parallel-transported frame keeps bent hoses, rolled hems, limbs and
   * cable runs from twisting at the point where they turn upright. */
  tube(c: Dye, path: readonly Point[], radius: number | readonly number[], seg = 8, cap = true) {
    if (typeof radius !== 'number' && radius.length !== path.length)
      throw Error('Supply one tube radius per knot');
    let x: V = [0, 0, 0];
    const frames = path.map((p, j) => {
      const dir = unit(sub(path[Math.min(j + 1, path.length - 1)], path[Math.max(j - 1, 0)]));
      const r = typeof radius === 'number' ? radius : radius[j];
      x = mad(x, dir, -dot(x, dir));
      if (dot(x, x) < 0.01) x = cross(dir, Math.abs(dir[1]) < 0.8 ? basis[1] : basis[0]);
      x = unit(x);
      return { p, s: mul(x, r), t: mul(cross(dir, x), r), dir };
    });
    const end = path.length - 1;
    const base = this.surface(
      c,
      seg,
      end,
      (u, _v, _i, j) => {
        const { p, s, t } = frames[j];
        return mad(mad(p, s, Math.cos(u * tau)), t, Math.sin(u * tau));
      },
      { loop: true },
    );
    if (cap)
      for (const j of [0, end]) {
        const paint = typeof c === 'function' ? c(0, j === 0 ? 0 : 1, 0, j) : c;
        this.face(
          paint,
          Array.from({ length: seg }, (_, i) => this.get(base + j * seg + i)),
          mul(frames[j].dir, j === 0 ? -1 : 1),
        );
      }
  }
  /** Build a hemisphere or full oval with single-vertex polar fans. */
  oval(c: Paint, p: Point, r: Point, seg = 14, rows = 8) {
    const n0 = this.vertex([p[0], p[1] - r[1], p[2]], [0, -1, 0], c);
    for (let j = 1; j < rows; j++) {
      const a = (j / rows - 0.5) * Math.PI,
        cs = Math.cos(a),
        sn = Math.sin(a);
      const base = this.g.pos.length / 3;
      for (let i = 0; i < seg; i++) {
        const x = Math.sin((i * tau) / seg) * cs,
          z = Math.cos((i * tau) / seg) * cs;
        this.vertex(
          [p[0] + x * r[0], p[1] + sn * r[1], p[2] + z * r[2]],
          unit([x / r[0], sn / r[1], z / r[2]]),
          c,
        );
        const k = base + i,
          l = base + ((i + 1) % seg);
        if (j > 1) this.quad(k - seg, l - seg, l, k);
        else this.tri(n0, l, k);
      }
    }
    if (trace && rows > 2) record(this.g, n0 + 1, seg, rows - 2, true, false);
    const n1 = this.vertex([p[0], p[1] + r[1], p[2]], [0, 1, 0], c);
    for (let i = 0; i < seg; i++) this.tri(n1, n1 - seg + i, n1 - seg + ((i + 1) % seg));
  }
  /** Append a local model. The two transforms can edit their scratch
   * triples in place. Copy any value that needs to outlive the callback. */
  place(src: Geo, position: (p: V) => V, normal: (p: V) => V = (p) => p, reverse = false) {
    const b = this.g.pos.length / 3;
    if (trace?.has(src))
      for (const k of trace.get(src)!) record(this.g, b + k.base, k.u, k.v, k.loop, k.loopV);
    const point: V = [0, 0, 0],
      axis: V = [0, 0, 0];
    for (let i = 0, j = 0; i < src.pos.length; i += 3, j++) {
      point[0] = src.pos[i];
      point[1] = src.pos[i + 1];
      point[2] = src.pos[i + 2];
      const p = position(point);
      this.g.pos.push(p[0], p[1], p[2]);
      axis[0] = src.nor[i];
      axis[1] = src.nor[i + 1];
      axis[2] = src.nor[i + 2];
      const n = normal(axis);
      const inv = 1 / (length(n) || 1);
      this.g.nor.push(n[0] * inv, n[1] * inv, n[2] * inv);
      this.g.col.push(src.col[i] ?? 1, src.col[i + 1] ?? 1, src.col[i + 2] ?? 1);
      this.g.finish.push(src.finish?.[j] ?? M.bare);
    }
    for (let i = 0; i < src.idx.length; i += 3)
      this.tri(b + src.idx[i], b + src.idx[i + 1], b + src.idx[i + 2], reverse);
  }
}
