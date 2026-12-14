// The people on the street before the outbreak. Each garment hangs on the
// same ribcage and pelvis as the work clothes. Wear, colour, length and
// shoulder width are per look so a distant crowd keeps its silhouettes.
import { type Forge, type V, M, add, ease, tint, mixPaint, tau } from './forge';
import type { WalkerExtra } from '../cast';
import { type Person, sampler } from './profile';
import { type Ellipse, canvas, weave, steel, brass, patch, pouch, seam } from './garments';

const { abs, sin, cos, exp, PI, max, min } = Math;
const spot = (d: number) => exp(-d * d);
const both = [-1, 1];
const thread = weave(0xb6a88c),
  ash = canvas(0x39332b);

// Extra room, point on the pattern to hang the hem, dropped tail, and side
// where the seam has been pulled loose. A tucked-in uniform has no tails.
const cuts = {
  teddy: { space: 0.011, hem: 0.065, drop: 0.022, pull: -1, neck: 0x9a9380, cuff: 0.161 },
  bandage: { space: 0.016, hem: 0.054, drop: 0.069, pull: 1, neck: 0x633d39, cuff: 0.447 },
  bow: { space: 0.001, hem: 0.095, drop: 0.004, pull: 1, neck: 0x65443b, cuff: 0.126 },
  badge: { space: 0.005, hem: 0.144, drop: 0, pull: -1, neck: 0x383d41, cuff: 0.189 },
  phones: { space: 0.019, hem: 0.056, drop: 0.014, pull: -1, neck: 0x66514a, cuff: 0.421 },
  specs: { space: 0.008, hem: 0.059, drop: 0.071, pull: 1, neck: 0x948570, cuff: 0.331 },
} as const;
export type StreetCut = (typeof cuts)[WalkerExtra];
export function streetWear(p: Person) {
  return p.look.zombie === 'walker' && p.look.extra ? cuts[p.look.extra] : undefined;
}
export function streetSleeve(p: Person, s: number, a: number, y: number) {
  const c = p.shirt;
  switch (p.look.extra) {
    case 'badge':
      return mixPaint(c, 0x394653, ease((y + 0.052) * 47));
    case 'phones':
      return mixPaint(0xaaa08d, 0x51434e, 0.389 + 0.142 * cos(a * 3 + y * 22));
    case 'specs':
      return mixPaint(c, 0x2a3936, 0.333);
    case 'teddy':
      return tartan(c, a * 0.464 + s * 0.477, y);
    default:
      return c;
  }
}
function tartan(c: number, a: number, y: number) {
  const u = a * 12.5 + 0.326 * sin(28 * y);
  const v = y * 112 + cos(a * 4.2) * 0.326;
  const blue = mixPaint(c, 0x222832, (0.56 + 0.169 * cos(v)) * (1 + cos(u)) * 0.5);
  return mixPaint(
    tint(blue, 0.852 + cos(v) * 0.231),
    0x908883,
    0.293 * spot(cos(v * 0.5 - 0.25) * 3),
  );
}
const opening = (w: WalkerExtra, a: number, y: number) => {
  const d =
    w === 'teddy'
      ? 0.219 + 0.356 * ease((y - 0.252) * 5.69)
      : 0.347 + 0.253 * ease((y - 0.148) * 5.33);
  return d + 0.144 * sin(12 * y + 0.621) * Math.sign(a || 1);
};
export function streetDye(p: Person, a: number, y: number) {
  const w = p.look.extra!,
    k = cuts[w],
    c = p.shirt;
  const side = abs(a);
  const shoulder = 0.421 - 0.078 * sin(a) ** 2 + 0.031 * cos(3 * a);
  const edge = ease((y - shoulder) * 98);
  const low = ease((k.hem + 0.044 - y) * 155);
  const top = ease((y - 0.237) * 7);
  const wet = spot((a - 0.43 * k.pull + 0.178 * sin(23 * y)) / 0.431) * spot((y - 0.336) / 0.11);
  const spill =
    wet * ease((0.67 + sin(16 * a - 17 * y) + cos(a * 19 + 11 * y)) * 0.88) + 0.37 * low;
  let dye = c;
  switch (w) {
    case 'teddy':
    case 'specs': {
      const interior = mixPaint(k.neck, 0x3a241e, 0.76 * wet);
      const outer =
        w === 'teddy'
          ? tartan(c, a, y)
          : mixPaint(c, 0x253834, 0.175 + 0.147 * sin(a * 18 + sin(y * 15)));
      dye = mixPaint(interior, outer, ease((side - opening(w, a, y)) * 31 + 0.49));
      break;
    }
    case 'badge':
      dye = mixPaint(c, 0x343e46, edge);
      break;
    case 'bandage':
      dye = mixPaint(c, k.neck, max(low, ease((0.074 - abs(a - 0.45 + y * 2.35)) * 13)));
      break;
    case 'bow':
      dye = mixPaint(c, 0x703727, 0.381 * ease((side - 1.34) * 7) + 0.286 * low);
      break;
    case 'phones':
      dye = mixPaint(c, 0x29252d, max(low, 0.72 * edge, 0.583 * ease((side - 0.964) * 7) * top));
      break;
  }
  const collar = w === 'badge' || w === 'bandage' ? 0.411 : 0.437;
  const throat = ease((y - collar) * 47) * spot(a / 0.537);
  return mixPaint(mixPaint(dye, 0x451612, min(0.81, spill * 0.83)), tint(p.skin, 0.776), throat);
}

