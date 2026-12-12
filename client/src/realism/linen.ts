// Parametric stuffed and stitched fabrics. Reused on the linen cart,
// protective mattresses, hotel beds, upholstery and the migrating pile.
import {
  Forge,
  M,
  add,
  cross,
  mix,
  mul,
  unit,
  sub,
  mad,
  samplePath,
  clamp,
  ease,
  tau,
  spow,
  tint,
  mixPaint,
  type V,
  type Paint,
  type Point,
} from './forge';
import { canvas, weave, seam } from './garments';
const { sin, cos, pow, exp, PI, abs, min, max } = Math;
const bell = (x: number) => exp(-x * x);

export function cushion(
  f: Forge,
  c: number,
  center: Point,
  size: Point,
  yaw = 0,
  roll = 0,
  seed = 0,
  detail = 1,
  tuft = false,
) {
  const [w, h, d] = size,
    cs = cos(yaw),
    sn = sin(yaw),
    cq = cos(roll),
    sq = sin(roll);
  const frame = (x: number, y: number, z: number): V => [
    center[0] + (x * cq - y * sq) * cs + z * sn,
    center[1] + x * sq + y * cq,
    center[2] + z * cs - (x * cq - y * sq) * sn,
  ];
  const shape = (u: number, v: number, s: number) => {
    const x = u * 2 - 1,
      z = v * 2 - 1;
    const k = max(0, 1 - x * x) * max(0, 1 - z * z);
    const cover = pow(k, 0.43);
    const a = x * (1 - 0.062 * (1 - z * z));
    const b = z * (1 - 0.13 * (1 - x * x));
    const fold = sin(21 * x + 8 * z + seed) * 0.059 + cos(17 * z - 13 * x) * 0.056;
    const stuffing =
      0.51 * cover * (0.95 + 0.087 * sin(seed + 3.8 * x) * cos(5.4 * z)) +
      0.031 +
      fold * (1 - cover);
    const button = tuft
      ? 0.163 * bell(cos(PI * 1.6 * x) * 3.2) * bell(cos(PI * z) * 3.1) * cover
      : 0;
    return frame(
      w * (a + 0.018 * cos(6 * x + 3 * z + seed)) * 0.5,
      h * (0.053 * sin(3 * z + seed) * cos(6 * x) + s * (stuffing - button)),
      d * b * 0.5,
    );
  };
  // At the seam both panels terminate at the same piping.
  const shell = (u: number, v: number, s: number) => {
    const edge = min(u, v, 1 - u, 1 - v);
    return shape(u, v, s * ease(edge * 21));
  };
  const nx = detail ? 17 : 7,
    nz = detail ? 12 : 5;
  for (const s of [-1, 1]) {
    f.surface(
      (u, v) => {
        const stain = bell((u - 0.28 - 0.087 * sin(v * 18 + seed)) * 7) * bell((v - 0.71) * 4);
        return [
          tint(
            mixPaint(c, 0x633627, 0.38 * stain),
            (0.886 + 0.09 * sin(u * 8 + v * 4 + seed) + 0.064 * cos(v * 27)) * (s > 0 ? 1 : 0.76),
          ),
          M.cloth,
        ];
      },
      nx,
      nz,
      (u, v) => shell(u, v, s),
      { reverse: s > 0 },
    );
  }
  if (!detail) return;
  const trim = canvas(tint(c, 0.68));
  for (const side of [0, 1]) {
    seam(f, trim, (u) => shell(u, side, 0), nx, min(0.0041, h * 0.053));
    seam(f, trim, (u) => shell(side, u, 0), nz, min(0.0041, h * 0.053));
  }
}
export function blanket(
  f: Forge,
  c: number,
  origin: Point,
  width: number,
  run: number,
  drop: number,
  phase = 0,
) {
  const at = (u: number, v: number, d = 0): V => {
    const x = u - 0.5,
      tail = ease((v - 0.38) * 1.61);
    const fold = 0.014 * sin(u * 19.8 + v * 5.6) + 0.009 * sin(37 * u + phase);
    return [
      origin[0] + x * width + 0.006 * sin(v * 18 + phase),
      origin[1] -
        drop * tail +
        0.012 * fold +
        (0.027 * cos(4.4 * PI * u + phase) + fold) *
          (0.38 + tail * 0.49) *
          min(1, width * 3.3, drop * 5) +
        d,
      origin[2] -
        run * (1 - (1 - v) ** 2.147) +
        min(1, width * 3.3) * (0.021 * cos(8 * u + phase) + (fold - d) * tail),
    ];
  };
  f.surface(
    (u, v) => weave(tint(c, 1 - 0.22 * sin(12.5 * u + v * 4.7) - 0.18 * v)),
    27,
    21,
    (u, v) => at(u, v),
  );
  f.surface(weave(tint(c, 0.67)), 27, 21, (u, v) => at(u, v, -0.002), { reverse: true });
  for (const x of [0, 1]) seam(f, canvas(tint(c, 0.63)), (v) => at(x, v), 26, 0.003);
  seam(f, canvas(tint(c, 1.37)), (u) => at(u, 1), 32, 0.0034);
}

// Fabrics that follow a square edge. The tangent turns around the lip
// before gravity takes over. Thickness offsets the back in both directions.
export function drape(
  f: Forge,
  c: number,
  p: Point,
  w: number,
  run: number,
  drop: number,
  seed = 0,
) {
  const at = (u: number, v: number, h = 0): V => {
    const x = u - 0.5;
    const flat = Math.min(v / 0.44, 1);
    const turn = ease((v - 0.413) / 0.14);
    const fall = Math.max(0, (v - 0.513) / 0.487);
    const q = (u * 3.31 + 0.27 * v + seed) * tau;
    const fold =
      0.014 * sin(q) + 0.009 * cos(q * 1.69 + v * 3.68) + 0.005 * cos(q * 2.24 + v * 4.2 + seed);
    const span = Math.min(w / 0.64, 1);
    const curl = 0.004 * cos(q * 1.31 + seed) * fall + 0.012 * sin(2.08 * q + seed) * fall * fall;
    const underside = turn * (0.021 + fold * 0.49 * span) + fall * (0.013 + fold * 0.418 * span);
    return [
      p[0] +
        w * x * (1 - 0.041 * fall) +
        0.005 * cos(v * 10 + seed) * span +
        0.021 * fall * sin(seed),
      p[1] -
        (0.023 * turn + drop * fall) +
        (0.012 + fold * 0.473) * (1 - turn) +
        h * (1 - turn) +
        curl,
      p[2] - (run - 0.002) * flat - underside - h * turn + 0.008 * sin(q * 2.1) * (1 - flat),
    ];
  };
  const border = canvas(tint(c, 0.674));
  f.surface(
    (u, v, i, j) => {
      const selvedge = i < 2 || i > 30 || j === 29 || j === 27;
      const shade = 0.89 + 0.104 * cos(u * 24 + seed + v * 1.86) + 0.062 * sin(v * 53 + u * 8);
      return weave(tint(c, shade * (selvedge ? 0.721 : 1)));
    },
    32,
    31,
    (u, v) => at(u, v),
  );
  f.surface(weave(tint(c, 0.638)), 32, 31, (u, v) => at(u, v, -0.003), { reverse: true });
  for (const k of [0, 1]) {
    seam(f, border, (v) => at(k, v, -0.001), 32, 0.0028);
    seam(f, border, (u) => at(u, k, -0.001), 34, 0.0026);
  }
  seam(f, weave(tint(c, 1.21)), (u) => at(u, 0.913, 0.001), 32, 0.0018);
}
