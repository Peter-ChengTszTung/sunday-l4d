// Pattern cutting for the figure meshes, in metres. A cloth panel uses the
// same parametric surface as its seams, closures and pockets. Wrinkles follow
// the direction of compression, with ridge highlights and shaded valleys.
import {
  Forge,
  M,
  type V,
  type Paint,
  type Section,
  type Dye,
  add,
  mixPaint,
  tint,
  spow,
  tau,
  clamp,
  ease,
  mul,
} from './forge';
import { type Person } from './profile';
import { B, THIGH, SHIN, ANKLE, hinge, type Frame, type Segment, type Weights } from './skeleton';
const { abs, sin, cos, exp, pow, max, PI } = Math;
const gauss = (x: number) => exp(-x * x);
const lerp = (x: number, y: number, t: number) => x + (y - x) * t;
export type Ellipse = (a: number, y: number, d?: number) => V;
export const weave = (rgb: number): Paint => [rgb, M.weave];
export const canvas = (rgb: number): Paint => [rgb, M.canvas];
export const leather = (rgb: number): Paint => [rgb, M.hide];
export const steel = (rgb: number): Paint => [rgb, M.steel];
export const rubber = (rgb: number): Paint => [rgb, M.rubber];
export const gunmetal = steel(0x403e38),
  brass = steel(0x967649),
  zipper = steel(0x897e6e);

type MapSection = (a: number, y: number) => [number, number, number, number, number];
type Fold = (a: number, y: number) => number;
type Print = (a: number, y: number, amplitude: number) => Paint;
/** Generalised section interpolator. Seam at the back. Positive angles go from
 * the front towards +X, so garment coordinates flow in the anatomical frame. */