export function streetShape(q: V, w: WalkerExtra, k: StreetCut, a: number, y: number) {
  const shoulder = ease((y - 0.321) / 0.12);
  const slack = ease((0.21 - y) / 0.11);
  const fit = ease((y - k.hem + 0.021) / 0.057);
  const side = abs(a);
  const lapel = w === 'teddy' || w === 'specs';
  const tuck = w === 'badge';
  const edge = spot((side - opening(w, a, y)) / 0.23);
  const lap = lapel ? (edge * 0.014 - 0.013 * spot(a / 0.49)) * ease((0.435 - y) * 22) : 0;
  const fold =
    0.0023 * sin(15 * a + sin(11 * y)) + 0.0039 * cos(7 * a - 3 * y) + 0.0021 * cos(a * 21 + y * 8);
  const slackX = tuck ? 0 : w === 'bow' ? -0.001 : 0.008 + 0.003 * sin(5 * a + 1.21);
  const hem = (slackX + fold) * slack + lap;
  q[0] += sin(a) * hem;
  q[2] -= cos(a) * (hem + k.space * (0.486 + spot((y - 0.153) / 0.131)));
  q[1] -= 0.008 * shoulder * spot((abs(q[0]) - 0.16) / 0.056);
  // The clavicles dip into the notch between them. Follow this curve
  // with the binding, both facings and any hanging accessories.
  // The outer shoulder strengthens the ridge of the sleeve head and
  // folds inwards to meet the underarm. Follow the same seam in motion.
  const yoke = ease((abs(q[0]) - 0.089) / 0.073) * shoulder;
  q[1] += 0.0037 * yoke;
  q[2] -= 0.0024 * cos(a) * yoke;
  const front = max(0, cos(a));
  const lower = 0.007 + 0.019 * front * front + 0.008 * spot(a / 0.235);
  const nearNeck = 1 - ease((abs(q[0]) - 0.055) / 0.078);
  q[1] -= lower * nearNeck * ease((y - 0.328) / 0.139);
  q[2] -= 0.0056 * front * spot((y - 0.38) / 0.039) * spot((abs(a) - 0.315) / 0.17);
  q[0] *= 1 - 0.246 * (1 - fit);
  q[2] *= 1 - 0.297 * (1 - fit);
  if (!tuck) {
    const rip = ease((k.hem + 0.08 - y) * 15);
    const tail = (0.758 + 0.31 * cos(a * 2.12) + 0.354 * k.pull * sin(a)) * k.drop;
    q[1] -= (tail + 0.006 * sin(5 * a) + 0.004 * cos(3 * a) + 0.018 * k.pull * sin(a)) * rip;
  }
  return q;
}

