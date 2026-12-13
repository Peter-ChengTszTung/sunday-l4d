// Solid caps, direction fields and overlapping locks. Ribbons have a convex
// cross section, tapered ends and varying albedo across the fibres. The same
// guides support hand-tied styles, chopped layers and matted clumps.
import { LAYER } from './skeleton';
import {
  Forge,
  M,
  type V,
  type Paint,
  mixPaint,
  tint,
  add,
  unit,
  mad,
  sub,
  ease,
  dot,
  cross,
  samplePath,
  tau,
  clamp,
} from './forge';
import { Skull } from './portrait';
import { letter } from './lettering';
import { sampler } from './profile';
const { sin, cos, PI, abs, max, min, exp, pow } = Math;
const bell = (x: number) => exp(-x * x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Reserve the red byte for the interpolated coordinate across a lock.
// Pack its base shade in the other two (RGB565). No additional streams
// in the skinned crowd and no transparent hair draws to sort.
function fibres(colour: number) {
  return (
    (Math.round((((colour >> 16) & 255) * 31) / 255) << 11) |
    (Math.round((((colour >> 8) & 255) * 63) / 255) << 5) |
    Math.round(((colour & 255) * 31) / 255)
  );
}
function lock(f: Forge, colour: number, line: V[], width: number, thin = false, base = 0.57) {
  let side: V = [0, 0, 0];
  const half = line.map((p, i) => {
    const dir = unit(sub(line[min(i + 1, line.length - 1)], line[max(i - 1, 0)]));
    const outward = unit([p[0], max(-11, p[1] - 142), p[2] - 6]);
    if (!i) side = unit(cross(dir, outward));
    else side = unit(mad(side, dir, -dot(side, dir)));
    const normal = cross(side, dir);
    return { side, normal };
  });
  const cols = thin ? 1 : 4;
  const pigment = fibres(colour);
  f.surface(
    (u) => [Math.round(u * 255) * 65536 + pigment, M.lock],
    cols,
    line.length - 1,
    (u, v, i, j) => {
      const { side, normal } = half[j];
      const widthAt = width * lerp(base, 1, ease(v * 2.7)) * pow(1.0001 - v, 0.62);
      return mad(mad(line[j], side, (2 * u - 1) * widthAt), normal, 0.284 * widthAt * sin(PI * u));
    },
    { normal: (u, v, i, j) => unit(mad(half[j].normal, half[j].side, (u - 0.5) * 0.944)) },
  );
}
function makeup(sk: Skull) {
  const { f, p, near } = sk;
  if (!near) return;
  const rnd = sampler(p.seed + 44);
  // Short, broken strokes in the beard line and at the corners of the eyes.
  if (p.beard > 0.12) {
    for (let j = 0; j < (p.infected ? 512 : 3358) * pow(p.beard, 0.72); j++) {
      const s = j % 2 ? 1 : -1;
      const u = rnd(),
        r = rnd();
      const y = 1.4 + r ** 1.19 * 74,
        theta = (0.01 + 1.41 * u) * s;
      const loc = sk.around(theta, y, 1);
      const x = abs(loc[0]);
      if (
        y > 60 + x * 0.31 ||
        (abs(y - 45) < 10 && x < 25) ||
        (y > 29 && x < 13) ||
        (y > 55 && x < 18)
      )
        continue;
      const b = sk.around(theta + 0.0067 * s, y - 0.176, 1.1);
      const d = sk.around(
        theta - 0.009 * s + 0.032 * (rnd() - 0.5),
        max(0.21, y - 0.47 - rnd() * (0.74 + p.beard * 3.41)),
        1.7,
      );
      f.face(
        [mixPaint(tint(p.hair, 0.67 + rnd() * 0.52), p.skin, 0.291), M.hair],
        [loc, b, d],
        [loc[0], 0, loc[2]],
      );
    }
    if (p.beard > 0.45) {
      for (const s of [-1, 1]) {
        for (let j = 0; j < 44; j++) {
          const u = (j + 0.5) / 44,
            x = 0.24 + u * 17;
          const line = samplePath(
            [
              sk.at(x * s, 60 - u * 7 + rnd() * 3, 1.21),
              sk.at(s * (x + 1 + u * 4), 55 - u * 4 + rnd(), 2.88),
              sk.at(s * (x + 1.64 + u * 6), 49 - u * 9 - rnd() * 5.41, 2.42),
            ],
            2,
          );
          lock(f, tint(p.hair, 0.59 + rnd() * 0.64), line, 0.147 + 1.11 * rnd());
        }
      }
    }
  }
  if (p.age > 0.42 || sk.ill) {
    const density = sk.ill ? 0.46 : 0.27;
    for (const s of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const y = 100 + rnd() * 9,
          k = (rnd() - 0.81) * 8;
        const line = Array.from({ length: 6 }, (_, i) =>
          sk.at(s * (44 + i * 1.6), y + (i * k) / 6, 0.21),
        );
        f.tube(
          [mixPaint(sk.complexion(46, y), 0x482625, density), sk.surface],
          line,
          [0.05, 0.23, 0.34, 0.31, 0.26, 0.043],
          3,
          false,
        );
      }
    }
    if (p.age > 0.68) {
      for (let j = 0; j < 3; j++) {
        const y = 134 + j * 6 + rnd();
        f.surface(
          (u, v) => [tint(p.skin, 1 - 0.29 * sin(PI * v) * sin(PI * u)), sk.surface],
          19,
          2,
          (u, v) =>
            sk.at((u - 0.5) * 71, y + sin(u * 6.6 + j) + 0.39 * sin(u * 11) + v * 1.31, 0.17),
          { reverse: true },
        );
      }
    }
  }
  if (sk.ill) {
    // Branching subdermal marks, with a different origin on each character.
    const side = rnd() > 0.5 ? 1 : -1;
    for (let i = 0; i < 8; i++) {
      const s = i % 3 === 0 ? -side : side;
      const x = 36 + rnd() * 14,
        y = 92 + rnd() * 31,
        k = i % 2 ? 1 : -1;
      const line: V[] = [],
        radii: number[] = [];
      let dx = 0;
      for (let j = 0; j < 10; j++) {
        dx += rnd() * 3 - 2;
        const u = j / 9;
        line.push(sk.at(s * clamp(x + dx - 3 * u, 7, 53), y + k * 3.61 * j, 0.214));
        radii.push(0.084 + 0.53 * (1 - u) * (rnd() + 0.21));
      }
      f.tube([mixPaint(0x422228, p.skin, 0.37), M.scar], line, radii, 4, false);
    }
    for (let j = 0; j < 37; j++) {
      const x = (21 + rnd() * 21) * side,
        y = 16 + rnd() * 35;
      if (abs(x) > sk.section(y)[0] - 2) continue;
      const r = 0.51 + rnd() ** 2 * 2.37;
      f.oval(
        [mixPaint(0x541c12, 0x2d181b, rnd()), M.scar],
        sk.at(x, y, 0.41),
        [r * 0.56, r * (0.76 + rnd()), r * 0.72],
        5,
        3,
      );
    }
  }
}
function scalp(sk: Skull) {
  const { p, f, near } = sk;
  const { style } = p.look;
  if (style === 'bald' || style === 'hood') return;
  const rnd = sampler(p.seed + 1187),
    col = p.hair;
  const bob = style === 'bob',
    cropped = style === 'cap',
    bun = style === 'buns',
    rag = style === 'mess';
  const streetHair = rag && p.look.zombie === 'walker';
  const older = !sk.ill && p.seed === 3;
  const loose = p.look.zombie === 'weeper';
  const coarse = !sk.ill && p.seed === 6;
  const root = (a: number) =>
    171 -
    (older ? 6 : 0) +
    4 * sin(a * 5.31 + 0.61) +
    2 * sin(a * 12.57) +
    1.44 * sin(a * 24) -
    61 * ease((abs(a) - 0.54) / 0.78) -
    (cropped && !port ? 3 : 16) * bell((abs(a) - 1.21) * 11) +
    11 * bell((abs(a) - 1.62) * 6) -
    (sk.ill ? 56 : 67) * ease((abs(a) - 1.58) / 1.11) -
    (cropped && !p.infected ? 9.6 * bell((abs(a) - 1.58) / 0.29) : 0) +
    (4.1 * sin(a * 9 + p.seed) + 3.39 * cos(a * 17.13) + 3.87 * sin(a * 5.17)) *
      ease((abs(a) - 1.82) / 0.47);
  const port = cropped && p.look.zombie === 'walker';
  const poof = cropped ? (port ? 4.1 : 1.96) : coarse ? 9 : bob ? 8 : 5;
  const cap = (a: number, t: number, d = 0) => {
    const y = lerp(root(a), 216.9, 1 - pow(1 - t, 1.44));
    const rr =
      (0.041 + ease(11 * t) * 1.123) *
      (poof + (port ? 0.4 : 1) * (1.1 * sin(a * 28 - t * 3) + 2.35 * cos(a * 9 + t * 3.1)));
    const frizz = coarse
      ? 2.6 * sin(28 * a + 6 * sin(t * 19)) * sin(41 * t + 4 * sin(a * 9)) +
        1.47 * cos(a * 29 - t * 41)
      : 0;
    const pt = sk.around(a, y, d + (rr + frizz) * (1 - 0.81 * t));
    pt[1] += (rr + frizz) * ease(t * 1.61);
    if (bun) {
      // Gathered hair lifts clear of the occiput on its way to the ties.
      // A tight offset at the cut edge shared a plane with the nape.
      const lift = 4.35 * ease((abs(a) - 1.83) / 0.57) * ease((99 - y) / 37);
      pt[0] += sin(a) * lift;
      pt[2] -= cos(a) * lift;
    }
    if (cropped && !p.infected) {
      // Let the cap sit over the hair without exposing the scalp at
      // the nape when the survivor looks down.
      const band = ease((abs(a) - 1.287) / 0.53) * ease((132 - y) / 23);
      pt[0] += sin(a) * 2.97 * band;
      pt[2] -= cos(a) * 3.62 * band;
    }
    if (cropped && p.look.zombie !== 'walker') {
      const k = ease((pt[1] - 117) / 32);
      pt[0] *= 1 - k * 0.115;
      pt[2] *= 1 - k * 0.062;
      pt[1] -= k * 7.3;
    }
    return pt;
  };
  const k = near ? (coarse ? 101 : 62) : 18;
  const b = f.surface(
    (u, v, i, j) => [tint(col, 0.61 + 0.27 * v + 0.13 * sin(3.71 * i + v * 6.3)), M.hair],
    k,
    near ? (coarse ? 39 : 16) : 6,
    (u, v) => cap(tau * (u - 0.5), v),
    { loop: true, reverse: true },
  );
  f.face(
    [tint(col, 0.81), M.hair],
    Array.from({ length: k }, (_, i) => f.get(b + (near ? (coarse ? 39 : 16) : 6) * k + i)),
    [0, 1, 0],
  );
  // Fine tapered roots. Bury the first row of every large strip,
  // expose small staggered hairs along the forehead and sideburns.
  if (near && (!cropped || port)) {
    const random = sampler(p.seed + 862);
    const hairs = coarse ? 104 : 176;
    for (let i = 0; i < hairs; i++) {
      const a = ((i + random()) / hairs - 0.5) * 2.81;
      const start = a + (bun ? 0.136 * Math.sign(a) : -0.166);
      const edge = root(a),
        d = random() * 7.49;
      const media = [
        cap(start, 0.229, 2.58),
        cap(lerp(a, start, 0.49), 0.11, 2.19),
        sk.around(a, edge + 2.1, 2.11),
        sk.around(a + 0.022 * sin(3.91 * i), edge - d, 1.21),
      ];
      lock(f, tint(col, 0.68 + random() * 0.63), media, 0.132 + random() * 0.62, true, 0.41);
    }
  }
  if (near && !coarse) {
    const count = cropped && !port ? 62 : 123;
    for (let j = 0; j < count; j++) {
      const a = ((j - count * 0.5 + rnd() * 0.8) * tau) / count;
      const s = a < 0 ? -1 : 1;
      const fly = j % 3 === 1;
      const dir = bun
        ? 0.72 * s
        : rag
          ? (rnd() - 0.5) * 0.91
          : -0.406 + 0.19 * sin(5 * a) + 0.122 * sin(19 * a);
      const tip = rnd() * (rag ? 24 : 12.8);
      const line: V[] = [];
      for (let m = 0; m < 8; m++) {
        const v = m / 7;
        const t = (1 - v) * (cropped && !port ? 0.42 : 0.92);
        const theta = a + t * dir + 0.041 * sin(a * 14.73 + 5.14 * t) * sin(PI * t);
        const pt = cap(theta, t, 0.74 + 2.36 * sin(PI * v) + (rag ? rnd() * 2.5 : 0));
        // Feather the transition at the scalp. Let a few longer curls
        // cross the hairline instead of terminating every strip there.
        pt[1] -= (tip + (fly ? 5.7 : 0)) * v ** 4;
        pt[0] += (fly ? 2.1 : 1.31) * sin(a * 31 + 8 * v) * v;
        pt[2] -= cos(a) * 1.97 * v ** 5;
        if (fly) {
          pt[0] += s * 3 * bell((v - 0.42) * 4);
          pt[1] += 3;
        }
        line.push(pt);
      }
      lock(
        f,
        tint(col, 0.724 + rnd() * 0.44),
        line,
        fly ? 0.33 + rnd() * 0.44 : 1.54 + rnd() * 3.27,
        fly,
      );
    }
  }
  // Short, fine secondary tufts interrupt the cut edge above the
  // ears and at the nape. Independent seeds keep the main part stable.
  if (near && !p.infected && !bob) {
    const fibre = sampler(p.seed + 3103);
    const n = coarse ? 95 : 156;
    for (let i = 0; i < n; i++) {
      const a = (1.233 + ((i + fibre()) / n) * (PI - 1.233)) * (i % 2 ? 1 : -1);
      const lean = (fibre() - 0.54) * 0.27;
      const curl = fibre() * tau;
      const end = (coarse ? 3.9 : 6.2) + fibre() ** 2 * (coarse ? 7 : 14);
      const w = 0.326 + fibre() * 0.702;
      const line = Array.from({ length: 7 }, (_, m) => {
        const v = m / 6,
          t = (1 - v) * 0.306;
        const delta = lean * t + 0.049 * sin(curl + 4.17 * v) * sin(PI * v);
        const theta = a + delta;
        const at = cap(theta, t, 1.39 + 1.81 * sin(PI * v));
        at[1] -= end * v ** 3;
        at[2] -= cos(a) * (1.67 + 1.64 * sin(curl + v * 5.03)) * v;
        at[0] += sin(a) * v * 2.33;
        return at;
      });
      lock(f, tint(col, 0.576 + 0.691 * fibre()), line, w, true, 0.69);
    }
  }
  // Split sideburns where the cap exposes the hairline. Each bundle
  // starts under the hat and follows the temple towards the ear.
  if (near && !p.infected && (cropped || style === 'spiky')) {
    const fibre = sampler(492 + p.seed);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 69; j++) {
        const t = (j + fibre()) / 69;
        const a = 1.041 + t * 0.42;
        const drop = (p.seed === 5 ? 26 : 17) * bell((a - 1.31) * 7.6);
        const y = 119.6 - drop + fibre() * 6.8 + 16 * bell((a - 1.032) * 14);
        const pts = Array.from({ length: 7 }, (_, i) => {
          const v = i / 6;
          const theta =
            a - 0.083 * (1 - v) + 0.05 * sin(v * 3.72 + a * 7) + 0.021 * sin(92 * t + v * 2.714);
          return sk.around(
            s * theta,
            lerp(143 + 8 * sin(j * 18), y, v),
            0.54 + (2.682 + 2.02 * fibre()) * sin(v * 2.92),
          );
        });
        lock(f, tint(col, 0.57 + fibre() * 0.88), pts, 0.344 + 1.543 * fibre(), j % 4 !== 0);
      }
    }
  }
  const hairStart = f.g.pos.length / 3;
  if (bob || rag) {
    const amount = near ? (bob ? 76 : 41) : 14;
    const longer = loose ? 128 : older ? 19 : bob ? 54 : 6;
    const at = (a: number, v: number) => {
      const dim = sin(a) * p.width;
      const c = cos(a);
      const waves = 2.6 * sin(v * 9 + a * 12) + 3.64 * cos(a * 6.8 + v * 3);
      const thick = loose ? 10 : bob ? 12 : 6;
      const z = 6 - (95 + thick + waves) * c;
      const field = lerp(
        198,
        56 - longer + 12.1 * cos(a * 6) + 6.7 * sin(a * 11) + 9.6 * sin(a * 19.2),
        v,
      );
      const taper = 0.55 + 0.46 * ease(4.16 * v);
      return [(72 + thick + waves - 12 * v * v) * dim * taper, field, z * taper + 8.6 * v] as V;
    };
    const fringe = bob ? (loose ? 0.646 : 1.13) : 1.77;
    f.surface(
      (u, v) => [tint(col, 0.74 - 0.18 * v + 0.107 * sin(u * 131 + v)), M.hair],
      near ? 49 : 16,
      near ? 14 : 6,
      (u, v) => at(fringe + u * (tau - fringe * 2), v),
    );
    if (near)
      for (let j = 0; j < amount; j++) {
        const a = lerp(fringe, tau - fringe, (j + rnd()) / amount);
        const tip = rnd() * 0.12,
          wave = (rnd() - 0.5) * 0.27;
        const line = Array.from({ length: 13 }, (_, m) => {
          const v = (m / 12) * (1 + tip);
          const theta = a + wave * v + 0.074 * sin(a * 9 + v * 7);
          const q = at(theta, v);
          q[0] += sin(theta) * 4;
          q[2] -= cos(theta) * 3.8;
          if (m === 0) return cap(theta > PI ? theta - tau : theta, 0.72);
          return q;
        });
        lock(
          f,
          tint(col, 0.56 + rnd() * 0.71),
          line,
          j % 3 === 0 ? 0.54 : 2.84 + rnd() * 5.42,
          j % 3 === 0,
        );
        if (!p.infected) {
          // Carry thin hair past the end of some of the broad bundles.
          const ends = line.map(([x, y, z], i): V => {
            const t = i / (line.length - 1);
            const fly = 2.1 + sin(7.4 * t + 19 * a) * 0.91;
            return [
              x + sin(a) * fly + cos(a) * 3.34 * sin(a * 33 + 5 * t),
              y - (8.2 + 7.74 * sin(a * 28)) * t * t * t,
              z - cos(a) * fly + sin(a) * sin(7 * t + a * 19) * 3.4,
            ];
          });
          lock(f, tint(col, 0.84 + 0.296 * sin(a * 15)), ends, 0.394 + 0.236 * cos(a * 31), true);
        }
      }
  }

  const longEnds = f.g.pos.length / 3;
  if (p.look.zombie === 'walker' && longEnds !== hairStart)
    sk.layers.push([hairStart, longEnds, LAYER.locks]);
  // Manage the part and the fall of the long fringe separately from the
  // back locks. The arc clears the forehead before curling towards the skin.
  if (bob || rag || (style === 'spiky' && !coarse)) {
    const count = near ? (style === 'spiky' ? 93 : streetHair ? 68 : 63) : 11;
    for (let j = 0; j < count; j++) {
      const u = (j + rnd() * 0.8) / count;
      const fly = j % (bob ? 4 : 3) === 0;
      const x = 2 * u - 1,
        s = x > 0 ? 1 : -1;

      let line: V[];
      if (bob && p.look.zombie === 'walker') {
        // Start the part inside the base and follow the scalp to the
        // temple. Every lock has its own exit angle and hanging length.
        const t = abs(x);
        const shift = p.look.extra === 'bow' ? -0.203 : 0.296;
        const end = 1.091 + 0.497 * t + 0.064 * sin(j * 9.81);
        const fall = 88 + 39 * rnd() + 17 * t;
        const lift = 3.61 * rnd();
        line = Array.from({ length: near ? 12 : 6 }, (_, i) => {
          const v = i / (near ? 11 : 5);
          const a = lerp(shift + 0.49 * x, s * end, ease(v * 1.16)) + 0.041 * sin(3 * v + 6.7 * j);
          const y = lerp(193 + 7 * t, fall, ease(v)) + (15 - 6 * t) * sin(PI * v);
          const offset =
            -1.86 + (9.27 + lift) * sin(PI * v * 0.763) + 3.9 * ease((v - 0.56) / 0.35);
          const q = sk.around(a, y, offset);
          q[1] +=
            ease((v - 0.192) / 0.32) * (1.1 * sin(v * 7.19 + j) - v * v * (2 + 7.31 * (1 - t)));
          q[0] += s * 3.69 * sin(PI * v);
          return q;
        });
      } else if (bob) {
        const part = older ? -11 : 11;
        const length = (older ? 17 : loose ? 69 : 40) * (0.61 + rnd() * 0.67);
        const xi = part + (s * 35 - part) * abs(x);
        const t = abs(x),
          ze = -(113 - 62 * t);
        line = samplePath(
          [
            [xi, 195 - 9 * t, -32 + 11 * t],
            [part + 23 * x, 208 - 23 * t, -55 + 19 * t],
            [lerp(part, s * 72, 0.47 + t * 0.44), 186 - 16 * t, -94 + 38 * t + rnd() * 3.22],
            [s * (59 + t * 16), 147 - 16 * t, ze + 21],
            [s * (62 + t * 21), 145 - length - 44 * t, ze + 31 + 8.2 * abs(x)],
          ],
          2,
        );
      } else {
        const a = x * 1.44;
        const start = cap(a, 0.023, -1.17);
        const q = cap(a, 0.76, 4);
        const r = cap(a, 0.53, 5);
        const k = (rnd() - 0.5) * 29;
        if (rag) {
          const t = abs(x);
          const edge = cap(a, 0.04, 12);
          if (!streetHair)
            line = samplePath([q, r, edge, add(edge, [k, -18 - rnd() * 57, 4 * t])], 2);
          else {
            const bend = -6 + 13 * cos(x * 6.22 + 0.9) + 7 * sin(x * 19);
            const wet = 15 + 15 * (0.5 + 0.5 * sin(12 * x - 1.13)) + rnd() * 31;
            // Damp bundles part at the brow. A fine strand departs from
            // either side of a clump instead of ending in the same spike.
            const end = add(edge, [
              0.38 * k + bend,
              -wet - (fly ? abs(k) * 1.42 : 0),
              4 * t - 3 * cos(x * 2.65),
            ]);
            line = samplePath(
              [
                q,
                add(r, [-0.4 * bend, 2, 1]),
                edge,
                add(edge, [0.27 * k + 0.4 * bend, -0.48 * wet, -3 + 2 * t]),
                end,
              ],
              2,
            );
          }
        } else {
          const xi = 58 * x,
            y = 214 - abs(x) * 20 + rnd() * 4.37;
          const movement = 7 + 18 * rnd() + 5.3 * sin(9 * x);
          const root = add(start, [1.93 * x - 0.533, -rnd() * 3.12, 1.27]);
          line = samplePath(
            [
              root,
              add(cap(a, 0.243), [-7, 1, -4]),
              [xi - 15 - rnd() * 4, y - 7, -74 + 27 * abs(x)],
              [xi - 21 + rnd() * 5, y + 6, -54 + rnd() * 12],
              [xi - movement - 3, y + 9 + rnd() * 9, -26 + rnd() * 19],
              [xi - movement + 9, y + 3 + rnd() * 7, 3 + rnd() * 17],
            ],
            2,
          );
        }
      }
      const width = fly
        ? 0.41
        : near
          ? (bob ? 1.43 : streetHair ? 1.07 : 2.37) + rnd() * (bob ? 4.9 : streetHair ? 4.32 : 5.9)
          : 13.4;
      lock(
        f,
        tint(col, 0.583 + 0.52 * rnd()),
        line,
        width,
        fly && near,
        style === 'spiky' ? 0.061 : 0.452,
      );
    }
  }
  if (bob || rag) sk.freeLocks = [hairStart, f.g.pos.length / 3];
  if (p.look.zombie === 'walker' && longEnds !== f.g.pos.length / 3)
    sk.layers.push([longEnds, f.g.pos.length / 3, LAYER.fringe]);
  if (coarse && near) {
    for (let i = 0; i < 370; i++) {
      const a = i * 2.399 + 2.71;
      const t = 0.012 + (0.938 * i) / 370;
      const base = (a % tau) - PI;
      const ln = Array.from({ length: 6 }, (_, j) =>
        cap(
          base + 0.058 * sin(j * 1.37 + a),
          clamp(t + 0.045 * cos(j * 1.37 + a)),
          3.73 + sin(j * 0.42) * 2.76,
        ),
      );
      lock(f, tint(col, 0.73 + rnd() * 0.64), ln, 1.96 + rnd() * 1.21, true);
    }
  }
  if (bun) {
    for (const s of [-1, 1]) {
      const cx = (p.seed === 4 ? 65 : 59) * s,
        cy = p.seed === 4 ? 162 : 196,
        cz = p.seed === 4 ? 61 : 39;
      f.oval(
        [tint(col, 0.749), M.hair],
        [cx, cy, cz],
        near ? [24, 26, 27] : [33, 34, 37],
        near ? 14 : 8,
        near ? 7 : 5,
      );
      f.tube(
        [mixPaint(p.shirt, 0x302933, 0.74), M.cloth],
        [
          [cx * 0.74, cy - 23, cz - 17],
          [cx * 0.86, cy - 15, cz - 8],
        ],
        23,
        near ? 19 : 9,
      );
      if (near) {
        // The locks wrap back under the tie. Put the part and stray tips
        // at different angles on each side of the head.
        const strands = sampler(p.seed * 13 + s + 47);
        const knot = (a: number, u: number, lift: number): V => {
          const theta = a + s * (u * 3.885 + 0.216 * sin(2 * a + u * 3.1));
          const phase = (u + 0.037) * PI * 0.924;
          const r =
            (36.14 + 2.151 * sin(5 * a + u * 9.1) + 3.74 * cos(3 * a - 1.1 * u) + lift) *
            sin(phase);
          return [
            cx + r * cos(theta) + 3.07 * sin(5 * u),
            cy -
              32 * cos(phase) +
              0.135 * r * cos(theta - 0.3) +
              3.58 * sin(11 * a + u) * sin(phase),
            cz + 1.063 * r * sin(theta) + 5.2 * u,
          ];
        };
        // Keep every twisted ribbon facing out from the knot, including
        // the near-vertical return, where a straight hair frame flips over.
        const bundles = 16;
        for (let i = 0; i < bundles; i++) {
          const c = fibres(tint(col, 0.84 + 0.91 * strands()));
          const h = 2.6 + strands() * 3.68;
          f.surface(
            (u) => [Math.round(255 * u) * 65536 + c, M.lock],
            5,
            12,
            (u, v) => knot(((i + u) * tau) / bundles, v, h * sin(u * PI)),
            { reverse: true },
          );
        }
        for (let i = 0; i < 37; i++) {
          const a = strands() * tau;
          const offset = strands() * 0.332;
          const lift = 4.13 + 6.073 * strands();
          const ln = Array.from({ length: 11 }, (_, j) =>
            knot(a + (offset * j) / 10, j / 10, lift),
          );
          lock(f, tint(col, 0.88 + strands() * 0.893), ln, 0.24 + strands() * 0.976, true);
        }
      }
      if (near)
        for (let j = 0; j < 11; j++) {
          const d = rnd() * 7;
          const line = samplePath(
            [
              [s * 37, 178, -58],
              [s * (56 + d), 155, -64 + d],
              [s * (67 + d), 128, -49 + d],
              [s * (62 + d), 108, -45 + d],
              [s * (64 + d), 74 + 31 * rnd(), -27 + d],
            ],
            2,
          );
          lock(f, tint(col, 0.96 + rnd() * 0.46), line, j % 3 === 1 ? 2.6 : 0.59, j % 3 !== 1);
        }
    }
  }
}

