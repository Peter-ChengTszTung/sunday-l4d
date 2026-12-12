// Sculpt in millimetres around the coronal plane through the ears. Negative Z
// is forward. Each horizontal slice specifies the gonial angle, bizygomatic
// width and anterior/posterior contours. Concentrate samples on the face.
import {
  Forge,
  M,
  clamp,
  ease,
  mix,
  mixPaint,
  mul,
  samplePath,
  tint,
  tau,
  type V,
  type Paint,
} from './forge';
import { sampler, type Person } from './profile';

const { PI, abs, exp, sin, cos, sqrt, pow, max, min } = Math;
const sq = (v: number) => v * v;
const bell = (v: number) => exp(-v * v);
const base = [
  // y, half width, front, back, frontal exponent
  [0, 5, 64, -55, 0.51],
  [2, 15, 73, -43, 0.52],
  [7, 25, 79, -29, 0.48],
  [14, 35, 81, -14, 0.47],
  [24, 45, 80, 5, 0.448],
  [31, 48, 79, 17, 0.433],
  [36, 50, 80, 26, 0.41],
  [45, 53, 82, 39, 0.41],
  [57, 56, 82, 57, 0.416],
  [68, 59, 81, 71, 0.412],
  [76, 62, 80, 79, 0.41],
  [86, 65, 81, 85, 0.404],
  [95, 66, 82, 91, 0.415],
  [103, 66, 82, 95, 0.42],
  [110, 66, 83, 97, 0.408],
  [118, 66, 86, 99, 0.399],
  [126, 66, 87, 101, 0.399],
  [138, 67, 86, 102, 0.414],
  [151, 68, 83, 101, 0.435],
  [163, 68, 79, 99, 0.451],
  [175, 65, 73, 95, 0.46],
  [186, 60, 66, 89, 0.481],
  [195, 54, 56, 82, 0.49],
  [203, 46, 45, 71, 0.5],
  [210, 34, 32, 57, 0.5],
  [214, 23, 19, 45, 0.5],
  [216, 15, 8, 34, 0.5],
  [217, 5, -7, 22, 0.5],
];
const contour = (y: number) => {
  let i = 1;
  while (i < base.length - 1 && base[i][0] < y) i++;
  const a = base[max(0, i - 2)],
    b = base[i - 1],
    c = base[i],
    d = base[min(base.length - 1, i + 1)];
  const dt = c[0] - b[0],
    t = clamp((y - b[0]) / dt),
    t2 = t * t,
    t3 = t2 * t;
  const val = (k: number) =>
    b[k] +
    (c[k] - b[k]) * (3 * t2 - 2 * t3) +
    dt *
      (((c[k] - a[k]) / (c[0] - a[0])) * (t3 - 2 * t2 + t) +
        ((d[k] - b[k]) / (d[0] - b[0])) * (t3 - t2));
  return [val(1), val(2), val(3), val(4)];
};
const nearRows = [
  0, 2, 5, 9, 14, 20, 25, 29, 33, 35, 38, 40, 42, 44, 46, 48, 50, 52, 55, 58, 60, 62, 64, 66, 68,
  70, 72, 74, 76, 79, 82, 85, 88, 91, 94, 97, 99, 101, 103, 105, 107, 109, 111, 113, 115, 117, 119,
  121, 124, 127, 130, 133, 137, 142, 148, 154, 161, 169, 176, 183, 189, 195, 200, 205, 209, 212,
  215, 217,
];
const farRows = [1, 12, 31, 45, 58, 69, 76, 86, 100, 107, 116, 128, 148, 170, 186, 202, 214, 217];
const rim = (s: number) => 0.033 + pow(max(0, sin(s * PI)), 0.73);