// Anchor facings and torn edges at the actual sleeve/torso surface. The
// outer 4 mm roll back into the jacket with a separate strip of lining.
function lapels(f: Forge, p: Person, at: Ellipse, near: boolean) {
  const c = p.shirt,
    w = p.look.extra!,
    k = cuts[w];
  for (const s of both) {
    const start = k.hem + 0.039;
    const len = 0.454 - start;
    const curve = (u: number, v: number, d = 0) => {
      const y = start + len * v;
      const openingAt = opening(w, s, y) - 0.124;
      const turn = ease((v - 0.683) * 3.72);
      const a = s * (openingAt + u * (0.282 + turn * 0.187));
      const depth = 0.007 + 0.012 * (1 - u) ** 1.5 + 0.011 * turn * sin(PI * u);
      const q = at(a, y, d + depth);
      q[0] += s * turn * 0.023 * (1 - u);
      q[2] -= 0.013 * turn * (1 - u);
      return q;
    };
    f.surface(
      (u, v) => canvas(tint(c, 0.72 + 0.387 * cos(6 * u) + 0.093 * sin(27 * v))),
      near ? 9 : 3,
      near ? 38 : 9,
      (u, v) => curve(u, v),
      { reverse: s > 0 },
    );
    if (near) {
      seam(f, canvas(tint(c, 0.541)), (t) => curve(0, t), 36, 0.0039);
      seam(f, canvas(tint(c, 1.25)), (t) => curve(0.166, t, 0.0016), 36, 0.0012);
      if (w === 'teddy') {
        for (let i = 1; i < 6; i++) {
          const v = (i - 0.67) / 5.7;
          if (s === 1 && i !== 3)
            f.oval([0x92866e, M.plastic], curve(0.346, v, 0.0023), [0.005, 0.005, 0.0028], 8, 4);
          if (s === -1) seam(f, ash, (t) => curve(0.345, v + 0.025 * (t - 0.5), 0.002), 3, 0.00147);
        }
        pouch(f, tint(c, 0.826), at, s * 0.524, s * 1.08, 0.255, 0.342, 0.008, near);
      } else {
        pouch(f, 0x324e47, at, s * 0.446, s * 1.129, 0.128, 0.213, 0.009, near);
        for (let i = 0; i < 3; i++)
          seam(f, canvas(tint(c, 0.834)), (t) => curve(0.525 + i * 0.152, t, 0.002), 24, 0.00117);
      }
    }
  }
}
function gauze(f: Forge, p: Person, at: Ellipse, near: boolean) {
  const rng = sampler(p.seed);
  for (let i = 0; i < 4; i++) {
    const y = 0.215 + i * 0.039;
    const roll = (u: number, v: number, d = 0) => {
      const a = (u - 0.5) * tau;
      return at(
        a,
        y +
          v * 0.062 -
          0.019 * sin(a + i * 0.721) +
          0.0025 * cos(a * 9 + v * 8 + i) +
          0.0061 * cos(3 * a + i),
        0.008 + 0.0033 * i + 0.0027 * sin(v * 11 + i) + 0.0017 * cos(2 * a + i) + d,
      );
    };
    f.surface(
      (u, v) => {
        const x = (u - 0.547) * tau,
          vv = y + 0.062 * v;
        const stain =
          spot((x + 0.46 * sin(12 * vv) + 0.14 * cos(x * 12)) / 0.564) * spot((vv - 0.292) / 0.091);
        const scab = ease((stain - 0.117) * 1.55);
        const c = mixPaint(0xb7ae9b, 0x501812, scab);
        return [
          tint(c, 0.802 + 0.139 * sin(PI * v) + 0.061 * cos(31 * u) + 0.089 * cos(13 * v + u * 19)),
          M.linen,
        ];
      },
      near ? 49 : 15,
      near ? 9 : 3,
      (u, v) => roll(u, v),
      { loop: true, reverse: true },
    );
    if (near) {
      // Raised selvedge with a loose return along each roll.
      for (const v of [0.032, 0.933]) {
        seam(
          f,
          [tint(0xbcae94, v < 0.1 ? 0.729 : 0.793), M.linen],
          (t) => roll(t, v, 0.00081),
          67,
          0.00103,
        );
      }
    }
    if (near && i === 3) {
      for (let j = 0; j < 17; j++) {
        const u = 0.321 + rng() * 0.34;
        const len = 0.004 + rng() * 0.017;
        seam(
          f,
          weave(tint(0xa89683, 0.64 + rng() * 0.6)),
          (t) => add(roll(u, 0.018, 0.002), [0.0034 * sin(4 * t), -t * len, -0.005 * t]),
          4,
          0.00057,
        );
      }
    }
  }
}

