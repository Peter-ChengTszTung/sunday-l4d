// The same cuff, colour and cut must read from the owner's view, from
// across a room and in the detail view. Selection is local to the model.
import { M, tint, type Forge, type Paint, tau, add, mixPaint, ease } from './forge';
import {
  patch,
  pouch,
  seam,
  type Ellipse,
  steel,
  gunmetal,
  brass,
  zipper,
  canvas,
  weave,
  leather,
} from './garments';
import { letter } from './lettering';
import type { Person } from './profile';

const cuts = [
  // Delivery windbreaker, fleece, clinic scrubs, quilted watch coat.
  {
    key: 'courier',
    yoke: 0x612e29,
    trim: 0xc7bf9f,
    lining: 0x413536,
    finish: M.hide,
    ease: 0.008,
    length: 0.054,
  },
  {
    key: 'fleece',
    yoke: 0x24484b,
    trim: 0xbbab89,
    lining: 0x726c5f,
    finish: M.weave,
    ease: 0.014,
    length: 0.037,
  },
  {
    key: 'scrubs',
    yoke: 0x4b3b53,
    trim: 0xaf9c9c,
    lining: 0x7e7975,
    finish: M.weave,
    ease: 0.001,
    length: 0.065,
  },
  {
    key: 'watch',
    yoke: 0x493627,
    trim: 0xb6a77f,
    lining: 0x353f35,
    finish: M.canvas,
    ease: 0.017,
    length: 0.028,
  },
  // Wet weather shell, rescue blouse, workshop bib and field jacket.
  {
    key: 'slicker',
    yoke: 0x584630,
    trim: 0xd5c697,
    lining: 0x453c34,
    finish: M.hide,
    ease: 0.01,
    length: 0.018,
  },
  {
    key: 'rescue',
    yoke: 0x2d343a,
    trim: 0xc6b799,
    lining: 0x392929,
    finish: M.canvas,
    ease: 0.012,
    length: 0.076,
  },
  {
    key: 'apron',
    yoke: 0x564838,
    trim: 0xab9971,
    lining: 0x584c3b,
    finish: M.weave,
    ease: 0.004,
    length: 0.085,
  },
  {
    key: 'field',
    yoke: 0x434438,
    trim: 0xb7966e,
    lining: 0x333c36,
    finish: M.canvas,
    ease: 0.011,
    length: 0.034,
  },
] as const;
export type Cut = (typeof cuts)[number];
export const fitted = (p: Person) => (p.infected ? undefined : cuts[p.seed]);
export const shortSleeve = (p: Person) => !p.infected && [2, 5, 6].includes(p.seed);
export function sleeveDye(p: Person) {
  switch (fitted(p)?.key) {
    case 'watch':
      return 0x6d4831;
    case 'fleece':
      return tint(p.shirt, 0.84);
    default:
      return p.shirt;
  }
}

const { PI, abs, max, cos, sin, exp } = Math;
const lobe = (v: number) => exp(-v * v);
const piping = 0xb9af97;
const turn = (a: number, k: Cut) =>
  k.key === 'courier'
    ? 0.307 + 0.053 * lobe(a / 0.626) + 0.046 * lobe((a - 1.15) / 0.83)
    : k.key === 'slicker'
      ? 0.205 + 0.017 * cos(a * 2)
      : k.key === 'watch'
        ? 0.315 + 0.039 * cos(a * 1.77)
        : 0.338 + 0.026 * cos(a * 3.14);
const lapel = (k: Cut) =>
  k.key === 'scrubs' ? 0.318 : k.key === 'field' || k.key === 'watch' ? 0.344 : 0.397;