function cap(sk: Skull) {
  const { p, f, near } = sk;
  const w = p.width;
  const hat =
    p.look.zombie === 'snorer'
      ? 0x326660
      : p.infected
        ? 0x484b42
        : p.seed === 5
          ? 0x354b66
          : 0x6c2925;
  const top: Paint = [hat, M.canvas],
    trim: Paint = [tint(hat, 0.79), M.weave];
  const disc = (a: number, t: number, d = 0): V => {
    const co = cos(t * 1.557),
      si = sin(t * 1.557);
    const radius =
      (0.989 + 0.096 * sin(PI * t) + 0.009 * cos(6 * a) + 0.0065 * sin(3 * a + t * 4)) * co;
    return [
      (78 * w * radius + d) * sin(a),
      125 + si * (100 + d) + (6 + 5 * cos(a)) * (1 - t),
      6 - (105 * radius + d) * cos(a),
    ];
  };
  const count = near ? 48 : 16;
  f.surface(
    (u, v) => [tint(hat, (v < 0.06 ? 0.78 : 1) - 0.19 * abs(sin(6 * PI * u)) ** 18), M.canvas],
    count,
    near ? 10 : 5,
    (u, v) => disc(u * tau, v ** 1.17),
    { loop: true, reverse: true },
  );
  const bill = (u: number, v: number, dy = 0): V => {
    const x = 2 * u - 1;
    return [
      x * (66 + 7 * sin(PI * v) - 10 * pow(v, 5)) * w,
      134 + 8 * (1 - x * x) - 7.45 * v + dy,
      -42 - 44 * (1 - x * x) - v * (78 + 4 * (1 - x * x)),
    ];
  };
  f.surface(top, near ? 22 : 9, near ? 7 : 3, (u, v) => bill(u, v));
  f.surface(trim, near ? 22 : 9, near ? 7 : 3, (u, v) => bill(u, v, -3.65), { reverse: true });
  for (const u of [0, 1])
    f.surface(trim, 7, 1, (x, v) => bill(u, x, -3.65 * v), { reverse: u === 1 });
  f.surface(trim, near ? 22 : 9, 1, (x, v) => bill(x, 1, -3.65 * v), { reverse: true });
  f.oval([tint(hat, 0.85), M.cloth], [0, 225, 6], [7.6, 3.2, 7.6], near ? 14 : 6, near ? 6 : 4);
  if (!near) return;
  for (let j = 0; j < 6; j++) {
    const a = ((j + 0.5) * tau) / 6;
    f.tube(
      trim,
      Array.from({ length: 13 }, (_, i) => disc(a, i / 12, 1.09)),
      0.81,
      4,
      false,
    );
    f.oval([0x281f19, M.steel], disc(a + 0.37, 0.5, 1.14), [2.38, 2.38, 2.38], 6, 4);
  }
  const bright: Paint = [0xc9b992, M.cloth];
  for (const v of [0.847, 0.924])
    f.tube(
      [tint(hat, 1.48), M.weave],
      Array.from({ length: 23 }, (_, i) => bill(i / 22, v, 0.45)),
      0.29,
      4,
      false,
    );
  f.tube(
    trim,
    Array.from({ length: 49 }, (_, i) => disc((i * tau) / 48, 0.017, 1.74)),
    1.84,
    5,
    false,
  );
  // Raised embroidered courier badge with doubled running stitch.
  const frame = (u: number, v: number, d = 0) =>
    disc((u - 0.5) * 0.804, 0.118 + v * 0.173, 2.74 + d);
  f.surface([0x343332, M.canvas], 16, 5, (u, v) => frame(u, v), { reverse: true });
  for (const v of [0, 1])
    f.tube(
      bright,
      Array.from({ length: 17 }, (_, i) => frame(i / 16, v)),
      1.06,
      4,
    );
  const badge = new Forge();
  letter(
    badge,
    bright,
    p.infected ? 'PORT' : p.seed === 0 ? 'MALLOW' : 'MB-9',
    [0, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    9.12,
    0.182,
  );
  f.place(
    badge.g,
    (pt) => frame(0.5 + pt[0] / 64, 0.5 + pt[1] / 23, 0.92),
    (n) => n,
  );
}

export function groom(sk: Skull) {
  makeup(sk);
  scalp(sk);
  if (sk.p.look.style === 'cap') {
    const first = sk.f.g.pos.length / 3;
    cap(sk);
    if (sk.p.look.zombie === 'walker')
      sk.layers.push([first, sk.f.g.pos.length / 3, LAYER.headgear]);
  }
  return sk;
}