export class Skull {
  readonly f = new Forge();
  readonly surface: number;
  readonly eyes: [number, number][] = [];
  readonly rows = new Map<number, number[]>();
  readonly rnd: () => number;
  readonly ill: number;
  readonly aperture: number;
  readonly brow: number;
  constructor(
    readonly p: Person,
    readonly near: boolean,
  ) {
    this.surface = p.infected ? M.infected : M.skin;
    this.rnd = sampler(p.seed);
    this.ill = p.infected ? 1 : 0;
    this.aperture = p.infected ? 13 + this.rnd() * 10 : 0.72 + this.rnd() * 1.57;
    this.brow = p.infected ? 5 : 1 + this.rnd() * 3.1;
  }
  section(y: number) {
    let row = this.rows.get(y);
    if (!row) {
      const [w, f, b, e] = contour(y);
      const { jaw, width, age, infected } = this.p;
      const lower = bell((y - 38) / 36);
      row = [
        (w + (jaw - 0.44) * lower * 11) * width,
        f + lower * ((jaw - 0.5) * 5 - age * 0.63) - (infected ? 3 * lower : 0),
        b,
        e,
      ];
      this.rows.set(y, row);
    }
    return row;
  }
  relief(x: number, y: number) {
    const { span, nose, jaw, age, gaunt } = this.p,
      a = abs(x);
    const zone = (cx: number, cy: number, w: number, h: number) =>
      bell((a - cx) / w) * bell((y - cy) / h);
    const cheek = 4.29 * zone(43, 86, 21, 18) - 6.95 * gaunt * zone(47, 56, 14, 18);
    const socket =
      -9.48 * zone(span + 1, 105, 18, 12) -
      2.65 * zone(span - 13, 104, 8, 8) +
      (3 + 1.21 * jaw) * zone(span, 120 + (a - span) * 0.08, 22, 6.8) +
      (0.73 + 1.1 * age) * zone(span, 95, 14, 3.7) -
      (0.51 + age) * zone(span - 3, 92 - 0.04 * a, 13, 2.7);
    const temple = -4.8 * zone(61, 117, 8, 18) + 0.71 * zone(19, 152, 22, 21);
    // Bridge and wings are part of the same patch as the cheeks. No primitive
    // seams down the ridge. Small asymmetry to the tip and one nasal fold.
    const bridge =
      nose *
      (10.28 * zone(0.0, 94, 9.3, 22) +
        6.8 * zone(0, 84, 8.3, 17) +
        13.63 * zone(0.0, 76.7 + (x > 0 ? 0.31 : 0), 10.76, 10.19) +
        8.34 * zone(12.83, 73.4, 5.83, 6.65) +
        6.96 * zone(0, 68.55, 3.9, 4.6) -
        2.46 * zone(8.1, 67, 4.31, 2.17));
    const chin =
      (4.32 + 1.57 * jaw) * zone(0, 16, 15, 11) -
      2.8 * zone(0, 30, 14, 4.9) -
      0.7 * zone(0, 11, 3, 6);
    const lower =
      3.4 * zone(0, 50, 27, 14) -
      1.79 * zone(0, 58, 3.35, 7) +
      0.81 * zone(5, 57, 2.4, 6) -
      (1.1 + 1.65 * age + 0.64 * gaunt) * zone(20 + 0.38 * (64 - y), 57, 3.48, 15) -
      (1.48 + age) * zone(24, 42, 4.1, 5.12);
    return cheek + temple + socket + bridge + chin + lower;
  }
  front(x: number, y: number) {
    const [w, f, b, e] = this.section(y);
    const r = max(0.00001, 1 - sq(x / w));
    return 0.5 * (f - b) + 0.5 * (f + b) * pow(r, e) + this.relief(x, y) * ease(r * 3.3);
  }
  at = (x: number, y: number, d = 0): V => [x, y, -this.front(x, y) - d];
  /** Angle 0 on the forward centreline, +PI/2 at the right ear. */
  around(theta: number, y: number, offset = 0): V {
    const [w, f, b] = this.section(y);
    const x = w * sin(theta);
    const co = cos(theta);
    const z = co >= 0 ? this.front(x, y) : 0.5 * (f - b) + 0.5 * (f + b) * co;
    return [x + offset * sin(theta), y, -z - offset * co];
  }
  complexion(x: number, y: number): number {
    const p = this.p,
      a = abs(x);
    const zone = (cx: number, cy: number, w: number, h: number) =>
      bell((a - cx) / w) * bell((y - cy) / h);
    const hollow = zone(31, 103, 20, 12);
    const blush = zone(42, 81, 18, 12) + zone(0, 75, 20, 10) * 0.66;
    const bag = zone(28, 95, 17, 4.3) * p.age;
    const corners = zone(23, 42, 6, 6);
    const fold = zone(20 + 0.43 * (63 - y), 55, 3.7, 17) * p.age;
    const red = p.infected ? 0x653438 : 0xaf5345;
    let c = mixPaint(
      p.skin,
      red,
      clamp(0.211 * blush + 0.21 * hollow + 0.32 * bag + 0.21 * corners + 0.26 * fold),
    );
    if (p.beard > 0) {
      const shadow =
        clamp((64 + 0.4 * a - y) / 13) *
        (1 - 0.9 * zone(0, 62, 14, 10)) *
        (1 - 0.7 * zone(0, 29, 12, 6));
      c = mixPaint(c, mixPaint(0x3c3836, p.hair, 0.61), clamp(shadow * p.beard * 0.94));
    }
    if (p.infected) {
      const veins =
        zone(20 + 0.8 * sin(y * 0.33), 70, 0.88, 19) + zone(33 + 4 * sin(y * 0.2), 129, 1.24, 23);
      const livid = clamp(
        0.79 * hollow +
          0.54 * zone(49, 56, 15, 23) +
          0.29 * bag +
          0.74 * veins +
          0.46 * zone(0, 43, 31, 26),
      );
      c = mixPaint(c, 0x3b2631, livid);
      const drip =
        zone(26 + sin(y * 0.51) + (x > 0 ? 6 : 0), 23, 3.1, 24) +
        zone(34 + 1.73 * sin(y * 0.19), 86, 3.2, 13);
      c = mixPaint(c, 0x471a15, clamp(0.61 * drip + 0.37 * zone(23, 45, 15, 11)));
    }
    return tint(
      c,
      1 -
        0.21 * hollow -
        0.16 * bag -
        0.19 * corners -
        0.12 * fold -
        0.24 * zone(7, 66, 11, 3.71) -
        0.25 * zone(0, 31, 17, 3.72) -
        0.33 * zone(0, 45, 25, 3.1) -
        0.19 * zone(65, 110, 8, 28) -
        0.06 * zone(11, 106, 4.7, 12),
    );
  }
  skin() {
    const { near, f, p } = this;
    const rows = near ? nearRows : farRows;
    // Evenly spaced across the front, progressively larger cells around
    // the temples, nape and crown.
    const steps = near ? 84 : 24;
    const angle = (u: number) => {
      const k = 2 * u - 1;
      return PI * (0.392 * k + 0.608 * k ** 7);
    };
    let rgb = 0;
    const start = f.surface(
      () => [rgb, this.surface],
      steps,
      rows.length - 1,
      (u, v, i, j) => {
        const t = angle(u),
          y = rows[j];
        const loc = this.around(t, y);
        rgb = abs(t) < 1.48 ? this.complexion(loc[0], y) : tint(p.skin, 0.899);
        if (y > 161) rgb = tint(rgb, 1 - 0.14 * ease((y - 161) / 27));
        return loc;
      },
      { loop: true, reverse: true },
    );
    for (const j of [0, rows.length - 1])
      f.face(
        [p.skin, this.surface],
        Array.from({ length: steps }, (_, i) => f.get(start + j * steps + i)),
        [0, j ? 1 : -1, 0],
      );
  }