export function facing(p: Person, k: Cut, a: number, y: number): number {
  const side = abs(a);
  const start = turn(side, k);
  const high = ease((y - start) * 137);
  const drab = k.yoke,
    c = p.shirt;
  const dark = mixPaint(c, drab, 0.61);
  const end = k.length + 0.066;
  const shade = ease((end - y) * 72);
  const bib = ease((0.81 - side) * 26) * ease((0.33 - y) * 137);
  switch (k.key) {
    case 'apron':
      return mixPaint(c, drab, max(bib, ease((0.161 - y) * 94)));
    case 'scrubs':
      return mixPaint(c, drab, 0.58 * ease((side - 0.789) * 8) * ease((0.395 - y) * 24));
    case 'fleece':
      return mixPaint(c, dark, max(shade, ease((side - 1) * 6) * 0.641));
    case 'slicker':
      return mixPaint(c, drab, 1 - high);
    case 'field':
      return mixPaint(c, drab, 0.624 * high);
    case 'rescue':
      return mixPaint(c, drab, max(high, shade) * 0.864);
    case 'watch':
      return mixPaint(c, drab, high * 0.771);
    default:
      return mixPaint(c, drab, max(shade, high) * 0.969);
  }
}
// Quilted down, ribbed waist and a box pleat in the back are cut into
// the continuous shell, so pocket edges follow the surface as it flexes.
export function drape(k: Cut, a: number, y: number, w: number) {
  const hem = k.length + 0.058;
  const top = turn(abs(a), k);
  const yoke = lobe((y - top) / 0.007);
  const side = abs(a);
  const front = lobe(a / 0.29);
  const plain = k.key === 'scrubs' || k.key === 'apron';
  const cord = plain ? 0 : 0.00193 * yoke;
  const seams = 0.0029 * lobe((side - 1.51) / 0.102) * ease((0.39 - y) * 8);
  const fold =
    sin(6 * a + 0.89 * sin(19 * y)) * 0.0021 + 0.00244 * sin(8 * a + 0.36 * cos(17 * y) + 21 * y);
  const wide = 0.43 + 0.57 * ease((0.308 - y) * 14);
  let result = 0.67 * w + fold * wide - seams - cord;
  if (k.key === 'watch') {
    const down = sin(54.3 * (y - 0.11) + 0.49 * cos(a * 3));
    result += (0.001 + 0.012 * abs(down) ** 0.56) * (1 - 0.87 * front) * ease((top - y) * 37);
  } else if (k.key === 'fleece' || k.key === 'courier') {
    result += 0.0037 * lobe((y - hem - 0.031) / 0.016) - 0.005 * lobe((y - hem) / 0.007);
  } else if (k.key === 'rescue' || k.key === 'field') {
    result += (0.003 * sin(26 * a + 0.341 * sin(16 * y)) - 0.002) * ease((side - 1.56) * 5);
  } else if (k.key === 'scrubs') {
    result -= 0.006 * lobe((y - 0.183) / 0.08) * ease((side - 0.847) * 9);
  } else if (k.key === 'apron') {
    result += 0.006 * lobe((y - 0.235) / 0.109) * ease((1 - side) * 4);
  }
  return result;
}

// A curved band over the coat. y is the lower pattern line. Front is
// centred on a=0, +X is the wearer's right. Keep tape off the placket.
function band(
  f: Forge,
  at: Ellipse,
  near: boolean,
  mat: Paint,
  low: (a: number) => number,
  h: number,
  d: number,
  sign = 0,
) {
  const start = sign ? sign * 0.104 : -PI;
  const dir = sign ? sign * (PI - 0.104) : tau;
  const curve = (u: number, v: number) => {
    const a = start + dir * u;
    return at(a, low(abs(a)) + h * v, d + 0.00097 * sin(v * PI));
  };
  f.surface(mat, near ? (sign ? 34 : 58) : sign ? 10 : 16, near ? 3 : 1, curve, {
    loop: !sign,
    reverse: sign >= 0,
  });
}
function fasten(f: Forge, at: Ellipse, k: Cut, near: boolean, c: number) {
  const base = k.length + 0.072;
  if (k.key === 'fleece' || k.key === 'apron' || k.key === 'scrubs') return;
  const height = lapel(k);
  const zip = k.key === 'courier' || k.key === 'slicker' || k.key === 'watch';
  const width = zip ? 0.069 : 0.102;
  const shade = tint(c, 0.751);
  patch(f, canvas(shade), at, -width, width, base, height + 0.002, 0.0038, 3, near ? 44 : 11);
  if (!near) return;
  for (const s of [-1, 1]) {
    seam(
      f,
      weave(tint(c, 1.27)),
      (u) => at(s * (width - 0.019), base + u * (height - base), 0.0057),
      39,
      0.00089,
    );
  }
  if (zip) {
    patch(
      f,
      (u, v, i, j) => steel(tint(0x615f53, (i + j) % 2 ? 0.76 : 1.18)),
      at,
      -0.023,
      0.023,
      base,
      height,
      0.0066,
      2,
      87,
    );
    const station = at(0, height - 0.004, 0.009);
    f.block(zipper, station, [0.011, 0.013, 0.007], 0.002);
    f.tube(
      brass,
      [station, add(station, [0.006, -0.009, -0.006]), add(station, [0.002, -0.025, -0.005])],
      0.00181,
      6,
    );
    f.block(leather(k.yoke), add(station, [0.003, -0.027, -0.006]), [0.009, 0.022, 0.004], 0.0016);
  } else {
    for (let i = 0; i < 5; i++) {
      const y = base + 0.014 + (i * (height - base - 0.029)) / 4;
      f.oval(gunmetal, at(0.029, y, 0.007), [0.006, 0.006, 0.0028], 9, 4);
      f.oval(steel(0x968674), at(0.029, y, 0.009), [0.0037, 0.0037, 0.0019], 7, 4);
    }
  }
}

