// Sculpt in millimetres around the coronal plane through the ears. Negative Z
// is forward. Each horizontal slice specifies the gonial angle, bizygomatic
// width and anterior/posterior contours. Concentrate samples on the face.
import { Forge, M, clamp, ease, mixPaint, samplePath, tint, tau, type V } from './forge';
import type { Layer } from './skeleton';
import { landmarks } from './features';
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
  readonly layers: Layer[] = [];
  freeLocks?: [number, number];
  readonly shape: ReturnType<typeof landmarks>;
  readonly surface: number;
  readonly eyes: [number, number][] = [];
  readonly pupil = new Map<number, V>();
  readonly mandible = new Map<number, number>();
  private skinStart = -1;
  readonly crease = new Map<number, number>();
  readonly rows = new Map<number, number[]>();
  readonly rnd: () => number;
  readonly ill: number;
  readonly aperture: number;
  readonly brow: number;
  constructor(
    readonly p: Person,
    readonly near: boolean,
    readonly rigged = false,
  ) {
    this.shape = landmarks(p);
    this.surface = p.infected ? M.infected : M.skin;
    this.rnd = sampler(p.seed);
    this.ill = p.infected ? 1 : 0;
    this.aperture = p.infected ? 7.9 + this.rnd() * 15.1 : 0.206 + this.rnd() * 0.38;
    this.brow = p.infected ? 5 : 1 + this.rnd() * 3.1;
    if (p.look.zombie === 'walker' && p.look.extra) {
      const [gap, lift] = {
        teddy: [0.78, 3.6],
        bandage: [0.51, -1.15],
        bow: [1.17, 1.51],
        badge: [0.63, 5.47],
        phones: [0.881, 4.14],
        specs: [0.411, -1.99],
      }[p.look.extra];
      this.aperture *= gap;
      this.brow = lift;
    }
  }
  section(y: number) {
    let row = this.rows.get(y);
    if (!row) {
      const [w, f, b, e] = contour(y);
      const { jaw, width, age, infected } = this.p;
      const { chinWidth, jawAngle, pad, malar, chinDepth } = this.shape;
      const { cheek, angle, tipWidth } = this.shape;
      const lower = bell((y - 39) / 35);
      const chin = bell((y - 13) / 13) * ease(y / 7);
      // The lower edge widens distinctly at the angle of the mandible.
      // Keep soft tissue below the zygoma, with a short concave temple.
      const side =
        (infected
          ? angle * 0.856 * bell((y - 43) / 24) + 2.93 * cheek * bell((y - 59) / 23)
          : angle * 0.487 * bell((y - 42) / 28) +
            1.41 * cheek * bell((y - 66) / 32) +
            2.15 * cheek * bell((y - 17) / 18) -
            1.67 * cheek * bell((y - 86) / 15)) +
        jawAngle * bell((y - 43) / 18) * (infected ? 4.35 : 2.81) +
        chinWidth * chin * (infected ? 5.18 : 3.11) +
        pad * bell((y - 65) / 30) * 3.58 +
        tipWidth * chin * 3.96 +
        malar * bell((y - 89) / 18) * 3.94 -
        bell((y - 115) / 16) * 1.36;
      row = [
        (w + (jaw - 0.43) * lower * 9.47 + side) * width,
        f +
          lower * ((jaw - 0.56) * 4 - age * 0.85) +
          chin * (chinDepth - 1.35 - 1.81 * cheek) -
          (infected ? 2 * lower : 0),
        b + cheek * 4 * lower + (3.2 + 3.21 * jawAngle) * bell((y - 44) / 18),
        e + (0.048 * pad - 0.024 * jaw - 0.006 * cheek) * lower - 0.037 * chinWidth * chin,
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
    const { pad, malar, alar, radix, tip, skew, drift, scarSide } = this.shape;
    const side = x * scarSide > 0 ? 1 : -1;
    const fullness = this.shape.cheek;
    const cheek =
      (3.84 + 2.43 * malar - 2.87 * fullness) * zone(41, 86 + side * drift, 23, 19.7) +
      fullness *
        (2.38 * zone(42, 67, 19, 22) + 0.58 * zone(30, 46, 12, 16) + 0.94 * zone(19, 96, 14, 11)) +
      (1.63 + 3.39 * pad) * zone(28, 76, 17, 20) -
      7.18 * gaunt * zone(47, 56, 14, 18) +
      (1.7 + 2.3 * pad - 2.91 * fullness) * zone(46, 41, 14, 16) +
      0.37 * skew * zone(17, 78, 17, 14);
    const socket =
      -(7.36 + 1.1 * jaw + 1.32 * gaunt - 1.31 * fullness) * zone(span + 1, 105, 18.7, 11.8) -
      (1.91 + 0.81 * radix) * zone(span - 12, 104, 8.48, 9) +
      (2.2 + 2.17 * jaw) * zone(span - 1, 119 + 0.123 * (a - span), 25, 8.1) +
      (0.69 + 1.21 * age) * zone(span, 95, 14.1, 4.6) -
      (0.31 + 0.74 * age + 0.4 * gaunt) * zone(span - 4, 93 - 0.097 * a, 13.7, 3.1) +
      (0.79 + 0.94 * jaw) * zone(3, 117, 9, 8);
    const temple = -3.4 * zone(62, 117, 8, 21) + 1.43 * zone(19, 148, 24, 21);
    // Changes in cartilage, width of the alae, ridge and tip projection.
    // Drop the tip independently of the two nasal wings.
    const centre = x + 0.91 * skew * bell((y - 76) / 17);
    const axis = abs(centre);
    const hemi = axis / alar;
    const root = (9.62 + 3.73 * radix) * zone(0, 95, 10.3 + 0.54 * radix, 21.9);
    const back = (6.14 + 1.48 * radix) * bell(centre / (8.57 + 0.37 * radix)) * bell((y - 85) / 17);
    const cap =
      (14.16 - 2.18 * radix + 1.23 * tip) *
      bell(axis / (10.19 * pow(alar, 0.48))) *
      bell((y - (76.5 - 2.12 * tip) + 0.176 * side) / 8.43);
    const wing =
      8.34 * bell((hemi - 13.12) / 5.76) * bell((y - 73.21 - 0.54 * side * drift) / 6.11) -
      2.26 * bell((hemi - 18.33 + 0.23 * (y - 72)) / 2.26) * bell((y - 71) / 6.42);
    const sill =
      7.21 * bell(hemi / 3.68) * bell((y - 69.71 + 1.21 * tip) / 5.6) -
      2.67 * bell((hemi - 8.61) / 4.31) * bell((y - 67.74) / 2.46);
    const living = this.rigged && !this.ill;
    const bridge =
      nose *
        (root +
          back +
          cap +
          wing * (living ? 0.79 + 0.15 * age + 0.091 * pad : 1) +
          sill * (living ? 0.71 + 0.21 * age : 1)) +
      (living
        ? (1.19 + 1.07 * tip) * zone(1.3, 73, 9.6, 6.13) + 0.61 * skew * side * zone(6, 84, 7, 13)
        : 0);
    const chin =
      (3.1 + 1.4 * jaw - 1.37 * fullness) * zone(4, 15, 19, 13) -
      (2.06 - 1.17 * fullness) * zone(0, 29.7, 14, 5.74) -
      (0.46 + 0.71 * jaw) * zone(0, 12, 3, 6);
    const fold = 18.1 * alar + 0.442 * (67 - y) + 0.156 * side;
    // The depth of the nasolabial crease increases as the cheek
    // descends with age. A slight left/right difference keeps the
    // upper lip from reading as two mirrored dark lines.
    const young = this.rigged ? (1 - this.ill) * (1 - age) * (0.84 + 0.21 * pad) : 0;
    const lower =
      (5.62 - 0.81 * fullness) * zone(0, 48, 28, 13) +
      1.19 * zone(0, 56, 17, 11) -
      (1.6 - 0.71 * fullness) * (1 - 0.46 * young) * zone(0, 58, 3.41, 7) +
      0.66 * zone(4.34, 55, 3.41, 7) -
      (0.66 + 1.56 * age + 0.79 * gaunt - 0.56 * fullness) *
        (1 - young * (0.6 + 0.19 * side)) *
        zone(fold, 57, 3.72, 15) -
      (1.2 + age) * (1 - 0.34 * young) * zone(this.shape.mouth, 43, 5.13, 4.21);
    if (this.ill) return cheek + temple + socket + bridge + chin + lower;
    // The moving cheek builds against the stationary edge of the muzzle.
    // A soft malar pad, the alar crease and the fold below the lower lip
    // break up the otherwise straight highlight across the front plane.
    const groove = fold + 0.81 * drift * side;
    const flesh =
      (0.74 + 1.89 * age + 0.56 * fullness) * zone(groove + 8, 61, 9.46, 18) -
      (0.42 + 1.135 * age) * (1 - 0.52 * young) * zone(groove, 59, 2.57, 11) +
      1.76 * zone(30, 87, 13, 7.71) -
      0.84 * zone(16, 95, 5.62, 7.48) -
      (0.81 + 0.83 * age) * zone(31, 91 + 0.136 * (a - 28), 15.9, 2.41) -
      0.76 * zone(0, 121, 3.6, 11) +
      0.56 * zone(7.7, 123, 4.81, 10) -
      (0.82 + age) * zone(26, 38, 4.46, 7.26) +
      0.74 * zone(19, 39, 4.17, 6.21) -
      1.13 * zone(0, 35, 17, 2.76) +
      (0.8 - 0.47 * young) * zone(5, 57, 2.11, 6.84) -
      (0.62 - 0.361 * young) * zone(0, 58, 3.6, 7.6);
    return cheek + temple + socket + bridge + chin + lower + flesh;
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
    const red = p.infected ? 0x653438 : 0xa34b46;
    let c = mixPaint(
      p.skin,
      red,
      clamp(0.271 * blush + 0.23 * hollow + 0.32 * bag + 0.21 * corners + 0.26 * fold),
    );
    if (!p.infected) {
      const side = x * this.shape.scarSide > 0 ? 1 : -1;
      const pocket = zone(23 + side * 2.2, 94 + 0.117 * (a - 24), 12, 3.46);
      const weather =
        zone(42, 72 + 6 * side, 17, 11) + 0.82 * zone(5, 71, 13, 5) + 0.48 * zone(43, 115, 18, 14);
      const fold = zone(18 * this.shape.alar + 0.44 * (68 - y), 56, 2.29 + 1.42 * p.age, 12.8);
      const cast = zone(44, 130, 36, 14) * 0.083 + zone(59, 97, 11, 34) * 0.113;
      c = mixPaint(c, 0x552d36, clamp((0.168 + 0.172 * p.age) * pocket + 0.124 * fold + cast));
      c = mixPaint(c, 0x8b4635, clamp(0.094 * weather + 0.042 * zone(28, 46, 12, 7)));
    }
    if (!p.infected && this.near && y > 106 && y < 139) {
      // Root pigment follows the moving ridge itself so the hairline
      // can break up at the temples without a second opaque eyebrow.
      const u = (a - p.span + 18) / 39;
      if (u > -0.092 && u < 1.081) {
        const [middle, size] = this.browProfile(x < 0 ? -1 : 1, clamp(u));
        const anchor = ease((u + 0.061) * 7.41) * ease((1.074 - u) * 4.82);
        const density = anchor * bell((y - middle) / (1.16 + 0.367 * size));
        c = mixPaint(c, mixPaint(p.hair, 0x2d1e1d, 0.34), density * (0.514 + 0.142 * p.jaw));
      }
    }
    if (p.beard > 0) {
      const shadow =
        clamp((64 + 0.4 * a - y) / 13) *
        (1 - 0.9 * zone(0, 62, 14, 10)) *
        (1 - 0.7 * zone(0, 29, 12, 6));
      c = mixPaint(c, mixPaint(0x3c3836, p.hair, 0.61), clamp(shadow * p.beard * 0.94));
    }
    if (p.infected) {
      const side = x * this.shape.scarSide > 0 ? 1 : -1;
      const fold = zone(17 + 0.52 * (69 - y), 58, 2.34, 14);
      const sallow = zone(45, 56 + side * 3, 13, 20);
      const swell = zone(32, 92 + this.shape.drift * side, 14, 6.7);
      const veins =
        zone(20 + 0.8 * sin(y * 0.33), 70, 0.88, 19) + zone(33 + 4 * sin(y * 0.2), 129, 1.24, 23);
      const livid = clamp(
        0.79 * hollow +
          0.54 * zone(49, 56, 15, 23) +
          0.29 * bag +
          0.74 * veins +
          0.46 * zone(0, 43, 31, 26),
      );
      c = mixPaint(c, side === 1 ? 0x3b2631 : 0x423137, livid * (side === 1 ? 0.94 : 0.659));
      c = mixPaint(c, 0x3f2c24, clamp(0.237 * sallow + 0.261 * fold));
      c = mixPaint(c, side === 1 ? 0x733226 : 0x60423f, swell * (side === 1 ? 0.43 : 0.14));
      const drip =
        zone(26 + sin(y * 0.51) + (x > 0 ? 6 : 0), 23, 3.1, 24) +
        zone(34 + 1.73 * sin(y * 0.19), 86, 3.2, 13);
      c = mixPaint(
        c,
        0x471a15,
        clamp((side === 1 ? 0.738 : 0.274) * drip + 0.37 * zone(23, 45, 15, 11)),
      );
    }
    const softness = this.rigged && !p.infected ? 1 - p.age : 0;
    return tint(
      c,
      1 -
        (0.21 - 0.065 * softness) * hollow -
        0.16 * bag -
        (0.19 - 0.093 * softness) * corners -
        0.12 * fold -
        0.24 * zone(7, 66, 11, 3.71) -
        (0.25 - 0.104 * softness) * zone(0, 31, 17, 3.72) -
        (0.33 - 0.136 * softness) * zone(0, 45, 25, 3.1) -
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
        // Clear the inside of the lips at full articulation. The surface
        // retained behind the teeth is always dark, even in profile.
        if (this.rigged && abs(t) < 0.59)
          loc[2] +=
            4.53 *
            bell((y - 45 - 1.76 * this.shape.cheek) / 5.72) *
            ease((this.shape.mouth - abs(loc[0])) / 9);
        const side = ease((abs(t) - 1.25) / 0.542);
        rgb =
          side === 1
            ? tint(p.skin, 0.89)
            : mixPaint(this.complexion(loc[0], y), tint(p.skin, 0.89), side);
        // Recess the temporal surface underneath the ear canal. Without
        // this relief a bit of the bright underlying scalp pokes through.
        if (abs(t) > 1.1) {
          const hollow = bell((loc[2] - 5) / 15.1) * bell((y - 89) / 17.77);
          loc[0] -= Math.sign(t) * 4.31 * hollow;
          const hollowShade = bell((loc[2] - 9) / 27.1) * bell((y - 88) / 28.2);
          const nape = ease((abs(t) - 1.27) / 0.94) * 0.168 * bell((y - 52) / 25);
          rgb = tint(rgb, 1 - 0.629 * hollow - 0.22 * hollowShade - nape);
        }
        if (y > 161) rgb = tint(rgb, 1 - 0.14 * ease((y - 161) / 27));
        return loc;
      },
      { loop: true, reverse: true },
    );
    this.skinStart = start;
    // Isolated pigment on the original skin vertices stays locked to the
    // face through speech, without adding transparent patches or a map.
    if (this.rigged && near && !p.infected) {
      const pigment = sampler(0x551680 ^ p.seed);
      const density = [0.021, 0.217, 0.016, 0.031, 0.018, 0.047, 0.009, 0.194][p.seed] ?? 0.05;
      const { pos, col } = f.g;
      for (let v = start * 3; v < (start + steps * rows.length) * 3; v += 3) {
        const x = pos[v],
          y = pos[v + 1];
        if (pos[v + 2] > -52 || y < 56 || y > 107) continue;
        const band =
          bell((y - 82 + abs(x) * 0.057) / 13.7) * (0.42 + 0.74 * bell((abs(x) - 34) / 16));
        if (pigment() > density * band) continue;
        const depth = 0.033 + 0.119 * pow(pigment(), 1.37);
        col[v] *= 1 - 0.85 * depth;
        col[v + 1] *= 1 - 1.13 * depth;
        col[v + 2] *= 1 - 1.29 * depth;
      }
    }
    for (const j of [0, rows.length - 1])
      f.face(
        [p.skin, this.surface],
        Array.from({ length: steps }, (_, i) => f.get(start + j * steps + i)),
        [0, j ? 1 : -1, 0],
      );
  }

  /** Feather the outermost rows of an inset into the actual sampled
   * complexion. Analytic normals from a millimetre patch don't match the
   * coarser surrounding skin, particularly on an oblique sunlit face. */
  private margin(start: number, cols: number, steps: number, width: number, eyelid = false) {
    if (this.skinStart < 0) return;
    const rows = this.near ? nearRows : farRows;
    const n = this.near ? 84 : 24;
    const { pos, col, nor } = this.f.g;
    for (let j = 0; j <= steps; j++)
      for (let i = 0; i <= cols; i++) {
        const weight = max(
          ease((j / steps - width) / ((eyelid ? 0.648 : 0.855) - width)),
          ease((abs(i / cols - 0.5) - (eyelid ? 0.306 : 0.406)) * (eyelid ? 6.51 : 10.4)),
        );
        if (weight < 0.001) continue;
        const at = (start + j * (cols + 1) + i) * 3,
          x = pos[at],
          y = pos[at + 1];
        let row = 1;
        while (row < rows.length - 1 && rows[row] < y) row++;
        const t = clamp((y - rows[row - 1]) / (rows[row] - rows[row - 1]));
        let nx = 0,
          ny = 0,
          nz = 0,
          r = 0,
          g = 0,
          b = 0;
        for (let side = 0; side < 2; side++) {
          const offset = this.skinStart + (row - 1 + side) * n;
          // The middle half of a ring is the monotonic facial arc.
          let lo = offset + n / 4,
            hi = offset + (3 * n) / 4;
          while (hi - lo > 1) {
            const mid = (lo + hi) >> 1;
            if (pos[mid * 3] < x) lo = mid;
            else hi = mid;
          }
          const s = clamp((x - pos[lo * 3]) / (pos[hi * 3] - pos[lo * 3]));
          for (let k = 0; k < 2; k++) {
            const w = (side ? t : 1 - t) * (k ? s : 1 - s),
              v = (lo + k) * 3;
            nx += nor[v] * w;
            ny += nor[v + 1] * w;
            nz += nor[v + 2] * w;
            r += col[v] * w;
            g += col[v + 1] * w;
            b += col[v + 2] * w;
          }
        }
        nor[at] += (nx - nor[at]) * weight;
        nor[at + 1] += (ny - nor[at + 1]) * weight;
        nor[at + 2] += (nz - nor[at + 2]) * weight;
        col[at] += (r - col[at]) * weight;
        col[at + 1] += (g - col[at + 1]) * weight;
        col[at + 2] += (b - col[at + 2]) * weight;
      }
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
    const { eyeWidth: size, cant, openness, fold, drift, swelling, scarSide } = this.shape;
    const span = p.span,
      k = s === scarSide ? 1 - swelling : 1;
    const palette = this.surface;
    const xAt = (u: number) => s * (span + (2 * u - 1) * size);
    const line = (u: number) => 104.81 + cant * (u - 0.5) + s * drift * 0.48;
    const fissure = (u: number) => 0.007 + pow(max(0, sin(u * PI)), 0.787);
    // The nasal corner pinches in. Peak of upper lid sits just nasal
    // to the iris centre, lower lid is flatter and peaks laterally.
    const upper = (u: number) =>
      line(u) +
      fissure(u) *
        ((4.928 + 1.002 * ill - 0.59 * p.age - 2.72 * (u - 0.43)) * openness * k +
          0.57 * cos(u * 5.1) -
          0.61 * bell((u - 0.07) * 10));
    const lower = (u: number) =>
      line(u) - fissure(u) * (3.536 + 0.964 * ill + 1.42 * (u - 0.53)) * openness * sqrt(k);
    const zc = this.front(s * span, 105) + (ill ? 4.65 : 5.09);
    const depth = (x: number, y: number) => {
      const l = s * x - span;
      const z =
        zc -
        l * 0.294 -
        0.0263 * l * l -
        0.0307 * sq(y - line(0.5)) +
        0.69 * bell(l / 5) * bell((y - 105) / 5);
      const outer = this.front(x, y) + 0.24;
      return outer + max(0.05, z - outer) * ease((size - abs(l)) * 0.19);
    };
    const cornea = (u: number, y: number, off = 0): V => [xAt(u), y, -depth(xAt(u), y) - off];
    const cols = near ? 22 : 6;
    const up0 = upper(0.5),
      lo0 = lower(0.5);
    const firstEye = f.g.pos.length / 3;
    const cx = s * (span - 0.81) + 0.26 * this.shape.skew + ill * drift * scarSide * 0.67,
      cy = line(0.5) + 0.61 + ill * 0.37 * s;
    const ri = ill ? mixPaint(p.iris, s === scarSide ? 0x838578 : 0x94896d, 0.67) : p.iris;
    if (this.rigged) {
      // Draw directly on the wet eye so the pupil slides under the lids.
      // No transparent cards or hovering irises in a profile view.
      f.surface(
        [ri, ill ? M.clouded : M.cornea],
        cols,
        near ? 7 : 2,
        (u, v) => {
          this.pupil.set(f.g.pos.length / 3, [cx, cy, v]);
          return cornea(u, lower(u) + (upper(u) - lower(u)) * v);
        },
        { reverse: s > 0 },
      );
      // Keep subsequent individual brow, lash and tooth details invariant
      // against the static sculpture used on non-articulated figures.
      if (near) for (let i = 0; i < 28; i++) this.rnd();
    } else {
      f.surface(
        (u, v) => [
          tint(
            mixPaint(
              ill ? 0x905e53 : 0xc6b9ac,
              ill ? 0x682820 : 0x9b5745,
              pow(abs(u - 0.5) * 2, 3),
            ),
            1 - 0.49 * v * v - 0.27 * sq(2 * u - 1),
          ),
          M.eye,
        ],
        cols,
        near ? 7 : 2,
        (u, v) => cornea(u, lower(u) + (upper(u) - lower(u)) * v),
        { reverse: s > 0 },
      );
      if (near) {
        const radius = 5.91 - ill * 0.43;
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
                  ? 0x3c3730
                  : 0x100d0c
                : j > 6
                  ? tint(ri, 0.39)
                  : tint(ri, 0.68 + 0.54 * spokes[i]);
            if (j === 4) c = mixPaint(c, 0x966c39, 0.34);
            return [tint(c, 1 - 0.45 * max(0, sin(_u * tau))), pigment];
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
          [-1.96, 1.41, 0.696],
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
          [ill ? 0x3c3730 : 0x100d0c, pigment],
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
    }
    const arc = (edge: number, u: number, v: number): V => {
      const high = edge === 1;
      const top = high ? upper : lower;
      const loc = cornea(u, top(u));
      const x = xAt(u) + v * (u - 0.5) * 8.46 * s;
      const y = top(u) + edge * v * (high ? 8.7 : 7.6) * (0.54 + 0.46 * rim(u));
      const q = this.at(x, y);
      const lift = -loc[2] - this.front(loc[0], loc[1]);
      const dome = (high ? 0.421 + 0.584 * fold : 0.58 + 0.64 * (1 - k)) * bell((v - 0.22) * 4.1);
      const crease = high
        ? (1.19 * fold + 0.26) * bell((v - 0.41 - 0.231 * fold) * 7)
        : 0.153 * bell((v - 0.68) * 5);
      q[2] -=
        (lift + 0.39) * (1 - ease(v * 1.213)) +
        rim(u) * (dome - crease) * ease(v * 14) +
        0.07 -
        0.74 * v ** 4;
      q[2] += 0.56 * ease((abs(u - 0.5) - 0.418) * 11.74) * v;
      return q;
    };
    for (const edge of [-1, 1]) {
      const light = edge === 1;
      const rose = mixPaint(p.skin, 0x7d3429, ill ? 0.79 : 0.27);
      const start = f.surface(
        (u, v) => {
          const c = mixPaint(
            rose,
            this.complexion(xAt(u), light ? up0 + v * 7 : lo0 - v * 8),
            ease(v * 1.17),
          );
          return [
            tint(
              c,
              1 -
                (0.279 + 0.1 * ill) * bell(v * 4.54) -
                (light ? 0.39 * fold : 0.04) * bell((v - 0.41 - 0.231 * fold) * 9) -
                ill * 0.34 * (1 - v),
            ),
            palette,
          ];
        },
        cols,
        near ? 9 : 3,
        (u, v) => arc(edge, u, v),
        { reverse: s * edge > 0 },
      );
      this.margin(start, cols, near ? 9 : 3, 0.263, true);
      // Pin each outer crease to the socket as the free edges meet.
      // Otherwise the whole concentric rim shrinks to a hairline on blink.
      const steps = near ? 9 : 3;
      for (let row = 1; row <= steps; row++) {
        // The two corners are anchored in the socket. Hold the outer
        // skin still, letting the mobile edge spread over the globe.
        const v = row / steps;
        for (let col = 0; col <= cols; col++) {
          const spread = ease((abs(col / cols - 0.5) - 0.315) * 5.41);
          const weight = (1 - ease(v * 1.21)) * (1 - 0.884 * spread * ease(v * 4));
          this.crease.set(start + row * (cols + 1) + col, weight);
        }
      }
      if (!near) continue;
      const curve = Array.from({ length: cols + 1 }, (_, i) => arc(edge, i / cols, 0.01));
      const dark = mixPaint(0x271814, p.hair, 0.16);
      if (light) {
        f.tube(
          [dark, M.hair],
          curve,
          curve.map((_, i) => 0.028 + 0.412 * rim(i / cols)),
          5,
          false,
        );
        // Groups of individually tapered cilia point first forward and
        // then out toward the temple. Keep the tips below a pixel in play.
        const r = sampler(p.seed + 1756 + 13 * s);
        for (let j = 5; j < cols; j++) {
          const pt = curve[j],
            k = (j - 5) / (cols - 5);
          const length = 1.47 + this.rnd() * 0.83 + 1.41 * rim(k);
          const fan = 0.37 + 1.99 * k + this.rnd() * 0.84;
          const up = 0.32 + 0.661 * this.rnd();
          for (let h = 0; h < 3; h++) {
            const root = h === 0 ? pt : arc(edge, (j + r() * 0.72) / cols, 0.016);
            const shift = s * (fan + 0.85 * (r() - 0.5));
            const base: V = [root[0] + s * (0.213 + 0.212 * r()), root[1] + 0.144, root[2] - 0.081];
            const end: V = [
              root[0] + shift,
              root[1] + up + 0.58 * r() - 0.31,
              root[2] - length * (0.787 + 0.534 * r()),
            ];
            f.face([tint(dark, 0.9 + 0.36 * r()), M.hair], [root, base, end], [0, 0, -1]);
          }
        }
      }
    }
    this.eyes.push([firstEye, f.g.pos.length / 3]);
  }
  private browProfile(s: number, u: number) {
    const { jaw } = this.p;
    const middle =
      117.63 +
      this.shape.browLift +
      0.69 * s * this.shape.drift +
      sin(PI * (u - 0.065)) * this.shape.arch +
      (u - 0.46) * this.brow -
      4.8 * u ** 5 -
      0.5 * jaw +
      1.93 * (1 - jaw);
    const width =
      (1.441 + (5.73 + 2.69 * jaw) * pow(clamp(1 - u), 0.76)) * (0.54 + 0.46 * ease(u * 6.31));
    return [middle, width];
  }
  eye(s: number, shut = false) {
    if (shut) this.lids(s);
    else this.openEye(s);
    const { p, f, near } = this;
    const span = p.span;
    const eyebrow = mixPaint(p.hair, 0x261710, clamp(0.56 - p.age * 0.24));
    if (near && !p.infected) {
      const r = sampler(879 + p.seed * 57 + 136 * s);
      const point = (u: number, v: number, d: number) => {
        const [middle, width] = this.browProfile(s, u);
        return this.at((span - 18 + 39 * u) * s, middle + v * width, d);
      };
      for (let j = 0; j < 204; j++) {
        const u = 0.934 * r(),
          root = (r() + r() - 0.965) * 0.624;
        const flow = ease((u + 0.06) * 1.61);
        const length = 0.67 + 0.73 * r();
        const endU = Math.min(1.053, u + (0.025 + flow * 0.109 + r() * 0.036) * length);
        const endV =
          root * (0.81 - 0.37 * flow) + (0.49 - 0.751 * flow) * length + 0.321 * (r() - 0.47);
        const width = 0.137 + 0.294 * r();
        const a = point(u, root, 0.29);
        const b: V = [a[0] - s * width * (1 - flow), a[1] + width * flow, a[2] - 0.026];
        const tip = point(endU, endV, 0.51 + 0.319 * r());
        const colour = tint(eyebrow, 0.824 + r() * 0.665);
        f.face([mixPaint(colour, p.skin, 0.113 * r()), M.hair], [a, b, tip], [0, 0, -1]);
      }
      // Keep tooth and hair streams independent of eyebrow density.
      for (let j = 0; j < 72 * 5; j++) this.rnd();
      return;
    }
    const brow = (u: number, v: number): V => {
      const x = span - 18 + 39 * u + (1 - v) * (u - 0.48) * 1.63;
      const y =
        117.6 +
        this.shape.browLift +
        0.69 * s * this.shape.drift +
        sin(PI * (u - 0.065)) * this.shape.arch +
        (u - 0.46) * this.brow -
        4.8 * u ** 5 +
        (v - 0.5) *
          (1.11 + (5.39 + 2.69 * p.jaw) * pow(clamp(1 - u), 0.76)) *
          (0.17 + 0.83 * ease(u * 5.1)) -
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
            0.18 + 0.59 * pow(abs(v - 0.48) * 1.94, 2) + 0.26 * pow(u, 4) + 0.76 * exp(-u * 17),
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
          b = brow(u + 0.012, k - 0.102),
          d = brow(
            Math.min(1, u + 0.038 + this.rnd() * 0.086),
            0.93 + this.rnd() * 0.427 - 0.27 * u,
          );
        d[2] -= 0.17;
        f.face([tint(eyebrow, 0.8 + this.rnd() * 0.54), M.hair], [a, b, d], [0, 0, -1]);
      }
    }
  }
  nostril(s: number) {
    const { f, p, near } = this;
    const soft = this.rigged && !p.infected ? 1 - 0.45 * p.age : 0;
    const span = 9.14 - soft * (1.67 + 0.7 * this.shape.radix);
    const angle = 0.26 + this.shape.skew * 0.32 * s;
    const side = (u: number) => (4.61 + soft * 0.78 + u * span) * s * this.shape.alar;
    // The dark vestibule sits in the undercut below the ala. The columella
    // and cartilage lip are continuous with the nose bridge.
    const path = (u: number, v: number): V => {
      const x = side(u);
      const y =
        68.21 -
        soft * (0.81 + 0.42 * this.shape.tip) +
        soft * angle * (u - 0.51) -
        (1 - u) * this.shape.tip * 1.29 +
        (v - 0.5) * ((2.71 - 0.87 * soft) * rim(u) + 0.32) * p.nose +
        1.27 * u +
        0.49 * sin(PI * u) +
        s * this.shape.scarSide * this.shape.drift * 0.41;
      return this.at(x, y, 0.51 + 0.219 * rim(u) * sin(PI * v));
    };
    f.surface(
      (u, v) => [tint(0x341814, 0.54 + 0.91 * (1 - v) ** 2), M.scar],
      near ? 10 : 4,
      near ? 3 : 1,
      path,
      { reverse: s > 0 },
    );
    if (!near) return;
    // Round the alar wing into the nostril and turn the bright skin of
    // the tip under the rim. A dark reveal separates it from the sill.
    const start = f.surface(
      (u, v) => [
        mixPaint(
          tint(p.skin, 0.36 + 0.097 * soft + 0.141 * (1 - rim(u))),
          this.complexion(side(u), 69 + 5 * v),
          ease(v * 2.1),
        ),
        this.surface,
      ],
      14,
      7,
      (u, v) => {
        const origin = path(u, 1);
        const x = origin[0] + s * v * (4.16 * u - 1.96);
        const y = origin[1] + v * (3.49 + 1.761 * rim(u));
        return this.at(x, y, 0.49 + 0.31 * rim(u) * bell((v - 0.13) / 0.131) - 0.71 * v ** 2);
      },
      { reverse: s > 0 },
    );
    this.margin(start, 14, 7, 0.28);
  }

  mouth() {
    const { p, f, near, ill } = this;
    const { mouth: w, corner, skew } = this.shape;
    const level =
      45.1 + (ill ? 0 : 1.41) + 2.35 * this.shape.cheek + 1.9 * (p.lip - 1) - 0.73 * p.jaw;
    // Shape at rest is independent of the moving jaw. Give the notch,
    // width of the cupid's bow, lip seal and corner tension their own
    // variation. The two lips keep a common profile during speech.
    const bow = ill ? 0.57 : (0.382 + 0.74 * (1.06 - p.jaw)) * (0.77 + 0.24 * skew);
    const tails = ill ? 0 : (this.shape.arch - 2.7) * 0.267 - 0.641 * p.age;
    const edge = (u: number, side: number) => {
      const t = 2 * u - 1;
      return (
        level +
        corner * (1 - bell(t / 0.73)) +
        bow * bell((abs(t) - (0.239 + 0.053 * skew)) / 0.224) -
        (0.158 + 0.152 * p.lip) * bell(t / 0.23) +
        skew * t +
        (1 - ill) *
          (tails * abs(t) ** 2 +
            0.373 * bell((abs(t) - 0.83) / 0.12) -
            0.488 * bell((abs(t) - 0.963) / 0.133) +
            0.45 * skew * t) +
        0.36 * sin(3.87 * t) * skew +
        ill *
          (t * (1.06 + 0.62 * skew) - 1.56 + 1.4 * sin(4.76 * u + skew) - 0.94 * sin(u * 16.8)) +
        this.aperture * (side > 0 ? 0.34 : -0.66) * rim(u)
      );
    };
    const pos = (u: number, v: number, d = 0.37) => {
      const x = w * (2 * u - 1);
      const y = edge(u, -1) * (1 - v) + edge(u, 1) * v;
      return this.at(x, y, d);
    };
    const count = near ? 36 : 10;
    // Skin both lips to different sides of the oral fissure. At a corner
    // they share exactly one weight. Across the dark inner wall and teeth
    // vary the amount smoothly, independent of the rest gap's width.
    const attach = (u: number, v: number, rimFade = 1) => {
      if (!this.rigged) return;
      const along = ease((1 - abs(2 * u - 1)) * 1.62);
      const weight = 0.42 + (0.09 + along * (v - 0.51)) * rimFade;
      this.mandible.set(f.g.pos.length / 3, clamp(weight));
    };
    f.surface(
      (u, v) => [v > 0.2 && v < 0.8 ? 0x1d0c0d : 0x390f10, M.scar],
      count,
      near ? 6 : 1,
      (u, v) => {
        attach(u, 1 - v);
        return pos(u, v, 0.69);
      },
      { reverse: true },
    );
    const shade = mixPaint(
      p.skin,
      ill ? 0x581e21 : this.rigged ? (p.lip > 1.1 ? 0x994543 : 0x934e44) : 0x7e3a31,
      ill ? 0.72 : 0.466 + 0.129 * (1 - p.jaw),
    );
    for (const side of [1, -1]) {
      const high = side > 0;
      const line = (u: number, v: number) => {
        const t = 2 * u - 1,
          at = abs(t);
        const x = w * t + v * t * 3.84;
        const border = high
          ? 5.88 + (1 - ill) * 0.911 + (1.57 + 0.53 * (1 - ill)) * bell((at - 0.26) / 0.17)
          : 6.82 + (1 - ill) * 1.07 - 2.39 * at * at;
        const y = edge(u, side) + side * v * (1.62 + p.lip * border * rim(u) * 1.32);
        return [x, y];
      };
      // Roll into the philtrum and mentolabial sulcus. Keep the wet
      // contact line dark, and taper the tissue at the oral commissures.
      const lipStart = f.surface(
        (u, v) => {
          const [x, y] = line(u, v);
          const t = abs(2 * u - 1);
          const fade =
            ease((v - (ill ? 0.313 : 0.427)) * (ill ? 1.91 : 2.1)) +
            0.421 * ease((t - 0.693) * 3.46);
          const pink = mixPaint(shade, 0xbf7160, (high ? 0.025 : 0.137) * (1 - ill));
          const c = mixPaint(pink, this.complexion(x, y), clamp(fade));
          const crimp = (0.54 + 0.46 * abs(sin(u * 114 + 1.73 * v))) * sin(u * 219 - 1.77 * v);
          return [
            tint(
              c,
              1 -
                (high ? 0.19 : 0.107) * (1 - v) -
                0.27 * bell(v * 6.1) -
                0.13 * bell((t - 0.91) * 9) * (1 - v) +
                (high ? 0.048 : 0.073) * crimp * bell((v - 0.27) / 0.31),
            ),
            M.wet,
          ];
        },
        count,
        near ? 10 : 3,
        (u, v) => {
          const [x, y] = line(u, v);
          const t = abs(2 * u - 1);
          const taper = pow(rim(u), 0.91) * (1 - 0.21 * t);
          const pad =
            (high ? 2.03 : 2.54) * bell((v - (high ? 0.213 : 0.317)) / (high ? 0.31 : 0.334)) +
            (1 - ill) *
              bell((v - 0.341) / 0.284) *
              (high ? 0.74 * bell(t / 0.38) : 0.94 * bell((t - 0.27) / 0.23));
          const d =
            (high ? 0 : this.shape.lowerLip) * taper * bell((v - 0.27) / 0.25) +
            0.82 -
            0.83 * ease(v * 1.1) -
            0.62 * v ** 4 +
            taper * (pad + 0.39 * (1 - v)) * p.lip * (ill ? 1 : 0.741);
          if (v < 0.84) {
            const end = ease((v - 0.43) / 0.42);
            const edgeWeight = high ? 0 : 1;
            const natural = 1 - ease((y - (ill ? 30 : 34)) / 19);
            attach(u, (1 - end) * edgeWeight + end * natural);
          }
          return this.at(x, y, d);
        },
        { reverse: high },
      );
      this.margin(lipStart, count, near ? 10 : 3, ill ? 0.184 : 0.384);
      if (near && (ill || this.rigged)) {
        const top = high ? 1 : 0;
        const widths = high
          ? [0.152, 0.134, 0.121, 0.084, 0.059]
          : [0.117, 0.117, 0.125, 0.106, 0.084];
        for (const s of [-1, 1]) {
          let at = 0.5;
          for (let j = 0; j < widths.length; j++) {
            const next = at + s * widths[j] * 0.844;
            const height = ill
              ? (0.269 + this.rnd() * 0.134 - 0.017 * j) * (high ? 1 : 0.616)
              : high
                ? 0.32 - 0.016 * j
                : 0.112;
            const tooth = ill
              ? mixPaint(0xd4bc96, 0x7e5b43, this.rnd() * 0.53)
              : mixPaint(0xba9681, 0x5f4342, 0.292 + 0.068 * j);
            if (!ill || this.rnd() > 0.13)
              f.surface(
                (u, v) => [
                  tint(tooth, (0.52 + 0.44 * v - 0.19 * (abs(u - 0.5) * 2) ** 4) * (1 - j * 0.118)),
                  M.tooth,
                ],
                4,
                3,
                (u, v) => {
                  const t = at + (next - at) * (0.014 + 0.972 * u);
                  const slide = top - side * height * v * (0.81 + 0.22 * rim(u));
                  attach(t, 1 - slide);
                  return pos(
                    t,
                    slide,
                    ill ? 1.16 + 0.59 * rim(u) + v * 0.39 : 0.811 + 0.166 * rim(u) + 0.072 * v,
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
    const { f, p, near } = this;
    const skin = mixPaint(p.skin, 0x984438, p.infected ? 0.11 : 0.233);
    const x0 = this.section(92)[0] - 0.55;
    const scale = 0.89 + 0.099 * p.age + 0.049 * this.shape.alar;
    // Outer shell turns back toward the skull behind the helix. Carve
    // the concha, cymba and intertragic notch into the anterior surface.
    const concha = (v: number, u: number) => {
      const a = tau * v,
        t = sin(a),
        r = cos(a),
        h = t * u;
      const rim = u * (1 + 0.14 * h - 0.104 * h * h);
      const z = 18.21 * rim * r;
      const y = 29.75 * h - (1.56 * z) / 18.21;
      const cavity = bell((z + 4.21) / 8.22) * bell((y - 0.6) / 11.53);
      const lip = bell((u - 0.903) / 0.113);
      const lobe = bell((z + 3.1) / 7.7) * bell((y + 20) / 8.3);
      // Continuous ridges rather than attached beads. The two arms of
      // the antihelix fork above the depression behind the tragus.
      const spot = (cy: number, cz: number, d: number, w: number) =>
        bell((z - cz) / w) * bell((y - cy) / d);
      const bridge = spot(12, 2.46 - 0.327 * y, 4.52, 10.83);
      const ridge = spot(-0.6, 7.48 - 0.038 * y * y, 12.63, 3.48);
      const fork = spot(13, 9.12 - 0.062 * y, 7.3, 2.35);
      const bowl = spot(15.31, 2.6, 3.24, 6.73);
      const tragus = spot(-1.61, -11.92 + 0.167 * y, 6.9, 4.3);
      const notch = spot(-8.91, -6.87, 2.819, 3.7);
      const anti = spot(-10.47, -1.9 - 0.2 * y, 5.28, 5.66);
      const canal = spot(-2.79, -5.16, 5.14, 4.47);
      const relief =
        3.43 * bridge +
        3.89 * ridge +
        3.19 * fork -
        1.92 * bowl +
        4.16 * tragus -
        1.794 * notch +
        2.47 * anti -
        2.36 * canal;
      const x =
        9.7 +
        relief +
        2.5 * h +
        0.353 * z -
        5.9 * cavity +
        2.74 * lip +
        2.56 * lobe -
        7.7 * h ** 4 -
        2.79 * u ** 8;
      return {
        pt: [
          s * (x0 + x * scale),
          90.51 + y * scale,
          10.6 + scale * (z + 0.217 * y - 0.23 * x),
        ] as V,
        tone:
          0.868 -
          0.259 * cavity -
          0.38 * canal -
          0.19 * notch -
          0.182 * bowl +
          0.038 * relief -
          0.188 * bell((u - 0.727) / 0.121) +
          0.078 * lip,
      };
    };
    const rows = near ? 14 : 4,
      cols = near ? 30 : 10;
    const shell = f.surface(
      (u, v) => [tint(skin, concha(u, 0.017 + v * 0.983).tone), this.surface],
      cols,
      rows,
      (u, v) => concha(u, 0.017 + v * 0.983).pt,
      { loop: true, reverse: s < 0 },
    );
    f.face(
      [tint(skin, 0.58), this.surface],
      Array.from({ length: cols }, (_, i) => f.get(shell + i)),
      [s, 0, 0],
    );
    const inset = f.surface(
      (u, v) => [tint(skin, 0.81 - 0.21 * v), this.surface],
      cols,
      near ? 5 : 2,
      (u, v) => {
        const pt = concha(u, 1 - v * 0.74).pt;
        pt[0] -= s * (13.4 * sin(v * PI * 0.39) + 4.7 * ease(v * 6));
        return pt;
      },
      { loop: true, reverse: s < 0 },
    );
    f.face(
      [tint(skin, 0.47), this.surface],
      Array.from({ length: cols }, (_, i) => f.get(inset + (near ? 5 : 2) * cols + i)),
      [-s, 0, 0],
    );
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
    let vertical = 1;
    out.place(
      this.f.g,
      (p) => {
        const t = clamp((80 - p[1]) / 80);
        const lift = this.shape.rise;
        // The normals follow the inverse derivative of the same smooth
        // remapping. Leave the upper face in its original orbital space.
        vertical = 1 - (lift / 80) * 6 * t * (1 - t);
        return [0.001 * p[0], 0.001 * (p[1] - 47 + lift * ease(t)), 0.001 * (p[2] - 11)];
      },
      (n) => [n[0], n[1] / vertical, n[2]],
    );
    return out.g;
  }
}