  lids(s: number) {
    const { p, f, near } = this;
    const size = 15.24;
    const lid = (u: number, v: number, d = 0): V => {
      const k = Math.max(0, sin(u * PI)) ** 0.64;
      const x = s * (p.span + (u * 2 - 1) * size);
      const y = 104.7 + 2.16 * (u - 0.5) - 2.11 * k + v * (0.42 + 10.21 * k);
      return this.at(x, y, 0.51 + k * (1.11 + 2.27 * sin(PI * (v + 0.28))) + d);
    };
    f.surface(
      (u, v) => [mixPaint(p.skin, 0x783c34, 0.18 + 0.19 * ease(v)), M.skin],
      near ? 18 : 7,
      near ? 6 : 2,
      (u, v) => lid(u, v),
      { reverse: s > 0 },
    );
    const path = (v: number, d: number) =>
      Array.from({ length: near ? 18 : 7 }, (_, i) => lid(i / (near ? 17 : 6), v, d));
    f.tube([tint(p.hair, 0.616), M.hair], path(0, 0.07), near ? 0.594 : 0.87, near ? 6 : 4);
    if (near) {
      f.tube([tint(p.skin, 0.69), M.skin], path(0.768, 0.089), 0.284, 5);
      for (let j = 0; j < 21; j++) {
        const u = 0.133 + (0.796 * j) / 21;
        const a = lid(u, 0, 0.12),
          b = lid(u + 0.019, 0, 0.12),
          edge = lid(u + 0.037, -0.157, 1.48);
        f.face([p.hair, M.hair], [a, b, edge], [0, 0, -1]);
      }
    }
  }