// Stretched neck binding. Different dropped necklines follow the shoulders.
function binding(f: Forge, at: Ellipse, k: StreetCut, w: WalkerExtra, near: boolean, p: Person) {
  const drop = w === 'badge' ? 0.057 : w === 'bandage' ? 0.043 : w === 'bow' ? 0.022 : 0.013;
  const vneck = w === 'badge' || w === 'bandage';
  const height = (a: number, v: number) => {
    const fr = max(0, cos(a));
    const open = vneck ? Math.exp(-((abs(a) / 0.41) ** 1.72)) : fr ** 3;
    return 0.453 + 0.009 * v + 0.003 * abs(sin(a)) - drop * open;
  };
  // A separate skin surface from the inside lip of the collar to the
  // base of the neck. Its colour and specular response stay with the
  // person when cotton and denim are dyed.
  const count = near ? 46 : 18;
  f.surface(
    (u, v) => {
      const a = (u - 0.5) * tau;
      const shade = 0.592 + 0.179 * sin(v * PI) - 0.117 * spot(a / 0.29) + 0.064 * sin(2.9 * a);
      return [tint(p.skin, shade), M.infected];
    },
    count,
    near ? 8 : 3,
    (u, v) => {
      const a = (u - 0.5) * tau;
      const lo = height(a, 0.79);
      const h = lo + (0.4665 - lo) * min(1, 1.27 * v);
      const q = at(a, h, 0.0037 + 0.0018 * sin(PI * v));
      const fr = max(0, cos(a));
      q[1] += 0.0064 * sin(PI * v) * fr * spot((abs(a) - 0.39) / 0.32);
      q[2] -= 0.0032 * fr * spot((abs(a) - 0.47 - 0.35 * v) / 0.18) * sin(PI * v);
      // Turn under the neck before the shirt cap becomes exposed.
      const join = ease((v - 0.782) / 0.218);
      q[0] += (0.038 * p.muscle * sin(a) - q[0]) * join;
      q[2] += (-0.012 - 0.035 * cos(a) - q[2]) * join;
      q[1] += 0.0047 * v + 0.0018 * sin(PI * v) + (0.463 - q[1]) * join;
      return q;
    },
    { loop: true, reverse: true },
  );
  const ring = (t: number, v: number, d = 0) => {
    const a = (t - 0.5) * tau;
    return at(a, height(a, v), 0.0024 + 0.0034 * sin(PI * v) + d);
  };
  f.surface(
    (u, v) => weave(tint(k.neck, 0.773 + 0.179 * cos(8 * v))),
    near ? 43 : 14,
    near ? 7 : 3,
    (u, v) => ring(u, v),
    { loop: true, reverse: true },
  );
  if (near) {
    seam(f, weave(tint(k.neck, 1.18)), (u) => ring(u, 0.227, 0.0022), 49, 0.00104);
    seam(f, canvas(tint(k.neck, 0.68)), (u) => ring(u, 0.841, 0.0022), 49, 0.00123);
    for (const s of both) {
      // Stay stitches on the bias across the collarbone.
      const join = (u: number, off = 0) =>
        at(
          s * (0.611 + 0.391 * u),
          0.451 - 0.071 * u + 0.009 * sin(PI * u) + off,
          0.00264 - 0.006 * ease((u - 0.617) / 0.383),
        );
      seam(f, canvas(tint(p.shirt, 0.641)), (u) => join(u), 20, 0.00191);
      seam(f, weave(tint(p.shirt, 1.128)), (u) => join(u, -0.0043), 20, 0.00104);
    }
  }
}
function pinafore(f: Forge, at: Ellipse, near: boolean) {
  const pocket: Ellipse = (a, y, d = 0) => at(a, y, d + 0.012);
  const base = 0x6a4736;
  const cut = (u: number, v: number, d = 0) => {
    const a = (u - 0.5) * (1.27 + 1.646 * (1 - ease(v * 3.4)) + 0.058 * cos(7 * v));
    const y = 0.08 + v * (0.262 + 0.011 * cos(5 * u));
    return at(a, y, 0.0071 + 0.005 * sin(PI * v) + 0.003 * sin(u * 14 + 6 * v) + d);
  };
  f.surface(
    (u, v) =>
      weave(
        tint(
          mixPaint(base, 0x3b1f18, spot((u - 0.36) / 0.17) * spot((v - 0.78) / 0.29)),
          0.956 + 0.172 * cos(u * 21 + 7 * v) + 0.094 * sin(v * 13),
        ),
      ),
    near ? 26 : 9,
    near ? 28 : 7,
    (u, v) => cut(u, v),
    { reverse: true },
  );
  for (const s of both) {
    const strap = (u: number, v: number) => {
      const a = s * (0.441 + 0.189 * u + 0.136 * v);
      return at(a, 0.329 + v * 0.117, 0.015 + 0.0023 * sin(22 * v + 5 * u));
    };
    f.surface(
      (u, v) => canvas(tint(base, 1.061 + 0.13 * cos(9 * u))),
      near ? 6 : 2,
      near ? 15 : 5,
      strap,
      { reverse: s > 0 },
    );
    patch(
      f,
      canvas(base),
      at,
      s * 2.476,
      s * 2.701,
      0.157,
      0.449,
      0.007,
      near ? 4 : 2,
      near ? 24 : 5,
    );
    if (near) {
      f.oval(brass, strap(0.52, 0.083), [0.007, 0.007, 0.004], 9, 5);
      seam(f, canvas(0x9a8059), (u) => strap(0.18, u), 12, 0.00112);
      seam(f, canvas(0x9a8059), (u) => cut(0.5 + s * 0.48, u, 0.0023), 24, 0.0012);
    }
  }
  patch(f, canvas(0x553328), at, -PI, PI, 0.141, 0.172, 0.014, near ? 44 : 15, near ? 5 : 2);
  if (near) {
    seam(f, canvas(0x785847), (u) => cut(u, 1, 0.001), 27, 0.003);
    pouch(f, 0x795443, pocket, -0.47, 0.444, 0.178, 0.251, 0.012, near);
  }
}

