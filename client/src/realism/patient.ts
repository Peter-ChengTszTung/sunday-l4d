// The Night Nurse's fallen patient. All dimensions are metres. A single
// solid draw is shared by all of the patients she's raising at one time.
import { Supply } from './supply';
import { M, mixPaint, tint, ease, type V, type Paint } from './forge';
import { cushion } from './linen';
import { casting } from './profile';
import { groom } from './groom';
import { Skull } from './portrait';
import { zombieLook } from '../cast';
import { hand } from './hands';
const { sin, cos, abs, exp, PI, pow, max } = Math;
const bell = (x: number) => exp(-x * x);

function blanket(f: Supply) {
  // v runs from the collar to the feet. Split the toe crests, then
  // draw the top layer over one bent knee and the lower rib cage.
  const at = (u: number, v: number, fold = 0): V => {
    const x = 2 * u - 1,
      a = x * 1.562;
    const down = 1 - ease((v - 0.881) * 8.42);
    const round = pow(max(0.0002, cos(a)), 0.743);
    const shoulder = bell((v - 0.071) * 6.7),
      hips = bell((v - 0.39) * 7.5);
    const knee = bell((v - 0.623) * 10.47);
    const ankle = bell((v - 0.851 - 0.026 * x) * 24);
    const rise =
      0.111 -
      0.031 * bell(v * 18) +
      0.094 * hips +
      0.047 * knee +
      0.133 * shoulder +
      0.093 * bell((v - 0.196) * 6);
    const crest =
      0.121 * knee * bell((x + 0.213) * 3.32) + 0.105 * ankle * bell((abs(x) - 0.251) * 5.1);
    const flank =
      0.019 * sin(36 * u + 4 * sin(12 * v)) +
      0.011 * cos(73 * u + 24 * v) +
      0.009 * sin(37 * v - 6.56 * x);
    const gather = flank * (0.693 + 0.521 * sin(7 * u + 9 * v));
    const relief = 0.008 * sin(39 * u + 8 * v) * sin(31 * v) + 0.013 * bell((v - 0.139) * 42);
    const waist = 0.304 + 0.082 * shoulder + 0.038 * hips + 0.014 * cos(14 * v);
    const seam = abs(x) > 0.999 || v > 0.999;
    const border = 0.004 + (0.008 + 0.003 * cos(v * 41 + x * 2)) * (1 - round * down);
    const y = border + down * round * (rise + crest + gather + relief + fold);
    return [
      -0.039 * knee +
        sin(a) * (waist + gather + 0.043 * (1 - down) + 0.017 * fold) +
        0.022 * sin(11 * v) * (1 - round),
      seam ? 0.004 + 0.00096 * cos(28 * v + 7 * x) : y,
      -0.419 +
        1.31 * v +
        0.044 * bell(x * 2.5) * bell(v * 9) +
        0.032 * x * shoulder +
        0.012 * sin(11 * u + 14 * v) -
        0.025 * abs(x),
    ];
  };
  const tintAt = (u: number, v: number, c: number): Paint => {
    const tea = bell((u - 0.419 + 0.056 * sin(28 * v)) * 5) * bell((v - 0.151) * 7);
    const blood = bell((u - 0.549 - 0.031 * sin(86 * v)) * 9.73) * bell((v - 0.108) * 15);
    const shadow = 0.58 + 0.387 * ease(sin(PI * u) * 2) * ease((1 - v) * 9);
    const dye = mixPaint(mixPaint(c, 0x79543e, 0.66 * tea), 0x531f17, 0.895 * blood);
    const streaks =
      0.97 +
      0.048 * cos(71 * v - 21 * u) +
      0.074 * sin(51 * u - 5 * v) +
      0.053 * cos(33 * u - 19 * v);
    return [tint(dye, shadow * streaks), M.sheet];
  };
  const nx = 56,
    ny = 58;
  f.surface(
    (u, v, i, j) => tintAt(u, v, i === 3 || i === nx - 3 || j === ny - 3 ? 0x534957 : 0xa8a4ae),
    nx,
    ny,
    (u, v) => at(u, v),
    { reverse: true },
  );
  // Return down the inside of the neck opening. A separate fold can
  // throw a small shadow at the loose end without a second material.
  f.surface(
    (u, v) => tintAt(u, 0, 0x928d8a),
    nx,
    6,
    (u, v) => {
      const [x, y, z] = at(u, 0);
      return [
        x * (1 - 0.071 * v),
        y * (1 - 0.991 * v),
        z - 0.023 * sin(PI * v) + 0.058 * v + 0.012 * sin(PI * v) * sin(39 * u),
      ];
    },
  );
  const fold = (u: number, v: number) => {
    const t = 0.141 * v + 0.011 * sin(4 * u) * v;
    const [x, y, z] = at(u, t, 0.007 + 0.018 * sin(PI * v) ** 2 + 0.01 * bell(v * 12));
    return [x * 1.016, y + 0.005, z - 0.012 * cos(PI * v)] as V;
  };
  f.surface(
    (u, v) => tintAt(u, 0, 0xc3bdb3),
    nx,
    4,
    (u, v) => {
      const [a, b, c] = fold(u, 0),
        [x, y, z] = at(u, 0);
      return [a + (x - a) * v, b + (y - b) * v, c + (z - c) * v - 0.006 * sin(PI * v)];
    },
  );
  f.surface((u, v, i, j) => tintAt(u, v * 0.141, j === 9 ? 0x655d69 : 0xe2dacb), nx, 11, fold, {
    reverse: true,
  });
  const rows = [fold, (u: number, v: number) => at(u, v)];
  for (let j = 0; j < rows.length; j++) {
    for (const v of j ? [0.966] : [0.031, 1]) {
      f.tube(
        [j ? 0x716d69 : 0xc5c1b5, M.linen],
        Array.from({ length: nx + 1 }, (_, i) => rows[j](i / nx, v)),
        0.0035,
        5,
      );
    }
  }
  for (const u of [0, 1])
    f.tube(
      [0x756e68, M.sheet],
      Array.from({ length: ny + 1 }, (_, j) => at(u, j / ny)),
      0.003,
      5,
    );
}