export function tailor(
  f: Forge,
  rows: readonly Section[],
  near: boolean,
  seg: number,
  print: Print,
  fold: Fold = () => 0,
  steps = 1,
  modify?: (p: V, a: number, y: number) => V,
) {
  const profile: MapSection = (a, y) => {
    let k = 1;
    while (k < rows.length - 1 && rows[k][0] < y) k++;
    const l = rows[k - 1],
      h = rows[k];
    const t = clamp((y - l[0]) / (h[0] - l[0]));
    return [
      lerp(l[1], h[1], t),
      lerp(l[2], h[2], t),
      lerp(l[3] ?? 0, h[3] ?? 0, t),
      lerp(l[4] ?? 0, h[4] ?? 0, t),
      lerp(l[5] ?? 1, h[5] ?? 1, t),
    ];
  };
  let wave = 0;
  const at: Ellipse = (a, y, d = 0) => {
    const [rx, rz, x, z, p] = profile(a, y);
    wave = near ? fold(a, y) : 0;
    const q: V = [x + spow(sin(a), p) * (rx + wave + d), y, z - spow(cos(a), p) * (rz + wave + d)];
    return modify ? modify(q, a, y) : q;
  };
  const count = near ? seg : max(7, Math.floor(seg * 0.38));
  const heights: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const n = near ? max(1, Math.ceil((rows[i + 1][0] - rows[i][0]) * steps)) : 1;
    for (let j = 0; j < n; j++) heights.push(lerp(rows[i][0], rows[i + 1][0], j / n));
  }
  heights.push(rows[rows.length - 1][0]);
  const b = f.surface(
    (u, v, i, j) => print((u - 0.5) * tau, heights[j], wave),
    count,
    heights.length - 1,
    (u, v, i, j) => at((u - 0.5) * tau, heights[j]),
    { loop: true, reverse: true },
  );
  for (const j of [0, heights.length - 1]) {
    // Use a centre fan. A crumpled cuff is star-shaped, not convex.
    const rim = Array.from({ length: count }, (_, i) => f.get(b + count * j + i));
    const center = mul(
      rim.reduce((a, b) => add(a, b)),
      1 / count,
    );
    const normal: V = [0, j ? 1 : -1, 0];
    const cap = print(0, heights[j], 0);
    const start = f.vertex(center, normal, cap);
    for (const p of rim) f.vertex(p, normal, cap);
    for (let i = 0; i < count; i++)
      f.tri(start, start + 1 + i, start + 1 + ((i + 1) % count), j !== 0);
  }
  return at;
}
/** A sewn band or part of a panel from low to high. */
export function patch(
  f: Forge,
  c: Dye,
  at: Ellipse,
  a: number,
  b: number,
  y1: number,
  y2: number,
  depth = 0.003,
  nu = 12,
  nv = 2,
) {
  f.surface(c, nu, nv, (u, v) => at(lerp(a, b, u), lerp(y1, y2, v), depth), {
    loop: abs(b - a - tau) < 1e-5,
    reverse: b > a,
  });
}
export function seam(f: Forge, c: Paint, at: (t: number) => V, steps: number, r = 0.0016) {
  f.tube(
    c,
    Array.from({ length: steps + 1 }, (_, i) => at(i / steps)),
    r,
    4,
    false,
  );
}
/** Welt pocket which bulges over the contents, with a folded top flap. */
export function pouch(
  f: Forge,
  c: number,
  at: Ellipse,
  a: number,
  b: number,
  y1: number,
  y2: number,
  d: number,
  near: boolean,
) {
  const atP = (u: number, v: number, lip = 0, off = 0) => {
    const x = lerp(a, b, u),
      y = lerp(y1, y2, v);
    const s = (1 - abs(u - 0.5) ** 4 * 16) * (1 - abs(v - 0.5) ** 6 * 64);
    return at(x, y, 0.004 + off + d * (0.19 + 0.81 * pow(max(s, 0), 0.44)) + lip);
  };
  f.surface(
    (u, v) => canvas(tint(c, 0.95 + 0.068 * cos(PI * u * 6) - 0.26 * gauss((v - 0.77) / 0.04))),
    near ? 10 : 4,
    near ? 8 : 3,
    atP2,
    { reverse: b > a },
  );
  function atP2(u: number, v: number) {
    return atP(u, v);
  }
  if (!near) return;
  const flap = (u: number, v: number, d = 0) =>
    atP(u, v + (v - 0.975) * sin(PI * u) * 0.166, 0.0025 + 0.006 * (1 - v) * 3, d);
  f.surface(
    (u, v) => canvas(tint(c, 0.93 + 0.11 * v)),
    10,
    4,
    (u, v) => flap(u, 0.79 + v * 0.21),
    { reverse: b > a },
  );
  seam(f, weave(tint(c, 0.64)), (u) => flap(u, 0.79, 0.0011), 10, 0.00142);
  for (const x of [0.13, 0.87])
    f.oval(gunmetal, flap(x, 0.86, 0.0015), [0.004, 0.004, 0.004], 6, 4);
  for (const x of [0.03, 0.97])
    seam(f, canvas(tint(c, 1.27)), (v) => atP(x, 0.054 + v * 0.61, 0, 0.001), 6, 0.00069);
}

/** Torso and sleeve creases are coherent across separate panels. */
export function fold(a: number, y: number, freq: number, s: number) {
  const t = y * freq + 1.41 * sin(2 * a + 0.57) + 0.63 * cos(3 * a + y * 7) + s;
  const r = 0.74 * sin(t) + 0.39 * sin(t * 2.07 - 2 * a + s) + 0.18 * sin(t * 3.41 + a * 0.7);
  return r;
}
export function fabric(
  p: Person,
  c: number,
  a: number,
  y: number,
  w: number,
  edge = 0,
  mat: number = M.weave,
): Paint {
  const hue = sin(a * 3.2 + 17 * y) * 0.05 + cos(24 * y + a * 5) * 0.051;
  const seed = p.look.zombie === 'walker' ? (p.seed % 63) * 0.069 : 0;
  const soil = p.infected
    ? ease(
        (0.79 * cos(30 * y + 2 * a + seed) + 0.79 * sin(a * 7 - 23 * y - seed) + hue * 3 - 0.71) *
          1.7,
      )
    : 0;
  return [
    tint(
      mixPaint(c, 0x411b17, soil * (p.look.zombie === 'walker' ? 0.218 : 0.71)),
      clamp(0.94 + hue + w * 13.7 - edge, 0.4, 1.16),
    ),
    mat,
  ];
}