// Fraying at diagonal tears, with an irregular loose flap and exposed
// undershirt. Keep it local to the panel instead of painting the same
// wounds on every figure.
function rag(f: Forge, at: Ellipse, p: Person, a: number, y: number, span: number, slope: number) {
  const rng = sampler(p.seed ^ Math.round(a * 5234));
  const slot = (u: number, v: number, d = 0) => {
    const r = 0.078 + 0.922 * sin(u * PI);
    const x = a + span * (u - 0.5);
    const h =
      y +
      u * slope +
      0.019 * r * (2 * v - 1) +
      0.003 * cos(21 * u + 4 * v) +
      0.0015 * sin(43 * u + v);
    return at(x, h, 0.006 + d);
  };
  f.surface(
    (u, v) => weave(tint(0x422722, 0.5 + 0.6 * v + 0.25 * cos(35 * u + v))),
    22,
    6,
    (u, v) => slot(u, v),
    { reverse: true },
  );
  f.surface(
    (u, v) => weave(tint(p.shirt, 0.623 + 0.204 * cos(28 * u + 6 * v) + 0.317 * v)),
    22,
    7,
    (u, v) => {
      const t = v * (0.073 + 0.927 * sin(u * PI));
      return add(slot(u, 0.232, 0.001 + 0.017 * t), [
        0.005 * t,
        -t * (0.036 + 0.015 * cos(23 * u)),
        -0.004 * t,
      ]);
    },
  );
  seam(f, weave(tint(p.shirt, 0.93)), (u) => slot(u, 0.917, 0.0024), 25, 0.0024);
  for (let i = 0; i < 11; i++) {
    const u = 0.173 + rng() * 0.646;
    const len = 0.004 + rng() * 0.023;
    const dx = 0.004 * (rng() - 0.5);
    seam(
      f,
      weave(tint(0xb5a58a, 0.63 + 0.45 * rng())),
      (t) => add(slot(u, 0.934, 0.004), [dx * t, -len * t, -0.0027 * sin(PI * t)]),
      4,
      0.00051,
    );
  }
}

