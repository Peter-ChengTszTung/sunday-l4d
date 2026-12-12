// The inside edge of the cuff is as visible as its exterior when the
// character reaches across the screen. Author both as actual surfaces.
import { Forge, M, tint, mixPaint, tau, type V, type Paint } from './forge';
import { leather, weave, canvas, steel, rubber, seam, patch, tailor, fold } from './garments';
import type { Person } from './profile';
import { fitted, sleeveDye, shortSleeve } from './workwear';
const { cos, sin, PI } = Math;
export function forearm(p: Person, s: number) {
  const f = new Forge();
  const bare = shortSleeve(p);
  const cloth = sleeveDye(p),
    finish = fitted(p)?.finish ?? M.weave;
  const glove = p.seed === 2 ? 0x414946 : 0x302b24;
  const skin = mixPaint(p.skin, 0x634c38, 0.097);
  const skinAt = tailor(
    f,
    [
      [0.009, 0.019, 0.015],
      [0.018, 0.028, 0.024],
      [0.028, 0.03, 0.026],
      [0.049, 0.029, 0.028],
      [0.071, 0.033, 0.032],
      [0.12, 0.039, 0.042, 0, -0.002],
      [0.17, 0.042, 0.049, 0, -0.005],
      [0.23, 0.041, 0.046, 0, -0.006],
      [0.28, 0.038, 0.04, 0, 0.001],
      [0.31, 0.042, 0.043, 0, 0.002],
      [0.45, 0.056, 0.06],
    ],
    true,
    32,
    (a, y, w) => [
      tint(skin, 0.932 + 0.092 * cos(a * 3 + y * 13) - 0.038 * sin(y * 74) + w * 12),
      M.skin,
    ],
    (a, y) => 0.00062 * cos(a * 6 + y * 11),
    123,
  );
  if (bare) {
    for (let k = 0; k < 3; k++) {
      const a0 = 0.63 * sin(k * 5 + s);
      seam(
        f,
        [mixPaint(skin, 0x6b5145, 0.215), M.skin],
        (t) => skinAt(a0 + 0.064 * cos(t * 14 + k * 6) + 0.42 * t, 0.016 + 0.129 * t, 0.00013),
        24,
        0.00049,
      );
    }
  }
  const y0 = bare ? 0.19 : s === -1 ? 0.067 : 0.039;
  const shell = tailor(
    f,
    [
      [y0, 0.034 + Number(bare) * 0.012, 0.036 + Number(bare) * 0.015],
      [y0 + 0.004, 0.041 + Number(bare) * 0.009, 0.04 + Number(bare) * 0.013],
      [y0 + 0.012, 0.042 + Number(bare) * 0.01, 0.044 + Number(bare) * 0.01],
      [y0 + 0.024, 0.044 + Number(bare) * 0.007, 0.045 + Number(bare) * 0.012],
      [y0 + 0.034, 0.043 + Number(bare) * 0.009, 0.042 + Number(bare) * 0.014],
      [y0 + 0.042, 0.048 + Number(bare) * 0.007, 0.052 + Number(bare) * 0.006],
      [y0 + 0.054, 0.049 + Number(bare) * 0.009, 0.055 + Number(bare) * 0.004],
      [y0 + 0.065, 0.048 + Number(bare) * 0.007, 0.05 + Number(bare) * 0.004],
      [bare ? 0.289 : 0.165, 0.056, 0.064, 0, -0.003],
      [0.31, 0.055, 0.061],
      [0.352, 0.06, 0.063],
      [0.46, 0.068, 0.073],
    ],
    true,
    36,
    (a, y, w) => {
      const shade = 0.85 + w * 23 + 0.056 * cos(a * 7 + y * 36);
      return [tint(cloth, shade * (y < y0 + 0.039 ? 0.634 : 1)), finish];
    },
    (a, y) =>
      0.0021 * fold(a, y, 161, s) +
      0.00281 * cos(y * 123 + sin(5 * a + y * 23) * 2.2) +
      0.00175 * sin(6 * a + s * 24 * y),
    163,
  );
  for (const y of [y0 + 0.002, y0 + 0.028, y0 + 0.035]) {
    seam(
      f,
      weave(tint(cloth, y === y0 + 0.028 ? 0.59 : 1.11)),
      (t) => shell(t * tau, y, 0.00077),
      48,
      0.00105,
    );
  }
  const strap = leather(tint(glove, 1.53));
  patch(f, strap, shell, -1.23, 1.05, y0 + 0.006, y0 + 0.029, 0.00189, 28, 7);
  for (let j = 0; j < 20; j++) {
    const a = -1.21 + j * 0.101;
    for (const y of [0.01, 0.024])
      seam(f, canvas(0x857967), (t) => shell(a + 0.063 * t, y0 + y, 0.00247), 2, 0.00045);
  }
  const pop = shell(s * 0.67, y0 + 0.018, 0.0049);
  f.oval(steel(0x645f53), pop, [0.005, 0.005, 0.0038], 15, 7);
  for (const k of [-1, 1]) {
    seam(
      f,
      weave(tint(cloth, k > 0 ? 0.75 : 1.04)),
      (t) => shell(s * 1.45 + 0.033 * k + 0.231 * t, y0 + 0.039 + 0.151 * t, 0.00093),
      32,
      0.00125,
    );
  }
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
  if (s < 0) {
    // Broken field watch, left wrist. The same 3:17 on each survivor.
    const band = tailor(
      f,
      [
        [0.027, 0.03, 0.026],
        [0.029, 0.033, 0.03],
        [0.036, 0.034, 0.031],
        [0.052, 0.035, 0.031],
        [0.058, 0.033, 0.031],
      ],
      true,
      28,
      () => rubber(0x242425),
      (a, y) => 0.00032 * sin(a * 36),
      120,
    );
    for (const k of [0.032, 0.055])
      seam(f, rubber(0x373535), (t) => band(t * tau, k, 0.00036), 36, 0.00057);
    f.block(steel(0x48423d), [0, 0.043, -0.027], [0.045, 0.033, 0.008], 0.0022);
    f.lathe(
      steel(0x646461),
      [0, 0.043, 0],
      2,
      [
        [-0.041, 0.019],
        [-0.039, 0.021],
        [-0.033, 0.021],
        [-0.03, 0.019],
      ],
      36,
    );
    f.lathe(
      rubber(0x151b1b),
      [0, 0.043, 0],
      2,
      [
        [-0.0415, 0.0167],
        [-0.041, 0.0173],
      ],
      32,
    );
    const xy = (a: number, r: number, z = -0.04155): V => [sin(a) * r, 0.043 + cos(a) * r, z];
    const dial: Paint = [0x9ea58d, M.phosphor];
    for (let i = 0; i < 12; i++)
      f.tube(
        dial,
        [xy((i * PI) / 6, 0.012), xy((i * PI) / 6, 0.0155)],
        i % 3 === 0 ? 0.00085 : 0.00045,
        6,
      );
    for (const [a, r] of [
      [1.72, 0.009],
      [1.78, 0.014],
      [-1.05, 0.0149],
    ])
      f.tube(
        a > 0 ? dial : [0xe15635, M.oxide],
        [xy(a, -0.002, -0.042), xy(a, r, -0.042)],
        a > 0 ? 0.00063 : 0.00024,
        6,
      );
    f.oval(steel(0x998c72), [0, 0.043, -0.042], [0.00166, 0.00166, 0.00087], 10, 5);
    for (const sign of [-1, 1])
      f.block(steel(0x686260), [sign * 0.021, 0.043, -0.034], [0.004, 0.006, 0.005], 0.00082);
  }
  return f.g;
}