const heel: Section[] = [
  [-ANKLE, 0.037, 0.089, 0, -0.048, 0.67],
  [-ANKLE + 0.0025, 0.044, 0.103, 0, -0.05, 0.73],
  [-0.063, 0.046, 0.111, 0, -0.053, 0.713],
  [-0.051, 0.046, 0.112, 0, -0.053, 0.736],
  [-0.047, 0.047, 0.112, 0, -0.053, 0.68],
  [-0.044, 0.044, 0.108, 0, -0.053, 0.72],
];
const upper: Section[] = [
  [-0.047, 0.044, 0.111, 0, -0.052, 0.74],
  [-0.041, 0.046, 0.111, 0, -0.052, 0.77],
  [-0.026, 0.045, 0.108, 0, -0.052, 0.78],
  [-0.013, 0.043, 0.092, 0, -0.042, 0.787],
  [0.003, 0.041, 0.067, 0, -0.017, 0.81],
  [0.016, 0.041, 0.054, 0, -0.008, 0.84],
  [0.037, 0.04, 0.052, 0, -0.004, 0.85],
  [0.061, 0.042, 0.05, 0, 0, 0.88],
  [0.067, 0.044, 0.054, 0, 0, 0.89],
  [0.075, 0.043, 0.052],
  [0.08, 0.033, 0.041],
];
export function boot(p: Person, s: number, near: boolean) {
  const f = new Forge(),
    z = p.look.zombie;
  const soft = z === 'floatie' || z === 'underbed' || z === 'alarm' || z === 'piggyback';
  const loafer = z === 'drooler' || z === 'weeper' || z === 'toothfairy';
  const sport =
    loafer ||
    soft ||
    p.look.extra === 'phones' ||
    p.look.extra === 'bandage' ||
    p.look.extra === 'bow' ||
    (!p.infected && [1, 2, 7].includes(p.seed));
  const top = soft
    ? z === 'underbed'
      ? 0xbd7680
      : p.shirt
    : loafer
      ? 0xa0927b
      : sport
        ? 0x44403b
        : p.infected
          ? 0x48382a
          : p.seed === 0
            ? 0x383531
            : 0x4d3c30;
  const sole = soft ? 0x663e3e : sport ? 0x987e67 : 0x262422;
  const toe = (q: V, a: number, y: number) => {
    const k = ease((-q[2] - 0.096) * 19);
    q[0] -= s * k * 0.008;
    q[0] *= 1 - 0.17 * ease((q[2] + 0.027) / 0.051) + 0.074 * k;
    q[1] += k * 0.013;
    if (sport && q[1] > 0) q[1] *= 0.51;
    return q;
  };
  const bottom = tailor(
    f,
    heel,
    near,
    20,
    (a, y) => rubber(tint(sole, y < -0.057 ? 0.68 : 1.03)),
    undefined,
    1,
    toe,
  );
  const shoe = tailor(
    f,
    upper,
    near,
    24,
    (a, y) => {
      const seam = abs(y - 0.066) < 0.002;
      return [
        tint(top, 0.86 + 0.21 * cos(a * 2.7 + 0.48) + 0.1 * cos(y * 70) - (seam ? 0.18 : 0)),
        soft ? M.weave : M.hide,
      ];
    },
    (a, y) => 0.00166 * fold(a, y, 168, s) * ease(1 - abs(y) / 0.065),
    1,
    toe,
  );
  if (near) {
    for (let j = 0; j < 8; j++) {
      const z = 0.029 - j * 0.0199;
      f.block(
        rubber(tint(sole, 0.68)),
        [0, -0.067, z],
        [j < 3 ? 0.059 : 0.071, 0.006, 0.014],
        0.002,
      );
    }
    seam(f, canvas(tint(sole, 1.21)), (u) => bottom(tau * u, -0.046, 0.0007), 26, 0.00146);
    if (soft) {
      f.oval(weave(tint(top, 1.2)), [0, -0.007, -0.101], [0.039, 0.028, 0.04], 13, 7);
    } else {
      for (const sign of [-1, 1]) {
        seam(
          f,
          canvas(tint(top, 1.62)),
          (u) => shoe(sign * lerp(0.75, 2.31, u), -0.03 + 0.043 * u, 0.0016),
          13,
          0.0011,
        );
        seam(
          f,
          leather(tint(top, 0.51)),
          (u) => shoe(sign * 0.58, lerp(-0.016, sport ? 0.015 : 0.054, u), 0.0021),
          8,
          0.0032,
        );
      }
      const holes = sport ? 4 : 6;
      for (let i = 0; i < holes; i++) {
        const y = -0.012 + (sport ? 0.007 : 0.012) * i;
        for (const s of [-1, 1]) {
          const pin = shoe(0.469 * s, y, 0.0034);
          f.oval(steel(0x776854), pin, [0.0036, 0.0035, 0.0033], 6, 4);
          if (i === holes - 1) continue;
          const y1 = y + (sport ? 0.007 : 0.012);
          seam(
            f,
            canvas(tint(sole, sport ? 1.36 : 2.21)),
            (t) =>
              shoe(
                lerp(0.466 * s, -0.466 * s, t),
                lerp(y, y1, t),
                0.0054 + sin(PI * t) * (0.0026 + s * 0.0016),
              ),
            6,
            0.0017,
          );
        }
      }
      patch(f, leather(tint(top, 0.62)), shoe, -0.61, 0.61, -0.041, -0.019, 0.0024, 13, 3);
    }
  }
  return f.g;
}