export function patient() {
  const f = new Supply(true);
  cushion(f, 0xbebbb1, [0.006, 0.072, -0.527], [0.519, 0.113, 0.376], -0.132, -0.027, 351, 1);
  const p = casting(zombieLook(0, 0));
  const face = groom(new Skull(p, true).make(true));
  face.f.orient();
  const q = new Supply(true);
  q.put(face.geo(), [0, 0, 0], 0.541, 0.041, -0.076);
  f.put(q.g, [0, 0.201, -0.498], PI, PI * 0.5);
  const skin: Paint = [tint(p.skin, 0.818), M.infected];
  f.tube(
    skin,
    [
      [0, 0.177, -0.534],
      [0, 0.148, -0.431],
      [-0.015, 0.128, -0.314],
    ],
    [0.053, 0.062, 0.107],
    14,
  );
  f.tube(
    [0x627374, M.sleepwear],
    [
      [0, 0.146, -0.445],
      [0, 0.128, -0.392],
      [-0.005, 0.122, -0.339],
    ],
    [0.079, 0.088, 0.108],
    16,
  );
  f.tube(
    [0x756e62, M.weave],
    [
      [0, 0.146, -0.449],
      [0, 0.143, -0.437],
    ],
    [0.078, 0.083],
    16,
  );
  f.tube(
    [0x627374, M.sleepwear],
    [
      [-0.218, 0.11, -0.329],
      [-0.147, 0.122, -0.354],
      [-0.062, 0.12, -0.347],
      [0.033, 0.119, -0.352],
      [0.126, 0.115, -0.36],
      [0.223, 0.103, -0.321],
    ],
    [0.069, 0.079, 0.079, 0.077, 0.069, 0.071],
    18,
  );
  // One arm has come out of the side. The wristband is tied off
  // above the hand, the billowing shoulder hidden beneath the turn.
  f.tube(
    [0x798886, M.sleepwear],
    [
      [0.143, 0.126, -0.339],
      [0.267, 0.095, -0.277],
      [0.332, 0.071, -0.201],
      [0.385, 0.052, -0.127],
    ],
    [0.083, 0.071, 0.064, 0.051],
    15,
  );
  f.tube(
    skin,
    [
      [0.362, 0.053, -0.174],
      [0.392, 0.049, -0.128],
      [0.409, 0.048, -0.059],
      [0.429, 0.036, 0.048],
      [0.441, 0.031, 0.117],
    ],
    [0.041, 0.045, 0.041, 0.027, 0.024],
    16,
  );
  f.tube(
    [0xd8d0b6, M.plastic],
    [
      [0.427, 0.037, 0.035],
      [0.433, 0.035, 0.069],
    ],
    [0.032, 0.029],
    16,
  );
  f.tube(
    [0x813826, M.tape],
    [
      [0.432, 0.034, 0.063],
      [0.433, 0.034, 0.069],
    ],
    0.03,
    16,
  );
  f.put(
    hand({ s: -1, near: true, skin: p.skin, grip: 'slack', ill: true }),
    [0.441, 0.036, 0.099],
    -0.139,
    -PI * 0.5 - 0.213,
    0.026,
    0.986,
  );
  blanket(f);
  f.orient();
  return f.g;
}
