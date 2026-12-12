// External shells for fictional handheld props. Construction takes place in
// a small authoring frame so the same profiles work for close-up die-cast
// trim and the cheaper world models. All render meshes are returned in metres.
import type { Geo } from '../geo';
import type { WeaponDef } from '../../../shared/constants';
import {
  M,
  Forge,
  tint,
  mixPaint,
  mad,
  mix,
  add,
  sub,
  mul,
  dot,
  unit,
  cross,
  tau,
  clamp,
  samplePath,
  type V,
  type Point,
  type Paint,
} from './forge';
import { letter } from './lettering';
export type ItemId = WeaponDef['id'];
export type ActionPart = 'shift' | 'cell' | 'rotor' | 'bob' | 'return';
export interface Piece {
  action: ActionPart;
  mesh: Geo;
  origin: V;
}
export interface Equipment {
  body: Geo;
  parts: Piece[];
  front: V;
  sight: number;
  left: number;
}
const { cos, sin, sqrt, abs, min, max, round, PI } = Math;
export const sides = [-1, 1];
export const up: V = [0, 1, 0],
  right: V = [1, 0, 0],
  rear: V = [0, 0, 1];
export const oxide = (c: number): Paint => [c, M.oxide];
export const machined = (c: number): Paint => [c, M.machined];
export const grip = (c: number): Paint => [c, M.knurl];
export const varnish = (c: number): Paint => [c, M.wipe];
export const light = (c: number): Paint => [c, M.phosphor];
export const black = oxide(0x242627),
  dark = oxide(0x343839),
  edge = machined(0x737a79),
  pale = machined(0x9d9c91),
  brass = machined(0xb18955),
  lacquer = varnish(0x734a32),
  tire = grip(0x302c29),
  mark: Paint = [0xbcb9ad, M.tape],
  charcoal: Paint = [0x171715, M.rubber];
const lighten = (c: Paint, k: number): Paint =>
  typeof c === 'number' ? tint(c, k) : [tint(c[0], k), c[1]];