export function civilians(f: Forge, p: Person, k: StreetCut, at: Ellipse, near: boolean) {
  const w = p.look.extra!;
  const c = p.shirt;
  binding(f, at, k, w, near, p);
  if (w !== 'badge') {
    const y = k.hem + 0.034;
    patch(
      f,
      (u, v) => weave(tint(c, 0.57 + 0.233 * sin(11 * v) + 0.141 * cos(42 * u))),
      at,
      -PI,
      PI,
      y - 0.019,
      y,
      0.0049,
      near ? 47 : 15,
      near ? 6 : 2,
    );
    if (near)
      seam(f, weave(tint(c, 1.26)), (t) => at(tau * (t - 0.5), y - 0.003, 0.0062), 54, 0.0013);
  }
  switch (w) {
    case 'teddy':
    case 'specs':
      lapels(f, p, at, near);
      if (near) rag(f, at, p, w === 'teddy' ? -0.832 : 0.741, 0.225, 0.63, -0.042);
      break;
    case 'bandage':
      gauze(f, p, at, near);
      if (near) rag(f, at, p, -0.442, 0.139, 0.522, 0.027);
      break;
    case 'bow':
      pinafore(f, at, near);
      if (near) rag(f, at, p, -2.344, 0.341, 0.77, -0.099);
      break;
    case 'phones':
      patch(
        f,
        canvas(0x372d37),
        at,
        -0.077,
        0.077,
        0.092,
        0.439,
        0.005,
        near ? 5 : 2,
        near ? 32 : 7,
      );
      if (near) {
        for (const s of both) {
          seam(f, canvas(0xa89573), (v) => at(s * 0.092, 0.095 + 0.346 * v, 0.008), 31, 0.0017);
          for (let i = 0; i < 4; i++)
            f.oval(
              steel(0x796951),
              at(s * 0.023, 0.145 + 0.067 * i, 0.009),
              [0.0042, 0.005, 0.0031],
              7,
              4,
            );
          seam(
            f,
            weave(0x978776),
            (u) => at(s * (0.48 + 0.434 * u), 0.137 + 0.093 * u, 0.007),
            13,
            0.0043,
          );
        }
        patch(f, canvas(0x3f3742), at, 0.221, 0.824, 0.273, 0.366, 0.0067, 11, 12);
        // Bend the chest print with its patch. A single tangent
        // plane lifts clear of the curved cloth in a running pose.
        for (const s of both)
          seam(
            f,
            canvas(0x51443c),
            (t) => at(0.52 + 0.287 * s, 0.277 + 0.083 * t, 0.0076),
            13,
            0.00188,
          );
        patch(f, thread, at, 0.317, 0.694, 0.337, 0.349, 0.0096, 9, 3);
        f.surface(
          thread,
          4,
          11,
          (u, v) => at(0.619 - 0.224 * v + 0.091 * (u - 0.5), 0.289 + 0.049 * v, 0.0094),
          { reverse: true },
        );
        rag(f, at, p, -0.521, 0.309, 0.712, 0.061);
      }
      if (near) varsityNumber(f, at);
      break;
    case 'badge':
      patch(
        f,
        canvas(0x47515a),
        at,
        -0.083,
        0.083,
        0.134,
        0.391,
        0.0057,
        near ? 4 : 2,
        near ? 26 : 8,
      );
      for (const s of both) {
        patch(
          f,
          canvas(0x48473f),
          at,
          s * 1.048,
          s * 0.699,
          0.397,
          0.445,
          0.008,
          near ? 6 : 3,
          near ? 8 : 2,
        );
        if (near) {
          seam(
            f,
            thread,
            (v) => at(s * (1.257 - 0.975 * v), 0.347 + 0.039 * v, 0.0047),
            19,
            0.0023,
          );
          f.oval(brass, at(0.823 * s, 0.425, 0.013), [0.008, 0.007, 0.006], 10, 4);
        }
      }
      if (near) {
        pouch(f, 0x787c79, at, 0.217, 0.916, 0.25, 0.34, 0.006, near);
        for (let i = 0; i < 4; i++)
          f.oval(
            steel(0x857969),
            at(-0.01, 0.164 + 0.058 * i, 0.008),
            [0.0057, 0.0057, 0.0027],
            8,
            5,
          );
        rag(f, at, p, -0.817, 0.236, 0.587, -0.041);
      }
      break;
  }
}

// The print bends and scuffs with the fabric, even during shoulder rotation.
function varsityNumber(f: Forge, at: Ellipse) {
  const gap = 0.029;
  for (const line of [true, false]) {
    const c = line ? 0xc9b99b : 0x463c43;
    const height = line ? 0.0057 : 0.0041;
    f.surface(
      (u, v) => canvas(tint(c, 0.679 + 0.137 * sin(u * 16 + v * 7) + 0.142 * cos(u * 27 - v * 13))),
      9,
      21,
      (u, v) => {
        const width = line ? 0.223 : 0.318;
        const a = PI + 0.218 - v * 0.493 + (u - 0.5) * width;
        return at(a, 0.206 + v * 0.137 - (line ? 0 : 0.008), height);
      },
      { reverse: true },
    );
    patch(
      f,
      canvas(tint(c, 0.84)),
      at,
      PI - 0.423,
      PI + 0.423,
      0.325 - (line ? 0 : 0.006),
      0.325 + gap + (line ? 0 : 0.006),
      height,
      13,
      5,
    );
  }
}