  private openEye(s: number) {
    const { p, f, near, ill } = this;
    const span = p.span,
      size = 14.1 + (p.jaw - 0.4) * 0.7;
    const palette = this.surface;
    const xAt = (u: number) => s * (span + (2 * u - 1) * size);
    const line = (u: number) => 104.9 + 2.21 * (u - 0.5) + 0.41 * ill * s;
    const upper = (u: number) =>
      line(u) + rim(u) * (4.27 + 1.85 * ill - 1.88 * (u - 0.45) - 0.97 * p.age);
    const lower = (u: number) => line(u) - rim(u) * (3.68 + 1.43 * ill + 0.62 * (u - 0.5));
    const zc = this.front(s * span, 105) + 5.79;
    const depth = (x: number, y: number) => {
      const l = s * x - span;
      const z = zc - l * 0.326 - 0.0238 * l * l - 0.032 * sq(y - 105);
      const outer = this.front(x, y) + 0.24;
      return outer + max(0.05, z - outer) * ease((size - abs(l)) * 0.19);
    };
    const cornea = (u: number, y: number, off = 0): V => [xAt(u), y, -depth(xAt(u), y) - off];
    const cols = near ? 22 : 6;
    const up0 = upper(0.5),
      lo0 = lower(0.5);
    const firstEye = f.g.pos.length / 3;
    // Tear-film shading is baked only into the inner corners and lash
    // occlusion. Corneal reflections and iris fibres use the light shader.
    f.surface(
      (u, v) => [
        tint(
          mixPaint(ill ? 0xb88472 : 0xb0a59c, ill ? 0x682820 : 0x9b5745, pow(abs(u - 0.5) * 2, 3)),
          1 - 0.51 * v * v - 0.19 * sq(2 * u - 1),
        ),
        M.eye,
      ],
      cols,
      near ? 7 : 2,
      (u, v) => cornea(u, lower(u) + (upper(u) - lower(u)) * v),
      { reverse: s > 0 },
    );
    const cx = s * span - 1.03 * s + 0.56 * ill,
      cy = 105.42 + ill * 0.64 * s;
    if (near) {
      const radius = 5.59 - ill * 0.5;
      const ri = p.iris;
      // Polar cap cropped against the curved lid edges, with radial spoke
      // variation, a limbal ring and a dark pupil, all on one surface.
      const rings = [0.047, 0.34, 0.42, 0.457, 0.53, 0.73, 0.89, 0.95, 1];
      const spokes = Array.from({ length: 28 }, () => this.rnd());
      const pigment = ill ? M.iris : M.eye;
      const start = f.surface(
        (_u, _v, i, j) => {
          let c =
            j < 3
              ? ill
                ? 0x706252
                : 0x100d0c
              : j > 6
                ? tint(ri, 0.39)
                : tint(ri, 0.68 + 0.54 * spokes[i]);
          if (j === 4) c = mixPaint(c, 0x966c39, 0.34);
          return [tint(c, 1 - 0.28 * max(0, sin(_u * tau))), pigment];
        },
        spokes.length,
        rings.length - 1,
        (u, v, i, j) => {
          const a = u * tau;
          const r = rings[j] * radius;
          const dx = r * cos(a);
          const x = cx + dx;
          const edge = (s * x - span + size) / (size * 2);
          const y = clamp(cy + r * sin(a), lower(edge) - 0.016 * r, upper(edge) + 0.016 * r);
          return [x, y, -depth(x, y) - 0.287 - r * 0.012];
        },
        { loop: true },
      );
      // An image of the bright half of the sky on the curved cornea.
      for (const [dx, dy, r] of [
        [-1.96, 1.41, 0.598],
        [-1.13, 1.62, 0.236],
        [2.26, -1.51, 0.19],
      ]) {
        f.oval(
          [0xdccab4, M.eye],
          [cx + dx, cy + dy, -depth(cx + dx, cy + dy) - 0.49],
          [r, 0.86 * r, 0.24],
          7,
          4,
        );
      }
      f.face(
        [ill ? 0x706252 : 0x100d0c, pigment],
        Array.from({ length: spokes.length }, (_, i) => f.get(start + i)),
        [0, 0, -1],
      );
    } else {
      f.oval(
        [ill ? p.iris : 0x241b19, ill ? M.iris : M.eye],
        [cx, 105, -zc - 0.032],
        [5.61, 4.91, 0.96],
        7,
        4,
      );
    }
    const arc = (edge: number, u: number, v: number): V => {
      const high = edge === 1;
      const top = high ? upper : lower;
      const loc = cornea(u, top(u));
      const x = xAt(u) + v * (u - 0.5) * 6 * s;
      const y = top(u) + edge * v * (high ? 8.7 : 7.6) * (0.54 + 0.46 * rim(u));
      const q = this.at(x, y);
      const lift = -loc[2] - this.front(loc[0], loc[1]);
      const dome = (high ? 1.41 : 0.69) * bell((v - 0.21) * 4.1);
      const crease = high ? 1.26 * bell((v - 0.65) * 6.3) : 0.27 * bell((v - 0.69) * 4.93);
      q[2] -=
        (lift + 0.32) * (1 - ease(v * 1.39)) +
        rim(u) * (dome - crease) * ease(v * 14) +
        0.07 -
        0.44 * v ** 5;
      q[2] += 0.47 * ease((abs(u - 0.5) - 0.43) * 14) * v;
      return q;
    };
    for (const edge of [-1, 1]) {
      const light = edge === 1;
      const rose = mixPaint(p.skin, 0x7d3429, ill ? 0.79 : 0.27);
      f.surface(
        (u, v) => {
          const c = mixPaint(
            rose,
            this.complexion(xAt(u), light ? up0 + v * 7 : lo0 - v * 8),
            ease(v * 1.17),
          );
          return [
            tint(
              c,
              0.86 +
                0.11 * bell((v - 0.34) * 5) -
                (light ? 0.32 : 0.05) * bell((v - 0.62) * 9) -
                ill * 0.26,
            ),
            palette,
          ];
        },
        cols,
        near ? 9 : 3,
        (u, v) => arc(edge, u, v),
        { reverse: s * edge > 0 },
      );
      if (!near) continue;
      const curve = Array.from({ length: cols + 1 }, (_, i) => arc(edge, i / cols, 0.01));
      const dark = mixPaint(0x271814, p.hair, 0.16);
      f.tube(
        [light ? dark : mixPaint(dark, rose, 0.49), M.hair],
        curve,
        curve.map((_, i) => 0.1 + (light ? 0.517 : 0.299) * rim(i / cols)),
        4,
        false,
      );
      if (light) {
        // Fine overlapping lashes leave an irregular silhouette at grazing angles.
        for (let j = 5; j < cols; j++) {
          const pt = curve[j];
          const end: V = [
            pt[0] + s * (0.7 + this.rnd()),
            pt[1] + this.rnd() * 1.65,
            pt[2] - 1.31 - this.rnd() * 0.8,
          ];
          f.face([dark, M.hair], [pt, [pt[0] + s * 0.77, pt[1], pt[2]], end], [0, 0, -1]);
        }
      }
    }
    this.eyes.push([firstEye, f.g.pos.length / 3]);
  }
  eye(s: number, shut = false) {
    if (shut) this.lids(s);
    else this.openEye(s);
    const { p, f, near } = this;
    const span = p.span;
    const eyebrow = mixPaint(p.hair, 0x261710, clamp(0.56 - p.age * 0.24));
    const brow = (u: number, v: number): V => {
      const x = span - 18 + 39 * u;
      const y =
        119 +
        0.45 * s +
        sin(PI * u) * 3.21 +
        (u - 0.46) * this.brow -
        4.8 * u ** 5 +
        (v - 0.5) * (0.69 + 4.66 * pow(clamp(1 - u), 0.67)) * (0.22 + 0.78 * ease(u * 11)) -
        0.5 * p.jaw +
        1.93 * (1 - p.jaw);
      return this.at(x * s, y, 0.24 + sin(v * PI) * 0.29);
    };
    f.surface(
      (u, v) => [
        mixPaint(
          eyebrow,
          p.skin,
          clamp(
            0.13 + 0.57 * pow(abs(v - 0.48) * 1.94, 2) + 0.26 * pow(u, 4) + 0.76 * exp(-u * 17),
          ),
        ),
        M.hair,
      ],
      near ? 14 : 5,
      near ? 3 : 1,
      brow,
      { reverse: s > 0 },
    );
    if (near) {
      for (let j = 0; j < 72; j++) {
        const u = this.rnd() * 0.941;
        const k = this.rnd() * 0.72;
        const a = brow(u, k - 0.18),
          b = brow(u + 0.014, k - 0.12),
          d = brow(u + 0.041 + this.rnd() * 0.04, 1.05 + this.rnd() * 0.26);
        d[2] -= 0.17;
        f.face([tint(eyebrow, 0.8 + this.rnd() * 0.54), M.hair], [a, b, d], [0, 0, -1]);
      }
    }
  }
  nostril(s: number) {
    const { f, p, near } = this;
    // The dark vestibule sits in the undercut below the ala. The columella
    // and cartilage lip are continuous with the nose bridge.
    const path = (u: number, v: number): V => {
      const x = s * (4 + u * 9.63);
      const y = 67.91 + (v - 0.5) * (2.24 * rim(u) + 0.63) * p.nose + 0.6 * u + 0.39 * sin(PI * u);
      return this.at(x, y, 0.59 + 0.63 * rim(u) * sin(PI * v));
    };
    f.surface(
      (u, v) => [tint(0x341814, 0.54 + 0.91 * (1 - v) ** 2), M.scar],
      near ? 10 : 4,
      near ? 3 : 1,
      path,
      { reverse: s > 0 },
    );
    if (!near) return;
    const ridge = Array.from({ length: 12 }, (_, i) => path(i / 11, 1));
    f.tube(
      [mixPaint(p.skin, 0x883c2c, 0.28), this.surface],
      ridge,
      ridge.map((_, j) => 0.117 + 0.246 * rim(j / 11)),
      5,
    );
  }