/** Neck insert and an open V on scrubs or a button-front overshirt. */
export function opening(f: Forge, at: Ellipse, k: Cut, near: boolean, c: number) {
  const scrub = k.key === 'scrubs';
  if (k.key === 'apron' || k.key === 'fleece') return;
  const start = lapel(k);
  const lining = k.lining;
  const end = 0.452;
  const outside = scrub ? 0.46 : 0.369;
  const line = (s: number, v: number, u: number) => s * (0.01 + outside * v + 0.132 * u);
  f.surface(
    (u, v) => weave(tint(lining, 0.775 + 0.14 * v + 0.137 * cos(u * 7))),
    near ? 10 : 4,
    near ? 14 : 6,
    (u, v) => at(line(u * 2 - 1, v, 0.35), start + (end - start) * v, 0.0045),
    { reverse: true },
  );
  for (const s of [-1, 1]) {
    const rim = (u: number, v: number, h = 0) => {
      const a = line(s, v, u);
      const fold = cos(PI * (u - 0.5));
      return at(a, start + v * (end - start) - u * 0.007, 0.0088 + 0.002 * fold + h);
    };
    f.surface(
      (u, v) => canvas(tint(scrub ? k.yoke : c, 0.851 + 0.27 * sin(PI * u))),
      near ? 4 : 2,
      near ? 17 : 6,
      (u, v) => rim(u, v),
      { reverse: s > 0 },
    );
    if (!scrub && k.key !== 'slicker') {
      // A folded lapel curls forward and then drops to a point
      // below the throat. Anchor along the V, away from the bag strap.
      const leaf = (u: number, v: number, h = 0) => {
        const f = 0.49 + 0.51 * v;
        const a = s * (0.02 + outside * f + u * (0.519 - 0.157 * v));
        const y = start + f * (end - start) + u * (-0.049 + 0.041 * v) + 0.005 * sin(u * PI);
        return at(
          a,
          y,
          0.011 + v * 0.002 + 0.009 * sin(PI * u) + 0.006 * cos(PI * v * 0.5) * u + h,
        );
      };
      f.surface(
        (u, v) => canvas(tint(c, 0.63 + 0.33 * u + 0.12 * sin(v * 3.1))),
        near ? 9 : 4,
        near ? 8 : 3,
        (u, v) => leaf(u, v),
        { reverse: s > 0 },
      );
      if (near) {
        seam(f, canvas(tint(c, 1.211)), (u) => leaf(u, 0, 0.001), 9, 0.0016);
        seam(f, canvas(tint(c, 0.55)), (v) => leaf(1, v, 0.001), 8, 0.00186);
      }
    }
    if (near)
      seam(f, canvas(scrub ? k.trim : tint(c, 1.14)), (v) => rim(0.13, v, 0.0011), 17, 0.00118);
  }
}
function credential(f: Forge, at: Ellipse, k: Cut) {
  // Staff pass clipped over the pocket, with a clear sleeve, faded
  // portrait and bars printed along its low edge.
  const rect = (c: Paint, a: number, b: number, y: number, h: number, d: number) =>
    patch(f, c, at, -b, -a, y, y + h, d, 6, 5);
  rect(canvas(0x322c2c), 0.199, 0.61, 0.233, 0.081, 0.019);
  rect([0xb5afa1, M.plastic], 0.217, 0.593, 0.236, 0.075, 0.02);
  rect(canvas(k.yoke), 0.221, 0.59, 0.289, 0.02, 0.021);
  rect(steel(0x655640), 0.339, 0.463, 0.302, 0.025, 0.022);
  rect(canvas(0x6e7b77), 0.401, 0.565, 0.25, 0.031, 0.021);
  f.oval(canvas(0x473c3b), at(-0.481, 0.269, 0.022), [0.0075, 0.009, 0.004], 7, 5);
  for (let i = 0; i < 4; i++)
    rect(canvas(0x635d54), 0.24, 0.384 - 0.011 * (i % 3), 0.257 + 0.006 * i, 0.0021, 0.021);
  for (let i = 0; i < 13; i++)
    rect(
      canvas(0x464139),
      0.249 + i * 0.024,
      0.256 + i * 0.024 + 0.01 * (i % 2),
      0.24,
      0.0067,
      0.021,
    );
}