export function trousers(p: Person, b: Frame, near: boolean): Segment[] {
  const parts: Segment[] = [],
    z = p.look.zombie;
  const work = z === 'hardhat' || z === 'raincoat' || z === 'tinpot';
  const pale = z === 'weeper' || z === 'drooler' || z === 'toothfairy';
  const gown = pale || z === 'charger' || z === 'raincoat' || z === 'nurse';
  const formal = p.infected && !work && p.look.extra !== 'badge';
  const pants =
    z === 'floatie' ? 0x336666 : z === 'raincoat' ? 0x6c3432 : pale ? 0x8e8274 : p.pants;
  const size = b.thighWidth / 0.076;
  if (!gown) {
    const belt = new Forge();
    const hipWidth = b.hip + b.thighWidth * 0.94;
    const pelvis = tailor(
      belt,
      [
        [-0.061, 0.058, 0.059, 0, -0.002, 0.77],
        [-0.036, hipWidth * 0.826, 0.084, 0, 0.001, 0.82],
        [-0.011, hipWidth, 0.094, 0, 0.005, 0.786],
        [0.039, hipWidth * 0.992, 0.108, 0, 0.006, 0.77],
        [0.068, hipWidth * 0.954, 0.104, 0, 0.002, 0.82],
        [0.081, hipWidth * 0.918, 0.104, 0, 0, 0.839],
        [0.119, hipWidth * 0.877, 0.103],
        [0.13, hipWidth * 0.859, 0.101],
      ],
      near,
      32,
      (a, y, w) => fabric(p, pants, a, y, w, 0.11),
      (a, y) => 0.0046 * fold(a, y, 84, -0.31),
      109,
    );
    const band = p.look.extra && p.look.extra !== 'badge' && p.look.extra !== 'bow';
    if (!band)
      patch(belt, leather(0x332c23), pelvis, -PI, PI, 0.078, 0.111, 0.0052, near ? 32 : 12);
    if (near && !band) {
      for (let i = 0; i < 8; i++) {
        const a = ((0.5 + i) * tau) / 8;
        patch(
          belt,
          weave(tint(pants, 1.23)),
          pelvis,
          a - 0.041,
          a + 0.041,
          0.068,
          0.116,
          0.0085,
          2,
          5,
        );
      }
      belt.block(steel(0x6f695a), [0, 0.093, -0.113], [0.056, 0.032, 0.01], 0.003);
      belt.block(leather(0x2a2621), [0, 0.093, -0.12], [0.04, 0.021, 0.009], 0.002);
      seam(
        belt,
        weave(tint(pants, 0.63)),
        (t) => pelvis(-0.09, lerp(-0.029, 0.079, t), 0.0028),
        11,
        0.0018,
      );
    }
    parts.push([belt.g, B.pelvis]);
  }
  for (const s of [-1, 1]) {
    const f = new Forge(),
      right = s > 0;
    const sock = pale ? 0x937966 : 0x32302d;
    const L = THIGH + SHIN;
    const radii: Section[] = [
      [-L - 0.009, 0.03, 0.035],
      [-L + 0.031, 0.032, 0.038],
      [-L + 0.056, 0.041, 0.044],
      [-L + 0.068, 0.048, 0.05],
      [-L + 0.074, 0.049, 0.053],
      [-L + 0.085, 0.048, 0.049],
      [-L + 0.093, 0.056, 0.056],
      [-L + 0.114, 0.048, 0.052],
      [-L + 0.136, 0.048, 0.051, 0, 0.002],
      [-L + 0.19, 0.054, 0.064, 0, 0.009],
      [-L + 0.223, 0.055, 0.062, 0, 0.009],
      [-L + 0.261, 0.052, 0.056, 0, 0.004],
      [-L + 0.288, 0.047, 0.053],
      [-L + 0.314, 0.049, 0.057],
      [-THIGH, 0.057, 0.063, 0, -0.005],
      [-THIGH + 0.026, 0.056, 0.061, 0, -0.006],
      [-0.287, 0.057, 0.065],
      [-0.26, 0.06, 0.069],
      [-0.201, 0.064, 0.077],
      [-0.147, 0.071, 0.083],
      [-0.108, 0.074, 0.088],
      [-0.053, 0.078, 0.094, 0, 0.003],
      [-0.012, 0.079, 0.092, 0, 0.007],
      [0.02, 0.071, 0.087, 0, 0.009],
      [0.049, 0.054, 0.066, 0, 0.01],
      [0.062, 0.021, 0.044],
    ];
    const foldAt = (a: number, y: number) => {
      const knee = gauss((y + THIGH) / 0.066);
      const ankle = gauss((y + L - 0.118) / 0.073);
      const hip = gauss((y + 0.052) / 0.057);
      return (
        (0.00183 + ankle * 0.00529 + hip * 0.00463 + knee * (0.004 - 0.0011 * cos(a))) *
          fold(a, y, 111, s * 1.71) -
        0.0023 * gauss((abs(a) - PI * 0.5) / 0.12)
      );
    };
    const leg = tailor(
      f,
      radii,
      near,
      24,
      (a, y, w) => {
        if ((z === 'floatie' && y < -0.217) || (pale && y < -0.09))
          return [
            tint(mixPaint(p.skin, 0x743a27, 0.23 + 0.15 * sin(y * 47 + a * 3)), 0.87 + 4 * w),
            M.infected,
          ];
        if (y < 0.064 - L) return weave(sock);
        const dirt =
          0.079 * ease((-y - 0.424) * 5.2) +
          0.114 * gauss((y + THIGH) / 0.033) -
          0.141 * gauss((y + 0.2) / 0.111) * gauss(a / 0.62);
        return fabric(p, pants, a, y, w, dirt, z === 'raincoat' ? M.hide : M.weave);
      },
      foldAt,
      near ? 95 : 1,
      (q, a, y) => {
        const foldIn = gown ? 1 - 0.42 * ease((y + 0.254) / 0.186) : 1;
        q[0] *= size * foldIn;
        q[2] *= size * foldIn;
        if ((pale || z === 'floatie') && y < -0.28) {
          q[0] *= 0.86;
          q[2] *= 0.85;
        }
        if (z === 'floatie' && y < -0.225) {
          q[0] *= 0.911;
          q[2] *= 0.913;
        }
        if (p.look.extra) {
          const slim = p.look.extra === 'bow' || p.look.extra === 'specs';
          const extra =
            (slim ? -0.127 : p.look.extra === 'bandage' ? 0.117 : 0.042) * ease((-y - 0.063) * 7);
          q[0] *= 1 + extra;
          q[2] *= 1 + extra;
        }
        if (z === 'puffer') {
          q[0] += 0.013 * s * ease((y + 0.38) * 7);
          q[2] *= 1.12;
        }
        return q;
      },
    );
    if (z === 'floatie')
      patch(f, canvas(0x543a2c), leg, -PI, PI, -0.226, -0.209, 0.004, near ? 24 : 9, 2);
    if (!formal && !gown) {
      pouch(f, tint(pants, 0.872), leg, s * 0.82, s * 2.01, -0.267, -0.142, 0.023, near);
      if (near)
        seam(
          f,
          canvas(tint(pants, 1.23)),
          (t) => leg(s * 1.58, -0.143 - 0.43 * t, 0.0031),
          34,
          0.00169,
        );
    }
    if (near && z !== 'floatie') {
      for (const h of [-0.614, -0.595])
        seam(f, canvas(tint(pants, 1.23)), (u) => leg(u * tau, h, 0.0037), 24, 0.00137);
      if (p.look.extra === 'phones')
        for (const a of [1.439, 1.655])
          patch(f, canvas(0x3f3541), leg, s * a, s * (a + 0.127), -0.606, -0.022, 0.005, 2, 48);
      if (work) patch(f, canvas(0xaaa796), leg, -PI, PI, -0.558, -0.522, 0.0041, 29, 6);
      if (!formal && !gown) {
        patch(f, canvas(tint(pants, 0.79)), leg, -0.74, 0.74, -0.404, -0.283, 0.004, 9, 12);
        for (const h of [-0.382, -0.369, -0.312])
          seam(
            f,
            canvas(tint(pants, 1.21)),
            (u) => leg(lerp(-0.69, 0.69, u), h, 0.006),
            11,
            0.00114,
          );
      }
    }
    const joint = right ? B.shinR : B.shinL,
      thigh = right ? B.legR : B.legL,
      foot = right ? B.bootR : B.bootL;
    const knee = hinge(joint, THIGH, 0.063);
    const weights: Weights = (x, y, z, i, g) => {
      if (y > -0.037) return [B.pelvis, ease((y + 0.037) / 0.083), s * b.hip, 0, 0];

      return knee(x, y, z, i, g);
    };
    parts.push([f.g, thigh, weights], [boot(p, s, near), foot]);
  }
  return parts;
}

/** Shared compression wrap at the glove join, local and remote. */
export function wristWrap(f: Forge, glove: number) {
  // Compression wrap, bound hem and buckle bridge the hand and wrist.
  const wrist = tailor(
    f,
    [
      [-0.018, 0.018, 0.014],
      [-0.009, 0.026, 0.022],
      [-0.005, 0.029, 0.024],
      [0.011, 0.031, 0.026],
      [0.022, 0.032, 0.028],
      [0.026, 0.031, 0.027],
    ],
    true,
    26,
    () => leather(tint(glove, 1.1)),
    (a, y) => 0.00059 * cos(13 * a + 85 * y),
    175,
  );
  for (const y of [0.004, 0.022])
    seam(f, weave(tint(glove, 2.08)), (t) => wrist(t * tau, y, 0.00057), 32, 0.00071);
  patch(f, leather(tint(glove, 0.79)), wrist, -0.94, 0.49, 0.003, 0.021, 0.00122);
  f.block(steel(0x655f55), wrist(0.19, 0.012, 0.0016), [0.009, 0.022, 0.0035], 0.0014);
}
