// Sleepwalkers' trail. The local +Z end of a shoe always points down
// the trail. Keep the open back visible from the player's approach.
import { Forge, M, type V, spow, ease, tau, tint, mixPaint } from './forge';
import { seam, weave, canvas } from './garments';
import { cushion } from './linen';

const { sin, cos, abs, PI } = Math;
const bell = (t: number) => Math.exp(-t * t);

export function mule(c: number, side: number, trim: boolean) {
  const f = new Forge();
  const lining = mixPaint(c, 0xeddebe, 0.64);
  const toe = (z: number) => 0.007 * ease((z - 0.43) * 1.89);
  const width = (z: number) => 0.052 + 0.009 * sin(z * PI) - 0.006 * bell((z + 0.18) * 4);
  const shift = (z: number) => side * (0.0048 * cos(z * PI) - 0.0037 * z);
  // A rolled rubber edge curving up at the toe, separate from the
  // lining so it can take the sheen of the street.
  const last = (u: number, r: number, y: number): V => {
    const z = r * spow(cos(tau * u), 0.67);
    return [shift(z) + width(z) * r * spow(sin(tau * u), 0.64), y + toe(z), 0.147 * z];
  };
  const layers = [
    [0.93, 0.002],
    [1, 0.006],
    [1, 0.016],
    [0.97, 0.019],
  ];
  f.surface(
    (_u, _v, _i, j) => [j < 2 ? 0x3f3a35 : 0x66554a, M.rubber],
    20,
    3,
    (u, _v, _i, j) => last(u, layers[j][0], layers[j][1]),
    { loop: true },
  );
  const insole = [
    [0.97, 0.018],
    [1, 0.023],
    [0.88, 0.028],
    [0.71, 0.024],
    [0.43, 0.022],
  ];
  const end = f.surface(
    (u, _v, _i, j) => {
      const t = insole[j][0] * cos(tau * u);
      return weave(
        tint(
          j === 0 ? c : lining,
          (0.95 - 0.21 * bell((t + 0.48) * 5)) * (1 - 0.78 * ease((t + 0.2) * 2.8)),
        ),
      );
    },
    20,
    4,
    (u, _v, _i, j) => last(u, insole[j][0], insole[j][1]),
    { loop: true },
  );
  const core = f.vertex([0, 0.021, 0], [0, 1, 0], weave(tint(lining, 0.42)));
  for (let i = 0; i < 20; i++) f.tri(end + 80 + i, end + 80 + ((i + 1) % 20), core);
  // The mouth is lower on a crushed shoe. Curl it back onto a dark,
  // recessed lining. A piping cord binds the two layers at the arch.
  const vamp = (u: number, v: number, h = 0): V => {
    const a = (u - 0.5) * PI,
      edge = cos(a),
      x = spow(sin(a), 0.801);
    const z = -0.19 + 0.22 * edge + v * (1.18 - 0.22 * edge);
    const length = 1 - 0.043 * ease((z - 0.43) * 2.1);
    const span = spow(cos(PI * 0.5 * v), 0.607);
    const crush = trim ? 0.017 * bell((x - 0.37 * side) * 2.7) * bell(v * 4) : 0.002;
    const arch = (0.069 - 0.031 * v - crush + 0.003 * cos(x * 9 + v * 5)) * spow(edge, 0.77);
    return [
      shift(z) + (width(z) + h) * x * span,
      0.019 + toe(z) + span * (arch + h),
      0.147 * z * length,
    ];
  };
  f.surface(
    (u, v) => canvas(tint(c, 0.77 + 0.21 * sin(u * PI) + 0.032 * cos(31 * v + 12 * u))),
    10,
    7,
    (u, v) => vamp(u, v),
    { reverse: true },
  );
  f.surface(
    (u, v) => weave(tint(lining, 0.39 - 0.28 * v + 0.2 * abs(2 * u - 1))),
    10,
    5,
    (u, v) => vamp(u, v, -0.005),
  );
  seam(f, weave(lining), (u) => vamp(u, 0, -0.002), 12, 0.007);
  seam(f, canvas(tint(c, 0.73)), (u) => vamp(u, 0.081, 0.0008), 12, 0.00175);
  if (trim)
    for (const s of [-1, 1])
      seam(
        f,
        weave(tint(lining, 0.87)),
        (v) => vamp(0.5 + s * (0.23 - 0.08 * v), 0.09 + 0.78 * v, 0.001),
        7,
        0.0016,
      );
  return f.g;
}