const metres = (g: Geo, at: Point) => {
  for (let i = 0; i < g.pos.length; i++) g.pos[i] = (g.pos[i] - at[i % 3]) * 0.001;
  return g;
};
const zero: V = [0, 0, 0];
// A varying, clipped rectangular profile down the long axis. Each distinct
// bevel gets its own facet normal so polished edges catch a narrow reflection.
export type Station = [
  z: number,
  halfWidth: number,
  base: number,
  crown: number,
  bevel: number,
  offset?: number,
];
function stations(q: Station) {
  const [z, w, y, t, r, x = 0] = q;
  const d = min(w * 0.932, (t - y) * 0.484, r);
  return [
    [x - w + d, y, z],
    [x + w - d, y, z],
    [x + w, y + d, z],
    [x + w, t - d, z],
    [x + w - d, t, z],
    [x - w + d, t, z],
    [x - w, t - d, z],
    [x - w, y + d, z],
  ] as V[];
}
export class Shop extends Forge {
  constructor(readonly near: boolean) {
    super();
  }
  panel(c: Paint, profile: Station[], closed = true, patina = 0.12) {
    let lo = stations(profile[0]);
    if (closed) this.face(c, lo, [0, 0, -1]);
    for (let i = 1; i < profile.length; i++) {
      const hi = stations(profile[i]);
      for (let j = 0; j < 8; j++) {
        const k = (j + 1) % 8,
          edge = j % 2;
        this.face(lighten(c, edge ? 1 + patina : j === 0 ? 0.86 : j === 4 ? 1.06 : 1), [
          lo[j],
          lo[k],
          hi[k],
          hi[j],
        ]);
      }
      lo = hi;
    }
    if (closed) this.face(c, lo, rear);
  }
  /** Varying rolled end caps with a grained side and short bevels. */
  slab(c: Paint, z1: number, z2: number, w: number, y: number, h: number, b: number, x = 0) {
    const v = min(b, (z2 - z1) * 0.293, w * 0.37, h * 0.34);
    const half = w * 0.5,
      bottom = y - h * 0.5,
      top = bottom + h;
    this.panel(c, [
      [z1, half - v, bottom + v, top - v, v * 0.283, x],
      [z1 + v, half, bottom, top, b, x],
      [z2 - v, half, bottom, top, b, x],
      [z2, half - v, bottom + v, top - v, v * 0.283, x],
    ]);
  }
  // Mount an embossed profile in the YZ plane. Cutouts may be concave.
  flank(
    c: Paint,
    x: number,
    w: number,
    polygon: readonly (readonly [z: number, y: number])[],
    edge = 0.16,
  ) {
    const L = polygon.map(([z, y]) => [x - w, y, z] as V),
      R = polygon.map(([z, y]) => [x + w, y, z] as V);
    this.contour(c, L, [-1, 0, 0]);
    this.contour(c, R, [1, 0, 0]);
    const sign =
      polygon.reduce((a, [z, y], i) => {
        const [z2, y2] = polygon[(i + 1) % polygon.length];
        return a + y * z2 - z * y2;
      }, 0) > 0
        ? 1
        : -1;
    for (let i = 0; i < L.length; i++) {
      const j = (i + 1) % L.length;
      const v = mul(unit(cross(sub(L[j], L[i]), right)), sign);
      this.face(lighten(c, 1 + edge * v[1]), [L[i], L[j], R[j], R[i]], v);
    }
  }
  pipe(c: Paint, z1: number, z2: number, y: number, r: number, x = 0, n = 24) {
    const b = min((z2 - z1) * 0.213, r * 0.086);
    this.lathe(
      c,
      [x, y, 0],
      2,
      [
        [z1, r - b],
        [z1 + b, r],
        [z2 - b, r],
        [z2, r - b],
      ],
      this.near ? n : max(9, round(n * 0.496)),
    );
  }
  // A pressed rim around a sealed, dark recess. Offset seam paint makes
  // the cavity legible without modelling any internals.
  recess(p: V, a: 0 | 1 | 2, r: number, paint: Paint = edge, sign = 1) {
    const n = this.near ? 31 : 13;
    this.lathe(
      paint,
      p,
      a,
      [
        [-1.25, r * 0.946],
        [-0.8, r],
        [0.66, r],
        [1.37, r * 0.941],
        [1.42, r * 0.786],
        [0.54, r * 0.715],
        [-0.797, r * 0.707],
        [-1.25, r * 0.77],
      ],
      n,
      false,
      true,
    );
    this.lathe(
      charcoal,
      p,
      a,
      [
        [-0.34, r * 0.792],
        [0.34, r * 0.792],
      ],
      n,
    );
    if (this.near) {
      const q: V = [...p];
      q[a] += sign * 0.391;
      this.lathe(
        black,
        q,
        a,
        [
          [-0.012, r * 0.593],
          [0.012, r * 0.596],
        ],
        n,
      );
    }
  }
  rivet(x: number, y: number, z: number, r: number, s: number, c: Paint = dark) {
    const seq = this.near ? 13 : 7;
    this.lathe(
      c,
      [s * x, y, z],
      0,
      [
        [-r * 0.182, 0.817 * r],
        [-r * 0.08, r],
        [r * 0.08, r],
        [r * 0.182, 0.817 * r],
      ],
      seq,
    );
    if (this.near) {
      this.lathe(
        charcoal,
        [s * (x + r * 0.179), y, z],
        0,
        [
          [-0.04, 0.451 * r],
          [0.04, 0.451 * r],
        ],
        6,
      );
      this.lathe(
        lighten(c, 1.19),
        [s * (x + r * 0.199), y, z],
        0,
        [
          [-0.017, 0.306 * r],
          [0.017, 0.306 * r],
        ],
        6,
      );
    }
  }
  label(
    s: number,
    x: number,
    y: number,
    z: number,
    text: string,
    h: number,
    colour: Paint = mark,
    weight = 0.148,
  ) {
    if (this.near) letter(this, colour, text, [s * x, y, z], [0, 0, -s], up, h, weight);
  }
  stamp(
    x: number,
    y: number,
    z: number,
    text: string,
    h: number,
    colour: Paint = mark,
    weight = 0.14,
  ) {
    if (this.near) letter(this, colour, text, [x, y, z], right, [0, 0, -1], h, weight);
  }
  emboss(
    x: number,
    y: number,
    z: number,
    text: string,
    h: number,
    colour: Paint = mark,
    weight = 0.14,
  ) {
    if (this.near) letter(this, colour, text, [x, y, z], right, up, h, weight);
  }
  stripe(
    s: number,
    x: number,
    y: number,
    z: number,
    h: number,
    w: number,
    slope: number,
    c: Paint,
  ) {
    if (!this.near) return;
    const a = z - h * slope * 0.5,
      b = z + h * slope * 0.5;
    this.face(
      c,
      [
        [s * x, y - h * 0.5, a],
        [s * x, y + h * 0.5, b],
        [s * x, y + h * 0.5, b + w],
        [s * x, y - h * 0.5, a + w],
      ],
      [s, 0, 0],
    );
  }
  cable(c: Paint, path: V[], r: number) {
    this.tube(c, samplePath(path, this.near ? 4 : 1), r, this.near ? 9 : 5);
  }
  /** Draw ribs around a cylindrical shell, along the device's local Z axis. */
  flute(
    y: number,
    z1: number,
    z2: number,
    r: number,
    count: number,
    w: number,
    c: Paint,
    span = tau,
    start = 0,
  ) {
    if (!this.near && count > 16) return;
    for (let i = 0; i < count; i++) {
      const a = start + (span * i) / count;
      const sn = sin(a),
        cs = cos(a);
      const h = new Forge();
      h.block(c, [0, r, (z1 + z2) * 0.5], [w, w * 0.64, z2 - z1], this.near ? w * 0.18 : 0);
      const rot = ([x, y, z]: V): V => [cs * x + sn * y, cs * y - sn * x, z];
      this.place(h.g, (q) => add(rot(q), [0, y, 0]), rot);
    }
  }
}
export class Project extends Shop {
  readonly parts: Piece[] = [];
  front: V = [0, 0, 0];
  sight = 82;
  left = 167;
  constructor(
    readonly id: ItemId,
    near: boolean,
  ) {
    super(near);
  }
  piece(action: ActionPart, origin: V, fn: (part: Shop) => void) {
    const child = new Shop(this.near);
    fn(child);
    this.parts.push({ action, origin: mul(origin, 0.001), mesh: metres(child.g, origin) });
  }
  finish(): Equipment {
    return {
      body: metres(this.g, zero),
      parts: this.parts,
      front: mul(this.front, 0.001),
      sight: this.sight * 0.001,
      left: this.left * 0.001,
    };
  }
}