export function outerwear(f: Forge, p: Person, k: Cut, at: Ellipse, near: boolean) {
  const c = p.shirt;
  const hem = k.length + 0.063;
  const work = k.key === 'apron';
  const zip = k.key === 'slicker' || k.key === 'courier';
  const warm = k.key === 'fleece';
  const medic = k.key === 'scrubs';
  const stripe = k.key === 'rescue';
  const guard = k.key === 'watch';
  const dark = work || zip || stripe ? k.yoke : tint(c, 0.751);
  const worn = canvas(tint(dark, 0.831));
  if (!medic && !work) {
    const h = warm ? 0.036 : 0.019;
    patch(
      f,
      (u, v) =>
        weave(
          tint(
            warm ? tint(c, 0.72) : dark,
            0.853 + 0.131 * cos(v * 15.7) + 0.089 * cos(u * PI * 74),
          ),
        ),
      at,
      -PI,
      PI,
      hem - h,
      hem,
      0.0045,
      near ? 62 : 18,
      near ? 6 : 2,
    );
    if (near) seam(f, canvas(tint(c, 0.872)), (t) => at(t * tau, hem - 0.004, 0.006), 56, 0.00153);
  }
  if (work) {
    patch(f, canvas(k.yoke), at, -0.799, 0.799, 0.119, 0.336, 0.0056, near ? 17 : 6, near ? 28 : 8);
    patch(
      f,
      leather(tint(k.yoke, 0.67)),
      at,
      -0.799,
      0.799,
      0.318,
      0.337,
      0.0093,
      near ? 16 : 6,
      3,
    );
    const bib: Ellipse = (a, y, d = 0) => at(a, y, d + 0.009);
    pouch(f, tint(k.yoke, 1.09), bib, -0.588, 0.523, 0.178, 0.289, 0.012, near);
    if (near) {
      for (const s of [-1, 1]) {
        const anchor = bib(0.68 * s, 0.323, 0.015);
        f.oval(brass, anchor, [0.01, 0.011, 0.008], 9, 6);
        seam(f, canvas(0x977a56), (v) => bib(s * 0.739, 0.098 + 0.221 * v, 0.001), 24, 0.0012);
      }
      for (const a of [-0.132, -0.181, -0.234]) {
        f.tube(
          canvas(a === -0.181 ? 0xb4a774 : 0x50352f),
          [bib(a, 0.273, 0.009), bib(a + 0.033, 0.317, 0.009)],
          0.0034,
          6,
        );
      }
    }
  } else if (warm) {
    const y = 0.116;
    const flow = (u: number, v: number, d = 0) => {
      const h = 0.082 * u * u * v;
      const a = (u * 2 - 1) * (0.926 - 0.446 * v ** 2);
      return at(
        a,
        y + 0.123 * v,
        0.007 + 0.015 * sin(v * PI) * cos((u - 0.5) * PI) + 0.004 * sin(h * 37) + d,
      );
    };
    f.surface(
      (u, v) => weave(tint(c, 0.671 + 0.16 * sin(PI * v) + 0.122 * cos(u * 11 + v * 6))),
      near ? 22 : 8,
      near ? 17 : 4,
      (u, v) => flow(u, v),
      { reverse: true },
    );
    if (near) {
      for (const t of [0, 1]) {
        seam(f, worn, (v) => flow(t, v, 0.0008), 24, 0.0046);
        seam(f, canvas(tint(c, 1.21)), (u) => flow(u, t, 0.0017), 19, 0.0011);
        seam(
          f,
          canvas(tint(c, 0.581)),
          (v) => at((t * 2 - 1) * (0.97 - 0.446 * v * v), y + 0.123 * v, 0.004),
          15,
          0.003,
        );
      }
      for (let i = 0; i < 3; i++)
        patch(
          f,
          canvas(i === 2 ? 0x54716d : 0x98968a),
          at,
          -0.304 + i * 0.124,
          -0.211 + i * 0.124,
          0.31 + 0.008 * i,
          0.327 + 0.008 * i,
          0.0051,
          3,
          5,
        );
    }
  } else if (medic) {
    for (const s of [-1, 1])
      pouch(f, tint(c, 0.911), at, s * 0.134, s * 0.806, 0.123, 0.225, 0.013, near);
    if (near) {
      pouch(f, tint(c, 1.132), at, 0.18, 0.689, 0.245, 0.312, 0.009, true);
      for (const i of [0, 1]) {
        const a = 0.363 + 0.087 * i;
        f.tube(
          steel(i ? 0x94594b : 0x444842),
          [at(a, 0.306, 0.012), at(a + 0.022, 0.35 - i * 0.012, 0.011)],
          0.0037,
          7,
        );
      }
      credential(f, at, k);
    }
  } else {
    for (const s of [-1, 1]) {
      const line = (a: number) => turn(a, k);
      if (!guard && k.key !== 'field') {
        band(f, at, near, canvas(k.trim), line, stripe ? 0.017 : 0.009, 0.0056, s);
        if (near)
          band(f, at, true, canvas(tint(c, 1.091)), (a) => line(a) - 0.005, 0.0023, 0.0053, s);
      } else if (near) {
        band(f, at, true, worn, line, 0.005, 0.005, s);
        band(f, at, true, canvas(tint(k.trim, 0.83)), (a) => line(a) - 0.004, 0.002, 0.006, s);
      }
      if (!zip && !guard) {
        pouch(f, tint(c, 0.94), at, 0.145 * s, 0.649 * s, 0.226, 0.31, 0.013, near);
        if (!stripe) pouch(f, tint(c, 0.81), at, 0.141 * s, 0.816 * s, 0.108, 0.195, 0.015, near);
      } else if (near) {
        const access = (v: number, h = 0, d = 0) =>
          at(s * (0.42 + 0.227 * v + h), hem + 0.021 + 0.102 * v, d + 0.006);
        seam(f, canvas(tint(c, 0.678)), (u) => access(u), 18, 0.0089);
        seam(f, weave(tint(c, 1.171)), (u) => access(u, -0.048, 0.0041), 17, 0.00162);
        seam(f, canvas(0x362e28), (u) => access(u, 0, 0.006), 20, 0.0038);
      }
    }
    if (stripe || k.key === 'courier') {
      const base = stripe ? 0.202 : 0.167;
      band(f, at, near, canvas(k.trim), () => base, stripe ? 0.023 : 0.013, 0.0057);
      if (near) band(f, at, near, worn, () => base - 0.007, 0.004, 0.0051);
    }
    if (near) {
      const x = guard ? -0.39 : 0.384,
        y = guard ? 0.312 : stripe ? 0.318 : k.key === 'field' ? 0.329 : 0.29;
      const pos = at(x, y, 0.014);
      const col = guard ? 0x504030 : k.yoke;
      const badge = stripe
        ? 'MB-5'
        : k.key === 'courier'
          ? 'MELLOW'
          : guard
            ? 'WATCH'
            : k.key === 'field'
              ? 'FP-8'
              : 'MB-4';
      f.block(canvas(col), pos, [0.067, 0.023, 0.009], 0.003);
      letter(
        f,
        canvas(k.trim),
        badge,
        add(pos, [0, 0, -0.0048]),
        [-1, 0, 0],
        [0, 1, 0],
        0.0108,
        0.173,
      );
    }
  }
  if (near) {
    for (const s of [-1, 1])
      seam(
        f,
        canvas(tint(c, 0.611)),
        (v) => at(s * (1.51 + 0.04 * sin(PI * v)), 0.088 + 0.274 * v, 0.004),
        29,
        0.00184,
      );
  }
  fasten(f, at, k, near, c);
  opening(f, at, k, near, c);
}