  mouth() {
    const { p, f, near, ill } = this;
    const w = 22.49 + 1.27 * p.lip + 2.32 * p.jaw + ill * 3.1;
    const edge = (u: number, side: number) => {
      const t = 2 * u - 1;
      return (
        44.95 -
        (1.34 + 2.16 * p.age - 0.68 * p.lip) * sq(t) +
        0.71 * bell((abs(t) - 0.29) / 0.23) -
        0.82 * bell(t / 0.19) +
        0.4 * t +
        ill * (t * 1.71 - 2) +
        this.aperture * (side > 0 ? 0.27 : -0.73) * rim(u)
      );
    };
    const pos = (u: number, v: number, d = 0.37) => {
      const x = w * (2 * u - 1);
      const y = edge(u, -1) * (1 - v) + edge(u, 1) * v;
      return this.at(x, y, d);
    };
    const count = near ? 26 : 8;
    f.surface(
      (u, v) => [v > 0.2 && v < 0.8 ? 0x1d0c0d : 0x390f10, M.scar],
      count,
      near ? 6 : 1,
      (u, v) => pos(u, v, 0.68),
      { reverse: true },
    );
    const shade = mixPaint(p.skin, ill ? 0x431014 : 0x913f39, ill ? 0.81 : 0.41);
    for (const side of [1, -1]) {
      const high = side > 0;
      f.surface(
        (u, v) => [
          tint(
            mixPaint(
              shade,
              this.complexion(w * (2 * u - 1), high ? 54 : 35),
              ease((v - 0.51) * 2.69),
            ),
            (0.69 + 0.32 * bell((v - 0.47) / 0.39)) * (high ? 0.86 : 1),
          ),
          M.wet,
        ],
        count,
        near ? 6 : 2,
        (u, v) => {
          const t = 2 * u - 1,
            border = high ? 5.36 + 1.12 * bell((abs(t) - 0.24) / 0.13) : 7.19;
          const x = w * t + v * t * 2.21;
          const y = edge(u, side) + side * v * (0.89 + p.lip * border * rim(u));
          const d = 0.79 - 1.72 * v + rim(u) * (0.61 + (high ? 1.1 : 1.73) * sin(PI * v)) * p.lip;
          return this.at(x, y, d);
        },
        { reverse: high },
      );
      if (near && ill) {
        const top = high ? 1 : 0;
        const widths = [0.163, 0.131, 0.115, 0.1];
        for (const s of [-1, 1]) {
          let at = 0.5;
          for (let j = 0; j < widths.length; j++) {
            const next = at + s * widths[j] * 0.844;
            const height = (0.21 + this.rnd() * 0.24) * (high ? 1 : 0.69);
            const tooth = mixPaint(0xdac397, 0x835e42, this.rnd() * 0.53);
            if (this.rnd() > 0.13)
              f.surface(
                (u, v) => [tint(tooth, 0.68 + 0.29 * v - 0.36 * (abs(u - 0.5) * 2) ** 4), M.tooth],
                4,
                3,
                (u, v) => {
                  const t = at + (next - at) * (0.024 + 0.952 * u);
                  return pos(
                    t,
                    top - side * height * v * (0.81 + 0.22 * rim(u)),
                    1.23 + 1.36 * rim(u) + v * 0.12,
                  );
                },
                { reverse: s * side < 0 },
              );
            at = next;
          }
        }
      }
    }
  }
  ear(s: number) {
    const { f, p, near } = this,
      colour = mixPaint(p.skin, 0x933f30, 0.24),
      x0 = 63 * p.width;
    const pt = (u: number, v: number, d = 0): V => [
      s * (x0 + u * 14 + 0.135 * v + d),
      87 + v,
      7 + u * 16 - 0.38 * v - 0.99 * d,
    ];
    f.oval(
      [tint(colour, 0.93), this.surface],
      [s * (x0 + 3), 89, 11],
      [10.89, 26.58, 15.9],
      near ? 12 : 6,
      near ? 8 : 4,
    );
    if (!near) return;
    f.oval(
      [tint(colour, 0.68), this.surface],
      [s * (x0 + 10.74), 91, 12.2],
      [6.38, 21.5, 13.29],
      10,
      7,
    );
    const path = (data: [number, number, number][]) =>
      samplePath(
        data.map(([u, v, d]) => pt(u, v, d)),
        2,
      );
    f.tube(
      [colour, this.surface],
      path([
        [0.23, 8, 3],
        [0.24, 18, 5],
        [0.48, 25, 4],
        [0.91, 26, 2],
        [1.11, 20, 2],
        [1.16, 8, 2],
        [1, -6, 1],
        [0.79, -16, 1],
        [0.46, -24, 1],
        [0.31, -20, 2],
      ]),
      2.83,
      6,
    );
    f.tube(
      [tint(colour, 0.91), this.surface],
      path([
        [0.62, -14, 4],
        [0.82, -6, 4],
        [0.774, 4, 5],
        [0.51, 11, 5],
        [0.51, 17, 5],
      ]),
      2.58,
      6,
    );
    f.oval([colour, this.surface], pt(0.22, -2, 5), [3.61, 6.78, 4.7], 8, 5);
    f.oval([colour, this.surface], pt(0.51, -20, 2), [5.31, 6.92, 6.7], 8, 4);
  }
  make(shut = false) {
    this.skin();
    for (const s of [-1, 1]) {
      this.eye(s, shut);
      this.ear(s);
      this.nostril(s);
    }
    this.mouth();
    return this;
  }
  // The head joint is the occipital hinge, offset behind the chin.
  geo() {
    const out = new Forge();
    out.place(this.f.g, (p) => [0.001 * p[0], 0.001 * (p[1] - 47), 0.001 * (p[2] - 11)]);
    return out.g;
  }
}