export function discardedPillow(seed: number) {
  const f = new Forge();
  cushion(f, 0xd4c6ac, [0, 0.069, 0], [0.536, 0.138, 0.344], 0, 0.041, seed);
  return f.g;
}

// Asymmetric spread and compressive folds along both sides of a robe.
// Reuse the panel coordinates for the folded lapels and waist tie.
export function robe(c: number, a: number, b: number, tail: number) {
  const f = new Forge(),
    piping = mixPaint(c, 0xd9c9b5, 0.53);
  const panel = (x: number, v: number, h = 0): V => {
    const waist = bell((v - 0.6) * 6);
    const q = x * 8.45 + 0.87 * cos(9 * v + x * 3) + a * 2.76 + v * 2;
    const rise = 0.013 * cos(q) + 0.007 * cos(q * 1.87 - 3 * v) + 0.006 * sin(q * 0.5 - 17 * v);
    const neck = ease((v - 0.87) * 8) * bell(x * 4);
    const z = 0.773 * v - 0.403 + 0.018 * cos(q * 0.57) + 0.013 * sin(x * 2 + v * 5) - 0.071 * neck;
    const w = 0.214 - 0.034 * v - 0.045 * waist + 0.014 * sin(11 * v + x * 2);
    return [
      w * x + 0.032 * sin(6 * v + b),
      0.037 + h + rise + 0.016 * waist + 0.008 * bell((v - 0.93) * 8),
      z,
    ];
  };
  f.surface(
    (u, v, i, j) =>
      weave(
        tint(
          c,
          (j === 1 || i === 0 || i === 24 ? 0.7 : 0.88) +
            0.084 * cos(u * 33 + v * 3) +
            0.06 * sin(18 * v + u * 7),
        ),
      ),
    24,
    17,
    (u, v) => panel(2 * u - 1, v),
    { reverse: true },
  );
  for (const s of [-1, 1]) {
    const cuff = s === 1 ? a : b;
    const shoulder = panel(s * 0.79, 0.858);
    f.surface(
      (u, v, _i, j) => canvas(tint(j === 11 ? piping : c, 0.82 + 0.105 * cos(16 * u + v * 3))),
      8,
      12,
      (u, v) => {
        const x = 2 * u - 1;
        const w = 0.099 - 0.035 * v;
        const run = 0.37 * v - 0.063 * v * v;
        const twist = Math.atan2(
          0.37 * sin(cuff) + 0.204 * cos(v * 3.4),
          0.37 * cos(cuff) + 0.29 * v,
        );
        return [
          shoulder[0] + s * (run * sin(cuff) + 0.06 * sin(v * 3.4) + w * x * cos(twist)),
          0.012 +
            (0.045 - 0.014 * v) * (1 - x * x) +
            0.009 * cos(16 * u + v * 6) +
            0.01 * sin(v * 14) ** 2,
          shoulder[2] + w * x * sin(twist) - run * cos(cuff) - 0.145 * v * v,
        ];
      },
      { reverse: s < 0 },
    );
    const lapel = (u: number, v: number) =>
      panel(
        0.051 + (0.24 * (1 - v) - 0.068) * s + 0.136 * (u - 0.5),
        0.992 - 0.92 * v,
        0.007 + 0.004 * sin(u * PI),
      );
    f.surface((u) => canvas(tint(piping, 0.73 + 0.18 * sin(u * PI))), 4, 19, lapel);
    seam(f, weave(tint(c, 0.55)), (v) => lapel(0.08, v), 19, 0.0024);
  }
  f.surface(
    weave(tint(c, 0.79)),
    17,
    3,
    (u, v) => panel(2 * u - 1, 0.536 + 0.069 * v + 0.047 * sin(4.9 * u), 0.015),
    { reverse: true },
  );
  f.surface(weave(tint(c, 0.72)), 3, 17, (u, v) => {
    const p = panel(0.62, 0.584, 0.022),
      k = ease(v * 2.4);
    return [
      p[0] + 0.048 * (u - 0.5) + 0.096 * k + 0.049 * sin((1 + tail) * 5 * v),
      p[1] * (1 - k) + k * (0.017 + 0.006 * sin(u * 4 + v * 13)),
      p[2] - 0.567 * v,
    ];
  });
  return f.g;
}