// The sleeve and its inset pieces share the same rest surface. These
// elements inherit its shoulder weights and bend with the forearm.
export function finishSleeve(
  f: Forge,
  cut: Cut,
  top: Ellipse,
  hem: number,
  s: number,
  colour: number,
  elbow: number,
) {
  const shade = mixPaint(colour, cut.yoke, 0.61);
  const binding = canvas(tint(shade, 0.687));
  const yarn = weave(mixPaint(colour, cut.trim, 0.231));
  const cap = (u: number, gap = 0, d = 0.0026) => {
    const a = 0.079 + u * 2.986;
    const y = -0.073 + 0.087 * sin(a) - 0.021 * cos(a) + gap;
    return top(s * a, y, d);
  };
  seam(f, binding, (u) => cap(u), 32, 0.00253);
  seam(f, yarn, (u) => cap(u, -0.0051, 0.003), 32, 0.00081);
  // Doubled back seam and the pleat opening at the cuff.
  const line = (t: number, gap = 0, r = 0.0028) => {
    const a = 2.38 + 0.24 * sin(t * 3.81) + 0.087 * cos(9 * t) + gap;
    return top(s * a, hem + 0.026 - (hem + 0.021) * t, r);
  };
  const n = Math.ceil(-hem * 107);
  seam(f, binding, (u) => line(u), n, 0.0022);
  seam(f, yarn, (u) => line(u, -0.112), n, 0.00093);
  if (hem < -0.337) {
    // Offset arch of a doubled elbow panel, sewn flat along the inside
    // edge. Fleece and field jackets have a tougher contrast inset.
    const strong = cut.key === 'fleece' || cut.key === 'field' || cut.key === 'watch';
    const centre = 1.736;
    const panel = (a: number, t: number, h: number) => {
      const y = -elbow + 0.122 * t;
      const x = centre + 0.846 * a * (0.92 - 0.21 * t * t) + 0.216 * t;
      return top(x * s, y, h);
    };
    if (strong) {
      f.surface(
        (u, v) => canvas(tint(shade, 0.824 + 0.05 * cos(v * 7.7 + u * 2))),
        14,
        27,
        (u, v) => panel(u * 2 - 1, v * 2 - 1, 0.0027),
        { reverse: s > 0 },
      );
      for (const end of [-1, 1]) {
        seam(f, binding, (u) => panel(end, u * 2 - 1, 0.0038), 27, 0.0024);
        seam(f, yarn, (u) => panel(end * 0.881, u * 2 - 1, 0.0043), 27, 0.00086);
        seam(f, binding, (u) => panel(u * 2 - 1, end, 0.0034), 14, 0.0023);
      }
    }
    if (cut.key === 'fleece') {
      // Compressed rows of rib knit beside the elastic.
      f.surface(
        (u, v) => weave(tint(shade, 0.727 + 0.116 * cos(u * tau * 26) + 0.064 * sin(v * 9))),
        65,
        4,
        (u, v) => top(u * tau, hem + 0.024 * v, 0.0054 + 0.00087 * cos(tau * 26 * u)),
        { loop: true, reverse: true },
      );
      seam(f, yarn, (u) => top(u * tau, hem + 0.023, 0.0064), 32, 0.001);
    }
  }
  if (cut.key === 'watch')
    for (let i = 0; i < 3; i++) {
      const at = -0.089 - i * 0.059;
      seam(f, binding, (u) => top(tau * u, at + 0.015 * sin(tau * u + 0.7), 0.0018), 28, 0.00153);
    }
  if ((cut.key === 'fleece' || cut.key === 'watch') && s > 0) {
    // Embroidered roundel. Sunset over the harbour.
    const at = (x: number, y: number, h = 0.0066) =>
      top(s * (1.361 + x * 0.53), -0.077 + 0.034 * y, h);
    f.surface(
      (u, v) => weave(tint(0x283734, 0.86 + 0.13 * sin(u * 4.2))),
      // Map a square to a disc without collapsing a row at the pole.
      14,
      14,
      (u, v) => {
        const x = u * 2 - 1,
          y = v * 2 - 1;
        return at(x * Math.sqrt(1 - 0.5 * y * y), y * Math.sqrt(1 - 0.5 * x * x), 0.004);
      },
      { reverse: s > 0 },
    );
    for (const k of [0.958, 0.827])
      seam(
        f,
        weave(k > 0.9 ? 0x33332d : 0xc2b89a),
        (u) => at(k * cos(tau * u), k * sin(tau * u), 0.005),
        26,
        k > 0.9 ? 0.00201 : 0.00112,
      );
    const orange = weave(0xbb7043);
    for (let i = 0; i < 6; i++) {
      const y = i * 0.057,
        w = Math.sqrt(0.36 ** 2 - y * y);
      seam(f, orange, (u) => at(w * (2 * u - 1), y + 0.071), 6, 0.00133);
    }
    for (const k of [1, 2, 3])
      seam(
        f,
        weave(0xb0b3a0),
        (u) => at((u - 0.5) * (1.41 - k * 0.21), 0.034 * sin(u * 8 + k) - 0.13 * k),
        9,
        0.00135,
      );
  }
}
